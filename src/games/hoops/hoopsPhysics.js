// Pure 3D ballistic, aim preview, hoop motion, and guided quick-bounce physics
// Structured with shooters[] / balls[] support for future 2P & multiplayer expansion.

export const HAND_Z = 4.6;
export const HAND_Y = 0.85;
export const HAND_X_LIMIT = 3.2;

export const HOOP_BASE_Y = 3.05;
export const HOOP_BASE_Z = -2.4;
export const BALL_RADIUS = 0.28;

export const TARGET_Z_MIN = -0.2;  // power = 0 (too short)
export const TARGET_Z_MAX = -4.6;  // power = 1 (deep / off backboard)

export const SHOT_FLIGHT_SEC = 0.48;
export const AUTO_RELOAD_SEC = 0.38;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function getHoopLayout(hoopCount = 4) {
  if (hoopCount === 3) {
    return {
      xs: [-2.45, 0, 2.45],
      rimRadius: 0.56,
      boardWidth: 1.85,
      boardHeight: 1.28,
      slideAmp: 0.24,
    };
  }
  return {
    xs: [-3.0, -1.0, 1.0, 3.0],
    rimRadius: 0.48,
    boardWidth: 1.62,
    boardHeight: 1.18,
    slideAmp: 0.22,
  };
}

export function createInitialHoops(hoopCount = 4) {
  const layout = getHoopLayout(hoopCount);
  return layout.xs.map((baseX, index) => ({
    index,
    baseX,
    baseY: HOOP_BASE_Y,
    baseZ: HOOP_BASE_Z,
    x: baseX,
    y: HOOP_BASE_Y,
    z: HOOP_BASE_Z,
    scale: 1,
    rimRadius: layout.rimRadius,
    boardWidth: layout.boardWidth,
    boardHeight: layout.boardHeight,
    slideAmp: layout.slideAmp,
    netSwayX: 0,
    netSwayZ: 0,
    netPop: 0,
    flashState: null, // null | 'correct' | 'wrong' | 'reveal'
    flashTimer: 0,
  }));
}

/**
 * Pure pose computation at any timestamp so aim preview & release collision stay deterministic.
 */
export function computeHoopPoseAtTime(hoop, elapsedSec, timeLeft, variant = 'classic') {
  if (variant !== 'frenzy' || timeLeft > 42) {
    return {
      x: hoop.baseX,
      y: hoop.baseY,
      z: hoop.baseZ,
      scale: 1,
      rimRadius: hoop.rimRadius,
    };
  }

  const ramp = clamp((42 - timeLeft) / 8, 0, 1); // smooth activation over 8s
  const isFever = timeLeft <= 15;
  const speedMul = isFever ? 1.28 : 1.0;

  // Synchronized horizontal sway prevents adjacent hoops from overlapping
  const slideX = Math.sin(elapsedSec * 1.45 * speedMul) * hoop.slideAmp * ramp;
  // Staggered depth creates near/far shooting variety (testing power arc)
  const depthZ = Math.sin(elapsedSec * 1.05 * speedMul + hoop.index * 1.65) * 0.68 * ramp;
  // Gentle vertical bob
  const bobY = Math.cos(elapsedSec * 1.2 * speedMul + hoop.index * 1.1) * 0.10 * ramp;
  // Size breathing (0.86x ~ 1.14x)
  const scale = 1 + Math.sin(elapsedSec * 1.6 * speedMul + hoop.index * 2.1) * 0.14 * ramp;

  return {
    x: hoop.baseX + slideX,
    y: hoop.baseY + bobY,
    z: hoop.baseZ + depthZ,
    scale,
    rimRadius: hoop.rimRadius * scale,
  };
}

