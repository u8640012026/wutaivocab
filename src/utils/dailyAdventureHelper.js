import { parseStudentId, getEffectiveLearningGrade } from './studentIdHelper.js';
import { getCurrentSemesterId } from './semesterHelper.js';

// ── 全站「今日冒險任務」集中常數 ─────────────────────────────────────
export const DAILY_QUICK_QUIZ_COUNT = 1; // 推廣期測驗題數（隨時可改為 3 或 5）
export const DAILY_ADVENTURE_TASK_COUNT = 3;
export const DAILY_ADVENTURE_REWARD_PER_TASK = 5;
export const DAILY_ADVENTURE_ALL_CLEAR_BONUS = 10;
export const DAILY_ADVENTURE_MIN_DURATION_MS = 8000; // 最少有效遊玩時間（防秒關）
export const DAILY_ADVENTURE_CELEBRATION_HIDE_MS = 5 * 60 * 1000; // 全達成慶祝條 5 分鐘後自動收掉

/**
 * 取得台灣當地日期字串 (YYYY-MM-DD)
 */
export const getLocalDateKey = (date = new Date()) => {
  const tzOffsetMs = 8 * 60 * 60 * 1000; // Asia/Taipei UTC+8
  const taiwanTime = new Date(date.getTime() + tzOffsetMs);
  return taiwanTime.toISOString().slice(0, 10);
};

/**
 * 依登入學生年級與目前學期，自動算出「免選範圍直達」之課本與單元設定
 * - 1~2 年級：abc 字母／自然發音模式
 * - 3~6 年級：上學期對應 Book 1/3/5/7，下學期對應 Book 2/4/6/8
 * - 未登入／訪客／教師：預設 Book 1（上學期）或 Book 2（下學期）
 */
export const getGradeAutoScope = (student, date = new Date()) => {
  const effGrade = Number(getEffectiveLearningGrade(student));
  const sid = String(student?.student_id || '').trim();
  const parsed = parseStudentId(sid);
  const rawGrade = (effGrade >= 1 && effGrade <= 6)
    ? effGrade
    : (parsed?.grade ? Number(parsed.grade) : 3);
  const grade = (rawGrade >= 1 && rawGrade <= 6) ? rawGrade : 3;

  const semId = getCurrentSemesterId(date); // e.g., "115-1" or "115-2"
  const isSecondSemester = semId.endsWith('-2');

  if (grade <= 2) {
    return {
      grade,
      book: 'abc',
      isAlpha: true,
      alphaGrade: grade,
      alphaMode: 'mixed',
      selectedUnits: ['abc'],
      scopeLabelZh: `${grade}年級字母`,
      scopeLabelEn: `Grade ${grade} ABC`
    };
  }

  // 3年級 -> B1/B2, 4年級 -> B3/B4, 5年級 -> B5/B6, 6年級 -> B7/B8
  const bookNum = (grade - 3) * 2 + (isSecondSemester ? 2 : 1);
  const bookStr = String(bookNum);
  const unitKeys = [
    `${bookStr}-0`,
    `${bookStr}-1`,
    `${bookStr}-2`,
    `${bookStr}-3`,
    `${bookStr}-4`,
    `${bookStr}-festival`
  ];

  return {
    grade,
    book: bookStr,
    isAlpha: false,
    alphaGrade: null,
    alphaMode: 'mixed',
    selectedUnits: unitKeys,
    scopeLabelZh: `第 ${bookStr} 冊`,
    scopeLabelEn: `Book ${bookStr}`
  };
};

/**
 * 全站「今日冒險任務」大師池（排除多人連線對戰 battle）
 * category: 'game' | 'interactive' | 'exam'
 */
