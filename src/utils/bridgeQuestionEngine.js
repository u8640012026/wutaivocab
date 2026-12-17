import { FALLBACK_WORDS } from '../services/supabase.js';
import {
  UPPERCASE_ALPHABET,
  LOWERCASE_ALPHABET,
  CONFUSABLE_PAIRS,
  SHUFFLE,
} from '../services/alphabetEngine.js';
import {
  BOOK2_SENTENCES,
  BOOK3_SENTENCES,
  BOOK4_SENTENCES,
} from '../data/sentenceBooks2to4.js';
import {
  BOOK5_SENTENCES,
  BOOK6_SENTENCES,
  BOOK7_SENTENCES,
  BOOK8_SENTENCES,
} from '../data/sentenceBooks5to8.js';
import { HERE_WE_GO_MCQ_BANK } from '../data/hereWeGoMcqBank.js';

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
 * Resolve Bridge v1.0 question scope & grade band ('lower' | 'middle' | 'upper').
 * Strictly guards against missing/null settings.selectedUnits.
 */
export function resolveBridgeScope({ settings, qualifyingBook, grade, gradeBandOverride } = {}) {
  const units = Array.isArray(settings?.selectedUnits) ? settings.selectedUnits : [];
  const bookRaw = String(settings?.selectedBook ?? settings?.book ?? qualifyingBook ?? '').trim();
  const bookLower = bookRaw.toLowerCase();
  const rawGradeStr = String(settings?.alphaGrade ?? grade ?? '').replace(/^0+/, '');
  const parsedGrade = Number(rawGradeStr) || 0;
  // Guest (99) and Teacher (98) must NOT be treated as grade >= 5!
  const gradeNum = (parsedGrade >= 1 && parsedGrade <= 6) ? parsedGrade : 0;

  const isExplicitHigherBand =
    gradeBandOverride === 'mid' ||
    gradeBandOverride === 'middle' ||
    gradeBandOverride === 'high' ||
    gradeBandOverride === 'upper';

  const isAlphabetMode =
    !isExplicitHigherBand &&
    (bookLower === 'abc' ||
      units.includes('abc') ||
      Boolean(settings?.alphaMode) ||
      (units.length === 0 && (gradeNum === 1 || gradeNum === 2)));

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
  // - middle (3-4 年級 / Book 3-4): 選單字 + 辨拼錯字 (7:3)
  // - upper (5-6 年級 / Book 5-8): 選單字 + 辨拼錯字 + 句子填空 (5:3:2)
  let gradeBand = 'lower';
  if (gradeBandOverride === 'low' || gradeBandOverride === 'lower') {
    gradeBand = 'lower';
  } else if (gradeBandOverride === 'mid' || gradeBandOverride === 'middle') {
    gradeBand = 'middle';
  } else if (gradeBandOverride === 'high' || gradeBandOverride === 'upper') {
    gradeBand = 'upper';
  } else {
    const bookNum = Number(bookRaw) || 0;
    if (isAlphabetMode || gradeNum === 1 || gradeNum === 2 || (bookNum >= 1 && bookNum <= 2 && gradeNum === 0)) {
      gradeBand = 'lower';
    } else if (gradeNum >= 5 || bookNum >= 5) {
      gradeBand = 'upper';
    } else if (gradeNum >= 3 || (bookNum >= 3 && bookNum <= 4)) {
      gradeBand = 'middle';
    }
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

function normalizeVocabPool(words = [], units = [], bookRaw = '', gradeBand = 'lower') {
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

  // When no explicit book/units are selected, scope default pool to the target gradeBand
  const bandBooks = gradeBand === 'upper'
    ? new Set(['5', '6', '7', '8'])
    : gradeBand === 'middle'
    ? new Set(['1', '2', '3', '4'])
    : new Set(['1', '2']);
  const bandFiltered = allClean.filter((w) => bandBooks.has(w.book));
  if (bandFiltered.length >= 4) {
    return { activePool: bandFiltered, distractorPool: allClean.length >= 4 ? allClean : bandFiltered, allEnSet: seenEn };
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
  return ALL_SENTENCES.filter((s) => Number(s.book) >= 5);
}

function normalizeClozeMcqPool(units = [], bookRaw = '') {
  const unitLabels = new Set();
  if (Array.isArray(units)) {
    for (const u of units) {
      const parts = String(u).split('-');
      if (parts.length === 2) {
        const l = parts[1];
        if (l === '0' || l.toLowerCase() === 'starter') unitLabels.add(`${parts[0]}:Starter`);
        else unitLabels.add(`${parts[0]}:Unit ${l}`);
      }
    }
  }

  const cleanMcqs = HERE_WE_GO_MCQ_BANK.filter(
    (q) =>
      q.isCanonical &&
      ['V-MEAN', 'G-MC', 'G-CTX'].includes(q.taskType) &&
      typeof q.question === 'string' &&
      q.question.includes('______') &&
      q.question.length <= 75 &&
      Array.isArray(q.options) &&
      q.options.length >= 4 &&
      !String(q.options[0]).includes('✕')
  );

  if (unitLabels.size > 0) {
    const byUnit = cleanMcqs.filter((q) => unitLabels.has(`${q.book}:${q.unit}`));
    if (byUnit.length >= 3) return byUnit;
  }

  const bookNum = Number(bookRaw) || 0;
  if (bookNum >= 1 && bookNum <= 8) {
    const byBook = cleanMcqs.filter((q) => Number(q.book) === bookNum);
    if (byBook.length >= 3) return byBook;
  }

  const upperDefault = cleanMcqs.filter((q) => Number(q.book) >= 5);
  return upperDefault.length > 0 ? upperDefault : cleanMcqs;
}

/**
 * Generate phonetically & orthographically plausible student misspellings
 * that never collide with real words.
 */
function generateMisspellings(word, realWordSet, count = 3) {
  const w = word.trim();
  if (!/^[a-zA-Z]{3,16}$/.test(w)) return [];

  const candidates = [];
  const push = (s) => {
    if (
      s &&
      s.toLowerCase() !== w.toLowerCase() &&
      !realWordSet.has(s.toLowerCase()) &&
      !candidates.includes(s)
    ) {
      candidates.push(s);
    }
  };

  const patterns = [
    [/le$/i, 'el'],
    [/el$/i, 'le'],
    [/il$/i, 'el'],
    [/il$/i, 'le'],
    [/er$/i, 'ar'],
    [/or$/i, 'er'],
    [/ar$/i, 'er'],
    [/ea/i, 'ee'],
    [/ee/i, 'ea'],
    [/ai/i, 'ay'],
    [/ay/i, 'ai'],
    [/ou/i, 'ow'],
    [/oo/i, 'u'],
    [/tion$/i, 'sion'],
    [/ck/i, 'k'],
    [/ph/i, 'f'],
    [/c(?=[ei])/i, 's'],
  ];
  for (const [re, rep] of patterns) {
    if (re.test(w)) push(w.replace(re, rep));
  }

  const vowelSwaps = {
    a: ['e', 'u'],
    e: ['a', 'i'],
    i: ['e', 'a'],
    o: ['u', 'a'],
    u: ['o', 'a'],
  };
  for (let i = 1; i < w.length; i++) {
    const ch = w[i].toLowerCase();
    if (vowelSwaps[ch]) {
      for (const rep of vowelSwaps[ch]) {
        push(w.slice(0, i) + rep + w.slice(i + 1));
      }
    }
  }

  for (let i = 1; i < w.length - 1; i++) {
    if (w[i].toLowerCase() === w[i + 1].toLowerCase()) {
      push(w.slice(0, i) + w.slice(i + 1));
    } else if (!'aeiou'.includes(w[i].toLowerCase()) && /[a-z]/i.test(w[i])) {
      push(w.slice(0, i) + w[i] + w.slice(i));
    }
  }

  if (w.endsWith('e') && w.length >= 4) {
    push(w.slice(0, -1));
  } else if (!w.endsWith('e') && w.length >= 4) {
    push(`${w}e`);
  }

  return candidates.slice(0, count);
}

function buildAlphabetQuestion(scope, rng, idPrefix) {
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
    id: `${idPrefix}-abc-${target}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'choose',
    badgeZh: '選字母',
    badgeEn: 'Letter Pick',
    promptZh: '聽音選出正確字母',
    promptEn: 'Listen and pick the letter',
    hintText: target === target.toLowerCase() ? '小寫字母 (lowercase)' : '大寫字母 (uppercase)',
    ttsText: target.toLowerCase(),
    options,
    correctAnswerLabel: target,
    vocabWord: { en: target, zh: `字母 ${target}` },
  };
}

function buildLowerListenQuestion(target, distractorPool, rng, idPrefix) {
  const distractors = SHUFFLE(
    distractorPool.filter((w) => w.en.toLowerCase() !== target.en.toLowerCase() && w.zh !== target.zh)
  ).slice(0, 3);

  const pickMeaning = rng.next() < 0.7;
  if (pickMeaning) {
    const options = SHUFFLE([
      { id: 'opt-c', label: target.zh, isCorrect: true },
      ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d.zh, isCorrect: false })),
    ]);
    return {
      id: `${idPrefix}-lzh-${target.id}-${Math.floor(rng.next() * 1e6)}`,
      qType: 'choose',
      badgeZh: '聽音選意思',
      badgeEn: 'Listen & Pick Meaning',
      promptZh: '🔊 聽發音，選出正確的意思',
      promptEn: '🔊 Listen and pick the meaning',
      hintText: `🔊 ${target.en}`,
      ttsText: target.en,
      options,
      correctAnswerLabel: target.zh,
      vocabWord: { en: target.en, zh: target.zh },
    };
  }

  const options = SHUFFLE([
    { id: 'opt-c', label: target.en, isCorrect: true },
    ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d.en, isCorrect: false })),
  ]);
  return {
    id: `${idPrefix}-len-${target.id}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'choose',
    badgeZh: '聽音選字',
    badgeEn: 'Listen & Pick Word',
    promptZh: `🔊 聽發音，選出聽到的英文單字`,
    promptEn: `🔊 Listen and pick the word`,
    hintText: `意思：${target.zh}`,
    ttsText: target.en,
    options,
    correctAnswerLabel: target.en,
    vocabWord: { en: target.en, zh: target.zh },
  };
}

function buildChooseQuestion(target, distractorPool, rng, idPrefix) {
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
      id: `${idPrefix}-ch-${target.id}-${Math.floor(rng.next() * 1e6)}`,
      qType: 'choose',
      badgeZh: '選單字',
      badgeEn: 'Word Choice',
      promptZh: `「${target.zh}」的英文是？`,
      promptEn: `Which word means "${target.zh}"?`,
      hintText: '🔊 點擊聽發音',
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
    id: `${idPrefix}-chzh-${target.id}-${Math.floor(rng.next() * 1e6)}`,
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

function buildSpellCheckQuestion(pool, allEnSet, rng, idPrefix, usedWordKeys) {
  // Require 4–14 letters so 3-letter words like "are" don't yield awkward typos like "ara"
  const allSpellable = pool.filter((w) => /^[a-zA-Z]{4,14}$/.test(w.en));
  if (allSpellable.length < 4) return null;
  const freshSpellable = usedWordKeys
    ? allSpellable.filter((w) => !usedWordKeys.has(w.en.toLowerCase()))
    : allSpellable;
  const spellable = freshSpellable.length > 0 ? freshSpellable : allSpellable;

  const findMisspelledMode = rng.next() < 0.35;
  if (findMisspelledMode) {
    const targetPool = SHUFFLE(spellable);
    const badTarget = targetPool[0];
    const otherRealWords = SHUFFLE(
      allSpellable.filter((w) => w.en.toLowerCase() !== badTarget.en.toLowerCase())
    ).slice(0, 3);
    if (otherRealWords.length < 3) return null;
    const misspellings = generateMisspellings(badTarget.en, allEnSet, 1);
    if (misspellings.length === 0) return null;

    if (usedWordKeys) usedWordKeys.add(badTarget.en.toLowerCase());
    const typo = misspellings[0];
    const options = SHUFFLE([
      { id: 'opt-c', label: typo, isCorrect: true },
      ...otherRealWords.map((w, i) => ({ id: `opt-d-${i}`, label: w.en, isCorrect: false })),
    ]);

    return {
      id: `${idPrefix}-sp-bad-${badTarget.id}-${Math.floor(rng.next() * 1e6)}`,
      qType: 'spellCheck',
      badgeZh: '辨錯字',
      badgeEn: 'Spot Typo',
      promptZh: '找出拼錯的單字！',
      promptEn: 'Find the misspelled word!',
      hintText: `正解拼法：${badTarget.en}（${badTarget.zh}）`,
      ttsText: badTarget.en,
      options,
      correctAnswerLabel: `${typo} → ${badTarget.en}`,
      vocabWord: { en: badTarget.en, zh: badTarget.zh },
    };
  }

  const target = rng.pick(spellable);
  const misspellings = generateMisspellings(target.en, allEnSet, 3);
  if (misspellings.length < 3) return null;
  if (usedWordKeys) usedWordKeys.add(target.en.toLowerCase());

  const options = SHUFFLE([
    { id: 'opt-c', label: target.en, isCorrect: true },
    ...misspellings.map((m, i) => ({ id: `opt-d-${i}`, label: m, isCorrect: false })),
  ]);

  return {
    id: `${idPrefix}-sp-ok-${target.id}-${Math.floor(rng.next() * 1e6)}`,
    qType: 'spellCheck',
    badgeZh: '看中文選拼字',
    badgeEn: 'Spelling Check',
    promptZh: `選出「${target.zh}」的正確拼法`,
    promptEn: `Pick the correct spelling for "${target.zh}"`,
    hintText: '🔊 聽音辨拼寫',
    ttsText: target.en,
    options,
    correctAnswerLabel: target.en,
    vocabWord: { en: target.en, zh: target.zh },
  };
}

function buildClozeQuestion(clozeMcqPool, sentencePool, rng, idPrefix, usedClozeIds) {
  if (clozeMcqPool && clozeMcqPool.length > 0) {
    const unusedMcqs = usedClozeIds
      ? clozeMcqPool.filter((q) => !usedClozeIds.has(q.id))
      : clozeMcqPool;
    const pickPool = unusedMcqs.length > 0 ? unusedMcqs : clozeMcqPool;
    if (unusedMcqs.length === 0 && usedClozeIds) usedClozeIds.clear();
    const q = rng.pick(pickPool);
    if (usedClozeIds) usedClozeIds.add(q.id);
    const correctAns = q.options[0];
    const cleanDistractors = SHUFFLE(
      q.options.slice(1).filter((o) => !String(o).includes('✕'))
    );
    const fallbackDistractors = q.options.slice(1).filter((o) => String(o).includes('✕'));
    const chosenDistractors = [...cleanDistractors, ...fallbackDistractors].slice(0, 3);
    if (chosenDistractors.length === 3) {
      const options = SHUFFLE([
        { id: 'opt-c', label: correctAns, isCorrect: true },
        ...chosenDistractors.map((d, i) => ({ id: `opt-d-${i}`, label: d, isCorrect: false })),
      ]);
      const fullSentence = q.question.replace('______', correctAns).replace(/^A:\s*|B:\s*/g, '');
      return {
        id: `${idPrefix}-cloze-${q.id}-${Math.floor(rng.next() * 1e6)}`,
        qType: 'cloze',
        badgeZh: '句子填空',
        badgeEn: 'Fill Blank',
        promptZh: q.question,
        promptEn: q.question,
        hintText: q.explanation ? q.explanation.slice(0, 48) : '',
        ttsText: fullSentence,
        options,
        correctAnswerLabel: `${correctAns}`,
        vocabWord: { en: fullSentence, zh: q.explanation || correctAns },
      };
    }
  }

  if (!sentencePool || sentencePool.length === 0) return null;
  const sent = rng.pick(sentencePool);
  const distractors = (sent.distractors || []).slice(0, 3);
  if (distractors.length < 2) return null;
  const wordTokens = (sent.tokens || []).filter((tok) => /^[a-zA-Z]{2,}$/.test(tok));
  if (wordTokens.length === 0) return null;

  const answerToken = wordTokens[0];
  const blanked = sent.en.replace(new RegExp(`\\b${answerToken}\\b`), '______');
  if (blanked === sent.en) return null;

  const options = SHUFFLE([
    { id: 'opt-c', label: answerToken, isCorrect: true },
    ...distractors.map((d, i) => ({ id: `opt-d-${i}`, label: d, isCorrect: false })),
  ]);

  return {
    id: `${idPrefix}-cloze-${sent.id}-${Math.floor(rng.next() * 1e6)}`,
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
 * Create a Bridge v1.0 question generator with 10-question bag shuffle:
 * - lower: 100% 選單字 (choose)
 * - middle: 70% 選單字 (choose) + 30% 辨拼錯字 (spellCheck)
 * - upper: 50% 選單字 (choose) + 30% 辨拼錯字 (spellCheck) + 20% 句子填空 (cloze)
 */
export function createBridgeQuestionGenerator({
  words,
  settings,
  qualifyingBook,
  grade,
  gradeBandOverride,
  rng,
  idPrefix = 'cw',
}) {
  const scope = resolveBridgeScope({ settings, qualifyingBook, grade, gradeBandOverride });
  const { activePool, distractorPool, allEnSet } = normalizeVocabPool(words, scope.units, scope.bookRaw, scope.gradeBand);
  const sentencePool = normalizeSentencePool(scope.units, scope.bookRaw);
  const clozeMcqPool = normalizeClozeMcqPool(scope.units, scope.bookRaw);
  let lastWordKey = '';
  const usedWordKeys = new Set();
  const usedClozeIds = new Set();
  let typeBag = [];

  const pickUnusedTarget = () => {
    const unused = activePool.filter((w) => !usedWordKeys.has(w.en.toLowerCase()));
    if (unused.length > 0) {
      const picked = rng.pick(unused);
      usedWordKeys.add(picked.en.toLowerCase());
      lastWordKey = picked.en;
      return picked;
    }
    usedWordKeys.clear();
    const candidates = activePool.filter((w) => w.en !== lastWordKey);
    const picked = rng.pick(candidates.length > 0 ? candidates : activePool);
    usedWordKeys.add(picked.en.toLowerCase());
    lastWordKey = picked.en;
    return picked;
  };

  const refillBag = () => {
    if (scope.gradeBand === 'middle') {
      typeBag = SHUFFLE([
        'choose', 'choose', 'choose', 'choose', 'choose', 'choose', 'choose',
        'spellCheck', 'spellCheck', 'spellCheck',
      ]);
    } else if (scope.gradeBand === 'upper') {
      typeBag = SHUFFLE([
        'choose', 'choose', 'choose', 'choose', 'choose',
        'spellCheck', 'spellCheck', 'spellCheck',
        'cloze', 'cloze',
      ]);
    } else {
      typeBag = ['choose', 'choose', 'choose', 'choose', 'choose', 'choose', 'choose', 'choose', 'choose', 'choose'];
    }
  };

  return {
    scope,
    nextQuestion() {
      if (scope.isAlphabetMode) {
        return buildAlphabetQuestion(scope, rng, idPrefix);
      }

      if (scope.gradeBand === 'lower') {
        const target = pickUnusedTarget();
        return buildLowerListenQuestion(target, distractorPool, rng, idPrefix);
      }

      if (typeBag.length === 0) refillBag();
      const desiredType = typeBag.pop();

      if (desiredType === 'cloze') {
        const q = buildClozeQuestion(clozeMcqPool, sentencePool, rng, idPrefix, usedClozeIds);
        if (q) return q;
      }

      if (desiredType === 'spellCheck') {
        const q = buildSpellCheckQuestion(activePool, allEnSet, rng, idPrefix, usedWordKeys);
        if (q) return q;
      }

      const target = pickUnusedTarget();
      return buildChooseQuestion(target, distractorPool, rng, idPrefix);
    },
  };
}

/**
 * Convert generated question objects to WutaiVocab Bridge v1.0 schema
 * (string[] options + integer answerIndex).
 */
export function buildBridgeQuestions({
  words,
  settings,
  qualifyingBook,
  grade,
  gradeBandOverride,
  rng,
  count = 50,
  idPrefix = 'cw',
}) {
  const gen = createBridgeQuestionGenerator({
    words,
    settings,
    qualifyingBook,
    grade,
    gradeBandOverride,
    rng,
    idPrefix,
  });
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