export function updateHoopsMotion(hoops, elapsedSec, timeLeft, variant = 'classic', dt = 0.016) {
  for (const hoop of hoops) {
    const pose = computeHoopPoseAtTime(hoop, elapsedSec, timeLeft, variant);
    hoop.x = pose.x;
    hoop.y = pose.y;
    hoop.z = pose.z;
    hoop.scale = pose.scale;

    if (hoop.flashTimer > 0) {
      hoop.flashTimer = Math.max(0, hoop.flashTimer - dt);
      if (hoop.flashTimer === 0) {
        hoop.flashState = null;
      }
    }

    // Damped spring decay for net sway & vertical pop
    const damp = Math.exp(-7.5 * dt);
    hoop.netSwayX *= damp;
    hoop.netSwayZ *= damp;
    hoop.netPop *= Math.exp(-9.0 * dt);
  }
}

/**
 * Smooth back-and-forth oscillation power in [0, 1].
 * Uses cosine easing so sweet spots feel crisp and predictable.
 */
export function computePowerFromCharge(chargeElapsedSec, variant = 'classic', isFever = false) {
  const halfCycle = variant === 'frenzy' ? (isFever ? 0.64 : 0.74) : 0.92;
  const fullCycle = halfCycle * 2;
  const phase = (Math.max(0, chargeElapsedSec) % fullCycle) / halfCycle; // [0, 2)
  const linearTri = phase <= 1 ? phase : 2 - phase; // 0 -> 1 -> 0
  // Smooth ease near endpoints while keeping crisp mid-bar traversal
  return 0.5 - 0.5 * Math.cos(linearTri * Math.PI);
}

export function powerToTargetZ(power) {
  return lerp(TARGET_Z_MIN, TARGET_Z_MAX, clamp(power, 0, 1));
}

export function targetZToPower(z) {
  return clamp((z - TARGET_Z_MIN) / (TARGET_Z_MAX - TARGET_Z_MIN), 0, 1);
}

export function evalShotParabola(startPos, endPos, arcLift, u) {
  return {
    x: startPos.x + (endPos.x - startPos.x) * u,
    y: startPos.y + (endPos.y - startPos.y) * u + 4 * arcLift * u * (1 - u),
    z: startPos.z + (endPos.z - startPos.z) * u,
  };
}

/**
 * Computes 3D aiming arc points + breathing landing reticle on rim plane + nearest hoop sweet band.
 */
export function computeAimPreview({ handX, power, hoops = [] }) {
  const safePower = clamp(power, 0, 1);
  const startPos = { x: handX, y: HAND_Y + 0.36, z: HAND_Z - 0.25 };
  const targetZ = powerToTargetZ(safePower);
  const endPos = { x: handX, y: HOOP_BASE_Y, z: targetZ };
  const arcLift = lerp(1.95, 3.45, safePower);

  const arcPoints = [];
  const steps = 18;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    arcPoints.push(evalShotParabola(startPos, endPos, arcLift, u));
  }

  let bestHoop = null;
  let bestDist = Infinity;
  let nearestXDist = Infinity;
  let nearestXHoop = null;

  for (const h of hoops) {
    const effectiveRimR = h.rimRadius * (h.scale || 1);
    const dx = endPos.x - h.x;
    const dz = endPos.z - h.z;
    const d = Math.hypot(dx, dz);
    if (d < bestDist) {
      bestDist = d;
      bestHoop = { hoop: h, effectiveRimR, dx, dz, dist: d };
    }
    const absDx = Math.abs(dx);
    if (absDx < nearestXDist) {
      nearestXDist = absDx;
      nearestXHoop = { hoop: h, effectiveRimR };
    }
  }

  let status = 'miss';
  if (bestHoop) {
    if (bestHoop.dist <= bestHoop.effectiveRimR * 0.64) {
      status = 'swish';
    } else if (bestHoop.dist <= bestHoop.effectiveRimR * 1.28) {
      status = 'friendly';
    }
  }

  const refHoop = nearestXHoop?.hoop || hoops[0] || { z: HOOP_BASE_Z, rimRadius: 0.48, scale: 1 };
  const sweetCenterPower = targetZToPower(refHoop.z);
  const refR = (refHoop.rimRadius || 0.48) * (refHoop.scale || 1);
  const zSpan = Math.abs(TARGET_Z_MAX - TARGET_Z_MIN);
  const swishHalfWidth = (refR * 0.64) / zSpan;
  const friendlyHalfWidth = (refR * 1.28) / zSpan;

  return {
    arcPoints,
    reticle: {
      x: endPos.x,
      y: refHoop.y || HOOP_BASE_Y,
      z: endPos.z,
      status, // 'swish' | 'friendly' | 'miss'
      targetHoopIndex: bestHoop && bestHoop.dist <= bestHoop.effectiveRimR * 1.5 ? bestHoop.hoop.index : -1,
    },
    sweetBand: {
      center: sweetCenterPower,
      swishHalfWidth,
      friendlyHalfWidth,
    },
  };
}

