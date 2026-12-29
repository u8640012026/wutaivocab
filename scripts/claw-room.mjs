import { randomBytes, randomUUID } from 'node:crypto';
import {
  BUZZ_MS, DESCENT_MS, FIELD, LIFT_MS, TEAMS,
  clamp, grabTarget, shuffle,
} from '../src/features/teaching/claw/clawRules.js';

import { ballView, eject, releaseBall, spawnBalls, stepPool } from './claw-physics.mjs';

const TOKEN_LIFETIME = 4 * 60 * 60 * 1000;
export const makeToken = () => randomBytes(12).toString('base64url');

function newClaw(team) {
  return { x: team === 'red' ? -2.75 : 2.75, z: -1.95, state: 'idle', start: 0, end: 0,
    ball: null, extraBall: null, axisX: 0, axisZ: 0, lastMove: 0, target: null, coverage: 0, order: 0 };
}

import { validateDeck, editDeck, roundOptions } from './claw-options.mjs';

const IDLE_MS = 5 * 60000;
const WRAP_UP_MS = 5 * 60000;

export class ClawRoom {
  static create(settings) {
    const deck = validateDeck(settings?.deck, settings);
    if (!deck) return null;
    return new ClawRoom(deck, settings);
  }

  constructor(deck, settings) {
    this.deck = deck;
    this.invites = settings.grouping === 'split'
      ? { red: makeToken(), blue: makeToken() } : { random: makeToken() };
    this.code = makeToken().slice(0, 9);
    this.teacher = makeToken();
    this.viewer = makeToken();
    this.hardLimit = Date.now() + TOKEN_LIFETIME;
    this.touch(Date.now());
    this.revision = 1;
    this.history = [];
    this.auto = false;
    this.autoAt = 0;
    this.tally = { red: 0, blue: 0 };
    this.wrong = [];
    this.players = new Map();
    this.queues = { red: [], blue: [] };
    this.claws = { red: newClaw('red'), blue: newClaw('blue') };
    this.score = { red: 0, blue: 0 };
    this.chosen = { red: null, blue: null };
    this.buzz = settings.buzz === true;
    this.duration = clamp(Number(settings.duration) || 30, 10, 90) * 1000;
    this.index = 0;
    this.serial = 0;
    this.order = 0;
    this.phase = 'lobby';
    this.elapsed = 0;
    this.last = Date.now();
    this.deadline = 0;
    this.paused = false;
    this.locked = false;
    this.balls = [];
    this.result = null;
    this.pending = [];
  }

  touch(now) {
    if (this.phase !== 'finished') this.expires = Math.min(this.hardLimit, now + IDLE_MS);
  }

  end(now) {
    this.phase = 'finished';
    this.autoAt = 0;
    this.paused = false;
    this.locked = true;
    this.expires = Math.min(this.hardLimit, now + WRAP_UP_MS);
  }

  transfer(proof, now) {
    if (this.expires <= now || this.phase === 'finished' ||
      (proof !== this.viewer && !Object.values(this.invites).includes(proof))) return null;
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

  join(invite, name) {
    const group = Object.keys(this.invites).find((key) => this.invites[key] === invite);
    if (!group || this.locked || this.phase === 'finished' || this.players.size >= 40 || this.expires <= Date.now()) return null;
    const team = group === 'random'
      ? (this.queues.red.length === this.queues.blue.length ? shuffle(TEAMS)[0]
        : this.queues.red.length < this.queues.blue.length ? 'red' : 'blue') : group;
    const key = makeToken();
    const player = { id: randomUUID(), name: String(name || '').trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 18)
      || String(this.players.size + 1).padStart(2, '0'), team, turns: 0, online: false };
    this.players.set(key, player);
    this.queues[team].push(player);
    if (this.phase === 'ready' && !this.chosen[team]) this.chosen[team] = player;
    return key;
  }

