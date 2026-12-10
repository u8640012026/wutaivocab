export const ARENA_MAX_HP = 2000;

export const COMBO_MILESTONES = {
  light: 2,
  heavy: 5,
  super: 8,
};

export const ARENA_DAMAGE = {
  light: 160,
  heavy: 340,
  super: 620,
};

export const ARENA_WRONG_STUN_MS = 800;

export const ARENA_MATCH_DURATION_SEC = 90;

export const ARENA_STAGE_BG = '/assets/word-arena/stages/wutai_altar_bg.webp';
export const ARENA_STAGE_BG_NIGHT = '/assets/word-arena/stages/wutai_altar_bg_night.webp';

export const ARENA_STAGES = {
  forest: {
    id: 'forest',
    nameZh: '霧臺林間草地',
    nameEn: 'Wutai Forest Glade',
    bgDay: '/assets/word-arena/stages/stage_forest.webp',
    bgNight: '/assets/word-arena/stages/stage_forest.webp',
    hasNativeNight: false,
  },
  canyon: {
    id: 'canyon',
    nameZh: '大武巨岩古道',
    nameEn: 'Dawu Slate Canyon',
    bgDay: '/assets/word-arena/stages/stage_canyon.webp',
    bgNight: '/assets/word-arena/stages/stage_canyon.webp',
    hasNativeNight: false,
  },
  altar: {
    id: 'altar',
    nameZh: '霧臺神聖祭壇',
    nameEn: 'Wutai Sacred Altar',
    bgDay: ARENA_STAGE_BG,
    bgNight: ARENA_STAGE_BG_NIGHT,
    hasNativeNight: true,
  },
};

export const getArenaStageForMatch = ({ matchMode, isOnline, rightFighter }) => {
  if (!isOnline && matchMode === '1p') {
    if (rightFighter?.tier === 'easy') return ARENA_STAGES.forest;
    if (rightFighter?.tier === 'medium') return ARENA_STAGES.canyon;
    return ARENA_STAGES.altar;
  }
  return ARENA_STAGES.altar;
};

const buildPoseMap = (id, hasSpecial = false) => ({
  idle: `/assets/word-arena/fighters/${id}/idle.webp`,
  atk_light: `/assets/word-arena/fighters/${id}/atk_light.webp`,
  atk_heavy: `/assets/word-arena/fighters/${id}/atk_heavy.webp`,
  atk_super: `/assets/word-arena/fighters/${id}/atk_super.webp`,
  hit_light: `/assets/word-arena/fighters/${id}/hit_light.webp`,
  hit_heavy: `/assets/word-arena/fighters/${id}/hit_heavy.webp`,
  victory: `/assets/word-arena/fighters/${id}/victory.webp`,
  defeat: `/assets/word-arena/fighters/${id}/defeat.webp`,
  ...(hasSpecial ? { special: `/assets/word-arena/fighters/${id}/special.webp` } : {}),
});

