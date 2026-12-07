import * as THREE from 'three';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';
import { getSupermarketSeasonTheme } from './worlds/wutaiSupermarketIndoor';

function createTileFloorTexture(isDark) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isDark ? '#334155' : '#f1f5f9';
  ctx.fillRect(0, 0, size, size);

  const half = size / 2;
  ctx.fillStyle = isDark ? '#3b4a61' : '#e2e8f0';
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  ctx.strokeStyle = isDark ? 'rgba(15,23,42,0.35)' : 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, half, half);
  ctx.strokeRect(half, 0, half, half);
  ctx.strokeRect(0, half, half, half);
  ctx.strokeRect(half, half, half, half);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignCanvasTexture(title, subtitle, bgColor = '#059669', accent = '#fde047') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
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

/**
 * Reusable 3D Shopping Cart mesh (used both in Cart Bay and when pushed by player).
 */
export function createShoppingCartMesh() {
  const cart = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.75 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  // Basket frame (open top look)
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.78), metalMat);
  bottom.position.y = 0.42;
  cart.add(bottom);

  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.04), metalMat);
  wallFront.position.set(0, 0.6, 0.37);
  cart.add(wallFront);

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.04), metalMat);
  wallBack.position.set(0, 0.6, -0.37);
  cart.add(wallBack);

  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.78), metalMat);
  wallLeft.position.set(-0.29, 0.6, 0);
  cart.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.78), metalMat);
  wallRight.position.set(0.29, 0.6, 0);
  cart.add(wallRight);

  // Colored top rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.82), accentMat);
  rim.position.y = 0.79;
  cart.add(rim);

  // Push handle (faces player at -Z)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.64, 10), accentMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.94, -0.44);
  cart.add(handle);

  [-0.28, 0.28].forEach((hx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), metalMat);
    post.rotation.x = -0.35;
    post.position.set(hx, 0.84, -0.4);
    cart.add(post);

    // Legs down to base
    const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), metalMat);
    legF.position.set(hx, 0.24, 0.3);
    cart.add(legF);

    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), metalMat);
    legB.position.set(hx, 0.24, -0.3);
    cart.add(legB);
  });

  // 4 caster wheels
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.28, 0.075, 0.3],
    [0.28, 0.075, 0.3],
    [-0.28, 0.075, -0.3],
    [0.28, 0.075, -0.3]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(wx, wy, wz);
    cart.add(w);
    wheels.push(w);
  });

  cart.userData.wheels = wheels;
  return cart;
}

