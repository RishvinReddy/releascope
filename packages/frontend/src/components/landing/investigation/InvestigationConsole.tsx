import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { DEMO_SCENARIOS, type DemoScenarioId } from './investigation-demo.data';
import { InvestigationHeader } from './InvestigationHeader';
import { InvestigationQueue } from './InvestigationQueue';
import { DiagnosticInspector } from './DiagnosticInspector';
import { LocalAIInvestigation } from './LocalAIInvestigation';
import { ReleaseDecisionPanel } from './ReleaseDecisionPanel';
import { EngineeringPrinciples } from './EngineeringPrinciples';
import './investigation-console.css';

const SCENARIO_LIST = [DEMO_SCENARIOS['winter-relief'], DEMO_SCENARIOS['crc32']];

export const InvestigationConsole: React.FC = () => {
  const [scenarioId, setScenarioId] = useState<DemoScenarioId>('winter-relief');
  const scenario = DEMO_SCENARIOS[scenarioId];

  const [selectedDiagnosticId, setSelectedDiagnosticId] = useState<string>(
    DEMO_SCENARIOS['winter-relief'].diagnostics[0].id
  );

  const handleSelectScenario = (nextId: DemoScenarioId) => {
    setScenarioId(nextId);
    setSelectedDiagnosticId(DEMO_SCENARIOS[nextId].diagnostics[0].id);
  };

  const activeDiagnostic =
    scenario.diagnostics.find((d) => d.id === selectedDiagnosticId) || scenario.diagnostics[0];

  return (
    <div>
      <motion.div
        className="ic-console-shell"
        role="region"
        aria-label="Interactive Releascope Investigation Console"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.08, ease: 'easeOut' }}
      >
        <InvestigationHeader
          scenario={scenario}
          scenarios={SCENARIO_LIST}
          onSelectScenario={handleSelectScenario}
        />

        <motion.div
          key={scenario.id}
          className="ic-body-grid"
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16 }}
        >
          <InvestigationQueue
            diagnostics={scenario.diagnostics}
            selectedId={activeDiagnostic.id}
            onSelectDiagnostic={setSelectedDiagnosticId}
          />

          <DiagnosticInspector
            scenario={scenario}
            diagnostic={activeDiagnostic}
          />

          <LocalAIInvestigation diagnostic={activeDiagnostic} />
        </motion.div>

        <ReleaseDecisionPanel scenario={scenario} diagnostic={activeDiagnostic} />
      </motion.div>

      <EngineeringPrinciples />

      <div className="ic-disclaimer">
        Conceptual interactive demonstration using controlled example data — not a live connection to your backend.
      </div>
    </div>
  );
};
