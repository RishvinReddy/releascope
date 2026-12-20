import React from 'react';

export const ArcticResearchStation: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 220 120" className={`lp-station-svg ${className}`} aria-hidden="true">
    {/* Snow Ground */}
    <path d="M0,104 Q110,94 220,104 L220,120 L0,120 Z" fill="#E4F1FB" />
    {/* Radar Dish */}
    <line x1="46" y1="62" x2="46" y2="98" stroke="#64748B" strokeWidth="3" />
    <path d="M32,48 Q46,66 60,48" fill="#BDE7FA" stroke="#2563EB" strokeWidth="2" />
    <line x1="46" y1="54" x2="53" y2="42" stroke="#172033" strokeWidth="1.8" />
    <circle cx="54" cy="41" r="2.2" fill="#0F9F8A" />

    {/* Main Research Cabin */}
    <rect x="74" y="54" width="106" height="46" rx="5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
    {/* Snow-Covered Roof */}
    <polygon points="66,56 127,28 188,56" fill="#183B5B" />
    <path d="M64,56 Q96,42 127,28 Q158,42 190,56 Q160,59 127,54 Q94,59 64,56 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />

    {/* Illuminated Windows */}
    <rect x="88" y="68" width="22" height="16" rx="2" fill="#7DD3FC" opacity="0.8" />
    <rect x="120" y="68" width="22" height="16" rx="2" fill="#7DD3FC" opacity="0.8" />
    <rect x="152" y="66" width="16" height="34" rx="2" fill="#2563EB" />
    <circle cx="164" cy="84" r="1.5" fill="#FFFFFF" />
  </svg>
);

export const WinterVillageSilhouette: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 420 72" className={`lp-village-svg ${className}`} aria-hidden="true">
    {/* Cabin 1 */}
    <rect x="28" y="34" width="44" height="32" fill="#1E293B" />
    <polygon points="22,36 50,16 78,36" fill="#334155" />
    <rect x="44" y="44" width="12" height="10" fill="#7DD3FC" opacity="0.7" />

    {/* Cabin 2 */}
    <rect x="108" y="28" width="54" height="38" fill="#1E293B" />
    <polygon points="100,30 135,10 170,30" fill="#334155" />
    <rect x="122" y="40" width="11" height="10" fill="#FDE68A" opacity="0.75" />
    <rect x="140" y="40" width="11" height="10" fill="#FDE68A" opacity="0.75" />

    {/* Observatory Tower */}
    <rect x="214" y="22" width="32" height="44" fill="#1E293B" />
    <path d="M212,24 A18,16 0 0,1 248,24 Z" fill="#475569" />
    <rect x="226" y="34" width="8" height="12" fill="#7DD3FC" opacity="0.75" />

    {/* Snowy Pine Trees */}
    <polygon points="295,18 278,64 312,64" fill="#1E3A5F" />
    <polygon points="344,12 322,64 366,64" fill="#1E3A5F" />
    <polygon points="386,26 368,64 404,64" fill="#1E3A5F" />
  </svg>
);

export const FrozenLakePath: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 900 24" preserveAspectRatio="none" className={`lp-frozen-path ${className}`} aria-hidden="true">
    <path d="M0,12 Q225,2 450,12 T900,12" fill="none" stroke="#BAE6FD" strokeWidth="3" strokeDasharray="8 6" />
    <circle cx="150" cy="8" r="4" fill="#2563EB" opacity="0.75" />
    <circle cx="450" cy="12" r="4" fill="#0F9F8A" opacity="0.85" />
    <circle cx="750" cy="16" r="4" fill="#2563EB" opacity="0.75" />
  </svg>
);
