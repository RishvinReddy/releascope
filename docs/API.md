# DeployPulse — REST API Specification

**Version:** 1.0.0  
**Base URL:** `/api`  
**Data Format:** JSON (`Content-Type: application/json`)  

---

## 1. Overview & Security Architecture

DeployPulse exposes a modular REST API providing access to health metrics, repository validation, GitHub Actions workflow run discovery, and job metadata.

### Security & Protocol Constraints
- **Public Upstream Boundedness:** All GitHub proxy requests are strictly routed to `https://api.github.com`. Arbitrary outbound destinations or SSRF vectors are rejected at the client layer.
- **Header Standards:** Outbound requests include `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, and `User-Agent: DeployPulse-Server/1.0`.
- **Credential Protection:** Optional GitHub PAT tokens configured via `GITHUB_TOKEN` in backend environment are attached as Bearer tokens to outbound requests to elevate rate limits (5,000 requests/hr vs 60 requests/hr for unauthenticated IP pools). **Tokens are never exposed in logs, error envelopes, or client payloads.**
- **Timeout Bounds:** Outbound requests enforce a 10,000ms timeout via `AbortSignal`.

---

## 2. Standard Error Envelope

All API errors return a standard envelope format:

```json
{
  "error": {
    "code": "STRING_ERROR_CODE",
    "message": "Human-readable explanation of the error",
    "details": { },
    "timestamp": "2026-10-30T12:00:00.000Z"
  }
}
```

### Common HTTP Status Codes
| HTTP Status | Error Code | Description |
|---|---|---|
| `400` | `INVALID_PARAMETER` | Malformed parameters, invalid owner/repo regex, non-integer run ID, or bad query params |
| `400` | `PAGE_SIZE_TOO_LARGE` | Requested page size exceeds maximum limit of 100 items |
| `400` | `INVALID_JSON` | Malformed or invalid JSON syntax in request payload |
| `400` | `JOB_NOT_FAILED` | Job is not in a failed state; log processing pipeline is reserved exclusively for failed jobs |
| `400` | `JOB_RUN_MISMATCH` | Job ID does not belong to the specified workflow run |
| `401` | `GITHUB_AUTH_FAILED` | Upstream GitHub rejected the configured authentication token |
| `403` | `FORBIDDEN` / `GITHUB_FORBIDDEN` | Insufficient permissions to access GitHub repository or Actions job logs |
| `404` | `RESOURCE_NOT_FOUND` | Repository, workflow run, or endpoint does not exist on GitHub |
| `404` | `LOG_NOT_FOUND` | Job logs are not available or have expired on GitHub |
| `429` | `RATE_LIMIT_EXCEEDED` | GitHub API rate limit has been exhausted. Includes reset timestamp |
| `500` | `INTERNAL_ERROR` | Unexpected server error; stack traces and system paths are suppressed |
| `502` | `UPSTREAM_NETWORK_ERROR` | Network failure reaching GitHub REST API |
| `502` | `UNSAFE_REDIRECT` | Upstream redirect location points to an unverified or insecure external host |
| `502` | `LOG_DOWNLOAD_ERROR` | Failed to download job log stream or stream interrupted prematurely |
| `503` | `DATABASE_LOCKED` | SQLite database is busy/locked beyond the configured busy timeout |
| `504` | `UPSTREAM_TIMEOUT` | Upstream GitHub request timed out (> 15s) |
| `504` | `LOG_DOWNLOAD_TIMEOUT` | Job log download stream timed out (> 20s) |

---

## 3. Endpoints

### 3.1 Health Check
`GET /api/health`

Validates service availability and database connection status.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "version": "1.0.0",
  "timestamp": "2026-10-30T12:00:00.000Z",
  "uptime": 770,
  "database": "uninitialized"
}
```

---

### 3.2 Repository Metadata
`GET /api/repos/:owner/:repo`

Validates owner and repository naming syntax and fetches verified public repository metadata.

**Path Parameters:**
- `owner` *(string, required)*: GitHub account or organization name (`^[a-zA-Z0-9_.-]+$`, max 100 chars).
- `repo` *(string, required)*: GitHub repository name (`^[a-zA-Z0-9_.-]+$`, max 100 chars).

**Response `200 OK`:**
```json
{
  "repo": {
    "owner": "expressjs",
    "name": "express",
    "fullName": "expressjs/express",
    "description": "Fast, unopinionated, minimalist web framework",
    "defaultBranch": "master",
    "visibility": "public",
    "isPrivate": false,
    "htmlUrl": "https://github.com/expressjs/express",
    "language": "JavaScript",
    "starsCount": 65000,
    "forksCount": 12000,
    "openIssuesCount": 150,
    "createdAt": "2010-12-29T19:38:25Z",
    "updatedAt": "2026-10-30T10:00:00Z"
  },
  "rateLimit": {
    "limit": 60,
    "remaining": 58,
    "reset": 1700000000,
    "used": 2
  }
}
```

