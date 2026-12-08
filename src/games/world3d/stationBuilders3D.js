import * as THREE from 'three';
import { createStylizedCharacter } from './townBuilders3D';
import { createPaperDollAvatar } from './avatarBuilder3D';

/**
 * Procedural 3D Wutai Bus Station Interior Builder (霧臺客運站 3D).
 * Open-aisle transit hall (supports Tag chase with allowInTag: true),
 * featuring Ticket Booth with Station Master Eagle, Timetable Board,
 * World Postcard Kiosk, Green Wutai Shuttle Bus, Bicycle Rack,
 * waiting benches, and 2 non-blocking travelers.
 */

function createStationSignTexture(titleEn, titleZh, bgHex = '#7c2d12', borderHex = '#fb923c') {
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
  ctx.fillStyle = '#ffedd5';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(titleEn, 256, 68);

  ctx.fillStyle = '#fdba74';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(titleZh, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTimetableTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = '#fb923c';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('WUTAI BUS & TRAVEL TIMETABLE  霧臺客運時刻表', 32, 48);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('08:00  Wutai -> Guchuan Bridge -> Pingtung   [ON TIME]', 32, 108);
  ctx.fillStyle = '#34d399';
  ctx.fillText('10:30  Wutai -> Kaohsiung Express (by train) [ON TIME]', 32, 158);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('13:30  Mountain Bike Trail Shuttle (by bike) [BOARDING]', 32, 208);
  ctx.fillStyle = '#f472b6';
  ctx.fillText('16:00  International Flight -> Sydney Opera  [GATE A]', 32, 258);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStationInterior(manifest, envRefs, isDark) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];
  const interactiveMeshes = [];
  const seats = [];
  const customers = [];

  const { width: rw, depth: rd, height: rh } = manifest.roomSize;
  const halfW = rw / 2;
  const halfD = rd / 2;

  // Warm transit hall lights (always bright indoors)
  const indoorFill = new THREE.AmbientLight(0xfff7ed, isDark ? 0.7 : 0.42);
  const lightA = new THREE.PointLight(0xfff1dc, isDark ? 2.5 : 1.35, 28, 1.0);
  lightA.position.set(-3.5, rh - 0.6, -1.5);
  const lightB = new THREE.PointLight(0xfff1dc, isDark ? 2.4 : 1.3, 28, 1.0);
  lightB.position.set(4.0, rh - 0.6, 1.5);
  group.add(indoorFill, lightA, lightB);

  // 1. Terrazzo Station Floor + Yellow Tactile Platform Strip
  const floorGeo = new THREE.PlaneGeometry(rw, rd);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72 })
  );
  floor.receiveShadow = true;
  floor.name = 'walkable_ground';
  group.add(floor);
  groundTargets.push(floor);

  // Platform asphalt bay on East side + yellow safety line
  const bayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  const bay = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 11.6), bayMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(6.4, 0.014, -0.4);
  bay.receiveShadow = true;
  group.add(bay);
  groundTargets.push(bay);

  const yellowLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 11.6),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
  );
  yellowLine.rotation.x = -Math.PI / 2;
  yellowLine.position.set(4.05, 0.018, -0.4);
  group.add(yellowLine);
  groundTargets.push(yellowLine);

  // 2. Single-sided Perimeter Walls
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.82, side: THREE.FrontSide });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.75, side: THREE.FrontSide });
  const addWall = (w, h, pos, rotY) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    wall.position.set(pos[0], h / 2, pos[2]);
    wall.rotation.y = rotY;
    group.add(wall);

    const trim = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.95), trimMat);
    trim.position.set(pos[0] + Math.sin(rotY) * 0.015, 0.475, pos[2] + Math.cos(rotY) * 0.015);
    trim.rotation.y = rotY;
    group.add(trim);
  };
  addWall(rw, rh, [0, 0, -halfD], 0);
  addWall(rw, rh, [0, 0, halfD], Math.PI);
  addWall(rd, rh, [-halfW, 0, 0], Math.PI / 2);
  addWall(rd, rh, [halfW, 0, 0], -Math.PI / 2);

  // Station Banner Sign
  const stationSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.3),
    new THREE.MeshBasicMaterial({ map: createStationSignTexture('WUTAI BUS STATION', '霧臺客運總站') })
  );
  stationSign.position.set(-5.2, 3.8, -halfD + 0.04);
  group.add(stationSign);

  // Giant Timetable Board on North Wall
  const timetable = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 2.3),
    new THREE.MeshBasicMaterial({ map: createTimetableTexture() })
  );
  timetable.position.set(0.6, 2.35, -halfD + 0.05);
  group.add(timetable);

  // 3. Exit Door Archway & Mat (South Center — keeps 3rd-person camera view clear)
  const ex = manifest.exitDoor;
  const doorGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 });
  [-1.2, 1.2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), postMat);
    post.position.set(px, 1.35, 0);
    doorGroup.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.26, 0.2), postMat);
  doorHeader.position.set(0, 2.8, 0);
  const exitMat = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1.25),
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(0, 0.025, -0.45);
  exitMat.userData = { actionType: 'exit_indoor' };
  interactiveMeshes.push(exitMat);
  doorGroup.add(doorHeader, exitMat);
  doorGroup.position.set(ex.position[0], 0, ex.position[1] + 0.35);
  group.add(doorGroup);

  // 4. Ticket Booth & Station Master Eagle (North-West)
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
  const boothTopMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.45 });
  const frontDesk = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 0.85), boothMat);
  frontDesk.position.set(-5.2, 0.525, -3.35);
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.1, 0.95), boothTopMat);
  frontTop.position.set(-5.2, 1.08, -3.35);
  const sideDesk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 2.2), boothMat);
  sideDesk.position.set(-3.1, 0.525, -4.8);
  group.add(frontDesk, frontTop, sideDesk);
  boxColliders.push(
    { minX: -7.1, maxX: -3.3, minZ: -3.85, maxZ: -2.85 },
    { minX: -3.6, maxX: -2.6, minZ: -5.95, maxZ: -3.65 }
  );

  const npcCfg = manifest.counterNpc;
  const principalGroup = new THREE.Group();
  principalGroup.position.set(npcCfg.startPosition[0], 0, npcCfg.startPosition[1]);

  const pRingGeo = new THREE.RingGeometry(npcCfg.triggerRadius - 0.22, npcCfg.triggerRadius, 32);
  pRingGeo.rotateX(-Math.PI / 2);
  const pRing = new THREE.Mesh(
    pRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  pRing.position.y = 0.06;
  principalGroup.add(pRing);

  const eagleMesh = createStylizedCharacter({
    bodyColor: npcCfg.bodyColor,
    headColor: npcCfg.headColor,
    accentColor: npcCfg.accentColor,
    hasHat: true,
    locationId: npcCfg.locationId
  });
  eagleMesh.traverse((o) => {
    if (o.isMesh) {
      o.userData = { locationId: npcCfg.locationId };
      interactiveMeshes.push(o);
    }
  });
  principalGroup.add(eagleMesh);
  group.add(principalGroup);

  // 5. World Postcard & Metro Card Kiosk (West Wall)
  const kioskBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 2.1, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
  );
  kioskBody.position.set(-8.3, 1.05, 0.2);
  const kioskScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.9, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45 })
  );
  kioskScreen.position.set(-7.88, 1.35, 0.2);
  group.add(kioskBody, kioskScreen);
  boxColliders.push({ minX: -8.8, maxX: -7.7, minZ: -0.8, maxZ: 1.2 });

  // 6. Green Wutai Shuttle Bus (East Platform)
  const busGroup = new THREE.Group();
  const busBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.0, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 })
  );
  busBody.position.y = 1.35;
  const busStripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.26, 0.35, 5.24),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 })
  );
  busStripe.position.y = 1.05;
  const busWindow = new THREE.Mesh(
    new THREE.BoxGeometry(2.24, 0.65, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.2, roughness: 0.2 })
  );
  busWindow.position.y = 1.8;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  [
    [-1.0, 0.42, -1.6],
    [1.0, 0.42, -1.6],
    [-1.0, 0.42, 1.6],
    [1.0, 0.42, 1.6]
  ].forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, wy, wz);
    busGroup.add(wheel);
  });
  busGroup.add(busBody, busStripe, busWindow);
  busGroup.position.set(6.4, 0, -1.4);
  group.add(busGroup);
  boxColliders.push({ minX: 5.15, maxX: 7.7, minZ: -4.15, maxZ: 1.35 });

  // 7. Mountain Bicycle Rack (South-East)
  const rackBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.65, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.4 })
  );
  rackBar.position.set(6.7, 0.325, 3.6);
  group.add(rackBar);
  [2.9, 4.2].forEach((bz, idx) => {
    const bikeColor = idx === 0 ? 0xf97316 : 0x0ea5e9;
    const bikeFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.45, 0.14),
      new THREE.MeshStandardMaterial({ color: bikeColor, roughness: 0.45 })
    );
    bikeFrame.position.set(6.2, 0.55, bz);
    const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 14), wheelMat);
    w1.position.set(5.75, 0.3, bz);
    const w2 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 14), wheelMat);
    w2.position.set(6.65, 0.3, bz);
    group.add(bikeFrame, w1, w2);
  });
  boxColliders.push({ minX: 5.3, maxX: 7.2, minZ: 2.3, maxZ: 4.8 });

  // 8. Sittable Waiting Benches (South-West)
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
  const benchFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.45 });
  (manifest.seats || []).forEach((s) => {
    const bg = new THREE.Group();
    const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.62), benchWoodMat);
    seatMesh.position.y = s.seatHeight;
    const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.1), benchWoodMat);
    backMesh.position.set(0, s.seatHeight + 0.28, -0.26);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, s.seatHeight, 0.5), benchFrameMat);
    legL.position.set(-0.38, s.seatHeight / 2, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.08, s.seatHeight, 0.5), benchFrameMat);
    legR.position.set(0.38, s.seatHeight / 2, 0);
    bg.add(seatMesh, backMesh, legL, legR);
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
  addPropHotspot('station_timetable', [5.0, 2.3, 0.8], [0.6, 2.2, -6.5]);
  addPropHotspot('station_postcard_kiosk', [1.1, 2.2, 2.0], [-7.9, 1.1, 0.2]);
  addPropHotspot('station_wutai_bus', [2.6, 2.4, 5.5], [6.4, 1.2, -1.4]);
  addPropHotspot('station_bike_rack', [1.9, 1.2, 2.5], [6.2, 0.6, 3.6]);

  // 10. Non-blocking Ambient Travelers + Suitcases
  const suitcase = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.6, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 })
  );
  suitcase.position.set(-5.8, 0.3, 2.5);
  group.add(suitcase);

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
      phase: idx * 1.9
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
      mesh: eagleMesh,
      ring: pRing,
      stationary: true
    },
    visitingTeacher: null,
    blackboards: []
  };
}
