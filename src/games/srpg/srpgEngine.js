import {
  getDirectionBetween,
  getRelativeAttackArc,
  inBounds,
  manhattan,
  tileKey
} from './isoMath.js';
import { SRPG_STAGES, SRPG_UNIT_TEMPLATES } from './srpgRoster.js';

export const COMBO_ATK_THRESHOLD = 3;
export const COMBO_ATK_BONUS = 20;
export const QUIZ_CORRECT_COINS = 10;
export const QUIZ_STREAK_BONUS_COINS = 5;

function cloneUnits(units) {
  return units.map((u) => ({ ...u }));
}

function makeUnit(spawn, index) {
  const chosenId =
    Array.isArray(spawn.templatePool) && spawn.templatePool.length > 0
      ? spawn.templatePool[Math.floor(Math.random() * spawn.templatePool.length)]
      : spawn.templateId;
  const tpl = SRPG_UNIT_TEMPLATES[chosenId];
  if (!tpl) throw new Error(`Unknown SRPG unit template: ${chosenId}`);
  const isBoss = Boolean(spawn.isBoss);
  const hpMult = isBoss ? 1.35 : 1.0;
  const atkMult = isBoss ? 1.15 : 1.0;
  const maxHp = spawn.hpOverride ? spawn.hpOverride : Math.round(tpl.maxHp * hpMult);
  const atk = Math.round(tpl.atk * atkMult);
  return {
    uid: spawn.uid,
    templateId: chosenId,
    team: spawn.team,
    controller: spawn.controller || null,
    isAiAlly: Boolean(spawn.isAiAlly),
    orderIndex: index,
    nameZh: tpl.nameZh,
    nameEn: tpl.nameEn,
    roleZh: tpl.roleZh,
    roleEn: tpl.roleEn,
    maxHp,
    hp: maxHp,
    atk,
    def: tpl.def,
    mov: tpl.mov,
    rng: tpl.rng,
    spd: tpl.spd,
    scale: tpl.scale,
    isBoss,
    attackType: tpl.attackType,
    doubleStrike: tpl.doubleStrike || 0,
    blockChance: tpl.blockChance || 0,
    dodgeChance: tpl.dodgeChance || 0,
    selfRegenPct: tpl.selfRegenPct || 0,
    healPower: tpl.healPower,
    healMissingPct: tpl.healMissingPct || 0,
    healRng: tpl.healRng,
    healAoe: tpl.healAoe,
    healCooldown: tpl.healCooldown,
    healCd: 0,
    col: spawn.col,
    row: spawn.row,
    facing: spawn.facing,
    ct: 0,
    hasActed: false,
    portrait: tpl.portrait,
    sprites: tpl.sprites
  };
}

/**
 * Advance CT gauge until the next alive unit reaches >= 100 CT.
 */
function advanceToNextUnit(units) {
  const alive = units.filter((u) => u.hp > 0);
  if (alive.length === 0) return { units, activeUid: null };

  let guard = 0;
  while (guard < 200) {
    guard += 1;
    const ready = alive
      .filter((u) => u.ct >= 100)
      .sort((a, b) => {
        if (b.ct !== a.ct) return b.ct - a.ct;
        if (b.spd !== a.spd) return b.spd - a.spd;
        if (a.team !== b.team) return a.team === 'p1' ? -1 : 1;
        return a.orderIndex - b.orderIndex;
      });

    if (ready.length > 0) {
      return { units, activeUid: ready[0].uid };
    }

    for (const u of alive) {
      u.ct += u.spd;
    }
  }
  return { units, activeUid: alive[0].uid };
}

/**
 * Deterministic 8-slot initiative preview bar.
 */
