import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'SRPG');
const COMBAT_DIR = 'C:\\Users\\user\\Documents\\chatgpt\\wutai-combat-sprites';
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'srpg');
const SPRITES_DIR = path.join(OUT_DIR, 'sprites');
const PORTRAITS_DIR = path.join(OUT_DIR, 'portraits');

fs.mkdirSync(SPRITES_DIR, { recursive: true });
fs.mkdirSync(PORTRAITS_DIR, { recursive: true });

const QUADRANTS = [
  { dir: 'sw', facing: 'SW', col: 0, row: 0 },
  { dir: 'se', facing: 'SE', col: 1, row: 0 },
  { dir: 'nw', facing: 'NW', col: 0, row: 1 },
  { dir: 'ne', facing: 'NE', col: 1, row: 1 }
];

const COMBAT_SHEETS = [
  { role: 'blade', pose: 'idle', sheetKey: 'blade-idle' },
  { role: 'blade', pose: 'windup', sheetKey: 'blade-windup' },
  { role: 'blade', pose: 'slash1', sheetKey: 'blade-slash-1' },
  { role: 'blade', pose: 'slash2', sheetKey: 'blade-slash-2' },
  { role: 'blade', pose: 'hit', sheetKey: 'blade-hit' },
  { role: 'singer', pose: 'idle', sheetKey: 'red-idle' },
  { role: 'singer', pose: 'cast', sheetKey: 'red-cast' },
  { role: 'singer', pose: 'hit', sheetKey: 'red-hit' },
  { role: 'sambar', pose: 'idle', sheetKey: 'sambar-idle' },
  { role: 'sambar', pose: 'cast', sheetKey: 'sambar-cast' },
  { role: 'sambar', pose: 'hit', sheetKey: 'sambar-hit' }
];

const LOCAL_IDLE_ROLES = [
  { id: 'frog', file: 'wutai-frog-four-directions.png' },
  { id: 'rabbit', file: 'wutai-rabbit-four-directions.png' }
];

async function findTightAlphaBox(srcPath, left, top, width, height) {
  const { data, info } = await sharp(srcPath)
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const a = data[(y * info.width + x) * info.channels + 3];
      if (a > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error(`Empty quadrant in ${srcPath}`);
  }

  const cropLeft = Math.max(0, minX - 2);
  const cropTop = Math.max(0, minY - 2);
  const cropRight = Math.min(info.width - 1, maxX + 2);
  const cropBottom = maxY;
  return {
    cropLeft,
    cropTop,
    cropW: cropRight - cropLeft + 1,
    cropH: cropBottom - cropTop + 1
  };
}

async function createPortraitFromBox(srcPath, quadLeft, quadTop, box, quadW, quadH, roleId) {
  const headH = Math.min(box.cropH, Math.max(box.cropW, Math.round(box.cropH * 0.48)));
  const headSize = Math.min(quadW, Math.max(box.cropW + 24, headH));
  const cx = box.cropLeft + Math.floor(box.cropW / 2);
  const pLeft = Math.max(0, Math.min(quadW - headSize, cx - Math.floor(headSize / 2)));
  const pTop = Math.max(0, Math.min(quadH - headSize, box.cropTop - 6));

  const headPng = await sharp(srcPath)
    .extract({
      left: quadLeft + pLeft,
      top: quadTop + pTop,
      width: headSize,
      height: headSize
    })
    .resize(160, 160, { fit: 'contain', background: { r: 245, g: 238, b: 222, alpha: 0 } })
    .png()
    .toBuffer();

  const portraitBgSvg = Buffer.from(
    `<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stop-color="#fdf6e4"/>
          <stop offset="100%" stop-color="#d8c39e"/>
        </radialGradient>
      </defs>
      <rect width="160" height="160" fill="url(#g)"/>
    </svg>`
  );

  const portraitOut = path.join(PORTRAITS_DIR, `${roleId}.webp`);
  await sharp(portraitBgSvg)
    .composite([{ input: headPng, gravity: 'center' }])
    .webp({ quality: 88, effort: 5 })
    .toFile(portraitOut);

  return `/assets/srpg/portraits/${roleId}.webp`;
}

