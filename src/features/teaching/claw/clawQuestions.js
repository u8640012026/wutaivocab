import { getCurriculumUnitVocab, getUnitsForBook } from '../data/curriculumUnits.js';
import { getAvailableSentences } from '../../../data/sentencePatterns.js';
import { shuffle } from './clawRules.js';
import { layoutLabel } from './clawText.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function card(zh, en, answer, alternatives, direction = false) {
  const byLength = shuffle(alternatives).sort((a, b) => Number(a.length > 8) - Number(b.length > 8));
  const options = shuffle([answer, ...byLength.slice(0, 3)]);
  return { zh, en, options, answer: options.indexOf(answer), direction };
}

function fillBlanks(sentences, vocabulary) {
  const result = [];
  for (const sentence of sentences) {
    const tokens = sentence.tokens || [];
    const possible = tokens.filter(word => /^[a-zA-Z][a-zA-Z'-]*$/.test(word) && layoutLabel(word));
    if (!possible.length || !sentence.zh) continue;
    const answer = possible.find(word => vocabulary.has(word.toLowerCase())) || possible.find(word=>word.length>2) || possible[0];
    const candidates = [...(sentence.distractors || []), ...vocabulary.keys(),
      ...sentences.flatMap(item=>item.tokens || [])];
    const seen = new Set(tokens.map(w=>w.toLowerCase()));
    const others = candidates.filter(w=>{
      const key = w.toLowerCase();
      if (seen.has(key) || !/^[a-zA-Z][a-zA-Z'-]*$/.test(w) || w.length>24 || !layoutLabel(w)) return false;
      seen.add(key);
      return true;
    });
    if (others.length < 3) continue;
    const prompt = sentence.zh + '  ' + sentence.en.replace(answer, '___');
    if (prompt.length <= 150 && prompt.includes('___')) result.push(card(prompt,prompt,answer,others));
  }
  return shuffle(result);
}

export function clawQuestionBank({ grade, book, unit, kind, words, sentences }) {
  if (grade <= 2) {
    const letters = grade === 1 ? ALPHABET : ALPHABET.toLowerCase();
    const sequence = [];
    for (let start = 0; start < 24; start++) {
      const run = letters.slice(start, start + 3);
      for (const missing of [1, 2]) {
        const prompt = [...run].map((letter, index) => index === missing ? '_' : letter).join(' ');
        sequence.push(card(prompt, prompt, run[missing], [...letters].filter((letter) => !run.includes(letter)), true));
      }
    }
    if (grade === 1 || kind === 'sequence') return shuffle(sequence);
    const matching = [...ALPHABET].flatMap((upper) => {
      const lower = upper.toLowerCase();
      return [
        card(`${upper} 的小寫是什麼？`, `What is lowercase ${upper}?`, lower,
          [...letters].filter((letter) => letter !== lower), true),
        card(`${lower} 的大寫是什麼？`, `What is uppercase ${lower}?`, upper,
          [...ALPHABET].filter((letter) => letter !== upper), true),
      ];
    });
    return shuffle(kind === 'match' ? matching : [...sequence, ...matching]);
  }

  const units = getUnitsForBook(book);
  const entries = new Map();
  for (const lesson of units) {
    for (const item of getCurriculumUnitVocab(book, lesson.unit, words)) {
      const en = String(item.en || '').trim();
      const zh = String(item.zh || '').trim();
      if (en && zh && en.length <= 24 && zh.length <= 20 && layoutLabel(en) && layoutLabel(zh)) entries.set(en.toLowerCase(), { en, zh });
    }
  }
  const targets = unit === 'all' ? [...entries.values()] : getCurriculumUnitVocab(book, unit, words)
    .map((item) => entries.get(String(item.en).trim().toLowerCase())).filter(Boolean);
  const bank = [];
  for (const item of new Map(targets.map((word) => [word.en.toLowerCase(), word])).values()) {
    const others = [...entries.values()].filter((entry) => entry.en !== item.en && entry.zh !== item.zh);
    const meanings = [...new Set(others.map((entry) => entry.zh))];
    if (kind !== 'en-zh' && others.length >= 3) bank.push(card(`「${item.zh}」的英文是？`, `Which word means 「${item.zh}」?`, item.en, others.map((entry) => entry.en)));
    if (kind !== 'zh-en' && meanings.length >= 3) bank.push(card(`「${item.en}」的意思是？`, `What does “${item.en}” mean?`, item.zh, meanings));
  }
  const phrases = (kind === 'sentence' || kind === 'mix') ? fillBlanks(sentences ?? getAvailableSentences({
    selectedUnits: (unit==='all' ? units.map(u=>u.unit) : [unit]).map(u=>book+'-'+u),
    includeCrossUnit: false, level:'lv1',
  }),entries) : [];
  if (kind === 'sentence') return phrases;
  // Prefer short choices without systematically making the longest one correct.
  const vocab = shuffle(bank).map(item => ({ item, weight: Math.random() + (item.options[item.answer].length > 8 ? 0.35 : 0) }))
    .sort((a, b) => a.weight - b.weight).map(({ item }) => item);
  if (!phrases.length) return vocab;
  const sorted = [];
  while (vocab.length || phrases.length) {
    sorted.push(...vocab.splice(0,2), ...phrases.splice(0,1));
  }
  return sorted;
}
