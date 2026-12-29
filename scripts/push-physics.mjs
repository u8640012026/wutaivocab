import {
  ANSWER_H,
  ANSWER_LEFT,
  ANSWER_RIGHT,
  ARC_DURATION_MS,
  ARENA_H,
  ELEPHANT_SPEED,
  PLAYER_R,
  RHINO_SPEED,
  SAFE_MARGIN_X,
  SAFE_MARGIN_Y,
  SNAP_COOLDOWN_MS,
  STAGE_W,
  SUBMIT_CHARGE_MS,
  WIND_GRACE_MS,
  WIND_IDLE_MS,
  WIND_MAX_SPEED,
  clamp,
  computeSlotLayout,
  estimateBlockSize,
  getArenaLayout,
  getSpawnPoints,
  getStampedeHalfH,
  getStampedeLaneY,
  isPointInSubmitZone,
  normalizeToken,
  shuffle,
  tokenWeight,
  tokenWeightSpeed,
} from '../src/features/teaching/push/pushRules.js';

const BASE_PLAYER_SPEED = 195;
const SUBSTEP_MAX_MS = 20;
const BLOCK_GAP = 4;
const LAND_GLIDE_SPEED = 155;

function getLayout(arena) {
  return arena?.layout || getArenaLayout(arena?.team || 'red');
}

function getSpawnBox(layout) {
  return {
    xMin: 470,
    xMax: 810,
    yMin: layout.spawnY - 40,
    yMax: layout.spawnY + 40,
  };
}

function clampBlockInSafeBounds(block) {
  const minX = SAFE_MARGIN_X + block.w / 2;
  const maxX = STAGE_W - SAFE_MARGIN_X - block.w / 2;
  // Use full arena outer safety margin so blocks can smoothly enter edge-anchored answer strips to snap!
  const minY = SAFE_MARGIN_Y + block.h / 2 - 8;
  const maxY = ARENA_H - SAFE_MARGIN_Y - block.h / 2 + 8;
  block.x = clamp(block.x, minX, maxX);
  block.y = clamp(block.y, minY, maxY);
}

function aabbOverlaps(ax, ay, aw, ah, bx, by, bw, bh, pad = 0) {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + pad &&
    Math.abs(ay - by) < (ah + bh) / 2 + pad
  );
}

function inForbiddenSpawnArea(x, y, w, h, layout) {
  // Answer strip exclusion
  if (y + h / 2 > layout.stripTop - 6 && y - h / 2 < layout.stripBottom + 6) return true;
  // Submit zone exclusion
  const sz = layout.submitZone;
  if (aabbOverlaps(x, y, w, h, sz.x + sz.w / 2, sz.y + sz.h / 2, sz.w, sz.h, 6)) return true;
  // Player spawn box exclusion
  const sp = getSpawnBox(layout);
  if (aabbOverlaps(x, y, w, h, (sp.xMin + sp.xMax) / 2, (sp.yMin + sp.yMax) / 2, sp.xMax - sp.xMin, sp.yMax - sp.yMin, 4)) {
    return true;
  }
  return false;
}

function isPlacementFree(x, y, w, h, placed, layout, ignoreId = null, pad = 8, players = []) {
  const minX = SAFE_MARGIN_X + w / 2;
  const maxX = STAGE_W - SAFE_MARGIN_X - w / 2;
  const minY = layout.fieldMinY + h / 2;
  const maxY = layout.fieldMaxY - h / 2;
  if (x < minX - 0.01 || x > maxX + 0.01 || y < minY - 0.01 || y > maxY + 0.01) return false;
  if (inForbiddenSpawnArea(x, y, w, h, layout)) return false;
  for (const other of placed) {
    if (other.id === ignoreId || other.arc) continue;
    if (aabbOverlaps(x, y, w, h, other.x, other.y, other.w, other.h, pad)) return false;
  }
  for (const p of players) {
    if (!p.online) continue;
    if (aabbOverlaps(x, y, w, h, p.x, p.y, p.r * 2, p.r * 2, 4)) return false;
  }
  return true;
}

function sampleOpenFieldPosition(w, h, layout, rng) {
  const minX = SAFE_MARGIN_X + w / 2;
  const maxX = STAGE_W - SAFE_MARGIN_X - w / 2;
  const minY = layout.fieldMinY + h / 2 + 8;
  const maxY = Math.max(minY, layout.fieldMaxY - h / 2 - 8);
  return {
    x: minX + rng() * Math.max(0, maxX - minX),
    y: minY + rng() * Math.max(0, maxY - minY),
  };
}

