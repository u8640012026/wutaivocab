/**
 * Wutai Town 3D Tag (鬼抓人) Props Catalog, 24-Hour Buff Helpers & Speed Curves.
 * - 4 special props sold by the Visiting Teacher (Mario / Ibu) after returning to school,
 *   or dropped randomly by paid daily quests & 5-min class quests.
 * - Valid for 24 hours once activated; activating a new prop overwrites the old one.
 */

export const TAG_PROP_DURATION_MS = 24 * 60 * 60 * 1000;
export const TAG_SPEED_POTION_MULT = 1.06;

export const TAG_SHOP_ITEMS = [
  {
    id: 'tag_speed_potion',
    shopId: 'visiting_teacher',
    bookTag: 'Tag Buff',
    nameEn: 'Swift Boots Potion',
    nameZh: '飛毛腿藥水',
    price: 20,
    icon: '⚡',
    category: 'special',
    isTagProp: true,
    effectType: 'speed',
    disguiseType: null,
    description: '鬼抓人專屬道具！24 小時內所有身分移動速度等比例提升 6%（學生鬼與老師鬼皆可用）。',
    descriptionEn: 'Tag prop! Boosts movement speed by 6% proportionally for 24 hours (works for runners & ghosts).'
  },
  {
    id: 'tag_disguise_tree',
    shopId: 'visiting_teacher',
    bookTag: 'Tag Disguise',
    nameEn: 'Chubby Tree Cloak',
    nameZh: '偽裝樹披風',
    price: 20,
    icon: '🌲',
    category: 'special',
    isTagProp: true,
    effectType: 'disguise',
    disguiseType: 'tree',
    description: '鬼抓人偽裝道具！逃跑者靜止 2 秒自動偽裝成「粗矮小紅果樹」，移動即解除，有效 24 小時。',
    descriptionEn: 'Tag disguise! Stand still 2s as a runner to morph into a chubby short tree with a red berry (24h).'
  },
  {
    id: 'tag_disguise_lamp',
    shopId: 'visiting_teacher',
    bookTag: 'Tag Disguise',
    nameEn: 'Mini Lamp Scarf',
    nameZh: '偽裝路燈圍巾',
    price: 20,
    icon: '💡',
    category: 'special',
    isTagProp: true,
    effectType: 'disguise',
    disguiseType: 'lamp',
    description: '鬼抓人偽裝道具！逃跑者靜止 2 秒自動偽裝成「矮柱淡青菱燈路燈」，移動即解除，有效 24 小時。',
    descriptionEn: 'Tag disguise! Stand still 2s as a runner to morph into a short cyan diamond streetlamp (24h).'
  },
  {
    id: 'tag_disguise_dog',
    shopId: 'visiting_teacher',
    bookTag: 'Tag Disguise',
    nameEn: 'Plump Puppy Collar',
    nameZh: '偽裝小狗項圈',
    price: 20,
    icon: '🐶',
    category: 'special',
    isTagProp: true,
    effectType: 'disguise',
    disguiseType: 'dog',
    description: '鬼抓人偽裝道具！逃跑者靜止 2 秒自動偽裝成「圓胖紅領巾小狗」，移動即解除，有效 24 小時。',
    descriptionEn: 'Tag disguise! Stand still 2s as a runner to morph into a plump puppy with a red bandana (24h).'
  }
];

export const TAG_PROP_BY_ID = Object.fromEntries(TAG_SHOP_ITEMS.map((it) => [it.id, it]));

export function getTagPropById(itemId) {
  if (!itemId) return null;
  return TAG_PROP_BY_ID[String(itemId)] || null;
}

export function isTagPropItem(itemOrId) {
  const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
  return Boolean(id && TAG_PROP_BY_ID[id]);
}

export function pickRandomTagPropItem(rand = Math.random) {
  const idx = Math.floor(rand() * TAG_SHOP_ITEMS.length) % TAG_SHOP_ITEMS.length;
  return TAG_SHOP_ITEMS[idx];
}

export function normalizeTagPropBuff(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const item = getTagPropById(raw.itemId);
  if (!item) return null;
  const activatedAt = Number(raw.activatedAt) || 0;
  const expiresAt = Number(raw.expiresAt) || 0;
  if (!expiresAt || expiresAt <= now) return null;
  return {
    itemId: item.id,
    effectType: item.effectType,
    disguiseType: item.disguiseType || null,
    activatedAt,
    expiresAt
  };
}

/**
 * Compute authoritative speed multiplier in Tag mode.
 * - Student runner: 1.0 | Student ghost: 1.08 -> 1.50 over 60s
 * - Teacher runner: 1.2 | Teacher ghost: 1.50 -> 2.00 over 60s
 * - Swift Boots Potion applies proportional x1.06 boost to any role.
 */
export function computeTagSpeedMultiplier({
  isTeacher = false,
  isGhost = false,
  ghostActiveSec = 0,
  hasSpeedBoost = false
}) {
  const t = Math.max(0, Math.min(1, Number(ghostActiveSec) / 60));
  let base;
  if (isGhost) {
    base = isTeacher
      ? 1.5 + t * (2.0 - 1.5)
      : 1.08 + t * (1.5 - 1.08);
  } else {
    base = isTeacher ? 1.2 : 1.0;
  }
  return hasSpeedBoost ? Number((base * TAG_SPEED_POTION_MULT).toFixed(3)) : Number(base.toFixed(3));
}

/**
 * Format player name for Tag marquee announcements: e.g. "小豹(3年1班5號)".
 */
export function formatTagAnnouncementName(studentId, nickname, fallbackDisplayName = '') {
  const sid = String(studentId || '').trim();
  const nick = String(nickname || '').trim();
  if (/^\d{6}$/.test(sid) && !sid.startsWith('98') && !sid.startsWith('00')) {
    const g = Number(sid.slice(0, 2));
    const c = Number(sid.slice(2, 4));
    const s = Number(sid.slice(4, 6));
    if (g >= 1 && g <= 6 && c >= 1 && s >= 1) {
      const labelNick = nick || `${g}年${c}班${s}號`;
      return `${labelNick}(${g}年${c}班${s}號)`;
    }
  }
  return nick || String(fallbackDisplayName || '探索者').trim() || '探索者';
}
