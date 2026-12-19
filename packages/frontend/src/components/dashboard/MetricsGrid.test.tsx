import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MetricsGrid } from './MetricsGrid';
import type { WorkflowRun } from '@deploypulse/shared';

describe('MetricsGrid Component', () => {
  const mockRuns: WorkflowRun[] = [
    {
      id: 1,
      name: 'CI',
      workflowId: 10,
      status: 'completed',
      conclusion: 'success',
      branch: 'main',
      commitSha: '111',
      commitMessage: 'fix',
      author: 'alice',
      event: 'push',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      runStartedAt: '2026-01-01',
      durationSeconds: 60,
      htmlUrl: 'https://github.com',
      runNumber: 1
    },
    {
      id: 2,
      name: 'CI',
      workflowId: 10,
      status: 'completed',
      conclusion: 'success',
      branch: 'main',
      commitSha: '222',
      commitMessage: 'feat',
      author: 'bob',
      event: 'push',
      createdAt: '2026-01-02',
      updatedAt: '2026-01-02',
      runStartedAt: '2026-01-02',
      durationSeconds: 45,
      htmlUrl: 'https://github.com',
      runNumber: 2
    },
    {
      id: 3,
      name: 'CI',
      workflowId: 10,
      status: 'completed',
      conclusion: 'success',
      branch: 'main',
      commitSha: '333',
      commitMessage: 'test',
      author: 'charlie',
      event: 'push',
      createdAt: '2026-01-03',
      updatedAt: '2026-01-03',
      runStartedAt: '2026-01-03',
      durationSeconds: 50,
      htmlUrl: 'https://github.com',
      runNumber: 3
    },
    {
      id: 4,
      name: 'CI',
      workflowId: 10,
      status: 'completed',
      conclusion: 'failure',
      branch: 'main',
      commitSha: '444',
      commitMessage: 'broken',
      author: 'dave',
      event: 'push',
      createdAt: '2026-01-04',
      updatedAt: '2026-01-04',
      runStartedAt: '2026-01-04',
      durationSeconds: 12,
      htmlUrl: 'https://github.com',
      runNumber: 4
    }
  ];

  it('calculates metrics accurately based on loaded sample', () => {
    render(<MetricsGrid runs={mockRuns} totalHistoryCount={1500} />);

    // Sample size = 4
    expect(screen.getByText('SAMPLE RUNS')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/Total in repo history: 1,500/i)).toBeInTheDocument();

    // Successful runs = 3
    expect(screen.getByText('SUCCESSFUL RUNS')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    // Failed runs = 1
    expect(screen.getByText('FAILED RUNS')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();

    // Success rate = 75%
    expect(screen.getByText('SAMPLE SUCCESS RATE')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('handles empty run list safely without NaN', () => {
    render(<MetricsGrid runs={[]} totalHistoryCount={0} />);

    expect(screen.getByText('0%')).toBeInTheDocument();
  });
});
