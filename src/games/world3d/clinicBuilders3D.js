import * as THREE from 'three';
import { createStylizedCharacter } from './townBuilders3D';
import { createPaperDollAvatar } from './avatarBuilder3D';

/**
 * Procedural 3D Owl Health Clinic Interior Builder (貓頭鷹診所 3D).
 * Clean medical space with single-sided walls, reception & pharmacy counter,
 * Dr. Owl NPC, examination bed with curtain, Snellen eye chart, health scale,
 * medicine cabinet, warm water dispenser, and 3 sittable waiting chairs.
 */

function createClinicSignTexture(titleEn, titleZh, bgHex = '#0c4a6e', borderHex = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(titleEn, 256, 68);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(titleZh, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEyeChartTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  const rows = [
    { text: 'E', size: 68, y: 82 },
    { text: 'F  P', size: 46, y: 146 },
    { text: 'T  O  Z', size: 34, y: 202 },
    { text: 'L  P  E  D', size: 26, y: 252 },
    { text: 'P  E  C  F  D', size: 20, y: 296 },
    { text: 'E  D  F  C  Z  P', size: 16, y: 336 }
  ];
  rows.forEach((r) => {
    ctx.font = `bold ${r.size}px monospace`;
    ctx.fillText(r.text, 128, r.y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildClinicInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];
  const seats = [];
  const customers = [];

  const { width: rw, depth: rd, height: rh } = manifest.roomSize;
  const halfW = rw / 2;
  const halfD = rd / 2;

  // Bright hygienic clinic ceiling lights (always bright indoors)
  const indoorFill = new THREE.AmbientLight(0xf0f9ff, isDark ? 0.72 : 0.45);
  const lightA = new THREE.PointLight(0xe0f7ff, isDark ? 2.4 : 1.35, 26, 1.0);
  lightA.position.set(-3.2, rh - 0.55, -1.5);
  const lightB = new THREE.PointLight(0xe0f7ff, isDark ? 2.3 : 1.3, 26, 1.0);
  lightB.position.set(3.4, rh - 0.55, 1.5);
  group.add(indoorFill, lightA, lightB);

  // 1. Clean Pale-Mint / Sky Clinic Floor
  const floorGeo = new THREE.PlaneGeometry(rw, rd);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
  );
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  group.add(floor);
  groundTargets.push(floor);

  // Soft cyan floor accent mat in waiting & exam zones
  const addMat = (x, z, w, d, color) => {
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    );
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(x, 0.015, z);
    mat.receiveShadow = true;
    group.add(mat);
    groundTargets.push(mat);
  };
  addMat(-4.4, 3.2, 4.8, 2.6, 0xbae6fd);
  addMat(4.4, -3.8, 4.6, 4.2, 0xccfbf1);

  // 2. Single-sided Perimeter Walls
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8, side: THREE.FrontSide });
  const dadoMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.72, side: THREE.FrontSide });
  const addWall = (w, h, pos, rotY) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    wall.position.set(pos[0], h / 2, pos[2]);
    wall.rotation.y = rotY;
    group.add(wall);

    const dado = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.05), dadoMat);
    dado.position.set(pos[0] + Math.sin(rotY) * 0.015, 0.525, pos[2] + Math.cos(rotY) * 0.015);
    dado.rotation.y = rotY;
    group.add(dado);
  };
  addWall(rw, rh, [0, 0, -halfD], 0);
  addWall(rw, rh, [0, 0, halfD], Math.PI);
  addWall(rd, rh, [-halfW, 0, 0], Math.PI / 2);
  addWall(rd, rh, [halfW, 0, 0], -Math.PI / 2);

  // Windows on East wall
  const paneMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0xbae6fd,
    emissive: isDark ? 0x0f172a : 0x38bdf8,
    emissiveIntensity: isDark ? 0.22 : 0.35,
    roughness: 0.25
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  [ -1.5, 2.2 ].forEach((wz) => {
    const wg = new THREE.Group();
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.1), frameMat));
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.12), paneMat));
    wg.position.set(halfW - 0.04, 2.45, wz);
    wg.rotation.y = -Math.PI / 2;
    group.add(wg);
  });

  // Clinic Banner Sign on North Wall
  const clinicSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.25),
    new THREE.MeshBasicMaterial({ map: createClinicSignTexture('OWL HEALTH CLINIC', '貓頭鷹健康診所') })
  );
  clinicSign.position.set(-1.5, 3.65, -halfD + 0.04);
  group.add(clinicSign);

  // Medical Cross Emblem on North Wall
  const crossMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.25 });
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.08), crossMat);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.08), crossMat);
  crossH.position.set(-4.4, 3.55, -halfD + 0.05);
  crossV.position.set(-4.4, 3.55, -halfD + 0.05);
  group.add(crossH, crossV);

  // 3. Exit Door Threshold & Pillars (South Center — keeps 3rd-person camera view clear)
  const ex = manifest.exitDoor;
  const doorGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 });
  [-1.15, 1.15].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), postMat);
    post.position.set(px, 1.3, 0);
    doorGroup.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 0.2), postMat);
  doorHeader.position.set(0, 2.7, 0);
  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.25),
    new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(0, 0.025, -0.45);
  exitMat.userData = { actionType: 'exit_indoor' };
  interactiveMeshes.push(exitMat);
  doorGroup.add(doorHeader, exitMat);
  doorGroup.position.set(ex.position[0], 0, ex.position[1] + 0.35);
  group.add(doorGroup);

  // 4. Reception & Pharmacy Counter + Dr. Owl NPC (North-West)
  const counterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 });
  const frontCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.85), counterMat);
  frontCounter.position.set(-4.4, 0.525, -3.25);
  frontCounter.castShadow = true;
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.1, 0.95), counterTopMat);
  frontTop.position.set(-4.4, 1.08, -3.25);
  const sideCounter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 2.2), counterMat);
  sideCounter.position.set(-2.3, 0.525, -4.7);
  group.add(frontCounter, frontTop, sideCounter);
  boxColliders.push(
    { minX: -6.2, maxX: -2.6, minZ: -3.75, maxZ: -2.75 },
    { minX: -2.8, maxX: -1.8, minZ: -5.85, maxZ: -3.55 }
  );

  // Monitor on reception desk
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.4, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.35 })
  );
  monitor.position.set(-3.6, 1.38, -3.25);
  group.add(monitor);

  const npcCfg = manifest.counterNpc;
  const principalGroup = new THREE.Group();
  principalGroup.position.set(npcCfg.startPosition[0], 0, npcCfg.startPosition[1]);

  const pRingGeo = new THREE.RingGeometry(npcCfg.triggerRadius - 0.22, npcCfg.triggerRadius, 32);
  pRingGeo.rotateX(-Math.PI / 2);
  const pRing = new THREE.Mesh(
    pRingGeo,
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  pRing.position.y = 0.06;
  principalGroup.add(pRing);

  const drOwlMesh = createStylizedCharacter({
    bodyColor: npcCfg.bodyColor,
    headColor: npcCfg.headColor,
    accentColor: npcCfg.accentColor,
    hasHat: true,
    locationId: npcCfg.locationId
  });
  drOwlMesh.traverse((o) => {
    if (o.isMesh) {
      o.userData = { locationId: npcCfg.locationId };
      interactiveMeshes.push(o);
    }
  });
  principalGroup.add(drOwlMesh);
  group.add(principalGroup);

  // 5. Medicine & Health Supply Cabinet (North Center)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.6), cabMat);
  cab.position.set(0.6, 1.1, -6.3);
  group.add(cab);
  const bottleColors = [0x38bdf8, 0x34d399, 0xf472b6, 0xfbbf24, 0xa78bfa];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: bottleColors[(row + col) % bottleColors.length], roughness: 0.4 })
      );
      jar.position.set(-0.4 + col * 0.5, 0.85 + row * 0.65, -6.05);
      group.add(jar);
    }
  }
  boxColliders.push({ minX: -0.9, maxX: 2.1, minZ: -6.7, maxZ: -5.9 });

  // 6. Examination Bed & Medical Cart (North-East)
  const bedFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.55, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 })
  );
  bedFrame.position.set(4.5, 0.275, -4.1);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.22, 1.08),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.75 })
  );
  mattress.position.set(4.5, 0.65, -4.1);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.14, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
  );
  pillow.position.set(5.25, 0.8, -4.1);
  group.add(bedFrame, mattress, pillow);
  boxColliders.push({ minX: 3.3, maxX: 5.7, minZ: -4.8, maxZ: -3.4 });

  // Privacy divider screen
  const screenDivider = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.9, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x99f6e4, roughness: 0.7 })
  );
  screenDivider.position.set(2.6, 0.95, -4.4);
  group.add(screenDivider);
  boxColliders.push({ minX: 2.45, maxX: 2.75, minZ: -5.6, maxZ: -3.2 });

  // 7. Snellen Eye Chart & Health Scale (West Wall)
  const eyeChart = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.45),
    new THREE.MeshBasicMaterial({ map: createEyeChartTexture() })
  );
  eyeChart.position.set(-halfW + 0.04, 1.95, -1.6);
  eyeChart.rotation.y = Math.PI / 2;
  group.add(eyeChart);

  const scaleBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.12, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
  );
  scaleBase.position.set(-6.4, 0.06, 0.8);
  const scalePole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.35 })
  );
  scalePole.position.set(-6.68, 0.78, 0.8);
  group.add(scaleBase, scalePole);
  boxColliders.push({ minX: -6.9, maxX: -5.95, minZ: 0.35, maxZ: 1.25 });

  // 8. Warm Water Dispenser (South-West)
  const wdBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 1.15, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  wdBody.position.set(-6.4, 0.575, 3.6);
  const wdJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, roughness: 0.2 })
  );
  wdJug.position.set(-6.4, 1.4, 3.6);
  group.add(wdBody, wdJug);
  boxColliders.push({ minX: -6.85, maxX: -5.95, minZ: 3.15, maxZ: 4.05 });

  // 9. Sittable Waiting Chairs (South-West)
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.4 });
  (manifest.seats || []).forEach((s) => {
    const cg = new THREE.Group();
    const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.64), chairMat);
    seatMesh.position.y = s.seatHeight;
    const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.55, 0.1), chairMat);
    backMesh.position.set(0, s.seatHeight + 0.3, -0.27);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, s.seatHeight, 8), legMat);
    legMesh.position.y = s.seatHeight / 2;
    cg.add(seatMesh, backMesh, legMesh);
    cg.position.set(s.position[0], 0, s.position[1]);
    cg.rotation.y = s.yaw;
    cg.traverse((o) => {
      if (o.isMesh) {
        o.userData = { seatId: s.id, actionType: 'seat' };
        interactiveMeshes.push(o);
      }
    });
    group.add(cg);
    seats.push(s);
  });

  // 10. Interactive Prop Hotspots
  const propById = new Map((manifest.interactiveProps || []).map((p) => [p.id, p]));
  const addPropHotspot = (id, size, pos) => {
    const propData = propById.get(id);
    if (!propData) return;
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(pos[0], pos[1], pos[2]);
    hit.userData = { actionType: 'home_prop', propData };
    group.add(hit);
    interactiveMeshes.push(hit);
  };
  addPropHotspot('clinic_eye_chart', [0.5, 1.5, 1.1], [-6.6, 1.8, -1.6]);
  addPropHotspot('clinic_health_scale', [0.9, 1.6, 0.9], [-6.4, 0.9, 0.8]);
  addPropHotspot('clinic_exam_bed', [2.4, 1.1, 1.3], [4.5, 0.6, -4.1]);
  addPropHotspot('clinic_medicine_shelf', [2.8, 2.2, 0.8], [0.6, 1.1, -6.2]);
  addPropHotspot('clinic_water_dispenser', [0.85, 1.7, 0.85], [-6.4, 0.9, 3.6]);

  // 11. Non-blocking Ambient Patient
  (manifest.customers || []).forEach((cust, idx) => {
    const custGroup = new THREE.Group();
    custGroup.position.set(cust.position[0], 0, cust.position[1]);
    custGroup.rotation.y = cust.yaw || 0;
    const avatar = createPaperDollAvatar(cust.outfit, { castShadow: false, useShadowDisc: true });
    custGroup.add(avatar);
    group.add(custGroup);
    customers.push({
      group: custGroup,
      baseY: 0,
      baseYaw: cust.yaw || 0,
      phase: idx * 2.1
    });
  });

  return {
    group,
    groundTargets,
    boxColliders,
    interactiveMeshes,
    seats,
    customers,
    principal: {
      cfg: npcCfg,
      group: principalGroup,
      mesh: drOwlMesh,
      ring: pRing,
      stationary: true
    },
    visitingTeacher: null,
    blackboards: []
  };
}
