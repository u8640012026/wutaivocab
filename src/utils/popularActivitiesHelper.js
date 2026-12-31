// 全站熱門活動目錄、時間成本權重 (×1 / ×3 / ×5) 與隱藏 Promo 排序引擎

export const POPULAR_ACTIVITY_CATALOG = [
  // ── 短局類 (權重 × 1) ──
  { id: 'mole', nameZh: '單字打地鼠', nameEn: 'Whack-a-Mole', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'mole' },
  { id: 'swipe', nameZh: '極速是非滑牌', nameEn: 'Speed Swipe', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'swipe' },
  { id: 'meteor', nameZh: '3D 隕石防衛戰', nameEn: '3D Meteor Defense', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'meteor' },
  { id: 'snake', nameZh: '叢林神山貪蛇', nameEn: 'Jungle Snake', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'snake' },
  { id: 'hoops', nameZh: '籃球神射手', nameEn: 'Arcade Hoops', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'hoops' },
  { id: 'word-arena', nameZh: '單字快打擂台', nameEn: 'Word Arena', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'word-arena' },
  { id: 'castle-war', nameZh: '霧臺城堡戰爭', nameEn: 'Castle War', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'castle-war' },
  { id: 'archery-ranking', nameZh: '霧臺反曲弓射箭賽', nameEn: 'Archery Ranking', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'archery-ranking' },
  { id: 'soccer', nameZh: '霧臺足球世界盃', nameEn: 'Wutai Soccer Cup', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 3, targetView: 'soccer' },
  { id: 'sunset-city', nameZh: '3D 極速賽車', nameEn: '3D Word Racing', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 3, targetView: 'sunset-city' },
  { id: 'dots', nameZh: '石板圍地盤', nameEn: 'Slate Dots', categoryZh: '競技殿堂', categoryEn: 'Arena', weight: 1, targetView: 'dots' },
  { id: 'town-tag', nameZh: '3D 小鎮鬼抓人', nameEn: '3D Town Tag', categoryZh: '霧臺小鎮', categoryEn: '3D Town', weight: 1, targetView: 'town-3d' },

  // ── 中局類 (權重 × 3) ──
  { id: 'memory', nameZh: '翻牌記憶對決', nameEn: 'Memory Match', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 3, targetView: 'memory' },
  { id: 'maze', nameZh: '字母巡航迷宮', nameEn: 'Alphabet Maze', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 3, targetView: 'maze' },
  { id: 'spotter', nameZh: '鷹眼神探找不同', nameEn: 'Eagle Spotter', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 3, targetView: 'spotter' },
  { id: 'sentence', nameZh: '句型積木工坊', nameEn: 'Sentence Builder', categoryZh: '詞句試煉', categoryEn: 'Trials', weight: 3, targetView: 'sentence' },
  { id: 'spelling', nameZh: '單字積木拼裝', nameEn: 'Word Spelling', categoryZh: '詞句試煉', categoryEn: 'Trials', weight: 3, targetView: 'spelling' },
  { id: 'quiz-listening', nameZh: '英語聽力試煉', nameEn: 'Listening Trial', categoryZh: '詞句試煉', categoryEn: 'Trials', weight: 3, targetView: 'quiz-listening' },
  { id: 'handwriting', nameZh: '神筆筆順書寫', nameEn: 'Handwriting', categoryZh: '詞句試煉', categoryEn: 'Trials', weight: 3, targetView: 'handwriting' },
  { id: 'battle', nameZh: '即時多人連線', nameEn: 'Live Battle', categoryZh: '多人連線', categoryEn: 'Multiplayer', weight: 3, targetView: 'battle' },
  { id: 'langlab', nameZh: '雙語聽說探險館', nameEn: 'Language Lab', categoryZh: '聽說與教材', categoryEn: 'Lab & Books', weight: 3, targetView: 'langlab' },
  { id: 'phonics', nameZh: '自然發音探索館', nameEn: 'Phonics Board', categoryZh: '聽說與教材', categoryEn: 'Lab & Books', weight: 3, targetView: 'phonics' },
  { id: 'textbook', nameZh: '自編英語電子課本', nameEn: 'E-Textbook', categoryZh: '聽說與教材', categoryEn: 'Lab & Books', weight: 3, targetView: 'textbook' },

  // ── 長局深度類 (權重 × 5) ──
  { id: 'escape', nameZh: '神祕密室逃脫', nameEn: 'Mystery Escape', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 5, targetView: 'escape' },
  { id: 'srpg', nameZh: '霧臺守護戰棋', nameEn: 'Wutai Tactics', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 5, targetView: 'srpg' },
  { id: 'wutai-quest', nameZh: '霧臺小鎮任務', nameEn: 'Wutai Quest', categoryZh: '探索解謎', categoryEn: 'Explore', weight: 5, targetView: 'wutai-quest' },
  { id: 'exam-curriculum', nameZh: '課本單元檢定', nameEn: 'Curriculum Exam', categoryZh: '英語檢定', categoryEn: 'Exam Hub', weight: 5, targetView: 'mcq-exam' },
  { id: 'exam-saa', nameZh: 'SAA 學力檢測', nameEn: 'SAA Assessment', categoryZh: '英語檢定', categoryEn: 'Exam Hub', weight: 5, targetView: 'mcq-exam' },
  { id: 'exam-prea1', nameZh: 'Pre-A1 官方模擬', nameEn: 'Pre-A1 Mock Exam', categoryZh: '英語檢定', categoryEn: 'Exam Hub', weight: 5, targetView: 'mcq-exam' }
];