  markOnline(player, online) {
    player.online = online;
    if (!online && this.chosen[player.team]?.id === player.id) {
      const claw = this.claws[player.team];
      claw.axisX = 0;
      claw.axisZ = 0;
      if (this.phase === 'reading' || this.phase === 'play') this.paused = true;
    }
  }

  startingPlayers() {
    return Object.fromEntries(TEAMS.map((team) => {
      const selected = this.phase === 'ready' ? this.chosen[team] : null;
      return [team, selected?.online ? selected : this.queues[team].find((player) => player.online) ?? null];
    }));
  }

  setupRound(players = this.startingPlayers()) {
    this.serial++;
    this.chosen = players;
    this.phase = 'ready';
    this.cheerCounts = { red: new Map(), blue: new Map() };
    this.cheer = { red: { ratio: 0, tier: 0 }, blue: { ratio: 0, tier: 0 } };
    this.paused = false;
    this.result = null;
    this.balls = [];
    this.pending = [];
    this.tally = {red:0,blue:0};
    this.wrong = [];
    this.claws = { red: newClaw('red'), blue: newClaw('blue') };
  }

  startRound() {
    if (!TEAMS.some((team) => this.chosen[team])) return;
    if (TEAMS.some((team) => this.chosen[team] && !this.chosen[team].online)) return;
    const card = this.deck[this.index];
    this.balls = spawnBalls(card, this.elapsed);
    this.tally = { red: 0, blue: 0 };
    this.wrong = [];
    this.autoAt = 0;
    this.buzz = card.buzz && !card.frenzy;
    this.duration = card.seconds * 1000;
    this.readingSeconds = card.frenzy ? 3 : card.read;
    this.cheerCounts = { red: new Map(), blue: new Map() };
    this.cheer = { red: { ratio: 0, tier: 0 }, blue: { ratio: 0, tier: 0 } };
    this.playStart = 0;
    for (const claw of Object.values(this.claws)) {
      claw.threshold = card.threshold;
      claw.extraBall = null;
    }
    this.phase = 'reading';
    this.readStart = this.elapsed;
    this.deadline = this.elapsed + this.readingSeconds * 1000;
    this.paused = false;
  }

  recomputeCheer(team) {
    const waiting = this.queues[team].filter((p) => p.online && p.id !== this.chosen[team]?.id);
    if (!waiting.length) {
      this.cheer[team] = { ratio: 0, tier: 0 };
      return;
    }
    const maxPerPlayer = Math.max(5, Math.round(this.readingSeconds * 5));
    let total = 0;
    for (const value of this.cheerCounts[team].values()) {
      total += value;
    }
    const ratio = clamp(total / (waiting.length * maxPerPlayer), 0, 1);
    const tier = ratio >= 1 ? 2 : ratio >= 3.8 / 5 ? 1 : 0;
    this.cheer[team] = { ratio, tier };
    const card = this.deck[this.index];
    this.claws[team].threshold = tier >= 2 ? 0.36 : card.threshold;
  }

  playAt(time) {
    this.phase = 'play';
    this.playStart = time;
    this.deadline = time + this.duration;
    for (const team of TEAMS) this.recomputeCheer(team);
  }

  finishRound(winners, skipped = false) {
    this.phase = 'result';
    const card = this.deck[this.index];
    const points = card.weight * (card.double ? 2 : 1);
    for (const team of winners) this.score[team] += points;
    this.result = { winners, answer: card.frenzy ? '' : card.options[card.answer], skipped, points };
    this.history.push({ index: this.index, ...this.result, wrong: this.wrong.slice(), tally: {...this.tally}, frenzy: card.frenzy });
    if (this.auto) this.autoAt = this.last + 5000;
    this.revision++;
    for (const team of TEAMS) {
      const queue = this.queues[team];
      const position = queue.findIndex((player) => player.id === this.chosen[team]?.id);
      if (position >= 0) {
        if (!skipped) queue[position].turns++;
        queue.push(...queue.splice(position, 1));
      }
      this.claws[team].axisX = 0;
      this.claws[team].axisZ = 0;
    }
    this.paused = false;
  }

