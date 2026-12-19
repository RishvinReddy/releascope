# DeployPulse — Job-Log Retrieval and Preprocessing Pipeline

**Module:** `@deploypulse/backend/src/services/logs/`  
**Phase:** Phase 4 — Job-Log Retrieval and Preprocessing  
**Status:** Completed and Verified  

---

## 1. Overview and Objective

The log retrieval and preprocessing pipeline in DeployPulse is responsible for securely obtaining GitHub Actions job logs for failed workflow executions, enforcing memory and streaming size limits, normalizing terminal output, and aggressively redacting credentials and secrets before any diagnostic analysis or persistence occurs.

```text
GitHub Actions API
      │
      ▼
Failed Workflow Run Discovery
      │
      ▼
Failed-Job Validation & Ownership Check
      │
      ▼
GitHub Log Download Request (302 Redirect Handshake)
      │
      ▼
Safe Redirect Domain Verification (Strip Auth Headers)
      │
      ▼
10 MB Stream Enforcer (Real-time Byte Cap & Chunk Truncation)
      │
      ▼
Log Text Normalizer (ANSI Stripping, CRLF->LF, Control Chars)
      │
      ▼
Multi-Pattern Secret Redactor (Tokens, Keys, DB Passwords, PEMs)
      │
      ▼
Sanitized Processed Job Log (Internal Data Contract)
      │
      ▼
Ready for Failure-Analysis Engine (Phase 5)
```

---

## 2. Architecture and File Organization

The log processing subsystem is organized within `packages/backend/src/services/logs/`:

| File | Purpose |
|---|---|
| `log.constants.ts` | Configuration constants, 10MB buffer ceiling, timeout thresholds, and permitted redirect domains. |
| `log.types.ts` | Shared TypeScript interfaces: `LogDownloadResult`, `NormalizedLogResult`, `RedactionResult`, and `ProcessedJobLog`. |
| `log.errors.ts` | Specialized error hierarchy inheriting from `AppError` (`JobNotFailedError`, `JobMismatchError`, `LogNotFoundError`, `UnsafeRedirectError`, `LogDownloadTimeoutError`, `LogDownloadError`). |
| `log.downloader.ts` | Handles initial GitHub API request, validates and follows 302 redirects safely, strips Authorization headers on external hosts, and streams content with early abort byte limits. |
| `log.normalizer.ts` | Cleans terminal artifacts, removes ANSI escape sequences, standardizes line endings, collapses redundant blank lines, and preserves stack traces, file paths, and timestamps. |
| `log.redactor.ts` | Multi-pattern regex redaction engine replacing sensitive credentials with explicit indicators (`[REDACTED_...]`). |
| `log.processor.ts` | High-level orchestrator executing the 7-step pipeline from job verification to sanitized metadata synthesis. |

---

## 3. Failed-Job Verification

Before any network request for log content is dispatched, `LogProcessor.processFailedJobLog()` enforces strict pre-conditions:

1. **Repository Parameter Validation:** Validates `owner` and `repo` syntax using alphanumeric and permitted character regexes.
2. **Identifier Validation:** Ensures `runId` and `jobId` are positive integer numbers.
3. **Run-Job Relationship Verification:** Queries `GitHubJobService.getWorkflowJobs()` for the target workflow run and confirms that the provided `jobId` actually belongs to that specific workflow run. Cross-repository or cross-run job spoofing is rejected with `JobMismatchError` (HTTP 400).
4. **Conclusion State Gate:** Inspects the job's `conclusion` property. Only jobs with `conclusion === 'failure'` are permitted. Successful, cancelled, in-progress, or queued jobs are rejected with `JobNotFailedError` (HTTP 400).

---

## 4. GitHub Log Downloading and Safe Redirects

GitHub Actions does not return raw job logs directly in the API response. Instead, `GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs` issues an HTTP 302 redirect pointing to a pre-signed, time-limited storage URL (hosted on Azure Blob Storage or AWS S3 by GitHub).

### Download Protocol:
1. **Initial API Request:**
   - Dispatched with `redirect: 'manual'` to prevent automated client forwarding.
   - Sent with standard GitHub API headers:
     - `Accept: application/vnd.github+json`
     - `X-GitHub-Api-Version: 2022-11-28`
     - `User-Agent: DeployPulse-Server/1.0`
     - `Authorization: Bearer <GITHUB_TOKEN>` (when configured).
2. **Redirect Validation:**
   - Evaluates the `Location` header.
   - Rejects non-HTTPS schemes with `UnsafeRedirectError`.
   - Validates that the hostname matches an allowed GitHub asset host suffix:
     - `github.com`
     - `api.github.com`
     - `githubusercontent.com`
     - `actions.githubusercontent.com`
     - `blob.core.windows.net`
     - `amazonaws.com`
   - Unrecognized domains or arbitrary external endpoints trigger `UnsafeRedirectError` (HTTP 502) preventing SSRF.
3. **Credential Stripping:**
   - **Crucial Security Requirement:** When fetching the signed redirect URL, the `Authorization` header is completely removed. The pre-signed URL contains its own temporary SAS/HMAC query parameters. Forwarding GitHub bearer tokens to third-party storage infrastructure is strictly prevented.
4. **Temporary URL Non-Persistence:**
   - The signed redirect URL is used exclusively in-memory for the duration of the download. It is **never** written to database tables, **never** logged to server consoles, and **never** returned in API responses to the frontend.

---

## 5. Strict 10 MB Size Limit and Streaming

To prevent unbounded memory allocation and Denial of Service (DoS) attacks via multi-gigabyte log bombs, size limits are enforced during stream ingestion:

