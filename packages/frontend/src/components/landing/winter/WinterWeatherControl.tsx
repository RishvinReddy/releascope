import React from 'react';
import { Snowflake, Wind, CloudSnow } from 'lucide-react';
import type { SnowfallIntensity } from './config/winterTokens';

export interface SnowfallIntensityControllerProps {
  intensity: SnowfallIntensity;
  onChange: (next: SnowfallIntensity) => void;
  disabled?: boolean;
}

const OPTIONS: Array<{ id: SnowfallIntensity; label: string; icon: React.ReactNode }> = [
  { id: 'calm', label: 'Calm', icon: <Snowflake size={11} aria-hidden="true" /> },
  { id: 'gentle', label: 'Gentle', icon: <CloudSnow size={11} aria-hidden="true" /> },
  { id: 'blizzard', label: 'Blizzard', icon: <Wind size={11} aria-hidden="true" /> }
];

export const SnowfallIntensityController: React.FC<SnowfallIntensityControllerProps> = ({
  intensity,
  onChange,
  disabled = false
}) => (
  <div
    className="lp-weather-ctrl"
    role="group"
    aria-label="Winter snowfall intensity"
  >
    <span className="lp-weather-label">SNOW</span>
    {OPTIONS.map((opt) => (
      <button
        key={opt.id}
        type="button"
        disabled={disabled}
        aria-pressed={intensity === opt.id}
        className={`lp-weather-btn${intensity === opt.id ? ' active' : ''}`}
        onClick={() => onChange(opt.id)}
      >
        {opt.icon}
        <span>{opt.label}</span>
      </button>
    ))}
  </div>
);
