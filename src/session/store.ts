import { initialSessionState, reduceSession } from './reducer.ts';
import type { Effect, SessionAction, SessionState } from './types.ts';

/**
 * Thin external store around the pure Session reducer.
 * React reads snapshots through useSyncExternalStore; adapters execute the returned effects.
 */
export interface SessionStore {
  getState(): SessionState;
  subscribe(listener: () => void): () => void;
  dispatch(action: SessionAction): Effect[];
}

export function createSessionStore(initial: SessionState = initialSessionState): SessionStore {
  let state = initial;
  const listeners = new Set<() => void>();

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch(action) {
      const result = reduceSession(state, action);
      if (result.state !== state) {
        state = result.state;
        for (const listener of [...listeners]) listener();
      }
      return result.effects;
    },
  };
}
