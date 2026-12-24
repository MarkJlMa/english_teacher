# Keep the LLM API key on a local Node proxy

The app runs locally only. A Node backend reads `LLM_API_KEY` from a gitignored `.env` and proxies chat requests to an OpenAI-compatible endpoint; the browser only ever calls `/api/chat`. This keeps the key off the client and out of version control, at the cost of requiring a local server to be running.

## Considered Options

- **Browser-side key in localStorage**: zero backend, but any visitor or DevTools session can read and spend the key.
- **Browser-side key in session memory**: no disk persistence, still exposes the key in the browser during use.
- **Hosted backend with user auth**: needed only if the app is published for other people; out of scope while the app is local-only.

## Consequences

- Starting the app means starting the local server, not opening a static HTML file.
- Because the proxy binds to loopback only and serves one person, no authentication layer is needed.
- If the app is ever published online, this decision must be revisited before exposure.
