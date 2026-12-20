import React, { useState } from 'react';
import { Snowflake } from 'lucide-react';

export type SnowmanVariant = 'waving' | 'classic' | 'mini';

export interface SnowmanCharacterProps {
  variant?: SnowmanVariant;
  interactive?: boolean;
  caption?: string;
  className?: string;
}

export const SnowmanCharacter: React.FC<SnowmanCharacterProps> = ({
  variant = 'waving',
  interactive = true,
  caption = '0°C Boundary Gate · Evidence Verified',
  className = ''
}) => {
  const [excited, setExcited] = useState(false);

  const triggerWave = () => {
    if (!interactive) return;
    setExcited(true);
    setTimeout(() => setExcited(false), 1400);
  };

  const sizeClass =
    variant === 'mini' ? 'lp-snowman-mini' : variant === 'classic' ? 'lp-snowman-classic' : 'lp-snowman-waving';

  return (
    <div
      className={`lp-snowman-wrap ${sizeClass}${excited ? ' is-waving' : ''} ${className}`}
      onMouseEnter={triggerWave}
      onClick={triggerWave}
      onKeyDown={(e) => {
        if (interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          triggerWave();
        }
      }}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Interactive winter snowman: ${caption}` : undefined}
    >
      {interactive && (
        <span className="lp-snowman-tooltip" role="status">
          <Snowflake size={11} aria-hidden="true" />
          <span>{caption}</span>
        </span>
      )}
      <svg viewBox="0 0 130 150" className="lp-snowman-svg" aria-hidden="true">
        <ellipse cx="65" cy="139" rx="40" ry="6.5" fill="#BFDBFE" opacity="0.6" />
        <circle cx="65" cy="107" r="29" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
        <circle cx="65" cy="69" r="21" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
        <circle cx="65" cy="39" r="14.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />

        {/* Glacier Blue Beanie */}
        <path d="M50,34 C50,20 80,20 80,34 Z" fill="#2563EB" />
        <rect x="48" y="32" width="34" height="5.5" rx="2.5" fill="#1D4ED8" />
        <circle cx="65" cy="18" r="4.5" fill="#E0F2FE" stroke="#2563EB" strokeWidth="1.5" />

        {/* Blinking Eyes & Carrot Nose */}
        <g className="lp-snowman-eyes">
          <circle cx="59.5" cy="39" r="1.9" fill="#172033" />
          <circle cx="70.5" cy="39" r="1.9" fill="#172033" />
        </g>
        <polygon points="65,41 75,43.5 65,45.5" fill="#F97316" />

        {/* Wind-swaying Arctic Scarf */}
        <rect x="49" y="51" width="32" height="6.5" rx="3" fill="#2563EB" />
        <path className="lp-snowman-scarf" d="M71,56 L81,76 L72,77 L66,56 Z" fill="#3B82F6" />

        {/* Buttons */}
        <circle cx="65" cy="66" r="2.1" fill="#172033" />
        <circle cx="65" cy="75" r="2.1" fill="#172033" />
        <circle cx="65" cy="102" r="2.2" fill="#172033" />

        {/* Left Waving Arm */}
        <g className="lp-snowman-arm-left">
          <path d="M45,67 L22,50 M27,54 L21,45 M27,54 L18,54" stroke="#64748B" strokeWidth="2.3" strokeLinecap="round" />
        </g>

        {/* Right Arm + Verified Check Flag */}
        <path d="M85,67 L105,53" stroke="#64748B" strokeWidth="2.3" strokeLinecap="round" />
        {variant !== 'mini' && (
          <>
            <line x1="105" y1="53" x2="105" y2="24" stroke="#172033" strokeWidth="2" />
            <rect x="105" y="24" width="21" height="14" rx="2.5" fill="#0F9F8A" />
            <path d="M110,31 L113.5,34.5 L120.5,27.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </div>
  );
};

export const SnowyMountainRange: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1200 220"
    preserveAspectRatio="none"
    className={`lp-mountain-range ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="arcticSkyBand" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E6F2FB" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="frozenLakeGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.5" />
        <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.5" />
      </linearGradient>
    </defs>

    <rect width="1200" height="220" fill="url(#arcticSkyBand)" />

    {/* Distant Alpine Peaks */}
    <polygon points="0,185 150,74 310,185" fill="#E2E8F0" opacity="0.65" />
    <polygon points="150,74 114,114 186,114" fill="#FFFFFF" opacity="0.92" />

    <polygon points="220,185 430,42 640,185" fill="#CBD5E1" opacity="0.6" />
    <polygon points="430,42 380,96 480,96" fill="#FFFFFF" opacity="0.95" />

    <polygon points="560,185 780,58 990,185" fill="#DBEAFE" opacity="0.7" />
    <polygon points="780,58 732,108 828,108" fill="#FFFFFF" opacity="0.95" />

    <polygon points="880,185 1060,68 1200,175 1200,185" fill="#CBD5E1" opacity="0.55" />
    <polygon points="1060,68 1018,112 1102,112" fill="#FFFFFF" opacity="0.92" />

    {/* Frozen Lake Band */}
    <ellipse cx="600" cy="196" rx="520" ry="18" fill="url(#frozenLakeGrad)" />
    <line x1="280" y1="194" x2="460" y2="194" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.85" />
    <line x1="690" y1="199" x2="880" y2="199" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.85" />
  </svg>
);

export const IcicleDecoration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1200 32"
    preserveAspectRatio="none"
    className={`lp-icicle-strip ${className}`}
    aria-hidden="true"
  >
    <path
      d="M0,0 L1200,0 L1200,4 L1172,18 L1152,5 L1120,24 L1094,6 L1050,15 L1022,4 L980,22 L950,6 L902,16 L872,5 L830,26 L798,5 L750,17 L718,4 L670,22 L642,6 L592,15 L562,4 L518,24 L486,6 L436,18 L404,4 L360,21 L328,5 L280,16 L248,4 L204,25 L172,6 L124,15 L92,4 L48,20 L18,5 L0,10 Z"
      fill="#E0F2FE"
      stroke="#BAE6FD"
      strokeWidth="1"
    />
  </svg>
);

