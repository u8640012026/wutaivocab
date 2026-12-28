import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ClawRoom } from './claw-room.mjs';
import { spawnBalls } from './claw-physics.mjs';
import { layoutLabel } from '../src/features/teaching/claw/clawText.js';
import { coverageAt, DESCENT_MS, DROP_MS, EXIT, grabTarget, GRAB_THRESHOLD, LIFT_MS } from '../src/features/teaching/claw/clawRules.js';

function match({ buzz = false, teams = ['red', 'blue'], grouping = 'split' } = {}) {
  const deck = Array.from({ length: 10 }, () => ({ zh: 'A B _', en: 'A B _', options: ['A', 'C', 'D', 'E'], answer: 1 }));
  const room = ClawRoom.create({ deck, buzz, duration: 10, grouping });
  const teacher = room.identify(room.teacher);
  const players = {};
  for (const team of teams) {
    const identity = room.identify(room.join(room.invites[team], team === 'red' ? 'Red' : 'Blue'));
    players[team] = identity;
    room.markOnline(identity.player, true);
  }
  let now = room.last;
  const step = (ms) => { now += ms; room.tick(now); };
  const send = (role, type, extra = {}) => room.input(role, { type, serial: room.serial, ...extra }, now);
  send(teacher, 'start');
  return { room, teacher, ...players, step, send };
}

test('an empty room or disconnected player cannot start a solo round', () => {
  const { room, teacher, send } = match({ teams: [] });
  assert.equal(room.phase, 'lobby');
  const solo = room.identify(room.join(room.invites.blue, 'Solo'));
  send(teacher, 'start');
  assert.equal(room.view(teacher).readyTeams, 0);
  assert.equal(room.phase, 'lobby');
  room.markOnline(solo.player, true);
  assert.equal(room.view(teacher).readyTeams, 1);
  send(teacher, 'start');
  assert.equal(room.phase, 'reading');
});

test('either solo claw can play, score and start another round, including random QR', () => {
  for (const entry of ['red', 'blue', 'random']) {
    const game = match({ teams: [entry], grouping: entry === 'random' ? 'random' : 'split' });
    const { room, teacher, step, send } = game;
    const solo = game[entry];
    const team = solo.player.team;
    const other = team === 'red' ? 'blue' : 'red';
    assert.equal(room.view(solo).canMove, false);
    assert.equal(room.chosen[other], null);
    step(7000);
    assert.equal(room.view(solo).canMove, true);
    const target = room.balls.find((ball) => ball.option === 1);
    Object.assign(room.claws[team], { x: target.x, z: target.z });
    send(solo, 'grab');
    step(DESCENT_MS + LIFT_MS);
    assert.equal(room.view(solo).action, 'drop');
    Object.assign(room.claws[team], { x: team === 'red' ? -EXIT.x : EXIT.x, z: EXIT.z });
    send(solo, 'drop');
    step(DROP_MS);
    assert.deepEqual(room.result.winners, [team]);
    assert.equal(room.score[team], 1);
    assert.equal(room.score[other], 0);
    send(teacher, 'next');
    assert.equal(room.view(teacher).readyTeams, 1);
    send(teacher, 'start');
    assert.equal(room.index, 1);
    assert.equal(room.phase, 'reading');
    assert.equal(room.view(solo).turn, true);
  }
});

test('a second team joining during solo play waits for the next round', () => {
  const { room, teacher, red, step, send } = match({ teams: ['red'] });
  step(7000);
  // Late join is open by default during play; new players join the queue for the next round.
  const blue = room.identify(room.join(room.invites.blue, 'Blue'));
  room.markOnline(blue.player, true);
  assert.equal(room.view(blue).canMove, false);
  assert.equal(room.view(red).canMove, true);
  step(10000);
  send(teacher, 'next');
  assert.equal(room.view(teacher).readyTeams, 2);
  send(teacher, 'start');
  step(7000);
  assert.equal(room.view(blue).canMove, true);
  assert.equal(room.view(red).canMove, true);
});

function attach(room, player, ball, x) {
  const team = player.player.team;
  Object.assign(room.claws[team], { x, z: EXIT.z, ball: ball.id, state: 'held' });
  Object.assign(ball, { state: 'held', team });
}

test('reading waits seven seconds, teacher adds two, and buzz unlocks both only after two seconds', () => {
  const { room, step, send, red, blue, teacher } = match({ buzz: true });
  assert.equal(room.view(teacher).remaining, 7000);
  send(teacher, 'add');
  assert.equal(room.view(teacher).remaining, 9000);
  step(1999);
  send(red, 'buzz');
  assert.equal(room.phase, 'reading');
  assert.equal(room.view(blue).canAct, false);
  step(1);
  send(red, 'buzz');
  assert.equal(room.phase, 'play');
  assert.equal(room.view(red).canMove, true);
  assert.equal(room.view(blue).canMove, true);
  assert.equal(room.view(red).action, 'grab');
  assert.equal(room.view(teacher).question, null);
  assert.equal(room.view(teacher).scene.balls.some((ball) => 'option' in ball), false);
});

