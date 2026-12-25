import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleChat } from './chat.js';
import { HttpError } from './errors.js';
import { SCENARIOS, PERSONAS } from './scenarios.js';
import { PROVIDERS, fetchModelList, resolveProviderForModelList } from './providers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : pathname;
  let decoded;
  try {
    decoded = decodeURIComponent(requested);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const filePath = path.resolve(webRoot, `.${decoded}`);
  if (filePath !== webRoot && !filePath.startsWith(webRoot + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  });
}

export function createServer({ config, upstreamFetch = fetch }) {
  return http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;

    if (pathname === '/api/chat' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 1_000_000) {
          sendJson(res, 413, { error: '请求内容过大。' });
          return;
        }
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: '请求不是有效的 JSON。' });
        return;
      }
      try {
        const result = await handleChat({ body, config, upstreamFetch });
        sendJson(res, 200, result);
      } catch (error) {
        if (error instanceof HttpError) {
          sendJson(res, error.status, { error: error.message });
          return;
        }
        sendJson(res, 500, { error: '服务内部错误，请稍后重试。' });
      }
      return;
    }

    if (pathname === '/api/catalog' && req.method === 'GET') {
      sendJson(res, 200, { personas: PERSONAS, scenarios: SCENARIOS, providers: PROVIDERS });
      return;
    }

    if (pathname === '/api/config-status' && req.method === 'GET') {
      sendJson(res, 200, { hasEnvKey: Boolean(config.llmApiKey), envModel: config.llmModel });
      return;
    }

    if (pathname === '/api/models' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 100_000) {
          sendJson(res, 413, { error: '请求内容过大。' });
          return;
        }
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: '请求不是有效的 JSON。' });
        return;
      }
      let provider;
      try {
        provider = resolveProviderForModelList(body.provider);
      } catch (error) {
        sendJson(res, 400, { error: error.message });
        return;
      }
      try {
        const models = await fetchModelList({ provider, upstreamFetch });
        sendJson(res, 200, { models });
      } catch (error) {
        if (error instanceof HttpError) {
          sendJson(res, error.status, { error: error.message });
          return;
        }
        sendJson(res, 502, { error: '无法获取模型列表，请稍后重试或直接填写模型名。' });
      }
      return;
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(req, res, pathname);
      return;
    }

    res.writeHead(405);
    res.end('Method not allowed');
  });
}
