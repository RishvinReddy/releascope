import React from 'react';
import type { WorkflowJobStep } from '@deploypulse/shared';
import { StatusBadge } from '../common/StatusBadge';

export interface StepListProps {
  steps: WorkflowJobStep[];
}

export const StepList: React.FC<StepListProps> = ({ steps }) => {
  if (!steps || steps.length === 0) {
    return <div className="steps-empty">No steps recorded for this job.</div>;
  }

  return (
    <div className="step-list">
      {steps.map((step) => {
        const isFailed = step.conclusion === 'failure';
        let stepDuration = '';
        if (step.startedAt && step.completedAt) {
          const start = new Date(step.startedAt).getTime();
          const end = new Date(step.completedAt).getTime();
          if (!isNaN(start) && !isNaN(end) && end >= start) {
            const seconds = Math.floor((end - start) / 1000);
            stepDuration = seconds >= 60
              ? `${Math.floor(seconds / 60)}m ${seconds % 60}s`
              : `${seconds}s`;
          }
        }

        return (
          <div
            key={step.number}
            className={`step-item ${isFailed ? 'step-failed' : ''}`}
            data-testid={`step-item-${step.number}`}
          >
            <span className="step-number">#{step.number}</span>
            <div className="step-badge-wrapper">
              <StatusBadge status={step.status} conclusion={step.conclusion} />
            </div>
            <span className="step-name">{step.name}</span>
            {stepDuration && <span className="step-duration">{stepDuration}</span>}
          </div>
        );
      })}
    </div>
  );
};
