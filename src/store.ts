import { useSyncExternalStore } from 'react';

import type { Result } from './types.ts';

/** What the panel and its tab title show. Kept here, because a write to Storybook's own state redraws the whole window. */
export interface State {
  result: Result | null;
  running: boolean;
  highlight: boolean;
}

let state: State = { result: null, running: true, highlight: true };
const listeners = new Set<() => void>();

export function update(change: Partial<State>): void {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useStore = (): State => useSyncExternalStore(subscribe, () => state);
