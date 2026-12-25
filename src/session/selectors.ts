import type { ProviderPayload, SessionState } from './types.ts';

/**
 * Mirrors the browser Provider configuration into the payload sent to POST /api/chat.
 * Returns undefined when there is no usable browser config, so the server falls back to .env.
 */
export function providerPayloadFor(state: SessionState): ProviderPayload | undefined {
  const cfg = state.providerConfig;
  if (!cfg) return undefined;
  const preset = state.catalog?.providers.find((provider) => provider.id === cfg.providerId);
  const keyOptional = Boolean(preset?.keyOptional || cfg.keyOptional);
  if (!cfg.apiKey && !keyOptional) return undefined;
  return {
    providerId: cfg.providerId,
    protocol: cfg.protocol || preset?.protocol || 'openai',
    baseUrl: cfg.baseUrl || preset?.baseUrl || '',
    apiKey: cfg.apiKey || '',
    model: cfg.model || preset?.defaultModel || '',
    keyOptional,
  };
}

export interface ProviderBadge {
  text: string;
  configured: boolean;
}

export function providerBadgeFor(state: SessionState): ProviderBadge {
  const cfg = state.providerConfig;
  const preset = state.catalog?.providers.find((provider) => provider.id === cfg?.providerId);
  const provider = providerPayloadFor(state);
  if (provider && provider.model) {
    return { text: `${preset?.name || cfg?.providerId} · ${provider.model}`, configured: true };
  }
  if (provider) {
    return { text: `${preset?.name || cfg?.providerId} · 待填模型`, configured: true };
  }
  return {
    text: state.envHasKey ? '使用 .env 配置' : '未配置模型 · 点击设置',
    configured: false,
  };
}
