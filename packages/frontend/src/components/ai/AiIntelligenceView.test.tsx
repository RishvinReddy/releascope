import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AiIntelligenceView } from './AiIntelligenceView';
import * as api from '../../config/api';

describe('AiIntelligenceView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays honest Ollama Offline badge and clean empty state without hardcoded repo button', async () => {
    vi.spyOn(api, 'fetchAiStatus').mockResolvedValue({
      runtimeAvailable: false,
      modelAvailable: false,
      modelName: 'qwen2.5-coder:3b',
      lastSuccessfulInferenceAt: null,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 0, failedJobs: 0 },
      stats: { totalAnalyses: 0, totalFindings: 0, criticalFindings: 0, highFindings: 0, mediumFindings: 0, lowFindings: 0 }
    });
    vi.spyOn(api, 'fetchAiAnalyses').mockResolvedValue({
      analyses: [],
      totalCount: 0,
      page: 1,
      perPage: 25
    });

    render(<AiIntelligenceView />);

    await waitFor(() => {
      expect(screen.getByText(/Ollama Offline · qwen2\.5-coder:3b/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No Commit Analyses Found/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /YashwanthNavari\/testingfile/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Trigger On-Demand Review/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect((screen.getByLabelText(/Repository Owner/i) as HTMLInputElement).value).toBe('');
  });

  it('displays Ollama Online badge when runtimeAvailable is true', async () => {
    vi.spyOn(api, 'fetchAiStatus').mockResolvedValue({
      runtimeAvailable: true,
      modelAvailable: true,
      modelName: 'qwen2.5-coder:3b',
      lastSuccessfulInferenceAt: null,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 2, failedJobs: 0 },
      stats: { totalAnalyses: 0, totalFindings: 0, criticalFindings: 0, highFindings: 0, mediumFindings: 0, lowFindings: 0 }
    });
    vi.spyOn(api, 'fetchAiAnalyses').mockResolvedValue({
      analyses: [],
      totalCount: 0,
      page: 1,
      perPage: 25
    });

    render(<AiIntelligenceView />);

    await waitFor(() => {
      expect(screen.getByText(/Ollama Online · qwen2\.5-coder:3b/i)).toBeInTheDocument();
    });
  });

  it('checks Ollama, lets user select a model, runs it, and stops Ollama when online', async () => {
    const statusSpy = vi.spyOn(api, 'fetchAiStatus').mockResolvedValue({
      runtimeAvailable: false,
      modelAvailable: false,
      modelName: 'qwen2.5-coder:3b',
      lastSuccessfulInferenceAt: null,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 0, failedJobs: 0 },
      stats: { totalAnalyses: 0, totalFindings: 0, criticalFindings: 0, highFindings: 0, mediumFindings: 0, lowFindings: 0 }
    });
    vi.spyOn(api, 'fetchAiAnalyses').mockResolvedValue({
      analyses: [],
      totalCount: 0,
      page: 1,
      perPage: 25
    });
    const checkSpy = vi.spyOn(api, 'checkOllamaRuntime').mockResolvedValue({
      binaryInstalled: true,
      daemonRunning: true,
      availableModels: ['qwen2.5-coder:3b', 'llama3.2:3b'],
      activeModel: 'qwen2.5-coder:3b',
      managedByReleascope: true,
      message: 'Ollama is ready with 2 local model(s).'
    });
    const startSpy = vi.spyOn(api, 'startOllamaModel').mockResolvedValue({
      running: true,
      model: 'llama3.2:3b',
      availableModels: ['qwen2.5-coder:3b', 'llama3.2:3b'],
      message: "Model 'llama3.2:3b' is loaded and ready for local inference."
    });
    const stopSpy = vi.spyOn(api, 'stopOllamaRuntime').mockResolvedValue({
      running: false,
      message: 'Ollama runtime stopped.'
    });

    render(<AiIntelligenceView />);

    const runBtn = await screen.findByRole('button', { name: /Run Ollama/i });
    fireEvent.click(runBtn);

    expect(checkSpy).toHaveBeenCalledTimes(1);
    const select = await screen.findByLabelText(/Installed Local Models/i);
    fireEvent.change(select, { target: { value: 'llama3.2:3b' } });

    statusSpy.mockResolvedValue({
      runtimeAvailable: true,
      modelAvailable: true,
      modelName: 'llama3.2:3b',
      lastSuccessfulInferenceAt: null,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 0, failedJobs: 0 },
      stats: { totalAnalyses: 0, totalFindings: 0, criticalFindings: 0, highFindings: 0, mediumFindings: 0, lowFindings: 0 }
    });

    fireEvent.click(screen.getByRole('button', { name: /Run Selected Model/i }));

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith('llama3.2:3b');
      expect(screen.getByText(/Ollama Online · llama3\.2:3b/i)).toBeInTheDocument();
    });

    const stopBtn = await screen.findByRole('button', { name: /Stop Ollama/i });
    statusSpy.mockResolvedValue({
      runtimeAvailable: false,
      modelAvailable: false,
      modelName: 'llama3.2:3b',
      lastSuccessfulInferenceAt: null,
      queue: { pendingJobs: 0, runningJobs: 0, completedJobs: 0, failedJobs: 0 },
      stats: { totalAnalyses: 0, totalFindings: 0, criticalFindings: 0, highFindings: 0, mediumFindings: 0, lowFindings: 0 }
    });
    fireEvent.click(stopBtn);

    await waitFor(() => {
      expect(stopSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Ollama Offline · llama3\.2:3b/i)).toBeInTheDocument();
    });
  });
});