export const DAILY_ADVENTURE_POOL = [
  // ── 13 款單人單字冒險遊戲（category: 'game'）────────────────────────
  {
    id: 'adv_game_mole',
    category: 'game',
    targetView: 'mole',
    icon: '🔨',
    colorTheme: 'amber',
    weight: 10,
    titleZh: '單字打地鼠',
    titleEn: 'Word Whack-a-Mole',
    shortZh: '手速反應快打',
    shortEn: 'Fast reflex tap'
  },
  {
    id: 'adv_game_swipe',
    category: 'game',
    targetView: 'swipe',
    icon: '🔥',
    colorTheme: 'rose',
    weight: 10,
    titleZh: '極速是非滑牌',
    titleEn: 'Speed Swipe',
    shortZh: '30 秒左右滑牌',
    shortEn: '30s quick swipe'
  },
  {
    id: 'adv_game_meteor',
    category: 'game',
    targetView: 'meteor',
    icon: '☄️',
    colorTheme: 'indigo',
    weight: 10,
    titleZh: '3D 隕石防衛戰',
    titleEn: '3D Meteor Defense',
    shortZh: '擊墜墜落隕石',
    shortEn: 'Defend the Earth'
  },
  {
    id: 'adv_game_snake',
    category: 'game',
    targetView: 'snake',
    icon: '🐍',
    colorTheme: 'emerald',
    weight: 10,
    titleZh: '叢林神山貪食蛇',
    titleEn: 'Jungle Word Snake',
    shortZh: '吞食字母拼單字',
    shortEn: 'Eat letters in order'
  },
  {
    id: 'adv_game_word_arena',
    category: 'game',
    targetView: 'word-arena',
    icon: '⚔️',
    colorTheme: 'rose',
    weight: 10,
    titleZh: '單字快打擂台',
    titleEn: 'Word Arena 1P',
    shortZh: '挑戰神獸連擊',
    shortEn: '1P Boss duel'
  },
  {
    id: 'adv_game_hoops',
    category: 'game',
    targetView: 'hoops',
    icon: '🏀',
    colorTheme: 'amber',
    weight: 10,
    titleZh: '籃球神射手',
    titleEn: 'Hoop Master',
    shortZh: '60 秒街機投籃',
    shortEn: '60s 3D arcade hoops'
  },
  {
    id: 'adv_game_castle_war',
    category: 'game',
    targetView: 'castle-war',
    icon: '🏹',
    colorTheme: 'rose',
    weight: 10,
    titleZh: '霧臺城堡戰爭',
    titleEn: 'Wutai Castle War',
    shortZh: '答題拉霸攻城射箭',
    shortEn: 'Quiz slot & archery siege'
  },
  {
    id: 'adv_game_archery_ranking',
    category: 'game',
    targetView: 'archery-ranking',
    icon: '🎯',
    colorTheme: 'emerald',
    weight: 10,
    titleZh: '霧臺反曲弓射箭賽',
    titleEn: 'Wutai Archery Ranking',
    shortZh: '10/30/70m 個人與八強賽',
    shortEn: 'Recurve solo & 3v3 bracket'
  },
  {
    id: 'adv_game_soccer',
    category: 'game',
    targetView: 'soccer',
    icon: '⚽',
    colorTheme: 'amber',
    weight: 10,
    titleZh: '霧臺足球世界盃',
    titleEn: 'Wutai Soccer Cup',
    shortZh: '1P 進攻與世界盃淘汰賽',
    shortEn: '1P attack & World Cup'
  },
  {
    id: 'adv_game_sunset_city',
    category: 'game',
    targetView: 'sunset-city',
    icon: '🏎️',
    colorTheme: 'amber',
    weight: 10,
    titleZh: '3D 極速賽車',
    titleEn: '3D Word Racing',
    shortZh: '3 題極速公路衝刺',
    shortEn: '3-Q 3D highway sprint'
  },
  {
    id: 'adv_game_escape',
    category: 'game',
    targetView: 'escape',
    icon: '🗝️',
    colorTheme: 'emerald',
    weight: 9,
    titleZh: '神祕密室逃脫',
    titleEn: 'Mystery Escape',
    shortZh: '解開機關逃出密室',
    shortEn: 'Solve room clues'
  },
  {
    id: 'adv_game_srpg',
    category: 'game',
    targetView: 'srpg',
    icon: '🛡️',
    colorTheme: 'emerald',
    weight: 6,
    titleZh: '霧臺守護戰棋',
    titleEn: 'Wutai Tactics SRPG',
    shortZh: '戰棋走位答題出招',
    shortEn: 'Tactical RPG battle'
  },
  {
    id: 'adv_game_wutai_quest',
    category: 'game',
    targetView: 'wutai-quest',
    icon: '🏘️',
    colorTheme: 'emerald',
    weight: 5,
    titleZh: '霧臺小鎮任務',
    titleEn: 'Wutai Quest',
    shortZh: '小鎮與高雄英語委託任務',
    shortEn: 'Town & city English quests'
  },
  {
    id: 'adv_game_spotter',
    category: 'game',
    targetView: 'spotter',
    icon: '🦅',
    colorTheme: 'amber',
    weight: 9,
    titleZh: '鷹眼神探找不同',
    titleEn: 'Eagle Eye Spotter',
    shortZh: '找出情境不同處',
    shortEn: 'Spot differences'
  },
  {
    id: 'adv_game_maze',
    category: 'game',
    targetView: 'maze',
    icon: '🧭',
    colorTheme: 'teal',
    weight: 9,
    titleZh: '字母巡航迷宮',
    titleEn: 'Letter Cruise Maze',
    shortZh: '迷宮收集字母',
    shortEn: 'Collect letters'
  },
  {
    id: 'adv_game_memory',
    category: 'game',
    targetView: 'memory',
    icon: '🃏',
    colorTheme: 'cyan',
    weight: 9,
    titleZh: '星際記憶翻牌',
    titleEn: 'Cosmic Memory',
    shortZh: '中英配對翻牌',
    shortEn: 'Match word pairs'
  },
  {
    id: 'adv_game_spelling',
    category: 'game',
    targetView: 'spelling',
    icon: '🧩',
    colorTheme: 'amber',
    weight: 9,
    titleZh: '單字積木拼裝',
    titleEn: 'Word Builder',
    shortZh: '拼出正確單字',
    shortEn: 'Build the word'
  },
  {
    id: 'adv_game_sentence',
    category: 'game',
    targetView: 'sentence',
    icon: '🧱',
    colorTheme: 'sky',
    weight: 8,
    titleZh: '句型積木工坊',
    titleEn: 'Sentence Workshop',
    shortZh: '重組英語好句',
    shortEn: 'Arrange sentences'
  },
  {
    id: 'adv_game_quiz_listening',
    category: 'game',
    targetView: 'quiz-listening',
    icon: '🎧',
    colorTheme: 'cyan',
    weight: 9,
    titleZh: '英語聽力試煉',
    titleEn: 'Listening Trial',
    shortZh: '聽音辨字搶答',
    shortEn: 'Listen & choose'
  },
  {
    id: 'adv_game_handwriting',
    category: 'game',
    targetView: 'handwriting',
    icon: '✍️',
    colorTheme: 'indigo',
    weight: 8,
    titleZh: '神筆筆順書寫',
    titleEn: 'Magic Handwriting',
    shortZh: '四線格神筆練字',
    shortEn: 'Trace & write'
  },

  // ── 聽說、AI 聊天、發音互動（category: 'interactive'）────────────────
  {
    id: 'adv_lab_listening',
    category: 'interactive',
    targetView: 'langlab',
    subMode: 'listening',
    icon: '🎙️',
    colorTheme: 'rose',
    weight: 7,
    titleZh: '雙語聽力特訓',
    titleEn: 'Listening Lab',
    shortZh: `體驗 ${DAILY_QUICK_QUIZ_COUNT} 題對話聽力`,
    shortEn: `${DAILY_QUICK_QUIZ_COUNT}-Q quick listening`
  },
  {
    id: 'adv_lab_speaking',
    category: 'interactive',
    targetView: 'langlab',
    subMode: 'speaking',
    icon: '🗣️',
    colorTheme: 'rose',
    weight: 7,
    titleZh: 'AI 口說跟讀',
    titleEn: 'AI Speaking Practice',
    shortZh: '開口跟讀一句英語',
    shortEn: 'Speak 1 English line'
  },
  {
    id: 'adv_town_ai_chat',
    category: 'interactive',
    targetView: 'town',
    subMode: 'ai-chat',
    icon: '💬',
    colorTheme: 'amber',
    weight: 8,
    titleZh: '小鎮 NPC AI 聊天',
    titleEn: 'Town NPC AI Chat',
    shortZh: '找村民用英語聊 1 句',
    shortEn: 'Chat with any NPC'
  },
  {
    id: 'adv_phonics_quiz',
    category: 'interactive',
    targetView: 'phonics',
    subMode: 'quiz',
    icon: '🔤',
    colorTheme: 'purple',
    weight: 7,
    titleZh: '自然發音小測驗',
    titleEn: 'Phonics Quick Quiz',
    shortZh: `拼讀體驗 ${DAILY_QUICK_QUIZ_COUNT} 題`,
    shortEn: `${DAILY_QUICK_QUIZ_COUNT}-Q phonics check`
  },

  // ── 檢定館體驗（category: 'exam'，每日最多 1 項）──────────────────────
  {
    id: 'adv_exam_curriculum',
    category: 'exam',
    targetView: 'mcq-exam',
    subMode: 'curriculum',
    icon: '📝',
    colorTheme: 'indigo',
    weight: 6,
    titleZh: '英語檢定暖身題',
    titleEn: 'Quick Exam Warm-up',
    shortZh: `精選體驗 ${DAILY_QUICK_QUIZ_COUNT} 題`,
    shortEn: `${DAILY_QUICK_QUIZ_COUNT}-Q mini check`
  }
];

