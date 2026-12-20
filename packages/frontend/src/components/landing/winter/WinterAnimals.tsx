import React from 'react';

export const PenguinCharacter: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 80 86" className={`lp-animal-svg lp-penguin-svg ${className}`} aria-hidden="true">
    <ellipse cx="40" cy="78" rx="22" ry="4.5" fill="#BFDBFE" opacity="0.65" />
    {/* Body */}
    <ellipse cx="40" cy="51" rx="18" ry="24" fill="#172033" />
    <ellipse cx="40" cy="54" rx="12" ry="18" fill="#FFFFFF" />
    {/* Head */}
    <circle cx="40" cy="26" r="13" fill="#172033" />
    <circle cx="35" cy="24" r="2.2" fill="#FFFFFF" />
    <circle cx="45" cy="24" r="2.2" fill="#FFFFFF" />
    <circle cx="35.3" cy="24" r="1" fill="#172033" />
    <circle cx="45.3" cy="24" r="1" fill="#172033" />
    <polygon points="37,28 43,28 40,33" fill="#F97316" />
    {/* Glacier Blue Scarf */}
    <rect x="29" y="36" width="22" height="5" rx="2.5" fill="#2563EB" />
    {/* Flippers & Feet */}
    <ellipse cx="21" cy="51" rx="4" ry="11" transform="rotate(14 21 51)" fill="#183B5B" />
    <ellipse cx="59" cy="51" rx="4" ry="11" transform="rotate(-14 59 51)" fill="#183B5B" />
    <ellipse cx="33" cy="75" rx="5.5" ry="2.8" fill="#F97316" />
    <ellipse cx="47" cy="75" rx="5.5" ry="2.8" fill="#F97316" />
  </svg>
);

export const ArcticFox: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 110 74" className={`lp-animal-svg lp-fox-svg ${className}`} aria-hidden="true">
    <ellipse cx="55" cy="67" rx="34" ry="4.5" fill="#DCE8F1" opacity="0.8" />
    {/* Fluffy Tail */}
    <path d="M26,46 C10,38 8,22 20,22 C28,22 33,34 34,44 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
    <circle cx="15" cy="25" r="4" fill="#E4F1FB" />
    {/* Body & Legs */}
    <ellipse cx="52" cy="48" rx="21" ry="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
    <line x1="40" y1="56" x2="39" y2="66" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
    <line x1="63" y1="56" x2="64" y2="66" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
    {/* Head & Ears */}
    <polygon points="68,26 73,13 78,26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
    <polygon points="79,26 84,13 89,26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
    <ellipse cx="78" cy="34" rx="13" ry="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
    <circle cx="82" cy="33" r="1.5" fill="#172033" />
    <circle cx="91" cy="35" r="2" fill="#172033" />
  </svg>
);

export const SnowBird: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 48 34" className={`lp-animal-svg lp-bird-svg ${className}`} aria-hidden="true">
    <path d="M4,18 Q14,8 22,18 Q30,8 40,18" fill="none" stroke="#183B5B" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
