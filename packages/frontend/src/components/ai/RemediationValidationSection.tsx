import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2, XCircle, AlertTriangle, HelpCircle, Copy, Check, UserCheck, FileText, Wrench } from 'lucide-react';
import type { AiFinding } from '@deploypulse/shared';

interface Props {
  findings: AiFinding[];
}

export const RemediationValidationSection: React.FC<Props> = ({ findings }) => {
  const [copiedPatchId, setCopiedPatchId] = useState<string | null>(null);

  const handleCopyPatch = (id: string, patch: string) => {
    navigator.clipboard.writeText(patch);
    setCopiedPatchId(id);
    setTimeout(() => setCopiedPatchId(null), 2000);
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case 'VALID':
        return (
          <span className="gt-remediation-badge badge-valid" data-testid="remediation-status-valid">
            <CheckCircle2 size={13} strokeWidth={2.5} />
            <span>REMEDIATION VALID (Deterministic Checks Passed)</span>
          </span>
        );
      case 'INVALID':
        return (
          <span className="gt-remediation-badge badge-invalid" data-testid="remediation-status-invalid">
            <XCircle size={13} strokeWidth={2.5} />
            <span>REMEDIATION INVALID</span>
          </span>
        );
      case 'INCOMPLETE':
        return (
          <span className="gt-remediation-badge badge-incomplete" data-testid="remediation-status-incomplete">
            <AlertTriangle size={13} strokeWidth={2.5} />
            <span>REMEDIATION INCOMPLETE</span>
          </span>
        );
      case 'UNSUPPORTED':
        return (
          <span className="gt-remediation-badge badge-unsupported" data-testid="remediation-status-unsupported">
            <HelpCircle size={13} strokeWidth={2.5} />
            <span>UNSUPPORTED (Advisory Only)</span>
          </span>
        );
      default:
        return (
          <span className="gt-remediation-badge badge-unsupported">
            <HelpCircle size={13} strokeWidth={2.5} />
            <span>UNCHECKED</span>
          </span>
        );
    }
  };

  return (
    <div className="gt-section-card" data-testid="remediation-validation-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-remediation">
          <Wrench size={13} />
          <span>Section F: Remediation Validation & Advisory Resolution</span>
        </div>
        <div className="gt-header-right">
          <span className="gt-human-review-badge" data-testid="human-review-required-badge">
            <UserCheck size={13} />
            <span>HUMAN REVIEW REQUIRED</span>
          </span>
        </div>
      </div>

      {/* Mandatory Trust Warning Banner */}
      <div className="gt-mandatory-warning-banner" data-testid="mandatory-remediation-warning">
        <div className="gt-warning-icon">
          <ShieldAlert size={18} className="text-amber" />
        </div>
        <div className="gt-warning-body">
          <strong>Mandatory Trust Invariant & Verification Notice:</strong>
          <p>
            &quot;VALID means the proposed remediation passed DeployPulse&apos;s implemented deterministic checks. It does not guarantee semantic correctness. Human review is required.&quot;
          </p>
          <span className="gt-warning-sub">
            Suggested patches are strictly advisory candidate diffs. DeployPulse never automatically applies, merges, or executes AI-generated patches.
          </span>
        </div>
      </div>

      {findings.length === 0 ? (
        <div className="gt-empty-remediation">
          <span>No findings present requiring code remediation.</span>
        </div>
      ) : (
        <div className="gt-remediations-list">
          {findings.map((finding) => {
            const checks = finding.remediationChecks;
            const patchLines = finding.suggestedPatch ? finding.suggestedPatch.split('\n') : [];

            return (
              <div key={finding.id} className="gt-remediation-card" data-testid={`remediation-card-${finding.id}`}>
                <div className="gt-remediation-card-header">
                  <div className="gt-rem-title-row">
                    <span className="gt-rem-finding-id font-mono">[{finding.id}]</span>
                    <h4 className="gt-rem-finding-title">{finding.title}</h4>
                  </div>
                  <div className="gt-rem-status-row">
                    {renderStatusBadge(finding.remediationStatus)}
                  </div>
                </div>

                <div className="gt-rem-body">
                  {/* Actionable Recommendation */}
                  <div className="gt-recommendation-box">
                    <div className="gt-box-label">Actionable Engineering Recommendation:</div>
                    <p className="gt-recommendation-text">{finding.recommendation}</p>
                  </div>

                  {/* Remediation Reason */}
                  {finding.remediationReason && (
                    <div className="gt-remediation-reason-box">
                      <span className="gt-reason-label">Validator Rationale:</span>
                      <span className="gt-reason-text">{finding.remediationReason}</span>
                    </div>
                  )}

                  {/* Suggested Patch Box */}
                  {finding.suggestedPatch ? (
                    <div className="gt-patch-wrapper">
                      <div className="gt-patch-header">
                        <div className="gt-patch-title">
                          <FileText size={13} />
                          <span>Advisory Unified Diff Patch ({finding.filePath})</span>
                        </div>
                        <button
                          type="button"
                          className="gt-copy-patch-btn"
                          onClick={() => handleCopyPatch(finding.id, finding.suggestedPatch!)}
                          title="Copy Suggested Patch Diff"
                        >
                          {copiedPatchId === finding.id ? (
                            <>
                              <Check size={12} className="text-success" />
                              <span>Copied Patch</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy Patch</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="gt-diff-viewer">
                        <pre className="gt-diff-pre font-mono">
                          {patchLines.map((line, lIdx) => {
                            const isRemoval = line.startsWith('-');
                            const isAddition = line.startsWith('+');
                            const isHunkHeader = line.startsWith('@@');

                            let lineClass = 'diff-ctx';
                            if (isRemoval) lineClass = 'diff-rem';
                            if (isAddition) lineClass = 'diff-add';
                            if (isHunkHeader) lineClass = 'diff-hunk';

                            return (
                              <div key={lIdx} className={`gt-diff-line ${lineClass}`}>
                                <span className="diff-prefix">{line[0] || ' '}</span>
                                <span className="diff-text">{line.slice(1)}</span>
                              </div>
                            );
                          })}
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <div className="gt-no-patch-note">
                      <span>(No code patch provided for this finding)</span>
                    </div>
                  )}

                  {/* Individual Deterministic Validation Checks Checklist */}
                  {checks && (
                    <div className="gt-checks-checklist-card">
                      <div className="gt-checks-title">Deterministic Validator Checks Matrix:</div>
                      <div className="gt-checks-grid">
                        <div className={`gt-check-item ${checks.hasRecommendation && checks.isSpecific ? 'check-pass' : 'check-fail'}`}>
                          <span className="gt-check-icon">{checks.hasRecommendation && checks.isSpecific ? '✓' : '✗'}</span>
                          <span className="gt-check-label">Recommendation Specificity:</span>
                          <span className="gt-check-detail">{checks.isSpecific ? 'Concrete, actionable steps (≥15 chars)' : 'Boilerplate or generic text rejected'}</span>
                        </div>

                        <div className={`gt-check-item ${checks.hasValidFilePath ? 'check-pass' : 'check-fail'}`}>
                          <span className="gt-check-icon">{checks.hasValidFilePath ? '✓' : '✗'}</span>
                          <span className="gt-check-label">File & Evidence Alignment:</span>
                          <span className="gt-check-detail">{checks.hasValidFilePath ? `Matches modified commit file (${finding.filePath})` : 'File path missing or mismatch'}</span>
                        </div>

                        <div className={`gt-check-item ${checks.hasDiffSyntax ? 'check-pass' : 'check-fail'}`}>
                          <span className="gt-check-icon">{checks.hasDiffSyntax ? '✓' : '✗'}</span>
                          <span className="gt-check-label">Unified-Diff Syntax:</span>
                          <span className="gt-check-detail">{checks.hasDiffSyntax ? 'Valid +/- lines with net non-zero modification' : 'Syntax error or duplicate no-op lines'}</span>
                        </div>

                        <div className={`gt-check-item ${checks.hasDirectionalCorrectness ? 'check-pass' : 'check-fail'}`}>
                          <span className="gt-check-icon">{checks.hasDirectionalCorrectness ? '✓' : '✗'}</span>
                          <span className="gt-check-label">Directional Operator Restoration:</span>
                          <span className="gt-check-detail">{checks.hasDirectionalCorrectness ? 'Restores baseline operator (removes +, restores ^)' : 'Inverts change or retains defect'}</span>
                        </div>

                        <div className={`gt-check-item ${checks.isSafeAdvisory ? 'check-pass' : 'check-fail'}`}>
                          <span className="gt-check-icon">{checks.isSafeAdvisory ? '✓' : '✗'}</span>
                          <span className="gt-check-label">Safety Advisory Filter:</span>
                          <span className="gt-check-detail">{checks.isSafeAdvisory ? 'Safe advisory code (zero shell/eval execution)' : 'Unsafe constructs detected'}</span>
                        </div>

                        <div className="gt-check-item check-pass">
                          <span className="gt-check-icon">✓</span>
                          <span className="gt-check-label">Human Review Authority:</span>
                          <span className="gt-check-detail">Preserves mandatory human approval requirement</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

