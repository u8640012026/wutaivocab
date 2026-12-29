import { getCurriculumUnitVocab, getUnitsForBook } from '../data/curriculumUnits.js';
import { getAvailableSentences, formatTokensToSentence } from '../../../data/sentencePatterns.js';

const LOWER_ALPHA = 'abcdefghijklmnopqrstuvwxyz';

const DEFAULT_DEMO_SENTENCES = [
  {
    id: 'demo-free-time',
    zh: '你空閒時間都做什麼？',
    en: 'What do you do in your free time?',
    tokens: ['What', 'do', 'you', 'do', 'in', 'your', 'free', 'time?'],
    distractors: ['supermarket', 'she', 'is'],
    mode: 'sentence',
    direction: false,
  },
  {
    id: 'demo-supermarket',
    zh: '我們要去超市。',
    en: 'We are going to the supermarket.',
    tokens: ['We', 'are', 'going', 'to', 'the', 'supermarket.'],
    distractors: ['park', 'is', 'he'],
    mode: 'sentence',
    direction: false,
  },
  {
    id: 'demo-read-book',
    zh: '我正在讀一本書。',
    en: 'I am reading a book.',
    tokens: ['I', 'am', 'reading', 'a', 'book.'],
    distractors: ['is', 'the', 'books'],
    mode: 'sentence',
    direction: false,
  },
  {
    id: 'demo-like-apples',
    zh: '她喜歡吃蘋果。',
    en: 'She likes eating apples.',
    tokens: ['She', 'likes', 'eating', 'apples.'],
    distractors: ['He', 'like', 'bananas'],
    mode: 'sentence',
    direction: false,
  },
  {
    id: 'demo-weather',
    zh: '今天天氣怎麼樣？',
    en: 'How is the weather today?',
    tokens: ['How', 'is', 'the', 'weather', 'today?'],
    distractors: ['What', 'are', 'sunny'],
    mode: 'sentence',
    direction: false,
  },
  {
    id: 'demo-school',
    zh: '他搭公車去上學。',
    en: 'He goes to school by bus.',
    tokens: ['He', 'goes', 'to', 'school', 'by', 'bus.'],
    distractors: ['go', 'train', 'she'],
    mode: 'sentence',
    direction: false,
  },
];

function shuffleList(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 合併獨立標點至前一單字（例如 ['book', '.'] -> ['book.']），
 * 避免標點單獨佔一格壓縮長句空間。
 */
export function compactSentenceTokens(rawTokens = []) {
  const out = [];
  const punctRe = /^[?!.,:;]+$/;
  for (const raw of rawTokens) {
    const t = String(raw || '').trim();
    if (!t) continue;
    if (out.length > 0 && punctRe.test(t)) {
      out[out.length - 1] = `${out[out.length - 1]}${t}`;
    } else {
      out.push(t);
    }
  }
  return out;
}

export function normalizeWordKey(s) {
  return String(s || '').trim().replace(/[?!.,:;]+$/g, '').toLowerCase();
}

export function getDemoPushDeck() {
  return DEFAULT_DEMO_SENTENCES.map((item) => ({
    ...item,
    tokens: [...item.tokens],
    distractors: [...item.distractors],
  }));
}

export function parseManualSentence(zh, en, distractorsText = '') {
  const cleanZh = String(zh || '').trim();
  const cleanEn = String(en || '').trim();
  if (!cleanZh && !cleanEn) return null;

  const rawParts = cleanEn.split(/\s+/).filter(Boolean);
  const tokens = compactSentenceTokens(rawParts);
  if (tokens.length < 2 || tokens.length > 10) return null;

  const used = new Set(tokens.map((t) => normalizeWordKey(t)));
  const distractors = [];
  for (const raw of String(distractorsText || '').split(/[,，\s]+/)) {
    const tok = raw.trim();
    const key = normalizeWordKey(tok);
    if (!tok || !key || used.has(key)) continue;
    used.add(key);
    distractors.push(tok);
  }

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    zh: cleanZh || cleanEn,
    en: formatTokensToSentence(tokens),
    tokens,
    distractors: distractors.slice(0, 6),
    mode: 'sentence',
    direction: false,
  };
}

