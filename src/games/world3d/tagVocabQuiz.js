import { HERE_WE_GO_TEXTBOOKS } from '../../data/hereWeGoTextbookData.js';

const TAG_FALLBACK_WORDS = [
  { book: '1', lesson: '1', en: 'apple', zh: '蘋果' },
  { book: '1', lesson: '1', en: 'banana', zh: '香蕉' },
  { book: '1', lesson: '1', en: 'cat', zh: '貓' },
  { book: '1', lesson: '1', en: 'dog', zh: '狗' },
  { book: '1', lesson: '2', en: 'elephant', zh: '大象' },
  { book: '1', lesson: '2', en: 'fish', zh: '魚' },
  { book: '1', lesson: '2', en: 'grape', zh: '葡萄' },
  { book: '1', lesson: '2', en: 'hat', zh: '帽子' },
  { book: '2', lesson: '1', en: 'ruler', zh: '尺' },
  { book: '2', lesson: '1', en: 'pencil', zh: '鉛筆' },
  { book: '2', lesson: '1', en: 'eraser', zh: '橡皮擦' },
  { book: '2', lesson: '1', en: 'book', zh: '書本' },
  { book: '2', lesson: '2', en: 'red', zh: '紅色' },
  { book: '2', lesson: '2', en: 'blue', zh: '藍色' },
  { book: '2', lesson: '2', en: 'yellow', zh: '黃色' },
  { book: '2', lesson: '2', en: 'green', zh: '綠色' }
];

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Get current month (1..12) in Asia/Taipei timezone.
 */
export function getTaipeiMonth(date = new Date()) {
  try {
    const mStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei',
      month: 'numeric'
    }).format(date);
    const m = Number(mStr);
    if (m >= 1 && m <= 12) return m;
  } catch {}
  const utcPlus8 = new Date(date.getTime() + 8 * 3600 * 1000);
  return utcPlus8.getUTCMonth() + 1;
}

/**
 * Resolve grade- and month-based Here We Go book + unit scope for New Ghost quiz.
 * - 9-10 月：奇數冊 Unit 1, 2
 * - 11-12, 1 月：奇數冊 Unit 3, 4
 * - 2, 3, 4 月：偶數冊 Unit 1, 2
 * - 5, 6, 7, 8 月：偶數冊 Unit 3, 4
 * - 1-3 年級：Book 1/2；4 年級：Book 3/4；5 年級：Book 5/6；6 年級：Book 7/8
 * - 老師 / 訪客：Book 1-8 Unit 1-4 全冊隨機
 */
export function resolveTagQuizScope({ studentId = '', isTeacher = false, date = new Date() } = {}) {
  const month = getTaipeiMonth(date);
  const isOddSemester = month === 9 || month === 10 || month === 11 || month === 12 || month === 1;
  const lessons = (month === 9 || month === 10 || month === 2 || month === 3 || month === 4)
    ? ['1', '2']
    : ['3', '4'];

  const sid = String(studentId || '').trim();
  const gradeNum = /^\d{6}$/.test(sid) ? Number(sid.slice(0, 2)) : 0;

  if (isTeacher || gradeNum === 98 || gradeNum < 1 || gradeNum > 6) {
    return {
      isAllBooks: true,
      month,
      books: ['1', '2', '3', '4', '5', '6', '7', '8'],
      lessons: ['1', '2', '3', '4']
    };
  }

  let pairBooks;
  if (gradeNum <= 3) pairBooks = ['1', '2'];
  else if (gradeNum === 4) pairBooks = ['3', '4'];
  else if (gradeNum === 5) pairBooks = ['5', '6'];
  else pairBooks = ['7', '8'];

  const targetBook = isOddSemester ? pairBooks[0] : pairBooks[1];
  return {
    isAllBooks: false,
    month,
    grade: gradeNum,
    books: [targetBook],
    pairBooks,
    lessons
  };
}

function isBasicSingleVocab(en, zh) {
  if (!en || !zh) return false;
  if (/[.!?]/.test(en)) return false;
  if (en.length > 18) return false;
  if (en.split(/\s+/).length > 2) return false;
  return true;
}

/**
 * Normalize combined word pool (DB words + textbook vocab + fallback words) into Units 1..4 entries.
 */