function findLandingSpot(w, h, blocks, layout, players = [], ignoreId = null, preferX = STAGE_W / 2, preferY = null) {
  const minX = SAFE_MARGIN_X + w / 2;
  const maxX = STAGE_W - SAFE_MARGIN_X - w / 2;
  const minY = layout.fieldMinY + h / 2 + 12;
  const maxY = Math.max(minY, layout.fieldMaxY - h / 2 - 12);
  const targetY = preferY !== null ? clamp(preferY, minY, maxY) : (minY + maxY) / 2;
  const center = clamp(preferX, minX, maxX);

  const yOffsets = [0, 34, -34, 68, -68, 102, -102];
  for (const pad of [8, 4, 1]) {
    for (const dy of yOffsets) {
      const y = clamp(targetY + dy * layout.ejectDirY, minY, maxY);
      for (let offset = 0; offset <= STAGE_W; offset += 24) {
        const candidates = offset === 0 ? [center] : [center - offset, center + offset];
        for (const cx of candidates) {
          const x = clamp(cx, minX, maxX);
          if (isPlacementFree(x, y, w, h, blocks, layout, ignoreId, pad, players)) {
            return { x: Math.round(x), y: Math.round(y) };
          }
        }
      }
    }
  }
  return { x: Math.round(center), y: Math.round(clamp(targetY, minY, maxY)) };
}

function keepBlockOutsideSubmitZone(block, layout) {
  if (!layout?.submitZone) return;
  const sz = layout.submitZone;
  const sx = sz.x + sz.w / 2;
  const sy = sz.y + sz.h / 2;
  const ox = (block.w + sz.w) / 2 + 4 - Math.abs(block.x - sx);
  const oy = (block.h + sz.h) / 2 + 4 - Math.abs(block.y - sy);
  if (ox <= 0 || oy <= 0) return;
  if (oy <= ox) {
    block.y = layout.ejectDirY > 0
      ? sz.y + sz.h + block.h / 2 + 4
      : sz.y - block.h / 2 - 4;
  } else {
    block.x = sz.x - block.w / 2 - 4;
  }
}

function resolveBlockOverlaps(blocks, layout = null) {
  for (let iter = 0; iter < 6; iter++) {
    for (const b of blocks) {
      if (b.snappedSlot === null && !b.locked && !b.arc) {
        clampBlockInSafeBounds(b, layout);
        keepBlockOutsideSubmitZone(b, layout);
      }
    }
    for (let i = 0; i < blocks.length; i++) {
      const a = blocks[i];
      if (a.arc) continue;
      for (let j = i + 1; j < blocks.length; j++) {
        const b = blocks[j];
        if (b.arc) continue;
        const aMovable = a.snappedSlot === null && !a.locked;
        const bMovable = b.snappedSlot === null && !b.locked;
        if (!aMovable && !bMovable) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const ox = (a.w + b.w) / 2 + BLOCK_GAP - Math.abs(dx);
        const oy = (a.h + b.h) / 2 + BLOCK_GAP - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;

        if (ox <= oy) {
          const sign = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
          if (aMovable && bMovable) {
            a.x -= sign * (ox / 2);
            b.x += sign * (ox / 2);
          } else if (aMovable) {
            a.x -= sign * ox;
          } else {
            b.x += sign * ox;
          }
        } else {
          const sign = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
          if (aMovable && bMovable) {
            a.y -= sign * (oy / 2);
            b.y += sign * (oy / 2);
          } else if (aMovable) {
            a.y -= sign * oy;
          } else {
            b.y += sign * oy;
          }
        }
      }
    }
    for (const b of blocks) {
      if (b.snappedSlot === null && !b.locked && !b.arc) {
        clampBlockInSafeBounds(b, layout);
      }
    }
  }
}

function resolvePlayersAgainstBlocks(players, blocks) {
  for (const p of players) {
    if (!p.online) continue;
    for (const b of blocks) {
      if (b.arc) continue; // Airborne blocks fly overhead cleanly without crushing players!
      const halfW = b.w / 2;
      const halfH = b.h / 2;
      const cx = clamp(p.x, b.x - halfW, b.x + halfW);
      const cy = clamp(p.y, b.y - halfH, b.y + halfH);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < p.r) {
        if (dist > 0.001) {
          const push = p.r - dist;
          p.x += (dx / dist) * push;
          p.y += (dy / dist) * push;
        } else {
          const penX = halfW + p.r - Math.abs(p.x - b.x);
          const penY = halfH + p.r - Math.abs(p.y - b.y);
          if (penX < penY) {
            p.x += (p.x < b.x ? -1 : 1) * penX;
          } else {
            p.y += (p.y < b.y ? -1 : 1) * penY;
          }
        }
        p.x = clamp(p.x, p.r + 4, STAGE_W - p.r - 4);
        p.y = clamp(p.y, p.r + 4, ARENA_H - p.r - 4);
      }
    }
  }
}