  changePlayer(team, id) {
    if (!TEAMS.includes(team)) return;
    const queue = this.queues[team];
    const player = queue.find((entry) => entry.id === id && entry.online);
    if (!player) return;
    if (this.phase === 'ready') this.chosen[team] = player;
    if (['reading', 'play', 'settling'].includes(this.phase)) {
      this.setupRound({ ...this.chosen, [team]: player });
      this.startRound();
    }
    return true;
  }

  teacherAction(message) {
    if (this.phase === 'finished') {
      if (message.type === 'close') { this.expires = this.last; return; }
      if (message.type !== 'retry') return;
      const missed = this.history.filter(h=>!h.frenzy&&!h.skipped&&!h.winners.length).map(h=>this.deck[h.index]);
      if (!missed.length) return;
      this.deck = missed;
      this.score = {red:0,blue:0};
      this.index = 0;
      this.history = [];
      this.revision++;
      this.auto = false;
      this.setupRound();
      this.touch(this.last);
      return;
    }
    switch (message.type) {
      case 'keep':
        break;
      case 'auto':
        this.auto = !this.auto;
        this.autoAt = this.auto && this.phase === 'result' ? this.last + 5000 : 0;
        break;
      case 'edit':
        if (!editDeck(this, message)) return;
        break;
      case 'line': {
        const queue = TEAMS.includes(message.team) && this.queues[message.team];
        if (!queue || !['lobby','ready','result'].includes(this.phase)) return;
        const old = queue.findIndex(p => p.id === message.id);
        if (old < 0 || !Number.isInteger(message.to) || message.to < 0 || message.to >= queue.length) return;
        queue.splice(message.to, 0, queue.splice(old, 1)[0]);
        if (this.phase === 'ready') this.chosen[message.team] = queue.find(p => p.online) ?? null;
        break;
      }
      case 'start': {
        if (!['lobby', 'ready'].includes(this.phase)) return;
        const players = this.startingPlayers();
        if (!TEAMS.some((team) => players[team])) return;
        if (this.phase === 'lobby') this.setupRound(players);
        else this.chosen = players;
        this.startRound();
        break;
      }
      case 'next':
        if (this.phase !== 'result') return;
        this.autoAt = 0;
        if (this.index + 1 >= this.deck.length) this.end(this.last);
        else { this.index++; this.setupRound(); if (this.auto) this.autoAt = this.last + 4000; }
        break;
      case 'add':
        if (this.phase === 'reading' && !this.deck[this.index].frenzy) this.deadline += 2000;
        else if (this.phase === 'play') this.deadline += 5000;
        else return;
        break;
      case 'pause':
        if (!['reading', 'play', 'settling'].includes(this.phase)) return;
        this.paused = !this.paused;
        for (const claw of Object.values(this.claws)) { claw.axisX = 0; claw.axisZ = 0; }
        break;
      case 'restart':
        if (!['reading', 'play', 'settling'].includes(this.phase)) return;
        this.setupRound(this.chosen);
        this.startRound();
        break;
      case 'skip':
        if (['ready', 'reading', 'play', 'settling'].includes(this.phase)) this.finishRound([], true);
        break;
      case 'swap':
        if (!this.changePlayer(message.team, message.id)) return;
        break;
      case 'lock':
        if (this.phase !== 'finished') this.locked = !this.locked;
        break;
      case 'moveTeam': {
        if (!['lobby','ready','result'].includes(this.phase) || !TEAMS.includes(message.team)) return;
        const queue = this.queues[message.team];
        const position = queue.findIndex((player) => player.id === message.id);
        if (position < 0) return;
        const [player] = queue.splice(position, 1);
        player.team = message.team === 'red' ? 'blue' : 'red';
        this.queues[player.team].push(player);
        if (this.phase === 'ready') this.chosen = Object.fromEntries(TEAMS.map(t=>[t,this.queues[t].find(p=>p.online) ?? null]));
        break;
      }
      case 'end':
        this.end(this.last);
        break;
      default: return;
    }
    this.touch(this.last);
  }

