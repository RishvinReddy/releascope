import React from 'react';
import {
  Check,
  X,
  Ban,
  Clock,
  Loader2,
  MoreHorizontal,
  AlertTriangle,
  CornerDownRight,
  Circle
} from 'lucide-react';

export interface StatusBadgeProps {
  status?: string | null;
  conclusion?: string | null;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, conclusion }) => {
  const value = (conclusion || status || 'unknown').toLowerCase();

  let badgeClass = 'badge-neutral';
  let label = value;
  let IconComponent = Circle;
  let isSpinning = false;

  switch (value) {
    case 'success':
    case 'completed':
      if (conclusion === 'success') {
        badgeClass = 'badge-success';
        label = 'Success';
        IconComponent = Check;
      } else {
        badgeClass = 'badge-neutral';
        label = 'Completed';
        IconComponent = Check;
      }
      break;
    case 'failure':
      badgeClass = 'badge-failure';
      label = 'Failed';
      IconComponent = X;
      break;
    case 'cancelled':
      badgeClass = 'badge-neutral';
      label = 'Cancelled';
      IconComponent = Ban;
      break;
    case 'timed_out':
      badgeClass = 'badge-warning';
      label = 'Timed Out';
      IconComponent = Clock;
      break;
    case 'in_progress':
    case 'running':
      badgeClass = 'badge-running';
      label = 'In Progress';
      IconComponent = Loader2;
      isSpinning = true;
      break;
    case 'queued':
    case 'waiting':
      badgeClass = 'badge-neutral';
      label = 'Queued';
      IconComponent = MoreHorizontal;
      break;
    case 'action_required':
      badgeClass = 'badge-warning';
      label = 'Action Required';
      IconComponent = AlertTriangle;
      break;
    case 'skipped':
      badgeClass = 'badge-neutral';
      label = 'Skipped';
      IconComponent = CornerDownRight;
      break;
    default:
      badgeClass = 'badge-neutral';
      label = value.charAt(0).toUpperCase() + value.slice(1);
      IconComponent = Circle;
  }

  return (
    <span className={`badge ${badgeClass}`} role="status" aria-label={`Status: ${label}`}>
      <span className={`badge-icon ${isSpinning ? 'badge-spin' : ''}`} aria-hidden="true">
        <IconComponent size={12} strokeWidth={2.5} />
      </span>
      <span>{label}</span>
    </span>
  );
};
