import React, { useState } from 'react';
import { Cpu, ChevronDown } from 'lucide-react';
import type { DemoDiagnostic } from './investigation-demo.data';

export interface LocalAIInvestigationProps {
  diagnostic: DemoDiagnostic;
}

export const LocalAIInvestigation: React.FC<LocalAIInvestigationProps> = ({ diagnostic }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className="ic-ai-pane" aria-label="Local AI investigation">
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Cpu size={14} style={{ color: 'var(--lp-accent)' }} aria-hidden="true" />
        <h3 className="ic-pane-label" style={{ margin: 0 }}>LOCAL AI INVESTIGATION</h3>
      </div>

      <span className="lp-badge lp-badge-teal">QWEN2.5-CODER:3B VIA OLLAMA</span>

      <div className="lp-mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--lp-accent)' }}>
        AI-ASSISTED INTERPRETATION
      </div>

      <p className="lp-card-text" style={{ fontSize: 15 }}>
        {diagnostic.aiInterpretation}
      </p>

      <button
        type="button"
        className="ic-inline-btn"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span>{expanded ? 'Hide evidence refs' : 'Show evidence refs'}</span>
        <ChevronDown
          size={12}
          style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease' }}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="ic-evidence-drawer">
          <div style={{ fontWeight: 700, color: 'var(--lp-text-primary)' }}>DETERMINISTIC EVIDENCE</div>
          {diagnostic.aiEvidenceRefs.map((ref) => (
            <div key={ref}>• {ref}</div>
          ))}
        </div>
      )}

      <div className="lp-consequence-box" style={{ marginTop: 'auto', fontSize: 13.5 }}>
        <div className="lp-mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--lp-text-primary)', marginBottom: 4 }}>
          ENGINEER REVIEW
        </div>
        Illustrative explanation based on the selected controlled scenario. Human approval required.
      </div>
    </aside>
  );
};
