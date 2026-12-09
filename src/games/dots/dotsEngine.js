/**
 * Slate Dots & Boxes (石板圍地盤) — 4×4 Grid Engine
 *
 * Rules:
 * - 4×4 boxes (5×5 dots).
 * - 1 random box is disabled ("註銷格") with all 4 surrounding edges locked & drawn.
 *   Remaining 15 playable boxes = odd number (guaranteed no tie).
 * - 3 random additional edges are pre-drawn, NOT overlapping the disabled box's 4 edges,
 *   and NOT forming any "U-shape" (every playable box starts with <= 2 drawn edges).
 */

export const GRID_SIZE = 4; // 4x4 boxes, 5x5 dots

export function getBoxEdges(r, c) {
  return [
    `h-${r}-${c}`,     // top
    `h-${r + 1}-${c}`, // bottom
    `v-${r}-${c}`,     // left
    `v-${r}-${c + 1}`, // right
  ];
}

export function getAllEdgeKeys() {
  const keys = [];
  for (let r = 0; r <= GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      keys.push(`h-${r}-${c}`);
    }
  }
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c <= GRID_SIZE; c++) {
      keys.push(`v-${r}-${c}`);
    }
  }
  return keys;
}

export function getAdjacentBoxes(edgeKey) {
  const [type, rStr, cStr] = edgeKey.split('-');
  const r = Number(rStr);
  const c = Number(cStr);
  const boxes = [];
  if (type === 'h') {
    if (r > 0) boxes.push({ r: r - 1, c });
    if (r < GRID_SIZE) boxes.push({ r, c });
  } else {
    if (c > 0) boxes.push({ r, c: c - 1 });
    if (c < GRID_SIZE) boxes.push({ r, c });
  }
  return boxes;
}

export function countBoxEdges(edges, r, c) {
  return getBoxEdges(r, c).reduce((acc, k) => acc + (edges[k] ? 1 : 0), 0);
}

export function areAdjacentDots(dotA, dotB) {
  if (!dotA || !dotB) return false;
  const dr = Math.abs(dotA.r - dotB.r);
  const dc = Math.abs(dotA.c - dotB.c);
  return dr + dc === 1;
}

export function dotsToEdgeKey(dotA, dotB) {
  if (!areAdjacentDots(dotA, dotB)) return null;
  if (dotA.r === dotB.r) {
    return `h-${dotA.r}-${Math.min(dotA.c, dotB.c)}`;
  }
  return `v-${Math.min(dotA.r, dotB.r)}-${dotA.c}`;
}

export function createInitialBoard() {
  // 1. Pick 1 random disabled box
  const disabledR = Math.floor(Math.random() * GRID_SIZE);
  const disabledC = Math.floor(Math.random() * GRID_SIZE);
  const disabledKey = `${disabledR}-${disabledC}`;
  const disabledEdges = new Set(getBoxEdges(disabledR, disabledC));

  const edges = {};
  for (const k of disabledEdges) {
    edges[k] = 'locked';
  }

  // 2. Pick 3 random edges not overlapping disabledEdges and not creating any U-shape (3+ edges)
  const candidates = getAllEdgeKeys().filter((k) => !disabledEdges.has(k));
  // Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  let added = 0;
  for (const edgeKey of candidates) {
    if (added >= 3) break;
    const adj = getAdjacentBoxes(edgeKey);
    const wouldCreateU = adj.some(({ r, c }) => {
      if (r === disabledR && c === disabledC) return false;
      return countBoxEdges(edges, r, c) + 1 >= 3;
    });
    if (!wouldCreateU) {
      edges[edgeKey] = 'preset';
      added++;
    }
  }

  const boxes = {};
  boxes[disabledKey] = 'disabled';

  return {
    edges,
    boxes,
    disabledKey,
    totalPlayableBoxes: GRID_SIZE * GRID_SIZE - 1, // 15
  };
}

export function applyEdgeMove(board, edgeKey, player) {
  if (!edgeKey || board.edges[edgeKey]) {
    return { valid: false, completedBoxes: [], nextBoard: board };
  }

  const nextEdges = { ...board.edges, [edgeKey]: player };
  const nextBoxes = { ...board.boxes };
  const completedBoxes = [];

  for (const { r, c } of getAdjacentBoxes(edgeKey)) {
    const bKey = `${r}-${c}`;
    if (nextBoxes[bKey]) continue;
    if (countBoxEdges(nextEdges, r, c) === 4) {
      nextBoxes[bKey] = player;
      completedBoxes.push(bKey);
    }
  }

  return {
    valid: true,
    completedBoxes,
    nextBoard: {
      ...board,
      edges: nextEdges,
      boxes: nextBoxes,
    },
  };
}

export function getScores(board) {
  let p1 = 0;
  let p2 = 0;
  for (const val of Object.values(board.boxes)) {
    if (val === 'p1') p1++;
    else if (val === 'p2') p2++;
  }
  return { p1, p2, claimed: p1 + p2, remaining: board.totalPlayableBoxes - (p1 + p2) };
}

export function pickAiEdge(board) {
  const available = getAllEdgeKeys().filter((k) => !board.edges[k]);
  if (available.length === 0) return null;

  // Priority 1: Complete a box (3 edges -> 4 edges)
  const scoring = available.filter((k) =>
    getAdjacentBoxes(k).some(({ r, c }) => {
      const bKey = `${r}-${c}`;
      return !board.boxes[bKey] && countBoxEdges(board.edges, r, c) === 3;
    })
  );
  if (scoring.length > 0) {
    return scoring[Math.floor(Math.random() * scoring.length)];
  }

  // Priority 2: Safe edges that don't give the opponent a 3-edge U-shape
  const safe = available.filter((k) =>
    getAdjacentBoxes(k).every(({ r, c }) => {
      const bKey = `${r}-${c}`;
      if (board.boxes[bKey]) return true;
      return countBoxEdges(board.edges, r, c) < 2;
    })
  );
  if (safe.length > 0) {
    return safe[Math.floor(Math.random() * safe.length)];
  }

  // Priority 3: Random available edge
  return available[Math.floor(Math.random() * available.length)];
}