export const ARENA_ROSTER = [
  {
    id: 'rukai_warrior',
    role: 'hero',
    tier: 'hero',
    maxHp: 1950,
    damage: { light: 160, heavy: 340, super: 620 },
    pvp: { maxHp: 2150, damage: { light: 160, heavy: 340, super: 620 }, thrustDamage: 50 },
    nameZh: '魯凱青年勇士',
    nameEn: 'Rukai Spear Warrior',
    titleZh: '大武山長矛守衛',
    titleEn: 'Spear of Mount Dawu',
    tierLabelZh: '部落勇士',
    tierLabelEn: 'Tribal Hero',
    scale: 1.0,
    accentHex: '#ef4444',
    glowHex: '#f59e0b',
    badgeClass: 'from-rose-600 to-amber-500',
    special: {
      id: 'quick_thrust',
      nameZh: '疾風突刺',
      nameEn: 'Quick Thrust',
      descZh: '非施放招式時，每次答對額外突刺 +85 傷害（對戰 +50）',
      descEn: 'Non-skill hits deal +85 thrust damage (PvP +50)',
      thrustDamage: 85,
    },
    moves: {
      light: { zh: '木矛疾刺', en: 'Quick Spear Jab' },
      heavy: { zh: '山風斬擊', en: 'Mountain Gale Slash' },
      super: { zh: '百步神矛破曉貫', en: 'Dawnbreaker Spear Surge' },
    },
    ai: { baseAccuracy: 0.72, errorRate: 0.28, reactionMs: 3400, jitterRatio: 0.16 },
    poses: buildPoseMap('rukai_warrior', false),
    comingSoon: false,
  },
  {
    id: 'rukai_maiden',
    role: 'hero',
    tier: 'hero',
    maxHp: 1750,
    damage: { light: 160, heavy: 340, super: 620 },
    pvp: { maxHp: 1900, damage: { light: 150, heavy: 320, super: 580 }, regenPerSec: 8, healOnHit: 20 },
    nameZh: '魯凱女青年勇士',
    nameEn: 'Rukai Lily Lancer',
    titleZh: '百合琉璃女戰士',
    titleEn: 'Lily & Bead Lancer',
    tierLabelZh: '部落勇士',
    tierLabelEn: 'Tribal Hero',
    scale: 1.0,
    accentHex: '#ec4899',
    glowHex: '#f472b6',
    badgeClass: 'from-pink-500 to-rose-500',
    special: {
      id: 'lily_blessing',
      nameZh: '百合祝福',
      nameEn: 'Lily Blessing',
      descZh: '每秒回血 +10、答對 +35 HP；非招式答對 20% 降對手 1 格氣',
      descEn: '+10 HP/s, +35 HP on hit; 20% chance to drain 1 enemy gauge',
      regenPerSec: 10,
      healOnHit: 35,
      drainChance: 0.2,
      drainGauge: 1,
    },
    moves: {
      light: { zh: '琉璃短矛', en: 'Bead Spear' },
      heavy: { zh: '百合旋風斬', en: 'Lily Whirl' },
      super: { zh: '聖山星火矢', en: 'Starfire Lance' },
    },
    ai: { baseAccuracy: 0.72, errorRate: 0.28, reactionMs: 3400, jitterRatio: 0.16 },
    poses: buildPoseMap('rukai_maiden', false),
    comingSoon: false,
  },
  {
    id: 'deer_walker',
    role: 'beast',
    tier: 'easy',
    maxHp: 1650,
    damage: { light: 120, heavy: 260, super: 480 },
    pvp: { maxHp: 1950, damage: { light: 145, heavy: 300, super: 520 } },
    nameZh: '水鹿行者',
    nameEn: 'Sambar Deer Walker',
    titleZh: '初階草食神獸',
    titleEn: 'Tier 1 Forest Guardian',
    tierLabelZh: '初階神獸',
    tierLabelEn: 'Tier 1 Guardian',
    scale: 1.0,
    accentHex: '#10b981',
    glowHex: '#34d399',
    badgeClass: 'from-emerald-500 to-teal-500',
    special: {
      id: 'spring_heal',
      nameZh: '靈泉回春',
      nameEn: 'Spring Renewal',
      descZh: '受大招後專注加速，施放 8 連大招時回復 +800 HP（不限次數）',
      descEn: 'Focuses after taking a Super; each Super heals +800 HP',
      healAmount: 800,
      focusSpeedMult: 0.8,
      focusAccBonus: 0.14,
    },
    moves: {
      light: { zh: '靈杖輕點', en: 'Spirit Staff Tap' },
      heavy: { zh: '林風迴旋擊', en: 'Forest Whirl Sweep' },
      super: { zh: '金角晨露貫穿', en: 'Golden Antler Surge' },
    },
    ai: {
      baseAccuracy: 0.6,
      errorRate: 0.4,
      missBoost: 0.08,
      maxAccuracy: 0.86,
      reactionMs: 4200,
      minReactionMs: 2800,
      jitterRatio: 0.15,
      highComboSlowMs: 250,
    },
    poses: buildPoseMap('deer_walker', true),
    comingSoon: false,
  },
  {
    id: 'squirrel_scout',
    role: 'beast',
    tier: 'easy',
    maxHp: 1450,
    damage: { light: 125, heavy: 270, super: 500 },
    pvp: { maxHp: 1750, damage: { light: 145, heavy: 310, super: 560 } },
    nameZh: '飛鼠斥候',
    nameEn: 'Flying Squirrel Scout',
    titleZh: '大武林冠滑翔斥候',
    titleEn: 'Canopy Glider Scout',
    tierLabelZh: '初階神獸',
    tierLabelEn: 'Tier 1 Guardian',
    scale: 1.0,
    accentHex: '#0ea5e9',
    glowHex: '#38bdf8',
    badgeClass: 'from-sky-500 to-cyan-500',
    special: {
      id: 'airborne_glide',
      nameZh: '空中起飛',
      nameEn: 'Airborne Glide',
      descZh: '受大招後或首次開大後切換起飛狀態：20% 完全迴避＋減傷 50%',
      descEn: 'Airborne after Super: 20% dodge & 50% damage reduction',
      dodgeChance: 0.2,
      damageMult: 0.5,
    },
    moves: {
      light: { zh: '疾風掠擊', en: 'Gale Tap' },
      heavy: { zh: '滑翔俯衝斬', en: 'Glider Dive' },
      super: { zh: '樹冠流星閃', en: 'Canopy Meteor' },
    },
    ai: {
      baseAccuracy: 0.64,
      errorRate: 0.36,
      missBoost: 0.08,
      maxAccuracy: 0.86,
      reactionMs: 4000,
      minReactionMs: 2900,
      jitterRatio: 0.16,
    },
    poses: buildPoseMap('squirrel_scout', true),
    comingSoon: false,
  },
  {
    id: 'boar_warrior',
    role: 'beast',
    tier: 'medium',
    maxHp: 2200,
    damage: { light: 140, heavy: 300, super: 550 },
    pvp: { maxHp: 2350, damage: { light: 155, heavy: 330, super: 600 } },
    nameZh: '山林野豬勇士',
    nameEn: 'Forest Boar Brawler',
    titleZh: '中階猛獸神獸',
    titleEn: 'Tier 2 Iron Tusk',
    tierLabelZh: '中階神獸',
    tierLabelEn: 'Tier 2 Guardian',
    scale: 1.14,
    accentHex: '#f97316',
    glowHex: '#fbbf24',
    badgeClass: 'from-orange-500 to-amber-600',
    special: {
      id: 'iron_guard',
      nameZh: '磐石盾防',
      nameEn: 'Ironwood Guard',
      descZh: '5 連重斬或血量首降 60% 時舉盾 6 秒，期間所有傷害減半 50%',
      descEn: 'Heavy strike or <=60% HP raises a 6s shield (-50% damage taken)',
      shieldDurationMs: 6000,
      damageMult: 0.5,
      hpTriggerRatio: 0.6,
    },
    moves: {
      light: { zh: '重拳木槌擊', en: 'Hardwood Club Jab' },
      heavy: { zh: '磐石野衝撞', en: 'Boulder Tusk Smash' },
      super: { zh: '怒岩震岳連擊', en: 'Earthshaker Stampede' },
    },
    ai: {
      baseAccuracy: 0.7,
      errorRate: 0.3,
      missBoost: 0.08,
      maxAccuracy: 0.88,
      reactionMs: 3600,
      minReactionMs: 2600,
      jitterRatio: 0.15,
    },
    poses: buildPoseMap('boar_warrior', true),
    comingSoon: false,
  },
  {
    id: 'viper_priest',
    role: 'beast',
    tier: 'medium',
    maxHp: 2300,
    damage: { light: 140, heavy: 300, super: 360 },
    pvp: { maxHp: 2200, damage: { light: 150, heavy: 315, super: 400 } },
    nameZh: '百步蛇祭司',
    nameEn: 'Hundred-Pacer Shaman',
    titleZh: '百步聖紋圖騰祭司',
    titleEn: 'Sacred Totem Shaman',
    tierLabelZh: '中階神獸',
    tierLabelEn: 'Tier 2 Guardian',
    scale: 1.14,
    accentHex: '#14b8a6',
    glowHex: '#2dd4bf',
    badgeClass: 'from-teal-600 to-emerald-500',
    special: {
      id: 'viper_venom',
      nameZh: '削氣毒霧',
      nameEn: 'Venom Totem',
      descZh: '5 連降對手 1 格氣；8 連大招施放毒霧每秒扣血 100 持續 5 秒',
      descEn: 'Heavy drains 1 gauge; Super inflicts 100 poison/s for 5s',
      heavyDrainGauge: 1,
      poisonDps: 100,
      poisonDurationSec: 5,
    },
    moves: {
      light: { zh: '菱紋鞭擊', en: 'Diamond Whip' },
      heavy: { zh: '聖蛇突襲', en: 'Sacred Strike' },
      super: { zh: '百步秘紋降臨', en: 'Totem Judgement' },
    },
    ai: {
      baseAccuracy: 0.72,
      errorRate: 0.28,
      missBoost: 0.08,
      maxAccuracy: 0.9,
      reactionMs: 3400,
      minReactionMs: 2500,
      jitterRatio: 0.14,
    },
    poses: buildPoseMap('viper_priest', true),
    comingSoon: false,
  },
  {
    id: 'leopard_god',
    role: 'beast',
    tier: 'hard',
    maxHp: 2750,
    damage: { light: 145, heavy: 310, super: 560 },
    pvp: { maxHp: 2350, damage: { light: 150, heavy: 315, super: 560 } },
    nameZh: '大武山雲豹戰神',
    nameEn: 'Clouded Leopard War God',
    titleZh: '高階魔王神獸',
    titleEn: 'Tier 3 Apex Boss',
    tierLabelZh: '魔王神獸',
    tierLabelEn: 'Tier 3 Boss',
    scale: 1.22,
    accentHex: '#8b5cf6',
    glowHex: '#f59e0b',
    badgeClass: 'from-purple-600 to-amber-500',
    special: {
      id: 'flame_enrage',
      nameZh: '雷火狂暴',
      nameEn: 'Flame Enrage',
      descZh: '血量 <= 45% 周身燃燒火焰，所有攻擊力提升 1.5 倍',
      descEn: 'At <=45% HP, ignites in flames with 1.5x attack power',
      enrageHpRatio: 0.45,
      enrageDamageMult: 1.5,
    },
    moves: {
      light: { zh: '電光影爪', en: 'Shadow Claw Slash' },
      heavy: { zh: '雙月十字裂', en: 'Twin Crescent Rend' },
      super: { zh: '雷雲瞬獄破', en: 'Thundercloud Tempest' },
    },
    ai: {
      baseAccuracy: 0.76,
      errorRate: 0.24,
      missBoost: 0.06,
      maxAccuracy: 0.9,
      reactionMs: 1950,
      minReactionMs: 1500,
      jitterRatio: 0.12,
      recoverySpeedMult: 0.92,
      enrageHpRatio: 0.45,
      enrageSpeedMult: 0.87,
      enrageAccuracyBonus: 0.05,
    },
    poses: buildPoseMap('leopard_god', true),
    comingSoon: false,
  },
  {
    id: 'bear_titan',
    role: 'beast',
    tier: 'hard',
    maxHp: 3050,
    damage: { light: 140, heavy: 300, super: 540 },
    pvp: { maxHp: 2450, damage: { light: 145, heavy: 305, super: 540 } },
    nameZh: '台灣黑熊霸主',
    nameEn: 'Formosan Bear Titan',
    titleZh: '大武山月紋巨熊',
    titleEn: 'Crescent Mountain Titan',
    tierLabelZh: '魔王神獸',
    tierLabelEn: 'Tier 3 Boss',
    scale: 1.26,
    accentHex: '#eab308',
    glowHex: '#fde047',
    badgeClass: 'from-yellow-600 to-amber-500',
    special: {
      id: 'titan_stack',
      nameZh: '霸主戰意',
      nameEn: 'Titan Momentum',
      descZh: '每次攻擊後下次傷害 x1.05 無上限疊加，金光隨層數增強（第 5 層最亮）',
      descEn: 'Each attack stacks x1.05 damage infinitely; golden aura caps at 5 stacks',
      stackMult: 1.05,
      maxVisualStacks: 5,
    },
    moves: {
      light: { zh: 'V紋巨掌', en: 'Crescent Palm' },
      heavy: { zh: '裂地熊哮', en: 'Quake Roar' },
      super: { zh: '金月轟天掌', en: 'Moonburst Slam' },
    },
    ai: {
      baseAccuracy: 0.78,
      errorRate: 0.22,
      missBoost: 0.06,
      maxAccuracy: 0.9,
      reactionMs: 2100,
      minReactionMs: 1600,
      jitterRatio: 0.12,
    },
    poses: buildPoseMap('bear_titan', true),
    comingSoon: false,
  },
];

