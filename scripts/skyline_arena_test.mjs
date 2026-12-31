// Run with node scripts/skyline_arena_test.mjs.
import assert from 'node:assert/strict';
import { arenaDeck, practiceRound } from '../src/games/skyline/vocabulary.js';
import { createServer } from 'vite';

// Load the barrier through the same JSON transform used by the browser.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
});
const { makeBarrier, updateBarrier } = await server
  .ssrLoadModule('/src/games/skyline/barrier.js')
  .finally(() => server.close());

const words = [
  { en: 'apple', zh: '蘋果', lesson: 1, book: 1 },
  { en: 'tiger', zh: '老虎', lesson: 1, book: 1 },
  { en: 'water', zh: '水', lesson: 1, book: 1 },
  { en: 'green', zh: '綠色', lesson: 2, book: 1 },
  { en: 'black', zh: '黑色', lesson: 2, book: 1 },
  { en: 'sunny', zh: '晴朗的', lesson: 1, book: 3 },
  { en: 'rainy', zh: '下雨的', lesson: 1, book: 3 },
  { en: 'happy', zh: '開心的', lesson: 1, book: 3 },
  { en: 'windy', zh: '多風的', lesson: 2, book: 3 },
  { en: 'cloudy', zh: '多雲的', lesson: 2, book: 3 },
  { en: 'library', zh: '圖書館', lesson: 1, book: 5 },
  { en: 'hospital', zh: '醫院', lesson: 1, book: 5 },
  { en: 'science', zh: '科學', lesson: 1, book: 5 },
  { en: 'museum', zh: '博物館', lesson: 2, book: 5 },
];

// 1. Empty / invalid selections return null
assert.equal(arenaDeck(words, {}), null);
assert.equal(arenaDeck(words, { selectedUnits: ['99-1'] }), null);

// 2. Grade 3 (Book 1) unit boundaries & short signs (3Q daily / 10Q / 20Q)
for (const units of [['1-1'], ['1-2'], ['1-1', '1-2'], ['1-all']]) {
  const deck = arenaDeck(words, { selectedUnits: units });
  assert.ok(deck && !deck.alphabet);
  for (const size of [3, 10, 20]) {
    const questions = practiceRound(deck, size);
    assert.equal(questions.length, size);
    for (const [i, q] of questions.entries()) {
      assert.equal(q.options[q.lane], q.answer);
      assert.equal(new Set(q.options).size, 3);
      for (const opt of q.options) {
        assert.ok(opt.length <= 10, `Sign option too long: ${opt}`);
      }
      if (i) {
        assert.notEqual(q.lane, questions[i - 1].lane);
      }
    }
  }
}

// 3. Grade 4 (Book 3) & Grade 5-6 (Book 5) mixed types with short-answer cloze
for (const [units, expectedBand] of [
  [['3-1', '3-2'], 'middle'],
  [['5-1', '5-2'], 'upper'],
]) {
  const deck = arenaDeck(words, { selectedUnits: units });
  assert.equal(deck.gradeBand, expectedBand);
  assert.ok(deck.clozePool.length > 0, `Expected short cloze pool for ${expectedBand}`);
  const round20 = practiceRound(deck, 20);
  const badges = new Set(round20.map((q) => q.badgeZh));
  assert.ok(badges.size >= 2, `Expected mixed question types for ${expectedBand}, got ${[...badges]}`);
  for (const q of round20) {
    assert.equal(q.options[q.lane], q.answer);
    assert.equal(new Set(q.options).size, 3);
    for (const opt of q.options) {
      assert.ok(opt.length <= 10, `Cloze/vocab option too long for highway sign: ${opt}`);
    }
  }
}

// 4. Grade 1 (uppercase only) & Grade 2 (mixed case) alphabet sequence fill-in-the-blank
const g1Deck = arenaDeck([], { selectedUnits: ['abc'], alphaGrade: 1, alphaMode: 'upper' });
assert.equal(g1Deck.alphabet, true);
assert.equal(g1Deck.alphaGrade, 1);
const g1Round = practiceRound(g1Deck, 10);
assert.equal(g1Round.length, 10);
for (const q of g1Round) {
  assert.ok(q.question.includes('______'), `G1 ABC must be sequence fill-in-blank: ${q.question}`);
  assert.match(q.answer, /^[A-Z]$/, `G1 ABC answer must be uppercase: ${q.answer}`);
  assert.equal(q.options[q.lane], q.answer);
  assert.equal(new Set(q.options).size, 3);
  for (const opt of q.options) assert.match(opt, /^[A-Z]$/);
}

const g2Deck = arenaDeck([], { selectedUnits: ['abc'], alphaGrade: 2, alphaMode: 'mixed' });
assert.equal(g2Deck.alphabet, true);
assert.equal(g2Deck.alphaGrade, 2);
const g2Round = practiceRound(g2Deck, 20);
assert.equal(g2Round.length, 20);
assert.ok(g2Round.some((q) => /^[A-Z]$/.test(q.answer)), 'G2 ABC must include uppercase');
assert.ok(g2Round.some((q) => /^[a-z]$/.test(q.answer)), 'G2 ABC must include lowercase');
for (const q of g2Round) {
  assert.ok(q.question.includes('______'), `G2 ABC must be sequence fill-in-blank: ${q.question}`);
  assert.equal(q.options[q.lane], q.answer);
  assert.equal(new Set(q.options).size, 3);
}

// 5. Breakaway barrier physics & reset
const barrier = makeBarrier();
const hit = { time: 1, s: 100, lane: 1 };
const pose = () => {};
updateBarrier(barrier, { time: 1.16, s: 106, impact: hit }, pose);
assert.equal(barrier.children.length, 10);
for (const piece of barrier.children) {
  assert.ok(Math.abs(piece.position.x) > Math.abs(piece.userData.origin.x));
  assert.ok(piece.position.y > piece.userData.origin.y);
}
updateBarrier(barrier, { time: 1.6, s: 125, impact: hit }, pose);
assert.equal(barrier.visible, false);
updateBarrier(barrier, { time: 0, s: 0, obstacle: hit }, pose);
assert.equal(barrier.visible, true);
for (const piece of barrier.children) {
  assert.equal(piece.scale.x, 1);
  assert.ok(piece.position.equals(piece.userData.origin));
}
console.log('PASS: graded G1/G2 ABC sequence, G3-G6 mixed short-sign deck, 3/10/20 rounds, fragments and reset');
