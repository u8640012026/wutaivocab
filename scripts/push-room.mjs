import { randomBytes, randomUUID } from 'node:crypto';
import {
  BIOMES,
  ELEPHANT_SPEED,
  RHINO_SPEED,
  STAGE_W,
  STAMPEDE_WARN_MS,
  TEAMS,
  clamp,
  isPointInSubmitZone,
  normalizeToken,
  shuffle,
} from '../src/features/teaching/push/pushRules.js';
import {
  createArenaState,
  ejectBlockForPlayer,
  stepArena,
} from './push-physics.mjs';

const TOKEN_LIFETIME = 4 * 60 * 60 * 1000;
const IDLE_MS = 5 * 60000;
const WRAP_UP_MS = 5 * 60000;
const MAX_PLAYERS = 40;
const MAX_DECK = 60;

export const makeToken = () => randomBytes(12).toString('base64url');

function cleanString(val, maxLen = 160) {
  return String(val ?? '').trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, maxLen);
}

export function cleanPushCard(item) {
  if (!item || typeof item !== 'object') return null;
  let tokens = [];
  if (Array.isArray(item.tokens)) {
    tokens = item.tokens.map((t) => cleanString(t, 36)).filter(Boolean);
  } else if (typeof item.en === 'string') {
    tokens = cleanString(item.en, 240).split(/\s+/).filter(Boolean);
  }
  if (tokens.length < 1 || tokens.length > 16) return null;

  const en = cleanString(item.en || tokens.join(' '), 200);
  const zh = cleanString(item.zh || en, 200);
  if (!zh || !en) return null;

  const distractors = Array.isArray(item.distractors)
    ? item.distractors.map((d) => cleanString(d, 36)).filter(Boolean).slice(0, 8)
    : [];

  const acceptedVariants = Array.isArray(item.acceptedVariants)
    ? item.acceptedVariants
        .map((v) => {
          if (Array.isArray(v)) return v.map((t) => cleanString(t, 36)).filter(Boolean);
          if (typeof v === 'string') return cleanString(v, 240).split(/\s+/).filter(Boolean);
          return [];
        })
        .filter((arr) => arr.length === tokens.length)
    : [];

  const inferredMode = tokens.every((t) => t.length === 1) ? 'word' : 'sentence';
  const mode = item.mode === 'word' || item.mode === 'sentence' ? item.mode : inferredMode;

  return {
    id: cleanString(item.id || '', 64) || randomUUID().slice(0, 8),
    zh,
    en,
    tokens,
    distractors,
    acceptedVariants,
    direction: item.direction === true,
    mode,
    hint: cleanString(item.hint || '', 160),
    image: cleanString(item.image || '', 260),
    audio: cleanString(item.audio || '', 260),
  };
}

export function validatePushDeck(deck) {
  if (!Array.isArray(deck) || deck.length < 1 || deck.length > MAX_DECK) return null;
  const cleaned = deck.map(cleanPushCard);
  return cleaned.every(Boolean) ? cleaned : null;
}

function sanitizeBiomeMode(mode) {
  return ['arctic', 'savanna', 'random'].includes(mode) ? mode : 'arctic';
}

function evaluateWaitingOrder(card, order) {
  if (!card || !Array.isArray(order) || order.length !== card.tokens.length) return null;
  const normalizedOrder = order.map((t) => normalizeToken(t));
  const variants = [card.tokens, ...(Array.isArray(card.acceptedVariants) ? card.acceptedVariants : [])]
    .filter((v) => Array.isArray(v) && v.length === card.tokens.length);
  if (!variants.length) return null;

  let bestMask = variants[0].map(() => false);
  let bestCount = -1;
  let solved = false;
  for (const variant of variants) {
    const mask = variant.map((word, idx) => Boolean(normalizedOrder[idx] && normalizedOrder[idx] === normalizeToken(word)));
    const count = mask.filter(Boolean).length;
    if (count === variant.length) {
      return { correctMask: mask, solved: true };
    }
    if (count > bestCount) {
      bestCount = count;
      bestMask = mask;
    }
  }
  return { correctMask: bestMask, solved };
}

function pickWaitingTokens(card, distractorCount, rng) {
  const tokens = Array.isArray(card?.tokens) ? [...card.tokens] : [];
  const correctNorm = new Set(tokens.map(normalizeToken));
  const seenDist = new Set();
  const distractors = [];
  const maxDist = Math.max(0, Math.floor(Number(distractorCount) || 0));
  for (const raw of (card?.distractors || [])) {
    if (distractors.length >= maxDist) break;
    const text = cleanString(raw, 36);
    const norm = normalizeToken(text);
    if (!text || correctNorm.has(norm) || seenDist.has(norm)) continue;
    seenDist.add(norm);
    distractors.push(text);
  }
  return shuffle([...tokens, ...distractors], rng);
}

