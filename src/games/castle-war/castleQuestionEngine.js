import { FALLBACK_WORDS } from '../../services/supabase.js';
import {
  UPPERCASE_ALPHABET,
  LOWERCASE_ALPHABET,
  CONFUSABLE_PAIRS,
  SHUFFLE,
} from '../../services/alphabetEngine.js';
import {
  BOOK2_SENTENCES,
  BOOK3_SENTENCES,
  BOOK4_SENTENCES,
} from '../../data/sentenceBooks2to4.js';
import {
  BOOK5_SENTENCES,
  BOOK6_SENTENCES,
  BOOK7_SENTENCES,
  BOOK8_SENTENCES,
} from '../../data/sentenceBooks5to8.js';

const ALL_SENTENCES = [
  ...BOOK2_SENTENCES,
  ...BOOK3_SENTENCES,
  ...BOOK4_SENTENCES,
  ...BOOK5_SENTENCES,
  ...BOOK6_SENTENCES,
  ...BOOK7_SENTENCES,
  ...BOOK8_SENTENCES,
];

/**
 * Resolve Castle War question scope & grade band ('lower' | 'middle' | 'upper').
 * Strictly guards against missing/null settings.selectedUnits.
 */
export function resolveCastleScope({ settings, qualifyingBook, grade } = {}) {
  const units = Array.isArray(settings?.selectedUnits) ? settings.selectedUnits : [];
  const bookRaw = String(settings?.selectedBook ?? settings?.book ?? qualifyingBook ?? '').trim();
  const bookLower = bookRaw.toLowerCase();
  const rawGradeStr = String(settings?.alphaGrade ?? grade ?? '').replace(/^0+/, '');
  const gradeNum = Number(rawGradeStr) || 0;

  const isAlphabetMode =
    bookLower === 'abc' ||
    units.includes('abc') ||
    Boolean(settings?.alphaMode) ||
    (units.length === 0 && (gradeNum === 1 || gradeNum === 2));

  const alphaGrade =
    gradeNum === 2
      ? 2
      : gradeNum === 1
      ? 1
      : settings?.alphaMode === 'lower' || settings?.alphaMode === 'mixed'
      ? 2
      : 1;

  const alphaMode = ['upper', 'lower', 'mixed'].includes(settings?.alphaMode)
    ? settings.alphaMode
    : alphaGrade === 2
    ? 'lower'
    : 'upper';

  // Determine gradeBand:
  // - lower (1-2 年級 / abc / Book 1-2): 選單字
  // - middle (3-4 年級 / Book 3-4): 選單字 + 辨拼錯字
  // - upper (5-6 年級 / Book 5-8): 選單字 + 辨拼錯字 + 句子填空
  let gradeBand = 'middle';
  const bookNum = Number(bookRaw) || 0;
  if (isAlphabetMode || gradeNum === 1 || gradeNum === 2 || (bookNum >= 1 && bookNum <= 2 && gradeNum === 0)) {
    gradeBand = 'lower';
  } else if (gradeNum >= 5 || bookNum >= 5) {
    gradeBand = 'upper';
  } else if (gradeNum >= 3 || (bookNum >= 3 && bookNum <= 4)) {
    gradeBand = 'middle';
  }

  return {
    isAlphabetMode,
    alphaGrade,
    alphaMode,
    gradeBand,
    units,
    bookRaw,
  };
}

function normalizeVocabPool(words = [], units = [], bookRaw = '') {
  const source = Array.isArray(words) && words.length > 0 ? words : FALLBACK_WORDS;
  const seenEn = new Set();
  const allClean = [];

  for (const row of source) {
    const en = String(row?.en || row?.word || '').trim();
    const zh = String(row?.zh || row?.meaning || row?.wordZh || '').trim();
    if (!en || !zh) continue;
    const key = en.toLowerCase();
    if (seenEn.has(key)) continue;
    seenEn.add(key);
    allClean.push({
      id: row?.id || `${row?.book || '1'}-${row?.lesson || '1'}-${key}`,
      book: String(row?.book ?? '1').trim(),
      lesson: String(row?.lesson ?? '1').trim(),
      en,
      zh,
    });
  }

  if (Array.isArray(units) && units.length > 0) {
    const unitSet = new Set(units);
    const filtered = allClean.filter((w) => unitSet.has(`${w.book}-${w.lesson}`));
    if (filtered.length >= 4) {
      return { activePool: filtered, distractorPool: allClean.length >= 4 ? allClean : filtered, allEnSet: seenEn };
    }
  }

  if (bookRaw && bookRaw !== 'all' && bookRaw !== 'abc') {
    const bookFiltered = allClean.filter((w) => w.book === bookRaw);
    if (bookFiltered.length >= 4) {
      return { activePool: bookFiltered, distractorPool: allClean.length >= 4 ? allClean : bookFiltered, allEnSet: seenEn };
    }
  }

  const fallback = allClean.length >= 4 ? allClean : FALLBACK_WORDS.map((w, idx) => ({
    id: `fb-${idx}`,
    book: '1',
    lesson: '1',
    en: String(w.en || w.word || ''),
    zh: String(w.zh || w.meaning || ''),
  }));
  return { activePool: fallback, distractorPool: fallback, allEnSet: seenEn };
}

