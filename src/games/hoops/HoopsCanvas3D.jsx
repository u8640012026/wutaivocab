import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  HAND_Z,
  HAND_Y,
  BALL_RADIUS,
  computeAimPreview,
  computePowerFromCharge,
  stepShotBall,
  updateHoopsMotion,
} from './hoopsPhysics';

const BG_DAY_URL = '/assets/hoops/arena_bg_day.webp';
const BG_NIGHT_URL = '/assets/hoops/arena_bg_night.webp';

function createBasketballTexture(isMoneyBall = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (isMoneyBall) {
    // Festive gold, white, and cyan money-ball stripes
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 64, 512, 64);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 192, 512, 64);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#f97316');
    grad.addColorStop(0.5, '#ea580c');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }

  // Subtle pebble leather grain
  ctx.fillStyle = isMoneyBall ? 'rgba(255,255,255,0.12)' : 'rgba(67, 20, 7, 0.16)';
  for (let i = 0; i < 650; i += 1) {
    const px = (i * 73) % 512;
    const py = (i * 37) % 256;
    ctx.fillRect(px, py, 2, 2);
  }

  // Classic basketball seams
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

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.5;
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

  // Top & bottom rim loops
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

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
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
  tex.repeat.set(6, 3);
  tex.needsUpdate = true;
  return tex;
}

function createWristbandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Rukai dark slate cloth with diamond motifs
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 8, 256, 10);
  ctx.fillRect(0, 110, 256, 10);

  for (let x = 16; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x + 14, 64);
    ctx.lineTo(x, 94);
    ctx.lineTo(x - 14, 64);
    ctx.closePath();
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#ef4444' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCourtRampTexture(isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isDark) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#1e293b');
  } else {
    grad.addColorStop(0, '#b45309');
    grad.addColorStop(0.5, '#d97706');
    grad.addColorStop(1, '#92400e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Lane stripes
  ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(254, 243, 199, 0.45)';
  ctx.lineWidth = 5;
  for (let i = 1; i <= 3; i += 1) {
    const x = (i / 4) * 512;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Horizontal court ribs
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(120, 53, 15, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Center arcade arc near player end
  ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.45)' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 470, 140, Math.PI, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawBackboardLabelCanvas(canvas, label, options = {}) {
  const { isDark = true, flashState = null, isTargeted = false } = options;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Frosted high-contrast acrylic backdrop
  let bgTop = isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(17, 24, 39, 0.86)';
  let bgBot = isDark ? 'rgba(30, 41, 59, 0.92)' : 'rgba(30, 41, 59, 0.88)';
  let borderCol = isTargeted ? '#fde047' : (isDark ? '#38bdf8' : '#fb923c');

  if (flashState === 'correct' || flashState === 'reveal') {
    bgTop = 'rgba(6, 78, 59, 0.95)';
    bgBot = 'rgba(4, 120, 87, 0.96)';
    borderCol = '#34d399';
  } else if (flashState === 'wrong') {
    bgTop = 'rgba(127, 29, 29, 0.95)';
    bgBot = 'rgba(153, 27, 27, 0.96)';
    borderCol = '#fb7185';
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);

  const pad = 12;
  const r = 28;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.arcTo(w - pad, pad, w - pad, h - pad, r);
  ctx.arcTo(w - pad, h - pad, pad, h - pad, r);
  ctx.arcTo(pad, h - pad, pad, pad, r);
  ctx.arcTo(pad, pad, w - pad, pad, r);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = isTargeted || flashState ? 12 : 8;
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  // Inner shooter square right above the rim area (bottom third)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 5;
  const sqW = 148;
  const sqH = 82;
  ctx.strokeRect((w - sqW) / 2, h - sqH - 26, sqW, sqH);

  // Word/Letter in upper 62% of backboard so the rim below never obscures text
  const text = String(label || '').trim();
  const textCenterY = h * 0.40;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let fontSize = 112;
  if (text.length === 1) fontSize = 142;
  else if (text.length <= 4) fontSize = 96;
  else if (text.length <= 7) fontSize = 78;
  else if (text.length <= 10) fontSize = 62;
  else fontSize = 52;

  ctx.font = `900 ${fontSize}px "Nunito", "Fredoka", "Arial", sans-serif`;

  // Split into 2 lines if phrase has space and is wide
  const maxWidth = w - 56;
  const measured = ctx.measureText(text).width;
  let lines = [text];
  if (measured > maxWidth && text.includes(' ')) {
    const parts = text.split(/\s+/);
    const mid = Math.ceil(parts.length / 2);
    lines = [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
  } else if (measured > maxWidth) {
    // Shrink font until single word fits comfortably
    while (fontSize > 34 && ctx.measureText(text).width > maxWidth) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px "Nunito", "Fredoka", "Arial", sans-serif`;
    }
  }

  const lineGap = fontSize * 1.08;
  const startY = lines.length === 1 ? textCenterY : textCenterY - lineGap * 0.48;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineGap;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#020617';
    ctx.strokeText(line, w / 2, ly);

    ctx.fillStyle = flashState === 'correct' || flashState === 'reveal' ? '#fef08a' : '#ffffff';
    ctx.fillText(line, w / 2, ly);
  });
}

export const HoopsCanvas3D = ({
  simRef,
  question,
  isDark = true,
  hudRefs,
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

  // Imperative scene refs for syncing props without rebuilding WebGL context
  const sceneSyncRef = useRef(null);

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
    } catch (err) {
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
    scene.background = new THREE.Color(isDarkRef.current ? 0x090d24 : 0x7dd3fc);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);
    const applyResponsiveCamera = (w, h) => {
      const aspect = Math.max(0.45, w / Math.max(1, h));
      if (aspect < 1.15) {
        const narrow = 1.15 - aspect;
        camera.fov = Math.min(64, 48 + narrow * 24);
        camera.position.set(0, 3.72 + narrow * 0.45, 10.6 + narrow * 6.4);
      } else {
        camera.fov = 46;
        camera.position.set(0, 3.62, 10.6);
      }
      camera.aspect = aspect;
      camera.lookAt(0, 2.28, -1.75);
      camera.updateProjectionMatrix();
    };
    applyResponsiveCamera(width, height);

    // ── Lighting ──
    const hemiLight = new THREE.HemisphereLight(
      isDarkRef.current ? 0x93c5fd : 0xfffbeb,
      isDarkRef.current ? 0x1e1b4b : 0x78350f,
      isDarkRef.current ? 1.15 : 1.45
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, isDarkRef.current ? 1.35 : 1.75);
    keyLight.position.set(4, 10, 8);
    scene.add(keyLight);

    const rimNeonLight = new THREE.PointLight(0x38bdf8, isDarkRef.current ? 2.4 : 0.6, 26);
    rimNeonLight.position.set(0, 5.2, -1.8);
    scene.add(rimNeonLight);

    const disposables = [];
    const trackTex = (t) => { disposables.push(t); return t; };
    const trackGeo = (g) => { disposables.push(g); return g; };
    const trackMat = (m) => { disposables.push(m); return m; };

    // ── Far Arena Background (Day & Night Nano Banana 3 WebP) ──
    const loader = new THREE.TextureLoader();
    const bgDayTex = trackTex(loader.load(BG_DAY_URL));
    bgDayTex.colorSpace = THREE.SRGBColorSpace;
    const bgNightTex = trackTex(loader.load(BG_NIGHT_URL));
    bgNightTex.colorSpace = THREE.SRGBColorSpace;

    const bgMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: isDarkRef.current ? bgNightTex : bgDayTex,
        depthWrite: false,
      })
    );
    const bgPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(36, 20.25)), bgMat);
    bgPlane.position.set(0, 3.6, -11.5);
    scene.add(bgPlane);

    // ── Arcade Cabinet Frame, Side Guard Nets & Sloped Return Deck ──
    const frameGroup = new THREE.Group();
    scene.add(frameGroup);

    const metalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.65,
        roughness: 0.32,
      })
    );
    const neonTrimMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: isDarkRef.current ? 0x38bdf8 : 0xf59e0b,
      })
    );

    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.24, 6.2, 0.24));
    [-4.35, 4.35].forEach((px) => {
      const pillar = new THREE.Mesh(pillarGeo, metalMat);
      pillar.position.set(px, 2.8, -2.55);
      frameGroup.add(pillar);

      const frontPost = new THREE.Mesh(pillarGeo, metalMat);
      frontPost.position.set(px, 1.4, 3.8);
      frontPost.scale.y = 0.55;
      frameGroup.add(frontPost);

      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 6.1, 0.08)),
        neonTrimMat
      );
      trim.position.set(px > 0 ? px - 0.14 : px + 0.14, 2.8, -2.42);
      frameGroup.add(trim);
    });

    const topBeam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.0, 0.34, 0.36)),
      metalMat
    );
    topBeam.position.set(0, 5.75, -2.55);
    frameGroup.add(topBeam);

    const topNeon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.7, 0.09, 0.10)),
      neonTrimMat
    );
    topNeon.position.set(0, 5.58, -2.35);
    frameGroup.add(topNeon);

    // Side translucent protective mesh fences
    const guardTex = trackTex(createGuardMeshTexture());
    const guardMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: guardTex,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const guardGeo = trackGeo(new THREE.PlaneGeometry(6.6, 2.9));
    [-4.25, 4.25].forEach((gx) => {
      const fence = new THREE.Mesh(guardGeo, guardMat);
      fence.position.set(gx, 2.2, 0.6);
      fence.rotation.y = Math.PI / 2;
      frameGroup.add(fence);
    });

    // Sloped ball-return court deck
    const rampDayTex = trackTex(createCourtRampTexture(false));
    const rampNightTex = trackTex(createCourtRampTexture(true));
    const rampMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: isDarkRef.current ? rampNightTex : rampDayTex,
        roughness: 0.55,
        metalness: 0.15,
      })
    );
    const rampGeo = trackGeo(new THREE.BoxGeometry(8.8, 0.18, 19.6));
    const ramp = new THREE.Mesh(rampGeo, rampMat);
    ramp.position.set(0, 0.26, 5.85);
    ramp.rotation.x = 0.095;
    scene.add(ramp);

    // Side rails along deck
    const railGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.32, 19.6));
    [-4.35, 4.35].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, metalMat);
      rail.position.set(rx, 0.46, 5.85);
      rail.rotation.x = 0.095;
      scene.add(rail);
    });

    // ── Shared Ball & Net Materials ──
    const ballTexNormal = trackTex(createBasketballTexture(false));
    const ballTexMoney = trackTex(createBasketballTexture(true));
    const netTex = trackTex(createNetTexture());
    const wristbandTex = trackTex(createWristbandTexture());

    const ballGeo = trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 24, 18));

    // 3 spare balls sitting cleanly on front ball rack
    const rackGroup = new THREE.Group();
    scene.add(rackGroup);
    const spareBalls = [];
    for (let i = 0; i < 3; i += 1) {
      const sbMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: ballTexNormal,
          roughness: 0.48,
          metalness: 0.08,
        })
      );
      const sb = new THREE.Mesh(ballGeo, sbMat);
      sb.scale.setScalar(0.84);
      sb.position.set(-1.35 + i * 0.65, 0.67, 4.95);
      rackGroup.add(sb);
      spareBalls.push(sb);
    }

    // ── Dynamic Hoop Units (pool of 4, hide 4th when 3-hoop grade 1-2 mode) ──
    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5a1f,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.25,
      })
    );
    const netMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: netTex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const hoopObjects = [];
    for (let i = 0; i < 4; i += 1) {
      const group = new THREE.Group();
      scene.add(group);

      const boardCanvas = document.createElement('canvas');
      boardCanvas.width = 512;
      boardCanvas.height = 360;
      const boardTex = trackTex(new THREE.CanvasTexture(boardCanvas));
      boardTex.colorSpace = THREE.SRGBColorSpace;

      const boardFrontMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: boardTex,
          transparent: true,
        })
      );
      const boardSideMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.72,
        })
      );
      const boardMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.62, 1.18, 0.07)),
        [boardSideMat, boardSideMat, boardSideMat, boardSideMat, boardFrontMat, boardSideMat]
      );
      boardMesh.position.set(0, 0.56, -0.58);
      group.add(boardMesh);

      const rimMesh = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.48, 0.036, 12, 32)),
        rimMat
      );
      rimMesh.rotation.x = Math.PI / 2;
      group.add(rimMesh);

      const neckMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.16)),
        rimMat
      );
      neckMesh.position.set(0, 0, -0.51);
      group.add(neckMesh);

      // Deformable 3D Net Cylinder
      const netGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.25, 0.62, 16, 4, true));
      const baseNetPos = Float32Array.from(netGeo.attributes.position.array);
      const netMesh = new THREE.Mesh(netGeo, netMat);
      netMesh.position.set(0, -0.31, 0);
      group.add(netMesh);

      hoopObjects.push({
        group,
        boardCanvas,
        boardTex,
        boardMesh,
        rimMesh,
        netGeo,
        baseNetPos,
        netMesh,
        lastSignature: '',
      });
    }

    // ── First-Person 3D Holding Hands (with Rukai Wristbands) ──
    const handsGroup = new THREE.Group();
    scene.add(handsGroup);

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99b6c,
        roughness: 0.6,
        metalness: 0.05,
      })
    );
    const bandMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: wristbandTex,
        roughness: 0.5,
      })
    );

    const makeHandSide = (side) => {
      const pivot = new THREE.Group();
      const palm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.34)),
        skinMat
      );
      palm.position.set(side * 0.27, 0, 0.08);
      palm.rotation.z = side * 0.22;
      pivot.add(palm);

      const fingers = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.18, 0.24)),
        skinMat
      );
      fingers.position.set(side * 0.24, 0.09, -0.14);
      fingers.rotation.x = -0.35;
      fingers.rotation.z = side * 0.3;
      pivot.add(fingers);

      const wrist = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.10, 0.11, 0.24, 14)),
        bandMat
      );
      wrist.rotation.x = Math.PI / 2 - 0.25;
      wrist.position.set(side * 0.31, -0.10, 0.34);
      pivot.add(wrist);

      return pivot;
    };

    const leftHand = makeHandSide(-1);
    const rightHand = makeHandSide(1);
    handsGroup.add(leftHand);
    handsGroup.add(rightHand);

    const heldBallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: ballTexNormal,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.45,
      })
    );
    const heldBallMesh = new THREE.Mesh(ballGeo, heldBallMat);
    heldBallMesh.position.set(0, 0.20, -0.14);
    handsGroup.add(heldBallMesh);

    const heldAuraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const heldAuraMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(BALL_RADIUS * 1.24, 16, 12)),
      heldAuraMat
    );
    heldBallMesh.add(heldAuraMesh);

    // ── 3D Aiming Arc Beads & Breathing Landing Reticle ──
    const arcGroup = new THREE.Group();
    scene.add(arcGroup);
    const arcBeadGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
    const arcBeads = [];
    for (let i = 0; i < 19; i += 1) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff3b5c,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        })
      );
      const bead = new THREE.Mesh(arcBeadGeo, mat);
      arcGroup.add(bead);
      arcBeads.push({ mesh: bead, mat });
    }

    const reticleGroup = new THREE.Group();
    scene.add(reticleGroup);

    const reticleRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    const reticleRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.28, 0.042, 12, 28)),
      reticleRingMat
    );
    reticleRing.rotation.x = Math.PI / 2;
    reticleGroup.add(reticleRing);

    const reticleCoreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      })
    );
    const reticleCore = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.14, 16, 12)),
      reticleCoreMat
    );
    reticleGroup.add(reticleCore);

    // ── Flying Ball Mesh Pool (up to 6 balls simultaneously) ──
    const flyingBallPool = [];
    for (let i = 0; i < 6; i += 1) {
      const mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: ballTexNormal,
          roughness: 0.45,
          metalness: 0.08,
        })
      );
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.visible = false;
      scene.add(mesh);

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
        trackGeo(new THREE.SphereGeometry(BALL_RADIUS * 1.30, 14, 10)),
        auraMat
      );
      mesh.add(aura);

      flyingBallPool.push({ mesh, mat, auraMat });
    }

    // ── Swish & Fire Spark Particle Pool ──
    const particles = [];
    const sparkGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 6));
    for (let i = 0; i < 36; i += 1) {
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
      scene.add(mesh);
      particles.push({ mesh, mat, life: 0, maxLife: 0.5, vx: 0, vy: 0, vz: 0 });
    }

    const spawnBurst = (x, y, z, colorHex, count = 14) => {
      let spawned = 0;
      for (const p of particles) {
        if (p.life > 0) continue;
        p.life = 0.48 + Math.random() * 0.22;
        p.maxLife = p.life;
        p.mesh.position.set(x, y, z);
        p.vx = (Math.random() - 0.5) * 3.8;
        p.vy = 1.2 + Math.random() * 2.8;
        p.vz = (Math.random() - 0.5) * 3.2;
        p.mat.color.setHex(colorHex);
        p.mat.opacity = 1;
        p.mesh.visible = true;
        spawned += 1;
        if (spawned >= count) break;
      }
    };

    const syncTheme = (dark) => {
      scene.background.setHex(dark ? 0x090d24 : 0x7dd3fc);
      bgMat.map = dark ? bgNightTex : bgDayTex;
      bgMat.needsUpdate = true;
      rampMat.map = dark ? rampNightTex : rampDayTex;
      rampMat.needsUpdate = true;
      hemiLight.color.setHex(dark ? 0x93c5fd : 0xfffbeb);
      hemiLight.groundColor.setHex(dark ? 0x1e1b4b : 0x78350f);
      hemiLight.intensity = dark ? 1.15 : 1.45;
      keyLight.intensity = dark ? 1.35 : 1.75;
      rimNeonLight.intensity = dark ? 2.4 : 0.6;
      neonTrimMat.color.setHex(dark ? 0x38bdf8 : 0xf59e0b);
    };

    sceneSyncRef.current = { syncTheme };

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const cw = Math.max(container.clientWidth || 800, 320);
      const ch = Math.max(container.clientHeight || 500, 320);
      renderer.setSize(cw, ch);
      applyResponsiveCamera(cw, ch);
    });
    ro.observe(container);

    // ── Main 60FPS Simulation & Render Loop ──
    let animId = 0;
    let lastNow = performance.now();
    let prevTheme = isDarkRef.current;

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

      if (sim) {
        const activeCount = sim.hoops.length;
        const isActivePlay = (sim.gameState === 'playing' || sim.gameState === 'buzzer_wait') && !sim.isPreloading;

        if (isActivePlay) {
          sim.elapsedSec += dt;
          updateHoopsMotion(sim.hoops, sim.elapsedSec, sim.timeLeft, sim.variant, dt);
        }

        // Update charging oscillation power
        if (sim.isCharging && sim.gameState === 'playing' && !sim.isPreloading) {
          sim.chargeElapsed += dt;
          sim.power = computePowerFromCharge(sim.chargeElapsed, sim.variant, sim.timeLeft <= 15);
        }

        // Update reload / follow-through timers
        if (sim.followThroughTimer > 0) {
          sim.followThroughTimer = Math.max(0, sim.followThroughTimer - dt);
        }
        if (sim.reloadTimer > 0) {
          sim.reloadTimer = Math.max(0, sim.reloadTimer - dt);
        }

        // Compute aim preview
        const preview = computeAimPreview({
          handX: sim.handX,
          power: sim.power,
          hoops: sim.hoops,
        });
        sim.lastReticleStatus = preview.reticle.status;
        sim.lastTargetHoopIndex = preview.reticle.targetHoopIndex;

        // Push 60fps HUD updates directly via DOM refs without React re-renders
        if (hudRefs?.current) {
          const { fillEl, needleEl, swishZoneEl, friendlyZoneEl, statusBadgeEl } = hudRefs.current;
          const pct = Math.round(sim.power * 1000) / 10;
          if (fillEl) fillEl.style.height = `${pct}%`;
          if (needleEl) needleEl.style.bottom = `calc(${pct}% - 4px)`;
          if (swishZoneEl) {
            const center = preview.sweetBand.center * 100;
            const half = Math.max(3, preview.sweetBand.swishHalfWidth * 100);
            swishZoneEl.style.bottom = `${Math.max(0, center - half)}%`;
            swishZoneEl.style.height = `${Math.min(100, half * 2)}%`;
          }
          if (friendlyZoneEl) {
            const center = preview.sweetBand.center * 100;
            const half = Math.max(6, preview.sweetBand.friendlyHalfWidth * 100);
            friendlyZoneEl.style.bottom = `${Math.max(0, center - half)}%`;
            friendlyZoneEl.style.height = `${Math.min(100, half * 2)}%`;
          }
          if (statusBadgeEl) {
            statusBadgeEl.dataset.status = preview.reticle.status;
          }
        }

        // Fever neon trim pulse
        if (sim.timeLeft <= 15 && sim.gameState === 'playing') {
          const pulseHue = (now * 0.0012) % 1;
          neonTrimMat.color.setHSL(pulseHue, 0.95, 0.58);
          rimNeonLight.color.setHSL(pulseHue, 0.95, 0.55);
          rimNeonLight.intensity = 2.8 + Math.sin(now * 0.012) * 0.8;
        } else {
          rimNeonLight.color.setHex(0x38bdf8);
        }

        // Step flying balls
        for (let bIdx = sim.balls.length - 1; bIdx >= 0; bIdx -= 1) {
          const b = sim.balls[bIdx];
          const events = stepShotBall(b, sim.hoops, dt);
          for (const ev of events) {
            if (ev.type === 'scored') {
              const hoop = sim.hoops[ev.hoopIndex];
              if (hoop) {
                spawnBurst(hoop.x, hoop.y + 0.1, hoop.z, ev.isSwish ? 0xfde047 : 0x34d399, ev.isSwish ? 18 : 11);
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

        // Update 3D Hoops & Backboards
        const opts = q?.options || [];
        for (let i = 0; i < 4; i += 1) {
          const ho = hoopObjects[i];
          const hData = sim.hoops[i];
          if (!hData || i >= activeCount) {
            ho.group.visible = false;
            continue;
          }
          ho.group.visible = true;
          ho.group.position.set(hData.x, hData.y, hData.z);
          ho.group.scale.setScalar((hData.scale || 1) * ((hData.rimRadius || 0.48) / 0.48));

          const optLabel = opts[i]?.label || '';
          const isTargeted =
            preview.reticle.targetHoopIndex === i &&
            preview.reticle.status !== 'miss' &&
            sim.gameState === 'playing';
          const sig = `${optLabel}|${dark}|${hData.flashState || ''}|${isTargeted}`;
          if (ho.lastSignature !== sig) {
            ho.lastSignature = sig;
            drawBackboardLabelCanvas(ho.boardCanvas, optLabel, {
              isDark: dark,
              flashState: hData.flashState,
              isTargeted,
            });
            ho.boardTex.needsUpdate = true;
          }

          // Animate deformable net vertices
          const posAttr = ho.netGeo.attributes.position;
          const baseArr = ho.baseNetPos;
          const swayX = hData.netSwayX || 0;
          const swayZ = hData.netSwayZ || 0;
          const pop = hData.netPop || 0;

          for (let v = 0; v < posAttr.count; v += 1) {
            const bx = baseArr[v * 3];
            const by = baseArr[v * 3 + 1];
            const bz = baseArr[v * 3 + 2];
            // Top of cylinder is at +0.31, bottom is at -0.31
            const depthRatio = Math.max(0, Math.min(1, (0.31 - by) / 0.62));
            const flare = 1 + pop * Math.sin(depthRatio * Math.PI) * 0.42;
            const nx = bx * flare + swayX * depthRatio * 0.55;
            const ny = by + pop * 0.08 * depthRatio;
            const nz = bz * flare + swayZ * depthRatio * 0.55;
            posAttr.setXYZ(v, nx, ny, nz);
          }
          posAttr.needsUpdate = true;
        }

        // Update First-Person Holding Hands
        const isFollow = sim.followThroughTimer > 0;
        const isReloading = sim.reloadTimer > 0 && !isFollow;
        const chargeDip = sim.isCharging ? Math.sin(sim.power * Math.PI) * 0.08 : 0;
        const followPush = isFollow ? (sim.followThroughTimer / 0.16) : 0;
        const reloadDip = isReloading ? Math.sin((sim.reloadTimer / 0.22) * Math.PI) * 0.42 : 0;

        handsGroup.position.set(
          sim.handX,
          HAND_Y - chargeDip - reloadDip + followPush * 0.24,
          HAND_Z + (sim.isCharging ? 0.14 : 0) - followPush * 0.35
        );
        handsGroup.rotation.x = followPush * 0.45 - (sim.isCharging ? 0.12 : 0);

        const showHeldBall = sim.reloadTimer <= 0.12 && !isFollow && sim.gameState === 'playing';
        heldBallMesh.visible = showHeldBall;
        const isMoney = sim.timeLeft <= 15;
        const isFire = sim.combo >= 3;
        heldBallMat.map = isMoney ? ballTexMoney : ballTexNormal;
        heldBallMat.emissive.setHex(isMoney ? 0xf59e0b : (isFire ? 0xea580c : 0x000000));
        heldBallMat.emissiveIntensity = isMoney ? 0.35 : (isFire ? 0.28 : 0);
        heldAuraMat.opacity = isMoney || isFire ? 0.28 + Math.sin(now * 0.015) * 0.1 : 0;
        heldAuraMat.color.setHex(isMoney ? 0xfde047 : 0xf97316);

        // Spare rack balls gently bob
        spareBalls.forEach((sb, idx) => {
          sb.rotation.z = Math.sin(now * 0.002 + idx) * 0.15;
        });

        // Update 3D Aiming Arc & Breathing Reticle
        const showAim = sim.gameState === 'playing' && !sim.isPreloading;
        arcGroup.visible = showAim;
        reticleGroup.visible = showAim;

        if (showAim) {
          const statusCol =
            preview.reticle.status === 'swish'
              ? 0x10b981
              : preview.reticle.status === 'friendly'
              ? 0xa3e635
              : 0xff3b5c;

          arcBeads.forEach((bObj, idx) => {
            const pt = preview.arcPoints[idx];
            if (!pt) {
              bObj.mesh.visible = false;
              return;
            }
            bObj.mesh.visible = true;
            bObj.mesh.position.set(pt.x, pt.y, pt.z);
            bObj.mat.color.setHex(statusCol);
            const alphaScale = sim.isCharging ? 0.92 : 0.45;
            bObj.mat.opacity = alphaScale * (0.35 + (idx / arcBeads.length) * 0.65);
          });

          const pulse = 1 + Math.sin(now * 0.0095) * (preview.reticle.status === 'swish' ? 0.22 : 0.14);
          reticleGroup.position.set(preview.reticle.x, preview.reticle.y + 0.02, preview.reticle.z);
          reticleGroup.scale.setScalar(pulse * (preview.reticle.status === 'swish' ? 1.18 : 1.0));
          reticleRingMat.color.setHex(statusCol);
          reticleCoreMat.color.setHex(statusCol);
        }

        // Update Flying Balls Pool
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
        p.vy -= 9.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const ratio = p.life / p.maxLife;
        p.mat.opacity = ratio;
        p.mesh.scale.setScalar(0.5 + ratio * 0.8);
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
  }, [simRef, hudRefs, onWebglFallback]);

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
