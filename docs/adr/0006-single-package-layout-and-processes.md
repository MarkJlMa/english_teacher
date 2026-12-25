# Single-package layout with Vite dev proxy and Node production server

One npm package holds both the React client and the local Node proxy. In development, Vite serves the client on its own port and proxies `/api/*` to the Node proxy; in production, the same Node proxy serves the Vite `dist/` build and `/api/*` on one port. The repository layout is fixed as below; the vanilla `web/` single page is replaced by `src/`.

```
/
├── index.html, package.json, tsconfig.json, vite.config.ts, .env.example, .gitignore
├── GLOSSARY.md, docs/adr/, .scratch/
├── scripts/dev.js          spawns dev:api and dev:web together
├── server/                 Node 22 native ESM JS, no server build step
│   ├── index.js, app.js, chat.js, providers.js, prompt.js,
│   ├── scenarios.js, config.js, errors.js
├── src/                    React + TypeScript client
│   ├── main.tsx, vite-env.d.ts
│   ├── session/            types.ts, reducer.ts, selectors.ts, store.ts
│   ├── adapters/           client.ts, effectRunner.ts, speech.ts,
│   │                       storage.ts, transport.ts, assets.ts
│   ├── ui/                 App.tsx, PersonaPicker.tsx, ScenarioCatalog.tsx,
│   │                       ChatView.tsx, SettingsModal.tsx,
│   │                       ExpressionPairs.tsx, useSessionState.ts
│   └── styles/app.css
├── public/assets/          Teacher Persona portraits (copied into dist/)
├── dist/                   Vite build output (gitignored)
└── test/                   node:test: /api/chat contract + Session state machine
```

## Considered Options

- **`client/` + `server/` symmetric layout**: requires extra Vite `root` / `build.outDir` configuration.
- **TypeScript on the server too**: shared contract types, but adds a server compile/runner step.

## Consequences

- `npm run dev` starts two processes (Vite + Node proxy); `npm run build` + `npm start` runs one process serving `dist/` and `/api/*`.
- The server stays uncompiled JavaScript; TypeScript lives in `src/` where the **Session** interface and effect enum are defined.
- Adding a desktop or mobile target later swaps client **Adapter**s without moving `server/` or `src/session/`.
