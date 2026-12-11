/**
 * Say The Word On Beat — 節拍時間軸、4 階段隨機排列引擎與國小課本單字圖示庫
 *
 * 對應 public/audio/beats/beat.mp3 實測波形：
 * - 總長: 28.578s @ 175 BPM (每拍 0.34286s)
 * - 0.00s ~ 2.76s: 前導無聲區 (4 個慢拍)
 * - Beat 0 ~ 7  (2.77s ~ 5.17s): Are you ready? Let's go! 熟悉節奏
 * - Beat 8 ~ 23 (Round 1): 8 拍落地鼓依序彈圖 + 8 拍小鼓拍手學生唸
 * - Beat 24 ~ 39 (Round 2): 8 拍彈圖 + 8 拍學生唸
 * - Beat 40 ~ 55 (Round 3): 8 拍彈圖 + 8 拍學生唸
 * - Beat 56 ~ 71 (Round 4): 8 拍彈圖 + 8 拍學生唸
 */

export const BEAT_AUDIO_SRC = '/audio/beats/beat.mp3';
export const LOCAL_ORIGINAL_BEAT_SRC =
  '/audio/beats/Say The Word On Beat Challenge (Music Edition!) - Mrs. King\'s Music Corner.mp3';

export const BEAT_TIMING = {
  durationSec: 28.578,
  bpm: 175,
  firstBeatSec: 2.77,
  beatIntervalSec: 0.34286, // (27.12 - 2.77) / 71
  totalBeats: 72,
  introBeats: 8,
  beatsPerPhase: 8,
  totalRounds: 4,
  skipSilenceOffsetSec: 2.42, // 約 1 拍緩衝後即進入第一聲鼓點
};

export const ORIGINAL_BEAT_TIMING = {
  durationSec: 25.05, // 第 4 輪結束於 24.92s 即切斷並接水鈸音效
  bpm: 183,
  firstBeatSec: 1.32, // 1.32s~3.94s 為前奏 8 拍，3.94s 準時進第 1 輪圖片彈出
  beatIntervalSec: 60 / 183, // ~0.32787s (每 8 拍 = 2.623s)
  totalBeats: 72,
  introBeats: 8,
  beatsPerPhase: 8,
  totalRounds: 4,
  skipSilenceOffsetSec: 1.00,
};

/**
 * 計算第 beatIndex (0..71) 的精確秒數
 */
export function getBeatTimestampSec(beatIndex) {
  return BEAT_TIMING.firstBeatSec + beatIndex * BEAT_TIMING.beatIntervalSec;
}

/**
 * 4 階段難度範本（每階段多組隨機抽取，避免每次順序固定）
 * - Round 1 & 2：最多 2 個單字（0..1）
 * - Round 3 & 4：最多 4 個單字（0..3）
 */
const STAGE_TEMPLATES = {
  1: [
    [0, 0, 0, 0, 1, 1, 1, 1], // AAAA BBBB
    [0, 0, 1, 1, 0, 0, 1, 1], // AABB AABB
    [0, 0, 0, 0, 0, 0, 1, 1], // AAAA AABB
    [0, 0, 0, 0, 0, 1, 1, 1], // AAAA ABBB
  ],
  2: [
    [0, 1, 0, 1, 0, 1, 0, 1], // ABAB ABAB
    [0, 0, 1, 0, 1, 1, 0, 1], // AABA BBAB
    [0, 1, 1, 0, 0, 1, 1, 0], // ABBA ABBA
    [0, 0, 1, 1, 1, 0, 0, 1], // AABB BAAB
  ],
  3: [
    [0, 0, 1, 1, 2, 2, 3, 3], // AABB CCDD
    [0, 1, 0, 1, 2, 3, 2, 3], // ABAB CDCD
    [0, 1, 2, 0, 1, 2, 0, 1], // ABCA BCAB (3字)
    [0, 0, 1, 0, 2, 2, 1, 2], // AABA CCBC (3字)
  ],
  4: [
    [0, 1, 2, 3, 0, 1, 2, 3], // ABCD ABCD
    [0, 1, 2, 3, 3, 2, 1, 0], // ABCD DCBA 鏡像回文
    [0, 1, 0, 2, 1, 3, 2, 3], // ABAC BDCD
    [0, 2, 1, 3, 2, 0, 3, 1], // ACBD CADB 交錯洗腦
    [0, 0, 1, 2, 3, 1, 2, 3], // AABC DBCD
  ],
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 依據老師選定的單字列表，隨機生成 4 輪 × 8 格的題目配置
 * @param {Array<{en: string, zh: string, emoji?: string}>} selectedWords
 * @param {Array<{en: string, zh: string, emoji?: string}>} fallbackPool
 * @returns {Array<{round: number, patternName: string, cards: Array}>}
 */
export function generateFourRoundSchedule(selectedWords = [], fallbackPool = []) {
  const basePool = selectedWords.length > 0 ? selectedWords : fallbackPool;
  if (basePool.length === 0) return [];

  // 若少於 8 個字，先從同冊 fallbackPool 補滿，仍不足則循環補齊
  const extendedPool = [...basePool];
  const seen = new Set(extendedPool.map((w) => String(w.en || '').toLowerCase()));
  for (const item of fallbackPool) {
    if (extendedPool.length >= 8) break;
    const key = String(item.en || '').toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      extendedPool.push(item);
    }
  }

  const rounds = [];
  for (let round = 1; round <= 4; round += 1) {
    const template = pickRandom(STAGE_TEMPLATES[round]);
    // 每一輪都重新洗牌單字對應；前兩輪最多 2 字，後兩輪最多 4 字
    const shuffledSelected = shuffleArray(basePool);
    const maxUniqueForRound = round <= 2 ? 2 : 4;
    const roundSource = shuffledSelected.slice(0, Math.min(maxUniqueForRound, shuffledSelected.length));

    const cards = template.map((slotIdx, gridIdx) => {
      const word = roundSource[slotIdx % roundSource.length] || shuffledSelected[gridIdx % shuffledSelected.length];
      return {
        ...word,
        visual: resolveWordVisual(word),
        gridIdx,
      };
    });

    const letters = ['A', 'B', 'C', 'D'];
    const patternLabel = template.map((idx) => letters[idx % Math.max(1, roundSource.length)]).join('');

    rounds.push({
      round,
      patternLabel,
      cards,
    });
  }

  return rounds;
}

