import { useState } from 'react';
import type {
  ProviderConfig,
  ProviderInfo,
  SessionAction,
} from '../session/types.ts';

interface SettingsModalProps {
  providers: ProviderInfo[];
  providerConfig: ProviderConfig | null;
  dispatch(action: SessionAction): void;
  onSave(config: ProviderConfig): boolean;
  onClearKey(): void;
  onReset(): void;
}

interface SettingsForm {
  providerId: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

const DEFAULT_HINT =
  '不同厂商、不同模型对 JSON 结构化输出的稳定性差异很大；若仍报格式错误，优先换用上方列表中的较新模型。Key 只存本浏览器，不写入项目文件或第三方服务。';

function initialForm(config: ProviderConfig | null, providers: ProviderInfo[]): SettingsForm {
  const provider = providers.find((item) => item.id === config?.providerId) ?? providers[0];
  return {
    providerId: provider?.id ?? '',
    baseUrl: config !== null ? config.baseUrl : (provider?.baseUrl ?? ''),
    model: config !== null ? config.model : (provider?.defaultModel ?? ''),
    apiKey: config?.apiKey ?? '',
  };
}

export function SettingsModal({
  providers,
  providerConfig,
  dispatch,
  onSave,
  onClearKey,
  onReset,
}: SettingsModalProps) {
  const [form, setForm] = useState<SettingsForm>(() => initialForm(providerConfig, providers));
  const [showKey, setShowKey] = useState(false);

  const selected = providers.find((item) => item.id === form.providerId) ?? providers[0];
  const modelOptions = (selected?.suggestedModels ?? []).filter(
    (model) => !/[\u3400-\u9fff]/.test(model),
  );
  const customModel = !modelOptions.includes(form.model.trim());

  const groups: { group: string; items: ProviderInfo[] }[] = [];
  for (const provider of providers) {
    let entry = groups.find((item) => item.group === provider.group);
    if (!entry) {
      entry = { group: provider.group, items: [] };
      groups.push(entry);
    }
    entry.items.push(provider);
  }

  function applyProvider(providerId: string) {
    const provider = providers.find((item) => item.id === providerId) ?? providers[0];
    if (!provider) return;
    setForm((current) => ({
      ...current,
      providerId: provider.id,
      baseUrl: provider.baseUrl,
      model: provider.defaultModel,
    }));
  }

  function handleModelSelect(value: string) {
    if (value === '__custom__') {
      setForm((current) => ({
        ...current,
        model: modelOptions.includes(current.model.trim()) ? '' : current.model,
      }));
      return;
    }
    setForm((current) => ({ ...current, model: value }));
  }

  function handleSave() {
    const preset = providers.find((item) => item.id === form.providerId);
    onSave({
      providerId: form.providerId,
      protocol: preset?.protocol ?? 'openai',
      baseUrl: form.baseUrl.trim(),
      model: form.model.trim(),
      apiKey: form.apiKey.trim(),
      keyOptional: Boolean(preset?.keyOptional),
    });
  }

  function handleClearKey() {
    setForm((current) => ({ ...current, apiKey: '' }));
    onClearKey();
  }

  return (
    <div
      className="modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) dispatch({ type: 'settingsClosed' });
      }}
    >
      <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-head">
          <h2 id="settings-title">模型设置</h2>
          <button
            className="btn btn-subtle"
            type="button"
            onClick={() => dispatch({ type: 'settingsClosed' })}
          >
            关闭
          </button>
        </div>
        <p className="modal-intro">
          选择任意主流大模型厂商并填入自己的 Key。配置只存在本浏览器，由本地代理直接转发到所选厂商。
        </p>
        <div className="field">
          <label htmlFor="setting-provider">Provider</label>
          <select
            id="setting-provider"
            value={form.providerId}
            onChange={(event) => applyProvider(event.target.value)}
          >
            {groups.map(({ group, items }) => (
              <optgroup key={group} label={group}>
                {items.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="setting-base-url">Base URL</label>
            <input
              id="setting-base-url"
              type="text"
              placeholder="https://..."
              autoComplete="off"
              value={form.baseUrl}
              onChange={(event) =>
                setForm((current) => ({ ...current, baseUrl: event.target.value }))
              }
            />
          </div>
          <div className="field">
            <label htmlFor="setting-model">
              模型{' '}
              <span className="protocol-tag">
                {selected ? (selected.protocol === 'anthropic' ? 'Anthropic' : 'OpenAI 兼容') : ''}
              </span>
            </label>
            <select
              id="setting-model"
              value={customModel ? '__custom__' : form.model.trim()}
              onChange={(event) => handleModelSelect(event.target.value)}
            >
              {modelOptions.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
              <option value="__custom__">
                {modelOptions.length ? '自定义模型名…' : '自定义（按厂商要求填写）'}
              </option>
            </select>
            {customModel ? (
              <input
                id="setting-model-custom"
                type="text"
                aria-label="自定义模型名"
                placeholder="填入厂商模型 ID 或接入点 ID"
                autoComplete="off"
                value={form.model}
                onChange={(event) =>
                  setForm((current) => ({ ...current, model: event.target.value }))
                }
              />
            ) : null}
          </div>
        </div>
        <div className="field">
          <label htmlFor="setting-api-key">API Key</label>
          <div className="key-row">
            <input
              id="setting-api-key"
              type={showKey ? 'text' : 'password'}
              placeholder="填入所选厂商的 API Key"
              autoComplete="off"
              value={form.apiKey}
              onChange={(event) =>
                setForm((current) => ({ ...current, apiKey: event.target.value }))
              }
            />
            <button
              className="btn btn-subtle"
              type="button"
              onClick={() => setShowKey((current) => !current)}
            >
              {showKey ? '隐藏' : '显示'}
            </button>
          </div>
        </div>
        <div className="setting-hint">{selected?.modelHint || DEFAULT_HINT}</div>
        <div className="modal-actions">
          <button className="btn btn-primary" type="button" onClick={handleSave}>
            保存设置
          </button>
          <button className="btn btn-subtle" type="button" onClick={handleClearKey}>
            清除 Key
          </button>
          <button className="btn btn-ghost" type="button" onClick={onReset}>
            恢复 .env 兜底
          </button>
        </div>
      </div>
    </div>
  );
}
