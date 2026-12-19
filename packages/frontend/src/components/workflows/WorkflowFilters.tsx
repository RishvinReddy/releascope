import React, { useState } from 'react';
import { Filter, GitBranch, X, RotateCcw } from 'lucide-react';

export interface WorkflowFiltersProps {
  conclusion: string;
  branch: string;
  perPage: number;
  onConclusionChange: (conclusion: string) => void;
  onBranchChange: (branch: string) => void;
  onPerPageChange: (perPage: number) => void;
  disabled?: boolean;
}

export const WorkflowFilters: React.FC<WorkflowFiltersProps> = ({
  conclusion,
  branch,
  perPage,
  onConclusionChange,
  onBranchChange,
  onPerPageChange,
  disabled = false
}) => {
  const [branchInput, setBranchInput] = useState<string>(branch);

  const handleBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onBranchChange(branchInput);
  };

  const handleClear = () => {
    setBranchInput('');
    onBranchChange('');
    onConclusionChange('all');
  };

  const isFiltered = conclusion !== 'all' || Boolean(branch);

  return (
    <div className="workflow-filters-bar">
      <div className="filters-left">
        {/* Conclusion Filter */}
        <div className="filter-item">
          <label htmlFor="conclusion-filter" className="filter-label">
            <Filter size={12} strokeWidth={2} />
            <span>Conclusion:</span>
          </label>
          <select
            id="conclusion-filter"
            className="filter-select"
            value={conclusion}
            onChange={(e) => onConclusionChange(e.target.value)}
            disabled={disabled}
          >
            <option value="all">All Conclusions</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="cancelled">Cancelled</option>
            <option value="timed_out">Timed Out</option>
            <option value="action_required">Action Required</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>

        {/* Branch Filter Form */}
        <form onSubmit={handleBranchSubmit} className="filter-item branch-filter-form">
          <label htmlFor="branch-filter" className="filter-label">
            <GitBranch size={12} strokeWidth={2} />
            <span>Branch:</span>
          </label>
          <div className="branch-input-wrapper">
            <input
              id="branch-filter"
              type="text"
              className="filter-input"
              placeholder="e.g. main"
              value={branchInput}
              onChange={(e) => setBranchInput(e.target.value)}
              disabled={disabled}
            />
            {branchInput && (
              <button
                type="button"
                className="clear-branch-btn"
                onClick={() => {
                  setBranchInput('');
                  onBranchChange('');
                }}
                disabled={disabled}
                aria-label="Clear branch filter"
              >
                <X size={13} strokeWidth={2.5} />
              </button>
            )}
            <button
              type="submit"
              className="btn btn-secondary filter-apply-btn"
              disabled={disabled || branchInput === branch}
            >
              Apply
            </button>
          </div>
        </form>

        {isFiltered && (
          <button
            type="button"
            className="btn btn-ghost clear-all-filters-btn"
            onClick={handleClear}
            disabled={disabled}
            aria-label="Reset Filters"
          >
            <RotateCcw size={12} strokeWidth={2} />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      <div className="filters-right">
        {/* Per-Page Selector */}
        <div className="filter-item per-page-item">
          <label htmlFor="per-page-select" className="filter-label">Rows:</label>
          <select
            id="per-page-select"
            className="filter-select per-page-select"
            value={perPage}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            disabled={disabled}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>
    </div>
  );
};
