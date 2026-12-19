import React from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, XCircle, Scale, ShieldCheck } from 'lucide-react';
import type { AiOverallAssessment } from '@deploypulse/shared';

interface Props {
  finalAssessment: AiOverallAssessment;
}

export const FinalAssessmentSection: React.FC<Props> = ({ finalAssessment }) => {
  const status = finalAssessment.status;
  const override = finalAssessment.deterministicOverride;
  const isOverridden = override && override.overridden;

  const renderAssessmentBadge = (st: string) => {
    switch (st) {
      case 'READY_TO_SHIP':
        return (
          <span className="gt-assessment-badge badge-ready" data-testid="assessment-badge-ready">
            <CheckCircle2 size={16} strokeWidth={2.5} />
            <span>READY TO SHIP</span>
          </span>
        );
      case 'REVIEW_REQUIRED':
        return (
          <span className="gt-assessment-badge badge-review" data-testid="assessment-badge-review">
            <AlertTriangle size={16} strokeWidth={2.5} />
            <span>REVIEW REQUIRED</span>
          </span>
        );
      case 'CHANGES_REQUESTED':
        return (
          <span className="gt-assessment-badge badge-changes" data-testid="assessment-badge-changes">
            <XCircle size={16} strokeWidth={2.5} />
            <span>CHANGES REQUESTED</span>
          </span>
        );
      case 'BLOCKED_BY_FAILURE':
        return (
          <span className="gt-assessment-badge badge-blocked" data-testid="assessment-badge-blocked">
            <ShieldAlert size={16} strokeWidth={2.5} />
            <span>BLOCKED BY CI FAILURE</span>
          </span>
        );
      default:
        return (
          <span className="gt-assessment-badge badge-review">
            <span>{st}</span>
          </span>
        );
    }
  };

  return (
    <div className="gt-section-card" data-testid="final-assessment-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-gate">
          <Scale size={13} />
          <span>Section G: Final Assessment & Deterministic Policy Gate</span>
        </div>
        <div className="gt-header-right">
          <span className="gt-provenance-sub">
            Safety Invariant Enforcement
          </span>
        </div>
      </div>

      <div className="gt-final-assessment-grid">
        <div className="gt-effective-card">
          <div className="gt-effective-header">
            <span className="gt-effective-label">Effective Deployment Safety Verdict:</span>
            {renderAssessmentBadge(status)}
          </div>

          <div className="gt-effective-summary">
            <p className="gt-summary-text">{finalAssessment.summary}</p>
          </div>

          {finalAssessment.recommendedNextStep && (
            <div className="gt-next-step-box">
              <strong>Immediate Required Engineering Step:</strong> {finalAssessment.recommendedNextStep}
            </div>
          )}
        </div>

        {/* Deterministic Policy Gate Override Panel */}
        {isOverridden ? (
          <div className="gt-override-alert-box" data-testid="policy-gate-override-panel">
            <div className="gt-override-header">
              <ShieldAlert size={16} className="text-danger" />
              <span className="gt-override-title">DETERMINISTIC POLICY OVERRIDE ACTIVE</span>
            </div>

            <div className="gt-override-comparison">
              <div className="gt-override-col">
                <span className="gt-col-label">Original Model Proposal:</span>
                <span className="gt-orig-badge">{override.originalStatus}</span>
              </div>
              <div className="gt-override-arrow">→</div>
              <div className="gt-override-col">
                <span className="gt-col-label">Enforced Policy Gate Verdict:</span>
                <span className="gt-enforced-badge">{status}</span>
              </div>
            </div>

            <div className="gt-override-reason">
              <strong>Policy Reason:</strong> {override.policyReason}
            </div>

            {override.triggeringEvidence && override.triggeringEvidence.length > 0 && (
              <div className="gt-override-evidence">
                <strong>Triggering Deterministic Evidence:</strong>
                <ul>
                  {override.triggeringEvidence.map((ev, idx) => (
                    <li key={idx}><code>{ev}</code></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="gt-gate-aligned-box">
            <div className="gt-aligned-header">
              <ShieldCheck size={16} className="text-success" />
              <span>Deterministic Policy Gate: Aligned</span>
            </div>
            <p className="gt-aligned-text">
              The model&apos;s proposed verdict is consistent with deterministic CI telemetry and safety invariants. No override was necessary.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

