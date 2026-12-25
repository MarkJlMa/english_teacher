import { createSessionStore } from '../session/store.ts';
import type { SessionStore } from '../session/store.ts';
import type { ProviderConfig, SessionAction } from '../session/types.ts';
import { createEffectRunner } from './effectRunner.ts';
import type { EffectRunner } from './effectRunner.ts';
import { createSpeechAdapter } from './speech.ts';
import { createProviderStorage } from './storage.ts';
import type { ProviderStorage } from './storage.ts';
import { createTransport } from './transport.ts';
import type { Transport } from './transport.ts';

const STORAGE_ERROR = '无法写入浏览器本地存储，请检查浏览器隐私设置。';

export interface SessionClient {
  store: SessionStore;
  dispatch(action: SessionAction): void;
  bootstrap(): Promise<void>;
  readonly speechSupported: boolean;
  /** Persists the browser Provider config; returns false (and shows an error) when storage fails. */
  saveProviderConfig(config: ProviderConfig): boolean;
  clearProviderKey(): void;
  resetProviderConfig(): void;
  fetchModels(config: ProviderConfig): Promise<string[]>;
}

export interface SessionClientDeps {
  transport?: Transport;
  storage?: ProviderStorage;
}

/** Wires the pure Session store to browser adapters (speech, transport, localStorage). */
export function createSessionClient(deps: SessionClientDeps = {}): SessionClient {
  const store = createSessionStore();
  const transport = deps.transport ?? createTransport();
  const storage = deps.storage ?? createProviderStorage();

  let runner: EffectRunner | null = null;
  const speech = createSpeechAdapter((action) => runner?.dispatch(action));
  runner = createEffectRunner({ store, speech, transport });
  const activeRunner = runner;

  return {
    store,
    dispatch(action) {
      activeRunner.dispatch(action);
    },
    speechSupported: speech.recognitionSupported,
    saveProviderConfig(config) {
      try {
        storage.save(config);
      } catch {
        activeRunner.dispatch({ type: 'errorRaised', message: STORAGE_ERROR });
        return false;
      }
      activeRunner.dispatch({ type: 'settingsSaved', config });
      return true;
    },
    clearProviderKey() {
      const current = store.getState().providerConfig;
      if (current) {
        try {
          storage.save({ ...current, apiKey: '' });
        } catch {
          activeRunner.dispatch({ type: 'errorRaised', message: STORAGE_ERROR });
        }
      }
      activeRunner.dispatch({ type: 'providerKeyCleared' });
    },
    resetProviderConfig() {
      try {
        storage.clear();
      } catch {
        activeRunner.dispatch({ type: 'errorRaised', message: STORAGE_ERROR });
      }
      activeRunner.dispatch({ type: 'providerConfigReset' });
    },
    fetchModels(config) {
      return transport.listModels({ provider: config });
    },
    async bootstrap() {
      if (!speech.recognitionSupported) {
        activeRunner.dispatch({ type: 'speechUnsupported' });
      }
      try {
        const { catalog, envHasKey } = await transport.loadCatalog();
        activeRunner.dispatch({
          type: 'catalogLoaded',
          catalog,
          envHasKey,
          providerConfig: storage.load(),
        });
      } catch {
        activeRunner.dispatch({ type: 'catalogFailed' });
      }
    },
  };
}
