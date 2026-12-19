# DeployPulse — Production Deployment Guide & Provider Evaluation

**Document Version:** 1.0.0  
**Phase:** Phase 9 — Deployment and Security Automation  
**Date:** October 30, 2026  
**Status:** Operational Specification & Architecture Guide  

---

## 1. Deployment Architecture & Strategy

DeployPulse is engineered as a unified, production-ready, single-instance container. The application eliminates operational friction by serving both the Express REST API and the compiled React SPA from a single Node.js 24 LTS runtime service.

```text
                                  +---------------------------------------+
                                  |         Internet / Evaluators         |
                                  +---------------------------------------+
                                                      |
                                                      v HTTPS (Port 443)
                                  +---------------------------------------+
                                  |    Edge TLS / Reverse Proxy           |
                                  |    (Fly.io / Render / Caddy / Cloud)  |
                                  +---------------------------------------+
                                                      |
                                                      v HTTP (Internal: 3001)
+---------------------------------------------------------------------------------------------------------+
| Single Production Container (deploypulse)                                                               |
|                                                                                                         |
|   +-------------------------------------------------------------------------------------------------+   |
|   | Express Application Server (Node.js 24 LTS, Unprivileged User: node, UID 1000)                  |   |
|   |                                                                                                 |   |
|   |  [Static Asset Server]                 [API Routers]                     [Diagnostic Engine]    |   |
|   |  - /assets/* (Vite JS/CSS bundles)     - GET /api/health                 - 47 Granular Rules    |   |
|   |  - index.html (SPA Fallback)           - GET /api/repos/...              - Specificity Scoring  |   |
|   |  - Strict Helmet CSP                   - POST /api/repos/.../analyze     - Secret Redactor      |   |
|   |                                        - GET /api/analyses               - 10MB Stream Limiter  |   |
|   +----------------------------------------------------+--------------------------------------------+   |
|                                                        |                                                |
|                                                        v                                                |
|                                   +-----------------------------------------+                           |
|                                   | SQLite Engine (better-sqlite3)          |                           |
|                                   | - Write-Ahead Logging (WAL mode)        |                           |
|                                   | - Synchronous: NORMAL                   |                           |
|                                   | - Busy Timeout: 5000ms                  |                           |
|                                   +--------------------+--------------------+                           |
|                                                        |                                                |
|                                                        v                                                |
|                                              /app/data/deploypulse.sqlite                               |
+--------------------------------------------------------|------------------------------------------------+
                                                         | Mount Point
                                                         v
                                  +-----------------------------------------------+
                                  | Dedicated Persistent Storage Volume           |
                                  | - Fly.io NVMe Volume (deploypulse_data)       |
                                  | - Render Persistent Disk (deploypulse-data)   |
                                  | - Docker Named Volume (deploypulse-data)      |
                                  +-----------------------------------------------+
```

### The Architectural Single-Writer Invariant
SQLite is an embedded, serverless database engine where database read/write locks are handled directly on the underlying filesystem. **DeployPulse must run as exactly one instance per database volume.**
- **Do not horizontally scale to multiple concurrent application instances against the same SQLite volume.**
- Running multiple container replicas against the same SQLite volume over network file shares (e.g. NFS/SMB) risks lock timeouts and WAL file corruption.
- A single Node.js 24 instance with `better-sqlite3` handles hundreds of requests per second with microsecond read latency, comfortably exceeding MVP evaluation requirements.

---

## 2. Hosting Provider Comparison & Selection

DeployPulse requires a hosting platform that natively supports:
1. Docker container execution from a multi-stage `Dockerfile`.
2. Mounted persistent block storage / volumes (surviving container recreations and restarts).
3. Secret management and environment variable injection.
4. Automatic TLS / HTTPS termination.
5. HTTP health monitoring (`GET /api/health`).
6. Centralized operational logs.

### Provider Comparison Matrix

