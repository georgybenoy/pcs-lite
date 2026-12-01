import type { DesignLayer } from '../types/customization';

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export const MAX_HISTORY_ENTRIES = 60;

export function createHistory<T>(initialPresent: T): HistoryState<T> {
  return {
    past: [],
    present: initialPresent,
    future: [],
  };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  nextPresent: T,
  maxEntries = MAX_HISTORY_ENTRIES
): HistoryState<T> {
  if (Object.is(state.present, nextPresent)) {
    return state;
  }

  const nextPast = [...state.past, state.present];
  if (nextPast.length > maxEntries) {
    nextPast.splice(0, nextPast.length - maxEntries);
  }

  return {
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

/**
 * Replaces the current present snapshot without adding a new undo step.
 * Used during live pointer drag or rapid grouped typing bursts.
 */
export function replacePresent<T>(
  state: HistoryState<T>,
  nextPresent: T
): HistoryState<T> {
  return {
    ...state,
    present: nextPresent,
  };
}

/**
 * Commits an explicit baseline -> next transition as a single history step.
 * Ideal for grouping an entire pointer drag, resize, or rotate gesture.
 */
export function commitSnapshot<T>(
  state: HistoryState<T>,
  beforeSnapshot: T,
  afterSnapshot: T,
  maxEntries = MAX_HISTORY_ENTRIES
): HistoryState<T> {
  const nextPast = [...state.past, beforeSnapshot];
  if (nextPast.length > maxEntries) {
    nextPast.splice(0, nextPast.length - maxEntries);
  }

  return {
    past: nextPast,
    present: afterSnapshot,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) {
    return state;
  }

  const previous = state.past[state.past.length - 1]!;
  const nextPast = state.past.slice(0, -1);

  return {
    past: nextPast,
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) {
    return state;
  }

  const next = state.future[0]!;
  const nextFuture = state.future.slice(1);

  return {
    past: [...state.past, state.present],
    present: next,
    future: nextFuture,
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

/**
 * Reorders a layer by moving it one step forward (towards top of stack) or backward.
 */
export function moveLayerOrder(
  layers: readonly DesignLayer[],
  layerId: string,
  direction: 'forward' | 'backward'
): DesignLayer[] {
  const index = layers.findIndex((l) => l.id === layerId);
  if (index === -1) return [...layers];

  const targetIndex = direction === 'forward' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= layers.length) {
    return [...layers];
  }

  const copy = [...layers];
  const [item] = copy.splice(index, 1);
  if (item) {
    copy.splice(targetIndex, 0, item);
  }
  return copy;
}
