import React from 'react';
import { Snowflake, ShieldCheck, ThermometerSnowflake, Cpu, ArrowRight } from 'lucide-react';
import { useRouter } from '../../../router/Router';
import {
  SnowmanCharacter,
  SnowmanEngineer,
  SnowyMountainRange,
  InteractiveSnowGlobe,
  IceCrystalAccent
} from './WinterWonderlandKit';
import { PenguinCharacter, ArcticFox, SnowBird } from './WinterAnimals';
import { ArcticResearchStation } from './WinterArchitecture';
import './winter.css';

export const WinterSnowmanSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 140"
    className={`lp-snowman-svg ${className}`}
    aria-hidden="true"
  >
    {/* Ground shadow */}
    <ellipse cx="60" cy="130" rx="38" ry="6" fill="#BFDBFE" opacity="0.55" />
    {/* Bottom snowball */}
    <circle cx="60" cy="100" r="28" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
    {/* Middle snowball */}
    <circle cx="60" cy="64" r="20" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
    {/* Head snowball */}
    <circle cx="60" cy="36" r="14" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />

    {/* Glacier Blue Beanie */}
    <path d="M46,31 C46,19 74,19 74,31 Z" fill="#2563EB" />
    <rect x="44" y="29" width="32" height="5" rx="2.5" fill="#1D4ED8" />
    <circle cx="60" cy="17" r="4.5" fill="#E0F2FE" stroke="#2563EB" strokeWidth="1.5" />

    {/* Eyes & Carrot Nose */}
    <circle cx="55" cy="36" r="1.8" fill="#172033" />
    <circle cx="65" cy="36" r="1.8" fill="#172033" />
    <polygon points="60,38 69,40 60,42" fill="#F97316" />

    {/* Arctic Scarf */}
    <rect x="45" y="47" width="30" height="6" rx="3" fill="#2563EB" />
    <path d="M66,52 L74,70 L66,71 L61,52 Z" fill="#3B82F6" />

    {/* Buttons */}
    <circle cx="60" cy="60" r="2" fill="#172033" />
    <circle cx="60" cy="68" r="2" fill="#172033" />
    <circle cx="60" cy="94" r="2.2" fill="#172033" />

    {/* Twig Arms */}
    <path d="M41,62 L22,50 M26,53 L22,46" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M79,62 L98,48" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />

    {/* Tiny Verified Terminal Flag */}
    <line x1="98" y1="48" x2="98" y2="20" stroke="#172033" strokeWidth="2" />
    <rect x="98" y="20" width="20" height="14" rx="2.5" fill="#0F9F8A" />
    <path d="M103,27 L106,30 L113,24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const WinterPineClusterSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 180 110" className={`lp-pines-svg ${className}`} aria-hidden="true">
    {/* Back Pine */}
    <polygon points="48,16 20,74 76,74" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1.5" />
    <polygon points="48,16 34,40 62,40" fill="#FFFFFF" opacity="0.85" />
    <rect x="44" y="74" width="8" height="16" fill="#94A3B8" />

    {/* Front Tall Pine */}
    <polygon points="104,6 68,84 140,84" fill="#BFDBFE" stroke="#60A5FA" strokeWidth="1.5" />
    <polygon points="104,6 85,34 123,34" fill="#FFFFFF" opacity="0.9" />
    <rect x="99" y="84" width="10" height="18" fill="#64748B" />

    {/* Small Pine */}
    <polygon points="150,34 128,86 172,86" fill="#E0F2FE" stroke="#93C5FD" strokeWidth="1.5" />
    <polygon points="150,34 139,52 161,52" fill="#FFFFFF" opacity="0.85" />
    <rect x="147" y="86" width="6" height="14" fill="#94A3B8" />
  </svg>
);

export const WinterHorizonBand: React.FC = () => (
  <div className="lp-winter-horizon">
    <SnowyMountainRange />
    <SnowBird className="lp-horizon-bird-1" />
    <SnowBird className="lp-horizon-bird-2" />
    <div className="lp-winter-horizon-inner">
      <WinterPineClusterSvg className="lp-horizon-pines-left" />
      <ArcticFox className="lp-horizon-fox" />
      <InteractiveSnowGlobe />
      <SnowmanCharacter
        variant="waving"
        caption="0°C Boundary Gate · Evidence Verified"
        className="lp-horizon-snowman"
      />
      <PenguinCharacter className="lp-horizon-penguin" />
      <WinterPineClusterSvg className="lp-horizon-pines-right" />
    </div>
  </div>
);

export const WinterShowcaseBand: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <section className="lp-section lp-winter-showcase-section" aria-label="Winter Hacks 2026 Showcase">
      <div className="lp-container">
        <div className="lp-winter-showcase-card lp-magnetic-frost">
          <div className="lp-winter-showcase-head">
            <div>
              <div className="lp-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Snowflake size={13} aria-hidden="true" />
                <span>WINTER HACKS 2026 · ARCTIC ENGINEERING</span>
                <IceCrystalAccent size={16} />
              </div>
              <h2 className="lp-section-title" style={{ textAlign: 'left', marginBottom: 8 }}>
                Built for Winter Reliability &amp; Sub-Zero Threshold Assurance
              </h2>
              <p className="lp-section-subtitle" style={{ textAlign: 'left', margin: 0, maxWidth: 680 }}>
                Explore Releascope&apos;s controlled Winter Relief Dispatch scenario, local Ollama model management, and encrypted GitHub Token Vault.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <ArcticResearchStation className="lp-showcase-station" />
              <SnowmanEngineer className="lp-showcase-snowman" />
            </div>
          </div>

          <div className="lp-winter-mini-grid">
            <div className="lp-winter-mini-tile">
              <ThermometerSnowflake size={18} color="#2563EB" aria-hidden="true" />
              <h3>0°C Boundary Gate</h3>
              <p>Detects <code>temperature &lt;= 0</code> to <code>temperature &lt; 0</code> regressions and blocks unsafe winter-relief dispatches.</p>
            </div>
            <div className="lp-winter-mini-tile">
              <Cpu size={18} color="#0F9F8A" aria-hidden="true" />
              <h3>Local Ollama Hub</h3>
              <p>Discover, pull, test, and route local models (like <code>qwen3.5:9b</code>) right inside Releascope.</p>
            </div>
            <div className="lp-winter-mini-tile">
              <ShieldCheck size={18} color="#2563EB" aria-hidden="true" />
              <h3>AES-256-GCM Vault</h3>
              <p>Save, switch, and pool multiple GitHub Fine-Grained PATs with zero plaintext exposure.</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
            <button
              type="button"
              className="lp-btn-primary lp-ice-shimmer"
              onClick={() => navigate('/app/explorer')}
            >
              <span>Try Winter Relief Demo</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="lp-btn-secondary"
              onClick={() => navigate('/app/local-ai')}
            >
              <span>Open Local AI Model Hub</span>
            </button>
            <button
              type="button"
              className="lp-btn-secondary"
              onClick={() => navigate('/guide')}
            >
              <span>Read User Guide</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