function normalizeQuestionTokens(question) {
  if (Array.isArray(question?.tokens) && question.tokens.length) {
    return question.tokens.map((t) => String(t ?? '').trim()).filter(Boolean);
  }
  return String(question?.en ?? '').trim().split(/\s+/).filter(Boolean);
}

export function createArenaState(question, biome = 'arctic', activePlayers = [], options = {}) {
  const {
    team = activePlayers[0]?.team === 'blue' ? 'blue' : 'red',
    effectsEnabled = true,
    distractorCount = 0,
    rng = Math.random,
  } = options;

  const cleanTeam = team === 'blue' ? 'blue' : 'red';
  const layout = getArenaLayout(cleanTeam);
  const cleanBiome = biome === 'savanna' ? 'savanna' : 'arctic';
  const tokens = normalizeQuestionTokens(question);
  const rawSlots = computeSlotLayout(tokens, cleanTeam);
  const slots = rawSlots.map((slot) => ({
    ...slot,
    blockId: null,
    locked: false,
  }));

  let blockScale = 1;
  for (let i = 0; i < tokens.length; i++) {
    const est = estimateBlockSize(tokens[i]);
    const slotW = slots[i]?.w ?? est.w;
    if (est.w > slotW - 2) {
      blockScale = Math.min(blockScale, Math.max(0.55, (slotW - 2) / est.w));
    }
  }

  const correctNorm = new Set(tokens.map(normalizeToken));
  const distractors = [];
  const seenDist = new Set();
  const maxDist = Math.max(0, Math.floor(Number(distractorCount) || 0));
  for (const raw of (question?.distractors || [])) {
    if (distractors.length >= maxDist) break;
    const text = String(raw ?? '').trim();
    const norm = normalizeToken(text);
    if (!text || correctNorm.has(norm) || seenDist.has(norm)) continue;
    seenDist.add(norm);
    distractors.push(text);
  }

  const items = shuffle([
    ...tokens.map((text) => ({ text, isDistractor: false })),
    ...distractors.map((text) => ({ text, isDistractor: true })),
  ], rng);

  const blocks = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const est = estimateBlockSize(item.text);
    const w = Math.max(36, Math.round(est.w * blockScale));
    const h = est.h;
    const id = `b${i + 1}`;

    let placedPos = null;
    for (let attempt = 0; attempt < 80; attempt++) {
      const cand = sampleOpenFieldPosition(w, h, layout, rng);
      if (isPlacementFree(cand.x, cand.y, w, h, blocks, layout, null, 14)) {
        placedPos = { x: Math.round(cand.x), y: Math.round(cand.y) };
        break;
      }
    }
    if (!placedPos) {
      placedPos = findLandingSpot(w, h, blocks, layout, [], null, STAGE_W * (0.15 + rng() * 0.7), (layout.fieldMinY + layout.fieldMaxY) / 2);
    }

    blocks.push({
      id,
      text: item.text,
      isDistractor: item.isDistractor,
      x: placedPos.x,
      y: placedPos.y,
      w,
      h,
      vx: 0,
      vy: 0,
      snappedSlot: null,
      locked: false,
      snapCooldownUntil: 0,
      launchedUntil: 0,
      lastTouchedAt: 0,
      pushedBy: 0,
      windActive: false,
      weight: tokenWeight(item.text),
      lastHitStampedeId: 0,
      arc: null,
    });
  }

  resolveBlockOverlaps(blocks, layout);

  const spawns = getSpawnPoints(activePlayers.length, cleanTeam);
  const players = activePlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    team: p.team || cleanTeam,
    x: spawns[idx]?.x ?? 640,
    y: spawns[idx]?.y ?? layout.spawnY,
    r: PLAYER_R,
    axisX: 0,
    axisY: 0,
    vx: 0,
    vy: 0,
    facing: cleanTeam === 'blue' ? 'down' : 'up',
    moving: false,
    pushing: false,
    stunUntil: 0,
    knockVx: 0,
    knockVy: 0,
    online: p.online !== false,
  }));

  return {
    team: cleanTeam,
    layout,
    biome: cleanBiome,
    effectsEnabled: Boolean(effectsEnabled),
    elapsedMs: 0,
    slots,
    blocks,
    players,
    solved: false,
    submitChargeMs: 0,
    stampede: null,
    lastJudged: null,
  };
}

