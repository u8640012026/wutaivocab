import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Generates a realistic warm Sydney sandstone / coastal flagstone CanvasTexture
 * with subtle mineral grain and stone block seams.
 */
function createSandstonePromenadeTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c8b89a';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() * 2.2;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,232,0.16)' : 'rgba(110,92,68,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const rows = 8;
  const rowH = size / rows;
  ctx.strokeStyle = 'rgba(92, 78, 58, 0.32)';
  ctx.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 15);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a weathered timber plank CanvasTexture for the Circular Quay ferry pier.
 */
function createPierWoodTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7c5c42';
  ctx.fillRect(0, 0, size, size);

  const planks = 12;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const delta = (Math.random() - 0.5) * 18;
    ctx.fillStyle = `rgb(${120 + delta}, ${88 + delta * 0.8}, ${62 + delta * 0.6})`;
    ctx.fillRect(0, y + 1, size, ph - 2);
    ctx.fillStyle = 'rgba(35,24,16,0.45)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates warm speckled Sydney pink-grey granite texture for the Opera House podium & steps.
 */
function createGranitePodiumTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b99f93';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const pick = Math.random();
    ctx.fillStyle = pick < 0.35
      ? 'rgba(235, 214, 204, 0.28)'
      : pick < 0.7
      ? 'rgba(110, 92, 86, 0.28)'
      : 'rgba(65, 58, 56, 0.22)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  ctx.strokeStyle = 'rgba(72, 58, 52, 0.25)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the granite podium & forecourt steps and mounts V3 smoothed exterior GLB
 * with calibrated scale (~0.40x) and outer-wall collision.
 */
function buildV3OperaOnPodium(worldManifest, group, boxColliders, { onProgress, onLoaded, onError }) {
  const graniteTex = createGranitePodiumTexture();
  const graniteMat = new THREE.MeshStandardMaterial({
    map: graniteTex,
    roughness: 0.85,
    metalness: 0.04
  });

  // Monumental Granite Terrace Base (y = 0 -> 2.15m) matching V3 terrace proportions
  const podiumMain = new THREE.Mesh(new THREE.BoxGeometry(39.6, 2.15, 48.0), graniteMat);
  podiumMain.position.set(0, 1.075, 2.0);
  podiumMain.castShadow = true;
  podiumMain.receiveShadow = true;
  group.add(podiumMain);

  // Broad Monumental Forecourt Staircase facing South (+Z) toward Circular Quay
  const stepCount = 12;
  for (let s = 0; s < stepCount; s++) {
    const t = s / stepCount;
    const stepH = 2.15 / stepCount;
    const stepD = 7.6 - t * 6.4;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(34, stepH, stepD), graniteMat);
    stepMesh.position.set(0, stepH * (s + 0.5), 26.0 + stepD * 0.5);
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
  }

  // Outer-wall collision box: avatar can walk all around the boardwalk & approach steps,
  // and stops cleanly outside the building walls & entrance.
  boxColliders.push({ minX: -20.2, maxX: 20.2, minZ: -22.2, maxZ: 26.8 });

  let disposed = false;
  const gltfLoader = new GLTFLoader();

  gltfLoader.load(
    worldManifest.modelUrl,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;

      // Calibrated V3 scale (0.40x): ~39.2m wide x ~47.1m deep x ~18.45m tall (~10x avatar height)
      model.scale.setScalar(0.40);
      model.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);

      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z - 2.0;
      // Ground flush onto the 2.15m granite terrace
      model.position.y -= scaledBox.min.y - 2.10;

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material.envMapIntensity = 1.1;
          }
        }
      });

      group.add(model);
      onProgress?.(100);
      onLoaded?.();
    },
    (xhr) => {
      if (disposed) return;
      if (xhr.lengthComputable && xhr.total > 0) {
        onProgress?.(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
      }
    },
    (err) => {
      if (disposed) return;
      console.error('[Sydney3D] Failed to load V3 Opera House GLB:', err);
      onError?.(err);
    }
  );

  return () => {
    disposed = true;
  };
}

/**
 * Adds V3-inspired harbour benches & coastal palm planters along the promenade.
 */
function buildPromenadeFurniture(group, boxColliders) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.78 });
  const planterMat = new THREE.MeshStandardMaterial({ color: 0xa69478, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });

  const palmSpots = [
    [-31, 24],
    [-31, 0],
    [-31, -24],
    [31, 24],
    [31, 0],
    [31, -24]
  ];

  palmSpots.forEach(([px, pz]) => {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 0.6, 12), planterMat);
    planter.position.set(px, 0.3, pz);
    planter.receiveShadow = true;
    group.add(planter);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.8, 8), trunkMat);
    trunk.position.set(px, 2.2, pz);
    trunk.castShadow = true;
    group.add(trunk);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 5), leafMat);
      frond.position.set(px + Math.cos(angle) * 0.9, 4.1, pz + Math.sin(angle) * 0.9);
      frond.rotation.z = -Math.cos(angle) * 0.85;
      frond.rotation.x = Math.sin(angle) * 0.85;
      group.add(frond);
    }

    boxColliders.push({ minX: px - 1.5, maxX: px + 1.5, minZ: pz - 1.5, maxZ: pz + 1.5 });
  });

  // Harbour waterfront benches
  const benchSpots = [
    [-16, 36, 0],
    [16, 36, 0],
    [-34.5, 12, Math.PI / 2],
    [34.5, 12, -Math.PI / 2]
  ];
  benchSpots.forEach(([bx, bz, rotY]) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.55), woodMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.08), woodMat);
    back.position.set(0, 0.72, -0.24);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.48), ironMat);
    legL.position.set(-0.85, 0.225, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.48), ironMat);
    legR.position.set(0.85, 0.225, 0);
    bench.add(seat, back, legL, legR);
    group.add(bench);
  });
}