function normalizeSentencePool(units = [], bookRaw = '') {
  if (Array.isArray(units) && units.length > 0) {
    const unitSet = new Set(units);
    const matched = ALL_SENTENCES.filter((s) => unitSet.has(`${s.book}-${s.unit}`));
    if (matched.length >= 3) return matched;
  }
  const bookNum = Number(bookRaw) || 0;
  if (bookNum >= 2 && bookNum <= 8) {
    const byBook = ALL_SENTENCES.filter((s) => Number(s.book) === bookNum);
    if (byBook.length >= 3) return byBook;
  }
  // Default upper-grade sentence pool (Books 5-8)
  return ALL_SENTENCES.filter((s) => Number(s.book) >= 5);
}

/**
 * Generate realistic misspellings of an English word that do not collide with real words.
 */
function generateMisspellings(word, realWordSet, count = 3) {
  const lower = word.trim();
  const alphaOnly = /^[a-zA-Z]+$/.test(lower);
  if (!alphaOnly || lower.length < 3) return [];

  const candidates = new Set();
  const vowels = ['a', 'e', 'i', 'o', 'u'];

  // 1. Swap adjacent middle letters
  for (let i = 1; i < lower.length - 1; i++) {
    if (lower[i] !== lower[i + 1]) {
      const s = lower.slice(0, i) + lower[i + 1] + lower[i] + lower.slice(i + 2);
      candidates.add(s);
    }
  }

  // 2. Replace a vowel with another vowel
  for (let i = 1; i < lower.length; i++) {
    const ch = lower[i].toLowerCase();
    if (vowels.includes(ch)) {
      for (const v of vowels) {
        if (v !== ch) {
          candidates.add(lower.slice(0, i) + v + lower.slice(i + 1));
        }
      }
    }
  }

  // 3. Drop one middle letter or double one consonant
  if (lower.length >= 4) {
    const mid = Math.floor(lower.length / 2);
    candidates.add(lower.slice(0, mid) + lower.slice(mid + 1));
    candidates.add(lower.slice(0, mid) + lower[mid] + lower.slice(mid));
  }

  const valid = [];
  for (const cand of SHUFFLE([...candidates])) {
    if (cand.toLowerCase() !== lower.toLowerCase() && !realWordSet.has(cand.toLowerCase())) {
      valid.push(cand);
      if (valid.length >= count) break;
    }
  }
  return valid;
}