/**
 * Create a newly launched basketball with deterministic guided physics so bounces never exceed 0.22s.
 */
export function createShotBall({
  id,
  shooterIndex = 0,
  questionId,
  handX,
  power,
  hoops,
  elapsedSec,
  timeLeft,
  variant = 'classic',
  isFireball = false,
  isMoneyBall = false,
}) {
  const safePower = clamp(power, 0, 1);
  const startPos = { x: handX, y: HAND_Y + 0.36, z: HAND_Z - 0.25 };
  const targetZ = powerToTargetZ(safePower);
  const endPos = { x: handX, y: HOOP_BASE_Y, z: targetZ };
  const arcLift = lerp(1.95, 3.45, safePower);

  // Evaluate against predicted mid-arrival hoop pose so releasing when reticle is green feels fair
  const checkTime = elapsedSec + SHOT_FLIGHT_SEC * 0.45;
  const checkTimeLeft = Math.max(0, timeLeft - SHOT_FLIGHT_SEC * 0.45);

  let matched = null;
  let minDist = Infinity;

  for (const h of hoops) {
    const pose = computeHoopPoseAtTime(h, checkTime, checkTimeLeft, variant);
    const dist = Math.hypot(endPos.x - pose.x, endPos.z - pose.z);
    if (dist < minDist) {
      minDist = dist;
      matched = { hoop: h, pose, dist };
    }
  }

  let outcome = 'airball';
  let bounceDuration = 0;
  let bounceMid = null;
  let targetHoopIndex = -1;
  let hitBackboard = false;

  if (matched) {
    const { hoop, pose, dist } = matched;
    const r = pose.rimRadius;
    if (dist <= r * 0.64) {
      outcome = 'swish';
      targetHoopIndex = hoop.index;
      // Gently center entry into the exact rim center for crisp visual swish
      endPos.x = lerp(endPos.x, pose.x, 0.55);
      endPos.z = lerp(endPos.z, pose.z, 0.55);
      endPos.y = pose.y;
    } else if (dist <= r * 1.28) {
      outcome = 'bank_in';
      targetHoopIndex = hoop.index;
      // Guided quick 1-2 hop into rim center, total bounce capped at 0.18s..0.22s
      hitBackboard = endPos.z < pose.z - r * 0.42;
      bounceDuration = hitBackboard ? 0.18 : 0.22;
      const bounceApexY = pose.y + (hitBackboard ? 0.34 : 0.42);
      bounceMid = {
        x: (endPos.x + pose.x) * 0.5,
        y: bounceApexY,
        z: (endPos.z + pose.z) * 0.5,
      };
      endPos.y = pose.y + (hitBackboard ? 0.24 : 0.08);
    } else if (dist <= r * 1.80) {
      outcome = 'rim_out';
      targetHoopIndex = hoop.index;
      bounceDuration = 0.22;
      const dx = endPos.x - pose.x;
      const dz = endPos.z - pose.z;
      const norm = Math.hypot(dx, dz) || 1;
      bounceMid = {
        x: endPos.x + (dx / norm) * 0.65,
        y: pose.y + 0.55,
        z: endPos.z + (dz / norm) * 0.85,
      };
      endPos.y = pose.y + 0.05;
    }
  }

  return {
    id,
    shooterIndex,
    questionId,
    startPos,
    endPos,
    arcLift,
    outcome, // 'swish' | 'bank_in' | 'rim_out' | 'airball'
    targetHoopIndex,
    hitBackboard,
    bounceDuration,
    bounceMid,
    phase: 'flight', // 'flight' | 'bounce' | 'net_drop' | 'ramp_return' | 'done'
    phaseTime: 0,
    totalTime: 0,
    resolved: false,
    pos: { ...startPos },
    rotX: 0,
    rotZ: 0,
    spinSpeed: lerp(-10, -14, safePower),
    vx: 0,
    vy: 0,
    vz: 0,
    isFireball,
    isMoneyBall,
  };
}