/**
 * 判斷結算元件的實際 mode 字串是否符合指定每日冒險任務（涵蓋所有別名與子模式，杜絕 castle-war vs castle-vocab 漏判）
 */
const DAILY_TASK_MODE_PREFIXES = {
  'castle-war': ['castle-war', 'castle-vocab', 'castle-abc', 'castle'],
  'archery-ranking': ['archery-ranking', 'archery-vocab', 'archery-abc', 'archery'],
  soccer: ['soccer', 'soccer-1p', 'soccer-cup'],
  'sunset-city': ['sunset-city', 'sunset-flight', 'sunset'],
  'wutai-quest': ['wutai-quest'],
  hoops: ['hoops'],
  'word-arena': ['word-arena'],
  srpg: ['srpg'],
  'quiz-listening': ['quiz-listening', 'listening_lab'],
  memory: ['memory'],
  meteor: ['meteor'],
  snake: ['snake'],
  maze: ['maze'],
  mole: ['mole'],
  swipe: ['swipe'],
  escape: ['escape'],
  spotter: ['spotter'],
  sentence: ['sentence'],
  spelling: ['spelling'],
  handwriting: ['handwriting']
};

export const doesDailyTaskMatchMode = (task, actualMode) => {
  if (!task || !actualMode) return false;
  const tv = String(task.targetView || '').toLowerCase().trim();
  const am = String(actualMode || '').toLowerCase().trim();
  if (!tv || !am) return false;
  if (am === tv || am.startsWith(`${tv}-`)) return true;
  const prefixes = DAILY_TASK_MODE_PREFIXES[tv];
  if (!prefixes) return false;
  return prefixes.some((p) => am === p || am.startsWith(`${p}-`));
};

