import * as THREE from 'three';
import { SEASON_META } from '../../services/townSeasonService.js';
import {
  getRukaiSlateWallTexture,
  getRukaiDiamondTrimTexture,
  getRukaiFlagstoneTexture,
  getAwningStripeTexture,
  getCinemaPosterTexture
} from './slateTextures3D.js';

/**
 * Procedural low-poly Three.js builders for Wutai Town 3D (Batch 3A).
 * - Non-grid handcrafted Rukai slate textures & diamond belt trims
 * - 9 distinct landmark building silhouettes with shared lightweight geometries
 * - Pure client-side roaming villagers (5) and cats/dogs (4) along town roads
 */

// Shared lightweight geometries reused across buildings & ambient NPCs
const SHARED_GEO = {
  box1: new THREE.BoxGeometry(1, 1, 1),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  sphere8: new THREE.SphereGeometry(1, 8, 8)
};

export function createEnvironmentLighting(scene, isDark) {
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x365314, 1.0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.45);
  sun.position.set(28, 42, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 110;
  const d = 42;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  // Subtle celestial body (Sun / Moon)
  const orbGeo = new THREE.SphereGeometry(3.2, 16, 16);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const celestialOrb = new THREE.Mesh(orbGeo, orbMat);
  celestialOrb.position.set(36, 48, -42);
  scene.add(celestialOrb);

  // Starfield for night mode
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 82;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 0.65,
    transparent: true,
    opacity: isDark ? 0.9 : 0.0
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const refs = {
    scene,
    hemi,
    sun,
    celestialOrb,
    stars,
    isDark: Boolean(isDark),
    season: 'summer',
    windowMats: [],
    lampLights: [],
    slateMats: [],
    signMats: [],
    groundMat: null,
    mountainMats: [],
    foliageMats: null,
    roofSnowMeshes: []
  };
  applySeasonTheme(refs, 'summer', isDark);
  return refs;
}

const SEASON_LIGHT_PALETTES = {
  spring: {
    dayBg: 0x93d5f6,
    dayFog: 0xdbeafe,
    dayFogDensity: 0.0074,
    dayHemiSky: 0xe0f2fe,
    dayHemiGround: 0x65a30d,
    dayHemiInt: 1.08,
    daySunColor: 0xfffbeb,
    daySunInt: 1.44,
    nightBg: 0x10182f,
    nightFog: 0x10182f,
    nightFogDensity: 0.01,
    nightHemiSky: 0x64748b,
    nightHemiGround: 0x0f172a,
    nightSunColor: 0x93c5fd,
    nightSunInt: 0.72,
    groundDay: 0x599f5c,
    groundNight: 0x3b6e44,
    mtnDay: [0x246148, 0x1a5b35],
    mtnNight: [0x1c4a39, 0x143e28],
    leafNormal: 0xf472b6,
    leafAccent: 0xfbcfe8,
    leafExtra: 0x16a34a
  },
  summer: {
    dayBg: 0x87ceeb,
    dayFog: 0xbae6fd,
    dayFogDensity: 0.0085,
    dayHemiSky: 0xe0f2fe,
    dayHemiGround: 0x4d7c0f,
    dayHemiInt: 1.05,
    daySunColor: 0xfffbeb,
    daySunInt: 1.45,
    nightBg: 0x0b1224,
    nightFog: 0x0b1224,
    nightFogDensity: 0.011,
    nightHemiSky: 0x64748b,
    nightHemiGround: 0x0f172a,
    nightSunColor: 0x93c5fd,
    nightSunInt: 0.72,
    groundDay: 0x4d8b55,
    groundNight: 0x4d8b55,
    mtnDay: [0x1e4d3b, 0x14532d],
    mtnNight: [0x1e4d3b, 0x14532d],
    leafNormal: 0x16a34a,
    leafAccent: 0xf472b6,
    leafExtra: 0x15803d
  },
  autumn: {
    dayBg: 0x93c5fd,
    dayFog: 0xfde68a,
    dayFogDensity: 0.0072,
    dayHemiSky: 0xfef3c7,
    dayHemiGround: 0x854d0e,
    dayHemiInt: 1.02,
    daySunColor: 0xfef08a,
    daySunInt: 1.42,
    nightBg: 0x141526,
    nightFog: 0x1e1b2e,
    nightFogDensity: 0.01,
    nightHemiSky: 0x78716c,
    nightHemiGround: 0x1c1917,
    nightSunColor: 0xfdba74,
    nightSunInt: 0.7,
    groundDay: 0x7c8642,
    groundNight: 0x575d30,
    mtnDay: [0x7c2d12, 0x854d0e],
    mtnNight: [0x5c2814, 0x5c3c12],
    leafNormal: 0xd97706,
    leafAccent: 0xdc2626,
    leafExtra: 0xf59e0b
  },
  winter: {
    dayBg: 0xcbd5e1,
    dayFog: 0xe2e8f0,
    dayFogDensity: 0.01,
    dayHemiSky: 0xf1f5f9,
    dayHemiGround: 0x94a3b8,
    dayHemiInt: 1.12,
    daySunColor: 0xf8fafc,
    daySunInt: 1.32,
    nightBg: 0x0f172a,
    nightFog: 0x1e293b,
    nightFogDensity: 0.012,
    nightHemiSky: 0x94a3b8,
    nightHemiGround: 0x334155,
    nightSunColor: 0xcbd5e1,
    nightSunInt: 0.82,
    groundDay: 0xdce7f3,
    groundNight: 0x64748b,
    mtnDay: [0x94a3b8, 0x64748b],
    mtnNight: [0x475569, 0x334155],
    leafNormal: 0xe2e8f0,
    leafAccent: 0xf8fafc,
    leafExtra: 0x94a3b8
  }
};

