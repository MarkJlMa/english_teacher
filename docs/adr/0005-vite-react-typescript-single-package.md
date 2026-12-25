# Use Vite + React + TypeScript in a single package

The web client is built with Vite, React, and TypeScript in one npm package alongside the local Node proxy, replacing the original vanilla `web/index.html` + `web/app.js` single page. This buys an ecosystem for animated **Teacher Persona** visuals, dynamic **Scenario** scenes, and future mobile/desktop packaging, without introducing a monorepo for a single product.

## Considered Options

- **Vite + Vue 3 + TypeScript**: simpler templates, thinner animation/3D ecosystem for the planned visual direction.
- **Vite + vanilla TypeScript**: smallest footprint, but dynamic visuals and complex UI state would be hand-wired in the DOM.
- **Next.js**: server routing and SSR/RSC add weight that a local Node proxy plus desktop/mobile packaging does not need.

## Consequences

- `npm install` becomes a prerequisite; dependencies and a build step enter the workflow.
- React component vocabulary is for UI only; domain concepts stay named in `GLOSSARY.md` and the **Session** state machine stays host-independent (see ADR 0004 and the Session decisions).
- Single package keeps one `package.json`, one test command, and one install across web and local proxy.