/**
 * 確定性雜湊與偽隨機產生器 (確保同一學生同一天開出同一組 3 個任務)
 */
const hashSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const createSeededRandom = (seedInt) => {
  let state = seedInt || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

const pickWeightedItem = (items, rng) => {
  if (!items.length) return null;
  const totalWeight = items.reduce((sum, item) => sum + (item.weight || 1), 0);
  let r = rng() * totalWeight;
  for (const item of items) {
    r -= (item.weight || 1);
    if (r <= 0) return item;
  }
  return items[items.length - 1];
};

/**
 * 為學生產生今日 3 項「今日冒險任務」
 * 規則：
 * - 排除多人連線對戰
 * - 最少 2 款單人遊戲
 * - 最多 1 款檢定任務
 * - 3 項不重複
 */
export const getDailyAdventureTasks = (student, dateStr = getLocalDateKey()) => {
  const sid = String(student?.student_id || 'guest').trim() || 'guest';
  const rng = createSeededRandom(hashSeed(`daily_adv_${dateStr}_${sid}`));

  const gamesPool = DAILY_ADVENTURE_POOL.filter((t) => t.category === 'game');
  const nonGamesPool = DAILY_ADVENTURE_POOL.filter((t) => t.category !== 'game');

  const chosen = [];
  const usedIds = new Set();

  // 1. 確保先抽 2 款不同單人遊戲
  for (let i = 0; i < 2; i++) {
    const candidates = gamesPool.filter((t) => !usedIds.has(t.id));
    const picked = pickWeightedItem(candidates, rng);
    if (picked) {
      chosen.push(picked);
      usedIds.add(picked.id);
    }
  }

  // 2. 第 3 項從「剩餘遊戲 + 互動 + 檢定」依權重抽出（確保最多 1 檢定）
  //    權重設定讓第 3 項約 60% 為互動/檢定、40% 為第 3 款遊戲
  const slot3Pool = [
    ...nonGamesPool,
    ...gamesPool.filter((t) => !usedIds.has(t.id)).map((g) => ({ ...g, weight: Math.max(2, Math.round((g.weight || 8) * 0.45)) }))
  ].filter((t) => !usedIds.has(t.id));

  const picked3 = pickWeightedItem(slot3Pool, rng);
  if (picked3) {
    // 還原原始模板參考
    const original = DAILY_ADVENTURE_POOL.find((t) => t.id === picked3.id) || picked3;
    chosen.push(original);
    usedIds.add(original.id);
  }

  const autoScope = getGradeAutoScope(student);
  return chosen.map((task) => ({
    ...task,
    autoScope
  }));
};

/**
 * 正規化 `_daily_adventure` 狀態（自動處理跨日歸零）
 */
export const normalizeDailyAdventureState = (raw, todayStr = getLocalDateKey()) => {
  if (!raw || typeof raw !== 'object' || raw.date !== todayStr) {
    return {
      date: todayStr,
      completedIds: [],
      bonusClaimed: false,
      completedAt: null,
      dismissedBanner: false
    };
  }
  return {
    date: todayStr,
    completedIds: Array.isArray(raw.completedIds) ? Array.from(new Set(raw.completedIds)) : [],
    bonusClaimed: Boolean(raw.bonusClaimed),
    completedAt: typeof raw.completedAt === 'number' ? raw.completedAt : null,
    dismissedBanner: Boolean(raw.dismissedBanner)
  };
};

/**
 * 合併兩份 `_daily_adventure` 雲端與本機資料（同日聯集融合、跨日取較新日期）
 */
export const mergeDailyAdventureStates = (baseRaw, nextRaw) => {
  const today = getLocalDateKey();
  const baseDate = typeof baseRaw?.date === 'string' ? baseRaw.date : '';
  const nextDate = typeof nextRaw?.date === 'string' ? nextRaw.date : '';

  // 若其中一方是過期舊日且另一方較新，取較新日期
  if (baseDate && nextDate && baseDate !== nextDate) {
    return baseDate > nextDate ? normalizeDailyAdventureState(baseRaw, baseDate) : normalizeDailyAdventureState(nextRaw, nextDate);
  }

  const targetDate = nextDate || baseDate || today;
  const a = normalizeDailyAdventureState(baseRaw, targetDate);
  const b = normalizeDailyAdventureState(nextRaw, targetDate);

  const mergedIds = Array.from(new Set([...a.completedIds, ...b.completedIds]));
  const completedAtCandidates = [a.completedAt, b.completedAt].filter((t) => typeof t === 'number' && t > 0);

  return {
    date: targetDate,
    completedIds: mergedIds,
    bonusClaimed: Boolean(a.bonusClaimed || b.bonusClaimed),
    completedAt: completedAtCandidates.length > 0 ? Math.min(...completedAtCandidates) : null,
    dismissedBanner: Boolean(a.dismissedBanner || b.dismissedBanner)
  };
};
