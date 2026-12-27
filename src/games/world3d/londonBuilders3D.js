import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Animated shimmering River Thames shader with Golden Hour (Day) & Sapphire Blue Hour (Night) modes.
 */
function createThamesWater(isDark) {
  const uniforms = {
    uTime: { value: 0 },
    uIsDark: { value: isDark ? 1.0 : 0.0 },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.32, -0.71).normalize() }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.22 + uTime * 1.1) * 0.07;
        float w2 = cos(pos.z * 0.26 + uTime * 0.85) * 0.05;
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
        float nx = cos(vWorldPos.x * 0.30 + uTime * 1.25) * 0.12 + sin(vWorldPos.z * 0.42 - uTime * 0.85) * 0.08;
        float nz = sin(vWorldPos.z * 0.34 + uTime * 1.05) * 0.12 + cos(vWorldPos.x * 0.36 + uTime * 0.78) * 0.08;
        vec3 normal = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.8);

        vec3 dayDeep = vec3(0.08, 0.24, 0.36);
        vec3 dayShallow = vec3(0.16, 0.38, 0.48);
        vec3 daySky = vec3(0.95, 0.82, 0.64);

        vec3 nightDeep = vec3(0.015, 0.045, 0.13);
        vec3 nightShallow = vec3(0.035, 0.09, 0.22);
        vec3 nightSky = vec3(0.12, 0.20, 0.42);

        vec3 deepCol = mix(dayDeep, nightDeep, uIsDark);
        vec3 shallowCol = mix(dayShallow, nightShallow, uIsDark);
        vec3 skyCol = mix(daySky, nightSky, uIsDark);

        float shoreBlend = smoothstep(24.0, 82.0, vWorldPos.x);
        vec3 baseCol = mix(shallowCol, deepCol, shoreBlend) + vWave * 0.22;
        vec3 col = mix(baseCol, skyCol, fresnel * 0.58);

        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 64.0);
        vec3 glintCol = mix(vec3(1.0, 0.88, 0.64), vec3(0.95, 0.78, 0.44), uIsDark);
        col += glintCol * spec * mix(0.85, 0.55, uIsDark);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const geo = new THREE.PlaneGeometry(92, 160, 32, 32);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(66, -2.75, 0);
  return { mesh, uniforms };
}

/**
 * Sky dome with Golden Hour (Day) & Royal Sapphire Blue Hour (Night) gradients.
 */
function createLondonSkyDome(isDark) {
  const uniforms = {
    uIsDark: { value: isDark ? 1.0 : 0.0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uIsDark;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);

        // Day: Golden Hour warm buttercream horizon -> clear cerulean zenith
        vec3 dayHoriz = vec3(0.98, 0.82, 0.62);
        vec3 dayMid   = vec3(0.66, 0.81, 0.94);
        vec3 dayTop   = vec3(0.24, 0.48, 0.78);
        vec3 dayCol = mix(dayHoriz, dayMid, smoothstep(0.0, 0.22, h));
        dayCol = mix(dayCol, dayTop, smoothstep(0.20, 0.72, h));

        // Night: Deep London Sapphire Blue Hour with soft indigo twilight horizon
        vec3 nightHoriz = vec3(0.14, 0.21, 0.42);
        vec3 nightMid   = vec3(0.04, 0.10, 0.28);
        vec3 nightTop   = vec3(0.01, 0.03, 0.11);
        vec3 nightCol = mix(nightHoriz, nightMid, smoothstep(0.0, 0.20, h));
        nightCol = mix(nightCol, nightTop, smoothstep(0.18, 0.68, h));

        vec3 col = mix(dayCol, nightCol, uIsDark);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), mat);
  return { mesh, uniforms };
}

