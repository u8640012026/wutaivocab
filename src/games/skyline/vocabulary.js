import { count } from './course.js';

function draw(bag) {
  return bag.splice(Math.floor(Math.random() * bag.length), 1)[0];
}

// Keep targets in the exact lesson selection. Only distractors may come
// from outside it if a tiny unit contains fewer than three distinct glosses.
export function arenaDeck(words, settings) {
  const units = new Set(settings?.selectedUnits || []);
  if (units.has('abc')) {
    const mode = settings.alphaMode || 'upper';
    const letters = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (letter) => ({
      question: mode === 'lower' ? letter.toLowerCase() : letter,
      answer: mode === 'upper' ? letter : letter.toLowerCase(),
    }));
    return { targets: letters, choices: letters.map((item) => item.answer), alphabet: true };
  }
  const targets = new Map(),
    others = new Set();
  const shortMeaning = (s) => (s.length <= 8 ? s : s.split(/[；;、，,（(]/)[0].trim());
  for (const word of words) {
    const question = String(word.en || word.word || '').trim();
    const answer = shortMeaning(String(word.zh || word.meaning || word.wordZh || '').trim());
    if (!question || !answer || question.length > 32 || answer.length > 10) continue;
    const key = question.toLowerCase();
    if (units.has(word.book + '-' + word.lesson) || units.has(word.book + '-all')) {
      targets.set(key, { question, answer });
    } else {
      others.add(answer);
    }
  }
  const selected = [...targets.values()];
  const choices = new Set(selected.map((w) => w.answer));
  if (choices.size < 3) for (const other of others) choices.add(other);
  if (!selected.length || choices.size < 3) return null;
  return { targets: selected, choices: [...choices], alphabet: false };
}

export function practiceRound(deck) {
  let bag = [],
    lastLane = 1,
    lastQuestion;
  return Array.from({ length: count }, () => {
    if (!bag.length) bag = deck.targets.slice();
    let next = draw(bag);
    if (next.question === lastQuestion && bag.length) {
      const again = next;
      next = draw(bag);
      bag.push(again);
    }
    lastQuestion = next.question;
    const choices = deck.choices.filter((word) => word !== next.answer);
    const options = [draw(choices), draw(choices)];
    lastLane = draw([0, 1, 2].filter((i) => i !== lastLane));
    options.splice(lastLane, 0, next.answer);
    return { ...next, lane: lastLane, options, review: next.question + ' → ' + next.answer };
  });
}
