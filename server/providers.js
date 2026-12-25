import { HttpError } from './errors.js';

export const PROVIDERS = [
  {
    id: 'openai', name: 'OpenAI', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-6.2-sol',
    suggestedModels: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna', 'gpt-5.5-2026-04-23'],
  },
  {
    id: 'anthropic', name: 'Anthropic Claude', group: '国际主流', protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-sonnet-5-6',
    suggestedModels: ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'],
  },
  {
    id: 'gemini', name: 'Google Gemini', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-4-neon',
    suggestedModels: ['gemini-4-neon', 'gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
    modelHint: 'Gemini 2.5 系列已弃用并自动路由；推荐 Gemini 4 或 3.8 系列。',
  },
  {
    id: 'deepseek', name: 'DeepSeek 深度求索', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-flash',
    suggestedModels: ['deepseek-flash', 'deepseek-v4-pro'],
    modelHint: '旧名 deepseek-chat / deepseek-reasoner 已于 2026 年 7 月弃用，请使用当前 V4 系列。',
  },
  {
    id: 'qwen', name: '通义千问 Qwen', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen3.8-flash',
    suggestedModels: ['qwen4-max', 'qwen3.8-max-0902', 'qwen3.8-flash', 'qwen3.7-plus'],
  },
  {
    id: 'glm', name: '智谱 GLM', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4', defaultModel: 'glm-5.3-flash',
    suggestedModels: ['glm-5.4', 'glm-5.3', 'glm-5.3-flash', 'glm-5.2'],
    modelHint: 'GLM-5.3 起始终开启思考，不再支持 thinking.type=disabled。',
  },
  {
    id: 'kimi', name: 'Moonshot Kimi', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.moonshot.ai/v1', defaultModel: 'kimi-k3.1-pro',
    suggestedModels: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3'],
    modelHint: '旧 moonshot-v1 与 kimi-k2 系列已下线，请使用 K3 系列。',
  },
  {
    id: 'ark', name: '豆包 · 火山方舟', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', defaultModel: '',
    suggestedModels: ['doubao-seed-2-2-turbo-261215', 'doubao-seed-evolving', 'doubao-seed-2-1-pro-260915', 'doubao-seed-2-1-lite-260915', 'deepseek-v4-1-flash-261214'],
    modelHint: '可直接选预置模型 ID；若你在方舟创建了自定义推理接入点，请改填 ep- 开头的 Endpoint ID。',
  },
  {
    id: 'minimax', name: 'MiniMax', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.minimax.cn/v1', defaultModel: 'MiniMax-M4',
    suggestedModels: ['MiniMax-M4', 'MiniMax-M4-Highspeed', 'MiniMax-M3.1-Flash', 'MiniMax-M3'],
  },
  {
    id: 'siliconflow', name: '硅基流动 SiliconFlow', group: '国内主流', protocol: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1', defaultModel: 'deepseek-ai/DeepSeek-V4.1-Flash',
    suggestedModels: ['deepseek-ai/DeepSeek-V4.1-Flash', 'deepseek-ai/DeepSeek-V4.1-Flash-1214', 'zai-org/GLM-5.3', 'zai-org/GLM-5.3-Flash', 'Qwen/Qwen3.8-27B'],
  },
  {
    id: 'xai', name: 'xAI Grok', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-4.7',
    suggestedModels: ['grok-4.7', 'grok-4.6', 'grok-4.5'],
  },
  {
    id: 'mistral', name: 'Mistral AI', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-5-flash',
    suggestedModels: ['mistral-5-flash', 'mistral-5-nano', 'mistral-large-latest', 'mistral-small-latest'],
  },
  {
    id: 'groq', name: 'Groq', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'qwen/qwen3.8-27b',
    suggestedModels: ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
    modelHint: 'Llama 系列在 Groq 上已下线或受限，请使用列表中当前在售模型。',
  },
  {
    id: 'openrouter', name: 'OpenRouter', group: '国际主流', protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1', defaultModel: '~openai/gpt-latest',
    suggestedModels: ['~openai/gpt-latest', 'anthropic/claude-sonnet-4', 'mistralai/mistral-5-flash'],
    modelHint: 'OpenRouter 模型 slug 变动很快，可在 openrouter.ai/models 或 GET /api/v1/models 查最新 ID，也可直接自定义填写。',
  },
  {
    id: 'ollama', name: '本地 Ollama', group: '自定义 / 本地', protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1', defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5:7b'],
    modelHint: '本地模型名以 ollama list 输出为准；小模型更可能出现 JSON 格式不稳定。',
    keyOptional: true,
  },
  {
    id: 'custom', name: '自定义 OpenAI 兼容端点', group: '自定义 / 本地', protocol: 'openai',
    baseUrl: '', defaultModel: '', suggestedModels: [],
    modelHint: '填写任意 OpenAI 兼容端点的 Base URL 与模型名；Key 仅存本浏览器。',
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
