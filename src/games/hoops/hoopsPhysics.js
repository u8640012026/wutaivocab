// Pure 3D ballistic & hand-trajectory flick physics for Hoop Master v2.0
// Upright commercial arcade cabinet with 2x2 (Grades 3-6) and 2+1 (Grades 1-2) multi-hoop layouts.

export const CLASSIC_SECONDS = 45;
export const FRENZY_SECONDS = 60;
export const FLICK_COOLDOWN_SEC = 0.13;
export const BALL_RADIUS = 0.26;
export const BALL_TROUGH_Z = 3.45;
export const BALL_TROUGH_Y = 0.72;

export const SHOT_FLIGHT_SWISH_SEC = 0.41;
export const SHOT_FLIGHT_BANK_SEC = 0.39;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function getMatchDuration(variant = 'classic') {
  return variant === 'frenzy' ? FRENZY_SECONDS : CLASSIC_SECONDS;
}

/**
 * 2x2 layout (4 hoops) for Grades 3-6, 2+1 inverted triangle (3 hoops) for Grades 1-2.
 * Compact x within [-1.06, +1.06] fits cleanly inside an upright commercial arcade cabinet.
 */
export function getHoopLayout(hoopCount = 4) {
  if (hoopCount === 3) {
    return [
      {
        index: 0,
        row: 'top',
        baseX: -1.04,
        baseY: 4.06,
        baseZ: -2.14,
        rimRadius: 0.47,
        boardWidth: 1.72,
        boardHeight: 1.18,
      },
      {
        index: 1,
        row: 'top',
        baseX: 1.04,
        baseY: 4.06,
        baseZ: -2.14,
        rimRadius: 0.47,
        boardWidth: 1.72,
        boardHeight: 1.18,
      },
      {
        index: 2,
        row: 'bottom',
        baseX: 0,
        baseY: 2.30,
        baseZ: -1.42,
        rimRadius: 0.54,
        boardWidth: 1.92,
        boardHeight: 1.24,
      },
    ];
  }

  return [
    {
      index: 0,
      row: 'top',
      baseX: -1.04,
      baseY: 4.08,
      baseZ: -2.16,
      rimRadius: 0.43,
      boardWidth: 1.62,
      boardHeight: 1.12,
    },
    {
      index: 1,
      row: 'top',
      baseX: 1.04,
      baseY: 4.08,
      baseZ: -2.16,
      rimRadius: 0.43,
      boardWidth: 1.62,
      boardHeight: 1.12,
    },
    {
      index: 2,
      row: 'bottom',
      baseX: -1.04,
      baseY: 2.30,
      baseZ: -1.42,
      rimRadius: 0.45,
      boardWidth: 1.66,
      boardHeight: 1.14,
    },
    {
      index: 3,
      row: 'bottom',
      baseX: 1.04,
      baseY: 2.30,
      baseZ: -1.42,
      rimRadius: 0.45,
      boardWidth: 1.66,
      boardHeight: 1.14,
    },
  ];
}

export function createInitialHoops(hoopCount = 4, goldBonusIndex = -1) {
  return getHoopLayout(hoopCount).map((cfg) => ({
    ...cfg,
    x: cfg.baseX,
    y: cfg.baseY,
    z: cfg.baseZ,
    scale: 1,
    isGoldBonus: cfg.index === goldBonusIndex,
    netSwayX: 0,
    netSwayZ: 0,
    netPop: 0,
    flashState: null, // null | 'correct' | 'wrong' | 'reveal'
    flashTimer: 0,
  }));
}

/**
 * Stage pacing:
 * - classic (45s): 45s..15s static; 15s..0s gentle horizontal sway
 * - frenzy (60s): 60s..30s static; 30s..15s counter-sway; 15s..0s fast sway + size breathing + gold bonus hoop
 */