export function getTurnOrderPreview(units, count = 8, activeUid = null) {
  const sim = units
    .filter((u) => u.hp > 0)
    .map((u) => ({
      uid: u.uid,
      templateId: u.templateId,
      team: u.team,
      spd: u.spd,
      ct: u.ct,
      orderIndex: u.orderIndex,
      nameZh: u.nameZh,
      nameEn: u.nameEn,
      portrait: u.portrait
    }));

  if (sim.length === 0) return [];
  const list = [];

  if (activeUid) {
    const first = sim.find((u) => u.uid === activeUid);
    if (first) {
      list.push({
        uid: first.uid,
        templateId: first.templateId,
        team: first.team,
        spd: first.spd,
        nameZh: first.nameZh,
        nameEn: first.nameEn,
        portrait: first.portrait,
        isCurrent: true
      });
      first.ct -= 100;
    }
  }

  let guard = 0;
  while (list.length < count && guard < 400) {
    guard += 1;
    const ready = sim
      .filter((u) => u.ct >= 100)
      .sort((a, b) => {
        if (b.ct !== a.ct) return b.ct - a.ct;
        if (b.spd !== a.spd) return b.spd - a.spd;
        if (a.team !== b.team) return a.team === 'p1' ? -1 : 1;
        return a.orderIndex - b.orderIndex;
      });

    if (ready.length > 0) {
      const picked = ready[0];
      list.push({
        uid: picked.uid,
        templateId: picked.templateId,
        team: picked.team,
        spd: picked.spd,
        nameZh: picked.nameZh,
        nameEn: picked.nameEn,
        portrait: picked.portrait,
        isCurrent: false
      });
      picked.ct -= 100;
    } else {
      for (const u of sim) u.ct += u.spd;
    }
  }

  return list;
}

export function createBattleState({
  stageId = 'lakeside_meadow',
  mode = '1p',
  controllers = null,
  lineup = null,
  manualLimit = null
} = {}) {
  const stage = SRPG_STAGES[stageId] || SRPG_STAGES.lakeside_meadow;
  const resolvedControllers = controllers || {
    p1: 'human',
    p2: mode === '2p' ? 'human' : 'ai'
  };

  let resolvedSpawns = stage.spawns;
  if (Array.isArray(lineup) && lineup.length > 0) {
    const p1Slots = stage.p1Slots || [
      { col: 1, row: 4, facing: 'ne' },
      { col: 2, row: 5, facing: 'ne' },
      { col: 0, row: 5, facing: 'ne' },
      { col: 1, row: 5, facing: 'ne' },
      { col: 2, row: 4, facing: 'ne' }
    ];
    const effectiveManualLimit =
      typeof manualLimit === 'number' && manualLimit > 0
        ? Math.min(p1Slots.length, manualLimit)
        : p1Slots.length;
    const validManualLineup = lineup
      .filter((id) => {
        const tpl = SRPG_UNIT_TEMPLATES[id];
        return tpl && !tpl.aiAllyOnly;
      })
      .slice(0, effectiveManualLimit);
    const p1ManualSpawns = (validManualLineup.length > 0 ? validManualLineup : ['blade', 'singer'])
      .slice(0, effectiveManualLimit)
      .map((templateId, idx) => ({
        uid: `p1_${templateId}_${idx}`,
        templateId,
        team: 'p1',
        controller: resolvedControllers.p1,
        isAiAlly: false,
        col: p1Slots[idx].col,
        row: p1Slots[idx].row,
        facing: p1Slots[idx].facing || 'ne'
      }));
    const stageAiAllies = stage.spawns.filter((s) => s.team === 'p1' && (s.isAiAlly || s.controller === 'ai'));
    const p1AiSpawns = stageAiAllies
      .slice(0, Math.max(0, p1Slots.length - p1ManualSpawns.length))
      .map((ally, offset) => {
        const slot = p1Slots[p1ManualSpawns.length + offset];
        return {
          ...ally,
          controller: 'ai',
          isAiAlly: true,
          col: slot.col,
          row: slot.row,
          facing: slot.facing || 'ne'
        };
      });
    const p2Spawns = stage.spawns.filter((s) => s.team !== 'p1');
    resolvedSpawns = [...p1ManualSpawns, ...p1AiSpawns, ...p2Spawns];
  }

  const initialUnits = resolvedSpawns.map((s, idx) => makeUnit(s, idx));
  const { units, activeUid } = advanceToNextUnit(initialUnits);
  const firstUnit = units.find((u) => u.uid === activeUid);
  const firstController = firstUnit ? (firstUnit.controller || resolvedControllers[firstUnit.team]) : 'human';
  const firstPhase = firstController === 'ai' ? 'ai_acting' : 'move';

  return {
    stageId: stage.id,
    mode,
    controllers: resolvedControllers,
    cols: stage.cols,
    rows: stage.rows,
    blockedKeys: (stage.blockedTiles || []).map((t) => tileKey(t.col, t.row)),
    units,
    activeUid,
    phase: firstPhase, // 'move' | 'quiz' | 'target' | 'facing' | 'ai_acting' | 'victory' | 'defeat'
    turnNumber: 1,
    streak: 0,
    bestStreak: 0,
    matchCoins: 0,
    answeredCount: 0,
    correctCount: 0,
    wrongWords: [],
    moveOrigin: null,
    pendingMove: null,
    selectedActionMode: 'attack',
    outcome: null
  };
}

