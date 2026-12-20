# Limitations & Future Scope

## Current Limitations (Verified in v1.0.0)

- **No Multi-User Authentication / RBAC:** Releascope assumes localhost or an authenticating reverse proxy/VPN.
- **No OS-Level Code Studio Sandbox:** Workspace validation relies on path-traversal checks and static syntax validation, not container/VM isolation.
- **AWS S3 Live Archival & WORM:** S3 Evidence Vault (`AES256` SSE-S3 + `SHA-256`) is mock-tested (7 tests); live AWS upload, retrieval-side hash verification, and S3 Object Lock WORM retention are not configured.
- **Docker Verification:** Docker image construction is blocked in environments without a running Docker daemon.
- **Regex-Based Diagnostics:** The 47 deterministic rules match structured log patterns and do not execute target test suites directly.

## Future Scope (Not Yet Implemented)

- Multi-user OAuth / RBAC session management for shared team deployments.
- S3 Object Lock WORM retention and automated retrieval-side `SHA-256` verification.
- Additional CI/CD providers beyond GitHub Actions (GitLab CI, Buildkite).
- Isolated container execution sandbox for running proposed remediation tests.