| Evaluation Criteria | Fly.io (Recommended Managed PaaS) | Render (Managed PaaS Alternative) | Railway (Managed PaaS Alternative) | Self-Hosted Linux VPS (Hetzner / DO / AWS) |
| :--- | :--- | :--- | :--- | :--- |
| **Docker Support** | Native `Dockerfile` with multi-stage build | Native `Dockerfile` | Native `Dockerfile` | Full Docker & Docker Compose |
| **Persistent Volume** | Dedicated NVMe block volume (`/app/data`) | Persistent SSD disk (`/app/data`) | Railway Volumes (`/app/data`) | Local host SSD mount or named volume |
| **SQLite WAL I/O** | Excellent (local NVMe microVM attachment) | Good (network-attached SSD) | Good (cloud volume) | Native bare-metal / hypervisor SSD speed |
| **Estimated Cost** | **Hobby / Usage-based (~$2.00 - $3.15/mo)** | **$7.00/mo Starter plan** + $0.25/GB disk | **$5.00/mo Hobby plan** + usage | **$3.50 - $5.00/mo** |
| **Automated HTTPS** | Native Let's Encrypt certificates included | Native Let's Encrypt certificates included | Native Let's Encrypt certificates included | Automated via Caddy / Traefik / Certbot |
| **Health Checks** | Configured in `fly.toml` (`/api/health`) | Configured in `render.yaml` (`/api/health`) | Supported in dashboard | Docker Compose `healthcheck` |
| **Restart Behavior** | Machine restarts cleanly; volume preserved | Restarts automatically; disk preserved | Restarts automatically; volume preserved | Docker `restart: unless-stopped` |
| **Volume Backups** | **Automatic daily snapshots (5-day retention)** | Manual / paid disk snapshots | Periodic volume snapshots | Automated `VACUUM INTO` script + cron |
| **Deployment Complexity**| Low (`flyctl deploy` or GitHub Actions) | Low (Git push or Render Blueprint) | Low (Git push or Railway CLI) | Moderate (SSH setup, Compose configuration) |

### Recommendation Summary
- **Primary Recommendation: Fly.io**
  - Fly.io is the recognized industry standard for containerized SQLite architectures (endorsed by SQLite and Litestream authors). Fly Volumes are dedicated NVMe block devices attached directly to the microVM hypervisor, avoiding network storage latency and lock contention. Fly provides automated daily volume snapshots, native health checks, and global HTTPS termination at minimal cost (~$2-$3/month).
- **Secondary Managed Alternative: Render**
  - Render provides clean GitHub integration and Blueprint management (`render.yaml`). However, persistent disks require the paid Starter tier ($7.00/month instance + $0.25/GB disk).
- **Secondary Self-Hosted Alternative: Linux VPS (DigitalOcean / Hetzner / AWS Lightsail)**
  - Running DeployPulse via `docker-compose.yml` on a Linux VPS behind Caddy provides 100% control, identical runtime parity with local development, and zero vendor lock-in.

---

## 3. Step-by-Step Deployment Guides

### Option A: Fly.io Deployment (Recommended)

#### Prerequisites
- Install `flyctl` (`powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"` or via Homebrew/apt).
- Authenticate via `fly auth login`.

#### Step 1: Initialize Fly Application
```bash
fly launch --no-deploy --config fly.toml
```

#### Step 2: Provision the Persistent Storage Volume
Create a 1 GB NVMe persistent volume in your chosen primary region (e.g. `iad`):
```bash
fly volumes create deploypulse_data --size 1 --region iad
```

#### Step 3: Configure Production Secrets
Set sensitive runtime variables (such as an optional GitHub token):
```bash
fly secrets set GITHUB_TOKEN=ghp_yourProductionGitHubTokenHere
```

#### Step 4: Deploy the Application
```bash
fly deploy --config fly.toml
```

#### Step 5: Verify Deployment
Inspect application status and health checks:
```bash
fly status
fly checks list
fly logs
```

---

### Option B: Render Deployment

#### Step 1: Create Blueprint Service
1. Connect the DeployPulse GitHub repository to Render.
2. In the Render Dashboard, select **New -> Blueprint**.
3. Point to `render.yaml` in the repository root.
4. Render will parse the configuration, allocate a 1 GB persistent disk at `/app/data`, and configure the Docker build.

#### Step 2: Inject Environment Secrets
1. Navigate to the **Environment** tab in the Render Dashboard.
2. Add `GITHUB_TOKEN` as a secret environment variable.
3. Trigger a manual deploy.

---

### Option C: Self-Hosted VPS Deployment (Docker Compose + Caddy)

Deploying to any Ubuntu/Debian Linux VPS using Docker Compose and Caddy for automatic Let's Encrypt HTTPS:

#### Step 1: Clone Repository on VPS
```bash
git clone https://github.com/your-org/DeployPulse.git /opt/deploypulse
cd /opt/deploypulse
```

