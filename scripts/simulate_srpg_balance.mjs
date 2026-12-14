// Standalone SRPG Balance Simulator (0 AI tokens, pure CPU Monte Carlo)
// Run: node scripts/simulate_srpg_balance.mjs

const DIRS = ['sw', 'se', 'nw', 'ne'];
const DIR_DELTA = {
  se: { dc: 1, dr: 0 },
  sw: { dc: 0, dr: 1 },
  nw: { dc: -1, dr: 0 },
  ne: { dc: 0, dr: -1 }
};

function manhattan(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function getDir(from, to, fallback = 'sw') {
  const dc = to.col - from.col;
  const dr = to.row - from.row;
  if (dc === 0 && dr === 0) return fallback;
  if (Math.abs(dc) >= Math.abs(dr)) return dc > 0 ? 'se' : 'nw';
  return dr > 0 ? 'sw' : 'ne';
}

function getArc(atkPos, defPos, defFacing) {
  const dx = atkPos.col - defPos.col;
  const dy = atkPos.row - defPos.row;
  const f = DIR_DELTA[defFacing] || DIR_DELTA.sw;
  const dot = dx * f.dc + dy * f.dr;
  const perp = Math.abs(dx * f.dr - dy * f.dc);
  if (dot < 0 && Math.abs(dot) > perp) return { arc: 'back', mult: 1.5, allowCounter: false };
  if (dot > 0 && dot > perp) return { arc: 'front', mult: 1.0, allowCounter: true };
  return { arc: 'side', mult: 1.2, allowCounter: true };
}

const TEMPLATES = {
  blade: {
    name: '男勇士', hp: 380, atk: 118, def: 25, mov: 4, rng: 1, spd: 8,
    block: 0.10, dodge: 0.10, type: 'physical', doubleStrike: 0.58
  },
  singer: {
    name: '女吟唱', hp: 330, atk: 90, def: 0, mov: 3, rng: 2, spd: 7,
    block: 0, dodge: 0, type: 'magic', selfRegenPct: 0.10, healSingle: true
  },
  sambar: {
    name: '水鹿', hp: 310, atk: 55, def: 0, mov: 4, rng: 2, spd: 10,
    block: 0, dodge: 0, type: 'magic', healCross: 100
  },
  squirrel: {
    name: '飛鼠', hp: 260, atk: 95, def: 0, mov: 4, rng: 3, spd: 10,
    block: 0, dodge: 0.30, type: 'physical', flying: true
  },
  boar: {
    name: '山豬', hp: 450, atk: 140, def: 30, mov: 3, rng: 1, spd: 5,
    block: 0.30, dodge: 0, type: 'physical', omniCounter: 0.80
  },
  viper: {
    name: '百步蛇', hp: 320, atk: 80, def: 0, mov: 3, rng: 2, spd: 7,
    block: 0, dodge: 0, type: 'magic', aoe3x3: true, poisonDmg: 45, poisonTurns: 5, poisonImmune: true
  },
  leopard: {
    name: '雲豹', hp: 360, atk: 140, def: 20, mov: 4, rng: 1, spd: 10,
    block: 0, dodge: 0.35, type: 'physical', passThrough: true, alwaysFront: true
  },
  bear: {
    name: '黑熊', hp: 620, atk: 170, def: 45, mov: 3, rng: 1, spd: 5,
    block: 0.25, dodge: 0, type: 'physical', pierce2: 0.60
  },
  // Minions (including Squirrel Healer)
  frog: { name: '青蛙', hp: 200, atk: 75, def: 10, mov: 3, rng: 1, spd: 7, block: 0, dodge: 0, type: 'physical' },
  rabbit: { name: '兔子', hp: 180, atk: 70, def: 10, mov: 4, rng: 1, spd: 8, block: 0, dodge: 0.15, type: 'physical' },
  monkey: { name: '猴子', hp: 200, atk: 82, def: 5, mov: 3, rng: 3, spd: 8, block: 0, dodge: 0.10, type: 'physical' },
  bird: { name: '小鳥', hp: 170, atk: 70, def: 0, mov: 4, rng: 1, spd: 9, block: 0, dodge: 0.25, type: 'physical', flying: true },
  mouse: { name: '老鼠', hp: 160, atk: 65, def: 0, mov: 4, rng: 1, spd: 8, block: 0, dodge: 0.10, type: 'physical' },
  snake: { name: '小蛇', hp: 190, atk: 70, def: 0, mov: 3, rng: 1, spd: 7, block: 0, dodge: 0, type: 'physical', poisonDmg: 25, poisonTurns: 3, poisonImmune: true },
  elder_squirrel: { name: '松鼠補師', hp: 210, atk: 55, def: 0, mov: 3, rng: 2, spd: 8, block: 0, dodge: 0.15, type: 'magic', healSingle: true }
};

function makeUnit(tplId, team, col, row, facing, uid, isMinionAi = false, isBoss = false) {
  const t = TEMPLATES[tplId];
  const hpMult = isBoss ? 1.35 : 1.0;
  const atkMult = isBoss ? 1.15 : 1.0;
  const hp = Math.round(t.hp * hpMult);
  const atk = Math.round(t.atk * atkMult);
  return {
    uid, tplId, team, col, row, facing, isMinionAi, isBoss,
    ...t, hp, atk, maxHp: hp, ct: 0, poison: null,
    stats: { dmgDealt: 0, healDone: 0, kills: 0 }
  };
}

function getReachable(units, unit, cols, rows) {
  const occAll = new Set();
  const occEnemy = new Set();
  for (const u of units) {
    if (u.hp <= 0 || u.uid === unit.uid) continue;
    occAll.add(`${u.col},${u.row}`);
    if (u.team !== unit.team) occEnemy.add(`${u.col},${u.row}`);
  }
  const startKey = `${unit.col},${unit.row}`;
  const vis = new Map([[startKey, 0]]);
  const out = [{ col: unit.col, row: unit.row }];
  const q = [{ col: unit.col, row: unit.row, s: 0 }];
  while (q.length > 0) {
    const cur = q.shift();
    if (cur.s >= unit.mov) continue;
    for (const d of Object.values(DIR_DELTA)) {
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const k = `${nc},${nr}`;
      if (!unit.flying && !unit.passThrough && occEnemy.has(k)) continue;
      if (vis.has(k) && vis.get(k) <= cur.s + 1) continue;
      vis.set(k, cur.s + 1);
      q.push({ col: nc, row: nr, s: cur.s + 1 });
      if (!occAll.has(k)) out.push({ col: nc, row: nr });
    }
  }
  return out;
}

function strikeDamage(attacker, defender, scale = 1.0, isCounter = false) {
  let arcInfo = getArc(attacker, defender, defender.facing);
  if (defender.alwaysFront) {
    defender.facing = getDir(defender, attacker, defender.facing);
    arcInfo = { arc: 'front', mult: 1.0, allowCounter: true };
  }
  if (defender.omniCounter && !isCounter) {
    arcInfo.allowCounter = true;
  }

  if (attacker.type === 'physical') {
    if (Math.random() < (defender.dodge || 0)) {
      return { dmg: 0, dodged: true, blocked: false, arcInfo };
    }
    let dmg = Math.max(10, Math.round((attacker.atk * scale - defender.def) * arcInfo.mult));
    let blocked = false;
    if (arcInfo.arc !== 'back' && Math.random() < (defender.block || 0)) {
      dmg = Math.max(5, Math.round(dmg * 0.5));
      blocked = true;
    }
    return { dmg, dodged: false, blocked, arcInfo };
  }

  // Magic: ignores def, dodge, block
  const dmg = Math.max(10, Math.round(attacker.atk * scale * arcInfo.mult));
  return { dmg, dodged: false, blocked: false, arcInfo: { ...arcInfo, allowCounter: false } };
}

function applyAttack(units, attacker, target) {
  attacker.facing = getDir(attacker, target, attacker.facing);

  // Determine hit targets
  const hitList = [{ unit: target, scale: 1.0 }];
  if (attacker.aoe3x3) {
    for (const u of units) {
      if (u.hp > 0 && u.team !== attacker.team && u.uid !== target.uid) {
        if (Math.abs(u.col - target.col) <= 1 && Math.abs(u.row - target.row) <= 1) {
          hitList.push({ unit: u, scale: 1.0 });
        }
      }
    }
  } else if (attacker.pierce2) {
    const f = DIR_DELTA[attacker.facing];
    const behind = units.find(
      (u) => u.hp > 0 && u.team !== attacker.team && u.col === target.col + f.dc && u.row === target.row + f.dr
    );
    if (behind) hitList.push({ unit: behind, scale: attacker.pierce2 });
  }

  let primaryArcInfo = { allowCounter: false };
  const swings = attacker.doubleStrike ? [attacker.doubleStrike, attacker.doubleStrike] : [1.0];

  for (const h of hitList) {
    for (let s = 0; s < swings.length; s += 1) {
      if (h.unit.hp <= 0) break;
      const res = strikeDamage(attacker, h.unit, h.scale * swings[s], false);
      if (h.unit.uid === target.uid && s === 0) primaryArcInfo = res.arcInfo;
      h.unit.hp = Math.max(0, h.unit.hp - res.dmg);
      attacker.stats.dmgDealt += res.dmg;
      if (res.dmg > 0 && attacker.poisonDmg && !h.unit.poisonImmune && h.unit.hp > 0) {
        h.unit.poison = { dmg: attacker.poisonDmg, turns: attacker.poisonTurns };
      }
      if (h.unit.hp === 0) attacker.stats.kills += 1;
    }
  }

  // Counterattack
  const dist = manhattan(attacker, target);
  const canCounter =
    target.hp > 0 &&
    attacker.type !== 'magic' &&
    primaryArcInfo.allowCounter &&
    dist <= target.rng;

  if (canCounter) {
    target.facing = getDir(target, attacker, target.facing);
    const cScale = target.omniCounter || 1.0;
    const cres = strikeDamage(target, attacker, cScale, true);
    attacker.hp = Math.max(0, attacker.hp - cres.dmg);
    target.stats.dmgDealt += cres.dmg;
    if (cres.dmg > 0 && target.poisonDmg && !attacker.poisonImmune && attacker.hp > 0) {
      attacker.poison = { dmg: target.poisonDmg, turns: target.poisonTurns };
    }
    if (attacker.hp === 0) target.stats.kills += 1;
  }
}

function applyHeal(units, caster, target) {
  caster.facing = getDir(caster, target, caster.facing);
  if (caster.healCross) {
    for (const u of units) {
      if (u.hp > 0 && u.team === caster.team && manhattan(target, u) <= 1) {
        const before = u.hp;
        u.hp = Math.min(u.maxHp, u.hp + caster.healCross);
        u.poison = null;
        caster.stats.healDone += u.hp - before;
      }
    }
  } else if (caster.healSingle) {
    const missing = target.maxHp - target.hp;
    const amt = Math.round(missing * 0.5 + 60);
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amt);
    target.poison = null;
    caster.stats.healDone += target.hp - before;
  }
}

