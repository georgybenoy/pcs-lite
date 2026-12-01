import type { DesignLayer, TextLayer } from '../types/customization';
import type { PrintArea } from '../types/product';
import {
  ROTATE_HANDLE_OFFSET,
  degToRad,
  getHandlePositions,
  measureTextBlock,
  type Rect,
} from './transformEngine';

export type { Rect };

export interface CompositorOptions {
  canvasWidth: number;
  canvasHeight: number;
  mockupImage: HTMLImageElement;
  colorwayHex: string;
  isDarkColorway?: boolean;
  printArea: PrintArea;
  showPrintArea: boolean;
  layers?: readonly DesignLayer[];
  artworkImages?: ReadonlyMap<string, HTMLImageElement>;
  selectedLayerId?: string | null;
  /** Optional single-image convenience fields retained for simple thumbnail/test usage */
  artworkImage?: HTMLImageElement | null;
  artworkScale?: number;
  backgroundHex?: string;
}

export interface CompositorResult {
  printRect: Rect;
  renderedLayerIds: string[];
}

export function computePrintRect(
  canvasWidth: number,
  canvasHeight: number,
  printArea: PrintArea
): Rect {
  return {
    x: Math.round(printArea.x * canvasWidth),
    y: Math.round(printArea.y * canvasHeight),
    width: Math.round(printArea.width * canvasWidth),
    height: Math.round(printArea.height * canvasHeight),
  };
}

/**
 * Computes a centered aspect-ratio-preserving placement rectangle inside the print zone.
 */
