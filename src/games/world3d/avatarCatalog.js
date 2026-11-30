import { resolveItemMetadata } from '../../utils/inventoryHelper.js';

/**
 * Paper-Doll Avatar Catalog for Wutai Town 3D (Batch 3B & 3C).
 * Pure data & helper module (zero Three.js imports) shared by:
 * - avatarBuilder3D.js (3D mesh & CanvasTexture builder)
 * - AvatarShowcaseView.jsx (local 3D preview studio)
 * - WardrobeModal.jsx, StudentContext.jsx, useTownMultiplayer.js, remotePlayers3D.js
 *
 * IMPORTANT: Append-only ordering for AVATAR_BODIES / SKINS / HAIRS / HAIR_COLORS / TOPS / BOTTOMS
 * so 6-char compact outfit codes remain permanently backwards-compatible.
 * Every unlock recipe itemId strictly references src/games/town/townData.js TOWN_ITEMS.
 */

export const AVATAR_BODIES = [
  {
    id: 'body_standard',
    nameZh: '標準均衡',
    nameEn: 'Standard',
    tier: 'free',
    proportions: { torsoW: 0.62, torsoH: 0.72, torsoD: 0.36, legH: 0.62, legW: 0.23, armW: 0.19, armH: 0.58, headR: 0.31 }
  },
  {
    id: 'body_tall',
    nameZh: '修長高挑',
    nameEn: 'Tall & Slim',
    tier: 'free',
    proportions: { torsoW: 0.54, torsoH: 0.80, torsoD: 0.32, legH: 0.72, legW: 0.20, armW: 0.17, armH: 0.64, headR: 0.30 }
  },
  {
    id: 'body_chibi',
    nameZh: '圓潤可愛',
    nameEn: 'Cute & Round',
    tier: 'free',
    proportions: { torsoW: 0.68, torsoH: 0.62, torsoD: 0.42, legH: 0.50, legW: 0.25, armW: 0.20, armH: 0.50, headR: 0.35 }
  },
  {
    id: 'body_athletic',
    nameZh: '壯碩活力',
    nameEn: 'Athletic',
    tier: 'free',
    proportions: { torsoW: 0.70, torsoH: 0.75, torsoD: 0.40, legH: 0.64, legW: 0.25, armW: 0.22, armH: 0.60, headR: 0.31 }
  }
];

export const AVATAR_SKINS = [
  { id: 'skin_fair', nameZh: '白皙光采', nameEn: 'Fair Glow', hex: '#fde6c4', shadowHex: '#f3cfa0', tier: 'free' },
  { id: 'skin_warm', nameZh: '暖杏自然', nameEn: 'Warm Peach', hex: '#f5cba7', shadowHex: '#e0ae84', tier: 'free' },
  { id: 'skin_tan', nameZh: '陽光小麥', nameEn: 'Sun-Kissed', hex: '#d49a6a', shadowHex: '#b87d4e', tier: 'free' },
  { id: 'skin_deep', nameZh: '古銅健康', nameEn: 'Deep Bronze', hex: '#9c6440', shadowHex: '#7d4c2d', tier: 'free' }
];

export const AVATAR_HAIR_COLORS = [
  { id: 'hc_black', nameZh: '曜石黑', nameEn: 'Jet Black', hex: '#1e293b', highlightHex: '#334155', tier: 'free' },
  { id: 'hc_brown', nameZh: '栗子棕', nameEn: 'Chestnut Brown', hex: '#6b4423', highlightHex: '#8c5a32', tier: 'free' },
  { id: 'hc_amber', nameZh: '焦糖金', nameEn: 'Caramel Amber', hex: '#c27d38', highlightHex: '#df9a52', tier: 'free' },
  { id: 'hc_slate', nameZh: '霧藍灰', nameEn: 'Slate Blue', hex: '#475569', highlightHex: '#64748b', tier: 'free' }
];

