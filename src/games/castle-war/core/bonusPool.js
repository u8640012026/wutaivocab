/**
 * Slot Machine Bonus Pool & Streak Tier System.
 * - Normal Pool (streak 1-2): mild buffs + max 5% mild negative ('arrows-5')
 * - Silver Pool (streak 3-4): fire/bomb arrows, thicken wall, +5 archers
 * - Gold Pool (streak 5+): kamikaze (guaranteed hit), arrows x10, +10 archers, full fortify
 * - Hidden comeback / mountain / night adjustments are never surfaced in UI.
 */

export const BONUS_CATALOG = {
  'archers+1': {
    id: 'archers+1',
    icon: '🏹',
    labelZh: '+1 弓手',
    labelEn: '+1 Archer',
    tier: 'normal',
  },
  'archers+2': {
    id: 'archers+2',
    icon: '👥',
    labelZh: '+2 弓手',
    labelEn: '+2 Archers',
    tier: 'normal',
  },
  'archers+5': {
    id: 'archers+5',
    icon: '⚔️',
    labelZh: '+5 弓手',
    labelEn: '+5 Archers',
    tier: 'silver',
  },
  'archers+10': {
    id: 'archers+10',
    icon: '👑',
    labelZh: '+10 弓手',
    labelEn: '+10 Archers',
    tier: 'gold',
  },
  'arrows+10': {
    id: 'arrows+10',
    icon: '🎯',
    labelZh: '+10 支箭',
    labelEn: '+10 Arrows',
    tier: 'normal',
  },
  arrowsX10: {
    id: 'arrowsX10',
    icon: '🌩️',
    labelZh: '萬箭齊發',
    labelEn: 'Arrow Storm x10',
    tier: 'gold',
  },
  fireArrow: {
    id: 'fireArrow',
    icon: '🔥',
    labelZh: '烈焰火箭',
    labelEn: 'Fire Arrows',
    tier: 'silver',
  },
  bombArrow: {
    id: 'bombArrow',
    icon: '💣',
    labelZh: '爆裂炸彈箭',
    labelEn: 'Bomb Arrows',
    tier: 'silver',
  },
  shield: {
    id: 'shield',
    icon: '🛡️',
    labelZh: '神山護盾',
    labelEn: 'Sacred Shield',
    tier: 'normal',
  },
  fortifyRepair: {
    id: 'fortifyRepair',
    icon: '🧱',
    labelZh: '修補城牆',
    labelEn: 'Repair Wall',
    tier: 'normal',
  },
  fortifyThicken: {
    id: 'fortifyThicken',
    icon: '🏰',
    labelZh: '加厚城防',
    labelEn: 'Thicken Wall',
    tier: 'silver',
  },
  fortifyFull: {
    id: 'fortifyFull',
    icon: '✨',
    labelZh: '銅牆鐵壁',
    labelEn: 'Full Fortify',
    tier: 'gold',
  },
  tailwind: {
    id: 'tailwind',
    icon: '🍃',
    labelZh: '順風助推',
    labelEn: 'Tailwind Boost',
    tier: 'normal',
  },
  kamikaze: {
    id: 'kamikaze',
    icon: '⚡',
    labelZh: '神風必中',
    labelEn: 'Golden Wind Hit',
    tier: 'gold',
  },
  'arrows-5': {
    id: 'arrows-5',
    icon: '💨',
    labelZh: '逆風 -5 箭',
    labelEn: 'Headwind -5 Arrows',
    tier: 'negative',
  },
};

export function getPoolTier(streak = 1) {
  if (streak >= 5) return 'gold';
  if (streak >= 3) return 'silver';
  return 'normal';
}

/**
 * Roll a bonus from the appropriate tier with hidden situational weights.
 */
export function rollSlotBonus(rng, {
  streak = 1,
  aliveArchers = 10,
  castleHpRatio = 1,
  mountainIntact = false,
  isNight = false,
} = {}) {
  const tier = getPoolTier(streak);
  const inDanger = aliveArchers <= 3 || castleHpRatio <= 0.2;

  let entries = [];
  if (tier === 'normal') {
    entries = [
      { id: 'archers+1', w: inDanger ? 26 : 18 },
      { id: 'archers+2', w: inDanger ? 20 : 12 },
      { id: 'arrows+10', w: 22 },
      { id: 'shield', w: inDanger ? 24 : 15 },
      { id: 'tailwind', w: 14 },
      { id: 'fortifyRepair', w: 14 },
      { id: 'fireArrow', w: (mountainIntact ? 6 : 0) + (isNight ? 4 : 0) },
      { id: 'bombArrow', w: (mountainIntact ? 4 : 0) + (inDanger ? 5 : 0) },
      // Negative capped at <= 5% only in normal pool
      { id: 'arrows-5', w: inDanger ? 0 : 4 },
    ];
  } else if (tier === 'silver') {
    entries = [
      { id: 'fireArrow', w: 26 + (mountainIntact ? 8 : 0) + (isNight ? 6 : 0) },
      { id: 'bombArrow', w: 24 + (mountainIntact ? 8 : 0) + (inDanger ? 8 : 0) },
      { id: 'archers+5', w: inDanger ? 26 : 18 },
      { id: 'fortifyThicken', w: 16 },
      { id: 'shield', w: inDanger ? 18 : 10 },
      { id: 'tailwind', w: 10 },
    ];
  } else {
    // Gold pool (streak 5+)
    entries = [
      { id: 'kamikaze', w: 30 },
      { id: 'arrowsX10', w: 26 },
      { id: 'archers+10', w: inDanger ? 22 : 10 },
      { id: 'fortifyFull', w: 14 },
      { id: 'bombArrow', w: 24 + (mountainIntact ? 6 : 0) },
    ];
  }

  const valid = entries.filter((e) => e.w > 0);
  const totalW = valid.reduce((sum, e) => sum + e.w, 0);
  let r = rng.next() * totalW;
  let pickedId = valid[valid.length - 1].id;
  for (const item of valid) {
    r -= item.w;
    if (r <= 0) {
      pickedId = item.id;
      break;
    }
  }

  return {
    tier,
    bonus: BONUS_CATALOG[pickedId],
  };
}
