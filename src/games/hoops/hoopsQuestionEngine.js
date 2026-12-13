import { FALLBACK_WORDS } from '../../services/supabase';
import {
  UPPERCASE_ALPHABET,
  LOWERCASE_ALPHABET,
  CONFUSABLE_PAIRS,
  SHUFFLE,
} from '../../services/alphabetEngine';

/**
 * Determine Hoop Master question scope from Lobby settings, qualifyingBook, and student grade.
 * Strictly guards against missing/null selectedUnits.
 */
export function resolveHoopsScope({ settings, qualifyingBook, grade } = {}) {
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
    bookRaw,
  };
}

function normalizeVocabPool(words = [], units = [], bookRaw = '') {
  const source = Array.isArray(words) && words.length > 0 ? words : FALLBACK_WORDS;

  const clean = (rows) => {
    const seenEn = new Set();
    const out = [];
    for (const row of rows) {
      const en = String(row?.en || row?.word || '').trim();
      const zh = String(row?.zh || row?.meaning || row?.wordZh || '').trim();
      if (!en || !zh) continue;
      const key = en.toLowerCase();
      if (seenEn.has(key)) continue;
      seenEn.add(key);
      out.push({
        id: row?.id || `${row?.book || '1'}-${row?.lesson || '1'}-${key}`,
        book: String(row?.book ?? '1').trim(),
        lesson: String(row?.lesson ?? '1').trim(),
        en,
        zh,
      });
    }
    return out;
  };

  const allClean = clean(source);

  if (Array.isArray(units) && units.length > 0) {
    const unitSet = new Set(units);
    const unitFiltered = allClean.filter((w) => unitSet.has(`${w.book}-${w.lesson}`));
    if (unitFiltered.length >= 4) {
      return { activePool: unitFiltered, distractorPool: allClean.length >= 4 ? allClean : unitFiltered };
    }
  }

  if (bookRaw && bookRaw !== 'all' && bookRaw !== 'abc') {
    const bookFiltered = allClean.filter((w) => w.book === bookRaw);
    if (bookFiltered.length >= 4) {
      return { activePool: bookFiltered, distractorPool: allClean.length >= 4 ? allClean : bookFiltered };
    }
  }

  if (allClean.length >= 4) {
    return { activePool: allClean, distractorPool: allClean };
  }

  const fbClean = clean(FALLBACK_WORDS);
  return { activePool: fbClean, distractorPool: fbClean };
}

function pickLetterDistractors(correctChar, isLower, count = 2) {
  const alphabet = isLower ? LOWERCASE_ALPHABET : UPPERCASE_ALPHABET;
  const upperTarget = correctChar.toUpperCase();
  const distractors = [];

  // Include a visually confusable letter when applicable
  const confusable = CONFUSABLE_PAIRS.find((p) => p.u === upperTarget);
  if (confusable) {
    const cand = isLower ? confusable.l : confusable.l.toUpperCase();
    if (cand !== correctChar && !distractors.includes(cand)) {
      distractors.push(cand);
    }
  }

  const others = SHUFFLE(alphabet.filter((c) => c !== correctChar && !distractors.includes(c)));
  while (distractors.length < count && others.length > 0) {
    distractors.push(others.pop());
  }
  return distractors;
}

