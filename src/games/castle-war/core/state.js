import {
  CASTLE_TYPE_KEYS,
  GROUND_Y,
  LEFT_CASTLE_X,
  REF_SCREEN_W,
  getCastleGeometry,
} from './castleConfig.js';
import { createRng } from './rng.js';
import { clampAngle, computeInitialVelocity, GRAV } from './physics.js';

export const MAX_ARCHERS = 30;
export const SHIELD_DURATION_SEC = 10;
export const SHIELD_MAX_POINTS = 30;
export const OVERTIME_START_SEC = 60;

function buildCastleSide(side, typeId, xStart, name, groundY = GROUND_Y) {
  const geo = getCastleGeometry(typeId, xStart, groundY);
  const { cfg, bodyTop, width, bodyH } = geo;

  const blocks = [];
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      blocks.push({
        id: `${side}-b-${r}-${c}`,
        col: c,
        row: r,
        x: xStart + c * cfg.blockW,
        y: bodyTop + r * cfg.blockH,
        w: cfg.blockW,
        h: cfg.blockH,
        hp: cfg.blockHp,
        maxHp: cfg.blockHp,
      });
    }
  }

  const covers = cfg.archerSlots.map((slot, idx) => {
    const sx = side === 'red'
      ? xStart + slot.rx * width
      : xStart + (1 - slot.rx) * width;
    const sy = slot.ryTop
      ? bodyTop - 10
      : bodyTop + (slot.ryRatio ?? 0.5) * bodyH;
    return {
      id: `${side}-cov-${idx}`,
      slotId: slot.id,
      kind: slot.coverKind,
      x: sx,
      y: sy,
      w: 22,
      h: 18,
      hp: slot.coverHp,
      maxHp: slot.coverHp,
    };
  });

  const archers = cfg.archerSlots.map((slot, idx) => {
    const sx = side === 'red'
      ? xStart + slot.rx * width
      : xStart + (1 - slot.rx) * width;
    const sy = slot.ryTop
      ? bodyTop
      : bodyTop + (slot.ryRatio ?? 0.5) * bodyH + 8;
    return {
      id: `${side}-arc-${idx}`,
      slotId: slot.id,
      x: sx,
      y: sy,
      alive: true,
      bobPhase: idx * 0.7,
    };
  });

  const maxHp = blocks.reduce((s, b) => s + b.maxHp, 0);

  return {
    side,
    name,
    typeId,
    geo,
    blocks,
    covers,
    archers,
    maxHp,
    hp: maxHp,
    shieldPoints: 0,
    shieldUntil: 0,
    fortifyLevel: 0,
    streak: 0,
    pendingBuff: {
      extraArrows: 0,
      arrowKind: 'normal', // 'normal' | 'fire' | 'bomb'
      tailwind: false,
      kamikaze: false,
      dudCount: 0,
    },
  };
}

function buildMountain(midX, tier2 = false) {
  // Wide triangular mountain pyramid (never a narrow vertical stone tower)
  const cols = 9;
  const rows = tier2 ? 8 : 6;
  const bw = 26;
  const bh = 24;
  const startX = midX - (cols * bw) / 2;
  const blocks = [];
  for (let r = 0; r < rows; r++) {
    // Taper inward toward the peak (r = 0 is top, r = rows - 1 is base)
    const inset = Math.floor(((rows - 1 - r) / rows) * 3.6);
    for (let c = inset; c < cols - inset; c++) {
      blocks.push({
        id: `m-${r}-${c}`,
        col: c,
        row: r,
        x: startX + c * bw,
        y: GROUND_Y - (rows - r) * bh,
        w: bw,
        h: bh,
        hp: 2,
        maxHp: 2,
      });
    }
  }
  const topY = GROUND_Y - rows * bh;
  return {
    active: true,
    x: startX,
    width: cols * bw,
    topY,
    rows,
    cols,
    bw,
    bh,
    blocks,
  };
}