function buildAlphabetQuestion(scope, rng) {
  let letters = UPPERCASE_ALPHABET;
  if (scope.alphaMode === 'lower') letters = LOWERCASE_ALPHABET;
  else if (scope.alphaMode === 'mixed') letters = [...UPPERCASE_ALPHABET, ...LOWERCASE_ALPHABET];

  const target = rng.pick(letters);
  const confusable = CONFUSABLE_PAIRS.find((p) => p.u === target.toUpperCase());
  const distractors = [];
  if (confusable) {
    const cand = target === target.toLowerCase() ? confusable.l : confusable.l.toUpperCase();
    if (cand !== target) distractors.push(cand);
  }
  const others = SHUFFLE(letters.filter((c) => c !== target && !distractors.includes(c)));
  while (distractors.length < 3 && others.length > 0) {
    distractors.push(others.pop());
  }

  const options = SHUFFLE([
    { id: 'opt-c', label: target, isCorrect: true },
    ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d, isCorrect: false })),
  ]);

  return {
    id: `cw-abc-${target}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'choose',
    badgeZh: '選字母',
    badgeEn: 'Letter Pick',
    promptZh: `聽音選出正確字母`,
    promptEn: `Listen and pick the letter`,
    hintText: target === target.toLowerCase() ? '小寫字母 (lowercase)' : '大寫字母 (uppercase)',
    ttsText: target.toLowerCase(),
    options,
    correctAnswerLabel: target,
    vocabWord: { en: target, zh: `字母 ${target}` },
  };
}

function buildChooseQuestion(target, distractorPool, rng) {
  const distractors = SHUFFLE(
    distractorPool.filter((w) => w.en.toLowerCase() !== target.en.toLowerCase() && w.zh !== target.zh)
  ).slice(0, 3);

  const askEnglishByMeaning = rng.next() < 0.6;
  if (askEnglishByMeaning) {
    const options = SHUFFLE([
      { id: 'opt-c', label: target.en, isCorrect: true },
      ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d.en, isCorrect: false })),
    ]);
    return {
      id: `cw-ch-${target.id}-${Math.floor(rng.next() * 1e6)}`,
      qType: 'choose',
      badgeZh: '選單字',
      badgeEn: 'Word Choice',
      promptZh: `「${target.zh}」的英文是？`,
      promptEn: `Which word means "${target.zh}"?`,
      hintText: `🔊 點擊聽發音`,
      ttsText: target.en,
      options,
      correctAnswerLabel: target.en,
      vocabWord: { en: target.en, zh: target.zh },
    };
  }

  const options = SHUFFLE([
    { id: 'opt-c', label: target.zh, isCorrect: true },
    ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d.zh, isCorrect: false })),
  ]);
  return {
    id: `cw-chzh-${target.id}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'choose',
    badgeZh: '選單字',
    badgeEn: 'Word Meaning',
    promptZh: `「${target.en}」是什麼意思？`,
    promptEn: `What does "${target.en}" mean?`,
    hintText: target.en,
    ttsText: target.en,
    options,
    correctAnswerLabel: target.zh,
    vocabWord: { en: target.en, zh: target.zh },
  };
}

function buildSpellCheckQuestion(pool, allEnSet, rng) {
  const spellable = pool.filter((w) => /^[a-zA-Z]{3,14}$/.test(w.en));
  if (spellable.length < 4) return null;

  const findMisspelledMode = rng.next() < 0.5;
  if (findMisspelledMode) {
    // 3 correct words + 1 misspelled word -> "找出拼錯的字！"
    const picked = SHUFFLE(spellable).slice(0, 4);
    const badTarget = picked[0];
    const misspellings = generateMisspellings(badTarget.en, allEnSet, 1);
    if (misspellings.length === 0) return null;

    const typo = misspellings[0];
    const options = SHUFFLE([
      { id: 'opt-c', label: typo, isCorrect: true },
      ...picked.slice(1).map((w, i) => ({ id: `opt-d-${i}`, label: w.en, isCorrect: false })),
    ]);

    return {
      id: `cw-sp-bad-${badTarget.id}-${Math.floor(rng.next() * 1e6)}`,
      qType: 'spellCheck',
      badgeZh: '辨錯字',
      badgeEn: 'Spot Typo',
      promptZh: `找出拼錯的單字！（應為 ${badTarget.zh}）`,
      promptEn: `Find the misspelled word! (${badTarget.zh})`,
      hintText: `正解拼法：${badTarget.en}`,
      ttsText: badTarget.en,
      options,
      correctAnswerLabel: `${typo} → ${badTarget.en}`,
      vocabWord: { en: badTarget.en, zh: badTarget.zh },
    };
  }

  // Pick the correctly spelled version of a single word
  const target = rng.pick(spellable);
  const misspellings = generateMisspellings(target.en, allEnSet, 3);
  if (misspellings.length < 3) return null;

  const options = SHUFFLE([
    { id: 'opt-c', label: target.en, isCorrect: true },
    ...misspellings.map((m, i) => ({ id: `opt-d-${i}`, label: m, isCorrect: false })),
  ]);

  return {
    id: `cw-sp-ok-${target.id}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'spellCheck',
    badgeZh: '辨拼字',
    badgeEn: 'Spelling Check',
    promptZh: `選出「${target.zh}」的正確拼法`,
    promptEn: `Pick the correct spelling for "${target.zh}"`,
    hintText: `🔊 聽音辨拼寫`,
    ttsText: target.en,
    options,
    correctAnswerLabel: target.en,
    vocabWord: { en: target.en, zh: target.zh },
  };
}

function buildClozeQuestion(sentencePool, vocabPool, rng) {
  if (!sentencePool || sentencePool.length === 0) return null;
  const sent = rng.pick(sentencePool);
  const wordTokens = (sent.tokens || []).filter((tok) => /^[a-zA-Z]{2,}$/.test(tok));
  if (wordTokens.length === 0) return null;

  // Prefer longer content word toward middle/end of sentence
  const sorted = [...wordTokens].sort((a, b) => b.length - a.length);
  const answerToken = sorted[0];
  const blanked = sent.en.replace(new RegExp(`\\b${answerToken}\\b`), '______');
  if (blanked === sent.en) return null;

  const distractors = [];
  for (const d of SHUFFLE(sent.distractors || [])) {
    if (d.toLowerCase() !== answerToken.toLowerCase() && !distractors.includes(d)) {
      distractors.push(d);
    }
  }
  const extraVocab = SHUFFLE(vocabPool).map((w) => w.en.split(' ')[0]);
  for (const cand of extraVocab) {
    if (distractors.length >= 3) break;
    if (/^[a-zA-Z]{2,}$/.test(cand) && cand.toLowerCase() !== answerToken.toLowerCase() && !distractors.includes(cand)) {
      distractors.push(cand);
    }
  }
  while (distractors.length < 3) {
    const fb = ['is', 'are', 'have', 'go', 'play'].find(
      (x) => x !== answerToken.toLowerCase() && !distractors.includes(x)
    );
    if (!fb) break;
    distractors.push(fb);
  }

  const options = SHUFFLE([
    { id: 'opt-c', label: answerToken, isCorrect: true },
    ...distractors.slice(0, 3).map((d, i) => ({ id: `opt-d-${i}`, label: d, isCorrect: false })),
  ]);

  return {
    id: `cw-cloze-${sent.id}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'cloze',
    badgeZh: '句子填空',
    badgeEn: 'Fill Blank',
    promptZh: blanked,
    promptEn: blanked,
    hintText: sent.zh,
    ttsText: sent.en,
    options,
    correctAnswerLabel: `${answerToken} (${sent.en})`,
    vocabWord: { en: sent.en, zh: sent.zh },
  };
}

