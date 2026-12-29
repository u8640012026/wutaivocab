import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ANSWER_H,
  ANSWER_LEFT,
  ANSWER_RIGHT,
  ARENA_H,
  DIVIDER_H,
  PLAYER_R,
  SAFE_MARGIN_X,
  SAFE_MARGIN_Y,
  STAGE_H,
  STAGE_W,
  SUBMIT_CHARGE_MS,
  TEAM_SLOT_PALETTE,
  getArenaLayout,
  isDirectionalLetter,
} from './pushRules';

const SPRITE_PATHS = {
  eskimo_red_0: '/assets/teaching/word-push/eskimo_red_0.webp',
  eskimo_red_1: '/assets/teaching/word-push/eskimo_red_1.webp',
  eskimo_red_2: '/assets/teaching/word-push/eskimo_red_2.webp',
  eskimo_blue_0: '/assets/teaching/word-push/eskimo_blue_0.webp',
  eskimo_blue_1: '/assets/teaching/word-push/eskimo_blue_1.webp',
  eskimo_blue_2: '/assets/teaching/word-push/eskimo_blue_2.webp',
  savanna_red_0: '/assets/teaching/word-push/savanna_red_0.webp',
  savanna_red_1: '/assets/teaching/word-push/savanna_red_1.webp',
  savanna_red_2: '/assets/teaching/word-push/savanna_red_2.webp',
  savanna_blue_0: '/assets/teaching/word-push/savanna_blue_0.webp',
  savanna_blue_1: '/assets/teaching/word-push/savanna_blue_1.webp',
  savanna_blue_2: '/assets/teaching/word-push/savanna_blue_2.webp',
  rhino_run: '/assets/teaching/word-push/rhino_run.webp',
  rhino_portrait: '/assets/teaching/word-push/rhino_portrait.webp',
  elephant_run: '/assets/teaching/word-push/elephant_run.webp',
  elephant_portrait: '/assets/teaching/word-push/elephant_portrait.webp',
  bg_arctic: '/assets/teaching/word-push/bg_arctic.webp',
  bg_savanna: '/assets/teaching/word-push/bg_savanna.webp',
  ice_short: '/assets/teaching/word-push/ice_short.webp',
  ice_med: '/assets/teaching/word-push/ice_med.webp',
  ice_long: '/assets/teaching/word-push/ice_long.webp',
  stone_short: '/assets/teaching/word-push/stone_short.webp',
  stone_med: '/assets/teaching/word-push/stone_med.webp',
  stone_long: '/assets/teaching/word-push/stone_long.webp',
};

const MID_PROMPT_RECT = { x: 260, y: 332, w: 760, h: 56 };

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function useSpriteLoader() {
  const imagesRef = useRef({});
  useEffect(() => {
    let active = true;
    Object.entries(SPRITE_PATHS).forEach(([key, src]) => {
      const img = new Image();
      img.onload = () => {
        if (active) imagesRef.current[key] = img;
      };
      img.onerror = () => {
        if (active) imagesRef.current[key] = null;
      };
      img.src = src;
    });
    return () => {
      active = false;
    };
  }, []);
  return imagesRef;
}