export function getActiveUnit(state) {
  return state.units.find((u) => u.uid === state.activeUid && u.hp > 0) || null;
}

export function getUnitAt(state, col, row) {
  return state.units.find((u) => u.hp > 0 && u.col === col && u.row === row) || null;
}

/**
 * BFS flood-fill reachable tiles for a unit.
 * Enemies & blocked tiles block movement; teammates can be traversed through but not stopped on.
 */
export function computeReachableTiles(state, unitId) {
  const unit = state.units.find((u) => u.uid === unitId && u.hp > 0);
  if (!unit) return new Map();

  const blocked = new Set(state.blockedKeys || []);
  const occupiedEnemy = new Set();
  const occupiedAlly = new Set();

  for (const other of state.units) {
    if (other.hp <= 0 || other.uid === unit.uid) continue;
    const key = tileKey(other.col, other.row);
    if (other.team === unit.team) occupiedAlly.add(key);
    else occupiedEnemy.add(key);
  }

  const startKey = tileKey(unit.col, unit.row);
  const visitedSteps = new Map([[startKey, 0]]);
  const reachable = new Map([[startKey, { col: unit.col, row: unit.row, steps: 0 }]]);
  const queue = [{ col: unit.col, row: unit.row, steps: 0 }];

  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 }
  ];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.steps >= unit.mov) continue;

    for (const d of dirs) {
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (!inBounds(nc, nr, state.cols, state.rows)) continue;

      const key = tileKey(nc, nr);
      if (blocked.has(key) || occupiedEnemy.has(key)) continue;

      const nextSteps = cur.steps + 1;
      const prevBest = visitedSteps.get(key);
      if (prevBest !== undefined && prevBest <= nextSteps) continue;

      visitedSteps.set(key, nextSteps);
      queue.push({ col: nc, row: nr, steps: nextSteps });

      if (!occupiedAlly.has(key)) {
        reachable.set(key, { col: nc, row: nr, steps: nextSteps });
      }
    }
  }

  return reachable;
}

/**
 * Reconstruct shortest walkable tile path from unit's current tile to (destCol, destRow).
 */
export function findMovePath(state, unitId, destCol, destRow) {
  const unit = state.units.find((u) => u.uid === unitId && u.hp > 0);
  if (!unit) return [];
  if (unit.col === destCol && unit.row === destRow) {
    return [{ col: unit.col, row: unit.row }];
  }

  const blocked = new Set(state.blockedKeys || []);
  const occupiedEnemy = new Set();
  for (const other of state.units) {
    if (other.hp <= 0 || other.uid === unit.uid) continue;
    if (other.team !== unit.team) occupiedEnemy.add(tileKey(other.col, other.row));
  }

  const startKey = tileKey(unit.col, unit.row);
  const goalKey = tileKey(destCol, destRow);
  const parent = new Map([[startKey, null]]);
  const queue = [{ col: unit.col, row: unit.row, steps: 0 }];
  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 }
  ];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.steps >= unit.mov) continue;

    for (const d of dirs) {
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (!inBounds(nc, nr, state.cols, state.rows)) continue;
      const key = tileKey(nc, nr);
      if (blocked.has(key) || occupiedEnemy.has(key) || parent.has(key)) continue;

      parent.set(key, { col: cur.col, row: cur.row });
      if (key === goalKey) {
        const path = [{ col: destCol, row: destRow }];
        let p = parent.get(key);
        while (p) {
          path.unshift(p);
          p = parent.get(tileKey(p.col, p.row));
        }
        return path;
      }
      queue.push({ col: nc, row: nr, steps: cur.steps + 1 });
    }
  }

  return [{ col: unit.col, row: unit.row }, { col: destCol, row: destRow }];
}

