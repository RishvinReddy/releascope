# Demo Guide & Winter Relief Scenario

## Controlled Winter Relief Dispatch Scenario

To demonstrate seasonal operational relevance clearly without fabricating production incidents, Releascope ships a deterministic simulation (`POST /api/demo/winter-relief` in `packages/backend/src/routes/demo.router.ts`):

- **Scenario:** `build-bros/winter-relief-dispatch` — cold-weather alert threshold service.
- **Expected Behavior:** Alert triggers when `temperature <= 0` (`0°C` and below).
- **Introduced Regression:** Condition changed from `temperature <= 0` to `temperature < 0`, causing alerts at exactly `0°C` to be missed.
- **What Releascope Executes:** Streams the simulated CI test log through the real log normalizer, secret redactor, and 47-rule deterministic analyzer (`TEST_FAILURE`), persists the finding in SQLite, and returns an explicit simulated `releaseGate.decision: "BLOCKED"`.
- **Illustrative CRC32 Example:** The landing page’s interactive Investigation Console also includes a clearly labeled illustrative CRC32 checksum example, kept separate from the Winter Relief scenario.

## Reproducible Demo Walkthrough (Under 3 Minutes)

1. Start the built server: `node packages/backend/dist/server.js` and open `http://localhost:3001`.
2. **0:00–0:25:** Show the Arctic Winter Wonderland landing page, interactive Investigation Console (toggle Winter Relief vs CRC32), and `/guide` Documentation Centre.
3. **0:25–0:55:** Open `/app/settings` (or header Token Vault) to show verified runtime health and optional Fine-Grained PAT connection.
4. **0:55–1:35:** Click **Load Winter Relief Demo** (`POST /api/demo/winter-relief`), then open `/app/archive` or `/app/explorer` to inspect the `TEST_FAILURE` evidence at `0°C`.
5. **1:35–2:15:** Open `/app/ai-chat` (AI Command Center) or `/app/local-ai` (Local AI Model Hub) to show local Ollama inference (`qwen3.5:9b`) and native model management.
6. **2:15–2:50:** Show `/app/studio` (Code Studio path-validated workspace) and the optional AWS S3 Evidence Vault status in Settings (explicitly noting mock-tested vs live AWS status).