  input(identity, message, now) {
    if (now >= this.expires) return;
    this.tick(now);
    if (identity.role === 'teacher') {
      if (identity.key === this.teacher && message.serial === this.serial) this.teacherAction(message);
      return;
    }
    const player = identity.player;
    if (!player?.online || this.paused || message.serial !== this.serial) return;
    // Waiting teammates send 1 single local cheer-charge summary packet per round.
    if (message.type === 'cheer' && this.chosen[player.team]?.id !== player.id) {
      const inWindow = this.phase === 'reading' || (this.phase === 'play' && this.elapsed - this.playStart <= 2500);
      if (!inWindow || this.cheerCounts[player.team].has(player.id)) return;
      const maxPerPlayer = Math.max(5, Math.round(this.readingSeconds * 5));
      const count = clamp(Math.floor(Number(message.count) || 0), 0, maxPerPlayer);
      this.cheerCounts[player.team].set(player.id, count);
      this.recomputeCheer(player.team);
      return;
    }
    if (this.chosen[player.team]?.id !== player.id) return;
    if (message.type === 'buzz' && this.phase === 'reading' && this.buzz && this.elapsed - this.readStart >= BUZZ_MS) {
      this.touch(now);
      this.playAt(this.elapsed);
      return;
    }
    if (this.phase !== 'play') return;
    const claw = this.claws[player.team];
    if (message.type === 'move' && ['idle','held'].includes(claw.state)) {
      const x = clamp(Number(message.x) || 0, -1, 1);
      const z = clamp(Number(message.z) || 0, -1, 1);
      if (x || z) this.touch(now);
      const scale = Math.max(1, Math.hypot(x, z));
      claw.axisX = x / scale;
      claw.axisZ = z / scale;
      claw.lastMove = this.elapsed;
    }
    if (message.type === 'grab' && claw.state === 'idle') {
      this.touch(now);
      const target = grabTarget(claw, this.balls);
      claw.axisX = 0; claw.axisZ = 0;
      claw.state = 'descending';
      claw.end = this.elapsed + DESCENT_MS;
      claw.start = this.elapsed;
      claw.target = target?.ball.id ?? null;
      claw.low = target?.ball.y ?? FIELD.ballRadius;
      claw.coverage = target?.coverage ?? 0;
      claw.order = this.order++;
    }
    if (message.type === 'drop' && claw.state === 'held') {
      const ball = this.balls.find((entry) => entry.id === claw.ball);
      this.touch(now);
      releaseBall(ball, claw, this.elapsed, this.order++);
      if (claw.extraBall != null) {
        const extra = this.balls.find((entry) => entry.id === claw.extraBall);
        if (extra && extra.state === 'held') {
          releaseBall(extra, { x: claw.x, z: claw.z, ball: extra.id }, this.elapsed, this.order++);
        }
        claw.extraBall = null;
      }
      claw.state = 'idle';
      claw.ball = null;
    }
  }

  tick(now) {
    if (now >= this.expires) return;
    if (this.auto && this.autoAt && now >= this.autoAt && !this.paused) {
      this.last = now;
      this.autoAt = 0;
      const before = this.expires;
      this.teacherAction({ type: this.phase === 'result' ? 'next' : 'start' });
      this.expires = Math.min(before, this.expires);
    }
    let remaining = Math.max(0, now - this.last);
    this.last = now;
    if (this.paused || !['reading', 'play', 'settling'].includes(this.phase)) return;
    while (remaining > 0 && this.phase !== 'result') {
      // Split at input and timer boundaries, including the last legal drop.
      let ms = Math.min(8, remaining);
      if (this.deadline > this.elapsed) ms = Math.min(ms, this.deadline - this.elapsed);
      for (const claw of Object.values(this.claws)) {
        if (claw.end > this.elapsed) ms = Math.min(ms, claw.end - this.elapsed);
      }
      this.elapsed += ms;
      remaining -= ms;
      this.advance(ms);
    }
  }