/**
 * Outer pale-red attackable tiles reachable from ANY tile in reachableMap.
 */
export function computeMoveAttackPreview(state, unit, reachableMap) {
  if (!unit || !reachableMap) return new Map();
  const preview = new Map();
  for (const tile of reachableMap.values()) {
    for (let dc = -unit.rng; dc <= unit.rng; dc += 1) {
      for (let dr = -unit.rng; dr <= unit.rng; dr += 1) {
        const dist = Math.abs(dc) + Math.abs(dr);
        if (dist === 0 || dist > unit.rng) continue;
        const nc = tile.col + dc;
        const nr = tile.row + dr;
        if (!inBounds(nc, nr, state.cols, state.rows)) continue;
        const key = tileKey(nc, nr);
        if (!reachableMap.has(key)) {
          preview.set(key, { col: nc, row: nr });
        }
      }
    }
  }
  return preview;
}

export function computeTargetsFrom(state, unit, pos = null) {
  const origin = pos || { col: unit.col, row: unit.row };
  const attackTiles = new Map();
  const healTiles = new Map();
  const attackTargets = [];
  const healTargets = [];

  for (let c = 0; c < state.cols; c += 1) {
    for (let r = 0; r < state.rows; r += 1) {
      const dist = manhattan(origin, { col: c, row: r });
      if (dist >= 1 && dist <= unit.rng) {
        attackTiles.set(tileKey(c, r), { col: c, row: r });
      }
      if (unit.healPower > 0 && unit.healCd <= 0 && dist <= unit.healRng) {
        healTiles.set(tileKey(c, r), { col: c, row: r });
      }
    }
  }

  for (const other of state.units) {
    if (other.hp <= 0) continue;
    const dist = manhattan(origin, other);
    if (other.team !== unit.team && dist >= 1 && dist <= unit.rng) {
      attackTargets.push(other);
    }
    if (
      unit.healPower > 0 &&
      unit.healCd <= 0 &&
      other.team === unit.team &&
      other.hp < other.maxHp &&
      dist <= unit.healRng
    ) {
      healTargets.push(other);
    }
  }

  return { attackTiles, attackTargets, healTiles, healTargets };
}

export function getComboAtkBonus(streak) {
  return streak >= COMBO_ATK_THRESHOLD ? COMBO_ATK_BONUS : 0;
}

export function calculateCombatPreview(attacker, defender, comboBonus = 0) {
  const { arc, multiplier, canCounterByArc } = getRelativeAttackArc(
    attacker,
    defender,
    defender.facing
  );

  const rawAtk = attacker.atk + comboBonus;
  const swings = attacker.doubleStrike ? [attacker.doubleStrike, attacker.doubleStrike] : [1.0];
  let totalDamage = 0;
  for (const sw of swings) {
    const swingAtk = Math.round(rawAtk * sw);
    const baseDamage =
      attacker.attackType === 'magic' ? swingAtk : Math.max(10, swingAtk - defender.def);
    totalDamage += Math.max(10, Math.round(baseDamage * multiplier));
  }

  const defenderHpAfter = Math.max(0, defender.hp - totalDamage);
  const lethal = defenderHpAfter === 0;

  const dist = manhattan(attacker, defender);
  const canCounter =
    !lethal &&
    canCounterByArc &&
    attacker.attackType !== 'magic' &&
    (attacker.rng <= 1 || defender.rng >= dist) &&
    dist <= defender.rng;

  let counterDamage = 0;
  let counterArc = 'front';
  if (canCounter) {
    const rev = getRelativeAttackArc(defender, attacker, attacker.facing);
    counterArc = rev.arc;
    const cBase =
      defender.attackType === 'magic' ? defender.atk : Math.max(10, defender.atk - attacker.def);
    counterDamage = Math.max(10, Math.round(cBase * rev.multiplier));
  }

  return {
    arc,
    multiplier,
    damage: totalDamage,
    swings: swings.length,
    lethal,
    canCounter,
    counterDamage,
    counterArc
  };
}

