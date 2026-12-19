import React, { useState, useRef, useEffect } from 'react';
import { seedWinterReliefDemo } from '../../config/api';

export interface DemoScenarioActionProps {
  onSeeded?: () => void;
}

export const DemoScenarioAction: React.FC<DemoScenarioActionProps> = ({ onSeeded }) => {
  const [seeding, setSeeding] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSeedDemo = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSeeding(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await seedWinterReliefDemo();
      if (!mountedRef.current) return;
      setSuccessMessage(
        `Simulated demo seeded: ${res.analysis.repoOwner}/${res.analysis.repoName} (${res.analysis.failureCategory} — Release Gate: BLOCKED)`
      );
      onSeeded?.();
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const detail = err instanceof Error && err.message ? err.message : 'Unable to reach backend API.';
      setErrorMessage(`Demo seeding failed: ${detail} Verify the backend server is running and try again.`);
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setSeeding(false);
      }
    }
  };

  return (
    <div className="demo-scenario-banner" role="region" aria-label="Winter Hacks 2026 Simulated Demo Scenario">
      <div className="demo-scenario-info">
        <div className="demo-scenario-title">
          Winter Hacks 2026 — Simulated Demo Scenario
          <span className="demo-simulated-badge">SIMULATED</span>
        </div>
        <p className="demo-scenario-desc">
          Seeds a controlled regression for <span className="mono-text">build-bros/winter-relief-dispatch</span> where{' '}
          <span className="mono-text">temperature &lt;= 0</span> changed to{' '}
          <span className="mono-text">temperature &lt; 0</span>, missing an alert at 0°C and returning a simulated{' '}
          <span className="mono-text">BLOCKED</span> release decision. Not a deployed emergency-response system.
        </p>
        {successMessage && (
          <div className="demo-feedback-success" role="status">
            {successMessage}
          </div>
        )}
        {errorMessage && (
          <div className="demo-feedback-error" role="alert">
            {errorMessage}
          </div>
        )}
      </div>
      <div className="demo-scenario-actions">
        <button
          type="button"
          className="btn-secondary"
          onClick={handleSeedDemo}
          disabled={seeding}
          aria-busy={seeding}
        >
          {seeding ? 'Seeding Demo...' : 'Load Winter Relief Demo (Simulated)'}
        </button>
      </div>
    </div>
  );
};
