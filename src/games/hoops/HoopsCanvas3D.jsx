import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BALL_RADIUS,
  BALL_TROUGH_Y,
  BALL_TROUGH_Z,
  stepShotBall,
  updateHoopsMotion,
} from './hoopsPhysics';

const BG_DAY_URL = '/assets/hoops/arena_bg_day.webp';
const BG_NIGHT_URL = '/assets/hoops/arcade_hall_night.webp';
const LCD_BG_URL = '/assets/hoops/cabinet_lcd_bg.webp';
const CHASSIS_TEX_URL = '/assets/hoops/cabinet_chassis_decal.webp';
const RAMP_TEX_URL = '/assets/hoops/cabinet_ramp_deck.webp';

const lerp = (a, b, t) => a + (b - a) * t;

const SEG_MAP = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

function drawSevenSegDigit(ctx, ch, x, y, w, h, onColor, offColor = 'rgba(255,255,255,0.06)') {
  const segs = SEG_MAP[ch] || SEG_MAP[' '];
  const t = Math.max(3, w * 0.17);
  const pad = t * 0.25;
  const halfH = h * 0.5;

  const rects = [
    [x + pad, y, w - pad * 2, t],                           // A (top)
    [x + w - t, y + pad, t, halfH - pad * 1.5],             // B (top-right)
    [x + w - t, y + halfH + pad * 0.5, t, halfH - pad * 1.5], // C (bot-right)
    [x + pad, y + h - t, w - pad * 2, t],                   // D (bottom)
    [x, y + halfH + pad * 0.5, t, halfH - pad * 1.5],       // E (bot-left)
    [x, y + pad, t, halfH - pad * 1.5],                     // F (top-left)
    [x + pad, y + halfH - t * 0.5, w - pad * 2, t],         // G (middle)
  ];

  rects.forEach((r, idx) => {
    const isOn = segs[idx] === 1;
    ctx.fillStyle = isOn ? onColor : offColor;
    ctx.beginPath();
    ctx.roundRect(r[0], r[1], r[2], r[3], t * 0.35);
    ctx.fill();
  });
}

function drawSevenSegNumber(ctx, str, startX, y, digitW, digitH, gap, onColor) {
  const chars = String(str).split('');
  chars.forEach((ch, idx) => {
    drawSevenSegDigit(ctx, ch, startX + idx * (digitW + gap), y, digitW, digitH, onColor);
  });
}

function drawMarqueeScoreboard(canvas, state) {
  const {
    timeLeft = 45,
    score = 0,
    nextBonus = 20,
    combo = 0,
    variant = 'classic',
    isPlaying = false,
    blinkOn = true,
  } = state;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Dark recessed LED housing
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = timeLeft <= 10 && isPlaying && blinkOn ? '#ef4444' : '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Top stage strip
  const isFinal = timeLeft <= 15 && isPlaying;
  const isMove = variant === 'frenzy' && timeLeft <= 30 && timeLeft > 15 && isPlaying;
  const stageText = isFinal
    ? 'FINAL 2X • MONEY BALL'
    : isMove
    ? 'STAGE 2 • MOVING HOOPS'
    : variant === 'frenzy'
    ? 'FRENZY 60S • STAGE 1'
    : 'CLASSIC 45S • STAGE 1';

  ctx.fillStyle = isFinal ? 'rgba(225, 29, 72, 0.35)' : 'rgba(14, 165, 233, 0.18)';
  ctx.fillRect(14, 12, w - 28, 32);
  ctx.font = '900 18px "Nunito", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isFinal ? '#fda4af' : '#7dd3fc';
  ctx.fillText(stageText, w / 2, 28);

  // 3 Digital Windows: BONUS (left) | TIME (center) | SCORE (right)
  const boxes = [
    { x: 20, y: 52, bw: 210, bh: 108, label: 'BONUS', border: '#22d3ee' },
    { x: 254, y: 50, bw: 260, bh: 112, label: 'TIME', border: timeLeft <= 10 && isPlaying ? '#ef4444' : '#f43f5e' },
    { x: 538, y: 52, bw: 210, bh: 108, label: 'SCORE', border: '#f59e0b' },
  ];

  boxes.forEach((b) => {
    ctx.fillStyle = '#02050c';
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.bw, b.bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 14px "Arial", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.bw / 2, b.y + 15);
  });

  // Left: BONUS digits (3 digits)
  const bonusStr = String(Math.min(999, nextBonus)).padStart(3, '0');
  drawSevenSegNumber(ctx, bonusStr, 52, 82, 40, 66, 12, combo >= 3 ? '#f472b6' : '#38bdf8');

  // Center: TIME digits (2 digits)
  const timeStr = String(Math.max(0, Math.ceil(timeLeft))).padStart(2, '0');
  const timeCol = timeLeft <= 10 && isPlaying ? (blinkOn ? '#ff2d55' : '#7f1d1d') : '#fb7185';
  drawSevenSegNumber(ctx, timeStr, 316, 76, 56, 76, 22, timeCol);

  // Right: SCORE digits (4 digits)
  const scoreStr = String(Math.min(9999, score)).padStart(4, '0');
  drawSevenSegNumber(ctx, scoreStr, 558, 82, 36, 66, 9, '#fde047');

  // Bottom 10-cell Combo Energy Bar inside marquee housing
  const cellCount = 10;
  const barLeft = 24;
  const barW = w - 48;
  const cellGap = 8;
  const cellW = (barW - cellGap * (cellCount - 1)) / cellCount;
  const litCells = combo >= 6 ? 10 : Math.min(cellCount, combo);

  for (let i = 0; i < cellCount; i += 1) {
    const cx = barLeft + i * (cellW + cellGap);
    const cy = 172;
    const isLit = i < litCells || (combo >= 6 && blinkOn);
    let col = 'rgba(255,255,255,0.08)';
    if (isLit) {
      if (i < 3) col = '#22c55e';
      else if (i < 6) col = '#facc15';
      else if (i < 8) col = '#fb923c';
      else col = '#ec4899';
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cellW, 20, 5);
    ctx.fill();
  }
}

