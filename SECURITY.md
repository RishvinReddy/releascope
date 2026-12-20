# Security Policy

## Reporting & Disclosure

If you discover a security issue in Releascope, please report it privately to the maintainers rather than opening a public GitHub issue with exploit details or credentials.

## Verified Security Controls

- **Secret Redaction:** CI logs and AI prompts are scrubbed of GitHub tokens, AWS keys, Bearer headers, and private keys before SQLite persistence or Ollama inference.
- **Encrypted GitHub Token Vault:** UI-saved PATs are encrypted at rest with `AES-256-GCM` in SQLite (`packages/backend/src/services/github/github-token-vault.service.ts`) and never returned in plaintext to the browser.
- **Ollama Loopback & Identifier Validation:** Local AI management validates model identifiers and restricts Ollama endpoints to loopback / configured local URLs.
- **Input & Path Validation:** Express routes use Zod validation; Code Studio enforces path-traversal rejection.

## Explicit Deployment Boundaries

- **Single-Team / Controlled-Network Scope:** Multi-user authentication and RBAC are not implemented. Do not expose port `3001` directly to the public internet without an authenticating reverse proxy or VPN.
- **Code Studio Isolation:** Enforces application-level path validation and syntax checks, not OS container/VM sandboxing.
- **AWS S3 Evidence Vault:** Uses `SHA-256` digests and `AES256` SSE-S3 encryption; configure S3 Object Lock and versioning in AWS if WORM retention is required.

See [docs/submission/SECURITY_AND_PRIVACY.md](docs/submission/SECURITY_AND_PRIVACY.md) for the complete threat model.
