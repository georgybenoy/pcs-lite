import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  DesignLayer,
  LayerTransform,
  StoredArtwork,
} from '../types/customization';
import type { Product, ProductColorway } from '../types/product';
import { resolveAssetUrl } from '../data/products';
import {
  compositeProductPreview,
  computePrintRect,
  loadImageFromBlob,
  loadImageFromUrl,
  renderCleanExportCanvas,
} from '../services/canvasCompositor';
import {
  clampTransformToPrintArea,
  hitTestLayers,
  resizeTransformFromCorner,
  rotateTransformToPointer,
  type HandleKind,
  type Point,
} from '../services/transformEngine';

export const STUDIO_CANVAS_WIDTH = 800;
export const STUDIO_CANVAS_HEIGHT = 960;

export interface CanvasExportHandle {
  exportCleanPng: () => HTMLCanvasElement | null;
}

interface ActiveGesture {
  pointerId: number;
  layerId: string;
  handle: HandleKind;
  startPoint: Point;
  startTransform: LayerTransform;
  baselineLayers: DesignLayer[];
  didChange: boolean;
}

interface ProductCanvasProps {
  product: Product;
  colorway: ProductColorway;
  layers: readonly DesignLayer[];
  selectedLayerId: string | null;
  artworks: readonly StoredArtwork[];
  showPrintArea: boolean;
  onSelectLayer: (layerId: string | null) => void;
  onLiveTransformLayer: (layerId: string, nextTransform: LayerTransform) => void;
  onCommitTransformGesture: (
    baselineLayers: DesignLayer[],
    finalLayers: DesignLayer[]
  ) => void;
  onNudgeLayer?: (layerId: string, dx: number, dy: number) => void;
  exportHandleRef: React.MutableRefObject<CanvasExportHandle | null>;
}

function getCursorForHandle(handle: HandleKind | null, isDragging: boolean): string {
  if (!handle) return 'default';
  if (handle === 'move') return isDragging ? 'grabbing' : 'grab';
  if (handle === 'rotate') return 'crosshair';
  if (handle === 'nw' || handle === 'se') return 'nwse-resize';
  return 'nesw-resize';
}

function transformsEqual(a: LayerTransform, b: LayerTransform): boolean {
  return (
    Math.abs(a.x - b.x) < 0.05 &&
    Math.abs(a.y - b.y) < 0.05 &&
    Math.abs(a.width - b.width) < 0.05 &&
    Math.abs(a.height - b.height) < 0.05 &&
    Math.abs(a.rotation - b.rotation) < 0.05
  );
}

