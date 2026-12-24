import { loadConfig } from './config.js';
import { createServer } from './app.js';

const config = loadConfig();
const server = createServer({ config, upstreamFetch: fetch });

server.listen(config.port, '127.0.0.1', () => {
  console.log(`English Teacher running at http://127.0.0.1:${config.port}`);
  if (!config.llmApiKey) {
    console.warn('Warning: LLM_API_KEY is not set. Copy .env.example to .env and fill it in.');
  }
});
