import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'tmp', 'word_arena_raw');
const OUT_FIGHTERS_DIR = path.join(ROOT, 'public', 'assets', 'word-arena', 'fighters');
const OUT_STAGES_DIR = path.join(ROOT, 'public', 'assets', 'word-arena', 'stages');

const STAGE_FILES = [
  { raw: 'wutai_altar_bg.jpg', out: 'wutai_altar_bg.webp' },
  { raw: 'wutai_altar_bg_night.jpg', out: 'wutai_altar_bg_night.webp' },
  { raw: 'stage_forest.jpg', out: 'stage_forest.webp' },
  { raw: 'stage_canyon.jpg', out: 'stage_canyon.webp' },
];

const FIGHTER_SHEETS = [
  {
    id: 'rukai_warrior',
    combatFile: 'rukai_warrior_combat.jpg',
    reactFile: 'rukai_warrior_react.jpg',
  },
  {
    id: 'deer_walker',
    combatFile: 'deer_walker_combat.jpg',
    reactFile: 'deer_walker_react.jpg',
  },
  {
    id: 'boar_warrior',
    combatFile: 'boar_warrior_combat.jpg',
    reactFile: 'boar_warrior_react.jpg',
  },
  {
    id: 'leopard_god',
    combatFile: 'leopard_god_combat.jpg',
    reactFile: 'leopard_god_react.jpg',
  },
  {
    id: 'rukai_maiden',
    combatFile: 'rukai_maiden_combat.jpg',
    reactFile: 'rukai_maiden_react.jpg',
    flopPoses: ['defeat'],
    poseCrop: {
      hit_light: {
        topRatio: 0.01,
        bottomRatio: 0.495,
        leftRatio: 0.01,
        rightRatio: 0.49,
        keepLargestComponent: true,
      },
      victory: {
        topRatio: 0.425,
        bottomRatio: 0.995,
        leftRatio: 0.01,
        rightRatio: 0.49,
        keepBottomHalfAnchor: true,
      },
    },
  },
  {
    id: 'bear_titan',
    combatFile: 'bear_titan_combat.jpg',
    reactFile: 'bear_titan_react.jpg',
  },
  {
    id: 'squirrel_scout',
    combatFile: 'squirrel_scout_combat.jpg',
    reactFile: 'squirrel_scout_react.jpg',
  },
  {
    id: 'viper_priest',
    combatFile: 'viper_priest_combat.jpg',
    reactFile: 'viper_priest_react.jpg',
    strictChromaFlood: true,
    flopPoses: ['defeat'],
    poseCrop: {
      atk_heavy: {
        topRatio: 0.505,
        bottomRatio: 0.995,
        leftRatio: 0.01,
        rightRatio: 0.495,
        keepLargestComponent: true,
      },
      atk_super: {
        topRatio: 0.505,
        bottomRatio: 0.995,
        leftRatio: 0.462,
        rightRatio: 0.995,
        clearTopLeftCorner: { maxXRatio: 0.08, maxYRatio: 0.55 },
      },
      hit_light: {
        topRatio: 0.01,
        bottomRatio: 0.495,
        leftRatio: 0.01,
        rightRatio: 0.485,
        keepLargestComponent: true,
      },
      victory: {
        topRatio: 0.425,
        bottomRatio: 0.995,
        leftRatio: 0.01,
        rightRatio: 0.49,
        keepBottomHalfAnchor: true,
      },
    },
  },
];

const QUADRANTS = [
  { row: 0, col: 0, combatPose: 'idle', reactPose: 'hit_light' },
  { row: 0, col: 1, combatPose: 'atk_light', reactPose: 'hit_heavy' },
  { row: 1, col: 0, combatPose: 'atk_heavy', reactPose: 'victory' },
  { row: 1, col: 1, combatPose: 'atk_super', reactPose: 'defeat' },
];

const CELL_CANVAS_SIZE = 520;

