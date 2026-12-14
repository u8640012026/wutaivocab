// Pure 2:1 isometric projection math and facing-arc geometry (no DOM/React dependencies)

export const DIRS = ['sw', 'se', 'nw', 'ne'];

export const DIR_DELTA = {
  se: { dc: 1, dr: 0 },  // screen down-right
  sw: { dc: 0, dr: 1 },  // screen down-left
  nw: { dc: -1, dr: 0 }, // screen up-left
  ne: { dc: 0, dr: -1 }  // screen up-right
};

export const DIR_META = {
  sw: { labelZh: '左下 ↙', labelEn: 'SW ↙', arrow: '↙' },
  se: { labelZh: '右下 ↘', labelEn: 'SE ↘', arrow: '↘' },
  nw: { labelZh: '左上 ↖', labelEn: 'NW ↖', arrow: '↖' },
  ne: { labelZh: '右上 ↗', labelEn: 'NE ↗', arrow: '↗' }
};

/**
 * Compute isometric board layout so the cols x rows diamond fits cleanly
 * inside the meadow portion of lakeside_bg.webp with zero black bars or scroll.
 */
export function computeBoardLayout(width, height, cols = 6, rows = 6, isMobilePortrait = false) {
  const safeW = Math.max(240, Number(width) || 960);
  const safeH = Math.max(200, Number(height) || 540);

  // Total diamond width = ((cols + rows) / 2) * tw
  // Total diamond height = ((cols + rows) / 2) * (tw / 2)
  const span = (cols + rows) / 2;
  const maxBoardW = safeW * (isMobilePortrait ? 0.92 : 0.78);
  const maxBoardH = safeH * (isMobilePortrait ? 0.56 : 0.52);

  const twFromW = maxBoardW / span;
  const twFromH = (maxBoardH * 2) / span;
  const tw = Math.max(36, Math.min(twFromW, twFromH));
  const th = tw / 2;

  const boardW = span * tw;
  const boardH = span * th;

  // Offset (ox, oy) is top corner of tile (0, 0).
  // Shift diamond into lower-middle meadow (~52%..95% of height on desktop/iPad).
  const ox = (safeW - boardW) / 2 + (rows * tw) / 2;
  const bottomMargin = Math.max(14, safeH * (isMobilePortrait ? 0.05 : 0.06));
  const topCandidate = safeH - boardH - bottomMargin;
  const minTop = safeH * (isMobilePortrait ? 0.24 : 0.34);
  const oy = Math.max(minTop, topCandidate);

  return { ox, oy, tw, th, cols, rows };
}

export function tileTop(col, row, layout) {
  const { ox, oy, tw, th } = layout;
  return {
    x: ox + ((col - row) * tw) / 2,
    y: oy + ((col + row) * th) / 2
  };
}

export function tileCenter(col, row, layout) {
  const top = tileTop(col, row, layout);
  return { x: top.x, y: top.y + layout.th / 2 };
}

export function tileDiamondPoints(col, row, layout) {
  const top = tileTop(col, row, layout);
  const { tw, th } = layout;
  return [
    { x: top.x, y: top.y },
    { x: top.x + tw / 2, y: top.y + th / 2 },
    { x: top.x, y: top.y + th },
    { x: top.x - tw / 2, y: top.y + th / 2 }
  ];
}

export function screenToTile(sx, sy, layout) {
  const { ox, oy, tw, th } = layout;
  const a = (sx - ox) / (tw / 2);
  const b = (sy - oy) / (th / 2);
  return {
    col: Math.floor((a + b) / 2),
    row: Math.floor((b - a) / 2)
  };
}

export function inBounds(col, row, cols = 6, rows = 6) {
  return col >= 0 && row >= 0 && col < cols && row < rows;
}

export function manhattan(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

export function tileKey(col, row) {
  return `${col},${row}`;
}

export function getDirectionBetween(from, to, fallback = 'sw') {
  if (!from || !to) return fallback;
  const dc = to.col - from.col;
  const dr = to.row - from.row;
  if (dc === 0 && dr === 0) return fallback;

  if (Math.abs(dc) >= Math.abs(dr)) {
    return dc > 0 ? 'se' : 'nw';
  }
  return dr > 0 ? 'sw' : 'ne';
}

/**
 * Determine whether attacker strikes defender's front (1.0x), side (1.2x), or back (1.5x).
 */
export function getRelativeAttackArc(attackerPos, defenderPos, defenderFacing = 'sw') {
  if (!attackerPos || !defenderPos) {
    return { arc: 'front', multiplier: 1.0, canCounterByArc: true };
  }
  const dx = attackerPos.col - defenderPos.col;
  const dy = attackerPos.row - defenderPos.row;
  const f = DIR_DELTA[defenderFacing] || DIR_DELTA.sw;

  const dot = dx * f.dc + dy * f.dr;
  const perp = Math.abs(dx * f.dr - dy * f.dc);

  if (dot < 0 && Math.abs(dot) > perp) {
    return { arc: 'back', multiplier: 1.5, canCounterByArc: false };
  }
  if (dot > 0 && dot > perp) {
    return { arc: 'front', multiplier: 1.0, canCounterByArc: true };
  }
  return { arc: 'side', multiplier: 1.2, canCounterByArc: true };
}
