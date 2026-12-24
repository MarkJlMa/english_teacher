import { getScenario } from './scenarios.js';
import { buildSystemPrompt } from './prompt.js';

export const MAX_TURNS = 10;
const CJK = /[\u3400-\u9fff]/;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseModelJson(content) {
  const trimmed = String(content).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(trimmed);
}

function normalizePairs(pairs) {
  if (!Array.isArray(pairs)) return [];
  return pairs
    .filter((pair) => pair && typeof pair.learner === 'string' && typeof pair.teacher === 'string')
    .filter((pair) => !CJK.test(pair.learner) && !CJK.test(pair.teacher))
    .map((pair) => ({ learner: pair.learner.trim(), teacher: pair.teacher.trim() }))
    .filter((pair) => pair.learner && pair.teacher && pair.learner !== pair.teacher)
    .slice(0, 1);
}

export async function handleChat({ body, config, upstreamFetch = fetch }) {
  if (!body || typeof body !== 'object') {
    throw new HttpError(400, '请求格式不正确。');
  }
  const scenario = getScenario(body.scenarioId);
  if (!scenario) {
    throw new HttpError(400, '未知的情景，请重新选择一个情景。');
  }
  if (!Array.isArray(body.turns)) {
    throw new HttpError(400, '对话轮次格式不正确。');
  }
  const turns = body.turns.slice(-MAX_TURNS).map((turn) => {
    if (!turn || (turn.role !== 'learner' && turn.role !== 'teacher') || typeof turn.content !== 'string') {
      throw new HttpError(400, '对话轮次格式不正确。');
    }
    return { role: turn.role === 'teacher' ? 'assistant' : 'user', content: turn.content };
  });
  if (turns.length === 0 || turns[turns.length - 1].role !== 'user') {
    return { teacherReply: scenario.openingLine, expressionPairs: [] };
  }

  if (!config.llmApiKey) {
    throw new HttpError(503, '尚未配置 API Key：请在项目根目录的 .env 中填写 LLM_API_KEY 后重启服务。');
  }

  const messages = [
    { role: 'system', content: buildSystemPrompt({ scenario }) },
    ...turns,
  ];

  let response;
  try {
    response = await upstreamFetch(`${config.llmBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.llmApiKey}`,
      },
      body: JSON.stringify({
        model: config.llmModel,
        messages,
        temperature: 0.7,
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new HttpError(502, '模型服务暂时无法连接，请检查网络或 .env 中的 LLM_BASE_URL 后重试。');
  }

  if (!response.ok) {
    throw new HttpError(502, `模型服务返回错误（HTTP ${response.status}），请稍后重试或检查 .env 配置。`);
  }

  let payload;
  try {
    payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    const parsed = parseModelJson(content);
    if (typeof parsed.teacherReply !== 'string' || !parsed.teacherReply.trim() || CJK.test(parsed.teacherReply)) {
      throw new Error('invalid teacherReply');
    }
    return {
      teacherReply: parsed.teacherReply.trim(),
      expressionPairs: normalizePairs(parsed.expressionPairs),
    };
  } catch {
    throw new HttpError(502, '模型返回内容格式不正确，请重试一轮。');
  }
}
