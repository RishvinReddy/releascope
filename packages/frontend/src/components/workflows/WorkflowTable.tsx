import React from 'react';
import type { WorkflowRun } from '@deploypulse/shared';
import { WorkflowRow } from './WorkflowRow';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { EmptyState } from '../common/EmptyState';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export interface WorkflowTableProps {
  runs: WorkflowRun[];
  loading: boolean;
  page: number;
  perPage: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onInspect: (run: WorkflowRun) => void;
  onResetFilters?: () => void;
  isFiltered?: boolean;
}

export const WorkflowTable: React.FC<WorkflowTableProps> = ({
  runs,
  loading,
  page,
  perPage,
  totalCount,
  totalPages,
  onPageChange,
  onInspect,
  onResetFilters,
  isFiltered = false
}) => {
  if (loading) {
    return (
      <div className="table-loading-container">
        <LoadingSkeleton rows={6} height="48px" />
      </div>
    );
  }

  if (runs.length === 0) {
    return (
      <EmptyState
        title="No Workflow Runs Found"
        description={
          isFiltered
            ? 'No workflow runs match your active conclusion or branch filters.'
            : 'This repository does not have any recorded GitHub Actions workflow runs.'
        }
        actionText={isFiltered ? 'Reset Filters' : undefined}
        onAction={isFiltered ? onResetFilters : undefined}
      />
    );
  }

  const startRecord = (page - 1) * perPage + 1;
  const endRecord = Math.min(page * perPage, totalCount);

  return (
    <div className="workflow-table-container">
      <div className="table-responsive">
        <table className="workflow-table" role="table">
          <thead>
            <tr>
              <th scope="col" className="th-workflow">Workflow</th>
              <th scope="col" className="th-status">Status</th>
              <th scope="col" className="th-branch">Branch</th>
              <th scope="col" className="th-commit">Commit</th>
              <th scope="col" className="th-event">Trigger</th>
              <th scope="col" className="th-duration">Duration</th>
              <th scope="col" className="th-created">Created</th>
              <th scope="col" className="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <WorkflowRow key={run.id} run={run} onInspect={onInspect} />
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="table-pagination-bar">
        <div className="pagination-info">
          Showing <span className="highlight-num mono-text">{startRecord}</span> to{' '}
          <span className="highlight-num mono-text">{endRecord}</span> of{' '}
          <span className="highlight-num mono-text">{totalCount.toLocaleString()}</span> runs
        </div>

        <div className="pagination-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            aria-label="First page"
          >
            <ChevronsLeft size={14} strokeWidth={2} />
            <span>First</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} strokeWidth={2} />
            <span>Prev</span>
          </button>
          <span className="page-indicator mono-text">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight size={14} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            aria-label="Last page"
          >
            <span>Last</span>
            <ChevronsRight size={14} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
};