test('grab coverage excludes a 15 percent overlap and selects the most-covered ball', () => {
  const claw = { x: 0, z: 0 };
  const glancing = { id: 3, x: 0.89, z: 0, state: 'pool' };
  const centered = { id: 5, x: 0, z: 0, state: 'pool' };
  const eligible = { id: 2, x: 0.24, z: 0, state: 'pool' };
  assert.ok(Math.abs(coverageAt(claw, glancing) - 0.15) < 0.05);
  assert.equal(grabTarget(claw, [glancing]), null);
  assert.ok(coverageAt(claw, eligible) > GRAB_THRESHOLD);
  assert.equal(grabTarget(claw, [glancing, eligible, centered]).ball, centered);
});

test('earliest eligible claw gets the shared ball and a miss leaves Grab active', () => {
  const { room, step, send, red, blue } = match();
  step(7000);
  const ball = room.balls[0];
  for (const side of [red, blue]) Object.assign(room.claws[side.player.team], { x: ball.x, z: ball.z });
  send(blue, 'grab');
  step(5);
  send(red, 'grab');
  step(DESCENT_MS + LIFT_MS);
  assert.equal(room.claws.blue.ball, ball.id);
  assert.equal(room.claws.red.ball, null);
  assert.equal(room.view(blue).action, 'drop');
  assert.equal(room.view(red).action, 'grab');
  assert.equal(room.view(red).canAct, true);
});

test('wrong exit returns the ball, then first ordinary valid delivery settles only once', () => {
  const { room, step, send, red, blue } = match();
  step(7000);
  const correct = room.balls.filter((ball) => ball.option === 1);
  attach(room, red, correct[0], EXIT.x);
  send(red, 'drop');
  assert.equal(room.view(red).action, 'grab');
  step(DROP_MS);
  assert.equal(correct[0].state, 'pool');
  assert.ok(correct[0].vy > 0 && correct[0].vz < 0);
  assert.deepEqual(room.score, { red: 0, blue: 0 });
  step(650);
  attach(room, red, correct[0], -EXIT.x);
  attach(room, blue, correct[1], EXIT.x);
  send(blue, 'drop');
  send(red, 'drop');
  step(DROP_MS + 60);
  assert.deepEqual(room.score, { red: 0, blue: 1 });
  assert.deepEqual(room.result.winners, ['blue']);
  step(7000);
  assert.equal(room.score.blue, 1);
});

test('dropping on another ball moves it and propagates to a third ball', () => {
  const { room, step, send, red } = match();
  step(7000);
  const [held, middle, last] = room.balls;
  room.balls = [held, middle, last];
  Object.assign(middle, { x: 0, z: 0 });
  Object.assign(last, { x: 1.0, z: 0 });
  attach(room, red, held, -0.35);
  room.claws.red.z = 0;
  send(red, 'drop');
  step(490);
  assert.ok(last.x > 1.04 && middle.x > 0 && held.x < -0.35);
  assert.ok(Math.abs(last.tilt) <= Math.PI / 12);
  step(1600);
  assert.ok(Math.abs(last.tilt) < 0.005);
  assert.equal(held.state, 'pool');
  assert.deepEqual(room.score, { red: 0, blue: 0 });
});

test('removing support causes a stack to fall, with no grabbing through the upper ball', () => {
  const { room, step } = match();
  step(7000);
  const [lower, upper] = room.balls;
  room.balls = [lower, upper];
  Object.assign(lower, { x: 0, z: 0, y: 0.485 });
  Object.assign(upper, { x: 0, z: 0, y: 1.455 });
  step(90);
  assert.ok(upper.y > 1.44);
  assert.equal(grabTarget({ x: 0, z: 0 }, room.balls).ball, upper);
  room.balls.shift();
  step(900);
  assert.ok(upper.y < 0.50);
});

test('letters use self-righting capsules and upper grade options mix materials', () => {
  const { room, step, send, red } = match();
  step(7000);
  assert.equal(room.balls.length, 22);
  assert.ok(room.balls.every(b => b.kind === 'capsule'));
  const blank = room.balls.find(b => !b.label);
  Object.assign(room.claws.red, { x: blank.x, z: blank.z });
  send(red, 'grab');
  step(DESCENT_MS + LIFT_MS);
  assert.equal(room.claws.red.ball, blank.id);
  Object.assign(room.claws.red, { x: -EXIT.x, z: EXIT.z });
  send(red, 'drop');
  step(DROP_MS);
  assert.ok(blank.vy > 0);
  assert.equal(room.score.red, 0);
  const mixed = spawnBalls({ options: ['apple', 'book', 'surf the Internet', 'dog'] }, 0);
  assert.deepEqual(new Set(mixed.filter(b => b.label).map(b => b.kind)), new Set(['candy', 'capsule', 'plush']));
  assert.ok(mixed.filter(b => b.label.includes(' ')).every(b => b.kind !== 'candy'));
});

