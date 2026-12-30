import { incline, heading, count, firstGate, interval, duration } from './course.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const vehicles = { gt: { label: 'Street GT', paint: 0xff7103 } };
export const transitions = ['portal', 'jump', 'fog'];
export const sunset = { pace: 2.25, vehicle: vehicles.gt, exits: transitions };

export const startSpeed = 100,
  maxSpeed = 250,
  correctGain = 15;
const surge = 1.09;
const cruise = (base, theme) => (17.5 + (base - startSpeed) * 0.052) * theme.pace;

// Bound even a perfect run, including the post-gate surge and the far clip plane.
export function trackLength(theme = sunset) {
  let distance = firstGate * cruise(startSpeed, theme);
  for (let i = 1; i <= count; i++) {
    const seconds = i === count ? duration - firstGate - (count - 1) * interval : interval;
    const speed = cruise(Math.min(maxSpeed, startSpeed + i * correctGain), theme);
    distance += speed * (seconds + 0.75 * (surge - 1));
  }
  return Math.ceil((distance + 450) / 608) * 608;
}

// World units per second belong to the scenery. A future space course can
// choose its own world scale without changing rewards or the question clock.
export function newDrive(theme = sunset, previous) {
  const car = {
    time: 0,
    base: previous?.base ?? startSpeed,
    boost: 0,
    speed: previous?.speed ?? startSpeed,
    s: 0,
    gateTime: firstGate,
    obstacle: null,
    impact: null,
    noticeUntil: 0,
    brakingUntil: 0,
  };
  let origin = 0,
    startTime = 0,
    from = cruise(car.base, theme),
    to = from;
  const speedAt = (t) => to + (from - to) * Math.exp(-t / 0.75);
  const travel = (t) => to * t + (from - to) * 0.75 * (1 - Math.exp(-t / 0.75));
  function change(time, delta) {
    origin += travel(time - startTime);
    from = speedAt(time - startTime);
    startTime = time;
    car.base = clamp(car.base + delta, 60, maxSpeed);
    to = cruise(car.base, theme);
    if (delta > 0) from = to * surge;
    // Apply a short braking impulse, including at the minimum cruise speed.
    if (delta < 0) from *= 0.73;
    car.gate = origin + travel(car.gateTime - time);
  }
  change(0, 0);
  car.answer = (correct, number) => {
    const time = car.gateTime;
    car.gateTime += interval;
    change(time, correct ? correctGain : -20);
    if (correct) car.boost = 1;
    car.impact = null;
    car.obstacle =
      number < count
        ? {
            lane: Math.floor(Math.random() * 3),
            s: origin + travel(3.25),
            time: time + 3.25,
          }
        : null;
    if (!correct) car.brakingUntil = time + 1.45;
  };
  car.step = (time, dt, offsetAt) => {
    car.time = time;
    car.boost *= Math.exp(-dt / 0.56);
    const obstacle = car.obstacle;
    if (obstacle && time >= obstacle.time) {
      if (offsetAt(obstacle.time) === obstacle.lane) {
        car.impact = obstacle;
        change(obstacle.time, -10);
        car.noticeUntil = time + 1.25;
      }
      car.obstacle = null;
    }
    car.s = origin + travel(time - startTime);
    const angle = theme.course?.heading ?? heading;
    const grade = (theme.course?.incline ?? incline)(car.s);
    const curve = Math.abs(angle(car.s + 9) - angle(car.s - 4));
    const desired = car.base - 48 * grade - 42 * curve;
    const slowdown = time < car.noticeUntil ? 12 : time < car.brakingUntil ? 9 : 0;
    const target = clamp(desired - slowdown, 50, maxSpeed);
    car.speed += (target - car.speed) * (1 - Math.exp(-dt / 0.65));
  };
  return car;
}
