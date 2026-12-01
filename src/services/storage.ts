import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  ArtworkLayer,
  DesignLayer,
  FontWeightOption,
  LayerTransform,
  SavedProject,
  StoredArtwork,
  TextAlignOption,
  TextLayer,
} from '../types/customization';
import type { PrintArea } from '../types/product';
import { computeArtworkRect, computePrintRect } from './canvasCompositor';
import { clampTransformToPrintArea } from './transformEngine';

const DB_NAME = 'pcs-lite-db';
const DB_VERSION = 1;

export const ALLOWED_ARTWORK_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

export const MAX_ARTWORK_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

interface PcsLiteDB extends DBSchema {
  artworks: {
    key: string;
    value: StoredArtwork;
    indexes: { 'by-createdAt': number };
  };
  projects: {
    key: string;
    value: SavedProject;
    indexes: { 'by-updatedAt': number };
  };
}

let dbPromise: Promise<IDBPDatabase<PcsLiteDB>> | null = null;

export function getStorageDb(): Promise<IDBPDatabase<PcsLiteDB>> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this browser.'));
  }

  if (!dbPromise) {
    dbPromise = openDB<PcsLiteDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('artworks')) {
          const artworkStore = db.createObjectStore('artworks', { keyPath: 'id' });
          artworkStore.createIndex('by-createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-updatedAt', 'updatedAt');
        }
      },
      blocked() {
        // Another tab may hold an older DB version open.
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

/**
 * Resets the cached database connection handle. Useful for isolated unit tests.
 */
export async function resetStorageDbForTests(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      // Ignore failed connection handles during test reset.
    }
    dbPromise = null;
  }
}

export function formatStorageError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'name' in error) {
    const name = String((error as { name?: unknown }).name);
    if (name === 'QuotaExceededError') {
      return 'Browser storage quota exceeded. Remove unused assets or drafts and try again.';
    }
    if (name === 'SecurityError' || name === 'InvalidStateError') {
      return 'Browser storage is blocked or unavailable in this browsing context.';
    }
  }
  return fallback;
}

export function resolveFileMimeType(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  for (const [ext, mime] of Object.entries(EXTENSION_MIME_FALLBACK)) {
    if (lowerName.endsWith(ext)) return mime;
  }
  return '';
}