function buildAlphabetQuestion({ alphaGrade, alphaMode, questionIndex = 0, lastKey = null }) {
  // Choose uniform case per question (mixed alternates upper/lower cleanly)
  const useLower =
    alphaMode === 'lower'
      ? true
      : alphaMode === 'upper'
      ? false
      : questionIndex % 2 === 1;

  // Grade 1: 3 hoops, alternate g1-listen and g1-seq
  // Grade 2: 3 hoops, cycle g2-case, g2-listen, g2-seq
  let kind = 'g1-listen';
  if (alphaGrade === 1) {
    kind = questionIndex % 2 === 0 ? 'g1-listen' : 'g1-seq';
  } else {
    const mod = questionIndex % 3;
    kind = mod === 0 ? 'g2-case' : mod === 1 ? 'g2-listen' : 'g2-seq';
  }

  if (kind === 'g1-listen' || kind === 'g2-listen') {
    const candidates = UPPERCASE_ALPHABET.filter((u) => `listen-${u}` !== lastKey);
    const targetUpper = candidates[Math.floor(Math.random() * candidates.length)] || 'A';
    const answerChar = useLower ? targetUpper.toLowerCase() : targetUpper;
    const distractors = pickLetterDistractors(answerChar, useLower, 2);
    const options = SHUFFLE([
      { id: `opt-ans-${answerChar}`, label: answerChar, isCorrect: true },
      ...distractors.map((d, idx) => ({ id: `opt-dist-${idx}-${d}`, label: d, isCorrect: false })),
    ]);

    return {
      id: `hoops-${kind}-${questionIndex}-${Date.now()}`,
      key: `listen-${targetUpper}`,
      kind,
      hoopCount: 3,
      promptMain: '🎧 LISTEN',
      promptSubZh: '聽發音，投進正確字母籃框！',
      promptSubEn: 'Listen and shoot the matching letter!',
      audioText: targetUpper,
      autoSpeak: true,
      options,
      answerLabel: answerChar,
      wordEn: answerChar,
      wordZh: `字母 ${targetUpper}`,
    };
  }

  if (kind === 'g1-seq' || kind === 'g2-seq') {
    const alphabet = useLower ? LOWERCASE_ALPHABET : UPPERCASE_ALPHABET;
    const startCandidates = Array.from({ length: 24 }, (_, i) => i).filter(
      (i) => `seq-${i}` !== lastKey
    );
    const startIdx = startCandidates[Math.floor(Math.random() * startCandidates.length)] ?? 0;
    const seq = alphabet.slice(startIdx, startIdx + 3);
    // Dig slot 2 most often for intuitive A B [ ? ] rhythm, or slot 1 [ ? ]
    const blankIdx = questionIndex % 4 === 3 ? 1 : 2;
    const answerChar = seq[blankIdx];
    const promptMain = seq.map((ch, idx) => (idx === blankIdx ? '[ ? ]' : ch)).join('  ');

    const distractors = pickLetterDistractors(answerChar, useLower, 2);
    const options = SHUFFLE([
      { id: `opt-ans-${answerChar}`, label: answerChar, isCorrect: true },
      ...distractors.map((d, idx) => ({ id: `opt-dist-${idx}-${d}`, label: d, isCorrect: false })),
    ]);

    return {
      id: `hoops-${kind}-${questionIndex}-${Date.now()}`,
      key: `seq-${startIdx}`,
      kind,
      hoopCount: 3,
      promptMain,
      promptSubZh: '依字母順序，投進缺漏的字母！',
      promptSubEn: 'Shoot the missing letter in order!',
      audioText: answerChar.toUpperCase(),
      autoSpeak: false,
      options,
      answerLabel: answerChar,
      wordEn: answerChar,
      wordZh: `順序填空 ${promptMain}`,
    };
  }

  // Grade 2: g2-case (Uppercase <-> Lowercase matching, 3 hoops)
  const candidates = UPPERCASE_ALPHABET.filter((u) => `case-${u}` !== lastKey);
  const targetUpper = candidates[Math.floor(Math.random() * candidates.length)] || 'B';
  const showUpper =
    alphaMode === 'upper'
      ? false
      : alphaMode === 'lower'
      ? true
      : questionIndex % 2 === 0;
  const shownChar = showUpper ? targetUpper : targetUpper.toLowerCase();
  const answerChar = showUpper ? targetUpper.toLowerCase() : targetUpper;
  const answerIsLower = showUpper;
  const distractors = pickLetterDistractors(answerChar, answerIsLower, 2);
  const options = SHUFFLE([
    { id: `opt-ans-${answerChar}`, label: answerChar, isCorrect: true },
    ...distractors.map((d, idx) => ({ id: `opt-dist-${idx}-${d}`, label: d, isCorrect: false })),
  ]);

  return {
    id: `hoops-g2-case-${questionIndex}-${Date.now()}`,
    key: `case-${targetUpper}`,
    kind: 'g2-case',
    hoopCount: 3,
    promptMain: shownChar,
    promptSubZh: showUpper ? '投出對應的小寫字母！' : '投出對應的大寫字母！',
    promptSubEn: showUpper ? 'Shoot the matching lowercase!' : 'Shoot the matching uppercase!',
    audioText: targetUpper,
    autoSpeak: false,
    options,
    answerLabel: answerChar,
    wordEn: `${targetUpper}/${targetUpper.toLowerCase()}`,
    wordZh: showUpper ? `小寫 ${answerChar}` : `大寫 ${answerChar}`,
  };
}

/**
 * Build a basketball arcade question aligned to WutaiVocab grade curriculum rules.
 * Grades 1-2 -> 3 hoops (alphabet listen / sequence / case match)
 * Grades 3-6 -> 4 hoops (Chinese meaning + English pronunciation -> English backboard)
 */
export function buildHoopsQuestion({
  words = [],
  settings,
  qualifyingBook,
  grade,
  questionIndex = 0,
  lastKey = null,
} = {}) {
  const scope = resolveHoopsScope({ settings, qualifyingBook, grade });

  if (scope.isAlphabetMode) {
    return buildAlphabetQuestion({
      alphaGrade: scope.alphaGrade,
      alphaMode: scope.alphaMode,
      questionIndex,
      lastKey,
    });
  }

  const { activePool, distractorPool } = normalizeVocabPool(words, scope.units, scope.bookRaw);
  const candidates = activePool.length > 1 && lastKey
    ? activePool.filter((w) => w.en.toLowerCase() !== lastKey)
    : activePool;
  const safeCandidates = candidates.length > 0 ? candidates : activePool;
  const target = safeCandidates[Math.floor(Math.random() * safeCandidates.length)];

  const usedEn = new Set([target.en.toLowerCase()]);
  const usedZh = new Set([target.zh.trim()]);
  const distractors = [];

  const sources = [...SHUFFLE(activePool), ...SHUFFLE(distractorPool), ...SHUFFLE(FALLBACK_WORDS)];
  for (const item of sources) {
    if (distractors.length >= 3) break;
    const en = String(item?.en || '').trim();
    const zh = String(item?.zh || '').trim();
    if (!en || !zh) continue;
    const enKey = en.toLowerCase();
    if (usedEn.has(enKey) || usedZh.has(zh)) continue;
    usedEn.add(enKey);
    usedZh.add(zh);
    distractors.push(en);
  }

  const options = SHUFFLE([
    { id: `opt-ans-${target.en}`, label: target.en, isCorrect: true },
    ...distractors.map((label, idx) => ({ id: `opt-dist-${idx}-${label}`, label, isCorrect: false })),
  ]);

  return {
    id: `hoops-vocab-${questionIndex}-${Date.now()}`,
    key: target.en.toLowerCase(),
    kind: 'vocab-4',
    hoopCount: 4,
    promptMain: target.zh,
    promptSubZh: '看中文 / 聽發音，投中英文籃框！',
    promptSubEn: 'Read or listen, shoot the English word!',
    audioText: target.en,
    autoSpeak: true,
    options,
    answerLabel: target.en,
    wordEn: target.en,
    wordZh: target.zh,
  };
}
