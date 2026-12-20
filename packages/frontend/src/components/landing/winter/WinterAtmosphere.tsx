import React from 'react';
import { Snowflake } from 'lucide-react';
import './winter.css';

const BG_FLAKES = Array.from({ length: 16 }, (_, i) => ({
  id: `bg-${i}`,
  left: `${(i * 6.2 + 2) % 98}%`,
  size: `${3 + (i % 2)}px`,
  duration: `${13 + (i % 5) * 2.5}s`,
  delay: `${-(i * 1.6)}s`
}));

const MID_FLAKES = Array.from({ length: 16 }, (_, i) => ({
  id: `mid-${i}`,
  left: `${(i * 6.1 + 4) % 96}%`,
  size: `${4.5 + (i % 3) * 1.2}px`,
  duration: `${9.5 + (i % 4) * 2}s`,
  delay: `${-(i * 1.2)}s`
}));

const FG_FLAKES = Array.from({ length: 8 }, (_, i) => ({
  id: `fg-${i}`,
  left: `${(i * 12.1 + 6) % 94}%`,
  size: `${6.5 + (i % 2) * 2}px`,
  duration: `${7.5 + (i % 3) * 1.5}s`,
  delay: `${-(i * 1.9)}s`
}));

const CRYSTAL_FLAKES = [
  { id: 'cr-1', left: '6%', size: 18, duration: '15s', delay: '-2s' },
  { id: 'cr-2', left: '24%', size: 14, duration: '18s', delay: '-7s' },
  { id: 'cr-3', left: '78%', size: 16, duration: '16s', delay: '-4s' },
  { id: 'cr-4', left: '92%', size: 20, duration: '19s', delay: '-10s' }
];

const ICE_MOTES = Array.from({ length: 10 }, (_, i) => ({
  id: `mote-${i}`,
  left: `${(i * 9.8 + 6) % 92}%`,
  top: `${(i * 11.5 + 10) % 78}%`,
  size: `${7 + (i % 3) * 3}px`,
  duration: `${5.5 + (i % 4) * 1.5}s`,
  delay: `${-(i * 1.1)}s`
}));

export const WinterAtmosphere: React.FC = () => {
  return (
    <>
      {/* Arctic Aurora */}
      <div className="lp-aurora-layer" aria-hidden="true">
        <div className="lp-aurora-ribbon lp-aurora-ribbon-a" />
        <div className="lp-aurora-ribbon lp-aurora-ribbon-b" />
      </div>

      {/* Floating Luminous Ice Motes */}
      <div className="lp-ice-motes" aria-hidden="true">
        {ICE_MOTES.map((m) => (
          <span
            key={m.id}
            className="lp-ice-mote"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              animationDuration: m.duration,
              animationDelay: m.delay
            }}
          />
        ))}
      </div>

      {/* Background Snow Layer (Crisp Square/Pixel Flakes) */}
      <div className="lp-snow-layer lp-snow-layer-bg" aria-hidden="true">
        {BG_FLAKES.map((f) => (
          <span
            key={f.id}
            className="lp-flake lp-flake-bg"
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay
            }}
          />
        ))}
      </div>

      {/* Midground Snow Layer (Medium Soft Flakes) */}
      <div className="lp-snow-layer lp-snow-layer-mid" aria-hidden="true">
        {MID_FLAKES.map((f) => (
          <span
            key={f.id}
            className="lp-flake lp-flake-mid"
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay
            }}
          />
        ))}
      </div>

      {/* Foreground Snow Layer + Rotating Geometric Snowflake Crystals */}
      <div className="lp-snow-layer lp-snow-layer-fg" aria-hidden="true">
        {FG_FLAKES.map((f) => (
          <span
            key={f.id}
            className="lp-flake lp-flake-fg"
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay
            }}
          />
        ))}
        {CRYSTAL_FLAKES.map((c) => (
          <span
            key={c.id}
            className="lp-flake lp-flake-crystal"
            style={{
              left: c.left,
              animationDuration: c.duration,
              animationDelay: c.delay
            }}
          >
            <Snowflake size={c.size} strokeWidth={1.75} />
          </span>
        ))}
      </div>
    </>
  );
};

export const WinterPageSnow: React.FC = () => {
  return (
    <div className="lp-page-snow-fixed" aria-hidden="true">
      {MID_FLAKES.slice(0, 10).map((f) => (
        <span
          key={`page-${f.id}`}
          className="lp-flake lp-flake-mid"
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            animationDuration: f.duration,
            animationDelay: f.delay
          }}
        />
      ))}
    </div>
  );
};

export const WinterSnowDrifts: React.FC = () => {
  return (
    <div className="lp-snow-drifts" aria-hidden="true">
      <svg viewBox="0 0 1440 54" preserveAspectRatio="none">
        <path
          d="M0,36 C240,12 420,48 720,26 C1020,4 1220,44 1440,22 L1440,54 L0,54 Z"
          fill="#E6F3FC"
          opacity="0.7"
        />
        <path
          d="M0,42 C300,20 560,50 840,32 C1100,16 1280,44 1440,34 L1440,54 L0,54 Z"
          fill="#F4F8FD"
        />
      </svg>
    </div>
  );
};