export function applySeasonTheme(envRefs, season = 'summer', isDark = false) {
  if (!envRefs) return;
  const safeSeason = SEASON_LIGHT_PALETTES[season] ? season : 'summer';
  envRefs.season = safeSeason;
  envRefs.isDark = Boolean(isDark);
  const pal = SEASON_LIGHT_PALETTES[safeSeason];
  const {
    scene,
    hemi,
    sun,
    celestialOrb,
    stars,
    windowMats,
    lampLights,
    slateMats,
    signMats,
    groundMat,
    mountainMats,
    foliageMats,
    roofSnowMeshes
  } = envRefs;

  if (isDark) {
    scene.background = new THREE.Color(pal.nightBg);
    scene.fog = new THREE.FogExp2(pal.nightFog, pal.nightFogDensity);
    hemi.color.setHex(pal.nightHemiSky);
    hemi.groundColor.setHex(pal.nightHemiGround);
    hemi.intensity = 0.65;
    sun.color.setHex(pal.nightSunColor);
    sun.intensity = pal.nightSunInt;
    sun.position.set(-22, 36, -24);
    celestialOrb.material.color.setHex(0xfef9c3);
    celestialOrb.position.set(-34, 42, -45);
    stars.material.opacity = 0.92;
  } else {
    scene.background = new THREE.Color(pal.dayBg);
    scene.fog = new THREE.FogExp2(pal.dayFog, pal.dayFogDensity);
    hemi.color.setHex(pal.dayHemiSky);
    hemi.groundColor.setHex(pal.dayHemiGround);
    hemi.intensity = pal.dayHemiInt;
    sun.color.setHex(pal.daySunColor);
    sun.intensity = pal.daySunInt;
    sun.position.set(28, 42, 22);
    celestialOrb.material.color.setHex(0xfde047);
    celestialOrb.position.set(36, 48, -42);
    stars.material.opacity = 0.0;
  }

  windowMats.forEach((mat) => {
    mat.emissive.setHex(isDark ? 0xfbbf24 : 0x38bdf8);
    mat.emissiveIntensity = isDark ? 1.15 : 0.15;
  });

  lampLights.forEach((light) => {
    light.intensity = isDark ? 1.9 : 0.0;
    if (light.userData?.isOutdoorStreetLamp) {
      light.visible = Boolean(isDark);
    }
  });

  slateMats?.forEach((mat) => {
    mat.color.setHex(isDark ? 0xcbd5e1 : 0xffffff);
    mat.roughness = isDark ? 0.78 : 0.88;
  });

  signMats?.forEach((mat) => {
    mat.emissiveIntensity = isDark ? 1.1 : 0.38;
  });

  if (groundMat) {
    groundMat.color.setHex(isDark ? pal.groundNight : pal.groundDay);
  }
  if (Array.isArray(mountainMats) && mountainMats.length >= 2) {
    const mPair = isDark ? pal.mtnNight : pal.mtnDay;
    mountainMats[0].color.setHex(mPair[0]);
    mountainMats[1].color.setHex(mPair[1]);
  }
  if (foliageMats) {
    if (foliageMats.normal) foliageMats.normal.color.setHex(pal.leafNormal);
    if (foliageMats.accent) foliageMats.accent.color.setHex(pal.leafAccent);
    if (foliageMats.extra) foliageMats.extra.color.setHex(pal.leafExtra);
  }
  const showSnow = safeSeason === 'winter';
  roofSnowMeshes?.forEach((mesh) => {
    mesh.visible = showSnow;
  });
}

export function applyDayNightTheme(envRefs, isDark) {
  if (!envRefs) return;
  applySeasonTheme(envRefs, envRefs.season || 'summer', isDark);
}

const SEASONAL_TEXTURE_CACHE = new Map();
const TEXTURE_LOADER = new THREE.TextureLoader();

function getCachedSeasonalTexture(url) {
  if (SEASONAL_TEXTURE_CACHE.has(url)) {
    return SEASONAL_TEXTURE_CACHE.get(url);
  }
  const tex = TEXTURE_LOADER.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  SEASONAL_TEXTURE_CACHE.set(url, tex);
  return tex;
}

