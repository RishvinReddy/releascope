# DeployPulse — Docker & Containerization Architecture

**Document Version:** 1.1.0  
**Phase:** Phase 8 — Docker and Continuous Integration (Node 24 LTS)  
**Date:** October 30, 2026  
**Status:** Complete & Remediated  

---

## 1. Overview & Architecture

DeployPulse is containerized as a single, self-contained, production-ready artifact that bundles the Express backend API and the pre-built React SPA frontend into an efficient, secure Node.js 24 LTS runtime container.

```text
+----------------------------------------------------------------------------+
| Docker Container: deploypulse-app                                           |
|                                                                            |
|  +---------------------------+        +---------------------------------+  |
|  | Express Backend (Port 3001) <======> Static Frontend (SPA Fallback)  |  |
|  | - REST API (/api/*)       |        | - Built Assets (/assets/*)      |  |
|  | - Health Check (/health)  |        | - index.html (Client Router)    |  |
|  +-------------+-------------+        +---------------------------------+  |
|                |                                                           |
|                v                                                           |
|  +---------------------------+                                             |
|  | SQLite Database Engine    |                                             |
|  | (better-sqlite3 + WAL)    |                                             |
|  +-------------+-------------+                                             |
|                |                                                           |
|                v                                                           |
|          /app/data/deploypulse.sqlite                                      |
+----------------|-----------------------------------------------------------+
                 | (Mount point)
                 v
   +---------------------------+
   | Persistent Named Volume   |
   | (deploypulse-data)        |
   +---------------------------+
```

---

## 2. Multi-Stage Dockerfile Design

DeployPulse uses a 2-stage multi-stage Docker build based on official Debian LTS images (`node:24-bookworm-slim`):

### Stage 1: `builder`
- **Base Image:** `node:24-bookworm-slim` (Node.js 24 Active LTS)
- **Native Tooling:** Installs `python3`, `make`, `g++` required by `node-gyp` to compile `better-sqlite3` native C++ bindings for the target Linux architecture.
- **Dependency Caching:** Copies root and workspace `package*.json` files before running `npm ci` to leverage Docker layer caching when source code changes without dependency updates.
- **Monorepo Compilation:** Compiles `@deploypulse/shared`, `@deploypulse/backend`, and `@deploypulse/frontend` via `npm run build`.
- **Dependency Pruning:** Executes `npm prune --omit=dev` to remove testing frameworks, TypeScript compilers, Vite dev servers, and developer tooling.

### Stage 2: `runner`
- **Base Image:** `node:24-bookworm-slim` (Node.js 24 Active LTS)
- **Minimal Footprint:** Contains zero TypeScript source files (`src/`), zero devDependencies, and zero build toolchains.
- **Healthcheck Utility:** Installs lightweight `curl` specifically to query `/api/health`.
- **Non-Root Execution:** Runs under standard unprivileged `node` user (UID 1000, GID 1000).
- **Filesystem Permissions:** Pre-creates `/app/data` with ownership `node:node` and `chmod 775`.
- **Entrypoint:** `node packages/backend/dist/server.js`.

---

## 3. Persistent SQLite Volume Storage

SQLite is an embedded, single-file relational database. In containerized environments, container storage layers are ephemeral by default. DeployPulse guarantees zero data loss across container recreations, restarts, or image upgrades through Docker persistent volumes.

### Critical Persistence & Permission Rules
1. **Predictable Data Directory:** All database files are isolated under `/app/data/`.
2. **Environment Path Binding:** Configured through `DATABASE_PATH=/app/data/deploypulse.sqlite`.
3. **Non-Root Ownership Inheritance:** The build stage pre-creates `/app/data` with ownership `node:node` (UID 1000) and permissions `chmod 775 /app/data`. When Docker mounts a named volume (e.g. `deploypulse-data:/app/data`), Docker automatically initializes the volume with the UID/GID and permissions from the underlying mount point in the image. This ensures the unprivileged `node` user has full read/write access to create `deploypulse.sqlite`, `deploypulse.sqlite-wal`, and `deploypulse.sqlite-shm` without requiring root permissions at runtime.
4. **Host Bind Mount Guidance:** If deploying with a host bind mount (e.g. `./data:/app/data`), ensure the host directory has write permissions for UID 1000 (`chown -R 1000:1000 ./data` or `chmod 775 ./data`).
5. **WAL Mode Compatibility:** WAL files (`deploypulse.sqlite-wal` and `deploypulse.sqlite-shm`) reside alongside the main database file inside `/app/data`, ensuring high-concurrency read operations survive.
6. **Idempotent Migrations:** On container startup, `server.ts` automatically runs versioned migrations via `initDatabase()`. Existing data is never deleted or truncated.