  advance(delta) {
    if (this.phase === 'reading' && this.elapsed >= this.deadline) this.playAt(this.deadline);
    if (this.phase === 'play' && this.elapsed >= this.deadline) this.phase = 'settling';
    if (this.phase === 'play') this.advanceClaws(delta);
    const card = this.deck[this.index];
    const landing = stepPool(this.balls, this.claws, this.elapsed, delta / 1000, card.frenzy);
    for (const ball of landing) {
      if (card.frenzy) {
        this.tally[ball.team]++;
        continue;
      }
      if (ball.option !== card.answer) {
        this.wrong.push({ team: ball.team, label: ball.label });
        eject(ball);
        continue;
      }
      if (this.phase === 'play') {
        this.finishRound([ball.team]);
        return;
      }
      if (!this.pending.includes(ball.team)) this.pending.push(ball.team);
    }
    if (this.phase === 'settling' && !this.balls.some(ball => ball.state === 'falling')) {
      const { red, blue } = this.tally;
      this.finishRound(card.frenzy ? (red === blue ? [] : [red > blue ? 'red' : 'blue']) : this.pending);
    }
  }

  advanceClaws(delta) {
    const descending = TEAMS.filter((team) => this.claws[team].state === 'descending' && this.elapsed >= this.claws[team].end)
      .sort((a, b) => this.claws[a].start - this.claws[b].start || this.claws[b].coverage - this.claws[a].coverage
        || this.claws[a].order - this.claws[b].order);
    for (const team of descending) {
      const claw = this.claws[team];
      const ball = this.balls.find((entry) => entry.id === claw.target && entry.state === 'pool');
      if (ball) {
        claw.ball = ball.id;
        claw.low = ball.y;
        ball.state = 'held';
        ball.team = team;
        claw.extraBall = null;
        // Frenzy + Apex Gold Claw (tier >= 2) allows grabbing a staggered second bonus ball
        const isFrenzy = Boolean(this.deck[this.index]?.frenzy);
        if (isFrenzy && (this.cheer?.[team]?.tier ?? 0) >= 2) {
          const extra = this.balls
            .filter((entry) => entry.id !== ball.id && entry.state === 'pool')
            .map((entry) => ({ entry, dist: Math.hypot(entry.x - claw.x, entry.z - claw.z) }))
            .filter((item) => item.dist <= 1.55)
            .sort((a, b) => a.dist - b.dist)[0]?.entry;
          if (extra) {
            claw.extraBall = extra.id;
            extra.state = 'held';
            extra.team = team;
          }
        }
      }
      Object.assign(claw, { state: 'lifting', start: claw.end, end: claw.end + LIFT_MS });
    }
    for (const team of TEAMS) {
      const claw = this.claws[team];
      if (claw.state === 'lifting' && this.elapsed >= claw.end) claw.state = claw.ball === null ? 'idle' : 'held';
      if (['idle', 'held'].includes(claw.state) && this.elapsed - claw.lastMove < 140) {
        const boost = (this.cheer?.[team]?.tier ?? 0) >= 1 ? 1.2 : 1;
        const distance = delta * 0.0033 * boost;
        claw.x = clamp(claw.x + claw.axisX * distance, -FIELD.x + 0.35, FIELD.x - 0.35);
        claw.z = clamp(claw.z + claw.axisZ * distance, -FIELD.z + 0.33, FIELD.z - 0.33);
      }
    }
  }