function pickAction(units, unit, cols, rows) {
  const reach = getReachable(units, unit, cols, rows);
  const foes = units.filter((u) => u.hp > 0 && u.team !== unit.team);
  const allies = units.filter((u) => u.hp > 0 && u.team === unit.team);
  if (foes.length === 0) return null;

  let best = null;
  for (const tile of reach) {
    const temp = { ...unit, col: tile.col, row: tile.row };
    const nearFoeDist = Math.min(...foes.map((f) => manhattan(tile, f)));

    // Attacks
    for (const foe of foes) {
      const d = manhattan(tile, foe);
      if (d < 1 || d > unit.rng) continue;
      let score = 0;
      if (unit.isMinionAi) {
        // Dumb AI minion: just hits closest foe without flanking or caution
        score = 50 - d * 2 + (unit.atk >= foe.hp ? 30 : 0);
      } else {
        const arc = getArc(tile, foe, foe.facing);
        const est = unit.atk * (unit.doubleStrike ? unit.doubleStrike * 2 : 1) * arc.mult;
        score = est * 0.4 + (est >= foe.hp ? 180 : 0) + (arc.arc === 'back' ? 40 : arc.arc === 'side' ? 18 : 0);
        if (unit.rng > 1 && nearFoeDist === 1) score -= 25;
      }
      if (!best || score > best.score) {
        best = { score, dest: tile, action: 'attack', target: foe };
      }
    }

    // Heals
    if (unit.healCross || unit.healSingle) {
      for (const ally of allies) {
        if (manhattan(tile, ally) > unit.rng) continue;
        const need = unit.healCross
          ? allies
              .filter((a) => manhattan(ally, a) <= 1 && (a.hp < a.maxHp || a.poison))
              .reduce((s, a) => s + Math.min(unit.healCross, a.maxHp - a.hp) + (a.poison ? 45 : 0), 0)
          : (ally.hp < ally.maxHp * 0.8 || ally.poison ? (ally.maxHp - ally.hp) * 0.6 + 60 + (ally.poison ? 45 : 0) : 0);
        if (need <= 20) continue;
        const score = need * 0.9 - (nearFoeDist === 1 ? 20 : 0);
        if (!best || score > best.score) {
          best = { score, dest: tile, action: 'heal', target: ally };
        }
      }
    }

    // Wait
    const waitScore = unit.rng > 1 ? Math.max(0, 20 - Math.abs(nearFoeDist - 3) * 5) : Math.max(0, 22 - nearFoeDist * 4);
    if (!best || waitScore > best.score) {
      best = { score: waitScore, dest: tile, action: 'wait', target: null };
    }
  }
  return best;
}

