export interface StoredArtwork {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  blob: Blob;
  createdAt: number;
}

export interface LayerTransform {
  /** Center X in studio canvas pixels (800x960 coordinate space) */
  x: number;
  /** Center Y in studio canvas pixels (800x960 coordinate space) */
  y: number;
  /** Unrotated bounding width in studio canvas pixels */
  width: number;
  /** Unrotated bounding height in studio canvas pixels */
  height: number;
  /** Clockwise rotation in degrees (-180..180) */
  rotation: number;
}

export type TextAlignOption = 'left' | 'center' | 'right';
export type FontWeightOption = '400' | '500' | '600' | '700';

export interface TextStyle {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: FontWeightOption;
  color: string;
  align: TextAlignOption;
}

export interface ArtworkLayer {
  id: string;
  type: 'artwork';
  name: string;
  artworkId: string;
  visible: boolean;
  transform: LayerTransform;
  naturalWidth: number;
  naturalHeight: number;
}

export interface TextLayer {
  id: string;
  type: 'text';
  name: string;
  visible: boolean;
  transform: LayerTransform;
  text: TextStyle;
}

export type DesignLayer = ArtworkLayer | TextLayer;

export interface EditorDocumentState {
  colorwayId: string;
  layers: DesignLayer[];
}

export interface SavedProject {
  id: string;
  name: string;
  productId: string;
  colorwayId: string;
  layers: DesignLayer[];
  showPrintArea: boolean;
  updatedAt: number;
  /** Legacy Phase 1 fields retained optional for backward-compatible project loading */
  artworkId?: string | null;
  artworkScale?: number;
}

export type AppRoute =
  | { view: 'gallery'; category: 'all' | 't-shirts' | 'hoodies' | 'tote-bags' }
  | { view: 'product'; productId: string }
  | { view: 'studio'; productId: string; colorwayId?: string; projectId?: string };
