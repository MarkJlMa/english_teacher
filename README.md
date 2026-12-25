# English Teacher

A local, LLM-backed English scenario speaking teacher. Choose a Teacher Persona, pick a built-in Scenario, speak English to the Teacher, and get implicit in-character Correction plus a running list of Expression Pairs.

## Run locally

Requires Node 22+ and `npm install`.

### Development (two processes)

```
npm install
npm run dev
```

Vite serves the React client on the printed URL (by default `http://localhost:5173`) and proxies `/api/*` to the local Node proxy on `127.0.0.1:3000`.

### Production (one process)

```
npm install
npm run build
npm start
```

The Node proxy serves the built `dist/` client and `/api/*` together at `http://127.0.0.1:3000`.

Open the app in Chrome or Edge for voice input. Other browsers fall back to typing. Click **模型设置**, choose a Provider (OpenAI, Anthropic, Gemini, DeepSeek, Qwen, GLM, Kimi, Ark, MiniMax, SiliconFlow, xAI, Mistral, Groq, OpenRouter, local Ollama, or a custom OpenAI-compatible endpoint), pick one of that vendor's current models from the dropdown (or choose **自定义模型名…**), enter your API key, then save. Model IDs in the catalog are refreshed against vendor docs; different vendors and models vary significantly in JSON output reliability.

Click **获取模型列表** in the model settings to pull the full live model list from the vendor's `/models` endpoint (OpenAI-compatible and Anthropic protocols); if a vendor does not expose it, the curated dropdown and custom model name remain available. The proxy requests native JSON mode by default (with a one-time fallback if a vendor rejects `response_format` / `output_config`) and retries once with a strict repair prompt if a model still replies in plain text.

The key is stored in this browser's `localStorage` (`english_teacher_provider_v1`) and sent only to the loopback proxy and the chosen Provider. As a fallback, `.env` (see `.env.example`) still works when no browser key is set.

## Tests and typecheck

```
npm test
npm run typecheck
```

`npm test` runs `test/api.test.js` (HTTP `/api/chat` contract with a stubbed upstream LLM) and `test/session.test.ts` (Session state machine effects and transitions). No key or network is required.

## Architecture

- `src/session/` — host-independent Session reducer, selectors, and thin external store.
- `src/adapters/` — browser Speech (TTS + `SpeechRecognition`), Transport (`/api/*`), Provider Storage, Assets, EffectRunner, and client wiring.
- `src/ui/` — React views driven by `useSyncExternalStore`.
- `server/` — Node 22 native ESM proxy, uncompiled; serves `/api/*` and (in production) `dist/`.
- `public/assets/` — local Teacher Persona portraits.

## Docs

- `GLOSSARY.md` — canonical domain vocabulary
- `docs/adr/` — architectural decisions
- `.scratch/scenario-speaking-tutor/spec.md` — implementation spec