/**
 * Create a Castle War question generator with grade-tiered random mix:
 * - lower: 選單字 (choose)
 * - middle: 選單字 (choose) + 辨拼錯字 (spellCheck)
 * - upper: 選單字 (choose) + 辨拼錯字 (spellCheck) + 句子填空 (cloze)
 */
export function createCastleQuestionGenerator({ words, settings, qualifyingBook, grade, rng }) {
  const scope = resolveCastleScope({ settings, qualifyingBook, grade });
  const { activePool, distractorPool, allEnSet } = normalizeVocabPool(words, scope.units, scope.bookRaw);
  const sentencePool = normalizeSentencePool(scope.units, scope.bookRaw);
  let lastWordKey = '';

  return {
    scope,
    nextQuestion() {
      if (scope.isAlphabetMode) {
        return buildAlphabetQuestion(scope, rng);
      }

      // Decide question type based on gradeBand
      let allowedTypes = ['choose'];
      if (scope.gradeBand === 'middle') {
        allowedTypes = ['choose', 'spellCheck'];
      } else if (scope.gradeBand === 'upper') {
        allowedTypes = ['choose', 'spellCheck', 'cloze'];
      }

      const desiredType = rng.pick(allowedTypes);

      if (desiredType === 'cloze') {
        const q = buildClozeQuestion(sentencePool, distractorPool, rng);
        if (q) return q;
      }

      if (desiredType === 'spellCheck') {
        const q = buildSpellCheckQuestion(activePool, allEnSet, rng);
        if (q) return q;
      }

      // Fallback / 'choose'
      const candidates = activePool.filter((w) => w.en !== lastWordKey);
      const target = rng.pick(candidates.length > 0 ? candidates : activePool);
      lastWordKey = target.en;
      return buildChooseQuestion(target, distractorPool, rng);
    },
  };
}

/**
 * Convert internal question object to WutaiVocab Bridge v1.0 schema
 * (string[] options + integer answerIndex).
 */
export function buildCastleBridgeQuestions({ words, settings, qualifyingBook, grade, rng, count = 50 }) {
  const gen = createCastleQuestionGenerator({ words, settings, qualifyingBook, grade, rng });
  const batch = [];
  for (let i = 0; i < count; i++) {
    const q = gen.nextQuestion();
    const answerIndex = Math.max(0, q.options.findIndex((o) => o.isCorrect));
    batch.push({
      id: q.id,
      qType: q.qType,
      badgeZh: q.badgeZh,
      badgeEn: q.badgeEn,
      promptZh: q.promptZh,
      promptEn: q.promptEn,
      hintText: q.hintText,
      ttsText: q.ttsText,
      options: q.options.map((o) => o.label),
      answerIndex,
      vocabWord: q.vocabWord,
    });
  }
  return { scope: gen.scope, questions: batch };
}
