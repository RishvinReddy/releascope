import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AiLifecycleWorkbench } from './AiLifecycleWorkbench';
import * as api from '../../config/api';

describe('AiLifecycleWorkbench', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays graceful unavailable advisory when Ollama is offline', async () => {
    vi.spyOn(api, 'runReleaseReadinessAdvisor').mockResolvedValue({
      capability: 'release-readiness',
      aiGenerated: true,
      advisoryOnly: true,
      model: 'qwen3.5:9b',
      generatedAt: '2026-12-20T06:00:00.000Z',
      latencyMs: 4,
      status: 'OLLAMA_UNAVAILABLE',
      data: null,
      error: 'Local Ollama daemon is offline.'
    });

    render(<AiLifecycleWorkbench />);
    fireEvent.click(screen.getByRole('button', { name: /Explain Release Readiness/i }));

    expect(await screen.findByText(/AI-GENERATED ADVISORY/i)).toBeInTheDocument();
    expect(screen.getByText(/Local AI advisory unavailable \(OLLAMA_UNAVAILABLE\)/i)).toBeInTheDocument();
  });

  it('renders editable release notes markdown and grounded Repository Q&A', async () => {
    vi.spyOn(api, 'generateAiReleaseNotes').mockResolvedValue({
      capability: 'release-notes',
      aiGenerated: true,
      advisoryOnly: true,
      model: 'qwen3.5:9b',
      generatedAt: '2026-12-20T06:00:00.000Z',
      latencyMs: 120,
      status: 'COMPLETED',
      data: {
        title: 'Release v1.0.2',
        audience: 'technical',
        markdown: '## Bug Fixes\n- Restored <= 0 alert boundary (abc1234)',
        breakingChanges: [],
        bugFixes: ['Restored <= 0 alert boundary'],
        securityChanges: [],
        sourceReferences: ['abc1234']
      }
    });

    vi.spyOn(api, 'askRepositoryIntelligence').mockResolvedValue({
      capability: 'repository-qa',
      aiGenerated: true,
      advisoryOnly: true,
      model: 'qwen3.5:9b',
      generatedAt: '2026-12-20T06:00:00.000Z',
      latencyMs: 95,
      status: 'COMPLETED',
      data: {
        answer: 'Latest CI run failed due to TEST_ASSERTION_ERROR in threshold.test.ts.',
        evidenceReferences: ['TEST_ASSERTION_ERROR'],
        uncertainty: 'Derived from latest stored analysis.',
        followUpSuggestions: []
      }
    });

    render(<AiLifecycleWorkbench />);

    // Release Notes tab
    fireEvent.click(screen.getByRole('tab', { name: /Release Notes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Draft Release Notes/i }));

    const textarea = await screen.findByLabelText(/Editable release notes markdown/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Restored <= 0 alert boundary');
    fireEvent.change(textarea, { target: { value: '## Edited Notes' } });
    expect(textarea.value).toBe('## Edited Notes');

    // Repository Q&A tab
    fireEvent.click(screen.getByRole('tab', { name: /Repository Q&A/i }));
    fireEvent.change(screen.getByLabelText(/Ask about connected repositories/i), {
      target: { value: 'Why did CI fail?' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Ask Repository Intelligence/i }));

    await waitFor(() => {
      expect(screen.getByText(/TEST_ASSERTION_ERROR in threshold\.test\.ts/i)).toBeInTheDocument();
    });
  });
});