export function buildTagWordPool(rawWords = []) {
  const seen = new Set();
  const pool = [];

  const pushWord = (bookRaw, lessonRaw, enRaw, zhRaw, priority = 0) => {
    const book = String(bookRaw ?? '').trim();
    const lessonMatch = String(lessonRaw ?? '').match(/\d+/);
    const lesson = lessonMatch ? lessonMatch[0] : String(lessonRaw ?? '').trim();
    const en = String(enRaw ?? '').trim();
    const zh = String(zhRaw ?? '').trim();
    if (!en || !zh) return;
    if (!['1', '2', '3', '4', '5', '6', '7', '8'].includes(book)) return;
    if (!['1', '2', '3', '4'].includes(lesson)) return;
    const key = `${book}::${lesson}::${en.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    pool.push({
      book,
      lesson,
      en,
      zh,
      isBasic: isBasicSingleVocab(en, zh),
      priority
    });
  };

  if (Array.isArray(rawWords)) {
    rawWords.forEach((w) => {
      pushWord(w?.book, w?.lesson, w?.en || w?.word, w?.zh || w?.meaning || w?.wordZh, 0);
    });
  }

  if (Array.isArray(HERE_WE_GO_TEXTBOOKS)) {
    HERE_WE_GO_TEXTBOOKS.forEach((tb) => {
      const bNum = String(tb?.book || '');
      (tb?.units || []).forEach((u) => {
        const m = String(u?.unitId || '').match(/_u(\d+)/);
        const lesson = m ? m[1] : '';
        (u?.vocab || []).forEach((v) => pushWord(bNum, lesson, v?.en, v?.zh, 1));
      });
    });
  }

  TAG_FALLBACK_WORDS.forEach((fb) => {
    pushWord(fb.book, fb.lesson, fb.en, fb.zh, 2);
  });

  return pool;
}

/**
 * Build a multiple-choice English-to-Chinese Tag unlock question.
 * Options shrink per wrong attempt: 4 (attempt 0) -> 3 (attempt 1) -> 2 (attempt >= 2).
 */
export function buildTagQuizQuestion({
  words = [],
  studentId = '',
  isTeacher = false,
  attemptIndex = 0,
  excludeWords = [],
  date = new Date()
} = {}) {
  const scope = resolveTagQuizScope({ studentId, isTeacher, date });
  const allPool = buildTagWordPool(words);
  const excludedSet = new Set((excludeWords || []).map((w) => String(w).toLowerCase()));

  const pickFrom = (predicate) => {
    const matched = allPool.filter((w) => predicate(w) && !excludedSet.has(w.en.toLowerCase()));
    const basic = matched.filter((w) => w.isBasic);
    return basic.length > 0 ? basic : matched;
  };

  let candidates = pickFrom((w) => scope.books.includes(w.book) && scope.lessons.includes(w.lesson));
  if (candidates.length === 0) {
    candidates = pickFrom((w) => scope.books.includes(w.book));
  }
  if (candidates.length === 0 && Array.isArray(scope.pairBooks)) {
    candidates = pickFrom((w) => scope.pairBooks.includes(w.book));
  }
  if (candidates.length === 0) {
    candidates = pickFrom(() => true);
  }
  if (candidates.length === 0) {
    candidates = allPool.length > 0
      ? allPool
      : TAG_FALLBACK_WORDS;
  }

  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const optionCount = attemptIndex <= 0 ? 4 : attemptIndex === 1 ? 3 : 2;

  const distractorSource = shuffleArray(
    allPool.filter((w) => w.zh && w.zh.trim() !== target.zh.trim() && w.en.toLowerCase() !== target.en.toLowerCase())
  );
  const usedZh = new Set([target.zh.trim()]);
  const distractors = [];
  for (const d of distractorSource) {
    const cleanZh = d.zh.trim();
    if (!usedZh.has(cleanZh)) {
      usedZh.add(cleanZh);
      distractors.push(cleanZh);
      if (distractors.length >= optionCount - 1) break;
    }
  }
  for (const fb of TAG_FALLBACK_WORDS) {
    if (distractors.length >= optionCount - 1) break;
    const cleanZh = String(fb.zh || '').trim();
    if (cleanZh && !usedZh.has(cleanZh)) {
      usedZh.add(cleanZh);
      distractors.push(cleanZh);
    }
  }

  const options = shuffleArray([target.zh.trim(), ...distractors]);
  const correctIndex = options.indexOf(target.zh.trim());

  return {
    en: target.en,
    zh: target.zh.trim(),
    book: target.book,
    lesson: target.lesson,
    optionCount,
    options,
    correctIndex,
    scope
  };
}
