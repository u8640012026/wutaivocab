export const STAGE_W = 1280;
export const STAGE_H = 720;
export const ARENA_H = 356;
export const DIVIDER_H = 8;

export const SAFE_MARGIN_X = 48;
export const SAFE_MARGIN_Y = 26;
export const PLAYER_R = 14;

export const ANSWER_H = 46;
export const ANSWER_LEFT = 74;
export const ANSWER_RIGHT = 1094;
export const ANSWER_W = ANSWER_RIGHT - ANSWER_LEFT;
export const BLOCK_H = 38;
export const ARC_DURATION_MS = 280;

const RED_LAYOUT = Object.freeze({
  team: 'red',
  answerY: 38,
  stripTop: 15,
  stripBottom: 61,
  submitZone: Object.freeze({ x: 1110, y: 10, w: 120, h: 64 }),
  fieldMinY: 74,
  fieldMaxY: 330,
  ejectDirY: 1,
  spawnY: 298,
  stampedeLanes: Object.freeze({ top: 124, mid: 196, bottom: 268 }),
});

const BLUE_LAYOUT = Object.freeze({
  team: 'blue',
  answerY: 318,
  stripTop: 295,
  stripBottom: 341,
  submitZone: Object.freeze({ x: 1110, y: 282, w: 120, h: 64 }),
  fieldMinY: 26,
  fieldMaxY: 282,
  ejectDirY: -1,
  spawnY: 58,
  stampedeLanes: Object.freeze({ top: 88, mid: 160, bottom: 232 }),
});

export function getArenaLayout(team = 'red') {
  return team === 'blue' ? BLUE_LAYOUT : RED_LAYOUT;
}

// Backwards-compatible defaults (Red top-anchored layout)
export const ANSWER_Y = RED_LAYOUT.answerY;
export const SUBMIT_ZONE = RED_LAYOUT.submitZone;

export const TEAMS = ['red', 'blue'];
export const BIOMES = ['arctic', 'savanna'];

export const TEAM_SLOT_PALETTE = Object.freeze({
  red: ['#dc2626', '#ea580c', '#9d174d'],
  blue: ['#2563eb', '#0891b2', '#4f46e5'],
});

export const TEAM_SLOT_NAMES = Object.freeze({
  red: [
    { zh: '正紅', en: 'Crimson' },
    { zh: '橘紅', en: 'Orange' },
    { zh: '紫紅', en: 'Berry' },
  ],
  blue: [
    { zh: '寶藍', en: 'Royal' },
    { zh: '青藍', en: 'Teal' },
    { zh: '靛藍', en: 'Indigo' },
  ],
});

