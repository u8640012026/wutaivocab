import { HERE_WE_GO_MCQ_BANK } from '../../data/hereWeGoMcqBank.js';

export const count = 10;
export const firstGate = 8;
export const interval = 10;
export const duration = firstGate + (count - 1) * interval + 4;
export const laneWidth = 4.6;

// Use self-contained prompts with short, unambiguous distractors from the textbook.
const ids = new Set([
  'hwg_b1_1',
  'hwg_b1_349',
  'hwg_b1_362',
  'hwg_b1_339',
  'hwg_b3_69',
  'hwg_b3_96',
  'hwg_b2_451',
  'hwg_b4_624',
  'hwg_b5_180',
  'hwg_b6_737',
  'hwg_b7_221',
  'hwg_b7_255',
]);
const pool = HERE_WE_GO_MCQ_BANK.filter((q) => ids.has(q.id));

function sample(items) {
  return items.splice(Math.floor(Math.random() * items.length), 1)[0];
}

export function newRound() {
  const available = [...pool];
  let previous = 1;
  return Array.from({ length: count }, () => {
    const q = sample(available);
    const answer = q.options[q.answer];
    const options = q.options.filter((word) => word !== answer).slice(0, 2);
    const lane = sample([0, 1, 2].filter((i) => i !== previous));
    previous = lane;
    options.splice(lane, 0, answer);
    return { question: q.question, options, lane, answer };
  });
}

// Each run has a repeatable set of curves and grades. Vary phases independently
// so the skyline, hills and apexes do not repeat together.
let bends, hill;
export function rollCourse() {
  bends = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
  hill = 54 + Math.random() * 12;
}
rollCourse();
export function roadX(s) {
  return (
    16 * Math.sin(s / 86 + bends[0]) +
    7 * Math.sin(s / 46 + bends[1]) +
    2.5 * Math.sin(s / 34 + bends[2])
  );
}
export function elevation(s) {
  return 11 - 6.4 * Math.sin(s / hill - 0.4) + 2.8 * Math.sin(s / 102 + bends[3]);
}
export function heading(s) {
  return -Math.atan(roadX(s + 0.5) - roadX(s - 0.5));
}
export function incline(s) {
  return Math.atan((elevation(s + 0.5) - elevation(s - 0.5)) * Math.cos(heading(s)));
}