function closestPointOnBlock(px, py, block) {
  const halfW = block.w / 2;
  const halfH = block.h / 2;
  return {
    cx: clamp(px, block.x - halfW, block.x + halfW),
    cy: clamp(py, block.y - halfH, block.y + halfH),
  };
}

function stepSubArena(arena, dtMs, stepNow, options) {
  const layout = getLayout(arena);
  const dt = dtMs / 1000;
  arena.elapsedMs += dtMs;

  if (arena.solved) {
    for (const p of arena.players) {
      p.vx = 0;
      p.vy = 0;
      p.moving = false;
      p.pushing = false;
    }
    for (const b of arena.blocks) {
      b.vx = 0;
      b.vy = 0;
      b.pushedBy = 0;
      b.windActive = false;
      b.arc = null;
    }
    arena.stampede = null;
    return;
  }

  // 0. Advance airborne parabolic arc blocks cleanly overhead (zero ground collision until landing)
  for (const b of arena.blocks) {
    if (!b.arc) continue;
    const { fromX, fromY, toX, toY, startAt, endAt, dirX, dirY } = b.arc;
    const dur = Math.max(1, endAt - startAt);
    const prog = clamp((stepNow - startAt) / dur, 0, 1);
    b.x = fromX + (toX - fromX) * prog;
    b.y = fromY + (toY - fromY) * prog;
    b.windActive = false;
    b.pushedBy = 0;
    if (prog >= 1) {
      b.x = toX;
      b.y = toY;
      b.arc = null;
      b.lastTouchedAt = stepNow;
      if (arena.biome === 'arctic' && arena.effectsEnabled) {
        // Ice block smoothly glides a short distance after landing!
        b.vx = dirX * LAND_GLIDE_SPEED;
        b.vy = dirY * LAND_GLIDE_SPEED;
      } else {
        b.vx = 0;
        b.vy = 0;
      }
    }
  }

  // 1. Player movement & stun knockback
  for (const p of arena.players) {
    p.pushing = false;
    if (!p.online) {
      p.vx = 0;
      p.vy = 0;
      p.moving = false;
      continue;
    }
    if (stepNow < p.stunUntil) {
      p.x += p.knockVx * dt;
      p.y += p.knockVy * dt;
      const decay = Math.exp(-5 * dt);
      p.knockVx *= decay;
      p.knockVy *= decay;
      p.vx = p.knockVx;
      p.vy = p.knockVy;
      p.moving = false;
    } else {
      const mag = Math.hypot(p.axisX, p.axisY);
      if (mag > 0.08) {
        const scale = mag > 1 ? 1 / mag : 1;
        const ax = p.axisX * scale;
        const ay = p.axisY * scale;
        p.vx = ax * BASE_PLAYER_SPEED;
        p.vy = ay * BASE_PLAYER_SPEED;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.moving = true;
        if (Math.abs(ax) >= Math.abs(ay)) {
          p.facing = ax >= 0 ? 'right' : 'left';
        } else {
          p.facing = ay >= 0 ? 'down' : 'up';
        }
      } else {
        p.vx = 0;
        p.vy = 0;
        p.moving = false;
      }
    }
    p.x = clamp(p.x, p.r + 4, STAGE_W - p.r - 4);
    p.y = clamp(p.y, p.r + 4, ARENA_H - p.r - 4);
  }

  // 2. Soft player-player separation (disabled when both inside SUBMIT_ZONE)
  for (let i = 0; i < arena.players.length; i++) {
    const a = arena.players[i];
    if (!a.online) continue;
    for (let j = i + 1; j < arena.players.length; j++) {
      const b = arena.players[j];
      if (!b.online) continue;
      if (isPointInSubmitZone(a.x, a.y, 4, arena.team) && isPointInSubmitZone(b.x, b.y, 4, arena.team)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = (minDist - dist) * 0.5;
        a.x = clamp(a.x - nx * overlap, a.r + 4, STAGE_W - a.r - 4);
        a.y = clamp(a.y - ny * overlap, a.r + 4, ARENA_H - a.r - 4);
        b.x = clamp(b.x + nx * overlap, b.r + 4, STAGE_W - b.r - 4);
        b.y = clamp(b.y + ny * overlap, b.r + 4, ARENA_H - b.r - 4);
      }
    }
  }

  // 3. Cooperative pushing: side-by-side (併推) + chain pushing up to 2 hops (串推)
  for (const b of arena.blocks) {
    b.pushedBy = 0;
    if (b.locked || b.snappedSlot !== null || b.arc || stepNow < b.launchedUntil) continue;

    const directPushers = [];
    for (const p of arena.players) {
      if (!p.online || stepNow < p.stunUntil || !p.moving) continue;
      const { cx, cy } = closestPointOnBlock(p.x, p.y, b);
      let nx = cx - p.x;
      let ny = cy - p.y;
      let dist = Math.hypot(nx, ny);
      if (dist > p.r + 8) continue;
      if (dist < 0.001) {
        nx = b.x - p.x;
        ny = b.y - p.y;
        dist = Math.hypot(nx, ny) || 1;
      }
      const pMag = Math.hypot(p.axisX, p.axisY) || 1;
      const jx = p.axisX / pMag;
      const jy = p.axisY / pMag;
      const dot = jx * (nx / dist) + jy * (ny / dist);
      if (dot > 0.35) {
        directPushers.push(p);
      }
    }

    if (!directPushers.length) continue;

    const pushers = new Set(directPushers);
    let frontier = [...directPushers];
    for (let hop = 0; hop < 2 && frontier.length > 0; hop++) {
      const nextFrontier = [];
      for (const front of frontier) {
        const fMag = Math.hypot(front.axisX, front.axisY) || 1;
        const fjx = front.axisX / fMag;
        const fjy = front.axisY / fMag;
        for (const cand of arena.players) {
          if (!cand.online || stepNow < cand.stunUntil || !cand.moving || pushers.has(cand)) continue;
          const dx = front.x - cand.x;
          const dy = front.y - cand.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 2 * PLAYER_R + 10) continue;
          const cMag = Math.hypot(cand.axisX, cand.axisY) || 1;
          const cjx = cand.axisX / cMag;
          const cjy = cand.axisY / cMag;
          const alignDot = cjx * fjx + cjy * fjy;
          const towardDot = dist > 0.001 ? (cjx * (dx / dist) + cjy * (dy / dist)) : 1;
          if (alignDot > 0.45 && towardDot > 0.3) {
            pushers.add(cand);
            nextFrontier.push(cand);
          }
        }
      }
      frontier = nextFrontier;
    }

    let sumX = 0;
    let sumY = 0;
    for (const p of pushers) {
      const mag = Math.hypot(p.axisX, p.axisY) || 1;
      const scale = Math.min(1, mag) / mag;
      sumX += p.axisX * scale;
      sumY += p.axisY * scale;
      p.pushing = true;
    }

    const sumMag = Math.hypot(sumX, sumY);
    b.pushedBy = pushers.size;
    b.lastTouchedAt = stepNow;
    b.windActive = false;

    if (sumMag < 0.2) {
      // Opposing pushes cancel cleanly
      b.vx = 0;
      b.vy = 0;
      continue;
    }

    const ux = sumX / sumMag;
    const uy = sumY / sumMag;
    let alignedCount = 0;
    for (const p of pushers) {
      const mag = Math.hypot(p.axisX, p.axisY) || 1;
      if ((p.axisX / mag) * ux + (p.axisY / mag) * uy > 0.25) {
        alignedCount++;
      }
    }
    const mult = alignedCount >= 3 ? 2.35 : alignedCount === 2 ? 1.72 : 1.0;
    const netFactor = clamp(sumMag / Math.max(1, alignedCount), 0, 1);
    const speed = tokenWeightSpeed(b.text, arena.biome, arena.effectsEnabled) * mult * netFactor;

    b.vx = ux * speed;
    b.vy = uy * speed;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Keep cooperative pushers smoothly moving with fast multi-pushed blocks
    if (speed > BASE_PLAYER_SPEED) {
      const extra = (speed - BASE_PLAYER_SPEED) * dt;
      for (const p of pushers) {
        const mag = Math.hypot(p.axisX, p.axisY) || 1;
        if ((p.axisX / mag) * ux + (p.axisY / mag) * uy > 0.25) {
          p.x = clamp(p.x + ux * extra, p.r + 4, STAGE_W - p.r - 4);
          p.y = clamp(p.y + uy * extra, p.r + 4, ARENA_H - p.r - 4);
        }
      }
    }
  }

  // 4. Unpushed block kinematics: launched bounce, arctic glide + wind, savanna crisp stop
  for (const b of arena.blocks) {
    if (b.arc) continue;
    if (b.locked || b.snappedSlot !== null) {
      b.vx = 0;
      b.vy = 0;
      b.windActive = false;
      continue;
    }
    if (stepNow < b.launchedUntil) {
      b.windActive = false;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const decay = Math.exp(-2.1 * dt);
      b.vx *= decay;
      b.vy *= decay;
      const minX = SAFE_MARGIN_X + b.w / 2;
      const maxX = STAGE_W - SAFE_MARGIN_X - b.w / 2;
      // Match clampBlockInSafeBounds so stampede-knocked blocks can physically enter edge-anchored answer strips and snap!
      const minY = SAFE_MARGIN_Y + b.h / 2 - 8;
      const maxY = ARENA_H - SAFE_MARGIN_Y - b.h / 2 + 8;
      if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * 0.72; }
      if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * 0.72; }
      if (b.y < minY) { b.y = minY; b.vy = Math.abs(b.vy) * 0.72; }
      if (b.y > maxY) { b.y = maxY; b.vy = -Math.abs(b.vy) * 0.72; }
      continue;
    }
    if (b.pushedBy > 0) continue;

    if (arena.biome === 'arctic' && arena.effectsEnabled) {
      const windReady = arena.elapsedMs >= WIND_GRACE_MS && (stepNow - b.lastTouchedAt) >= WIND_IDLE_MS;
      if (windReady) {
        b.windActive = true;
        b.vx = Math.max(-WIND_MAX_SPEED, b.vx - 220 * dt);
        b.vy *= Math.exp(-3.5 * dt);
      } else {
        b.windActive = false;
        const glideDecay = Math.exp(-1.55 * dt);
        b.vx *= glideDecay;
        b.vy *= glideDecay;
        if (Math.hypot(b.vx, b.vy) < 6) {
          b.vx = 0;
          b.vy = 0;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const minX = SAFE_MARGIN_X + b.w / 2;
      if (b.x <= minX && b.vx < 0) {
        b.x = minX;
        b.vx = 0;
      }
    } else {
      b.vx = 0;
      b.vy = 0;
      b.windActive = false;
    }
  }

  // 5. Savanna symmetrical stampede event
  const ev = options?.stampedeEvent || null;
  if (arena.biome === 'savanna' && arena.effectsEnabled && ev) {
    const laneOrRatio = typeof ev.yRatio === 'number' && Number.isFinite(ev.yRatio) ? ev.yRatio : ev.lane;
    const y = getStampedeLaneY(ev.animal, laneOrRatio, arena.team);
    const halfH = getStampedeHalfH(ev.animal);
    const speed = ev.animal === 'elephant' ? ELEPHANT_SPEED : RHINO_SPEED;
    const halfW = ev.animal === 'elephant' ? 48 : 38;
    const dir = ev.side === 'left' ? 1 : -1;

    if (stepNow >= ev.warningStart && stepNow < ev.chargeStart) {
      arena.stampede = {
        id: ev.id,
        animal: ev.animal,
        side: ev.side,
        lane: ev.lane,
        yRatio: typeof ev.yRatio === 'number' ? ev.yRatio : undefined,
        phase: 'warning',
        y,
        halfH,
        x: ev.side === 'left' ? 0 : STAGE_W,
        progress: clamp((stepNow - ev.warningStart) / Math.max(1, ev.chargeStart - ev.warningStart), 0, 1),
      };
    } else if (stepNow >= ev.chargeStart) {
      const chargeSec = (stepNow - ev.chargeStart) / 1000;
      const startX = ev.side === 'left' ? -halfW : STAGE_W + halfW;
      const x = startX + dir * speed * chargeSec;
      const offscreen = dir > 0 ? (x - halfW > STAGE_W + 24) : (x + halfW < -24);

      if (!offscreen) {
        arena.stampede = {
          id: ev.id,
          animal: ev.animal,
          side: ev.side,
          lane: ev.lane,
          yRatio: typeof ev.yRatio === 'number' ? ev.yRatio : undefined,
          phase: 'charging',
          y,
          halfH,
          x: Math.round(x * 10) / 10,
        };

        // Player hits (immune inside SUBMIT_ZONE)
        for (const p of arena.players) {
          if (!p.online || stepNow < p.stunUntil) continue;
          if (isPointInSubmitZone(p.x, p.y, 4, arena.team)) continue;
          const cx = clamp(p.x, x - halfW, x + halfW);
          const cy = clamp(p.y, y - halfH, y + halfH);
          if (Math.hypot(p.x - cx, p.y - cy) <= p.r) {
            p.stunUntil = stepNow + 800;
            const awayY = p.y < y ? -1 : 1;
            p.knockVx = dir * (ev.animal === 'rhino' ? 290 : 230);
            p.knockVy = awayY * 180;
          }
        }

        // Unsnapped block hits (immune if snapped, airborne, or inside SUBMIT_ZONE)
        for (const b of arena.blocks) {
          if (b.locked || b.snappedSlot !== null || b.arc) continue;
          if (isPointInSubmitZone(b.x, b.y, 0, arena.team)) continue;
          if (b.lastHitStampedeId === ev.id) continue;
          if (aabbOverlaps(b.x, b.y, b.w, b.h, x, y, halfW * 2, halfH * 2, 0)) {
            b.lastHitStampedeId = ev.id;
            b.launchedUntil = stepNow + 900;
            b.windActive = false;
            const awayY = b.y < y ? -1 : 1;
            if (ev.animal === 'rhino') {
              b.vx = dir * 700;
              b.vy = awayY * 260;
            } else {
              b.vx = dir * 350;
              b.vy = awayY * 290;
            }
          }
        }
      } else {
        arena.stampede = null;
      }
    } else {
      arena.stampede = null;
    }
  } else {
    arena.stampede = null;
  }

  // 6. Non-overlapping AABB block resolution & player-block solid resolution
  resolveBlockOverlaps(arena.blocks, layout);
  resolvePlayersAgainstBlocks(arena.players, arena.blocks);

  // 7. Magnetic Snap into empty slots in edge-anchored answer strip
  // Note: stampede-launched blocks DO snap immediately if knocked into an empty slot;
  // only player-ejected parabolic arc blocks (b.arc) and their snapCooldownUntil delay re-snap.
  for (const b of arena.blocks) {
    if (b.locked || b.snappedSlot !== null || b.arc) continue;
    if (stepNow < b.snapCooldownUntil) continue;
    if (Math.abs(b.y - layout.answerY) > ANSWER_H / 2 + 16) continue;
    if (b.x < ANSWER_LEFT - 16 || b.x > ANSWER_RIGHT + 16) continue;

    let bestSlot = null;
    let bestDist = Infinity;
    for (const slot of arena.slots) {
      if (slot.blockId !== null) continue;
      if (Math.abs(b.x - slot.cx) <= slot.w / 2 + 12 && Math.abs(b.y - slot.cy) <= ANSWER_H / 2 + 16) {
        const d = Math.hypot(b.x - slot.cx, b.y - slot.cy);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = slot;
        }
      }
    }
    if (bestSlot) {
      b.x = bestSlot.cx;
      b.y = bestSlot.cy;
      b.vx = 0;
      b.vy = 0;
      b.launchedUntil = 0;
      b.windActive = false;
      b.pushedBy = 0;
      b.snappedSlot = bestSlot.index;
      bestSlot.blockId = b.id;
    }
  }

  // 8. Submit 0.4s all-in charge
  const allSlotsFilled = arena.slots.length > 0 && arena.slots.every((s) => s.blockId !== null);
  const onlinePlayers = arena.players.filter((p) => p.online);
  const allInSubmit = onlinePlayers.length > 0 && onlinePlayers.every((p) => isPointInSubmitZone(p.x, p.y, 4, arena.team));

  if (allSlotsFilled && allInSubmit) {
    arena.submitChargeMs += dtMs;
    if (arena.submitChargeMs >= SUBMIT_CHARGE_MS) {
      if (options?.question) {
        judgeArena(arena, options.question, stepNow);
      } else {
        arena.submitChargeMs = SUBMIT_CHARGE_MS;
      }
    }
  } else {
    arena.submitChargeMs = 0;
  }
}