/**
 * Animated Sydney Harbour water shader with day/night colour shift and sun/moon shimmer.
 */
function createHarbourWater(isDark) {
  const uniforms = {
    uTime: { value: 0 },
    uIsDark: { value: isDark ? 1.0 : 0.0 },
    uSunDir: { value: new THREE.Vector3(-0.59, 0.54, 0.58).normalize() }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.16 + uTime * 1.15) * 0.09;
        float w2 = cos(pos.z * 0.21 + uTime * 0.92) * 0.07;
        pos.y += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIsDark;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float nx = cos(vWorldPos.x * 0.24 + uTime * 1.3) * 0.12 + sin(vWorldPos.z * 0.35 - uTime * 0.9) * 0.08;
        float nz = sin(vWorldPos.z * 0.28 + uTime * 1.1) * 0.12 + cos(vWorldPos.x * 0.31 + uTime * 0.8) * 0.08;
        vec3 normal = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

        vec3 dayDeep = vec3(0.03, 0.25, 0.42);
        vec3 dayShallow = vec3(0.07, 0.48, 0.62);
        vec3 daySky = vec3(0.58, 0.82, 0.96);

        vec3 nightDeep = vec3(0.02, 0.06, 0.14);
        vec3 nightShallow = vec3(0.04, 0.12, 0.24);
        vec3 nightSky = vec3(0.10, 0.16, 0.30);

        vec3 deepCol = mix(dayDeep, nightDeep, uIsDark);
        vec3 shallowCol = mix(dayShallow, nightShallow, uIsDark);
        vec3 skyCol = mix(daySky, nightSky, uIsDark);

        float dist = length(vWorldPos.xz);
        float shoreBlend = smoothstep(34.0, 100.0, dist);
        vec3 baseCol = mix(shallowCol, deepCol, shoreBlend) + vWave * 0.18;
        vec3 col = mix(baseCol, skyCol, fresnel * 0.55);

        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 72.0);
        vec3 glintCol = mix(vec3(1.0, 0.96, 0.84), vec3(0.85, 0.72, 0.45), uIsDark);
        col += glintCol * spec * mix(0.85, 0.45, uIsDark);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const geo = new THREE.PlaneGeometry(560, 560, 64, 64);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.78;
  return { mesh, uniforms };
}

/**
 * Adds a distant Sydney Harbour Bridge steel arch & city skyline silhouette
 * across the northern bay for authentic harbour horizon depth.
 */
function buildDistantHarbourHorizon(group) {
  const horizonGroup = new THREE.Group();

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-72, 0, -145);
  bridgeGroup.rotation.y = 0.42;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.75,
    metalness: 0.45
  });
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.85
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(92, 1.8, 5.5), steelMat);
  deck.position.y = 10;
  bridgeGroup.add(deck);

  [-32, 32].forEach((px) => {
    [-2.4, 2.4].forEach((pz) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 24, 3.2), pylonMat);
      pylon.position.set(px, 11.5, pz);
      bridgeGroup.add(pylon);
    });
  });

  const archSegments = 18;
  for (let i = 0; i < archSegments; i++) {
    const t0 = i / archSegments;
    const t1 = (i + 1) / archSegments;
    const x0 = -30 + t0 * 60;
    const x1 = -30 + t1 * 60;
    const y0 = 10 + Math.sin(t0 * Math.PI) * 19;
    const y1 = 10 + Math.sin(t1 * Math.PI) * 19;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, 1.3, 4.4), steelMat);
    seg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    seg.rotation.z = Math.atan2(dy, dx);
    bridgeGroup.add(seg);
  }

  horizonGroup.add(bridgeGroup);

  const skylineMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const towers = [
    [-115, -175, 9, 26, 9],
    [-98, -182, 11, 34, 10],
    [-82, -178, 8, 22, 8],
    [45, -185, 10, 28, 10],
    [62, -180, 12, 38, 11],
    [82, -188, 9, 24, 9]
  ];
  towers.forEach(([x, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
    m.position.set(x, h * 0.5 - 1, z);
    horizonGroup.add(m);
  });

  group.add(horizonGroup);
}

/**
 * Builds the Sydney Opera House Harbour 3D scene with V3 smoothed exterior GLB.
 */
