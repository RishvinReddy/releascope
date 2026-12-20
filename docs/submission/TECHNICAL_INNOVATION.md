# Technical Innovation

Releascope’s engineering value lies in practical reliability guardrails that make local AI usable alongside deterministic CI/CD verification:

1. **Deterministic Precedence Over AI Optimism:** AI never decides release safety. Failing GitHub Actions jobs and the 47-rule analyzer (`services/analyzer/analyzer.engine.ts`) override any AI summary, keeping engineers in control.
2. **Directional Diff Polarity & Evidence Grounding:** `modules/ai/diff-grounder.ts` separates `-` deleted lines from `+` added lines and validates that AI-cited file paths and evidence tokens actually exist in the retrieved context, rejecting hallucinated citations.
3. **6-Check Remediation Validation:** `modules/ai/remediation-validator.ts` verifies unified diff hunk headers, target file existence, and syntactic sanity before surfacing patch proposals.
4. **Native Ollama Pull & Loopback SSRF Guard:** `modules/ollama-management/` installs models via Ollama’s native `/api/pull` HTTP stream (never arbitrary shell commands), persists download jobs in SQLite, validates model identifiers against strict regexes, and restricts Ollama endpoints to loopback / configured local hosts.
5. **Capability Compatibility Enforcement:** Workload assignments (`model-capabilities.service.ts`) reject mismatched models—for example, preventing a chat model such as `qwen3.5:9b` from being assigned to `embedding`.
6. **Encrypted Multi-Token Vault with Rate-Limit Failover:** `github-token-vault.service.ts` encrypts UI-submitted PATs using `AES-256-GCM` in SQLite, never returns raw tokens to the frontend, and supports pooling multiple PATs with automatic failover on `401`/`403`/`429`.
7. **Deletion Guard on Conditional Polling:** `repository.monitor.service.ts` uses HTTP ETag `304` caching and protects historical commit/branch records if GitHub branch discovery is truncated.
