/**
 * Data-driven Castle Configuration Table.
 * All dimensions, pedestals, archer slots, cover slots, and block grids
 * are computed from this table.
 */

export const REF_SCREEN_W = 640;
export const GROUND_Y = 384; // Baseline ground Y in world coordinates
export const LEFT_CASTLE_X = 88; // Left edge of left castle (leaves room for pedestal & signpost)

export const CASTLE_TYPES = {
  squat: {
    id: 'squat',
    nameZh: '矮厚堡壘',
    nameEn: 'Squat Bastion',
    cols: 7,
    rows: 4,
    blockW: 34,
    blockH: 27,
    baseH: 0,
    pedestalType: 'moat', // Moat + wooden bridge + reeds
    blockHp: 2, // 28 * 2 = 56 + covers
    moatWidth: 56,
    archerSlots: [
      // Merlons / battlements top
      { id: 's0', rx: 0.10, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's1', rx: 0.24, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's2', rx: 0.38, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's3', rx: 0.52, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's4', rx: 0.66, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's5', rx: 0.80, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's6', rx: 0.92, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      // Arrow slits & gate wall
      { id: 's7', rx: 0.22, ryRatio: 0.48, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's8', rx: 0.50, ryRatio: 0.48, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's9', rx: 0.78, ryRatio: 0.48, coverKind: 'gateWall', coverHp: 5 },
    ],
  },
  standard: {
    id: 'standard',
    nameZh: '標準石城',
    nameEn: 'Standard Keep',
    cols: 6,
    rows: 5,
    blockW: 34,
    blockH: 27,
    baseH: 14,
    pedestalType: 'terrace', // Slate stone terrace
    blockHp: 2, // 30 * 2 = 60
    moatWidth: 0,
    archerSlots: [
      { id: 's0', rx: 0.12, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's1', rx: 0.28, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's2', rx: 0.44, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's3', rx: 0.60, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's4', rx: 0.76, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's5', rx: 0.90, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's6', rx: 0.24, ryRatio: 0.45, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's7', rx: 0.50, ryRatio: 0.45, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's8', rx: 0.76, ryRatio: 0.45, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's9', rx: 0.88, ryRatio: 0.78, coverKind: 'gateWall', coverHp: 5 },
    ],
  },
  tower: {
    id: 'tower',
    nameZh: '高塔要塞',
    nameEn: 'High Citadel',
    cols: 5,
    rows: 7,
    blockW: 34,
    blockH: 27,
    baseH: 44,
    pedestalType: 'rock', // Rocky base + stone steps
    blockHp: 2, // 35 * 2 = 70
    moatWidth: 0,
    archerSlots: [
      { id: 's0', rx: 0.14, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's1', rx: 0.34, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's2', rx: 0.54, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's3', rx: 0.74, ryTop: true, coverKind: 'turret', coverHp: 5 },
      { id: 's4', rx: 0.90, ryTop: true, coverKind: 'merlon', coverHp: 4 },
      { id: 's5', rx: 0.25, ryRatio: 0.32, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's6', rx: 0.75, ryRatio: 0.32, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's7', rx: 0.25, ryRatio: 0.62, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's8', rx: 0.75, ryRatio: 0.62, coverKind: 'arrowSlit', coverHp: 5 },
      { id: 's9', rx: 0.50, ryRatio: 0.82, coverKind: 'gateWall', coverHp: 5 },
    ],
  },
};

export const CASTLE_TYPE_KEYS = Object.keys(CASTLE_TYPES);

export function getCastleGeometry(typeId, xStart, groundY = GROUND_Y) {
  const cfg = CASTLE_TYPES[typeId] || CASTLE_TYPES.standard;
  const width = cfg.cols * cfg.blockW;
  const bodyH = cfg.rows * cfg.blockH;
  const bodyBottom = groundY - cfg.baseH;
  const bodyTop = bodyBottom - bodyH;
  return {
    cfg,
    x: xStart,
    groundY,
    width,
    bodyH,
    baseH: cfg.baseH,
    bodyTop,
    bodyBottom,
    totalH: cfg.baseH + bodyH,
    centerX: xStart + width / 2,
    centerY: bodyTop + bodyH / 2,
  };
}