function runBattle(stage) {
  const units = [
    ...stage.p1.map((s, i) => makeUnit(s.id, 'p1', s.col, s.row, 'ne', `p1_${i}`, Boolean(s.minion), false)),
    ...stage.p2.map((s, i) => makeUnit(s.id, 'p2', s.col, s.row, 'sw', `p2_${i}`, false, Boolean(s.boss)))
  ];

  let turns = 0;
  while (turns < 80) {
    const p1Alive = units.some((u) => u.team === 'p1' && u.hp > 0);
    const p2Alive = units.some((u) => u.team === 'p2' && u.hp > 0);
    if (!p1Alive || !p2Alive) {
      return { win: p1Alive && !p2Alive, turns, units };
    }

    let actor = null;
    for (let g = 0; g < 100 && !actor; g += 1) {
      const ready = units
        .filter((u) => u.hp > 0 && u.ct >= 100)
        .sort((a, b) => b.ct - a.ct || b.spd - a.spd);
      if (ready.length > 0) actor = ready[0];
      else units.forEach((u) => { if (u.hp > 0) u.ct += u.spd; });
    }
    if (!actor) break;

    turns += 1;
    // Start-of-turn regen & poison
    if (actor.selfRegenPct && actor.hp > 0) {
      const r = Math.round(actor.maxHp * actor.selfRegenPct);
      actor.hp = Math.min(actor.maxHp, actor.hp + r);
      actor.stats.healDone += r;
    }
    if (actor.poison && actor.hp > 0) {
      actor.hp = Math.max(0, actor.hp - actor.poison.dmg);
      actor.poison.turns -= 1;
      if (actor.poison.turns <= 0) actor.poison = null;
      if (actor.hp === 0) {
        actor.ct -= 100;
        continue;
      }
    }

    const plan = pickAction(units, actor, stage.cols, stage.rows);
    if (plan) {
      if (plan.dest.col !== actor.col || plan.dest.row !== actor.row) {
        actor.facing = getDir(actor, plan.dest, actor.facing);
        actor.col = plan.dest.col;
        actor.row = plan.dest.row;
      }
      if (plan.action === 'attack' && plan.target) {
        applyAttack(units, actor, plan.target);
      } else if (plan.action === 'heal' && plan.target) {
        applyHeal(units, actor, plan.target);
      }
      const foes = units.filter((u) => u.hp > 0 && u.team !== actor.team);
      if (foes.length > 0) {
        const nearest = foes.sort((a, b) => manhattan(actor, a) - manhattan(actor, b))[0];
        actor.facing = getDir(actor, nearest, actor.facing);
      }
    }
    actor.ct -= 100;
  }
  return { win: false, turns, units };
}

