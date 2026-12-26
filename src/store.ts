import { useSyncExternalStore } from 'react';

import { ADDON_ID } from './constants.ts';
import type { Result } from './types.ts';

/** Kept here, because a write to Storybook's own state redraws the whole window. */
export interface State {
  result: Result | null;
  /** Both directions are shown. Remembered in this browser. */
  both: boolean;
  /** The row of the panel whose elements are outlined. */
  selected: string | null;
}

const stored = (): string | null => {
  try {
    return localStorage.getItem(ADDON_ID);
  } catch {
    return null;
  }
};

let state: State = { result: null, both: stored() !== 'one', selected: null };
const listeners = new Set<() => void>();

export function update(change: Partial<State>): void {
  state = { ...state, ...change };
  if (change.both !== undefined) {
    try {
      localStorage.setItem(ADDON_ID, change.both ? 'both' : 'one');
    } catch {
      // A browser that keeps nothing shows both directions again next time.
    }
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useStore = (): State => useSyncExternalStore(subscribe, () => state);