function serializeArena(arena, hideDistractorFlag = false) {
  if (!arena) return null;
  return {
    biome: arena.biome,
    effectsEnabled: arena.effectsEnabled,
    elapsedMs: Math.round(arena.elapsedMs),
    solved: arena.solved,
    submitChargeMs: Math.round(arena.submitChargeMs),
    stampede: arena.stampede ? { ...arena.stampede } : null,
    lastJudged: arena.lastJudged ? { ...arena.lastJudged } : null,
    slots: arena.slots.map((s) => ({
      index: s.index,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      cx: s.cx,
      cy: s.cy,
      blockId: s.blockId,
      locked: s.locked,
    })),
    blocks: arena.blocks.map((b) => {
      const obj = {
        id: b.id,
        text: b.text,
        x: Math.round(b.x * 10) / 10,
        y: Math.round(b.y * 10) / 10,
        w: b.w,
        h: b.h,
        vx: Math.round(b.vx),
        vy: Math.round(b.vy),
        snappedSlot: b.snappedSlot,
        locked: b.locked,
        pushedBy: b.pushedBy,
        arc: b.arc ? { ...b.arc } : null,
        windActive: b.windActive,
        weight: b.weight,
        launched: b.launchedUntil > 0 && b.launchedUntil > arena.elapsedMs,
      };
      if (!hideDistractorFlag) obj.isDistractor = b.isDistractor;
      return obj;
    }),
    players: arena.players.map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      r: p.r,
      facing: p.facing,
      moving: p.moving,
      pushing: p.pushing,
      stunned: p.stunUntil > 0 && p.stunUntil > arena.elapsedMs,
      online: p.online,
    })),
  };
}

export class PushRoom {
  static create(settings = {}) {
    const deck = validatePushDeck(settings?.deck);
    if (!deck) return null;
    return new PushRoom(deck, settings);
  }

  constructor(deck, settings = {}) {
    this.kind = 'push';
    this.deck = deck;
    this.rng = typeof settings.rng === 'function' ? settings.rng : Math.random;
    this.grouping = settings.grouping === 'random' ? 'random' : 'split';
    this.invites = this.grouping === 'split'
      ? { red: makeToken(), blue: makeToken() }
      : { random: makeToken() };
    this.code = makeToken().slice(0, 9);
    this.teacher = makeToken();
    this.viewer = makeToken();

    const now = Date.now();
    this.hardLimit = now + TOKEN_LIFETIME;
    this.last = now;
    this.expires = Math.min(this.hardLimit, now + IDLE_MS);

    this.biomeMode = sanitizeBiomeMode(settings.biomeMode);
    this.effectsEnabled = settings.effectsEnabled !== false;
    this.waitingAssistEnabled = settings.waitingAssistEnabled !== false;
    this.distractorCount = clamp(Math.floor(Number(settings.distractorCount) || 0), 0, 2);
    this.playersPerTeam = clamp(Math.floor(Number(settings.playersPerTeam) || 3), 1, 3);
    this.duration = clamp(Number(settings.duration) || 90, 30, 180) * 1000;
    this.locked = settings.lockEntry === true;

    this.revision = 1;
    this.serial = 0;
    this.index = 0;
    this.phase = 'lobby';
    this.paused = false;
    this.elapsed = 0;
    this.deadline = 0;

    this.score = { red: 0, blue: 0 };
    this.history = [];
    this.result = null;

    this.players = new Map();
    this.queues = { red: [], blue: [] };
    this.active = { red: [], blue: [] };
    this.arenas = { red: null, blue: null };
    this.waitSubmissions = { red: new Map(), blue: new Map() };
    this.unlockedHints = { red: [], blue: [] };
    this.waitPromptTokens = [];

    this.currentBiome = this.biomeMode === 'savanna' ? 'savanna' : 'arctic';
    this.stampedeEvent = null;
    this.nextStampedeAt = 0;
    this.stampedeSeq = 0;
  }

  touch(now = Date.now()) {
    if (this.phase !== 'finished') {
      this.expires = Math.min(this.hardLimit, now + IDLE_MS);
    }
  }

  end(now = this.last) {
    this.phase = 'finished';
    this.paused = false;
    this.locked = true;
    this.active = { red: [], blue: [] };
    this.stampedeEvent = null;
    this.expires = Math.min(this.hardLimit, now + WRAP_UP_MS);
    this.revision++;
  }

  transfer(proof, now = Date.now()) {
    if (
      this.expires <= now ||
      this.phase === 'finished' ||
      (proof !== this.viewer && !Object.values(this.invites).includes(proof))
    ) {
      return null;
    }
    this.teacher = makeToken();
    this.touch(now);
    return this.teacher;
  }

  identify(key) {
    if (key === this.teacher) return { role: 'teacher', key };
    if (key === this.viewer) return { role: 'viewer' };
    const player = this.players.get(key);
    return player ? { role: 'player', player } : null;
  }

  isActivePlayer(player) {
    if (!player) return false;
    return this.active[player.team]?.some((p) => p.id === player.id) === true;
  }