export function validateArtworkFile(file: File): string | null {
  const mimeType = resolveFileMimeType(file);
  if (!ALLOWED_ARTWORK_MIME_TYPES.has(mimeType)) {
    return `"${file.name}": Unsupported file format. Upload a PNG, JPEG, WebP, or SVG image.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_ARTWORK_FILE_BYTES) {
    return `"${file.name}" exceeds the 15 MB browser storage limit.`;
  }
  return null;
}

export function createRecordId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveArtwork(artwork: StoredArtwork): Promise<StoredArtwork> {
  const db = await getStorageDb();
  await db.put('artworks', artwork);
  return artwork;
}

export async function listArtworks(): Promise<StoredArtwork[]> {
  const db = await getStorageDb();
  const items = await db.getAllFromIndex('artworks', 'by-createdAt');
  return items
    .filter(
      (item) =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Boolean(item.blob) &&
        typeof item.blob === 'object'
    )
    .reverse();
}

export async function getArtwork(id: string): Promise<StoredArtwork | undefined> {
  const db = await getStorageDb();
  return db.get('artworks', id);
}

export async function deleteArtwork(id: string): Promise<void> {
  const db = await getStorageDb();
  await db.delete('artworks', id);
}

export async function saveProject(project: SavedProject): Promise<SavedProject> {
  const db = await getStorageDb();
  await db.put('projects', project);
  return project;
}

export async function listProjects(): Promise<SavedProject[]> {
  const db = await getStorageDb();
  const items = await db.getAllFromIndex('projects', 'by-updatedAt');
  return items
    .filter(
      (item): item is SavedProject =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.productId === 'string' &&
        typeof item.colorwayId === 'string'
    )
    .reverse();
}

export async function getProject(id: string): Promise<SavedProject | undefined> {
  const db = await getStorageDb();
  return db.get('projects', id);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getStorageDb();
  await db.delete('projects', id);
}

function isFiniteTransform(raw: unknown): raw is LayerTransform {
  if (!raw || typeof raw !== 'object') return false;
  const t = raw as Record<string, unknown>;
  return (
    typeof t.x === 'number' &&
    Number.isFinite(t.x) &&
    typeof t.y === 'number' &&
    Number.isFinite(t.y) &&
    typeof t.width === 'number' &&
    Number.isFinite(t.width) &&
    t.width > 0 &&
    typeof t.height === 'number' &&
    Number.isFinite(t.height) &&
    t.height > 0 &&
    typeof t.rotation === 'number' &&
    Number.isFinite(t.rotation)
  );
}

function sanitizeLayer(
  raw: unknown,
  printRect: { x: number; y: number; width: number; height: number }
): DesignLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.name !== 'string' ||
    !isFiniteTransform(candidate.transform)
  ) {
    return null;
  }

  const clampedTransform = clampTransformToPrintArea(
    {
      x: candidate.transform.x,
      y: candidate.transform.y,
      width: candidate.transform.width,
      height: candidate.transform.height,
      rotation: candidate.transform.rotation,
    },
    printRect
  );

  const visible = typeof candidate.visible === 'boolean' ? candidate.visible : true;

  if (candidate.type === 'artwork') {
    if (typeof candidate.artworkId !== 'string') return null;
    const artLayer: ArtworkLayer = {
      id: candidate.id,
      type: 'artwork',
      name: candidate.name,
      artworkId: candidate.artworkId,
      visible,
      naturalWidth:
        typeof candidate.naturalWidth === 'number' &&
        Number.isFinite(candidate.naturalWidth) &&
        candidate.naturalWidth > 0
          ? candidate.naturalWidth
          : 400,
      naturalHeight:
        typeof candidate.naturalHeight === 'number' &&
        Number.isFinite(candidate.naturalHeight) &&
        candidate.naturalHeight > 0
          ? candidate.naturalHeight
          : 400,
      transform: clampedTransform,
    };
    return artLayer;
  }

  if (candidate.type === 'text') {
    const rawText = candidate.text as Record<string, unknown> | undefined;
    if (!rawText || typeof rawText !== 'object' || typeof rawText.content !== 'string') {
      return null;
    }
    const validWeights = new Set<FontWeightOption>(['400', '500', '600', '700']);
    const validAligns = new Set<TextAlignOption>(['left', 'center', 'right']);

    const textLayer: TextLayer = {
      id: candidate.id,
      type: 'text',
      name: candidate.name,
      visible,
      transform: clampedTransform,
      text: {
        content: rawText.content,
        fontFamily:
          typeof rawText.fontFamily === 'string' && rawText.fontFamily.trim()
            ? rawText.fontFamily
            : "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        fontSize:
          typeof rawText.fontSize === 'number' &&
          Number.isFinite(rawText.fontSize) &&
          rawText.fontSize >= 8 &&
          rawText.fontSize <= 240
            ? rawText.fontSize
            : 34,
        fontWeight: validWeights.has(rawText.fontWeight as FontWeightOption)
          ? (rawText.fontWeight as FontWeightOption)
          : '600',
        color:
          typeof rawText.color === 'string' && rawText.color.trim()
            ? rawText.color
            : '#171717',
        align: validAligns.has(rawText.align as TextAlignOption)
          ? (rawText.align as TextAlignOption)
          : 'center',
      },
    };
    return textLayer;
  }

  return null;
}

export interface ProjectResolutionResult {
  layers: DesignLayer[];
  missingArtworkIds: string[];
  skippedCorruptedLayers: number;
  hasCorruptedStructure: boolean;
}

/**
 * Validates and restores layers from a saved project, detecting missing artwork references
 * or malformed layer entries and migrating legacy Phase 1 drafts.
 */
export function resolveProjectResolution(
  project: SavedProject,
  artworks: readonly StoredArtwork[],
  printArea: PrintArea,
  canvasWidth = 800,
  canvasHeight = 960
): ProjectResolutionResult {
  const printRect = computePrintRect(canvasWidth, canvasHeight, printArea);

  if (Array.isArray(project.layers)) {
    const layers: DesignLayer[] = [];
    const missingArtworkIds: string[] = [];
    let skippedCorruptedLayers = 0;

    for (const rawLayer of project.layers) {
      const clean = sanitizeLayer(rawLayer, printRect);
      if (!clean) {
        skippedCorruptedLayers += 1;
        continue;
      }
      if (
        clean.type === 'artwork' &&
        !artworks.some((asset) => asset.id === clean.artworkId) &&
        !missingArtworkIds.includes(clean.artworkId)
      ) {
        missingArtworkIds.push(clean.artworkId);
      }
      layers.push(clean);
    }

    return {
      layers,
      missingArtworkIds,
      skippedCorruptedLayers,
      hasCorruptedStructure: false,
    };
  }

  if (project.artworkId) {
    const artwork = artworks.find((a) => a.id === project.artworkId);
    if (!artwork) {
      return {
        layers: [],
        missingArtworkIds: [project.artworkId],
        skippedCorruptedLayers: 0,
        hasCorruptedStructure: false,
      };
    }

    const rect = computeArtworkRect(
      printRect,
      artwork.width,
      artwork.height,
      typeof project.artworkScale === 'number' && Number.isFinite(project.artworkScale)
        ? project.artworkScale
        : 0.85
    );
    const migrated: ArtworkLayer = {
      id: createRecordId('layer'),
      type: 'artwork',
      name: artwork.name,
      artworkId: artwork.id,
      visible: true,
      naturalWidth: artwork.width,
      naturalHeight: artwork.height,
      transform: {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        width: rect.width,
        height: rect.height,
        rotation: 0,
      },
    };
    return {
      layers: [migrated],
      missingArtworkIds: [],
      skippedCorruptedLayers: 0,
      hasCorruptedStructure: false,
    };
  }

  return {
    layers: [],
    missingArtworkIds: [],
    skippedCorruptedLayers: 0,
    hasCorruptedStructure: project.layers !== undefined,
  };
}

export function resolveProjectLayers(
  project: SavedProject,
  artworks: readonly StoredArtwork[],
  printArea: PrintArea,
  canvasWidth = 800,
  canvasHeight = 960
): DesignLayer[] {
  return resolveProjectResolution(
    project,
    artworks,
    printArea,
    canvasWidth,
    canvasHeight
  ).layers;
}