export const AVATAR_HAIRS = [
  // Free (4)
  { id: 'hair_short', nameZh: '俐落短髮', nameEn: 'Neat Short', style: 'short', tier: 'free' },
  { id: 'hair_parted', nameZh: '旁分學生頭', nameEn: 'Side-Parted Bob', style: 'parted', tier: 'free' },
  { id: 'hair_pigtails', nameZh: '雙馬尾', nameEn: 'Twin Pigtails', style: 'pigtails', tier: 'free' },
  { id: 'hair_long', nameZh: '柔順長髮', nameEn: 'Flowing Long', style: 'long', tier: 'free' },

  // Unlockable Singles (3)
  {
    id: 'hair_punk',
    nameZh: '搖滾龐克刺蝟頭',
    nameEn: 'Punk Spiky Hair',
    style: 'punk',
    tier: 'unlockable',
    overrideColor: '#e11d48',
    recipe: [{ itemId: 'apple_item', count: 10 }]
  },
  {
    id: 'hair_buns',
    nameZh: '甜心雙丸子頭',
    nameEn: 'Sweet Twin Buns',
    style: 'buns',
    tier: 'unlockable',
    recipe: [
      { itemId: 'banana_item', count: 8 },
      { itemId: 'milk_item', count: 2 }
    ]
  },
  {
    id: 'hair_scholar_curl',
    nameZh: '學院捲髮黑框眼鏡',
    nameEn: 'Scholar Curls & Glasses',
    style: 'scholar_curl',
    tier: 'unlockable',
    hasGlasses: true,
    recipe: [
      { itemId: 'pencil_item', count: 5 },
      { itemId: 'workbook_item', count: 3 }
    ]
  },

  // Set Headpieces (4) — unlocked together with their themed set, can be worn solo or paired
  {
    id: 'hair_cinema_star',
    nameZh: '星光 3D 墨鏡貝雷帽',
    nameEn: 'Starlight 3D Visor Beret',
    style: 'cinema_star',
    tier: 'set',
    setId: 'set_cinema_star',
    overrideColor: '#1e1b4b'
  },
  {
    id: 'hair_clinic_doctor',
    nameZh: '小小醫師額鏡頭飾',
    nameEn: 'Junior Doctor Headband',
    style: 'clinic_doctor',
    tier: 'set',
    setId: 'set_clinic_doctor'
  },
  {
    id: 'hair_wutai_explorer',
    nameZh: '大武山探險鴨舌帽',
    nameEn: 'Dawushan Explorer Cap',
    style: 'wutai_explorer',
    tier: 'set',
    setId: 'set_wutai_explorer'
  },
  {
    id: 'hair_rukai_festival',
    nameZh: '魯凱百合鷹羽冠飾',
    nameEn: 'Rukai Lily & Feather Crown',
    style: 'rukai_festival',
    tier: 'set',
    setId: 'set_rukai_festival'
  }
];