export function createSeasonalParticles3D(scene, season = 'summer', isTouchDevice = false) {
  const sprites = SEASON_META[season]?.particleSprites || [];
  if (!scene || sprites.length === 0) return null;

  const group = new THREE.Group();
  group.name = `seasonal_particles_${season}`;
  const perSpriteCount = isTouchDevice ? 15 : 28;
  const radius = 42;
  const maxHeight = 22;
  const layers = [];

  const fallBase = season === 'winter' ? 1.65 : season === 'autumn' ? 1.25 : 1.02;
  const pointSize = season === 'winter' ? 0.56 : season === 'autumn' ? 0.52 : 0.44;
  const baseOpacity = season === 'winter' ? 0.9 : 0.88;

  sprites.forEach((url, idx) => {
    const positions = new Float32Array(perSpriteCount * 3);
    const speeds = new Float32Array(perSpriteCount);
    const phases = new Float32Array(perSpriteCount);

    for (let i = 0; i < perSpriteCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius;
      positions[i * 3] = Math.cos(ang) * dist;
      positions[i * 3 + 1] = 0.6 + Math.random() * maxHeight;
      positions[i * 3 + 2] = Math.sin(ang) * dist;
      speeds[i] = fallBase + Math.random() * 0.7;
      phases[i] = Math.random() * Math.PI * 2 + idx * 0.6;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: getCachedSeasonalTexture(url),
      size: pointSize,
      transparent: true,
      opacity: baseOpacity,
      alphaTest: 0.08,
      depthWrite: false,
      sizeAttenuation: true
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    group.add(points);
    layers.push({ geo, mat, positions, speeds, phases });
  });

  scene.add(group);

  return {
    group,
    season,
    update(dt, tSec, isTagActive = false) {
      const safeDt = Math.min(0.08, Math.max(0.005, dt));
      const targetOpacity = isTagActive ? 0.58 : baseOpacity;
      for (let l = 0; l < layers.length; l++) {
        const layer = layers[l];
        layer.mat.opacity = targetOpacity;
        const pos = layer.positions;
        const spd = layer.speeds;
        const phs = layer.phases;
        for (let i = 0; i < perSpriteCount; i++) {
          const i3 = i * 3;
          pos[i3 + 1] -= spd[i] * safeDt;
          pos[i3] += Math.sin(tSec * 1.15 + phs[i]) * 0.35 * safeDt;
          pos[i3 + 2] += Math.cos(tSec * 0.95 + phs[i]) * 0.28 * safeDt;

          if (pos[i3 + 1] < 0.35) {
            pos[i3 + 1] = maxHeight + Math.random() * 2.5;
            const ang = Math.random() * Math.PI * 2;
            const dist = Math.sqrt(Math.random()) * radius;
            pos[i3] = Math.cos(ang) * dist;
            pos[i3 + 2] = Math.sin(ang) * dist;
          }
        }
        layer.geo.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      scene.remove(group);
      layers.forEach((l) => {
        l.geo.dispose();
        l.mat.dispose();
      });
    }
  };
}

export function buildTerrainAndScenery(world, envRefs) {
  const group = new THREE.Group();
  const groundTargets = [];

  // 1. Grass base disc
  const groundGeo = new THREE.CircleGeometry(world.worldRadius + 14, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x4d8b55,
    roughness: 0.92
  });
  envRefs.groundMat = groundMat;
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'walkable_ground';
  group.add(ground);
  groundTargets.push(ground);

  // 2. Central Slate Plaza (Handcrafted irregular Rukai flagstone texture)
  const plazaSlateTex = getRukaiFlagstoneTexture(3, 3);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaSlateTex,
    color: 0xffffff,
    roughness: 0.86
  });
  envRefs.slateMats.push(plazaMat);
  const plazaGeo = new THREE.CylinderGeometry(7.2, 7.5, 0.12, 8);
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(0, 0.04, 0);
  plaza.receiveShadow = true;
  group.add(plaza);
  groundTargets.push(plaza);

  const innerRingGeo = new THREE.RingGeometry(2.6, 3.3, 8);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.set(0, 0.11, 0);
  group.add(innerRing);

  // Center Lily Totem Pillar with Rukai slate base & diamond trim band
  const slateWallTex = getRukaiSlateWallTexture('cool');
  const totemBaseMat = new THREE.MeshStandardMaterial({ map: slateWallTex, roughness: 0.84 });
  envRefs.slateMats.push(totemBaseMat);
  const totemBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.85, 8), totemBaseMat);
  totemBase.position.set(0, 0.45, 0);
  totemBase.castShadow = true;
  group.add(totemBase);

  const diamondTex = getRukaiDiamondTrimTexture('#d97706');
  const totemBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.58, 0.38, 8),
    new THREE.MeshStandardMaterial({ map: diamondTex, roughness: 0.72 })
  );
  totemBand.position.set(0, 1.15, 0);
  group.add(totemBand);

  const totemPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.55, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 })
  );
  totemPillar.position.set(0, 1.9, 0);
  totemPillar.castShadow = true;
  group.add(totemPillar);

  const totemCrown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45 })
  );
  totemCrown.position.set(0, 3.55, 0);
  group.add(totemCrown);

  // 3. Irregular Flagstone Roads (layered so East-West roads sit cleanly above North-South roads without Z-fighting)
  const roadTex = getRukaiFlagstoneTexture(2, 6);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, color: 0xffffff, roughness: 0.88 });
  envRefs.slateMats.push(roadMat);
  world.roads.forEach((road, idx) => {
    const dx = road.to[0] - road.from[0];
    const dz = road.to[1] - road.from[1];
    const length = Math.hypot(dx, dz);
    const isHorizontal = Math.abs(dx) > Math.abs(dz);
    const layerY = (isHorizontal ? 0.036 : 0.026) + idx * 0.0015;
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(road.width, 0.08, length), roadMat);
    roadMesh.position.set((road.from[0] + road.to[0]) / 2, layerY, (road.from[1] + road.to[1]) / 2);
    roadMesh.rotation.y = Math.atan2(dx, dz);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
    groundTargets.push(roadMesh);
  });

  // 4. Dawu Mountain Ring around the perimeter
  const mountainMatA = new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.95, flatShading: true });
  const mountainMatB = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.95, flatShading: true });
  envRefs.mountainMats = [mountainMatA, mountainMatB];
  const peakCount = 22;
  for (let i = 0; i < peakCount; i++) {
    const angle = (i / peakCount) * Math.PI * 2;
    const dist = world.worldRadius + 10 + (i % 3) * 4;
    const height = 14 + (i % 4) * 5.5;
    const radius = 10 + (i % 3) * 3.5;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 6),
      i % 2 === 0 ? mountainMatA : mountainMatB
    );
    cone.position.set(Math.cos(angle) * dist, height / 2 - 0.5, Math.sin(angle) * dist);
    cone.rotation.y = angle * 0.7;
    group.add(cone);
  }

  // 5. Stylized Trees & Streetlamps
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85, flatShading: true });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.8, flatShading: true }); // Mountain cherry accents
  const leafMatC = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true });
  envRefs.foliageMats = { normal: leafMatA, accent: leafMatB, extra: leafMatC };

  world.trees.forEach(([tx, tz], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);

    const trunk = new THREE.Mesh(SHARED_GEO.cyl6, trunkMat);
    trunk.scale.set(0.26, 1.8, 0.26);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    tree.add(trunk);

    const canopyMat = idx % 4 === 1 ? leafMatB : (idx % 3 === 0 ? leafMatC : leafMatA);
    const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.3, 7), canopyMat);
    crown1.position.y = 2.45;
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.75, 7), canopyMat);
    crown2.position.y = 3.5;
    crown2.castShadow = true;
    tree.add(crown2);

    group.add(tree);
  });

  // Plaza Corner Lanterns
  const lampOffsets = [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]];
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
  lampOffsets.forEach(([lx, lz]) => {
    const post = new THREE.Mesh(SHARED_GEO.cyl6, postMat);
    post.scale.set(0.12, 3.2, 0.12);
    post.position.set(lx, 1.6, lz);
    post.castShadow = true;
    group.add(post);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5
    });
    envRefs.windowMats.push(bulbMat);
    const bulb = new THREE.Mesh(SHARED_GEO.sphere8, bulbMat);
    bulb.scale.setScalar(0.28);
    bulb.position.set(lx, 3.3, lz);
    group.add(bulb);

    const ptLight = new THREE.PointLight(0xfbbf24, 0, 16, 1.6);
    ptLight.position.set(lx, 3.2, lz);
    ptLight.userData.isOutdoorStreetLamp = true;
    ptLight.visible = false;
    group.add(ptLight);
    envRefs.lampLights.push(ptLight);
  });

  return { group, groundTargets, totemCrown };
}

