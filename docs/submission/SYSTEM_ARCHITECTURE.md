# System Architecture

Releascope is a three-workspace TypeScript monorepo (`@deploypulse/shared`, `@deploypulse/backend`, `@deploypulse/frontend`) backed by SQLite in WAL mode.

## System Context & Data Flow

```mermaid
flowchart LR
    UI["React 18.3 SPA (Vite)"] --> API["Express 4 REST API (/api/*)"]
    API --> DB["SQLite WAL + Migrations"]
    API --> GH["GitHub REST API (ETag 304)"]
    API --> OL["Local Ollama (127.0.0.1:11434)"]
    API -. optional .-> S3["Amazon S3 Evidence Vault"]
```

## Core Subsystems

- **Express App (`packages/backend/src/app.ts`):** Configures `helmet` CSP, `cors`, `express.json({ limit: '10mb' })`, request logging, 12 domain routers under `/api` (plus `/api/code-studio`), static SPA serving, and centralized `errorHandler`.
- **SQLite Persistence (`packages/backend/src/database/database.ts`):** Opens `better-sqlite3` with `journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`, `synchronous = NORMAL`, and runs idempotent migrations (`migrations.ts`).
- **Analyzer & Log Pipeline (`services/logs/`, `services/analyzer/`):** Streams job logs up to `MAX_LOG_SIZE_BYTES` (10MB), strips ANSI codes, redacts secrets, and evaluates 47 deterministic rules.
- **AI & Ollama Management (`modules/ai/`, `modules/ollama-management/`):** Single-concurrency `AiQueueService`, `AiOrchestratorService`, `AiChatService`, `ModelCatalogService`, `ModelInstallService`, and `HardwareDetectionService`.
- **Optional AWS S3 Vault (`services/aws/s3-evidence.service.ts`):** Archives canonical JSON bundles with `SHA-256` digest and `AES256` SSE-S3 encryption when `AWS_S3_BUCKET` is set.

See also: [Architecture Diagrams](../diagrams/SYSTEM_ARCHITECTURE.md) and [Implementation Details](IMPLEMENTATION_DETAILS.md).
