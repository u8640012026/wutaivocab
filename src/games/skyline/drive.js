import { incline, heading, count, firstGate, interval } from './course';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const vehicles = { gt: { label: 'Street GT', paint: 0xff7103 } };
export const transitions = ['portal', 'jump', 'fog'];
export const sunset = { pace: 1, vehicle: vehicles.gt, exits: transitions };

// World units per second belong to the scenery. A future space course can
// choose its own world scale without changing rewards or the question clock.
export function newDrive(theme = sunset) {
  const car = {
    time: 0,
    base: 60,
    speed: 60,
    s: 0,
    gateTime: firstGate,
    obstacle: null,
    noticeUntil: 0,
    brakingUntil: 0,
  };
  let origin = 0,
    startTime = 0,
    from = 10.5 * theme.pace,
    to = from;
  const speedAt = (t) => to + (from - to) * Math.exp(-t / 0.75);
  const travel = (t) => to * t + (from - to) * 0.75 * (1 - Math.exp(-t / 0.75));
  function change(time, delta) {
    origin += travel(time - startTime);
    from = speedAt(time - startTime);
    startTime = time;
    car.base = clamp(car.base + delta, 60, 250);
    to = (10.5 + (car.base - 60) * 0.065) * theme.pace;
    // Apply a short braking impulse, including at the minimum cruise speed.
    if (delta < 0) from *= 0.73;
    car.gate = origin + travel(car.gateTime - time);
  }
  change(0, 0);
  car.answer = (correct, number) => {
    const time = car.gateTime;
    car.gateTime += interval;
    change(time, correct ? 10 : -20);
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
    const obstacle = car.obstacle;
    if (obstacle && time >= obstacle.time) {
      if (offsetAt(obstacle.time) === obstacle.lane) {
        change(obstacle.time, -10);
        car.noticeUntil = time + 1.25;
      }
      car.obstacle = null;
    }
    car.s = origin + travel(time - startTime);
    const grade = incline(car.s);
    const curve = Math.abs(heading(car.s + 9) - heading(car.s - 4));
    const desired = car.base - 48 * grade - 42 * curve;
    const slowdown = time < car.noticeUntil ? 12 : time < car.brakingUntil ? 9 : 0;
    const target = clamp(desired - slowdown, 50, 250);
    car.speed += (target - car.speed) * (1 - Math.exp(-dt / 0.65));
  };
  return car;
}
