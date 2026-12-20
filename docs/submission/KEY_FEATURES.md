# Key Implemented Features

Every capability below was verified directly against `packages/backend/src` and `packages/frontend/src`.

| Feature | Purpose & Workflow | Implementation Location | Status & Limitations |
| :--- | :--- | :--- | :--- |
| **Telemetry Overview** (`/app`) | Displays system health, GitHub quota, poller cadence, and recent analyses | `OverviewView.tsx`, `routes/settings.router.ts` | **Implemented & Verified.** |
| **Continuous Monitor** (`/app/monitor`) | Conditional ETag `304` polling across branches with Deletion Guard | `services/monitoring/repository.monitor.service.ts` | **Implemented & Verified.** Requires valid PAT for live GitHub repos. |
| **Workflow Explorer** (`/app/explorer`) | Browse Actions runs/jobs and trigger log analysis or Winter Relief demo | `routes/repositories.router.ts`, `routes/analysis.router.ts` | **Implemented & Verified.** |
| **47-Rule Diagnostics Engine** (`/app/rules`) | Deterministic classification across 10 rule categories with line evidence | `services/analyzer/rules/index.ts` (47 rules) | **Implemented & Verified.** Rules are read-only (`mutable: false`). |
| **Winter Relief Demo** | Reproduces `temperature <= 0` → `< 0` regression at `0°C` | `routes/demo.router.ts` (`POST /api/demo/winter-relief`) | **Implemented & Verified.** Controlled simulation, not live emergency dispatch. |
| **Code Studio** (`/app/studio`) | Workspace tree, Monaco editor, revert, AI explain/patch, static validation | `modules/code-studio/` | **Implemented & Verified.** Path validation only; not an OS container sandbox. |
| **AI Intelligence & Command Center** (`/app/ai-chat`) | 5 structured AI pipelines + 5-scope GitHub workspace chat | `modules/ai/orchestrator/`, `routes/ai-chat.router.ts` | **Implemented & Verified.** Requires local Ollama daemon running. |
| **Local AI Model Hub** (`/app/local-ai`) | Discover 120+ catalog models, native `/api/pull`, hardware advisor, playground, assignments | `modules/ollama-management/`, `components/local-ai/` | **Implemented & Verified.** Manages Ollama on the backend host only. |
| **Encrypted GitHub Token Vault** | Save, verify, activate, and pool multiple PATs (`AES-256-GCM`) with failover | `services/github/github-token-vault.service.ts` | **Implemented & Verified.** |
| **AWS S3 Evidence Vault** | Canonical JSON archival with `SHA-256` digest and `AES256` SSE-S3 | `services/aws/s3-evidence.service.ts`, `routes/aws.router.ts` | **Implemented (Mock-Tested).** 7 mocked tests pass; live AWS upload not verified. |
| **Documentation Centre** (`/guide`) | 22-chapter interactive user & developer docs with search and diagrams | `pages/guide/UserGuidePage.tsx`, `data/documentation/` | **Implemented & Verified.** |
