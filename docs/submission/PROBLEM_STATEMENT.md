# Problem Statement

Modern software delivery teams rely on automated CI/CD pipelines, yet diagnosing why a build or test failed—and deciding whether a fix is safe to ship—remains fragmented and error-prone:

1. **Fragmented CI/CD Visibility:** Repository metadata, branch histories, workflow runs, job logs, and code diffs live across separate GitHub views, making root-cause correlation slow.
2. **Noisy, Unstructured Build Logs:** Raw GitHub Actions logs can reach megabytes of ANSI-escaped output, forcing engineers to hunt manually for the first actionable failure line—and risking accidental exposure of leaked tokens in persisted logs.
3. **Unverified AI Code-Review Wrappers:** Sending proprietary source code and logs to third-party cloud LLMs introduces privacy and IP concerns, while unconstrained bots frequently hallucinate file paths, invert diff polarity (`-` deleted vs `+` added), or suggest approving changes even when CI is red.
4. **Silent Boundary Regressions:** Subtle logic changes (such as `temperature <= 0` changed to `temperature < 0` in a winter-relief alert service) can slip past superficial review unless failing test evidence explicitly blocks release.
5. **Lack of Local Model Lifecycle Tooling:** Teams adopting local open-weights models via Ollama often lack an integrated UI to check host hardware compatibility, pull models safely, validate capabilities (e.g., chat vs embedding), and assign models per workload.
