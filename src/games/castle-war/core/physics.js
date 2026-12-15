/**
 * Pure ballistic physics & trajectory helpers for Castle War.
 * Aligned with angle-simulation-README.md: ARROW_V = 1080, GRAV = 600.
 */

export const ARROW_V = 1080;
export const GRAV = 600;
export const MIN_ANGLE_DEG = 8;
export const MAX_ANGLE_DEG = 80;

export function clampAngle(deg) {
  return Math.max(MIN_ANGLE_DEG, Math.min(MAX_ANGLE_DEG, Number(deg) || MIN_ANGLE_DEG));
}

export function computeInitialVelocity(side, angleDeg, tailwind = false) {
  const rad = (clampAngle(angleDeg) * Math.PI) / 180;
  const dir = side === 'red' ? 1 : -1;
  const speed = tailwind ? ARROW_V * 1.18 : ARROW_V;
  return {
    vx: dir * Math.cos(rad) * speed,
    vy: -Math.sin(rad) * speed,
    ax: tailwind ? dir * 170 : 0,
  };
}

/**
 * Short dashed preview points near the bow (never reveals full landing spot).
 */
export function computeAimPreviewPoints(startX, startY, side, angleDeg, tailwind = false, steps = 8, dt = 0.045) {
  const { vx, vy, ax } = computeInitialVelocity(side, angleDeg, tailwind);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const x = startX + vx * t + 0.5 * ax * t * t;
    const y = startY + vy * t + 0.5 * GRAV * t * t;
    pts.push({ x, y });
  }
  return pts;
}

/**
 * Search optimal firing angle for AI using deterministic simulation of the castle center.
 * Returns angle in [MIN_ANGLE_DEG, MAX_ANGLE_DEG].
 */
export function solveAiAngle(fromX, fromY, targetX, targetY, tailwind = false, mountainTopY = null) {
  // Sample candidate angles from 8 to 68 deg and pick the closest trajectory to (targetX, targetY)
  let bestAngle = 22;
  let bestErr = Infinity;
  const minCand = mountainTopY !== null ? 24 : MIN_ANGLE_DEG;
  const maxCand = mountainTopY !== null ? 68 : 48;

  for (let deg = minCand; deg <= maxCand; deg += 1.5) {
    const { vx, vy, ax } = computeInitialVelocity('blue', deg, tailwind);
    let x = fromX;
    let y = fromY;
    let cvx = vx;
    let cvy = vy;
    let blockedByMountain = false;

    for (let step = 0; step < 180; step++) {
      const dt = 0.025;
      cvx += ax * dt;
      cvy += GRAV * dt;
      x += cvx * dt;
      y += cvy * dt;

      if (mountainTopY !== null && Math.abs(x - (fromX + targetX) / 2) < 42 && y > mountainTopY) {
        blockedByMountain = true;
        break;
      }

      const dx = x - targetX;
      const dy = y - targetY;
      const err = dx * dx + dy * dy;
      if (err < bestErr) {
        bestErr = err;
        bestAngle = deg;
      }
      if (x < targetX - 120 || y > 430) break;
    }

    if (blockedByMountain && bestErr === Infinity) {
      bestAngle = 46;
    }
  }

  return clampAngle(bestAngle);
}
