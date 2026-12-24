# Send only a sliding window of conversation turns to the LLM

Each `POST /api/chat` sends the **Scenario** definition plus a bounded tail of recent turns (roughly the last 8–10 turns), not the full session history. The browser keeps the full transcript in memory for display, but older turns are omitted from the model request. This keeps latency and token cost flat even in an endless **Scenario**, at the cost of the **Teacher** not remembering earlier sentences or corrections.

## Considered Options

- **Rolling summary**: preserves progress and avoids repeating corrections, but adds a second LLM call and summary state to maintain.
- **Full history**: simplest initially, degrades in latency, cost, and question repetition as the session grows.

## Consequences

- The **Teacher** may repeat vocabulary help or corrections given more than ~10 turns ago; this is deliberate, not a bug.
- The right-hand **Expression Pair** list is rendered from client memory and is unaffected by the window.
- If progress memory becomes a real requirement, revisit this decision before adding summary state.
