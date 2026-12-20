# Data Flow Diagram

```mermaid
flowchart TD
    GH["GitHub Actions Job Log"] --> Stream["Bounded Log Stream (10MB Max)"]
    Stream --> Redact["ANSI Strip + Secret Redactor"]
    Redact --> Rules["47-Rule Deterministic Analyzer"]
    Rules --> DB["SQLite WAL Persistence"]
    DB --> UI["Telemetry / Workflow Explorer / Archive"]
    DB -. optional .-> S3["AWS S3 Evidence Bundle"]
```
