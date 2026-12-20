# Deployment & Operations Guide

## Deployment Model

Releascope is designed for **local or single-team controlled-network deployment** (`node packages/backend/dist/server.js` on port `3001` serving both `/api/*` and the built `packages/frontend/dist` SPA).

## Verified Environment Variables (`.env.example`)

| Variable | Default / Example | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Controls production error masking |
| `PORT` | `3001` | HTTP server port |
| `DATABASE_PATH` | `./data/deploypulse.sqlite` | SQLite WAL file path |
| `GITHUB_TOKEN` | `(empty)` | Optional fallback GitHub PAT |
| `GITHUB_POLL_INTERVAL_SECONDS` | `30` | Conditional ETag polling interval |
| `MAX_LOG_SIZE_BYTES` | `10485760` | 10MB cap on streamed CI logs |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | `qwen3.5:9b` | Default local model |
| `OLLAMA_TIMEOUT_MS` | `120000` | Inference timeout (ms) |
| `AWS_S3_BUCKET` | `(empty)` | Optional S3 Evidence Vault bucket |
| `AWS_S3_ENDPOINT` | `(empty)` | Optional S3-compatible endpoint (e.g. LocalStack) |

## Local vs Remote Hosting Boundary

If Releascope is hosted on a remote server, the **Local AI Model Hub** manages the Ollama daemon running on that remote server—a web browser cannot pull models onto a visitor’s personal machine.

## SQLite WAL Backup

Because SQLite runs in WAL mode, use `npm run backup --workspace=@deploypulse/backend` (or `backup.cli.ts`) rather than copying only the `.sqlite` file while `-wal` is active.
