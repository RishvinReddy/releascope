# System Architecture Diagram

```mermaid
flowchart LR
    UI["React 18.3 SPA (Vite)"] --> API["Express 4 REST API (/api/*)"]
    API --> DB["SQLite WAL + Migrations"]
    API --> GH["GitHub REST API (ETag 304)"]
    API --> OL["Local Ollama (127.0.0.1:11434)"]
    API -. optional .-> S3["Amazon S3 Evidence Vault (SHA-256 + AES256)"]
```
