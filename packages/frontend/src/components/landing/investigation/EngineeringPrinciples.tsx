import React, { useState } from 'react';
import { ENGINEERING_PRINCIPLES } from './investigation-demo.data';

export const EngineeringPrinciples: React.FC = () => {
  const [selectedId, setSelectedId] = useState<'ai' | 'evidence' | 'engineer'>('evidence');
  const active = ENGINEERING_PRINCIPLES.find((p) => p.id === selectedId) || ENGINEERING_PRINCIPLES[1];

  return (
    <div aria-label="Core Release Assurance Principles">
      <div className="ic-principles-grid">
        {ENGINEERING_PRINCIPLES.map((principle) => {
          const isActive = principle.id === selectedId;
          return (
            <button
              key={principle.id}
              type="button"
              aria-pressed={isActive}
              className={`ic-principle-btn${isActive ? ' active' : ''}`}
              onClick={() => setSelectedId(principle.id)}
            >
              <div className="lp-mono" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--lp-accent)', marginBottom: 6 }}>
                {principle.code}
              </div>
              <div className="lp-card-title" style={{ fontSize: 16, marginBottom: 4 }}>
                {principle.title}
              </div>
              <p className="lp-card-text" style={{ fontSize: 14.5 }}>
                {principle.summary}
              </p>
            </button>
          );
        })}
      </div>

      <div className="ic-decision-drawer" style={{ marginTop: 12 }} role="status" aria-live="polite">
        <strong className="lp-mono" style={{ fontSize: 11.5, color: 'var(--lp-accent)' }}>
          {active.code}:
        </strong>{' '}
        <span>{active.detail}</span>
      </div>
    </div>
  );
};
