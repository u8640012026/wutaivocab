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

const words = ['red', 'green', 'blue', 'white', 'black'].map((en, i) => ({
  en,
  zh: ['紅', '綠', '藍', '白', '黑'][i],
  lesson: i < 3 ? 1 : 2,
  book: 1,
}));
assert.equal(arenaDeck(words, {}), null);
assert.equal(arenaDeck(words, { selectedUnits: ['2-1'] }), null);
for (const units of [['1-1'], ['1-2'], ['1-1', '1-2'], ['1-all']]) {
  const deck = arenaDeck(words, { selectedUnits: units });
  const questions = practiceRound(deck);
  assert.equal(questions.length, 10);
  for (const [i, q] of questions.entries()) {
    const entry = words.find((w) => w.en === q.question);
    assert.ok(units.includes('1-all') || units.includes('1-' + entry.lesson));
    assert.equal(q.options[q.lane], entry.zh);
    assert.equal(new Set(q.options).size, 3);
    if (i) {
      assert.notEqual(q.lane, questions[i - 1].lane);
      assert.notEqual(q.question, questions[i - 1].question);
    }
  }
}
for (const alphaMode of ['upper', 'lower', 'mixed']) {
  const round = practiceRound(arenaDeck([], { selectedUnits: ['abc'], alphaMode }));
  assert.equal(new Set(round.map((q) => q.question)).size, 10);
  for (const q of round) {
    assert.equal(
      q.answer,
      alphaMode === 'upper' ? q.question.toUpperCase() : q.question.toLowerCase(),
    );
  }
}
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
console.log('PASS: unit boundaries, tiny decks, ABC case, fragments and reset');
