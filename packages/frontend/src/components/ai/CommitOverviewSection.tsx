import React, { useState } from 'react';
import { GitCommit, Copy, Check, ExternalLink, Calendar, User, Cpu, ShieldCheck, Clock, XCircle, HelpCircle } from 'lucide-react';
import type { AiCommitAnalysis } from '@deploypulse/shared';

interface Props {
  analysis: AiCommitAnalysis;
}

export const CommitOverviewSection: React.FC<Props> = ({ analysis }) => {
  const [copied, setCopied] = useState(false);

  const handleCopySha = () => {
    navigator.clipboard.writeText(analysis.commitSha);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formattedDate = new Date(analysis.commitTimestamp).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const analyzedAtDate = new Date(analysis.createdAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  return (
    <div className="gt-section-card" data-testid="commit-overview-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-meta">
          <GitCommit size={13} />
          <span>Section A: Commit Overview & Analysis Lifecycle</span>
        </div>
        <div className="gt-header-right">
          <a
            href={`https://github.com/${analysis.repoOwner}/${analysis.repoName}/commit/${analysis.commitSha}`}
            target="_blank"
            rel="noreferrer"
            className="gt-github-link"
            title="Open commit on GitHub"
          >
            <span>GitHub Commit</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      <div className="gt-overview-grid">
        <div className="gt-overview-main">
          <div className="gt-meta-row">
            <span className="gt-repo-pill">{analysis.repoOwner}/{analysis.repoName}</span>
            <span className="gt-branch-pill">branch: {analysis.branch}</span>
            <div className="gt-sha-pill">
              <code>{analysis.commitSha.slice(0, 7)}</code>
              <button
                type="button"
                className="gt-copy-btn"
                onClick={handleCopySha}
                title="Copy Full Commit SHA"
                aria-label="Copy Full Commit SHA"
              >
                {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
              </button>
            </div>
          </div>

          <h2 className="gt-commit-message" title={analysis.commitMessage}>
            {analysis.commitMessage.split('\n')[0]}
          </h2>

          <div className="gt-author-time-row">
            <span className="gt-meta-item">
              <User size={13} />
              <span>{analysis.authorName}</span>
            </span>
            <span className="gt-meta-sep">•</span>
            <span className="gt-meta-item">
              <Calendar size={13} />
              <span>Committed {formattedDate}</span>
            </span>
            <span className="gt-meta-sep">•</span>
            <span className="gt-meta-item">
              <Clock size={13} />
              <span>Analyzed {analyzedAtDate}</span>
            </span>
          </div>
        </div>

        <div className="gt-overview-model-box">
          <div className="gt-model-header">
            <Cpu size={14} className="text-indigo" />
            <span>Review Provider</span>
          </div>
          <div className="gt-model-name">{analysis.modelName}</div>
          <div className="gt-model-version">Version: {analysis.modelVersion}</div>
          <div className="gt-lifecycle-chip">
            <span className="gt-chip-label">Lifecycle:</span>
            <span className="gt-chip-value">{analysis.lifecycleStage}</span>
          </div>
        </div>
      </div>

      {/* Lifecycle Progression Track */}
      <div className="gt-lifecycle-track" aria-label="Analysis Lifecycle Progress">
        <div className="gt-track-step step-complete">
          <div className="gt-step-icon"><Check size={11} /></div>
          <span className="gt-step-text">1. Detected</span>
        </div>
        <div className="gt-track-line line-complete" />
        <div className="gt-track-step step-complete">
          <div className="gt-step-icon"><Check size={11} /></div>
          <span className="gt-step-text">2. Analyzed</span>
        </div>
        <div className="gt-track-line line-complete" />
        <div className="gt-track-step step-complete">
          <div className="gt-step-icon"><Check size={11} /></div>
          <span className="gt-step-text">3. Reviewed</span>
        </div>
        <div className="gt-track-line line-complete" />
        <div className={`gt-track-step ${analysis.ciStatus === 'SUCCESS' ? 'step-complete' : analysis.ciStatus === 'FAILURE' ? 'step-failed' : 'step-pending'}`}>
          <div className="gt-step-icon">
            {analysis.ciStatus === 'SUCCESS' ? <Check size={11} /> : analysis.ciStatus === 'FAILURE' ? <XCircle size={11} /> : <Clock size={11} />}
          </div>
          <span className="gt-step-text">
            4. CI {analysis.ciStatus === 'SUCCESS' ? 'Passed' : analysis.ciStatus === 'FAILURE' ? 'Verified Failure' : 'Pending'}
          </span>
        </div>
        <div className="gt-track-line" />
        <div className="gt-track-step step-neutral">
          <div className="gt-step-icon"><HelpCircle size={11} /></div>
          <span className="gt-step-text">5. Deploy (Unconfigured)</span>
        </div>
        <div className="gt-track-line line-complete" />
        <div className="gt-track-step step-complete">
          <div className="gt-step-icon"><ShieldCheck size={11} /></div>
          <span className="gt-step-text">6. Gate Assessed</span>
        </div>
      </div>
    </div>
  );
};