function addRukaiBaseAndBelt(building, w, d, envRefs, accentHex = '#d97706', slateVariant = 'cool') {
  const slateTex = getRukaiSlateWallTexture(slateVariant);
  const slateMat = new THREE.MeshStandardMaterial({ map: slateTex, color: 0xffffff, roughness: 0.86 });
  envRefs.slateMats.push(slateMat);

  // Lower Rukai stone wainscot plinth
  const plinth = new THREE.Mesh(SHARED_GEO.box1, slateMat);
  plinth.scale.set(w + 0.18, 0.95, d + 0.18);
  plinth.position.y = 0.48;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  building.add(plinth);

  // Traditional Rukai diamond belt trim above plinth
  const beltTex = getRukaiDiamondTrimTexture(accentHex);
  const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.72 });
  const belt = new THREE.Mesh(SHARED_GEO.box1, beltMat);
  belt.scale.set(w + 0.22, 0.26, d + 0.22);
  belt.position.y = 1.06;
  building.add(belt);
}

function addBoxMesh(parent, sx, sy, sz, px, py, pz, mat, castShadow = true) {
  const mesh = new THREE.Mesh(SHARED_GEO.box1, mat);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(px, py, pz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildLandmarkBuilding(cfg, envRefs) {
  const [w, h, d] = cfg.size;
  const building = new THREE.Group();
  building.position.set(cfg.position[0], 0, cfg.position[1]);
  building.rotation.y = cfg.rotationY || 0;
  building.userData = { locationId: cfg.locationId };

  const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wallColor, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: cfg.roofColor, roughness: 0.7 });
  const roofSnowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
  const addRoofSnowCap = (mesh) => {
    mesh.visible = envRefs.season === 'winter';
    envRefs.roofSnowMeshes.push(mesh);
    building.add(mesh);
    return mesh;
  };
  const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trimColor, roughness: 0.55 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.2,
    roughness: 0.2
  });
  envRefs.windowMats.push(winMat);

  let parkWindmill = null;

  if (cfg.style === 'park') {
    // Open-air timber gazebo pavilion + windmill + mini basketball hoop
    const slateTex = getRukaiFlagstoneTexture(2, 2);
    const padMat = new THREE.MeshStandardMaterial({ map: slateTex, color: 0xffffff, roughness: 0.85 });
    envRefs.slateMats.push(padMat);

    // Stone pavilion platform
    const pad = addBoxMesh(building, w * 0.74, 0.22, d * 0.74, -0.6, 0.11, 0, padMat);
    pad.userData = { locationId: cfg.locationId };

    // 4 Timber gazebo posts
    const postCoords = [
      [-0.6 - w * 0.3, -d * 0.3],
      [-0.6 + w * 0.3, -d * 0.3],
      [-0.6 - w * 0.3, d * 0.3],
      [-0.6 + w * 0.3, d * 0.3]
    ];
    postCoords.forEach(([px, pz]) => {
      addBoxMesh(building, 0.26, 2.7, 0.26, px, 1.45, pz, woodMat);
    });

    // Gazebo pitched pyramid roof
    const gazeboRoof = new THREE.Mesh(SHARED_GEO.cone4, roofMat);
    gazeboRoof.scale.set(w * 0.56, 1.85, d * 0.56);
    gazeboRoof.position.set(-0.6, 3.65, 0);
    gazeboRoof.rotation.y = Math.PI / 4;
    gazeboRoof.castShadow = true;
    gazeboRoof.userData = { locationId: cfg.locationId };
    building.add(gazeboRoof);
    const gazeboSnow = new THREE.Mesh(SHARED_GEO.cone4, roofSnowMat);
    gazeboSnow.scale.set(w * 0.54, 1.55, d * 0.54);
    gazeboSnow.position.set(-0.6, 3.84, 0);
    gazeboSnow.rotation.y = Math.PI / 4;
    addRoofSnowCap(gazeboSnow);

    // Park bench inside gazebo
    addBoxMesh(building, 2.2, 0.16, 0.7, -0.6, 0.65, 0, woodMat);
    addBoxMesh(building, 0.16, 0.45, 0.55, -1.5, 0.42, 0, trimMat);
    addBoxMesh(building, 0.16, 0.45, 0.55, 0.3, 0.42, 0, trimMat);

    // Spinning Windmill / Pinwheel on left-front corner
    const pole = addBoxMesh(building, 0.18, 3.4, 0.18, -w * 0.38, 1.7, d * 0.35, woodMat);
    pole.userData = { locationId: cfg.locationId };
    parkWindmill = new THREE.Group();
    parkWindmill.position.set(-w * 0.38, 3.35, d * 0.35 + 0.16);
    const bladeColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0x34d399];
    bladeColors.forEach((hex, idx) => {
      const bMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 });
      const blade = new THREE.Mesh(SHARED_GEO.box1, bMat);
      blade.scale.set(0.24, 0.9, 0.06);
      const ang = (idx * Math.PI) / 2;
      blade.position.set(Math.sin(ang) * 0.48, Math.cos(ang) * 0.48, 0);
      blade.rotation.z = -ang;
      parkWindmill.add(blade);
    });
    const hub = new THREE.Mesh(SHARED_GEO.sphere8, new THREE.MeshStandardMaterial({ color: 0xffffff }));
    hub.scale.setScalar(0.16);
    parkWindmill.add(hub);
    building.add(parkWindmill);

    // Mini Basketball Hoop on right side
    const hoopX = w * 0.36;
    const hoopZ = d * 0.18;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    addBoxMesh(building, 0.16, 3.3, 0.16, hoopX, 1.65, hoopZ, steelMat);
    addBoxMesh(building, 1.25, 0.85, 0.1, hoopX, 3.15, hoopZ + 0.12, new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.25 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hoopX, 2.9, hoopZ + 0.42);
    building.add(rim);

    // Clickable invisible/subtle bounding box fallback inside pavilion
    building.traverse((obj) => {
      if (obj.isMesh) obj.userData = { locationId: cfg.locationId };
    });
    return { building, parkWindmill };
  }

  // Standard solid main body for remaining 8 landmarks
  const body = addBoxMesh(building, w, h, d, 0, h / 2, 0, wallMat);
  body.userData = { locationId: cfg.locationId };

  // Rukai stone slate lower plinth + traditional diamond belt trim
  const beltAccentMap = {
    school: '#2563eb',
    bookstore: '#d97706',
    supermarket: '#059669',
    plaza: '#e11d48',
    station: '#ea580c',
    clinic: '#0284c7',
    cinema: '#f59e0b',
    home: '#65a30d'
  };
  addRukaiBaseAndBelt(building, w, d, envRefs, beltAccentMap[cfg.style] || '#d97706', cfg.style === 'home' || cfg.style === 'bookstore' ? 'warm' : 'cool');

  // Roof (custom per building silhouette)
  if (cfg.style === 'plaza') {
    // High-pitched Rukai chief-house gable roof + crossed ridge beams
    const gableRoof = new THREE.Mesh(SHARED_GEO.cone4, roofMat);
    gableRoof.scale.set(w * 0.8, 3.0, d * 0.8);
    gableRoof.position.y = h + 1.45;
    gableRoof.rotation.y = Math.PI / 4;
    gableRoof.castShadow = true;
    building.add(gableRoof);
    const gableSnow = new THREE.Mesh(SHARED_GEO.cone4, roofSnowMat);
    gableSnow.scale.set(w * 0.77, 2.55, d * 0.77);
    gableSnow.position.y = h + 1.72;
    gableSnow.rotation.y = Math.PI / 4;
    addRoofSnowCap(gableSnow);
    addBoxMesh(building, w * 0.92, 0.22, 0.28, 0, h + 2.85, 0, woodMat);
  } else if (cfg.style === 'cinema') {
    // Stepped Art-Deco flat parapet roof
    addBoxMesh(building, w + 0.35, 0.45, d + 0.35, 0, h + 0.22, 0, roofMat);
    addBoxMesh(building, w * 0.72, 0.75, 0.55, 0, h + 0.8, d / 2 - 0.3, roofMat);
    const cinSnow = new THREE.Mesh(SHARED_GEO.box1, roofSnowMat);
    cinSnow.scale.set(w + 0.2, 0.14, d + 0.2);
    cinSnow.position.set(0, h + 0.5, 0);
    addRoofSnowCap(cinSnow);
  } else if (cfg.style === 'clinic') {
    // Clean flat modern clinic roof with overhang trim
    addBoxMesh(building, w + 0.45, 0.38, d + 0.45, 0, h + 0.18, 0, roofMat);
    const clSnow = new THREE.Mesh(SHARED_GEO.box1, roofSnowMat);
    clSnow.scale.set(w + 0.32, 0.14, d + 0.32);
    clSnow.position.set(0, h + 0.42, 0);
    addRoofSnowCap(clSnow);
  } else if (cfg.style === 'station') {
    // Slanted transit roof
    const stRoof = addBoxMesh(building, w + 0.4, 0.34, d + 0.6, 0, h + 0.16, 0.15, roofMat);
    stRoof.rotation.x = 0.08;
    const stSnow = new THREE.Mesh(SHARED_GEO.box1, roofSnowMat);
    stSnow.scale.set(w + 0.26, 0.13, d + 0.48);
    stSnow.position.set(0, h + 0.38, 0.15);
    stSnow.rotation.x = 0.08;
    addRoofSnowCap(stSnow);
  } else {
    // Classic pitched roof
    const roof = new THREE.Mesh(SHARED_GEO.cone4, roofMat);
    roof.scale.set(w * 0.76, 2.2, d * 0.76);
    roof.position.y = h + 1.05;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    building.add(roof);
    const pitchedSnow = new THREE.Mesh(SHARED_GEO.cone4, roofSnowMat);
    pitchedSnow.scale.set(w * 0.73, 1.88, d * 0.73);
    pitchedSnow.position.y = h + 1.28;
    pitchedSnow.rotation.y = Math.PI / 4;
    addRoofSnowCap(pitchedSnow);
  }

  // Entrance Door
  addBoxMesh(building, 1.4, 2.2, 0.18, 0, 1.1, d / 2 + 0.08, woodMat);

  // Style-specific architectural features
  if (cfg.style === 'school') {
    // Clock tower spire + glowing clock face + hands + front portico
    addBoxMesh(building, 2.1, 2.6, 2.1, 0, h + 1.8, 0, wallMat);
    const spire = new THREE.Mesh(SHARED_GEO.cone4, roofMat);
    spire.scale.set(1.65, 1.5, 1.65);
    spire.position.set(0, h + 3.8, 0);
    spire.rotation.y = Math.PI / 4;
    building.add(spire);

    const clockMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.4 });
    envRefs.signMats.push(clockMat);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.15, 16), clockMat);
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, h + 2.1, 1.06);
    building.add(clockFace);

    // Clock hands
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    addBoxMesh(building, 0.07, 0.36, 0.05, 0, h + 2.24, 1.15, handMat, false);
    addBoxMesh(building, 0.28, 0.07, 0.05, 0.11, h + 2.1, 1.15, handMat, false);

    // Symmetrical school windows
    [-w * 0.32, -w * 0.18, w * 0.18, w * 0.32].forEach((wx) => {
      addBoxMesh(building, 0.85, 1.15, 0.14, wx, h * 0.62, d / 2 + 0.06, winMat, false);
    });
    // Entrance portico canopy
    addBoxMesh(building, 2.4, 0.22, 1.0, 0, 2.45, d / 2 + 0.5, trimMat);
  } else if (cfg.style === 'supermarket') {
    // Striped awning + 2 protruding 3D showcase display bays with produce crates
    const stripeTex = getAwningStripeTexture('#059669', '#fef3c7');
    const awningMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.65 });
    const awning = addBoxMesh(building, w * 0.88, 0.24, 1.35, 0, 2.55, d / 2 + 0.62, awningMat);
    awning.rotation.x = 0.22;

    [-w * 0.29, w * 0.29].forEach((wx, idx) => {
      // Showcase frame + glowing glass
      addBoxMesh(building, 1.65, 1.35, 0.45, wx, 1.65, d / 2 + 0.22, woodMat);
      addBoxMesh(building, 1.4, 1.05, 0.14, wx, 1.65, d / 2 + 0.42, winMat, false);
      // Colorful produce boxes inside display
      const crateMat = new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xf97316 : 0xef4444 });
      addBoxMesh(building, 0.4, 0.32, 0.22, wx - 0.3, 1.35, d / 2 + 0.36, crateMat, false);
      addBoxMesh(building, 0.4, 0.32, 0.22, wx + 0.3, 1.35, d / 2 + 0.36, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), false);
    });
  } else if (cfg.style === 'cinema') {
    // Stepped neon marquee sign + 2 illuminated movie poster boxes + red carpet
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5
    });
    envRefs.signMats.push(neonMat);
    addBoxMesh(building, w * 0.76, 0.95, 0.42, 0, h - 0.35, d / 2 + 0.3, neonMat, false);
    addBoxMesh(building, w * 0.64, 0.62, 0.12, 0, h - 0.35, d / 2 + 0.5, new THREE.MeshStandardMaterial({ color: 0x1e293b }), false);

    // 2 Poster boxes flanking entrance
    [-w * 0.28, w * 0.28].forEach((px, idx) => {
      addBoxMesh(building, 1.15, 1.65, 0.24, px, 2.0, d / 2 + 0.14, neonMat, false);
      const posterMat = new THREE.MeshStandardMaterial({
        map: getCinemaPosterTexture(idx),
        emissive: 0xffffff,
        emissiveMap: getCinemaPosterTexture(idx),
        emissiveIntensity: 0.25
      });
      envRefs.signMats.push(posterMat);
      addBoxMesh(building, 0.96, 1.44, 0.08, px, 2.0, d / 2 + 0.26, posterMat, false);
    });
    // Red carpet welcome runner
    addBoxMesh(building, 1.8, 0.08, 1.35, 0, 0.04, d / 2 + 0.68, new THREE.MeshStandardMaterial({ color: 0xe11d48 }), false);
  } else if (cfg.style === 'clinic') {
    // Rooftop glowing green medical cross lightbox + entrance canopy
    const lightboxMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    addBoxMesh(building, 1.8, 1.5, 0.85, 0, h + 1.0, 0.4, lightboxMat);

    const greenCrossMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.45
    });
    envRefs.signMats.push(greenCrossMat);
    addBoxMesh(building, 0.36, 1.15, 0.2, 0, h + 1.0, 0.86, greenCrossMat, false);
    addBoxMesh(building, 1.15, 0.36, 0.2, 0, h + 1.0, 0.86, greenCrossMat, false);

    // Front windows & canopy
    [-w * 0.28, w * 0.28].forEach((wx) => {
      addBoxMesh(building, 1.1, 1.1, 0.16, wx, h * 0.56, d / 2 + 0.06, winMat, false);
    });
    addBoxMesh(building, 2.2, 0.2, 1.0, 0, 2.45, d / 2 + 0.48, trimMat);
  } else if (cfg.style === 'station') {
    // Cantilevered bus waiting shelter + bench + tall bus stop sign pole
    addBoxMesh(building, w * 0.85, 0.22, 1.65, 0, 2.65, d / 2 + 0.82, trimMat);
    [-w * 0.34, w * 0.34].forEach((px) => {
      addBoxMesh(building, 0.18, 2.65, 0.18, px, 1.32, d / 2 + 1.45, woodMat);
    });
    // Waiting bench under shelter
    addBoxMesh(building, 2.4, 0.18, 0.65, 1.2, 0.65, d / 2 + 0.72, woodMat);

    // Tall bus stop pole & circular sign on left side
    const poleX = -w * 0.46;
    const poleZ = d / 2 + 1.35;
    addBoxMesh(building, 0.14, 3.2, 0.14, poleX, 1.6, poleZ, new THREE.MeshStandardMaterial({ color: 0x475569 }));
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.35
    });
    envRefs.signMats.push(signMat);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 12), signMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(poleX, 3.05, poleZ);
    building.add(disc);
  } else if (cfg.style === 'plaza') {
    // Twin Rukai carved diamond pillars flanking entrance
    const pillarTex = getRukaiDiamondTrimTexture('#f472b6');
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.68 });
    [-2.4, 2.4].forEach((px) => {
      const pillar = new THREE.Mesh(SHARED_GEO.cyl6, pillarMat);
      pillar.scale.set(0.36, 3.6, 0.36);
      pillar.position.set(px, 1.8, d / 2 + 0.88);
      pillar.castShadow = true;
      building.add(pillar);
      addBoxMesh(building, 0.85, 0.25, 0.85, px, 3.7, d / 2 + 0.88, trimMat);
    });
    [-w * 0.28, w * 0.28].forEach((wx) => {
      addBoxMesh(building, 1.05, 1.15, 0.16, wx, h * 0.58, d / 2 + 0.06, winMat, false);
    });
  } else if (cfg.style === 'bookstore') {
    // Warm striped awning + 3D open-book signboard + warm timber-framed windows
    const bookAwningTex = getAwningStripeTexture('#d97706', '#fef3c7');
    const awning = addBoxMesh(building, w * 0.84, 0.24, 1.25, 0, 2.5, d / 2 + 0.58, new THREE.MeshStandardMaterial({ map: bookAwningTex }));
    awning.rotation.x = 0.22;

    // 3D Open-Book Signboard above awning
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, emissive: 0xfde68a, emissiveIntensity: 0.25 });
    envRefs.signMats.push(pageMat);
    const leftPage = addBoxMesh(building, 0.82, 1.0, 0.12, -0.38, 3.45, d / 2 + 0.35, pageMat, false);
    leftPage.rotation.y = 0.32;
    const rightPage = addBoxMesh(building, 0.82, 1.0, 0.12, 0.38, 3.45, d / 2 + 0.35, pageMat, false);
    rightPage.rotation.y = -0.32;
    addBoxMesh(building, 1.8, 0.14, 0.18, 0, 2.95, d / 2 + 0.35, woodMat, false);

    // Warm timber-framed windows
    [-w * 0.28, w * 0.28].forEach((wx) => {
      addBoxMesh(building, 1.32, 1.32, 0.14, wx, h * 0.56, d / 2 + 0.04, woodMat, false);
      addBoxMesh(building, 1.06, 1.06, 0.18, wx, h * 0.56, d / 2 + 0.06, winMat, false);
      addBoxMesh(building, 1.32, 0.08, 0.22, wx, h * 0.56, d / 2 + 0.08, woodMat, false);
      addBoxMesh(building, 0.08, 1.32, 0.22, wx, h * 0.56, d / 2 + 0.08, woodMat, false);
    });
  } else if (cfg.style === 'home') {
    // Cozy chimney + slate courtyard porch + low stone courtyard fence + flower boxes
    addBoxMesh(building, 0.8, 1.9, 0.8, w * 0.26, h + 1.35, -0.5, new THREE.MeshStandardMaterial({ color: 0x9a3412 }));

    const porchMat = new THREE.MeshStandardMaterial({ map: getRukaiFlagstoneTexture(2, 1), roughness: 0.85 });
    envRefs.slateMats.push(porchMat);
    addBoxMesh(building, w * 0.95, 0.22, 1.45, 0, 0.11, d / 2 + 0.72, porchMat);

    // Porch roof & twin timber posts
    const porchRoof = addBoxMesh(building, w * 0.78, 0.22, 1.35, 0, 2.55, d / 2 + 0.65, roofMat);
    porchRoof.rotation.x = 0.16;
    [-1.6, 1.6].forEach((px) => {
      addBoxMesh(building, 0.2, 2.4, 0.2, px, 1.3, d / 2 + 1.18, woodMat);
    });

    // Low slate courtyard wall with openings
    const slateWallMat = new THREE.MeshStandardMaterial({ map: getRukaiSlateWallTexture('warm'), roughness: 0.88 });
    envRefs.slateMats.push(slateWallMat);
    [-w * 0.34, w * 0.34].forEach((fx) => {
      addBoxMesh(building, 1.45, 0.55, 0.22, fx, 0.38, d / 2 + 1.32, slateWallMat);
    });

    // Windows with flower boxes
    [-w * 0.28, w * 0.28].forEach((wx) => {
      addBoxMesh(building, 1.1, 1.1, 0.16, wx, h * 0.58, d / 2 + 0.06, winMat, false);
      addBoxMesh(building, 1.2, 0.22, 0.28, wx, h * 0.42, d / 2 + 0.16, woodMat, false);
    });
  }

  building.traverse((obj) => {
    if (obj.isMesh) obj.userData = { locationId: cfg.locationId };
  });

  return { building, parkWindmill };
}

