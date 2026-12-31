import { count } from './course.js';
import { HERE_WE_GO_MCQ_BANK } from '../../data/hereWeGoMcqBank.js';
import { UPPERCASE_ALPHABET, LOWERCASE_ALPHABET, CONFUSABLE_PAIRS } from '../../services/alphabetEngine.js';

const MAX_EN_SIGN_LEN = 10;
const MAX_ZH_SIGN_LEN = 6;
const MAX_CLOZE_PROMPT_LEN = 68;

function draw(bag) {
  return bag.splice(Math.floor(Math.random() * bag.length), 1)[0];
}

function shuffle(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shortMeaning(raw) {
  const cleaned = String(raw || '')
    .replace(/（[^）]*）|\([^)]*\)/g, '')
    .trim();
  if (!cleaned) return '';
  const first = cleaned.split(/[；;、，,/]/)[0].trim();
  return first.length <= MAX_ZH_SIGN_LEN ? first : first.slice(0, MAX_ZH_SIGN_LEN);
}

function resolveBookNumbers(units, settings, qualifyingBook) {
  const books = new Set();
  for (const u of units) {
    const m = String(u).match(/^(\d+)-/);
    if (m) books.add(Number(m[1]));
  }
  const sb = Number(settings?.selectedBook || qualifyingBook);
  if (sb >= 1 && sb <= 8) books.add(sb);
  return [...books].sort((a, b) => a - b);
}

function resolveGradeBand(bookNums, grade) {
  if (bookNums.length > 0) {
    const maxBook = Math.max(...bookNums);
    if (maxBook >= 5) return 'upper';
    if (maxBook >= 3) return 'middle';
    return 'lower';
  }
  const g = Number(String(grade || '').replace(/^0+/, '')) || 0;
  if (g >= 5 && g <= 6) return 'upper';
  if (g >= 3 && g <= 4) return 'middle';
  return 'lower';
}

function resolveUnitLabels(units) {
  const labels = new Set();
  for (const u of units) {
    const parts = String(u).split('-');
    if (parts.length !== 2) continue;
    const [b, l] = parts;
    const low = l.toLowerCase();
    if (low === 'all') labels.add(`${b}:ALL`);
    else if (low === '0' || low === 'starter') labels.add(`${b}:Starter`);
    else if (low === 'festival') labels.add(`${b}:Festival`);
    else labels.add(`${b}:Unit ${l}`);
  }
  return labels;
}

function collectShortClozePool(units, bookNums) {
  const unitLabels = resolveUnitLabels(units);
  const bookSet = new Set(bookNums);
  const allShort = [];

  for (const q of HERE_WE_GO_MCQ_BANK) {
    if (!q?.isCanonical) continue;
    if (!['V-MEAN', 'G-MC', 'G-CTX'].includes(q.taskType)) continue;
    if (q.media?.audioText || q.media?.imageId) continue;
    if (typeof q.question !== 'string' || !q.question.includes('______')) continue;
    if (/[\u3400-\u9fff]/.test(q.question) || q.question.length > MAX_CLOZE_PROMPT_LEN) continue;
    const answer = String(q.options?.[q.answer] || '').trim();
    if (!answer || answer.length > MAX_EN_SIGN_LEN || /[\u3400-\u9fff✕]/.test(answer)) continue;
    const distractors = (q.options || [])
      .filter((o, idx) => idx !== q.answer)
      .map((o) => String(o || '').trim())
      .filter((o) => o && o !== answer && o.length <= MAX_EN_SIGN_LEN && !/[\u3400-\u9fff✕]/.test(o));
    const uniqueDistractors = [...new Set(distractors)];
    if (uniqueDistractors.length < 2) continue;
    allShort.push({
      id: q.id,
      book: Number(q.book),
      unit: q.unit,
      scopes: Array.isArray(q.scopes) ? q.scopes : [],
      question: q.question,
      answer,
      distractors: uniqueDistractors,
      explanation: q.explanation || '',
    });
  }

  const byUnit = allShort.filter((q) => {
    if (unitLabels.has(`${q.book}:ALL`)) return true;
    if (unitLabels.has(`${q.book}:${q.unit}`)) return true;
    return q.scopes.some((sc) => unitLabels.has(`${q.book}:${sc}`));
  });
  if (byUnit.length >= 4) return byUnit;

  const byBook = allShort.filter((q) => bookSet.has(q.book));
  if (byBook.length >= 4) return byBook;

  return byUnit.length > 0 ? byUnit : byBook;
}