export function stepArena(arena, dtMs, now, options = {}) {
  const totalMs = Math.max(0, Number(dtMs) || 0);
  if (totalMs === 0) {
    stepSubArena(arena, 0, now, options);
    return;
  }
  const steps = Math.max(1, Math.ceil(totalMs / SUBSTEP_MAX_MS));
  const slice = totalMs / steps;
  const startNow = now - totalMs;
  for (let i = 1; i <= steps; i++) {
    stepSubArena(arena, slice, startNow + slice * i, options);
    if (arena.solved) break;
  }
}

function launchBlockArc(arena, block, now, extraCooldownMs = 0) {
  const layout = getLayout(arena);
  const preferY = layout.answerY + layout.ejectDirY * 116;
  const spot = findLandingSpot(
    block.w,
    block.h,
    arena.blocks,
    layout,
    arena.players,
    block.id,
    block.x,
    preferY,
  );
  const dx = spot.x - block.x;
  const dy = spot.y - block.y;
  const dist = Math.hypot(dx, dy) || 1;
  block.snappedSlot = null;
  block.snapCooldownUntil = now + Math.max(SNAP_COOLDOWN_MS, ARC_DURATION_MS + 420) + extraCooldownMs;
  block.lastTouchedAt = now;
  block.vx = 0;
  block.vy = 0;
  block.windActive = false;
  block.pushedBy = 0;
  block.arc = {
    fromX: block.x,
    fromY: block.y,
    toX: spot.x,
    toY: spot.y,
    startAt: now,
    endAt: now + ARC_DURATION_MS,
    dirX: dx / dist,
    dirY: dy / dist,
  };
}