export function buildNpcAndTrigger(cfg, isTeacherHere) {
  const group = new THREE.Group();
  const [nx, nz] = cfg.npcPosition;
  group.position.set(nx, 0, nz);

  // Glowing ground interaction ring
  const ringGeo = new THREE.RingGeometry(cfg.triggerRadius - 0.28, cfg.triggerRadius, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: isTeacherHere ? 0xf59e0b : 0x34d399,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.08;
  group.add(ring);

  // Primary Location NPC
  const npcMesh = createStylizedCharacter({
    bodyColor: cfg.npcBodyColor,
    headColor: cfg.npcHeadColor,
    accentColor: cfg.trimColor,
    hasHat: cfg.style === 'school' || cfg.style === 'station',
    locationId: cfg.locationId
  });
  npcMesh.position.set(0, 0, 0);
  npcMesh.rotation.y = Math.atan2(-nx, -nz);
  group.add(npcMesh);

  let teacherMesh = null;
  if (isTeacherHere) {
    teacherMesh = createStylizedCharacter({
      bodyColor: 0xf59e0b,
      headColor: 0xfef3c7,
      accentColor: 0xfef08a,
      hasHat: true,
      locationId: cfg.locationId
    });
    teacherMesh.position.set(1.35, 0, 0.35);
    teacherMesh.rotation.y = Math.atan2(-nx, -nz);
    group.add(teacherMesh);
  }

  return { group, ring, npcMesh, teacherMesh };
}

export function createStylizedCharacter({
  bodyColor = 0x10b981,
  headColor = 0xfde68a,
  accentColor = 0x38bdf8,
  hasHat = true,
  hasBackpack = false,
  locationId = null,
  castShadow = true
}) {
  const char = new THREE.Group();
  char.userData = { locationId };

  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 });

  // Left & Right Legs (pivoted near hip for walking animation)
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), legMat);
  leftLeg.position.set(-0.16, 0.31, 0);
  leftLeg.castShadow = castShadow;

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), legMat);
  rightLeg.position.set(0.16, 0.31, 0);
  rightLeg.castShadow = castShadow;

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.38), bodyMat);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = castShadow;

  // Left & Right Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.2), bodyMat);
  leftArm.position.set(-0.44, 0.96, 0);
  leftArm.castShadow = castShadow;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.2), bodyMat);
  rightArm.position.set(0.44, 0.96, 0);
  rightArm.castShadow = castShadow;

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), headMat);
  head.position.set(0, 1.62, 0);
  head.castShadow = castShadow;

  // Eyes (facing +Z local forward)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeL.position.set(-0.11, 1.66, 0.28);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeR.position.set(0.11, 1.66, 0.28);

  char.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, eyeL, eyeR);

  if (hasHat) {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 8), accentMat);
    hat.position.set(0, 1.98, 0);
    hat.castShadow = castShadow;
    char.add(hat);
  }

  if (hasBackpack) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.24), accentMat);
    pack.position.set(0, 0.98, -0.28);
    pack.castShadow = castShadow;
    char.add(pack);
  }

  if (locationId) {
    char.traverse((obj) => {
      if (obj.isMesh) obj.userData = { locationId };
    });
  }

  char.userData.limbs = { leftLeg, rightLeg, leftArm, rightArm };
  return char;
}

