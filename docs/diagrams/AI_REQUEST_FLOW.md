# AI Request & Local Model Hub Flow

```mermaid
flowchart LR
    User["Engineer / AI Command Center"] --> Sanitizer["Prompt Sanitizer + Injection Delimiters"]
    Sanitizer --> Queue["Single-Concurrency AiQueueService"]
    Queue --> Grounder["Directional Diff Grounder (- vs +)"]
    Grounder --> Ollama["Local Ollama HTTP API (127.0.0.1:11434)"]
    Ollama --> Zod["Zod Structured Schema Validator"]
    Zod --> Advisory["Advisory Output (Non-Authoritative)"]
```