function createBasketballTexture(isMoneyBall = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (isMoneyBall) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 64, 512, 64);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 192, 512, 64);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.5, '#ea580c');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }

  ctx.fillStyle = isMoneyBall ? 'rgba(255,255,255,0.14)' : 'rgba(67, 20, 7, 0.16)';
  for (let i = 0; i < 650; i += 1) {
    ctx.fillRect((i * 73) % 512, (i * 37) % 256, 2, 2);
  }

  ctx.strokeStyle = isMoneyBall ? '#78350f' : '#1c1917';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 128);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 256);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(128, 128, 94, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(384, 128, 94, Math.PI * 0.52, Math.PI * 1.48);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Metallic arcade chain-net feel (bright silver-white)
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';

  const cols = 10;
  const stepX = 256 / cols;
  for (let i = -2; i <= cols + 2; i += 1) {
    const x0 = i * stepX;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + stepX * 2, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 - stepX * 2, 128);
    ctx.stroke();
  }

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(256, 6);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 122);
  ctx.lineTo(256, 122);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createGuardMeshTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
  ctx.lineWidth = 2.5;
  for (let i = -128; i <= 256; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 128, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.needsUpdate = true;
  return tex;
}

function drawBackboardLabelCanvas(canvas, label, options = {}) {
  const {
    isDark = true,
    flashState = null,
    isTargeted = false,
    isGoldBonus = false,
  } = options;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  let bgTop = isDark ? 'rgba(9, 14, 30, 0.88)' : 'rgba(15, 23, 42, 0.84)';
  let bgBot = isDark ? 'rgba(20, 29, 56, 0.90)' : 'rgba(30, 41, 59, 0.88)';
  let borderCol = isGoldBonus
    ? '#fde047'
    : isTargeted
    ? '#22d3ee'
    : isDark
    ? 'rgba(56, 189, 248, 0.85)'
    : '#fb923c';

  if (flashState === 'correct') {
    bgTop = 'rgba(6, 78, 59, 0.96)';
    bgBot = 'rgba(4, 120, 87, 0.96)';
    borderCol = '#34d399';
  } else if (flashState === 'wrong') {
    bgTop = 'rgba(127, 29, 29, 0.96)';
    bgBot = 'rgba(153, 27, 27, 0.96)';
    borderCol = '#fb7185';
  } else if (isGoldBonus) {
    bgTop = 'rgba(120, 53, 15, 0.90)';
    bgBot = 'rgba(146, 64, 14, 0.92)';
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);

  const pad = 10;
  const r = 24;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.arcTo(w - pad, pad, w - pad, h - pad, r);
  ctx.arcTo(w - pad, h - pad, pad, h - pad, r);
  ctx.arcTo(pad, h - pad, pad, pad, r);
  ctx.arcTo(pad, pad, w - pad, pad, r);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = isTargeted || flashState || isGoldBonus ? 14 : 9;
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  // Inner shooter's box above rim
  ctx.strokeStyle = isGoldBonus ? '#fde047' : 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 5;
  const sqW = 140;
  const sqH = 74;
  ctx.strokeRect((w - sqW) / 2, h - sqH - 22, sqW, sqH);

  // Gold Bonus Hoop Tag
  if (isGoldBonus) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.roundRect(w - 134, 18, 114, 34, 12);
    ctx.fill();
    ctx.font = '900 20px "Nunito", "Arial", sans-serif';
    ctx.fillStyle = '#451a03';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ +120', w - 77, 35);
  }

  const text = String(label || '').trim();
  const textCenterY = h * 0.41;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let fontSize = 114;
  if (text.length === 1) fontSize = 148;
  else if (text.length <= 4) fontSize = 102;
  else if (text.length <= 7) fontSize = 82;
  else if (text.length <= 10) fontSize = 66;
  else fontSize = 54;

  ctx.font = `900 ${fontSize}px "Nunito", "Fredoka", "Arial", sans-serif`;

  const maxWidth = w - 54;
  const measured = ctx.measureText(text).width;
  let lines = [text];
  if (measured > maxWidth && text.includes(' ')) {
    const parts = text.split(/\s+/);
    const mid = Math.ceil(parts.length / 2);
    lines = [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
  } else if (measured > maxWidth) {
    while (fontSize > 34 && ctx.measureText(text).width > maxWidth) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px "Nunito", "Fredoka", "Arial", sans-serif`;
    }
  }

  const lineGap = fontSize * 1.06;
  const startY = lines.length === 1 ? textCenterY : textCenterY - lineGap * 0.48;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineGap;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#020617';
    ctx.strokeText(line, w / 2, ly);

    ctx.fillStyle =
      flashState === 'correct' || isGoldBonus ? '#fef08a' : '#ffffff';
    ctx.fillText(line, w / 2, ly);
  });
}

export const HoopsCanvas3D = ({
  simRef,
  question,
  isDark = true,
  audioCtrlRef,
  onShotEvent,
  onWebglFallback,
}) => {
  const mountRef = useRef(null);
  const questionRef = useRef(question);
  const isDarkRef = useRef(isDark);
  const onShotEventRef = useRef(onShotEvent);
  const [webglError, setWebglError] = useState(false);

  questionRef.current = question;
  isDarkRef.current = isDark;
  onShotEventRef.current = onShotEvent;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      onWebglFallback?.();
      return undefined;
    }

    const width = Math.max(container.clientWidth || 800, 320);
    const height = Math.max(container.clientHeight || 500, 320);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDarkRef.current ? 0x060918 : 0x7dd3fc);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 120);

    // Dual-aspect camera framing:
    // Mobile portrait (< 0.85): pulls pillars edge-to-edge so the upright cabinet fills 85%-90% of the screen!
    // Desktop / tablet landscape: tall centered cabinet flanked by atmospheric arcade hall.
    const baseCamPos = { x: 0, y: 3.18, z: 9.35 };
    const applyResponsiveCamera = (w, h) => {
      const aspect = Math.max(0.42, w / Math.max(1, h));
      if (aspect < 0.85) {
        camera.fov = 54;
        const fovRad = THREE.MathUtils.degToRad(54);
        const targetZ = Math.max(9.2, 2.66 / (Math.tan(fovRad / 2) * aspect) - 1.40);
        baseCamPos.x = 0;
        baseCamPos.y = 3.22;
        baseCamPos.z = targetZ;
        camera.position.set(0, 3.22, targetZ);
        camera.lookAt(0, 2.74, -0.55);
      } else {
        camera.fov = 50;
        const fovRad = THREE.MathUtils.degToRad(50);
        const minFitZ = Math.max(9.35, 2.70 / (Math.tan(fovRad / 2) * aspect) - 1.35);
        baseCamPos.x = 0;
        baseCamPos.y = 3.18;
        baseCamPos.z = minFitZ;
        camera.position.set(0, 3.18, minFitZ);
        camera.lookAt(0, 2.94, -0.8);
      }
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    };
    applyResponsiveCamera(width, height);

    // ── Lighting ──
    const hemiLight = new THREE.HemisphereLight(
      isDarkRef.current ? 0xa5b4fc : 0xfffbeb,
      isDarkRef.current ? 0x1e1b4b : 0x78350f,
      isDarkRef.current ? 1.25 : 1.55
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, isDarkRef.current ? 1.45 : 1.75);
    keyLight.position.set(3.5, 9.5, 8.5);
    scene.add(keyLight);

    const cabinetLight = new THREE.PointLight(0x38bdf8, isDarkRef.current ? 2.6 : 1.1, 18);
    cabinetLight.position.set(0, 4.9, 0.2);
    scene.add(cabinetLight);

    const disposables = [];
    const trackTex = (t) => { disposables.push(t); return t; };
    const trackGeo = (g) => { disposables.push(g); return g; };
    const trackMat = (m) => { disposables.push(m); return m; };

    const loader = new THREE.TextureLoader();
    const loadTex = (url) => {
      const t = trackTex(loader.load(url));
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const bgDayTex = loadTex(BG_DAY_URL);
    const bgNightTex = loadTex(BG_NIGHT_URL);
    const lcdBgTex = loadTex(LCD_BG_URL);
    const chassisTex = loadTex(CHASSIS_TEX_URL);
    const rampTex = loadTex(RAMP_TEX_URL);

    // ── Wide Room Backdrop (only visible around sides on widescreen) ──
    const bgMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: isDarkRef.current ? bgNightTex : bgDayTex,
        depthWrite: false,
      })
    );
    const bgPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 19.125)), bgMat);
    bgPlane.position.set(0, 3.3, -10.5);
    scene.add(bgPlane);

    // ── Night Arcade Flank Wave-Dance Neon Columns ──
    const nightArcadeLightsGroup = new THREE.Group();
    nightArcadeLightsGroup.visible = isDarkRef.current;
    scene.add(nightArcadeLightsGroup);
    const neonBarGeo = trackGeo(new THREE.BoxGeometry(0.22, 4.6, 0.14));
    const neonColumns = [];
    const neonPalette = [0x22d3ee, 0xe879f9, 0xfbbf24, 0x34d399, 0x38bdf8, 0xf472b6];
    for (const side of [-1, 1]) {
      for (let idx = 0; idx < 6; idx += 1) {
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            color: neonPalette[idx % neonPalette.length],
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const col = new THREE.Mesh(neonBarGeo, mat);
        const xPos = side * (4.6 + idx * 0.92);
        const zPos = -7.8 - idx * 0.36;
        col.position.set(xPos, 2.8, zPos);
        nightArcadeLightsGroup.add(col);
        neonColumns.push({ mesh: col, mat, idx, side, baseColor: neonPalette[idx % neonPalette.length] });
      }
    }

    // ── Day Stadium Flank Cheering Balloons (teardrop Lathe + knot + string) ──
    const dayCheerGroup = new THREE.Group();
    dayCheerGroup.visible = !isDarkRef.current;
    scene.add(dayCheerGroup);
    const balloonProfile = [
      new THREE.Vector2(0.01, -0.38),
      new THREE.Vector2(0.06, -0.34),
      new THREE.Vector2(0.16, -0.22),
      new THREE.Vector2(0.28, -0.02),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.27, 0.30),
      new THREE.Vector2(0.15, 0.40),
      new THREE.Vector2(0.0, 0.43),
    ];
    const balloonGeo = trackGeo(new THREE.LatheGeometry(balloonProfile, 16));
    const knotGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.08, 8));
    const stringGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6));
    const stringMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72 })
    );
    const cheerBalloons = [];
    const balloonColors = [0xf43f5e, 0xf59e0b, 0x38bdf8, 0x10b981, 0xa855f7];
    for (const side of [-1, 1]) {
      for (let idx = 0; idx < 5; idx += 1) {
        const bGroup = new THREE.Group();
        const mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: balloonColors[(idx + (side > 0 ? 2 : 0)) % balloonColors.length],
            roughness: 0.16,
            metalness: 0.08,
          })
        );
        const body = new THREE.Mesh(balloonGeo, mat);
        const knot = new THREE.Mesh(knotGeo, mat);
        knot.position.y = -0.41;
        const str = new THREE.Mesh(stringGeo, stringMat);
        str.position.y = -0.90;
        bGroup.add(body, knot, str);
        const baseX = side * (4.35 + idx * 0.95);
        const baseY = 1.75 + (idx % 2) * 0.65;
        const baseZ = -7.2 - idx * 0.38;
        bGroup.position.set(baseX, baseY, baseZ);
        dayCheerGroup.add(bGroup);
        cheerBalloons.push({ mesh: bGroup, baseX, baseY, baseZ, idx, side });
      }
    }

    // ── Full-Stadium Confetti Ribbon Pool (for high combo / final 15s / high score) ──
    const confettiGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.09));
    const confettiColors = [0xfde047, 0x22d3ee, 0xf43f5e, 0x4ade80, 0xf97316, 0xe879f9];
    const confettiPool = Array.from({ length: 64 }, (_, i) => {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: confettiColors[i % confettiColors.length],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(confettiGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0 };
    });

    const spawnConfettiBurst = (count = 40) => {
      let spawned = 0;
      for (let i = 0; i < confettiPool.length; i += 1) {
        const c = confettiPool[i];
        if (c.life > 0) continue;
        const side = spawned % 2 === 0 ? -1 : 1;
        c.life = 1.6 + Math.random() * 1.1;
        c.maxLife = c.life;
        c.mesh.position.set(
          side * (2.8 + Math.random() * 2.8),
          1.4 + Math.random() * 2.4,
          -3.6 - Math.random() * 2.8
        );
        c.vx = -side * (1.2 + Math.random() * 2.4);
        c.vy = 2.8 + Math.random() * 3.4;
        c.vz = (Math.random() - 0.5) * 2.2;
        c.rx = (Math.random() - 0.5) * 10;
        c.ry = (Math.random() - 0.5) * 10;
        c.rz = (Math.random() - 0.5) * 10;
        c.mat.opacity = 1;
        c.mesh.visible = true;
        spawned += 1;
        if (spawned >= count) break;
      }
    };
    let lastConfettiSeq = 0;

    // ══════════════════════════════════════════════════════════════
    // MODULAR COMMERCIAL ARCADE CABINET GROUP (2P duplication ready)
    // ══════════════════════════════════════════════════════════════
    const cabinetGroup = new THREE.Group();
    scene.add(cabinetGroup);

    const chassisMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: chassisTex,
        color: 0xffffff,
        metalness: 0.45,
        roughness: 0.35,
      })
    );
    const darkMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.65,
        roughness: 0.30,
      })
    );

    // 1. Vertical Electronic LCD Backboard + Audio/Alarm Overlay
    const lcdMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: lcdBgTex,
      })
    );
    const lcdScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.56, 4.45)), lcdMat);
    lcdScreen.position.set(0, 3.35, -2.96);
    cabinetGroup.add(lcdScreen);

    const lcdPulseMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const lcdPulseOverlay = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.52, 4.40)),
      lcdPulseMat
    );
    lcdPulseOverlay.position.set(0, 3.35, -2.93);
    cabinetGroup.add(lcdPulseOverlay);

    // 2. Left & Right Structural Towers + Angled Cage Rails + Side Wire Mesh
    [-2.38, 2.38].forEach((px) => {
      const backTower = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 6.4, 1.12)),
        chassisMat
      );
      backTower.position.set(px, 2.95, -2.50);
      cabinetGroup.add(backTower);

      // Angled front rail sloping forward down to ball trough
      const railBeam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.24, 6.45)),
        chassisMat
      );
      railBeam.position.set(px, 2.78, 0.62);
      railBeam.rotation.x = 0.65;
      cabinetGroup.add(railBeam);

      // Lower side wall panel
      const lowerSide = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 2.2, 6.6)),
        chassisMat
      );
      lowerSide.position.set(px, 0.45, 0.85);
      cabinetGroup.add(lowerSide);
    });

    // Side protective square wire mesh fences
    const guardTex = trackTex(createGuardMeshTexture());
    const guardMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: guardTex,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const guardGeo = trackGeo(new THREE.PlaneGeometry(5.6, 2.7));
    [-2.27, 2.27].forEach((gx) => {
      const fence = new THREE.Mesh(guardGeo, guardMat);
      fence.position.set(gx, 2.55, 0.35);
      fence.rotation.y = Math.PI / 2;
      cabinetGroup.add(fence);
    });

    // 3. Top Marquee Crown + Classic 7-Segment LED Scoreboard
    const marqueeGroup = new THREE.Group();
    marqueeGroup.position.set(0, 5.84, -1.98);
    marqueeGroup.rotation.x = 0.10;
    cabinetGroup.add(marqueeGroup);

    const marqueeBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.02, 1.08, 0.52)),
      chassisMat
    );
    marqueeGroup.add(marqueeBox);

    const marqueeCanvas = document.createElement('canvas');
    marqueeCanvas.width = 768;
    marqueeCanvas.height = 204;
    const marqueeTex = trackTex(new THREE.CanvasTexture(marqueeCanvas));
    marqueeTex.colorSpace = THREE.SRGBColorSpace;
    const marqueeFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.56, 0.96)),
      trackMat(new THREE.MeshBasicMaterial({ map: marqueeTex }))
    );
    marqueeFace.position.set(0, 0, 0.27);
    marqueeGroup.add(marqueeFace);

    // 4. 36 Programmable Glowing Marquee Light Bulbs (12 left + 12 top arch + 12 right)
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.068, 10, 8));
    const marqueeBulbs = [];
    const addBulb = (x, y, z) => {
      const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      const mesh = new THREE.Mesh(bulbGeo, mat);
      mesh.position.set(x, y, z);
      cabinetGroup.add(mesh);
      marqueeBulbs.push({ mesh, mat, basePos: new THREE.Vector3(x, y, z) });
    };

    // Left angled rail ascending (0..11)
    for (let i = 0; i < 12; i += 1) {
      const t = i / 11;
      addBulb(-2.34, lerp(1.18, 5.18, t), lerp(2.85, -1.78, t));
    }
    // Top crown bottom arch (12..23)
    for (let i = 0; i < 12; i += 1) {
      const t = (i + 0.5) / 12;
      addBulb(lerp(-2.12, 2.12, t), 5.26 + Math.sin(t * Math.PI) * 0.08, -1.82);
    }
    // Right angled rail descending (24..35)
    for (let i = 0; i < 12; i += 1) {
      const t = i / 11;
      addBulb(2.34, lerp(5.18, 1.18, t), lerp(-1.78, 2.85, t));
    }

    // 5. Sloped Hardwood Return Ramp + Front Ball Trough + Lower Console Apron
    const rampMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: rampTex,
        roughness: 0.42,
        metalness: 0.12,
      })
    );
    const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.54, 0.18, 7.35)), rampMat);
    ramp.position.set(0, 0.93, 0.45);
    ramp.rotation.x = 0.138;
    cabinetGroup.add(ramp);

    // Front padded ball trough bumper & lower dark arcade cabinet apron (fills bottom cleanly on mobile)
    const frontApron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.02, 2.2, 0.65)),
      chassisMat
    );
    frontApron.position.set(0, -0.58, 3.88);
    cabinetGroup.add(frontApron);

    const frontTroughGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const frontTroughGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.65, 0.07, 0.10)),
      frontTroughGlowMat
    );
    frontTroughGlow.position.set(0, 0.54, 3.88);
    cabinetGroup.add(frontTroughGlow);

    // 6. Motorized Mechanical Ball Gate ("攔球器")
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 1.38, 2.35);
    cabinetGroup.add(gateGroup);

    const gatePanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.42, 0.68, 0.06)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.72,
          roughness: 0.25,
        })
      )
    );
    gateGroup.add(gatePanel);

    const gateLedBarMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    const gateLedBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.44, 0.08, 0.09)),
      gateLedBarMat
    );
    gateLedBar.position.set(0, 0.36, 0);
    gateGroup.add(gateLedBar);

    // ── Shared Ball & Net Assets ──
    const ballTexNormal = trackTex(createBasketballTexture(false));
    const ballTexMoney = trackTex(createBasketballTexture(true));
    const netTex = trackTex(createNetTexture());
    const ballGeo = trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 24, 18));

    // 5 Spare Basketballs sitting cleanly inside front ball trough
    const troughBalls = [];
    for (let i = 0; i < 5; i += 1) {
      const sbMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: ballTexNormal,
          roughness: 0.44,
          metalness: 0.06,
        })
      );
      const sb = new THREE.Mesh(ballGeo, sbMat);
      sb.position.set(-1.16 + i * 0.58, BALL_TROUGH_Y + (i % 2) * 0.02, BALL_TROUGH_Z);
      cabinetGroup.add(sb);
      troughBalls.push({ mesh: sb, baseX: -1.16 + i * 0.58, mat: sbMat });
    }

    // ── 2x2 / 2+1 Hoop Pool (4 units) ──
    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff4d00,
        emissive: 0x9a3412,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.24,
      })
    );
    const netMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTex,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const hoopObjects = [];
    for (let i = 0; i < 4; i += 1) {
      const group = new THREE.Group();
      cabinetGroup.add(group);

      const boardCanvas = document.createElement('canvas');
      boardCanvas.width = 512;
      boardCanvas.height = 360;
      const boardTex = trackTex(new THREE.CanvasTexture(boardCanvas));
      boardTex.colorSpace = THREE.SRGBColorSpace;

      const boardFrontMat = trackMat(
        new THREE.MeshBasicMaterial({ map: boardTex, transparent: true })
      );
      const boardSideMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.78,
        })
      );

      const boardMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.62, 1.12, 0.06)),
        [boardSideMat, boardSideMat, boardSideMat, boardSideMat, boardFrontMat, boardSideMat]
      );
      boardMesh.position.set(0, 0.46, -0.50);
      group.add(boardMesh);

      const rimMesh = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.44, 0.036, 12, 32)),
        rimMat
      );
      rimMesh.rotation.x = Math.PI / 2;
      group.add(rimMesh);

      const neckMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.14)),
        rimMat
      );
      neckMesh.position.set(0, 0, -0.45);
      group.add(neckMesh);

      const netGeo = trackGeo(new THREE.CylinderGeometry(0.41, 0.22, 0.56, 16, 4, true));
      const baseNetPos = Float32Array.from(netGeo.attributes.position.array);
      const netMesh = new THREE.Mesh(netGeo, netMat);
      netMesh.position.set(0, -0.28, 0);
      group.add(netMesh);

      hoopObjects.push({
        group,
        boardCanvas,
        boardTex,
        netGeo,
        baseNetPos,
        lastSignature: '',
      });
    }

    // ── Live Hand-Trajectory Arc Preview & Grabbed Ball ──
    const arcGroup = new THREE.Group();
    cabinetGroup.add(arcGroup);
    const arcBeadGeo = trackGeo(new THREE.SphereGeometry(0.052, 10, 8));
    const arcBeads = [];
    for (let i = 0; i < 16; i += 1) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(arcBeadGeo, mat);
      arcGroup.add(mesh);
      arcBeads.push({ mesh, mat });
    }

    const grabbedBallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: ballTexNormal,
        emissive: 0x000000,
        roughness: 0.42,
      })
    );
    const grabbedBallMesh = new THREE.Mesh(ballGeo, grabbedBallMat);
    grabbedBallMesh.visible = false;
    cabinetGroup.add(grabbedBallMesh);

    // ── Multi-Ball Flight Pool (up to 8 balls simultaneously) ──
    const flyingBallPool = [];
    for (let i = 0; i < 8; i += 1) {
      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: ballTexNormal,
          roughness: 0.42,
          metalness: 0.08,
        })
      );
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.visible = false;
      cabinetGroup.add(mesh);

      const auraMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const aura = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(BALL_RADIUS * 1.28, 12, 10)),
        auraMat
      );
      mesh.add(aura);
      flyingBallPool.push({ mesh, mat, auraMat });
    }

    // ── Swish & Fire Spark Particle Pool ──
    const particles = [];
    const sparkGeo = trackGeo(new THREE.SphereGeometry(0.06, 8, 6));
    for (let i = 0; i < 42; i += 1) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      cabinetGroup.add(mesh);
      particles.push({ mesh, mat, life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
    }

    const spawnBurst = (x, y, z, colorHex, count = 14) => {
      let spawned = 0;
      for (const p of particles) {
        if (p.life > 0) continue;
        p.life = 0.44 + Math.random() * 0.20;
        p.maxLife = p.life;
        p.mesh.position.set(x, y, z);
        p.vx = (Math.random() - 0.5) * 3.2;
        p.vy = 1.0 + Math.random() * 2.5;
        p.vz = (Math.random() - 0.5) * 2.6;
        p.mat.color.setHex(colorHex);
        p.mat.opacity = 1;
        p.mesh.visible = true;
        spawned += 1;
        if (spawned >= count) break;
      }
    };

    const syncTheme = (dark) => {
      scene.background.setHex(dark ? 0x060918 : 0x7dd3fc);
      bgMat.map = dark ? bgNightTex : bgDayTex;
      bgMat.needsUpdate = true;
      hemiLight.color.setHex(dark ? 0xa5b4fc : 0xfffbeb);
      hemiLight.groundColor.setHex(dark ? 0x1e1b4b : 0x78350f);
      hemiLight.intensity = dark ? 1.25 : 1.55;
      keyLight.intensity = dark ? 1.45 : 1.75;
      nightArcadeLightsGroup.visible = dark;
      dayCheerGroup.visible = !dark;
    };

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const cw = Math.max(container.clientWidth || 800, 320);
      const ch = Math.max(container.clientHeight || 500, 320);
      renderer.setSize(cw, ch);
      applyResponsiveCamera(cw, ch);
    });
    ro.observe(container);

    // ── Main 60FPS Electronic LED & Physics Loop ──
    let animId = 0;
    let lastNow = performance.now();
    let prevTheme = isDarkRef.current;
    let lastMarqueeSig = '';
    let gateHeightCurrent = 1.48; // starts raised (blocking) in idle

    const animate = (now) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      if (prevTheme !== isDarkRef.current) {
        prevTheme = isDarkRef.current;
        syncTheme(prevTheme);
      }

      const sim = simRef?.current;
      const q = questionRef.current;
      const dark = isDarkRef.current;
      const pulse = audioCtrlRef?.current?.getPulse(now) || {
        bassEnergy: 0.25,
        midEnergy: 0.25,
        beatIndex: Math.floor(now / 470),
      };

      if (sim) {
        const isPlaying = sim.gameState === 'playing' && !sim.isPreloading;
        const isBuzzerWait = sim.gameState === 'buzzer_wait';
        const isFinal10 = isPlaying && sim.timeLeft <= 10;
        const isFinal15 = (isPlaying || isBuzzerWait) && sim.timeLeft <= 15;
        const blinkOn = Math.floor(now / (isFinal10 ? 180 : 360)) % 2 === 0;

        if ((isPlaying || isBuzzerWait) && !sim.isPreloading) {
          sim.elapsedSec += dt;
          updateHoopsMotion(sim.hoops, sim.elapsedSec, sim.timeLeft, sim.variant, dt);
        }

        // Mechanical Ball Gate animation: drops smoothly during play, rises on idle/gameover
        const gateTargetY = isPlaying ? 0.42 : 1.38;
        gateHeightCurrent = lerp(gateHeightCurrent, gateTargetY, Math.min(1, dt * 11));
        gateGroup.position.y = gateHeightCurrent;
        gateLedBarMat.color.setHex(
          isFinal10 ? 0xff2d55 : isPlaying ? 0x22d3ee : 0xf59e0b
        );

        // Update chase wave timers (36-bulb full cabinet ring sweep on score/start)
        for (let wIdx = sim.chaseWaves.length - 1; wIdx >= 0; wIdx -= 1) {
          sim.chaseWaves[wIdx].progress += dt * 2.8;
          if (sim.chaseWaves[wIdx].progress >= sim.chaseWaves[wIdx].laps) {
            sim.chaseWaves.splice(wIdx, 1);
          }
        }

        // 1. Update 36 Marquee Bulbs (beat-synced left/right alternate + chase wave + 10s red alert)
        const activeBeatSide = pulse.beatIndex % 2; // 0: left bright, 1: right bright
        const bassBoost = 0.45 + pulse.bassEnergy * 0.55;
        for (let i = 0; i < marqueeBulbs.length; i += 1) {
          const bulb = marqueeBulbs[i];
          const isLeft = i < 12;
          const isTop = i >= 12 && i < 24;
          const normIdx = i / 36;

          let r = 0.13;
          let g = 0.83;
          let b = 0.93;
          let scale = 0.92;

          if (isFinal10) {
            // Final 10s breathing emergency red/amber alert
            const alertPulse = 0.5 + 0.5 * Math.sin(now * 0.014 + i * 0.3);
            r = 1.0;
            g = 0.12 + alertPulse * 0.25;
            b = 0.18;
            scale = 0.95 + alertPulse * 0.35;
          } else if (sim.gameState === 'idle') {
            // Attract mode marquee chase
            const wave = Math.sin(now * 0.006 - i * 0.45);
            if (i % 3 === 0) { r = 0.95; g = 0.28; b = 0.62; }
            else if (i % 3 === 1) { r = 0.14; g = 0.85; b = 0.95; }
            else { r = 0.98; g = 0.85; b = 0.28; }
            const k = wave > 0 ? 1.0 : 0.42;
            r *= k; g *= k; b *= k;
            scale = wave > 0 ? 1.15 : 0.85;
          } else {
            // Live beat-synced left/right flashing + streak richness
            const sideMatch = isTop ? true : isLeft ? activeBeatSide === 0 : activeBeatSide === 1;
            const intensity = sideMatch ? bassBoost : 0.34;
            if (i % 2 === 0) { r = 0.95 * intensity; g = 0.26 * intensity; b = 0.65 * intensity; }
            else { r = 0.14 * intensity; g = 0.86 * intensity; b = 0.96 * intensity; }
            if (sim.combo >= 4 && !sideMatch) {
              r = 0.98 * 0.7; g = 0.82 * 0.7; b = 0.20 * 0.7;
            }
            scale = sideMatch ? 1.0 + pulse.bassEnergy * 0.28 : 0.86;
          }

          // Check active score sweep waves
          for (const cw of sim.chaseWaves) {
            const waveHead = cw.progress % 1;
            const dist = Math.min(
              Math.abs(normIdx - waveHead),
              1 - Math.abs(normIdx - waveHead)
            );
            if (dist < 0.12) {
              const flash = 1 - dist / 0.12;
              r = lerp(r, 1.0, flash);
              g = lerp(g, cw.color === 'emerald' ? 1.0 : 0.92, flash);
              b = lerp(b, cw.color === 'emerald' ? 0.65 : 0.35, flash);
              scale = Math.max(scale, 1.0 + flash * 0.45);
            }
          }

          bulb.mat.color.setRGB(r, g, b);
          bulb.mesh.scale.setScalar(scale);
        }

        // 2. Vertical LCD Backdrop Glow & Final 10s Red Breathing Alert
        if (isFinal10) {
          const redBreath = 0.16 + (0.5 + 0.5 * Math.sin(now * 0.012)) * 0.34;
          lcdPulseMat.color.setHex(0xff1e42);
          lcdPulseMat.opacity = redBreath;
          cabinetLight.color.setHex(0xff2d55);
          cabinetLight.intensity = 2.4 + redBreath * 3.0;
          frontTroughGlowMat.color.setHex(blinkOn ? 0xff2d55 : 0xf59e0b);
        } else {
          const hueColor = sim.combo >= 5 ? 0xfbbf24 : isFinal15 ? 0xf472b6 : 0x38bdf8;
          lcdPulseMat.color.setHex(hueColor);
          lcdPulseMat.opacity = 0.06 + pulse.bassEnergy * 0.18;
          cabinetLight.color.setHex(hueColor);
          cabinetLight.intensity = (dark ? 2.1 : 1.1) + pulse.bassEnergy * 1.4;
          frontTroughGlowMat.color.setHex(sim.combo >= 3 ? 0xfbbf24 : 0x22d3ee);
        }

        // 3. Overhead 7-Segment LED Marquee Scoreboard Refresh
        const mSig = `${Math.ceil(sim.timeLeft)}|${sim.score}|${sim.nextBonus}|${sim.combo}|${sim.variant}|${isPlaying}|${blinkOn}`;
        if (lastMarqueeSig !== mSig) {
          lastMarqueeSig = mSig;
          drawMarqueeScoreboard(marqueeCanvas, {
            timeLeft: sim.timeLeft,
            score: sim.score,
            nextBonus: sim.nextBonus,
            combo: sim.combo,
            variant: sim.variant,
            isPlaying,
            blinkOn,
          });
          marqueeTex.needsUpdate = true;
        }

        // 4. Step Active Multi-Balls
        for (let bIdx = sim.balls.length - 1; bIdx >= 0; bIdx -= 1) {
          const b = sim.balls[bIdx];
          const events = stepShotBall(b, sim.hoops, dt);
          for (const ev of events) {
            if (ev.type === 'scored') {
              const hoop = sim.hoops[ev.hoopIndex];
              if (hoop) {
                spawnBurst(
                  hoop.x,
                  hoop.y + 0.1,
                  hoop.z,
                  ev.isSwish ? 0xfde047 : 0x34d399,
                  ev.isSwish ? 18 : 11
                );
              }
            } else if (ev.type === 'rim_tap' || ev.type === 'bank_tap') {
              const hoop = sim.hoops[ev.hoopIndex];
              if (hoop) {
                spawnBurst(b.pos.x, b.pos.y, b.pos.z, 0xfb923c, 6);
              }
            }
            onShotEventRef.current?.(ev);
          }
          if (b.phase === 'done') {
            sim.balls.splice(bIdx, 1);
          }
        }

        // 5. Update 2x2 / 2+1 Hoops & Nets
        const opts = q?.options || [];
        const activeCount = sim.hoops.length;
        for (let i = 0; i < 4; i += 1) {
          const ho = hoopObjects[i];
          const hData = sim.hoops[i];
          if (!hData || i >= activeCount) {
            ho.group.visible = false;
            continue;
          }
          ho.group.visible = true;
          ho.group.position.set(hData.x, hData.y, hData.z);
          ho.group.scale.setScalar((hData.scale || 1) * ((hData.rimRadius || 0.44) / 0.44));

          const optLabel = opts[i]?.label || '';
          const isTargeted = sim.flickPreview?.ready && sim.flickPreview.targetHoopIndex === i;
          const sig = `${optLabel}|${dark}|${hData.flashState || ''}|${isTargeted}|${hData.isGoldBonus}`;
          if (ho.lastSignature !== sig) {
            ho.lastSignature = sig;
            drawBackboardLabelCanvas(ho.boardCanvas, optLabel, {
              isDark: dark,
              flashState: hData.flashState,
              isTargeted,
              isGoldBonus: Boolean(hData.isGoldBonus),
            });
            ho.boardTex.needsUpdate = true;
          }

          // Deformable chain net
          const posAttr = ho.netGeo.attributes.position;
          const baseArr = ho.baseNetPos;
          const swayX = hData.netSwayX || 0;
          const swayZ = hData.netSwayZ || 0;
          const pop = hData.netPop || 0;

          for (let v = 0; v < posAttr.count; v += 1) {
            const bx = baseArr[v * 3];
            const by = baseArr[v * 3 + 1];
            const bz = baseArr[v * 3 + 2];
            const depthRatio = Math.max(0, Math.min(1, (0.28 - by) / 0.56));
            const flare = 1 + pop * Math.sin(depthRatio * Math.PI) * 0.44;
            posAttr.setXYZ(
              v,
              bx * flare + swayX * depthRatio * 0.55,
              by + pop * 0.08 * depthRatio,
              bz * flare + swayZ * depthRatio * 0.55
            );
          }
          posAttr.needsUpdate = true;
        }

        // 6. Spare Trough Balls & Grabbed Flick Trajectory Arc
        troughBalls.forEach((tb, idx) => {
          tb.mat.map = isFinal15 ? ballTexMoney : ballTexNormal;
          tb.mesh.position.x = tb.baseX + Math.sin(now * 0.002 + idx * 1.4) * 0.03;
          tb.mesh.rotation.z = Math.sin(now * 0.0025 + idx) * 0.14;
        });

        const showFlick = Boolean(isPlaying && sim.flickPreview?.ready);
        arcGroup.visible = showFlick;
        grabbedBallMesh.visible = Boolean(isPlaying && sim.isDragging && sim.grabbedPos);

        if (grabbedBallMesh.visible && sim.grabbedPos) {
          grabbedBallMesh.position.set(sim.grabbedPos.x, sim.grabbedPos.y, sim.grabbedPos.z);
          grabbedBallMat.map = isFinal15 ? ballTexMoney : ballTexNormal;
          grabbedBallMat.emissive.setHex(isFinal15 ? 0xf59e0b : sim.combo >= 3 ? 0xea580c : 0x000000);
          grabbedBallMat.emissiveIntensity = isFinal15 || sim.combo >= 3 ? 0.35 : 0;
        }

        if (showFlick && sim.flickPreview?.arcPoints) {
          const pts = sim.flickPreview.arcPoints;
          const hoopTarget = sim.hoops[sim.flickPreview.targetHoopIndex];
          const beadCol = hoopTarget?.isGoldBonus ? 0xfde047 : 0x22d3ee;
          arcBeads.forEach((bObj, idx) => {
            const pt = pts[idx];
            if (!pt) {
              bObj.mesh.visible = false;
              return;
            }
            bObj.mesh.visible = true;
            bObj.mesh.position.set(pt.x, pt.y, pt.z);
            bObj.mat.color.setHex(beadCol);
            bObj.mat.opacity = 0.35 + (idx / arcBeads.length) * 0.60;
          });
        }

        // 7. Flying Balls Pool
        for (let i = 0; i < flyingBallPool.length; i += 1) {
          const poolObj = flyingBallPool[i];
          const b = sim.balls[i];
          if (!b) {
            poolObj.mesh.visible = false;
            continue;
          }
          poolObj.mesh.visible = true;
          poolObj.mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
          poolObj.mesh.rotation.x = b.rotX;
          poolObj.mesh.rotation.z = b.rotZ;
          poolObj.mat.map = b.isMoneyBall ? ballTexMoney : ballTexNormal;
          poolObj.auraMat.opacity = b.isFireball || b.isMoneyBall ? 0.34 : 0;
          poolObj.auraMat.color.setHex(b.isMoneyBall ? 0xfde047 : 0xf97316);
        }
      }

      // Step particles
      for (const p of particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        p.vy -= 9.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const ratio = p.life / p.maxLife;
        p.mat.opacity = ratio;
        p.mesh.scale.setScalar(0.5 + ratio * 0.85);
      }

      // Step confetti ribbons
      for (const c of confettiPool) {
        if (c.life <= 0) continue;
        c.life -= dt;
        if (c.life <= 0) {
          c.mesh.visible = false;
          continue;
        }
        c.vy -= 4.6 * dt;
        c.vx *= Math.exp(-1.1 * dt);
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += c.rx * dt;
        c.mesh.rotation.y += c.ry * dt;
        c.mesh.rotation.z += c.rz * dt;
        c.mat.opacity = Math.min(1, (c.life / c.maxLife) * 1.4);
      }

      // Dynamic Night Wave-Dance Neon / Day Cheering Balloons / Final-10s Camera Beat Shake
      const curCombo = sim?.combo || 0;
      const curState = sim?.gameState || 'idle';
      const isPlayingNow = curState === 'playing' && !sim?.isPreloading;
      const isFinal10Now = isPlayingNow && (sim?.timeLeft ?? 99) <= 10;
      const isFinal15Now = isPlayingNow && (sim?.timeLeft ?? 99) <= 15;
      const waveSpeed = 1 + Math.min(1.8, curCombo * 0.16) + (isFinal15Now ? 0.65 : 0);

      if (sim && (sim.confettiBurstSeq || 0) !== lastConfettiSeq) {
        lastConfettiSeq = sim.confettiBurstSeq || 0;
        spawnConfettiBurst(curState === 'gameover' ? 56 : 36);
      }

      if (dark) {
        for (const col of neonColumns) {
          const wave = 0.5 + 0.5 * Math.sin(now * 0.0055 * waveSpeed - col.idx * 0.85);
          col.mat.opacity = (isFinal10Now ? 0.35 : 0.22) + wave * (0.42 + pulse.bassEnergy * 0.32);
          col.mesh.scale.y = 0.85 + wave * 0.35 + pulse.bassEnergy * 0.15;
          if (isFinal10Now) {
            col.mat.color.setHex(pulse.beatIndex % 2 === 0 ? 0xff2d55 : 0xf59e0b);
          } else {
            col.mat.color.setHex(col.baseColor);
          }
        }
      } else {
        const bounceAmp = 0.22 + (curCombo >= 3 ? 0.24 : 0) + (isFinal15Now ? 0.2 : 0) + pulse.bassEnergy * 0.32;
        for (const bl of cheerBalloons) {
          const phase = now * 0.0045 * waveSpeed + bl.idx * 0.95 + (bl.side > 0 ? 0.6 : 0);
          bl.mesh.position.y = bl.baseY + Math.abs(Math.sin(phase)) * bounceAmp;
          bl.mesh.rotation.z = Math.sin(phase * 0.7) * 0.16;
        }
      }

      if (isFinal10Now) {
        const shake = pulse.bassEnergy * 0.032;
        camera.position.x = baseCamPos.x + Math.sin(now * 0.041) * shake;
        camera.position.y = baseCamPos.y + Math.cos(now * 0.053) * shake;
        cabinetLight.color.setHex(pulse.beatIndex % 2 === 0 ? 0xff2d55 : 0xf59e0b);
        cabinetLight.intensity = (dark ? 2.8 : 1.6) + pulse.bassEnergy * 1.4;
      } else {
        camera.position.x = lerp(camera.position.x, baseCamPos.x, Math.min(1, dt * 12));
        camera.position.y = lerp(camera.position.y, baseCamPos.y, Math.min(1, dt * 12));
        cabinetLight.color.setHex(0x38bdf8);
        cabinetLight.intensity = dark ? 2.6 : 1.1;
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      disposables.forEach((item) => {
        try { item.dispose?.(); } catch {}
      });
      try {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      } catch {}
    };
  }, [simRef, audioCtrlRef, onWebglFallback]);

  if (webglError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-slate-200 p-6 text-center">
        <div className="max-w-sm rounded-2xl bg-slate-800/80 border border-white/10 p-5">
          <div className="text-3xl mb-2">🏀</div>
          <p className="font-bold text-sm">3D 視窗無法在此裝置啟用 WebGL，請使用現代瀏覽器體驗《籃球神射手》。</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full overflow-hidden" />;
};