export function buildSydneyOperaScene(worldManifest, envRefs, isDark, { onProgress, onLoaded, onError } = {}) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];

  const sandstoneTex = createSandstonePromenadeTexture();
  const pierWoodTex = createPierWoodTexture();

  // 1. Walkable Sandstone Waterfront Promenade (Peninsula Deck: 78m x 82m)
  const deckW = 78;
  const deckD = 82;
  const deckCenterZ = 4;
  const deckGeo = new THREE.BoxGeometry(deckW, 1.4, deckD);
  const deckMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    roughness: 0.88,
    metalness: 0.04
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(0, -0.7, deckCenterZ);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);
  groundTargets.push(deckMesh);

  // Seawall coping & railings around the peninsula (natural boundary)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x9c8b70, roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const minX = -deckW / 2 + 0.5;
  const maxX = deckW / 2 - 0.5;
  const minZ = deckCenterZ - deckD / 2 + 0.5;
  const maxZ = deckCenterZ + deckD / 2 - 0.5;

  const addRailingRun = (x1, z1, x2, z2) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, len), wallMat);
    curb.position.set((x1 + x2) * 0.5, 0.18, (z1 + z2) * 0.5);
    curb.rotation.y = angle;
    curb.receiveShadow = true;
    group.add(curb);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, len), railMat);
    topRail.position.set((x1 + x2) * 0.5, 0.98, (z1 + z2) * 0.5);
    topRail.rotation.y = angle;
    group.add(topRail);

    const posts = Math.max(2, Math.floor(len / 4));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), railMat);
      post.position.set(x1 + dx * t, 0.62, z1 + dz * t);
      group.add(post);
    }
  };

  addRailingRun(minX, minZ, maxX, minZ);
  addRailingRun(minX, minZ, minX, maxZ);
  addRailingRun(maxX, minZ, maxX, maxZ);
  addRailingRun(minX, maxZ, -4.6, maxZ);
  addRailingRun(4.6, maxZ, maxX, maxZ);

  // 2. South Ferry Pier (Return Teleport Point to Wutai Town)
  const pierMat = new THREE.MeshStandardMaterial({ map: pierWoodTex, roughness: 0.85 });
  const pierMesh = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.35, 10), pierMat);
  pierMesh.position.set(0, -0.66, 43);
  pierMesh.receiveShadow = true;
  group.add(pierMesh);
  groundTargets.push(pierMesh);

  [[-3.9, 40], [3.9, 40], [-3.9, 46.5], [3.9, 46.5]].forEach(([bx, bz]) => {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.72, 10), railMat);
    bollard.position.set(bx, 0.36, bz);
    group.add(bollard);
  });

  const portalMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });
  const portalRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 32), portalMat);
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.set(0, 0.05, worldManifest.returnPier.position[1]);
  group.add(portalRing);

  // Waterfront promenade warm lamps
  const lampPositions = [
    [-28, 34], [-14, 34], [14, 34], [28, 34],
    [-33, 10], [33, 10], [-33, -16], [33, -16]
  ];
  const globeMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.4, 8), railMat);
    pole.position.set(lx, 1.7, lz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), globeMat);
    globe.position.set(lx, 3.55, lz);
    group.add(pole, globe);
  });

  // 3. V3 Opera House GLB on Granite Podium + Promenade Furniture
  const disposeGlb = buildV3OperaOnPodium(worldManifest, group, boxColliders, {
    onProgress,
    onLoaded,
    onError
  });
  buildPromenadeFurniture(group, boxColliders);

  // 4. Harbour Water & Distant Horizon
  const water = createHarbourWater(isDark);
  group.add(water.mesh);
  buildDistantHarbourHorizon(group);

  // 5. Night Architectural Uplights for Opera House shells
  const uplights = [];
  const uplightPositions = [
    [-16, 7.5, 16],
    [0, 8.5, 22],
    [16, 7.5, 16],
    [0, 8.5, -20]
  ];
  uplightPositions.forEach(([ux, uy, uz]) => {
    const pt = new THREE.PointLight(0xffcf70, isDark ? 4.8 : 0.0, 56, 1.2);
    pt.position.set(ux, uy, uz);
    group.add(pt);
    uplights.push(pt);
    if (envRefs?.lampLights) {
      envRefs.lampLights.push(pt);
    }
  });

  return {
    group,
    groundTargets,
    boxColliders,
    update: (dt, tSec, darkNow) => {
      water.uniforms.uTime.value = tSec;
      water.uniforms.uIsDark.value = darkNow ? 1.0 : 0.0;
      portalRing.scale.setScalar(1 + Math.sin(tSec * 2.6) * 0.06);
      portalMat.opacity = 0.65 + Math.sin(tSec * 2.6) * 0.2;
      const targetIntensity = darkNow ? 4.8 : 0.0;
      for (let i = 0; i < uplights.length; i++) {
        uplights[i].intensity = targetIntensity;
      }
    },
    dispose: disposeGlb
  };
}