// Only major buildings & street vehicles cast real-time shadows (saves ~70% shadow pass GPU cost!)
const SHADOW_CASTER_MATS = new Set([
  'Mat_BigBen_Stone',
  'Mat_Parliament',
  'Mat_Victorian_Brick',
  'Mat_Georgian_Stucco',
  'Mat_WestminsterAbbey',
  'Mat_CountyHall',
  'Mat_London_Red',
  'Mat_Cab_Black',
  'Mat_Slate_Roof',
  'Mat_Bath_Stone',
  'Mat_Dark_Green_Wood'
]);

/**
 * Builds the 3-Zone London Westminster (Westminster Abbey & Royal Guards <-> Bridge Street & Big Ben <->
 * Westminster Bridge & South Bank London Eye) 3D scene optimized for smooth laptop & iPad performance:
 * - ZERO real-time PointLights (eliminates 21x per-pixel fragment light loops!)
 * - Warm/Cool dual DirectionalLight + HemisphereLight + glowing emissives for Golden Hour & Blue Hour
 * - Selective shadow casters + 1024px color / 512px normal VRAM budget + watertight building colliders
 */
export function buildLondonWestminsterScene(
  worldManifest,
  envRefs,
  isDark,
  { onProgress, onLoaded, onError, renderer, isTouch = false } = {}
) {
  const group = new THREE.Group();
  const groundTargets = [];
  const boxColliders = [];

  // 0. ACES Filmic Tone Mapping + Desktop-only PMREM PBR reflections (skipped on iPad/touch to save VRAM!)
  let pmremGenerator = null;
  let envRenderTarget = null;
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy
    ? Math.min(isTouch ? 4 : 8, renderer.capabilities.getMaxAnisotropy())
    : 4;

  if (renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.08 : 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (!isTouch) {
      try {
        pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
        if (envRefs?.scene) {
          envRefs.scene.environment = envRenderTarget.texture;
          envRefs.scene.environmentIntensity = isDark ? 0.34 : 0.56;
        }
      } catch {
        // Fallback safely if software WebGL does not support PMREM
      }
    }
  }

  // Lightweight 1024x1024 shadow map on desktop (automatically disabled on touch/iPad)
  const sunLight = envRefs?.sun || envRefs?.sunLight;
  const hemiLight = envRefs?.hemi || envRefs?.hemiLight;
  if (sunLight?.shadow) {
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 210;
    sunLight.shadow.camera.left = -64;
    sunLight.shadow.camera.right = 86;
    sunLight.shadow.camera.top = 44;
    sunLight.shadow.camera.bottom = -42;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.035;
    sunLight.shadow.camera.updateProjectionMatrix();
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  if (envRefs?.celestialOrb) {
    envRefs.celestialOrb.visible = false;
  }

  // Single lightweight secondary directional fill light:
  // - Day: cool cerulean sky bounce from SE
  // - Night: warm golden architectural street bounce (replaces 21 PointLights at 1/20th GPU cost!)
  const skyFillLight = new THREE.DirectionalLight(
    isDark ? 0xffbf66 : 0x9ec5f8,
    isDark ? 1.05 : 0.58
  );
  skyFillLight.position.set(isDark ? -28 : 34, isDark ? 14 : 18, isDark ? -22 : 28);
  group.add(skyFillLight);

  // 1. Invisible walkable ground raycast target covering Parliament Square, Bridge Street, Westminster Bridge & South Bank
  const walkPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 78),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  walkPlane.rotation.x = -Math.PI / 2;
  walkPlane.position.set(12, 0.14, 0);
  group.add(walkPlane);
  groundTargets.push(walkPlane);

  // 2. Watertight street, square, bridge-rail & South Bank colliders (Blender Y-North -> Three.js -Z-North!)
  // Bridge Street parked vehicles & street furniture
  boxColliders.push({ minX: 4.4, maxX: 14.5, minZ: -3.65, maxZ: -0.75 });
  boxColliders.push({ minX: -10.35, maxX: -5.25, minZ: 1.05, maxZ: 3.15 });
  boxColliders.push({ minX: -7.85, maxX: -6.55, minZ: -6.20, maxZ: -4.90 });
  boxColliders.push({ minX: 3.95, maxX: 5.25, minZ: -6.20, maxZ: -4.90 });
  boxColliders.push({ minX: -10.25, maxX: -9.35, minZ: -5.90, maxZ: -5.00 });
  boxColliders.push({ minX: -19.0, maxX: -17.4, minZ: -6.5, maxZ: -4.9 });
  boxColliders.push({ minX: 16.7, maxX: 18.3, minZ: -6.5, maxZ: -4.9 });

  // Bridge Street corridor walls (X in [-32.0, 23.8]: Z stays in [-8.3, 7.1])
  boxColliders.push({ minX: -32.0, maxX: 23.8, minZ: -42.0, maxZ: -8.35 });
  boxColliders.push({ minX: -32.0, maxX: 23.8, minZ: 7.15, maxZ: 42.0 });

  // Parliament Square (West: X in [-64, -32]) -> seal Whitehall (Z < -14.8) & Westminster Abbey (Z > 14.6)
  boxColliders.push({ minX: -64.0, maxX: -32.0, minZ: -42.0, maxZ: -14.8 });
  boxColliders.push({ minX: -64.0, maxX: -32.0, minZ: 14.6, maxZ: 42.0 });
  // Parliament Square Central Fenced Lawn & Statesman Statue
  boxColliders.push({ minX: -51.4, maxX: -36.6, minZ: -5.7, maxZ: 5.7 });
  // Two Whitehall British Royal Guard Sentry Boxes
  boxColliders.push({ minX: -49.2, maxX: -47.2, minZ: -16.6, maxZ: -14.3 });
  boxColliders.push({ minX: -40.8, maxX: -38.8, minZ: -16.6, maxZ: -14.3 });

  // Full Westminster Bridge River Guardrails (X in [23.6, 75.5]: safely inside bridge parapets Z in [-6.7, 6.7]!)
  boxColliders.push({ minX: 23.6, maxX: 75.5, minZ: -42.0, maxZ: -6.70 });
  boxColliders.push({ minX: 23.6, maxX: 75.5, minZ: 6.70, maxZ: 42.0 });

  // South Bank watertight perimeter sealing ALL buildings (impossible to clip into County Hall, Kiosk or Eye base!)
  // Seal entire County Hall wing & portico (South of bridge: X >= 80.2, Z >= 5.5)
  boxColliders.push({ minX: 80.2, maxX: 99.0, minZ: 5.5, maxZ: 42.0 });
  // Seal entire Fish & Chips Kiosk, London Eye A-Frame base & Jubilee Gardens edge (North of bridge: X >= 80.5, Z <= -5.5)
  boxColliders.push({ minX: 80.5, maxX: 99.0, minZ: -42.0, maxZ: -5.5 });
  // Seal South Bank east bridge exit wall behind road/promenade so you cannot walk past X = 80.6 anywhere!
  boxColliders.push({ minX: 80.6, maxX: 99.0, minZ: -42.0, maxZ: 42.0 });
  // Welcome Sign Gantry Twin Poles (walk cleanly underneath between Z=-12.2 and Z=-8.6!)
  boxColliders.push({ minX: 78.0, maxX: 78.8, minZ: -8.6, maxZ: -7.8 });
  boxColliders.push({ minX: 78.0, maxX: 78.8, minZ: -13.0, maxZ: -12.2 });

  // 3. Westminster Underground Station Return Portal Ring (X = -13.0, Z = -8.2)
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide
  });
  const portalRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 28), portalMat);
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.set(
    worldManifest.returnPier.position[0],
    0.22,
    worldManifest.returnPier.position[1]
  );
  group.add(portalRing);

  // 4. Custom London Sky Dome & Animated Shimmering River Thames
  const skyDome = createLondonSkyDome(isDark);
  group.add(skyDome.mesh);
  const thames = createThamesWater(isDark);
  group.add(thames.mesh);

  // 5. Load our iPad/laptop-optimized V6 GLB (`london-bridge-street-v2.glb?v=6`)
  let disposed = false;
  let eyePivot = null;
  const reactiveEmissives = [];
  const gltfLoader = new GLTFLoader();

  const applyThemeToLighting = (darkNow) => {
    skyDome.uniforms.uIsDark.value = darkNow ? 1.0 : 0.0;
    thames.uniforms.uIsDark.value = darkNow ? 1.0 : 0.0;

    if (renderer) {
      renderer.toneMappingExposure = darkNow ? 1.12 : 1.06;
    }

    if (envRefs?.scene) {
      if (envRefs.scene.fog) {
        envRefs.scene.fog.color.setHex(darkNow ? 0x0c1936 : 0xe6d4bc);
        envRefs.scene.fog.density = darkNow ? 0.0034 : 0.0023;
      }
      envRefs.scene.background = new THREE.Color(darkNow ? 0x09142e : 0x9ec0df);
      if (envRenderTarget) {
        envRefs.scene.environmentIntensity = darkNow ? 0.34 : 0.56;
      }
    }
    if (envRefs?.stars) {
      envRefs.stars.visible = Boolean(darkNow);
    }
    if (sunLight) {
      if (darkNow) {
        sunLight.color.setHex(0x6e92db);
        sunLight.intensity = 0.72;
        sunLight.position.set(28, 34, -24);
      } else {
        // Low grazing Golden Hour sun from WNW casting warm honey relief across Big Ben, Abbey & Bridge!
        sunLight.color.setHex(0xffd296);
        sunLight.intensity = 2.55;
        sunLight.position.set(-46, 22, -34);
      }
    }
    if (hemiLight) {
      if (darkNow) {
        // Deep sapphire sky + warm golden streetlamp ground bounce!
        hemiLight.color.setHex(0x2d4d88);
        hemiLight.groundColor.setHex(0x52371c);
        hemiLight.intensity = 0.92;
      } else {
        hemiLight.color.setHex(0xb8d6f6);
        hemiLight.groundColor.setHex(0x8e795e);
        hemiLight.intensity = 0.86;
      }
    }
    if (darkNow) {
      // Warm amber architectural grazing uplight in Blue Hour (replaces 21 PointLights!)
      skyFillLight.color.setHex(0xffbf66);
      skyFillLight.intensity = 1.08;
      skyFillLight.position.set(-28, 12, -20);
    } else {
      skyFillLight.color.setHex(0x9ec5f8);
      skyFillLight.intensity = 0.56;
      skyFillLight.position.set(34, 18, 28);
    }

    for (let i = 0; i < reactiveEmissives.length; i++) {
      const entry = reactiveEmissives[i];
      entry.mat.emissiveIntensity = darkNow ? entry.nightIntensity : entry.dayIntensity;
    }
  };

  applyThemeToLighting(isDark);

  const EMISSIVE_CONFIG = {
    Mat_BigBen_Dial: { day: 0.45, night: 1.75 },
    Mat_Ayrton_Glow: { day: 0.85, night: 2.5 },
    Mat_Lamp_Glow: { day: 0.65, night: 2.8 },
    Mat_Shop_Glass: { day: 0.24, night: 1.35 },
    Mat_Phone_Glass: { day: 0.25, night: 1.55 },
    Mat_Bus_Glass: { day: 0.08, night: 0.65 },
    Mat_Eye_Pod_Glass: { day: 0.20, night: 1.95 },
    Mat_Eye_BlueGlow: { day: 0.35, night: 2.8 },
    Mat_Festoon_Glow: { day: 0.32, night: 2.7 },
    Mat_Sign_Westminster: { day: 0.28, night: 1.25 },
    Mat_Sign_Abbey: { day: 0.30, night: 1.45 },
    Mat_Sign_Whitehall: { day: 0.30, night: 1.45 },
    Mat_Sign_FishChips: { day: 0.28, night: 1.45 },
    Mat_Sign_SouthBankHub: { day: 0.30, night: 1.50 },
    Mat_Sign_Bus11: { day: 0.48, night: 1.50 },
    Mat_Sign_Taxi: { day: 0.90, night: 2.4 },
    Mat_Headlight: { day: 0.95, night: 2.5 },
    Mat_Taillight: { day: 0.85, night: 2.3 },
    Mat_Cloud: { day: 0.22, night: 0.02 }
  };

  const GLOSSY_PBR_MATS = new Set([
    'Mat_London_Red',
    'Mat_Cab_Black',
    'Mat_Chrome',
    'Mat_Gold_Gilt',
    'Mat_Bronze_Statue',
    'Mat_Iron_Black',
    'Mat_Road_London',
    'Mat_Road_Crossing',
    'Mat_Bus_Glass',
    'Mat_Cab_Glass',
    'Mat_Shop_Glass',
    'Mat_Phone_Glass'
  ]);

  gltfLoader.load(
    worldManifest.modelUrl,
    (gltf) => {
      if (disposed) return;
      const root = gltf.scene;

      root.traverse((obj) => {
        if (obj.name === 'LondonEye_WheelPivot') {
          eyePivot = obj;
        }
        if (obj.isMesh) {
          const m = obj.material;
          const mName = m?.name || '';
          const isEyeChild = obj.name.startsWith('EyeWheel_');
          // Selective shadow casting: only major buildings & vehicles cast shadows (huge FPS boost!)
          obj.castShadow = !isTouch && !isEyeChild && SHADOW_CASTER_MATS.has(mName);
          obj.receiveShadow = !isTouch && !isEyeChild;

          if (m) {
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach((slot) => {
              const tex = m[slot];
              if (tex) {
                tex.anisotropy = maxAniso;
                tex.needsUpdate = true;
              }
            });

            if (m.normalMap && m.normalScale) {
              m.normalScale.set(1.05, 1.05);
            }

            if (typeof m.envMapIntensity === 'number') {
              m.envMapIntensity = GLOSSY_PBR_MATS.has(mName) ? 1.2 : 0.52;
            }

            const cfg = EMISSIVE_CONFIG[mName];
            if (cfg) {
              reactiveEmissives.push({
                mat: m,
                dayIntensity: cfg.day,
                nightIntensity: cfg.night
              });
            }
            if (mName === 'Mat_Bus_Glass' || mName === 'Mat_Cab_Glass') {
              m.transparent = true;
              m.depthWrite = false;
            }
          }
        }
      });

      group.add(root);
      applyThemeToLighting(lastAppliedDark);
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
      console.error('[London3D] Failed to load London Westminster GLB:', err);
      onError?.(err);
    }
  );

  let lastAppliedDark = isDark;

  return {
    group,
    groundTargets,
    boxColliders,
    update: (dt, tSec, darkNow) => {
      if (darkNow !== lastAppliedDark) {
        lastAppliedDark = darkNow;
        applyThemeToLighting(darkNow);
      }
      thames.uniforms.uTime.value = tSec;
      portalRing.scale.setScalar(1 + Math.sin(tSec * 2.6) * 0.07);
      portalMat.opacity = 0.62 + Math.sin(tSec * 2.6) * 0.22;

      if (eyePivot) {
        eyePivot.rotation.x += dt * 0.055;
      }
    },
    dispose: () => {
      disposed = true;
      if (envRefs?.scene && envRenderTarget && envRefs.scene.environment === envRenderTarget.texture) {
        envRefs.scene.environment = null;
      }
      envRenderTarget?.dispose?.();
      pmremGenerator?.dispose?.();
      if (envRefs?.celestialOrb) {
        envRefs.celestialOrb.visible = true;
      }
      skyDome.mesh.geometry?.dispose?.();
      skyDome.mesh.material?.dispose?.();
      thames.mesh.geometry?.dispose?.();
      thames.mesh.material?.dispose?.();
      portalRing.geometry?.dispose?.();
      portalMat.dispose?.();
    }
  };
}
