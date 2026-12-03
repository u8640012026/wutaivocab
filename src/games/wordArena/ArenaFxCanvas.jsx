import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const SIDE_X = {
  left: 300,
  right: 980,
};

const FIGHTER_Y = 440;

const buildAmbientParticles = (theme) => {
  const particles = [];
  if (theme === 'forest-day') {
    for (let i = 0; i < 16; i += 1) {
      particles.push({
        kind: 'leaf',
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H * 0.85,
        vx: 0.45 + Math.random() * 0.65,
        vy: 0.35 + Math.random() * 0.45,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.04,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#bef264' : '#4ade80',
        alpha: 0.38 + Math.random() * 0.25,
      });
    }
    for (let i = 0; i < 14; i += 1) {
      particles.push({
        kind: 'mote',
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H * 0.8,
        vx: 0.15 + Math.random() * 0.25,
        vy: -0.15 - Math.random() * 0.2,
        size: 2.2 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        color: '#fef08a',
        alpha: 0.28 + Math.random() * 0.28,
      });
    }
    return particles;
  }

  if (theme === 'forest-night') {
    for (let i = 0; i < 24; i += 1) {
      particles.push({
        kind: 'firefly',
        x: Math.random() * LOGICAL_W,
        y: 120 + Math.random() * (LOGICAL_H - 180),
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.35,
        size: 3 + Math.random() * 3,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#bef264' : '#fde047',
        alpha: 0.55 + Math.random() * 0.35,
      });
    }
    return particles;
  }

  if (theme === 'canyon-day' || theme === 'canyon-night') {
    const isNightCanyon = theme === 'canyon-night';
    for (let i = 0; i < 7; i += 1) {
      particles.push({
        kind: 'mist',
        x: Math.random() * LOGICAL_W,
        y: 230 + Math.random() * 230,
        vx: 0.22 + Math.random() * 0.28,
        w: 220 + Math.random() * 240,
        h: 28 + Math.random() * 34,
        phase: Math.random() * Math.PI * 2,
        color: isNightCanyon ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 251, 235, 0.16)',
      });
    }
    for (let i = 0; i < 16; i += 1) {
      particles.push({
        kind: 'mote',
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H * 0.85,
        vx: 0.35 + Math.random() * 0.45,
        vy: (Math.random() - 0.5) * 0.22,
        size: 2 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        color: isNightCanyon ? '#cbd5e1' : '#fed7aa',
        alpha: 0.24 + Math.random() * 0.22,
      });
    }
    return particles;
  }

  if (theme === 'altar-night') {
    for (let i = 0; i < 24; i += 1) {
      particles.push({
        kind: 'ember',
        x: Math.random() * LOGICAL_W,
        y: 120 + Math.random() * (LOGICAL_H - 120),
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(0.45 + Math.random() * 0.75),
        size: 2.2 + Math.random() * 3.2,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#fb923c' : '#f97316',
        alpha: 0.45 + Math.random() * 0.4,
      });
    }
    return particles;
  }

  // Default: 'altar-day' drifting golden sunlight motes
  for (let i = 0; i < 20; i += 1) {
    particles.push({
      kind: 'mote',
      x: Math.random() * LOGICAL_W,
      y: Math.random() * LOGICAL_H * 0.88,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -(0.22 + Math.random() * 0.35),
      size: 2.2 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      color: '#fde68a',
      alpha: 0.26 + Math.random() * 0.28,
    });
  }
  return particles;
};