---

### 3.3 List Workflow Runs
`GET /api/repos/:owner/:repo/runs`

Retrieves a paginated list of workflow runs with optional conclusion and branch filters.

**Path Parameters:**
- `owner` *(string, required)*: GitHub account or organization name.
- `repo` *(string, required)*: GitHub repository name.

**Query Parameters:**
- `page` *(number, optional, default: 1)*: Page number (>= 1).
- `perPage` *(number, optional, default: 20, max: 100)*: Items per page.
- `conclusion` *(string, optional)*: Filter by run conclusion (`success`, `failure`, `neutral`, `cancelled`, `timed_out`, `action_required`, `skipped`).
- `branch` *(string, optional)*: Filter runs by head branch name.

**Response `200 OK`:**
```json
{
  "runs": [
    {
      "id": 40107921601,
      "name": "toolkit-audit",
      "workflowId": 123456,
      "status": "completed",
      "conclusion": "failure",
      "branch": "dependabot/npm_and_yarn/markdown-it-14.3.3",
      "commitSha": "3fa9bc87102...",
      "commitMessage": "chore(deps): bump markdown-it from 14.1.0 to 14.3.3",
      "author": "dependabot[bot]",
      "event": "pull_request",
      "createdAt": "2026-02-01T10:00:00Z",
      "updatedAt": "2026-02-01T10:02:15Z",
      "runStartedAt": "2026-02-01T10:00:05Z",
      "durationSeconds": 130,
      "htmlUrl": "https://github.com/actions/toolkit/actions/runs/40107921601",
      "runNumber": 482
    }
  ],
  "totalCount": 995,
  "page": 1,
  "perPage": 20,
  "totalPages": 50,
  "rateLimit": {
    "limit": 60,
    "remaining": 55,
    "reset": 1700000000,
    "used": 5
  }
}
```

---

### 3.4 List Workflow Run Jobs
`GET /api/repos/:owner/:repo/runs/:runId/jobs`

Retrieves all execution jobs and granular steps belonging to a specific workflow run.

**Path Parameters:**
- `owner` *(string, required)*: GitHub repository owner.
- `repo` *(string, required)*: GitHub repository name.
- `runId` *(number, required)*: Positive integer workflow run ID.

**Query Parameters:**
- `page` *(number, optional, default: 1)*: Page number.
- `perPage` *(number, optional, default: 20, max: 100)*: Items per page.

**Response `200 OK`:**
```json
{
  "jobs": [
    {
      "id": 120913369258,
      "runId": 40107921601,
      "name": "Audit",
      "status": "completed",
      "conclusion": "failure",
      "startedAt": "2026-02-01T10:00:10Z",
      "completedAt": "2026-02-01T10:02:15Z",
      "durationSeconds": 125,
      "htmlUrl": "https://github.com/actions/toolkit/actions/runs/40107921601/job/120913369258",
      "runnerName": "GitHub Actions 4",
      "runnerGroupName": "GitHub-hosted",
      "steps": [
        {
          "name": "Set up Node",
          "status": "completed",
          "conclusion": "success",
          "number": 1,
          "startedAt": "2026-02-01T10:00:10Z",
          "completedAt": "2026-02-01T10:00:15Z"
        },
        {
          "name": "audit packages",
          "status": "completed",
          "conclusion": "failure",
          "number": 7,
          "startedAt": "2026-02-01T10:01:50Z",
          "completedAt": "2026-02-01T10:02:15Z"
        }
      ]
    }
  ],
  "totalCount": 1,
  "rateLimit": {
    "limit": 60,
    "remaining": 54,
    "reset": 1700000000,
    "used": 6
  }
}
```

---

## 4. Internal Service Contracts: Job-Log Preprocessing

The log processing pipeline (`packages/backend/src/services/logs/`) provides a secure, internal contract consumed by failure analysis services (Phase 5) without exposing raw logs or temporary signed URLs.

### Service Signature
`LogProcessor.processFailedJobLog(owner: string, repo: string, runId: number, jobId: number): Promise<ProcessedJobLog>`

### ProcessedJobLog Contract
```typescript
interface ProcessedJobLog {
  repoOwner: string;
  repoName: string;
  runId: number;
  jobId: number;
  jobName: string;
  conclusion: string;
  sanitizedContent: string;
  linesCount: number;
  processedSizeBytes: number;
  originalSizeBytes: number | null;
  isTruncated: boolean;
  redactionCount: number;
  redactionsByPattern: Record<string, number>;
  processedAt: string;
}
```

### Security Guarantees
- Raw unredacted logs and temporary download URLs are strictly excluded from the contract.
- Stream size is capped at 10 MB (`isTruncated` set to `true` when bounded).
- All detected credentials (tokens, private keys, database passwords, auth headers) are redacted before return.

---

## 5. Analysis History & Failure Diagnosis Endpoints

### 5.1 Retrieve Analysis History
`GET /api/analyses`

