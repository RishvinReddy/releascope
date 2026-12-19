import React, { useState } from 'react';
import { Search, X, Loader2, Sparkles } from 'lucide-react';

export interface RepositorySearchProps {
  onSearch: (owner: string, repo: string) => void;
  loading: boolean;
  currentOwner?: string;
  currentRepo?: string;
}

export const RepositorySearch: React.FC<RepositorySearchProps> = ({
  onSearch,
  loading,
  currentOwner = '',
  currentRepo = ''
}) => {
  const initialValue = currentOwner && currentRepo ? `${currentOwner}/${currentRepo}` : '';
  const [inputValue, setInputValue] = useState<string>(initialValue);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();

    if (!trimmed) {
      setValidationError('Please enter a repository in "owner/repository" format.');
      return;
    }

    const parts = trimmed.split('/');
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      setValidationError('Invalid format. Please specify both owner and repository, e.g. "actions/toolkit".');
      return;
    }

    const [owner, repo] = parts.map(p => p.trim());
    const validRegex = /^[a-zA-Z0-9_.-]+$/;
    if (!validRegex.test(owner) || !validRegex.test(repo)) {
      setValidationError('Repository name contains invalid characters. Only alphanumeric, hyphens, and periods are allowed.');
      return;
    }

    setValidationError(null);
    onSearch(owner, repo);
  };

  const handleShortcut = (shortcut: string) => {
    setInputValue(shortcut);
    setValidationError(null);
    const [owner, repo] = shortcut.split('/');
    onSearch(owner, repo);
  };

  return (
    <div className="search-card">
      <form onSubmit={handleSubmit} className="search-form">
        <div className="search-input-group">
          <label htmlFor="repo-input" className="search-label">
            Target Public GitHub Repository
          </label>
          <div className="search-bar-wrapper">
            <span className="search-prefix-icon" aria-hidden="true">
              <Search size={16} strokeWidth={2} />
            </span>
            <input
              id="repo-input"
              type="text"
              className={`search-input ${validationError ? 'input-error' : ''}`}
              placeholder="e.g. actions/toolkit or expressjs/express"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (validationError) setValidationError(null);
              }}
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
            {inputValue && !loading && (
              <button
                type="button"
                className="clear-input-btn"
                onClick={() => setInputValue('')}
                aria-label="Clear repository input"
              >
                <X size={14} strokeWidth={2.5} />
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary search-submit-btn"
              disabled={loading || !inputValue.trim()}
            >
              {loading ? (
                <>
                  <Loader2 size={14} strokeWidth={2.5} className="spinner-icon" aria-hidden="true" />
                  <span>Loading...</span>
                </>
              ) : (
                'Explore Runs'
              )}
            </button>
          </div>
        </div>
      </form>

      {validationError && (
        <div className="search-validation-msg" role="alert">
          {validationError}
        </div>
      )}

      <div className="search-shortcuts">
        <span className="shortcuts-label">
          <Sparkles size={12} strokeWidth={2} className="accent-icon" />
          <span>Verified Demo Repositories:</span>
        </span>
        <div className="shortcuts-list">
          <button
            type="button"
            className="shortcut-chip"
            onClick={() => handleShortcut('actions/toolkit')}
            disabled={loading}
          >
            actions/toolkit
          </button>
          <button
            type="button"
            className="shortcut-chip"
            onClick={() => handleShortcut('expressjs/express')}
            disabled={loading}
          >
            expressjs/express
          </button>
          <button
            type="button"
            className="shortcut-chip"
            onClick={() => handleShortcut('YashwanthNavari/testingfile')}
            disabled={loading}
          >
            YashwanthNavari/testingfile
          </button>
        </div>
      </div>
    </div>
  );
};