export function createMatchState({
  seed = Date.now(),
  redName = '雲豹小勇士',
  blueName = '山豬將軍',
  isNight = false,
} = {}) {
  const rng = createRng(seed);
  const redType = rng.pick(CASTLE_TYPE_KEYS);
  let blueType = rng.pick(CASTLE_TYPE_KEYS);
  if (rng.next() < 0.75 && blueType === redType) {
    const idx = CASTLE_TYPE_KEYS.indexOf(redType);
    blueType = CASTLE_TYPE_KEYS[(idx + rng.int(1, 2)) % CASTLE_TYPE_KEYS.length];
  }
  const distFactor = rng.range(1.5, 2.5);
  const gap = Math.round(distFactor * REF_SCREEN_W);

  // Independent elevation offsets (-52..+28) so castles sit at varied heights
  const redGroundY = GROUND_Y + Math.round(rng.range(-52, 28));
  const blueGroundY = GROUND_Y + Math.round(rng.range(-52, 28));

  const redGeoPreview = getCastleGeometry(redType, LEFT_CASTLE_X, redGroundY);
  const blueX = LEFT_CASTLE_X + redGeoPreview.width + gap;
  const red = buildCastleSide('red', redType, LEFT_CASTLE_X, redName, redGroundY);
  const blue = buildCastleSide('blue', blueType, blueX, blueName, blueGroundY);

  // Elevation fairness compensation: lower castle bottom 2 rows +1 HP, higher castle covers -1 HP
  const elevDiff = red.geo.groundY - blue.geo.groundY;
  if (Math.abs(elevDiff) >= 36) {
    const lower = elevDiff > 0 ? red : blue;
    const higher = elevDiff > 0 ? blue : red;
    for (const blk of lower.blocks) {
      if (blk.row >= lower.geo.cfg.rows - 2) {
        blk.hp += 1;
        blk.maxHp += 1;
      }
    }
    recalcCastleHp(lower);
    for (const cov of higher.covers) {
      cov.maxHp = Math.max(1, cov.maxHp - 1);
      cov.hp = Math.min(cov.hp, cov.maxHp);
    }
  }

  const worldWidth = blue.geo.x + blue.geo.width + 90;
  const midX = (red.geo.x + red.geo.width + blue.geo.x) / 2;
  const hasMountain = rng.next() < 0.30;
  const mountain = hasMountain ? buildMountain(midX, rng.next() < 0.5) : null;

  const startAngle = Math.round(rng.range(12, 30));

  return {
    seed,
    isNight,
    elapsedSec: 0,
    overtime: false,
    overtimeMult: 1,
    worldWidth,
    midX,
    distFactor,
    red,
    blue,
    mountain,
    aimAngle: startAngle,
    arrows: [],
    particles: [],
    popups: [],
    // Camera state
    camera: {
      x: 0,
      targetX: 0,
      mode: 'intro', // 'intro' | 'home' | 'follow' | 'impact' | 'winner'
      holdUntil: 1.4,
      incomingWarning: false,
    },
    // Single-event director (weather OR crow, never overlapping)
    eventDirector: {
      weather: 'none', // 'none' | 'rain' | 'fog'
      weatherUntil: 0,
      nextCheckSec: 8,
      volleyCount: 0,
      crow: {
        active: hasMountain, // If mountain exists, crow starts in nest
        inNest: hasMountain,
        x: hasMountain ? midX : -60,
        y: hasMountain ? mountain.topY - 12 : 130,
        vx: 95,
        vy: 0,
        state: hasMountain ? 'nesting' : 'idle', // 'idle' | 'nesting' | 'flying' | 'hit' | 'roasted' | 'awake'
        hitTimer: 0,
      },
    },
    winner: null, // 'red' | 'blue' | null
    winReason: null,
    stats: {
      redCorrect: 0,
      redWrong: 0,
      redShots: 0,
      blueShots: 0,
    },
  };
}

