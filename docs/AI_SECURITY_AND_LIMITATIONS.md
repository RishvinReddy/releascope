# DeployPulse — AI Security Boundary & Known Limitations

DeployPulse Commit Intelligence was architected with enterprise-grade privacy and data boundaries.

---

## 1. Security Invariants & Privacy Boundary

### 100% Local Inference Guarantee
- **No External Cloud AI APIs:** All LLM inference executes strictly on the host machine via Ollama on loopback `127.0.0.1:11434`.
- **Zero Third-Party Code Transmission:** Source code, diffs, repository names, and developer emails are **never** transmitted to OpenAI, Anthropic, Google, or any external SaaS inference providers.
- **PAT Token Isolation:** GitHub Personal Access Tokens are used strictly for authenticated GET calls against `api.github.com` and are never embedded into LLM prompts.

### Automatic Pre-Inference Secret Sanitization
Before any git diff is passed to the LLM, `AiSanitizer` scans the text using deterministic regex patterns:
- Classic GitHub Personal Access Tokens (`ghp_...`)
- Fine-grained GitHub Tokens (`github_pat_...`)
- AWS Access Key IDs (`AKIA...`) and Secret Keys
- Bearer tokens, Slack tokens, OAuth tokens
- RSA/SSH Private Keys (`-----BEGIN RSA PRIVATE KEY-----`)
- Common credential variable assignments (`password = "..."`, `api_key = "..."`)

Any matched credentials are replaced with standardized redaction tokens (e.g. `[REDACTED_GITHUB_PAT]`).

### Prompt Injection Defenses
- Source diffs and commit messages are untrusted user input.
- `AiSanitizer.neutralizePromptInjection()` neutralizes structural delimiters (`<system>`, `</system>`, ```system).
- The LLM prompt is constructed with clear markdown and JSON boundaries that prevent malicious diff content from overriding the reviewer system role.

### Single-Concurrency Resource Protection
- Local LLM inference requires significant CPU/GPU compute and memory.
- `AiQueueService` strictly enforces **concurrency = 1**.
- Multiple commits queued at the same time are executed sequentially in FIFO order, preventing GPU Out-Of-Memory (OOM) errors or freezing the host workstation.

---

## 2. Limitations & Operational Scope

1. **Context Window & Diff Budgeting:**
   - Qwen2.5-Coder supports up to 32K context, but for optimal local latency, diffs are bounded to `AI_ANALYSIS_MAX_DIFF_BYTES` (default: 100 KB) and `AI_ANALYSIS_MAX_FILES` (default: 25).
   - Commits containing massive mechanical refactors (e.g., thousands of files) will have lower-priority files truncated, with an explicit truncation note recorded in the analysis limitations.

2. **Static Semantic Review vs. Runtime Execution:**
   - The LLM inspects code semantics and structural changes statically; it does not execute arbitrary code in a sandbox.
   - Dynamic behavior validation relies entirely on GitHub Actions test suites and runner logs.

3. **Deployment Verification Scope:**
   - DeployPulse inspects real GitHub Deployments and releases. If a repository has no deployment pipeline configured, it is reported as `UNKNOWN_OR_NOT_CONFIGURED` without simulation.

