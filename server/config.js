import fs from 'node:fs';
import path from 'node:path';

export function loadDotEnv(filePath) {
  const values = {};
  if (!fs.existsSync(filePath)) return values;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

export function loadConfig(env = process.env, dotenvPath = path.resolve(process.cwd(), '.env')) {
  const fileValues = loadDotEnv(dotenvPath);
  const get = (key, fallback = '') => env[key] ?? fileValues[key] ?? fallback;
  return {
    llmBaseUrl: get('LLM_BASE_URL', 'https://api.openai.com/v1').replace(/\/+$/, ''),
    llmApiKey: get('LLM_API_KEY'),
    llmModel: get('LLM_MODEL', 'gpt-4o-mini'),
    port: Number(get('PORT', '3000')),
  };
}