async function processBackground() {
  const bgSrc = path.join(SRC_DIR, 'lakeside-background-nogrid.webp');
  const bgOut = path.join(OUT_DIR, 'lakeside_bg.webp');
  await sharp(bgSrc)
    .resize(1600, 904, { fit: 'cover' })
    .webp({ quality: 84, effort: 5 })
    .toFile(bgOut);
  return { bgSrc, spotlightOut: path.join(OUT_DIR, 'srpg_spotlight.webp') };
}

async function processCombatSheets(manifest) {
  const framesJson = JSON.parse(
    fs.readFileSync(path.join(COMBAT_DIR, 'sprite-frames.json'), 'utf8')
  );
  const idleCropHeights = {};

  // Process idle sheets first so we have baseline cropH per role+dir
  const ordered = [
    ...COMBAT_SHEETS.filter((s) => s.pose === 'idle'),
    ...COMBAT_SHEETS.filter((s) => s.pose !== 'idle')
  ];

  for (const item of ordered) {
    const sheet = framesJson.sheets[item.sheetKey];
    if (!sheet) throw new Error(`Missing sheet ${item.sheetKey} in sprite-frames.json`);
    const srcPath = path.join(COMBAT_DIR, sheet.file);

    if (!manifest.poses[item.role]) manifest.poses[item.role] = {};
    if (!manifest.poses[item.role][item.pose]) manifest.poses[item.role][item.pose] = {};
    if (item.pose === 'idle' && !manifest.sprites[item.role]) manifest.sprites[item.role] = {};

    for (const frame of sheet.frames) {
      const dir = frame.facing.toLowerCase();
      const [rx, ry, rw, rh] = frame.rect;
      const box = await findTightAlphaBox(srcPath, rx, ry, rw, rh);

      if (item.pose === 'idle') {
        idleCropHeights[`${item.role}_${dir}`] = box.cropH;
      }
      const baseH = idleCropHeights[`${item.role}_${dir}`] || box.cropH;
      const heightRatio = Number((box.cropH / baseH).toFixed(4));

      const targetHeight = 320;
      const targetWidth = Math.max(1, Math.round((box.cropW / box.cropH) * targetHeight));

      const outFile =
        item.pose === 'idle' ? `${item.role}_${dir}.webp` : `${item.role}_${item.pose}_${dir}.webp`;
      const outPath = path.join(SPRITES_DIR, outFile);

      await sharp(srcPath)
        .extract({
          left: rx + box.cropLeft,
          top: ry + box.cropTop,
          width: box.cropW,
          height: box.cropH
        })
        .resize(targetWidth, targetHeight, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
        .webp({ quality: 88, alphaQuality: 95, effort: 5 })
        .toFile(outPath);

      const pivotNorm = [
        Number(((frame.pivot[0] - box.cropLeft) / box.cropW).toFixed(4)),
        Number(((frame.pivot[1] - box.cropTop) / box.cropH).toFixed(4))
      ];

      const entry = {
        url: `/assets/srpg/sprites/${outFile}`,
        width: targetWidth,
        height: targetHeight,
        aspect: Number((targetWidth / targetHeight).toFixed(4)),
        pivotNorm,
        heightRatio
      };

      if (frame.bladeTip) {
        entry.bladeTipNorm = [
          Number(((frame.bladeTip[0] - box.cropLeft) / box.cropW).toFixed(4)),
          Number(((frame.bladeTip[1] - box.cropTop) / box.cropH).toFixed(4))
        ];
      }
      if (frame.orb) {
        entry.orbNorm = [
          Number(((frame.orb[0] - box.cropLeft) / box.cropW).toFixed(4)),
          Number(((frame.orb[1] - box.cropTop) / box.cropH).toFixed(4))
        ];
      }

      manifest.poses[item.role][item.pose][dir] = entry;
      if (item.pose === 'idle') {
        manifest.sprites[item.role][dir] = entry;
        if (dir === 'sw') {
          manifest.portraits[item.role] = await createPortraitFromBox(
            srcPath,
            rx,
            ry,
            box,
            rw,
            rh,
            item.role
          );
        }
      }
    }
  }
}

async function processLocalIdleRole(role, manifest) {
  const srcPath = path.join(SRC_DIR, role.file);
  const meta = await sharp(srcPath).metadata();
  const halfW = Math.floor(meta.width / 2);
  const halfH = Math.floor(meta.height / 2);

  manifest.sprites[role.id] = {};
  manifest.poses[role.id] = { idle: {} };

  for (const q of QUADRANTS) {
    const qLeft = q.col * halfW;
    const qTop = q.row * halfH;
    const box = await findTightAlphaBox(srcPath, qLeft, qTop, halfW, halfH);

    const targetHeight = 320;
    const targetWidth = Math.max(1, Math.round((box.cropW / box.cropH) * targetHeight));
    const outFile = `${role.id}_${q.dir}.webp`;
    const outPath = path.join(SPRITES_DIR, outFile);

    await sharp(srcPath)
      .extract({
        left: qLeft + box.cropLeft,
        top: qTop + box.cropTop,
        width: box.cropW,
        height: box.cropH
      })
      .resize(targetWidth, targetHeight, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 88, alphaQuality: 95, effort: 5 })
      .toFile(outPath);

    const entry = {
      url: `/assets/srpg/sprites/${outFile}`,
      width: targetWidth,
      height: targetHeight,
      aspect: Number((targetWidth / targetHeight).toFixed(4)),
      pivotNorm: [0.5, 1.0],
      heightRatio: 1.0
    };
    manifest.sprites[role.id][q.dir] = entry;
    manifest.poses[role.id].idle[q.dir] = entry;

    if (q.dir === 'sw') {
      manifest.portraits[role.id] = await createPortraitFromBox(
        srcPath,
        qLeft,
        qTop,
        box,
        halfW,
        halfH,
        role.id
      );
    }
  }
}