function createStylizedAnimal({ kind = 'dog', furColor = 0xf59e0b, accentColor = 0xfef3c7 }) {
  const animal = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const isCat = kind === 'cat';
  const bodyLen = isCat ? 0.52 : 0.66;
  const bodyH = isCat ? 0.24 : 0.3;
  const bodyW = isCat ? 0.24 : 0.3;
  const legH = isCat ? 0.22 : 0.28;

  // Body
  const body = new THREE.Mesh(SHARED_GEO.box1, furMat);
  body.scale.set(bodyW, bodyH, bodyLen);
  body.position.set(0, legH + bodyH * 0.45, 0);
  animal.add(body);

  // Head
  const head = new THREE.Mesh(SHARED_GEO.box1, furMat);
  const headSize = isCat ? 0.24 : 0.28;
  head.scale.set(headSize, headSize, headSize);
  head.position.set(0, legH + bodyH * 0.85, bodyLen * 0.52);
  animal.add(head);

  // Snout (dogs have longer snout)
  const snout = new THREE.Mesh(SHARED_GEO.box1, accentMat);
  snout.scale.set(headSize * 0.52, headSize * 0.4, isCat ? 0.08 : 0.16);
  snout.position.set(0, legH + bodyH * 0.76, bodyLen * 0.52 + headSize * 0.55);
  animal.add(snout);

  // Ears
  [-0.08, 0.08].forEach((ex) => {
    const ear = new THREE.Mesh(SHARED_GEO.cone4, isCat ? furMat : accentMat);
    ear.scale.set(0.06, isCat ? 0.13 : 0.11, 0.06);
    ear.position.set(ex, legH + bodyH * 0.85 + headSize * 0.62, bodyLen * 0.5);
    animal.add(ear);
  });

  // Eyes
  [-0.06, 0.06].forEach((ex) => {
    const eye = new THREE.Mesh(SHARED_GEO.sphere8, eyeMat);
    eye.scale.setScalar(0.025);
    eye.position.set(ex, legH + bodyH * 0.9, bodyLen * 0.52 + headSize * 0.49);
    animal.add(eye);
  });

  // 4 Legs
  const makeLeg = (lx, lz) => {
    const leg = new THREE.Mesh(SHARED_GEO.box1, accentMat);
    leg.scale.set(0.08, legH, 0.08);
    leg.position.set(lx, legH / 2, lz);
    animal.add(leg);
    return leg;
  };
  const fl = makeLeg(-bodyW * 0.34, bodyLen * 0.32);
  const fr = makeLeg(bodyW * 0.34, bodyLen * 0.32);
  const bl = makeLeg(-bodyW * 0.34, -bodyLen * 0.32);
  const br = makeLeg(bodyW * 0.34, -bodyLen * 0.32);

  // Tail (pivoted at base)
  const tail = new THREE.Mesh(SHARED_GEO.box1, furMat);
  tail.scale.set(0.07, isCat ? 0.34 : 0.24, 0.07);
  tail.position.set(0, legH + bodyH * 0.9, -bodyLen * 0.52);
  tail.rotation.x = isCat ? -0.35 : -0.7;
  animal.add(tail);

  animal.userData.animalParts = { fl, fr, bl, br, tail, isCat };
  return animal;
}

