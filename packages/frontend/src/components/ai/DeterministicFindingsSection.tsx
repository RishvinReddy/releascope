import React from 'react';
import { ShieldAlert, FileText, CheckCircle2 } from 'lucide-react';
import type { AiCommitAnalysis } from '@deploypulse/shared';

interface Props {
  analysis: AiCommitAnalysis;
}

export const DeterministicFindingsSection: React.FC<Props> = ({ analysis }) => {
  const correlation = analysis.deterministicCorrelation;
  const diagnostics = correlation?.diagnostics || [];

  return (
    <div className="gt-section-card" data-testid="deterministic-findings-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-deterministic">
          <ShieldAlert size={13} />
          <span>Section C: Deterministic 47-Rule Analyzer Findings (Rule-Based, Non-AI)</span>
        </div>
        <div className="gt-header-right">
          <span className="gt-rule-count-pill">
            {diagnostics.length} Rule Match{diagnostics.length === 1 ? '' : 'es'}
          </span>
        </div>
      </div>

      <div className="gt-section-intro">
        <p>
          These findings are computed deterministically by DeployPulse&apos;s 47-rule regex parser against raw GitHub Actions runner logs.
          They represent verified log signals and contain zero LLM inference.
        </p>
      </div>

      {diagnostics.length === 0 ? (
        <div className="gt-empty-deterministic">
          <CheckCircle2 size={18} className="text-success" />
          <span>No deterministic failure rules triggered. Runner logs contain no known syntax, build, or test failure patterns.</span>
        </div>
      ) : (
        <div className="gt-diagnostics-list">
          {diagnostics.map((diag) => (
            <div key={diag.id} className="gt-diagnostic-card" data-testid={`diag-card-${diag.id}`}>
              <div className="gt-diag-header">
                <div className="gt-diag-tags">
                  <span className={`gt-badge badge-sev-${diag.severity.toLowerCase()}`}>
                    {diag.severity} SEVERITY
                  </span>
                  <span className="gt-badge badge-category">
                    RULE: {diag.failureCategory}
                  </span>
                  <span className="gt-badge badge-match">
                    MATCH STRENGTH: {diag.matchStrength}
                  </span>
                </div>
                <div className="gt-diag-job font-mono">
                  Job: {diag.jobName} (Run #{diag.runId})
                </div>
              </div>

              <div className="gt-diag-summary">
                <strong>Deterministic Rule Summary:</strong> {diag.summary}
              </div>

              {diag.evidence && diag.evidence.length > 0 && (
                <div className="gt-diag-evidence-box">
                  <div className="gt-evidence-title">
                    <FileText size={12} />
                    <span>Runner Log Matches ({diag.evidence.length} occurrences):</span>
                  </div>
                  <div className="gt-evidence-lines">
                    {diag.evidence.map((ev, i) => (
                      <div key={i} className="gt-evidence-item">
                        <span className="gt-ev-line">Line {ev.lineNumber}</span>
                        <code className="gt-ev-content">{ev.content}</code>
                        {ev.matchedPattern && (
                          <span className="gt-ev-pattern">Pattern: {ev.matchedPattern}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
