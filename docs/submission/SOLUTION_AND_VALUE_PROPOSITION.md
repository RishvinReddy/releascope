# Solution & Value Proposition

Releascope connects seven verifiable engineering stages into a single local-first workspace:

1. **GitHub Repository & Multi-Branch Discovery:** Connects via read-only Fine-Grained PATs (stored in `.env` or encrypted with `AES-256-GCM` in the SQLite Token Vault) and polls using conditional `If-None-Match` ETag headers (`304 Not Modified`) to conserve API quota.
2. **Bounded Log Streaming & Secret Redaction:** Streams failed job logs up to `MAX_LOG_SIZE_BYTES` (`10MB` default), normalizes ANSI sequences, and strips GitHub tokens, AWS keys, Bearer headers, and private keys before persistence.
3. **47-Rule Deterministic Diagnostics:** Classifies normalized logs across 10 categories (`dependency`, `test`, `build`, `lint`, `docker`, `configuration`, `permission`, `network`, `resource`, `unknown`) with exact line-level evidence.
4. **Optional Local AI Investigation (Ollama):** Executes structured JSON investigations via local Ollama (`http://127.0.0.1:11434`, default `qwen3.5:9b`) with prompt sanitization, directional diff grounding, and Zod schema validation.
5. **Code Studio Workspace:** Snapshots repository files into SQLite with path-traversal validation, Monaco inspection/editing, revert support, and static JSON/YAML/TypeScript syntax validation.
6. **Deterministic Policy Gate & 6-Check Validator:** Validates remediation diffs across 6 deterministic checks and enforces `CHANGES_REQUESTED` / `BLOCKED` whenever CI or deterministic tests fail—AI cannot override ground truth.
7. **Tamper-Evident AWS S3 Evidence Vault (Optional):** Archives canonical JSON evidence bundles with `SHA-256` digests and `AES256` SSE-S3 encryption when `AWS_S3_BUCKET` is configured.