export function computeHoopPoseAtTime(hoop, elapsedSec, timeLeft, variant = 'classic') {
  const goldScale = hoop.isGoldBonus ? 1.16 : 1.0;
  const moveStart = 15; // Classic moves in final 15s (30s static)
  const isFrenzy = variant === 'frenzy';

  if ((!isFrenzy && timeLeft > moveStart) || (isFrenzy && timeLeft > 30)) {
    return {
      x: hoop.baseX,
      y: hoop.baseY,
      z: hoop.baseZ,
      scale: goldScale,
    };
  }

  const rowDir = hoop.row === 'top' ? 1 : -1;

  if (!isFrenzy) {
    // Classic final 15s: gentle left-right sway
    const ramp = clamp((15 - timeLeft) / 3, 0, 1);
    const slideX = Math.sin(elapsedSec * 1.65) * 0.22 * rowDir * ramp;
    return {
      x: hoop.baseX + slideX,
      y: hoop.baseY,
      z: hoop.baseZ,
      scale: goldScale,
    };
  }

  // Frenzy mode: 30s..15s mild counter-sway -> final 15s faster sway + size breathing
  if (timeLeft > 15) {
    const ramp = clamp((30 - timeLeft) / 3, 0, 1);
    const slideX = Math.sin(elapsedSec * 1.75) * 0.25 * rowDir * ramp;
    return {
      x: hoop.baseX + slideX,
      y: hoop.baseY,
      z: hoop.baseZ,
      scale: goldScale,
    };
  }

  const frenzyRamp = clamp((15 - timeLeft) / 2.5, 0, 1);
  const slideX = Math.sin(elapsedSec * 2.25) * 0.30 * rowDir * frenzyRamp;
  const bobY = Math.cos(elapsedSec * 1.8 + hoop.index * 1.4) * 0.07 * frenzyRamp;
  const breathe = 1 + Math.sin(elapsedSec * 2.4 + hoop.index * 1.7) * 0.13 * frenzyRamp;
  const scale = clamp(breathe * goldScale, 0.86, 1.24);

  return {
    x: hoop.baseX + slideX,
    y: hoop.baseY + bobY,
    z: hoop.baseZ,
    scale,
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

    const damp = Math.exp(-8.5 * dt);
    hoop.netSwayX *= damp;
    hoop.netSwayZ *= damp;
    hoop.netPop *= Math.exp(-10.0 * dt);
  }
}

export function evalShotParabola(startPos, endPos, arcLift, u) {
  return {
    x: startPos.x + (endPos.x - startPos.x) * u,
    y: startPos.y + (endPos.y - startPos.y) * u + 4 * arcLift * u * (1 - u),
    z: startPos.z + (endPos.z - startPos.z) * u,
  };
}

/**
 * Map a hand-trajectory upward flick to one of the 2x2 (or 2+1) hoops,
 * compute trajectory precision, and return a 3D preview arc.
 */
export function resolveFlickGesture({
  startNormX = 0.5,
  startNormY = 0.8,
  currNormX = 0.5,
  currNormY = 0.5,
  durationSec = 0.14,
  hoops = [],
}) {
  const dy = startNormY - currNormY;
  const dx = currNormX - startNormX;

  if (dy < 0.028 || hoops.length === 0) {
    return { ready: false, targetHoopIndex: -1, arcPoints: [] };
  }

  const velocity = dy / clamp(durationSec, 0.045, 0.65);
  const projX = clamp(currNormX + dx * 0.42, 0.04, 0.96);
  const liftScore = dy * 2.15 + clamp(velocity, 0, 3.4) * 0.14;
  const isUpper = currNormY < 0.49 || liftScore >= 0.55;
  const isRight = projX >= 0.5;

  let targetHoopIndex = 0;
  if (hoops.length === 3) {
    if (isUpper) {
      targetHoopIndex = isRight ? 1 : 0;
    } else {
      targetHoopIndex = 2;
    }
  } else {
    if (isUpper) {
      targetHoopIndex = isRight ? 1 : 0;
    } else {
      targetHoopIndex = isRight ? 3 : 2;
    }
  }

  const targetHoop = hoops[targetHoopIndex] || hoops[0];

  // Precision error controls Swish vs Bank-in vs Rim-out
  // Natural smooth flicks fall generously inside [0, 0.85] -> high make rate!
  const laneCenterX = hoops.length === 3 && !isUpper ? 0.5 : isRight ? 0.72 : 0.28;
  const lateralErr = Math.abs(projX - laneCenterX) / 0.24;
  const targetLift = isUpper ? 0.74 : 0.34;
  const verticalErr = Math.abs(clamp(liftScore, 0.1, 1.2) - targetLift) / 0.46;
  const precisionErr = clamp(lateralErr * 0.52 + verticalErr * 0.48, 0, 1.35);

  // Origin inside player's trough near startNormX
  const originX = clamp((startNormX - 0.5) * 3.1, -1.55, 1.55);
  const startPos = { x: originX, y: BALL_TROUGH_Y + 0.18, z: BALL_TROUGH_Z - 0.1 };
  const endPos = { x: targetHoop.x, y: targetHoop.y, z: targetHoop.z };
  const arcLift = isUpper ? 1.85 : 1.55;

  const arcPoints = [];
  const steps = 15;
  for (let i = 0; i <= steps; i += 1) {
    arcPoints.push(evalShotParabola(startPos, endPos, arcLift, i / steps));
  }

  return {
    ready: true,
    targetHoopIndex,
    precisionErr,
    startPos,
    arcPoints,
  };
}