function generateMisspellings(word, realWordSet) {
  const w = String(word || '').trim();
  if (!/^[a-zA-Z]{4,10}$/.test(w)) return [];
  const candidates = [];
  const push = (s) => {
    if (
      s &&
      s.length <= MAX_EN_SIGN_LEN &&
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
    [/er$/i, 'ar'],
    [/or$/i, 'er'],
    [/ea/i, 'ee'],
    [/ee/i, 'ea'],
    [/ai/i, 'ay'],
    [/ou/i, 'ow'],
    [/oo/i, 'u'],
    [/ck/i, 'k'],
    [/ph/i, 'f'],
  ];
  for (const [re, rep] of patterns) {
    if (re.test(w)) push(w.replace(re, rep));
  }

  const vowelSwaps = { a: ['e', 'u'], e: ['a', 'i'], i: ['e', 'a'], o: ['u', 'a'], u: ['o', 'a'] };
  for (let i = 1; i < w.length; i++) {
    const ch = w[i].toLowerCase();
    if (vowelSwaps[ch]) {
      for (const rep of vowelSwaps[ch]) push(w.slice(0, i) + rep + w.slice(i + 1));
    }
  }

  for (let i = 1; i < w.length - 1; i++) {
    if (w[i].toLowerCase() === w[i + 1].toLowerCase()) {
      push(w.slice(0, i) + w.slice(i + 1));
    } else if (!'aeiou'.includes(w[i].toLowerCase())) {
      push(w.slice(0, i) + w[i] + w.slice(i));
    }
  }

  if (w.endsWith('e')) push(w.slice(0, -1));
  else if (w.length < MAX_EN_SIGN_LEN) push(`${w}e`);

  return candidates;
}

function buildAlphabetSequencePool(alphaGrade) {
  // Grade 1: uppercase sequence fill-in-the-blank only (A ___ C -> B)
  // Grade 2: mixed uppercase & lowercase sequence fill-in-the-blank (A ___ C / d ___ f)
  const buildForAlphabet = (letters, isLower) => {
    const items = [];
    for (let i = 0; i < letters.length; i++) {
      const target = letters[i];
      let pattern;
      let filled;
      if (i === 0) {
        pattern = `______  ${letters[1]}  ${letters[2]}`;
        filled = `${letters[0]}  ${letters[1]}  ${letters[2]}`;
      } else if (i === letters.length - 1) {
        pattern = `${letters[i - 2]}  ${letters[i - 1]}  ______`;
        filled = `${letters[i - 2]}  ${letters[i - 1]}  ${letters[i]}`;
      } else {
        pattern = `${letters[i - 1]}  ______  ${letters[i + 1]}`;
        filled = `${letters[i - 1]}  ${letters[i]}  ${letters[i + 1]}`;
      }

      const nearby = [];
      for (const offset of [-2, -1, 1, 2, 3, -3]) {
        const idx = i + offset;
        if (idx >= 0 && idx < letters.length && letters[idx] !== target) {
          nearby.push(letters[idx]);
        }
      }
      const conf = CONFUSABLE_PAIRS.find((p) => p.u === target.toUpperCase());
      if (conf) {
        const cand = isLower ? conf.l : conf.l.toUpperCase();
        if (cand !== target && !(target === 'I' && cand === 'l') && !(target === 'l' && cand === 'I')) {
          nearby.unshift(cand);
        }
      }
      const pool = shuffle([...new Set(nearby)]).filter((c) => c !== target);
      items.push({
        question: pattern,
        answer: target,
        distractorPool: pool,
        allLetters: letters,
        isLower,
        badgeZh: isLower ? '小寫順序' : '大寫順序',
        badgeEn: isLower ? 'a-z Order' : 'A-Z Order',
        review: `${filled}（答案：${target}）`,
        vocabWord: { en: target, zh: `字母順序 ${filled}` },
      });
    }
    return items;
  };

  if (alphaGrade === 1) {
    return buildForAlphabet(UPPERCASE_ALPHABET, false);
  }
  return [
    ...buildForAlphabet(UPPERCASE_ALPHABET, false),
    ...buildForAlphabet(LOWERCASE_ALPHABET, true),
  ];
}

// Build a graded 3-lane highway deck:
// - Grade 1 (abc): uppercase alphabet sequence fill-in-the-blank
// - Grade 2 (abc): mixed uppercase/lowercase alphabet sequence fill-in-the-blank
// - Grade 3 (Book 1-2): en->zh + zh->en (short signs)
// - Grade 4 (Book 3-4): en->zh + zh->en + spellCheck + short cloze
// - Grade 5-6 (Book 5-8): en->zh + zh->en + spellCheck + higher ratio short cloze
export function arenaDeck(words, settings, extra = {}) {
  const units = new Set(settings?.selectedUnits || []);
  const hasExplicitUnits = units.size > 0;
  const rawGrade = Number(String(settings?.alphaGrade ?? extra?.grade ?? '').replace(/^0+/, '')) || 0;
  const isAbc = units.has('abc') || (!hasExplicitUnits && Boolean(settings?.alphaMode));

  if (isAbc) {
    const alphaGrade =
      rawGrade === 2 || settings?.alphaMode === 'mixed' || settings?.alphaMode === 'lower' ? 2 : 1;
    const seqPool = buildAlphabetSequencePool(alphaGrade);
    return {
      alphabet: true,
      alphaGrade,
      targets: seqPool,
      choices: seqPool.map((item) => item.answer),
    };
  }

  if (!hasExplicitUnits) return null;

  const selectedMap = new Map();
  const allZhChoices = new Set();
  const allEnChoices = new Set();
  const allEnLowerSet = new Set();

  for (const word of words || []) {
    const en = String(word?.en || word?.word || '').trim();
    const rawZh = String(word?.zh || word?.meaning || word?.wordZh || '').trim();
    const zh = shortMeaning(rawZh);
    if (!en || !zh) continue;
    allEnLowerSet.add(en.toLowerCase());
    if (en.length <= MAX_EN_SIGN_LEN) allEnChoices.add(en);
    if (zh.length <= MAX_ZH_SIGN_LEN) allZhChoices.add(zh);

    const bookKey = String(word.book ?? '').trim();
    const lessonKey = String(word.lesson ?? '').trim();
    if (units.has(`${bookKey}-${lessonKey}`) || units.has(`${bookKey}-all`)) {
      const key = en.toLowerCase();
      if (!selectedMap.has(key)) {
        selectedMap.set(key, {
          en,
          zh,
          rawZh: rawZh || zh,
          shortEn: en.length <= MAX_EN_SIGN_LEN && !/\s/.test(en),
        });
      }
    }
  }

  const selected = [...selectedMap.values()];
  const bookNums = resolveBookNumbers(units, settings, extra?.qualifyingBook);
  const gradeBand = resolveGradeBand(bookNums, extra?.grade);
  const clozePool = gradeBand === 'lower' ? [] : collectShortClozePool(units, bookNums);

  const selectedZh = new Set(selected.map((w) => w.zh));
  if (selectedZh.size < 3) {
    for (const z of allZhChoices) selectedZh.add(z);
  }
  const selectedEn = new Set(selected.filter((w) => w.shortEn).map((w) => w.en));
  if (selectedEn.size < 3) {
    for (const e of allEnChoices) {
      if (!/\s/.test(e)) selectedEn.add(e);
    }
  }

  if (selected.length === 0 && clozePool.length === 0) return null;
  if (selected.length > 0 && selectedZh.size < 3 && selectedEn.size < 3 && clozePool.length === 0) {
    return null;
  }

  return {
    alphabet: false,
    gradeBand,
    targets: selected,
    zhChoices: [...selectedZh],
    enChoices: [...selectedEn],
    allEnLowerSet,
    clozePool,
  };
}

function buildEnToZh(word, zhChoices) {
  const distractors = shuffle(zhChoices.filter((z) => z !== word.zh));
  if (distractors.length < 2) return null;
  return {
    question: word.en,
    answer: word.zh,
    distractors: distractors.slice(0, 2),
    badgeZh: '看英選中',
    badgeEn: 'EN → ZH',
    review: `${word.en} → ${word.rawZh || word.zh}`,
    vocabWord: { en: word.en, zh: word.rawZh || word.zh },
  };
}

function buildZhToEn(word, enChoices) {
  if (!word.shortEn) return null;
  const distractors = shuffle(enChoices.filter((e) => e.toLowerCase() !== word.en.toLowerCase()));
  if (distractors.length < 2) return null;
  return {
    question: word.zh,
    answer: word.en,
    distractors: distractors.slice(0, 2),
    badgeZh: '看中選英',
    badgeEn: 'ZH → EN',
    review: `${word.zh} → ${word.en}`,
    vocabWord: { en: word.en, zh: word.rawZh || word.zh },
  };
}

function buildSpellCheck(word, allShortWords, allEnLowerSet) {
  if (!/^[a-zA-Z]{4,10}$/.test(word.en)) return null;
  const typos = shuffle(generateMisspellings(word.en, allEnLowerSet));
  if (typos.length < 2) return null;

  // 35% Spot the misspelled word (if enough real short words), 65% Pick correct spelling for Chinese meaning
  const realOthers = shuffle(
    allShortWords.filter((w) => w.en.toLowerCase() !== word.en.toLowerCase() && /^[a-zA-Z]{3,10}$/.test(w.en)),
  );
  if (Math.random() < 0.35 && realOthers.length >= 2) {
    const typo = typos[0];
    return {
      question: '找出拼錯的字！',
      answer: typo,
      distractors: [realOthers[0].en, realOthers[1].en],
      badgeZh: '辨錯字',
      badgeEn: 'Spot Typo',
      review: `${typo}（錯字）→ 正解：${word.en} (${word.zh})`,
      vocabWord: { en: word.en, zh: word.rawZh || word.zh },
    };
  }

  return {
    question: `「${word.zh}」正確拼法？`,
    answer: word.en,
    distractors: typos.slice(0, 2),
    badgeZh: '選正確拼字',
    badgeEn: 'Spelling',
    review: `${word.zh} → ${word.en}`,
    vocabWord: { en: word.en, zh: word.rawZh || word.zh },
  };
}

function buildShortCloze(clozeItem) {
  const distractors = shuffle(clozeItem.distractors).slice(0, 2);
  if (distractors.length < 2) return null;
  const filled = clozeItem.question.replace(/_{2,}/, clozeItem.answer);
  return {
    question: clozeItem.question,
    answer: clozeItem.answer,
    distractors,
    badgeZh: '句子填空',
    badgeEn: 'Fill Blank',
    review: filled,
    vocabWord: { en: filled, zh: clozeItem.explanation || clozeItem.answer },
  };
}

export function practiceRound(deck, size = count) {
  const total = Math.max(1, Number(size) || count);
  let lastLane = 1;
  let lastQuestion = '';

  const finalize = (item) => {
    const lane = draw([0, 1, 2].filter((i) => i !== lastLane));
    lastLane = lane;
    lastQuestion = item.question;
    const options = item.distractors.slice(0, 2);
    options.splice(lane, 0, item.answer);
    return {
      question: item.question,
      answer: item.answer,
      options,
      lane,
      badgeZh: item.badgeZh,
      badgeEn: item.badgeEn,
      review: item.review,
      vocabWord: item.vocabWord,
    };
  };

  // ── 1. Grade 1 & Grade 2: Alphabet Sequence Fill-in-the-Blank ──
  if (deck.alphabet) {
    let bag = [];
    if (deck.alphaGrade === 2) {
      // Balance uppercase & lowercase sequences roughly 50/50
      const uppers = shuffle(deck.targets.filter((t) => !t.isLower));
      const lowers = shuffle(deck.targets.filter((t) => t.isLower));
      const maxLen = Math.max(uppers.length, lowers.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < uppers.length) bag.push(uppers[i]);
        if (i < lowers.length) bag.push(lowers[i]);
      }
    } else {
      bag = shuffle(deck.targets);
    }

    let cursor = 0;
    return Array.from({ length: total }, () => {
      if (cursor >= bag.length) {
        bag = shuffle(deck.targets);
        cursor = 0;
      }
      let next = bag[cursor++];
      if (next.question === lastQuestion && cursor < bag.length) {
        const swap = bag[cursor];
        bag[cursor] = next;
        next = swap;
      }
      const dPool = next.distractorPool.slice();
      while (dPool.length < 2) {
        const fallback = next.allLetters[Math.floor(Math.random() * next.allLetters.length)];
        if (fallback !== next.answer && !dPool.includes(fallback)) dPool.push(fallback);
      }
      return finalize({
        question: next.question,
        answer: next.answer,
        distractors: dPool.slice(0, 2),
        badgeZh: next.badgeZh,
        badgeEn: next.badgeEn,
        review: next.review,
        vocabWord: next.vocabWord,
      });
    });
  }

  // ── 2. Grades 3–6: Mixed Graded Deck ──
  const buildTypeCycle = (band) => {
    if (band === 'upper') {
      return shuffle([
        'zh2en', 'zh2en', 'en2zh', 'en2zh',
        'spell', 'spell', 'spell',
        'cloze', 'cloze', 'cloze',
      ]);
    }
    if (band === 'middle') {
      return shuffle([
        'zh2en', 'zh2en', 'zh2en', 'en2zh', 'en2zh',
        'spell', 'spell', 'spell',
        'cloze', 'cloze',
      ]);
    }
    // lower (Grade 3 / Book 1-2): mix ZH->EN and EN->ZH
    return shuffle([
      'en2zh', 'en2zh', 'en2zh', 'en2zh', 'en2zh',
      'zh2en', 'zh2en', 'zh2en', 'zh2en', 'zh2en',
    ]);
  };

  let typeBag = [];
  let wordBag = [];
  let clozeBag = [];
  const shortWords = deck.targets.filter((w) => w.shortEn);

  const nextWord = () => {
    if (!wordBag.length) wordBag = shuffle(deck.targets);
    let w = wordBag.pop();
    if (w && (w.en === lastQuestion || w.zh === lastQuestion) && wordBag.length) {
      const alt = wordBag.pop();
      wordBag.unshift(w);
      w = alt;
    }
    return w;
  };

  const nextCloze = () => {
    if (!deck.clozePool.length) return null;
    if (!clozeBag.length) clozeBag = shuffle(deck.clozePool);
    let c = clozeBag.pop();
    if (c && c.question === lastQuestion && clozeBag.length) {
      const alt = clozeBag.pop();
      clozeBag.unshift(c);
      c = alt;
    }
    return c;
  };

  return Array.from({ length: total }, () => {
    if (!typeBag.length) typeBag = buildTypeCycle(deck.gradeBand);
    const kind = typeBag.pop();
    let built = null;

    if (kind === 'cloze' && deck.clozePool.length > 0) {
      const c = nextCloze();
      if (c) built = buildShortCloze(c);
    }

    if (!built && kind === 'spell' && shortWords.length > 0) {
      const w = nextWord();
      if (w) built = buildSpellCheck(w, shortWords, deck.allEnLowerSet);
    }

    if (!built && kind === 'zh2en' && deck.targets.length > 0) {
      const w = nextWord();
      if (w) built = buildZhToEn(w, deck.enChoices) || buildEnToZh(w, deck.zhChoices);
    }

    if (!built && deck.targets.length > 0) {
      const w = nextWord();
      if (w) built = buildEnToZh(w, deck.zhChoices) || buildZhToEn(w, deck.enChoices);
    }

    if (!built && deck.clozePool.length > 0) {
      const c = nextCloze();
      if (c) built = buildShortCloze(c);
    }

    return finalize(built);
  });
}