function buildSeasonalCenterpiece(theme) {
  const deco = new THREE.Group();
  const archMat = new THREE.MeshStandardMaterial({ color: theme.archColor, roughness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    roughness: 0.35,
    emissive: theme.accentColor,
    emissiveIntensity: 0.18
  });

  // Arch pillars & top banner
  [-1.35, 1.35].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.5, 12), archMat);
    pillar.position.set(px, 1.85, 0);
    deco.add(pillar);
  });
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.42, 0.24), archMat);
  topBeam.position.set(0, 3.1, 0);
  deco.add(topBeam);

  // Banner sign on arch
  const bannerTex = createSignCanvasTexture(
    `${theme.icon} ${theme.nameZh}`,
    theme.bannerEn,
    `#${theme.archColor.toString(16).padStart(6, '0')}`,
    `#${theme.accentColor.toString(16).padStart(6, '0')}`
  );
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.72),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  banner.position.set(0, 3.1, 0.14);
  deco.add(banner);
  const bannerBack = banner.clone();
  bannerBack.rotation.y = Math.PI;
  bannerBack.position.z = -0.14;
  deco.add(bannerBack);

  // Month-specific 3D centerpiece on the round island (y ~ 0.95)
  const m = theme.month;
  if (m === 12) {
    // Christmas tree + gifts
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    trunk.position.y = 1.1;
    deco.add(trunk);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
    [0.85, 0.65, 0.42].forEach((r, idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 0.85, 12), treeMat);
      cone.position.y = 1.5 + idx * 0.55;
      deco.add(cone);
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), accentMat);
    star.position.y = 3.05;
    deco.add(star);
  } else if (m === 10) {
    // Halloween glowing pumpkins
    const pumpkinMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, emissive: 0xea580c, emissiveIntensity: 0.22 });
    [
      [0, 1.25, 0, 0.48],
      [-0.65, 1.12, 0.35, 0.32],
      [0.65, 1.12, -0.3, 0.34]
    ].forEach(([x, y, z, r]) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), pumpkinMat);
      p.scale.y = 0.82;
      p.position.set(x, y, z);
      deco.add(p);
    });
  } else if (m === 9) {
    // Mid-Autumn glowing full moon + mooncake boxes
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 18, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.45 })
    );
    moon.position.set(0, 1.75, 0);
    deco.add(moon);
  } else if (m === 6) {
    // Dragon boat display
    const boat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.52), archMat);
    boat.position.set(0, 1.15, 0);
    deco.add(boat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 8), accentMat);
    head.rotation.z = -Math.PI / 2;
    head.position.set(1.1, 1.35, 0);
    deco.add(head);
  } else if (m === 4) {
    // Easter eggs
    [0xf9a8d4, 0x7dd3fc, 0xfde047, 0x86efac].forEach((c, idx) => {
      const egg = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 12),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })
      );
      egg.scale.y = 1.35;
      const angle = (idx / 4) * Math.PI * 2;
      egg.position.set(Math.cos(angle) * 0.55, 1.18, Math.sin(angle) * 0.55);
      deco.add(egg);
    });
  } else {
    // Festive stacked gift boxes & spotlight orb for other months
    [
      [0, 1.25, 0, 0.65, 0.55, archMat],
      [-0.55, 1.12, 0.38, 0.42, 0.35, accentMat],
      [0.55, 1.15, -0.35, 0.45, 0.4, accentMat]
    ].forEach(([x, y, z, w, h, mat]) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
      box.position.set(x, y, z);
      deco.add(box);
    });
  }

  return deco;
}

/**
 * Builds the 3D Black Bear Supermarket Interior (22m x 18m).
 */
