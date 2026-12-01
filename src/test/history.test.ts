import { describe, expect, it } from 'vitest';
import type { DesignLayer } from '../types/customization';
import {
  canRedo,
  canUndo,
  commitSnapshot,
  createHistory,
  moveLayerOrder,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../services/history';

function makeLayer(id: string): DesignLayer {
  return {
    id,
    type: 'text',
    name: id,
    visible: true,
    transform: { x: 400, y: 400, width: 120, height: 40, rotation: 0 },
    text: {
      content: id,
      fontFamily: 'sans-serif',
      fontSize: 28,
      fontWeight: '600',
      color: '#171717',
      align: 'center',
    },
  };
}

describe('Undo/Redo history and layer ordering', () => {
  it('supports push, undo, redo, and clears future stack on new branch edit', () => {
    let history = createHistory({ colorwayId: 'white', layers: [makeLayer('l1')] });
    expect(canUndo(history)).toBe(false);
    expect(canRedo(history)).toBe(false);

    history = pushHistory(history, {
      colorwayId: 'black',
      layers: [makeLayer('l1')],
    });
    expect(canUndo(history)).toBe(true);
    expect(history.present.colorwayId).toBe('black');

    history = undoHistory(history);
    expect(history.present.colorwayId).toBe('white');
    expect(canRedo(history)).toBe(true);

    history = redoHistory(history);
    expect(history.present.colorwayId).toBe('black');

    // Undo then branch with new edit clears redo stack
    history = undoHistory(history);
    history = pushHistory(history, {
      colorwayId: 'navy',
      layers: [makeLayer('l1')],
    });
    expect(canRedo(history)).toBe(false);
    expect(history.present.colorwayId).toBe('navy');
  });

  it('commits a multi-step pointer drag as a single grouped history entry', () => {
    const initial = { colorwayId: 'white', layers: [makeLayer('l1')] };
    const afterDrag = {
      colorwayId: 'white',
      layers: [
        {
          ...makeLayer('l1'),
          transform: { x: 460, y: 430, width: 120, height: 40, rotation: 0 },
        },
      ],
    };

    const history = commitSnapshot(createHistory(initial), initial, afterDrag);
    expect(history.past).toHaveLength(1);
    const undone = undoHistory(history);
    expect(undone.present.layers[0]?.transform.x).toBe(400);
  });

  it('moves layers forward and backward within stack bounds', () => {
    const layers = [makeLayer('a'), makeLayer('b'), makeLayer('c')];

    const movedForward = moveLayerOrder(layers, 'a', 'forward');
    expect(movedForward.map((l) => l.id)).toEqual(['b', 'a', 'c']);

    const movedBackward = moveLayerOrder(movedForward, 'c', 'backward');
    expect(movedBackward.map((l) => l.id)).toEqual(['b', 'c', 'a']);

    // Out-of-bounds moves preserve order
    expect(moveLayerOrder(layers, 'c', 'forward').map((l) => l.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(moveLayerOrder(layers, 'a', 'backward').map((l) => l.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