#### Step 2: Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
nano .env
```
Ensure:
```ini
NODE_ENV=production
PORT=3001
DATABASE_PATH=/app/data/deploypulse.sqlite
CORS_ORIGIN=false
GITHUB_TOKEN=ghp_yourToken
```

#### Step 3: Create Reverse Proxy `Caddyfile`
Create `/opt/deploypulse/Caddyfile`:
```caddy
deploypulse.yourdomain.com {
    reverse_proxy deploypulse:3001
}
```

#### Step 4: Launch Production Stack
```bash
docker compose up -d
```

---

## 4. Environment Variables & Configuration Reference

| Variable | Type | Default | Required | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | string | `production` | Yes | Controls Helmet CSP, error stack trace suppression, and production behaviors. |
| `PORT` | number | `3001` | No | Internal port Express listens on inside the container. |
| `DATABASE_PATH` | string | `/app/data/deploypulse.sqlite` | Yes | Absolute path to persistent SQLite database file inside the container volume. |
| `GITHUB_TOKEN` | string | *None* | No | GitHub Personal Access Token to raise unauthenticated API rate limits from 60 to 5,000 req/hr. |
| `CORS_ORIGIN` | boolean \| string | `false` | No | Controls cross-origin browser access. Defaults to `false` in production (same-origin SPA only). |
| `MAX_LOG_SIZE_BYTES` | number | `10485760` (10 MB) | No | Maximum streaming log download ceiling before aborting transfer. |
| `FRONTEND_DIST_PATH` | string | `/app/packages/frontend/dist` | No | Absolute container path to compiled static frontend distribution. |

---

## 5. Post-Deployment Verification & Smoke Tests

After deploying DeployPulse to any production environment, execute the following smoke verification sequence:

### 1. Health & Database Connectivity Check
```bash
curl -i https://<app-domain>/api/health
```
**Expected Response:**
```http
HTTP/2 200
content-type: application/json; charset=utf-8

{
  "status": "ok",
  "version": "1.0.0",
  "timestamp": "2026-10-30T20:45:00.000Z",
  "uptime": 42.15,
  "database": "connected"
}
```

### 2. Frontend SPA Asset & Header Verification
```bash
curl -i https://<app-domain>/
```
**Expected Response:**
- HTTP 200 with `content-type: text/html`.
- Strict Content Security Policy header (`default-src 'self'`).
- HTML contains `<title>DeployPulse</title>`.

### 3. Upstream GitHub Proxying Verification
```bash
curl -s https://<app-domain>/api/repos/actions/toolkit | jq .
```
**Expected Response:**
- Returns JSON with `full_name: "actions/toolkit"`, star count, open issues count, and rate limit remaining header.

### 4. SPA Client Routing Check
```bash
curl -i https://<app-domain>/history
```
**Expected Response:**
- HTTP 200 serving `index.html` (verifying SPA client fallback for direct browser navigation).

### 5. Persistent Volume Retention Check
1. Query `GET /api/analyses` to verify empty or existing history.
2. Trigger an analysis via `POST /api/repos/actions/toolkit/runs/<runId>/analyze`.
3. Restart or redeploy the container (`fly apps restart deploypulse` or `docker compose restart`).
4. Query `GET /api/analyses` again.
5. **Acceptance Gate:** The previously recorded analysis record must still be returned with complete evidence and diagnosis.

---

## 6. Automated CI/CD Release Pipeline

DeployPulse includes an automated deployment workflow: `.github/workflows/deploy.yml`.

### Workflow Safeguards
1. **Strict Pre-Deployment Quality Gate:**
   - Typecheck all workspaces (`npm run typecheck`).
   - Run complete test suite (`npm test`).
   - Audit production dependencies for zero vulnerabilities (`npm audit --omit=dev`).
   - Build production assets (`npm run build`).
2. **Container Build & Tagging:**
   - Multi-stage Docker build producing a verified image.
3. **Deployment Dispatch:**
   - Supports Fly.io (`superfly/flyctl-actions`) and Render Deploy Hooks via repository secrets (`FLY_API_TOKEN` or `RENDER_DEPLOY_HOOK_URL`).
4. **Post-Deployment Automated Health Smoke Test:**
   - Automatically polls `https://<deployed-domain>/api/health` with exponential backoff (up to 12 attempts).
   - Verifies HTTP 200, `status === "ok"`, and `database === "connected"`.
   - **Visibly fails the GitHub Actions workflow if the deployed container fails health checks.**