export const PLAYABLE_FIGHTERS = ARENA_ROSTER.filter((f) => !f.comingSoon);
export const PLAYABLE_BEASTS = PLAYABLE_FIGHTERS.filter((f) => f.role === 'beast');
export const PLAYABLE_HEROES = PLAYABLE_FIGHTERS.filter((f) => f.role === 'hero');

export const getFighterById = (id) =>
  PLAYABLE_FIGHTERS.find((f) => f.id === id) || PLAYABLE_FIGHTERS[0];

export const isFighterUnlocked = (fighterOrId, unlockedIds = []) => {
  const fighter = typeof fighterOrId === 'string' ? getFighterById(fighterOrId) : fighterOrId;
  if (!fighter) return false;
  if (fighter.role === 'hero') return true;
  return Array.isArray(unlockedIds) && unlockedIds.includes(fighter.id);
};

export const PVP2V2_STATS = {
  rukai_warrior: { maxHp: 2150, thrustDamage: 78 },
  rukai_maiden: { maxHp: 2100, regenPerSec: 14, healOnHit: 30, drainChance: 0.24 },
  deer_walker: { maxHp: 2050, healAmount: 740 },
  squirrel_scout: { maxHp: 2050, airborneMs: 5500, dodgeChance: 0.16, airMult: 0.68 },
  boar_warrior: { maxHp: 2150, shieldMs: 4800, shieldMult: 0.76 },
  viper_priest: { maxHp: 2200, superDmg: 480, poisonDps: 110, poisonDurationSec: 5 },
  leopard_god: { maxHp: 2250, enrageHpRatio: 0.50, enrageMult: 1.50 },
  bear_titan: { maxHp: 2350, stackMult: 1.06 },
};

