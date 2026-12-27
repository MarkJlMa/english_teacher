# Deterministic layered teacher presence and Scene rendering

The **Teacher** is shown as a living presence rather than a static portrait, but without breaking the zero-backend, browser-TTS, local-first constraints. We keep the two AI-generated photorealistic portraits as cutout baselines, overlay a single soft mouth patch driven by continuous speech-cadence intensity plus an eye-blink patch (not phoneme-accurate), and composite each **Teacher Persona** into a layered parallax **Scene** produced by depth-splitting one full scene image per **Scenario**, covering both personas and all four scenarios. All variation is deterministic front-end state; the `/api/chat` contract stays `{ teacherReply, expressionPairs }`.

## Considered Options

- **Real 3D VRM / Three.js avatar with viseme lip-sync**: rejected — needs 3D assets and a phoneme timing source that browser `speechSynthesis` does not provide (`boundary` is word-level only).
- **Live2D / 2.5D layered rig or per-sentence lip-synced video**: rejected — heavier runtime or generation latency, and conflicts with the lightweight local path.
- **Regenerate a full consistent frame set per persona**: rejected — AI multi-frame identity drift causes visible face flicker on switch; fixed baseline + localized patches keeps the approved likeness intact.
- **Independently generate transparent near/mid/far scene layers**: rejected — perspective and lighting drift between layers; splitting one complete image by depth guarantees alignment.
- **LLM emits `performance` / `stageCue` fields**: rejected — widens the JSON parse-failure surface that already caused later-turn failures; front-end rules are predictable and keep the contract stable.
- **Extend the closed `Effect` enum to drive animation through `EffectRunner`**: rejected — continuous RAF animation does not fit a discrete effect stream and would couple rendering to the domain state machine. Instead a standalone presence layer subscribes to the **Session** store snapshot.

## Consequences

- `GLOSSARY.md` gains **Scene** (paired one-to-one with a **Scenario**, never changes its dialogue) and extends **Teacher Persona** to cover likeness, speaking/expression states, and TTS voice.
- Asset pipeline: 2 portrait cutouts + 2 sets of mouth/eye patches + 4 scene masters + 2–3 depth layers each, all local under `public/assets/`.
- Lip motion follows estimated speech cadence as a continuous low-amplitude intensity rather than exact phoneme alignment; this is an accepted trade-off. An earlier version switched hard between three discrete mouth shapes per estimated word and looked visibly synthetic; head motion, breathing and blink now carry most of the sense of presence. True lip-sync would require a TTS engine emitting viseme timestamps (e.g. Azure Speech `VisemeReceived`) plus a wider viseme patch set, which breaks the zero-key browser-TTS constraint.
- Assets load on demand for the active **Persona** and **Scene**; `prefers-reduced-motion`, unsupported environments, or asset failure silently fall back to static portrait + static scene without affecting the dialogue path.
- Rendering stays outside `src/session/`; a future mobile or desktop host can reuse the **Session** store with its own presence adapter.
