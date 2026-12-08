import * as THREE from 'three';
import { createStylizedCharacter } from './townBuilders3D';
import { createPaperDollAvatar } from './avatarBuilder3D';
import {
  getRukaiSlateWallTexture,
  getRukaiDiamondTrimTexture,
  getRukaiFlagstoneTexture
} from './slateTextures3D';

/**
 * Procedural 3D Hundred-Pace Gathering Hall Interior Builder (百步蛇集會所 3D).
 * Dignified 20m x 20m x 6.8m Rukai slate council hall featuring:
 * - Natural polygonal slate walls & flagstone floor with hundred-pace viper diamond trim
 * - 6 symmetrical carved slate pillars with flickering amber ceremonial torches
 * - Two-stepped circular stone dais with eternal Sacred Hearth Fire
 * - 8 semicircular council seats, North Honor Wall, Sacred Pottery Urns,
 *   Warrior Honor Display, Seven-Color Glass Beads wall, and Stylist Lily NPC.
 */

function createPlazaEmblemTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Deep obsidian-slate backdrop
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Gold & crimson ceremonial double border
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);

  // Hundred-pace viper diamond chain across top & bottom
  const drawDiamondRow = (y) => {
    for (let x = 44; x <= canvas.width - 44; x += 28) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawDiamondRow(44);
  drawDiamondRow(canvas.height - 44);

  // Center Sacred White Lily & Sunburst Motif
  ctx.save();
  ctx.translate(320, 140);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, -26, 11, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('HUNDRED-PACE GATHERING HALL', 320, 232);
  ctx.fillStyle = '#f472b6';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('霧臺魯凱族百步蛇文化集會所', 320, 266);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPlazaInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];
  const seats = [];
  const customers = [];
  const torchFlames = [];

  const { width: rw, depth: rd, height: rh } = manifest.roomSize;
  const halfW = rw / 2;
  const halfD = rd / 2;

  // Ceremonial warm fill + overhead temple lights
  const hallAmbient = new THREE.AmbientLight(0xfef3c7, isDark ? 0.65 : 0.45);
  const centerLight = new THREE.PointLight(0xfbbf24, isDark ? 2.6 : 1.5, 30, 1.0);
  centerLight.position.set(0, rh - 1.1, -1.5);
  const northLight = new THREE.PointLight(0xffe4b5, isDark ? 2.2 : 1.35, 24, 1.0);
  northLight.position.set(0, rh - 1.3, -6.5);
  const southLight = new THREE.PointLight(0xffe4b5, isDark ? 2.0 : 1.25, 24, 1.0);
  southLight.position.set(0, rh - 1.3, 5.5);
  group.add(hallAmbient, centerLight, northLight, southLight);

  // 1. Flagstone Ceremonial Floor + Woven Crimson Carpet Runner
  const flagstoneTex = getRukaiFlagstoneTexture();
  const floorGeo = new THREE.PlaneGeometry(rw, rd);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({ map: flagstoneTex, roughness: 0.84 })
  );
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  group.add(floor);
  groundTargets.push(floor);

  const carpetRunner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.88 })
  );
  carpetRunner.rotation.x = -Math.PI / 2;
  carpetRunner.position.set(0, 0.015, 5.6);
  group.add(carpetRunner);
  groundTargets.push(carpetRunner);

  // 2. Single-sided High Rukai Slate Walls + Hundred-Pace Viper Diamond Trim Band
  const slateTex = getRukaiSlateWallTexture('plaza');
  const diamondTex = getRukaiDiamondTrimTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.85, side: THREE.FrontSide });
  const trimMat = new THREE.MeshStandardMaterial({ map: diamondTex, roughness: 0.65, side: THREE.FrontSide });
  const addWall = (w, h, pos, rotY) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    wall.position.set(pos[0], h / 2, pos[2]);
    wall.rotation.y = rotY;
    group.add(wall);

    const trim = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.65), trimMat);
    trim.position.set(pos[0] + Math.sin(rotY) * 0.02, 2.2, pos[2] + Math.cos(rotY) * 0.02);
    trim.rotation.y = rotY;
    group.add(trim);
  };
  addWall(rw, rh, [0, 0, -halfD], 0);
  addWall(rw, rh, [0, 0, halfD], Math.PI);
  addWall(rd, rh, [-halfW, 0, 0], Math.PI / 2);
  addWall(rd, rh, [halfW, 0, 0], -Math.PI / 2);

  // Overhead Timber Ceiling Beams
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
  [-6, -2, 2, 6].forEach((bz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.35, 0.42), beamMat);
    beam.position.set(0, rh - 0.35, bz);
    group.add(beam);
  });

  // 3. Six Symmetrical Carved Slate Pillars with Ceremonial Torches
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const torchMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  [-7.2, 7.2].forEach((px) => {
    [-5.5, 0, 5.5].forEach((pz, idx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.1), pillarMat);
      base.position.set(px, 0.275, pz);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.78, rh - 0.8, 0.78), pillarMat);
      shaft.position.set(px, (rh - 0.8) / 2 + 0.4, pz);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.84), trimMat);
      band.position.set(px, 2.2, pz);

      const torchHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.45, 8), torchMat);
      const inwardX = px < 0 ? px + 0.48 : px - 0.48;
      torchHolder.position.set(inwardX, 2.85, pz);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 8), flameMat);
      flame.position.set(inwardX, 3.22, pz);
      torchFlames.push({ mesh: flame, baseY: 3.22, phase: idx * 1.4 + (px > 0 ? 0.7 : 0) });

      group.add(base, shaft, band, torchHolder, flame);
      boxColliders.push({ minX: px - 0.6, maxX: px + 0.6, minZ: pz - 0.6, maxZ: pz + 0.6 });
    });
  });

  // 4. South Exit Archway (open & camera-clear)
  const ex = manifest.exitDoor;
  const doorGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.6 });
  [-1.35, 1.35].forEach((dx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), postMat);
    post.position.set(dx, 1.5, 0);
    doorGroup.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.32, 0.26), postMat);
  doorHeader.position.set(0, 3.1, 0);
  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.3),
    new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.86, side: THREE.DoubleSide })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(0, 0.025, -0.45);
  exitMat.userData = { actionType: 'exit_indoor' };
  interactiveMeshes.push(exitMat);
  doorGroup.add(doorHeader, exitMat);
  doorGroup.position.set(ex.position[0], 0, ex.position[1] + 0.3);
  group.add(doorGroup);

  // 5. Central Stepped Stone Dais & Eternal Sacred Hearth Fire ([0, -1.5])
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.18, 24), pillarMat);
  dais1.position.set(0, 0.09, -1.5);
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.18, 24), pillarMat);
  dais2.position.set(0, 0.27, -1.5);
  const fireBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.55, 0.52, 16),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 })
  );
  fireBowl.position.set(0, 0.62, -1.5);
  const hearthGlow = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.95, 10),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  hearthGlow.position.set(0, 1.25, -1.5);
  const hearthInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.62, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  hearthInner.position.set(0, 1.15, -1.5);
  torchFlames.push(
    { mesh: hearthGlow, baseY: 1.25, phase: 0.2, scaleAmp: 0.15 },
    { mesh: hearthInner, baseY: 1.15, phase: 1.1, scaleAmp: 0.2 }
  );
  const hearthLight = new THREE.PointLight(0xf97316, isDark ? 2.4 : 1.1, 14, 1.2);
  hearthLight.position.set(0, 1.6, -1.5);
  group.add(dais1, dais2, fireBowl, hearthGlow, hearthInner, hearthLight);
  boxColliders.push({ minX: -1.3, maxX: 1.3, minZ: -2.8, maxZ: -0.2 });

  // 6. Eight Semicircular Council Seats
  const seatWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  (manifest.seats || []).forEach((s) => {
    const sg = new THREE.Group();
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.55), seatWoodMat);
    benchTop.position.y = s.seatHeight;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, s.seatHeight, 0.48), pillarMat);
    legL.position.set(-0.34, s.seatHeight / 2, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, s.seatHeight, 0.48), pillarMat);
    legR.position.set(0.34, s.seatHeight / 2, 0);
    sg.add(benchTop, legL, legR);
    sg.position.set(s.position[0], 0, s.position[1]);
    sg.rotation.y = s.yaw;
    sg.traverse((o) => {
      if (o.isMesh) {
        o.userData = { seatId: s.id, actionType: 'seat' };
        interactiveMeshes.push(o);
      }
    });
    group.add(sg);
    seats.push(s);
  });

  // 7. North Honor Wall: Viper & White Lily Banner + Sacred Pottery Urns
  const emblemBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.8),
    new THREE.MeshBasicMaterial({ map: createPlazaEmblemTexture() })
  );
  emblemBoard.position.set(0, 4.1, -halfD + 0.06);
  group.add(emblemBoard);

  // Sacred Pottery Urns on carved pedestals
  const urnMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.55 });
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  [2.8, -2.8].forEach((ux) => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.9), pedMat);
    ped.position.set(ux, 0.375, -8.8);
    const urnBody = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), urnMat);
    urnBody.scale.set(1, 1.25, 1);
    urnBody.position.set(ux, 1.18, -8.8);
    const urnNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 12), urnMat);
    urnNeck.position.set(ux, 1.65, -8.8);
    group.add(ped, urnBody, urnNeck);
    boxColliders.push({ minX: ux - 0.55, maxX: ux + 0.55, minZ: -9.35, maxZ: -8.25 });
  });

  // 8. North-West Stylist Lily Boutique Counter + NPC ([-5.6, -5.2])
  const counterBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.05, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.65 })
  );
  counterBase.position.set(-5.6, 0.525, -4.1);
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.1, 1.0),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 })
  );
  counterTop.position.set(-5.6, 1.08, -4.1);
  group.add(counterBase, counterTop);
  boxColliders.push({ minX: -7.4, maxX: -3.8, minZ: -4.65, maxZ: -3.55 });

  const npcCfg = manifest.counterNpc;
  const principalGroup = new THREE.Group();
  principalGroup.position.set(npcCfg.startPosition[0], 0, npcCfg.startPosition[1]);

  const pRingGeo = new THREE.RingGeometry(npcCfg.triggerRadius - 0.22, npcCfg.triggerRadius, 32);
  pRingGeo.rotateX(-Math.PI / 2);
  const pRing = new THREE.Mesh(
    pRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  pRing.position.y = 0.06;
  principalGroup.add(pRing);

  const lilyMesh = createStylizedCharacter({
    bodyColor: npcCfg.bodyColor,
    headColor: npcCfg.headColor,
    accentColor: npcCfg.accentColor,
    hasHat: false,
    locationId: npcCfg.locationId
  });
  lilyMesh.traverse((o) => {
    if (o.isMesh) {
      o.userData = { locationId: npcCfg.locationId };
      interactiveMeshes.push(o);
    }
  });
  principalGroup.add(lilyMesh);
  group.add(principalGroup);

  // 9. East Warrior Display & West Glass Beads Wall
  const eastRack = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 2.0, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 })
  );
  eastRack.position.set(8.6, 1.0, -1.5);
  const knifeBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.9, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.25 })
  );
  knifeBlade.position.set(8.15, 1.4, -1.5);
  group.add(eastRack, knifeBlade);
  boxColliders.push({ minX: 8.0, maxX: 9.2, minZ: -3.0, maxZ: 0.0 });

  const beadColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x10b981, 0xc084fc];
  for (let i = 0; i < 5; i++) {
    const beadStr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: beadColors[i], emissive: beadColors[i], emissiveIntensity: 0.25 })
    );
    beadStr.position.set(-9.5, 2.0, 0.3 + i * 0.6);
    group.add(beadStr);
  }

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
  addPropHotspot('plaza_sacred_hearth', [2.8, 2.2, 2.8], [0, 1.1, -1.5]);
  addPropHotspot('plaza_lily_emblem', [5.6, 2.8, 1.2], [0, 3.6, -9.2]);
  addPropHotspot('plaza_pottery_urn', [1.4, 2.0, 1.4], [2.8, 1.0, -8.8]);
  addPropHotspot('plaza_warrior_rack', [1.6, 2.2, 3.0], [8.2, 1.1, -1.5]);
  addPropHotspot('plaza_glass_beads', [1.4, 2.4, 3.2], [-9.1, 1.5, 1.5]);

  // 11. Non-blocking Cultural Visitors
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
      phase: idx * 2.0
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
      mesh: lilyMesh,
      ring: pRing,
      stationary: true
    },
    visitingTeacher: null,
    blackboards: [],
    updateAnimation(tSec) {
      torchFlames.forEach((f) => {
        const amp = f.scaleAmp || 0.12;
        const s = 1 + Math.sin(tSec * 9.5 + f.phase) * amp;
        f.mesh.scale.set(1, s, 1);
        f.mesh.position.y = f.baseY + Math.sin(tSec * 7.2 + f.phase) * 0.03;
      });
    }
  };
}
