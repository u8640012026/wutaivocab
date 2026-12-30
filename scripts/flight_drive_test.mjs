// node scripts/flight_drive_test.mjs
import assert from 'node:assert/strict';
import { createCourse, newRound, count, firstGate, interval, duration, rampLength } from '../src/games/skyline/course.js';
import { newDrive, sunset, maxSpeed } from '../src/games/skyline/drive.js';

const launch = firstGate + (count - 1) * interval;
const solarStart = launch + 6;
assert.equal(solarStart + duration, 206);
assert.equal(solarStart + firstGate, 112);

for (let run = 0; run < 100; run++) {
  const round = newRound(2 * count);
  assert.equal(new Set(round.map(q => q.question)).size, 20);
  for (const q of round) {
    assert.equal(new Set(q.options).size, 3);
    assert.equal(q.options[q.lane], q.answer);
  }
  const city = createCourse();
  const space = createCourse();
  const drive = newDrive({ ...sunset, course: city });
  for (let i = 1; i <= count; ++i) {
    const t = drive.gateTime;
    drive.step(t, t - drive.time, () => -1);
    drive.answer(run === 0 || Math.random() > 0.4, i);
  }
  if (run === 0) assert.equal(drive.base, maxSpeed);
  assert.equal(drive.obstacle, null);
  const end = Math.floor(drive.s);
  const entry = city.elevation(end);
  const sample = end + rampLength;
  const original = space.elevation(sample);
  city.setLaunch(end);
  assert.equal(city.elevation(end), entry);
  assert.ok(city.elevation(sample) > entry + 20);
  assert.equal(space.elevation(sample), original);
  const solar = newDrive({ ...sunset, pace: 2.65, course: space }, drive);
  assert.equal(solar.speed, drive.speed);
  assert.equal(solar.base, drive.base);
  assert.equal(solar.s, 0);
  assert.equal(solar.gateTime, firstGate);
}
console.log('PASS: 100 flight rounds, unique questions, isolated roads and speed carryover');