export function moveUnitTo(state, unitId, destCol, destRow) {
  const units = cloneUnits(state.units);
  const unit = units.find((u) => u.uid === unitId);
  if (!unit) return state;

  const prev = { col: unit.col, row: unit.row, facing: unit.facing };
  if (destCol !== unit.col || destRow !== unit.row) {
    unit.facing = getDirectionBetween(unit, { col: destCol, row: destRow }, unit.facing);
    unit.col = destCol;
    unit.row = destRow;
  }

  return {
    ...state,
    units,
    moveOrigin: prev
  };
}

export function cancelPendingMove(state, unitId) {
  if (!state.moveOrigin) return state;
  const units = cloneUnits(state.units);
  const unit = units.find((u) => u.uid === unitId);
  if (unit) {
    unit.col = state.moveOrigin.col;
    unit.row = state.moveOrigin.row;
    unit.facing = state.moveOrigin.facing;
  }
  return {
    ...state,
    units,
    moveOrigin: null,
    phase: 'move'
  };
}

export function resolveCombatAction(
  state,
  { attackerId, targetId, targetTile = null, actionType = 'attack', comboBonus = 0 }
) {
  const units = cloneUnits(state.units);
  const attacker = units.find((u) => u.uid === attackerId && u.hp > 0);
  if (!attacker) return { nextState: state, events: [] };

  const events = [];

  if (actionType === 'heal') {
    const center = targetTile || units.find((u) => u.uid === targetId) || attacker;
    attacker.facing = getDirectionBetween(attacker, center, attacker.facing);

    const aoeRadius = attacker.healAoe || 0;
    const healedUnits = units.filter((u) => {
      if (u.hp <= 0 || u.team !== attacker.team) return false;
      const d = manhattan(center, u);
      return aoeRadius > 0 ? d <= aoeRadius : u.uid === targetId;
    });

    for (const ally of healedUnits) {
      const before = ally.hp;
      const missing = ally.maxHp - ally.hp;
      const healAmt =
        attacker.healMissingPct > 0
          ? Math.round(missing * attacker.healMissingPct + attacker.healPower)
          : attacker.healPower;
      ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
      const amount = ally.hp - before;
      if (amount > 0) {
        events.push({
          type: 'heal',
          casterId: attacker.uid,
          targetId: ally.uid,
          col: ally.col,
          row: ally.row,
          amount
        });
      }
    }
    if (attacker.healCooldown > 0) {
      attacker.healCd = attacker.healCooldown;
    }

    return {
      nextState: {
        ...state,
        units
      },
      events
    };
  }

  const defender = units.find((u) => u.uid === targetId && u.hp > 0);
  if (!defender) return { nextState: state, events };

  attacker.facing = getDirectionBetween(attacker, defender, attacker.facing);
  const preview = calculateCombatPreview(attacker, defender, comboBonus);
  const swingMultipliers = attacker.doubleStrike
    ? [attacker.doubleStrike, attacker.doubleStrike]
    : [1.0];

  for (let s = 0; s < swingMultipliers.length; s += 1) {
    if (defender.hp <= 0) break;
    const isPhysical = attacker.attackType !== 'magic';
    const dodged = isPhysical && Math.random() < (defender.dodgeChance || 0);
    let damage = 0;
    let blocked = false;
    if (!dodged) {
      const swingAtk = Math.round((attacker.atk + comboBonus) * swingMultipliers[s]);
      const baseDmg = isPhysical ? Math.max(10, swingAtk - defender.def) : swingAtk;
      damage = Math.max(10, Math.round(baseDmg * preview.multiplier));
      if (isPhysical && preview.arc !== 'back' && Math.random() < (defender.blockChance || 0)) {
        damage = Math.max(5, Math.round(damage * 0.5));
        blocked = true;
      }
      defender.hp = Math.max(0, defender.hp - damage);
    }

    events.push({
      type: 'attack',
      attackType: attacker.attackType,
      attackerId: attacker.uid,
      defenderId: defender.uid,
      from: { col: attacker.col, row: attacker.row },
      to: { col: defender.col, row: defender.row },
      arc: preview.arc,
      multiplier: preview.multiplier,
      swingIndex: s,
      totalSwings: swingMultipliers.length,
      damage,
      dodged,
      blocked,
      ko: defender.hp === 0
    });
  }

  if (preview.canCounter && defender.hp > 0) {
    defender.facing = getDirectionBetween(defender, attacker, defender.facing);
    const isCounterPhys = defender.attackType !== 'magic';
    const cDodged = isCounterPhys && Math.random() < (attacker.dodgeChance || 0);
    let cDmg = 0;
    let cBlocked = false;
    if (!cDodged) {
      cDmg = preview.counterDamage;
      if (isCounterPhys && preview.counterArc !== 'back' && Math.random() < (attacker.blockChance || 0)) {
        cDmg = Math.max(5, Math.round(cDmg * 0.5));
        cBlocked = true;
      }
      attacker.hp = Math.max(0, attacker.hp - cDmg);
    }
    events.push({
      type: 'counter',
      attackType: defender.attackType,
      attackerId: defender.uid,
      defenderId: attacker.uid,
      from: { col: defender.col, row: defender.row },
      to: { col: attacker.col, row: attacker.row },
      arc: preview.counterArc,
      damage: cDmg,
      dodged: cDodged,
      blocked: cBlocked,
      ko: attacker.hp === 0
    });
  }

  return {
    nextState: {
      ...state,
      units
    },
    events
  };
}

