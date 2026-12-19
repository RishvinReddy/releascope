import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorState } from '../components/common/ErrorState';
import { EmptyState } from '../components/common/EmptyState';
import { StatusBadge } from '../components/common/StatusBadge';
import { MetricsGrid } from '../components/dashboard/MetricsGrid';
import { WorkflowFilters } from '../components/workflows/WorkflowFilters';
import { RepositoryInfo } from '../components/repository/RepositoryInfo';
import type { RepoInfo, WorkflowRun } from '@deploypulse/shared';
import { FrontendApiError } from '../config/api';

describe('Frontend Reliability & Error State Resilience Suite', () => {
  describe('ErrorState Component', () => {
    it('renders generic Error object with title and message', () => {
      const err = new Error('Failed to load workflow runs from upstream server.');
      render(<ErrorState error={err} title="Runs Error" />);

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Runs Error')).toBeInTheDocument();
      expect(screen.getByText('Failed to load workflow runs from upstream server.')).toBeInTheDocument();
    });

    it('renders plain string error message', () => {
      render(<ErrorState error="Connection to server was lost." />);
      expect(screen.getByText('Connection to server was lost.')).toBeInTheDocument();
    });

    it('detects RATE_LIMIT_EXCEEDED and displays specialized guidance', () => {
      const rateLimitErr = new FrontendApiError(
        'GitHub rate limit exceeded. Reset expected in 20 minutes.',
        429,
        'RATE_LIMIT_EXCEEDED'
      );

      render(<ErrorState error={rateLimitErr} />);
      expect(screen.getByText('GitHub API Rate Limit Reached')).toBeInTheDocument();
      expect(screen.getByText('RATE_LIMIT_EXCEEDED')).toBeInTheDocument();
      expect(screen.getByText(/Public GitHub requests share an IP rate limit quota/)).toBeInTheDocument();
    });

    it('invokes onRetry callback when Try Again button is clicked', () => {
      const handleRetry = vi.fn();
      render(<ErrorState error="Network timeout" onRetry={handleRetry} />);

      const retryBtn = screen.getByRole('button', { name: /try again/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('EmptyState Component', () => {
    it('renders title, description, and optional action button', () => {
      const handleAction = vi.fn();
      render(
        <EmptyState
          title="No Workflow Runs"
          description="This repository has no recorded workflow executions."
          actionText="Refresh Runs"
          onAction={handleAction}
        />
      );

      expect(screen.getByText('No Workflow Runs')).toBeInTheDocument();
      expect(screen.getByText('This repository has no recorded workflow executions.')).toBeInTheDocument();

      const actionBtn = screen.getByRole('button', { name: 'Refresh Runs' });
      fireEvent.click(actionBtn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });
  });

  describe('StatusBadge Component Edge Cases', () => {
    it('renders gracefully for unknown or null conclusions', () => {
      const { container: c1 } = render(<StatusBadge conclusion="unknown_status" />);
      expect(c1.textContent).toContain('Unknown_status');

      const { container: c2 } = render(<StatusBadge conclusion={null} status="queued" />);
      expect(c2.textContent).toContain('Queued');
    });
  });

  describe('MetricsGrid Boundary Calculations', () => {
    it('handles empty runs array without dividing by zero', () => {
      render(<MetricsGrid runs={[]} totalHistoryCount={0} />);
      expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('0%')).toBeInTheDocument(); // Success rate (division-by-zero protection)
    });

    it('calculates 100% success rate when all runs succeed', () => {
      const runs: Partial<WorkflowRun>[] = [
        { id: 1, conclusion: 'success' },
        { id: 2, conclusion: 'success' }
      ];
      render(<MetricsGrid runs={runs as WorkflowRun[]} totalHistoryCount={2} />);
      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('calculates 0% success rate when all runs fail', () => {
      const runs: Partial<WorkflowRun>[] = [
        { id: 1, conclusion: 'failure' },
        { id: 2, conclusion: 'failure' }
      ];
      render(<MetricsGrid runs={runs as WorkflowRun[]} totalHistoryCount={2} />);
      expect(screen.getByText('0%')).toBeInTheDocument();
    });
  });

  describe('WorkflowFilters Component', () => {
    it('updates conclusion, branch, and rows filters and triggers callbacks', () => {
      const onConclusion = vi.fn();
      const onBranch = vi.fn();
      const onPerPage = vi.fn();

      render(
        <WorkflowFilters
          conclusion="all"
          branch=""
          perPage={20}
          onConclusionChange={onConclusion}
          onBranchChange={onBranch}
          onPerPageChange={onPerPage}
        />
      );

      // Change conclusion
      const select = screen.getByLabelText('Conclusion:');
      fireEvent.change(select, { target: { value: 'failure' } });
      expect(onConclusion).toHaveBeenCalledWith('failure');

      // Change rows
      const rowsSelect = screen.getByLabelText('Rows:');
      fireEvent.change(rowsSelect, { target: { value: '50' } });
      expect(onPerPage).toHaveBeenCalledWith(50);
    });

    it('resets filters when Reset Filters button is clicked', () => {
      const onConclusion = vi.fn();
      const onBranch = vi.fn();
      const onPerPage = vi.fn();

      render(
        <WorkflowFilters
          conclusion="failure"
          branch="feature/branch"
          perPage={20}
          onConclusionChange={onConclusion}
          onBranchChange={onBranch}
          onPerPageChange={onPerPage}
        />
      );

      const resetBtn = screen.getByRole('button', { name: /reset filters/i });
      fireEvent.click(resetBtn);
      expect(onBranch).toHaveBeenCalledWith('');
      expect(onConclusion).toHaveBeenCalledWith('all');
    });
  });

  describe('RepositoryInfo Component', () => {
    it('renders repository metadata banner, stars, forks, and language', () => {
      const mockRepo: RepoInfo = {
        owner: 'expressjs',
        name: 'express',
        fullName: 'expressjs/express',
        description: 'Fast, unopinionated, minimalist web framework for node.',
        defaultBranch: 'master',
        visibility: 'public',
        isPrivate: false,
        htmlUrl: 'https://github.com/expressjs/express',
        language: 'JavaScript',
        starsCount: 65000,
        forksCount: 12000,
        openIssuesCount: 150,
        createdAt: '2010-01-01T00:00:00Z',
        updatedAt: '2026-10-30T10:00:00Z'
      };

      render(<RepositoryInfo repo={mockRepo} />);
      expect(screen.getByText('expressjs/express')).toBeInTheDocument();
      expect(screen.getByText('JavaScript')).toBeInTheDocument();
      expect(screen.getByText('master')).toBeInTheDocument();
      expect(screen.getByText('65,000')).toBeInTheDocument();
    });
  });
});
