import React from 'react';
import { AlertOctagon, Lock, EyeOff, GitPullRequestClosed } from 'lucide-react';

interface ProblemItem {
  icon: React.ReactNode;
  title: string;
  description: string;
}

const PROBLEMS: ProblemItem[] = [
  {
    icon: <AlertOctagon size={22} />,
    title: 'Silent Regressions Buried in CI Logs',
    description:
      'When continuous integration fails across hundreds of test suites, developers spend hours sifting through thousands of log lines trying to isolate the exact assertion mismatch.'
  },
  {
    icon: <Lock size={22} />,
    title: 'Proprietary Code Leaked to Cloud AI',
    description:
      'Sending internal source code and CI error logs to third-party cloud LLMs violates enterprise IP policies, data governance, SOC2 compliance, and security governance requirements.'
  },
  {
    icon: <EyeOff size={22} />,
    title: 'Hallucinating & Inverted Review Bots',
    description:
      'Cloud AI PR bots frequently hallucinate non-existent files or confuse removed code with introduced code, giving reversed suggestions that compound the regression.'
  },
  {
    icon: <GitPullRequestClosed size={22} />,
    title: 'Unenforced Human-AI Trust Boundaries',
    description:
      'AI suggestions are either applied blindly without validation or completely ignored. Teams lack a deterministic policy gate that strictly bounds AI recommendations before deployment.'
  }
];

export const LandingProblem: React.FC = () => {
  return (
    <section className="lp-section" id="problem" aria-label="The Problem">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">The Deployment Dilemma</div>
          <h2 className="lp-section-title">
            Modern CI/CD Generates Mountains of Logs But Zero Immediate Clarity
          </h2>
          <p className="lp-section-desc">
            Development teams ship faster than ever, but troubleshooting CI regressions and safely orchestrating code intelligence remains brittle, slow, and privacy-invasive.
          </p>
        </div>

        <div className="lp-problem-grid">
          {PROBLEMS.map((prob, idx) => (
            <div key={idx} className="lp-glass-card lp-problem-card">
              <div className="lp-card-icon" aria-hidden="true">
                {prob.icon}
              </div>
              <h3 className="lp-card-title">{prob.title}</h3>
              <p className="lp-card-desc">{prob.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

