import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkflowTable } from './WorkflowTable';
import type { WorkflowRun } from '@deploypulse/shared';

describe('WorkflowTable Component', () => {
  const mockRuns: WorkflowRun[] = [
    {
      id: 5001,
      name: 'Build and Test',
      workflowId: 10,
      status: 'completed',
      conclusion: 'success',
      branch: 'main',
      commitSha: 'abcdef1234567890',
      commitMessage: 'feat: add feature',
      author: 'alice',
      event: 'push',
      createdAt: '2026-02-01T12:00:00Z',
      updatedAt: '2026-02-01T12:02:30Z',
      runStartedAt: '2026-02-01T12:00:00Z',
      durationSeconds: 150,
      htmlUrl: 'https://github.com/org/repo/actions/runs/5001',
      runNumber: 12
    },
    {
      id: 5002,
      name: 'Deploy Staging',
      workflowId: 20,
      status: 'completed',
      conclusion: 'failure',
      branch: 'fix/auth',
      commitSha: '987654fedcba',
      commitMessage: 'fix: auth tokens',
      author: 'bob',
      event: 'pull_request',
      createdAt: '2026-02-01T13:00:00Z',
      updatedAt: '2026-02-01T13:01:00Z',
      runStartedAt: '2026-02-01T13:00:00Z',
      durationSeconds: 60,
      htmlUrl: 'https://github.com/org/repo/actions/runs/5002',
      runNumber: 13
    }
  ];

  it('renders workflow table headers and rows', () => {
    const onPageChange = vi.fn();
    const onInspect = vi.fn();

    render(
      <WorkflowTable
        runs={mockRuns}
        loading={false}
        page={1}
        perPage={20}
        totalCount={2}
        totalPages={1}
        onPageChange={onPageChange}
        onInspect={onInspect}
      />
    );

    expect(screen.getByText('Build and Test')).toBeInTheDocument();
    expect(screen.getByText('Deploy Staging')).toBeInTheDocument();
    expect(screen.getByText('2m 30s')).toBeInTheDocument(); // 150s
    expect(screen.getByText('1m 0s')).toBeInTheDocument(); // 60s
    expect(screen.getByText('abcdef1')).toBeInTheDocument();
  });

  it('triggers onInspect with selected run when clicking Inspect button', () => {
    const onPageChange = vi.fn();
    const onInspect = vi.fn();

    render(
      <WorkflowTable
        runs={mockRuns}
        loading={false}
        page={1}
        perPage={20}
        totalCount={2}
        totalPages={1}
        onPageChange={onPageChange}
        onInspect={onInspect}
      />
    );

    const inspectButtons = screen.getAllByRole('button', { name: /Inspect/i });
    fireEvent.click(inspectButtons[1]); // Click second run (5002)

    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(onInspect).toHaveBeenCalledWith(mockRuns[1]);
  });

  it('renders loading skeleton when loading', () => {
    render(
      <WorkflowTable
        runs={[]}
        loading={true}
        page={1}
        perPage={20}
        totalCount={0}
        totalPages={0}
        onPageChange={vi.fn()}
        onInspect={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Loading content...')).toBeInTheDocument();
  });

  it('renders empty state when no runs match', () => {
    render(
      <WorkflowTable
        runs={[]}
        loading={false}
        page={1}
        perPage={20}
        totalCount={0}
        totalPages={0}
        onPageChange={vi.fn()}
        onInspect={vi.fn()}
        isFiltered={true}
      />
    );

    expect(screen.getByText('No Workflow Runs Found')).toBeInTheDocument();
  });
});