export function parseManualWord(zh, word, distractorsText = '') {
  const cleanWord = String(word || '').trim().replace(/[^a-zA-Z]/g, '');
  if (cleanWord.length < 2 || cleanWord.length > 10) return null;
  const tokens = [...cleanWord.toLowerCase()];
  const used = new Set(tokens);
  const distractors = [];
  for (const ch of String(distractorsText || '').toLowerCase().replace(/[^a-z]/g, '')) {
    if (!used.has(ch)) {
      used.add(ch);
      distractors.push(ch);
    }
  }
  const pool = shuffleList([...LOWER_ALPHA].filter((c) => !used.has(c)));
  while (distractors.length < 4 && pool.length) {
    distractors.push(pool.pop());
  }
  return {
    id: `custom-word-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    zh: String(zh || '').trim() || cleanWord,
    en: cleanWord,
    hint: String(zh || '').trim() || `${tokens.length} letters`,
    tokens,
    distractors: distractors.slice(0, 6),
    mode: 'word-letters',
    direction: true,
  };
}

export function buildPushQuestionBank({
  book = 5,
  unit = 'all',
  mode = 'sentence',
  words = [],
  sentences = null,
}) {
  const numericBook = Number(book) || 5;
  const units = numericBook > 0 ? getUnitsForBook(numericBook) : [];
  const unitKeys = unit === 'all'
    ? units.map((u) => `${numericBook}-${u.unit}`)
    : [`${numericBook}-${unit}`];

  const vocabPool = [];
  const vocabSeen = new Set();
  for (const lesson of units) {
    const lessonVocab = getCurriculumUnitVocab(numericBook, lesson.unit, words);
    for (const item of lessonVocab) {
      const en = String(item.en || '').trim();
      const zh = String(item.zh || '').trim();
      const key = en.toLowerCase();
      if (!en || vocabSeen.has(key)) continue;
      vocabSeen.add(key);
      vocabPool.push({ en, zh, unit: String(lesson.unit) });
    }
  }

  const targetVocab = unit === 'all'
    ? vocabPool
    : vocabPool.filter((v) => v.unit === String(unit));

  if (mode === 'word-letters') {
    const letterDeck = [];
    for (const item of targetVocab) {
      const clean = item.en.replace(/[^a-zA-Z]/g, '');
      if (clean.length < 3 || clean.length > 10 || item.en.includes(' ')) continue;
      const tokens = [...clean.toLowerCase()];
      const used = new Set(tokens);
      const distractors = shuffleList([...LOWER_ALPHA].filter((c) => !used.has(c))).slice(0, 4);
      letterDeck.push({
        id: `word-${numericBook}-${item.unit}-${clean.toLowerCase()}`,
        zh: item.zh || clean,
        en: clean,
        hint: item.zh || clean,
        tokens,
        distractors,
        mode: 'word-letters',
        direction: true,
      });
    }
    return letterDeck.length ? shuffleList(letterDeck) : getDemoPushDeck().filter((q) => q.tokens.length <= 6);
  }

  // Sentence push mode (G3–G8 / curriculum sentences)
  const rawSentences = Array.isArray(sentences) && sentences.length > 0
    ? sentences
    : getAvailableSentences({
        selectedUnits: unitKeys,
        includeCrossUnit: false,
        level: 'lv1',
      });

  const vocabWords = vocabPool
    .map((v) => v.en)
    .filter((w) => /^[a-zA-Z][a-zA-Z'-]{0,14}$/.test(w));

  const extraTokenPool = rawSentences
    .flatMap((s) => compactSentenceTokens(s.tokens || String(s.en || '').split(/\s+/)))
    .map((t) => t.replace(/[?!.,:;]+$/g, ''))
    .filter((t) => /^[a-zA-Z][a-zA-Z'-]{0,14}$/.test(t));

  const bank = [];
  const seenEn = new Set();
  for (const s of rawSentences) {
    const rawTokens = Array.isArray(s.tokens) && s.tokens.length
      ? s.tokens
      : String(s.en || '').split(/\s+/);
    const tokens = compactSentenceTokens(rawTokens);
    if (tokens.length < 2 || tokens.length > 9) continue;
    const enText = String(s.en || formatTokensToSentence(tokens)).trim();
    const dedupeKey = enText.toLowerCase();
    if (seenEn.has(dedupeKey)) continue;
    seenEn.add(dedupeKey);

    const usedKeys = new Set(tokens.map((t) => normalizeWordKey(t)));
    const distractors = [];
    const candidatePool = [
      ...(Array.isArray(s.distractors) ? s.distractors : []),
      ...shuffleList(vocabWords).slice(0, 8),
      ...shuffleList(extraTokenPool).slice(0, 8),
    ];
    for (const raw of candidatePool) {
      const clean = String(raw || '').trim();
      const k = normalizeWordKey(clean);
      if (!clean || !k || usedKeys.has(k)) continue;
      usedKeys.add(k);
      distractors.push(clean);
      if (distractors.length >= 4) break;
    }

    const acceptedVariants = Array.isArray(s.acceptedVariants)
      ? s.acceptedVariants.map((variant) => compactSentenceTokens(variant)).filter((v) => v.length === tokens.length)
      : [];

    bank.push({
      id: s.id || `sent-${bank.length}`,
      zh: String(s.zh || enText).trim(),
      en: enText,
      tokens,
      acceptedVariants,
      distractors,
      mode: 'sentence',
      direction: false,
    });
  }

  return bank.length ? shuffleList(bank) : getDemoPushDeck();
}