test('two-line labels break only at spaces and reject illegible options', () => {
  const measure = text => text.length * 0.56;
  assert.deepEqual(layoutLabel('surf the Internet', measure).lines, ['surf the', 'Internet']);
  assert.equal(layoutLabel('supercalifragilistic', measure), null);
  assert.equal(layoutLabel('basketball', measure).lines.length, 1);
});

test('at the deadline both released balls can score, a held ball cannot', () => {
  for (const releaseBlue of [true, false]) {
    const { room, step, send, red, blue } = match();
    step(7000);
    const correct = room.balls.filter((ball) => ball.option === 1);
    step(9900);
    attach(room, red, correct[0], -EXIT.x);
    attach(room, blue, correct[1], EXIT.x);
    send(red, 'drop');
    if (releaseBlue) send(blue, 'drop');
    step(100);
    assert.equal(room.phase, 'settling');
    assert.equal(room.view(red).canMove, false);
    assert.equal(room.view(blue).canAct, false);
    send(blue, 'drop');
    step(DROP_MS);
    assert.deepEqual(room.score, { red: 1, blue: releaseBlue ? 1 : 0 });
    assert.equal(room.phase, 'result');
  }
});

test('roles, serial, pause, and per-team rotation control actions', () => {
  const { room, step, send, red, blue, teacher } = match();
  room.locked = false;
  const visitor = room.identify(room.join(room.invites.red, 'Next'));
  room.markOnline(visitor.player, true);
  step(7000);
  assert.equal(room.view(visitor).nextUp, true);
  assert.equal(room.view(visitor).position, 2);
  assert.equal(room.view(visitor).canAct, false);
  send(visitor, 'move', { x: 1 });
  send(blue, 'move', { x: 1, serial: room.serial - 1 });
  assert.equal(room.claws.red.axisX, 0);
  assert.equal(room.claws.blue.axisX, 0);
  room.markOnline(red.player, false);
  assert.equal(room.paused, true);
  room.markOnline(red.player, true);
  assert.equal(room.view(red).position, 1);
  send(teacher, 'pause');
  assert.equal(room.paused, false);
  send(teacher, 'skip');
  assert.equal(room.view(red).turn, false);
  assert.equal(room.view(visitor).nextUp, true);
  assert.equal(room.view(visitor).position, 1);
  send(teacher, 'next');
  assert.equal(room.view(visitor).turn, true);
  assert.equal(room.view(red).nextUp, true);
  assert.equal(room.view(teacher).chosen.red, 'Next');
  assert.equal(room.view(teacher).chosen.blue, 'Blue');
});

test('two claws can cross independently on both axes', () => {
  const { room, step, send, red, blue } = match();
  step(7000);
  for (let i = 0; i < 12; i++) {
    send(red, 'move', { x: 1, z: 0.8 });
    send(blue, 'move', { x: -1, z: 0.2 });
    step(100);
  }
  assert.ok(room.claws.red.x > room.claws.blue.x);
  assert.ok(room.claws.red.z > room.claws.blue.z + 1);
});

test('two-stage cheer charge unlocks gold arm at 3.8*T and apex gold claw at 5*T', () => {
  const { room, teacher, send, step } = match();
  const r2 = room.identify(room.join(room.invites.red, 'R2'));
  const b2 = room.identify(room.join(room.invites.blue, 'B2'));
  room.markOnline(r2.player, true);
  room.markOnline(b2.player, true);
  // Reading is 7s -> 3.8*7 = 26.6 (27 taps = tier 1), 5*7 = 35 (tier 2)
  assert.equal(room.view(teacher).readingSeconds, 7);
  send(r2, 'cheer', { count: 27 });
  send(b2, 'cheer', { count: 999 }); // clamped to 35
  // Duplicate packet ignored
  send(r2, 'cheer', { count: 35 });
  step(7000);
  assert.equal(room.view(teacher).cheer.red.tier, 1);
  assert.equal(room.view(teacher).cheer.blue.tier, 2);
  assert.equal(room.claws.blue.threshold, 0.36);
  assert.ok(room.claws.red.threshold > 0.36);
  // Resets on next round
  step(10000);
  send(teacher, 'next');
  assert.equal(room.view(teacher).cheer.red.tier, 0);
  assert.equal(room.view(teacher).cheer.blue.tier, 0);
});
