// Run with node scripts/skyline_drive_test.mjs. No GPU or browser required.
import assert from 'node:assert/strict';
import { count, duration, newRound, rollCourse } from '../src/games/skyline/course.js';
import { newDrive, trackLength, sunset } from '../src/games/skyline/drive.js';

function checkRace(correct, hit, theme = sunset) {
  rollCourse();
  const drive = newDrive(theme);
  assert.equal(drive.speed, 100);
  assert.equal(drive.base, 100);
  assert.equal(drive.gateTime, 8);
  assert.equal(count, 10);
  assert.equal(duration, 102);
  assert.ok(Math.abs(drive.gate / 8 - 17.5 * theme.pace) < 1e-7);
  const round = newRound();
  assert.equal(new Set(round.map((q) => q.question)).size, 10);
  for (const q of round) {
    assert.equal(q.options.length, 3);
    assert.equal(q.options[q.lane], q.answer);
  }
  let expected = 100;
  let last = 0;
  function runTo(end) {
    const start = last;
    while (last < end) {
      const dt = Math.min(0.047, end - last);
      last = Math.min(end, last + dt);
      const prev = drive.s;
      const speed = drive.speed;
      drive.step(last, dt, () => (hit ? drive.obstacle.lane : (drive.obstacle.lane + 1) % 3));
      assert.ok(drive.s > prev);
      assert.ok(drive.speed <= 250 && drive.speed >= 50);
      assert.ok(Math.abs(drive.speed - speed) < 5);
    }
    assert.ok(end >= start);
  }
  for (let i = 0; i < count; i++) {
    const time = 8 + i * 10;
    assert.equal(drive.gateTime, time);
    const next = drive.gate;
    runTo(time);
    assert.ok(Math.abs(drive.s - next) < 1e-6);
    const ok = correct(i);
    drive.answer(ok, i + 1);
    expected = Math.max(60, Math.min(250, expected + (ok ? 15 : -20)));
    assert.equal(drive.base, expected);
    if (i === 9) break;
    const obstacle = drive.obstacle;
    assert.equal(obstacle.time, time + 3.25);
    runTo(obstacle.time);
    assert.ok(Math.abs(drive.s - obstacle.s) < 1e-6);
    assert.equal(drive.impact, hit ? obstacle : null);
    assert.equal(drive.obstacle, null);
    if (hit) expected = Math.max(60, expected - 10);
    assert.equal(drive.base, expected);
    assert.equal(drive.gateTime - drive.time, 6.75);
  }
  assert.equal(drive.obstacle, null);
  runTo(duration);
  assert.ok(trackLength(theme) > drive.s + 410);
  return drive;
}
const perfect = checkRace(() => true, false);
assert.equal(perfect.base, 250);
const misses = checkRace(() => false, true);
assert.equal(misses.base, 60);
checkRace(() => true, true);
checkRace((i) => i % 2 === 0, false);
checkRace(() => true, false, { ...sunset, pace: 3 });
console.log('PASS: ten crossings, obstacles, smooth speed and course bounds', {
  perfect: perfect.s,
  slow: misses.s,
  length: trackLength(),
});
