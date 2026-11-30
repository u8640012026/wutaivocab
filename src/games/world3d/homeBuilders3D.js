import * as THREE from 'three';

/**
 * Procedural 3D 5-Room Cozy Home Interior Builder (學生溫馨的家 3D — 5 間互動房間).
 * Uses low interior partition walls with wide doorways & single-sided perimeter walls
 * so 3rd-person camera never gets occluded while walking across all 5 rooms.
 */
export function buildHomeInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];

  const { width: rw, depth: rd, height: rh } = manifest.roomSize;
  const halfW = rw / 2;
  const halfD = rd / 2;

  const lightA = new THREE.PointLight(0xfff4d6, isDark ? 2.6 : 1.25, 28, 1.1);
  lightA.position.set(-4.5, rh - 0.6, -2.5);
  const lightB = new THREE.PointLight(0xfff4d6, isDark ? 2.6 : 1.25, 28, 1.1);
  lightB.position.set(4.5, rh - 0.6, 2.5);
  group.add(lightA, lightB);
  envRefs.lampLights.push(lightA, lightB);

  // 1. Main Warm Wooden Floor
  const floorGeo = new THREE.PlaneGeometry(rw, rd);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.78 }));
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  group.add(floor);
  groundTargets.push(floor);

  // Zone floor overlays: Bathroom tiles (South-East) + Yard grass patch (South-West corner)
  const bathTile = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.6),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.45 })
  );
  bathTile.rotation.x = -Math.PI / 2;
  bathTile.position.set(7.2, 0.01, 4.9);
  bathTile.receiveShadow = true;
  group.add(bathTile);
  groundTargets.push(bathTile);

  const yardGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.4),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.88 })
  );
  yardGrass.rotation.x = -Math.PI / 2;
  yardGrass.position.set(-8.0, 0.012, 6.0);
  yardGrass.receiveShadow = true;
  group.add(yardGrass);
  groundTargets.push(yardGrass);

  // Room Rugs
  const addRug = (x, z, w, d, color) => {
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(x, 0.015, z);
    group.add(rug);
    groundTargets.push(rug);
  };
  addRug(0, 3.5, 4.8, 3.6, 0xf59e0b); // Living room
  addRug(-6.6, -4.6, 4.4, 3.4, 0x38bdf8); // Bedroom
  addRug(6.6, -4.6, 4.4, 3.4, 0x34d399); // Kitchen

  // 2. Single-sided Inward Perimeter Walls (never block 3rd-person camera)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, side: THREE.FrontSide });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8, side: THREE.FrontSide });
  const addWall = (w, h, pos, rotY) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    wall.position.set(pos[0], h / 2, pos[2]);
    wall.rotation.y = rotY;
    group.add(wall);
    const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.95), trimMat);
    wainscot.position.set(pos[0] + Math.sin(rotY) * 0.015, 0.475, pos[2] + Math.cos(rotY) * 0.015);
    wainscot.rotation.y = rotY;
    group.add(wainscot);
  };
  addWall(rw, rh, [0, 0, -halfD], 0);
  addWall(rw, rh, [0, 0, halfD], Math.PI);
  addWall(rd, rh, [-halfW, 0, 0], Math.PI / 2);
  addWall(rd, rh, [halfW, 0, 0], -Math.PI / 2);

  // Low Partition Walls with Wide Doorways (1.15m high so camera sees cleanly over all 5 rooms!)
  const partMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 });
  const addPartition = (x, z, w, d) => {
    const h = 1.15;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMat);
    m.position.set(x, h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    boxColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  };
  // Divider between North (Bedroom/Kitchen) and South (Study/Living/Bath), leaving wide doorways
  addPartition(-7.4, -0.4, 4.6, 0.24);
  addPartition(7.4, -0.4, 4.6, 0.24);
  // Divider between North-West (Bedroom) and North-East (Kitchen)
  addPartition(0, -6.2, 0.24, 5.0);
  // Dividers flanking Living Room
  addPartition(-3.5, 4.6, 0.24, 5.2);
  addPartition(3.5, 4.6, 0.24, 5.2);

  // Glowing Windows on North Wall
  const paneMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: isDark ? 0x1e3a8a : 0x7dd3fc,
    emissiveIntensity: isDark ? 0.55 : 0.7,
    roughness: 0.15
  });
  envRefs.windowMats.push(paneMat);
  [-5.5, 0, 5.5].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.12), paneMat);
    win.position.set(wx, 2.6, -halfD + 0.08);
    group.add(win);
  });

  // Helper to attach interactive prop metadata
  const propById = new Map((manifest.interactiveProps || []).map((p) => [p.id, p]));
  const markProp = (mesh, propId) => {
    const p = propById.get(propId);
    if (!p) return;
    mesh.userData = {
      actionType: 'home_prop',
      propData: p
    };
    interactiveMeshes.push(mesh);
  };

  const woodDark = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.68 });
  const fabricAmber = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.85 });
  const fabricBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.82 });

  // ── Room 1: Living Room (Center-South) ──
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.95), fabricAmber);
  sofaBase.position.set(0, 0.225, 2.2);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.22), fabricAmber);
  sofaBack.position.set(0, 0.65, 1.82);
  group.add(sofaBase, sofaBack);
  boxColliders.push({ minX: -1.4, maxX: 1.4, minZ: 1.72, maxZ: 2.68 });

  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.9), woodDark);
  coffeeTable.position.set(0, 0.21, 3.6);
  const tableBook = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.34), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  tableBook.position.set(0, 0.46, 3.6);
  markProp(coffeeTable, 'living_table_book');
  markProp(tableBook, 'living_table_book');
  group.add(coffeeTable, tableBook);
  boxColliders.push({ minX: -0.75, maxX: 0.75, minZ: 3.15, maxZ: 4.05 });

  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.6), woodDark);
  tvStand.position.set(0, 0.25, 6.2);
  const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 0.1), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1d4ed8, emissiveIntensity: 0.35 }));
  tvScreen.position.set(0, 0.98, 6.2);
  markProp(tvStand, 'living_tv');
  markProp(tvScreen, 'living_tv');
  group.add(tvStand, tvScreen);
  boxColliders.push({ minX: -1.0, maxX: 1.0, minZ: 5.9, maxZ: 6.5 });

  const livingBag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.35), new THREE.MeshStandardMaterial({ color: 0x10b981 }));
  livingBag.position.set(1.9, 0.3, 2.2);
  markProp(livingBag, 'living_backpack');
  group.add(livingBag);

  // ── Room 2: Bedroom (North-West) ──
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 3.0), woodDark);
  bedFrame.position.set(-8.4, 0.21, -6.2);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 2.8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  mattress.position.set(-8.4, 0.48, -6.2);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 1.8), fabricBlue);
  blanket.position.set(-8.4, 0.5, -5.65);
  markProp(bedFrame, 'bedroom_bed');
  markProp(blanket, 'bedroom_bed');
  group.add(bedFrame, mattress, blanket);
  boxColliders.push({ minX: -9.55, maxX: -7.25, minZ: -7.7, maxZ: -4.7 });

  const toyBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.55), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
  toyBox.position.set(-6.5, 0.19, -5.6);
  markProp(toyBox, 'bedroom_box');
  group.add(toyBox);

  const bedDesk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.76, 0.8), woodLight);
  bedDesk.position.set(-7.2, 0.38, -7.2);
  const wisdomBook = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.34), new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x4338ca, emissiveIntensity: 0.3 }));
  wisdomBook.position.set(-7.2, 0.81, -7.2);
  markProp(bedDesk, 'bedroom_wisdom');
  markProp(wisdomBook, 'bedroom_wisdom');
  group.add(bedDesk, wisdomBook);
  boxColliders.push({ minX: -8.0, maxX: -6.4, minZ: -7.6, maxZ: -6.8 });

  // Bedroom Wardrobe Closet & Glowing Full-Length Mirror (West wall)
  const closetBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 1.5), woodDark);
  closetBody.position.set(-10.1, 1.1, -2.4);
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 1.05), woodLight);
  mirrorFrame.position.set(-9.72, 1.12, -2.4);
  const mirrorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.62, 0.84),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.42, metalness: 0.35, roughness: 0.12 })
  );
  mirrorGlass.position.set(-9.68, 1.12, -2.4);
  markProp(closetBody, 'bedroom_wardrobe');
  markProp(mirrorFrame, 'bedroom_wardrobe');
  markProp(mirrorGlass, 'bedroom_wardrobe');
  group.add(closetBody, mirrorFrame, mirrorGlass);
  boxColliders.push({ minX: -10.5, maxX: -9.5, minZ: -3.2, maxZ: -1.6 });

  // ── Room 3: Kitchen & Dining (North-East) ──
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 0.95), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
  fridge.position.set(9.2, 1.1, -7.2);
  markProp(fridge, 'kitchen_fridge');
  group.add(fridge);
  boxColliders.push({ minX: 8.65, maxX: 9.75, minZ: -7.7, maxZ: -6.7 });

  const diningTable = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.78, 1.3), woodLight);
  diningTable.position.set(6.8, 0.39, -4.3);
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  fruitBowl.position.set(6.8, 0.86, -4.3);
  markProp(diningTable, 'kitchen_dining_table');
  markProp(fruitBowl, 'kitchen_dining_table');
  group.add(diningTable, fruitBowl);
  boxColliders.push({ minX: 5.8, maxX: 7.8, minZ: -4.95, maxZ: -3.65 });

  // ── Room 4: Bathroom (South-East) ──
  const tub = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.65, 1.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 }));
  tub.position.set(8.4, 0.325, 5.2);
  const duck = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  duck.position.set(8.4, 0.74, 5.2);
  markProp(tub, 'bath_tub');
  markProp(duck, 'bath_tub');
  group.add(tub, duck);
  boxColliders.push({ minX: 7.25, maxX: 9.55, minZ: 4.6, maxZ: 5.8 });

  const sinkBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.7), new THREE.MeshStandardMaterial({ color: 0xe0f2fe }));
  sinkBase.position.set(5.4, 0.425, 6.8);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.4, roughness: 0.1 }));
  mirror.position.set(5.4, 1.35, 7.1);
  markProp(sinkBase, 'bath_sink');
  markProp(mirror, 'bath_sink');
  group.add(sinkBase, mirror);
  boxColliders.push({ minX: 4.85, maxX: 5.95, minZ: 6.45, maxZ: 7.15 });

  // ── Room 5: Study & Yard (South-West) ──
  const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.76, 0.85), woodDark);
  studyDesk.position.set(-7.0, 0.38, 1.5);
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.08), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.4 }));
  monitor.position.set(-7.0, 1.0, 1.35);
  markProp(studyDesk, 'study_computer');
  markProp(monitor, 'study_computer');
  group.add(studyDesk, monitor);
  boxColliders.push({ minX: -7.85, maxX: -6.15, minZ: 1.05, maxZ: 1.95 });

  const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.6, 8), woodDark);
  treeTrunk.position.set(-9.2, 0.8, 6.4);
  const treeCrown = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.9, 8), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
  treeCrown.position.set(-9.2, 2.2, 6.4);
  const yardDog = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.38), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
  yardDog.position.set(-8.1, 0.21, 5.8);
  markProp(treeCrown, 'yard_tree_dog');
  markProp(yardDog, 'yard_tree_dog');
  group.add(treeTrunk, treeCrown, yardDog);
  boxColliders.push({ minX: -9.6, maxX: -8.8, minZ: 6.0, maxZ: 6.8 });

  // Interactive Chairs (Sittable!)
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 });
  const seats = [];
  (manifest.seats || []).forEach((s) => {
    if (!s.id.startsWith('home_sofa')) {
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 0.55), chairMat);
      cMesh.position.set(s.position[0], 0.23, s.position[1]);
      cMesh.userData = { seatId: s.id };
      group.add(cMesh);
      interactiveMeshes.push(cMesh);
    } else {
      const hitPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.5, 0.85),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
      );
      hitPad.position.set(s.position[0], 0.3, s.position[1]);
      hitPad.userData = { seatId: s.id };
      group.add(hitPad);
      interactiveMeshes.push(hitPad);
    }
    seats.push({
      id: s.id,
      label: s.label,
      labelEn: s.labelEn,
      position: s.position,
      yaw: s.yaw,
      seatHeight: s.seatHeight
    });
  });

  // Exit Door Mat (South Center)
  const ex = manifest.exitDoor;
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.05, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.35 })
  );
  matMesh.position.set(ex.position[0], 0.03, ex.position[1]);
  matMesh.userData = { actionType: 'exit_indoor' };
  group.add(matMesh);
  interactiveMeshes.push(matMesh);

  return {
    group,
    groundTargets,
    boxColliders,
    interactiveMeshes,
    seats,
    principal: null
  };
}