export const AVATAR_TOPS = [
  // Free (4)
  { id: 'top_forest', nameZh: '森林綠純棉 T', nameEn: 'Forest Green Tee', pattern: 'solid_tee', primary: '#10b981', secondary: '#ecfdf5', tier: 'free' },
  { id: 'top_ocean', nameZh: '海洋藍純棉 T', nameEn: 'Ocean Blue Tee', pattern: 'solid_tee', primary: '#0284c7', secondary: '#e0f2fe', tier: 'free' },
  { id: 'top_sunny', nameZh: '暖陽黃純棉 T', nameEn: 'Sunny Yellow Tee', pattern: 'solid_tee', primary: '#f59e0b', secondary: '#fef3c7', tier: 'free' },
  { id: 'top_coral', nameZh: '珊瑚橘純棉 T', nameEn: 'Coral Orange Tee', pattern: 'solid_tee', primary: '#f97316', secondary: '#ffedd5', tier: 'free' },

  // Unlockable Singles (3)
  {
    id: 'top_brunch_tee',
    nameZh: '活力早午餐像素 T',
    nameEn: 'Brunch Pixel Tee',
    pattern: 'brunch_pixel',
    primary: '#fefce8',
    secondary: '#f59e0b',
    accent: '#ef4444',
    tier: 'unlockable',
    recipe: [
      { itemId: 'sandwich_item', count: 4 },
      { itemId: 'milk_item', count: 4 }
    ]
  },
  {
    id: 'top_graffiti_hoodie',
    nameZh: '彩繪塗鴉連帽衣',
    nameEn: 'Graffiti Hoodie',
    pattern: 'graffiti_hoodie',
    primary: '#312e81',
    secondary: '#ec4899',
    accent: '#22d3ee',
    hasHood: true,
    tier: 'unlockable',
    recipe: [
      { itemId: 'marker_item', count: 6 },
      { itemId: 'eraser_item', count: 6 }
    ]
  },
  {
    id: 'top_jersey_24',
    nameZh: '熱血 24 號籃球衣',
    nameEn: 'Hoops #24 Jersey',
    pattern: 'jersey_24',
    primary: '#dc2626',
    secondary: '#facc15',
    accent: '#ffffff',
    sleeveless: true,
    tier: 'unlockable',
    recipe: [
      { itemId: 'basketball_item', count: 3 },
      { itemId: 'water_bottle_item', count: 3 }
    ]
  },

  // Set Tops (4)
  {
    id: 'top_cinema_star',
    nameZh: '星光金邊燕尾夾克',
    nameEn: 'Starlight Tux Jacket',
    pattern: 'cinema_star',
    primary: '#1e1b4b',
    secondary: '#fbbf24',
    accent: '#f43f5e',
    tier: 'set',
    setId: 'set_cinema_star'
  },
  {
    id: 'top_clinic_doctor',
    nameZh: '貓頭鷹白袍聽診器',
    nameEn: 'Owl Clinic Lab Coat',
    pattern: 'clinic_doctor',
    primary: '#f8fafc',
    secondary: '#10b981',
    accent: '#334155',
    tier: 'set',
    setId: 'set_clinic_doctor'
  },
  {
    id: 'top_wutai_explorer',
    nameZh: '山林探險多口袋背心',
    nameEn: 'Trail Explorer Vest',
    pattern: 'wutai_explorer',
    primary: '#b45309',
    secondary: '#15803d',
    accent: '#fef3c7',
    hasBackpack: true,
    tier: 'set',
    setId: 'set_wutai_explorer'
  },
  {
    id: 'top_rukai_festival',
    nameZh: '魯凱百步蛇琉璃盛裝上衣',
    nameEn: 'Rukai Totem Festival Top',
    pattern: 'rukai_festival',
    primary: '#0f172a',
    secondary: '#ef4444',
    accent: '#facc15',
    tier: 'set',
    setId: 'set_rukai_festival'
  }
];

export const AVATAR_BOTTOMS = [
  // Free (4)
  { id: 'bot_denim', nameZh: '單寧牛仔褲', nameEn: 'Denim Jeans', pattern: 'denim', primary: '#1d4ed8', secondary: '#93c5fd', shape: 'pants', tier: 'free' },
  { id: 'bot_khaki', nameZh: '卡其五分短褲', nameEn: 'Khaki Shorts', pattern: 'shorts', primary: '#d97706', secondary: '#fde68a', shape: 'shorts', tier: 'free' },
  { id: 'bot_skirt_navy', nameZh: '深藍百褶裙', nameEn: 'Navy Pleated Skirt', pattern: 'pleated', primary: '#1e3a8a', secondary: '#ffffff', shape: 'skirt', tier: 'free' },
  { id: 'bot_jogger', nameZh: '灰黑運動束口褲', nameEn: 'Charcoal Joggers', pattern: 'jogger', primary: '#334155', secondary: '#e2e8f0', shape: 'pants', tier: 'free' },

  // Unlockable Singles (3)
  {
    id: 'bot_polkadot_pants',
    nameZh: '奇幻波卡圓點長褲',
    nameEn: 'Polka-Dot Pants',
    pattern: 'polkadot',
    primary: '#6d28d9',
    secondary: '#fde047',
    accent: '#f472b6',
    shape: 'pants',
    tier: 'unlockable',
    recipe: [
      { itemId: 'bus_ticket', count: 4 },
      { itemId: 'train_ticket', count: 2 }
    ]
  },
  {
    id: 'bot_plaid_skirt',
    nameZh: '英倫格紋百褶裙',
    nameEn: 'British Plaid Skirt',
    pattern: 'plaid',
    primary: '#b91c1c',
    secondary: '#1e293b',
    accent: '#fef08a',
    shape: 'skirt',
    tier: 'unlockable',
    recipe: [
      { itemId: 'storybook_item', count: 3 },
      { itemId: 'ruler_item', count: 4 }
    ]
  },
  {
    id: 'bot_cargo_pants',
    nameZh: '山林迷彩工裝褲',
    nameEn: 'Camo Cargo Pants',
    pattern: 'camo',
    primary: '#3f6212',
    secondary: '#65a30d',
    accent: '#713f12',
    shape: 'pants',
    tier: 'unlockable',
    recipe: [
      { itemId: 'science_kit', count: 2 },
      { itemId: 'salad_item', count: 4 }
    ]
  },

  // Set Bottoms (4)
  {
    id: 'bot_cinema_star',
    nameZh: '星光金線西裝褲',
    nameEn: 'Starlight Tailored Pants',
    pattern: 'cinema_star',
    primary: '#1e1b4b',
    secondary: '#fbbf24',
    shape: 'pants',
    tier: 'set',
    setId: 'set_cinema_star'
  },
  {
    id: 'bot_clinic_doctor',
    nameZh: '潔淨薄荷診療長褲',
    nameEn: 'Mint Clinic Slacks',
    pattern: 'clinic_doctor',
    primary: '#0f766e',
    secondary: '#ccfbf1',
    shape: 'pants',
    tier: 'set',
    setId: 'set_clinic_doctor'
  },
  {
    id: 'bot_wutai_explorer',
    nameZh: '大武山防風健行褲',
    nameEn: 'Trail Cargo Shorts',
    pattern: 'wutai_explorer',
    primary: '#78350f',
    secondary: '#f59e0b',
    shape: 'shorts',
    tier: 'set',
    setId: 'set_wutai_explorer'
  },
  {
    id: 'bot_rukai_festival',
    nameZh: '魯凱傳統菱紋織布裙',
    nameEn: 'Rukai Woven Festival Skirt',
    pattern: 'rukai_festival',
    primary: '#0f172a',
    secondary: '#ef4444',
    accent: '#facc15',
    shape: 'skirt',
    tier: 'set',
    setId: 'set_rukai_festival'
  }
];