/**
 * Pure client-side roaming villagers (5) & cats/dogs (4) along town roads.
 * Zero overhead nameplates, zero dialogue triggers, zero Worker DO packets.
 */
export function buildRoamingAmbientNpcs() {
  const group = new THREE.Group();
  const entities = [];
  const shadowDiscGeo = new THREE.CircleGeometry(0.36, 12);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.24,
    depthWrite: false
  });

  const villagerSpecs = [
    {
      bodyColor: 0x0ea5e9,
      headColor: 0xfde68a,
      accentColor: 0xfbbf24,
      hasHat: false,
      hasBackpack: true,
      speed: 1.85,
      waypoints: [[-2, 13], [-2, -16], [2, -16], [2, 13]]
    },
    {
      bodyColor: 0xf43f5e,
      headColor: 0xfef3c7,
      accentColor: 0xfb7185,
      hasHat: true,
      hasBackpack: false,
      speed: 1.65,
      waypoints: [[-18, -1.5], [16, -1.5], [16, 1.5], [-18, 1.5]]
    },
    {
      bodyColor: 0x8b5cf6,
      headColor: 0xfdba74,
      accentColor: 0xc4b5fd,
      hasHat: false,
      hasBackpack: false,
      speed: 1.75,
      waypoints: [[-18, -17.5], [16, -17.5], [16, -19], [-18, -19]]
    },
    {
      bodyColor: 0x14b8a6,
      headColor: 0xfde68a,
      accentColor: 0x5eead4,
      hasHat: true,
      hasBackpack: true,
      speed: 1.6,
      waypoints: [[-16, 15.2], [17, 15.2], [17, 17], [-16, 17]]
    },
    {
      bodyColor: 0xeab308,
      headColor: 0xfef3c7,
      accentColor: 0x78350f,
      hasHat: false,
      hasBackpack: false,
      speed: 1.5,
      waypoints: [[-4.5, -4.5], [4.5, -4.5], [4.5, 4.5], [-4.5, 4.5]]
    }
  ];

  villagerSpecs.forEach((spec, idx) => {
    const mesh = createStylizedCharacter({
      bodyColor: spec.bodyColor,
      headColor: spec.headColor,
      accentColor: spec.accentColor,
      hasHat: spec.hasHat,
      hasBackpack: spec.hasBackpack,
      locationId: null,
      castShadow: false
    });
    const disc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
    disc.position.y = 0.02;
    mesh.add(disc);
    const scale = 0.92 + (idx % 3) * 0.04;
    mesh.scale.setScalar(scale);
    const [sx, sz] = spec.waypoints[0];
    mesh.position.set(sx, 0, sz);
    group.add(mesh);
    entities.push({
      kind: 'villager',
      mesh,
      waypoints: spec.waypoints,
      wpIndex: 1,
      x: sx,
      z: sz,
      yaw: 0,
      speed: spec.speed,
      walkPhase: idx * 1.3
    });
  });

  const animalSpecs = [
    {
      kind: 'dog',
      furColor: 0xf59e0b,
      accentColor: 0xfef3c7,
      speed: 1.9,
      waypoints: [[-5.2, 5.2], [5.2, 5.2], [5.2, -5.2], [-5.2, -5.2]]
    },
    {
      kind: 'dog',
      furColor: 0x334155,
      accentColor: 0xd97706,
      speed: 1.75,
      waypoints: [[15, -2], [20, -2], [20, 4], [15, 4]]
    },
    {
      kind: 'cat',
      furColor: 0xfb923c,
      accentColor: 0xffedd5,
      speed: 1.45,
      waypoints: [[-14, 14.5], [-7, 14.5], [-7, 18.5], [-14, 18.5]]
    },
    {
      kind: 'cat',
      furColor: 0xfef3c7,
      accentColor: 0x475569,
      speed: 1.35,
      waypoints: [[-15, -15.5], [-8, -15.5], [-8, -20], [-15, -20]]
    }
  ];

  animalSpecs.forEach((spec, idx) => {
    const mesh = createStylizedAnimal(spec);
    const [sx, sz] = spec.waypoints[0];
    mesh.position.set(sx, 0, sz);
    group.add(mesh);
    entities.push({
      kind: spec.kind,
      mesh,
      waypoints: spec.waypoints,
      wpIndex: 1,
      x: sx,
      z: sz,
      yaw: 0,
      speed: spec.speed,
      walkPhase: idx * 1.9
    });
  });

  return { group, entities };
}

export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && !Object.values(SHARED_GEO).includes(obj.geometry)) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m?.dispose?.());
      } else {
        obj.material.dispose?.();
      }
    }
  });
}
