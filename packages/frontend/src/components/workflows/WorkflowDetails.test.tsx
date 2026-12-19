import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { WorkflowDetails } from './WorkflowDetails';
import * as api from '../../config/api';
import type { WorkflowRun } from '@deploypulse/shared';

describe('WorkflowDetails Component', () => {
  const mockRun: WorkflowRun = {
    id: 9001,
    name: 'Main Integration Pipeline',
    workflowId: 99,
    status: 'completed',
    conclusion: 'failure',
    branch: 'fix/login',
    commitSha: 'c0ffee123456',
    commitMessage: 'fix: validate login token',
    author: 'johndoe',
    event: 'push',
    createdAt: '2026-02-01T15:00:00Z',
    updatedAt: '2026-02-01T15:03:00Z',
    runStartedAt: '2026-02-01T15:00:00Z',
    durationSeconds: 180,
    htmlUrl: 'https://github.com/org/repo/actions/runs/9001',
    runNumber: 42
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders run metadata, jobs, and highlights failed steps', async () => {
    vi.spyOn(api, 'fetchWorkflowJobs').mockResolvedValue({
      totalCount: 1,
      jobs: [
        {
          id: 801,
          runId: 9001,
          name: 'Lint & Test Job',
          status: 'completed',
          conclusion: 'failure',
          startedAt: '2026-02-01T15:00:05Z',
          completedAt: '2026-02-01T15:03:00Z',
          durationSeconds: 175,
          htmlUrl: 'https://github.com/org/repo/actions/runs/9001/job/801',
          runnerName: 'ubuntu-22.04',
          runnerGroupName: 'GitHub-hosted',
          steps: [
            {
              name: 'Checkout source',
              status: 'completed',
              conclusion: 'success',
              number: 1,
              startedAt: '2026-02-01T15:00:05Z',
              completedAt: '2026-02-01T15:00:10Z'
            },
            {
              name: 'Run integration test suite',
              status: 'completed',
              conclusion: 'failure',
              number: 2,
              startedAt: '2026-02-01T15:00:11Z',
              completedAt: '2026-02-01T15:03:00Z'
            }
          ]
        }
      ]
    });

    const onClose = vi.fn();
    render(
      <WorkflowDetails
        owner="org"
        repo="repo"
        run={mockRun}
        onClose={onClose}
      />
    );

    // Metadata checks
    expect(screen.getByText('Run #42 · ID: 9001')).toBeInTheDocument();
    expect(screen.getByText('Main Integration Pipeline')).toBeInTheDocument();
    expect(screen.getByText('johndoe')).toBeInTheDocument();
    expect(screen.getByText('fix: validate login token')).toBeInTheDocument();
    expect(screen.getByText('3m 0s')).toBeInTheDocument(); // 180s

    // Wait for jobs to load
    await waitFor(() => {
      expect(screen.getByText('Lint & Test Job')).toBeInTheDocument();
    });

    // Check failed job badge and failed step
    expect(screen.getByText('1 Job Failed')).toBeInTheDocument();
    expect(screen.getByText('Run integration test suite')).toBeInTheDocument();
    expect(screen.getByTestId('step-item-2')).toHaveClass('step-failed');

    // Check analysis button is available for failed run
    const analyzeBtn = screen.getByRole('button', { name: /Analyze Failure/i });
    expect(analyzeBtn).toBeInTheDocument();
    expect(analyzeBtn).not.toBeDisabled();

    // Close button check
    const closeBtn = screen.getByRole('button', { name: /Close details drawer/i });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
