import * as THREE from 'three';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';

function createRedCarpetTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, 0, size, size);

  // Subtle woven diamond pattern
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= size; y += 32) {
    for (let x = 0; x <= size; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 16, y);
      ctx.lineTo(x + 32, y + 16);
      ctx.lineTo(x + 16, y + 32);
      ctx.lineTo(x, y + 16);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 11);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCinemaSignTexture(title, subtitle, bg = '#7f1d1d', accent = '#fbbf24') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 58);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(subtitle, 256, 114);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScreenIdleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 988, 476);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🎬 山豬影城 WILD BOAR CINEMA', 512, 210);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('請入座紅絨座椅，立即開啟全黑大螢幕放映', 512, 295);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Take a seat to start the movie', 512, 355);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Handheld red-and-white striped popcorn bucket mesh.
 */
export function createPopcornBucketMesh() {
  const bucket = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const cornMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.7 });

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.28, 12), redMat);
  cup.position.y = 0.14;
  bucket.add(cup);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.114, 0.12, 12), whiteMat);
  stripe.position.y = 0.14;
  bucket.add(stripe);

  [
    [0, 0.3, 0, 0.08],
    [-0.07, 0.29, 0.05, 0.06],
    [0.07, 0.29, -0.04, 0.065],
    [0.04, 0.31, 0.06, 0.055],
    [-0.05, 0.31, -0.06, 0.06]
  ].forEach(([x, y, z, r]) => {
    const k = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cornMat);
    k.position.set(x, y, z);
    bucket.add(k);
  });

  return bucket;
}

/**
 * Builds the 3D Wild Boar Cinema Interior (20m x 22m).
 */