  view(identity) {
    const count = Object.fromEntries(TEAMS.map((team) => [team, this.queues[team].length]));
    const preparing = this.phase === 'lobby' || this.phase === 'ready';
    const starters = preparing ? this.startingPlayers() : this.chosen;
    const lineup = this.phase === 'ready' ? starters : this.chosen;
    const chosen = Object.fromEntries(TEAMS.map((team) => [team, lineup[team]?.name || null]));
    const readyTeams = preparing ? Object.values(starters).filter(Boolean).length : 0;
    const card = this.deck[this.index];
    const common = { frenzy: card.frenzy, points: card.weight * (card.double ? 2 : 1), tally: this.tally,
      auto: this.auto, autoSeconds: this.autoAt ? Math.max(0,Math.ceil((this.autoAt-this.last)/1000)) : 0,
      code: this.code, phase: this.phase, readyTeams, paused: this.paused, locked: this.locked, serial: this.serial,
      index: this.index, total: this.deck.length, score: this.score, count, chosen, result: this.result,
      readingSeconds: this.readingSeconds || (card.frenzy ? 3 : card.read),
      cheer: this.cheer || { red: { ratio: 0, tier: 0 }, blue: { ratio: 0, tier: 0 } },
      remaining: Math.max(0, this.deadline - this.elapsed) };
    if (identity.role === 'player') {
      const player = identity.player;
      const team = player.team;
      const turn = !['result', 'finished'].includes(this.phase) && lineup[team]?.id === player.id;
      const queue = this.queues[team].filter(member => member.online);
      const active = turn || this.phase !== 'result' && this.phase !== 'finished' ? lineup[team] : null;
      const waiting = active ? [active, ...queue.filter(member => member !== active)] : queue;
      const position = Math.max(1, waiting.indexOf(player) + 1);
      const nextUp = this.phase !== 'finished' && !turn && (this.phase === 'result'
        ? position === 1 && this.index + 1 < this.deck.length
        : position === 2 && this.index + 1 < this.deck.length || position === 1);
      const claw = this.claws[team];
      const buzz = this.buzz && this.phase === 'reading' && this.elapsed - this.readStart >= BUZZ_MS;
      // A waiting device has no live clock, joystick feedback, or current claw state.
      if (!turn) return { ...common, remaining: 0, tally:null, autoSeconds:0, team, name:player.name,
        position, turn, nextUp, canAct:false, canMove:false, action:'grab' };
      return { ...common, team, name: player.name, position, turn, nextUp,
        canMove: turn && !this.paused && this.phase === 'play' && ['idle', 'held'].includes(claw.state),
        action: this.phase === 'reading' && this.buzz ? 'buzz' : claw.ball === null ? 'grab' : 'drop',
        canAct: turn && !this.paused && (buzz || this.phase === 'play' && ['idle', 'held'].includes(claw.state)) };
    }
    const question = this.phase === 'reading' && !card.frenzy ? { zh: card.zh, en: card.en, direction: card.direction } : null;
    const scene = { time: this.elapsed, serial: this.serial, balls: this.balls.map(ballView),
      claws: this.claws, phase: this.phase };
    const nextNames = Object.fromEntries(TEAMS.map(t => [t, this.queues[t].find(player=>player.online && (this.phase==='result' || player !== starters[t]))?.name]));
    const publicView = { ...common, scene, question, nextNames, starters: Object.fromEntries(TEAMS.map(t=>[t,starters[t]?.name])) };
    if (identity.role !== 'teacher' || identity.key !== this.teacher) return { ...publicView, projectorInvites: this.locked ? {} : this.invites };
    return { ...publicView, control: true, invites: this.locked ? {} : this.invites, viewer: this.viewer,
      expires: this.expires, hardLimit:this.hardLimit, expireSoon: this.expires - this.last <= 60000, revision: this.revision, rules: roundOptions(card),
      queue: this.queues, activeIds: Object.fromEntries(TEAMS.map((team) => [team, lineup[team]?.id ?? null])) };
  }
}
