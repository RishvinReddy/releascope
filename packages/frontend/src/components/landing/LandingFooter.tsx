import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ExternalLink, ArrowUp, ShieldCheck } from 'lucide-react';
import { useRouter } from '../../router/Router';
import { IcicleDecoration } from './winter/WinterWonderlandKit';
import { WinterPineClusterSvg } from './winter/WinterSceneElements';
import { WinterVillageSilhouette } from './winter/WinterArchitecture';

export const LandingFooter: React.FC = () => {
  const { navigate } = useRouter();

  const handleRoute = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <footer className="lp-footer" role="contentinfo" style={{ position: 'relative', overflow: 'hidden' }}>
      <IcicleDecoration className="lp-footer-icicles" />
      <div className="lp-footer-pines-bg" aria-hidden="true">
        <WinterVillageSilhouette className="lp-footer-village" />
        <WinterPineClusterSvg />
      </div>
      <div className="lp-container" style={{ position: 'relative', zIndex: 2 }}>
        {/* Top System & Quick-Launch Strip */}
        <motion.div
          className="lp-footer-top-strip"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        >
          <div className="lp-footer-telemetry">
            <span className="lp-footer-dot" aria-hidden="true" />
            <span>CORE: EXPRESS + SQLITE WAL</span>
            <span>·</span>
            <span>RULES: 47 DETERMINISTIC</span>
            <span>·</span>
            <span>AI: LOCAL OLLAMA</span>
            <span>·</span>
            <span>AWS S3: OPTIONAL (MOCK-TESTED)</span>
          </div>

          <div className="lp-footer-actions">
            <button
              type="button"
              className="lp-btn-primary"
              onClick={() => navigate('/app')}
            >
              <span>Launch Releascope</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <a
              href="https://github.com/RishvinReddy/releascope"
              target="_blank"
              rel="noopener noreferrer"
              className="lp-footer-btn-ghost"
            >
              <span>GitHub Repo</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        </motion.div>

        <div className="lp-footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <img src="/logo-icon.png" alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} aria-hidden="true" />
              <strong className="lp-type-display" style={{ fontSize: 20, color: '#FFFFFF' }}>
                Releascope
              </strong>
              <span className="lp-badge lp-badge-teal" style={{ fontSize: 10 }}>
                <ShieldCheck size={11} aria-hidden="true" />
                ASSURANCE
              </span>
            </div>
            <p className="lp-type-body" style={{ fontSize: 15.5, color: '#9CA3AF', margin: '0 0 14px', maxWidth: 360 }}>
              Software Delivery Intelligence &amp; Release Assurance. AI assists. Evidence validates. Engineers decide.
            </p>
            <div className="lp-mono" style={{ fontSize: 11.5, color: '#94A3B8' }}>
              Winter Hacks 2026 · Arctic Edition · MIT License
            </div>
          </div>

          <div>
            <h3 className="lp-footer-heading">Landing Sections</h3>
            <ul className="lp-footer-links">
              <li><a href="#features" className="lp-footer-link">Capabilities</a></li>
              <li><a href="#how-it-works" className="lp-footer-link">7-Stage Workflow</a></li>
              <li><a href="#ai-intelligence" className="lp-footer-link">Local AI Boundary</a></li>
              <li><a href="#trust-safety" className="lp-footer-link">Trust &amp; Policy Gate</a></li>
              <li><a href="#architecture" className="lp-footer-link">System Architecture</a></li>
              <li><a href="#team" className="lp-footer-link">Team</a></li>
              <li>
                <a href="/guide" className="lp-footer-link" onClick={(e) => handleRoute(e, '/guide')}>
                  User Guide
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="lp-footer-heading">Workspace Routes</h3>
            <ul className="lp-footer-links">
              <li>
                <a href="/app" className="lp-footer-link" onClick={(e) => handleRoute(e, '/app')}>
                  Telemetry Overview
                </a>
              </li>
              <li>
                <a href="/app/monitoring" className="lp-footer-link" onClick={(e) => handleRoute(e, '/app/monitoring')}>
                  Continuous Monitor
                </a>
              </li>
              <li>
                <a href="/app/code-studio" className="lp-footer-link" onClick={(e) => handleRoute(e, '/app/code-studio')}>
                  Code Studio
                </a>
              </li>
              <li>
                <a href="/app/history" className="lp-footer-link" onClick={(e) => handleRoute(e, '/app/history')}>
                  Analysis History
                </a>
              </li>
              <li>
                <a href="/app/settings" className="lp-footer-link" onClick={(e) => handleRoute(e, '/app/settings')}>
                  Settings &amp; Demo
                </a>
              </li>
              <li>
                <a href="/journal" className="lp-footer-link" onClick={(e) => handleRoute(e, '/journal')}>
                  Journal &amp; Publications
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="lp-footer-heading">Repository &amp; Stack</h3>
            <ul className="lp-footer-links">
              <li>
                <a
                  href="https://github.com/RishvinReddy/releascope"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lp-footer-link"
                >
                  GitHub Repository <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/embed/feed/update/urn:li:share:7540142386279235585"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lp-footer-link"
                >
                  Featured LinkedIn Post <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
              <li className="lp-footer-link">React 18.3 · TypeScript 5.7</li>
              <li className="lp-footer-link">Express 4.21 · SQLite WAL</li>
              <li className="lp-footer-link">Local Ollama · Qwen2.5-Coder</li>
              <li className="lp-footer-link">Optional Amazon S3 (Mock-Tested)</li>
            </ul>
          </div>
        </div>

        <div className="lp-footer-bottom">
          <span>© 2026 Releascope (Build Bros · Winter Hacks 2026). Deterministic safety invariants enforced.</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span>See the evidence. Ship with confidence.</span>
            <button
              type="button"
              className="lp-footer-btn-ghost"
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <ArrowUp size={12} aria-hidden="true" />
              <span>Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