export function applyBonusToSide(sideState, bonusId, nowSec, rng) {
  if (!sideState || !bonusId) return;
  const b = sideState.pendingBuff;

  switch (bonusId) {
    case 'archers+1':
    case 'archers+2':
    case 'archers+5':
    case 'archers+10': {
      const add = Number(bonusId.split('+')[1]) || 1;
      const aliveCount = sideState.archers.filter((a) => a.alive).length;
      let toAdd = Math.min(add, MAX_ARCHERS - aliveCount);
      // First revive dead slots
      for (const arc of sideState.archers) {
        if (toAdd <= 0) break;
        if (!arc.alive) {
          arc.alive = true;
          toAdd--;
        }
      }
      // If all slots alive and still < 30, spawn extra archers perched on alive slots
      while (toAdd > 0 && sideState.archers.length < MAX_ARCHERS) {
        const baseSlot = rng.pick(sideState.geo.cfg.archerSlots);
        const sx = sideState.side === 'red'
          ? sideState.geo.x + baseSlot.rx * sideState.geo.width + rng.range(-10, 10)
          : sideState.geo.x + (1 - baseSlot.rx) * sideState.geo.width + rng.range(-10, 10);
        const sy = baseSlot.ryTop
          ? sideState.geo.bodyTop
          : sideState.geo.bodyTop + (baseSlot.ryRatio ?? 0.5) * sideState.geo.bodyH + 8;
        sideState.archers.push({
          id: `${sideState.side}-arc-${sideState.archers.length}-${Math.floor(nowSec * 10)}`,
          slotId: baseSlot.id,
          x: sx,
          y: sy,
          alive: true,
          bobPhase: rng.range(0, 6.28),
        });
        toAdd--;
      }
      break;
    }
    case 'arrows+10':
      b.extraArrows += 10;
      break;
    case 'arrowsX10':
      b.extraArrows += 16;
      break;
    case 'fireArrow':
      b.arrowKind = 'fire';
      break;
    case 'bombArrow':
      b.arrowKind = 'bomb';
      break;
    case 'shield':
      sideState.shieldPoints = SHIELD_MAX_POINTS;
      sideState.shieldUntil = nowSec + SHIELD_DURATION_SEC;
      break;
    case 'fortifyRepair': {
      for (const blk of sideState.blocks) {
        if (blk.hp > 0 && blk.hp < blk.maxHp) blk.hp = blk.maxHp;
      }
      for (const cov of sideState.covers) {
        if (cov.hp <= 0) cov.hp = Math.ceil(cov.maxHp * 0.6);
      }
      recalcCastleHp(sideState);
      break;
    }
    case 'fortifyThicken': {
      sideState.fortifyLevel = Math.min(3, sideState.fortifyLevel + 1);
      for (const blk of sideState.blocks) {
        if (blk.hp > 0 && blk.hp < blk.maxHp) {
          blk.hp = Math.min(blk.maxHp, blk.hp + 1);
        }
      }
      for (const cov of sideState.covers) {
        cov.hp = Math.min(cov.maxHp, cov.hp + 2);
      }
      recalcCastleHp(sideState);
      break;
    }
    case 'fortifyFull': {
      sideState.fortifyLevel = 3;
      for (const blk of sideState.blocks) {
        if (blk.hp > 0) blk.hp = blk.maxHp;
      }
      for (const cov of sideState.covers) {
        cov.hp = cov.maxHp;
      }
      recalcCastleHp(sideState);
      break;
    }
    case 'tailwind':
      b.tailwind = true;
      break;
    case 'kamikaze':
      b.kamikaze = true;
      break;
    case 'arrows-5':
      b.dudCount = 5;
      break;
    default:
      break;
  }
}

export function recalcCastleHp(sideState) {
  let hp = 0;
  let maxHp = 0;
  for (const b of sideState.blocks) {
    maxHp += b.maxHp;
    if (b.hp > 0) hp += b.hp;
  }
  sideState.hp = hp;
  sideState.maxHp = Math.max(1, maxHp);
}

