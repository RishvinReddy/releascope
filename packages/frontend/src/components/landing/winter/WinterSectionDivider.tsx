import React from 'react';
import './winter.css';

export interface WinterSectionDividerProps {
  variant?: 'crystal' | 'drift';
}

export const WinterSectionDivider: React.FC<WinterSectionDividerProps> = ({ variant = 'crystal' }) => {
  if (variant === 'drift') {
    return (
      <div className="lp-winter-drift-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 36" preserveAspectRatio="none">
          <path
            d="M0,18 C320,2 620,34 960,16 C1180,4 1340,24 1440,14 L1440,36 L0,36 Z"
            fill="#E6F3FC"
            opacity="0.65"
          />
          <path
            d="M0,24 C280,10 640,36 1020,20 C1240,10 1360,28 1440,22 L1440,36 L0,36 Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="lp-winter-divider" aria-hidden="true">
      <div className="lp-winter-divider-line" />
      <span className="lp-winter-divider-glyph">❄ · ❄</span>
      <div className="lp-winter-divider-line" />
    </div>
  );
};
