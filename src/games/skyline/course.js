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
  'hwg_b1_4',
  'hwg_b1_5',
  'hwg_b1_10',
  'hwg_b1_11',
  'hwg_b1_27',
  'hwg_b3_45',
  'hwg_b3_46',
  'hwg_b3_56',
  'hwg_b3_58',
  'hwg_b3_59',
  'hwg_b3_67',
  'hwg_b3_84',
  'hwg_b3_85',
  'hwg_b3_95',
  'hwg_b3_97',
  'hwg_b3_111',
  'hwg_b3_114',
  'hwg_b5_120',
  'hwg_b5_121',
  'hwg_b5_129',
  'hwg_b5_131',
  'hwg_b5_132',
]);
const pool = HERE_WE_GO_MCQ_BANK.filter((q) => ids.has(q.id));

function sample(items) {
  return items.splice(Math.floor(Math.random() * items.length), 1)[0];
}

export function newRound(size = count) {
  const available = [...pool];
  let previous = 1;
  return Array.from({ length: size }, () => {
    const q = sample(available);
    for (let j = available.length - 1; j >= 0; j--)
      if (available[j].question === q.question) available.splice(j, 1);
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
export const rampLength = 104;
export function createCourse() {
  let bends, hill, launch;
  function setLaunch(s) {
    launch = s;
  }
  function rollCourse() {
    launch = undefined;
    bends = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
    hill = 54 + Math.random() * 12;
  }
  rollCourse();
  function roadBase(s) {
    return (
      16 * Math.sin(s / 86 + bends[0]) +
      7 * Math.sin(s / 46 + bends[1]) +
      2.5 * Math.sin(s / 34 + bends[2])
    );
  }
  function ground(s) {
    return 11 - 6.4 * Math.sin(s / hill - 0.4) + 2.8 * Math.sin(s / 102 + bends[3]);
  }
  // Match the existing road tangent, ease out the turn and climb into the jump.
  function roadX(s) {
    if (!(s > launch)) return roadBase(s);
    const d = s - launch;
    return (
      roadBase(launch) + (roadBase(launch + 0.5) - roadBase(launch - 0.5)) * d * Math.exp(-d / 32)
    );
  }

  function elevation(s) {
    if (!(s > launch)) return ground(s);
    const d = s - launch,
      r = Math.min(d, rampLength),
      fly = Math.max(0, d - rampLength);
    const grade = ground(launch + 0.5) - ground(launch - 0.5);
    return (
      ground(launch) +
      grade * d * Math.exp(-d / 40) +
      0.0027 * r * r +
      fly * (0.0054 * r - 0.00054 * fly)
    );
  }
  function heading(s) {
    return -Math.atan(roadX(s + 0.5) - roadX(s - 0.5));
  }
  function incline(s) {
    return Math.atan((elevation(s + 0.5) - elevation(s - 0.5)) * Math.cos(heading(s)));
  }

  return { setLaunch, rollCourse, roadX, elevation, heading, incline };
}
export const { setLaunch, rollCourse, roadX, elevation, heading, incline } = createCourse();
