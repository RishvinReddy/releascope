import React from 'react';

interface StepItem {
  num: number;
  title: string;
  description: string;
}

const STEPS: StepItem[] = [
  {
    num: 1,
    title: 'Commit & Diff Ingestion',
    description:
      'DeployPulse continuously captures incoming commits, branch pointers, commit messages, authors, and unified code diffs from GitHub webhooks or scheduled pollers.'
  },
  {
    num: 2,
    title: 'CI Run & Telemetry Ingestion',
    description:
      'GitHub Actions workflow runs, job statuses, step timings, and complete raw execution logs are streamed into the backend telemetry pipeline.'
  },
  {
    num: 3,
    title: 'Deterministic 47-Rule Pattern Engine',
    description:
      'The deterministic analyzer scans logs using 47 specialized rules covering unit test assertion mismatches, timeouts, type errors, build crashes, and linter regressions.'
  },
  {
    num: 4,
    title: 'Ground Truth Correlation',
    description:
      'Deterministic findings are cross-referenced against the commit diff to map exact test failures (e.g. checksum.test.ts) directly to modified source files (e.g. checksum.ts).'
  },
  {
    num: 5,
    title: 'Directional Prompt Construction',
    description:
      'The Directional Diff Grounder formats the prompt with explicit markers for previously working code versus introduced modifications, preventing polarity inversions.'
  },
  {
    num: 6,
    title: 'Local Qwen2.5-Coder Inference',
    description:
      'Repository code analysis runs through a locally hosted Qwen model via Ollama on localhost. It produces structured JSON with defect diagnosis and advisory patch code without calling external cloud LLM providers.'
  },
  {
    num: 7,
    title: 'Deterministic Policy Gate & Safety Verification',
    description:
      'The policy gate validates the patch against 6 deterministic criteria. If CI failed, the gate irreversibly overrides AI status to CHANGES_REQUESTED until reviewed by a human.'
  }
];

export const LandingHowItWorks: React.FC = () => {
  return (
    <section className="lp-section" id="how-it-works" aria-label="How It Works Pipeline">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">The 7-Step Deployment Intelligence Pipeline</div>
          <h2 className="lp-section-title">
            From Raw Git Diff to Deterministically Validated Remediation
          </h2>
          <p className="lp-section-desc">
            DeployPulse never relies on unaudited AI claims. Every finding is grounded in actual CI execution evidence and verified against deterministic policy constraints.
          </p>
        </div>

        <div className="lp-pipeline-list">
          {STEPS.map((step) => (
            <div key={step.num} className="lp-glass-card lp-pipeline-step">
              <div className="lp-step-num" aria-hidden="true">
                {step.num}
              </div>
              <div className="lp-step-body">
                <h4>{step.title}</h4>
                <p>{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

