# English Teacher

A local, LLM-backed English scenario speaking teacher. Choose a Teacher Persona, pick a built-in Scenario, speak English to the Teacher, and get implicit in-character Correction plus a running list of Expression Pairs.

## Run locally

Requires Node 22+. No `npm install` needed.

1. Run `npm start`.
2. Open `http://127.0.0.1:3000` in Chrome or Edge for voice input. Other browsers fall back to typing.
3. Click **模型设置**, choose a Provider (OpenAI, Anthropic, Gemini, DeepSeek, Qwen, GLM, Kimi, Ark, MiniMax, SiliconFlow, xAI, Mistral, Groq, OpenRouter, local Ollama, or a custom OpenAI-compatible endpoint), enter your API key and model, then save.

The key is stored in this browser's `localStorage` and sent only to the loopback proxy and the chosen Provider. As a fallback, `.env` (see `.env.example`) still works when no browser key is set.

## Tests

```
npm test
```

Tests drive `POST /api/chat` over HTTP with a stubbed upstream LLM endpoint, so no key or network is required.

## Docs

- `GLOSSARY.md` — canonical domain vocabulary
- `docs/adr/` — architectural decisions
- `.scratch/scenario-speaking-tutor/spec.md` — implementation spec