  join(invite, name) {
    const group = Object.keys(this.invites).find((k) => this.invites[k] === invite);
    if (!group || this.locked || this.phase === 'finished' || this.players.size >= MAX_PLAYERS || this.expires <= Date.now()) {
      return null;
    }
    const team = group === 'random'
      ? (this.queues.red.length === this.queues.blue.length
          ? shuffle(TEAMS, this.rng)[0]
          : this.queues.red.length < this.queues.blue.length ? 'red' : 'blue')
      : group;
    const key = makeToken();
    const cleanedName = cleanString(name, 18) || String(this.players.size + 1).padStart(2, '0');
    const player = {
      id: randomUUID(),
      name: cleanedName,
      team,
      turns: 0,
      online: false,
    };
    this.players.set(key, player);
    this.queues[team].push(player);
    this.revision++;
    return key;
  }

  markOnline(player, online) {
    if (!player) return;
    player.online = Boolean(online);
    const arena = this.arenas[player.team];
    if (arena) {
      const entity = arena.players.find((p) => p.id === player.id);
      if (entity) {
        entity.online = player.online;
        if (!player.online) {
          entity.axisX = 0;
          entity.axisY = 0;
          entity.vx = 0;
          entity.vy = 0;
          entity.moving = false;
          entity.pushing = false;
        }
      }
    }
    if (this.phase === 'ready') {
      this.active[player.team] = this.pickActiveBatch(player.team);
    } else if (this.phase === 'play') {
      this.recomputeWaitingHints(player.team);
    }
  }

  getWaitingStats(team) {
    const onlineWaiters = this.queues[team].filter((p) => p.online && !this.isActivePlayer(p));
    const online = onlineWaiters.length;
    const required = online > 0 ? Math.ceil(online / 2) : 0;
    const submitted = onlineWaiters.filter((p) => this.waitSubmissions[team].has(p.id)).length;
    const unlockedCount = (this.unlockedHints[team] || []).filter(Boolean).length;
    return { online, submitted, required, unlockedCount, onlineWaiters };
  }

  recomputeWaitingHints(team) {
    if (!TEAMS.includes(team)) return;
    const card = this.deck[this.index];
    if (!this.waitingAssistEnabled || this.phase !== 'play' || !card) {
      this.unlockedHints[team] = [];
      return;
    }
    const { online, required, onlineWaiters } = this.getWaitingStats(team);
    if (online === 0) {
      this.unlockedHints[team] = [];
      return;
    }
    const submittedEntries = onlineWaiters
      .map((p) => this.waitSubmissions[team].get(p.id))
      .filter(Boolean);
    if (submittedEntries.length < required) {
      this.unlockedHints[team] = [];
      return;
    }
    this.unlockedHints[team] = card.tokens.map((word, idx) => (
      submittedEntries.every((entry) => entry.correctMask[idx] === true) ? word : null
    ));
  }

  pickActiveBatch(team) {
    if (!TEAMS.includes(team)) return [];
    return this.queues[team].filter((p) => p.online).slice(0, this.playersPerTeam);
  }

  resolveRoundBiome() {
    if (this.biomeMode === 'random') {
      return this.rng() < 0.5 ? 'arctic' : 'savanna';
    }
    return BIOMES.includes(this.biomeMode) ? this.biomeMode : 'arctic';
  }

  setupRound(customBatches = null) {
    this.serial++;
    this.phase = 'ready';
    this.paused = false;
    this.result = null;
    this.stampedeEvent = null;
    this.arenas = { red: null, blue: null };
    this.waitSubmissions = { red: new Map(), blue: new Map() };
    this.unlockedHints = { red: [], blue: [] };
    this.waitPromptTokens = [];
    this.active = {
      red: customBatches?.red
        ? customBatches.red.filter((p) => p && p.online && p.team === 'red').slice(0, this.playersPerTeam)
        : this.pickActiveBatch('red'),
      blue: customBatches?.blue
        ? customBatches.blue.filter((p) => p && p.online && p.team === 'blue').slice(0, this.playersPerTeam)
        : this.pickActiveBatch('blue'),
    };
  }

  startRound() {
    // Refresh empty/offline slots from queue if starting from lobby or ready
    for (const team of TEAMS) {
      const currentOnline = this.active[team].filter((p) => p.online && p.team === team);
      if (currentOnline.length > 0) {
        this.active[team] = currentOnline.slice(0, this.playersPerTeam);
      } else {
        this.active[team] = this.pickActiveBatch(team);
      }
    }
    if (!TEAMS.some((team) => this.active[team].length > 0)) return false;

    const card = this.deck[this.index];
    if (!card) return false;

    this.currentBiome = this.resolveRoundBiome();
    this.serial++;
    this.phase = 'play';
    this.paused = false;
    this.result = null;
    this.elapsed = 0;
    this.deadline = this.duration;
    this.stampedeEvent = null;
    this.stampedeSeq = 0;
    this.nextStampedeAt = this.currentBiome === 'savanna' && this.effectsEnabled ? 8000 : Infinity;
    this.waitSubmissions = { red: new Map(), blue: new Map() };
    this.unlockedHints = { red: [], blue: [] };
    this.waitPromptTokens = pickWaitingTokens(card, this.distractorCount, this.rng);

    // Seed identical layout options per arena (each arena gets fresh state for its own active players)
    this.arenas = {
      red: createArenaState(card, this.currentBiome, this.active.red, {
        team: 'red',
        effectsEnabled: this.effectsEnabled,
        distractorCount: this.distractorCount,
        rng: this.rng,
      }),
      blue: createArenaState(card, this.currentBiome, this.active.blue, {
        team: 'blue',
        effectsEnabled: this.effectsEnabled,
        distractorCount: this.distractorCount,
        rng: this.rng,
      }),
    };
    return true;
  }

