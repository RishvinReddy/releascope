import React from 'react';

export interface MetricCardProps {
  label: string;
  value: string | number;
  subtext: string;
  tone?: 'default' | 'success' | 'failure' | 'accent';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  tone = 'default'
}) => {
  return (
    <div className={`metric-card metric-tone-${tone}`}>
      <span className="metric-label">{label}</span>
      <div className="metric-value">{value}</div>
      <span className="metric-subtext">{subtext}</span>
    </div>
  );
};
