import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'tmp', 'word_arena_raw');
const OUT_FIGHTERS_DIR = path.join(ROOT, 'public', 'assets', 'word-arena', 'fighters');
const OUT_STAGES_DIR = path.join(ROOT, 'public', 'assets', 'word-arena', 'stages');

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
  if (g >= 135 && diff >= 46) return true;
  if (g >= 100 && diff >= 42 && r < 105 && b < 105) return true;
  return false;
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
function removeChromaGreenFlood(rgbaBuffer, width, height) {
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
    if (isChromaGreen(rgbaBuffer[p], rgbaBuffer[p + 1], rgbaBuffer[p + 2])) {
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

async function processSheet(sheetPath, fighterOutDir, isCombatSheet) {
  const meta = await sharp(sheetPath).metadata();
  const halfW = Math.floor(meta.width / 2);
  const halfH = Math.floor(meta.height / 2);
  const insetX = Math.round(halfW * 0.015);
  const insetY = Math.round(halfH * 0.015);

  const outputs = [];

  for (const q of QUADRANTS) {
    const poseName = isCombatSheet ? q.combatPose : q.reactPose;
    const extractLeft = q.col * halfW + insetX;
    const extractTop = q.row * halfH + insetY;
    const extractWidth = halfW - insetX * 2;
    const extractHeight = halfH - insetY * 2;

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

    removeChromaGreenFlood(data, info.width, info.height);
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

    const resizedBuf = await sharp(croppedBuf)
      .resize(resizedW, resizedH, { fit: 'fill' })
      .png()
      .toBuffer();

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
  // 4 fighters x 8 poses = 32 cells on dark checkerboard-like slate background
  const thumbW = 160;
  const thumbH = 160;
  const cols = 8;
  const rows = 4;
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

  // Process stage background
  const bgInput = path.join(RAW_DIR, 'wutai_altar_bg.jpg');
  const bgOut = path.join(OUT_STAGES_DIR, 'wutai_altar_bg.webp');
  await sharp(bgInput)
    .resize(1280, 720, { fit: 'cover' })
    .webp({ quality: 90 })
    .toFile(bgOut);
  console.log(`Stage saved: ${bgOut}`);

  const allFighterPoses = [];
  for (const fighter of FIGHTER_SHEETS) {
    const outDir = path.join(OUT_FIGHTERS_DIR, fighter.id);
    await fs.mkdir(outDir, { recursive: true });

    const combatPoses = await processSheet(path.join(RAW_DIR, fighter.combatFile), outDir, true);
    const reactPath = path.join(RAW_DIR, fighter.reactFile);
    let reactPoses = [];
    try {
      await fs.access(reactPath);
      reactPoses = await processSheet(reactPath, outDir, false);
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