export const AVATAR_SETS = [
  {
    id: 'set_cinema_star',
    icon: '🎬',
    nameZh: '黑熊影城星光套裝',
    nameEn: 'Black Bear Cinema Star Set',
    hairId: 'hair_cinema_star',
    topId: 'top_cinema_star',
    bottomId: 'bot_cinema_star',
    recipe: [
      { itemId: 'movie_ticket', count: 2 },
      { itemId: 'popcorn_item', count: 3 },
      { itemId: 'cinema_3d_glasses', count: 2 },
      { itemId: 'bus_ticket', count: 4 },
      { itemId: 'banana_item', count: 5 }
    ]
  },
  {
    id: 'set_clinic_doctor',
    icon: '🏥',
    nameZh: '貓頭鷹小小醫師套裝',
    nameEn: 'Owl Junior Doctor Set',
    hairId: 'hair_clinic_doctor',
    topId: 'top_clinic_doctor',
    bottomId: 'bot_clinic_doctor',
    recipe: [
      { itemId: 'thermometer_item', count: 2 },
      { itemId: 'bandaid_item', count: 4 },
      { itemId: 'herbal_tea_item', count: 3 },
      { itemId: 'math_book', count: 2 },
      { itemId: 'salad_item', count: 4 }
    ]
  },
  {
    id: 'set_wutai_explorer',
    icon: '⛰️',
    nameZh: '大武山探險小隊長套裝',
    nameEn: 'Dawushan Explorer Captain Set',
    hairId: 'hair_wutai_explorer',
    topId: 'top_wutai_explorer',
    bottomId: 'bot_wutai_explorer',
    recipe: [
      { itemId: 'backpack_item', count: 2 },
      { itemId: 'baseball_cap', count: 2 },
      { itemId: 'umbrella_item', count: 2 },
      { itemId: 'train_ticket', count: 2 },
      { itemId: 'bread_item', count: 3 }
    ]
  },
  {
    id: 'set_rukai_festival',
    icon: '🦅',
    nameZh: '魯凱百步蛇慶典盛裝',
    nameEn: 'Rukai Hundred-Pacer Festival Set',
    hairId: 'hair_rukai_festival',
    topId: 'top_rukai_festival',
    bottomId: 'bot_rukai_festival',
    recipe: [
      { itemId: 'totem_tshirt', count: 1 },
      { itemId: 'woven_skirt', count: 1 },
      { itemId: 'glass_bead', count: 1 },
      { itemId: 'eagle_feather', count: 1 },
      { itemId: 'season_pin', count: 3 },
      { itemId: 'train_ticket', count: 2 }
    ]
  }
];

