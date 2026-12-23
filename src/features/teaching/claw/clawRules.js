export const TEAMS = ['red', 'blue'];
export const FIELD = { x: 4.45, z: 2.55, ballRadius: 0.485, clawRadius: 0.63 };
export const EXIT = { x: 3.66, z: 1.83, width: 1.20, depth: 1.02 };
export const GRAB_THRESHOLD = 0.55;
export const READ_MS = 7000;
export const BUZZ_MS = 2000;
export const DESCENT_MS = 410;
export const LIFT_MS = 460;
export const DROP_MS = 440;
export const CARRY_HEIGHT = 2.32;
export const JAW_OFFSET = 0.55;

export function clawPose(claw, time) {
  const p = clamp((time - claw.start) / Math.max(1, claw.end - claw.start), 0, 1);
  const depth = claw.state === 'descending' ? p ** 2 : claw.state === 'lifting' ? (1 - p) ** 2 : 0;
  return {
    height: CARRY_HEIGHT - depth * (CARRY_HEIGHT - (claw.low ?? FIELD.ballRadius)),
    closed: claw.state === 'descending' ? clamp((p - 0.76) / 0.24, 0, 1)
      : Number(claw.state === 'held' || (claw.state === 'lifting' && claw.ball !== null)),
    depth,
  };
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function isDirectionalLetter(label) {
  return /^[bdpqmwun]$/.test(label);
}

export function exitAt(x, z) {
  if (Math.abs(z - EXIT.z) > EXIT.depth / 2) return null;
  if (Math.abs(Math.abs(x) - EXIT.x) > EXIT.width / 2) return null;
  return x < 0 ? 'red' : 'blue';
}

export function coverageAt(claw, ball) {
  const distance = Math.hypot(claw.x - ball.x, claw.z - ball.z);
  const r = FIELD.ballRadius;
  const R = FIELD.clawRadius;
  if (distance <= R - r) return 1;
  if (distance >= R + r) return 0;
  const first = (distance ** 2 + r ** 2 - R ** 2) / (2 * distance * r);
  const second = (distance ** 2 + R ** 2 - r ** 2) / (2 * distance * R);
  const lens = r ** 2 * (Math.acos(first) - first * Math.sqrt(1 - first ** 2))
    + R ** 2 * (Math.acos(second) - second * Math.sqrt(1 - second ** 2));
  return lens / (Math.PI * r ** 2);
}

export function grabTarget(claw, balls) {
  let best = null;
  for (const ball of balls) {
    if (ball.state !== 'pool') continue;
    const coverage = coverageAt(claw, ball);
    if (coverage < (claw.threshold ?? GRAB_THRESHOLD)) continue;
    if (balls.some((top) => top.state === 'pool' && top.y > ball.y + FIELD.ballRadius
      && Math.hypot(top.x - ball.x, top.z - ball.z) < FIELD.ballRadius * 1.6)) continue;
    if (!best || coverage > best.coverage || (coverage === best.coverage && ball.id < best.ball.id)) {
      best = { ball, coverage };
    }
  }
  return best;
}

export function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}
