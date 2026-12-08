import * as THREE from 'three';
import { createStylizedCharacter } from './townBuilders3D';
import { createPaperDollAvatar } from './avatarBuilder3D';

/**
 * Procedural 3D Flying Squirrel Park Builder (飛鼠公園 44m x 44m).
 * Open-air park scene with:
 * - Central Ecological Lake, Island Gazebo & Cross Wooden Bridges
 * - Circular Lakeside Wooden Boardwalk & Sittable Benches
 * - Kids' Playground (Slide, Animated Swing, Animated Seesaw)
 * - Elder Squirrel's Eco-Sport Kiosk
 * - Dawu Mountain Eco Observation Board, Seasonal Trees & Butterflies
 */

function createParkSignTexture(titleEn, titleZh, bgHex = '#115e59', borderHex = '#2dd4bf') {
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
  ctx.fillStyle = '#ccfbf1';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(titleEn, 256, 68);

  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(titleZh, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildParkInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];
  const seats = [];
  const customers = [];
  const butterflies = [];

  const { width: rw, depth: rd } = manifest.roomSize;

  // 1. Lush Meadow Ground (44m x 44m)
  const grassGeo = new THREE.PlaneGeometry(rw, rd);
  grassGeo.rotateX(-Math.PI / 2);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.92 });
  const grassFloor = new THREE.Mesh(grassGeo, grassMat);
  grassFloor.receiveShadow = true;
  grassFloor.name = 'walkable_ground';
  group.add(grassFloor);
  groundTargets.push(grassFloor);
  if (envRefs) {
    envRefs.groundMat = grassMat;
  }

  // Subtle perimeter timber fence posts (no camera blocking walls)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const halfW = rw / 2;
  const halfD = rd / 2;
  for (let i = -20; i <= 20; i += 4) {
    // North & South fence posts
    [-halfD + 0.3, halfD - 0.3].forEach((fz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), fenceMat);
      post.position.set(i, 0.475, fz);
      group.add(post);
    });
    // East & West fence posts (leave West gate open around z = 0)
    if (Math.abs(i) > 2.5) {
      const postW = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), fenceMat);
      postW.position.set(-halfW + 0.3, 0.475, i);
      group.add(postW);
    }
    const postE = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), fenceMat);
    postE.position.set(halfW - 0.3, 0.475, i);
    group.add(postE);
  }
  const railN = new THREE.Mesh(new THREE.BoxGeometry(rw - 1, 0.1, 0.1), railMat);
  railN.position.set(0, 0.72, -halfD + 0.3);
  const railS = new THREE.Mesh(new THREE.BoxGeometry(rw - 1, 0.1, 0.1), railMat);
  railS.position.set(0, 0.72, halfD - 0.3);
  const railE = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, rd - 1), railMat);
  railE.position.set(halfW - 0.3, 0.72, 0);
  group.add(railN, railS, railE);

  // 2. West Entrance Archway & Exit Door back to Wutai Town
  const ex = manifest.exitDoor;
  const archMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.65 });
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), archMat);
  pillarL.position.set(ex.position[0], 1.8, -2.1);
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), archMat);
  pillarR.position.set(ex.position[0], 1.8, 2.1);
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 4.8), archMat);
  archBeam.position.set(ex.position[0], 3.7, 0);
  const archSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.1),
    new THREE.MeshBasicMaterial({ map: createParkSignTexture('FLYING SQUIRREL PARK', '飛鼠生態公園'), side: THREE.DoubleSide })
  );
  archSign.position.set(ex.position[0] + 0.28, 3.7, 0);
  archSign.rotation.y = Math.PI / 2;

  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 3.4),
    new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.85 })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(ex.position[0] + 0.4, 0.025, 0);
  exitMat.userData = { actionType: 'exit_indoor' };
  interactiveMeshes.push(exitMat);
  group.add(pillarL, pillarR, archBeam, archSign, exitMat);

  // 3. Central Ecological Lake (radius 7.6m) + Circular Lakeside Boardwalk
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
  const boardwalkRing = new THREE.Mesh(new THREE.RingGeometry(7.6, 10.2, 48), boardwalkMat);
  boardwalkRing.rotation.x = -Math.PI / 2;
  boardwalkRing.position.y = 0.02;
  boardwalkRing.receiveShadow = true;
  group.add(boardwalkRing);
  groundTargets.push(boardwalkRing);

  // Park dirt/stone radial footpaths
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
  const westPath = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 3.2), pathMat);
  westPath.rotation.x = -Math.PI / 2;
  westPath.position.set(-14.8, 0.015, 0);
  const nwPath = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 12.0), pathMat);
  nwPath.rotation.x = -Math.PI / 2;
  nwPath.position.set(-13.0, 0.015, -5.8);
  const swPath = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 12.0), pathMat);
  swPath.rotation.x = -Math.PI / 2;
  swPath.position.set(-13.0, 0.015, 5.8);
  group.add(westPath, nwPath, swPath);
  groundTargets.push(westPath, nwPath, swPath);

  // Translucent shimmering Lake Surface
  const waterMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x0369a1 : 0x38bdf8,
    emissive: isDark ? 0x0c4a6e : 0x0284c7,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    metalness: 0.15
  });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(7.6, 48), waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = 0.03;
  group.add(lake);

  // Animated water ripple ring
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.45, 36), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.045;
  group.add(rippleRing);

  // Lily pads & blossoms on lake
  const padMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
  [
    [-4.2, -4.0], [-5.1, 3.8], [4.4, -4.5], [4.8, 4.2]
  ].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 14), padMat);
    pad.position.set(lx, 0.05, lz);
    group.add(pad);
  });

  // 4 Quadrant Water Colliders (leaves N-S and W-E bridges walkable!)
  boxColliders.push(
    { minX: -6.3, maxX: -1.85, minZ: -6.3, maxZ: -1.85 },
    { minX: 1.85, maxX: 6.3, minZ: -6.3, maxZ: -1.85 },
    { minX: -6.3, maxX: -1.85, minZ: 1.85, maxZ: 6.3 },
    { minX: 1.85, maxX: 6.3, minZ: 1.85, maxZ: 6.3 }
  );

  // Cross Wooden Bridges + Central Island Deck
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const bridgeNS = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 15.6), bridgeDeckMat);
  bridgeNS.position.set(0, 0.06, 0);
  const bridgeWE = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.14, 3.3), bridgeDeckMat);
  bridgeWE.position.set(0, 0.06, 0);
  const islandDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.1, 0.18, 24), bridgeDeckMat);
  islandDeck.position.set(0, 0.07, 0);
  group.add(bridgeNS, bridgeWE, islandDeck);
  groundTargets.push(bridgeNS, bridgeWE, islandDeck);

  // Central Island Gazebo
  const gazeboRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 })
  );
  gazeboRoof.position.set(0, 3.45, 0);
  group.add(gazeboRoof);
  [
    [-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.7, 10), fenceMat);
    pillar.position.set(px, 1.45, pz);
    group.add(pillar);
  });
  const gazeboLantern = new THREE.PointLight(0xfef08a, isDark ? 2.4 : 0.6, 16, 1.2);
  gazeboLantern.position.set(0, 2.55, 0);
  group.add(gazeboLantern);
  envRefs.lampLights.push(gazeboLantern);

  // 4. Sittable Lakeside & Gazebo Benches
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
  const benchLegMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.5 });
  (manifest.seats || []).forEach((s) => {
    const bg = new THREE.Group();
    const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.62), benchWoodMat);
    seatMesh.position.y = s.seatHeight;
    const backMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.1), benchWoodMat);
    backMesh.position.set(0, s.seatHeight + 0.25, -0.26);
    [-0.6, 0.6].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, s.seatHeight, 0.52), benchLegMat);
      leg.position.set(lx, s.seatHeight / 2, 0);
      bg.add(leg);
    });
    bg.add(seatMesh, backMesh);
    bg.position.set(s.position[0], 0, s.position[1]);
    bg.rotation.y = s.yaw;
    bg.traverse((o) => {
      if (o.isMesh) {
        o.userData = { seatId: s.id, actionType: 'seat' };
        interactiveMeshes.push(o);
      }
    });
    group.add(bg);
    seats.push(s);
  });

  // 5. Elder Squirrel's Eco-Sport Kiosk (North-West [-12.8, -11.8])
  const kioskBase = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.05, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 })
  );
  kioskBase.position.set(-12.8, 0.525, -13.3);
  const kioskRoof = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.28, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.6 })
  );
  kioskRoof.position.set(-12.8, 3.05, -13.1);
  [-14.8, -10.8].forEach((kx) => {
    const kPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.9, 8), fenceMat);
    kPost.position.set(kx, 1.5, -14.1);
    group.add(kPost);
  });
  // Colorful kite & sports ball display on kiosk
  const kiteMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 })
  );
  kiteMesh.scale.set(1, 1.2, 0.18);
  kiteMesh.position.set(-14.2, 2.35, -12.6);
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
  );
  ballMesh.position.set(-11.4, 1.28, -13.2);
  group.add(kioskBase, kioskRoof, kiteMesh, ballMesh);
  boxColliders.push({ minX: -15.0, maxX: -10.6, minZ: -14.1, maxZ: -12.6 });

  const npcCfg = manifest.counterNpc;
  const principalGroup = new THREE.Group();
  principalGroup.position.set(npcCfg.startPosition[0], 0, npcCfg.startPosition[1]);

  const pRingGeo = new THREE.RingGeometry(npcCfg.triggerRadius - 0.22, npcCfg.triggerRadius, 32);
  pRingGeo.rotateX(-Math.PI / 2);
  const pRing = new THREE.Mesh(
    pRingGeo,
    new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  pRing.position.y = 0.06;
  principalGroup.add(pRing);

  const squirrelMesh = createStylizedCharacter({
    bodyColor: npcCfg.bodyColor,
    headColor: npcCfg.headColor,
    accentColor: npcCfg.accentColor,
    hasHat: true,
    locationId: npcCfg.locationId
  });
  squirrelMesh.traverse((o) => {
    if (o.isMesh) {
      o.userData = { locationId: npcCfg.locationId };
      interactiveMeshes.push(o);
    }
  });
  principalGroup.add(squirrelMesh);
  group.add(principalGroup);

  // 6. Kids' Playground (South-West [-13.5, 13.0])
  const playMat = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 8.6),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 })
  );
  playMat.rotation.x = -Math.PI / 2;
  playMat.position.set(-13.4, 0.018, 13.4);
  group.add(playMat);
  groundTargets.push(playMat);

  // 6a. Rainbow Slide ([-15.8, 11.2])
  const slideGroup = new THREE.Group();
  const slideTower = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 2.0, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 })
  );
  slideTower.position.set(-0.9, 1.0, 0);
  const slideChute = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.16, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
  );
  slideChute.position.set(0.65, 1.05, 0);
  slideChute.rotation.z = -0.62;
  slideGroup.add(slideTower, slideChute);
  slideGroup.position.set(-15.8, 0, 11.2);
  group.add(slideGroup);
  boxColliders.push({ minX: -17.3, maxX: -14.2, minZ: 10.4, maxZ: 12.0 });

  // 6b. Animated Swing ([-10.8, 11.2])
  const swingFrameMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.5 });
  const swingGroup = new THREE.Group();
  [-1.2, 1.2].forEach((sx) => {
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8), swingFrameMat);
    legA.position.set(sx, 1.35, -0.5);
    legA.rotation.x = 0.25;
    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8), swingFrameMat);
    legB.position.set(sx, 1.35, 0.5);
    legB.rotation.x = -0.25;
    swingGroup.add(legA, legB);
  });
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 10), swingFrameMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 2.65, 0);
  swingGroup.add(topBar);

  const swingPivot = new THREE.Group();
  swingPivot.position.set(0, 2.65, 0);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
  [-0.35, 0.35].forEach((rx) => {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), ropeMat);
    rope.position.set(rx, -0.95, 0);
    swingPivot.add(rope);
  });
  const swingSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.08, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
  );
  swingSeat.position.set(0, -1.9, 0);
  swingPivot.add(swingSeat);
  swingGroup.add(swingPivot);
  swingGroup.position.set(-10.8, 0, 11.2);
  group.add(swingGroup);
  boxColliders.push({ minX: -12.2, maxX: -9.4, minZ: 10.4, maxZ: 12.0 });

  // 6c. Animated Seesaw ([-13.4, 15.6])
  const seesawGroup = new THREE.Group();
  const fulcrum = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.75, 4),
    new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.55 })
  );
  fulcrum.position.set(0, 0.375, 0);
  fulcrum.rotation.y = Math.PI / 4;
  const seesawPivot = new THREE.Group();
  seesawPivot.position.set(0, 0.72, 0);
  const plank = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.12, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  );
  seesawPivot.add(plank);
  seesawGroup.add(fulcrum, seesawPivot);
  seesawGroup.position.set(-13.4, 0, 15.6);
  group.add(seesawGroup);
  boxColliders.push({ minX: -15.2, maxX: -11.6, minZ: 15.1, maxZ: 16.1 });

  // 7. Dawu Mountain Seasonal Eco Observation Board (North-East [13.5, -13.0])
  const boardPosts = [-1.1, 1.1].map((bx) => {
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.3, 8), fenceMat);
    bp.position.set(13.5 + bx, 1.15, -13.0);
    return bp;
  });
  const ecoBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.4, 0.14),
    new THREE.MeshStandardMaterial({ map: createParkSignTexture('DAWU ECO TRAIL', '大武山四季生態觀察', '#064e3b', '#34d399') })
  );
  ecoBoard.position.set(13.5, 1.7, -13.0);
  ecoBoard.rotation.y = -Math.PI / 4;
  group.add(...boardPosts, ecoBoard);
  boxColliders.push({ minX: 12.2, maxX: 14.8, minZ: -13.8, maxZ: -12.2 });

  // 8. Seasonal Park Trees & Meadow Flowers (Perimeter only, open Tag aisles)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 });
  const canopyAccentMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.82 });
  if (envRefs) {
    envRefs.foliageMats = { normal: canopyMat, accent: canopyAccentMat, extra: canopyMat };
  }
  [
    [-18.5, -17.5], [-6.5, -18.5], [6.5, -18.5], [18.5, -17.5],
    [18.5, -6.5], [18.5, 6.5], [18.5, 17.5], [6.5, 18.5],
    [-6.5, 18.5], [-18.5, 17.5], [13.5, 13.5]
  ].forEach(([tx, tz], idx) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 2.2, 8), trunkMat);
    trunk.position.set(tx, 1.1, tz);
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.65, 1),
      idx % 3 === 0 ? canopyAccentMat : canopyMat
    );
    crown.position.set(tx, 3.1, tz);
    group.add(trunk, crown);
    boxColliders.push({ minX: tx - 0.55, maxX: tx + 0.55, minZ: tz - 0.55, maxZ: tz + 0.55 });
  });

  // Non-blocking Ambient Butterflies around the meadow & lake
  const bColors = [0xf472b6, 0xfacc15, 0x38bdf8, 0xc084fc];
  for (let i = 0; i < 6; i++) {
    const bf = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.18),
      new THREE.MeshBasicMaterial({ color: bColors[i % bColors.length], side: THREE.DoubleSide })
    );
    const cx = (i % 2 === 0 ? 1 : -1) * (9 + (i % 3) * 2.5);
    const cz = (i < 3 ? 1 : -1) * (8 + (i % 2) * 3.5);
    bf.position.set(cx, 1.25, cz);
    group.add(bf);
    butterflies.push({ mesh: bf, cx, cz, phase: i * 1.3 });
  }

  // Park Lamp Posts along the boardwalk (react to Day/Night)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: isDark ? 1.4 : 0.2
  });
  [
    [-8.8, -8.8], [8.8, -8.8], [-8.8, 8.8], [8.8, 8.8],
    [-16.5, -6.5], [-16.5, 6.5], [-13.0, 9.5]
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), poleMat);
    pole.position.set(lx, 1.5, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
    bulb.position.set(lx, 3.1, lz);
    group.add(pole, bulb);
  });
  if (isDark) {
    const nightParkFill = new THREE.AmbientLight(0xdbeafe, 0.78);
    group.add(nightParkFill);
  }

  // 9. Interactive Prop Hotspots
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
  addPropHotspot('park_slide', [3.2, 2.2, 1.8], [-15.8, 1.1, 11.2]);
  addPropHotspot('park_swing', [2.8, 2.6, 1.8], [-10.8, 1.3, 11.2]);
  addPropHotspot('park_seesaw', [3.6, 1.4, 1.2], [-13.4, 0.7, 15.6]);
  addPropHotspot('park_eco_board', [2.8, 2.2, 1.4], [13.5, 1.2, -13.0]);
  addPropHotspot('park_gazebo', [3.8, 2.6, 3.8], [0, 1.3, 0]);

  // 10. Non-blocking Park Visitors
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
      phase: idx * 2.2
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
      mesh: squirrelMesh,
      ring: pRing,
      stationary: true
    },
    visitingTeacher: null,
    blackboards: [],
    updateAnimation(tSec) {
      // Gentle water ripple pulse
      const rippleScale = 0.8 + ((tSec * 0.35) % 1) * 1.15;
      rippleRing.scale.set(rippleScale, rippleScale, 1);
      rippleMat.opacity = Math.max(0, 0.45 * (1 - ((tSec * 0.35) % 1)));

      // Playground showcase animations
      swingPivot.rotation.x = Math.sin(tSec * 2.1) * 0.36;
      seesawPivot.rotation.z = Math.sin(tSec * 1.8) * 0.18;

      // Butterflies fluttering
      butterflies.forEach((b) => {
        b.mesh.position.x = b.cx + Math.sin(tSec * 1.3 + b.phase) * 1.8;
        b.mesh.position.z = b.cz + Math.cos(tSec * 1.1 + b.phase) * 1.8;
        b.mesh.position.y = 1.2 + Math.sin(tSec * 4.5 + b.phase) * 0.25;
        b.mesh.rotation.y = tSec * 2.4 + b.phase;
      });
    }
  };
}
