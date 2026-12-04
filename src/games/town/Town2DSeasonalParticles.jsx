import React, { useEffect, useRef, useState } from 'react';
import { SEASON_META } from '../../services/townSeasonService';

/**
 * Restrained 2D aerial micro-drift overlay for Wutai Town panorama.
 * Spawns tiny Nano Banana petals / autumn leaves / crystal snowflakes only
 * occasionally over 8 scenic tree/hill/rooftop zones so they drift gently
 * into ground piles without ever looking like heavy screen-wide rain.
 */
const SCENIC_DROP_ZONES = [
  { leftPct: 16, topPct: 24, spreadX: 6, dropPx: 44, driftX: 12 }, // Left plaza hills & trees
  { leftPct: 43, topPct: 17, spreadX: 5, dropPx: 42, driftX: -10 }, // Bookstore sakura/maple canopy
  { leftPct: 35, topPct: 36, spreadX: 6, dropPx: 50, driftX: 14 }, // School courtyard trees
  { leftPct: 60, topPct: 25, spreadX: 5, dropPx: 40, driftX: -12 }, // Supermarket hillside
  { leftPct: 88, topPct: 27, spreadX: 6, dropPx: 56, driftX: -14 }, // Park giant tree & gazebo
  { leftPct: 15, topPct: 47, spreadX: 5, dropPx: 46, driftX: 10 }, // Station eaves & pine
  { leftPct: 64, topPct: 51, spreadX: 5, dropPx: 44, driftX: 11 }, // Clinic trees
  { leftPct: 28, topPct: 76, spreadX: 8, dropPx: 48, driftX: 15 } // Foreground stream & blossoms
];

const MAX_ACTIVE_PARTICLES = 6;

export const Town2DSeasonalParticles = ({ season = 'summer', isDark = false }) => {
  const sprites = SEASON_META[season]?.particleSprites || [];
  const [motes, setMotes] = useState([]);
  const nextIdRef = useRef(1);

  useEffect(() => {
    const activeSprites = SEASON_META[season]?.particleSprites || [];
    if (activeSprites.length === 0) {
      setMotes([]);
      return undefined;
    }

    let cancelled = false;
    let spawnTimer = null;

    const spawnBatch = () => {
      if (cancelled) return;
      const now = Date.now();
      const count = Math.random() < 0.35 ? 2 : 1;

      setMotes((prev) => {
        const alive = prev.filter((m) => now < m.expiresAt);
        if (alive.length >= MAX_ACTIVE_PARTICLES) return alive;
        const next = [...alive];
        for (let i = 0; i < count && next.length < MAX_ACTIVE_PARTICLES; i++) {
          const zone = SCENIC_DROP_ZONES[Math.floor(Math.random() * SCENIC_DROP_ZONES.length)];
          const durationMs = 3600 + Math.floor(Math.random() * 2000);
          const sizePx = season === 'winter'
            ? 7 + Math.random() * 4.5
            : 8 + Math.random() * 5;
          const sign = Math.random() < 0.5 ? 1 : -1;
          next.push({
            id: nextIdRef.current++,
            src: activeSprites[Math.floor(Math.random() * activeSprites.length)],
            leftPct: zone.leftPct + (Math.random() - 0.5) * zone.spreadX * 2,
            topPct: zone.topPct + (Math.random() - 0.5) * 4,
            sizePx: Number(sizePx.toFixed(1)),
            dropPx: zone.dropPx + Math.floor(Math.random() * 24),
            driftX: zone.driftX + sign * (4 + Math.floor(Math.random() * 10)),
            rotStart: Math.floor(Math.random() * 360),
            rotEnd: Math.floor(Math.random() * 180) * sign + 180,
            durationMs,
            expiresAt: now + durationMs + 120
          });
        }
        return next;
      });

      const delay = 1600 + Math.floor(Math.random() * 1600);
      spawnTimer = setTimeout(spawnBatch, delay);
    };

    // Gentle initial mote shortly after mount
    spawnTimer = setTimeout(spawnBatch, 650);

    return () => {
      cancelled = true;
      if (spawnTimer) clearTimeout(spawnTimer);
    };
  }, [season]);

  if (sprites.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[5]" aria-hidden="true">
      <style>{`
        @keyframes wutaiMicroDrift {
          0% {
            opacity: 0;
            transform: translate3d(0, 0, 0) rotate(var(--r0));
          }
          16% {
            opacity: var(--peak-opacity);
          }
          78% {
            opacity: var(--peak-opacity);
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--r1));
          }
        }
      `}</style>
      {motes.map((m) => (
        <img
          key={m.id}
          src={m.src}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            left: `${m.leftPct}%`,
            top: `${m.topPct}%`,
            width: `${m.sizePx}px`,
            height: `${m.sizePx}px`,
            objectFit: 'contain',
            willChange: 'transform, opacity',
            animation: `wutaiMicroDrift ${m.durationMs}ms ease-in-out forwards`,
            '--dx': `${m.driftX}px`,
            '--dy': `${m.dropPx}px`,
            '--r0': `${m.rotStart}deg`,
            '--r1': `${m.rotEnd}deg`,
            '--peak-opacity': isDark ? (season === 'winter' ? '0.78' : '0.68') : '0.86'
          }}
        />
      ))}
    </div>
  );
};
