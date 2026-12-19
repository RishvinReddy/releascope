import React from 'react';
import type { WorkflowRun } from '@deploypulse/shared';
import { StatusBadge } from '../common/StatusBadge';
import { GitBranch, Eye } from 'lucide-react';

export interface WorkflowRowProps {
  run: WorkflowRun;
  onInspect: (run: WorkflowRun) => void;
}

export const WorkflowRow: React.FC<WorkflowRowProps> = ({ run, onInspect }) => {
  const durationText = run.durationSeconds !== null
    ? run.durationSeconds >= 60
      ? `${Math.floor(run.durationSeconds / 60)}m ${run.durationSeconds % 60}s`
      : `${run.durationSeconds}s`
    : '—';

  const isFailed = run.conclusion === 'failure';
  const shortSha = run.commitSha ? run.commitSha.substring(0, 7) : '—';
  const createdDate = new Date(run.createdAt);
  const formattedDate = createdDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <tr
      className={`workflow-table-row ${isFailed ? 'row-failed' : ''}`}
      data-testid={`workflow-row-${run.id}`}
    >
      <td className="col-workflow">
        <div className="workflow-title-cell">
          <span className="workflow-name-text">{run.name}</span>
          <span className="workflow-run-number mono-text">#{run.runNumber}</span>
        </div>
      </td>
      <td className="col-status">
        <StatusBadge status={run.status} conclusion={run.conclusion} />
      </td>
      <td className="col-branch">
        <span className="branch-tag-pill mono-text" title={`Branch: ${run.branch}`}>
          <GitBranch size={11} strokeWidth={2} />
          <span>{run.branch}</span>
        </span>
      </td>
      <td className="col-commit">
        <div className="commit-cell">
          <code className="commit-sha-badge mono-text" title={`Commit: ${run.commitSha}\n${run.commitMessage}`}>
            {shortSha}
          </code>
          {run.commitMessage && (
            <span className="commit-msg-preview" title={run.commitMessage}>
              {run.commitMessage}
            </span>
          )}
        </div>
      </td>
      <td className="col-event">
        <span className="event-badge mono-text">{run.event}</span>
      </td>
      <td className="col-duration">
        <span className="duration-text mono-text">{durationText}</span>
      </td>
      <td className="col-created">
        <span className="timestamp-text mono-text" title={run.createdAt}>{formattedDate}</span>
      </td>
      <td className="col-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm inspect-btn"
          onClick={() => onInspect(run)}
          aria-label={`Inspect workflow run ${run.id}`}
        >
          <Eye size={13} strokeWidth={2} />
          <span>Inspect</span>
        </button>
      </td>
    </tr>
  );
};
