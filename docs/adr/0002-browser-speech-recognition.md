# Use browser SpeechRecognition for learner voice input

The **Learner**'s speech is transcribed in the browser via the Web Speech API (`SpeechRecognition`), not through a server-side transcription endpoint. This avoids depending on whether the LLM provider exposes an audio endpoint and adds no second key or server-side audio handling, at the cost of Chromium-only support and network sensitivity.

## Considered Options

- **Proxy to `/v1/audio/transcriptions` with the existing LLM key**: provider-independent of the browser, but requires the chosen provider to offer audio transcription, which was unverified.
- **Dual path with fallback**: resilient, but adds an adapter whose second branch may never be exercised.

## Consequences

- Works reliably in Chrome/Edge; other browsers need a typed fallback.
- Chrome's implementation sends audio to a remote service, so recognition quality depends on network conditions.
- No pronunciation scoring: the **Teacher** only sees transcribed text, so its **Correction** is about grammar and wording, not accent or phonetics.
- The local backend stays text-in/text-out.