function drawTinySnowman(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // shadow
  ctx.fillStyle = 'rgba(14, 116, 144, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 6, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // head
  ctx.beginPath();
  ctx.arc(0, -10, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // scarf
  ctx.fillStyle = '#ef4444';
  drawRoundedRect(ctx, -9, -4, 18, 5, 2);
  ctx.fill();
  // carrot nose & eyes
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(8, -8);
  ctx.lineTo(0, -7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3.5, -12, 1.5, 0, Math.PI * 2);
  ctx.arc(3.5, -12, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCornerFlag(ctx, x, y, color, flipX = false) {
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -28);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1, -27);
  ctx.lineTo(22, -20);
  ctx.lineTo(1, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArcticBackdrop(ctx, team, effectsEnabled, t, bgImg) {
  if (bgImg) {
    ctx.save();
    if (team === 'blue') {
      ctx.translate(0, ARENA_H);
      ctx.scale(1, -1);
    }
    ctx.drawImage(bgImg, 0, 0, STAGE_W, ARENA_H);
    ctx.restore();
  } else {
    // Base icy gradient
    const grad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
    if (team === 'red') {
      grad.addColorStop(0, '#c8efff');
      grad.addColorStop(0.5, '#dff6ff');
      grad.addColorStop(1, '#bae6fd');
    } else {
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.5, '#e0f2fe');
      grad.addColorStop(1, '#b6e3ff');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, ARENA_H);

    // Subtle diagonal ice sheen streaks
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let i = -2; i < 12; i++) {
      const sx = i * 160 + ((t * 10) % 160);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 48, 0);
      ctx.lineTo(sx - 40, ARENA_H);
      ctx.lineTo(sx - 88, ARENA_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Sparkling diamond ice glints
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 151 + 90) % (STAGE_W - 180)) + 90;
      const gy = ((i * 73 + 50) % (ARENA_H - 100)) + 50;
      const tw = 0.35 + Math.abs(Math.sin(t * 2.4 + i * 1.3)) * 0.65;
      const r = 4 + (i % 3) * 2;
      ctx.fillStyle = `rgba(255, 255, 255, ${tw * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(gx, gy - r);
      ctx.lineTo(gx + r * 0.35, gy - r * 0.35);
      ctx.lineTo(gx + r, gy);
      ctx.lineTo(gx + r * 0.35, gy + r * 0.35);
      ctx.lineTo(gx, gy + r);
      ctx.lineTo(gx - r * 0.35, gy + r * 0.35);
      ctx.lineTo(gx - r, gy);
      ctx.lineTo(gx - r * 0.35, gy - r * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Fluffy curved snowdrift banks around outer perimeter (outside safe margin)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= STAGE_W; x += 90) {
      ctx.beginPath();
      ctx.arc(x + 25, 6, 36 + (x % 3) * 6, 0, Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 10, ARENA_H - 2, 34 + (x % 2) * 8, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    for (let y = 20; y <= ARENA_H - 20; y += 72) {
      ctx.beginPath();
      ctx.arc(4, y, 28, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(STAGE_W - 4, y + 18, 28, Math.PI / 2, Math.PI * 1.5);
      ctx.fill();
    }
    ctx.restore();

    // Cute miniature snowmen & team corner pennants (strictly outside SAFE_MARGIN)
    const flagColor = team === 'red' ? '#ef4444' : '#3b82f6';
    drawTinySnowman(ctx, 32, team === 'red' ? 92 : 254, 0.95);
    drawTinySnowman(ctx, STAGE_W - 34, team === 'red' ? 72 : 268, 0.85);
    drawCornerFlag(ctx, 42, 46, flagColor, false);
    drawCornerFlag(ctx, STAGE_W - 42, ARENA_H - 18, flagColor, true);

    // Anti-stuck dashed safety line
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    drawRoundedRect(
      ctx,
      SAFE_MARGIN_X,
      SAFE_MARGIN_Y,
      STAGE_W - SAFE_MARGIN_X * 2,
      ARENA_H - SAFE_MARGIN_Y * 2,
      18,
    );
    ctx.stroke();
    ctx.restore();
  }

  // Continuous Right -> Left Arctic Wind streaks when effects enabled
  if (effectsEnabled) {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const seed = i * 97.3;
      const speed = 220 + (i % 4) * 55;
      const x = STAGE_W - ((t * speed + seed * 12) % (STAGE_W + 240)) + 120;
      const y = 30 + ((seed * 19) % (ARENA_H - 60));
      const len = 54 + (i % 3) * 32;
      const alpha = 0.24 + (i % 3) * 0.1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha + 0.15})`;
      ctx.beginPath();
      ctx.arc(x - len - 8, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFernCluster(ctx, cx, cy, scale = 1, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const leaves = [-0.8, -0.3, 0.25, 0.85];
  leaves.forEach((ang, idx) => {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = idx % 2 === 0 ? '#4d9b2a' : '#3d821f';
    ctx.beginPath();
    ctx.ellipse(12, 0, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawSavannaBackdrop(ctx, team, bgImg) {
  if (bgImg) {
    ctx.save();
    if (team === 'blue') {
      ctx.translate(0, ARENA_H);
      ctx.scale(1, -1);
    }
    ctx.drawImage(bgImg, 0, 0, STAGE_W, ARENA_H);
    ctx.restore();
    return;
  }

  const layout = getArenaLayout(team);

  // Warm layered savanna grass base
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  grad.addColorStop(0, '#72b644');
  grad.addColorStop(0.5, '#8ec957');
  grad.addColorStop(1, '#68a63c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE_W, ARENA_H);

  // Soft sunlit meadow patches
  ctx.save();
  ctx.fillStyle = 'rgba(217, 249, 157, 0.22)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(120 + i * 160, i % 2 === 0 ? layout.stampedeLanes.top : layout.stampedeLanes.bottom, 95, 28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Tropical fern clusters & small pebbles along open field outer edges
  const fernY = team === 'red' ? 324 : 32;
  drawFernCluster(ctx, 135, fernY, 0.85, 0.1);
  drawFernCluster(ctx, 415, fernY, 0.72, 0.2);
  drawFernCluster(ctx, 880, fernY, 0.75, -0.2);
  drawFernCluster(ctx, 1140, fernY, 0.85, -0.35);

  ctx.fillStyle = 'rgba(120, 113, 108, 0.35)';
  for (let i = 0; i < 16; i++) {
    const px = ((i * 197 + 45) % (STAGE_W - 100)) + 50;
    const py = team === 'red' ? ARENA_H - 36 - (i % 3) * 5 : 34 + (i % 3) * 5;
    ctx.beginPath();
    ctx.ellipse(px, py, 5 + (i % 3), 3.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wooden rope fence ONLY along the divider-facing edge (left & right strictly OPEN!)
  const drawRopeFenceRow = (y) => {
    const posts = [];
    for (let x = 52; x <= STAGE_W - 52; x += 96) posts.push(x);

    ctx.save();
    for (let i = 0; i < posts.length - 1; i++) {
      const x1 = posts[i];
      const x2 = posts[i + 1];
      const midX = (x1 + x2) / 2;
      ctx.strokeStyle = '#6b4226';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x1, y + 6);
      ctx.quadraticCurveTo(midX, y + 12, x2, y + 6);
      ctx.stroke();

      ctx.strokeStyle = '#d6a468';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y + 5.5);
      ctx.quadraticCurveTo(midX, y + 11.5, x2, y + 5.5);
      ctx.stroke();
    }
    ctx.restore();

    for (const x of posts) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 16, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#a1622a';
      ctx.strokeStyle = '#4f2c0d';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x - 6, y - 3, 12, 18, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#c8874a';
      drawRoundedRect(ctx, x - 4, y - 1, 8, 4, 2);
      ctx.fill();
    }
  };
  drawRopeFenceRow(team === 'red' ? ARENA_H - 18 : 6);

  // Anti-stuck dashed safety line around open playground
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 250, 220, 0.36)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  drawRoundedRect(
    ctx,
    SAFE_MARGIN_X,
    layout.fieldMinY,
    STAGE_W - SAFE_MARGIN_X * 2,
    layout.fieldMaxY - layout.fieldMinY,
    16,
  );
  ctx.stroke();
  ctx.restore();
}

function drawRecessedAnswerStrip(ctx, biome, slots, layout, hasPaintedBg = false, unlockedHints = []) {
  if (!hasPaintedBg) {
    const stripX = ANSWER_LEFT - 12;
    const stripY = layout.answerY - ANSWER_H / 2 - 6;
    const stripW = ANSWER_RIGHT - ANSWER_LEFT + 24;
    const stripH = ANSWER_H + 12;

    ctx.save();
    drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 20);
    if (biome === 'arctic') {
      const g = ctx.createLinearGradient(0, stripY, 0, stripY + stripH);
      g.addColorStop(0, '#e58bb3');
      g.addColorStop(0.28, '#f9b8d4');
      g.addColorStop(1, '#ffd5e7');
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(0, stripY, 0, stripY + stripH);
      g.addColorStop(0, '#c8a956');
      g.addColorStop(0.28, '#f1dc8a');
      g.addColorStop(1, '#fff3bf');
      ctx.fillStyle = g;
    }
    ctx.fill();

    ctx.clip();
    ctx.strokeStyle = biome === 'arctic' ? 'rgba(131, 24, 67, 0.38)' : 'rgba(113, 63, 18, 0.36)';
    ctx.lineWidth = 8;
    drawRoundedRect(ctx, stripX + 1, stripY + 3, stripW - 2, stripH + 6, 18);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = biome === 'arctic' ? '#ffffff' : '#fef9c3';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 20);
    ctx.stroke();
  }

  // Individual recessed slot pockets
  for (const slot of slots || []) {
    const hintWord = !slot.blockId && !slot.locked ? String(unlockedHints?.[slot.index] || '') : '';
    drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    if (slot.locked) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.36)';
      ctx.strokeStyle = '#059669';
    } else if (hintWord) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.strokeStyle = biome === 'arctic' ? 'rgba(2, 132, 199, 0.72)' : 'rgba(21, 128, 61, 0.72)';
    } else {
      ctx.fillStyle = biome === 'arctic' ? 'rgba(157, 23, 77, 0.14)' : 'rgba(120, 53, 15, 0.16)';
      ctx.strokeStyle = biome === 'arctic' ? 'rgba(190, 24, 93, 0.42)' : 'rgba(120, 53, 15, 0.42)';
    }
    ctx.fill();
    ctx.lineWidth = hintWord ? 2.4 : 2;
    ctx.setLineDash(slot.locked ? [] : [5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (hintWord) {
      ctx.save();
      let fontSize = 18;
      ctx.font = `800 ${fontSize}px ui-sans-serif, system-ui, "Segoe UI", sans-serif`;
      let measured = ctx.measureText(hintWord).width;
      while (measured > slot.w - 10 && fontSize > 11) {
        fontSize -= 1;
        ctx.font = `800 ${fontSize}px ui-sans-serif, system-ui, "Segoe UI", sans-serif`;
        measured = ctx.measureText(hintWord).width;
      }
      ctx.fillStyle = biome === 'arctic' ? 'rgba(12, 35, 64, 0.44)' : 'rgba(41, 28, 20, 0.44)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hintWord, slot.cx, slot.cy + 1);
      ctx.restore();
    }
  }
}

function drawSubmitPad(ctx, arena, biome, layout, isZh, t, hasPaintedBg = false) {
  const { x, y, w, h } = layout.submitZone;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const totalSlots = (arena.slots || []).length;
  const filledSlots = (arena.slots || []).filter((s) => s.blockId).length;
  const allFilled = totalSlots > 0 && filledSlots >= totalSlots;
  const onlinePlayers = (arena.players || []).filter((p) => p.online !== false);
  const inZoneCount = onlinePlayers.filter(
    (p) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h,
  ).length;
  const chargeRatio = Math.min(1, (arena.submitChargeMs || 0) / SUBMIT_CHARGE_MS);

  ctx.save();
  if (allFilled || arena.solved || !hasPaintedBg) {
    if (allFilled) {
      const pulse = 0.55 + Math.sin(t * 7) * 0.25;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16 + pulse * 12;
    }
    drawRoundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = arena.solved
      ? 'rgba(16, 185, 129, 0.88)'
      : allFilled
        ? 'rgba(250, 204, 21, 0.86)'
        : biome === 'arctic'
          ? '#cbd5e1'
          : '#d6cbb0';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = allFilled ? '#fffbeb' : '#64748b';
    ctx.stroke();
  }

  if (chargeRatio > 0 && !arena.solved) {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = arena.solved ? '#ffffff' : allFilled ? '#451a03' : biome === 'arctic' ? '#0c2340' : '#291c14';
  ctx.font = '900 17px ui-sans-serif, system-ui, sans-serif';
  if (hasPaintedBg && !allFilled && !arena.solved) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 3.5;
    ctx.strokeText(isZh ? '送出' : 'SUBMIT', cx, cy - 9);
  }
  ctx.fillText(arena.solved ? (isZh ? '完成!' : 'DONE!') : (isZh ? '送出' : 'SUBMIT'), cx, cy - 9);

  ctx.font = '800 14px ui-sans-serif, system-ui, sans-serif';
  const denom = Math.max(1, onlinePlayers.length);
  const badge = arena.solved ? '★' : chargeRatio >= 0.9 ? `${inZoneCount}/${denom} GO!` : `${inZoneCount}/${denom}`;
  if (hasPaintedBg && !allFilled && !arena.solved) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 3;
    ctx.strokeText(badge, cx, cy + 13);
  }
  ctx.fillText(badge, cx, cy + 13);
  ctx.restore();
}

function drawStampedeLane(ctx, stampede, t) {
  if (!stampede || stampede.phase !== 'warning') return;
  const { side, y, halfH } = stampede;
  const pulse = 0.22 + Math.abs(Math.sin(t * 10)) * 0.34;
  ctx.save();
  ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
  ctx.fillRect(0, y - halfH, STAGE_W, halfH * 2);

  const dir = side === 'left' ? 1 : -1;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + Math.abs(Math.sin(t * 10)) * 0.35})`;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let cx = 60; cx < STAGE_W - 60; cx += 92) {
    const shift = ((t * 140 * dir) % 92);
    const px = cx + shift;
    ctx.beginPath();
    ctx.moveTo(px - 10 * dir, y - 12);
    ctx.lineTo(px + 9 * dir, y);
    ctx.lineTo(px - 10 * dir, y + 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStampedeForeground(ctx, stampede, imagesRef, t) {
  if (!stampede) return;
  const { animal, side, y, phase, x } = stampede;
  const isRhino = animal === 'rhino';
  const dir = side === 'left' ? 1 : -1;

  if (phase === 'warning') {
    // Comic pop-out portrait speech bubble drawn OVER blocks/players so "!" is always crisp!
    ctx.save();
    const bubbleX = side === 'left' ? 50 : STAGE_W - 50;
    const bubbleY = Math.max(46, Math.min(ARENA_H - 46, y));
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(bubbleX, bubbleY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bubbleX + dir * 32, bubbleY - 10);
    ctx.lineTo(bubbleX + dir * 50, bubbleY);
    ctx.lineTo(bubbleX + dir * 32, bubbleY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const portraitImg = imagesRef.current[isRhino ? 'rhino_portrait' : 'elephant_portrait'];
    if (portraitImg) {
      ctx.drawImage(portraitImg, bubbleX - 28, bubbleY - 28, 56, 56);
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isRhino ? 'RHINO' : 'ELEPH', bubbleX, bubbleY);
    }

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(bubbleX + dir * 24, bubbleY - 25, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', bubbleX + dir * 24, bubbleY - 24);
    ctx.restore();
  } else if (phase === 'charging') {
    const runImg = imagesRef.current[isRhino ? 'rhino_run' : 'elephant_run'];
    const drawW = isRhino ? 122 : 168;
    const drawH = isRhino ? 72 : 98;
    const frame = Math.floor(t * 10) % 2;

    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);

    ctx.fillStyle = 'rgba(229, 213, 173, 0.72)';
    for (let i = 0; i < 3; i++) {
      const dx = -drawW * 0.42 - i * 16 - ((t * 90) % 16);
      const dy = 10 + Math.sin(t * 14 + i) * 6;
      ctx.beginPath();
      ctx.arc(dx, dy, 8 + i * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (runImg) {
      const fw = runImg.width / 2;
      const fh = runImg.height;
      ctx.drawImage(runImg, frame * fw, 0, fw, fh, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#475569';
      drawRoundedRect(ctx, -drawW / 2, -drawH / 2, drawW, drawH, 16);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBlock(ctx, block, biome, direction, simElapsedMs, t, imagesRef) {
  const { x, y, w, h, text, locked, snappedSlot, windActive, pushedBy, arc } = block;
  const wobbleX = windActive ? Math.sin(t * 28) * 1.4 : 0;
  let lift = 0;
  let scale = 1;
  if (arc) {
    const dur = Math.max(1, arc.endAt - arc.startAt);
    const prog = Math.max(0, Math.min(1, (simElapsedMs - arc.startAt) / dur));
    lift = Math.sin(prog * Math.PI) * 34;
    scale = 1 + lift * 0.0045;
  }

  const lenKey = w <= 62 ? 'short' : w <= 104 ? 'med' : 'long';
  const blockTex = imagesRef?.current?.[`${biome === 'arctic' ? 'ice' : 'stone'}_${lenKey}`];

  ctx.save();
  // Ground shadow stays on floor even when airborne!
  ctx.fillStyle = arc ? 'rgba(15, 23, 42, 0.2)' : snappedSlot !== null ? 'rgba(15, 23, 42, 0.14)' : 'rgba(15, 23, 42, 0.28)';
  const shadowShrink = arc ? Math.max(0.68, 1 - lift * 0.007) : 1;
  ctx.beginPath();
  ctx.ellipse(x + wobbleX + 2, y + h / 2 - 2 + (snappedSlot !== null ? 2 : 5), (w / 2) * shadowShrink, 8 * shadowShrink, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x + wobbleX, y - lift);
  ctx.scale(scale, scale);
  const left = -w / 2;
  const top = -h / 2;

  if (blockTex) {
    ctx.drawImage(blockTex, left, top - 2, w, h + 5);
    if (locked) {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.36)';
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, left + 1, top - 1, w - 2, h + 2, 8);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const lipH = snappedSlot !== null ? 2.5 : 5;
    drawRoundedRect(ctx, left, top + lipH, w, h, 10);
    ctx.fillStyle = locked ? '#15803d' : biome === 'arctic' ? '#0369a1' : '#57534e';
    ctx.fill();

    if (locked) {
      const g = ctx.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, '#bbf7d0');
      g.addColorStop(1, '#4ade80');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#15803d';
    } else if (biome === 'arctic') {
      const g = ctx.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      g.addColorStop(0.52, 'rgba(186, 230, 253, 0.96)');
      g.addColorStop(1, 'rgba(125, 211, 252, 0.98)');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#0284c7';
    } else {
      const g = ctx.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, '#f7f2e4');
      g.addColorStop(0.55, '#e5dcc2');
      g.addColorStop(1, '#cec0a2');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#57534e';
    }

    drawRoundedRect(ctx, left, top, w, h, 10);
    ctx.fill();
    ctx.lineWidth = locked || pushedBy > 0 ? 3 : 2.2;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, left, top, w, h, 10);
    ctx.clip();
    if (biome === 'arctic' && !locked) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.moveTo(left + 6, top);
      ctx.lineTo(left + 20, top);
      ctx.lineTo(left + 8, top + h);
      ctx.lineTo(left - 6, top + h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      drawRoundedRect(ctx, left + 4, top + 2.5, w - 8, 7, 4);
      ctx.fill();
    } else if (biome === 'savanna' && !locked) {
      ctx.strokeStyle = 'rgba(87, 83, 78, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(left + 10, top + 1);
      ctx.lineTo(left + 13, top + 6);
      ctx.lineTo(left + 11, top + 9);
      ctx.moveTo(left + w - 12, top + h - 1);
      ctx.lineTo(left + w - 15, top + h - 7);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      drawRoundedRect(ctx, left + 5, top + 2.5, w - 10, 6, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  let fontSize = 20;
  ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, "Segoe UI", sans-serif`;
  let measured = ctx.measureText(text).width;
  while (measured > w - 12 && fontSize > 13) {
    fontSize -= 1;
    ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, "Segoe UI", sans-serif`;
    measured = ctx.measureText(text).width;
  }
  ctx.fillStyle = locked ? '#052e16' : biome === 'arctic' ? '#0c2340' : '#1c1917';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);

  if (direction && text.length === 1 && isDirectionalLetter(text)) {
    ctx.strokeStyle = biome === 'arctic' ? '#0c2340' : '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 11);
    ctx.lineTo(7, 11);
    ctx.stroke();
  }

  if (pushedBy >= 2) {
    ctx.fillStyle = '#f59e0b';
    drawRoundedRect(ctx, w / 2 - 24, top - 12, 26, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#451a03';
    ctx.font = '900 10px sans-serif';
    ctx.fillText(`×${pushedBy}`, w / 2 - 11, top - 4.5);
  }
  ctx.restore();
}

function drawPlayer(ctx, player, biome, slotIndex, imagesRef, simElapsedMs, t) {
  const { x, y, team, name, facing, moving, pushing, stunUntil } = player;
  const safeSlot = Math.max(0, Math.min(2, slotIndex | 0));
  const palette = TEAM_SLOT_PALETTE[team === 'blue' ? 'blue' : 'red'];
  const accentColor = palette[safeSlot] || palette[0];
  const stunned = Boolean(stunUntil && simElapsedMs < stunUntil);
  const spriteKey = biome === 'arctic'
    ? `eskimo_${team === 'blue' ? 'blue' : 'red'}_${safeSlot}`
    : `savanna_${team === 'blue' ? 'blue' : 'red'}_${safeSlot}`;
  const sheet = imagesRef.current[spriteKey];

  ctx.save();
  ctx.translate(x, y);

  // Personal team-slot glow ring under feet
  ctx.fillStyle = `${accentColor}44`;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 12, PLAYER_R + 3, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (stunned) {
    ctx.rotate(Math.sin(t * 24) * 0.45);
  }

  if (sheet) {
    // 3x3 sprite grid: row 0=front/down, 1=back/up, 2=right (mirror for left)
    // col 0=idle, 1=walk, 2=push
    let row = 0;
    let flipX = false;
    if (facing === 'up') row = 1;
    else if (facing === 'right') row = 2;
    else if (facing === 'left') {
      row = 2;
      flipX = true;
    }

    let col = 0;
    if (pushing) col = 2;
    else if (moving) col = Math.floor(t * 7) % 2 === 0 ? 1 : 0;

    const fw = sheet.width / 3;
    const fh = sheet.height / 3;
    const drawSize = 44;
    const bob = moving || pushing ? Math.abs(Math.sin(t * 10)) * -2.5 : 0;

    ctx.save();
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(sheet, col * fw, row * fh, fw, fh, -drawSize / 2, -drawSize + 14 + bob, drawSize, drawSize);
    ctx.restore();
  } else {
    ctx.save();
    ctx.scale(0.76, 0.76);
    drawInterimSavannaKid(ctx, accentColor, facing, moving, pushing, t);
    ctx.restore();
  }

  // Sweat drop effect when pushing heavy blocks
  if (pushing) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    const sy = -24 + ((t * 24) % 6);
    ctx.arc(12, sy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Compact nickname pill above head matched to personal color
  const label = String(name || '').slice(0, 7);
  if (label) {
    ctx.font = '800 10px ui-sans-serif, system-ui, sans-serif';
    const lw = ctx.measureText(label).width + 8;
    ctx.fillStyle = accentColor;
    drawRoundedRect(ctx, -lw / 2, -41, lw, 13, 6.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -34.5);
  }
  ctx.restore();
}

function drawInterimSavannaKid(ctx, accentColor, facing, moving, pushing, t) {
  const bob = moving || pushing ? Math.abs(Math.sin(t * 10)) * -3 : 0;
  const step = moving ? Math.sin(t * 12) * 5 : 0;
  const flipX = facing === 'left';
  ctx.save();
  if (flipX) ctx.scale(-1, 1);
  ctx.translate(0, bob);

  // Boots / animated legs
  ctx.strokeStyle = '#3b2314';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#78350f';
  drawRoundedRect(ctx, -10, 4 + step * 0.4, 8, 9, 3);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 2, 4 - step * 0.4, 8, 9, 3);
  ctx.fill();
  ctx.stroke();

  // Small backpack visible on back or side
  if (facing === 'up') {
    ctx.fillStyle = '#92400e';
    drawRoundedRect(ctx, -10, -14, 20, 16, 5);
    ctx.fill();
    ctx.stroke();
  } else if (facing === 'right' || facing === 'left') {
    ctx.fillStyle = '#92400e';
    drawRoundedRect(ctx, -16, -13, 10, 15, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Khaki explorer tunic body
  ctx.fillStyle = '#d6be8a';
  ctx.strokeStyle = '#3b2314';
  drawRoundedRect(ctx, -12, -16, 24, 21, 7);
  ctx.fill();
  ctx.stroke();

  // Personal-color scarf wrapping neck
  ctx.fillStyle = accentColor;
  drawRoundedRect(ctx, -12, -18, 24, 6, 3);
  ctx.fill();
  ctx.stroke();
  // Scarf tail
  ctx.beginPath();
  ctx.moveTo(facing === 'right' || facing === 'left' ? -8 : 6, -15);
  ctx.lineTo(facing === 'right' || facing === 'left' ? -18 : 13, -7 + Math.sin(t * 9) * 2);
  ctx.lineTo(facing === 'right' || facing === 'left' ? -14 : 9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Arms (outstretched when pushing!)
  ctx.fillStyle = '#a06a43';
  if (pushing) {
    const reach = facing === 'up' ? -24 : 18;
    ctx.beginPath();
    ctx.arc(facing === 'right' || facing === 'left' ? 17 : -13, facing === 'up' ? reach : -8, 5, 0, Math.PI * 2);
    ctx.arc(facing === 'right' || facing === 'left' ? 17 : 13, facing === 'up' ? reach : -8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-14, -7 - step * 0.3, 4.2, 0, Math.PI * 2);
    ctx.arc(14, -7 + step * 0.3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#a06a43';
  ctx.beginPath();
  ctx.arc(0, -29, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curly dark hair cap
  ctx.fillStyle = '#291c14';
  if (facing === 'up') {
    ctx.beginPath();
    ctx.arc(0, -30, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -33, 14, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute eyes & smile
    ctx.fillStyle = '#1c1917';
    if (facing === 'down') {
      ctx.beginPath();
      ctx.arc(-5, -28, 2, 0, Math.PI * 2);
      ctx.arc(5, -28, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -24, 3.2, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(7, -28, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Personal-color headband
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = '#3b2314';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -14.5, -38, 29, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function PushCanvas({ state, isZh = true }) {
  const canvasRef = useRef(null);
  const imagesRef = useSpriteLoader();
  const stateRef = useRef(state);
  const [promptDimmed, setPromptDimmed] = useState(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Compute smart transparency for mid-line floating prompt bar
  const midOverlap = useMemo(() => {
    if (!state?.arenas) return false;
    const redOffset = 0;
    const blueOffset = ARENA_H + DIVIDER_H;
    for (const [team, offset] of [['red', redOffset], ['blue', blueOffset]]) {
      const arena = state.arenas[team];
      if (!arena) continue;
      for (const b of arena.blocks || []) {
        const rect = { x: b.x - b.w / 2, y: offset + b.y - b.h / 2, w: b.w, h: b.h };
        if (rectsOverlap(rect, MID_PROMPT_RECT)) return true;
      }
      for (const p of arena.players || []) {
        const rect = { x: p.x - 24, y: offset + p.y - 36, w: 48, h: 52 };
        if (rectsOverlap(rect, MID_PROMPT_RECT)) return true;
      }
    }
    return false;
  }, [state]);

  useEffect(() => {
    setPromptDimmed(midOverlap);
  }, [midOverlap]);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      const snap = stateRef.current;
      if (canvas && snap?.arenas) {
        const ctx = canvas.getContext('2d');
        const t = performance.now() / 1000;
        const biome = snap.biome || 'arctic';
        const effectsEnabled = snap.effectsEnabled !== false;
        const direction = Boolean(snap.prompt?.direction);

        ctx.clearRect(0, 0, STAGE_W, STAGE_H);

        // Render Red (top strip, open field below) and Blue (bottom strip, open field above)
        const drawTeamArena = (team, yOffset) => {
          const arena = snap.arenas[team];
          if (!arena) return;
          const layout = getArenaLayout(team);
          const simElapsedMs = arena.elapsedMs ?? 0;

          ctx.save();
          ctx.translate(0, yOffset);
          ctx.beginPath();
          ctx.rect(0, 0, STAGE_W, ARENA_H);
          ctx.clip();

          // Slight camera shake on Savanna stampede charge
          if (arena.stampede?.phase === 'charging' && effectsEnabled) {
            ctx.translate((Math.sin(t * 50) * 2), (Math.cos(t * 60) * 2));
          }

          const paintedBg = biome === 'arctic' ? imagesRef.current.bg_arctic : imagesRef.current.bg_savanna;
          if (biome === 'arctic') {
            drawArcticBackdrop(ctx, team, effectsEnabled, t, paintedBg);
          } else {
            drawSavannaBackdrop(ctx, team, paintedBg);
          }

          // Edge-anchored sunken answer strip (with translucent bench-squad consensus hints)
          drawRecessedAnswerStrip(ctx, biome, arena.slots, layout, Boolean(paintedBg), arena.unlockedHints || []);

          // Submit safety zone at right end
          drawSubmitPad(ctx, arena, biome, layout, isZh, t, Boolean(paintedBg));

          // Savanna red pulsing warning lane UNDER ground blocks/players
          if (arena.stampede?.phase === 'warning' && effectsEnabled) {
            drawStampedeLane(ctx, arena.stampede, t);
          }

          // Ground blocks (snapped first, then free blocks)
          const groundBlocks = (arena.blocks || [])
            .filter((b) => !b.arc)
            .sort((a, b) => Number(a.snappedSlot === null) - Number(b.snappedSlot === null));
          for (const block of groundBlocks) {
            drawBlock(ctx, block, biome, direction, simElapsedMs, t, imagesRef);
          }

          // Players depth-sorted by y (preserve stable slotIndex from arena.players order!)
          const slotById = new Map((arena.players || []).map((p, idx) => [p.id, idx % 3]));
          const sortedPlayers = [...(arena.players || [])].sort((a, b) => a.y - b.y);
          for (const player of sortedPlayers) {
            drawPlayer(ctx, player, biome, slotById.get(player.id) ?? 0, imagesRef, simElapsedMs, t);
          }

          // Airborne parabolic arc blocks fly cleanly OVER players!
          const airBlocks = (arena.blocks || []).filter((b) => b.arc);
          for (const block of airBlocks) {
            drawBlock(ctx, block, biome, direction, simElapsedMs, t, imagesRef);
          }

          // Charging animal & comic warning bubble render cleanly ABOVE blocks/players!
          if (arena.stampede && effectsEnabled) {
            drawStampedeForeground(ctx, arena.stampede, imagesRef, t);
          }

          // Team mini tag neatly beside the answer strip
          ctx.fillStyle = team === 'red' ? '#dc2626' : '#2563eb';
          drawRoundedRect(ctx, 10, layout.answerY - 12, 54, 24, 12);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(team === 'red' ? (isZh ? '紅隊' : 'RED') : (isZh ? '藍隊' : 'BLUE'), 37, layout.answerY);

          ctx.restore();
        };

        drawTeamArena('red', 0);
        drawTeamArena('blue', ARENA_H + DIVIDER_H);

        // Textured middle divider (icy frost trim vs warm wood beam)
        if (biome === 'arctic') {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(0, ARENA_H, STAGE_W, DIVIDER_H);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.fillRect(0, ARENA_H + 1, STAGE_W, 3);
          for (let ix = 28; ix < STAGE_W; ix += 78) {
            ctx.beginPath();
            ctx.moveTo(ix, ARENA_H + DIVIDER_H);
            ctx.lineTo(ix + 10, ARENA_H + DIVIDER_H);
            ctx.lineTo(ix + 5, ARENA_H + DIVIDER_H + 7);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#5c3317';
          ctx.fillRect(0, ARENA_H, STAGE_W, DIVIDER_H);
          ctx.fillStyle = '#a1622a';
          ctx.fillRect(0, ARENA_H + 1, STAGE_W, 4);
          ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
          ctx.fillRect(0, ARENA_H + 2, STAGE_W, 1.5);
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [imagesRef, isZh]);

  const promptText = state?.prompt?.zh || state?.prompt?.hint || '';

  return (
    <div className="wp-stage-frame">
      <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="wp-canvas" />
      {promptText && (
        <div
          className={`wp-mid-prompt ${promptDimmed ? 'wp-mid-dimmed' : ''}`}
          aria-live="polite"
        >
          {promptText}
        </div>
      )}
    </div>
  );
}