/**
 * Create a fast-flying multi-ball shot locked onto its launch question & target hoop.
 */
export function createFlickShotBall({
  id,
  shooterIndex = 0,
  questionId,
  targetWasCorrectAtLaunch,
  isGoldBonusHoop = false,
  gesture,
  hoops,
  elapsedSec,
  timeLeft,
  variant = 'classic',
  isFireball = false,
  isMoneyBall = false,
}) {
  const hoopIdx = gesture.targetHoopIndex;
  const targetHoop = hoops[hoopIdx] || hoops[0];
  const err = gesture.precisionErr ?? 0.35;

  // Generous arcade hit window: <= 0.54 swish, <= 0.94 quick guided bank-in, > 0.94 rim out
  let outcome = 'swish';
  if (err > 0.94) {
    outcome = 'rim_out';
  } else if (err > 0.54) {
    outcome = 'bank_in';
  }

  const flightDuration = outcome === 'swish' ? SHOT_FLIGHT_SWISH_SEC : SHOT_FLIGHT_BANK_SEC;
  const arrivalPose = computeHoopPoseAtTime(
    targetHoop,
    elapsedSec + flightDuration * 0.55,
    Math.max(0, timeLeft - flightDuration * 0.55),
    variant
  );

  const startPos = { ...gesture.startPos };
  const arcLift = targetHoop.row === 'top' ? 1.88 : 1.54;
  let endPos = { x: arrivalPose.x, y: arrivalPose.y, z: arrivalPose.z };
  let bounceDuration = 0;
  let bounceMid = null;
  let hitBackboard = false;

  if (outcome === 'bank_in') {
    hitBackboard = true;
    bounceDuration = 0.17;
    const offX = (startPos.x >= arrivalPose.x ? 1 : -1) * 0.18;
    endPos = {
      x: arrivalPose.x + offX,
      y: arrivalPose.y + 0.24,
      z: arrivalPose.z - 0.34,
    };
    bounceMid = {
      x: arrivalPose.x + offX * 0.45,
      y: arrivalPose.y + 0.36,
      z: arrivalPose.z - 0.12,
    };
  } else if (outcome === 'rim_out') {
    bounceDuration = 0.20;
    const offX = (startPos.x >= arrivalPose.x ? 1 : -1) * (targetHoop.rimRadius * 0.95);
    endPos = {
      x: arrivalPose.x + offX,
      y: arrivalPose.y + 0.06,
      z: arrivalPose.z + 0.32,
    };
    bounceMid = {
      x: arrivalPose.x + offX * 1.45,
      y: arrivalPose.y + 0.52,
      z: arrivalPose.z + 0.85,
    };
  }

  return {
    id,
    shooterIndex,
    questionId,
    targetHoopIndex: hoopIdx,
    targetWasCorrectAtLaunch: Boolean(targetWasCorrectAtLaunch),
    isGoldBonusHoop: Boolean(isGoldBonusHoop),
    startPos,
    endPos,
    arcLift,
    flightDuration,
    outcome,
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
    spinSpeed: -14,
    vx: 0,
    vy: 0,
    vz: 0,
    isFireball,
    isMoneyBall,
  };
}

