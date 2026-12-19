import React from 'react';
import { ArrowRight, LayoutDashboard } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const LandingNavbar: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="lp-navbar" role="banner">
      <div className="lp-container lp-nav-content">
        <div
          className="lp-brand-logo"
          onClick={() => navigate('/')}
          role="button"
          tabIndex={0}
          title="Releascope Home"
          aria-label="Releascope Home"
        >
          <div className="lp-logo-icon">
            <img src="/logo-icon.png" alt="Releascope" className="lp-logo-img" />
          </div>
          <span className="lp-brand-text">Releascope</span>
          <span className="lp-brand-pill">INTELLIGENCE</span>
        </div>

        <nav aria-label="Landing Page Navigation">
          <ul className="lp-nav-links">
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('features')}>
                Features
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('how-it-works')}>
                How It Works
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('trust-safety')}>
                Trust & Safety
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('architecture')}>
                Architecture
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('technical-specifications')}>
                Specs
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('gallery')}>
                Preview
              </span>
            </li>
            <li>
              <span className="lp-nav-link" onClick={() => scrollToSection('roadmap')}>
                Roadmap
              </span>
            </li>
          </ul>
        </nav>

        <div className="lp-nav-actions">
          <button
            type="button"
            className="lp-btn-primary"
            onClick={() => navigate('/app')}
            aria-label="Open Releascope Dashboard"
          >
            <LayoutDashboard size={15} />
            <span>Open Dashboard</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};