const MINION_POOL = ['rabbit', 'frog', 'monkey', 'bird', 'mouse', 'snake', 'elder_squirrel'];
const SCENARIOS = [
  {
    name: '第1關 湖畔草原 (男勇+女吟+1隨機AI小兵 vs 水鹿Boss+青蛙+兔子)',
    cols: 6, rows: 6,
    make: () => ({
      cols: 6, rows: 6,
      p1: [
        { id: 'blade', col: 1, row: 4 },
        { id: 'singer', col: 2, row: 5 },
        { id: MINION_POOL[Math.floor(Math.random() * MINION_POOL.length)], col: 0, row: 5, minion: true }
      ],
      p2: [
        { id: 'sambar', col: 4, row: 0, boss: true },
        { id: 'frog', col: 3, row: 2 },
        { id: 'rabbit', col: 5, row: 2 }
      ]
    })
  },
  {
    name: '第3關 山豬陣 (3可控+2AI小兵 vs 山豬Boss+松鼠補+2猴子+2山鼠)',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'rabbit', col: 0, row: 5, minion: true },
        { id: 'frog', col: 4, row: 6, minion: true }
      ],
      p2: [
        { id: 'boar', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 3, row: 0 },
        { id: 'monkey', col: 2, row: 1 },
        { id: 'monkey', col: 5, row: 2 },
        { id: 'mouse', col: 3, row: 2 },
        { id: 'mouse', col: 6, row: 1 }
      ]
    })
  },
  {
    name: '第4關 百步蛇毒霧 (3可控+2AI小兵 vs 百步蛇Boss+松鼠補+2小蛇+2山鼠)',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'frog', col: 0, row: 5, minion: true },
        { id: 'bird', col: 4, row: 6, minion: true }
      ],
      p2: [
        { id: 'viper', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 5, row: 0 },
        { id: 'snake', col: 3, row: 2 },
        { id: 'snake', col: 5, row: 2 },
        { id: 'mouse', col: 2, row: 2 },
        { id: 'mouse', col: 5, row: 1 }
      ]
    })
  },
  {
    name: '第5關 雲豹 [3可控+2AI弱小兵] (雲豹Boss+松鼠補+2小鳥+2兔子+1猴子)',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'rabbit', col: 0, row: 5, minion: true },
        { id: 'mouse', col: 4, row: 6, minion: true }
      ],
      p2: [
        { id: 'leopard', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 4, row: 0 },
        { id: 'bird', col: 2, row: 2 },
        { id: 'bird', col: 5, row: 2 },
        { id: 'rabbit', col: 3, row: 1 },
        { id: 'rabbit', col: 6, row: 1 },
        { id: 'monkey', col: 1, row: 1 }
      ]
    })
  },
  {
    name: '第5關 雲豹 [8星寶典解鎖→5可控英雄]',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'squirrel', col: 0, row: 5 },
        { id: 'boar', col: 4, row: 6 }
      ],
      p2: [
        { id: 'leopard', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 4, row: 0 },
        { id: 'bird', col: 2, row: 2 },
        { id: 'bird', col: 5, row: 2 },
        { id: 'rabbit', col: 3, row: 1 },
        { id: 'rabbit', col: 6, row: 1 },
        { id: 'monkey', col: 1, row: 1 }
      ]
    })
  },
  {
    name: '第6關 黑熊大將 [3可控+2AI弱小兵] (黑熊Boss+松鼠補+山豬+2猴子+2山鼠)',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'frog', col: 0, row: 5, minion: true },
        { id: 'mouse', col: 4, row: 6, minion: true }
      ],
      p2: [
        { id: 'bear', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 4, row: 0 },
        { id: 'boar', col: 3, row: 2 },
        { id: 'monkey', col: 2, row: 1 },
        { id: 'monkey', col: 5, row: 1 },
        { id: 'mouse', col: 1, row: 2 },
        { id: 'mouse', col: 6, row: 2 }
      ]
    })
  },
  {
    name: '第6關 黑熊大將 [8星寶典解鎖→5可控英雄]',
    cols: 7, rows: 7,
    make: () => ({
      cols: 7, rows: 7,
      p1: [
        { id: 'blade', col: 1, row: 5 },
        { id: 'singer', col: 2, row: 6 },
        { id: 'sambar', col: 3, row: 5 },
        { id: 'squirrel', col: 0, row: 5 },
        { id: 'viper', col: 4, row: 6 }
      ],
      p2: [
        { id: 'bear', col: 4, row: 1, boss: true },
        { id: 'elder_squirrel', col: 4, row: 0 },
        { id: 'boar', col: 3, row: 2 },
        { id: 'monkey', col: 2, row: 1 },
        { id: 'monkey', col: 5, row: 1 },
        { id: 'mouse', col: 1, row: 2 },
        { id: 'mouse', col: 6, row: 2 }
      ]
    })
  }
];