Retrieves a paginated list of saved diagnostic failure analyses.

**Query Parameters:**
- `page` *(number, optional, default: 1)*: Page number.
- `perPage` *(number, optional, default: 20, max: 100)*: Items per page.
- `repoOwner` *(string, optional)*: Filter by repository owner.
- `repoName` *(string, optional)*: Filter by repository name.
- `failureCategory` *(string, optional)*: Filter by category (e.g., `DEPENDENCY_ERROR`, `TEST_FAILURE`).
- `severity` *(string, optional)*: Filter by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
- `sort` *(string, optional, default: `newest`)*: Sorting order (`newest` or `oldest`).

**Response `200 OK`:**
```json
{
  "analyses": [
    {
      "id": "an_a89bc21e4f",
      "repoOwner": "expressjs",
      "repoName": "express",
      "runId": 40107921601,
      "jobId": 120913369258,
      "workflowName": "ci",
      "branch": "master",
      "commitSha": "abc1234",
      "jobName": "test",
      "failureCategory": "DEPENDENCY_ERROR",
      "categoryDisplayName": "Dependency",
      "severity": "HIGH",
      "matchStrength": "HIGH",
      "summary": "Dependency resolution failed during job \"test\". Evidence detected: npm ERESOLVE Dependency Conflict (line 42).",
      "evidence": [
        {
          "lineNumber": 42,
          "content": "npm ERR! code ERESOLVE",
          "matchedPattern": "npm ERESOLVE Dependency Conflict",
          "ruleId": "DEP_ERESOLVE",
          "contribution": "DIRECT",
          "isTruncated": false
        }
      ],
      "recommendations": [
        "Inspect conflicting package versions reported in npm ERESOLVE tree.",
        "Check package.json and verify peer dependency requirements."
      ],
      "createdAt": "2026-10-30T14:00:00.000Z",
      "isLogTruncated": false,
      "htmlUrl": "https://github.com/expressjs/express/actions/runs/40107921601/job/120913369258"
    }
  ],
  "totalCount": 1,
  "page": 1,
  "perPage": 20,
  "totalPages": 1
}
```

---

### 5.2 Retrieve Single Analysis by ID
`GET /api/analyses/:analysisId`

Retrieves complete stored diagnosis details including full evidence and recommendations.

**Path Parameters:**
- `analysisId` *(string, required)*: Analysis identifier (`^[a-zA-Z0-9_-]{1,64}$`).

**Response `200 OK`:**
```json
{
  "analysis": {
    "id": "an_a89bc21e4f",
    "repoOwner": "expressjs",
    "repoName": "express",
    "runId": 40107921601,
    "jobId": 120913369258,
    "workflowName": "ci",
    "branch": "master",
    "commitSha": "abc1234",
    "jobName": "test",
    "failureCategory": "DEPENDENCY_ERROR",
    "categoryDisplayName": "Dependency",
    "severity": "HIGH",
    "matchStrength": "HIGH",
    "summary": "Dependency resolution failed during job \"test\".",
    "evidence": [ ... ],
    "recommendations": [ ... ],
    "createdAt": "2026-10-30T14:00:00.000Z",
    "isLogTruncated": false,
    "htmlUrl": "https://github.com/expressjs/express/actions/runs/40107921601/job/120913369258"
  }
}
```

---

### 5.3 Execute Failure Analysis for a Workflow Run
`POST /api/repos/:owner/:repo/runs/:runId/analyze`

Triggers full diagnostic pipeline for failed jobs in a workflow run: validates job failure, retrieves and sanitizes logs, classifies root failure, and persists result in SQLite.

**Path Parameters:**
- `owner` *(string, required)*: Repository owner.
- `repo` *(string, required)*: Repository name.
- `runId` *(number, required)*: Workflow run ID.

**Query Parameters:**
- `force` *(boolean, optional, default: false)*: Force re-analysis and update existing records.

**Response `200 OK`:**
```json
{
  "runId": 40107921601,
  "repoOwner": "actions",
  "repoName": "toolkit",
  "analyses": [
    {
      "id": "an_92fa1c784e",
      "repoOwner": "actions",
      "repoName": "toolkit",
      "runId": 40107921601,
      "jobId": 120913369258,
      "workflowName": "toolkit-audit",
      "branch": "main",
      "commitSha": "67a8b9c",
      "jobName": "Audit",
      "failureCategory": "DEPENDENCY_ERROR",
      "categoryDisplayName": "Dependency",
      "severity": "HIGH",
      "matchStrength": "HIGH",
      "summary": "Dependency resolution or package installation failed during job \"Audit\".",
      "evidence": [ ... ],
      "recommendations": [ ... ],
      "createdAt": "2026-10-30T14:00:00.000Z",
      "isLogTruncated": false,
      "htmlUrl": "https://github.com/actions/toolkit/actions/runs/40107921601/job/120913369258"
    }
  ]
}
```


