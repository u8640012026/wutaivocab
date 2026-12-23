import {
  CARRY_HEIGHT, DROP_MS, EXIT, FIELD, TEAMS, clamp, clawPose, exitAt, shuffle,
} from '../src/features/teaching/claw/clawRules.js';

const R = FIELD.ballRadius;
const G = 2 * (CARRY_HEIGHT - R) / (DROP_MS / 1000) ** 2;
const springLimit = Math.PI / 12;
const bounce = { capsule: 0.42, candy: 0.49, plush: 0.31 };
const flavors = ['candy', 'capsule', 'plush'];

export function spawnBalls(card, now) {
  const back = shuffle([-2.74, -0.92, 0.92, 2.74]);
  const front = shuffle([-2.36, -0.78, 0.78, 2.36]);
  const colors = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
  const mix = shuffle(flavors);
  const balls = [];
  function add(x, z, kind, label = '', option = -1) {
    const id = balls.length;
    const start = now + (label ? 120 + id * 49 : id * 24);
    balls.push({ id, x, y: 2.86 + Math.random() * 0.52, z, vx: (Math.random() - 0.5) * (label ? 0.09 : 0.035), vy: 0, vz: (Math.random() - 0.5) * 0.05,
      roll: 0, spin: 0, tilt: 0, swing: (id % 2 ? 1 : -1) * 5, impact: 0,
      kind, color: colors[id % colors.length], option, label, direction: card.direction,
      start, state: 'enter', team: null });
  }
  card.options.forEach((label, option) => {
    const pair = [mix[option % 3], mix[(option + 1) % 3]];
    if (label.length > 7 || /\s/.test(label)) pair.splice(0, 2, ...shuffle(['plush', 'capsule']));
    if (card.frenzy) label = '';
    add(back[option], -0.86 + Math.random() * 0.09, card.letters ? 'capsule' : pair[0], label, option);
    if (card.copies !== 1 || card.frenzy) add(front[option], 1.26 + Math.random() * 0.16, card.letters ? 'capsule' : pair[1], label, option);
  });
  const goal = card.frenzy ? 22 : balls.length + (card.blanks ?? 14);
  function decoration(x, z) {
    if (balls.length >= goal) return;
    add(x, z, card.letters ? 'capsule' : mix[balls.length % 3]);
  }
  for (let i = 0; i < 8; i++) decoration((i - 3.5) * 1.06, -2.01);
  for (const side of [-1, 1]) {
    decoration(side * 3.86, -0.85);
    decoration(side * 3.66, 0.49);
    decoration(side * 1.71, 0.06);
  }
  for (const x of [-2.79, 2.79, -0.6, 0.6]) decoration(x, 0.14);
  return balls;
}

function impact(b, speed, sign) {
  if (speed < 0.72) return;
  b.impact = Math.max(b.impact, Math.min(1, speed / 6));
  b.swing = clamp(b.swing + sign * speed * 0.86, -7, 7);
}

// Normal impulse and mass-weighted penetration correction for two sphere bodies.
// The held ball and the three moving fingertips act as kinematic colliders.
function contact(a, b, fixed) {
  const radius = R + (b.radius ?? R);
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= radius * radius) return;
  const d = Math.sqrt(d2);
  const nx = d ? dx / d : 1, ny = d ? dy / d : 0, nz = d ? dz / d : 0;
  const share = fixed ? 1 : 0.5;
  const push = (radius - d) * share;
  a.x += nx * push; a.y += ny * push; a.z += nz * push;
  if (!fixed) { b.x -= nx * push; b.y -= ny * push; b.z -= nz * push; }
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
  if (closing <= 0) return;
  const elasticity = closing < 0.85 ? 0 : fixed ? 0.12 : (bounce[a.kind] + bounce[b.kind]) / 2;
  const j = share * (1 + elasticity) * closing;
  a.vx += nx * j; a.vy += ny * j; a.vz += nz * j;
  impact(a, closing, nx >= 0 ? 1 : -1);
  if (!fixed) {
    b.vx -= nx * j; b.vy -= ny * j; b.vz -= nz * j;
    impact(b, closing, nx >= 0 ? -1 : 1);
  }
}