  finishRound(winners = [], skipped = false) {
    this.phase = 'result';
    this.paused = false;
    this.stampedeEvent = null;
    const card = this.deck[this.index];
    for (const team of winners) {
      if (TEAMS.includes(team)) this.score[team] += 1;
    }
    const activeNames = {
      red: this.active.red.map((p) => p.name),
      blue: this.active.blue.map((p) => p.name),
    };
    this.result = {
      winners: [...winners],
      skipped: Boolean(skipped),
      answer: card?.en || '',
      zh: card?.zh || '',
      biome: this.currentBiome,
      activeNames,
    };
    this.history.push({
      index: this.index,
      cardId: card?.id || '',
      ...this.result,
    });

    // Rotate active players to the back of their team's queue in order
    for (const team of TEAMS) {
      const queue = this.queues[team];
      const batch = this.active[team];
      if (batch.length > 0) {
        const batchIds = new Set(batch.map((p) => p.id));
        const stayed = [];
        const rotated = [];
        for (const member of queue) {
          if (batchIds.has(member.id)) {
            if (!skipped) member.turns++;
            rotated.push(member);
          } else {
            stayed.push(member);
          }
        }
        this.queues[team] = [...stayed, ...rotated];
      }
      if (this.arenas[team]) {
        for (const p of this.arenas[team].players) {
          p.axisX = 0;
          p.axisY = 0;
        }
      }
    }

    this.active = { red: [], blue: [] };
    this.revision++;
  }

  applySettings(msg) {
    let changed = false;
    if (msg.biomeMode !== undefined && ['arctic', 'savanna', 'random'].includes(msg.biomeMode)) {
      this.biomeMode = msg.biomeMode;
      if (this.phase !== 'play') {
        this.currentBiome = this.biomeMode === 'savanna' ? 'savanna' : 'arctic';
      }
      changed = true;
    }
    if (typeof msg.effectsEnabled === 'boolean') {
      this.effectsEnabled = msg.effectsEnabled;
      changed = true;
    }
    if (typeof msg.waitingAssistEnabled === 'boolean') {
      this.waitingAssistEnabled = msg.waitingAssistEnabled;
      if (!this.waitingAssistEnabled) {
        this.unlockedHints = { red: [], blue: [] };
      } else if (this.phase === 'play') {
        this.recomputeWaitingHints('red');
        this.recomputeWaitingHints('blue');
      }
      changed = true;
    }
    if (msg.distractorCount !== undefined) {
      this.distractorCount = clamp(Math.floor(Number(msg.distractorCount) || 0), 0, 2);
      changed = true;
    }
    if (msg.playersPerTeam !== undefined) {
      this.playersPerTeam = clamp(Math.floor(Number(msg.playersPerTeam) || 3), 1, 3);
      if (this.phase === 'ready') {
        this.active = {
          red: this.pickActiveBatch('red'),
          blue: this.pickActiveBatch('blue'),
        };
      }
      changed = true;
    }
    if (msg.duration !== undefined) {
      this.duration = clamp(Number(msg.duration) || 90, 30, 180) * 1000;
      changed = true;
    }
    if (msg.grouping === 'split' || msg.grouping === 'random') {
      if (this.grouping !== msg.grouping) {
        this.grouping = msg.grouping;
        this.invites = this.grouping === 'split'
          ? { red: makeToken(), blue: makeToken() }
          : { random: makeToken() };
      }
      changed = true;
    }
    if (changed) this.revision++;
    return changed;
  }

