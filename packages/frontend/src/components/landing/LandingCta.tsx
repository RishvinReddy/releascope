import React from 'react';
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const LandingCta: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <section className="lp-cta-section" aria-label="Call to Action">
      <div className="lp-container">
        <div className="lp-glass-card lp-cta-card">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 999, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: 12, fontWeight: 700, marginBottom: 20 }}>
            <ShieldCheck size={14} />
            <span>ENTERPRISE LOCAL AI DEPLOYMENT INTELLIGENCE</span>
          </div>

          <h2 className="lp-cta-headline">
            Ready to Eliminate Deployment Blind Spots?
          </h2>

          <p className="lp-cta-desc">
            Releascope runs locally on your workstation or private VPC. 
            Connect your repositories, stream CI telemetry, and safeguard your releases with deterministic policy gates.
          </p>

          <div className="lp-hero-ctas" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="lp-btn-primary"
              onClick={() => navigate('/app')}
              aria-label="Launch Releascope Console"
            >
              <span>Launch Releascope Console</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="lp-btn-secondary"
              onClick={() => navigate('/app/methodology')}
              aria-label="Read Full Methodology"
            >
              <BookOpen size={15} />
              <span>Read Methodology</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