---

## 4. Docker Compose Quickstart

The project provides a production-oriented `docker-compose.yml`:

```yaml
version: '3.8'

services:
  deploypulse:
    build:
      context: .
      dockerfile: Dockerfile
    image: deploypulse:latest
    container_name: deploypulse-app
    restart: unless-stopped
    ports:
      - "${PORT:-3001}:3001"
    environment:
      - NODE_ENV=production
      - PORT=3001
      - DATABASE_PATH=/app/data/deploypulse.sqlite
      - GITHUB_TOKEN=${GITHUB_TOKEN:-}
      - CORS_ORIGIN=${CORS_ORIGIN:-false}
      - MAX_LOG_SIZE_BYTES=${MAX_LOG_SIZE_BYTES:-10485760}
      - FRONTEND_DIST_PATH=/app/packages/frontend/dist
    volumes:
      - deploypulse-data:/app/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/api/health"]
      interval: 30s
      timeout: 5s
      start_period: 10s
      retries: 3

volumes:
  deploypulse-data:
    name: deploypulse-data
```

### Basic Commands
- **Start the container stack:**
  ```bash
  docker compose up -d
  ```
- **Inspect container logs:**
  ```bash
  docker compose logs -f deploypulse
  ```
- **Check container health:**
  ```bash
  docker inspect --format='{{json .State.Health}}' deploypulse-app
  ```
- **Stop the container (data preserved):**
  ```bash
  docker compose down
  ```

---

## 5. Environment & Runtime Configuration

Configure runtime settings by creating a `.env` file from `.env.example`:

| Variable | Default | Required | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `production` | Yes | Runtime environment mode |
| `PORT` | `3001` | No | Internal port exposed by Express |
| `GITHUB_TOKEN` | *None* | No | Optional PAT to increase GitHub rate limit to 5,000 req/hr |
| `DATABASE_PATH` | `/app/data/deploypulse.sqlite` | Yes | Absolute path to SQLite storage in container |
| `CORS_ORIGIN` | `*` | No | Permitted CORS origins |
| `MAX_LOG_SIZE_BYTES` | `10485760` (10MB) | No | Maximum streaming log download ceiling |
| `FRONTEND_DIST_PATH` | `/app/packages/frontend/dist` | No | Absolute path to compiled frontend assets |

---

## 6. Container Security & Hardening Controls

- **Non-Root User:** Process executes as unprivileged user `node` (UID 1000). The container has no root capabilities.
- **No Secrets in Image Layers:** Tokens and credentials are strictly injected via runtime environment variables or Docker secrets.
- **Zero Raw Databases in Image:** Local SQLite database files (`*.sqlite`, `*.sqlite-wal`) are blocked from image packaging via `.dockerignore`.
- **Strict `.dockerignore`:** Excludes local caches, `.env` files, tests, documentation, and Git metadata from the build context.
- **Content Security Policy (CSP):** Production Express configuration enforces restrictive CSP headers, permitting only Google Fonts and self assets.
- **Centralized Error Redaction:** Error handlers suppress stack traces and system paths from production client responses.

---

## 7. Health Checks & Lifecycle Management

### Application Health Endpoint (`GET /api/health`)
The container healthcheck directly queries the application health check:
- When the database is responsive: Returns HTTP 200 with `status: "ok"` and `database: "connected"`.
- If the SQLite connection fails: Returns HTTP 503 with `status: "error"` and `database: "error"`.
- Docker marks the container `healthy` or `unhealthy` accordingly.

### Graceful Shutdown
Upon receiving `SIGTERM` or `SIGINT` (e.g., during `docker stop` or orchestrator scaling):
1. Express stops accepting new network connections.
2. Active database connections and pending write transactions flush and close cleanly.
3. Node process exits with code 0 within a 10-second timeout window.

---

## 8. Troubleshooting & Common Scenarios

| Issue | Root Cause | Solution |
| :--- | :--- | :--- |
| Container status `unhealthy` | Database locked or uninitialized | Check `docker logs deploypulse-app` for migration errors |
| Analysis history missing after restart | Volume not mounted | Ensure `deploypulse-data:/app/data` is declared in compose |
| Permission denied on `/app/data` | Volume permissions mismatched | Ensure mount directory has UID 1000 (`node:node`) ownership |
| Rate limit 429 on GitHub exploration | Unauthenticated IP limit reached (60/hr) | Provide `GITHUB_TOKEN` in `.env` |
