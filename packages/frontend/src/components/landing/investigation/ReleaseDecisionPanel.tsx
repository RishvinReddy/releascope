import React, { useState } from 'react';
import { ShieldAlert, ChevronDown } from 'lucide-react';
import type { DemoScenario, DemoDiagnostic } from './investigation-demo.data';

export interface ReleaseDecisionPanelProps {
  scenario: DemoScenario;
  diagnostic: DemoDiagnostic;
}

export const ReleaseDecisionPanel: React.FC<ReleaseDecisionPanelProps> = ({
  scenario,
  diagnostic
}) => {
  const [expanded, setExpanded] = useState(false);
  const badgeClass =
    scenario.releaseDecision === 'BLOCKED'
      ? 'lp-badge-danger'
      : scenario.releaseDecision === 'PASSED'
      ? 'lp-badge-teal'
      : 'lp-badge-amber';

  return (
    <div className="ic-decision-bar">
      <div className="ic-decision-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <ShieldAlert size={15} style={{ color: 'var(--lp-danger)' }} aria-hidden="true" />
          <strong className="lp-mono" style={{ fontSize: 12 }}>RELEASE_DECISION:</strong>
          <span className={`lp-badge ${badgeClass}`}>{scenario.decisionBadgeLabel}</span>
        </div>

        <button
          type="button"
          className="ic-inline-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{expanded ? 'Hide decision details' : 'Why this decision?'}</span>
          <ChevronDown
            size={12}
            style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease' }}
            aria-hidden="true"
          />
        </button>
      </div>

      {expanded && (
        <div className="ic-decision-drawer" role="region" aria-label="Release decision explanation">
          <div>
            <strong>Scenario:</strong> {scenario.label} ({scenario.repository}) ·{' '}
            <strong>Category:</strong> <span className="lp-mono">{diagnostic.category}</span>
          </div>
          <div style={{ marginTop: 6 }}>{scenario.decisionExplanation}</div>
          <div className="lp-mono" style={{ fontSize: 11.5, color: 'var(--lp-text-muted)', marginTop: 6 }}>
            Engineer review is required before any remediation patch is accepted.
          </div>
        </div>
      )}
    </div>
  );
};