async function generateSpotlight(bgSrc, spotlightOut) {
  const bladeNe = path.join(SPRITES_DIR, 'blade_ne.webp');
  const singerNe = path.join(SPRITES_DIR, 'singer_ne.webp');
  const sambarSw = path.join(SPRITES_DIR, 'sambar_sw.webp');

  const bladeBuf = await sharp(bladeNe).resize({ height: 220 }).toBuffer();
  const singerBuf = await sharp(singerNe).resize({ height: 205 }).toBuffer();
  const sambarBuf = await sharp(sambarSw).resize({ height: 260 }).toBuffer();

  await sharp(bgSrc)
    .resize(960, 540, { fit: 'cover' })
    .composite([
      { input: singerBuf, left: 170, top: 270 },
      { input: bladeBuf, left: 290, top: 245 },
      { input: sambarBuf, left: 560, top: 205 }
    ])
    .webp({ quality: 85, effort: 5 })
    .toFile(spotlightOut);
}

async function main() {
  const manifest = {
    background: '/assets/srpg/lakeside_bg.webp',
    prepBackground: '/assets/srpg/prep-camp-background.webp',
    spotlight: '/assets/srpg/srpg_spotlight.webp',
    portraits: {},
    sprites: {},
    poses: {}
  };

  const { bgSrc, spotlightOut } = await processBackground();
  await processCombatSheets(manifest);
  for (const role of LOCAL_IDLE_ROLES) {
    await processLocalIdleRole(role, manifest);
  }
  await generateSpotlight(bgSrc, spotlightOut);

  const manifestFile = path.join(ROOT, 'src', 'games', 'srpg', 'srpgAssetManifest.js');
  const content = `// Auto-generated by scripts/process_srpg_assets.mjs\nexport const SRPG_ASSETS = ${JSON.stringify(manifest, null, 2)};\n`;
  fs.writeFileSync(manifestFile, content, 'utf8');

  console.log('SRPG combat & idle assets processed:');
  console.log(' - sprites total:', fs.readdirSync(SPRITES_DIR).length, 'files');
  console.log(' - portraits total:', fs.readdirSync(PORTRAITS_DIR).length, 'files');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
