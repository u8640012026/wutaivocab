/**
 * Wutai Haven (霧臺微縮家園) — Handmade Polymer Clay & Translucent Epoxy Resin 3D Engine
 *
 * Uses Three.js OrthographicCamera (true miniature diorama feel) with:
 *  - Smooth 90-degree cardinal rotation (↺ / ↻) eliminating all occluded back-wall blind spots
 *  - Anti-mechanical procedural imperfection (per-stone/per-tile micro-jitter, hue variance, rotation)
 *  - Continuous subdivided smooth clay terrain mesh (ZERO grid lines, smooth ±1 slopes)
 *  - Translucent glossy turquoise epoxy-resin mountain stream + front-edge waterfall spill
 *  - Context-aware natural details (auto slate steps at terrace edges, stream pebbles, meadow sprouts)
 *  - Individually tiled rounded clay Rukai slate walls, auto timber posts/beams, doors & glowing windows
 *  - One-click whole-building clay-tiled gable roof with floating golden translucent lift animation
 *  - Plump polymer-clay crops (Water Taro, Red Quinoa, Millet) & Wutai flora/props
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  GRID_SIZE,
  inBounds,
  isWaterTile,
  getNeighborMask,
  collectRoofGroups,
  isCatWalkableTile,
  findWalkablePath,
  buildSeamlessExpandedGrid,
  CLAY_MODEL_KEYS,
} from './havenEngine';

export const CELL_SIZE = 1.0;
export const ELEV_STEP = 0.58;
export const WALL_HEIGHT = 1.16;

export const DEFAULT_ECOLOGY_COUNTS = {
  birds: 1,
  butterflies: 2,
  fireflies: 5,
  fish: 2,
  cats: 1,
};

export const ECOLOGY_LIMITS = {
  birds: { min: 0, max: 5 },
  butterflies: { min: 0, max: 8 },
  fireflies: { min: 0, max: 18 },
  fish: { min: 0, max: 6 },
  cats: { min: 0, max: 3 },
};

export const TIME_OF_DAY_PRESETS = {
  dawn: {
    id: 'dawn',
    isNight: false,
    backdrop: ['#E9DDF0', '#F8E6DB', '#F4DFC8'],
    exposure: 1.04,
    hemiSky: '#FFEFE4',
    hemiGround: '#B0BA9C',
    hemiIntensity: 0.94,
    keyColor: '#FFD6B0',
    keyIntensity: 1.32,
    keyPos: [18, 13, -12],
    fillColor: '#C8DCF2',
    fillIntensity: 0.48,
    rimColor: '#FFCC9E',
    rimIntensity: 0.58,
    rimPos: [-16, 10, 14],
    waterColor: '#56C3D3',
    windowEmissive: 0.62,
    windowDimEmissive: 0.42,
    lanternEmissive: 0.85,
    fireEmissive: 1.45,
    lightScale: 0.28,
    haloScale: 0.35,
    partialSleep: false,
  },
  day: {
    id: 'day',
    isNight: false,
    backdrop: ['#E6EEF4', '#F3F0E4', '#EBE4D2'],
    exposure: 1.07,
    hemiSky: '#FFFDF5',
    hemiGround: '#B7C49C',
    hemiIntensity: 1.04,
    keyColor: '#FFF3DC',
    keyIntensity: 1.56,
    keyPos: [14, 24, -10],
    fillColor: '#DCEBF8',
    fillIntensity: 0.46,
    rimColor: '#FFE8C4',
    rimIntensity: 0.48,
    rimPos: [-14, 14, 14],
    waterColor: '#4EC2D4',
    windowEmissive: 0.42,
    windowDimEmissive: 0.42,
    lanternEmissive: 0.55,
    fireEmissive: 1.25,
    lightScale: 0.08,
    haloScale: 0.16,
    partialSleep: false,
  },
  golden: {
    id: 'golden',
    isNight: false,
    backdrop: ['#F4C39A', '#F6D8B4', '#E6B98E'],
    exposure: 1.08,
    hemiSky: '#FFE2BA',
    hemiGround: '#A98A6C',
    hemiIntensity: 0.92,
    keyColor: '#FFAE63',
    keyIntensity: 1.72,
    keyPos: [22, 9.5, -14],
    fillColor: '#B8C4E0',
    fillIntensity: 0.44,
    rimColor: '#FFBE78',
    rimIntensity: 0.82,
    rimPos: [-18, 9, 14],
    waterColor: '#46B3C2',
    windowEmissive: 1.25,
    windowDimEmissive: 1.15,
    lanternEmissive: 1.45,
    fireEmissive: 1.9,
    lightScale: 0.58,
    haloScale: 0.62,
    partialSleep: false,
  },
  evening: {
    id: 'evening',
    isNight: true,
    backdrop: ['#1B325E', '#17284A', '#111E38'],
    exposure: 1.08,
    hemiSky: '#7AA4DC',
    hemiGround: '#2C3D58',
    hemiIntensity: 0.78,
    keyColor: '#A8CAFA',
    keyIntensity: 0.82,
    keyPos: [14, 21, -10],
    fillColor: '#45638E',
    fillIntensity: 0.42,
    rimColor: '#FFD096',
    rimIntensity: 0.62,
    rimPos: [-15, 11, 13],
    waterColor: '#3797B5',
    windowEmissive: 1.85,
    windowDimEmissive: 1.75,
    lanternEmissive: 2.15,
    fireEmissive: 2.25,
    lightScale: 1.05,
    haloScale: 1.0,
    partialSleep: false,
  },
  deep_night: {
    id: 'deep_night',
    isNight: true,
    backdrop: ['#101824', '#162131', '#0E1520'],
    exposure: 0.98,
    hemiSky: '#6380AB',
    hemiGround: '#1E293A',
    hemiIntensity: 0.56,
    keyColor: '#98B8E6',
    keyIntensity: 0.64,
    keyPos: [14, 24, -10],
    fillColor: '#2D405B',
    fillIntensity: 0.28,
    rimColor: '#8FB2DF',
    rimIntensity: 0.34,
    rimPos: [-14, 12, 14],
    waterColor: '#2B7994',
    windowEmissive: 1.55,
    windowDimEmissive: 0.14,
    lanternEmissive: 1.85,
    fireEmissive: 2.0,
    lightScale: 0.82,
    haloScale: 0.82,
    partialSleep: true,
  },
};

export function sanitizeEcologyCounts(raw) {
  const next = { ...DEFAULT_ECOLOGY_COUNTS };
  if (!raw || typeof raw !== 'object') return next;
  for (const key of Object.keys(DEFAULT_ECOLOGY_COUNTS)) {
    const val = Number(raw[key]);
    if (Number.isFinite(val)) {
      const lim = ECOLOGY_LIMITS[key];
      next[key] = Math.max(lim.min, Math.min(lim.max, Math.round(val)));
    }
  }
  return next;
}

/**
 * Auto-compute 4 smart postcard compositions from the current village grid:
 *  1. Under the Tree Vista (human-eye PerspectiveCamera across stream/bridge toward house & farm!)
 *  2. Stream Bridge Walk (human-eye PerspectiveCamera beside bridge/stream looking along water)
 *  3. Fireside Dusk Eye-Level (intimate low PerspectiveCamera beside hearth & warm glowing house)
 *  4. Full Island Panorama (classic OrthographicCamera diorama overview)
 *
 * Works naturally on ANY village — even an empty meadow returns serene eye-level grass vistas!
 */
export function computePostcardPresets(grid) {
  const size = grid ? grid.length : GRID_SIZE;
  const toWorld = (gx, gy, h = 0) => ({
    x: (gx - size * 0.5) * CELL_SIZE,
    y: h * ELEV_STEP,
    z: (gy - size * 0.5) * CELL_SIZE,
  });

  const avgPoint = (pts, fallback) => {
    if (!pts.length) return fallback;
    let sx = 0;
    let sy = 0;
    let sh = 0;
    for (const p of pts) {
      sx += p.x + 0.5;
      sy += p.y + 0.5;
      sh += p.h ?? 0;
    }
    return toWorld(sx / pts.length, sy / pts.length, sh / pts.length);
  };

  const housePts = [];
  const farmPts = [];
  const bridgePts = [];
  const waterPts = [];
  const treePts = [];
  const swingPts = [];
  const hearthPts = [];
  const lanternPts = [];

  if (grid) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = grid[y][x];
        const pt = { x, y, h: c.h };
        if (c.wall || c.roofId) housePts.push(pt);
        if (c.crop || c.fence) farmPts.push(pt);
        if (c.bridge) bridgePts.push(pt);
        if (isWaterTile(c)) waterPts.push(pt);
        if (c.prop === 'cherry_tree' || c.prop === 'mountain_tree') treePts.push(pt);
        if (c.prop === 'swing') swingPts.push(pt);
        if (c.prop === 'hearth') hearthPts.push(pt);
        if (c.prop === 'lantern') lanternPts.push(pt);
      }
    }
  }

  const houseCenter = avgPoint(housePts, toWorld(size * 0.25, size * 0.25, 0));
  const farmCenter = avgPoint(farmPts, toWorld(size * 0.42, size * 0.62, 0));
  const bridgeCenter = avgPoint(
    bridgePts.length ? bridgePts : waterPts,
    toWorld(size * 0.62, size * 0.45, -0.3)
  );
  const swingCenter = avgPoint(swingPts, bridgeCenter);

  // Target for "Under the Tree" vista: weighted midpoint so house sits left/back and farm in center
  const vistaTarget = {
    x: houseCenter.x * 0.52 + farmCenter.x * 0.48,
    y: Math.max(0.25, (houseCenter.y + farmCenter.y) * 0.5 + 0.55),
    z: houseCenter.z * 0.52 + farmCenter.z * 0.48,
  };

  // Pick a tree on the far/east side (maximizing distance from house across the stream!)
  let bestTree = null;
  let bestScore = -Infinity;
  for (const t of treePts) {
    const tw = toWorld(t.x + 0.5, t.y + 0.5, t.h);
    const distHouse = Math.hypot(tw.x - houseCenter.x, tw.z - houseCenter.z);
    // Prefer trees roughly across the bridge from the house
    const distBridge = Math.hypot(tw.x - bridgeCenter.x, tw.z - bridgeCenter.z);
    const score = distHouse * 1.1 - Math.abs(distBridge - 2.6) * 0.6;
    if (score > bestScore) {
      bestScore = score;
      bestTree = tw;
    }
  }
  const treeOrigin = bestTree || toWorld(size * 0.85, size * 0.72, 0);
  // Step slightly inward/lower toward swing & bridge so tree leaves softly frame the foreground edge
  const toTarget = new THREE.Vector2(vistaTarget.x - treeOrigin.x, vistaTarget.z - treeOrigin.z);
  const distToTarget = Math.max(0.1, toTarget.length());
  toTarget.divideScalar(distToTarget);
  const sideVec = new THREE.Vector2(-toTarget.y, toTarget.x);
  const treeCamPos = {
    x: treeOrigin.x - toTarget.x * 0.35 + sideVec.x * 0.55,
    y: Math.max(1.25, treeOrigin.y + 1.38),
    z: treeOrigin.z - toTarget.y * 0.35 + sideVec.y * 0.55,
  };

  // Bridge eye-level shot: stand on bank near bridge/stream looking across to courtyard & house
  const bridgeDirX = houseCenter.x - bridgeCenter.x;
  const bridgeDirZ = houseCenter.z - bridgeCenter.z;
  const bridgeLen = Math.max(0.5, Math.hypot(bridgeDirX, bridgeDirZ));
  const bxN = bridgeDirX / bridgeLen;
  const bzN = bridgeDirZ / bridgeLen;
  const bridgeCamPos = {
    x: bridgeCenter.x - bxN * 3.1 - bzN * 2.2,
    y: Math.max(1.12, bridgeCenter.y + 1.35),
    z: bridgeCenter.z - bzN * 3.1 + bxN * 2.2,
  };
  const bridgeTarget = {
    x: bridgeCenter.x * 0.45 + houseCenter.x * 0.35 + swingCenter.x * 0.2,
    y: Math.max(0.32, houseCenter.y * 0.5 + 0.55),
    z: bridgeCenter.z * 0.45 + houseCenter.z * 0.35 + swingCenter.z * 0.2,
  };

  // Fireside dusk intimate human-eye shot
  const hearthCenter = avgPoint(
    hearthPts.length ? hearthPts : lanternPts.length ? lanternPts : housePts,
    toWorld(size * 0.45, size * 0.38, 0.2)
  );
  const hDx = hearthCenter.x - houseCenter.x;
  const hDz = hearthCenter.z - houseCenter.z;
  const hLen = Math.max(0.4, Math.hypot(hDx, hDz));
  const hxN = hDx / hLen;
  const hzN = hDz / hLen;
  const hearthCamPos = {
    x: hearthCenter.x + hxN * 2.7 - hzN * 1.9,
    y: Math.max(1.05, hearthCenter.y + 1.18),
    z: hearthCenter.z + hzN * 2.7 + hxN * 1.9,
  };
  const hearthTarget = {
    x: hearthCenter.x * 0.65 + houseCenter.x * 0.35,
    y: Math.max(0.45, hearthCenter.y + 0.58),
    z: hearthCenter.z * 0.65 + houseCenter.z * 0.35,
  };

  return [
    {
      id: 'scenic_village',
      cameraType: 'ortho',
      zh: '村景全覽',
      en: 'Village Vista',
      panX: (houseCenter.x + farmCenter.x) * 0.25,
      panZ: (houseCenter.z + farmCenter.z) * 0.25,
      zoom: 1.24,
      azimuth: Math.PI * 0.25,
      suggestedTime: null,
    },
    {
      id: 'bridge_swing',
      cameraType: 'ortho',
      zh: '溪橋鞦韆',
      en: 'Bridge & Swing',
      panX: Math.max(-5, Math.min(5, bridgeCenter.x * 0.58 + swingCenter.x * 0.42)),
      panZ: Math.max(-5, Math.min(5, bridgeCenter.z * 0.58 + swingCenter.z * 0.42)),
      zoom: 1.62,
      azimuth: Math.PI * 0.25 - Math.PI * 0.5,
      suggestedTime: null,
    },
    {
      id: 'hearth_dusk',
      cameraType: 'ortho',
      zh: '暮色火塘',
      en: 'Fireside Dusk',
      panX: Math.max(-5, Math.min(5, hearthCenter.x)),
      panZ: Math.max(-5, Math.min(5, hearthCenter.z)),
      zoom: 1.72,
      azimuth: Math.PI * 0.25,
      suggestedTime: 'evening',
    },
    {
      id: 'house_garden',
      cameraType: 'ortho',
      zh: '石屋農園',
      en: 'House & Farm',
      panX: Math.max(-5, Math.min(5, houseCenter.x * 0.52 + farmCenter.x * 0.48)),
      panZ: Math.max(-5, Math.min(5, houseCenter.z * 0.52 + farmCenter.z * 0.48)),
      zoom: 1.48,
      azimuth: Math.PI * 0.25,
      suggestedTime: null,
    },
  ];
}

function createStudioBackdropTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.54, stops[1]);
  grad.addColorStop(1, stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowHaloTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 240, 200, 0.58)');
  g.addColorStop(0.62, 'rgba(255, 210, 130, 0.16)');
  g.addColorStop(1, 'rgba(255, 190, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Deterministic hash [0, 1)
function hash(x, y, salt = 0) {
  let n =
    Math.imul(x + 37, 374761393) +
    Math.imul(y + 17, 668265263) +
    Math.imul(salt + 11, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function jitter(x, y, salt, amp) {
  return (hash(x, y, salt) - 0.5) * 2 * amp;
}

/**
 * Create a lightweight 128x128 procedural micro-clay bump texture so every surface
 * carries subtle handmade polymer-clay grain under tabletop studio lighting.
 */
function createClayBumpTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Soft multi-octave handmade clay stipple
      const n1 = hash(Math.floor(x / 4), Math.floor(y / 4), 1);
      const n2 = hash(Math.floor(x / 2), Math.floor(y / 2), 2);
      const n3 = hash(x, y, 3);
      const v = Math.round((n1 * 0.5 + n2 * 0.35 + n3 * 0.15) * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Build a beveled rounded box geometry (chunky polymer-clay feel, zero razor-sharp edges!).
 */
function createClayRoundedBox(w, h, d, radius = 0.06, segs = 2) {
  const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
  const hw = w * 0.5 - r;
  const hh = h * 0.5 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const depth = Math.max(0.01, d - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: segs,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: segs + 1,
  });
  geo.center();
  return geo;
}

/**
 * Smooth heightfield sampler across (size+1)×(size+1) grid corners with gentle Laplacian blur
 * so hills & riverbanks curve like hand-molded clay while building pads stay level.
 */
function buildSmoothCornerHeights(grid) {
  const size = grid.length;
  const corners = Array.from({ length: size + 1 }, () => new Float32Array(size + 1));

  for (let vy = 0; vy <= size; vy++) {
    for (let vx = 0; vx <= size; vx++) {
      let sum = 0;
      let count = 0;
      let pad = null;
      const adj = [
        [vx - 1, vy - 1],
        [vx, vy - 1],
        [vx - 1, vy],
        [vx, vy],
      ];
      for (const [tx, ty] of adj) {
        if (inBounds(tx, ty, size)) {
          const cell = grid[ty][tx];
          sum += cell.h;
          count += 1;
          if (cell.floor || cell.wall) {
            pad = pad === null ? cell.h : Math.max(pad, cell.h);
          }
        }
      }
      corners[vy][vx] = pad !== null ? pad : count > 0 ? sum / count : 0;
    }
  }
  return corners;
}

function sampleCornerHeight(corners, gx, gy, size, organicWarp = false) {
  let sxCoord = gx;
  let syCoord = gy;
  if (organicWarp) {
    // Smooth domain warping breaks 90° grid angles into organic S-curved clay riverbanks & hills!
    // Fade warp near outer island borders so the island edges stay cleanly framed.
    const borderFade = Math.min(1, Math.min(gx, gy, size - gx, size - gy) / 1.1);
    const wx = (Math.sin(gy * 1.15 + 0.7) * 0.22 + Math.cos(gx * 0.85 - gy * 0.95) * 0.14) * borderFade;
    const wy = (Math.cos(gx * 1.12 + 0.4) * 0.22 + Math.sin(gy * 0.90 + gx * 0.80) * 0.14) * borderFade;
    sxCoord = gx + wx;
    syCoord = gy + wy;
  }
  const cx = Math.max(0, Math.min(size, sxCoord));
  const cy = Math.max(0, Math.min(size, syCoord));
  const x0 = Math.min(size - 1, Math.floor(cx));
  const y0 = Math.min(size - 1, Math.floor(cy));
  const fx = cx - x0;
  const fy = cy - y0;
  // Smoothstep for soft hand-sculpted clay curves!
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const h00 = corners[y0][x0];
  const h10 = corners[y0][x0 + 1];
  const h01 = corners[y0 + 1][x0];
  const h11 = corners[y0 + 1][x0 + 1];
  const top = h00 + (h10 - h00) * sx;
  const bot = h01 + (h11 - h01) * sx;
  return top + (bot - top) * sy;
}

/**
 * Convert grid tile (gx, gy) to centered 3D world XZ coordinates.
 */
function gridToWorldXZ(gx, gy, size = GRID_SIZE) {
  const half = size * 0.5;
  return {
    x: (gx - half) * CELL_SIZE,
    z: (gy - half) * CELL_SIZE,
  };
}

/**
 * Main Three.js Controller class managing scene, lighting, clay world rebuilds,
 * 90-degree smooth rotation, floating golden roof animation, and raycast picking.
 */
export class WutaiClayDioramaController {
  constructor(container, opts = {}) {
    this.container = container;
    this.size = GRID_SIZE;
    this.isDark = false;
    this.timeOfDay = 'day';
    this.season = opts.season || 'spring';
    this.moonPhase = typeof opts.moonPhase === 'number' ? opts.moonPhase : 0.5;
    this.ecologyCounts = sanitizeEcologyCounts(opts.ecologyCounts);
    this.roofLifted = false;
    this.roofLiftProgress = 0;

    // Camera rig: 4 cardinal 90-degree isometric angles + smooth interpolation
    this.rotationStep = 0; // 0, 1, 2, 3 -> 45°, 135°, 225°, 315°
    this.targetAzimuth = Math.PI * 0.25;
    this.currentAzimuth = Math.PI * 0.25;
    this.targetZoom = 1.0;
    this.currentZoom = 1.0;
    this.targetPan = new THREE.Vector3(0, 0, 0);
    this.currentPan = new THREE.Vector3(0, 0, 0);

    // Animated refs
    this.animatedSway = [];
    this.animatedSmoke = [];
    this.animatedFireflies = [];
    this.animatedButterflies = [];
    this.animatedBirds = [];
    this.animatedFish = [];
    this.animatedCats = [];
    this.waterMesh = null;
    this.roofEntries = []; // { group, baseY, normalRoot, ghostRoot }
    this.nightLights = [];
    this.glowHalos = []; // { sprite, baseOpacity, baseScale, sleepInDeepNight, type }
    this.glbTemplates = new Map();
    this.lastGrid = null;
    this.lastFarmlandSet = null;
    this.lastCorners = null;
    this.backdropTextures = new Map();

    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // ── Scene & Orthographic Diorama Camera ──
    this.scene = new THREE.Scene();
    this.scene.background = this.getBackdropTexture('day');

    this.frustumSize = 14.2;
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 120);
    // Dedicated human-eye PerspectiveCamera for immersive scenic postcard photography!
    this.perspCamera = new THREE.PerspectiveCamera(46, 1.5, 0.1, 160);
    this.cameraMode = 'ortho'; // 'ortho' | 'perspective'
    this.perspTarget = new THREE.Vector3(0, 0.5, 0);
    this.perspPos = new THREE.Vector3(6, 1.5, 6);
    this.perspFov = 46;

    // ── Lighting (Warm Tabletop Studio Softbox + Warm Rim Light) ──
    this.hemiLight = new THREE.HemisphereLight('#FFFDF5', '#B7C49C', 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF3DC', 1.55);
    this.keyLight.position.set(14, 24, -10); // Northeast warm sun!
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    const sCam = 12.5;
    this.keyLight.shadow.camera.left = -sCam;
    this.keyLight.shadow.camera.right = sCam;
    this.keyLight.shadow.camera.top = sCam;
    this.keyLight.shadow.camera.bottom = -sCam;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#DCEBF8', 0.42);
    this.fillLight.position.set(-14, 12, 14);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#FFE8C4', 0.48);
    this.rimLight.position.set(-14, 14, 14);
    this.scene.add(this.rimLight);

    // Subtle tabletop ambient shadow disc under floating diorama island
    const tableShadowGeo = new THREE.PlaneGeometry(24, 24);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    sg.addColorStop(0, 'rgba(42, 38, 30, 0.28)');
    sg.addColorStop(0.65, 'rgba(42, 38, 30, 0.12)');
    sg.addColorStop(1, 'rgba(42, 38, 30, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    this.tableShadow = new THREE.Mesh(
      tableShadowGeo,
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    this.tableShadow.rotation.x = -Math.PI * 0.5;
    this.tableShadow.position.y = -1.62;
    this.scene.add(this.tableShadow);

    // ── Shared Handmade Clay Materials & Reusable Geometries ──
    this.clayBump = createClayBumpTexture();
    this.glowHaloTex = createGlowHaloTexture();
    this.initSharedAssets();
    this.loadBlenderClayModels();

    // Dynamic world root, dedicated creatures root, scenic outer vista ring & pick mesh
    this.vistaEnabled = Boolean(opts.vistaEnabled);
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.creaturesGroup = new THREE.Group();
    this.scene.add(this.creaturesGroup);
    this.vistaGroup = new THREE.Group();
    this.vistaGroup.visible = this.vistaEnabled;
    this.scene.add(this.vistaGroup);
    this.pickMesh = null;

    // Hover cursor ring (rounded clay indicator floating gently over hovered tile)
    this.cursorGroup = this.buildHoverCursor();
    this.cursorGroup.visible = false;
    this.scene.add(this.cursorGroup);

    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.rafId = 0;

    this.resize();
    this.updateCameraTransform();
    this.startLoop();
  }

  getBackdropTexture(presetId) {
    const key = TIME_OF_DAY_PRESETS[presetId] ? presetId : 'day';
    if (!this.backdropTextures.has(key)) {
      this.backdropTextures.set(key, createStudioBackdropTexture(TIME_OF_DAY_PRESETS[key].backdrop));
    }
    return this.backdropTextures.get(key);
  }

  addGlowHalo(parent, x, y, z, colorHex, scale, opts = {}) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowHaloTex,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: opts.baseOpacity ?? 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    parent.add(sprite);
    this.glowHalos.push({
      sprite,
      baseOpacity: opts.baseOpacity ?? 0.55,
      baseScale: scale,
      sleepInDeepNight: Boolean(opts.sleepInDeepNight),
      type: opts.type || 'lamp',
      phase: opts.phase ?? 0,
    });
    return sprite;
  }

  clayMat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.83,
      metalness: opts.metalness ?? 0.02,
      bumpMap: this.clayBump,
      bumpScale: opts.bumpScale ?? 0.014,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
  }

  initSharedAssets() {
    this.geos = {
      slateBrick: createClayRoundedBox(0.29, 0.145, 0.24, 0.042, 2),
      slateFloorTile: createClayRoundedBox(0.44, 0.10, 0.44, 0.04, 2),
      roofShingle: createClayRoundedBox(0.32, 0.08, 0.25, 0.032, 1),
      ridgeStone: createClayRoundedBox(0.28, 0.15, 0.24, 0.055, 2),
      bedrockStone: createClayRoundedBox(0.76, 0.36, 0.44, 0.10, 2),
      woodPost: new THREE.CylinderGeometry(0.095, 0.105, WALL_HEIGHT + 0.08, 10),
      woodBeam: createClayRoundedBox(1.0, 0.14, 0.16, 0.045, 1),
      woodRafter: new THREE.CylinderGeometry(0.048, 0.052, 0.42, 8),
      fencePost: new THREE.CylinderGeometry(0.072, 0.080, 0.46, 9),
      fenceRail: createClayRoundedBox(0.56, 0.072, 0.062, 0.024, 1),
      stepStone: createClayRoundedBox(0.84, 0.20, 0.42, 0.06, 2),
      pebble: new THREE.DodecahedronGeometry(0.14, 1),
      sphereLow: new THREE.IcosahedronGeometry(1, 2),
      berry: new THREE.SphereGeometry(0.058, 8, 8),
      stem: new THREE.CylinderGeometry(0.024, 0.034, 0.34, 6),
      leafDisc: new THREE.SphereGeometry(0.18, 10, 8),
    };

    this.mats = {
      woodWarm: this.clayMat('#9C6B42', { roughness: 0.80 }),
      woodDark: this.clayMat('#7D502E', { roughness: 0.82 }),
      woodLight: this.clayMat('#B9885A', { roughness: 0.78 }),
      slateWhiteBase: this.clayMat('#FFFFFF', { roughness: 0.84 }), // tinted via instanceColor
      soilEdge: this.clayMat('#996B48', { roughness: 0.88 }),
      taroLeaf: this.clayMat('#3F8748', { roughness: 0.68 }),
      taroStem: this.clayMat('#5FA052', { roughness: 0.75 }),
      quinoaRed: this.clayMat('#D9493B', { roughness: 0.74 }),
      quinoaOrange: this.clayMat('#E87E35', { roughness: 0.74 }),
      quinoaGold: this.clayMat('#EEB93F', { roughness: 0.74 }),
      milletGold: this.clayMat('#EAB942', { roughness: 0.78 }),
      milletBlade: this.clayMat('#74A64E', { roughness: 0.80 }),
      lilyWhite: this.clayMat('#FAF8F2', { roughness: 0.72 }),
      lilyCenter: this.clayMat('#F2B830', { roughness: 0.70 }),
      sakuraPink1: this.clayMat('#F8B8C8', { roughness: 0.78 }),
      sakuraPink2: this.clayMat('#FCD4DF', { roughness: 0.76 }),
      sakuraPink3: this.clayMat('#EE9EB4', { roughness: 0.80 }),
      treeGreen1: this.clayMat('#78A54C', { roughness: 0.82 }),
      treeGreen2: this.clayMat('#8EB95D', { roughness: 0.80 }),
      treeGreen3: this.clayMat('#5D873B', { roughness: 0.85 }),
      terracotta: this.clayMat('#C46745', { roughness: 0.76 }),
      terracottaBand: this.clayMat('#E6BA7A', { roughness: 0.78 }),
      fireGlow: this.clayMat('#FF8C2E', {
        roughness: 0.5,
        emissive: '#FF6B1A',
        emissiveIntensity: 1.4,
      }),
      lanternGlow: this.clayMat('#FFE082', {
        roughness: 0.45,
        emissive: '#FFB74D',
        emissiveIntensity: 1.2,
      }),
      roofGhost: new THREE.MeshPhysicalMaterial({
        color: '#FFD77A',
        emissive: '#FFAE38',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.05,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      roofGhostWire: new THREE.MeshBasicMaterial({
        color: '#FFE6A0',
        wireframe: true,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
      smokePuff: new THREE.MeshStandardMaterial({
        color: '#F7F5EE',
        roughness: 0.95,
        transparent: true,
        opacity: 0.55,
      }),
      foamClay: this.clayMat('#EBF9FC', { roughness: 0.55, transparent: true, opacity: 0.85 }),
      resinWater: new THREE.MeshPhysicalMaterial({
        color: '#4EC2D4',
        roughness: 0.08,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.78,
      }),
      resinWaterfall: new THREE.MeshPhysicalMaterial({
        color: '#67D1E0',
        roughness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.82,
      }),
      gableWood: this.clayMat('#8D5D37', { roughness: 0.82 }),
      mortarDark: this.clayMat('#353F4A', { roughness: 0.92 }),
      roofDeckDark: this.clayMat('#3E4954', { roughness: 0.90 }),
      grassLip: this.clayMat('#84B45C', { roughness: 0.85 }),
      windowDay: this.clayMat('#FFDC8B', {
        roughness: 0.4,
        emissive: '#FFB84C',
        emissiveIntensity: 0.55,
      }),
      windowNightDim: this.clayMat('#6B7C90', {
        roughness: 0.45,
        emissive: '#FFB84C',
        emissiveIntensity: 0.55,
      }),
    };
  }

  /**
   * Load all 19 Blender 5.2 sculpted polymer-clay GLB models from /assets/haven3d/*.glb
   * and apply shared handmade clay bump & soft shadows cleanly.
   */
  loadBlenderClayModels() {
    const loader = new GLTFLoader();
    let remaining = CLAY_MODEL_KEYS.length;
    const onSettled = () => {
      remaining -= 1;
      if (remaining === 0 && this.lastGrid && this.lastFarmlandSet) {
        this.rebuildWorld(this.lastGrid, this.lastFarmlandSet);
      }
    };

    for (const key of CLAY_MODEL_KEYS) {
      loader.load(
        `/assets/haven3d/${key}.glb`,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material && obj.material.isMeshStandardMaterial) {
              const mat = obj.material;
              mat.bumpMap = this.clayBump;
              mat.bumpScale = 0.012;
              const isGlow = mat.name && mat.name.startsWith('Emissive');
              if (isGlow) {
                mat.roughness = 0.42;
                obj.castShadow = false;
              } else {
                mat.roughness = Math.max(0.72, mat.roughness || 0.82);
              }
              mat.needsUpdate = true;
            }
          });
          this.glbTemplates.set(key, root);
          onSettled();
        },
        undefined,
        () => {
          onSettled();
        }
      );
    }
  }

  buildHoverCursor() {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      transparent: true,
      opacity: 0.88,
      depthTest: false,
    });
    const barW = 0.92;
    const thick = 0.06;
    const geoX = new THREE.BoxGeometry(barW, 0.04, thick);
    const geoZ = new THREE.BoxGeometry(thick, 0.04, barW);

    const n = new THREE.Mesh(geoX, ringMat); n.position.z = -barW * 0.5;
    const s = new THREE.Mesh(geoX, ringMat); s.position.z = barW * 0.5;
    const w = new THREE.Mesh(geoZ, ringMat); w.position.x = -barW * 0.5;
    const e = new THREE.Mesh(geoZ, ringMat); e.position.x = barW * 0.5;

    const fillMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), fillMat);
    fill.rotation.x = -Math.PI * 0.5;

    g.add(n, s, w, e, fill);
    g.userData = { ringMat, fillMat };
    return g;
  }

  setHoverTile(tile, grid, toolId, farmlandSet) {
    if (!tile || !grid) {
      this.cursorGroup.visible = false;
      return;
    }
    const { x, y } = tile;
    const cell = grid[y][x];
    const wp = gridToWorldXZ(x + 0.5, y + 0.5, grid.length);
    const elev = cell.h * ELEV_STEP + (isWaterTile(cell) ? 0.22 : 0.05);
    this.cursorGroup.position.set(wp.x, elev, wp.z);
    this.cursorGroup.visible = true;

    let color = '#F59E0B';
    if (toolId === 'erase') {
      color = '#EF4444';
    } else if (toolId === 'taro' || toolId === 'quinoa' || toolId === 'millet') {
      color = farmlandSet && farmlandSet.has(`${x},${y}`) ? '#10B981' : '#EF4444';
    } else if (toolId === 'bridge') {
      color = isWaterTile(cell) ? '#10B981' : '#EF4444';
    } else if (toolId === 'raise' || toolId === 'lower' || toolId === 'level') {
      const blocked = Boolean(cell.floor || cell.wall || cell.fence || cell.crop || cell.prop || cell.roofId || cell.bridge || cell.path);
      color = blocked ? '#EF4444' : '#38BDF8';
    } else if (isWaterTile(cell) && toolId !== 'roof') {
      color = '#EF4444';
    }
    this.cursorGroup.userData.ringMat.color.set(color);
    this.cursorGroup.userData.fillMat.color.set(color);
  }

  setTimeOfDay(mode) {
    const preset = TIME_OF_DAY_PRESETS[mode] || TIME_OF_DAY_PRESETS.day;
    this.timeOfDay = preset.id;
    this.isDark = preset.isNight;

    // Real-world moon phase gently brightens or deepens nights (0.5 = full moon)
    const fullMoonFactor = preset.isNight
      ? 0.88 + (1 - Math.abs(this.moonPhase - 0.5) * 2) * 0.22
      : 1.0;

    this.scene.background = this.getBackdropTexture(preset.id);
    // Linear distance fog starts AFTER the camera's focus target (radius 26),
    // keeping the village 100% vibrant & sharp while outer hills melt softly into mist!
    const fogHex = preset.backdrop[1];
    if (this.vistaEnabled) {
      this.scene.fog = new THREE.Fog(fogHex, 30, 56);
      if (this.tableShadow) this.tableShadow.visible = false;
    } else {
      this.scene.fog = null;
      if (this.tableShadow) this.tableShadow.visible = true;
    }
    this.renderer.toneMappingExposure = preset.exposure * (preset.isNight ? fullMoonFactor : 1);

    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity * fullMoonFactor;

    this.keyLight.color.set(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity * fullMoonFactor;
    this.keyLight.position.set(preset.keyPos[0], preset.keyPos[1], preset.keyPos[2]);

    this.fillLight.color.set(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;

    this.rimLight.color.set(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    this.rimLight.position.set(preset.rimPos[0], preset.rimPos[1], preset.rimPos[2]);

    this.mats.windowDay.emissiveIntensity = preset.windowEmissive;
    this.mats.windowNightDim.emissiveIntensity = preset.windowDimEmissive;
    this.mats.windowNightDim.color.set(preset.partialSleep ? '#4A5B72' : '#FFDC8B');
    this.mats.lanternGlow.emissiveIntensity = preset.lanternEmissive;
    this.mats.fireGlow.emissiveIntensity = preset.fireEmissive;
    this.mats.resinWater.color.set(preset.waterColor);

    for (const light of this.nightLights) {
      const sleepDim = preset.partialSleep && light.userData.sleepInDeepNight;
      if (sleepDim) {
        light.intensity = 0;
      } else {
        const base = preset.isNight
          ? light.userData.nightIntensity
          : Math.max(light.userData.dayIntensity, light.userData.nightIntensity * preset.lightScale);
        light.intensity = base * (preset.isNight ? preset.lightScale : 1);
      }
    }

    for (const h of this.glowHalos) {
      const sleepDim = preset.partialSleep && h.sleepInDeepNight;
      const mult = h.type === 'hearth'
        ? Math.max(0.32, preset.haloScale)
        : sleepDim
          ? 0
          : preset.haloScale;
      h.sprite.visible = mult > 0.02;
      h.sprite.material.opacity = h.baseOpacity * mult;
    }
  }

  setSeasonAndMoon(season, moonPhase) {
    const changed = season !== this.season;
    if (season) this.season = season;
    if (typeof moonPhase === 'number') this.moonPhase = moonPhase;
    if (changed && this.lastGrid && this.lastFarmlandSet) {
      this.rebuildWorld(this.lastGrid, this.lastFarmlandSet);
    } else {
      this.setTimeOfDay(this.timeOfDay);
    }
  }

  setDarkMode(isDark) {
    this.setTimeOfDay(isDark ? 'evening' : 'day');
  }

  setEcologyCounts(counts) {
    this.ecologyCounts = sanitizeEcologyCounts(counts);
    if (this.lastGrid && this.lastCorners) {
      this.rebuildCreatures(this.lastGrid, this.lastCorners);
    }
  }

  getActiveCamera() {
    return this.cameraMode === 'perspective' ? this.perspCamera : this.camera;
  }

  getCameraState() {
    return {
      cameraMode: this.cameraMode,
      rotationStep: this.rotationStep,
      targetAzimuth: this.targetAzimuth,
      currentAzimuth: this.currentAzimuth,
      targetZoom: this.targetZoom,
      currentZoom: this.currentZoom,
      targetPan: this.targetPan.clone(),
      currentPan: this.currentPan.clone(),
      perspPos: this.perspPos.clone(),
      perspTarget: this.perspTarget.clone(),
      perspFov: this.perspFov,
    };
  }

  restoreCameraState(st) {
    if (!st) return;
    this.cameraMode = st.cameraMode || 'ortho';
    this.rotationStep = st.rotationStep;
    this.targetAzimuth = st.targetAzimuth;
    this.currentAzimuth = st.currentAzimuth;
    this.targetZoom = st.targetZoom;
    this.currentZoom = st.currentZoom;
    this.targetPan.copy(st.targetPan);
    this.currentPan.copy(st.currentPan);
    if (st.perspPos) this.perspPos.copy(st.perspPos);
    if (st.perspTarget) this.perspTarget.copy(st.perspTarget);
    if (typeof st.perspFov === 'number') this.perspFov = st.perspFov;
    this.updateCameraTransform();
  }

  applyCameraPreset(preset, instant = false) {
    if (!preset) return;
    if (preset.cameraType === 'perspective' && preset.pos && preset.lookAt) {
      this.cameraMode = 'perspective';
      this.perspPos.set(preset.pos.x, preset.pos.y, preset.pos.z);
      this.perspTarget.set(preset.lookAt.x, preset.lookAt.y, preset.lookAt.z);
      this.perspFov = preset.fov || 46;
      this.perspCamera.fov = this.perspFov;
      this.perspCamera.position.copy(this.perspPos);
      this.perspCamera.lookAt(this.perspTarget);
      this.perspCamera.updateProjectionMatrix();
      return;
    }

    this.cameraMode = 'ortho';
    this.targetPan.set(preset.panX || 0, 0, preset.panZ || 0);
    this.targetZoom = Math.max(0.58, Math.min(2.15, preset.zoom || 1.0));
    if (typeof preset.azimuth === 'number') {
      this.targetAzimuth = preset.azimuth;
      this.rotationStep = Math.round((preset.azimuth - Math.PI * 0.25) / (Math.PI * 0.5));
    }
    if (instant) {
      this.currentPan.copy(this.targetPan);
      this.currentZoom = this.targetZoom;
      this.currentAzimuth = this.targetAzimuth;
      this.updateCameraTransform();
    }
  }

  captureCanvasImage(targetW = 1280, targetH = 854) {
    const prevCursorVis = this.cursorGroup.visible;
    this.cursorGroup.visible = false;
    this.renderer.render(this.scene, this.getActiveCamera());
    this.cursorGroup.visible = prevCursorVis;

    const src = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    const srcRatio = src.width / Math.max(1, src.height);
    const dstRatio = targetW / Math.max(1, targetH);
    let sx = 0;
    let sy = 0;
    let sw = src.width;
    let sh = src.height;
    if (srcRatio > dstRatio) {
      sw = src.height * dstRatio;
      sx = (src.width - sw) * 0.5;
    } else {
      sh = src.width / dstRatio;
      sy = (src.height - sh) * 0.5;
    }
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, targetW, targetH);
    return out;
  }

  renderPresetThumbnail(preset, timeOfDayOverride = null, width = 320, height = 214) {
    const savedCam = this.getCameraState();
    const savedTime = this.timeOfDay;
    if (timeOfDayOverride && timeOfDayOverride !== savedTime) {
      this.setTimeOfDay(timeOfDayOverride);
    }
    this.applyCameraPreset(preset, true);
    const canvas = this.captureCanvasImage(width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (timeOfDayOverride && timeOfDayOverride !== savedTime) {
      this.setTimeOfDay(savedTime);
    }
    this.restoreCameraState(savedCam);
    this.renderer.render(this.scene, this.getActiveCamera());
    return dataUrl;
  }

  setRoofLifted(lifted) {
    this.roofLifted = Boolean(lifted);
  }

  rotate90(dir = 1) {
    if (this.cameraMode === 'perspective') {
      // Smoothly orbit human-eye camera 35 degrees around the scenic target
      const offset = this.perspPos.clone().sub(this.perspTarget);
      const angle = dir * (Math.PI / 5);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      this.perspPos.copy(this.perspTarget).add(offset);
      this.perspCamera.position.copy(this.perspPos);
      this.perspCamera.lookAt(this.perspTarget);
      return;
    }
    this.rotationStep += dir;
    this.targetAzimuth = Math.PI * 0.25 + this.rotationStep * (Math.PI * 0.5);
  }

  zoomBy(factor) {
    if (this.cameraMode === 'perspective') {
      // Lens zoom in human-eye mode (28° telephoto .. 68° wide)
      this.perspFov = Math.max(28, Math.min(68, this.perspFov / factor));
      this.perspCamera.fov = this.perspFov;
      this.perspCamera.updateProjectionMatrix();
      return;
    }
    this.targetZoom = Math.max(0.58, Math.min(2.15, this.targetZoom * factor));
  }

  panByScreenDelta(dxPx, dyPx) {
    if (this.cameraMode === 'perspective') {
      // Smooth eye-level orbit & gentle vertical eye tilt around the target
      const offset = this.perspPos.clone().sub(this.perspTarget);
      const yaw = -dxPx * 0.0055;
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const nextY = Math.max(0.55, Math.min(5.5, offset.y + dyPx * 0.012));
      offset.y = nextY;
      this.perspPos.copy(this.perspTarget).add(offset);
      this.perspCamera.position.copy(this.perspPos);
      this.perspCamera.lookAt(this.perspTarget);
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const aspect = rect.width / rect.height;
    const worldH = this.frustumSize / this.currentZoom;
    const worldW = worldH * aspect;

    // Camera right & ground-projected forward vectors
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    right.y = 0;
    right.normalize();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    forward.y = 0;
    forward.normalize();

    const moveX = -(dxPx / rect.width) * worldW;
    const moveZ = (dyPx / rect.height) * worldH * 1.4;
    this.targetPan.addScaledVector(right, moveX);
    this.targetPan.addScaledVector(forward, moveZ);
    this.targetPan.x = Math.max(-7, Math.min(7, this.targetPan.x));
    this.targetPan.z = Math.max(-7, Math.min(7, this.targetPan.z));
  }

  resetView() {
    this.targetPan.set(0, 0, 0);
    const w = this.container.clientWidth || 1200;
    const h = this.container.clientHeight || 760;
    const aspect = w / Math.max(1, h);
    if (aspect < 1) {
      // Portrait phone / portrait iPad: fit full 14x14 island width comfortably inside screen
      this.targetZoom = Math.max(0.56, Math.min(0.95, aspect * 1.12));
    } else if (h <= 500) {
      // Landscape phone (short viewport height): keep full island & roof cleanly visible
      this.targetZoom = Math.max(0.84, Math.min(1.04, h / 430));
    } else {
      // Desktop & landscape iPad
      this.targetZoom = 1.02;
    }
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    const halfH = this.frustumSize * 0.5;
    this.camera.left = -halfH * aspect;
    this.camera.right = halfH * aspect;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.zoom = this.currentZoom;
    this.camera.updateProjectionMatrix();
    if (this.perspCamera) {
      this.perspCamera.aspect = aspect;
      this.perspCamera.updateProjectionMatrix();
    }
  }

  updateCameraTransform() {
    const radius = 26;
    const elevAngle = 0.615; // ~35.26° true isometric elevation!
    const horiz = Math.cos(elevAngle) * radius;
    const y = Math.sin(elevAngle) * radius;
    this.camera.position.set(
      this.currentPan.x + Math.sin(this.currentAzimuth) * horiz,
      this.currentPan.y + y,
      this.currentPan.z + Math.cos(this.currentAzimuth) * horiz
    );
    this.camera.lookAt(this.currentPan.x, this.currentPan.y + 0.1, this.currentPan.z);
    this.camera.zoom = this.currentZoom;
    this.camera.updateProjectionMatrix();
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (this.perspCamera) {
      this.perspCamera.aspect = w / h;
      this.perspCamera.updateProjectionMatrix();
    }
  }

  /**
   * Raycast pointer (clientX, clientY) onto the smooth terrain pick mesh -> exact grid tile {x, y}.
   */
  pickTile(clientX, clientY) {
    if (!this.pickMesh) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.pickMesh, false);
    if (!hits.length) return null;
    const pt = hits[0].point;
    const half = this.size * 0.5;
    const gx = Math.floor(pt.x / CELL_SIZE + half);
    const gy = Math.floor(pt.z / CELL_SIZE + half);
    if (!inBounds(gx, gy, this.size)) return null;
    return { x: gx, y: gy };
  }

  /**
   * Rebuild the entire handmade clay island cleanly from (grid, farmlandSet).
   * Runs in < 12ms even on tablets thanks to InstancedMesh batching!
   */
  setVistaEnabled(enabled) {
    const next = Boolean(enabled);
    if (this.vistaEnabled === next) return;
    this.vistaEnabled = next;
    this.vistaGroup.visible = false; // no longer needed as a separate mismatched skirt!
    if (this.lastGrid && this.lastFarmlandSet) {
      this.rebuildWorld(this.lastGrid, this.lastFarmlandSet);
    } else {
      this.setTimeOfDay(this.timeOfDay);
    }
  }

  /**
   * Build the non-editable Surrounding Vista Ring (rolling clay countryside hills,
   * extended turquoise streams at border water tiles, and soft scattered distant trees)
   * so View & Postcard modes look like a living landscape instead of a floating block!
   */
  buildSurroundingVista(grid, corners) {
    this.clearGroup(this.vistaGroup);
    const size = grid.length;
    const half = size * 0.5;
    const span = 54;
    const segs = 68;

    const seasonPalettes = {
      spring: { light: '#9CCB6E', mid: '#86B65C', deep: '#6F9C4C' },
      summer: { light: '#90C45A', mid: '#76AA4A', deep: '#5C8C3A' },
      autumn: { light: '#C2B66A', mid: '#A79953', deep: '#8C7D42' },
      winter: { light: '#9DB690', mid: '#87A17F', deep: '#6F886C' },
    };
    const sp = seasonPalettes[this.season] || seasonPalettes.spring;
    const cLight = new THREE.Color(sp.light);
    const cMid = new THREE.Color(sp.mid);
    const cDeep = new THREE.Color(sp.deep);
    const cRiver = new THREE.Color('#47B4C4');
    const cBank = new THREE.Color('#A8805B');
    const tmp = new THREE.Color();

    // Detect stream exit directions along the 4 outer edges of the editable grid
    const waterExits = [];
    for (let x = 0; x < size; x++) {
      if (isWaterTile(grid[0][x])) waterExits.push({ x: x + 0.5 - half, z: -half, dx: 0, dz: -1 });
      if (isWaterTile(grid[size - 1][x])) waterExits.push({ x: x + 0.5 - half, z: half, dx: 0, dz: 1 });
    }
    for (let y = 0; y < size; y++) {
      if (isWaterTile(grid[y][0])) waterExits.push({ x: -half, z: y + 0.5 - half, dx: -1, dz: 0 });
      if (isWaterTile(grid[y][size - 1])) waterExits.push({ x: half, z: y + 0.5 - half, dx: 1, dz: 0 });
    }

    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);

    const sampleEdgeHeight = (wx, wz) => {
      const gx = Math.max(0, Math.min(size, wx + half));
      const gy = Math.max(0, Math.min(size, wz + half));
      return sampleCornerHeight(corners, gx, gy, size, false) * ELEV_STEP;
    };

    const distToWaterExit = (wx, wz) => {
      let best = Infinity;
      for (const ex of waterExits) {
        const vx = wx - ex.x;
        const vz = wz - ex.z;
        const along = vx * ex.dx + vz * ex.dz;
        if (along < -0.5) continue;
        // Gentle meandering S-curve as river extends out into the misty valley
        const perp = vx * -ex.dz + vz * ex.dx + Math.sin(along * 0.35) * 0.9;
        const d = Math.abs(perp);
        if (d < best) best = d;
      }
      return best;
    };

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const ax = Math.abs(wx);
      const az = Math.abs(wz);
      const dxEdge = Math.max(0, ax - (half - 0.08));
      const dzEdge = Math.max(0, az - (half - 0.08));
      const outDist = Math.hypot(dxEdge, dzEdge);

      if (ax < half - 0.14 && az < half - 0.14) {
        // Tuck cleanly below editable island core (zero z-fighting!)
        pos.setY(i, -1.55);
        tmp.copy(cDeep);
      } else {
        const edgeH = sampleEdgeHeight(wx, wz);
        const blend = Math.min(1, outDist / 3.2);
        const smoothB = blend * blend * (3 - 2 * blend);

        // Soft rolling clay hills clearly ABOVE water level except along river ribbons!
        const rolling =
          0.18 +
          Math.sin(wx * 0.16 + 0.6) * Math.cos(wz * 0.15 - 0.4) * 0.85 +
          Math.sin(wx * 0.09 - wz * 0.11) * 1.15 +
          Math.min(2.4, outDist * 0.075);

        const waterD = distToWaterExit(wx, wz);
        const inRiver = waterD < 1.05;
        const nearRiver = waterD < 1.85;

        let h = edgeH * (1 - smoothB) + Math.max(0.06, rolling * 0.65) * smoothB;
        if (inRiver) {
          h = Math.min(h, -0.38 - (1.05 - waterD) * 0.14);
        }
        // Subtle tuck under editable island edge to eliminate z-fighting
        if (outDist < 0.22) h -= 0.04;
        pos.setY(i, h);

        if (inRiver) {
          tmp.copy(cRiver);
        } else if (nearRiver && h < 0.14) {
          tmp.copy(cBank).lerp(cMid, (waterD - 1.05) / 0.8);
        } else {
          const mottle = 0.5 + 0.5 * Math.sin(wx * 0.24 + Math.cos(wz * 0.21) * 1.2);
          tmp.copy(cMid).lerp(mottle > 0.5 ? cLight : cDeep, Math.abs(mottle - 0.5) * 1.1);
        }
      }

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const vistaMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.89,
      metalness: 0.01,
      bumpMap: this.clayBump,
      bumpScale: 0.012,
    });
    const vistaMesh = new THREE.Mesh(geo, vistaMat);
    vistaMesh.receiveShadow = true;
    this.vistaGroup.add(vistaMesh);

    // Glossy translucent extended water plane tucked gently below meadows so only river ribbons show water!
    if (waterExits.length > 0) {
      const wPlaneGeo = new THREE.PlaneGeometry(span, span, 1, 1);
      wPlaneGeo.rotateX(-Math.PI * 0.5);
      const wPlane = new THREE.Mesh(wPlaneGeo, this.mats.resinWater);
      wPlane.position.y = -0.30;
      this.vistaGroup.add(wPlane);
    }

    // Scattered soft distant clay trees (single InstancedMesh canopy + trunk = 2 draw calls!)
    const treeCoords = [];
    for (let i = 0; i < 64; i++) {
      const ang = (i / 64) * Math.PI * 2 + hash(i, 1, 901) * 0.25;
      const dist = half + 2.6 + hash(i, 2, 902) * 14.5;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      // Avoid river exits & front camera approach band so view stays unobstructed
      if (distToWaterExit(tx, tz) < 2.2) continue;
      const sc = 0.72 + hash(i, 3, 903) * 0.75;
      const edgeH = sampleEdgeHeight(tx, tz);
      const outD = Math.hypot(Math.max(0, Math.abs(tx) - half), Math.max(0, Math.abs(tz) - half));
      const b = Math.min(1, outD / 3.2);
      const rolling =
        Math.sin(tx * 0.18 + 0.6) * Math.cos(tz * 0.16 - 0.4) * 1.15 +
        Math.sin(tx * 0.09 - tz * 0.11) * 1.45 +
        Math.min(2.2, outD * 0.06);
      const ty = edgeH * (1 - b) + Math.max(0.06, rolling * 0.65) * b;
      if (ty < -0.10) continue; // Never place trees inside the river!
      treeCoords.push({ x: tx, y: ty, z: tz, sc, isPink: i % 9 === 0 });
    }

    if (treeCoords.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.65, 6);
      const crownGeo = new THREE.IcosahedronGeometry(0.46, 1);
      const tInst = new THREE.InstancedMesh(trunkGeo, this.mats.woodDark, treeCoords.length);
      const cInst = new THREE.InstancedMesh(crownGeo, this.mats.slateWhiteBase, treeCoords.length);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      treeCoords.forEach((tr, idx) => {
        m.compose(new THREE.Vector3(tr.x, tr.y + 0.28 * tr.sc, tr.z), q, new THREE.Vector3(tr.sc, tr.sc, tr.sc));
        tInst.setMatrixAt(idx, m);
        m.compose(new THREE.Vector3(tr.x, tr.y + 0.86 * tr.sc, tr.z), q, new THREE.Vector3(tr.sc, tr.sc * 0.92, tr.sc));
        cInst.setMatrixAt(idx, m);
        cInst.setColorAt(
          idx,
          new THREE.Color(tr.isPink ? '#F0B6C6' : idx % 2 === 0 ? sp.mid : sp.deep)
        );
      });
      tInst.instanceMatrix.needsUpdate = true;
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      this.vistaGroup.add(tInst, cInst);
    }

    this.vistaGroup.visible = this.vistaEnabled;
  }

  rebuildWorld(grid, farmlandSet) {
    const baseSize = grid.length;
    this.lastGrid = grid;
    this.lastFarmlandSet = farmlandSet;

    // Lock camera frustum to the player's REAL editable island size so Build <-> View never jumps!
    this.frustumSize = Math.max(10.8, baseSize * 1.02);
    this.resize();

    // In View & Postcard modes, expand into a SINGLE UNIFIED seamless valley grid (ZERO seam!)
    const pad = this.vistaEnabled ? 9 : 0;
    const activeGrid = this.vistaEnabled ? buildSeamlessExpandedGrid(grid, pad) : grid;
    const activeFarm = new Set();
    if (farmlandSet) {
      for (const k of farmlandSet) {
        const [fx, fy] = k.split(',').map(Number);
        activeFarm.add(`${fx + pad},${fy + pad}`);
      }
    }

    this.size = activeGrid.length;
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.vistaGroup);
    this.animatedSway = [];
    this.animatedSmoke = [];
    this.waterMesh = null;
    this.roofEntries = [];
    this.nightLights = [];
    this.glowHalos = [];
    this.lipInst = null;

    const corners = buildSmoothCornerHeights(activeGrid);
    this.lastCorners = corners;

    // 1. Unified seamless terrain surface (bedrock slab shown ONLY in Build mode!)
    this.buildSmoothTerrainAndBase(activeGrid, corners, activeFarm);

    // 2. Unified glossy turquoise epoxy-resin stream & pebbles (continuous across whole valley!)
    this.buildResinStreamAndWaterfall(activeGrid, corners);

    // 3. Context-aware auto details (stone terrace steps, empty meadow sprouts)
    this.buildContextDetails(activeGrid, corners, activeFarm);

    // 4. Batched Instanced Slate Floors & Rounded Slate Walls + Auto Posts/Beams
    this.buildSlateFloorsAndWalls(activeGrid);

    // 5. Auto-connecting Chunky Rounded Wooden Fences
    this.buildWoodenFences(activeGrid);

    // 6. Plump Polymer-Clay Crops & Scenic Wutai Flora/Props (including outer valley trees!)
    this.buildCropsAndProps(activeGrid);

    // 7. One-Click Whole-Building Clay-Tiled Gable Roofs
    this.buildWholeBuildingRoofs(activeGrid);

    // 8. Living ecological creatures roaming across the ENTIRE unified valley!
    this.rebuildCreatures(activeGrid, corners);

    // Apply current time-of-day & roof-lift states immediately
    this.setTimeOfDay(this.timeOfDay);
    this.applyRoofLiftVisuals(this.roofLifted ? 1 : 0);
  }

  rebuildCreatures(grid, corners) {
    this.clearGroup(this.creaturesGroup);
    this.animatedFireflies = [];
    this.animatedButterflies = [];
    this.animatedBirds = [];
    this.animatedFish = [];
    this.animatedCats = [];
    this.buildLivingCreatures(grid, corners);
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry && !Object.values(this.geos).includes(obj.geometry)) {
          obj.geometry.dispose();
        }
      });
    }
  }

  /**
   * 1. Continuous Subdivided Clay Grass Terrain (ZERO grid lines!) + Thick Layered Clay Slate Base
   */
  buildSmoothTerrainAndBase(grid, corners, farmlandSet) {
    const size = grid.length;
    const sub = this.vistaEnabled ? 2 : 4; // Fast silky mesh for unified 28×28 / 32×32 valley!
    const segs = size * sub;
    const half = size * 0.5;

    const geo = new THREE.PlaneGeometry(size * CELL_SIZE, size * CELL_SIZE, segs, segs);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const seasonPalettes = {
      spring: { light: '#9CCB6E', mid: '#86B65C', deep: '#709F4D' },
      summer: { light: '#92C75C', mid: '#78AD4C', deep: '#5D8F3B' },
      autumn: { light: '#C4B86B', mid: '#A99C54', deep: '#8E8044' },
      winter: { light: '#9FB892', mid: '#8AA482', deep: '#718A6E' },
    };
    const sp = seasonPalettes[this.season] || seasonPalettes.spring;
    const cGrassLight = new THREE.Color(sp.light);
    const cGrassMid = new THREE.Color(sp.mid);
    const cGrassDeep = new THREE.Color(sp.deep);
    const cSoilSlope = new THREE.Color('#AC7A50');
    const cFarmDark = new THREE.Color('#6D4A31');
    const cFarmRidge = new THREE.Color('#865D3F');
    const cRiverBed = new THREE.Color('#5A8C91');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const gx = wx / CELL_SIZE + half;
      const gy = wz / CELL_SIZE + half;

      const tx = Math.max(0, Math.min(size - 1, Math.floor(gx)));
      const ty = Math.max(0, Math.min(size - 1, Math.floor(gy)));
      const cell = grid[ty][tx];
      const isFarm = farmlandSet.has(`${tx},${ty}`);

      const isFlatStructure = Boolean(cell.floor || cell.wall || cell.fence || isFarm);
      // Use organic domain-warped shoreline & hillside curves everywhere except flat building/farm pads!
      let h = sampleCornerHeight(corners, gx, gy, size, !isFlatStructure) * ELEV_STEP;

      // Subtle organic clay pillowing & carved soil furrows inside enclosed farmland!
      const fy = gy - ty;
      if (isFarm) {
        // Gentle sculpted horizontal clay soil furrows!
        const furrow = Math.sin(fy * Math.PI * 4) * 0.032;
        h += furrow - 0.015;
      } else if (h < -0.22) {
        // Gently scoop curved stream bed smoothly deeper in center
        h -= 0.09;
      } else if (!cell.floor && !cell.wall) {
        // Very subtle hand-kneaded organic grass undulation
        h += Math.sin(gx * 1.9 + gy * 1.4) * 0.014;
      }

      // Soft rounded outer lip right at the island perimeter
      const edgeDist = Math.min(gx, gy, size - gx, size - gy);
      if (edgeDist < 0.22) {
        h -= (0.22 - edgeDist) * 0.28;
      }

      pos.setY(i, h);

      // Compute vertex slope using same organic warp for natural curved soil shoulders
      const hDx = sampleCornerHeight(corners, gx + 0.15, gy, size, !isFlatStructure) - sampleCornerHeight(corners, gx - 0.15, gy, size, !isFlatStructure);
      const hDy = sampleCornerHeight(corners, gx, gy + 0.15, size, !isFlatStructure) - sampleCornerHeight(corners, gx, gy - 0.15, size, !isFlatStructure);
      const slopeMag = Math.hypot(hDx, hDy);

      if (h < -0.20) {
        tmpCol.copy(cRiverBed);
      } else if (isFarm) {
        const ridgeT = 0.5 + 0.5 * Math.sin(fy * Math.PI * 4);
        tmpCol.copy(cFarmDark).lerp(cFarmRidge, ridgeT);
      } else {
        const mottle = 0.5 + 0.5 * Math.sin(gx * 0.85 + Math.cos(gy * 0.75) * 1.4);
        tmpCol.copy(cGrassMid).lerp(mottle > 0.5 ? cGrassLight : cGrassDeep, Math.abs(mottle - 0.5) * 1.15);
        // Slightly warmer sunlit terrace top
        if (cell.h > 0 && slopeMag < 0.2) {
          tmpCol.lerp(cGrassLight, 0.28);
        }
        // Soft sandy-soil transition right where curved grass meets stream water
        if (h < -0.05 && h >= -0.20) {
          tmpCol.lerp(cSoilSlope, 0.55);
        }
        // Soft warm earthen clay lip on sloped transitions (just like Concept A1!)
        if (slopeMag > 0.22 && !cell.floor && !cell.wall) {
          tmpCol.lerp(cSoilSlope, Math.min(0.75, (slopeMag - 0.22) * 1.8));
        }
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.01,
      bumpMap: this.clayBump,
      bumpScale: 0.018,
    });

    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = false;
    this.worldGroup.add(terrainMesh);
    this.pickMesh = terrainMesh;

    // In seamless View / Postcard mode, skip the outer soil rim, grass lip & bedrock slab completely!
    if (this.vistaEnabled) {
      return;
    }

    // ── Continuous Sculpted Warm-Brown Clay Soil Rim Skirt along all 4 outer island edges ──
    // Connects every perimeter terrain vertex smoothly down to y = -0.74 (never pokes through grass or stream!)
    const rimBottomY = -0.74;
    const rimPositions = [];
    const pushRimQuad = (ax, ay, az, bx, by, bz) => {
      // Two triangles facing outward
      rimPositions.push(
        ax, ay, az,
        ax, rimBottomY, az,
        bx, rimBottomY, bz,
        ax, ay, az,
        bx, rimBottomY, bz,
        bx, by, bz
      );
    };
    const getGridY = (ix, iz) => pos.getY(iz * (segs + 1) + ix);
    const getGridX = (ix, iz) => pos.getX(iz * (segs + 1) + ix);
    const getGridZ = (ix, iz) => pos.getZ(iz * (segs + 1) + ix);

    // South edge (iz = segs, ix: 0 -> segs-1)
    for (let ix = 0; ix < segs; ix++) {
      pushRimQuad(
        getGridX(ix, segs), getGridY(ix, segs), getGridZ(ix, segs),
        getGridX(ix + 1, segs), getGridY(ix + 1, segs), getGridZ(ix + 1, segs)
      );
    }
    // North edge (iz = 0, ix: segs -> 1)
    for (let ix = segs; ix > 0; ix--) {
      pushRimQuad(
        getGridX(ix, 0), getGridY(ix, 0), getGridZ(ix, 0),
        getGridX(ix - 1, 0), getGridY(ix - 1, 0), getGridZ(ix - 1, 0)
      );
    }
    // East edge (ix = segs, iz: segs -> 1)
    for (let iz = segs; iz > 0; iz--) {
      pushRimQuad(
        getGridX(segs, iz), getGridY(segs, iz), getGridZ(segs, iz),
        getGridX(segs, iz - 1), getGridY(segs, iz - 1), getGridZ(segs, iz - 1)
      );
    }
    // West edge (ix = 0, iz: 0 -> segs-1)
    for (let iz = 0; iz < segs; iz++) {
      pushRimQuad(
        getGridX(0, iz), getGridY(0, iz), getGridZ(0, iz),
        getGridX(0, iz + 1), getGridY(0, iz + 1), getGridZ(0, iz + 1)
      );
    }
    const rimGeo = new THREE.BufferGeometry();
    rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPositions, 3));
    rimGeo.computeVertexNormals();
    const rimMesh = new THREE.Mesh(rimGeo, this.mats.soilEdge);
    rimMesh.castShadow = true;
    rimMesh.receiveShadow = true;
    this.worldGroup.add(rimMesh);

    // ── Thick Frosted-Clay Grass Overhang Lip around land edges (Concept A1 plush clay look!) ──
    const lipGeo = createClayRoundedBox(1.06, 0.17, 0.24, 0.075, 2);
    const lipMatrices = [];
    const lipColors = [];
    const lipPalette = ['#87B75F', '#8FBE66', '#7EAD56'];
    const tryAddGrassLip = (x, y, ox, oz, rotY) => {
      const cell = grid[y][x];
      if (isWaterTile(cell)) return;
      const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);
      const ly = cell.h * ELEV_STEP - 0.07;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, jitter(x, y, 250, 0.02)));
      m.compose(new THREE.Vector3(wp.x + ox, ly, wp.z + oz), q, new THREE.Vector3(1.02, 1.0, 1.0));
      lipMatrices.push(m);
      lipColors.push(new THREE.Color(lipPalette[Math.floor(hash(x, y, 251) * lipPalette.length)]));
    };
    for (let i = 0; i < size; i++) {
      tryAddGrassLip(i, size - 1, 0, 0.45, 0);
      tryAddGrassLip(i, 0, 0, -0.45, 0);
      tryAddGrassLip(size - 1, i, 0.45, 0, Math.PI * 0.5);
      tryAddGrassLip(0, i, -0.45, 0, Math.PI * 0.5);
    }
    if (lipMatrices.length > 0) {
      const lipInst = new THREE.InstancedMesh(lipGeo, this.mats.slateWhiteBase, lipMatrices.length);
      lipInst.castShadow = true;
      lipInst.receiveShadow = true;
      for (let i = 0; i < lipMatrices.length; i++) {
        lipInst.setMatrixAt(i, lipMatrices[i]);
        lipInst.setColorAt(i, lipColors[i]);
      }
      lipInst.instanceMatrix.needsUpdate = true;
      if (lipInst.instanceColor) lipInst.instanceColor.needsUpdate = true;
      lipInst.visible = !this.vistaEnabled;
      this.lipInst = lipInst;
      this.worldGroup.add(lipInst);
    }

    // Thick Rounded Slate Bedrock Core Base safely BELOW stream level (top sits at y = -0.68)
    const coreBaseGeo = createClayRoundedBox(size * CELL_SIZE + 0.04, 0.54, size * CELL_SIZE + 0.04, 0.14, 2);
    const coreBaseMat = this.clayMat('#495562', { roughness: 0.88 });
    const coreBase = new THREE.Mesh(coreBaseGeo, coreBaseMat);
    coreBase.position.y = -1.08;
    coreBase.receiveShadow = true;
    coreBase.castShadow = true;
    this.worldGroup.add(coreBase);

    // Individually jiggled chunky rounded clay slate bedrock stones wrapping all 4 sides!
    const stoneTransforms = [];
    const stoneColors = [];
    const palette = ['#566370', '#647280', '#4A5663', '#6E7C8A', '#5D6A77'];

    const addSideStones = (side) => {
      for (let row = 0; row < 2; row++) {
        const yPos = -0.78 - row * 0.36;
        for (let idx = 0; idx < size; idx++) {
          const offset = (idx + 0.5 - half) * CELL_SIZE + (row === 1 ? 0.25 : -0.1);
          if (Math.abs(offset) > half - 0.25) continue;

          // Skip bedrock stone right where the stream spills out on the edge!
          const borderX = side === 0 ? idx : side === 1 ? idx : side === 2 ? size - 1 : 0;
          const borderY = side === 0 ? size - 1 : side === 1 ? 0 : side === 2 ? idx : idx;
          if (isWaterTile(grid[borderY][borderX]) && row === 0) continue;

          const m = new THREE.Matrix4();
          const posV = new THREE.Vector3();
          const quat = new THREE.Quaternion();
          const euler = new THREE.Euler(
            jitter(idx, row + side * 7, 1, 0.05),
            (side >= 2 ? Math.PI * 0.5 : 0) + jitter(idx, row + side * 7, 2, 0.06),
            jitter(idx, row + side * 7, 3, 0.05)
          );
          quat.setFromEuler(euler);

          const out = half + 0.02 + jitter(idx, row, side + 4, 0.04);
          if (side === 0) posV.set(offset, yPos, out);
          else if (side === 1) posV.set(offset, yPos, -out);
          else if (side === 2) posV.set(out, yPos, offset);
          else posV.set(-out, yPos, offset);

          const scaleV = new THREE.Vector3(
            1.18 + jitter(idx, row, side + 9, 0.16),
            0.96 + jitter(idx, row, side + 10, 0.12),
            0.92 + jitter(idx, row, side + 11, 0.10)
          );
          m.compose(posV, quat, scaleV);
          stoneTransforms.push(m);
          stoneColors.push(new THREE.Color(palette[Math.floor(hash(idx, row, side + 20) * palette.length)]));
        }
      }
    };
    for (let s = 0; s < 4; s++) addSideStones(s);

    const bedrockInst = new THREE.InstancedMesh(this.geos.bedrockStone, this.mats.slateWhiteBase, stoneTransforms.length);
    bedrockInst.castShadow = true;
    bedrockInst.receiveShadow = true;
    for (let i = 0; i < stoneTransforms.length; i++) {
      bedrockInst.setMatrixAt(i, stoneTransforms[i]);
      bedrockInst.setColorAt(i, stoneColors[i]);
    }
    bedrockInst.instanceMatrix.needsUpdate = true;
    if (bedrockInst.instanceColor) bedrockInst.instanceColor.needsUpdate = true;
    this.worldGroup.add(bedrockInst);
  }

  /**
   * 2. SEAMLESS Continuous Glossy Turquoise Epoxy-Resin Stream (ZERO square seams!),
   *    Submerged & Bank Pebbles + Curved Front Waterfall Spill & Clay Foam!
   */
  buildResinStreamAndWaterfall(grid, corners) {
    const size = grid.length;
    const half = size * 0.5;
    const waterLevel = -0.24;
    const pebbleMatrices = [];
    const pebbleColors = [];
    const pebblePalette = ['#8A9AA3', '#70848E', '#A3B0B5', '#61747D', '#B2A898'];

    // Build ONE continuous subdivided smooth resin water surface across the stream channel!
    // Vertices outside water drop cleanly below terrain so zero square seams ever show!
    let hasAnyWater = false;
    for (let y = 0; y < size && !hasAnyWater; y++) {
      for (let x = 0; x < size; x++) {
        if (isWaterTile(grid[y][x])) { hasAnyWater = true; break; }
      }
    }

    if (hasAnyWater) {
      const sub = 4;
      const segs = size * sub;
      const wGeo = new THREE.PlaneGeometry(size * CELL_SIZE - 0.04, size * CELL_SIZE - 0.04, segs, segs);
      wGeo.rotateX(-Math.PI * 0.5);
      const wPos = wGeo.attributes.position;
      const baseYArr = new Float32Array(wPos.count);

      for (let i = 0; i < wPos.count; i++) {
        const wx = wPos.getX(i);
        const wz = wPos.getZ(i);
        const gx = wx / CELL_SIZE + half;
        const gy = wz / CELL_SIZE + half;
        const groundH = sampleCornerHeight(corners, gx, gy, size, true) * ELEV_STEP;

        // Smoothly stay at waterLevel inside organically curved channels, tuck cleanly below dry land
        const wy = groundH < waterLevel + 0.16 ? waterLevel : groundH - 0.28;
        wPos.setY(i, wy);
        baseYArr[i] = wy;
      }
      wGeo.computeVertexNormals();
      wGeo.userData = { baseYArr };

      const wMesh = new THREE.Mesh(wGeo, this.mats.resinWater);
      wMesh.receiveShadow = true;
      this.worldGroup.add(wMesh);
      this.waterMesh = wMesh;
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isWaterTile(grid[y][x])) continue;
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);

        // Cute smooth submerged river pebbles (clearly visible through glossy resin!)
        for (let k = 0; k < 3; k++) {
          const pm = new THREE.Matrix4();
          const px = wp.x + jitter(x, y, 30 + k, 0.36);
          const pz = wp.z + jitter(x, y, 40 + k, 0.36);
          const q = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(jitter(x, y, 50 + k, 0.4), hash(x, y, 60 + k) * Math.PI, 0)
          );
          const sc = 0.58 + hash(x, y, 70 + k) * 0.58;
          pm.compose(new THREE.Vector3(px, -0.56, pz), q, new THREE.Vector3(sc, sc * 0.50, sc * 0.85));
          pebbleMatrices.push(pm);
          pebbleColors.push(new THREE.Color(pebblePalette[Math.floor(hash(x, y, 80 + k) * pebblePalette.length)]));
        }

        // Cute smooth clay boulders resting naturally along curved grassy riverbanks!
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let d = 0; d < dirs.length; d++) {
          const [dx, dy] = dirs[d];
          const nx = x + dx;
          const ny = y + dy;
          if (inBounds(nx, ny, size) && !isWaterTile(grid[ny][nx]) && !grid[ny][nx].floor && !grid[ny][nx].wall) {
            if (hash(x, y, 90 + d) > 0.42) {
              const pm = new THREE.Matrix4();
              const bx = wp.x + dx * 0.54 + jitter(x, y, 100 + d, 0.14);
              const bz = wp.z + dy * 0.54 + jitter(x, y, 110 + d, 0.14);
              const q = new THREE.Quaternion().setFromEuler(
                new THREE.Euler(0.12, hash(x, y, 120 + d) * Math.PI, 0.10)
              );
              const sc = 0.82 + hash(x, y, 130 + d) * 0.72;
              pm.compose(
                new THREE.Vector3(bx, grid[ny][nx].h * ELEV_STEP - 0.04, bz),
                q,
                new THREE.Vector3(sc, sc * 0.58, sc * 0.92)
              );
              pebbleMatrices.push(pm);
              pebbleColors.push(new THREE.Color(pebblePalette[Math.floor(hash(x, y, 140 + d) * pebblePalette.length)]));
            }
          }
        }

        // Glossy Epoxy-Resin Curved Waterfall Spill wherever stream reaches an outer edge!
        const checkSpill = (isEdge, ox, oz, rotY) => {
          if (this.vistaEnabled || !isEdge) return;
          const fallH = 1.24;
          const fallGeo = createClayRoundedBox(0.96, fallH, 0.22, 0.09, 2);
          const fall = new THREE.Mesh(fallGeo, this.mats.resinWaterfall);
          fall.position.set(wp.x + ox, waterLevel - fallH * 0.46, wp.z + oz);
          fall.rotation.y = rotY;
          this.worldGroup.add(fall);

          // Frothy white sculpted clay splash puddle at the foot of the waterfall!
          for (let f = 0; f < 5; f++) {
            const puff = new THREE.Mesh(this.geos.sphereLow, this.mats.foamClay);
            const r = 0.13 + hash(x, y, 160 + f) * 0.12;
            puff.scale.set(r * 1.55, r * 0.58, r * 1.55);
            const spread = (f - 2) * 0.20;
            puff.position.set(
              wp.x + ox + (rotY === 0 ? spread : 0.12 * Math.sign(ox)),
              -1.44,
              wp.z + oz + (rotY === 0 ? 0.12 * Math.sign(oz) : spread)
            );
            this.worldGroup.add(puff);
          }
        };
        checkSpill(y === size - 1, 0, 0.54, 0);
        checkSpill(y === 0, 0, -0.54, 0);
        checkSpill(x === size - 1, 0.54, 0, Math.PI * 0.5);
        checkSpill(x === 0, -0.54, 0, Math.PI * 0.5);
      }
    }

    if (pebbleMatrices.length > 0) {
      const pebInst = new THREE.InstancedMesh(this.geos.pebble, this.mats.slateWhiteBase, pebbleMatrices.length);
      pebInst.castShadow = true;
      pebInst.receiveShadow = true;
      for (let i = 0; i < pebbleMatrices.length; i++) {
        pebInst.setMatrixAt(i, pebbleMatrices[i]);
        pebInst.setColorAt(i, pebbleColors[i]);
      }
      pebInst.instanceMatrix.needsUpdate = true;
      if (pebInst.instanceColor) pebInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(pebInst);
    }
  }

  /**
   * 3. Context-Aware Natural Details:
   *    - Automatic rounded slate steps where a +1 stone floor meets a 0 meadow!
   *    - Lush multi-blade dark-green clay grass tufts + dainty pastel meadow wildflowers on open grass!
   */
  buildContextDetails(grid, corners, farmlandSet) {
    const size = grid.length;
    const stepMatrices = [];
    const stepColors = [];
    const sproutMatrices = [];
    const sproutColors = [];
    const flowerMatrices = [];
    const flowerColors = [];
    const grassPalette = ['#477B38', '#568B42', '#3D6D31', '#669C4B'];
    const flowerPalette = ['#FFFDF5', '#FFE57F', '#FFC4D4', '#FFF2B2'];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[y][x];
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);

        // Auto-place 2 cute rounded clay stone steps descending from a +1 patio to a 0 empty meadow!
        if (cell.floor && !cell.wall && cell.h === 1) {
          const dirs = [
            [0, 1, 0],
            [1, 0, Math.PI * 0.5],
            [0, -1, 0],
            [-1, 0, Math.PI * 0.5],
          ];
          for (const [dx, dy, rotY] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (!inBounds(nx, ny, size)) continue;
            const nb = grid[ny][nx];
            if (nb.h === 0 && !nb.floor && !nb.wall && !nb.fence && !nb.crop && !nb.prop && !farmlandSet.has(`${nx},${ny}`)) {
              for (let s = 0; s < 2; s++) {
                const m = new THREE.Matrix4();
                const dist = 0.58 + s * 0.36;
                const sy = ELEV_STEP * (0.76 - s * 0.44);
                const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY + jitter(x, y, 200 + s, 0.04), 0));
                m.compose(
                  new THREE.Vector3(wp.x + dx * dist, sy, wp.z + dy * dist),
                  q,
                  new THREE.Vector3(1.02 - s * 0.05, 1.0, 1.02)
                );
                stepMatrices.push(m);
                stepColors.push(new THREE.Color(s === 0 ? '#82909E' : '#707E8C'));
              }
              break;
            }
          }
        }

        // Lush multi-blade dark-green clay grass tufts & tiny meadow wildflowers on empty grass tiles!
        if (!isWaterTile(cell) && !cell.floor && !cell.path && !cell.wall && !cell.fence && !cell.crop && !cell.prop && !farmlandSet.has(`${x},${y}`)) {
          const tuftClusters = hash(x, y, 220) > 0.30 ? (hash(x, y, 221) > 0.55 ? 2 : 1) : 0;
          for (let tc = 0; tc < tuftClusters; tc++) {
            const ox = jitter(x, y, 222 + tc * 5, 0.34);
            const oz = jitter(x, y, 223 + tc * 5, 0.34);
            const gx = x + 0.5 + ox;
            const gy = y + 0.5 + oz;
            const sy = sampleCornerHeight(corners, gx, gy, size, true) * ELEV_STEP;
            if (sy < -0.14) continue; // Don't sprout grass underwater on curved riverbanks!

            const tuftCol = new THREE.Color(grassPalette[Math.floor(hash(x, y, 224 + tc) * grassPalette.length)]);
            // 3 fanned dark-green clay blades per tuft!
            for (let b = 0; b < 3; b++) {
              const ang = (b / 3) * Math.PI * 2 + hash(x, y, 225 + tc) * 2;
              const m = new THREE.Matrix4();
              const q = new THREE.Quaternion().setFromEuler(
                new THREE.Euler(Math.sin(ang) * 0.34, ang, Math.cos(ang) * 0.34)
              );
              const hSc = 0.42 + hash(x, y, 230 + tc * 3 + b) * 0.28;
              m.compose(
                new THREE.Vector3(wp.x + ox + Math.cos(ang) * 0.03, sy + 0.05, wp.z + oz + Math.sin(ang) * 0.03),
                q,
                new THREE.Vector3(0.85, hSc, 0.85)
              );
              sproutMatrices.push(m);
              sproutColors.push(tuftCol);
            }
          }

          // Random dainty meadow wildflowers (cream / butter-yellow / soft pink clay blossoms!)
          if (hash(x, y, 240) > 0.58) {
            const fx = jitter(x, y, 241, 0.32);
            const fz = jitter(x, y, 242, 0.32);
            const fy = sampleCornerHeight(corners, x + 0.5 + fx, y + 0.5 + fz, size, true) * ELEV_STEP;
            if (fy >= -0.08) {
              const fCol = new THREE.Color(flowerPalette[Math.floor(hash(x, y, 243) * flowerPalette.length)]);
              const count = hash(x, y, 244) > 0.5 ? 2 : 1;
              for (let k = 0; k < count; k++) {
                const dx = k === 0 ? 0 : jitter(x, y, 245, 0.11);
                const dz = k === 0 ? 0 : jitter(x, y, 246, 0.11);
                const fm = new THREE.Matrix4();
                const sc = 0.72 + hash(x, y, 247 + k) * 0.38;
                fm.compose(
                  new THREE.Vector3(wp.x + fx + dx, fy + 0.065, wp.z + fz + dz),
                  new THREE.Quaternion(),
                  new THREE.Vector3(sc, sc * 0.65, sc)
                );
                flowerMatrices.push(fm);
                flowerColors.push(fCol);
              }
            }
          }
        }
      }
    }

    if (stepMatrices.length > 0) {
      const stepInst = new THREE.InstancedMesh(this.geos.stepStone, this.mats.slateWhiteBase, stepMatrices.length);
      stepInst.castShadow = true;
      stepInst.receiveShadow = true;
      for (let i = 0; i < stepMatrices.length; i++) {
        stepInst.setMatrixAt(i, stepMatrices[i]);
        stepInst.setColorAt(i, stepColors[i]);
      }
      stepInst.instanceMatrix.needsUpdate = true;
      if (stepInst.instanceColor) stepInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(stepInst);
    }

    if (sproutMatrices.length > 0) {
      const spInst = new THREE.InstancedMesh(this.geos.stem, this.mats.slateWhiteBase, sproutMatrices.length);
      spInst.castShadow = true;
      for (let i = 0; i < sproutMatrices.length; i++) {
        spInst.setMatrixAt(i, sproutMatrices[i]);
        spInst.setColorAt(i, sproutColors[i]);
      }
      spInst.instanceMatrix.needsUpdate = true;
      if (spInst.instanceColor) spInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(spInst);
    }

    if (flowerMatrices.length > 0) {
      const flInst = new THREE.InstancedMesh(this.geos.berry, this.mats.slateWhiteBase, flowerMatrices.length);
      for (let i = 0; i < flowerMatrices.length; i++) {
        flInst.setMatrixAt(i, flowerMatrices[i]);
        flInst.setColorAt(i, flowerColors[i]);
      }
      flInst.instanceMatrix.needsUpdate = true;
      if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(flInst);
    }
  }

  /**
   * 4. Individually Jiggled Rounded Clay Slate Floors + Auto-Connected Stacked-Slate Walls
   *    + Automatic Warm-Wood Vertical Posts (直柱) & Horizontal Beams (橫樑) + Doors & Glowing Windows
   */
  buildSlateFloorsAndWalls(grid) {
    const size = grid.length;
    const floorMatrices = [];
    const floorColors = [];
    const brickMatrices = [];
    const brickColors = [];

    const floorPalette = ['#73808D', '#697683', '#7E8C99', '#64707D'];
    const brickPalette = ['#596673', '#677583', '#4E5A66', '#72808E', '#5F6C7A'];

    const pushBrick = (px, py, pz, rotY, sx, sy, sz, seedA, seedB) => {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(jitter(seedA, seedB, 1, 0.03), rotY + jitter(seedA, seedB, 2, 0.04), jitter(seedA, seedB, 3, 0.03))
      );
      m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz));
      brickMatrices.push(m);
      brickColors.push(new THREE.Color(brickPalette[Math.floor(hash(seedA, seedB, 4) * brickPalette.length)]));
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[y][x];
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);
        const baseY = cell.h * ELEV_STEP;

        // ── Hand-Laid Chunky Rounded Slate Flagstones (2×2 per floor tile!) ──
        if (cell.floor) {
          for (let fy = 0; fy < 2; fy++) {
            for (let fx = 0; fx < 2; fx++) {
              const m = new THREE.Matrix4();
              const ox = (fx - 0.5) * 0.48 + jitter(x * 2 + fx, y * 2 + fy, 11, 0.02);
              const oz = (fy - 0.5) * 0.48 + jitter(x * 2 + fx, y * 2 + fy, 12, 0.02);
              const oy = baseY + 0.03 + jitter(x * 2 + fx, y * 2 + fy, 13, 0.012);
              const q = new THREE.Quaternion().setFromEuler(
                new THREE.Euler(0, jitter(x * 2 + fx, y * 2 + fy, 14, 0.05), 0)
              );
              const sc = 0.96 + jitter(x * 2 + fx, y * 2 + fy, 15, 0.05);
              m.compose(new THREE.Vector3(wp.x + ox, oy, wp.z + oz), q, new THREE.Vector3(sc, 1, sc));
              floorMatrices.push(m);
              floorColors.push(
                new THREE.Color(floorPalette[Math.floor(hash(x * 2 + fx, y * 2 + fy, 16) * floorPalette.length)])
              );
            }
          }
        }

        // ── Organic Irregular Clay Stepping-Stone Footpath (圓石踏步小徑) ──
        if (cell.path && !cell.floor) {
          const stones = [
            [-0.22, -0.18, 0.62],
            [0.20, -0.06, 0.70],
            [-0.08, 0.22, 0.64],
          ];
          stones.forEach(([sx, sz, sScale], idx) => {
            const m = new THREE.Matrix4();
            const q = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(0, hash(x, y, 70 + idx) * Math.PI, 0)
            );
            const rx = sx + jitter(x, y, 75 + idx, 0.05);
            const rz = sz + jitter(x, y, 80 + idx, 0.05);
            m.compose(
              new THREE.Vector3(wp.x + rx, baseY + 0.03, wp.z + rz),
              q,
              new THREE.Vector3(sScale, 0.85, sScale * (0.85 + hash(x, y, 85 + idx) * 0.25))
            );
            floorMatrices.push(m);
            floorColors.push(
              new THREE.Color(floorPalette[Math.floor(hash(x, y, 90 + idx) * floorPalette.length)])
            );
          });
        }

        // ── Arched Wooden Stream Bridge spanning -1 water tiles (auto-oriented across banks!) ──
        if (cell.bridge && isWaterTile(cell)) {
          const waterNS =
            (y > 0 && isWaterTile(grid[y - 1][x])) ||
            (y < size - 1 && isWaterTile(grid[y + 1][x]));
          const waterEW =
            (x > 0 && isWaterTile(grid[y][x - 1])) ||
            (x < size - 1 && isWaterTile(grid[y][x + 1]));
          const spanNS = waterEW && !waterNS;
          const bTpl = this.glbTemplates.get('bridge');
          if (bTpl) {
            const br = bTpl.clone(true);
            br.position.set(wp.x, -0.14, wp.z);
            br.rotation.y = spanNS ? Math.PI * 0.5 : 0;
            br.scale.setScalar(1.06);
            this.worldGroup.add(br);
          } else {
            const fallback = new THREE.Mesh(createClayRoundedBox(1.18, 0.14, 0.72, 0.04, 1), this.mats.woodLight);
            fallback.position.set(wp.x, 0.04, wp.z);
            fallback.rotation.y = spanNS ? Math.PI * 0.5 : 0;
            fallback.castShadow = true;
            this.worldGroup.add(fallback);
          }
        }

        if (!cell.wall) continue;

        // ── Auto-Connected Stacked Clay Slate Wall / Door / Window ──
        const mask = getNeighborMask(grid, x, y, (nb) => Boolean(nb.wall));
        const hasN = Boolean(mask & 1); // -z
        const hasE = Boolean(mask & 2); // +x
        const hasS = Boolean(mask & 4); // +z
        const hasW = Boolean(mask & 8); // -x
        const isStraightX = hasE && hasW && !hasN && !hasS;
        const isStraightZ = hasN && hasS && !hasE && !hasW;
        const needsCornerPost = !isStraightX && !isStraightZ;

        const isOpening = cell.wall === 'door' || cell.wall === 'window';

        // Stack 6 distinct courses of rounded slate stones over a dark recessed mortar core
        // so EVERY individual rounded stone slab pops with crisp dark shadow seams (Concept A1 look!)
        const addWallArm = (dx, dz, rotY, shortArm) => {
          const dist = shortArm ? 0.37 : 0.27;
          const lengthScale = shortArm ? 0.85 : 1.62;
          // Recessed dark mortar backing core
          const mortarCore = new THREE.Mesh(
            new THREE.BoxGeometry(shortArm ? 0.26 : 0.50, WALL_HEIGHT - 0.08, 0.16),
            this.mats.mortarDark
          );
          mortarCore.rotation.y = rotY;
          mortarCore.position.set(wp.x + dx * dist, baseY + (WALL_HEIGHT - 0.08) * 0.5, wp.z + dz * dist);
          mortarCore.castShadow = true;
          this.worldGroup.add(mortarCore);

          for (let c = 0; c < 6; c++) {
            const cy = baseY + 0.10 + c * 0.18;
            const stagger = (c % 2 === 0 ? 0.035 : -0.035);
            pushBrick(
              wp.x + dx * (dist + stagger * 0.45),
              cy,
              wp.z + dz * (dist + stagger * 0.45),
              rotY,
              lengthScale,
              0.92,
              1.10,
              x * 13 + c * 3 + Math.round(dx * 5),
              y * 17 + Math.round(dz * 5)
            );
          }
          // Automatic Horizontal Timber Top Beam (橫樑)
          const beam = new THREE.Mesh(this.geos.woodBeam, this.mats.woodWarm);
          beam.scale.set(shortArm ? 0.34 : 0.56, 1, 1.18);
          beam.rotation.y = rotY;
          beam.position.set(wp.x + dx * dist, baseY + WALL_HEIGHT, wp.z + dz * dist);
          beam.castShadow = true;
          beam.receiveShadow = true;
          this.worldGroup.add(beam);
        };

        if (hasN) addWallArm(0, -1, Math.PI * 0.5, isOpening);
        if (hasS) addWallArm(0, 1, Math.PI * 0.5, isOpening);
        if (hasE) addWallArm(1, 0, 0, isOpening);
        if (hasW) addWallArm(-1, 0, 0, isOpening);

        if (cell.wall === 'wall') {
          // Solid center stone core (seamless corner masonry!)
          for (let c = 0; c < 6; c++) {
            const cy = baseY + 0.10 + c * 0.18;
            pushBrick(wp.x, cy, wp.z, (c % 2) * (Math.PI * 0.5), 1.05, 0.92, 1.16, x * 23 + c, y * 19);
          }
          // Automatic Corner / Endpoint / Junction Timber Vertical Post (直柱)
          if (needsCornerPost) {
            const post = new THREE.Mesh(this.geos.woodPost, this.mats.woodDark);
            post.position.set(wp.x, baseY + (WALL_HEIGHT + 0.08) * 0.5, wp.z);
            post.castShadow = true;
            post.receiveShadow = true;
            this.worldGroup.add(post);
          } else {
            // Center top timber cap joining straight beams
            const beamCap = new THREE.Mesh(this.geos.woodBeam, this.mats.woodWarm);
            beamCap.scale.set(0.55, 1, 1.15);
            beamCap.rotation.y = isStraightZ ? Math.PI * 0.5 : 0;
            beamCap.position.set(wp.x, baseY + WALL_HEIGHT, wp.z);
            beamCap.castShadow = true;
            this.worldGroup.add(beamCap);
          }
        } else if (cell.wall === 'door') {
          const alongX = (hasE || hasW) && !(hasN && hasS);
          const rotY = alongX ? 0 : Math.PI * 0.5;
          const doorGroup = new THREE.Group();
          doorGroup.position.set(wp.x, baseY, wp.z);
          doorGroup.rotation.y = rotY;

          // Flanking automatic vertical timber door posts (直柱)
          const postL = new THREE.Mesh(this.geos.woodPost, this.mats.woodDark);
          postL.position.set(-0.28, (WALL_HEIGHT + 0.04) * 0.5, 0);
          postL.castShadow = true;
          const postR = new THREE.Mesh(this.geos.woodPost, this.mats.woodDark);
          postR.position.set(0.28, (WALL_HEIGHT + 0.04) * 0.5, 0);
          postR.castShadow = true;

          // Overhead lintel horizontal beam (橫樑)
          const lintel = new THREE.Mesh(this.geos.woodBeam, this.mats.woodWarm);
          lintel.scale.set(0.76, 1.15, 1.3);
          lintel.position.set(0, WALL_HEIGHT - 0.02, 0);
          lintel.castShadow = true;

          // Cozy chunky wooden plank door
          const doorGeo = createClayRoundedBox(0.46, WALL_HEIGHT - 0.14, 0.14, 0.035, 1);
          const doorMesh = new THREE.Mesh(doorGeo, this.mats.woodLight);
          doorMesh.position.set(0, (WALL_HEIGHT - 0.14) * 0.5 + 0.05, 0);
          doorMesh.castShadow = true;
          doorMesh.receiveShadow = true;

          // Cute brass/clay doorknob on both sides
          const knobGeo = new THREE.SphereGeometry(0.038, 8, 8);
          const knobMat = this.clayMat('#E8C068', { roughness: 0.45, metalness: 0.25 });
          const knobA = new THREE.Mesh(knobGeo, knobMat);
          knobA.position.set(0.13, 0.42, 0.09);
          const knobB = new THREE.Mesh(knobGeo, knobMat);
          knobB.position.set(0.13, 0.42, -0.09);

          doorGroup.add(postL, postR, lintel, doorMesh, knobA, knobB);
          this.worldGroup.add(doorGroup);
        } else if (cell.wall === 'window') {
          const alongX = (hasE || hasW) && !(hasN && hasS);
          const rotY = alongX ? 0 : Math.PI * 0.5;
          const winGroup = new THREE.Group();
          winGroup.position.set(wp.x, baseY, wp.z);
          winGroup.rotation.y = rotY;

          // Lower slate sill courses (2 courses)
          for (let c = 0; c < 2; c++) {
            pushBrick(wp.x, baseY + 0.11 + c * 0.17, wp.z, rotY, 1.55, 1.0, 1.05, x * 31 + c, y * 29);
          }

          // Flanking timber jamb posts + sill + top beam
          const pL = new THREE.Mesh(this.geos.woodPost, this.mats.woodDark);
          pL.scale.set(0.85, 1, 0.85);
          pL.position.set(-0.26, (WALL_HEIGHT + 0.04) * 0.5, 0);
          const pR = new THREE.Mesh(this.geos.woodPost, this.mats.woodDark);
          pR.scale.set(0.85, 1, 0.85);
          pR.position.set(0.26, (WALL_HEIGHT + 0.04) * 0.5, 0);

          const sill = new THREE.Mesh(this.geos.woodBeam, this.mats.woodWarm);
          sill.scale.set(0.68, 0.72, 1.45);
          sill.position.set(0, 0.38, 0);

          const header = new THREE.Mesh(this.geos.woodBeam, this.mats.woodWarm);
          header.scale.set(0.76, 1.1, 1.32);
          header.position.set(0, WALL_HEIGHT - 0.02, 0);

          // Glowing warm amber clay window pane + cute cross mullions + wooden shutters!
          const sleepInDeepNight = (x + y) % 2 === 1;
          const glassGeo = createClayRoundedBox(0.42, 0.48, 0.12, 0.02, 1);
          const glass = new THREE.Mesh(
            glassGeo,
            sleepInDeepNight ? this.mats.windowNightDim : this.mats.windowDay
          );
          glass.position.set(0, 0.70, 0);

          const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.16), this.mats.woodDark);
          mulV.position.set(0, 0.70, 0);
          const mulH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.16), this.mats.woodDark);
          mulH.position.set(0, 0.70, 0);

          // Chunky clay wooden louvered shutters flanking both sides of the window (Concept A1 charm!)
          const shutterGeo = createClayRoundedBox(0.14, 0.48, 0.06, 0.018, 1);
          for (const sideZ of [-1, 1]) {
            const shL = new THREE.Mesh(shutterGeo, this.mats.woodWarm);
            shL.position.set(-0.28, 0.70, sideZ * 0.12);
            shL.rotation.y = sideZ * 0.18;
            const shR = new THREE.Mesh(shutterGeo, this.mats.woodWarm);
            shR.position.set(0.28, 0.70, sideZ * 0.12);
            shR.rotation.y = -sideZ * 0.18;
            winGroup.add(shL, shR);
          }

          winGroup.add(pL, pR, sill, header, glass, mulV, mulH);
          this.addGlowHalo(winGroup, 0, 0.70, 0.16, '#FFC766', 1.15, {
            baseOpacity: 0.44,
            sleepInDeepNight,
            type: 'window',
            phase: (x + y) * 0.7,
          });
          this.worldGroup.add(winGroup);

          // Warm amber PointLight glowing out of the window at twilight/night!
          if (this.nightLights.length < 10) {
            const pt = new THREE.PointLight('#FFBA52', 0, 3.8, 2);
            pt.position.set(wp.x, baseY + 0.65, wp.z);
            pt.userData = { dayIntensity: 0, nightIntensity: 1.45, sleepInDeepNight };
            this.worldGroup.add(pt);
            this.nightLights.push(pt);
          }
        }
      }
    }

    if (floorMatrices.length > 0) {
      const flInst = new THREE.InstancedMesh(this.geos.slateFloorTile, this.mats.slateWhiteBase, floorMatrices.length);
      flInst.receiveShadow = true;
      flInst.castShadow = false;
      for (let i = 0; i < floorMatrices.length; i++) {
        flInst.setMatrixAt(i, floorMatrices[i]);
        flInst.setColorAt(i, floorColors[i]);
      }
      flInst.instanceMatrix.needsUpdate = true;
      if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(flInst);
    }

    if (brickMatrices.length > 0) {
      const brInst = new THREE.InstancedMesh(this.geos.slateBrick, this.mats.slateWhiteBase, brickMatrices.length);
      brInst.castShadow = true;
      brInst.receiveShadow = true;
      for (let i = 0; i < brickMatrices.length; i++) {
        brInst.setMatrixAt(i, brickMatrices[i]);
        brInst.setColorAt(i, brickColors[i]);
      }
      brInst.instanceMatrix.needsUpdate = true;
      if (brInst.instanceColor) brInst.instanceColor.needsUpdate = true;
      this.worldGroup.add(brInst);
    }
  }

  /**
   * 5. Auto-Connecting Chunky Rounded Wooden Fences (矮木柵欄)
   */
  buildWoodenFences(grid) {
    const size = grid.length;
    const postMatrices = [];
    const railMatrices = [];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[y][x];
        if (!cell.fence) continue;
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);
        const baseY = cell.h * ELEV_STEP;
        const mask = getNeighborMask(grid, x, y, (nb) => Boolean(nb.fence || nb.wall));

        // Slightly jiggled handmade fence post
        const pm = new THREE.Matrix4();
        const pq = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(jitter(x, y, 301, 0.05), hash(x, y, 302) * Math.PI, jitter(x, y, 303, 0.05))
        );
        const pH = 0.96 + jitter(x, y, 304, 0.09);
        pm.compose(new THREE.Vector3(wp.x, baseY + 0.21 * pH, wp.z), pq, new THREE.Vector3(1, pH, 1));
        postMatrices.push(pm);

        const pushRail = (dx, dz, rotY) => {
          for (const ry of [0.14, 0.30]) {
            const rm = new THREE.Matrix4();
            const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, jitter(x, y, 310 + Math.round(ry * 10), 0.03)));
            rm.compose(new THREE.Vector3(wp.x + dx * 0.27, baseY + ry, wp.z + dz * 0.27), rq, new THREE.Vector3(1, 1, 1));
            railMatrices.push(rm);
          }
        };
        if (mask & 1) pushRail(0, -1, Math.PI * 0.5);
        if (mask & 4) pushRail(0, 1, Math.PI * 0.5);
        if (mask & 2) pushRail(1, 0, 0);
        if (mask & 8) pushRail(-1, 0, 0);
      }
    }

    if (postMatrices.length > 0) {
      const pInst = new THREE.InstancedMesh(this.geos.fencePost, this.mats.woodWarm, postMatrices.length);
      pInst.castShadow = true;
      pInst.receiveShadow = true;
      postMatrices.forEach((m, i) => pInst.setMatrixAt(i, m));
      pInst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(pInst);
    }
    if (railMatrices.length > 0) {
      const rInst = new THREE.InstancedMesh(this.geos.fenceRail, this.mats.woodLight, railMatrices.length);
      rInst.castShadow = true;
      rInst.receiveShadow = true;
      railMatrices.forEach((m, i) => rInst.setMatrixAt(i, m));
      rInst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(rInst);
    }
  }

  /**
   * 6. Handmade Polymer-Clay Crops & Wutai Scenic Props (100% Unified Clay Material!)
   */
  buildCropsAndProps(grid) {
    const size = grid.length;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = grid[y][x];
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);
        const baseY = cell.h * ELEV_STEP;

        if (cell.crop) {
          const tpl = this.glbTemplates.get(cell.crop);
          const g = tpl ? tpl.clone(true) : this.createClayCrop(cell.crop, x, y);
          g.position.set(wp.x, baseY, wp.z);
          g.rotation.y = hash(x, y, 400) * Math.PI * 2;
          const sc = (tpl ? 1.16 : 1.0) * (0.92 + hash(x, y, 401) * 0.16);
          g.scale.setScalar(sc);
          this.worldGroup.add(g);
          this.animatedSway.push({ obj: g, phase: hash(x, y, 402) * Math.PI * 2, amp: 0.036 });
        }

        if (cell.prop) {
          const tpl = this.glbTemplates.get(cell.prop);
          const g = tpl ? tpl.clone(true) : this.createClayProp(cell.prop, x, y, wp, baseY);
          g.position.set(wp.x, baseY, wp.z);

          if (tpl) {
            const scaleMap = {
              cherry_tree: 1.24,
              mountain_tree: 1.20,
              lily: 1.12,
              hearth: 1.12,
              lantern: 1.06,
              totem: 1.08,
              swing: 1.15,
              granary: 1.18,
              slate_table: 1.12,
              totem_stele: 1.12,
              aiyu_trellis: 1.16,
              coffee_bush: 1.12,
              millet_rack: 1.14,
              fern_rock: 1.12,
              bamboo_spout: 1.12,
            };
            const baseSc = scaleMap[cell.prop] || 1.0;
            const organicJitterProps = new Set(['cherry_tree', 'mountain_tree', 'lily', 'coffee_bush', 'fern_rock']);
            const jitterSc = organicJitterProps.has(cell.prop)
              ? (0.92 + hash(x, y, 451) * 0.16)
              : 1.0;
            g.scale.setScalar(baseSc * jitterSc);

            // Slight natural orientation for outdoor Rukai structures (face stream / front cleanly)
            if (cell.prop === 'bamboo_spout') {
              // Auto-face stream if adjacent to water!
              const wMask = getNeighborMask(grid, x, y, (nb) => isWaterTile(nb));
              if (wMask & 2) g.rotation.y = 0;
              else if (wMask & 4) g.rotation.y = -Math.PI * 0.5;
              else if (wMask & 8) g.rotation.y = Math.PI;
              else if (wMask & 1) g.rotation.y = Math.PI * 0.5;
            } else if (cell.prop === 'swing' || cell.prop === 'millet_rack') {
              this.animatedSway.push({
                obj: g,
                phase: hash(x, y, 458) * Math.PI * 2,
                amp: cell.prop === 'swing' ? 0.022 : 0.016,
              });
            }

            // Attach warm 3D point lights + rising clay smoke puffs + soft additive glow halos!
            if (cell.prop === 'hearth') {
              for (let s = 0; s < 3; s++) {
                const puff = new THREE.Mesh(this.geos.sphereLow, this.mats.smokePuff);
                puff.scale.setScalar(0.08);
                puff.position.set(0, 0.36 + s * 0.22, 0);
                g.add(puff);
                this.animatedSmoke.push({ obj: puff, offset: s / 3, baseY: 0.36 });
              }
              this.addGlowHalo(this.worldGroup, wp.x, baseY + 0.38, wp.z, '#FF943D', 1.65, {
                baseOpacity: 0.62,
                sleepInDeepNight: false,
                type: 'hearth',
                phase: x * 0.9 + y,
              });
              if (this.nightLights.length < 10) {
                const pt = new THREE.PointLight('#FF8830', 0, 4.4, 2);
                pt.position.set(wp.x, baseY + 0.45, wp.z);
                pt.userData = { dayIntensity: 0.4, nightIntensity: 2.3, sleepInDeepNight: false };
                this.worldGroup.add(pt);
                this.nightLights.push(pt);
              }
            } else if (cell.prop === 'lantern') {
              const sleepInDeepNight = (x + y) % 2 === 1;
              this.addGlowHalo(this.worldGroup, wp.x, baseY + 0.56, wp.z, '#FFD475', 1.35, {
                baseOpacity: 0.56,
                sleepInDeepNight,
                type: 'lantern',
                phase: x * 1.1 + y * 0.5,
              });
              if (this.nightLights.length < 10) {
                const pt = new THREE.PointLight('#FFC25C', 0, 4.6, 2);
                pt.position.set(wp.x, baseY + 0.68, wp.z);
                pt.userData = { dayIntensity: 0, nightIntensity: 2.4, sleepInDeepNight };
                this.worldGroup.add(pt);
                this.nightLights.push(pt);
              }
            }
          }

          if (cell.prop === 'cherry_tree' || cell.prop === 'mountain_tree' || cell.prop === 'lily' || cell.prop === 'coffee_bush' || cell.prop === 'fern_rock') {
            g.rotation.y = hash(x, y, 450) * Math.PI * 2;
            if (!tpl) {
              const sc = 0.92 + hash(x, y, 451) * 0.16;
              g.scale.setScalar(sc);
            }
            this.animatedSway.push({
              obj: g,
              phase: hash(x, y, 452) * Math.PI * 2,
              amp: cell.prop === 'lily' || cell.prop === 'fern_rock' ? 0.032 : 0.018,
            });
          }
          this.worldGroup.add(g);
        }
      }
    }
  }

  createClayCrop(type, x, y) {
    const g = new THREE.Group();

    if (type === 'taro') {
      // Plump emerald heart-shaped clay taro leaves on thick stems
      const leaves = 5;
      for (let i = 0; i < leaves; i++) {
        const ang = (i / leaves) * Math.PI * 2 + jitter(x, y, 500 + i, 0.25);
        const h = 0.26 + hash(x, y, 510 + i) * 0.16;
        const r = 0.14 + hash(x, y, 520 + i) * 0.09;

        const stem = new THREE.Mesh(this.geos.stem, this.mats.taroStem);
        stem.scale.set(1.1, h / 0.34, 1.1);
        stem.position.set(Math.cos(ang) * r * 0.55, h * 0.5, Math.sin(ang) * r * 0.55);
        stem.rotation.z = -Math.cos(ang) * 0.32;
        stem.rotation.x = Math.sin(ang) * 0.32;
        stem.castShadow = true;

        const leaf = new THREE.Mesh(this.geos.leafDisc, this.mats.taroLeaf);
        leaf.scale.set(1.12, 0.28, 1.32);
        leaf.position.set(Math.cos(ang) * r, h + 0.03, Math.sin(ang) * r);
        leaf.rotation.y = -ang;
        leaf.rotation.x = 0.28;
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        g.add(stem, leaf);
      }
    } else if (type === 'quinoa') {
      // Vibrant plump crimson/orange/gold clay berry clusters of Formosan Red Quinoa!
      const stalks = 4;
      const mats = [this.mats.quinoaRed, this.mats.quinoaOrange, this.mats.quinoaGold];
      for (let s = 0; s < stalks; s++) {
        const ang = (s / stalks) * Math.PI * 2 + 0.4;
        const r = 0.14;
        const sx = Math.cos(ang) * r;
        const sz = Math.sin(ang) * r;

        const stem = new THREE.Mesh(this.geos.stem, this.mats.milletBlade);
        stem.scale.set(0.85, 1.35, 0.85);
        stem.position.set(sx, 0.22, sz);
        stem.castShadow = true;
        g.add(stem);

        // Stacked plump clay quinoa berries forming a lush plume!
        const mat = mats[(s + x + y) % mats.length];
        for (let b = 0; b < 6; b++) {
          const berry = new THREE.Mesh(this.geos.berry, mat);
          const by = 0.28 + b * 0.062;
          const bAng = b * 1.4 + s;
          const bRad = b < 4 ? 0.055 : 0.025;
          berry.position.set(sx + Math.cos(bAng) * bRad, by, sz + Math.sin(bAng) * bRad);
          berry.scale.setScalar(1.08 - b * 0.08);
          berry.castShadow = true;
          g.add(berry);
        }
      }
    } else if (type === 'millet') {
      // Golden drooping foxtail millet stalks + curved green clay blades
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2 + jitter(x, y, 540 + s, 0.2);
        const pivot = new THREE.Group();
        pivot.position.set(Math.cos(ang) * 0.12, 0, Math.sin(ang) * 0.12);
        pivot.rotation.y = -ang;

        const stalk = new THREE.Mesh(this.geos.stem, this.mats.milletBlade);
        stalk.scale.set(0.75, 1.25, 0.75);
        stalk.position.y = 0.21;
        stalk.rotation.z = -0.18;
        pivot.add(stalk);

        // Curved drooping golden foxtail head (3 plump overlapping beads)
        for (let k = 0; k < 4; k++) {
          const bead = new THREE.Mesh(this.geos.berry, this.mats.milletGold);
          bead.scale.set(1.15, 1.35, 1.05);
          bead.position.set(0.06 + k * 0.055, 0.44 - k * 0.045, 0);
          bead.castShadow = true;
          pivot.add(bead);
        }
        g.add(pivot);
      }
    }
    return g;
  }

  createClayProp(type, x, y, wp, baseY) {
    const g = new THREE.Group();

    if (type === 'cherry_tree' || type === 'mountain_tree') {
      const isSakura = type === 'cherry_tree';
      // Sturdy tapered handmade clay tree trunk
      const trunkGeo = new THREE.CylinderGeometry(0.11, 0.18, 0.68, 9);
      const trunk = new THREE.Mesh(trunkGeo, this.mats.woodDark);
      trunk.position.y = 0.34;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);

      // Fluffy cluster of overlapping matte clay spheres (super cozy Nintendo diorama silhouette!)
      const palettes = isSakura
        ? [this.mats.sakuraPink1, this.mats.sakuraPink2, this.mats.sakuraPink3]
        : [this.mats.treeGreen1, this.mats.treeGreen2, this.mats.treeGreen3];

      const puffs = isSakura
        ? [
            [0, 1.02, 0, 0.44],
            [0.30, 0.84, 0.12, 0.34],
            [-0.28, 0.86, 0.18, 0.34],
            [0.08, 0.82, -0.28, 0.35],
            [-0.18, 0.96, -0.14, 0.30],
            [0.18, 1.08, 0.06, 0.28],
          ]
        : [
            [0, 0.72, 0, 0.46],
            [0, 1.05, 0, 0.38],
            [0, 1.32, 0, 0.25],
            [0.24, 0.76, 0.18, 0.28],
            [-0.24, 0.78, -0.16, 0.28],
          ];

      puffs.forEach(([px, py, pz, r], idx) => {
        const puff = new THREE.Mesh(this.geos.sphereLow, palettes[idx % palettes.length]);
        puff.position.set(px, py, pz);
        puff.scale.set(r, r * (isSakura ? 0.92 : 0.85), r);
        puff.castShadow = true;
        puff.receiveShadow = true;
        g.add(puff);
      });
    } else if (type === 'lily') {
      // Cute Taiwan wild lily cluster (3 white trumpets + emerald clay leaves)
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const leaf = new THREE.Mesh(this.geos.leafDisc, this.mats.taroLeaf);
        leaf.scale.set(0.55, 0.22, 1.05);
        leaf.position.set(Math.cos(ang) * 0.14, 0.08, Math.sin(ang) * 0.14);
        leaf.rotation.y = -ang;
        leaf.rotation.x = 0.4;
        g.add(leaf);
      }
      const blooms = [
        [0, 0.32, 0, 0.13],
        [0.15, 0.24, 0.11, 0.11],
        [-0.14, 0.26, -0.09, 0.11],
      ];
      for (const [bx, by, bz, br] of blooms) {
        const st = new THREE.Mesh(this.geos.stem, this.mats.taroStem);
        st.scale.set(0.6, by / 0.34, 0.6);
        st.position.set(bx, by * 0.5, bz);
        const petal = new THREE.Mesh(new THREE.ConeGeometry(br, br * 1.4, 7), this.mats.lilyWhite);
        petal.position.set(bx, by, bz);
        petal.rotation.x = Math.PI;
        petal.castShadow = true;
        const center = new THREE.Mesh(this.geos.berry, this.mats.lilyCenter);
        center.scale.setScalar(0.65);
        center.position.set(bx, by + 0.05, bz);
        g.add(st, petal, center);
      }
    } else if (type === 'hearth') {
      // Chunky stacked clay-slate ring Fire Pit with glowing orange clay flames & rising smoke puffs!
      const ringCount = 8;
      for (let i = 0; i < ringCount; i++) {
        const ang = (i / ringCount) * Math.PI * 2;
        const stone = new THREE.Mesh(this.geos.slateBrick, this.clayMat(i % 2 === 0 ? '#657380' : '#576470'));
        stone.scale.set(0.76, 0.9, 0.72);
        stone.position.set(Math.cos(ang) * 0.26, 0.11, Math.sin(ang) * 0.26);
        stone.rotation.y = -ang + Math.PI * 0.5;
        stone.castShadow = true;
        stone.receiveShadow = true;
        g.add(stone);
      }
      // Glowing embers & cute clay flame teardrops
      const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 7), this.mats.fireGlow);
      flame1.position.set(0, 0.18, 0);
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.19, 7), this.mats.lanternGlow);
      flame2.position.set(0.05, 0.15, 0.04);
      g.add(flame1, flame2);

      // Rising clay smoke puffs
      for (let s = 0; s < 3; s++) {
        const puff = new THREE.Mesh(this.geos.sphereLow, this.mats.smokePuff);
        puff.scale.setScalar(0.08);
        puff.position.set(0, 0.35 + s * 0.22, 0);
        g.add(puff);
        this.animatedSmoke.push({ obj: puff, offset: s / 3, baseY: 0.32 });
      }

      this.addGlowHalo(this.worldGroup, wp.x, baseY + 0.36, wp.z, '#FF943D', 1.55, {
        baseOpacity: 0.6,
        sleepInDeepNight: false,
        type: 'hearth',
        phase: x + y,
      });
      if (this.nightLights.length < 10) {
        const pt = new THREE.PointLight('#FF8830', 0, 4.2, 2);
        pt.position.set(wp.x, baseY + 0.42, wp.z);
        pt.userData = { dayIntensity: 0.35, nightIntensity: 2.1, sleepInDeepNight: false };
        this.worldGroup.add(pt);
        this.nightLights.push(pt);
      }
    } else if (type === 'lantern') {
      // Stacked Rukai clay slate garden lantern with glowing warm core!
      const base = new THREE.Mesh(createClayRoundedBox(0.36, 0.12, 0.36, 0.04, 1), this.clayMat('#5D6B78'));
      base.position.y = 0.06;
      const shaft = new THREE.Mesh(createClayRoundedBox(0.22, 0.30, 0.22, 0.04, 1), this.clayMat('#6E7D8A'));
      shaft.position.y = 0.26;
      const core = new THREE.Mesh(createClayRoundedBox(0.24, 0.22, 0.24, 0.04, 1), this.mats.lanternGlow);
      core.position.y = 0.50;
      const cap = new THREE.Mesh(createClayRoundedBox(0.42, 0.12, 0.42, 0.05, 2), this.clayMat('#586573'));
      cap.position.y = 0.66;
      const finial = new THREE.Mesh(this.geos.berry, this.clayMat('#72808E'));
      finial.scale.setScalar(1.2);
      finial.position.y = 0.76;
      [base, shaft, cap, finial].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
      g.add(base, shaft, core, cap, finial);

      const sleepInDeepNight = (x + y) % 2 === 1;
      this.addGlowHalo(this.worldGroup, wp.x, baseY + 0.54, wp.z, '#FFD475', 1.32, {
        baseOpacity: 0.55,
        sleepInDeepNight,
        type: 'lantern',
        phase: x * 1.1 + y,
      });
      if (this.nightLights.length < 10) {
        const pt = new THREE.PointLight('#FFC25C', 0, 4.5, 2);
        pt.position.set(wp.x, baseY + 0.65, wp.z);
        pt.userData = { dayIntensity: 0, nightIntensity: 2.2, sleepInDeepNight };
        this.worldGroup.add(pt);
        this.nightLights.push(pt);
      }
    } else if (type === 'totem') {
      // Carved wooden stump pedestal + plump Rukai terracotta ceramic clay pot!
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.34, 10), this.mats.woodDark);
      stump.position.y = 0.17;
      stump.castShadow = true;
      stump.receiveShadow = true;

      const potBody = new THREE.Mesh(this.geos.sphereLow, this.mats.terracotta);
      potBody.scale.set(0.21, 0.19, 0.21);
      potBody.position.y = 0.49;
      potBody.castShadow = true;

      const potBand = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.06, 12), this.mats.terracottaBand);
      potBand.position.y = 0.49;

      const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 14), this.mats.terracotta);
      potRim.rotation.x = Math.PI * 0.5;
      potRim.position.y = 0.66;
      potRim.castShadow = true;

      g.add(stump, potBody, potBand, potRim);
    }

    return g;
  }

  /**
   * 7. One-Click Whole-Building Clay-Tiled Gable Roofs
   *    — Real overlapping individually jiggled clay slate tiles + floating golden holographic lift!
   */
  buildWholeBuildingRoofs(grid) {
    const size = grid.length;
    const roofGroups = collectRoofGroups(grid);
    const tilePalette = ['#6B7987', '#778594', '#5E6C7A', '#7E8D9B', '#647280'];

    for (const rg of roofGroups) {
      const group = new THREE.Group();
      const centerGX = (rg.minX + rg.maxX + 1) * 0.5;
      const centerGY = (rg.minY + rg.maxY + 1) * 0.5;
      const wc = gridToWorldXZ(centerGX, centerGY, size);
      const baseY = rg.maxH * ELEV_STEP + WALL_HEIGHT + 0.02;

      const spanX = (rg.maxX - rg.minX + 1) * CELL_SIZE + 0.44;
      const spanZ = (rg.maxY - rg.minY + 1) * CELL_SIZE + 0.44;
      const ridgeAlongX = rg.ridge === 'x';

      const ridgeLen = ridgeAlongX ? spanX : spanZ;
      const crossSpan = ridgeAlongX ? spanZ : spanX;
      // Cozy compact pitch matching Concept A1 proportions (never dwarfs walls!)
      const peakH = Math.min(1.24, 0.56 + crossSpan * 0.16);
      const slopeHalf = crossSpan * 0.5;
      const slopeLen = Math.hypot(slopeHalf, peakH);
      const slopeAngle = Math.atan2(peakH, slopeHalf);

      const normalRoot = new THREE.Group();
      const ghostRoot = new THREE.Group();
      ghostRoot.visible = false;

      // Rotate local group so ridge ALWAYS runs along local X axis cleanly!
      if (!ridgeAlongX) {
        normalRoot.rotation.y = Math.PI * 0.5;
        ghostRoot.rotation.y = Math.PI * 0.5;
      }

      // ── Solid Warm Wood Gable Ends (2 triangular clay end walls) ──
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-slopeHalf + 0.16, 0);
      gableShape.lineTo(slopeHalf - 0.16, 0);
      gableShape.lineTo(0, peakH);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 1,
      });
      gableGeo.center();
      gableGeo.rotateY(Math.PI * 0.5);

      const endOffset = ridgeLen * 0.5 - 0.26;
      for (const side of [-1, 1]) {
        const gMesh = new THREE.Mesh(gableGeo, this.mats.gableWood);
        gMesh.position.set(side * endOffset, peakH * 0.5 - 0.04, 0);
        gMesh.castShadow = true;
        gMesh.receiveShadow = true;
        normalRoot.add(gMesh);

        const ggMesh = new THREE.Mesh(gableGeo, this.mats.roofGhost);
        ggMesh.position.copy(gMesh.position);
        ghostRoot.add(ggMesh);
      }

      // ── Dark Under-Roof Decking (gives crisp dark shadow seams between rounded clay shingles!) ──
      const deckGeo = createClayRoundedBox(ridgeLen, 0.09, slopeLen + 0.10, 0.03, 1);
      for (const side of [-1, 1]) {
        const deck = new THREE.Mesh(deckGeo, this.mats.roofDeckDark);
        deck.position.set(0, peakH * 0.5, side * slopeHalf * 0.5);
        deck.rotation.x = side * slopeAngle;
        deck.castShadow = true;
        deck.receiveShadow = true;
        normalRoot.add(deck);

        const gDeck = new THREE.Mesh(deckGeo, this.mats.roofGhost);
        gDeck.position.copy(deck.position);
        gDeck.rotation.copy(deck.rotation);
        ghostRoot.add(gDeck);

        const gWire = new THREE.Mesh(deckGeo, this.mats.roofGhostWire);
        gWire.position.copy(deck.position);
        gWire.rotation.copy(deck.rotation);
        ghostRoot.add(gWire);
      }

      // ── Protruding Rounded Warm-Wood Eave Rafters (凸出屋簷木椽 — Concept A1 detail!) ──
      const rafterCount = Math.max(4, Math.round(ridgeLen / 0.72));
      for (const side of [-1, 1]) {
        for (let rf = 0; rf < rafterCount; rf++) {
          const rx = -ridgeLen * 0.44 + (rf / Math.max(1, rafterCount - 1)) * (ridgeLen * 0.88);
          const rafter = new THREE.Mesh(this.geos.woodRafter, this.mats.woodDark);
          rafter.rotation.x = Math.PI * 0.5 + side * slopeAngle;
          rafter.position.set(rx, -0.04, side * (slopeHalf - 0.06));
          rafter.castShadow = true;
          normalRoot.add(rafter);
        }
      }

      // ── Hundreds of Individually Jiggled Rounded Clay Slate Roof Shingles! ──
      const cols = Math.max(4, Math.round(ridgeLen / 0.34));
      const rows = Math.max(3, Math.round(slopeLen / 0.27));
      const shingleMatrices = [];
      const shingleColors = [];

      for (const side of [-1, 1]) {
        for (let r = 0; r < rows; r++) {
          const t = (r + 0.5) / rows;
          const distDown = t * slopeLen;
          const localY = peakH - Math.sin(slopeAngle) * distDown + 0.07;
          const localZ = side * Math.cos(slopeAngle) * distDown;

          for (let c = 0; c < cols; c++) {
            const stagger = r % 2 === 0 ? 0.08 : -0.08;
            const localX = -ridgeLen * 0.5 + ((c + 0.5) / cols) * ridgeLen + stagger;
            if (Math.abs(localX) > ridgeLen * 0.5 - 0.14) continue;

            const m = new THREE.Matrix4();
            const q = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(
                side * (slopeAngle - 0.05) + jitter(c, r + side * 9, 601, 0.03),
                jitter(c, r + side * 9, 602, 0.04),
                jitter(c, r + side * 9, 603, 0.03)
              )
            );
            const sx = 0.98 + jitter(c, r, 604, 0.08);
            const sz = 0.96 + jitter(c, r, 605, 0.08);
            m.compose(
              new THREE.Vector3(localX, localY + jitter(c, r, 606, 0.012), localZ),
              q,
              new THREE.Vector3(sx, 1, sz)
            );
            shingleMatrices.push(m);
            shingleColors.push(
              new THREE.Color(tilePalette[Math.floor(hash(c, r + (side > 0 ? 13 : 0), 607) * tilePalette.length)])
            );
          }
        }
      }

      if (shingleMatrices.length > 0) {
        const shInst = new THREE.InstancedMesh(this.geos.roofShingle, this.mats.slateWhiteBase, shingleMatrices.length);
        shInst.castShadow = true;
        shInst.receiveShadow = true;
        for (let i = 0; i < shingleMatrices.length; i++) {
          shInst.setMatrixAt(i, shingleMatrices[i]);
          shInst.setColorAt(i, shingleColors[i]);
        }
        shInst.instanceMatrix.needsUpdate = true;
        if (shInst.instanceColor) shInst.instanceColor.needsUpdate = true;
        normalRoot.add(shInst);
      }

      // ── Traditional Rukai Stone-Weighted Ridge Capstones (壓脊石板) ──
      const ridgeCount = Math.max(3, Math.round(ridgeLen / 0.42));
      for (let i = 0; i < ridgeCount; i++) {
        const rx = -ridgeLen * 0.5 + ((i + 0.5) / ridgeCount) * ridgeLen;
        const cap = new THREE.Mesh(this.geos.ridgeStone, this.clayMat(i % 2 === 0 ? '#8493A1' : '#738290'));
        cap.position.set(rx, peakH + 0.09, 0);
        cap.rotation.y = jitter(i, rg.minX, 620, 0.08);
        cap.castShadow = true;
        normalRoot.add(cap);
      }

      group.position.set(wc.x, baseY, wc.z);
      group.add(normalRoot, ghostRoot);
      this.worldGroup.add(group);
      this.roofEntries.push({ group, baseY, normalRoot, ghostRoot });
    }
  }

  /**
   * 8. Living Ecological Handmade Clay Creatures (condition-driven!):
   *    - Large enough meadow (>= 12 green tiles) -> daytime fluttering butterflies + nighttime fireflies
   *    - Water channel (>= 2 water tiles) -> swimming plump clay fish beneath glossy turquoise resin
   *    - Open sky (daytime ONLY, vanishes at night!) -> graceful soaring clay mountain birds
   *    - Near houses (patio/wall yard) -> cozy orange-cream clay cat that rests 75% of the time & occasionally strolls!
   */
  buildLivingCreatures(grid, corners) {
    const size = grid.length;
    const waterSpots = [];
    const meadowSpots = [];
    const flowerSpots = [];
    const houseYardSpots = [];
    let hasHouse = false;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = grid[y][x];
        const wp = gridToWorldXZ(x + 0.5, y + 0.5, size);
        if (c.wall || c.roofId) hasHouse = true;

        if (isWaterTile(c)) {
          waterSpots.push({ x, y, wx: wp.x, wz: wp.z });
        } else if (!c.wall && !c.roofId && !c.fence) {
          const sy = sampleCornerHeight(corners, x + 0.5, y + 0.5, size, true) * ELEV_STEP;
          if (!c.floor && sy >= -0.05) {
            meadowSpots.push({ x, y, wx: wp.x, wz: wp.z, wy: sy });
          }
          if (c.crop) flowerSpots.push({ wx: wp.x, wz: wp.z, wy: sy });

          // Check if tile is a cozy patio or yard spot right beside a house wall!
          if (!c.prop && !c.crop && (c.floor || getNeighborMask(grid, x, y, (nb) => Boolean(nb.wall || nb.floor)) !== 0)) {
            if (sy >= -0.05) {
              houseYardSpots.push({ x, y, wx: wp.x, wz: wp.z, wy: c.floor ? c.h * ELEV_STEP + 0.08 : sy });
            }
          }
        }
        if (c.prop === 'lily' || c.prop === 'cherry_tree') {
          flowerSpots.push({ wx: wp.x, wz: wp.z, wy: c.h * ELEV_STEP + 0.3 });
        }
      }
    }

    const eco = this.ecologyCounts || DEFAULT_ECOLOGY_COUNTS;

    // ── A. Meadow Ecology: Daytime Butterflies + Nighttime Fireflies (with AdditiveBlending Glow!) ──
    if (meadowSpots.length >= 6) {
      const bfCount = Math.max(0, eco.butterflies);
      const bfColors = ['#FFE066', '#8AD8F8', '#FFB399', '#F9C6DC', '#D4F09A'];
      const wingGeo = new THREE.SphereGeometry(0.085, 8, 6);
      const bodyGeo = new THREE.CapsuleGeometry(0.018, 0.07, 4, 6);
      const bodyMat = this.clayMat('#4A382C', { roughness: 0.85 });

      const anchors = flowerSpots.length > 0 ? flowerSpots : meadowSpots;
      for (let i = 0; i < bfCount; i++) {
        const anc = anchors[Math.floor((i * 7) % anchors.length)];
        const bf = new THREE.Group();
        const wMat = this.clayMat(bfColors[i % bfColors.length], { roughness: 0.65 });

        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.rotation.x = Math.PI * 0.5;
        bf.add(body);

        const leftWing = new THREE.Group();
        const lwMesh = new THREE.Mesh(wingGeo, wMat);
        lwMesh.scale.set(1.0, 0.16, 1.35);
        lwMesh.position.set(-0.075, 0, 0);
        leftWing.add(lwMesh);

        const rightWing = new THREE.Group();
        const rwMesh = new THREE.Mesh(wingGeo, wMat);
        rwMesh.scale.set(1.0, 0.16, 1.35);
        rwMesh.position.set(0.075, 0, 0);
        rightWing.add(rwMesh);

        bf.add(leftWing, rightWing);
        bf.position.set(anc.wx, anc.wy + 0.85, anc.wz);
        bf.visible = !this.isDark;
        this.creaturesGroup.add(bf);
        this.animatedButterflies.push({
          group: bf,
          leftWing,
          rightWing,
          cx: anc.wx,
          cy: anc.wy + 0.72 + (i % 2) * 0.28,
          cz: anc.wz,
          rx: 0.95 + (i % 3) * 0.35,
          rz: 0.85 + ((i + 1) % 3) * 0.32,
          speed: 0.72 + i * 0.15,
          phase: i * 1.7,
        });
      }

      // Nighttime glowing fireflies over meadow & stream with AdditiveBlending halo
      const ffCount = Math.max(0, eco.fireflies);
      const ffMat = new THREE.MeshBasicMaterial({ color: '#FFF49C' });
      const ffGeo = new THREE.SphereGeometry(0.044, 6, 6);
      for (let i = 0; i < ffCount; i++) {
        const spot = meadowSpots[Math.floor(hash(i, 9, 700) * meadowSpots.length)];
        const fy = spot.wy + 0.45 + hash(i, 3, 702) * 0.95;
        const ffGroup = new THREE.Group();
        const core = new THREE.Mesh(ffGeo, ffMat);
        const haloMat = new THREE.SpriteMaterial({
          map: this.glowHaloTex,
          color: new THREE.Color('#FFF07A'),
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(0.52, 0.52, 1);
        ffGroup.add(core, halo);
        ffGroup.position.set(spot.wx, fy, spot.wz);
        ffGroup.visible = this.isDark;
        this.creaturesGroup.add(ffGroup);
        this.animatedFireflies.push({ mesh: ffGroup, bx: spot.wx, by: fy, bz: spot.wz, phase: i * 1.3 });
      }
    }

    // ── B. Daytime Soaring Sky Birds (ZERO birds at night — they go home to roost!) ──
    if (meadowSpots.length >= 6 && eco.birds > 0) {
      const birdCount = eco.birds;
      const bBodyGeo = new THREE.SphereGeometry(0.095, 8, 6);
      const bWingGeo = new THREE.SphereGeometry(0.11, 8, 6);
      const bBeakGeo = new THREE.ConeGeometry(0.026, 0.08, 6);
      const birdPalettes = [
        ['#F7F5EE', '#8CA9C4'],
        ['#E8EEF2', '#6483A3'],
        ['#FFF4DC', '#C98A5B'],
      ];
      const beakMat = this.clayMat('#E8A23B', { roughness: 0.7 });

      for (let i = 0; i < birdCount; i++) {
        const [bodyHex, wingHex] = birdPalettes[i % birdPalettes.length];
        const bird = new THREE.Group();
        const bBody = new THREE.Mesh(bBodyGeo, this.clayMat(bodyHex, { roughness: 0.76 }));
        bBody.scale.set(0.75, 0.65, 1.55);
        bBody.castShadow = true;

        const beak = new THREE.Mesh(bBeakGeo, beakMat);
        beak.rotation.x = Math.PI * 0.5;
        beak.position.set(0, 0.01, 0.17);

        const wMat = this.clayMat(wingHex, { roughness: 0.78 });
        const wingL = new THREE.Group();
        const wlMesh = new THREE.Mesh(bWingGeo, wMat);
        wlMesh.scale.set(1.75, 0.18, 0.72);
        wlMesh.position.set(-0.17, 0, 0);
        wlMesh.castShadow = true;
        wingL.add(wlMesh);

        const wingR = new THREE.Group();
        const wrMesh = new THREE.Mesh(bWingGeo, wMat);
        wrMesh.scale.set(1.75, 0.18, 0.72);
        wrMesh.position.set(0.17, 0, 0);
        wrMesh.castShadow = true;
        wingR.add(wrMesh);

        bird.add(bBody, beak, wingL, wingR);
        bird.visible = !this.isDark;
        this.creaturesGroup.add(bird);

        this.animatedBirds.push({
          group: bird,
          wingL,
          wingR,
          orbitR: 3.4 + i * 1.15,
          heightY: 3.25 + i * 0.45,
          speed: 0.26 + i * 0.055,
          phase: i * 2.2,
          dir: i % 2 === 0 ? 1 : -1,
        });
      }
    }

    // ── C. Swimming Clay Stream Fish inside the Glossy Turquoise Resin Stream ──
    if (waterSpots.length >= 2 && eco.fish > 0) {
      const fishColors = ['#FF8E4B', '#FFD166', '#FF756B', '#FFA96B', '#F4978E', '#F9C74F'];
      const fBodyGeo = new THREE.SphereGeometry(0.085, 8, 6);
      const fTailGeo = new THREE.ConeGeometry(0.06, 0.12, 6);

      const fishCount = eco.fish;
      for (let i = 0; i < fishCount; i++) {
        const idxA = Math.floor((i * waterSpots.length) / fishCount);
        const idxB = Math.min(waterSpots.length - 1, idxA + 2);
        const pA = waterSpots[idxA];
        const pB = waterSpots[idxB];
        const fish = new THREE.Group();
        const fMat = this.clayMat(fishColors[i % fishColors.length], { roughness: 0.55 });

        const fBody = new THREE.Mesh(fBodyGeo, fMat);
        fBody.scale.set(0.62, 0.58, 1.45);
        const fTail = new THREE.Mesh(fTailGeo, fMat);
        fTail.rotation.x = Math.PI * 0.5;
        fTail.position.z = -0.14;
        fish.add(fBody, fTail);
        fish.position.set(pA.wx, -0.44, pA.wz);
        this.creaturesGroup.add(fish);

        this.animatedFish.push({
          group: fish,
          tail: fTail,
          ax: pA.wx,
          az: pA.wz,
          bx: pB.wx,
          bz: pB.wz,
          speed: 0.28 + i * 0.08,
          phase: i * 2.1,
        });
      }
    }

    // ── D. Cozy House Cats with REAL BFS Pathfinding (walks through doors & bridges, NEVER clips walls!) ──
    if (hasHouse && houseYardSpots.length >= 2 && eco.cats > 0) {
      // Collect candidate cozy resting spots: patio, doorway-adjacent yard, indoor floor (if reachable via door!), & footpaths
      const candidates = [];
      for (const sp of houseYardSpots) {
        if (isCatWalkableTile(grid, sp.x, sp.y) && grid[sp.y][sp.x].wall !== 'door') {
          candidates.push({ x: sp.x, y: sp.y });
        }
      }
      // Also include any stepping-stone path tiles nearby so the cat loves strolling the path & bridge!
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (grid[y][x].path && isCatWalkableTile(grid, x, y)) {
            candidates.push({ x, y });
          }
        }
      }

      // Deduplicate and pick up to 5 mutually reachable spots via real BFS!
      const unique = [];
      const seen = new Set();
      for (const pt of candidates) {
        const k = `${pt.x},${pt.y}`;
        if (!seen.has(k)) { seen.add(k); unique.push(pt); }
      }

      const toWorldPoint = (gx, gy) => {
        const cell = grid[gy][gx];
        const wp = gridToWorldXZ(gx + 0.5, gy + 0.5, size);
        let wy;
        if (cell.bridge) {
          wy = 0.24; // Walk smoothly over the arched wooden bridge deck!
        } else if (cell.floor || cell.wall === 'door') {
          wy = cell.h * ELEV_STEP + 0.08;
        } else {
          wy = sampleCornerHeight(corners, gx + 0.5, gy + 0.5, size, true) * ELEV_STEP + 0.03;
        }
        return { wx: wp.x, wy, wz: wp.z };
      };

      const selected = [];
      if (unique.length > 0) {
        // Prefer starting on an outdoor patio/yard tile (not inside a wall)
        const startIdx = unique.findIndex((p) => !grid[p.y][p.x].roofId);
        const rootSpot = unique[startIdx >= 0 ? startIdx : 0];
        selected.push(rootSpot);

        const stride = Math.max(1, Math.floor(unique.length / 5));
        for (let i = 0; i < unique.length && selected.length < 5; i += stride) {
          const cand = unique[i];
          if (cand.x === rootSpot.x && cand.y === rootSpot.y) continue;
          const prev = selected[selected.length - 1];
          const pForward = findWalkablePath(grid, prev, cand);
          if (pForward && pForward.length >= 2) {
            selected.push(cand);
          }
        }
      }

      // Build explicit closed loop of tile-by-tile BFS legs (GUARANTEED zero wall-clipping!)
      const legs = [];
      for (let i = 0; i < selected.length; i++) {
        const from = selected[i];
        const to = selected[(i + 1) % selected.length];
        const bfsTiles = findWalkablePath(grid, from, to);
        if (bfsTiles && bfsTiles.length >= 2) {
          legs.push({
            worldPath: bfsTiles.map((pt) => toWorldPoint(pt.x, pt.y)),
          });
        }
      }

      if (legs.length >= 1) {
        const catPalettes = [
          ['#E89A52', '#FAF4E8'], // Orange tabby
          ['#6E7B8B', '#F4F1EA'], // Slate tuxedo
          ['#EBD7B7', '#FFFDF8'], // Cream milk-tea
        ];
        const earInner = this.clayMat('#F2B6B6', { roughness: 0.78 });
        const eyeMat = new THREE.MeshStandardMaterial({ color: '#222222', roughness: 0.25 });

        for (let cIdx = 0; cIdx < eco.cats; cIdx++) {
          const [mainHex, creamHex] = catPalettes[cIdx % catPalettes.length];
          const cat = new THREE.Group();
          const furMain = this.clayMat(mainHex, { roughness: 0.82 });
          const furCream = this.clayMat(creamHex, { roughness: 0.80 });

          const bodyGroup = new THREE.Group();
          const body = new THREE.Mesh(this.geos.sphereLow, furMain);
          body.scale.set(0.145, 0.125, 0.21);
          body.position.set(0, 0.15, 0);
          body.castShadow = true;

          const belly = new THREE.Mesh(this.geos.sphereLow, furCream);
          belly.scale.set(0.11, 0.08, 0.14);
          belly.position.set(0, 0.11, 0.06);

          const head = new THREE.Mesh(this.geos.sphereLow, furMain);
          head.scale.set(0.13, 0.12, 0.125);
          head.position.set(0, 0.26, 0.16);
          head.castShadow = true;

          const earGeo = new THREE.ConeGeometry(0.045, 0.095, 5);
          const earL = new THREE.Mesh(earGeo, furMain); earL.position.set(-0.075, 0.37, 0.15); earL.rotation.z = 0.22;
          const earR = new THREE.Mesh(earGeo, furMain); earR.position.set(0.075, 0.37, 0.15); earR.rotation.z = -0.22;
          const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), furCream);
          muzzle.scale.set(1.2, 0.75, 0.75);
          muzzle.position.set(0, 0.23, 0.265);
          const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), earInner);
          nose.position.set(0, 0.245, 0.295);

          const eyeGeo = new THREE.SphereGeometry(0.016, 6, 6);
          const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.052, 0.275, 0.265);
          const eyeR = new THREE.Mesh(eyeGeo, eyeMat); eyeR.position.set(0.052, 0.275, 0.265);

          const tailPivot = new THREE.Group();
          tailPivot.position.set(0, 0.17, -0.18);
          const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.17, 4, 7), furMain);
          tailMesh.rotation.x = -0.85;
          tailMesh.position.set(0, 0.06, -0.08);
          tailMesh.castShadow = true;
          tailPivot.add(tailMesh);

          const pawGeo = new THREE.SphereGeometry(0.042, 7, 6);
          const pawFL = new THREE.Mesh(pawGeo, furCream); pawFL.position.set(-0.075, 0.045, 0.11);
          const pawFR = new THREE.Mesh(pawGeo, furCream); pawFR.position.set(0.075, 0.045, 0.11);
          const pawBL = new THREE.Mesh(pawGeo, furCream); pawBL.position.set(-0.08, 0.045, -0.10);
          const pawBR = new THREE.Mesh(pawGeo, furCream); pawBR.position.set(0.08, 0.045, -0.10);

          bodyGroup.add(body, belly, head, earL, earR, muzzle, nose, eyeL, eyeR, tailPivot);
          cat.add(bodyGroup, pawFL, pawFR, pawBL, pawBR);
          const startLeg = legs[cIdx % legs.length];
          const firstPt = startLeg.worldPath[0];
          cat.position.set(firstPt.wx, firstPt.wy, firstPt.wz);
          this.creaturesGroup.add(cat);

          this.animatedCats.push({
            group: cat,
            bodyGroup,
            tailPivot,
            paws: [pawFL, pawFR, pawBL, pawBR],
            legs,
            cycleSec: 18 + cIdx * 2.5,
            timeOffset: cIdx * 21.5,
            pokeHop: 0,
          });
        }
      }
    }
  }

  /**
   * Playful Easter-Egg Interaction (non-selectable!):
   * Tapping a resting house cat, butterfly, or stream fish nudges it to move/dart to its next spot
   * without selecting or editing any underlying tile. Works in both build & read-only visit modes!
   */
  pokeCreatureAt(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    // 1. Check cozy house cat first (most fun to poke while napping!)
    for (const ct of this.animatedCats) {
      if (this.raycaster.intersectObject(ct.group, true).length > 0) {
        const elapsed = this.clock.elapsedTime;
        const rawTime = (elapsed + ct.timeOffset) / ct.cycleSec;
        const segIdx = Math.floor(rawTime);
        const segFrac = rawTime - segIdx;
        // If resting (< 0.75), jump straight into the strolling phase (0.76) so it moves to the next spot!
        // If already walking, hop ahead into the next segment's walk!
        const targetRaw = segFrac < 0.75 ? segIdx + 0.76 : segIdx + 1.76;
        ct.timeOffset = targetRaw * ct.cycleSec - elapsed;
        ct.pokeHop = 1.0;
        return true;
      }
    }

    // 2. Check daytime butterflies
    for (const bf of this.animatedButterflies) {
      if (!bf.group.visible) continue;
      if (this.raycaster.intersectObject(bf.group, true).length > 0) {
        bf.phase += 1.65; // Flutters briskly away to another flower spot!
        return true;
      }
    }

    // 3. Check stream fish
    for (const f of this.animatedFish) {
      if (this.raycaster.intersectObject(f.group, true).length > 0) {
        f.phase += Math.PI * 0.85; // Darts swiftly toward the other end of its stream segment!
        return true;
      }
    }

    return false;
  }

  applyRoofLiftVisuals(progress) {
    const showGhost = progress > 0.25;
    for (const entry of this.roofEntries) {
      entry.group.position.y = entry.baseY + progress * 1.25;
      entry.normalRoot.visible = !showGhost;
      entry.ghostRoot.visible = showGhost;
    }
  }

  startLoop() {
    const animate = () => {
      this.rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      // Smooth damped 90-degree rotation, zoom, and pan
      const damp = 1 - Math.exp(-9.5 * dt);
      this.currentAzimuth += (this.targetAzimuth - this.currentAzimuth) * damp;
      this.currentZoom += (this.targetZoom - this.currentZoom) * damp;
      this.currentPan.lerp(this.targetPan, damp);
      this.updateCameraTransform();

      // Smooth floating golden roof lift animation
      const targetLift = this.roofLifted ? 1 : 0;
      if (Math.abs(this.roofLiftProgress - targetLift) > 0.002) {
        this.roofLiftProgress += (targetLift - this.roofLiftProgress) * damp;
        this.applyRoofLiftVisuals(this.roofLiftProgress);
      }

      // Gentle live resin water surface shimmer animation
      if (this.waterMesh && this.waterMesh.geometry.userData.baseYArr) {
        const wPos = this.waterMesh.geometry.attributes.position;
        const baseYArr = this.waterMesh.geometry.userData.baseYArr;
        for (let i = 0; i < wPos.count; i++) {
          const by = baseYArr[i];
          if (by > -0.35) {
            const wx = wPos.getX(i);
            const wz = wPos.getZ(i);
            wPos.setY(i, by + Math.sin(elapsed * 2.2 + wx * 1.4 + wz * 1.1) * 0.012);
          }
        }
        wPos.needsUpdate = true;
      }

      // Gentle breeze sway on clay crops & sakura/mountain trees
      for (const item of this.animatedSway) {
        item.obj.rotation.z = Math.sin(elapsed * 1.8 + item.phase) * item.amp;
      }

      // Rising clay smoke puffs from slate fire pits
      for (const sm of this.animatedSmoke) {
        const p = (elapsed * 0.42 + sm.offset) % 1;
        sm.obj.position.y = sm.baseY + p * 0.82;
        sm.obj.position.x = Math.sin(elapsed * 1.5 + sm.offset * 6) * 0.06;
        const sc = 0.06 + p * 0.11;
        sm.obj.scale.setScalar(sc);
      }

      // Subtle breathing pulse on AdditiveBlending hearth / lantern / window halos
      for (const h of this.glowHalos) {
        if (!h.sprite.visible) continue;
        const speed = h.type === 'hearth' ? 4.2 : 2.0;
        const amp = h.type === 'hearth' ? 0.10 : 0.045;
        const sc = h.baseScale * (1 + Math.sin(elapsed * speed + h.phase) * amp);
        h.sprite.scale.set(sc, sc, 1);
      }

      // Night fireflies
      for (const ff of this.animatedFireflies) {
        ff.mesh.visible = this.isDark;
        if (this.isDark) {
          ff.mesh.position.x = ff.bx + Math.sin(elapsed * 0.9 + ff.phase) * 0.42;
          ff.mesh.position.y = ff.by + Math.sin(elapsed * 1.4 + ff.phase * 1.3) * 0.18;
          ff.mesh.position.z = ff.bz + Math.cos(elapsed * 0.8 + ff.phase) * 0.42;
          const sc = 0.65 + 0.55 * Math.abs(Math.sin(elapsed * 2.2 + ff.phase));
          ff.mesh.scale.setScalar(sc);
        }
      }

      // Daytime fluttering clay butterflies along organic figure-8 arcs
      for (const bf of this.animatedButterflies) {
        bf.group.visible = !this.isDark;
        if (!this.isDark) {
          const t = elapsed * bf.speed + bf.phase;
          const nx = bf.cx + Math.sin(t) * bf.rx;
          const nz = bf.cz + Math.sin(t * 2) * bf.rz * 0.55;
          const ny = bf.cy + Math.sin(t * 3.1) * 0.14;
          const dx = nx - bf.group.position.x;
          const dz = nz - bf.group.position.z;
          if (Math.hypot(dx, dz) > 0.001) {
            bf.group.rotation.y = Math.atan2(dx, dz);
          }
          bf.group.position.set(nx, ny, nz);
          const flap = Math.sin(elapsed * 15 + bf.phase) * 0.72;
          bf.leftWing.rotation.z = flap;
          bf.rightWing.rotation.z = -flap;
        }
      }

      // Swimming clay stream fish beneath glossy turquoise resin
      for (const f of this.animatedFish) {
        const s = 0.5 + 0.5 * Math.sin(elapsed * f.speed + f.phase);
        const nx = f.ax + (f.bx - f.ax) * s;
        const nz = f.az + (f.bz - f.az) * s;
        const dx = nx - f.group.position.x;
        const dz = nz - f.group.position.z;
        if (Math.hypot(dx, dz) > 0.0005) {
          f.group.rotation.y = Math.atan2(dx, dz);
        }
        f.group.position.set(nx, -0.44 + Math.sin(elapsed * 3 + f.phase) * 0.015, nz);
        f.tail.rotation.y = Math.sin(elapsed * 11 + f.phase) * 0.42;
      }

      // Daytime soaring sky birds (0 birds at night — graceful flap-then-glide circles!)
      for (const bd of this.animatedBirds) {
        bd.group.visible = !this.isDark;
        if (!this.isDark) {
          const ang = elapsed * bd.speed * bd.dir + bd.phase;
          const nx = Math.cos(ang) * bd.orbitR;
          const nz = Math.sin(ang) * (bd.orbitR * 0.85);
          const ny = bd.heightY + Math.sin(elapsed * 0.9 + bd.phase) * 0.28;
          const dx = nx - bd.group.position.x;
          const dz = nz - bd.group.position.z;
          if (Math.hypot(dx, dz) > 0.0005) {
            bd.group.rotation.y = Math.atan2(dx, dz);
          }
          bd.group.position.set(nx, ny, nz);
          // Alternate gentle wing flaps and smooth soaring glides!
          const glideMask = Math.sin(elapsed * 0.85 + bd.phase) > -0.15 ? 1 : 0.15;
          const flap = Math.sin(elapsed * 9.5 + bd.phase) * 0.55 * glideMask;
          bd.wingL.rotation.z = flap;
          bd.wingR.rotation.z = -flap;
        }
      }

      // Cozy house cat: naps/rests 75% of the time, then follows exact tile-by-tile BFS path (NEVER clips walls!)
      for (const ct of this.animatedCats) {
        const legs = ct.legs;
        if (!legs || legs.length === 0) continue;
        const totalSegments = legs.length;
        const rawTime = (elapsed + (ct.timeOffset || 0)) / ct.cycleSec;
        const segIdx = ((Math.floor(rawTime) % totalSegments) + totalSegments) % totalSegments;
        const segFrac = rawTime - Math.floor(rawTime);
        const pathPts = legs[segIdx].worldPath;
        const startPt = pathPts[0];

        if (ct.pokeHop > 0) {
          ct.pokeHop = Math.max(0, ct.pokeHop - dt * 3.2);
        }
        const extraHop = Math.sin(ct.pokeHop * Math.PI) * 0.14;

        if (segFrac < 0.75 || pathPts.length < 2) {
          // 75% Cozy Napping / Loafing at startPt!
          ct.group.position.set(startPt.wx, startPt.wy + extraHop, startPt.wz);
          ct.bodyGroup.position.y = -0.045 + Math.sin(elapsed * 2.1) * 0.008;
          ct.bodyGroup.scale.set(1.06, 0.90, 1.04);
          ct.tailPivot.rotation.y = Math.sin(elapsed * 1.4) * 0.45;
          ct.paws.forEach((p) => { p.position.y = 0.03; });
        } else {
          // 25% Leisurely stroll step-by-step along the exact BFS path (through doors & over bridges!)
          const walkT = (segFrac - 0.75) / 0.25;
          const stepCount = pathPts.length - 1;
          const scaled = walkT * stepCount;
          const stepIdx = Math.min(stepCount - 1, Math.floor(scaled));
          const frac = scaled - stepIdx;
          const a = pathPts[stepIdx];
          const b = pathPts[stepIdx + 1];

          const nx = a.wx + (b.wx - a.wx) * frac;
          const nz = a.wz + (b.wz - a.wz) * frac;
          const ny = a.wy + (b.wy - a.wy) * frac;
          const dx = b.wx - a.wx;
          const dz = b.wz - a.wz;
          if (Math.hypot(dx, dz) > 0.0005) {
            const targetYaw = Math.atan2(dx, dz);
            // Smooth shortest-angle yaw interpolation around corners
            let diff = targetYaw - ct.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ct.group.rotation.y += diff * Math.min(1, dt * 12);
          }
          const stepHop = Math.abs(Math.sin(elapsed * 9.5)) * 0.032 + extraHop;
          ct.group.position.set(nx, ny + stepHop, nz);
          ct.bodyGroup.position.y = 0;
          ct.bodyGroup.scale.set(1, 1, 1);
          ct.tailPivot.rotation.y = Math.sin(elapsed * 4.5) * 0.35;
          ct.paws[0].position.y = 0.045 + Math.max(0, Math.sin(elapsed * 9.5)) * 0.035;
          ct.paws[3].position.y = 0.045 + Math.max(0, Math.sin(elapsed * 9.5)) * 0.035;
          ct.paws[1].position.y = 0.045 + Math.max(0, -Math.sin(elapsed * 9.5)) * 0.035;
          ct.paws[2].position.y = 0.045 + Math.max(0, -Math.sin(elapsed * 9.5)) * 0.035;
        }
      }

      this.renderer.render(this.scene, this.getActiveCamera());
    };
    this.rafId = requestAnimationFrame(animate);
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.creaturesGroup);
    this.clearGroup(this.vistaGroup);
    Object.values(this.geos).forEach((g) => g.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    if (this.clayBump) this.clayBump.dispose();
    if (this.glowHaloTex) this.glowHaloTex.dispose();
    this.backdropTextures.forEach((tex) => tex.dispose());
    this.backdropTextures.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