export function ejectBlockForPlayer(arena, player, now) {
  if (!arena || !player || !player.online) return null;
  let nearest = null;
  let bestDist = Infinity;

  for (const b of arena.blocks) {
    if (b.snappedSlot === null || b.locked || b.arc) continue;
    const { cx, cy } = closestPointOnBlock(player.x, player.y, b);
    const edgeDist = Math.hypot(player.x - cx, player.y - cy);
    const centerDist = Math.hypot(player.x - b.x, player.y - b.y);
    const d = Math.min(edgeDist, centerDist);
    if (d <= 96 && d < bestDist) {
      bestDist = d;
      nearest = b;
    }
  }

  if (!nearest) return null;

  const slot = arena.slots[nearest.snappedSlot];
  if (slot && slot.blockId === nearest.id) {
    slot.blockId = null;
  }
  launchBlockArc(arena, nearest, now);
  arena.submitChargeMs = 0;
  return nearest;
}

function extractVariants(question) {
  const primary = normalizeQuestionTokens(question);
  const list = [primary];
  if (Array.isArray(question?.acceptedVariants)) {
    for (const v of question.acceptedVariants) {
      if (Array.isArray(v)) {
        const cleaned = v.map((t) => String(t ?? '').trim()).filter(Boolean);
        if (cleaned.length === primary.length) list.push(cleaned);
      } else if (typeof v === 'string') {
        const cleaned = v.trim().split(/\s+/).filter(Boolean);
        if (cleaned.length === primary.length) list.push(cleaned);
      }
    }
  }
  return list;
}