const N = 1000;
console.log(`=== Wutai SRPG Balance Simulator (${N} battles / scenario) ===\n`);
for (const sc of SCENARIOS) {
  let wins = 0;
  let totalTurns = 0;
  const dmgByRole = {};
  const healByRole = {};

  for (let i = 0; i < N; i += 1) {
    const res = runBattle(sc.make());
    if (res.win) wins += 1;
    totalTurns += res.turns;
    for (const u of res.units) {
      if (u.team === 'p1' && !u.isMinionAi) {
        dmgByRole[u.name] = (dmgByRole[u.name] || 0) + u.stats.dmgDealt;
        healByRole[u.name] = (healByRole[u.name] || 0) + u.stats.healDone;
      }
    }
  }
  const winRate = ((wins / N) * 100).toFixed(1);
  const avgTurns = (totalTurns / N).toFixed(1);
  const roleSummary = Object.keys(dmgByRole)
    .map((k) => `${k}[攻${Math.round(dmgByRole[k] / N)}/補${Math.round(healByRole[k] / N)}]`)
    .join(' ');
  console.log(`${sc.name}`);
  console.log(`  勝率: ${winRate}% | 平均行動數: ${avgTurns} (約 ${(avgTurns / 7).toFixed(1)} 輪)`);
  console.log(`  我方場均貢獻: ${roleSummary}\n`);
}