  editDeck(msg) {
    if (this.phase === 'finished') return false;
    const firstEditable = this.index + (['lobby', 'ready'].includes(this.phase) ? 0 : 1);
    const op = msg.op;

    if (op === 'bank') {
      if (!Array.isArray(msg.deck) || msg.deck.length < 1) return false;
      const prefix = this.deck.slice(0, firstEditable);
      const roomLeft = Math.max(0, MAX_DECK - prefix.length);
      if (roomLeft < 1) return false;
      const incoming = validatePushDeck(msg.deck.slice(0, roomLeft));
      if (!incoming) return false;
      this.deck = [...prefix, ...incoming];
      if (this.index >= this.deck.length) this.index = Math.max(0, this.deck.length - 1);
      this.revision++;
      return true;
    }

    const i = msg.index;
    if (op === 'insert') {
      const insertAt = Number.isInteger(i) ? i : this.deck.length;
      if (insertAt < firstEditable || insertAt > this.deck.length || this.deck.length >= MAX_DECK) return false;
      const card = cleanPushCard(msg.card);
      if (!card) return false;
      this.deck.splice(insertAt, 0, card);
      this.revision++;
      return true;
    }

    if (!Number.isInteger(i) || i < firstEditable || i >= this.deck.length) return false;

    if (op === 'replace') {
      const card = cleanPushCard(msg.card);
      if (!card) return false;
      this.deck.splice(i, 1, card);
      this.revision++;
      return true;
    }
    if (op === 'remove') {
      if (this.deck.length <= 1) return false;
      this.deck.splice(i, 1);
      this.revision++;
      return true;
    }
    if (op === 'order') {
      if (!Number.isInteger(msg.to) || msg.to < firstEditable || msg.to >= this.deck.length) return false;
      this.deck.splice(msg.to, 0, this.deck.splice(i, 1)[0]);
      this.revision++;
      return true;
    }
    return false;
  }

  manageMember(msg) {
    const op = msg.op || msg.action;
    if (!op) return false;

    const findPlayerById = (id) => {
      for (const [key, p] of this.players.entries()) {
        if (p.id === id) return { key, player: p };
      }
      return null;
    };

    if (op === 'moveTeam') {
      if (this.phase === 'play' || this.phase === 'finished') return false;
      const found = findPlayerById(msg.id);
      if (!found) return false;
      const fromTeam = found.player.team;
      const toTeam = TEAMS.includes(msg.toTeam) ? msg.toTeam : (fromTeam === 'red' ? 'blue' : 'red');
      if (fromTeam === toTeam) return false;
      this.queues[fromTeam] = this.queues[fromTeam].filter((p) => p.id !== found.player.id);
      found.player.team = toTeam;
      this.queues[toTeam].push(found.player);
      if (this.phase === 'ready') {
        this.active.red = this.pickActiveBatch('red');
        this.active.blue = this.pickActiveBatch('blue');
      } else if (this.phase === 'play') {
        this.recomputeWaitingHints(fromTeam);
        this.recomputeWaitingHints(toTeam);
      }
      this.revision++;
      return true;
    }

    if (op === 'assignBatch') {
      const team = msg.team;
      if (!TEAMS.includes(team) || !Array.isArray(msg.ids)) return false;
      const queue = this.queues[team];
      const chosen = [];
      for (const id of msg.ids) {
        if (chosen.length >= this.playersPerTeam) break;
        const p = queue.find((m) => m.id === id && m.online);
        if (p && !chosen.includes(p)) chosen.push(p);
      }
      if (!chosen.length) return false;
      const chosenIds = new Set(chosen.map((p) => p.id));
      this.queues[team] = [...chosen, ...queue.filter((p) => !chosenIds.has(p.id))];
      if (this.phase === 'play') {
        const nextBatches = { ...this.active, [team]: chosen };
        this.setupRound(nextBatches);
        this.startRound();
      } else {
        this.active[team] = chosen;
      }
      this.revision++;
      return true;
    }

    if (op === 'skip') {
      const found = findPlayerById(msg.id);
      if (!found) return false;
      const team = found.player.team;
      const queue = this.queues[team];
      const pos = queue.findIndex((p) => p.id === found.player.id);
      if (pos < 0) return false;
      queue.push(...queue.splice(pos, 1));
      if (this.phase === 'ready') {
        this.active[team] = this.pickActiveBatch(team);
      }
      this.revision++;
      return true;
    }

    if (op === 'kick') {
      const found = findPlayerById(msg.id);
      if (!found) return false;
      const { key, player } = found;
      this.players.delete(key);
      this.queues[player.team] = this.queues[player.team].filter((p) => p.id !== player.id);
      this.active[player.team] = this.active[player.team].filter((p) => p.id !== player.id);
      const arena = this.arenas[player.team];
      if (arena) {
        const entity = arena.players.find((p) => p.id === player.id);
        if (entity) {
          entity.online = false;
          entity.axisX = 0;
          entity.axisY = 0;
        }
      }
      if (this.phase === 'ready') {
        this.active[player.team] = this.pickActiveBatch(player.team);
      } else if (this.phase === 'play') {
        this.waitSubmissions[player.team].delete(player.id);
        this.recomputeWaitingHints(player.team);
      }
      this.revision++;
      return true;
    }

    if (op === 'reorder') {
      if (this.phase === 'play' || this.phase === 'finished') return false;
      const team = msg.team;
      const queue = TEAMS.includes(team) ? this.queues[team] : null;
      if (!queue) return false;
      const oldIdx = queue.findIndex((p) => p.id === msg.id);
      if (oldIdx < 0 || !Number.isInteger(msg.to) || msg.to < 0 || msg.to >= queue.length) return false;
      queue.splice(msg.to, 0, queue.splice(oldIdx, 1)[0]);
      if (this.phase === 'ready') {
        this.active[team] = this.pickActiveBatch(team);
      }
      this.revision++;
      return true;
    }

    return false;
  }