/**
 * Spawn a volley of arrows from `side` at `angleDeg`.
 */
export function spawnVolley(state, side, angleDeg, rng) {
  const shooter = state[side];
  const aliveArchers = shooter.archers.filter((a) => a.alive);
  if (aliveArchers.length === 0) return 0;

  const buff = shooter.pendingBuff;
  const isRaining = state.eventDirector.weather === 'rain';
  const effectiveKind = isRaining && (buff.arrowKind === 'fire' || buff.arrowKind === 'bomb')
    ? 'normal'
    : buff.arrowKind;

  const totalArrows = Math.max(3, aliveArchers.length + buff.extraArrows);
  const duds = Math.min(totalArrows - 2, buff.dudCount || 0);

  for (let i = 0; i < totalArrows; i++) {
    const arc = aliveArchers[i % aliveArchers.length];
    const spreadDeg = clampAngle(angleDeg + rng.gaussian() * 2.5);
    const { vx, vy, ax } = computeInitialVelocity(side, spreadDeg, buff.tailwind);
    const dir = side === 'red' ? 1 : -1;
    const isDud = i < duds;

    state.arrows.push({
      id: `${side}-arr-${Math.floor(state.elapsedSec * 100)}-${i}`,
      from: side,
      x: arc.x + dir * 14,
      y: arc.y - 14,
      vx: isDud ? vx * 0.45 : vx,
      vy: isDud ? vy * 0.45 : vy,
      ax: isDud ? 0 : ax,
      kind: isDud ? 'normal' : effectiveKind,
      extinguished: isRaining && (buff.arrowKind === 'fire' || buff.arrowKind === 'bomb'),
      kamikaze: buff.kamikaze && !isDud,
      dud: isDud,
      delay: (i % 6) * 0.045,
      age: 0,
      alive: true,
      trail: [],
    });
  }

  // Clear one-round buffs
  shooter.pendingBuff = {
    extraArrows: 0,
    arrowKind: 'normal',
    tailwind: false,
    kamikaze: false,
    dudCount: 0,
  };

  if (side === 'red') {
    state.stats.redShots += 1;
    state.camera.mode = 'follow';
    state.camera.holdUntil = state.elapsedSec + 1.1;
  } else {
    state.stats.blueShots += 1;
    state.camera.incomingWarning = true;
    if (state.elapsedSec >= state.camera.holdUntil) {
      state.camera.mode = 'home';
      state.camera.holdUntil = state.elapsedSec + 1.1;
    }
  }

  // Single-event director: maybe trigger crow if weather is clear
  const ed = state.eventDirector;
  ed.volleyCount += 1;
  if (
    ed.weather === 'none' &&
    !state.isNight &&
    !state.mountain &&
    ed.volleyCount % 3 === 0 &&
    ed.crow.state === 'idle'
  ) {
    ed.crow = {
      active: true,
      inNest: false,
      x: state.midX - 240,
      y: 120 + rng.range(-25, 30),
      vx: 115,
      vy: 0,
      state: 'flying',
      hitTimer: 0,
    };
  }

  return totalArrows;
}

function addParticles(state, x, y, color, count = 8, speed = 120) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const spd = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 40,
      color,
      life: 0.5 + Math.random() * 0.35,
      maxLife: 0.85,
      size: 2.5 + Math.random() * 2.5,
    });
  }
}

function addPopup(state, x, y, text, color = '#fbbf24') {
  state.popups.push({
    x,
    y,
    text,
    color,
    life: 1.0,
  });
}

