import { describe, expect, it } from 'vitest';
import type { ArtworkLayer, LayerTransform } from '../types/customization';
import {
  clampTransformToPrintArea,
  getHandlePositions,
  hitTestLayers,
  resizeTransformFromCorner,
  rotateTransformToPointer,
  type Rect,
} from '../services/transformEngine';

const PRINT_RECT: Rect = { x: 200, y: 200, width: 400, height: 400 };

function makeLayer(id: string, transform: LayerTransform, visible = true): ArtworkLayer {
  return {
    id,
    type: 'artwork',
    name: id,
    artworkId: 'art-1',
    visible,
    naturalWidth: 200,
    naturalHeight: 100,
    transform,
  };
}

describe('Transform geometry engine', () => {
  it('restricts dragged transform strictly inside the printable area', () => {
    const draggedOut = clampTransformToPrintArea(
      { x: 50, y: 700, width: 120, height: 80, rotation: 0 },
      PRINT_RECT
    );

    expect(draggedOut.x).toBe(260); // 200 + 120 / 2
    expect(draggedOut.y).toBe(560); // 600 - 80 / 2
  });

  it('scales down rotated layers if their AABB exceeds the printable area', () => {
    const oversized = clampTransformToPrintArea(
      { x: 400, y: 400, width: 380, height: 380, rotation: 45 },
      PRINT_RECT
    );

    const rad = (45 * Math.PI) / 180;
    const aabbW =
      oversized.width * Math.abs(Math.cos(rad)) +
      oversized.height * Math.abs(Math.sin(rad));
    expect(aabbW).toBeLessThanOrEqual(PRINT_RECT.width + 0.01);
  });

  it('resizes from a corner handle while preserving aspect ratio and anchoring opposite corner', () => {
    const start: LayerTransform = {
      x: 400,
      y: 400,
      width: 120,
      height: 60,
      rotation: 0,
    };

    // Drag SE corner outward by +60,+30 -> width becomes 180, height becomes 90
    const resized = resizeTransformFromCorner(
      start,
      'se',
      { x: 520, y: 460 },
      PRINT_RECT
    );

    expect(resized.width / resized.height).toBeCloseTo(2, 2);
    expect(resized.width).toBeCloseTo(180, 1);
    expect(resized.height).toBeCloseTo(90, 1);
    // NW corner (340, 370) should stay anchored
    expect(resized.x - resized.width / 2).toBeCloseTo(340, 1);
    expect(resized.y - resized.height / 2).toBeCloseTo(370, 1);
  });

  it('rotates a layer relative to its center using the rotation handle angle', () => {
    const start: LayerTransform = {
      x: 400,
      y: 400,
      width: 100,
      height: 100,
      rotation: 0,
    };

    // Pointer directly to the right of center -> +90 deg clockwise
    const rotated = rotateTransformToPointer(
      start,
      { x: 520, y: 400 },
      PRINT_RECT
    );
    expect(rotated.rotation).toBeCloseTo(90, 1);

    // Pointer directly below center -> 180 deg
    const rotatedDown = rotateTransformToPointer(
      start,
      { x: 400, y: 520 },
      PRINT_RECT
    );
    expect(rotatedDown.rotation).toBeCloseTo(180, 1);
  });

  it('hit-tests selected layer handles before lower layers and ignores hidden layers', () => {
    const bottom = makeLayer('bottom', {
      x: 400,
      y: 400,
      width: 160,
      height: 120,
      rotation: 0,
    });
    const topHidden = makeLayer(
      'hidden-top',
      { x: 400, y: 400, width: 160, height: 120, rotation: 0 },
      false
    );

    const handles = getHandlePositions(bottom.transform);
    expect(
      hitTestLayers(handles.rotate, [bottom, topHidden], 'bottom')
    ).toEqual({
      layerId: 'bottom',
      handle: 'rotate',
    });
    expect(hitTestLayers(handles.nw, [bottom, topHidden], 'bottom')).toEqual({
      layerId: 'bottom',
      handle: 'nw',
    });
    expect(
      hitTestLayers({ x: 400, y: 400 }, [bottom, topHidden], null)
    ).toEqual({
      layerId: 'bottom',
      handle: 'move',
    });
    expect(hitTestLayers({ x: 50, y: 50 }, [bottom], 'bottom')).toBeNull();
  });
});