export const ArenaFxCanvas = forwardRef(function ArenaFxCanvas(
  { ambientTheme = 'altar-day' },
  ref
) {
  const canvasRef = useRef(null);
  const effectsRef = useRef([]);
  const ambientRef = useRef(buildAmbientParticles(ambientTheme));
  const ambientThemeRef = useRef(ambientTheme);
  const rafRef = useRef(null);

  useEffect(() => {
    if (ambientThemeRef.current !== ambientTheme) {
      ambientThemeRef.current = ambientTheme;
      ambientRef.current = buildAmbientParticles(ambientTheme);
    }
  }, [ambientTheme]);

  const pushEffect = (fx) => {
    effectsRef.current.push(fx);
  };

  useImperativeHandle(ref, () => ({
    clear() {
      effectsRef.current = [];
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
      }
    },

    spawnCharge(side, color = '#fbbf24') {
      const cx = SIDE_X[side] || SIDE_X.left;
      const cy = FIGHTER_Y + 30;
      pushEffect({
        type: 'ring',
        x: cx,
        y: cy,
        r: 20,
        maxR: 135,
        color,
        alpha: 0.9,
        life: 0,
        maxLife: 24,
        lineWidth: 6,
      });
      for (let i = 0; i < 14; i += 1) {
        const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
        pushEffect({
          type: 'spark',
          x: cx + Math.cos(angle) * 30,
          y: cy + Math.sin(angle) * 20,
          vx: Math.cos(angle) * (1.2 + Math.random() * 1.8),
          vy: -2.5 - Math.random() * 4.5,
          size: 4 + Math.random() * 5,
          color,
          life: 0,
          maxLife: 22 + Math.floor(Math.random() * 10),
        });
      }
    },

    spawnLightHit(fromSide, color = '#ef4444', damage = 160) {
      const targetSide = fromSide === 'left' ? 'right' : 'left';
      const tx = SIDE_X[targetSide];
      const ty = FIGHTER_Y - 10;
      const dir = fromSide === 'left' ? 1 : -1;

      pushEffect({
        type: 'slash',
        x: tx,
        y: ty,
        dir,
        radius: 150,
        color,
        life: 0,
        maxLife: 16,
        thickness: 15,
      });
      pushEffect({
        type: 'ring',
        x: tx,
        y: ty,
        r: 14,
        maxR: 165,
        color: '#ffffff',
        alpha: 0.95,
        life: 0,
        maxLife: 16,
        lineWidth: 9,
      });
      for (let i = 0; i < 18; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 9;
        pushEffect({
          type: 'spark',
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd + dir * 2,
          vy: Math.sin(ang) * spd - 1.5,
          size: 4 + Math.random() * 6,
          color: i % 2 === 0 ? '#ffffff' : color,
          life: 0,
          maxLife: 18 + Math.floor(Math.random() * 10),
        });
      }
      pushEffect({
        type: 'dmgText',
        x: tx,
        y: ty - 70,
        text: `-${damage}`,
        color: '#fde047',
        stroke: '#7c2d12',
        scale: 1.0,
        life: 0,
        maxLife: 42,
      });
    },

    spawnHeavySlash(fromSide, color = '#f97316', damage = 340) {
      const targetSide = fromSide === 'left' ? 'right' : 'left';
      const sx = SIDE_X[fromSide];
      const tx = SIDE_X[targetSide];
      const ty = FIGHTER_Y - 15;
      const dir = fromSide === 'left' ? 1 : -1;

      pushEffect({
        type: 'dashTrail',
        x1: sx,
        x2: tx,
        y: ty + 15,
        color,
        life: 0,
        maxLife: 22,
        height: 76,
      });
      pushEffect({
        type: 'slash',
        x: tx,
        y: ty,
        dir,
        radius: 220,
        color: '#ffffff',
        life: 0,
        maxLife: 20,
        thickness: 24,
      });
      pushEffect({
        type: 'slash',
        x: tx - dir * 18,
        y: ty + 10,
        dir: -dir,
        radius: 190,
        color,
        life: 0,
        maxLife: 22,
        thickness: 20,
      });
      pushEffect({
        type: 'ring',
        x: tx,
        y: ty,
        r: 24,
        maxR: 270,
        color,
        alpha: 1,
        life: 0,
        maxLife: 24,
        lineWidth: 14,
      });
      for (let i = 0; i < 32; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 5 + Math.random() * 13;
        pushEffect({
          type: 'spark',
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd + dir * 3,
          vy: Math.sin(ang) * spd - 2,
          size: 5 + Math.random() * 8,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0,
          maxLife: 24 + Math.floor(Math.random() * 12),
        });
      }
      pushEffect({
        type: 'dmgText',
        x: tx,
        y: ty - 85,
        text: `-${damage}!`,
        color: '#fb923c',
        stroke: '#431407',
        scale: 1.32,
        life: 0,
        maxLife: 48,
      });
    },

    spawnSuperBeam(fromSide, color = '#f59e0b', damage = 620) {
      const targetSide = fromSide === 'left' ? 'right' : 'left';
      const startX = fromSide === 'left' ? 120 : LOGICAL_W - 120;
      const endX = fromSide === 'left' ? LOGICAL_W - 80 : 80;
      const tx = SIDE_X[targetSide];
      const ty = FIGHTER_Y - 15;
      const dir = fromSide === 'left' ? 1 : -1;

      pushEffect({
        type: 'superBeam',
        x1: startX,
        x2: endX,
        y: ty + 10,
        color,
        life: 0,
        maxLife: 34,
        height: 180,
      });
      pushEffect({
        type: 'ring',
        x: tx,
        y: ty,
        r: 30,
        maxR: 440,
        color: '#fef08a',
        alpha: 1,
        life: 0,
        maxLife: 32,
        lineWidth: 20,
      });
      pushEffect({
        type: 'ring',
        x: tx,
        y: ty,
        r: 14,
        maxR: 340,
        color,
        alpha: 0.95,
        life: 0,
        maxLife: 28,
        lineWidth: 14,
      });
      for (let i = 0; i < 72; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 7 + Math.random() * 21;
        pushEffect({
          type: 'spark',
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd + dir * 4,
          vy: Math.sin(ang) * spd - 2,
          size: 7 + Math.random() * 11,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : color,
          life: 0,
          maxLife: 30 + Math.floor(Math.random() * 18),
        });
      }
      pushEffect({
        type: 'dmgText',
        x: tx,
        y: ty - 125,
        text: `-${damage} SUPER!!`,
        color: '#fef08a',
        stroke: '#7f1d1d',
        scale: 1.95,
        life: 0,
        maxLife: 62,
      });
    },

    spawnKoBurst(loserSide) {
      const tx = SIDE_X[loserSide] || SIDE_X.right;
      const ty = FIGHTER_Y;
      for (let i = 0; i < 64; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 16;
        pushEffect({
          type: 'spark',
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 3,
          size: 6 + Math.random() * 10,
          color: i % 2 === 0 ? '#fde047' : '#ef4444',
          life: 0,
          maxLife: 38 + Math.floor(Math.random() * 20),
        });
      }
      pushEffect({
        type: 'ring',
        x: tx,
        y: ty,
        r: 20,
        maxR: 380,
        color: '#ef4444',
        alpha: 1,
        life: 0,
        maxLife: 34,
        lineWidth: 18,
      });
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let active = true;
    const render = () => {
      if (!active) return;
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Background ambient atmosphere (leaves / fireflies / canyon mist / embers)
      const ambList = ambientRef.current;
      for (let i = 0; i < ambList.length; i += 1) {
        const p = ambList[i];
        p.phase += 0.04;
        if (p.kind === 'leaf') {
          p.x += p.vx + Math.sin(p.phase) * 0.45;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.x > LOGICAL_W + 20) p.x = -20;
          if (p.y > LOGICAL_H + 20) {
            p.y = -20;
            p.x = Math.random() * LOGICAL_W;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'firefly') {
          p.x += p.vx + Math.sin(p.phase * 0.8) * 0.3;
          p.y += p.vy + Math.cos(p.phase * 0.6) * 0.25;
          if (p.x < 10 || p.x > LOGICAL_W - 10) p.vx *= -1;
          if (p.y < 80 || p.y > LOGICAL_H - 40) p.vy *= -1;
          const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase * 1.4));
          ctx.save();
          ctx.globalAlpha = p.alpha * glow * 0.35;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha * glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'mist') {
          p.x += p.vx;
          if (p.x - p.w / 2 > LOGICAL_W + 40) {
            p.x = -p.w / 2 - 40;
          }
          ctx.save();
          const grad = ctx.createRadialGradient(p.x, p.y, p.h * 0.2, p.x, p.y, p.w * 0.55);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.w / 2, p.h, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'ember') {
          p.x += p.vx + Math.sin(p.phase) * 0.45;
          p.y += p.vy;
          if (p.y < -15) {
            p.y = LOGICAL_H + 10;
            p.x = Math.random() * LOGICAL_W;
          }
          const flicker = 0.5 + 0.5 * Math.sin(p.phase * 2.2);
          ctx.save();
          ctx.globalAlpha = p.alpha * flicker * 0.35;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha * flicker;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Floating sunlit/moonlit dust mote
          p.x += p.vx + Math.sin(p.phase) * 0.18;
          p.y += p.vy;
          if (p.y < -10) {
            p.y = LOGICAL_H + 10;
            p.x = Math.random() * LOGICAL_W;
          }
          if (p.x > LOGICAL_W + 10) p.x = -10;
          if (p.x < -10) p.x = LOGICAL_W + 10;
          const pulse = 0.55 + 0.45 * Math.sin(p.phase);
          ctx.save();
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const list = effectsRef.current;
      const next = [];

      for (let i = 0; i < list.length; i += 1) {
        const fx = list[i];
        fx.life += 1;
        if (fx.life >= fx.maxLife) continue;
        const t = fx.life / fx.maxLife;
        const inv = 1 - t;

        if (fx.type === 'ring') {
          const r = fx.r + (fx.maxR - fx.r) * (1 - inv * inv);
          ctx.save();
          ctx.globalAlpha = (fx.alpha ?? 1) * inv;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(1, fx.lineWidth * inv);
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (fx.type === 'spark') {
          fx.x += fx.vx;
          fx.y += fx.vy;
          fx.vy += 0.25;
          ctx.save();
          ctx.globalAlpha = inv;
          ctx.fillStyle = fx.color;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, Math.max(1, fx.size * inv), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (fx.type === 'slash') {
          ctx.save();
          ctx.translate(fx.x, fx.y);
          ctx.scale(fx.dir, 1);
          ctx.globalAlpha = inv;
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(2, fx.thickness * inv);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-20, 0, fx.radius, -Math.PI * 0.42, Math.PI * 0.36);
          ctx.stroke();
          ctx.restore();
        } else if (fx.type === 'dashTrail') {
          const sweep = Math.min(1, fx.life / 6);
          const curX2 = fx.x1 + (fx.x2 - fx.x1) * sweep;
          const grad = ctx.createLinearGradient(fx.x1, fx.y, curX2, fx.y);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.65, fx.color);
          grad.addColorStop(1, '#ffffff');
          ctx.save();
          ctx.globalAlpha = inv * 0.85;
          ctx.fillStyle = grad;
          const minX = Math.min(fx.x1, curX2);
          const w = Math.max(8, Math.abs(curX2 - fx.x1));
          const h = fx.height * inv;
          ctx.fillRect(minX, fx.y - h / 2, w, h);
          ctx.restore();
        } else if (fx.type === 'superBeam') {
          const sweep = Math.min(1, fx.life / 8);
          const curX2 = fx.x1 + (fx.x2 - fx.x1) * sweep;
          const grad = ctx.createLinearGradient(fx.x1, fx.y, curX2, fx.y);
          grad.addColorStop(0, 'rgba(255,255,255,0.15)');
          grad.addColorStop(0.5, fx.color);
          grad.addColorStop(1, '#ffffff');
          ctx.save();
          ctx.globalAlpha = inv;
          const minX = Math.min(fx.x1, curX2);
          const w = Math.max(16, Math.abs(curX2 - fx.x1));
          const h = fx.height * (0.4 + 0.6 * inv);
          ctx.fillStyle = grad;
          ctx.fillRect(minX, fx.y - h / 2, w, h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(minX, fx.y - h * 0.18, w, h * 0.36);
          ctx.restore();
        } else if (fx.type === 'dmgText') {
          const rise = t * 55;
          const pop = t < 0.2 ? 0.7 + (t / 0.2) * 0.45 : 1.15 - t * 0.15;
          ctx.save();
          ctx.globalAlpha = t > 0.75 ? inv / 0.25 : 1;
          ctx.font = `900 ${Math.round(42 * fx.scale * pop)}px "Arial Black", Impact, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 9;
          ctx.strokeStyle = fx.stroke;
          ctx.strokeText(fx.text, fx.x, fx.y - rise);
          ctx.fillStyle = fx.color;
          ctx.fillText(fx.text, fx.x, fx.y - rise);
          ctx.restore();
        }

        next.push(fx);
      }

      effectsRef.current = next;
      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      className="pointer-events-none absolute inset-0 w-full h-full z-20"
    />
  );
});
