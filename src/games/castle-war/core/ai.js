import { rollSlotBonus } from './bonusPool.js';
import { solveAiAngle, clampAngle } from './physics.js';
import { applyBonusToSide, spawnVolley } from './state.js';

/**
 * AI Controller for General Boar (山豬將軍).
 * Fires every ~8-10 seconds with realistic accuracy & angle spread.
 */
export function createAiController(rng) {
  return {
    nextActionSec: 4.5 + rng.range(1.5, 3.5),
  };
}

export function stepAiController(aiCtrl, state, rng) {
  if (state.winner || state.elapsedSec < aiCtrl.nextActionSec) return false;

  aiCtrl.nextActionSec = state.elapsedSec + rng.range(7.8, 10.2);

  // AI answers a virtual question (~72% accuracy)
  const correct = rng.next() < 0.72;
  if (!correct) {
    state.blue.streak = 0;
    return false;
  }

  state.blue.streak += 1;
  const aliveArchers = state.blue.archers.filter((a) => a.alive).length;
  const { bonus } = rollSlotBonus(rng, {
    streak: Math.min(4, state.blue.streak), // AI difficulty relies on aim/accuracy, not archer spam
    aliveArchers,
    castleHpRatio: state.blue.hp / state.blue.maxHp,
    mountainIntact: Boolean(state.mountain?.active),
    isNight: state.isNight,
  });

  applyBonusToSide(state.blue, bonus.id, state.elapsedSec, rng);

  // If AI still has alive archers, aim & fire
  const updatedAlive = state.blue.archers.filter((a) => a.alive);
  if (updatedAlive.length === 0) return false;

  const avgX = updatedAlive.reduce((s, a) => s + a.x, 0) / updatedAlive.length;
  const avgY = updatedAlive.reduce((s, a) => s + a.y, 0) / updatedAlive.length;
  const mountainTopY = state.mountain?.active ? state.mountain.topY - 14 : null;

  const ideal = solveAiAngle(
    avgX - 14,
    avgY - 14,
    state.red.geo.centerX,
    state.red.geo.centerY,
    state.blue.pendingBuff.tailwind,
    mountainTopY
  );
  const noisyAngle = clampAngle(ideal + rng.gaussian() * 3.8);
  spawnVolley(state, 'blue', noisyAngle, rng);
  return true;
}