export function ProductCanvas({
  product,
  colorway,
  layers,
  selectedLayerId,
  artworks,
  showPrintArea,
  onSelectLayer,
  onLiveTransformLayer,
  onCommitTransformGesture,
  onNudgeLayer,
  exportHandleRef,
}: ProductCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);
  const latestLayersRef = useRef<readonly DesignLayer[]>(layers);
  latestLayersRef.current = layers;

  const [mockupImage, setMockupImage] = useState<HTMLImageElement | null>(null);
  const [artworkImages, setArtworkImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );
  const [renderError, setRenderError] = useState<string | null>(null);
  const [cursorStyle, setCursorStyle] = useState<string>('default');

  const mockupUrl = resolveAssetUrl(product.mockupPath);
  const printRect = computePrintRect(
    STUDIO_CANVAS_WIDTH,
    STUDIO_CANVAS_HEIGHT,
    product.printArea
  );

  useEffect(() => {
    let cancelled = false;
    setRenderError(null);

    loadImageFromUrl(mockupUrl)
      .then((img) => {
        if (!cancelled) {
          setMockupImage(img);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRenderError('Unable to load product mockup image.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mockupUrl]);

  // Decode all artwork blobs needed by layers into HTMLImageElements
  useEffect(() => {
    const neededIds = Array.from(
      new Set(
        layers
          .filter((l) => l.type === 'artwork')
          .map((l) => l.artworkId)
      )
    );

    if (neededIds.length === 0) {
      setArtworkImages(new Map());
      return;
    }

    let cancelled = false;
    const revokers: Array<() => void> = [];

    Promise.all(
      neededIds.map(async (artworkId) => {
        const record = artworks.find((a) => a.id === artworkId);
        if (!record) return null;
        try {
          const { image, revoke } = await loadImageFromBlob(record.blob);
          revokers.push(revoke);
          return [artworkId, image] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (cancelled) {
        for (const revoke of revokers) revoke();
        return;
      }
      const nextMap = new Map<string, HTMLImageElement>();
      for (const entry of entries) {
        if (entry) {
          nextMap.set(entry[0], entry[1]);
        }
      }
      setArtworkImages(nextMap);
    });

    return () => {
      cancelled = true;
      for (const revoke of revokers) revoke();
    };
  }, [layers, artworks]);

  // Paint interactive studio preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mockupImage) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    compositeProductPreview(ctx, {
      canvasWidth: STUDIO_CANVAS_WIDTH,
      canvasHeight: STUDIO_CANVAS_HEIGHT,
      mockupImage,
      colorwayHex: colorway.hex,
      isDarkColorway: colorway.isDark,
      printArea: product.printArea,
      showPrintArea,
      layers,
      artworkImages,
      selectedLayerId,
      backgroundHex: '#F4F4F1',
    });
  }, [
    mockupImage,
    colorway.hex,
    colorway.isDark,
    product.printArea,
    showPrintArea,
    layers,
    artworkImages,
    selectedLayerId,
  ]);

  // Expose clean export rendering (no outlines, no guides, transparent outer background)
  useEffect(() => {
    exportHandleRef.current = {
      exportCleanPng: () => {
        if (!mockupImage) return null;
        return renderCleanExportCanvas({
          canvasWidth: STUDIO_CANVAS_WIDTH,
          canvasHeight: STUDIO_CANVAS_HEIGHT,
          mockupImage,
          colorwayHex: colorway.hex,
          isDarkColorway: colorway.isDark,
          printArea: product.printArea,
          layers,
          artworkImages,
        });
      },
    };
    return () => {
      exportHandleRef.current = null;
    };
  }, [
    exportHandleRef,
    mockupImage,
    colorway.hex,
    colorway.isDark,
    product.printArea,
    layers,
    artworkImages,
  ]);

  const toCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || STUDIO_CANVAS_WIDTH;
    const height = rect.height || STUDIO_CANVAS_HEIGHT;
    return {
      x: ((e.clientX - rect.left) * STUDIO_CANVAS_WIDTH) / width,
      y: ((e.clientY - rect.top) * STUDIO_CANVAS_HEIGHT) / height,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(e);
    const hitRadius = e.pointerType === 'touch' ? 20 : 14;
    const hit = hitTestLayers(pt, layers, selectedLayerId, hitRadius);

    if (!hit) {
      onSelectLayer(null);
      setCursorStyle('default');
      return;
    }

    const targetLayer = layers.find((l) => l.id === hit.layerId);
    if (!targetLayer) return;

    onSelectLayer(hit.layerId);

    const clonedBaseline = layers.map((layer) => ({
      ...layer,
      transform: { ...layer.transform },
      ...(layer.type === 'text' ? { text: { ...layer.text } } : {}),
    }));

    gestureRef.current = {
      pointerId: e.pointerId,
      layerId: hit.layerId,
      handle: hit.handle,
      startPoint: pt,
      startTransform: { ...targetLayer.transform },
      baselineLayers: clonedBaseline,
      didChange: false,
    };

    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }

    setCursorStyle(getCursorForHandle(hit.handle, true));
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(e);
    const gesture = gestureRef.current;

    if (!gesture) {
      const hitRadius = e.pointerType === 'touch' ? 20 : 14;
      const hoverHit = hitTestLayers(pt, layers, selectedLayerId, hitRadius);
      setCursorStyle(getCursorForHandle(hoverHit?.handle ?? null, false));
      return;
    }

    if (e.pointerId !== gesture.pointerId) return;

    let nextTransform: LayerTransform;
    if (gesture.handle === 'move') {
      const dx = pt.x - gesture.startPoint.x;
      const dy = pt.y - gesture.startPoint.y;
      nextTransform = clampTransformToPrintArea(
        {
          ...gesture.startTransform,
          x: gesture.startTransform.x + dx,
          y: gesture.startTransform.y + dy,
        },
        printRect
      );
    } else if (gesture.handle === 'rotate') {
      nextTransform = rotateTransformToPointer(
        gesture.startTransform,
        pt,
        printRect,
        e.shiftKey ? 15 : 0
      );
    } else {
      nextTransform = resizeTransformFromCorner(
        gesture.startTransform,
        gesture.handle,
        pt,
        printRect
      );
    }

    if (!transformsEqual(gesture.startTransform, nextTransform)) {
      gesture.didChange = true;
    }

    onLiveTransformLayer(gesture.layerId, nextTransform);
  };

  const finishGesture = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || e.pointerId !== gesture.pointerId) return;

    if (
      typeof e.currentTarget.hasPointerCapture === 'function' &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }

    gestureRef.current = null;
    setCursorStyle(getCursorForHandle(gesture.handle, false));

    if (gesture.didChange) {
      const finalLayers = latestLayersRef.current.map((layer) => ({
        ...layer,
        transform: { ...layer.transform },
        ...(layer.type === 'text' ? { text: { ...layer.text } } : {}),
      }));
      onCommitTransformGesture(gesture.baselineLayers, finalLayers);
    }
  };

  return (
    <div className="workspace-stage-frame">
      {renderError ? (
        <div className="canvas-error-state" role="alert">
          <p>{renderError}</p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={STUDIO_CANVAS_WIDTH}
          height={STUDIO_CANVAS_HEIGHT}
          tabIndex={0}
          className="workspace-canvas"
          style={{ cursor: cursorStyle }}
          aria-label={`Interactive customization canvas for ${product.name} in ${colorway.name}`}
          role="img"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishGesture}
          onPointerCancel={finishGesture}
          onKeyDown={(e) => {
            if (!selectedLayerId || !onNudgeLayer) return;
            const step = e.shiftKey ? 16 : 4;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onNudgeLayer(selectedLayerId, -step, 0);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onNudgeLayer(selectedLayerId, step, 0);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              onNudgeLayer(selectedLayerId, 0, -step);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onNudgeLayer(selectedLayerId, 0, step);
            }
          }}
        />
      )}
    </div>
  );
}
