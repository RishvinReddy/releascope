import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import type { FrontendApiError } from '../../config/api';

export interface ErrorStateProps {
  error: FrontendApiError | Error | string;
  onRetry?: () => void;
  title?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  onRetry,
  title = 'An error occurred'
}) => {
  const isApiError = typeof error === 'object' && error !== null && 'code' in error;
  const errorCode = isApiError ? (error as FrontendApiError).code : 'UNKNOWN_ERROR';
  const errorMessage = typeof error === 'string' ? error : error.message;
  const isRateLimited = errorCode === 'RATE_LIMIT_EXCEEDED';

  return (
    <div className="error-state-card" role="alert">
      <div className="error-header">
        <span className="error-icon" aria-hidden="true">
          <AlertCircle size={20} strokeWidth={2} />
        </span>
        <div className="error-meta">
          <h4 className="error-title">{isRateLimited ? 'GitHub API Rate Limit Reached' : title}</h4>
          <span className="error-code-badge">{errorCode}</span>
        </div>
      </div>
      <p className="error-message">{errorMessage}</p>
      {isRateLimited && (
        <div className="error-notice">
          Public GitHub requests share an IP rate limit quota (60 requests/hour). Please wait a few minutes before retrying.
        </div>
      )}
      {onRetry && (
        <button type="button" className="btn btn-secondary error-retry-btn" onClick={onRetry}>
          <RotateCcw size={14} strokeWidth={2} />
          <span>Try Again</span>
        </button>
      )}
    </div>
  );
};