export const IceCrystalAccent: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = ''
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    className={`lp-ice-crystal ${className}`}
    aria-hidden="true"
  >
    <g stroke="#3B82F6" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.72">
      <line x1="16" y1="2" x2="16" y2="30" />
      <line x1="2" y1="16" x2="30" y2="16" />
      <line x1="6" y1="6" x2="26" y2="26" />
      <line x1="26" y1="6" x2="6" y2="26" />
      <circle cx="16" cy="16" r="4" fill="#E0F2FE" />
    </g>
  </svg>
);

export const InteractiveSnowGlobe: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [swirling, setSwirling] = useState(false);

  const handleShake = () => {
    setSwirling(true);
    setTimeout(() => setSwirling(false), 1800);
  };

  return (
    <button
      type="button"
      className={`lp-snowglobe-btn${swirling ? ' is-swirling' : ''} ${className}`}
      onClick={handleShake}
      aria-label="Interactive Arctic Snow Globe — click to swirl snow"
      title="Click to shake snow globe"
    >
      <svg viewBox="0 0 110 120" className="lp-snowglobe-svg" aria-hidden="true">
        {/* Glass Dome */}
        <circle cx="55" cy="52" r="42" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2.5" />
        <path d="M25,36 A36,36 0 0,1 48,17" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.85" />

        {/* Inside Mountain + Pine + Mini Snowman */}
        <polygon points="22,74 44,44 66,74" fill="#BFDBFE" />
        <polygon points="44,44 37,54 51,54" fill="#FFFFFF" />
        <polygon points="74,44 62,74 86,74" fill="#60A5FA" />
        <polygon points="74,44 68,57 80,57" fill="#FFFFFF" />
        <circle cx="54" cy="67" r="7" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
        <circle cx="54" cy="57" r="4.8" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />

        {/* Swirling Snow Particles */}
        <g className="lp-globe-flakes">
          <circle cx="34" cy="34" r="1.8" fill="#2563EB" opacity="0.65" />
          <circle cx="64" cy="28" r="2" fill="#FFFFFF" />
          <circle cx="78" cy="40" r="1.6" fill="#3B82F6" opacity="0.65" />
          <circle cx="46" cy="24" r="1.5" fill="#FFFFFF" />
          <circle cx="30" cy="54" r="1.6" fill="#FFFFFF" />
        </g>

        {/* Snow Base */}
        <path d="M18,74 Q55,84 92,74 L92,80 Q55,90 18,80 Z" fill="#FFFFFF" />
        {/* Pedestal */}
        <path d="M28,84 L82,84 L88,104 L22,104 Z" fill="#172033" />
        <rect x="34" y="90" width="42" height="7" rx="2" fill="#2563EB" />
      </svg>
      <span className="lp-snowglobe-label">
        {swirling ? 'Swirling…' : 'Shake Globe'}
      </span>
    </button>
  );
};

export const SnowmanFamily: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`lp-snowman-family ${className}`} aria-hidden="true">
    <SnowmanCharacter variant="classic" interactive={false} />
    <SnowmanCharacter variant="mini" interactive={false} />
  </div>
);


export const SnowmanEngineer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 130 145" className={`lp-snowman-svg lp-snowman-engineer ${className}`} aria-hidden="true">
    <ellipse cx="65" cy="134" rx="38" ry="6" fill="#BFDBFE" opacity="0.55" />
    <circle cx="65" cy="103" r="28" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
    <circle cx="65" cy="66" r="20" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
    <circle cx="65" cy="36" r="14" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />

    {/* Engineer Glasses */}
    <rect x="52" y="32" width="10" height="7" rx="2" fill="#E0F2FE" stroke="#172033" strokeWidth="1.6" />
    <rect x="68" y="32" width="10" height="7" rx="2" fill="#E0F2FE" stroke="#172033" strokeWidth="1.6" />
    <line x1="62" y1="35" x2="68" y2="35" stroke="#172033" strokeWidth="1.5" />
    <polygon points="65,39 74,41 65,43" fill="#F97316" />

    {/* Beanie */}
    <path d="M51,30 C51,18 79,18 79,30 Z" fill="#183B5B" />
    <rect x="49" y="28" width="32" height="5" rx="2" fill="#2563EB" />

    {/* Teal Scarf */}
    <rect x="50" y="48" width="30" height="6" rx="3" fill="#0F9F8A" />
    <path d="M70,53 L78,72 L70,73 L65,53 Z" fill="#0F9F8A" />

    {/* Tiny Laptop */}
    <rect x="46" y="70" width="38" height="22" rx="3" fill="#172033" stroke="#7DD3FC" strokeWidth="1.5" />
    <line x1="52" y1="77" x2="72" y2="77" stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round" />
    <line x1="52" y1="83" x2="66" y2="83" stroke="#0F9F8A" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const AuroraSky: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`lp-aurora-sky ${className}`} aria-hidden="true">
    <div className="lp-aurora-ribbon lp-aurora-ribbon-1" />
    <div className="lp-aurora-ribbon lp-aurora-ribbon-2" />
  </div>
);
