# Configure LLM provider and key in the browser

The **Learner** selects a provider and enters an API key in the web UI; the browser stores the configuration in `localStorage` and sends it with each `POST /api/chat` request. The local Node proxy resolves the provider's protocol and forwards the request to that provider only. `.env` remains a fallback when no browser configuration is present. This lets the user switch across major LLM vendors without editing files or restarting the server, at the cost of keeping the key in browser storage.

## Considered Options

- **Local `.env` only (superseded)**: key never touched the browser, but changing provider or key required editing files and restarting; it could not support interactive provider selection. See the previous ADR `0001-local-proxy-for-api-key.md` in git history.
- **Proxy writes browser-submitted key into `.env`**: no key in browser storage, but added server-side file mutation and race conditions for a local single-user app.

## Consequences

- The key lives in this browser's `localStorage` and is readable by scripts on the same origin; the app is served on loopback only and loads no third-party scripts.
- The proxy validates base URLs to `https://` or loopback `http://` and sends the key only to the chosen endpoint.
- Browser configuration takes precedence over `.env`; clearing the browser key restores `.env` fallback.
