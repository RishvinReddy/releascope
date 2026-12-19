import React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionText,
  onAction
}) => {
  return (
    <div className="empty-state-card" role="region" aria-label={title}>
      <div className="empty-state-icon" aria-hidden="true">
        {icon ? (
          typeof icon === 'string' && icon !== '📂' && icon !== '🔍' ? (
            icon
          ) : (
            <Inbox size={28} strokeWidth={1.75} />
          )
        ) : (
          <Inbox size={28} strokeWidth={1.75} />
        )}
      </div>
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-description">{description}</p>
      {actionText && onAction && (
        <button type="button" className="btn btn-secondary empty-state-btn" onClick={onAction}>
          {actionText}
        </button>
      )}
    </div>
  );
};
