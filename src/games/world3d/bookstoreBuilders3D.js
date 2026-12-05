import * as THREE from 'three';
import { createStylizedCharacter } from './townBuilders3D';
import { createPaperDollAvatar } from './avatarBuilder3D';

/**
 * Procedural 3D Cloud Leopard Bookstore Interior Builder (雲豹書局 3D).
 * Single-sided perimeter walls keep the 3rd-person camera clear.
 * Includes checkout counter with Manager Leopard, stocked bookshelves,
 * stationery racks, central display table, cozy reading corner, and
 * 2 non-blocking browsing customers.
 */

function createSignTexture(titleEn, titleZh, bgHex = '#451a03', borderHex = '#f59e0b') {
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
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(titleEn, 256, 68);

  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(titleZh, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildBookstoreInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];
  const seats = [];
  const customers = [];

  const { width: rw, depth: rd, height: rh } = manifest.roomSize;
  const halfW = rw / 2;
  const halfD = rd / 2;

  // Warm bookstore ceiling lights
  const lightA = new THREE.PointLight(0xffe8c2, isDark ? 2.8 : 1.35, 24, 1.1);
  lightA.position.set(-3.2, rh - 0.6, -1.8);
  const lightB = new THREE.PointLight(0xffe8c2, isDark ? 2.6 : 1.25, 24, 1.1);
  lightB.position.set(3.4, rh - 0.6, 1.8);
  group.add(lightA, lightB);
  envRefs.lampLights.push(lightA, lightB);

  // 1. Warm Oak Plank Floor
  const floorGeo = new THREE.PlaneGeometry(rw, rd);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.78 })
  );
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  group.add(floor);
  groundTargets.push(floor);

  // Center warm terracotta runner rug & reading corner rug
  const addRug = (x, z, w, d, color) => {
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.92 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(x, 0.015, z);
    rug.receiveShadow = true;
    group.add(rug);
    groundTargets.push(rug);
  };
  addRug(0, -0.8, 4.4, 3.4, 0xb45309);
  addRug(5.1, 3.4, 3.8, 3.4, 0x0f766e);

  // 2. Single-sided Perimeter Walls (never block 3rd-person camera)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, side: THREE.FrontSide });
  const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78, side: THREE.FrontSide });
  const addWall = (w, h, pos, rotY) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    wall.position.set(pos[0], h / 2, pos[2]);
    wall.rotation.y = rotY;
    group.add(wall);

    const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.0), wainscotMat);
    wainscot.position.set(pos[0] + Math.sin(rotY) * 0.015, 0.5, pos[2] + Math.cos(rotY) * 0.015);
    wainscot.rotation.y = rotY;
    group.add(wainscot);
  };
  addWall(rw, rh, [0, 0, -halfD], 0);
  addWall(rw, rh, [0, 0, halfD], Math.PI);
  addWall(rd, rh, [-halfW, 0, 0], Math.PI / 2);
  addWall(rd, rh, [halfW, 0, 0], -Math.PI / 2);

  // Large sunlit/night-glow windows on East wall (Reading Corner) & South wall
  const paneColor = isDark ? 0x1e293b : 0xbae6fd;
  const paneEmissive = isDark ? 0x0f172a : 0x38bdf8;
  const paneMat = new THREE.MeshStandardMaterial({
    color: paneColor,
    emissive: paneEmissive,
    emissiveIntensity: isDark ? 0.2 : 0.35,
    roughness: 0.25
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const addWindow = (x, y, z, rotY, w = 2.6, h = 1.7) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.1), frameMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), paneMat);
    wg.add(frame, pane);
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    group.add(wg);
  };
  addWindow(halfW - 0.06, 2.35, 3.2, -Math.PI / 2, 2.8, 1.8);
  addWindow(-4.6, 2.35, halfD - 0.06, Math.PI, 2.4, 1.6);
  addWindow(4.6, 2.35, halfD - 0.06, Math.PI, 2.4, 1.6);

  // Shared materials & helpers
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.72 });
  const woodOak = new THREE.MeshStandardMaterial({ color: 0x9a5b2c, roughness: 0.74 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.76 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.45 });
  const spineColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x06b6d4, 0xf97316];

  const markProp = (mesh, propId) => {
    if (!propId) return;
    mesh.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { ...obj.userData, homePropId: propId };
        interactiveMeshes.push(obj);
      }
    });
  };

  const addZoneSign = (x, y, z, rotY, titleEn, titleZh, w = 2.6, h = 0.78) => {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: createSignTexture(titleEn, titleZh) })
    );
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    group.add(sign);
  };

  // Main Bookstore Banner above North-West counter
  addZoneSign(-4.4, 3.25, -halfD + 0.06, 0, 'Cloud Leopard Bookstore', '雲豹書局', 3.8, 1.1);
  addZoneSign(4.2, 3.25, -halfD + 0.06, 0, 'Textbooks & Gear', '學科與探險裝備', 2.8, 0.82);
  addZoneSign(-halfW + 0.06, 3.15, 0.9, Math.PI / 2, 'Stationery', '文具用品區', 2.6, 0.76);
  addZoneSign(halfW - 0.06, 3.15, -2.2, -Math.PI / 2, 'Storybooks', '雙語繪本區', 2.6, 0.76);

  // 3. L-Shaped Checkout Counter (North-West [-4.4, -4.3])
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.02, 0.72), woodDark);
  counterFront.position.set(-4.4, 0.51, -2.9);
  counterFront.castShadow = true;
  counterFront.receiveShadow = true;
  group.add(counterFront);
  boxColliders.push({ minX: -6.2, maxX: -2.6, minZ: -3.26, maxZ: -2.54 });

  const counterSide = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.02, 2.6), woodDark);
  counterSide.position.set(-2.96, 0.51, -4.5);
  counterSide.castShadow = true;
  counterSide.receiveShadow = true;
  group.add(counterSide);
  boxColliders.push({ minX: -3.32, maxX: -2.6, minZ: -5.8, maxZ: -3.2 });

  // Cash Register & Warm Counter Lamp
  const register = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.36, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
  );
  register.position.set(-3.6, 1.2, -2.9);
  group.add(register);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.45, 10), brassMat);
  lampBase.position.set(-5.4, 1.24, -2.9);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.24, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: isDark ? 0.85 : 0.3
    })
  );
  lampShade.position.set(-5.4, 1.52, -2.9);
  group.add(lampBase, lampShade);

  // 4. Multi-tier Bookshelf Builder
  const addBookshelf = (x, z, rotY, shelfW = 2.6, shelfH = 2.25, shelfD = 0.56, propId = null) => {
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(x, 0, z);
    shelfGroup.rotation.y = rotY;

    // Back panel & side pillars
    const back = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.06), woodDark);
    back.position.set(0, shelfH / 2, -shelfD / 2 + 0.03);
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, shelfH, shelfD), woodOak);
    leftSide.position.set(-shelfW / 2 + 0.04, shelfH / 2, 0);
    const rightSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, shelfH, shelfD), woodOak);
    rightSide.position.set(shelfW / 2 - 0.04, shelfH / 2, 0);
    shelfGroup.add(back, leftSide, rightSide);

    // 4 horizontal shelves + colorful book rows
    const levels = [0.12, 0.72, 1.32, 1.92];
    levels.forEach((ly, li) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW - 0.08, 0.06, shelfD), woodOak);
      plank.position.set(0, ly, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      shelfGroup.add(plank);

      if (li < 3) {
        const bookCount = Math.floor((shelfW - 0.3) / 0.14);
        for (let bi = 0; bi < bookCount; bi += 1) {
          const bh = 0.28 + ((bi * 7 + li * 3) % 5) * 0.04;
          const bw = 0.09 + ((bi + li) % 2) * 0.025;
          const color = spineColors[(bi + li * 3) % spineColors.length];
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, 0.34),
            new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
          );
          const bx = -shelfW / 2 + 0.22 + bi * 0.135;
          book.position.set(bx, ly + 0.03 + bh / 2, 0.04);
          shelfGroup.add(book);
        }
      }
    });

    const topPlank = new THREE.Mesh(new THREE.BoxGeometry(shelfW, 0.08, shelfD + 0.04), woodDark);
    topPlank.position.set(0, shelfH, 0);
    shelfGroup.add(topPlank);

    if (propId) markProp(shelfGroup, propId);
    group.add(shelfGroup);

    // Axis-aligned collider based on rotation
    const rotated = Math.abs(Math.sin(rotY)) > 0.7;
    const cw = rotated ? shelfD : shelfW;
    const cd = rotated ? shelfW : shelfD;
    boxColliders.push({ minX: x - cw / 2, maxX: x + cw / 2, minZ: z - cd / 2, maxZ: z + cd / 2 });
  };

  // West Wall Stationery Shelves
  addBookshelf(-7.1, -0.4, Math.PI / 2, 2.5, 2.1, 0.58, 'bookstore_pencil');
  addBookshelf(-7.1, 2.3, Math.PI / 2, 2.5, 2.1, 0.58, 'bookstore_ruler');

  // Pencil cup & Ruler decorative props on West shelves
  const pencilCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
  );
  pencilCup.position.set(-6.7, 0.87, -0.4);
  markProp(pencilCup, 'bookstore_pencil');
  group.add(pencilCup);

  // North Wall Textbooks & Adventure Backpack Shelf
  addBookshelf(4.2, -6.4, 0, 3.2, 2.3, 0.58, 'bookstore_textbook');
  addBookshelf(0.2, -6.4, 0, 2.4, 2.3, 0.58, 'bookstore_backpack');

  // Adventure Backpack display mesh on North shelf
  const backpackGroup = new THREE.Group();
  const bpBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.56, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.7 })
  );
  const bpPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 })
  );
  bpPocket.position.set(0, -0.1, 0.16);
  backpackGroup.add(bpBody, bpPocket);
  backpackGroup.position.set(0.2, 1.04, -5.95);
  markProp(backpackGroup, 'bookstore_backpack');
  group.add(backpackGroup);

  // East Wall Storybooks Shelves
  addBookshelf(7.1, -3.5, -Math.PI / 2, 2.8, 2.3, 0.58, 'bookstore_storybook');
  addBookshelf(7.1, -0.4, -Math.PI / 2, 2.6, 2.3, 0.58, 'bookstore_storybook');

  // 5. Central New-Book & Storybook Display Table ([0, -0.8])
  const dispTable = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.78, 1.5), woodOak);
  dispTable.position.set(0, 0.39, -0.8);
  dispTable.castShadow = true;
  dispTable.receiveShadow = true;
  group.add(dispTable);
  boxColliders.push({ minX: -1.5, maxX: 1.5, minZ: -1.55, maxZ: -0.05 });

  // Open Picture Books (left side of table -> bookstore_storybook)
  const openBookGroup = new THREE.Group();
  const pageLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.05, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6 })
  );
  pageLeft.position.set(-0.21, 0.03, 0);
  pageLeft.rotation.z = 0.08;
  const pageRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.05, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6 })
  );
  pageRight.position.set(0.21, 0.03, 0);
  pageRight.rotation.z = -0.08;
  const coverMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.03, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.7 })
  );
  openBookGroup.add(coverMat, pageLeft, pageRight);
  openBookGroup.position.set(-0.7, 0.8, -0.8);
  markProp(openBookGroup, 'bookstore_storybook');
  group.add(openBookGroup);

  // Stacked Workbooks (right side of table -> bookstore_workbook)
  const wbGroup = new THREE.Group();
  [0x2563eb, 0x059669, 0xd97706].forEach((c, idx) => {
    const wb = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.07, 0.36),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })
    );
    wb.position.set(0, idx * 0.075, 0);
    wb.rotation.y = (idx - 1) * 0.12;
    wbGroup.add(wb);
  });
  wbGroup.position.set(0.85, 0.82, -0.8);
  markProp(wbGroup, 'bookstore_workbook');
  group.add(wbGroup);

  // 6. South-East Cozy Window Reading Corner ([5.2, 3.4])
  const roundTableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 20), woodLight);
  roundTableTop.position.set(5.2, 0.74, 3.4);
  const roundTableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.72, 12), woodDark);
  roundTableLeg.position.set(5.2, 0.36, 3.4);
  group.add(roundTableTop, roundTableLeg);
  boxColliders.push({ minX: 4.45, maxX: 5.95, minZ: 2.65, maxZ: 4.15 });

  // Reading Corner Interactive Book
  const cornerBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.09, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x4338ca, emissiveIntensity: 0.25 })
  );
  cornerBook.position.set(5.2, 0.83, 3.25);
  markProp(cornerBook, 'bookstore_reading_corner');
  group.add(cornerBook);

  // Floor Lamp & Potted Plant next to Reading Corner
  const fLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.85, 8), brassMat);
  fLampPole.position.set(6.8, 0.92, 5.2);
  const fLampHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.3, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: isDark ? 0.9 : 0.25
    })
  );
  fLampHead.position.set(6.8, 1.88, 5.2);
  group.add(fLampPole, fLampHead);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 })
  );
  pot.position.set(6.9, 0.2, 1.4);
  const leaves = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 })
  );
  leaves.position.set(6.9, 0.68, 1.4);
  group.add(pot, leaves);

  // Reading Corner Interactive Chairs
  (manifest.seats || []).forEach((s) => {
    const cg = new THREE.Group();
    const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), woodOak);
    seatMesh.position.y = 0.44;
    const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.08), woodDark);
    backMesh.position.set(0, 0.72, -0.22);
    cg.add(seatMesh, backMesh);
    cg.position.set(s.position[0], 0, s.position[1]);
    cg.rotation.y = s.yaw;
    cg.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { seatId: s.id };
        interactiveMeshes.push(obj);
      }
    });
    group.add(cg);
    seats.push({ id: s.id, label: s.label, position: s.position, yaw: s.yaw, seatHeight: s.seatHeight });
  });

  // 7. Manager Leopard NPC behind Checkout Counter
  const pCfg = manifest.counterNpc;
  const principalGroup = new THREE.Group();
  principalGroup.position.set(pCfg.startPosition[0], 0, pCfg.startPosition[1]);

  const pRingGeo = new THREE.RingGeometry(pCfg.triggerRadius - 0.22, pCfg.triggerRadius, 32);
  pRingGeo.rotateX(-Math.PI / 2);
  const pRing = new THREE.Mesh(
    pRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  pRing.position.y = 0.06;
  principalGroup.add(pRing);

  const managerMesh = createStylizedCharacter({
    bodyColor: pCfg.bodyColor,
    headColor: pCfg.headColor,
    accentColor: pCfg.accentColor,
    hasHat: true,
    locationId: pCfg.locationId
  });
  principalGroup.add(managerMesh);
  managerMesh.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData = { locationId: pCfg.locationId };
      interactiveMeshes.push(obj);
    }
  });
  group.add(principalGroup);

  // 8. Static Browsing Customers (Zero boxColliders — never block players)
  (manifest.customers || []).forEach((cust, idx) => {
    const custGroup = new THREE.Group();
    custGroup.position.set(cust.position[0], 0, cust.position[1]);
    custGroup.rotation.y = cust.yaw;
    const doll = createPaperDollAvatar(cust.outfit, { castShadow: false, useShadowDisc: true });
    custGroup.add(doll);
    group.add(custGroup);
    customers.push({ group: custGroup, baseY: 0, phase: idx * 1.9 });
  });

  // 9. Exit Door Mat ([0, 6.45])
  const ex = manifest.exitDoor;
  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(ex.position[0], 0.025, ex.position[1]);
  exitMat.userData = { actionType: 'exit_indoor' };
  group.add(exitMat);
  interactiveMeshes.push(exitMat);

  return {
    group,
    groundTargets,
    boxColliders,
    interactiveMeshes,
    seats,
    exitMat,
    customers,
    principal: {
      cfg: pCfg,
      group: principalGroup,
      mesh: managerMesh,
      ring: pRing,
      stationary: true
    }
  };
}