export const WIND_GRACE_MS = 3000;
export const WIND_IDLE_MS = 2200;
export const WIND_MAX_SPEED = 135;
export const SNAP_COOLDOWN_MS = 600;
export const SUBMIT_CHARGE_MS = 400;
export const STAMPEDE_WARN_MS = 1500;
export const RHINO_SPEED = 620;
export const ELEPHANT_SPEED = 340;
export const RHINO_HALF_H = 26;
export const ELEPHANT_HALF_H = 38;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const target = Math.floor(rng() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function isDirectionalLetter(ch) {
  return /^[bdpqmwun]$/.test(String(ch ?? ''));
}

export function normalizeToken(s) {
  return String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function estimateBlockSize(text) {
  const cleaned = String(text ?? '').trim();
  const len = Math.max(1, cleaned.length);
  const w = clamp(Math.round(38 + len * 8.5), 48, 168);
  return { w, h: BLOCK_H };
}

export function computeSlotLayout(tokens, team = 'red') {
  const list = Array.isArray(tokens) ? tokens : [];
  if (!list.length) return [];

  const layout = getArenaLayout(team);
  const minSlotW = 54;
  let gap = 10;
  const rawWidths = list.map((token) => Math.max(minSlotW, estimateBlockSize(token).w + 8));
  const sumRaw = rawWidths.reduce((acc, w) => acc + w, 0);
  const totalRaw = sumRaw + gap * Math.max(0, list.length - 1);

  let widths = rawWidths;
  if (totalRaw > ANSWER_W) {
    gap = list.length > 1 ? Math.max(4, Math.floor(gap * (ANSWER_W / totalRaw))) : 0;
    const availW = Math.max(1, ANSWER_W - gap * Math.max(0, list.length - 1));
    const scale = availW / sumRaw;
    widths = rawWidths.map((w) => Math.max(30, w * scale));
    const scaledSum = widths.reduce((acc, w) => acc + w, 0);
    if (scaledSum > availW) {
      const fix = availW / scaledSum;
      widths = widths.map((w) => w * fix);
    }
  }

  const usedW = widths.reduce((acc, w) => acc + w, 0) + gap * Math.max(0, list.length - 1);
  let cursorX = ANSWER_LEFT + (ANSWER_W - usedW) / 2;
  const y = layout.answerY - ANSWER_H / 2;

  return widths.map((w, index) => {
    const roundedW = Math.round(w * 100) / 100;
    const x = Math.round(cursorX * 100) / 100;
    cursorX += w + gap;
    return {
      index,
      x,
      y,
      w: roundedW,
      h: ANSWER_H,
      cx: Math.round((x + roundedW / 2) * 100) / 100,
      cy: layout.answerY,
    };
  });
}

export function getSpawnPoints(count, team = 'red') {
  const layout = getArenaLayout(team);
  const sy = layout.spawnY;
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return [];
  if (n === 1) return [{ x: 640, y: sy }];
  if (n === 2) return [{ x: 590, y: sy }, { x: 690, y: sy }];
  if (n === 3) return [{ x: 560, y: sy }, { x: 640, y: sy }, { x: 720, y: sy }];
  const spacing = 64;
  const startX = 640 - ((n - 1) * spacing) / 2;
  return Array.from({ length: n }, (_, i) => ({
    x: clamp(Math.round(startX + i * spacing), SAFE_MARGIN_X + PLAYER_R, STAGE_W - SAFE_MARGIN_X - PLAYER_R),
    y: sy,
  }));
}

export function tokenWeightSpeed(text, biome = 'arctic', effectsEnabled = true) {
  const len = Math.max(1, String(text ?? '').trim().length);
  const base = !effectsEnabled ? 136 : biome === 'savanna' ? 136 : 158;
  const primaryPenalty = Math.min(0.54, (len - 1) * 0.052);
  const longTailPenalty = Math.min(0.08, Math.max(0, len - 12) * 0.008);
  return Math.round(base * (1 - primaryPenalty - longTailPenalty));
}

export function tokenWeight(text) {
  const len = Math.max(1, String(text ?? '').trim().length);
  return Math.round((1 + clamp((len - 1) * 0.2, 0, 2.4)) * 100) / 100;
}

export function isPointInSubmitZone(x, y, pad = 0, team = 'red') {
  const zone = getArenaLayout(team).submitZone;
  return (
    x >= zone.x - pad &&
    x <= zone.x + zone.w + pad &&
    y >= zone.y - pad &&
    y <= zone.y + zone.h + pad
  );
}

export function getStampedeHalfH(animal) {
  return animal === 'elephant' ? ELEPHANT_HALF_H : RHINO_HALF_H;
}

export function getStampedeLaneY(animal, laneOrRatio = 'mid', team = 'red') {
  const layout = getArenaLayout(team);
  const halfH = getStampedeHalfH(animal);
  const minY = layout.fieldMinY + halfH + 2;
  const maxY = layout.fieldMaxY - halfH - 2;
  if (typeof laneOrRatio === 'number' && Number.isFinite(laneOrRatio)) {
    const ratio = clamp(laneOrRatio, 0, 1);
    const rawY = layout.ejectDirY > 0
      ? minY + ratio * (maxY - minY)
      : maxY - ratio * (maxY - minY);
    return Math.round(clamp(rawY, minY, maxY) * 10) / 10;
  }
  const rawY = layout.stampedeLanes[laneOrRatio] ?? layout.stampedeLanes.mid;
  // Clamp strictly inside open field so neither rhino nor elephant ever overlaps answer strip or submit zone
  return clamp(rawY, minY, maxY);
}
