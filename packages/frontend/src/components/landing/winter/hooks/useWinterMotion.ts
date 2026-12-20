import { useEffect, useState } from 'react';

export interface WinterMotionState {
  reducedMotion: boolean;
  isTouchDevice: boolean;
}

export function useWinterMotion(): WinterMotionState {
  const [state, setState] = useState<WinterMotionState>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return { reducedMotion: false, isTouchDevice: false };
    }
    return {
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      isTouchDevice: window.matchMedia('(pointer: coarse)').matches
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerMq = window.matchMedia('(pointer: coarse)');

    const update = () => {
      setState({
        reducedMotion: motionMq.matches,
        isTouchDevice: pointerMq.matches
      });
    };

    motionMq.addEventListener?.('change', update);
    pointerMq.addEventListener?.('change', update);
    return () => {
      motionMq.removeEventListener?.('change', update);
      pointerMq.removeEventListener?.('change', update);
    };
  }, []);

  return state;
}
