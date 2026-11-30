import * as THREE from 'three';

/**
 * Procedural CanvasTexture generator for Wutai Town 3D (Batch 3A).
 * - Non-grid handcrafted Rukai slate stonework (irregular polygons + natural tonal variance)
 * - Traditional Rukai hundred-pace viper (百步蛇) diamond belt trim
 * - Irregular flagstone plaza & road paving
 * - Striped shop awnings, bookstore sign & cinema poster textures
 * Cached at module level for zero-allocation re-mounts and smooth FPS.
 */

const textureCache = new Map();

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Non-grid irregular polygonal Rukai slate wall texture.
 * Uses undulating stone courses subdivided into irregular trapezoidal/polygonal slabs
 * with chiseled mortar seams, natural slate tonal variation, and subtle mineral speckles.
 */
export function getRukaiSlateWallTexture(variant = 'cool') {
  const key = `slate_wall_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = makeSeededRandom(variant === 'warm' ? 4099 : 1337);

  // Dark mortar base
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, size, size);

  const palettes = {
    cool: ['#475569', '#526071', '#3f4b5b', '#5c6b7c', '#64748b', '#4b5563'],
    warm: ['#57534e', '#686259', '#4f4a45', '#78716c', '#5b554e', '#625b53'],
    plaza: ['#475569', '#57534e', '#64748b', '#4b5563', '#5c6672', '#52525b']
  };
  const colors = palettes[variant] || palettes.cool;

  // Build 8 undulating horizontal-ish course boundaries (wrapping seamlessly top-to-bottom)
  const rows = 8;
  const cols = 16;
  const rowBounds = [];
  for (let r = 0; r <= rows; r++) {
    const pts = [];
    for (let c = 0; c <= cols; c++) {
      const baseY = (r / rows) * size;
      // Seamless vertical wrap: row 0 and row `rows` share the exact same wave
      const waveSeed = r === rows ? 0 : r;
      const jitter = r === 0 || r === rows
        ? Math.sin((c / cols) * Math.PI * 2) * 5
        : Math.sin((c / cols) * Math.PI * 2 + waveSeed * 1.7) * 7 + (rand() - 0.5) * 8;
      pts.push(baseY + jitter);
    }
    rowBounds.push(pts);
  }

  for (let r = 0; r < rows; r++) {
    const numStones = 5 + Math.floor(rand() * 3); // 5..7 irregular stones per row
    const xSplits = [0];
    let cursor = 0;
    for (let i = 1; i < numStones; i++) {
      const avgStep = size / numStones;
      cursor += avgStep * (0.65 + rand() * 0.7);
      if (cursor < size - 28) xSplits.push(cursor);
    }
    xSplits.push(size);

    for (let i = 0; i < xSplits.length - 1; i++) {
      const x0 = xSplits[i];
      const x1 = xSplits[i + 1];
      const topSkew = (rand() - 0.5) * 14;
      const botSkew = (rand() - 0.5) * 14;

      const sampleY = (bound, x) => {
        const t = Math.max(0, Math.min(1, x / size)) * cols;
        const idx = Math.min(cols - 1, Math.floor(t));
        const frac = t - idx;
        return bound[idx] * (1 - frac) + bound[idx + 1] * frac;
      };

      const pad = 2.6;
      const p1x = x0 + pad + (i === 0 ? 0 : topSkew * 0.3);
      const p1y = sampleY(rowBounds[r], p1x) + pad;
      const p2x = x1 - pad + (i === xSplits.length - 2 ? 0 : topSkew * 0.3);
      const p2y = sampleY(rowBounds[r], p2x) + pad;
      const p3x = x1 - pad + (i === xSplits.length - 2 ? 0 : botSkew * 0.3);
      const p3y = sampleY(rowBounds[r + 1], p3x) - pad;
      const p4x = x0 + pad + (i === 0 ? 0 : botSkew * 0.3);
      const p4y = sampleY(rowBounds[r + 1], p4x) - pad;

      // Mid-edge vertices for organic polygonal stone silhouette
      const midTopX = (p1x + p2x) * 0.5;
      const midTopY = sampleY(rowBounds[r], midTopX) + pad + (rand() - 0.5) * 3;
      const midBotX = (p3x + p4x) * 0.5;
      const midBotY = sampleY(rowBounds[r + 1], midBotX) - pad + (rand() - 0.5) * 3;

      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(midTopX, midTopY);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);
      ctx.lineTo(midBotX, midBotY);
      ctx.lineTo(p4x, p4y);
      ctx.closePath();

      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.fill();

      // Subtle chiseled top-left highlight & bottom-right shadow
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p4x, p4y);
      ctx.lineTo(p1x, p1y);
      ctx.lineTo(midTopX, midTopY);
      ctx.lineTo(p2x, p2y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);
      ctx.lineTo(midBotX, midBotY);
      ctx.lineTo(p4x, p4y);
      ctx.stroke();

      // Natural slate mineral flecks
      for (let d = 0; d < 6; d++) {
        const fx = p1x + rand() * Math.max(8, p2x - p1x);
        const fy = p1y + rand() * Math.max(8, p4y - p1y);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.14)';
        ctx.fillRect(fx, fy, 2 + rand() * 3, 1.5);
      }
    }
  }

  const tex = finalizeTexture(canvas, 1.5, 1.0);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Traditional Rukai diamond belt trim (百步蛇菱紋腰帶飾條).
 */
export function getRukaiDiamondTrimTexture(accentHex = '#d97706') {
  const key = `rukai_diamond_${accentHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512;
  const h = 128;
  const { canvas, ctx } = createCanvas(w, h);

  // Charcoal slate band background
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h);

  // Top and bottom ochre borders
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 8, w, 10);
  ctx.fillRect(0, h - 18, w, 10);

  // Cream inner hairline
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 22, w, 3);
  ctx.fillRect(0, h - 25, w, 3);

  // Repeating hundred-pace viper diamond motifs
  const step = 64;
  for (let x = 0; x < w; x += step) {
    const cx = x + step / 2;
    const cy = h / 2;

    // Outer cream diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 26, cy);
    ctx.lineTo(cx, cy + 30);
    ctx.lineTo(cx - 26, cy);
    ctx.closePath();
    ctx.fillStyle = '#fef3c7';
    ctx.fill();

    // Inner terracotta / accent diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx + 17, cy);
    ctx.lineTo(cx, cy + 20);
    ctx.lineTo(cx - 17, cy);
    ctx.closePath();
    ctx.fillStyle = accentHex;
    ctx.fill();

    // Center charcoal eye diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 7, cy);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    // Side triangle accents
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(x, cy - 12);
    ctx.lineTo(x + 10, cy);
    ctx.lineTo(x, cy + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + step, cy - 12);
    ctx.lineTo(x + step - 10, cy);
    ctx.lineTo(x + step, cy + 12);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, 3, 1);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Irregular polygonal flagstone paving texture for roads and central plaza.
 */