export function buildSupermarketInterior(worldManifest, envRefs, isDark, options = {}) {
  const group = new THREE.Group();
  const boxColliders = [];
  const groundTargets = [];
  const interactiveMeshes = [];
  const propAnchors = new Map();

  const { width: W, depth: D, height: H } = worldManifest.roomSize;
  const halfW = W / 2;
  const halfD = D / 2;

  const markProp = (obj, propId) => {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.homePropId = propId;
        interactiveMeshes.push(child);
      }
    });
  };

  (worldManifest.interactiveProps || []).forEach((p) => {
    propAnchors.set(p.id, { ...p });
  });

  // Bright modern supermarket ceiling lights
  const lightA = new THREE.PointLight(0xf8fafc, isDark ? 2.8 : 1.5, 28, 1.0);
  lightA.position.set(-5.0, H - 0.6, -2.5);
  const lightB = new THREE.PointLight(0xf8fafc, isDark ? 2.8 : 1.5, 28, 1.0);
  lightB.position.set(5.0, H - 0.6, -2.5);
  const lightC = new THREE.PointLight(0xfffbeb, isDark ? 2.4 : 1.3, 28, 1.0);
  lightC.position.set(0, H - 0.6, 4.5);
  group.add(lightA, lightB, lightC);
  if (envRefs?.lampLights) {
    envRefs.lampLights.push(lightA, lightB, lightC);
  }

  // 1. Floor & Ceiling
  const floorTex = createTileFloorTexture(isDark);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  floor.userData.isGround = true;
  group.add(floor);
  groundTargets.push(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: isDark ? 0x1e293b : 0xf8fafc, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Ceiling LED light strips
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  [-5.5, 0, 5.5].forEach((lx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, D - 3), stripMat);
    strip.position.set(lx, H - 0.06, 0);
    group.add(strip);
  });

  // Walls
  const wallMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x334155 : 0xe2e8f0, roughness: 0.86 });
  const accentWallMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.7 });

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), wallMat);
  northWall.position.set(0, H / 2, -halfD);
  group.add(northWall);

  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, D), wallMat);
  westWall.position.set(-halfW, H / 2, 0);
  group.add(westWall);

  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, D), wallMat);
  eastWall.position.set(halfW, H / 2, 0);
  group.add(eastWall);

  // South outer wall (solid with main entrance/exit opening at center x=0)
  const southSegments = [
    [-6.5, 9.0], // -11.0 to -2.0
    [6.5, 9.0]   // +2.0 to +11.0
  ];
  southSegments.forEach(([sx, sw]) => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(sw, H, 0.3), wallMat);
    seg.position.set(sx, H / 2, halfD);
    group.add(seg);
  });
  const southHeader = new THREE.Mesh(new THREE.BoxGeometry(W, 1.4, 0.34), accentWallMat);
  southHeader.position.set(0, H - 0.7, halfD);
  group.add(southHeader);

  // Outer wall colliders
  boxColliders.push(
    { minX: -halfW - 0.5, maxX: halfW + 0.5, minZ: -halfD - 0.5, maxZ: -halfD + 0.35 },
    { minX: -halfW - 0.5, maxX: -halfW + 0.35, minZ: -halfD, maxZ: halfD },
    { minX: halfW - 0.35, maxX: halfW + 0.5, minZ: -halfD, maxZ: halfD },
    { minX: -halfW - 0.5, maxX: halfW + 0.5, minZ: halfD - 0.25, maxZ: halfD + 1.0 }
  );

  // Glass Partition Wall at z = 5.2 separating Outer Buffer Lobby (z > 5.2) from Inner Sales Floor (z < 5.2)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
    metalness: 0.2
  });
  const partitionBaseMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 });
  const partitionSegments = [
    [-8.65, 4.7], // -11.0 to -6.3
    [0, 6.6],     // -3.3 to +3.3
    [8.65, 4.7]   // +6.3 to +11.0
  ];
  partitionSegments.forEach(([px, pw]) => {
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.05, 0.2), partitionBaseMat);
    lowWall.position.set(px, 0.525, 5.2);
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.75, 0.08), glassMat);
    glassPane.position.set(px, 1.925, 5.2);
    group.add(lowWall, glassPane);
    boxColliders.push({ minX: px - pw / 2, maxX: px + pw / 2, minZ: 5.02, maxZ: 5.38 });
  });

  // 2. Sensor Sliding Doors on the z = 5.2 Partition (Entrance at +4.8, Checkout Exit at -4.8)
  const sensorDoors = [];
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });

  (worldManifest.sensorDoors || []).forEach((sd) => {
    const [dx, dz] = sd.position;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(dx, 0, dz);

    const leafW = sd.width / 2;
    const leafH = 2.75;
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.08), glassMat);
    leftLeaf.position.set(-leafW / 2, leafH / 2, 0);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.08), glassMat);
    rightLeaf.position.set(leafW / 2, leafH / 2, 0);

    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(sd.width + 0.4, 0.28, 0.28), doorFrameMat);
    headerBar.position.set(0, leafH + 0.14, 0);

    const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), ledMat);
    led.position.set(0, leafH + 0.16, 0.16);

    const signTex = createSignCanvasTexture(sd.labelZh, sd.labelEn, sd.kind === 'entrance' ? '#059669' : '#d97706', '#ffffff');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.62), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, leafH + 0.68, 0.16);

    const signBack = sign.clone();
    signBack.rotation.y = Math.PI;
    signBack.position.z = -0.16;

    doorGroup.add(leftLeaf, rightLeaf, headerBar, led, sign, signBack);
    group.add(doorGroup);

    const collider = {
      minX: dx - sd.width / 2,
      maxX: dx + sd.width / 2,
      minZ: dz - 0.22,
      maxZ: dz + 0.22,
      disabled: false
    };
    boxColliders.push(collider);

    sensorDoors.push({
      cfg: sd,
      leftLeaf,
      rightLeaf,
      leafW,
      ledMat,
      collider,
      openProgress: 0,
      wasOpen: false
    });
  });

  // 3. Outer Lobby Cart Bay ([5.0, 7.9]) — clickable parked carts
  if (worldManifest.cartStation) {
    const [cx, cz] = worldManifest.cartStation.position;
    const bayPad = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7 })
    );
    bayPad.position.set(cx, 0.02, cz);
    bayPad.userData = { actionType: 'cart_station' };
    group.add(bayPad);
    interactiveMeshes.push(bayPad);

    const markCart = (cObj) => {
      cObj.traverse((ch) => {
        if (ch.isMesh) {
          ch.userData = { actionType: 'cart_station' };
          interactiveMeshes.push(ch);
        }
      });
    };

    const parked1 = createShoppingCartMesh();
    parked1.position.set(cx - 0.48, 0, cz);
    parked1.rotation.y = Math.PI;
    markCart(parked1);
    group.add(parked1);

    const parked2 = createShoppingCartMesh();
    parked2.position.set(cx + 0.48, 0, cz);
    parked2.rotation.y = Math.PI;
    markCart(parked2);
    group.add(parked2);
  }

  // 4. Inner Sales Floor: 12-Month Seasonal Promo Island ([4.2, 1.8])
  const seasonTheme = getSupermarketSeasonTheme(options.seasonMonthOverride);
  const promoGroup = new THREE.Group();
  promoGroup.position.set(4.2, 0, 1.8);
  const promoBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.7, 0.9, 20),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  promoBase.position.y = 0.45;
  promoGroup.add(promoBase);
  promoGroup.add(buildSeasonalCenterpiece(seasonTheme));
  markProp(promoGroup, 'supermarket_seasonal_promo');
  group.add(promoGroup);
  boxColliders.push({ minX: 2.5, maxX: 5.9, minZ: 0.1, maxZ: 3.5 });

  if (propAnchors.has('supermarket_seasonal_promo')) {
    const cur = propAnchors.get('supermarket_seasonal_promo');
    propAnchors.set('supermarket_seasonal_promo', {
      ...cur,
      icon: seasonTheme.icon,
      nameZh: seasonTheme.nameZh,
      nameEn: seasonTheme.nameEn,
      sentenceEn: seasonTheme.sentenceEn,
      sentenceZh: seasonTheme.sentenceZh
    });
  }

  // 5. Outer Lobby: Customer Service Center ([8.6, 8.2])
  const svcGroup = new THREE.Group();
  svcGroup.position.set(8.6, 0, 8.2);
  const svcDesk = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.05, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 })
  );
  svcDesk.position.y = 0.525;
  const svcTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.1, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  svcTop.position.y = 1.08;
  const svcSignTex = createSignCanvasTexture('顧客服務中心', 'SERVICE CENTER', '#0284c7', '#fde047');
  const svcSign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.65), new THREE.MeshBasicMaterial({ map: svcSignTex }));
  svcSign.position.set(0, 2.2, 0);
  svcSign.rotation.y = -Math.PI / 6;
  svcGroup.add(svcDesk, svcTop, svcSign);
  markProp(svcGroup, 'supermarket_service_center');
  group.add(svcGroup);
  boxColliders.push({ minX: 7.2, maxX: 10.0, minZ: 7.5, maxZ: 8.9 });

  // 6. Inner Sales Floor Checkout Counters ([-5.8, 3.2] & [-8.3, 3.2])
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });
  [-5.8, -8.3].forEach((cx, idx) => {
    const lane = new THREE.Group();
    lane.position.set(cx, 0, 3.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 2.6), counterMat);
    body.position.y = 0.475;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 2.0), beltMat);
    belt.position.set(0, 0.98, -0.1);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
    pole.position.set(0.35, 1.6, 0.85);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.28, 0.38),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x22c55e : 0xfbbf24 })
    );
    lamp.position.set(0.35, 2.3, 0.85);
    lane.add(body, belt, pole, lamp);
    group.add(lane);
    boxColliders.push({ minX: cx - 0.65, maxX: cx + 0.65, minZ: 1.8, maxZ: 4.6 });
  });

  // 7. Center Gondola Aisles (Snacks & Pantry)
  const buildGondola = (gx, gz, propId, shelfColors) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.9, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
    );
    spine.position.y = 0.95;
    g.add(spine);

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        const c = shelfColors[(row + col) % shelfColors.length];
        const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 });
        [-0.72, 0.72].forEach((ox) => {
          const item = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.55), mat);
          item.position.set(ox, 0.45 + row * 0.55, -2.1 + col * 0.84);
          g.add(item);
        });
      }
    }
    markProp(g, propId);
    group.add(g);
    boxColliders.push({ minX: gx - 0.92, maxX: gx + 0.92, minZ: gz - 2.8, maxZ: gz + 2.8 });
  };

  buildGondola(2.4, -3.2, 'supermarket_snacks_aisle', [0xef4444, 0xf59e0b, 0x3b82f6, 0xec4899]);
  buildGondola(-2.4, -3.2, 'supermarket_pantry_aisle', [0x10b981, 0xd97706, 0x6366f1, 0xf97316]);

  // 8. East Wall Fresh Produce (Fruits & Veggies)
  const buildProduceStand = (px, pz, propId, itemColors) => {
    const stand = new THREE.Group();
    stand.position.set(px, 0, pz);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.95, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    );
    base.position.y = 0.475;
    stand.add(base);
    for (let i = 0; i < 6; i++) {
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color: itemColors[i % itemColors.length], roughness: 0.45 })
      );
      fruit.position.set(-0.25 + (i % 2) * 0.45, 1.05, -1.1 + Math.floor(i / 2) * 1.1);
      stand.add(fruit);
    }
    markProp(stand, propId);
    group.add(stand);
    boxColliders.push({ minX: px - 0.9, maxX: px + 0.9, minZ: pz - 1.8, maxZ: pz + 1.8 });
  };

  buildProduceStand(9.7, -0.5, 'supermarket_fruits', [0xef4444, 0xfacc15, 0xf97316]);
  buildProduceStand(9.7, -5.2, 'supermarket_veggies', [0x22c55e, 0x16a34a, 0xef4444]);

  // 9. North Wall Chillers & Freezers
  const buildFridgeBank = (fx, fz, propId, isFreezer) => {
    const bank = new THREE.Group();
    bank.position.set(fx, 0, fz);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.6, 1.3),
      new THREE.MeshStandardMaterial({ color: isFreezer ? 0x0284c7 : 0x059669, roughness: 0.4 })
    );
    frame.position.y = 1.3;
    bank.add(frame);

    const interior = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.0, 0.15),
      new THREE.MeshBasicMaterial({ color: isFreezer ? 0xbae6fd : 0xe0f2fe })
    );
    interior.position.set(0, 1.35, 0.62);
    bank.add(interior);

    if (isFreezer) {
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 2.0, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.32, roughness: 0.1 })
      );
      glass.position.set(0, 1.35, 0.72);
      bank.add(glass);
    }
    markProp(bank, propId);
    group.add(bank);
    boxColliders.push({ minX: fx - 2.9, maxX: fx + 2.9, minZ: fz - 0.8, maxZ: fz + 0.85 });
  };

  buildFridgeBank(3.2, -10.1, 'supermarket_dairy_fridge', false);
  buildFridgeBank(-3.6, -10.1, 'supermarket_frozen_fridge', true);

  // 10. West Wall Bakery
  const bakery = new THREE.Group();
  bakery.position.set(-9.7, 0, -3.2);
  const bakeryCounter = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.1, 4.2),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 })
  );
  bakeryCounter.position.y = 0.55;
  bakery.add(bakeryCounter);
  for (let i = 0; i < 4; i++) {
    const loaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 })
    );
    loaf.scale.set(0.8, 0.7, 1.3);
    loaf.position.set(0.15, 1.2, -1.35 + i * 0.9);
    bakery.add(loaf);
  }
  markProp(bakery, 'supermarket_bakery');
  group.add(bakery);
  boxColliders.push({ minX: -10.6, maxX: -8.8, minZ: -5.4, maxZ: -1.0 });

  // 11. Outer Lobby Rest Tables & Chairs
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
  [
    [-6.3, 7.6],
    [-6.3, 9.2]
  ].forEach(([tx, tz]) => {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), tableMat);
    top.position.set(tx, 0.72, tz);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.7, 10), legMat);
    ped.position.set(tx, 0.35, tz);
    group.add(top, ped);
    boxColliders.push({ minX: tx - 0.65, maxX: tx + 0.65, minZ: tz - 0.65, maxZ: tz + 0.65 });
  });

  (worldManifest.seats || []).forEach((s) => {
    const chair = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    chair.position.set(s.position[0], 0.225, s.position[1]);
    group.add(chair);
  });

  // 12. Counter NPC (Manager Bear)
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
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: pCfg.headColor }));
    earL.position.set(-0.2, 1.7, 0);
    const earR = earL.clone();
    earR.position.x = 0.2;
    npcMesh.add(pBody, pHead, earL, earR);
    npcMesh.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { actionType: 'principal_indoor', locationId: pCfg.locationId };
        interactiveMeshes.push(obj);
      }
    });

    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(pCfg.triggerRadius - 0.14, pCfg.triggerRadius, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    pRing.rotation.x = -Math.PI / 2;
    pRing.position.y = 0.04;
    pGroup.add(npcMesh, pRing);
    pGroup.position.set(pCfg.startPosition[0], 0, pCfg.startPosition[1]);
    group.add(pGroup);
    principal = { group: pGroup, mesh: npcMesh, ring: pRing, cfg: pCfg, stationary: true };
  }

  // 13. Ambient Customer NPCs + Customer Service Staff
  const customerNpcs = (worldManifest.customers || []).map((c, idx) => {
    const doll = createPaperDollAvatar(c.outfit, { castShadow: false, useShadowDisc: true });
    doll.position.set(c.position[0], 0, c.position[1]);
    doll.rotation.y = c.yaw || 0;
    group.add(doll);
    return { id: c.id, doll, phaseOffset: idx * 1.4 };
  });

  const serviceStaff = createPaperDollAvatar({
    skin: 'warm',
    hairStyle: 'bun',
    hairColor: '#1e293b',
    topStyle: 'vest',
    topColor: '#0284c7',
    bottomStyle: 'pants',
    bottomColor: '#0f172a',
    shoeColor: '#1e293b',
    hat: 'none',
    accessory: 'glasses'
  }, { castShadow: false, useShadowDisc: true });
  serviceStaff.position.set(8.6, 0, 9.5);
  serviceStaff.rotation.y = Math.PI;
  group.add(serviceStaff);
  customerNpcs.push({ id: 'supermarket_service_staff', doll: serviceStaff, phaseOffset: 2.1 });

  // 14. Exit Door Mat at Checkout Exit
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
    envRefs.scene.background = new THREE.Color(isDark ? 0x0f172a : 0xdbeafe);
    envRefs.scene.fog = null;
  }

  return {
    group,
    boxColliders,
    groundTargets,
    interactiveMeshes,
    propAnchors,
    seats: worldManifest.seats || [],
    exitMat,
    principal,
    visitingTeacher: null,
    customerNpcs,
    sensorDoors,
    updateAnimation: (tSec, dt, playerPos) => {
      customerNpcs.forEach((c) => {
        animatePaperDollLimbs(c.doll, { isMoving: false, walkPhase: (tSec + c.phaseOffset) * 0.9, isSeated: false });
      });
      if (playerPos) {
        sensorDoors.forEach((sd) => {
          const [dx, dz] = sd.cfg.position;
          const inX = Math.abs(playerPos.x - dx) <= 1.85;
          const inZ = Math.abs(playerPos.z - dz) <= (sd.cfg.triggerRadius || 2.8);
          const correctSide = sd.cfg.kind === 'exit'
            ? playerPos.z <= dz + 0.35
            : playerPos.z >= dz - 0.85;
          const shouldOpen = inX && inZ && correctSide;
          const target = shouldOpen ? 1 : 0;
          sd.openProgress += (target - sd.openProgress) * Math.min(1, dt * 5.2);
          const slideOffset = sd.openProgress * (sd.leafW * 0.92);
          sd.leftLeaf.position.x = -(sd.leafW / 2) - slideOffset;
          sd.rightLeaf.position.x = (sd.leafW / 2) + slideOffset;
          sd.ledMat.color.setHex(shouldOpen ? 0x22c55e : 0x38bdf8);
          sd.collider.disabled = sd.openProgress >= 0.72;
        });
      }
    }
  };
}
