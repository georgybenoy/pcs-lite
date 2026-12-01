import { describe, expect, it, vi } from 'vitest';
import {
  compositeProductPreview,
  computeArtworkRect,
  computePrintRect,
  drawTextLayer,
  renderCleanExportCanvas,
} from '../services/canvasCompositor';
import type { DesignLayer, TextLayer } from '../types/customization';
import type { PrintArea } from '../types/product';

function createMockCanvasContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  } as unknown as CanvasRenderingContext2D;
}

describe('Canvas compositor & export', () => {
  const samplePrintArea: PrintArea = {
    x: 0.25,
    y: 0.25,
    width: 0.5,
    height: 0.5,
    physicalWidthCm: 28,
    physicalHeightCm: 34,
  };

  it('computes pixel print rectangle from normalized coordinates', () => {
    expect(computePrintRect(800, 1000, samplePrintArea)).toEqual({
      x: 200,
      y: 250,
      width: 400,
      height: 500,
    });
  });

  it('fits wide artwork proportionally and centers it inside print area', () => {
    const printRect = computePrintRect(800, 1000, samplePrintArea);
    const placement = computeArtworkRect(printRect, 1000, 500, 1);

    expect(placement.width).toBe(400);
    expect(placement.height).toBe(200);
    expect(placement.x).toBe(200);
    expect(placement.y).toBe(400);
  });

  it('clamps scale within safe bounds', () => {
    const printRect = computePrintRect(800, 1000, samplePrintArea);
    const minPlacement = computeArtworkRect(printRect, 400, 500, 0.01);
    const maxPlacement = computeArtworkRect(printRect, 400, 500, 5);

    expect(minPlacement.width).toBeCloseTo(80);
    expect(maxPlacement.width).toBeCloseTo(600);
  });

  it('renders multi-line text layers with configured font, color, alignment, and rotation', () => {
    const ctx = createMockCanvasContext();
    const textLayer: TextLayer = {
      id: 'txt-1',
      type: 'text',
      name: 'Headline',
      visible: true,
      transform: { x: 400, y: 420, width: 220, height: 80, rotation: 15 },
      text: {
        content: 'Line One\nLine Two',
        fontFamily: 'Georgia, serif',
        fontSize: 32,
        fontWeight: '700',
        color: '#1D4ED8',
        align: 'left',
      },
    };

    drawTextLayer(ctx, textLayer);

    expect(ctx.translate).toHaveBeenCalledWith(400, 420);
    expect(ctx.rotate).toHaveBeenCalledWith((15 * Math.PI) / 180);
    expect(ctx.fillText).toHaveBeenCalledTimes(2);
    expect(ctx.fillText).toHaveBeenNthCalledWith(1, 'Line One', expect.any(Number), expect.any(Number));
    expect(ctx.fillText).toHaveBeenNthCalledWith(2, 'Line Two', expect.any(Number), expect.any(Number));
  });

  it('skips hidden layers and draws selection outline only when a visible layer is selected', () => {
    const ctx = createMockCanvasContext();
    const mockup = { width: 800, height: 960 } as HTMLImageElement;
    const layers: DesignLayer[] = [
      {
        id: 'txt-visible',
        type: 'text',
        name: 'Visible',
        visible: true,
        transform: { x: 400, y: 400, width: 160, height: 50, rotation: 0 },
        text: {
          content: 'Visible',
          fontFamily: 'sans-serif',
          fontSize: 28,
          fontWeight: '600',
          color: '#171717',
          align: 'center',
        },
      },
      {
        id: 'txt-hidden',
        type: 'text',
        name: 'Hidden',
        visible: false,
        transform: { x: 400, y: 480, width: 160, height: 50, rotation: 0 },
        text: {
          content: 'Hidden',
          fontFamily: 'sans-serif',
          fontSize: 28,
          fontWeight: '600',
          color: '#171717',
          align: 'center',
        },
      },
    ];

    const withSelection = compositeProductPreview(ctx, {
      canvasWidth: 800,
      canvasHeight: 960,
      mockupImage: mockup,
      colorwayHex: '#FFFFFF',
      printArea: samplePrintArea,
      showPrintArea: false,
      layers,
      selectedLayerId: 'txt-visible',
    });

    expect(withSelection.renderedLayerIds).toEqual(['txt-visible']);
    expect(ctx.arc).toHaveBeenCalledTimes(1); // rotation handle drawn

    const ctxNoSelection = createMockCanvasContext();
    compositeProductPreview(ctxNoSelection, {
      canvasWidth: 800,
      canvasHeight: 960,
      mockupImage: mockup,
      colorwayHex: '#FFFFFF',
      printArea: samplePrintArea,
      showPrintArea: false,
      layers,
      selectedLayerId: null,
    });
    expect(ctxNoSelection.arc).not.toHaveBeenCalled();
  });

  it('renders clean export canvas without guides, selection outlines, or opaque mat', () => {
    const mockExportCtx = createMockCanvasContext();
    const origCreateElement = document.createElement.bind(document);
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        vi.spyOn(el as HTMLCanvasElement, 'getContext').mockReturnValue(mockExportCtx);
      }
      return el;
    });

    const mockup = { width: 800, height: 960 } as HTMLImageElement;
    const layers: DesignLayer[] = [
      {
        id: 'txt-1',
        type: 'text',
        name: 'Export Text',
        visible: true,
        transform: { x: 400, y: 400, width: 140, height: 48, rotation: 0 },
        text: {
          content: 'PCS',
          fontFamily: 'sans-serif',
          fontSize: 30,
          fontWeight: '600',
          color: '#171717',
          align: 'center',
        },
      },
    ];

    const exported = renderCleanExportCanvas({
      canvasWidth: 800,
      canvasHeight: 960,
      mockupImage: mockup,
      colorwayHex: '#F9F9F7',
      printArea: samplePrintArea,
      layers,
    });

    expect(exported.width).toBe(800);
    expect(exported.height).toBe(960);
    // No selection outline/handles, no dashed print guide, and transparent outer background
    expect(mockExportCtx.arc).not.toHaveBeenCalled();
    expect(mockExportCtx.setLineDash).not.toHaveBeenCalled();
    expect(mockExportCtx.fillText).toHaveBeenCalledWith('PCS', expect.any(Number), expect.any(Number));

    createSpy.mockRestore();
  });
});