export function getRukaiFlagstoneTexture(repeatX = 2, repeatY = 2) {
  const key = `flagstone_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = makeSeededRandom(8842);

  // Earthy dark seam base
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  const stoneColors = ['#64748b', '#748396', '#58677a', '#6b7280', '#7c8594', '#525f70'];
  const grid = 6;
  const cell = size / grid;

  // Jittered vertices for irregular polygonal flagstones
  const pts = [];
  for (let gy = 0; gy <= grid; gy++) {
    const row = [];
    for (let gx = 0; gx <= grid; gx++) {
      const wx = gx === grid ? 0 : gx;
      const wy = gy === grid ? 0 : gy;
      const rLocal = makeSeededRandom(wx * 97 + wy * 389 + 17);
      const jx = (rLocal() - 0.5) * cell * 0.42;
      const jy = (rLocal() - 0.5) * cell * 0.42;
      row.push({ x: gx * cell + jx, y: gy * cell + jy });
    }
    pts.push(row);
  }

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const p0 = pts[gy][gx];
      const p1 = pts[gy][gx + 1];
      const p2 = pts[gy + 1][gx + 1];
      const p3 = pts[gy + 1][gx];
      const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
      const cy = (p0.y + p1.y + p2.y + p3.y) / 4;

      const shrink = (p) => ({
        x: cx + (p.x - cx) * 0.9,
        y: cy + (p.y - cy) * 0.9
      });
      const s0 = shrink(p0);
      const s1 = shrink(p1);
      const s2 = shrink(p2);
      const s3 = shrink(p3);

      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.lineTo(s3.x, s3.y);
      ctx.closePath();
      ctx.fillStyle = stoneColors[Math.floor(rand() * stoneColors.length)];
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = finalizeTexture(canvas, repeatX, repeatY);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Striped fabric awning texture for supermarket / bookstore.
 */
export function getAwningStripeTexture(colorA = '#059669', colorB = '#fef3c7') {
  const key = `awning_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 256;
  const h = 128;
  const { canvas, ctx } = createCanvas(w, h);
  const stripes = 8;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(0, h - 18, w, 18);

  const tex = finalizeTexture(canvas, 2, 1);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Procedural movie poster texture for cinema poster boxes.
 */
export function getCinemaPosterTexture(variant = 0) {
  const key = `cinema_poster_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 128;
  const h = 192;
  const { canvas, ctx } = createCanvas(w, h);

  ctx.fillStyle = variant === 0 ? '#1e1b4b' : '#450a0a';
  ctx.fillRect(0, 0, w, h);

  // Poster frame accent
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Stylized mountain / star graphic
  ctx.fillStyle = variant === 0 ? '#f43f5e' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(w / 2, 76, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(20, 145);
  ctx.lineTo(64, 82);
  ctx.lineTo(108, 145);
  ctx.closePath();
  ctx.fill();

  // Title bars
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(24, 154, w - 48, 8);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(34, 168, w - 68, 6);

  const tex = finalizeTexture(canvas, 1, 1);
  textureCache.set(key, tex);
  return tex;
}
