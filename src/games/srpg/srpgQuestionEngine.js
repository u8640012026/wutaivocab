import { FALLBACK_WORDS } from '../../services/supabase.js';
import {
  UPPERCASE_ALPHABET,
  LOWERCASE_ALPHABET,
  CONFUSABLE_PAIRS,
  SHUFFLE
} from '../../services/alphabetEngine.js';

/**
 * Resolve SRPG question scope from Lobby settings or student grade.
 * Strictly guards against missing/null settings.selectedUnits.
 */
export function resolveSrpgQuizScope({ settings, qualifyingBook, grade } = {}) {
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

  return {
    isAlphabetMode,
    alphaGrade,
    alphaMode,
    units,
    bookRaw
  };
}

export function buildSrpgQuestionPool(words = [], scope = {}) {
  if (scope.isAlphabetMode) {
    let letters = UPPERCASE_ALPHABET;
    if (scope.alphaMode === 'lower') letters = LOWERCASE_ALPHABET;
    else if (scope.alphaMode === 'mixed') letters = [...UPPERCASE_ALPHABET, ...LOWERCASE_ALPHABET];

    return letters.map((ch) => ({
      id: `alpha-${ch}`,
      isAlpha: true,
      en: ch,
      zh: `字母 ${ch}`,
      ttsText: ch.toLowerCase()
    }));
  }

  const source = Array.isArray(words) && words.length > 0 ? words : FALLBACK_WORDS;
  const seenEn = new Set();
  const cleanAll = [];

  for (const row of source) {
    const en = String(row?.en || row?.word || '').trim();
    const zh = String(row?.zh || row?.meaning || row?.wordZh || '').trim();
    if (!en || !zh) continue;
    const key = en.toLowerCase();
    if (seenEn.has(key)) continue;
    seenEn.add(key);
    cleanAll.push({
      id: row?.id || `${row?.book || '1'}-${row?.lesson || '1'}-${key}`,
      isAlpha: false,
      book: String(row?.book ?? '1').trim(),
      lesson: String(row?.lesson ?? '1').trim(),
      en,
      zh,
      ttsText: en
    });
  }

  const units = Array.isArray(scope.units) ? scope.units : [];
  if (units.length > 0) {
    const unitSet = new Set(units);
    const filtered = cleanAll.filter((w) => unitSet.has(`${w.book}-${w.lesson}`));
    if (filtered.length >= 3) {
      return { activePool: filtered, distractorPool: cleanAll.length >= 3 ? cleanAll : filtered };
    }
  }

  if (scope.bookRaw && scope.bookRaw !== 'all' && scope.bookRaw !== 'abc') {
    const bookFiltered = cleanAll.filter((w) => w.book === scope.bookRaw);
    if (bookFiltered.length >= 3) {
      return { activePool: bookFiltered, distractorPool: cleanAll.length >= 3 ? cleanAll : bookFiltered };
    }
  }

  return { activePool: cleanAll, distractorPool: cleanAll };
}

/**
 * Build a 3-choice English quiz question (options.length === 3) with TTS text.
 */
export function buildSrpgQuestion(poolData, usedIds = new Set()) {
  if (Array.isArray(poolData)) {
    // Alphabet 3-choice question
    const unused = poolData.filter((item) => !usedIds.has(item.id));
    const candidates = unused.length > 0 ? unused : poolData;
    const target = candidates[Math.floor(Math.random() * candidates.length)];

    const confusable = CONFUSABLE_PAIRS[target.en] || [];
    const distractors = [];
    for (const c of SHUFFLE(confusable)) {
      const match = poolData.find((p) => p.en === c);
      if (match && match.en !== target.en && !distractors.some((d) => d.en === match.en)) {
        distractors.push(match);
      }
      if (distractors.length >= 2) break;
    }

    const others = SHUFFLE(poolData.filter((p) => p.en !== target.en));
    for (const o of others) {
      if (distractors.length >= 2) break;
      if (!distractors.some((d) => d.en === o.en)) {
        distractors.push(o);
      }
    }

    const options = SHUFFLE([target, ...distractors.slice(0, 2)]).map((item) => ({
      id: item.id,
      label: item.en,
      subLabel: '',
      isCorrect: item.id === target.id
    }));

    return {
      wordId: target.id,
      isAlpha: true,
      promptZh: '聽發音，選出正確的字母：',
      promptEn: 'Listen & pick the matching letter:',
      clueText: '',
      ttsText: target.ttsText,
      correctLabel: target.en,
      correctZh: target.zh,
      options,
      answerIndex: options.findIndex((o) => o.isCorrect),
      wordMeta: target
    };
  }

  const activePool = poolData?.activePool || [];
  const distractorPool = poolData?.distractorPool || activePool;
  const unused = activePool.filter((w) => !usedIds.has(w.id));
  const candidates = unused.length > 0 ? unused : activePool;
  const target = candidates[Math.floor(Math.random() * candidates.length)];

  // Alternate between En->Zh and Listening/Zh->En styles
  const askEnOption = Math.random() < 0.55;
  const distractors = [];
  const shuffledPool = SHUFFLE(distractorPool);

  for (const w of shuffledPool) {
    if (distractors.length >= 2) break;
    if (w.id === target.id) continue;
    if (w.en.toLowerCase() === target.en.toLowerCase()) continue;
    if (w.zh.trim() === target.zh.trim()) continue;
    if (distractors.some((d) => d.zh.trim() === w.zh.trim())) continue;
    distractors.push(w);
  }

  const options = SHUFFLE([target, ...distractors]).map((item) => ({
    id: item.id,
    label: askEnOption ? item.en : item.zh,
    subLabel: '',
    isCorrect: item.id === target.id
  }));

  return {
    wordId: target.id,
    isAlpha: false,
    promptZh: askEnOption ? `「${target.zh}」的英文是？` : `「${target.en}」的中文意思？`,
    promptEn: askEnOption ? `Which word means "${target.zh}"?` : `What does "${target.en}" mean?`,
    clueText: askEnOption ? target.zh : target.en,
    ttsText: target.en,
    correctLabel: askEnOption ? target.en : target.zh,
    correctZh: target.zh,
    correctEn: target.en,
    options,
    answerIndex: options.findIndex((o) => o.isCorrect),
    wordMeta: target
  };
}
