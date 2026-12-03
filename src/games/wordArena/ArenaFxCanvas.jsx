import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const SIDE_X = {
  left: 300,
  right: 980,
};

const FIGHTER_Y = 440;

export const ArenaFxCanvas = forwardRef(function ArenaFxCanvas(_, ref) {
  const canvasRef = useRef(null);
  const effectsRef = useRef([]);
  const rafRef = useRef(null);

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