/**
 * 國小 Here We Go 1–8 冊高頻單字 Emoji 圖示對照表
 */
const WORD_EMOJI_MAP = {
  // 數字
  one: '1️⃣', two: '2️⃣', three: '3️⃣', four: '4️⃣', five: '5️⃣',
  six: '6️⃣', seven: '7️⃣', eight: '8️⃣', nine: '9️⃣', ten: '🔟',
  eleven: '1️⃣1️⃣', twelve: '1️⃣2️⃣', thirteen: '1️⃣3️⃣', fourteen: '1️⃣4️⃣', fifteen: '1️⃣5️⃣',
  twenty: '2️⃣0️⃣', thirty: '3️⃣0️⃣', forty: '4️⃣0️⃣', fifty: '5️⃣0️⃣', hundred: '💯',
  // 動物
  ant: '🐜', bear: '🐻', bee: '🐝', bird: '🐦', bug: '🐛',
  butterfly: '🦋', cat: '🐱', chicken: '🐔', cow: '🐄', crab: '🦀',
  deer: '🦌', dog: '🐶', dolphin: '🐬', duck: '🦆', elephant: '🐘',
  fish: '🐟', fox: '🦊', frog: '🐸', giraffe: '🦒', goat: '🐐',
  hippo: '🦛', horse: '🐴', kangaroo: '🦘', koala: '🐨', lion: '🦁',
  monkey: '🐵', mouse: '🐭', octopus: '🐙', owl: '🦉', panda: '🐼',
  penguin: '🐧', pig: '🐷', rabbit: '🐰', rat: '🐀', rooster: '🐓',
  shark: '🦈', sheep: '🐑', snake: '🐍', spider: '🕷️', tiger: '🐯',
  turtle: '🐢', whale: '🐋', wolf: '🐺', zebra: '🦓',
  // 食物與飲料
  apple: '🍎', banana: '🍌', bread: '🍞', burger: '🍔', cake: '🍰',
  candy: '🍬', carrot: '🥕', cheese: '🧀', chocolate: '🍫', coffee: '☕',
  cookie: '🍪', corn: '🌽', donut: '🍩', egg: '🥚', fries: '🍟',
  grape: '🍇', grapes: '🍇', hamburger: '🍔', honey: '🍯', hotdog: '🌭',
  'ice cream': '🍨', jam: '🍯', juice: '🧃', lemon: '🍋', mango: '🥭',
  meat: '🥩', milk: '🥛', noodle: '🍜', noodles: '🍜', nut: '🥜',
  orange: '🍊', peach: '🍑', pear: '🍐', pie: '🥧', pineapple: '🍍',
  pizza: '🍕', popcorn: '🍿', rice: '🍚', salad: '🥗', sandwich: '🥪',
  soda: '🥤', soup: '🥣', steak: '🥩', strawberry: '🍓', sushi: '🍣',
  tea: '🍵', tomato: '🍅', water: '💧', watermelon: '🍉',
  // 顏色
  black: '⬛', blue: '🔵', brown: '🟤', green: '🟢', gray: '🩶',
  pink: '🩷', purple: '🟣', red: '🔴', white: '⬜', yellow: '🟡',
  // 物品與文具
  bag: '👜', ball: '⚽', balloon: '🎈', bed: '🛏️', bell: '🔔',
  bike: '🚲', boat: '⛵', book: '📖', box: '📦', bus: '🚌',
  camera: '📷', candle: '🕯️', car: '🚗', chair: '🪑', clock: '🕐',
  computer: '💻', cup: '🥤', desk: '🪑', doll: '🪆', door: '🚪',
  eraser: '🧽', fan: '🪭', flower: '🌸', gift: '🎁', glasses: '👓',
  guitar: '🎸', hat: '🎩', house: '🏠', igloo: '🧊', key: '🔑',
  kite: '🪁', lamp: '💡', map: '🗺️', marker: '🖍️', money: '💵',
  mop: '🧹', pen: '🖊️', pencil: '✏️', phone: '📱', piano: '🎹',
  plane: '✈️', robot: '🤖', ruler: '📏', ship: '🚢', shoe: '👟',
  shoes: '👟', skirt: '👗', socks: '🧦', sofa: '🛋️', star: '⭐',
  sun: '☀️', table: '🪑', tent: '⛺', train: '🚂', tree: '🌳',
  umbrella: '☂️', van: '🚐', watch: '⌚', window: '🪟', yo: '🪀',
  'yo-yo': '🪀',
  // 人物、家庭與職業
  baby: '👶', boy: '👦', brother: '👦', cook: '👨‍🍳', dad: '👨',
  doctor: '🩺', driver: '🚕', farmer: '👨‍🌾', father: '👨', friend: '🤝',
  girl: '👧', grandpa: '👴', grandma: '👵', king: '🤴', mom: '👩',
  mother: '👩', nurse: '👩‍⚕️', police: '👮', 'police officer': '👮',
  queen: '👑', singer: '🎤', sister: '👧', student: '🎒', teacher: '👩‍🏫',
  // 身體部位
  arm: '💪', ear: '👂', ears: '👂', eye: '👀', eyes: '👀',
  face: '😊', foot: '🦶', feet: '🦶', hair: '💇', hand: '✋',
  hands: '🙌', head: '🗣️', leg: '🦵', mouth: '👄', nose: '👃',
  tooth: '🦷', teeth: '🦷',
  // 地點與建築
  bank: '🏦', beach: '🏖️', bookstore: '📚', cinema: '🎬', classroom: '🏫',
  farm: '🌾', hospital: '🏥', kitchen: '🍳', library: '🏛️', market: '🛒',
  mountain: '⛰️', museum: '🏛️', park: '🏞️', pool: '🏊', restaurant: '🍽️',
  school: '🏫', shop: '🏪', station: '🚉', store: '🏪', supermarket: '🛒',
  zoo: '🦁',
  // 天氣、季節與自然
  cloud: '☁️', cloudy: '☁️', cold: '🥶', cool: '😎', hot: '🥵',
  moon: '🌙', rain: '🌧️', rainbow: '🌈', rainy: '🌧️', snow: '❄️',
  snowy: '❄️', spring: '🌸', summer: '☀️', sunny: '☀️', warm: '🌤️',
  wind: '💨', windy: '💨', winter: '⛄',
  // 動作與情緒
  angry: '😠', brush: '🪥', clean: '🧹', cry: '😭', dance: '💃',
  draw: '🎨', drink: '🥤', eat: '🍽️', fly: '🦅', happy: '😄',
  hungry: '😋', jump: '🦘', laugh: '😂', listen: '🎧', look: '👀',
  play: '🎮', read: '📖', run: '🏃', sad: '😢', sing: '🎤',
  sleep: '😴', smile: '😊', swim: '🏊', thirsty: '🥤', tired: '🥱',
  walk: '🚶', wash: '🧼', write: '✍️',
  // 節慶與其他
  birthday: '🎂', christmas: '🎄', halloween: '🎃', ghost: '👻',
  bat: '🦇', witch: '🧙‍♀️', pumpkin: '🎃', mooncake: '🥮',
  heart: '❤️', music: '🎵', time: '⏰',
};