export function buildCinemaInterior(worldManifest, envRefs, isDark) {
  const group = new THREE.Group();
  const boxColliders = [];
  const groundTargets = [];
  const interactiveMeshes = [];
  const seats = worldManifest.seats || [];

  const { width: W, depth: D, height: H } = worldManifest.roomSize;
  const halfW = W / 2;
  const halfD = D / 2;

  // 1. Lighting: Bright luxurious Outer Lobby (z > 3.0) vs Dim Screening Hall (z < 3.0)
  const lobbyLightA = new THREE.PointLight(0xffe4b5, isDark ? 3.2 : 2.2, 20, 1.0);
  lobbyLightA.position.set(-3.5, H - 0.8, 7.0);
  const lobbyLightB = new THREE.PointLight(0xffe4b5, isDark ? 3.2 : 2.2, 20, 1.0);
  lobbyLightB.position.set(4.5, H - 0.8, 7.0);
  const hallDimLight = new THREE.PointLight(0x94a3b8, 0.65, 22, 1.2);
  hallDimLight.position.set(0, H - 1.0, -3.5);
  group.add(lobbyLightA, lobbyLightB, hallDimLight);
  if (envRefs?.lampLights) {
    envRefs.lampLights.push(lobbyLightA, lobbyLightB, hallDimLight);
  }

  // 2. Stepped Red Carpet Floors (Lobby & Row 3: y=0, Row 2: y=-0.45, Row 1 & Pit: y=-0.90)
  const carpetTex = createRedCarpetTexture();
  const carpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.82 });
  const riserMat = new THREE.MeshStandardMaterial({ color: 0x5c1111, roughness: 0.85 });
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.7 });

  const addWalkableTier = (zMin, zMax, yTop) => {
    const depth = zMax - zMin;
    const zCenter = (zMin + zMax) / 2;
    const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, depth), carpetMat);
    tierMesh.position.set(0, yTop - 0.1, zCenter);
    tierMesh.receiveShadow = true;
    tierMesh.name = 'walkable_ground';
    tierMesh.userData.isGround = true;
    group.add(tierMesh);
    groundTargets.push(tierMesh);

    const runnerStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.8, Math.max(0.5, depth - 0.1)), runnerMat);
    runnerStrip.rotation.x = -Math.PI / 2;
    runnerStrip.position.set(0, yTop + 0.01, zCenter);
    group.add(runnerStrip);
  };

  addWalkableTier(0.8, halfD, 0);          // Lobby + Row 3 (y = 0)
  addWalkableTier(-1.2, 0.8, -0.45);       // Row 2 (y = -0.45)
  addWalkableTier(-halfD, -1.2, -0.90);    // Row 1 + Front Screen Pit (y = -0.90)

  // Step risers & glowing gold stair nosing strips
  [
    { z: 0.8, yMid: -0.225, yTop: 0 },
    { z: -1.2, yMid: -0.675, yTop: -0.45 }
  ].forEach(({ z, yMid, yTop }) => {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(W, 0.45, 0.08), riserMat);
    riser.position.set(0, yMid, z);
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    nosing.position.set(0, yTop + 0.01, z);
    group.add(riser, nosing);
  });

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // 3. Outer Walls (extend down to y = -1.1 to cover lowered pit)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3f1d2b, roughness: 0.85 });
  const fullWallH = H + 1.1;
  const fullWallY = H / 2 - 0.55;

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(W, fullWallH, 0.3), wallMat);
  northWall.position.set(0, fullWallY, -halfD);
  group.add(northWall);

  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, fullWallH, D), wallMat);
  westWall.position.set(-halfW, fullWallY, 0);
  group.add(westWall);

  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, fullWallH, D), wallMat);
  eastWall.position.set(halfW, fullWallY, 0);
  group.add(eastWall);

  [
    [-6.0, 8.0],
    [6.0, 8.0]
  ].forEach(([sx, sw]) => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(sw, H, 0.3), wallMat);
    seg.position.set(sx, H / 2, halfD);
    group.add(seg);
  });
  const southHeader = new THREE.Mesh(new THREE.BoxGeometry(W, 1.4, 0.34), wallMat);
  southHeader.position.set(0, H - 0.7, halfD);
  group.add(southHeader);

  boxColliders.push(
    { minX: -halfW - 0.5, maxX: halfW + 0.5, minZ: -halfD - 0.5, maxZ: -halfD + 0.45 },
    { minX: -halfW - 0.5, maxX: -halfW + 0.35, minZ: -halfD, maxZ: halfD },
    { minX: halfW - 0.35, maxX: halfW + 0.5, minZ: -halfD, maxZ: halfD },
    { minX: -halfW - 0.5, maxX: halfW + 0.5, minZ: halfD - 0.25, maxZ: halfD + 1.0 }
  );

  // 4. Mid Partition Wall at z = 3.0 (Ticket Check Archway at center x = -1.7..+1.7)
  const gateZ = worldManifest.theaterGateZ ?? 3.0;
  [
    [-5.85, 8.3], // -10.0 to -1.7
    [5.85, 8.3]   // +1.7 to +10.0
  ].forEach(([px, pw]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(pw, H, 0.35), wallMat);
    wall.position.set(px, H / 2, gateZ);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.16, 0.4), goldMat);
    trim.position.set(px, 1.3, gateZ);
    group.add(wall, trim);
    boxColliders.push({ minX: px - pw / 2, maxX: px + pw / 2, minZ: gateZ - 0.28, maxZ: gateZ + 0.28 });
  });

  // Archway header above ticket gate
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 0.4), wallMat);
  gateBeam.position.set(0, 3.6, gateZ);
  const gateSignTex = createCinemaSignTexture('🎬 憑票入場', 'TICKET GATE', '#7f1d1d', '#fbbf24');
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.72), new THREE.MeshBasicMaterial({ map: gateSignTex }));
  gateSign.position.set(0, 3.6, gateZ + 0.22);
  group.add(gateBeam, gateSign);

  // 5. Outer Lobby: Luxurious Poster Lightboxes & Golden Stanchions
  [
    [-9.8, 6.2, '#b91c1c', '母親節微電影'],
    [-9.8, 8.6, '#1d4ed8', '萬聖節特映'],
    [9.8, 8.8, '#047857', '自然發音大冒險']
  ].forEach(([px, pz, bg, title]) => {
    const tex = createCinemaSignTexture(title, 'NOW SHOWING', bg, '#fde047');
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 1.3), goldMat);
    frame.position.set(px, 2.3, pz);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.5), new THREE.MeshBasicMaterial({ map: tex }));
    poster.position.set(px > 0 ? px - 0.08 : px + 0.08, 2.3, pz);
    poster.rotation.y = px > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(frame, poster);
  });

  // Golden lobby chandelier glow spheres
  [-3.5, 4.5].forEach((lx) => {
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    globe.position.set(lx, H - 0.6, 7.0);
    group.add(globe);
  });

  // 6. Ticket & Popcorn Counter ([5.5, 6.2]) + Boar Manager
  const tb = worldManifest.ticketBooth;
  if (tb) {
    const [tx, tz] = tb.position;
    const booth = new THREE.Group();
    booth.position.set(tx, 0, tz);

    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.1, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 })
    );
    desk.position.y = 0.55;
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.45), goldMat);
    top.position.y = 1.15;

    // Popcorn Machine on counter
    const popBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.85, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    popBox.position.set(-1.1, 1.62, 0.1);
    const popTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.66), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    popTop.position.set(-1.1, 2.1, 0.1);
    const popPile = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    popPile.scale.y = 0.7;
    popPile.position.set(-1.1, 1.32, 0.1);

    const signTex = createCinemaSignTexture('🍿 售票與爆米花', 'FREE TICKETS & POPCORN', '#991b1b', '#fde047');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 2.7, 0);

    booth.add(desk, top, popBox, popTop, popPile, sign);
    booth.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { actionType: 'cinema_ticket' };
        interactiveMeshes.push(obj);
      }
    });
    group.add(booth);
    boxColliders.push({ minX: tx - 1.85, maxX: tx + 1.85, minZ: tz - 0.8, maxZ: tz + 0.8 });
  }

  // Boar Manager behind Ticket Counter
  const pCfg = worldManifest.counterNpc;
  let principal = null;
  if (pCfg) {
    const pGroup = new THREE.Group();
    const npcMesh = new THREE.Group();
    const pBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.4, 1.15, 14),
      new THREE.MeshStandardMaterial({ color: pCfg.bodyColor, roughness: 0.65 })
    );
    pBody.position.y = 0.62;
    const pHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 14),
      new THREE.MeshStandardMaterial({ color: pCfg.headColor, roughness: 0.6 })
    );
    pHead.position.y = 1.46;
    const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
    tuskL.position.set(-0.14, 1.38, 0.24);
    tuskL.rotation.x = -0.5;
    const tuskR = tuskL.clone();
    tuskR.position.x = 0.14;
    npcMesh.add(pBody, pHead, tuskL, tuskR);
    npcMesh.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { actionType: 'cinema_ticket' };
        interactiveMeshes.push(obj);
      }
    });

    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(pCfg.triggerRadius - 0.14, pCfg.triggerRadius, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    pRing.rotation.x = -Math.PI / 2;
    pRing.position.y = 0.04;
    pGroup.add(npcMesh, pRing);
    pGroup.position.set(pCfg.startPosition[0], 0, pCfg.startPosition[1] - 1.1);
    group.add(pGroup);
    principal = { group: pGroup, mesh: npcMesh, ring: pRing, cfg: pCfg, stationary: true };
  }

  // 7. Screening Hall: 24 Red Velvet Seats on Downward Stepped Tiers
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const armrestMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  seats.forEach((s) => {
    const [sx, sz] = s.position;
    const floorY = (s.seatHeight ?? 0.45) - 0.45;
    const chair = new THREE.Group();
    chair.position.set(sx, floorY, sz);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.68), velvetMat);
    cushion.position.y = 0.36;
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.16), velvetMat);
    backrest.position.set(0, 0.72, 0.26);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.62), armrestMat);
    armL.position.set(-0.38, 0.48, 0);
    const armR = armL.clone();
    armR.position.x = 0.38;

    chair.add(cushion, backrest, armL, armR);
    chair.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { seatId: s.id, actionType: 'seat' };
        interactiveMeshes.push(obj);
      }
    });
    group.add(chair);
  });

  // 8. Giant Front Movie Screen (z = -10.5)
  const screenFrame = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 5.2, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 })
  );
  screenFrame.position.set(0, 2.65, -10.55);
  const screenTex = createScreenIdleTexture();
  const screenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(12.8, 4.6),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screenPlane.position.set(0, 2.65, -10.4);
  group.add(screenFrame, screenPlane);

  // Subtle wall sconces in screening hall
  [-9.7, 9.7].forEach((wx) => {
    [-6.0, -2.0, 1.5].forEach((wz) => {
      const sconce = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.38, 0.22),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      sconce.position.set(wx, 2.4, wz);
      group.add(sconce);
    });
  });

  // 9. Ambient Lobby Moviegoers (non-talkable)
  const customerNpcs = (worldManifest.customers || []).map((c, idx) => {
    const doll = createPaperDollAvatar(c.outfit, { castShadow: false, useShadowDisc: true });
    doll.position.set(c.position[0], 0, c.position[1]);
    doll.rotation.y = c.yaw || 0;
    group.add(doll);
    return { id: c.id, doll, phaseOffset: idx * 1.4 };
  });

  // 10. Exit Door Mat ([0, 10.45])
  const ex = worldManifest.exitDoor;
  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.3),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(ex.position[0], 0.025, ex.position[1]);
  exitMat.userData = { actionType: 'exit_indoor' };
  group.add(exitMat);
  interactiveMeshes.push(exitMat);

  if (envRefs?.scene) {
    envRefs.scene.background = new THREE.Color(0x090d16);
    envRefs.scene.fog = null;
  }

  return {
    group,
    boxColliders,
    groundTargets,
    interactiveMeshes,
    seats,
    exitMat,
    principal,
    visitingTeacher: null,
    customerNpcs,
    getGroundY: (_x, z) => (z >= 0.8 ? 0 : z >= -1.2 ? -0.45 : -0.90),
    updateAnimation: (tSec) => {
      customerNpcs.forEach((c) => {
        animatePaperDollLimbs(c.doll, { isMoving: false, walkPhase: (tSec + c.phaseOffset) * 0.9, isSeated: false });
      });
    }
  };
}