/**
 * Step a flying/returning basketball and emit discrete gameplay events.
 */
export function stepShotBall(ball, hoops, dt) {
  const events = [];
  if (ball.phase === 'done') return events;

  ball.phaseTime += dt;
  ball.totalTime += dt;
  ball.rotX += ball.spinSpeed * dt;

  const targetHoop = ball.targetHoopIndex >= 0 ? hoops[ball.targetHoopIndex] : null;

  if (ball.phase === 'flight') {
    const u = clamp(ball.phaseTime / SHOT_FLIGHT_SEC, 0, 1);
    const p = evalShotParabola(ball.startPos, ball.endPos, ball.arcLift, u);
    ball.pos.x = p.x;
    ball.pos.y = p.y;
    ball.pos.z = p.z;

    if (u >= 1) {
      if (ball.outcome === 'swish') {
        ball.phase = 'net_drop';
        ball.phaseTime = 0;
        ball.resolved = true;
        if (targetHoop) {
          targetHoop.netPop = 1.0;
          targetHoop.netSwayZ = -0.35;
        }
        events.push({
          type: 'scored',
          isSwish: true,
          hoopIndex: ball.targetHoopIndex,
          questionId: ball.questionId,
          ballId: ball.id,
        });
      } else if (ball.outcome === 'bank_in') {
        ball.phase = 'bounce';
        ball.phaseTime = 0;
        events.push({
          type: ball.hitBackboard ? 'bank_tap' : 'rim_tap',
          hoopIndex: ball.targetHoopIndex,
          ballId: ball.id,
        });
      } else if (ball.outcome === 'rim_out') {
        ball.phase = 'bounce';
        ball.phaseTime = 0;
        events.push({
          type: 'rim_tap',
          hoopIndex: ball.targetHoopIndex,
          ballId: ball.id,
        });
      } else {
        // Airball falls past rim down onto the return ramp
        ball.phase = 'ramp_return';
        ball.phaseTime = 0;
        ball.resolved = true;
        ball.vx = (ball.pos.x - 0) * 0.2;
        ball.vy = -4.2;
        ball.vz = 1.4;
        events.push({
          type: 'missed',
          questionId: ball.questionId,
          ballId: ball.id,
        });
      }
    }
    return events;
  }

  if (ball.phase === 'bounce') {
    const dur = Math.max(0.12, ball.bounceDuration || 0.2);
    const u = clamp(ball.phaseTime / dur, 0, 1);

    if (ball.outcome === 'bank_in' && targetHoop) {
      // Guided quick 1-2 hop straight to live hoop center
      const p0 = ball.endPos;
      const p2 = { x: targetHoop.x, y: targetHoop.y, z: targetHoop.z };
      const mid = ball.bounceMid || { x: (p0.x + p2.x) * 0.5, y: p2.y + 0.36, z: (p0.z + p2.z) * 0.5 };
      const oneMinus = 1 - u;
      ball.pos.x = oneMinus * oneMinus * p0.x + 2 * oneMinus * u * mid.x + u * u * p2.x;
      ball.pos.y = oneMinus * oneMinus * p0.y + 2 * oneMinus * u * mid.y + u * u * p2.y;
      ball.pos.z = oneMinus * oneMinus * p0.z + 2 * oneMinus * u * mid.z + u * u * p2.z;

      if (u >= 1) {
        ball.phase = 'net_drop';
        ball.phaseTime = 0;
        ball.resolved = true;
        targetHoop.netPop = 0.85;
        targetHoop.netSwayX = (p0.x - p2.x) * 0.6;
        targetHoop.netSwayZ = (p0.z - p2.z) * 0.5;
        events.push({
          type: 'scored',
          isSwish: false,
          hoopIndex: ball.targetHoopIndex,
          questionId: ball.questionId,
          ballId: ball.id,
        });
      }
    } else {
      // Rim out: crisp outward bounce onto ramp
      const p0 = ball.endPos;
      const mid = ball.bounceMid || { x: p0.x, y: p0.y + 0.45, z: p0.z + 0.8 };
      const p2 = { x: mid.x + (mid.x - p0.x) * 0.6, y: 1.55, z: mid.z + 0.9 };
      const oneMinus = 1 - u;
      ball.pos.x = oneMinus * oneMinus * p0.x + 2 * oneMinus * u * mid.x + u * u * p2.x;
      ball.pos.y = oneMinus * oneMinus * p0.y + 2 * oneMinus * u * mid.y + u * u * p2.y;
      ball.pos.z = oneMinus * oneMinus * p0.z + 2 * oneMinus * u * mid.z + u * u * p2.z;

      if (u >= 1) {
        ball.phase = 'ramp_return';
        ball.phaseTime = 0;
        ball.resolved = true;
        ball.vx = (mid.x - p0.x) * 1.4;
        ball.vy = -3.8;
        ball.vz = 2.6;
        events.push({
          type: 'missed',
          questionId: ball.questionId,
          ballId: ball.id,
        });
      }
    }
    return events;
  }

  if (ball.phase === 'net_drop') {
    const dropDur = 0.18;
    const u = clamp(ball.phaseTime / dropDur, 0, 1);
    const hoopY = targetHoop ? targetHoop.y : HOOP_BASE_Y;
    const hoopX = targetHoop ? targetHoop.x : ball.pos.x;
    const hoopZ = targetHoop ? targetHoop.z : ball.pos.z;
    ball.pos.x = lerp(ball.pos.x, hoopX, 0.35);
    ball.pos.z = lerp(ball.pos.z, hoopZ, 0.35);
    ball.pos.y = lerp(hoopY, 1.35, u * u);

    if (u >= 1) {
      ball.phase = 'ramp_return';
      ball.phaseTime = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 4.2;
    }
    return events;
  }

  if (ball.phase === 'ramp_return') {
    ball.vy -= 14.0 * dt;
    ball.pos.x = clamp(ball.pos.x + ball.vx * dt, -3.5, 3.5);
    ball.pos.y += ball.vy * dt;
    ball.pos.z += ball.vz * dt;

    // Sloped arcade ball return floor surface + BALL_RADIUS
    const rampY = lerp(1.13, 0.47, clamp((ball.pos.z - (-2.4)) / 7.0, 0, 1)) + BALL_RADIUS;
    if (ball.pos.y < rampY) {
      ball.pos.y = rampY;
      ball.vy = Math.abs(ball.vy) > 1.8 ? Math.abs(ball.vy) * 0.25 : 0;
      ball.vz = Math.max(ball.vz, 5.2);
      ball.spinSpeed = 12;
    }

    if (ball.pos.z >= HAND_Z + 1.4 || ball.phaseTime > 1.2) {
      ball.phase = 'done';
    }
    return events;
  }

  return events;
}