export const DEFAULT_AVATAR_OUTFIT = {
  body: 'body_standard',
  skin: 'skin_warm',
  hair: 'hair_short',
  hairColor: 'hc_black',
  top: 'top_forest',
  bottom: 'bot_denim'
};

export function findCatalogPart(list, id, fallbackIndex = 0) {
  return list.find((entry) => entry.id === id) || list[fallbackIndex];
}

export function resolveAvatarOutfit(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    body: findCatalogPart(AVATAR_BODIES, src.body).id,
    skin: findCatalogPart(AVATAR_SKINS, src.skin, 1).id,
    hair: findCatalogPart(AVATAR_HAIRS, src.hair).id,
    hairColor: findCatalogPart(AVATAR_HAIR_COLORS, src.hairColor).id,
    top: findCatalogPart(AVATAR_TOPS, src.top).id,
    bottom: findCatalogPart(AVATAR_BOTTOMS, src.bottom).id
  };
}

/**
 * Deterministic fallback outfit for remote players or NPCs based on string seed.
 */
export function getSeededFreeOutfit(seedStr = 'guest', isTeacher = false) {
  if (isTeacher) {
    return {
      body: 'body_standard',
      skin: 'skin_warm',
      hair: 'hair_scholar_curl',
      hairColor: 'hc_black',
      top: 'top_sunny',
      bottom: 'bot_jogger'
    };
  }
  let h = 0;
  const s = String(seedStr || '0');
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  const freeBodies = AVATAR_BODIES;
  const freeSkins = AVATAR_SKINS;
  const freeHairs = AVATAR_HAIRS.filter((x) => x.tier === 'free');
  const freeHairColors = AVATAR_HAIR_COLORS;
  const freeTops = AVATAR_TOPS.filter((x) => x.tier === 'free');
  const freeBottoms = AVATAR_BOTTOMS.filter((x) => x.tier === 'free');

  return {
    body: freeBodies[h % freeBodies.length].id,
    skin: freeSkins[(h >>> 2) % freeSkins.length].id,
    hair: freeHairs[(h >>> 4) % freeHairs.length].id,
    hairColor: freeHairColors[(h >>> 6) % freeHairColors.length].id,
    top: freeTops[(h >>> 8) % freeTops.length].id,
    bottom: freeBottoms[(h >>> 10) % freeBottoms.length].id
  };
}

export const COMPACT_OUTFIT_REGEX = /^[0-3][0-3][0-9a][0-3][0-9a][0-9a]$/;

export function isValidCompactOutfitCode(code) {
  return typeof code === 'string' && COMPACT_OUTFIT_REGEX.test(code.trim());
}

/**
 * Encode an avatar outfit object into a compact 6-char base36 code (e.g. "010000")
 * for lightweight WebSocket broadcast & DB storage.
 */
export function encodeCompactOutfit(raw = {}) {
  const resolved = resolveAvatarOutfit(raw);
  const idx = (list, id, defIdx = 0) => {
    const found = list.findIndex((x) => x.id === id);
    return (found >= 0 ? found : defIdx).toString(36);
  };
  return (
    idx(AVATAR_BODIES, resolved.body, 0) +
    idx(AVATAR_SKINS, resolved.skin, 1) +
    idx(AVATAR_HAIRS, resolved.hair, 0) +
    idx(AVATAR_HAIR_COLORS, resolved.hairColor, 0) +
    idx(AVATAR_TOPS, resolved.top, 0) +
    idx(AVATAR_BOTTOMS, resolved.bottom, 0)
  );
}

/**
 * Decode either a 6-char compact outfit code or a partial outfit object
 * into a fully resolved outfit object.
 */
export function decodeCompactOutfit(codeOrObj) {
  if (typeof codeOrObj === 'string') {
    const clean = codeOrObj.trim();
    if (isValidCompactOutfitCode(clean)) {
      const i0 = parseInt(clean[0], 36);
      const i1 = parseInt(clean[1], 36);
      const i2 = parseInt(clean[2], 36);
      const i3 = parseInt(clean[3], 36);
      const i4 = parseInt(clean[4], 36);
      const i5 = parseInt(clean[5], 36);
      return {
        body: (AVATAR_BODIES[i0] || AVATAR_BODIES[0]).id,
        skin: (AVATAR_SKINS[i1] || AVATAR_SKINS[1]).id,
        hair: (AVATAR_HAIRS[i2] || AVATAR_HAIRS[0]).id,
        hairColor: (AVATAR_HAIR_COLORS[i3] || AVATAR_HAIR_COLORS[0]).id,
        top: (AVATAR_TOPS[i4] || AVATAR_TOPS[0]).id,
        bottom: (AVATAR_BOTTOMS[i5] || AVATAR_BOTTOMS[0]).id
      };
    }
  }
  return resolveAvatarOutfit(codeOrObj);
}