  teacherAction(message, now) {
    if (this.phase === 'finished') {
      if (message.type === 'close') {
        this.expires = now;
        return;
      }
      if (message.type === 'retry') {
        const missed = this.history
          .filter((h) => !h.skipped && !h.winners.length)
          .map((h) => this.deck[h.index])
          .filter(Boolean);
        if (!missed.length) return;
        this.deck = missed;
        this.score = { red: 0, blue: 0 };
        this.index = 0;
        this.history = [];
        this.locked = false;
        this.setupRound();
        this.revision++;
        this.touch(now);
      }
      return;
    }

    switch (message.type) {
      case 'keep':
        break;
      case 'start': {
        if (!['lobby', 'ready'].includes(this.phase)) return;
        if (this.phase === 'lobby') this.setupRound();
        if (!this.startRound()) return;
        break;
      }
      case 'pause': {
        if (this.phase !== 'play') return;
        this.paused = true;
        for (const team of TEAMS) {
          for (const p of this.arenas[team]?.players || []) {
            p.axisX = 0;
            p.axisY = 0;
          }
        }
        break;
      }
      case 'resume': {
        if (this.phase !== 'play') return;
        this.paused = false;
        break;
      }
      case 'restart': {
        if (!['play', 'result'].includes(this.phase)) return;
        const keepActive = this.phase === 'play'
          ? { red: [...this.active.red], blue: [...this.active.blue] }
          : null;
        this.setupRound(keepActive);
        this.startRound();
        break;
      }
      case 'skip': {
        if (['ready', 'play'].includes(this.phase)) {
          this.finishRound([], true);
        } else {
          return;
        }
        break;
      }
      case 'next': {
        if (this.phase !== 'result') return;
        if (this.index + 1 >= this.deck.length) {
          this.end(now);
        } else {
          this.index++;
          this.setupRound();
        }
        break;
      }
      case 'end': {
        this.end(now);
        return;
      }
      case 'lock': {
        this.locked = typeof message.locked === 'boolean' ? message.locked : !this.locked;
        this.revision++;
        break;
      }
      case 'settings': {
        if (!this.applySettings(message)) return;
        break;
      }
      case 'edit': {
        if (!this.editDeck(message)) return;
        break;
      }
      case 'member': {
        if (!this.manageMember(message)) return;
        break;
      }
      default:
        return;
    }
    this.touch(now);
  }

  input(identity, msg, now = Date.now()) {
    if (!identity || !msg || typeof msg !== 'object' || now >= this.expires) return;

    if (identity.role === 'player') {
      const player = identity.player;
      if (!player?.online || this.phase !== 'play' || this.paused) {
        return;
      }
      if (msg.serial !== undefined && msg.serial !== this.serial) return;

      // Waiting players may ONLY send wait_submit when waitingAssistEnabled is on.
      // All other inputs (move / eject / disabled) are strictly dropped without touching idle timer.
      if (!this.isActivePlayer(player)) {
        if (msg.type !== 'wait_submit' || !this.waitingAssistEnabled) return;
        const card = this.deck[this.index];
        if (!card || !Array.isArray(msg.order) || msg.order.length !== card.tokens.length) return;
        const cleaned = msg.order.map((t) => cleanString(t, 36));
        const res = evaluateWaitingOrder(card, cleaned);
        if (!res) return;
        this.waitSubmissions[player.team].set(player.id, { order: cleaned, ...res });
        this.recomputeWaitingHints(player.team);
        this.revision++;
        this.touch(now);
        return;
      }

      this.tick(now);
      if (this.phase !== 'play' || this.paused || !this.isActivePlayer(player)) return;

      const arena = this.arenas[player.team];
      const entity = arena?.players.find((p) => p.id === player.id);
      if (!entity || !entity.online) return;

      if (msg.type === 'move') {
        const rawX = clamp(Number(msg.x) || 0, -1, 1);
        const rawY = clamp(Number(msg.y) || 0, -1, 1);
        const mag = Math.hypot(rawX, rawY);
        const scale = mag > 1 ? 1 / mag : 1;
        entity.axisX = rawX * scale;
        entity.axisY = rawY * scale;
        if (mag > 0.08) this.touch(now);
      } else if (msg.type === 'eject') {
        this.touch(now);
        ejectBlockForPlayer(arena, entity, this.elapsed);
      }
      return;
    }

    if (identity.role === 'teacher') {
      if (identity.key !== this.teacher) return;
      if (msg.serial !== undefined && msg.serial !== this.serial) return;
      this.tick(now);
      this.teacherAction(msg, now);
    }
  }