export const POPULAR_ACTIVITY_MAP = Object.fromEntries(
  POPULAR_ACTIVITY_CATALOG.map((item) => [item.id, item])
);

const COOLDOWN_MS = 10 * 60 * 1000; // 同裝置同活動 10 分鐘冷卻，避免連刷
const DEFAULT_FALLBACK_IDS = ['town-tag', 'archery-ranking', 'mole', 'exam-curriculum', 'escape'];

export const getActivityMeta = (activityId) => POPULAR_ACTIVITY_MAP[activityId] || null;

export const mapModeToActivityId = (rawMode) => {
  const m = String(rawMode || '').toLowerCase();
  if (!m) return null;
  if (m.startsWith('mole')) return 'mole';
  if (m.startsWith('swipe')) return 'swipe';
  if (m.startsWith('meteor')) return 'meteor';
  if (m.startsWith('snake')) return 'snake';
  if (m.startsWith('hoops')) return 'hoops';
  if (m.startsWith('word-arena')) return 'word-arena';
  if (m.startsWith('castle')) return 'castle-war';
  if (m.startsWith('archery')) return 'archery-ranking';
  if (m.startsWith('soccer')) return 'soccer';
  if (m.startsWith('sunset-')) return 'sunset-city';
  if (m.startsWith('dots')) return 'dots';
  if (m.startsWith('memory')) return 'memory';
  if (m.startsWith('maze')) return 'maze';
  if (m.startsWith('spotter')) return 'spotter';
  if (m.startsWith('sentence')) return 'sentence';
  if (m.startsWith('spelling')) return 'spelling';
  if (m.startsWith('quiz-listening')) return 'quiz-listening';
  if (m === 'speaking_lab' || m === 'listening_lab' || m.startsWith('speaking')) return 'langlab';
  if (m.startsWith('handwriting')) return 'handwriting';
  if (m.startsWith('battle')) return 'battle';
  if (m.startsWith('escape')) return 'escape';
  if (m.startsWith('srpg')) return 'srpg';
  if (m.startsWith('wutai-quest')) return 'wutai-quest';
  return null;
};

export const canRecordActivityCooldown = (activityId) => {
  if (!activityId || !POPULAR_ACTIVITY_MAP[activityId]) return false;
  try {
    const key = `wutai_act_cd_${activityId}`;
    const lastTs = Number(localStorage.getItem(key) || '0');
    const now = Date.now();
    if (lastTs > 0 && now - lastTs < COOLDOWN_MS) {
      return false;
    }
    localStorage.setItem(key, String(now));
    return true;
  } catch {
    return true;
  }
};

/**
 * 依後端回傳排名與老師設定的隱藏 Promo (Slot 4 / Slot 5) 組合最終 Top 5
 * 不含任何真實次數或分數，僅輸出名次、活動資訊與相對熱度等級 (1~3)
 */
export const buildTopPopularActivities = ({ rankings = [], promoSlot4 = null, promoSlot5 = null } = {}) => {
  const rankedItems = [];
  const seen = new Set();

  (Array.isArray(rankings) ? rankings : []).forEach((r) => {
    const meta = POPULAR_ACTIVITY_MAP[r?.feature_id];
    if (!meta || seen.has(meta.id)) return;
    seen.add(meta.id);
    rankedItems.push({
      ...meta,
      heatLevel: Number(r.heat_level || 1)
    });
  });

  // 若當週剛開局資料不足 5 筆，以預設精選活動補齊預覽清單
  DEFAULT_FALLBACK_IDS.forEach((fid) => {
    if (rankedItems.length >= 5) return;
    const meta = POPULAR_ACTIVITY_MAP[fid];
    if (!meta || seen.has(meta.id)) return;
    seen.add(meta.id);
    rankedItems.push({
      ...meta,
      heatLevel: 1
    });
  });

  // 1. 鎖定真實 Top 3
  const top3 = rankedItems.slice(0, 3);
  const top3Ids = new Set(top3.map((item) => item.id));

  // 2. 準備第 4、5 名候選池（排除已進 Top 3 者）
  const remaining = rankedItems.slice(3);
  const slot4Meta = promoSlot4 && POPULAR_ACTIVITY_MAP[promoSlot4] && !top3Ids.has(promoSlot4)
    ? { ...POPULAR_ACTIVITY_MAP[promoSlot4], heatLevel: 2 }
    : null;
  const slot5Meta = promoSlot5 && POPULAR_ACTIVITY_MAP[promoSlot5] && !top3Ids.has(promoSlot5) && promoSlot5 !== promoSlot4
    ? { ...POPULAR_ACTIVITY_MAP[promoSlot5], heatLevel: 2 }
    : null;

  const usedTailIds = new Set();
  const tail = [];

  if (slot4Meta) {
    tail[0] = slot4Meta;
    usedTailIds.add(slot4Meta.id);
  }
  if (slot5Meta) {
    tail[1] = slot5Meta;
    usedTailIds.add(slot5Meta.id);
  }

  let remIdx = 0;
  for (let i = 0; i < 2; i += 1) {
    if (tail[i]) continue;
    while (remIdx < remaining.length && usedTailIds.has(remaining[remIdx].id)) {
      remIdx += 1;
    }
    if (remIdx < remaining.length) {
      tail[i] = remaining[remIdx];
      usedTailIds.add(remaining[remIdx].id);
      remIdx += 1;
    }
  }

  return [...top3, ...tail.filter(Boolean)].slice(0, 5).map((item, idx) => ({
    ...item,
    rank: idx + 1
  }));
};