export const DEFAULT_AVATAR_OUTFIT_CODE = encodeCompactOutfit(DEFAULT_AVATAR_OUTFIT);

/**
 * Returns today's date string in Taiwan timezone (Asia/Taipei, YYYY-MM-DD).
 * Daily commit_outfit quota resets at 00:00 Asia/Taipei.
 */
export function getTaipeiDateStr(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || '';
    const y = get('year');
    const m = get('month');
    const d = get('day');
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  const taipeiMs = date.getTime() + 8 * 60 * 60 * 1000;
  return new Date(taipeiMs).toISOString().slice(0, 10);
}

const FREE_PART_IDS = new Set([
  ...AVATAR_BODIES.map((x) => x.id),
  ...AVATAR_SKINS.map((x) => x.id),
  ...AVATAR_HAIR_COLORS.map((x) => x.id),
  ...AVATAR_HAIRS.filter((x) => x.tier === 'free').map((x) => x.id),
  ...AVATAR_TOPS.filter((x) => x.tier === 'free').map((x) => x.id),
  ...AVATAR_BOTTOMS.filter((x) => x.tier === 'free').map((x) => x.id)
]);

const ALL_UNLOCKABLE_PART_IDS = new Set([
  ...AVATAR_HAIRS.filter((x) => x.tier !== 'free').map((x) => x.id),
  ...AVATAR_TOPS.filter((x) => x.tier !== 'free').map((x) => x.id),
  ...AVATAR_BOTTOMS.filter((x) => x.tier !== 'free').map((x) => x.id)
]);

export const DEFAULT_WARDROBE_STATE = {
  unlocked: [],
  committedOutfit: DEFAULT_AVATAR_OUTFIT,
  committedCode: DEFAULT_AVATAR_OUTFIT_CODE,
  lastCommitDate: ''
};

export function normalizeWardrobeState(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const unlocked = Array.isArray(src.unlocked)
    ? Array.from(new Set(src.unlocked.filter((id) => ALL_UNLOCKABLE_PART_IDS.has(id))))
    : [];
  const committedOutfit = src.committedCode && isValidCompactOutfitCode(src.committedCode)
    ? decodeCompactOutfit(src.committedCode)
    : resolveAvatarOutfit(src.committedOutfit || DEFAULT_AVATAR_OUTFIT);
  const committedCode = encodeCompactOutfit(committedOutfit);
  const lastCommitDate = typeof src.lastCommitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.lastCommitDate)
    ? src.lastCommitDate
    : '';
  return {
    unlocked,
    committedOutfit,
    committedCode,
    lastCommitDate
  };
}

export function mergeWardrobeStates(baseRaw = {}, nextRaw = {}) {
  const base = normalizeWardrobeState(baseRaw);
  const next = normalizeWardrobeState(nextRaw);
  const unlocked = Array.from(new Set([...base.unlocked, ...next.unlocked]));
  const useNext = next.lastCommitDate >= base.lastCommitDate && Boolean(next.lastCommitDate || !base.lastCommitDate);
  const active = useNext ? next : base;
  return {
    unlocked,
    committedOutfit: active.committedOutfit,
    committedCode: active.committedCode,
    lastCommitDate: active.lastCommitDate
  };
}

export function getUnlockedPartIds(wardrobe) {
  const set = new Set(FREE_PART_IDS);
  if (Array.isArray(wardrobe?.unlocked)) {
    wardrobe.unlocked.forEach((id) => {
      if (ALL_UNLOCKABLE_PART_IDS.has(id)) set.add(id);
    });
  }
  return set;
}

export function isPartUnlocked(partId, wardrobe) {
  return FREE_PART_IDS.has(partId) || (Array.isArray(wardrobe?.unlocked) && wardrobe.unlocked.includes(partId));
}

