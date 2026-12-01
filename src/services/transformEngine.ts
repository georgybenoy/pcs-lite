import type { DesignLayer, LayerTransform, TextStyle } from '../types/customization';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CornerHandle = 'nw' | 'ne' | 'sw' | 'se';
export type HandleKind = 'move' | CornerHandle | 'rotate';

export interface HitTestResult {
  layerId: string;
  handle: HandleKind;
}

export const ROTATE_HANDLE_OFFSET = 28;
export const MIN_LAYER_DIMENSION = 24;

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function normalizeRotationDeg(deg: number): number {
  let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (normalized === -180) normalized = 180;
  return Math.round(normalized * 10) / 10;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function localToCanvas(
  local: Point,
  transform: Pick<LayerTransform, 'x' | 'y' | 'rotation'>
): Point {
  const rad = degToRad(transform.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: transform.x + local.x * cos - local.y * sin,
    y: transform.y + local.x * sin + local.y * cos,
  };
}

export function canvasToLocal(
  point: Point,
  transform: Pick<LayerTransform, 'x' | 'y' | 'rotation'>
): Point {
  const dx = point.x - transform.x;
  const dy = point.y - transform.y;
  const rad = degToRad(-transform.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

export function getHandlePositions(
  transform: LayerTransform
): Record<CornerHandle | 'rotate', Point> {
  const hw = transform.width / 2;
  const hh = transform.height / 2;

  return {
    nw: localToCanvas({ x: -hw, y: -hh }, transform),
    ne: localToCanvas({ x: hw, y: -hh }, transform),
    sw: localToCanvas({ x: -hw, y: hh }, transform),
    se: localToCanvas({ x: hw, y: hh }, transform),
    rotate: localToCanvas({ x: 0, y: -hh - ROTATE_HANDLE_OFFSET }, transform),
  };
}

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function isPointInsideLayer(point: Point, transform: LayerTransform): boolean {
  const local = canvasToLocal(point, transform);
  return (
    Math.abs(local.x) <= transform.width / 2 &&
    Math.abs(local.y) <= transform.height / 2
  );
}

/**
 * Hit-tests handles on the currently selected layer first, then checks visible layer bodies top-to-bottom.
 */
export function hitTestLayers(
  point: Point,
  layers: readonly DesignLayer[],
  selectedLayerId: string | null,
  handleRadius = 14
): HitTestResult | null {
  if (selectedLayerId) {
    const selected = layers.find((layer) => layer.id === selectedLayerId);
    if (selected && selected.visible) {
      const handles = getHandlePositions(selected.transform);
      if (distanceBetween(point, handles.rotate) <= handleRadius) {
        return { layerId: selected.id, handle: 'rotate' };
      }
      const corners: CornerHandle[] = ['nw', 'ne', 'sw', 'se'];
      for (const corner of corners) {
        if (distanceBetween(point, handles[corner]) <= handleRadius) {
          return { layerId: selected.id, handle: corner };
        }
      }
    }
  }

  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i]!;
    if (!layer.visible) continue;
    if (isPointInsideLayer(point, layer.transform)) {
      return { layerId: layer.id, handle: 'move' };
    }
  }

  return null;
}

/**
 * Computes the axis-aligned bounding box dimensions of a rotated rectangle.
 */
export function getRotatedAabbSize(
  width: number,
  height: number,
  rotationDeg: number
): { width: number; height: number } {
  const rad = degToRad(rotationDeg);
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

/**
 * Keeps a layer's rotated bounding box strictly inside the printable area.
 * Scales down proportionally if rotated dimensions exceed the print zone, then clamps center position.
 */
export function clampTransformToPrintArea(
  transform: LayerTransform,
  printRect: Rect
): LayerTransform {
  let width = Math.max(MIN_LAYER_DIMENSION, transform.width);
  let height = Math.max(MIN_LAYER_DIMENSION, transform.height);

  const aabb = getRotatedAabbSize(width, height, transform.rotation);
  if (aabb.width > printRect.width || aabb.height > printRect.height) {
    const fitScale = Math.min(
      printRect.width / Math.max(1, aabb.width),
      printRect.height / Math.max(1, aabb.height)
    );
    width = Math.max(MIN_LAYER_DIMENSION, width * fitScale);
    height = Math.max(MIN_LAYER_DIMENSION, height * fitScale);
  }

  const clampedAabb = getRotatedAabbSize(width, height, transform.rotation);
  const halfW = clampedAabb.width / 2;
  const halfH = clampedAabb.height / 2;

  const minX = printRect.x + halfW;
  const maxX = Math.max(minX, printRect.x + printRect.width - halfW);
  const minY = printRect.y + halfH;
  const maxY = Math.max(minY, printRect.y + printRect.height - halfH);

  return {
    x: clamp(transform.x, minX, maxX),
    y: clamp(transform.y, minY, maxY),
    width,
    height,
    rotation: normalizeRotationDeg(transform.rotation),
  };
}

const CORNER_SIGNS: Record<CornerHandle, { sx: number; sy: number }> = {
  nw: { sx: -1, sy: -1 },
  ne: { sx: 1, sy: -1 },
  sw: { sx: -1, sy: 1 },
  se: { sx: 1, sy: 1 },
};

/**
 * Resizes a layer from a corner handle while preserving aspect ratio and anchoring the opposite corner.
 */
export function resizeTransformFromCorner(
  startTransform: LayerTransform,
  corner: CornerHandle,
  pointer: Point,
  printRect: Rect
): LayerTransform {
  const { sx, sy } = CORNER_SIGNS[corner];
  const localPointer = canvasToLocal(pointer, startTransform);

  const oppositeLocal: Point = {
    x: -sx * (startTransform.width / 2),
    y: -sy * (startTransform.height / 2),
  };

  const rawW = (localPointer.x - oppositeLocal.x) * sx;
  const rawH = (localPointer.y - oppositeLocal.y) * sy;

  const aspect = startTransform.width / Math.max(1, startTransform.height);
  const minWidthForAspect =
    aspect >= 1 ? MIN_LAYER_DIMENSION * aspect : MIN_LAYER_DIMENSION;
  const minScale = minWidthForAspect / Math.max(1, startTransform.width);

  const scaleX = rawW / Math.max(1, startTransform.width);
  const scaleY = rawH / Math.max(1, startTransform.height);
  const targetScale = Math.max(minScale, Math.max(scaleX, scaleY));

  let newW = startTransform.width * targetScale;
  let newH = startTransform.height * targetScale;

  // Prevent growing beyond what fits in printRect at the current rotation
  const rotatedSize = getRotatedAabbSize(newW, newH, startTransform.rotation);
  if (rotatedSize.width > printRect.width || rotatedSize.height > printRect.height) {
    const maxScale = Math.min(
      printRect.width / Math.max(1, rotatedSize.width),
      printRect.height / Math.max(1, rotatedSize.height)
    );
    newW *= maxScale;
    newH *= maxScale;
  }

  const newCenterLocal: Point = {
    x: oppositeLocal.x + sx * (newW / 2),
    y: oppositeLocal.y + sy * (newH / 2),
  };

  const newCenterCanvas = localToCanvas(newCenterLocal, startTransform);

  return clampTransformToPrintArea(
    {
      x: newCenterCanvas.x,
      y: newCenterCanvas.y,
      width: newW,
      height: newH,
      rotation: startTransform.rotation,
    },
    printRect
  );
}

/**
 * Computes new clockwise rotation in degrees from the layer center to the pointer.
 */
export function rotateTransformToPointer(
  startTransform: LayerTransform,
  pointer: Point,
  printRect: Rect,
  snapStepDeg = 0
): LayerTransform {
  const rad = Math.atan2(pointer.y - startTransform.y, pointer.x - startTransform.x);
  let deg = (rad * 180) / Math.PI + 90;
  if (snapStepDeg > 0) {
    deg = Math.round(deg / snapStepDeg) * snapStepDeg;
  }

  return clampTransformToPrintArea(
    {
      ...startTransform,
      rotation: normalizeRotationDeg(deg),
    },
    printRect
  );
}

/**
 * Measures multi-line text dimensions cleanly using Canvas 2D when available,
 * with a deterministic metric fallback for headless environments like jsdom.
 */
export function measureTextBlock(
  textStyle: TextStyle,
  measureCtx?: CanvasRenderingContext2D | null
): { width: number; height: number; lineHeight: number; lines: string[] } {
  const rawLines = textStyle.content.split('\n');
  const lines = rawLines.length > 0 ? rawLines : [''];
  const lineHeight = Math.round(textStyle.fontSize * 1.24);
  const padX = Math.max(12, Math.round(textStyle.fontSize * 0.35));
  const padY = Math.max(8, Math.round(textStyle.fontSize * 0.22));

  let maxLineWidth = 0;

  if (measureCtx) {
    measureCtx.save();
    measureCtx.font = `${textStyle.fontWeight} ${textStyle.fontSize}px ${textStyle.fontFamily}`;
    for (const line of lines) {
      const measured = measureCtx.measureText(line || ' ').width;
      if (measured > maxLineWidth) {
        maxLineWidth = measured;
      }
    }
    measureCtx.restore();
  } else {
    for (const line of lines) {
      const estimated = Math.max(1, line.length) * textStyle.fontSize * 0.58;
      if (estimated > maxLineWidth) {
        maxLineWidth = estimated;
      }
    }
  }

  return {
    width: Math.max(MIN_LAYER_DIMENSION * 2, Math.ceil(maxLineWidth + padX * 2)),
    height: Math.max(MIN_LAYER_DIMENSION, Math.ceil(lines.length * lineHeight + padY * 2)),
    lineHeight,
    lines,
  };
}
