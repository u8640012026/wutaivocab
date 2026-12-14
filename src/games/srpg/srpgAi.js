import { getDirectionBetween, manhattan } from './isoMath.js';
import {
  calculateCombatPreview,
  computeReachableTiles,
  computeTargetsFrom
} from './srpgEngine.js';

/**
 * Pure scoring AI matching Muse handoff section 7:
 * 1. Prioritize guaranteed kill-shots while avoiding massive overkill.
 * 2. Favor flank/backstab arcs; penalize lethal counterattacks.
 * 3. Avoid diving deep next to multiple opponents unless securing a kill.
 * 4. Support/boss units prefer healing hurt allies and staying at range 2.
 * 5. Low-HP (<35%) units retreat if no kill-shot is available.
 */
export function chooseAiTurn(state, unitId) {
  const unit = state.units.find((u) => u.uid === unitId && u.hp > 0);
  if (!unit) return null;

  const opponents = state.units.filter((u) => u.hp > 0 && u.team !== unit.team);
  const allies = state.units.filter((u) => u.hp > 0 && u.team === unit.team);
  if (opponents.length === 0) return null;

  const reachable = computeReachableTiles(state, unit.uid);
  const lowHp = unit.hp / unit.maxHp < 0.35;
  let bestPlan = null;

  for (const tile of reachable.values()) {
    const tempUnit = { ...unit, col: tile.col, row: tile.row };
    const adjacentOpponents = opponents.filter((opp) => manhattan(tile, opp) === 1).length;
    const minOppDist = Math.min(...opponents.map((opp) => manhattan(tile, opp)));

    const { attackTargets, healTargets } = computeTargetsFrom(state, tempUnit, tile);

    // Evaluate Attack options from this destination tile
    for (const target of attackTargets) {
      tempUnit.facing = getDirectionBetween(tile, target, unit.facing);
      const preview = calculateCombatPreview(tempUnit, target, 0);

      let score = 0;
      if (preview.lethal) {
        score += 130 - Math.max(0, preview.damage - target.hp) * 2;
      } else {
        score += preview.damage * 3.2;
        if (preview.arc === 'back') score += 28;
        else if (preview.arc === 'side') score += 14;
      }

      if (preview.canCounter) {
        score -= preview.counterDamage * 2.1;
        if (preview.counterDamage >= unit.hp) score -= 70;
      }

      if (!preview.lethal && adjacentOpponents >= 2) {
        score -= adjacentOpponents * 18;
      }
      if (unit.rng > 1 && minOppDist === 1) {
        score -= 22;
      }
      if (lowHp && !preview.lethal) {
        score -= 20;
      }
      // Slight bias toward focusing weaker or closer threats
      score += Math.max(0, 10 - Math.round(target.hp / 4));

      if (!bestPlan || score > bestPlan.score) {
        bestPlan = {
          score,
          dest: { col: tile.col, row: tile.row },
          actionType: 'attack',
          targetId: target.uid,
          targetTile: { col: target.col, row: target.row }
        };
      }
    }

    // Evaluate Heal options (e.g. Sambar Boss AoE Heal)
    if (unit.healPower > 0 && unit.healCd <= 0 && healTargets.length > 0) {
      for (const ally of healTargets) {
        const injuredNeighbors =
          unit.healAoe > 0
            ? allies.filter((a) => manhattan(ally, a) <= unit.healAoe && a.hp < a.maxHp)
            : [ally];

        const totalMissing = injuredNeighbors.reduce(
          (acc, a) => acc + Math.min(unit.healPower, a.maxHp - a.hp),
          0
        );
        if (totalMissing <= 0) continue;

        let score = 26 + totalMissing * 4.2;
        if (ally.hp / ally.maxHp < 0.5) score += 25;
        if (unit.isBoss && minOppDist >= 2) score += 14;
        if (adjacentOpponents > 0) score -= adjacentOpponents * 16;

        if (!bestPlan || score > bestPlan.score) {
          bestPlan = {
            score,
            dest: { col: tile.col, row: tile.row },
            actionType: 'heal',
            targetId: ally.uid,
            targetTile: { col: ally.col, row: ally.row }
          };
        }
      }
    }

    // Evaluate Wait / Reposition option
    let waitScore = 0;
    if (lowHp) {
      waitScore += minOppDist * 7;
    } else if (unit.isBoss || unit.rng > 1) {
      // Support / ranged stays near ideal distance 2-3
      waitScore += Math.max(0, 14 - Math.abs(minOppDist - 3) * 4);
    } else {
      // Melee approaches opponent
      waitScore += Math.max(0, 18 - minOppDist * 4);
    }
    waitScore -= adjacentOpponents * 12;

    if (!bestPlan || waitScore > bestPlan.score) {
      bestPlan = {
        score: waitScore,
        dest: { col: tile.col, row: tile.row },
        actionType: 'wait',
        targetId: null,
        targetTile: null
      };
    }
  }

  if (!bestPlan) return null;

  // Choose optimal post-action facing toward nearest alive opponent
  let nearestOpp = opponents[0];
  let bestDist = Infinity;
  for (const opp of opponents) {
    if (bestPlan.actionType === 'attack' && opp.uid === bestPlan.targetId) {
      // If we attacked a surviving enemy, prefer facing them unless another is closer
      const d = manhattan(bestPlan.dest, opp);
      if (d <= bestDist) {
        bestDist = d;
        nearestOpp = opp;
      }
    } else {
      const d = manhattan(bestPlan.dest, opp);
      if (d < bestDist) {
        bestDist = d;
        nearestOpp = opp;
      }
    }
  }

  return {
    ...bestPlan,
    endFacing: getDirectionBetween(bestPlan.dest, nearestOpp, unit.facing)
  };
}