  tick(now = Date.now()) {
    if (now >= this.expires) return;
    let remaining = Math.max(0, now - this.last);
    this.last = now;
    if (this.paused || this.phase !== 'play') return;

    while (remaining > 0 && this.phase === 'play') {
      let stepMs = Math.min(20, remaining);
      if (this.deadline > this.elapsed) {
        stepMs = Math.min(stepMs, this.deadline - this.elapsed);
      }
      this.elapsed += stepMs;
      remaining -= stepMs;
      this.advance(stepMs);
    }
  }

  advance(stepMs) {
    const card = this.deck[this.index];
    if (!card) return;

    // Symmetrical Savanna Stampede scheduler (identical event for both Red & Blue)
    if (this.currentBiome === 'savanna' && this.effectsEnabled) {
      if (!this.stampedeEvent && this.elapsed >= this.nextStampedeAt) {
        const animal = this.stampedeSeq % 2 === 0
          ? (this.rng() < 0.55 ? 'rhino' : 'elephant')
          : (this.rng() < 0.55 ? 'elephant' : 'rhino');
        const side = this.rng() < 0.5 ? 'left' : 'right';
        const yRatio = Math.round(this.rng() * 1000) / 1000;
        const lane = yRatio < 0.34 ? 'top' : yRatio > 0.66 ? 'bottom' : 'mid';
        const speed = animal === 'elephant' ? ELEPHANT_SPEED : RHINO_SPEED;
        const chargeDuration = Math.ceil(((STAGE_W + 240) / speed) * 1000);
        this.stampedeSeq += 1;
        this.stampedeEvent = {
          id: this.stampedeSeq,
          animal,
          side,
          lane,
          yRatio,
          warningStart: this.elapsed,
          chargeStart: this.elapsed + STAMPEDE_WARN_MS,
          durationMs: STAMPEDE_WARN_MS + chargeDuration,
        };
      }
      if (
        this.stampedeEvent &&
        this.elapsed >= this.stampedeEvent.warningStart + this.stampedeEvent.durationMs
      ) {
        this.stampedeEvent = null;
        this.nextStampedeAt = this.elapsed + 12000 + Math.floor(this.rng() * 4000);
      }
    } else {
      this.stampedeEvent = null;
    }

    for (const team of TEAMS) {
      const arena = this.arenas[team];
      if (!arena) continue;
      stepArena(arena, stepMs, this.elapsed, {
        stampedeEvent: this.stampedeEvent,
        question: card,
      });
    }

    const winners = TEAMS.filter((team) => this.arenas[team]?.solved);
    if (winners.length > 0) {
      this.finishRound(winners, false);
      return;
    }

    if (this.elapsed >= this.deadline) {
      this.finishRound([], false);
    }
  }

  getPlayerQueueInfo(player) {
    const queue = this.queues[player.team] || [];
    const onlineQueue = queue.filter((p) => p.online);
    const list = onlineQueue.includes(player) ? onlineQueue : queue;
    const idx = list.findIndex((p) => p.id === player.id);
    const queuePos = idx >= 0 ? idx + 1 : 1;
    const isActive = this.isActivePlayer(player);
    const ahead = isActive ? 0 : Math.max(0, queuePos - 1);
    return {
      id: player.id,
      name: player.name,
      team: player.team,
      queuePos,
      ahead,
      batchSize: this.playersPerTeam,
    };
  }