export function judgeArena(arena, question, now) {
  const variants = extractVariants(question);
  const placedBlocks = arena.slots.map((slot) =>
    slot.blockId ? arena.blocks.find((b) => b.id === slot.blockId) || null : null
  );
  const placedNorm = placedBlocks.map((b) => (b ? normalizeToken(b.text) : ''));

  // Find exact match or best partial match among primary + acceptedVariants
  let bestVariant = variants[0];
  let bestMatches = -1;
  let exactMatch = false;

  for (const variant of variants) {
    if (variant.length !== arena.slots.length) continue;
    let matches = 0;
    for (let i = 0; i < variant.length; i++) {
      if (placedNorm[i] && placedNorm[i] === normalizeToken(variant[i])) {
        matches++;
      }
    }
    if (matches === variant.length) {
      exactMatch = true;
      bestVariant = variant;
      break;
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      bestVariant = variant;
    }
  }

  if (exactMatch) {
    arena.solved = true;
    arena.submitChargeMs = SUBMIT_CHARGE_MS;
    for (let i = 0; i < arena.slots.length; i++) {
      arena.slots[i].locked = true;
      if (placedBlocks[i]) {
        placedBlocks[i].locked = true;
        placedBlocks[i].vx = 0;
        placedBlocks[i].vy = 0;
        placedBlocks[i].windActive = false;
      }
    }
    arena.lastJudged = { ok: true, wrongCount: 0, at: now };
    return arena.lastJudged;
  }

  let wrongCount = 0;
  const wrongBlocks = [];

  for (let i = 0; i < arena.slots.length; i++) {
    const slot = arena.slots[i];
    const block = placedBlocks[i];
    if (!block) {
      wrongCount++;
      continue;
    }
    if (normalizeToken(block.text) === normalizeToken(bestVariant[i])) {
      slot.locked = true;
      block.locked = true;
      block.vx = 0;
      block.vy = 0;
      block.windActive = false;
    } else {
      wrongCount++;
      slot.blockId = null;
      block.snappedSlot = null;
      block.snapCooldownUntil = now + 700;
      block.lastTouchedAt = now;
      block.vx = 0;
      block.vy = 0;
      block.windActive = false;
      wrongBlocks.push(block);
    }
  }

  // Launch each incorrect block in a clean parabolic arc into the open field
  for (let i = 0; i < wrongBlocks.length; i++) {
    launchBlockArc(arena, wrongBlocks[i], now, 100);
  }

  arena.submitChargeMs = 0;
  arena.lastJudged = { ok: false, wrongCount, at: now };
  return arena.lastJudged;
}
