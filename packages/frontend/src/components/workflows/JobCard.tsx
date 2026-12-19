import React, { useState } from 'react';
import type { WorkflowJob } from '@deploypulse/shared';
import { StatusBadge } from '../common/StatusBadge';
import { StepList } from './StepList';
import { ChevronRight, ChevronDown, Cpu, Clock, ExternalLink } from 'lucide-react';

export interface JobCardProps {
  job: WorkflowJob;
}

export const JobCard: React.FC<JobCardProps> = ({ job }) => {
  const isFailed = job.conclusion === 'failure';
  const [expanded, setExpanded] = useState<boolean>(isFailed);

  const durationText = job.durationSeconds !== null
    ? job.durationSeconds >= 60
      ? `${Math.floor(job.durationSeconds / 60)}m ${job.durationSeconds % 60}s`
      : `${job.durationSeconds}s`
    : '—';

  return (
    <div
      className={`job-card ${isFailed ? 'job-card-failed' : ''}`}
      data-testid={`job-card-${job.id}`}
    >
      <div
        className="job-card-header"
        onClick={() => setExpanded(!expanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded(!expanded);
          }
        }}
      >
        <div className="job-header-left">
          <span className="expand-chevron" aria-hidden="true">
            {expanded ? <ChevronDown size={14} strokeWidth={2.5} /> : <ChevronRight size={14} strokeWidth={2.5} />}
          </span>
          <span className="job-name">{job.name}</span>
          <span className="job-id-tag mono-text">ID: {job.id}</span>
          <StatusBadge status={job.status} conclusion={job.conclusion} />
        </div>

        <div className="job-header-right">
          {job.runnerName && (
            <span className="job-runner-badge">
              <Cpu size={12} strokeWidth={2} aria-hidden="true" />
              <span>{job.runnerName}</span>
            </span>
          )}
          <span className="job-duration-badge mono-text">
            <Clock size={11} strokeWidth={2} aria-hidden="true" />
            <span>{durationText}</span>
          </span>
          <a
            href={job.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="job-external-link"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Open job ${job.name} on GitHub`}
          >
            <span>GitHub</span>
            <ExternalLink size={11} strokeWidth={2} />
          </a>
        </div>
      </div>

      {expanded && (
        <div className="job-card-body">
          <div className="steps-header">
            <span className="steps-count-title">Steps ({job.steps.length})</span>
          </div>
          <StepList steps={job.steps} />
        </div>
      )}
    </div>
  );
};
