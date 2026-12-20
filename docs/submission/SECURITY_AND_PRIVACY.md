# Security & Privacy

Releascope reports its exact security controls via `GET /api/settings/security` (`packages/backend/src/routes/settings.router.ts`).

## Implemented Protections

1. **Multi-Pattern Secret Redaction:** Strips GitHub PATs, AWS keys, Bearer tokens, and private keys from streamed CI logs (`services/logs/`) and AI prompts (`modules/ai/ai.sanitizer.ts`) prior to SQLite persistence or Ollama inference.
2. **AES-256-GCM Encrypted GitHub Token Vault:** UI-saved tokens (`github-token-vault.service.ts`) are encrypted at rest in SQLite and verified via GitHub `/user`; raw tokens are never returned to the browser.
3. **SSRF & Loopback Restrictions:** `modules/ollama-management/` validates model names with strict regexes, uses Ollama’s native HTTP API instead of arbitrary shell execution, and restricts Ollama endpoints to loopback / configured local URLs.
4. **Input & Path Validation:** Zod schemas validate API payloads and AI JSON responses; Code Studio enforces path-traversal rejection (`code-studio.validator.service.ts`).
5. **Production Error Masking:** Centralized `errorHandler` suppresses raw stack traces when `NODE_ENV=production`.

## Explicit Security Limitations (Not Implemented)

- **Multi-User Authentication & RBAC:** Not implemented. Deploy only on `localhost` or behind an authenticating reverse proxy / VPN.
- **OS-Level Code Studio Sandboxing:** Code Studio performs application-level path validation and syntax checks, not OS container/VM isolation.
- **S3 Object Lock / WORM Retention:** `s3-evidence.service.ts` generates `SHA-256` hashes and uses `AES256` SSE-S3 encryption; true WORM requires configuring S3 Object Lock, versioning, and retention policies in AWS.
- **Offline Operation:** Local Ollama inference has zero cloud LLM egress, but GitHub integration and optional AWS S3 archival communicate externally.
