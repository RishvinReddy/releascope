import React, { useState, useEffect } from 'react';
import { ArrowRight, LayoutDashboard, Menu, X, Snowflake } from 'lucide-react';
import { useRouter } from '../../router/Router';
import { IcicleDecoration } from './winter/WinterWonderlandKit';

const NAV_SECTIONS = [
  { id: 'features', label: 'Capabilities' },
  { id: 'how-it-works', label: 'Workflow' },
  { id: 'ai-intelligence', label: 'Local AI' },
  { id: 'trust-safety', label: 'Trust' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'team', label: 'Team' },
  { id: 'technical-specifications', label: 'Specs' }
];

export const LandingNavbar: React.FC = () => {
  const { path, navigate } = useRouter();
  const cleanPath = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const isJournalRoute = cleanPath === '/journal';
  const isGuideRoute = cleanPath === '/guide' || cleanPath.startsWith('/guide/');
  const [activeSection, setActiveSection] = useState<string>('features');
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = NAV_SECTIONS
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target?.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: '-30% 0px -60% 0px', threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveSection(id);
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${id}`);
    }
  };

  const handleJournalClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    navigate('/journal');
  };

  const handleGuideClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    navigate('/guide');
  };

  return (
    <header className="lp-navbar lp-navbar-winter" role="banner">
      <div className="lp-container lp-nav-content">
        <button
          type="button"
          className="lp-brand-btn"
          onClick={() => navigate('/')}
          title="Releascope Home"
          aria-label="Releascope Home"
        >
          <div className="lp-logo-icon">
            <img src="/logo-icon.png" alt="" className="lp-logo-img" aria-hidden="true" />
          </div>
          <span className="lp-brand-text">Releascope</span>
          <span className="lp-brand-pill lp-brand-pill-winter">
            <Snowflake size={10} className="lp-nav-snowflake" aria-hidden="true" />
            <span>WINTER EDITION</span>
          </span>
        </button>

        <nav aria-label="Landing Page Navigation">
          <ul className="lp-nav-links">
            {NAV_SECTIONS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`lp-nav-link${!isJournalRoute && activeSection === item.id ? ' active' : ''}`}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="/guide"
                className={`lp-nav-link${isGuideRoute ? ' active' : ''}`}
                aria-current={isGuideRoute ? 'page' : undefined}
                onClick={handleGuideClick}
              >
                User Guide
              </a>
            </li>
            <li>
              <a
                href="/journal"
                className={`lp-nav-link${isJournalRoute ? ' active' : ''}`}
                aria-current={isJournalRoute ? 'page' : undefined}
                onClick={handleJournalClick}
              >
                Journal
              </a>
            </li>
          </ul>
        </nav>

        <div className="lp-nav-actions">
          <button
            type="button"
            className="lp-btn-primary lp-ice-shimmer"
            onClick={() => navigate('/app')}
            aria-label="Explore Releascope"
          >
            <LayoutDashboard size={15} aria-hidden="true" />
            <span>Explore Releascope</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="lp-mobile-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="lp-mobile-nav-drawer"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="lp-mobile-nav-drawer" className={`lp-mobile-menu${mobileOpen ? ' open' : ''}`}>
        {NAV_SECTIONS.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`lp-nav-link${!isJournalRoute && activeSection === item.id ? ' active' : ''}`}
            onClick={(e) => handleAnchorClick(e, item.id)}
          >
            {item.label}
          </a>
        ))}
        <a
          href="/guide"
          className={`lp-nav-link${isGuideRoute ? ' active' : ''}`}
          aria-current={isGuideRoute ? 'page' : undefined}
          onClick={handleGuideClick}
        >
          User Guide
        </a>
        <a
          href="/journal"
          className={`lp-nav-link${isJournalRoute ? ' active' : ''}`}
          aria-current={isJournalRoute ? 'page' : undefined}
          onClick={handleJournalClick}
        >
          Journal
        </a>
      </div>
      <IcicleDecoration className="lp-navbar-icicles" />
    </header>
  );
};