export const getCombatStats = (fighter, isPvP = false, is2v2 = false) => {
  if (!fighter) {
    return {
      maxHp: ARENA_MAX_HP,
      damage: ARENA_DAMAGE,
      regenPerSec: 0,
      healOnHit: 0,
      thrustDamage: 0,
    };
  }
  const pvp = isPvP ? fighter.pvp : null;
  const ov2 = (isPvP && is2v2) ? (PVP2V2_STATS[fighter.id] || {}) : {};
  const baseDamage = pvp?.damage ?? fighter.damage ?? ARENA_DAMAGE;
  return {
    maxHp: ov2.maxHp ?? pvp?.maxHp ?? fighter.maxHp ?? ARENA_MAX_HP,
    damage: ov2.superDmg ? { ...baseDamage, super: ov2.superDmg } : baseDamage,
    regenPerSec: ov2.regenPerSec ?? pvp?.regenPerSec ?? fighter.special?.regenPerSec ?? 0,
    healOnHit: ov2.healOnHit ?? pvp?.healOnHit ?? fighter.special?.healOnHit ?? 0,
    thrustDamage: ov2.thrustDamage ?? pvp?.thrustDamage ?? fighter.special?.thrustDamage ?? 0,
    ...(is2v2 ? { pvp2v2: ov2 } : {}),
  };
};