function isStrictChromaGreen(r, g, b) {
  const maxRB = Math.max(r, b);
  const diff = g - maxRB;
  // Interior punch-out must only match true neon chroma green (#00FF00),
  // preserving jade/emerald scales, belts, and glowing cyan energy effects.
  return g >= 185 && r <= 95 && b <= 95 && diff >= 85;
}

function isChromaGreen(r, g, b) {
  const maxRB = Math.max(r, b);
  const diff = g - maxRB;
  if (g >= 130 && diff >= 48) return true;
  if (g >= 95 && diff >= 38 && r < 110 && b < 110) return true;
  return false;
}

function isNearGreenEdge(r, g, b) {
  const maxRB = Math.max(r, b);
  return g >= 80 && g - maxRB >= 22;
}

/**
 * Remove both exterior chroma-green (via border flood-fill) and enclosed interior
 * chroma-green pockets (trapped between arms, spears, and slash arcs),
 * then apply edge despill + gentle alpha feathering + stray island cleanup.
 */
function removeChromaGreenFlood(rgbaBuffer, width, height, strictOnly = false) {
  const total = width * height;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const p = idx * 4;
    const match = strictOnly
      ? isStrictChromaGreen(rgbaBuffer[p], rgbaBuffer[p + 1], rgbaBuffer[p + 2])
      : isChromaGreen(rgbaBuffer[p], rgbaBuffer[p + 1], rgbaBuffer[p + 2]);
    if (match) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < width) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < height) tryEnqueue(x, y + 1);
  }

  // Also clear enclosed bright chroma-green pockets trapped inside weapon/limb loops
  for (let i = 0; i < total; i++) {
    if (bgMask[i]) {
      rgbaBuffer[i * 4 + 3] = 0;
      continue;
    }
    const p = i * 4;
    if (isStrictChromaGreen(rgbaBuffer[p], rgbaBuffer[p + 1], rgbaBuffer[p + 2])) {
      rgbaBuffer[p + 3] = 0;
    }
  }

  // 2-pass edge fringe cleanup & green despill on pixels touching transparent background
  for (let pass = 0; pass < 2; pass++) {
    const toFade = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const p = idx * 4;
        if (rgbaBuffer[p + 3] === 0) continue;
        const touchesBg =
          rgbaBuffer[(idx - 1) * 4 + 3] === 0 ||
          rgbaBuffer[(idx + 1) * 4 + 3] === 0 ||
          rgbaBuffer[(idx - width) * 4 + 3] === 0 ||
          rgbaBuffer[(idx + width) * 4 + 3] === 0;
        if (!touchesBg) continue;

        const r = rgbaBuffer[p];
        const g = rgbaBuffer[p + 1];
        const b = rgbaBuffer[p + 2];
        if (isNearGreenEdge(r, g, b)) {
          toFade.push(idx);
        }
      }
    }
    for (const idx of toFade) {
      const p = idx * 4;
      if (pass === 0) {
        rgbaBuffer[p + 3] = 0;
      } else {
        rgbaBuffer[p + 1] = Math.min(rgbaBuffer[p + 1], Math.max(rgbaBuffer[p], rgbaBuffer[p + 2]));
        rgbaBuffer[p + 3] = Math.round(rgbaBuffer[p + 3] * 0.55);
      }
    }
  }

  // Despill remaining slight green tint on outer 1px silhouette
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      if (rgbaBuffer[p + 3] === 0) continue;
      const touchesBg =
        rgbaBuffer[(idx - 1) * 4 + 3] === 0 ||
        rgbaBuffer[(idx + 1) * 4 + 3] === 0 ||
        rgbaBuffer[(idx - width) * 4 + 3] === 0 ||
        rgbaBuffer[(idx + width) * 4 + 3] === 0;
      if (touchesBg) {
        const maxRB = Math.max(rgbaBuffer[p], rgbaBuffer[p + 2]);
        if (rgbaBuffer[p + 1] > maxRB + 10) {
          rgbaBuffer[p + 1] = maxRB + 4;
        }
      }
    }
  }

  // Remove tiny isolated opaque islands (JPEG noise specks < 40 pixels)
  const solidVisited = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (rgbaBuffer[i * 4 + 3] === 0 || solidVisited[i]) continue;
    const comp = [];
    const q = [i];
    solidVisited[i] = 1;
    let qh = 0;
    while (qh < q.length) {
      const cur = q[qh++];
      comp.push(cur);
      const cx = cur % width;
      const cy = (cur - cx) / width;
      const neighbors = [];
      if (cx > 0) neighbors.push(cur - 1);
      if (cx + 1 < width) neighbors.push(cur + 1);
      if (cy > 0) neighbors.push(cur - width);
      if (cy + 1 < height) neighbors.push(cur + width);
      for (const n of neighbors) {
        if (!solidVisited[n] && rgbaBuffer[n * 4 + 3] > 0) {
          solidVisited[n] = 1;
          q.push(n);
        }
      }
    }
    if (comp.length < 450) {
      for (const idx of comp) {
        rgbaBuffer[idx * 4 + 3] = 0;
      }
    }
  }
}

