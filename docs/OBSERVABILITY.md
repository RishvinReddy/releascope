# DeployPulse — Observability & Monitoring Architecture

**Document Version:** 1.0.0  
**Phase:** Phase 9 — Deployment and Security Automation  
**Date:** October 30, 2026  
**Status:** Complete & Verified  

---

## 1. Overview

DeployPulse observability is designed around three core operational tenets:
1. **Deterministic Health State:** Fast, non-blocking health checks that verify active database readiness and service uptime.
2. **Sanitized Structured Logging:** High-signal application logs that record operational events without leaking tokens, presigned URLs, or raw CI/CD logs.
3. **Resilient Lifecycle Management:** Graceful handling of container starts, crash recovery, and clean `SIGTERM`/`SIGINT` shutdowns with SQLite WAL flushing.

---

## 2. Health Monitoring & Probing Architecture

### Application Health Endpoint (`GET /api/health`)

DeployPulse exposes an unauthenticated health probe at `/api/health`. This endpoint is designed for container orchestrators, load balancers, and external uptime monitors.

#### Success Response (HTTP 200 OK)
When both the Express server is accepting requests and the SQLite database engine executes `SELECT 1 as alive` successfully:

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{
  "status": "ok",
  "version": "1.0.0",
  "timestamp": "2026-10-30T20:47:00.000Z",
  "uptime": 142.35,
  "database": "connected"
}
```

#### Degraded / Failure Response (HTTP 503 Service Unavailable)
If the database connection is closed, the underlying volume is unmounted, or an I/O lock error occurs:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/json; charset=utf-8

{
  "status": "error",
  "version": "1.0.0",
  "timestamp": "2026-10-30T20:47:00.000Z",
  "uptime": 142.35,
  "database": "error"
}
```

### Orchestrator Integration

| Environment | Mechanism | Check Configuration | Failure Policy |
| :--- | :--- | :--- | :--- |
| **Docker** | Container `HEALTHCHECK` | `curl -f http://localhost:3001/api/health \|\| exit 1` (interval: 30s, timeout: 5s, retries: 3) | Marks container `unhealthy` |
| **Docker Compose** | Service `healthcheck` | Interval: 30s, Timeout: 5s, Retries: 3 | Allows dependent containers to wait for readiness |
| **Fly.io** | `[[http_service.checks]]` | Path: `/api/health`, Interval: 30s, Timeout: 5s, Grace: 15s | Automatic routing drain & machine restart |
| **Render** | `healthCheckPath` | Path: `/api/health` | Marks deployment failed if check does not return 200 within timeout |

---

## 3. Structured Application Logging

### Standard Request Logging
DeployPulse uses centralized request logging middleware (`packages/backend/src/middleware/logger.ts`):
```text
[2026-10-30T20:45:12.123Z] GET /api/health 200 - 1ms
[2026-10-30T20:45:15.456Z] GET /api/repos/actions/toolkit 200 - 245ms
[2026-10-30T20:45:18.789Z] POST /api/repos/actions/toolkit/runs/40107921601/analyze 200 - 1240ms
```

### Critical Logging Hygiene Invariants
1. **Zero Secret Logging:**
   - GitHub Personal Access Tokens (`ghp_`, `github_pat_`) are never printed to console logs.
   - Outbound `Authorization: Bearer <token>` headers are never echoed.
2. **Zero Ephemeral URL Logging:**
   - Pre-signed Azure Blob Storage and AWS S3 URLs with SAS tokens are strictly excluded from log output.
3. **Zero Raw Job Log Logging:**
   - Downloaded build logs (which may contain megabytes of unredacted developer text) are streamed strictly in-memory and never dumped to `stdout` or disk log files.
4. **Information Leakage Suppression in Production:**
   - When `NODE_ENV === 'production'`, the global error handler (`errorHandler.ts`) catches unhandled exceptions, logs the internal error to server console, and returns a sanitized JSON error envelope without stack traces, file paths, or system environment dumps:
   ```json
   {
     "error": {
       "code": "INTERNAL_SERVER_ERROR",
       "message": "An internal server error occurred while processing the request.",
       "timestamp": "2026-10-30T20:45:20.000Z"
     }
   }
   ```

---

## 4. Process Lifecycle & Graceful Shutdown

DeployPulse handles container lifecycle events gracefully:

```text
Host / Orchestrator sends SIGTERM / SIGINT
                     |
                     v
   [1. Intercept Signal in server.ts]
                     |
                     v
   [2. Stop Accepting Inbound Connections]
   (server.close() drains active HTTP requests)
                     |
                     v
   [3. Close Database Connection]
   (closeDatabase() safely flushes active WAL frames to deploypulse.sqlite)
                     |
                     v
   [4. Clean Process Exit (Code 0)]
   (Grace period timeout: 10 seconds)
```

### Shutdown Safeguards
- If active connections or background transactions cannot finish within 10 seconds, the shutdown handler forces `process.exit(1)` to prevent zombie container processes.
- WAL checkpoints occur automatically during normal SQLite operation and connection termination.

---

## 5. Telemetry & Upstream GitHub Quota Tracking

DeployPulse inspects response headers from upstream GitHub API requests and tracks:
- `x-ratelimit-limit`: Maximum allocated requests per hour (60 unauthenticated, 5,000 authenticated).
- `x-ratelimit-remaining`: Remaining hourly quota.
- `x-ratelimit-reset`: UTC epoch timestamp when the rate limit window resets.

These values are forwarded to the client in response headers, allowing the frontend header component (`Header.tsx`) to display real-time rate limit health to the user.