function collapseMountainUnsupported(mountain) {
  if (!mountain || !mountain.active) return;
  // Drop any block that has no block below it and isn't on bottom row
  let moved = true;
  while (moved) {
    moved = false;
    for (const blk of mountain.blocks) {
      if (blk.hp <= 0) continue;
      if (blk.y + blk.h >= GROUND_Y - 1) continue;
      const hasSupport = mountain.blocks.some(
        (other) => other.hp > 0 && other.col === blk.col && Math.abs(other.y - (blk.y + blk.h)) < 2
      );
      if (!hasSupport) {
        blk.y += blk.h;
        blk.row += 1;
        moved = true;
      }
    }
  }
  const remaining = mountain.blocks.filter((b) => b.hp > 0);
  if (remaining.length === 0) {
    mountain.active = false;
  } else {
    mountain.topY = Math.min(...remaining.map((b) => b.y));
  }
}

function collapseCastleUnsupported(sideState) {
  const { geo, blocks, archers, covers } = sideState;
  const bottomLimit = geo.bodyBottom;
  const bh = geo.cfg.blockH;
  const bw = geo.cfg.blockW;

  // Drop each surviving block in every column down onto the lowest available row
  for (let c = 0; c < geo.cfg.cols; c++) {
    const colSurviving = blocks
      .filter((b) => b.col === c && b.hp > 0)
      .sort((a, b) => b.row - a.row); // bottom-most first
    for (let i = 0; i < colSurviving.length; i++) {
      const newRow = geo.cfg.rows - 1 - i;
      colSurviving[i].row = newRow;
      colSurviving[i].y = bottomLimit - (i + 1) * bh;
    }
  }

  // Update archers & covers so nothing floats in mid-air
  for (let i = 0; i < archers.length; i++) {
    const arc = archers[i];
    if (!arc.alive) continue;
    const colIdx = Math.max(0, Math.min(geo.cfg.cols - 1, Math.floor((arc.x - geo.x) / bw)));
    const colBlocks = blocks.filter((b) => b.col === colIdx && b.hp > 0);
    if (colBlocks.length === 0) {
      arc.alive = false;
      continue;
    }
    const highestY = Math.min(...colBlocks.map((b) => b.y));
    if (arc.y < highestY) {
      arc.y = highestY;
    }
    const cov = covers[i];
    if (cov && cov.hp > 0 && cov.y < highestY - 12) {
      cov.y = highestY - 10;
    }
  }
}

/**
 * Advance simulation by dt seconds. Returns sound events triggered this tick.
 */
