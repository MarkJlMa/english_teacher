import { HttpError } from './errors.js';

export const PROVIDERS = [
  {
    id: 'openai', name: 'OpenAI', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
  },
  {
    id: 'anthropic', name: 'Anthropic Claude', group: '国际主流', protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-sonnet-4-5',
    suggestedModels: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-5'],
  },
  {
    id: 'gemini', name: 'Google Gemini', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  },
  {
    id: 'deepseek', name: 'DeepSeek 深度求索', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'qwen', name: '通义千问 Qwen', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-plus',
    suggestedModels: ['qwen-plus', 'qwen-turbo', 'qwen-max'],
  },
  {
    id: 'glm', name: '智谱 GLM', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4', defaultModel: 'glm-4-flash',
    suggestedModels: ['glm-4-flash', 'glm-4-plus', 'glm-4.6'],
  },
  {
    id: 'kimi', name: 'Moonshot Kimi', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1', defaultModel: 'moonshot-v1-8k',
    suggestedModels: ['moonshot-v1-8k', 'moonshot-v1-32k', 'kimi-k2-0905-preview'],
  },
  {
    id: 'ark', name: '豆包 · 火山方舟', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', defaultModel: '',
    suggestedModels: ['填入方舟推理接入点 ID（ep-...）'],
    modelHint: '请在方舟控制台创建推理接入点，并填入以 ep- 开头的接入点 ID',
  },
  {
    id: 'minimax', name: 'MiniMax', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.minimaxi.com/v1', defaultModel: 'MiniMax-Text-01',
    suggestedModels: ['MiniMax-Text-01', 'MiniMax-M1'],
  },
  {
    id: 'siliconflow', name: '硅基流动 SiliconFlow', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1', defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    suggestedModels: ['Qwen/Qwen2.5-7B-Instruct', 'deepseek-ai/DeepSeek-V3'],
  },
  {
    id: 'xai', name: 'xAI Grok', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-3-mini',
    suggestedModels: ['grok-3-mini', 'grok-3'],
  },
  {
    id: 'mistral', name: 'Mistral AI', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-large-latest'],
  },
  {
    id: 'groq', name: 'Groq', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768'],
  },
  {
    id: 'openrouter', name: 'OpenRouter', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4.5'],
  },
  {
    id: 'ollama', name: '本地 Ollama', group: '自定义 / 本地', protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1', defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5:7b'],
    keyOptional: true,
  },
  {
    id: 'custom', name: '自定义 OpenAI 兼容端点', group: '自定义 / 本地', protocol: 'openai',
    baseUrl: '', defaultModel: '', suggestedModels: [],
    keyOptional: true,
  },
];

export function getProvider(id) {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function validateBaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const url = new URL(rawUrl.trim());
  const isHttps = url.protocol === 'https:';
  const isLoopback = url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (!isHttps && !isLoopback) {
    throw new Error('Base URL 只允许 https:// 或本机 http://127.0.0.1 / localhost。');
  }
  return url.toString().replace(/\/+$/, '');
}

export function resolveProvider(input, config) {
  const explicit = input && typeof input === 'object';
  if (explicit && (input.apiKey || input.baseUrl || input.model)) {
    const provider = getProvider(input.providerId);
    const protocol = input.protocol || provider?.protocol || 'openai';
    if (protocol !== 'openai' && protocol !== 'anthropic') {
      throw new Error('不支持的上游协议。');
    }
    let baseUrl;
    try {
      baseUrl = validateBaseUrl(input.baseUrl || provider?.baseUrl);
    } catch (error) {
      throw error;
    }
    const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
    const model = typeof input.model === 'string' ? input.model.trim() : (provider?.defaultModel || '');
    if (!baseUrl) throw new Error('请填写 Base URL。');
    if (!model) throw new Error('请填写模型名称。');
    if (!apiKey && !(provider?.keyOptional || input.keyOptional)) {
      throw new Error('请填写 API Key。');
    }
    return { baseUrl, apiKey, model, protocol, source: 'browser' };
  }
  if (!config.llmApiKey) return null;
  return {
    baseUrl: config.llmBaseUrl,
    apiKey: config.llmApiKey,
    model: config.llmModel,
    protocol: 'openai',
    source: 'env',
  };
}

function extractReply(payload, protocol) {
  if (protocol === 'anthropic') {
    const blocks = payload?.content;
    if (!Array.isArray(blocks)) return null;
    return blocks.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n').trim();
  }
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.filter((part) => typeof part?.text === 'string').map((part) => part.text).join('\n');
  }
  return null;
}

export async function callProvider({ provider, messages, upstreamFetch }) {
  const headers = { 'content-type': 'application/json' };
  let url;
  let body;
  if (provider.protocol === 'anthropic') {
    url = `${provider.baseUrl}/messages`;
    headers['x-api-key'] = provider.apiKey;
    headers['anthropic-version'] = '2023-06-01';
    const system = messages.find((m) => m.role === 'system')?.content ?? '';
    // Anthropic requires the first message to be from the user; the opening line is already in system.
    const conversation = messages.filter((m) => m.role !== 'system');
    while (conversation.length && conversation[0].role === 'assistant') conversation.shift();
    body = {
      model: provider.model,
      max_tokens: 1024,
      temperature: 0.7,
      system,
      messages: conversation,
    };
  } else {
    url = `${provider.baseUrl}/chat/completions`;
    headers.authorization = `Bearer ${provider.apiKey}`;
    body = { model: provider.model, messages, temperature: 0.7 };
  }
  const response = await upstreamFetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new HttpError(502, `模型服务返回错误（HTTP ${response.status}），请检查模型名、额度或 Key 后重试。`);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new HttpError(502, '模型返回内容格式不正确（上游响应不是有效 JSON），请重试一轮或换一个模型。');
  }
  return extractReply(payload, provider.protocol);
}
