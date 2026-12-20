import React, { useState } from 'react';
import { Search, X, Loader2, GitBranch, ArrowRight } from 'lucide-react';
import '../workflows/workflow-explorer.css';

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

    const [owner, repo] = parts.map((p) => p.trim());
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
    <section className="we-search-card" aria-labelledby="we-explorer-heading">
      <div className="we-eyebrow">RELEASCOPE / WORKFLOW EXPLORER</div>
      <h1 id="we-explorer-heading" className="we-title">GitHub Actions Workflow Explorer</h1>
      <p className="we-subtitle">
        Query any public GitHub repository to inspect live workflow runs, job steps, ETag-cached telemetry, and deterministic failure diagnostics.
      </p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="repo-input" className="we-shortcuts-label" style={{ display: 'block', marginBottom: 8 }}>
          Target Public GitHub Repository
        </label>
        <div className="we-search-row">
          <Search size={16} strokeWidth={2} color="#526077" aria-hidden="true" />
          <input
            id="repo-input"
            type="text"
            className="we-search-input"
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
            className="we-submit-btn"
            disabled={loading || !inputValue.trim()}
          >
            {loading ? (
              <>
                <Loader2 size={14} strokeWidth={2.5} className="spinner-icon" aria-hidden="true" />
                <span>Loading...</span>
              </>
            ) : (
              <>
                <span>Explore Runs</span>
                <ArrowRight size={14} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>

      {validationError && (
        <div className="search-validation-msg" role="alert" style={{ marginTop: 10 }}>
          {validationError}
        </div>
      )}

      <div className="we-shortcuts-row">
        <span className="we-shortcuts-label">
          <GitBranch size={12} strokeWidth={2} aria-hidden="true" />
          <span>Public Repositories:</span>
        </span>
        <button
          type="button"
          className="we-chip"
          onClick={() => handleShortcut('actions/toolkit')}
          disabled={loading}
        >
          actions/toolkit
        </button>
        <button
          type="button"
          className="we-chip"
          onClick={() => handleShortcut('expressjs/express')}
          disabled={loading}
        >
          expressjs/express
        </button>
        <button
          type="button"
          className="we-chip"
          onClick={() => handleShortcut('vitejs/vite')}
          disabled={loading}
        >
          vitejs/vite
        </button>
      </div>
    </section>
  );
};
