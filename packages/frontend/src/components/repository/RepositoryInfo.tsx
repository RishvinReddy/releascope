import React from 'react';
import type { RepoInfo } from '@deploypulse/shared';
import { Package, Star, GitFork, AlertCircle, GitBranch, ExternalLink } from 'lucide-react';

export interface RepositoryInfoProps {
  repo: RepoInfo;
}

export const RepositoryInfo: React.FC<RepositoryInfoProps> = ({ repo }) => {
  return (
    <div className="repo-info-banner">
      <div className="repo-info-header">
        <div className="repo-title-row">
          <span className="repo-icon" aria-hidden="true">
            <Package size={18} strokeWidth={2} />
          </span>
          <h2 className="repo-full-name">{repo.fullName}</h2>
          <span className="badge badge-neutral">{repo.visibility}</span>
          {repo.language && (
            <span className="badge badge-neutral language-badge">
              <span className="language-dot" aria-hidden="true" />
              {repo.language}
            </span>
          )}
          <a
            href={repo.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="repo-github-link"
            aria-label={`Open ${repo.fullName} on GitHub`}
          >
            <span>GitHub</span>
            <ExternalLink size={12} strokeWidth={2} />
          </a>
        </div>
        {repo.description && <p className="repo-description">{repo.description}</p>}
      </div>

      <div className="repo-stats-row">
        <div className="repo-stat-item">
          <span className="stat-label">Default Branch</span>
          <span className="stat-value branch-tag mono-text">
            <GitBranch size={11} strokeWidth={2} />
            {repo.defaultBranch}
          </span>
        </div>
        <div className="repo-stat-item">
          <span className="stat-label">Stars</span>
          <span className="stat-value mono-text">
            <Star size={11} strokeWidth={2} className="muted-icon" />
            {repo.starsCount.toLocaleString()}
          </span>
        </div>
        <div className="repo-stat-item">
          <span className="stat-label">Forks</span>
          <span className="stat-value mono-text">
            <GitFork size={11} strokeWidth={2} className="muted-icon" />
            {repo.forksCount.toLocaleString()}
          </span>
        </div>
        <div className="repo-stat-item">
          <span className="stat-label">Open Issues</span>
          <span className="stat-value mono-text">
            <AlertCircle size={11} strokeWidth={2} className="muted-icon" />
            {repo.openIssuesCount.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
};