export function isSetUnlocked(setCfg, wardrobe) {
  if (!setCfg) return false;
  return (
    isPartUnlocked(setCfg.hairId, wardrobe) &&
    isPartUnlocked(setCfg.topId, wardrobe) &&
    isPartUnlocked(setCfg.bottomId, wardrobe)
  );
}

export function isOutfitFullyUnlocked(outfit, wardrobe) {
  const resolved = resolveAvatarOutfit(outfit);
  return (
    isPartUnlocked(resolved.hair, wardrobe) &&
    isPartUnlocked(resolved.top, wardrobe) &&
    isPartUnlocked(resolved.bottom, wardrobe)
  );
}

export function sanitizeOutfitToUnlocked(outfit, wardrobe) {
  const resolved = resolveAvatarOutfit(outfit);
  return {
    ...resolved,
    hair: isPartUnlocked(resolved.hair, wardrobe) ? resolved.hair : DEFAULT_AVATAR_OUTFIT.hair,
    top: isPartUnlocked(resolved.top, wardrobe) ? resolved.top : DEFAULT_AVATAR_OUTFIT.top,
    bottom: isPartUnlocked(resolved.bottom, wardrobe) ? resolved.bottom : DEFAULT_AVATAR_OUTFIT.bottom
  };
}

export function findUnlockTarget({ unlockType, targetId }) {
  if (unlockType === 'set') {
    const s = AVATAR_SETS.find((x) => x.id === targetId);
    if (!s) return null;
    return {
      unlockType: 'set',
      targetId: s.id,
      recipe: s.recipe,
      grantPartIds: [s.hairId, s.topId, s.bottomId],
      cfg: s
    };
  }
  const pool = unlockType === 'hair'
    ? AVATAR_HAIRS
    : unlockType === 'top'
    ? AVATAR_TOPS
    : unlockType === 'bottom'
    ? AVATAR_BOTTOMS
    : [];
  const item = pool.find((x) => x.id === targetId && x.tier === 'unlockable');
  if (!item) return null;
  return {
    unlockType,
    targetId: item.id,
    recipe: item.recipe || [],
    grantPartIds: [item.id],
    cfg: item
  };
}

export function getInventoryQuantityMap(inventory = []) {
  const counts = new Map();
  if (!Array.isArray(inventory)) return counts;
  inventory.forEach((raw) => {
    if (!raw) return;
    const resolved = resolveItemMetadata(raw);
    const id = resolved?.id;
    if (!id) return;
    const qty = Math.max(1, Number(typeof raw === 'object' ? raw.count : 1) || 1);
    counts.set(id, (counts.get(id) || 0) + qty);
  });
  return counts;
}

export function getRecipeInventoryStatus(recipe = [], inventory = []) {
  const qtyMap = getInventoryQuantityMap(inventory);
  const rows = (Array.isArray(recipe) ? recipe : []).map((ing) => {
    const need = Math.max(1, Number(ing.count) || 1);
    const have = qtyMap.get(ing.itemId) || 0;
    return {
      itemId: ing.itemId,
      need,
      have,
      ok: have >= need
    };
  });
  return {
    canCraft: rows.length > 0 && rows.every((r) => r.ok),
    rows
  };
}

export function consumeRecipeItemsFromInventory(recipe = [], inventory = []) {
  const status = getRecipeInventoryStatus(recipe, inventory);
  if (!status.canCraft) {
    return { ok: false, nextInventory: Array.isArray(inventory) ? inventory : [], status };
  }
  const remainingNeed = new Map(status.rows.map((r) => [r.itemId, r.need]));
  const nextInventory = [];

  (Array.isArray(inventory) ? inventory : []).forEach((raw) => {
    if (!raw) return;
    const resolved = resolveItemMetadata(raw);
    const id = resolved?.id;
    const need = id ? (remainingNeed.get(id) || 0) : 0;
    if (need <= 0) {
      nextInventory.push(raw);
      return;
    }
    const rawCount = Math.max(1, Number(typeof raw === 'object' ? raw.count : 1) || 1);
    if (rawCount <= need) {
      remainingNeed.set(id, need - rawCount);
      return;
    }
    remainingNeed.set(id, 0);
    if (typeof raw === 'object') {
      nextInventory.push({ ...raw, count: rawCount - need });
    } else {
      for (let i = 0; i < rawCount - need; i++) {
        nextInventory.push(raw);
      }
    }
  });

  return { ok: true, nextInventory, status };
}
