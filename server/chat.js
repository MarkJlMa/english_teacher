import { getScenario } from './scenarios.js';
import { buildSystemPrompt } from './prompt.js';
import { resolveProvider, callProvider } from './providers.js';
import { HttpError } from './errors.js';

export const MAX_TURNS = 10;
const CJK = /[\u3400-\u9fff]/;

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

  let provider;
  try {
    provider = resolveProvider(body.provider, config);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  if (!provider) {
    throw new HttpError(503, '尚未配置模型：请在网页右上角「模型设置」中选择 Provider 并填写 API Key，或在 .env 中配置 LLM_API_KEY。');
  }

  const messages = [
    { role: 'system', content: buildSystemPrompt({ scenario }) },
    ...turns,
  ];

  let content;
  try {
    content = await callProvider({ provider, messages, upstreamFetch });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, '模型服务暂时无法连接，请检查 Base URL 与网络后重试。');
  }

  try {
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
