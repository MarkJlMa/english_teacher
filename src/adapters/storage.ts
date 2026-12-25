import type { ProviderConfig } from '../session/types.ts';

export const PROVIDER_STORAGE_KEY = 'english_teacher_provider_v1';

export interface ProviderStorage {
  load(): ProviderConfig | null;
  save(config: ProviderConfig): void;
  clear(): void;
}

function normalizeConfig(raw: unknown): ProviderConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.providerId !== 'string' || !value.providerId) return null;
  return {
    providerId: value.providerId,
    protocol: value.protocol === 'anthropic' ? 'anthropic' : 'openai',
    baseUrl: typeof value.baseUrl === 'string' ? value.baseUrl : '',
    model: typeof value.model === 'string' ? value.model : '',
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : '',
    keyOptional: Boolean(value.keyOptional),
  };
}

/** The API key and Provider choice live only in this browser's localStorage. */
export function createProviderStorage(getStorage: () => Storage = () => window.localStorage): ProviderStorage {
  return {
    load() {
      try {
        const raw = getStorage().getItem(PROVIDER_STORAGE_KEY);
        return raw ? normalizeConfig(JSON.parse(raw)) : null;
      } catch {
        return null;
      }
    },
    save(config) {
      getStorage().setItem(PROVIDER_STORAGE_KEY, JSON.stringify(config));
    },
    clear() {
      getStorage().removeItem(PROVIDER_STORAGE_KEY);
    },
  };
}
