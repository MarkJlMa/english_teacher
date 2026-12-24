# English Teacher

A local, LLM-backed English scenario speaking teacher. Choose a Teacher Persona, pick a built-in Scenario, speak English to the Teacher, and get implicit in-character Correction plus a running list of Expression Pairs.

## Run locally

Requires Node 22+. No `npm install` needed.

1. Copy `.env.example` to `.env` and fill in `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` for your OpenAI-compatible provider.
2. Run `npm start`.
3. Open `http://127.0.0.1:3000` in Chrome or Edge for voice input. Other browsers fall back to typing.

The API key is read by the local Node proxy only; the browser never receives it.

## Tests

```
npm test
```

Tests drive `POST /api/chat` over HTTP with a stubbed upstream LLM endpoint, so no key or network is required.

## Docs

- `GLOSSARY.md` — canonical domain vocabulary
- `docs/adr/` — architectural decisions
- `.scratch/scenario-speaking-tutor/spec.md` — implementation spec
