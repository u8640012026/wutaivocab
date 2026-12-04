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

const buildPoseMap = (id) => ({
  idle: `/assets/word-arena/fighters/${id}/idle.webp`,
  atk_light: `/assets/word-arena/fighters/${id}/atk_light.webp`,
  atk_heavy: `/assets/word-arena/fighters/${id}/atk_heavy.webp`,
  atk_super: `/assets/word-arena/fighters/${id}/atk_super.webp`,
  hit_light: `/assets/word-arena/fighters/${id}/hit_light.webp`,
  hit_heavy: `/assets/word-arena/fighters/${id}/hit_heavy.webp`,
  victory: `/assets/word-arena/fighters/${id}/victory.webp`,
  defeat: `/assets/word-arena/fighters/${id}/defeat.webp`,
});

export const ARENA_ROSTER = [
  {
    id: 'rukai_warrior',
    role: 'hero',
    tier: 'hero',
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
    moves: {
      light: { zh: '木矛疾刺', en: 'Quick Spear Jab' },
      heavy: { zh: '山風斬擊', en: 'Mountain Gale Slash' },
      super: { zh: '百步神矛破曉貫', en: 'Dawnbreaker Spear Surge' },
    },
    ai: { errorRate: 0.25, reactionMs: 3200, jitterRatio: 0.18 },
    poses: buildPoseMap('rukai_warrior'),
    comingSoon: false,
  },
  {
    id: 'rukai_maiden',
    role: 'hero',
    tier: 'hero',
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
    moves: {
      light: { zh: '琉璃短矛', en: 'Bead Spear' },
      heavy: { zh: '百合旋風斬', en: 'Lily Whirl' },
      super: { zh: '聖山星火矢', en: 'Starfire Lance' },
    },
    ai: { errorRate: 0.25, reactionMs: 3200, jitterRatio: 0.18 },
    poses: buildPoseMap('rukai_maiden'),
    comingSoon: false,
  },
  {
    id: 'deer_walker',
    role: 'beast',
    tier: 'easy',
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
    moves: {
      light: { zh: '靈杖輕點', en: 'Spirit Staff Tap' },
      heavy: { zh: '林風迴旋擊', en: 'Forest Whirl Sweep' },
      super: { zh: '金角晨露貫穿', en: 'Golden Antler Surge' },
    },
    ai: {
      baseAccuracy: 0.68,
      errorRate: 0.32,
      missBoost: 0.12,
      maxAccuracy: 0.92,
      reactionMs: 3900,
      jitterRatio: 0.16,
      highComboSlowMs: 350,
    },
    poses: buildPoseMap('deer_walker'),
    comingSoon: false,
  },
  {
    id: 'squirrel_scout',
    role: 'beast',
    tier: 'easy',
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
    moves: {
      light: { zh: '疾風掠擊', en: 'Gale Tap' },
      heavy: { zh: '滑翔俯衝斬', en: 'Glider Dive' },
      super: { zh: '樹冠流星閃', en: 'Canopy Meteor' },
    },
    ai: {
      baseAccuracy: 0.62,
      errorRate: 0.38,
      missBoost: 0.14,
      maxAccuracy: 0.92,
      reactionMs: 3100,
      jitterRatio: 0.2,
    },
    poses: buildPoseMap('squirrel_scout'),
    comingSoon: false,
  },
  {
    id: 'boar_warrior',
    role: 'beast',
    tier: 'medium',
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
    moves: {
      light: { zh: '重拳木槌擊', en: 'Hardwood Club Jab' },
      heavy: { zh: '磐石野衝撞', en: 'Boulder Tusk Smash' },
      super: { zh: '怒岩震岳連擊', en: 'Earthshaker Stampede' },
    },
    ai: {
      baseAccuracy: 0.78,
      errorRate: 0.22,
      missBoost: 0.1,
      maxAccuracy: 0.95,
      reactionMs: 2800,
      jitterRatio: 0.16,
      enrageHpRatio: 0.5,
      enrageSpeedMult: 0.82,
      enrageAccuracyBonus: 0.08,
    },
    poses: buildPoseMap('boar_warrior'),
    comingSoon: false,
  },
  {
    id: 'viper_priest',
    role: 'beast',
    tier: 'medium',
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
    moves: {
      light: { zh: '菱紋鞭擊', en: 'Diamond Whip' },
      heavy: { zh: '聖蛇突襲', en: 'Sacred Strike' },
      super: { zh: '百步秘紋降臨', en: 'Totem Judgement' },
    },
    ai: {
      baseAccuracy: 0.82,
      errorRate: 0.18,
      missBoost: 0.1,
      maxAccuracy: 0.96,
      reactionMs: 2400,
      jitterRatio: 0.15,
      missGaugePenalty: 2,
    },
    poses: buildPoseMap('viper_priest'),
    comingSoon: false,
  },
  {
    id: 'leopard_god',
    role: 'beast',
    tier: 'hard',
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
    moves: {
      light: { zh: '電光影爪', en: 'Shadow Claw Slash' },
      heavy: { zh: '雙月十字裂', en: 'Twin Crescent Rend' },
      super: { zh: '雷雲瞬獄破', en: 'Thundercloud Tempest' },
    },
    ai: {
      baseAccuracy: 0.86,
      errorRate: 0.14,
      missBoost: 0.08,
      maxAccuracy: 0.96,
      reactionMs: 1900,
      minReactionMs: 1500,
      jitterRatio: 0.12,
      recoverySpeedMult: 0.9,
      enrageHpRatio: 0.4,
      enrageSpeedMult: 0.9,
      enrageAccuracyBonus: 0.06,
    },
    poses: buildPoseMap('leopard_god'),
    comingSoon: false,
  },
  {
    id: 'bear_titan',
    role: 'beast',
    tier: 'hard',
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
    moves: {
      light: { zh: 'V紋巨掌', en: 'Crescent Palm' },
      heavy: { zh: '裂地熊哮', en: 'Quake Roar' },
      super: { zh: '金月轟天掌', en: 'Moonburst Slam' },
    },
    ai: {
      baseAccuracy: 0.9,
      errorRate: 0.1,
      missBoost: 0.06,
      maxAccuracy: 0.98,
      reactionMs: 2150,
      minReactionMs: 1650,
      jitterRatio: 0.12,
      missGaugePenalty: 1,
      enrageHpRatio: 0.5,
      enrageSpeedMult: 0.92,
      enrageAccuracyBonus: 0.06,
    },
    poses: buildPoseMap('bear_titan'),
    comingSoon: false,
  },
];

export const PLAYABLE_FIGHTERS = ARENA_ROSTER.filter((f) => !f.comingSoon);
export const PLAYABLE_BEASTS = PLAYABLE_FIGHTERS.filter((f) => f.role === 'beast');

export const getFighterById = (id) =>
  PLAYABLE_FIGHTERS.find((f) => f.id === id) || PLAYABLE_FIGHTERS[0];
