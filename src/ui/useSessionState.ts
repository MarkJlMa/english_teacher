import { useSyncExternalStore } from 'react';
import type { SessionStore } from '../session/store.ts';
import type { SessionState } from '../session/types.ts';

export function useSessionState(store: SessionStore): SessionState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
