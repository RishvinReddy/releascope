import React from 'react';
import { GitBranch } from 'lucide-react';
import type { DemoScenario, DemoScenarioId } from './investigation-demo.data';

export interface InvestigationHeaderProps {
  scenario: DemoScenario;
  scenarios: DemoScenario[];
  onSelectScenario: (id: DemoScenarioId) => void;
}

export const InvestigationHeader: React.FC<InvestigationHeaderProps> = ({
  scenario,
  scenarios,
  onSelectScenario
}) => {
  return (
    <div className="ic-header">
      <div className="ic-header-identity">
        <GitBranch size={14} aria-hidden="true" />
        <span>{scenario.repository}</span>
        {scenario.branchLabel && (
          <span className="lp-badge lp-badge-neutral">{scenario.branchLabel}</span>
        )}
        <span className="lp-badge lp-badge-danger">{scenario.ciStatusLabel}</span>
      </div>

      <div className="ic-header-controls">
        <div className="lp-scenario-switcher" role="tablist" aria-label="Investigation demo scenarios">
          {scenarios.map((item) => {
            const active = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lp-scenario-pill${active ? ' active' : ''}`}
                onClick={() => onSelectScenario(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="lp-badge lp-badge-amber">{scenario.scenarioBadge}</span>
      </div>
    </div>
  );
};
