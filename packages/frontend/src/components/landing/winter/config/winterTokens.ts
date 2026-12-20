export const WINTER_COLORS = {
  pureSnow: '#FFFFFF',
  arcticWhite: '#F8FBFF',
  glacierBackground: '#EFF6FC',
  frostBlue: '#E4F1FB',
  iceBlue: '#BDE7FA',
  frozenCyan: '#7DD3FC',
  glacierBlue: '#2563EB',
  deepArctic: '#183B5B',
  midnightInk: '#172033',
  frostSilver: '#CBD5E1',
  snowShadow: '#DCE8F1'
} as const;

export const WINTER_TYPOGRAPHY = {
  display: 'Georgia, "Times New Roman", serif',
  body: '"Times New Roman", Times, Georgia, serif',
  mono: '"Courier New", Courier, monospace'
} as const;

export type SnowfallIntensity = 'calm' | 'gentle' | 'blizzard';

export type WinterSceneId =
  | 'arctic-hero'
  | 'snowy-forest'
  | 'frozen-lake'
  | 'aurora-night'
  | 'arctic-research-station'
  | 'winter-footer';

export interface WinterScenePreset {
  id: WinterSceneId;
  label: string;
  background: string;
  snowIntensity: SnowfallIntensity;
  auroraOpacity: number;
  showAnimals: boolean;
}

export const WINTER_SCENE_PRESETS: Record<WinterSceneId, WinterScenePreset> = {
  'arctic-hero': {
    id: 'arctic-hero',
    label: 'Arctic Alpine Hero',
    background: WINTER_COLORS.arcticWhite,
    snowIntensity: 'gentle',
    auroraOpacity: 0.42,
    showAnimals: true
  },
  'snowy-forest': {
    id: 'snowy-forest',
    label: 'Snowy Pine Corridor',
    background: WINTER_COLORS.glacierBackground,
    snowIntensity: 'calm',
    auroraOpacity: 0,
    showAnimals: false
  },
  'frozen-lake': {
    id: 'frozen-lake',
    label: 'Frozen Lake Assurance',
    background: WINTER_COLORS.pureSnow,
    snowIntensity: 'calm',
    auroraOpacity: 0,
    showAnimals: true
  },
  'aurora-night': {
    id: 'aurora-night',
    label: 'Aurora AI Intelligence',
    background: WINTER_COLORS.frostBlue,
    snowIntensity: 'gentle',
    auroraOpacity: 0.35,
    showAnimals: false
  },
  'arctic-research-station': {
    id: 'arctic-research-station',
    label: 'Arctic Research Station',
    background: WINTER_COLORS.glacierBackground,
    snowIntensity: 'gentle',
    auroraOpacity: 0.2,
    showAnimals: true
  },
  'winter-footer': {
    id: 'winter-footer',
    label: 'Polar Village Horizon',
    background: WINTER_COLORS.midnightInk,
    snowIntensity: 'calm',
    auroraOpacity: 0.18,
    showAnimals: true
  }
};