function confine(b) {
  for (const [axis, velocity] of [['x', 'vx'], ['z', 'vz']]) {
    const limit = FIELD[axis] - R;
    if (Math.abs(b[axis]) <= limit) continue;
    const side = Math.sign(b[axis]);
    b[axis] = side * limit;
    if (side * b[velocity] > 0) {
      impact(b, b[velocity] * side, -side);
      b[velocity] *= -0.48;
    }
  }
  if (b.y <= R) {
    b.y = R;
    impact(b, -b.vy, b.id % 2 ? 1 : -1);
    b.vy = b.vy < -0.85 ? -b.vy * bounce[b.kind] : Math.max(0, b.vy);
    if (b.state === 'enter' || b.state === 'falling') { b.state = 'pool'; b.team = null; }
  }
  // A low acrylic guard leaves the top open for an intentional drop.
  if (b.y > R + 0.31 || b.state === 'falling' || b.vy > 4.5) return;
  const left = EXIT.x - EXIT.width / 2 - R;
  const rear = EXIT.z - EXIT.depth / 2 - R;
  if (Math.abs(b.x) > left && b.z > rear) {
    if (Math.abs(b.x) - left < b.z - rear) {
      b.x = Math.sign(b.x) * left;
      if (b.vx * b.x > 0) b.vx *= -0.42;
    } else {
      b.z = rear;
      if (b.vz > 0) b.vz *= -0.42;
    }
  }
}

function move(b, dt) {
  const drag = Math.exp(-(b.y <= R + 0.005 ? 3.1 : 0.38) * dt);
  b.vx *= drag; b.vz *= drag;
  if (Math.abs(b.vx) < 0.008) b.vx = 0;
  if (Math.abs(b.vz) < 0.008) b.vz = 0;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += (b.vy - G * dt / 2) * dt;
  b.vy -= G * dt;
  b.roll += b.vz * dt / R;
  b.spin -= b.vx * dt / R;
}

function pendulum(b, dt) {
  b.impact *= Math.exp(-dt * 14);
  b.swing -= (145 * b.tilt + 12 * b.swing) * dt;
  b.tilt = clamp(b.tilt + b.swing * dt, -springLimit, springLimit);
  if (Math.abs(b.tilt) >= springLimit) b.swing *= -0.28;
}

// Positions use the play surface as y=0. Only the first touch of the deck
// by a player-released ball can create a delivery event.
export function stepPool(balls, claws, now, dt, frenzy = false) {
  const free = [], moving = [], landed = [];
  for (const team of TEAMS) {
    const c = claws[team];
    const pose = clawPose(c, now);
    const held = c.ball === null ? null : balls.find(b => b.id === c.ball);
    if (held) {
      const dx = c.x - held.x, dz = c.z - held.z;
      held.swing += clamp((held.vx - dx / dt) * 0.57, -4, 4);
      held.vx = dx / dt; held.vz = dz / dt;
      held.vy = (pose.height - held.y) / dt;
      held.x = c.x; held.z = c.z; held.y = pose.height;
      moving.push(held);
    }
    if (pose.depth > 0.5) {
      for (let f = 0; f < 3; f++) {
        const a = f * Math.PI * 2 / 3 + 0.22;
        const reach = 0.62 - pose.closed * 0.23;
        moving.push({ x: c.x + Math.cos(a) * reach, y: pose.height - 0.16, z: c.z + Math.sin(a) * reach,
          radius: 0.091, vx: 0, vy: c.state === 'lifting' ? 2 : -1.8, vz: 0, target: c.target });
      }
    }
  }
  for (const b of balls) {
    if (b.state === 'scored' || b.start > now) continue;
    pendulum(b, dt);
    if (b.state === 'held') continue;
    move(b, dt);
    if (b.state === 'falling' && b.y <= R + 1e-8) {
      const exit = exitAt(b.x, b.z);
      if (exit) {
        if (exit === b.team && (frenzy || b.option >= 0)) {
          landed.push(b);
          b.state = 'scored';
          continue;
        }
        eject(b);
      }
    }
    free.push(b);
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < free.length; i++) {
      const b = free[i];
      for (let j = i + 1; j < free.length; j++) contact(b, free[j], false);
      for (const item of moving) if (item.target !== b.id) contact(b, item, true);
      confine(b);
    }
  }
  // A dropped ball may come to rest on a pile without touching the floor.
  for (const b of free) {
    if ((b.state === 'enter' || b.state === 'falling') && now - b.start >= 680 && b.vy > -0.5) {
      b.state = 'pool'; b.team = null;
    }
  }
  return landed.sort((a, b) => a.start - b.start || a.order - b.order);
}

export function eject(b) {
  b.state = 'pool'; b.team = null;
  b.y = R; b.vy = 6.6; b.vz = -3.8; b.vx = -Math.sign(b.x) * 2.1;
  impact(b, 6, Math.sign(b.vx));
}

export function releaseBall(ball, claw, now, order) {
  Object.assign(ball, { state: 'falling', x: claw.x, y: CARRY_HEIGHT, z: claw.z,
    vx: 0, vy: 0, vz: 0, start: now, order });
}

export function ballView(b) {
  const round = n => Math.round(n * 1000) / 1000;
  return { id: b.id, label: b.label, direction: b.direction, color: b.color, kind: b.kind, team: b.team,
    state: b.state, start: b.start, x: round(b.x), y: round(b.y), z: round(b.z),
    roll: round(b.roll), spin: round(b.spin), tilt: round(b.tilt), impact: round(b.impact) };
}