export function stepShotBall(ball, hoops, dt) {
  const events = [];
  if (ball.phase === 'done') return events;

  ball.phaseTime += dt;
  ball.totalTime += dt;
  ball.rotX += ball.spinSpeed * dt;

  const targetHoop = ball.targetHoopIndex >= 0 ? hoops[ball.targetHoopIndex] : null;

  if (ball.phase === 'flight') {
    const dur = ball.flightDuration || SHOT_FLIGHT_SWISH_SEC;
    const u = clamp(ball.phaseTime / dur, 0, 1);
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
          targetWasCorrectAtLaunch: ball.targetWasCorrectAtLaunch,
          isGoldBonusHoop: ball.isGoldBonusHoop,
          isMoneyBall: ball.isMoneyBall,
          ballId: ball.id,
        });
      } else {
        ball.phase = 'bounce';
        ball.phaseTime = 0;
        events.push({
          type: ball.hitBackboard ? 'bank_tap' : 'rim_tap',
          hoopIndex: ball.targetHoopIndex,
          ballId: ball.id,
        });
      }
    }
    return events;
  }

  if (ball.phase === 'bounce') {
    const dur = Math.max(0.12, ball.bounceDuration || 0.17);
    const u = clamp(ball.phaseTime / dur, 0, 1);
    const p0 = ball.endPos;
    const mid = ball.bounceMid || p0;

    if (ball.outcome === 'bank_in' && targetHoop) {
      const p2 = { x: targetHoop.x, y: targetHoop.y, z: targetHoop.z };
      const omt = 1 - u;
      ball.pos.x = omt * omt * p0.x + 2 * omt * u * mid.x + u * u * p2.x;
      ball.pos.y = omt * omt * p0.y + 2 * omt * u * mid.y + u * u * p2.y;
      ball.pos.z = omt * omt * p0.z + 2 * omt * u * mid.z + u * u * p2.z;

      if (u >= 1) {
        ball.phase = 'net_drop';
        ball.phaseTime = 0;
        ball.resolved = true;
        targetHoop.netPop = 0.85;
        targetHoop.netSwayX = (p0.x - p2.x) * 0.5;
        targetHoop.netSwayZ = -0.25;
        events.push({
          type: 'scored',
          isSwish: false,
          hoopIndex: ball.targetHoopIndex,
          questionId: ball.questionId,
          targetWasCorrectAtLaunch: ball.targetWasCorrectAtLaunch,
          isGoldBonusHoop: ball.isGoldBonusHoop,
          isMoneyBall: ball.isMoneyBall,
          ballId: ball.id,
        });
      }
    } else {
      const p2 = { x: mid.x + (mid.x - p0.x) * 0.45, y: 1.55, z: mid.z + 0.75 };
      const omt = 1 - u;
      ball.pos.x = omt * omt * p0.x + 2 * omt * u * mid.x + u * u * p2.x;
      ball.pos.y = omt * omt * p0.y + 2 * omt * u * mid.y + u * u * p2.y;
      ball.pos.z = omt * omt * p0.z + 2 * omt * u * mid.z + u * u * p2.z;

      if (u >= 1) {
        ball.phase = 'ramp_return';
        ball.phaseTime = 0;
        ball.resolved = true;
        ball.vx = (mid.x - p0.x) * 1.1;
        ball.vy = -3.6;
        ball.vz = 2.8;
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
    const dropDur = 0.16;
    const u = clamp(ball.phaseTime / dropDur, 0, 1);
    const hoopX = targetHoop ? targetHoop.x : ball.pos.x;
    const hoopY = targetHoop ? targetHoop.y : 2.3;
    const hoopZ = targetHoop ? targetHoop.z : ball.pos.z;
    ball.pos.x = lerp(ball.pos.x, hoopX, 0.35);
    ball.pos.z = lerp(ball.pos.z, hoopZ, 0.35);
    ball.pos.y = lerp(hoopY, 1.38, u * u);

    if (u >= 1) {
      ball.phase = 'ramp_return';
      ball.phaseTime = 0;
      ball.vx = -ball.pos.x * 0.25;
      ball.vy = -1.2;
      ball.vz = 4.6;
    }
    return events;
  }

  if (ball.phase === 'ramp_return') {
    ball.vy -= 14.0 * dt;
    ball.pos.x = clamp(ball.pos.x + ball.vx * dt, -1.95, 1.95);
    ball.pos.y += ball.vy * dt;
    ball.pos.z += ball.vz * dt;

    // Sloped ramp deck inside upright cabinet: z=-2.5 -> y=1.38+R, z=3.6 -> y=0.52+R
    const rampY = lerp(1.38, 0.52, clamp((ball.pos.z - (-2.5)) / 6.1, 0, 1)) + BALL_RADIUS;
    if (ball.pos.y < rampY) {
      ball.pos.y = rampY;
      ball.vy = Math.abs(ball.vy) > 1.8 ? Math.abs(ball.vy) * 0.22 : 0;
      ball.vz = Math.max(ball.vz, 5.4);
      ball.spinSpeed = 13;
    }

    if (ball.pos.z >= BALL_TROUGH_Z + 0.55 || ball.phaseTime > 1.1) {
      ball.phase = 'done';
    }
    return events;
  }

  return events;
}

/**
 * Steep combo bonus ladder so reading & hitting consecutive correct hoops
 * scores 6x+ higher than blind rapid-fire flicking.
 */
export function computeArcadePoints({
  streak = 1,
  isSwish = false,
  isGoldBonusHoop = false,
  isMoneyBall = false,
  isBuzzerBeater = false,
}) {
  let base = 20;
  if (streak === 2) base = 40;
  else if (streak === 3) base = 80;
  else if (streak === 4) base = 120;
  else if (streak === 5) base = 180;
  else if (streak >= 6) base = 250 + (streak - 6) * 30;

  const swishBonus = isSwish ? 50 : 0;
  const goldBonus = isGoldBonusHoop ? 120 : 0;
  const subtotal = (base + swishBonus + goldBonus) * (isMoneyBall ? 2 : 1);
  return subtotal + (isBuzzerBeater ? 100 : 0);
}
