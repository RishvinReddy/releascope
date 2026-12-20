import { spawn, execFile, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { ollamaClient, OllamaClient } from './ollama.client.js';
import { AppError } from '../../middleware/errorHandler.js';

const execFileAsync = promisify(execFile);

const MODEL_NAME_REGEX = /^[a-zA-Z0-9._:/-]{1,120}$/;

export interface OllamaCheckResult {
  binaryInstalled: boolean;
  daemonRunning: boolean;
  availableModels: string[];
  activeModel: string;
  managedByReleascope: boolean;
  message: string;
}

export interface OllamaStartResult {
  running: boolean;
  model: string;
  availableModels: string[];
  message: string;
}

export interface OllamaStopResult {
  running: boolean;
  message: string;
}

export class OllamaRuntimeService {
  private managedProcess: ChildProcess | null = null;

  constructor(private readonly client: OllamaClient = ollamaClient) {}

  public async isBinaryInstalled(): Promise<boolean> {
    try {
      await execFileAsync('ollama', ['--version'], { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }

  private async waitForDaemon(timeoutMs = 3500): Promise<Awaited<ReturnType<OllamaClient['checkHealth']>>> {
    const deadline = Date.now() + timeoutMs;
    let health = await this.client.checkHealth();
    while (health.status === 'DOWN' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 300));
      health = await this.client.checkHealth();
    }
    return health;
  }

  private spawnServe(): boolean {
    if (this.managedProcess && !this.managedProcess.killed) {
      return true;
    }
    try {
      const child = spawn('ollama', ['serve'], {
        stdio: 'ignore',
        detached: false
      });
      child.on('exit', () => {
        if (this.managedProcess === child) {
          this.managedProcess = null;
        }
      });
      child.on('error', () => {
        if (this.managedProcess === child) {
          this.managedProcess = null;
        }
      });
      this.managedProcess = child;
      return true;
    } catch {
      return false;
    }
  }

  public async checkAndDiscover(): Promise<OllamaCheckResult> {
    const binaryInstalled = await this.isBinaryInstalled();
    let health = await this.client.checkHealth();

    if (health.status === 'DOWN' && binaryInstalled) {
      this.spawnServe();
      health = await this.waitForDaemon(3500);
    }

    const daemonRunning = health.status !== 'DOWN';
    return {
      binaryInstalled,
      daemonRunning,
      availableModels: health.availableModels,
      activeModel: this.client.getTargetModel(),
      managedByReleascope: Boolean(this.managedProcess && !this.managedProcess.killed),
      message: !binaryInstalled
        ? 'Ollama binary was not found on PATH.'
        : daemonRunning
          ? health.availableModels.length > 0
            ? `Ollama is ready with ${health.availableModels.length} local model(s).`
            : 'Ollama daemon is running, but no local models are installed yet.'
          : 'Ollama daemon is not responding on 127.0.0.1:11434.'
    };
  }

  public async startModel(model: string): Promise<OllamaStartResult> {
    const trimmed = model.trim();
    if (!MODEL_NAME_REGEX.test(trimmed)) {
      throw new AppError('Invalid Ollama model name.', 400, 'INVALID_MODEL_NAME');
    }

    let health = await this.client.checkHealth();
    if (health.status === 'DOWN') {
      const binaryInstalled = await this.isBinaryInstalled();
      if (!binaryInstalled) {
        throw new AppError('Ollama is not installed on this machine.', 503, 'OLLAMA_NOT_INSTALLED');
      }
      this.spawnServe();
      health = await this.waitForDaemon(4000);
      if (health.status === 'DOWN') {
        throw new AppError('Failed to start local Ollama daemon.', 503, 'OLLAMA_START_FAILED');
      }
    }

    const baseUrl = this.client.getBaseUrl();
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: trimmed,
        prompt: '',
        keep_alive: '10m',
        stream: false
      })
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      if (res.status === 404 || bodyText.toLowerCase().includes('not found')) {
        throw new AppError(
          `Model '${trimmed}' is not installed locally. Run 'ollama pull ${trimmed}' first.`,
          404,
          'MODEL_NOT_INSTALLED'
        );
      }
      throw new AppError(
        `Ollama failed to load model '${trimmed}' (HTTP ${res.status}).`,
        502,
        'OLLAMA_MODEL_LOAD_FAILED'
      );
    }

    this.client.setTargetModel(trimmed);
    const updatedHealth = await this.client.checkHealth();

    return {
      running: updatedHealth.status === 'READY',
      model: trimmed,
      availableModels: updatedHealth.availableModels,
      message: `Model '${trimmed}' is loaded and ready for local inference.`
    };
  }

  public async stopRuntime(): Promise<OllamaStopResult> {
    const baseUrl = this.client.getBaseUrl();
    const activeModel = this.client.getTargetModel();

    // Unload active model from memory (best-effort)
    try {
      await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: activeModel,
          prompt: '',
          keep_alive: 0,
          stream: false
        })
      });
    } catch {
      // Ignore if already down
    }

    if (this.managedProcess && !this.managedProcess.killed) {
      this.managedProcess.kill('SIGTERM');
      this.managedProcess = null;
    }

    // Wait briefly and check if daemon is still running (e.g. started externally)
    await new Promise((r) => setTimeout(r, 400));
    let health = await this.client.checkHealth();
    if (health.status !== 'DOWN') {
      try {
        await execFileAsync('pkill', ['-x', 'ollama'], { timeout: 3000 });
        await new Promise((r) => setTimeout(r, 400));
        health = await this.client.checkHealth();
      } catch {
        // Ignore if pkill fails or permission denied
      }
    }

    const stillRunning = health.status !== 'DOWN';
    return {
      running: stillRunning,
      message: stillRunning
        ? 'Active model unloaded, though an external Ollama daemon is still running.'
        : 'Ollama runtime stopped.'
    };
  }
}

export const ollamaRuntimeService = new OllamaRuntimeService();
