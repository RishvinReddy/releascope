# Release Assurance Flow

```mermaid
flowchart LR
    CI["1. CI Status & 47-Rule Findings"] --> Val["2. 6-Check Remediation Diff Validator"]
    Val --> AI["3. Optional AI Advisory Summary"]
    AI --> Gate["4. Deterministic Policy Gate (Blocks on Red CI)"]
    Gate --> Human["5. Engineer Final Sign-Off"]
```
