import { getScenario } from './scenarios.js';
import { buildSystemPrompt } from './prompt.js';
import { resolveProvider, callProvider } from './providers.js';
import { HttpError } from './errors.js';

export const MAX_TURNS = 10;
const CJK = /[\u3400-\u9fff]/;

function stripCodeFences(text) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  return fenced ? fenced[1].trim() : text;
}

function escapeControlCharsInStrings(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        inString = false;
        out += ch;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
      continue;
    }
    if (ch === '"') inString = true;
    out += ch;
  }
  return out;
}

function stripTrailingCommas(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let next = i + 1;
      while (next < text.length && /\s/.test(text[next])) next += 1;
      if (text[next] === '}' || text[next] === ']') continue;
    }
    out += ch;
  }
  return out;
}

function firstBalancedObject(text) {
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Models often wrap JSON in prose, code fences, trailing commas, or raw newlines. */
function parseModelJson(content) {
  const raw = String(content ?? '').trim();
  if (!raw) return null;
  const candidate = stripCodeFences(raw);
  const balanced = firstBalancedObject(candidate);
  const attempts = [candidate];
  if (balanced) {
    attempts.push(balanced);
    attempts.push(stripTrailingCommas(escapeControlCharsInStrings(balanced)));
  }
  attempts.push(stripTrailingCommas(escapeControlCharsInStrings(candidate)));
  for (const text of attempts) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // try the next repair strategy
    }
  }
  return null;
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

  if (content === null || content === undefined) {
    throw new HttpError(502, '模型返回内容格式不正确（上游返回结构异常），请重试一轮或换一个模型。');
  }

  let parsed = parseModelJson(content);
  if (!parsed) {
    console.warn('[chat] 首轮输出不是 JSON，尝试一次结构修复:', String(content).slice(0, 300));
    const repairMessages = [
      ...messages,
      { role: 'assistant', content: String(content).slice(0, 1200) },
      {
        role: 'user',
        content:
          'Your previous response was plain text, not a JSON object. Output ONLY one JSON object with exactly two keys: {"teacherReply": string, "expressionPairs": [{"learner": string, "teacher": string}]}. No prose, no markdown, no Chinese.',
      },
    ];
    try {
      const repaired = await callProvider({ provider, messages: repairMessages, upstreamFetch });
      if (repaired) {
        parsed = parseModelJson(repaired);
        if (parsed) content = repaired;
      }
    } catch (error) {
      console.warn('[chat] 结构修复请求失败:', error instanceof Error ? error.message : String(error));
    }
  }

  if (!parsed) {
    const snippet = String(content).replace(/\s+/g, ' ').trim().slice(0, 80);
    console.warn('[chat] 模型输出无法解析为 JSON:', String(content).slice(0, 600));
    throw new HttpError(
      502,
      `模型返回内容格式不正确（未能解析 JSON${snippet ? `，模型输出开头：${snippet}` : ''}），请重试一轮或换一个模型。`,
    );
  }
  if (typeof parsed.teacherReply !== 'string' || !parsed.teacherReply.trim()) {
    console.warn('[chat] 模型输出缺少 teacherReply:', String(content).slice(0, 600));
    throw new HttpError(502, '模型返回内容格式不正确（缺少 teacherReply），请重试一轮或换一个模型。');
  }
  const teacherReply = parsed.teacherReply.trim();
  if (CJK.test(teacherReply)) {
    console.warn('[chat] 老师回复混入中文:', teacherReply.slice(0, 300));
    throw new HttpError(502, '模型返回内容格式不正确（老师回复混入中文），请重试一轮或换一个模型。');
  }
  return {
    teacherReply,
    expressionPairs: normalizePairs(parsed.expressionPairs),
  };
}