  view(identity, options = {}) {
    if (!identity) return null;
    const card = this.deck[this.index] || null;
    const timeLeftMs = this.phase === 'play' ? Math.max(0, Math.round(this.deadline - this.elapsed)) : 0;

    if (identity.role === 'player') {
      const player = identity.player;
      const isActive = this.phase === 'play' && this.isActivePlayer(player);
      const playerInfo = this.getPlayerQueueInfo(player);

      if (!isActive) {
        const ws = this.getWaitingStats(player.team);
        const myEntry = this.waitSubmissions[player.team].get(player.id);
        const waitingTask = (this.waitingAssistEnabled && this.phase === 'play' && card)
          ? {
              serial: this.serial,
              index: this.index,
              biome: this.currentBiome,
              zh: card.zh,
              direction: card.direction,
              hint: card.hint,
              tokens: [...this.waitPromptTokens],
              answerTokens: [...card.tokens],
              acceptedVariants: card.acceptedVariants || [],
              slotCount: card.tokens.length,
              teamSubmittedCount: ws.submitted,
              teamOnlineWaiters: ws.online,
              teamRequiredCount: ws.required,
              unlockedCount: ws.unlockedCount,
              mySolved: Boolean(myEntry?.solved),
            }
          : null;
        // Waiting players receive NO arena block/player/stampede positions.
        return {
          role: 'player',
          isWaiting: true,
          waitingAssistEnabled: this.waitingAssistEnabled,
          biome: this.currentBiome,
          code: this.code,
          phase: this.phase,
          paused: this.paused,
          serial: this.serial,
          index: this.index,
          total: this.deck.length,
          score: { ...this.score },
          player: playerInfo,
          timeLeftMs: this.phase === 'play' ? Math.ceil(timeLeftMs / 1000) * 1000 : 0,
          waitingTask,
        };
      }

      const arena = this.arenas[player.team];
      const slotIdx = arena ? Math.max(0, arena.players.findIndex((p) => p.id === player.id)) % 3 : 0;
      const entity = arena?.players.find((p) => p.id === player.id);
      const slotsTotal = arena ? arena.slots.length : 0;
      const slotsFilled = arena ? arena.slots.filter((s) => s.blockId !== null).length : 0;
      const onlineActive = arena ? arena.players.filter((p) => p.online) : [];
      const submitReadyCount = onlineActive.filter((p) => isPointInSubmitZone(p.x, p.y, 4, player.team)).length;
      const inSubmitZone = entity ? isPointInSubmitZone(entity.x, entity.y, 4, player.team) : false;

      return {
        role: 'player',
        isWaiting: false,
        code: this.code,
        phase: this.phase,
        paused: this.paused,
        serial: this.serial,
        index: this.index,
        total: this.deck.length,
        biome: this.currentBiome,
        effectsEnabled: this.effectsEnabled,
        score: { ...this.score },
        timeLeftMs: Math.ceil(timeLeftMs / 1000) * 1000,
        player: { ...playerInfo, slotIndex: slotIdx },
        slotsFilled,
        slotsTotal,
        inSubmitZone,
        onlineActiveCount: onlineActive.length,
        submitReadyCount,
        submitChargeMs: arena && arena.submitChargeMs > 0 ? Math.round(arena.submitChargeMs / 100) * 100 : 0,
        prompt: card ? {
          zh: card.zh,
          mode: card.mode,
          direction: card.direction,
          hint: card.hint,
          image: card.image,
          audio: card.audio,
        } : null,
      };
    }

    const isControl = identity.role === 'teacher' && identity.key === this.teacher;
    const prompt = card
      ? {
          id: card.id,
          zh: card.zh,
          mode: card.mode,
          direction: card.direction,
          hint: card.hint,
          image: card.image,
          audio: card.audio,
          tokenCount: card.tokens.length,
          ...(isControl || this.phase === 'result' || this.phase === 'finished' ? { en: card.en } : {}),
        }
      : null;

    const previewActive = this.phase === 'lobby'
      ? { red: this.pickActiveBatch('red'), blue: this.pickActiveBatch('blue') }
      : this.active;

    const activeIds = {
      red: previewActive.red.map((p) => p.id),
      blue: previewActive.blue.map((p) => p.id),
    };

    const queues = {
      red: this.queues.red.map((p) => ({ id: p.id, name: p.name, team: p.team, turns: p.turns, online: p.online })),
      blue: this.queues.blue.map((p) => ({ id: p.id, name: p.name, team: p.team, turns: p.turns, online: p.online })),
    };

    const base = {
      role: isControl ? 'teacher' : 'viewer',
      control: isControl,
      code: this.code,
      phase: this.phase,
      paused: this.paused,
      serial: this.serial,
      index: this.index,
      total: this.deck.length,
      score: { ...this.score },
      biome: this.currentBiome,
      biomeMode: this.biomeMode,
      effectsEnabled: this.effectsEnabled,
      waitingAssistEnabled: this.waitingAssistEnabled,
      distractorCount: this.distractorCount,
      playersPerTeam: this.playersPerTeam,
      duration: Math.round(this.duration / 1000),
      grouping: this.grouping,
      queues,
      activeIds,
      invites: this.locked ? {} : { ...this.invites },
      locked: this.locked,
      expires: this.expires,
      hardLimit: this.hardLimit,
      idleWarn: this.expires - this.last <= 60000,
      timeLeftMs,
      prompt,
      result: this.result,
      arenas: {
        red: this.arenas.red
          ? {
              ...serializeArena(this.arenas.red, !isControl),
              unlockedHints: [...this.unlockedHints.red],
              waitingStats: (() => {
                const { online, submitted, required, unlockedCount } = this.getWaitingStats('red');
                return { online, submitted, required, unlockedCount };
              })(),
            }
          : null,
        blue: this.arenas.blue
          ? {
              ...serializeArena(this.arenas.blue, !isControl),
              unlockedHints: [...this.unlockedHints.blue],
              waitingStats: (() => {
                const { online, submitted, required, unlockedCount } = this.getWaitingStats('blue');
                return { online, submitted, required, unlockedCount };
              })(),
            }
          : null,
      },
    };

    if (!isControl) {
      return {
        ...base,
        projectorInvites: this.locked ? {} : { ...this.invites },
      };
    }

    const teacherView = {
      ...base,
      viewer: this.viewer,
      revision: this.revision,
    };
    if (options.includeDeck !== false) {
      teacherView.deck = this.deck;
      teacherView.history = this.history;
    }
    return teacherView;
  }
}