/**
 * 依單字解析最適合的視覺呈現：
 * 1. 優先使用指定 emoji / 內建 Emoji 對照表
 * 2. 若無直覺 Emoji（例如抽象詞彙），回傳 fallbackZh 供卡片顯示超大中文提示
 */
export function resolveWordVisual(word) {
  if (!word) return { type: 'text', emoji: '✨', fallbackZh: '' };
  if (word.emoji) return { type: 'emoji', emoji: word.emoji, fallbackZh: word.zh || '' };

  const cleanEn = String(word.en || '')
    .toLowerCase()
    .replace(/[!?.]+$/g, '')
    .trim();

  if (WORD_EMOJI_MAP[cleanEn]) {
    return { type: 'emoji', emoji: WORD_EMOJI_MAP[cleanEn], fallbackZh: word.zh || '' };
  }

  // 嘗試去掉複數 s / es
  const singular = cleanEn.endsWith('s') ? cleanEn.slice(0, -1) : '';
  if (singular && WORD_EMOJI_MAP[singular]) {
    return { type: 'emoji', emoji: WORD_EMOJI_MAP[singular], fallbackZh: word.zh || '' };
  }

  // 嘗試片語最後一個字
  const parts = cleanEn.split(/\s+/);
  const lastWord = parts[parts.length - 1];
  if (lastWord && WORD_EMOJI_MAP[lastWord]) {
    return { type: 'emoji', emoji: WORD_EMOJI_MAP[lastWord], fallbackZh: word.zh || '' };
  }

  return {
    type: 'zh-card',
    emoji: null,
    fallbackZh: word.zh || word.en || '?',
  };
}
