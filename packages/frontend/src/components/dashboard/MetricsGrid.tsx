import React from 'react';
import type { WorkflowRun } from '@deploypulse/shared';
import { MetricCard } from './MetricCard';

export interface MetricsGridProps {
  runs: WorkflowRun[];
  totalHistoryCount?: number;
}

export const MetricsGrid: React.FC<MetricsGridProps> = ({ runs, totalHistoryCount = 0 }) => {
  const sampleSize = runs.length;
  const successCount = runs.filter(r => r.conclusion === 'success').length;
  const failureCount = runs.filter(r => r.conclusion === 'failure').length;
  const otherCount = sampleSize - (successCount + failureCount);

  const successRate = sampleSize > 0
    ? `${Math.round((successCount / sampleSize) * 100)}%`
    : '0%';

  const historyTotal = typeof totalHistoryCount === 'number' ? totalHistoryCount : sampleSize;

  return (
    <div className="metrics-grid">
      <MetricCard
        label="SAMPLE RUNS"
        value={sampleSize}
        subtext={`Total in repo history: ${historyTotal.toLocaleString()}`}
        tone="default"
      />
      <MetricCard
        label="SUCCESSFUL RUNS"
        value={successCount}
        subtext={`In current window of ${sampleSize} runs`}
        tone="success"
      />
      <MetricCard
        label="FAILED RUNS"
        value={failureCount}
        subtext={otherCount > 0 ? `${otherCount} other non-failure states` : 'In current sample window'}
        tone={failureCount > 0 ? 'failure' : 'default'}
      />
      <MetricCard
        label="SAMPLE SUCCESS RATE"
        value={successRate}
        subtext={`Calculated strictly on current page (${sampleSize} runs)`}
        tone="accent"
      />
    </div>
  );
};
