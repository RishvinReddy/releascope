import React, { useEffect, useState } from 'react';
import './winter.css';

interface TrailParticle {
  id: number;
  x: number;
  y: number;
  burstAngle?: number;
}

export const WinterCursorTrail: React.FC = () => {
  const [particles, setParticles] = useState<TrailParticle[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reducedMotion || !finePointer) return;

    let lastEmit = 0;
    let nextId = 1;

    const onPointerMove = (e: PointerEvent) => {
      if (document.hidden) return;
      const now = performance.now();
      if (now - lastEmit < 55) return;
      lastEmit = now;

      const id = nextId++;
      setParticles((prev) => [...prev.slice(-14), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== id));
      }, 850);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (document.hidden) return;
      const burstIds: number[] = [];
      const burst: TrailParticle[] = Array.from({ length: 6 }, (_, idx) => {
        const id = nextId++;
        burstIds.push(id);
        return {
          id,
          x: e.clientX,
          y: e.clientY,
          burstAngle: idx * 60
        };
      });
      setParticles((prev) => [...prev.slice(-12), ...burst]);
      window.setTimeout(() => {
        const set = new Set(burstIds);
        setParticles((prev) => prev.filter((p) => !set.has(p.id)));
      }, 700);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  if (particles.length === 0) return null;

  return (
    <div className="lp-cursor-trail-layer" aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className={p.burstAngle !== undefined ? 'lp-cursor-burst-flake' : 'lp-cursor-particle'}
          style={
            p.burstAngle !== undefined
              ? ({
                  left: p.x,
                  top: p.y,
                  '--burst-x': `${Math.round(Math.cos((p.burstAngle * Math.PI) / 180) * 26)}px`,
                  '--burst-y': `${Math.round(Math.sin((p.burstAngle * Math.PI) / 180) * 26)}px`
                } as React.CSSProperties)
              : { left: p.x, top: p.y }
          }
        />
      ))}
    </div>
  );
};