export function computeArtworkRect(
  printRect: Rect,
  artworkWidth: number,
  artworkHeight: number,
  scale = 0.85
): Rect {
  if (artworkWidth <= 0 || artworkHeight <= 0) {
    return { ...printRect };
  }

  const clampedScale = Math.max(0.2, Math.min(1.5, scale));
  const boxAspect = printRect.width / printRect.height;
  const artAspect = artworkWidth / artworkHeight;

  let baseWidth: number;
  let baseHeight: number;

  if (artAspect > boxAspect) {
    baseWidth = printRect.width;
    baseHeight = baseWidth / artAspect;
  } else {
    baseHeight = printRect.height;
    baseWidth = baseHeight * artAspect;
  }

  const width = baseWidth * clampedScale;
  const height = baseHeight * clampedScale;
  const x = printRect.x + (printRect.width - width) / 2;
  const y = printRect.y + (printRect.height - height) / 2;

  return { x, y, width, height };
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image resource: ${url}`));
    img.src = url;
  });
}

export async function loadImageFromBlob(
  blob: Blob
): Promise<{ image: HTMLImageElement; revoke: () => void }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await loadImageFromUrl(objectUrl);
    return {
      image,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export async function measureImageBlob(
  blob: Blob
): Promise<{ width: number; height: number }> {
  const { image, revoke } = await loadImageFromBlob(blob);
  try {
    return {
      width: image.naturalWidth || image.width || 800,
      height: image.naturalHeight || image.height || 800,
    };
  } finally {
    revoke();
  }
}

function createTintedGarmentLayer(
  mockupImage: HTMLImageElement,
  colorwayHex: string,
  width: number,
  height: number
): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const offCtx = offscreen.getContext('2d');

  if (!offCtx) {
    return offscreen;
  }

  offCtx.drawImage(mockupImage, 0, 0, width, height);
  offCtx.globalCompositeOperation = 'source-in';
  offCtx.fillStyle = colorwayHex;
  offCtx.fillRect(0, 0, width, height);

  offCtx.globalCompositeOperation = 'multiply';
  offCtx.drawImage(mockupImage, 0, 0, width, height);

  offCtx.globalCompositeOperation = 'source-over';
  return offscreen;
}

function drawPrintAreaGuide(
  ctx: CanvasRenderingContext2D,
  printRect: Rect,
  printArea: PrintArea,
  isDarkColorway: boolean
): void {
  const strokeColor = isDarkColorway ? 'rgba(255, 255, 255, 0.58)' : 'rgba(37, 99, 235, 0.72)';
  const labelBg = isDarkColorway ? 'rgba(23, 23, 23, 0.85)' : 'rgba(255, 255, 255, 0.92)';
  const labelFg = isDarkColorway ? '#F5F5F4' : '#1D4ED8';

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(printRect.x + 0.5, printRect.y + 0.5, printRect.width - 1, printRect.height - 1);

  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  const tick = 10;
  const { x, y, width, height } = printRect;

  ctx.beginPath();
  ctx.moveTo(x, y + tick);
  ctx.lineTo(x, y);
  ctx.lineTo(x + tick, y);
  ctx.moveTo(x + width - tick, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + tick);
  ctx.moveTo(x, y + height - tick);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x + tick, y + height);
  ctx.moveTo(x + width - tick, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + width, y + height - tick);
  ctx.stroke();

  const label = `${printArea.physicalWidthCm} × ${printArea.physicalHeightCm} cm`;
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const metrics = ctx.measureText(label);
  const padX = 7;
  const badgeW = metrics.width + padX * 2;
  const badgeH = 20;
  const badgeX = x;
  const badgeY = Math.max(8, y - badgeH - 6);

  ctx.fillStyle = labelBg;
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(badgeX + 0.5, badgeY + 0.5, badgeW - 1, badgeH - 1);

  ctx.fillStyle = labelFg;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, badgeX + padX, badgeY + badgeH / 2 + 0.5);
  ctx.restore();
}

export function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer
): void {
  const { transform, text } = layer;
  const measured = measureTextBlock(text, ctx);
  const padX = Math.max(12, Math.round(text.fontSize * 0.35));

  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.rotate(degToRad(transform.rotation));

  ctx.font = `${text.fontWeight} ${text.fontSize}px ${text.fontFamily}`;
  ctx.fillStyle = text.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = text.align;

  const totalTextHeight = measured.lines.length * measured.lineHeight;
  const startY = -totalTextHeight / 2 + measured.lineHeight / 2;

  let textX = 0;
  if (text.align === 'left') {
    textX = -transform.width / 2 + padX;
  } else if (text.align === 'right') {
    textX = transform.width / 2 - padX;
  }

  for (let i = 0; i < measured.lines.length; i += 1) {
    const line = measured.lines[i] ?? '';
    ctx.fillText(line, textX, startY + i * measured.lineHeight);
  }

  ctx.restore();
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  layer: DesignLayer
): void {
  const { transform } = layer;
  const handles = getHandlePositions(transform);

  ctx.save();
  // Rotated bounding outline
  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.rotate(degToRad(transform.rotation));
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 1.75;
  ctx.strokeRect(
    -transform.width / 2,
    -transform.height / 2,
    transform.width,
    transform.height
  );

  // Connector stem from top edge to rotation handle
  ctx.beginPath();
  ctx.moveTo(0, -transform.height / 2);
  ctx.lineTo(0, -transform.height / 2 - ROTATE_HANDLE_OFFSET);
  ctx.stroke();
  ctx.restore();

  // Corner resize handles
  const cornerSize = 9;
  const corners = [handles.nw, handles.ne, handles.sw, handles.se];
  for (const pt of corners) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 1.75;
    ctx.fillRect(pt.x - cornerSize / 2, pt.y - cornerSize / 2, cornerSize, cornerSize);
    ctx.strokeRect(pt.x - cornerSize / 2, pt.y - cornerSize / 2, cornerSize, cornerSize);
  }

  // Rotation handle circle
  ctx.beginPath();
  ctx.arc(handles.rotate.x, handles.rotate.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = '#2563EB';
  ctx.stroke();

  ctx.restore();
}

export function compositeProductPreview(
  ctx: CanvasRenderingContext2D,
  options: CompositorOptions
): CompositorResult {
  const {
    canvasWidth,
    canvasHeight,
    mockupImage,
    colorwayHex,
    isDarkColorway = false,
    printArea,
    showPrintArea,
    layers,
    artworkImages,
    selectedLayerId = null,
    artworkImage,
    artworkScale = 0.85,
    backgroundHex = '#F4F4F1',
  } = options;

  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (backgroundHex !== 'transparent') {
    ctx.fillStyle = backgroundHex;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  const tintedGarment = createTintedGarmentLayer(
    mockupImage,
    colorwayHex,
    canvasWidth,
    canvasHeight
  );
  ctx.drawImage(tintedGarment, 0, 0, canvasWidth, canvasHeight);

  const printRect = computePrintRect(canvasWidth, canvasHeight, printArea);
  const renderedLayerIds: string[] = [];

  if (layers && layers.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(printRect.x, printRect.y, printRect.width, printRect.height);
    ctx.clip();

    for (const layer of layers) {
      if (!layer.visible) continue;

      if (layer.type === 'artwork') {
        const img = artworkImages?.get(layer.artworkId);
        if (!img) continue;

        ctx.save();
        ctx.translate(layer.transform.x, layer.transform.y);
        ctx.rotate(degToRad(layer.transform.rotation));
        ctx.globalAlpha = isDarkColorway ? 0.94 : 0.96;
        ctx.drawImage(
          img,
          -layer.transform.width / 2,
          -layer.transform.height / 2,
          layer.transform.width,
          layer.transform.height
        );
        ctx.restore();
        renderedLayerIds.push(layer.id);
      } else {
        drawTextLayer(ctx, layer);
        renderedLayerIds.push(layer.id);
      }
    }

    ctx.restore();
  } else if (artworkImage) {
    const naturalW = artworkImage.naturalWidth || artworkImage.width || printRect.width;
    const naturalH = artworkImage.naturalHeight || artworkImage.height || printRect.height;
    const artworkRect = computeArtworkRect(printRect, naturalW, naturalH, artworkScale);

    ctx.save();
    ctx.beginPath();
    ctx.rect(printRect.x, printRect.y, printRect.width, printRect.height);
    ctx.clip();
    ctx.globalAlpha = isDarkColorway ? 0.94 : 0.96;
    ctx.drawImage(
      artworkImage,
      artworkRect.x,
      artworkRect.y,
      artworkRect.width,
      artworkRect.height
    );
    ctx.restore();
  }

  if (showPrintArea) {
    drawPrintAreaGuide(ctx, printRect, printArea, isDarkColorway);
  }

  if (selectedLayerId && layers) {
    const selectedLayer = layers.find(
      (layer) => layer.id === selectedLayerId && layer.visible
    );
    if (selectedLayer) {
      drawSelectionOverlay(ctx, selectedLayer);
    }
  }

  ctx.restore();

  return { printRect, renderedLayerIds };
}

/**
 * Renders a clean export canvas excluding print-area guides, selection outlines, and editor UI,
 * preserving transparency outside the garment silhouette.
 */
export function renderCleanExportCanvas(
  options: Omit<
    CompositorOptions,
    'showPrintArea' | 'selectedLayerId' | 'backgroundHex'
  >
): HTMLCanvasElement {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = options.canvasWidth;
  exportCanvas.height = options.canvasHeight;
  const ctx = exportCanvas.getContext('2d');

  if (ctx) {
    compositeProductPreview(ctx, {
      ...options,
      showPrintArea: false,
      selectedLayerId: null,
      backgroundHex: 'transparent',
    });
  }

  return exportCanvas;
}

export function triggerCanvasDownload(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not generate PNG export from canvas.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}
