import { HERE_WE_GO_MCQ_BANK } from '../../data/hereWeGoMcqBank.js';

export const duration = 30;
export const gates = [53, 218, 383];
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
  return gates.map(() => {
    const q = sample(available);
    const answer = q.options[q.answer];
    const options = q.options.filter((word) => word !== answer).slice(0, 2);
    const lane = sample([0, 1, 2].filter((i) => i !== previous));
    previous = lane;
    options.splice(lane, 0, answer);
    return { question: q.question, options, lane, answer };
  });
}

// A smooth speed burst between the gantries. Integrating speed analytically
// keeps the nose crossing at 8, 18 and 28 s regardless of frame rate.
export function distanceAt(time) {
  const cruise = 53 / 8;
  if (time <= 8) return cruise * time;
  const leg = Math.floor((time - 8) / 10);
  const t = time - 8 - leg * 10;
  const f = Math.min(1, t / 5);
  const burst = f - Math.sin(2 * Math.PI * f) / (2 * Math.PI);
  return gates[leg] + t * cruise + (165 - 10 * cruise) * burst;
}

export function roadX(s) {
  return 15 * Math.sin((s - 28) / 52) + 5 * Math.sin((s + 24) / 27);
}

export function elevation(s) {
  return 19 - 0.053 * s - 4.7 * Math.sin((s - 8) / 42);
}

export function heading(s) {
  return -Math.atan(roadX(s + 0.5) - roadX(s - 0.5));
}

export function incline(s) {
  return Math.atan((elevation(s + 0.5) - elevation(s - 0.5)) * Math.cos(heading(s)));
}