1. **Streaming Reader:** Log content is consumed chunk-by-chunk via `ReadableStreamDefaultReader<Uint8Array>`.
2. **Byte Counting:** A running accumulator tracks exact byte lengths of chunks as they arrive from the network socket.
3. **Early Abort:**
   - As soon as incoming bytes exceed `LOG_CONSTANTS.MAX_LOG_SIZE_BYTES` (10,485,760 bytes / 10 MB), the reader immediately terminates the connection via `reader.cancel('Max log size exceeded')`.
   - The buffer is sliced to retain only the allowed capacity.
   - Truncation metadata is recorded: `isTruncated = true`.
4. **Content-Length Handling:**
   - If `Content-Length` is provided, it is captured as `originalSizeBytes`.
   - If `Content-Length` is absent, invalid, or zero, `originalSizeBytes` falls back to total bytes read.
   - Truncation status is never silently hidden.

---

## 6. Log Normalization

Raw CI/CD logs contain extensive terminal escape codes, ANSI color formatting, carriage returns, and control sequences. `LogNormalizer` standardizes the text while safeguarding diagnostic integrity:

1. **Line Ending Standardization:** All `\r\n` (Windows CRLF) and isolated `\r` (carriage returns from terminal progress bars) are converted to standard Unix `\n` (LF).
2. **ANSI Escape Sequence Removal:** Strips all ANSI terminal escapes (colors, styles, cursor positioning, erase line commands) via regex:
   ```regex
   /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g
   ```
3. **Control Character Filtering:** Removes non-printable ASCII control characters (`\x00-\x08`, `\x0B-\x0C`, `\x0E-\x1F`, `\x7F`) while strictly preserving tabs (`\t`) and newlines (`\n`).
4. **Excessive Blank Line Collapsing:** Collapses streaks of 3 or more empty lines down to at most 2 blank lines, reducing vertical bloat while preserving paragraph structure.
5. **Preservation Guarantees:**
   - Stack traces and file paths (e.g., `at /app/src/index.ts:45:12`) remain untouched.
   - ISO timestamps (`2026-10-30T10:14:02.1234567Z`) are preserved for timeline sequencing.
   - Line numbers remain deterministic.

---

## 7. Multi-Pattern Secret Redaction

`LogRedactor` inspects normalized log content with a comprehensive battery of pattern-matching rules and replaces detected secrets with explicit replacement tokens.

### Redaction Rules and Indicators:

| Category | Pattern Target | Redaction Placeholder |
|---|---|---|
| **Private Keys** | `-----BEGIN [A-Z ]*PRIVATE KEY-----...-----END...-----` | `[REDACTED_PRIVATE_KEY]` |
| **GitHub Tokens** | `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_` tokens (36+ chars) | `[REDACTED_GITHUB_TOKEN]` |
| **Fine-grained PATs** | `github_pat_` tokens | `[REDACTED_GITHUB_TOKEN]` |
| **AWS Access Keys** | `AKIA...`, `ASIA...`, `ABIA...`, `ACCA...` (20 chars) | `[REDACTED_AWS_KEY]` |
| **AWS Secret Keys** | `aws_secret_access_key` / `aws_secret_key` assignments | `aws_secret_access_key = "[REDACTED_AWS_SECRET_KEY]"` |
| **Database URLs** | `postgres://`, `mysql://`, `mongodb://`, `redis://`, etc. with passwords | `proto://user:[REDACTED_DB_PASSWORD]@host` |
| **Authorization Headers** | `Authorization: Basic ...`, `Authorization: Token ...` | `Authorization: [REDACTED_AUTH_HEADER]` |
| **Bearer Tokens** | `Bearer <JWT or opaque token>` (12+ chars) | `Bearer [REDACTED_BEARER_TOKEN]` |
| **Password Assignments** | `password = "..."`, `client_secret = "..."` | `password = "[REDACTED_PASSWORD]"` |
| **API Keys** | `api_key = "..."`, `access_token = "..."`, `secret_key = "..."` | `api_key = "[REDACTED_API_KEY]"` |
| **Environment Secrets** | `NPM_TOKEN`, `DEPLOY_KEY`, `SLACK_TOKEN`, `STRIPE_KEY` | `KEY = "[REDACTED_SECRET]"` |

### Known Redaction Limitations:
- **Heuristic Pattern Matching:** Regex-based redaction cannot guarantee 100% detection of arbitrarily obfuscated secrets (e.g. base64-encoded custom payloads broken across lines or custom variable names).
- **False Positives:** Descriptive text explicitly assigning non-secret words to a variable matching pattern signatures could be redacted. The engine mitigates this by requiring length qualifiers and separator bounds (`=`, `:`).

---

## 8. Data Contract (`ProcessedJobLog`)

The output of the log pipeline is represented by `ProcessedJobLog`:

```typescript
export interface ProcessedJobLog {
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

### Prohibited Fields:
The following fields are strictly excluded from the contract and memory returns:
- GitHub authentication tokens.
- Signed log download URLs.
- Raw unredacted log text.
- Upstream HTTP response headers.

---

## 9. Upstream GitHub Authorization Behavior

During testing against public GitHub repositories, a critical upstream behavior was identified:
- **Requirement:** GitHub's REST API endpoint `GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs` requires repository admin privileges or an authenticated token with repository permissions. When unauthenticated or requested by a token lacking repo rights, GitHub responds with `HTTP 403: {"message":"Must have admin rights to Repository."}`.
- **Handling:** DeployPulse detects this condition specifically and provides an actionable error message (`LOG_ACCESS_FORBIDDEN` / `LOG_DOWNLOAD_ERROR`), informing the operator that a configured `GITHUB_TOKEN` with appropriate repository access is required to retrieve raw build logs for the specified repository.