export function checkOutcome(units) {
  const p1Alive = units.some((u) => u.team === 'p1' && u.hp > 0);
  const p2Alive = units.some((u) => u.team === 'p2' && u.hp > 0);
  if (!p2Alive) return 'victory';
  if (!p1Alive) return 'defeat';
  return null;
}

export function finalizeUnitTurn(state, unitId, facing = null) {
  const units = cloneUnits(state.units);
  const acting = units.find((u) => u.uid === unitId);
  if (acting) {
    if (facing) acting.facing = facing;
    acting.ct = Math.max(0, acting.ct - 100);
    acting.hasActed = true;
    if (acting.healCd > 0) acting.healCd = Math.max(0, acting.healCd - 1);
  }

  const outcome = checkOutcome(units);
  if (outcome) {
    return {
      ...state,
      units,
      moveOrigin: null,
      phase: outcome,
      outcome
    };
  }

  // Reset dimmed acted flag when all alive units have taken a turn in the round
  const aliveUnits = units.filter((u) => u.hp > 0);
  if (aliveUnits.length > 0 && aliveUnits.every((u) => u.hasActed)) {
    for (const u of aliveUnits) u.hasActed = false;
  }

  const next = advanceToNextUnit(units);
  const nextUnit = next.units.find((u) => u.uid === next.activeUid);
  if (nextUnit && nextUnit.selfRegenPct > 0 && nextUnit.hp > 0 && nextUnit.hp < nextUnit.maxHp) {
    const regenAmt = Math.round(nextUnit.maxHp * nextUnit.selfRegenPct);
    nextUnit.hp = Math.min(nextUnit.maxHp, nextUnit.hp + regenAmt);
  }
  const nextController = nextUnit ? (nextUnit.controller || state.controllers[nextUnit.team]) : 'human';

  return {
    ...state,
    units: next.units,
    activeUid: next.activeUid,
    turnNumber: state.turnNumber + 1,
    moveOrigin: null,
    selectedActionMode: 'attack',
    phase: nextController === 'ai' ? 'ai_acting' : 'move'
  };
}