export function stepMatch(state, dt, rng) {
  const events = [];
  if (state.winner) {
    // Still animate particles/popups during victory celebration
    updateParticlesAndPopups(state, dt);
    return events;
  }

  state.elapsedSec += dt;
  if (state.elapsedSec >= OVERTIME_START_SEC) {
    state.overtime = true;
    state.overtimeMult = 1 + (state.elapsedSec - OVERTIME_START_SEC) * 0.45;
  }

  // Shield expiry
  for (const s of ['red', 'blue']) {
    const side = state[s];
    if (side.shieldPoints > 0 && state.elapsedSec >= side.shieldUntil) {
      side.shieldPoints = 0;
    }
  }

  // Single-event director (weather: rain or fog, never simultaneous with crow)
  const ed = state.eventDirector;
  if (ed.weather !== 'none' && state.elapsedSec >= ed.weatherUntil) {
    if (ed.weather === 'rain') events.push('rainStop');
    ed.weather = 'none';
  }
  if (state.elapsedSec >= ed.nextCheckSec) {
    ed.nextCheckSec = state.elapsedSec + 14;
    if (ed.weather === 'none' && ed.crow.state !== 'flying' && rng.next() < 0.42) {
      ed.weather = rng.next() < 0.5 ? 'rain' : 'fog';
      ed.weatherUntil = state.elapsedSec + rng.range(10, 14);
      if (ed.weather === 'rain') events.push('rainStart');
    }
  }

  // Update crow
  const crow = ed.crow;
  if (crow.active) {
    if (crow.state === 'flying') {
      crow.x += crow.vx * dt;
      crow.y += Math.sin(state.elapsedSec * 6) * 18 * dt;
      if (crow.x > state.midX + 340) {
        crow.active = false;
        crow.state = 'idle';
      }
    } else if (crow.state === 'hit' || crow.state === 'roasted') {
      crow.hitTimer -= dt;
      crow.y += 90 * dt;
      if (crow.hitTimer <= 0 || crow.y > GROUND_Y) {
        crow.active = false;
        crow.state = 'idle';
      }
    } else if (crow.state === 'awake') {
      crow.hitTimer -= dt;
      if (crow.hitTimer <= 0) {
        crow.state = 'nesting';
      }
    }
  }

  // Update arrows
  let hasRedArrowFlying = false;
  let hasBlueArrowFlying = false;
  let leadRedArrowX = null;

  for (const arr of state.arrows) {
    if (!arr.alive) continue;
    if (arr.delay > 0) {
      arr.delay -= dt;
      continue;
    }

    arr.age += dt;
    if (arr.from === 'red') {
      hasRedArrowFlying = true;
      if (leadRedArrowX === null || arr.x > leadRedArrowX) leadRedArrowX = arr.x;
    } else {
      hasBlueArrowFlying = true;
    }

    // Kamikaze golden wind homing
    if (arr.kamikaze && arr.age > 0.25) {
      const targetSide = arr.from === 'red' ? state.blue : state.red;
      const tx = targetSide.geo.centerX;
      const ty = targetSide.geo.centerY;
      const dx = tx - arr.x;
      const dy = ty - arr.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 980;
      arr.vx += ((dx / dist) * speed - arr.vx) * Math.min(1, dt * 6.5);
      arr.vy += ((dy / dist) * speed - arr.vy) * Math.min(1, dt * 6.5);
    } else {
      arr.vx += arr.ax * dt;
      arr.vy += GRAV * dt;
    }

    arr.x += arr.vx * dt;
    arr.y += arr.vy * dt;
    arr.trail.push({ x: arr.x, y: arr.y });
    if (arr.trail.length > 7) arr.trail.shift();

    // Check crow hit / wake
    if (crow.active && (crow.state === 'flying' || crow.state === 'nesting')) {
      const distCrow = Math.hypot(arr.x - crow.x, arr.y - crow.y);
      if (crow.inNest && distCrow < 55 && state.isNight) {
        crow.state = 'awake';
        crow.hitTimer = 1.6;
        events.push(arr.kind === 'bomb' ? 'featherBoom' : 'crowSquawk');
      } else if (!crow.inNest && distCrow < 22) {
        crow.state = arr.kind === 'fire' || arr.kind === 'bomb' ? 'roasted' : 'hit';
        crow.hitTimer = 1.3;
        events.push(arr.kind === 'bomb' ? 'featherBoom' : 'crowSquawk');
        addParticles(
          state,
          crow.x,
          crow.y,
          arr.kind === 'bomb' ? '#f97316' : '#1e293b',
          arr.kind === 'bomb' ? 18 : 10,
          140
        );
        arr.alive = false;
        continue;
      }
    }

    // Check central mountain collision (unless kamikaze!)
    if (!arr.kamikaze && state.mountain && state.mountain.active) {
      const m = state.mountain;
      const hitBlk = m.blocks.find(
        (b) => b.hp > 0 && arr.x >= b.x && arr.x <= b.x + b.w && arr.y >= b.y && arr.y <= b.y + b.h
      );
      if (hitBlk) {
        if (arr.kind === 'bomb') {
          for (const b of m.blocks) {
            if (b.hp > 0 && Math.hypot(b.x + b.w / 2 - arr.x, b.y + b.h / 2 - arr.y) <= 58) {
              b.hp = 0;
            }
          }
          addParticles(state, arr.x, arr.y, '#f97316', 18, 180);
          events.push('explosion');
        } else if (arr.kind === 'fire') {
          // Fire arrow burns a hole & extinguishes into normal
          hitBlk.hp = 0;
          arr.kind = 'normal';
          arr.extinguished = true;
          addParticles(state, arr.x, arr.y, '#fb923c', 10, 110);
          events.push('stoneHit');
        } else {
          hitBlk.hp -= 1;
          addParticles(state, arr.x, arr.y, '#94a3b8', 6, 90);
          events.push('stoneHit');
        }
        collapseMountainUnsupported(m);
        arr.alive = false;
        continue;
      }
    }

    // Check target castle (and own castle if shot ~80 deg straight up!)
    const targetCandidates = arr.age > 0.55 ? ['red', 'blue'] : [arr.from === 'red' ? 'blue' : 'red'];
    let hitHandled = false;

    for (const tSideName of targetCandidates) {
      const target = state[tSideName];
      const { geo } = target;

      // Moat catches low arrows on squat castle
      if (geo.cfg.pedestalType === 'moat') {
        const moatX = tSideName === 'blue' ? geo.x - geo.cfg.moatWidth : geo.x + geo.width;
        if (arr.x >= moatX && arr.x <= moatX + geo.cfg.moatWidth && arr.y >= geo.groundY - 6) {
          addParticles(state, arr.x, geo.groundY - 4, '#38bdf8', 8, 95);
          events.push('splash');
          arr.alive = false;
          hitHandled = true;
          break;
        }
      }

      // Rock / terrace pedestal blocks low arrows
      if (geo.baseH > 0 && arr.x >= geo.x && arr.x <= geo.x + geo.width && arr.y >= geo.bodyBottom && arr.y <= geo.groundY) {
        addParticles(state, arr.x, arr.y, '#94a3b8', 6, 80);
        events.push('stoneHit');
        arr.alive = false;
        hitHandled = true;
        break;
      }

      // Shield dome check
      if (target.shieldPoints > 0 && tSideName !== arr.from) {
        const distCenter = Math.hypot(arr.x - geo.centerX, arr.y - geo.centerY);
        const shieldR = Math.max(geo.width, geo.bodyH) * 0.65;
        if (distCenter <= shieldR) {
          const cost = arr.kind === 'bomb' ? 6 : arr.kind === 'fire' ? 2 : 1;
          target.shieldPoints = Math.max(0, target.shieldPoints - cost);
          addParticles(state, arr.x, arr.y, '#38bdf8', 8, 100);
          events.push('shieldBlock');
          arr.alive = false;
          hitHandled = true;
          break;
        }
      }

      // Cover & Archer check
      const hitCover = target.covers.find(
        (c) => c.hp > 0 && Math.abs(arr.x - c.x) <= 14 && Math.abs(arr.y - c.y) <= 14
      );
      if (hitCover) {
        const dmg = Math.ceil((arr.kind === 'bomb' ? 4 : arr.kind === 'fire' ? 2 : 1) * state.overtimeMult);
        hitCover.hp = Math.max(0, hitCover.hp - dmg);
        addParticles(state, arr.x, arr.y, '#cbd5e1', 7, 100);
        events.push('coverHit');
        arr.alive = false;
        hitHandled = true;
        break;
      }

      const hitArcher = target.archers.find(
        (a) => a.alive && Math.abs(arr.x - a.x) <= 12 && Math.abs(arr.y - (a.y - 10)) <= 16
      );
      if (hitArcher) {
        hitArcher.alive = false;
        addParticles(state, hitArcher.x, hitArcher.y - 10, '#fde047', 10, 120);
        events.push('archerDown');
        arr.alive = false;
        hitHandled = true;
        break;
      }

      // Block check
      const hitBlock = target.blocks.find(
        (b) => b.hp > 0 && arr.x >= b.x && arr.x <= b.x + b.w && arr.y >= b.y && arr.y <= b.y + b.h
      );
      if (hitBlock) {
        const baseDmg = arr.kind === 'bomb' ? 3 : arr.kind === 'fire' ? 2 : 1;
        const dmg = Math.max(1, Math.round(baseDmg * state.overtimeMult));

        if (arr.kind === 'bomb') {
          let totalBlast = 0;
          for (const b of target.blocks) {
            if (b.hp > 0 && Math.hypot(b.x + b.w / 2 - arr.x, b.y + b.h / 2 - arr.y) <= 56) {
              const dealt = Math.min(b.hp, dmg);
              b.hp -= dealt;
              totalBlast += dealt;
            }
          }
          addParticles(state, arr.x, arr.y, '#f97316', 20, 190);
          addPopup(state, arr.x, arr.y - 14, `-${totalBlast}`, '#f97316');
          events.push('explosion');
        } else {
          const dealt = Math.min(hitBlock.hp, dmg);
          hitBlock.hp -= dealt;
          addParticles(state, arr.x, arr.y, arr.kind === 'fire' ? '#fb923c' : '#cbd5e1', 8, 100);
          addPopup(state, arr.x, arr.y - 12, `-${dealt}`, arr.kind === 'fire' ? '#fb923c' : '#f8fafc');
          events.push('stoneHit');
        }

        collapseCastleUnsupported(target);
        recalcCastleHp(target);
        arr.alive = false;
        hitHandled = true;
        break;
      }
    }

    if (hitHandled) continue;

    // Ground / out of bounds
    if (arr.y >= GROUND_Y || arr.x < -80 || arr.x > state.worldWidth + 80) {
      if (arr.y >= GROUND_Y) {
        addParticles(state, arr.x, GROUND_Y - 2, '#65a30d', 4, 65);
      }
      arr.alive = false;
    }
  }

  // Cleanup dead arrows
  if (state.arrows.length > 40) {
    state.arrows = state.arrows.filter((a) => a.alive);
  }

  // Camera logic
  state.camera.incomingWarning = hasBlueArrowFlying;
  if (hasBlueArrowFlying && state.elapsedSec >= state.camera.holdUntil) {
    state.camera.mode = 'home';
  } else if (hasRedArrowFlying && leadRedArrowX !== null) {
    state.camera.mode = 'follow';
    state.camera.targetX = Math.max(0, leadRedArrowX - REF_SCREEN_W * 0.45);
  } else if (state.elapsedSec >= state.camera.holdUntil) {
    state.camera.mode = 'home';
    state.camera.targetX = 0;
  }

  if (state.camera.mode === 'intro') {
    const t = Math.min(1, state.elapsedSec / 1.4);
    const maxCam = Math.max(0, state.worldWidth - REF_SCREEN_W);
    state.camera.targetX = Math.sin(t * Math.PI) * maxCam * 0.85;
  }

  // Check win/loss (only castle destruction ends the game)
  if (state.blue.hp <= 0) {
    state.winner = 'red';
    state.winReason = 'castleDestroyed';
    state.camera.mode = 'winner';
    addParticles(state, state.red.geo.centerX, state.red.geo.bodyTop - 40, '#fbbf24', 28, 200);
    addParticles(state, state.red.geo.centerX - 40, state.red.geo.bodyTop - 60, '#ef4444', 24, 180);
    addParticles(state, state.red.geo.centerX + 40, state.red.geo.bodyTop - 50, '#38bdf8', 24, 180);
    events.push('victory');
  } else if (state.red.hp <= 0) {
    state.winner = 'blue';
    state.winReason = 'castleDestroyed';
    state.camera.mode = 'winner';
    events.push('defeat');
  }

  updateParticlesAndPopups(state, dt);
  return events;
}

function updateParticlesAndPopups(state, dt) {
  for (const p of state.particles) {
    p.vy += 320 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  for (const pop of state.popups) {
    pop.y -= 28 * dt;
    pop.life -= dt;
  }
  state.popups = state.popups.filter((pop) => pop.life > 0);
}
