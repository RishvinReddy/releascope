# DeployPulse — Local LLM Setup Guide (`qwen2.5-coder:3b`)

DeployPulse Commit Intelligence uses **Qwen2.5-Coder-3B-Instruct** running completely locally on your system via **Ollama**.

---

## 1. System Requirements

| Specification | Minimum | Recommended |
|---|---|---|
| **RAM** | 8 GB | 16 GB+ |
| **GPU VRAM** | CPU-only supported | 4 GB+ (NVIDIA / Apple Silicon) |
| **Storage** | 3 GB free disk space | SSD with 10 GB free |
| **Model Size** | 1.9 GB download | In-memory footprint: ~2.5 GB |
| **Ollama Port** | `127.0.0.1:11434` | Loopback only |

---

## 2. Installation Instructions

### Windows (Winget)
```powershell
# 1. Install Ollama
winget install --id Ollama.Ollama --accept-source-agreements --accept-package-agreements --silent

# 2. Verify installation
ollama --version
```

### macOS (Homebrew)
```bash
brew install ollama
```

### Linux (Curl installer)
```bash
curl -fsSL https://ollama.com/install.sh | sh
```

---

## 3. Pulling the Required Model

Once Ollama is installed, pull the instruction-tuned coding model:

```bash
ollama pull qwen2.5-coder:3b
```

Verify that the model appears in your local model registry:

```bash
ollama list
```
Expected output:
```
NAME                 ID              SIZE      MODIFIED
qwen2.5-coder:3b     f72c60cabf62    1.9 GB    Just now
```

---

## 4. Running the Ollama Daemon

By default, Ollama runs in the background. If starting manually:

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11434"
ollama serve
```

Verify the endpoint is responding to HTTP probes:

```bash
curl -s http://127.0.0.1:11434/api/tags
```

---

## 5. DeployPulse Configuration

In your `.env` file at the root of DeployPulse:

```env
# Ollama Local LLM Configuration
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5-coder:3b
OLLAMA_ENABLED=true
OLLAMA_TIMEOUT_MS=60000
OLLAMA_MAX_RETRIES=2

# AI Commit Intelligence Tuning
AI_ANALYSIS_ENABLED=true
AI_ANALYSIS_MAX_DIFF_BYTES=100000
AI_ANALYSIS_MAX_FILES=25
```

---

## 6. Verifying Inference

You can verify inference directly from DeployPulse by opening the **AI Intelligence** tab in the DeployPulse UI and clicking **Review Commit** for `YashwanthNavari/testingfile`.

Or test via CLI:

```bash
node -e "
const { ollamaClient } = require('./packages/backend/dist/modules/ai/ollama.client.js');
(async () => {
  const status = await ollamaClient.checkHealth();
  console.log('Health:', status);
})();
"
```

