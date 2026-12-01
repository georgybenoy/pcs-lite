import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_ARTWORK_FILE_BYTES,
  deleteArtwork,
  deleteProject,
  formatStorageError,
  getArtwork,
  getProject,
  listArtworks,
  listProjects,
  resetStorageDbForTests,
  resolveProjectLayers,
  resolveProjectResolution,
  saveArtwork,
  saveProject,
  validateArtworkFile,
} from '../services/storage';
import type { SavedProject, StoredArtwork } from '../types/customization';
import type { PrintArea } from '../types/product';

describe('IndexedDB storage service', () => {
  beforeEach(async () => {
    await resetStorageDbForTests();
    indexedDB.deleteDatabase('pcs-lite-db');
  });

  it('validates allowed image types and file size bounds', () => {
    const validPng = new File([new Uint8Array([1, 2, 3])], 'logo.png', {
      type: 'image/png',
    });
    const invalidPdf = new File([new Uint8Array([1, 2, 3])], 'spec.pdf', {
      type: 'application/pdf',
    });
    const emptyPng = new File([], 'empty.png', { type: 'image/png' });

    expect(validateArtworkFile(validPng)).toBeNull();
    expect(validateArtworkFile(invalidPdf)).toMatch(/Unsupported file format/i);
    expect(validateArtworkFile(emptyPng)).toMatch(/empty/i);
  });

  it('saves, lists, fetches, and deletes artworks in IndexedDB', async () => {
    const artwork: StoredArtwork = {
      id: 'art-1',
      name: 'studio-mark.png',
      mimeType: 'image/png',
      sizeBytes: 4,
      width: 600,
      height: 600,
      blob: new Blob(['test'], { type: 'image/png' }),
      createdAt: 1000,
    };

    await saveArtwork(artwork);
    const loaded = await getArtwork('art-1');
    expect(loaded?.name).toBe('studio-mark.png');
    expect(loaded?.width).toBe(600);

    const list = await listArtworks();
    expect(list).toHaveLength(1);

    await deleteArtwork('art-1');
    expect(await listArtworks()).toHaveLength(0);
  });

  it('saves and restores complete multi-layer project documents in IndexedDB', async () => {
    const project: SavedProject = {
      id: 'proj-multi-1',
      name: 'Classic Crewneck Tee — Slate Navy',
      productId: 'classic-crew-tee',
      colorwayId: 'slate-navy',
      layers: [
        {
          id: 'layer-art-1',
          type: 'artwork',
          name: 'emblem.png',
          artworkId: 'art-1',
          visible: true,
          naturalWidth: 500,
          naturalHeight: 500,
          transform: { x: 400, y: 380, width: 160, height: 160, rotation: 12 },
        },
        {
          id: 'layer-text-1',
          type: 'text',
          name: 'Studio Title',
          visible: false,
          transform: { x: 400, y: 490, width: 200, height: 48, rotation: -5 },
          text: {
            content: 'PCS STUDIO',
            fontFamily: 'Georgia, serif',
            fontSize: 32,
            fontWeight: '700',
            color: '#FFFFFF',
            align: 'center',
          },
        },
      ],
      showPrintArea: false,
      updatedAt: 2000,
    };

    await saveProject(project);
    const loaded = await getProject('proj-multi-1');
    expect(loaded).toEqual(project);
    expect(loaded?.layers).toHaveLength(2);
    expect(loaded?.layers[1]?.visible).toBe(false);
    expect(loaded?.layers[0]?.transform.rotation).toBe(12);

    const all = await listProjects();
    expect(all.map((p) => p.id)).toEqual(['proj-multi-1']);

    await deleteProject('proj-multi-1');
    expect(await listProjects()).toHaveLength(0);
  });

  it('migrates legacy Phase 1 single-artwork drafts cleanly into layers', () => {
    const printArea: PrintArea = {
      x: 0.34,
      y: 0.25,
      width: 0.32,
      height: 0.36,
      physicalWidthCm: 28,
      physicalHeightCm: 34,
    };
    const artworks: StoredArtwork[] = [
      {
        id: 'art-legacy',
        name: 'legacy.png',
        mimeType: 'image/png',
        sizeBytes: 100,
        width: 400,
        height: 400,
        blob: new Blob(['x'], { type: 'image/png' }),
        createdAt: 10,
      },
    ];
    const legacyDraft = {
      id: 'proj-legacy',
      name: 'Legacy Draft',
      productId: 'classic-crew-tee',
      colorwayId: 'optic-white',
      artworkId: 'art-legacy',
      artworkScale: 0.8,
      showPrintArea: true,
      updatedAt: 100,
    } as unknown as SavedProject;

    const restored = resolveProjectLayers(legacyDraft, artworks, printArea);
    expect(restored).toHaveLength(1);
    expect(restored[0]?.type).toBe('artwork');
    expect(restored[0]?.name).toBe('legacy.png');
  });

  it('rejects oversized files and formats storage quota errors cleanly', () => {
    const oversized = {
      name: 'huge-banner.png',
      type: 'image/png',
      size: MAX_ARTWORK_FILE_BYTES + 1,
    } as File;

    expect(validateArtworkFile(oversized)).toMatch(/exceeds the 15 MB/i);
    expect(
      formatStorageError(
        { name: 'QuotaExceededError' },
        'Fallback'
      )
    ).toMatch(/quota exceeded/i);
  });

  it('sanitizes corrupted layer entries and reports missing artwork references', () => {
    const printArea: PrintArea = {
      x: 0.3,
      y: 0.25,
      width: 0.4,
      height: 0.4,
      physicalWidthCm: 28,
      physicalHeightCm: 34,
    };

    const corrupted = {
      id: 'proj-corrupt',
      name: 'Corrupted Test',
      productId: 'classic-crew-tee',
      colorwayId: 'optic-white',
      layers: [
        null,
        { id: 'bad-nan', type: 'text', name: 'Bad', transform: { x: Number.NaN } },
        {
          id: 'missing-art-layer',
          type: 'artwork',
          name: 'Deleted Logo',
          artworkId: 'deleted-art-99',
          visible: true,
          naturalWidth: 200,
          naturalHeight: 200,
          transform: { x: 400, y: 400, width: 120, height: 120, rotation: 0 },
        },
      ],
      showPrintArea: true,
      updatedAt: 500,
    } as unknown as SavedProject;

    const resolution = resolveProjectResolution(corrupted, [], printArea);
    expect(resolution.skippedCorruptedLayers).toBe(2);
    expect(resolution.layers).toHaveLength(1);
    expect(resolution.missingArtworkIds).toEqual(['deleted-art-99']);
  });
});
