# Changelog

All notable verified capabilities in the current Releascope baseline are recorded here without fabricating unverified release history.

## [1.0.0] — 2026-12-20 (Winter Hacks 2026 Baseline)

### Added
- **Arctic Winter Wonderland Landing Page:** Layered snowfall, aurora gradients, interactive `SnowmanCharacter` & `SnowmanFamily`, `SnowyMountainRange`, `InteractiveSnowGlobe`, `IcicleDecoration`, `IceCrystalAccent`, and interactive Investigation Console (Winter Relief vs illustrative CRC32).
- **Documentation Centre (`/guide`):** 22-chapter interactive User & Developer Documentation portal with global search, syntax-highlighted code blocks, Mermaid diagrams, API Reference, and SEO sitemap/robots.
- **Submission Dossier (`docs/submission/`):** Complete Winter Hacks 2026 engineering dossier, diagrams (`docs/diagrams/`), and screenshot checklist.
- **Local AI Model Hub (`/app/local-ai`):** Ollama runtime status, 120+ model catalog discovery, native `/api/pull` downloads with SQLite persistence, hardware advisor, playground/compare, and capability assignments.
- **AI Command Center (`/app/ai-chat`):** Multi-scope GitHub workspace chat and 5 structured intelligence pipelines backed by local Ollama (`qwen3.5:9b` default).
- **Encrypted GitHub Token Vault:** `AES-256-GCM` SQLite PAT storage with multi-token pooling and automatic rate-limit failover.
- **Winter Relief Demo (`POST /api/demo/winter-relief`):** Reproducible `0°C` boundary regression (`temperature <= 0` → `temperature < 0`) verified by the 47-rule analyzer.
- **Optional AWS S3 Evidence Vault:** `@aws-sdk/client-s3` canonical JSON archival with `SHA-256` digest and `AES256` SSE-S3 (mock-tested).

### Verified Test Baseline
- `npm run typecheck`: Pass
- `npm run build`: Pass
- Backend (`@deploypulse/backend`): 47/47 test files, 432/432 tests passed
- Frontend (`@deploypulse/frontend`): 25/25 test files, 114/114 tests passed