function findBoundingBox(rgbaBuffer, width, height) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgbaBuffer[(y * width + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

function discardUpperEdgeFragments(rgbaBuffer, width, height) {
  const total = width * height;
  const visited = new Uint8Array(total);
  const cutoffY = Math.round(height * 0.48);

  for (let i = 0; i < total; i++) {
    if (rgbaBuffer[i * 4 + 3] === 0 || visited[i]) continue;
    const comp = [];
    const q = [i];
    visited[i] = 1;
    let maxY = 0;
    let qh = 0;
    while (qh < q.length) {
      const cur = q[qh++];
      comp.push(cur);
      const cx = cur % width;
      const cy = (cur - cx) / width;
      if (cy > maxY) maxY = cy;
      if (cx > 0 && !visited[cur - 1] && rgbaBuffer[(cur - 1) * 4 + 3] > 0) {
        visited[cur - 1] = 1;
        q.push(cur - 1);
      }
      if (cx + 1 < width && !visited[cur + 1] && rgbaBuffer[(cur + 1) * 4 + 3] > 0) {
        visited[cur + 1] = 1;
        q.push(cur + 1);
      }
      if (cy > 0 && !visited[cur - width] && rgbaBuffer[(cur - width) * 4 + 3] > 0) {
        visited[cur - width] = 1;
        q.push(cur - width);
      }
      if (cy + 1 < height && !visited[cur + width] && rgbaBuffer[(cur + width) * 4 + 3] > 0) {
        visited[cur + width] = 1;
        q.push(cur + width);
      }
    }
    if (maxY < cutoffY) {
      for (const idx of comp) {
        rgbaBuffer[idx * 4 + 3] = 0;
      }
    }
  }
}

function keepOnlyLargestComponent(rgbaBuffer, width, height) {
  const total = width * height;
  const visited = new Uint8Array(total);
  const comps = [];

  for (let i = 0; i < total; i++) {
    if (rgbaBuffer[i * 4 + 3] === 0 || visited[i]) continue;
    const comp = [];
    const q = [i];
    visited[i] = 1;
    let qh = 0;
    while (qh < q.length) {
      const cur = q[qh++];
      comp.push(cur);
      const cx = cur % width;
      const cy = (cur - cx) / width;
      if (cx > 0 && !visited[cur - 1] && rgbaBuffer[(cur - 1) * 4 + 3] > 0) {
        visited[cur - 1] = 1;
        q.push(cur - 1);
      }
      if (cx + 1 < width && !visited[cur + 1] && rgbaBuffer[(cur + 1) * 4 + 3] > 0) {
        visited[cur + 1] = 1;
        q.push(cur + 1);
      }
      if (cy > 0 && !visited[cur - width] && rgbaBuffer[(cur - width) * 4 + 3] > 0) {
        visited[cur - width] = 1;
        q.push(cur - width);
      }
      if (cy + 1 < height && !visited[cur + width] && rgbaBuffer[(cur + width) * 4 + 3] > 0) {
        visited[cur + width] = 1;
        q.push(cur + width);
      }
    }
    comps.push(comp);
  }

  if (comps.length <= 1) return;
  comps.sort((a, b) => b.length - a.length);
  for (let c = 1; c < comps.length; c++) {
    for (const idx of comps[c]) {
      rgbaBuffer[idx * 4 + 3] = 0;
    }
  }
}

async function processSheet(sheetPath, fighterOutDir, isCombatSheet, options = {}) {
  const meta = await sharp(sheetPath).metadata();
  const halfW = Math.floor(meta.width / 2);
  const halfH = Math.floor(meta.height / 2);
  const insetX = Math.round(halfW * 0.015);
  const insetY = Math.round(halfH * 0.015);
  const flopSet = new Set(options.flopPoses || []);
  const poseCropMap = options.poseCrop || {};

  const outputs = [];

  for (const q of QUADRANTS) {
    const poseName = isCombatSheet ? q.combatPose : q.reactPose;
    const customCrop = poseCropMap[poseName];
    const extractLeft = customCrop
      ? Math.max(0, Math.round(customCrop.leftRatio * meta.width))
      : q.col * halfW + insetX;
    const extractTop = customCrop
      ? Math.max(0, Math.round(customCrop.topRatio * meta.height))
      : q.row * halfH + insetY;
    const extractWidth = customCrop
      ? Math.min(meta.width - extractLeft, Math.round((customCrop.rightRatio - customCrop.leftRatio) * meta.width))
      : halfW - insetX * 2;
    const extractHeight = customCrop
      ? Math.min(meta.height - extractTop, Math.round((customCrop.bottomRatio - customCrop.topRatio) * meta.height))
      : halfH - insetY * 2;

    const { data, info } = await sharp(sheetPath)
      .extract({
        left: extractLeft,
        top: extractTop,
        width: extractWidth,
        height: extractHeight,
      })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (customCrop?.clearTopLeftCorner) {
      const maxX = Math.round(info.width * customCrop.clearTopLeftCorner.maxXRatio);
      const maxY = Math.round(info.height * customCrop.clearTopLeftCorner.maxYRatio);
      for (let y = 0; y < maxY; y += 1) {
        for (let x = 0; x < maxX; x += 1) {
          const p = (y * info.width + x) * 4;
          data[p] = 0;
          data[p + 1] = 255;
          data[p + 2] = 0;
          data[p + 3] = 0;
        }
      }
    }
    removeChromaGreenFlood(data, info.width, info.height, Boolean(options.strictChromaFlood));
    if (customCrop?.keepBottomHalfAnchor) {
      discardUpperEdgeFragments(data, info.width, info.height);
    }
    if (customCrop?.keepLargestComponent) {
      keepOnlyLargestComponent(data, info.width, info.height);
    }
    const bbox = findBoundingBox(data, info.width, info.height);
    if (!bbox) {
      throw new Error(`Empty bounding box for ${sheetPath} (${poseName})`);
    }

    const croppedBuf = await sharp(data, {
      raw: { width: info.width, height: info.height, channels: 4 },
    })
      .extract(bbox)
      .png()
      .toBuffer();

    const maxInnerW = CELL_CANVAS_SIZE - 24;
    const maxInnerH = CELL_CANVAS_SIZE - 24;
    const scale = Math.min(maxInnerW / bbox.width, maxInnerH / bbox.height, 1);
    const resizedW = Math.max(1, Math.round(bbox.width * scale));
    const resizedH = Math.max(1, Math.round(bbox.height * scale));

    let posePipeline = sharp(croppedBuf).resize(resizedW, resizedH, { fit: 'fill' });
    if (flopSet.has(poseName)) {
      posePipeline = posePipeline.flop();
    }
    const resizedBuf = await posePipeline.png().toBuffer();

    const compositeLeft = Math.round((CELL_CANVAS_SIZE - resizedW) / 2);
    const compositeTop = Math.max(8, CELL_CANVAS_SIZE - resizedH - 10);

    const outPath = path.join(fighterOutDir, `${poseName}.webp`);
    await sharp({
      create: {
        width: CELL_CANVAS_SIZE,
        height: CELL_CANVAS_SIZE,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: resizedBuf, left: compositeLeft, top: compositeTop }])
      .webp({ quality: 92, alphaQuality: 95 })
      .toFile(outPath);

    outputs.push({ poseName, outPath, bbox, resizedW, resizedH });
  }

  return outputs;
}

async function buildContactSheet(allPoses) {
  // All processed fighters x 8 poses on dark checkerboard-like slate background
  const thumbW = 160;
  const thumbH = 160;
  const cols = 8;
  const rows = Math.max(1, allPoses.length);
  const composites = [];

  for (let r = 0; r < allPoses.length; r++) {
    const poses = allPoses[r];
    for (let c = 0; c < poses.length; c++) {
      const thumb = await sharp(poses[c].outPath)
        .resize(thumbW - 8, thumbH - 8, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
      composites.push({
        input: thumb,
        left: c * thumbW + 4,
        top: r * thumbH + 4,
      });
    }
  }

  const sheetPath = path.join(RAW_DIR, 'contact_sheet.png');
  await sharp({
    create: {
      width: cols * thumbW,
      height: rows * thumbH,
      channels: 4,
      background: { r: 28, g: 34, b: 48, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(sheetPath);

  return sheetPath;
}

async function main() {
  await fs.mkdir(OUT_FIGHTERS_DIR, { recursive: true });
  await fs.mkdir(OUT_STAGES_DIR, { recursive: true });

  // Process available stage backgrounds
  for (const stage of STAGE_FILES) {
    const bgInput = path.join(RAW_DIR, stage.raw);
    try {
      await fs.access(bgInput);
    } catch {
      console.log(`Stage skipped (not present yet): ${stage.raw}`);
      continue;
    }
    const bgOut = path.join(OUT_STAGES_DIR, stage.out);
    await sharp(bgInput)
      .resize(1280, 720, { fit: 'cover' })
      .webp({ quality: 90 })
      .toFile(bgOut);
    console.log(`Stage saved: ${bgOut}`);
  }

  const allFighterPoses = [];
  for (const fighter of FIGHTER_SHEETS) {
    const combatPath = path.join(RAW_DIR, fighter.combatFile);
    try {
      await fs.access(combatPath);
    } catch {
      console.log(`Fighter skipped (combat sheet not present yet): ${fighter.id}`);
      continue;
    }

    const outDir = path.join(OUT_FIGHTERS_DIR, fighter.id);
    await fs.mkdir(outDir, { recursive: true });

    const combatPoses = await processSheet(combatPath, outDir, true, fighter);
    const reactPath = path.join(RAW_DIR, fighter.reactFile);
    let reactPoses = [];
    try {
      await fs.access(reactPath);
      reactPoses = await processSheet(reactPath, outDir, false, fighter);
    } catch {
      const idleSrc = path.join(outDir, 'idle.webp');
      const superSrc = path.join(outDir, 'atk_super.webp');
      const fallbackTargets = [
        { poseName: 'hit_light', src: idleSrc },
        { poseName: 'hit_heavy', src: idleSrc },
        { poseName: 'victory', src: superSrc },
        { poseName: 'defeat', src: idleSrc },
      ];
      for (const item of fallbackTargets) {
        const dest = path.join(outDir, `${item.poseName}.webp`);
        await fs.copyFile(item.src, dest);
        reactPoses.push({ poseName: item.poseName, outPath: dest });
      }
      console.log(`React sheet missing for ${fighter.id}; mirrored combat poses as temporary fallback.`);
    }

    const combined = [...combatPoses, ...reactPoses];
    allFighterPoses.push(combined);
    console.log(`Processed ${fighter.id}: ${combined.map((p) => p.poseName).join(', ')}`);
  }

  const contactPath = await buildContactSheet(allFighterPoses);
  console.log(`Contact sheet saved: ${contactPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
