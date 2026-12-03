import { FALLBACK_WORDS } from '../../services/supabase';

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Normalize raw vocab rows from Supabase / FALLBACK_WORDS into { id, book, lesson, en, zh }
 */
export function normalizeArenaWords(rawWords = []) {
  const source = Array.isArray(rawWords) && rawWords.length > 0 ? rawWords : FALLBACK_WORDS;
  const seen = new Set();
  const list = [];

  for (const row of source) {
    const en = String(row?.en || row?.word || '').trim();
    const zh = String(row?.zh || row?.meaning || row?.wordZh || '').trim();
    if (!en || !zh) continue;
    const book = String(row?.book ?? '1').trim();
    const lesson = String(row?.lesson ?? '1').trim();
    const key = `${en.toLowerCase()}::${zh}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({
      id: row?.id || `${book}-${lesson}-${en}`,
      book,
      lesson,
      unitKey: `${book}-${lesson}`,
      en,
      zh,
    });
  }

  if (list.length >= 8) return list;

  // Ensure minimum pool from FALLBACK_WORDS
  for (const fb of FALLBACK_WORDS) {
    const en = String(fb.en || '').trim();
    const zh = String(fb.zh || '').trim();
    const key = `${en.toLowerCase()}::${zh}`;
    if (en && zh && !seen.has(key)) {
      seen.add(key);
      list.push({
        id: fb.id,
        book: String(fb.book),
        lesson: String(fb.lesson),
        unitKey: `${fb.book}-${fb.lesson}`,
        en,
        zh,
      });
    }
  }
  return list;
}

/**
 * Summarize available books (1..8 + teacher/custom) and units from normalized pool
 */
export function extractBookCatalog(normalizedWords = []) {
  const booksMap = new Map();
  for (const w of normalizedWords) {
    const b = w.book || '1';
    if (!booksMap.has(b)) {
      booksMap.set(b, { book: b, units: new Set(), count: 0 });
    }
    const entry = booksMap.get(b);
    entry.units.add(w.lesson || '1');
    entry.count += 1;
  }

  return Array.from(booksMap.values())
    .map((b) => ({
      book: b.book,
      count: b.count,
      units: Array.from(b.units).sort((a, c) => {
        const na = Number(a);
        const nc = Number(c);
        if (!Number.isNaN(na) && !Number.isNaN(nc)) return na - nc;
        return String(a).localeCompare(String(c));
      }),
    }))
    .sort((a, b) => {
      const na = Number(a.book);
      const nb = Number(b.book);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return String(a.book).localeCompare(String(b.book));
    });
}

export function buildAlphabetArenaPool(alphaMode = 'upper') {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return letters.map((upper) => {
    const lower = upper.toLowerCase();
    if (alphaMode === 'lower') {
      return {
        id: `abc-${upper}`,
        book: 'abc',
        lesson: '1',
        unitKey: 'abc',
        en: lower,
        zh: `小寫字母 ${lower}（對應 ${upper}）`,
        isAlphabet: true,
      };
    }
    if (alphaMode === 'mixed') {
      return {
        id: `abc-${upper}`,
        book: 'abc',
        lesson: '1',
        unitKey: 'abc',
        en: `${upper}${lower}`,
        zh: `字母 ${upper} / ${lower}`,
        isAlphabet: true,
      };
    }
    return {
      id: `abc-${upper}`,
      book: 'abc',
      lesson: '1',
      unitKey: 'abc',
      en: upper,
      zh: `大寫字母 ${upper}（對應 ${lower}）`,
      isAlphabet: true,
    };
  });
}

/**
 * Filter pool by selectedBook ('all' or book id) and selectedUnits (array of 'book-lesson')
 */
export function filterArenaWordPool(
  normalizedWords = [],
  selectedBook = 'all',
  selectedUnits = [],
  alphaMode = 'upper'
) {
  const isAbcSelected =
    (Array.isArray(selectedUnits) && selectedUnits.includes('abc')) ||
    String(selectedBook).toLowerCase() === 'abc';

  if (isAbcSelected) {
    return buildAlphabetArenaPool(alphaMode || 'upper');
  }

  let pool = normalizedWords;
  if (Array.isArray(selectedUnits) && selectedUnits.length > 0) {
    const unitSet = new Set(selectedUnits);
    const filtered = pool.filter((w) => unitSet.has(w.unitKey));
    if (filtered.length >= 4) return filtered;
  }

  if (selectedBook && selectedBook !== 'all') {
    const filtered = pool.filter((w) => String(w.book) === String(selectedBook));
    if (filtered.length >= 4) return filtered;
  }

  return pool;
}

/**
 * Build a 4-option question without duplicate/ambiguous distractors.
 * mode: 'mixed' | 'en2zh' | 'zh2en'
 */
export function buildArenaQuestion(pool = [], allPool = [], mode = 'mixed', lastWordId = null) {
  const activePool = pool.length >= 4 ? pool : allPool;
  const distractorPool = allPool.length >= 4 ? allPool : activePool;
  if (activePool.length === 0) return null;

  let candidates = activePool;
  if (activePool.length > 1 && lastWordId) {
    const nonRepeat = activePool.filter((w) => w.id !== lastWordId);
    if (nonRepeat.length > 0) candidates = nonRepeat;
  }

  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const resolvedMode =
    mode === 'mixed' ? (Math.random() < 0.5 ? 'en2zh' : 'zh2en') : mode;

  const isEn2Zh = resolvedMode === 'en2zh';
  const promptText = isEn2Zh ? target.en : target.zh;
  const correctLabel = isEn2Zh ? target.zh : target.en;

  const usedEn = new Set([target.en.toLowerCase()]);
  const usedZh = new Set([target.zh.toLowerCase()]);
  const distractors = [];

  // Prefer same-book/pool distractors first, then broaden to allPool
  const orderedSource = [
    ...shuffleArray(activePool),
    ...shuffleArray(distractorPool),
  ];

  for (const item of orderedSource) {
    if (distractors.length >= 3) break;
    const itemEn = item.en.toLowerCase();
    const itemZh = item.zh.toLowerCase();
    if (usedEn.has(itemEn) || usedZh.has(itemZh)) continue;
    usedEn.add(itemEn);
    usedZh.add(itemZh);
    distractors.push(isEn2Zh ? item.zh : item.en);
  }

  // Emergency fallback if pool is tiny
  let guardIdx = 0;
  while (distractors.length < 3 && guardIdx < FALLBACK_WORDS.length) {
    const fb = FALLBACK_WORDS[guardIdx];
    guardIdx += 1;
    const itemEn = fb.en.toLowerCase();
    const itemZh = fb.zh.toLowerCase();
    if (usedEn.has(itemEn) || usedZh.has(itemZh)) continue;
    usedEn.add(itemEn);
    usedZh.add(itemZh);
    distractors.push(isEn2Zh ? fb.zh : fb.en);
  }

  const options = shuffleArray([
    { label: correctLabel, isCorrect: true },
    ...distractors.map((label) => ({ label, isCorrect: false })),
  ]);

  return {
    id: `${target.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    wordId: target.id,
    en: target.en,
    zh: target.zh,
    mode: resolvedMode,
    promptText,
    options,
  };
}
