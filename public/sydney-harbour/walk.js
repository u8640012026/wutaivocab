import * as T from './vendor/three.module.js';
import { areaAt, atmosphere, blockedAt, floorAt, groundLevel, landscape, locations, sunlight } from './harbour.js';
import { createFerry, distantHarbour, operaHouse } from './opera.js';

const viewport = document.querySelector('#view');
const loading = document.querySelector('#loading');
const spotButtons = [...document.querySelectorAll('[data-spot]')];
const cameraButton = document.querySelector('#camera-mode');
const area = document.querySelector('#area');
const forwardKeys = ['KeyW', 'ArrowUp'];
const backwardKeys = ['KeyS', 'ArrowDown'];
const leftKeys = ['KeyA', 'ArrowLeft'];
const rightKeys = ['KeyD', 'ArrowRight'];
const walkKeys = [...forwardKeys, ...backwardKeys, ...leftKeys, ...rightKeys, 'ShiftLeft', 'ShiftRight'];
const keys = new Set();
const clamp = T.MathUtils.clamp;
const fullTurn = 2 * Math.PI;
const playerRadius = 0.62;
const diagonalRadius = playerRadius / Math.SQRT2;
const playerFootprint = [
  [playerRadius, 0], [-playerRadius, 0], [0, playerRadius], [0, -playerRadius],
  [diagonalRadius, diagonalRadius], [-diagonalRadius, diagonalRadius],
  [diagonalRadius, -diagonalRadius], [-diagonalRadius, -diagonalRadius],
];

function makeAvatar(scene, appearance = {}) {
  const root = new T.Group();
  scene.add(root);
  const suit = new T.MeshStandardMaterial({ color: appearance.jacket ?? 0xa15a3b, roughness: 0.91 });
  const trousers = new T.MeshStandardMaterial({ color: appearance.pants ?? 0x3e5158, roughness: 0.94 });
  const shoes = new T.MeshStandardMaterial({ color: 0x393838, roughness: 0.82 });
  const sole = new T.MeshStandardMaterial({ color: 0xe0ddcc, roughness: 0.91 });
  const skin = new T.MeshStandardMaterial({ color: appearance.skin ?? 0xae7953, roughness: 0.69 });
  const hair = new T.MeshStandardMaterial({ color: appearance.hair ?? 0x2b231d, roughness: 0.85 });
  const bag = new T.MeshStandardMaterial({ color: 0x52614c, roughness: 0.82 });
  const neck = new T.MeshStandardMaterial({ color: 0xf0e7db, roughness: 0.91 });
  const sphere = new T.SphereGeometry(1, 18, 14);

  function ellipsoid(group, material, x, y, z, w, h, d) {
    const mesh = new T.Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }

  function joint(parent, x, y, z) {
    const child = new T.Group();
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }

  const upper = joint(root, 0, 0.91, 0);
  ellipsoid(upper, suit, 0, 0.31, 0, 0.208, 0.35, 0.121);
  ellipsoid(upper, trousers, 0, -0.012, 0, 0.161, 0.106, 0.103);
  ellipsoid(upper, neck, 0, 0.59, 0.007, 0.08, 0.045, 0.069);
  ellipsoid(upper, skin, 0, 0.65, 0.01, 0.047, 0.08, 0.048);
  ellipsoid(upper, skin, 0, 0.77, 0.017, 0.084, 0.116, 0.085);
  ellipsoid(upper, skin, 0, 0.765, 0.103, 0.023, 0.03, 0.026);
  ellipsoid(upper, hair, 0, 0.813, -0.007, 0.088, 0.081, 0.086);
  for (const x of [-0.079, 0.079]) ellipsoid(upper, skin, x, 0.765, 0.005, 0.018, 0.04, 0.023);
  if (appearance.backpack ?? true) {
    ellipsoid(upper, bag, 0, 0.31, -0.137, 0.14, 0.216, 0.101);
    ellipsoid(upper, bag, 0, 0.245, -0.198, 0.107, 0.088, 0.057);
    for (const x of [-0.115, 0.115]) ellipsoid(upper, bag, x, 0.423, 0.074, 0.017, 0.159, 0.028);
  }

  const arms = [], legs = [], knees = [], elbows = [];
  for (const side of [-1, 1]) {
    const arm = joint(upper, side * 0.199, 0.493, 0);
    arm.rotation.z = side * 0.12;
    ellipsoid(arm, suit, 0, -0.107, 0, 0.066, 0.165, 0.067);
    const elbow = joint(arm, 0, -0.255, 0);
    ellipsoid(elbow, suit, 0, -0.089, 0, 0.052, 0.119, 0.053);
    ellipsoid(elbow, skin, 0, -0.213, 0, 0.036, 0.052, 0.033);
    const leg = joint(root, side * 0.084, 0.884, 0);
    ellipsoid(leg, trousers, 0, -0.191, 0.006, 0.077, 0.242, 0.082);
    const knee = joint(leg, 0, -0.418, 0.006);
    ellipsoid(knee, trousers, 0, -0.182, 0, 0.057, 0.209, 0.067);
    ellipsoid(knee, shoes, 0, -0.394, 0.044, 0.062, 0.057, 0.127);
    ellipsoid(knee, sole, 0, -0.429, 0.045, 0.065, 0.019, 0.13);
    arms.push(arm);
    elbows.push(elbow);
    legs.push(leg);
    knees.push(knee);
  }

  let phase = 0;
  let blend = 0;
  function pose(elapsed, dt, speed) {
    blend = T.MathUtils.damp(blend, Math.min(1, speed / 2.0), 11, dt);
    phase = (phase + dt * (3.45 + speed * 1.83)) % fullTurn;
    upper.position.y = 0.91 + Math.cos(phase * 2) * blend * 0.024 + Math.sin(elapsed * 2.2) * (1 - blend) * 0.006;
    upper.rotation.z = Math.cos(phase) * blend * 0.03;
    upper.rotation.x = Math.min(speed, 5) * 0.017;
    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(phase + i * Math.PI);
      const kneeLift = Math.max(0, Math.sin(phase + i * Math.PI - 0.48));
      legs[i].rotation.x = -swing * (0.45 + Math.min(speed, 5) * 0.041) * blend;
      knees[i].rotation.x = kneeLift * -0.66 * blend;
      arms[i].rotation.x = swing * 0.46 * blend;
      elbows[i].rotation.x = (0.095 + Math.max(0, swing) * 0.23) * blend;
    }
  }
  return { root, pose };
}

function createContactShadow(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  fade.addColorStop(0, '#241b1a82');
  fade.addColorStop(1, '#241b1a00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const plane = new T.Mesh(new T.PlaneGeometry(1.08, 0.88), new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2;
  scene.add(plane);
  return plane;
}

async function setup() {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xb4cad6, 0.00128);
  const camera = new T.PerspectiveCamera(54, 1, 0.28, 1850);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  viewport.append(renderer.domElement);

  scene.add(new T.HemisphereLight(0xd5e8f6, 0xb39878, 2.05));
  const sun = new T.DirectionalLight(0xffefd9, 2.45);
  sun.position.copy(sunlight).multiplyScalar(170);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -117, right: 117, top: 120, bottom: -130, near: 25, far: 320 });
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.00023;
  scene.add(sun);
  scene.add(sun.target);

  const water = atmosphere(scene);
  landscape(scene);
  await operaHouse(scene);
  distantHarbour(scene);
  const ferry = createFerry(scene);
  const avatar = makeAvatar(scene);
  const shadow = createContactShadow(scene);
  const walkers = [
    { a: [-44, 109], b: [-33, 98], jacket: 0x536361 },
    { a: [-68, 88], b: [-57, 52], jacket: 0xd7c3a4 },
    { a: [45, 110], b: [53, 104], jacket: 0xa46951 },
    { a: [-10, 74], b: [-2, 71], jacket: 0x475361 },
    { a: [52, 54], b: [54, 22], jacket: 0xa6a49b },
    { a: [-22, -61], b: [5, -61], jacket: 0x787457 },
  ].map((walker, index) => ({ ...walker, avatar: makeAvatar(scene, { jacket: walker.jacket, backpack: index % 2 === 0 }), offset: index * 0.37 }));

  let yaw = 0, pitch = 0, distance = 0, cameraDistance = 0;
  let firstPerson = false;
  let currentSpot = 'forecourt';
  let avatarY = groundLevel;
  let drag = null;
  let previous = performance.now();
  let elapsed = 0;
  let lastArea = '';
  const player = new T.Vector3();
  const movement = new T.Vector3();
  const front = new T.Vector3();
  const eye = new T.Vector3();
  const target = new T.Vector3();
  const cameraGoal = new T.Vector3();
  const cameraTrace = new T.Vector3();

  function resize() {
    const { clientWidth, clientHeight } = viewport;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / Math.max(1, clientHeight);
    camera.fov = camera.aspect < 0.9 ? 69 : 54;
    camera.updateProjectionMatrix();
  }

  function goTo(name) {
    const spot = locations[name];
    player.set(spot.x, floorAt(spot.x, spot.z) ?? groundLevel, spot.z);
    avatarY = player.y;
    yaw = Math.atan2(spot.lookX - spot.x, -(spot.lookZ - spot.z));
    pitch = spot.pitch;
    distance = cameraDistance = spot.distance;
    avatar.root.rotation.y = Math.PI - yaw;
    currentSpot = name;
    for (const button of spotButtons) button.setAttribute('aria-pressed', String(button.dataset.spot === currentSpot));
  }

  function toggleCamera() {
    firstPerson = !firstPerson;
    cameraButton.setAttribute('aria-pressed', String(firstPerson));
    cameraButton.setAttribute('aria-label', firstPerson ? '切換到第三人稱' : '切換到第一人稱');
    cameraButton.firstChild.textContent = firstPerson ? '第三人稱 ' : '第一人稱 ';
  }

  function validStep(x, z, previousHeight) {
    const level = floorAt(x, z);
    if (level === null || Math.abs(level - previousHeight) > 0.41 || blockedAt(x, level, z)) return null;
    for (const [ox, oz] of playerFootprint) {
      const edge = floorAt(x + ox, z + oz);
      if (edge === null || Math.abs(edge - level) > 0.41 || blockedAt(x + ox, edge, z + oz)) return null;
    }
    return level;
  }

  function step(dt) {
    const held = list => Number(list.some(key => keys.has(key)));
    const vertical = held(forwardKeys) - held(backwardKeys);
    const horizontal = held(rightKeys) - held(leftKeys);
    const fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const pace = fast ? 6.0 : 3.7;
    movement.set(front.x * vertical - front.z * horizontal, 0, front.z * vertical + front.x * horizontal);
    if (!movement.lengthSq()) return 0;
    movement.normalize().multiplyScalar(pace * dt);
    const x = player.x;
    const z = player.z;
    const nextX = validStep(x + movement.x, z, player.y);
    if (nextX !== null) { player.x += movement.x; player.y = nextX; }
    const nextZ = validStep(player.x, z + movement.z, player.y);
    if (nextZ !== null) { player.z += movement.z; player.y = nextZ; }
    const moved = Math.hypot(player.x - x, player.z - z);
    if (moved > 0.001) {
      const angle = Math.atan2(player.x - x, player.z - z);
      const turn = Math.atan2(Math.sin(angle - avatar.root.rotation.y), Math.cos(angle - avatar.root.rotation.y));
      avatar.root.rotation.y += turn * (1 - Math.exp(-13 * dt));
    }
    return moved / dt;
  }

  function updateCamera(dt) {
    eye.set(player.x, avatarY + 1.62, player.z);
    if (firstPerson) {
      camera.position.copy(eye);
      target.copy(eye).addScaledVector(front, 16);
      target.y += Math.tan(-pitch + 0.12) * 16;
    } else {
      cameraGoal.copy(eye).addScaledVector(front, -distance);
      cameraGoal.y += 0.69 + Math.sin(pitch) * distance;
      let maxDistance = distance;
      for (let i = 1; i <= 22; i++) {
        const amount = i / 22;
        cameraTrace.copy(eye).lerp(cameraGoal, amount);
        const level = floorAt(cameraTrace.x, cameraTrace.z);
        if (level !== null && (cameraTrace.y < level + 0.32 || (blockedAt(cameraTrace.x, level, cameraTrace.z) && cameraTrace.y < level + 8))) {
          maxDistance = Math.max(0.55, distance * (amount - 0.058));
          break;
        }
      }
      cameraDistance = Math.min(maxDistance, T.MathUtils.damp(cameraDistance, maxDistance, 10, dt));
      camera.position.copy(eye).lerp(cameraGoal, cameraDistance / distance);
      camera.position.y = Math.max(avatarY + 0.55, camera.position.y);
      target.copy(eye).addScaledVector(front, 10);
      target.y += 1.71 - Math.tan(pitch - 0.09) * (10 + cameraDistance);
    }
    camera.lookAt(target);
    avatar.root.visible = !firstPerson && cameraDistance > 1.22;
  }

  function frame(now) {
    const dt = Math.min(Math.max((now - previous) / 1000, 0.0001), 0.045);
    previous = now;
    elapsed += dt;
    front.set(Math.sin(yaw), 0, -Math.cos(yaw));
    const speed = step(dt);
    avatarY = T.MathUtils.damp(avatarY, player.y, 15, dt);
    avatar.root.position.set(player.x, avatarY, player.z);
    avatar.pose(elapsed, dt, speed);
    shadow.position.set(player.x, player.y + 0.022, player.z);
    water.value = elapsed;
    ferry.position.set(-165 + Math.sin(elapsed * 0.012) * 62, 0.01 + Math.sin(elapsed * 1.1) * 0.07, -94 - Math.cos(elapsed * 0.012) * 55);
    ferry.rotation.y = -0.14 + elapsed * -0.0119;
    ferry.rotation.z = Math.sin(elapsed * 1.3) * 0.01;
    for (const walker of walkers) {
      const cycle = elapsed * (0.8 / Math.hypot(walker.b[0] - walker.a[0], walker.b[1] - walker.a[1])) + walker.offset;
      const amount = 0.5 - Math.cos(cycle * Math.PI) * 0.5;
      const x = T.MathUtils.lerp(walker.a[0], walker.b[0], amount);
      const z = T.MathUtils.lerp(walker.a[1], walker.b[1], amount);
      walker.avatar.root.position.set(x, floorAt(x, z) ?? groundLevel, z);
      const direction = Math.sign(Math.sin(cycle * Math.PI));
      walker.avatar.root.rotation.y = Math.atan2((walker.b[0] - walker.a[0]) * direction, (walker.b[1] - walker.a[1]) * direction);
      walker.avatar.pose(elapsed, dt, Math.abs(Math.sin(cycle * Math.PI)) * 1.25);
    }
    updateCamera(dt);
    const label = areaAt(player.x, player.y, player.z);
    if (lastArea !== label) { area.textContent = label; lastArea = label; }
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyV' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) toggleCamera();
    if (event.code === 'Escape' && firstPerson) toggleCamera();
    if (!walkKeys.includes(event.code) || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); drag = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
  for (const button of spotButtons) button.addEventListener('click', () => goTo(button.dataset.spot));
  cameraButton.addEventListener('click', toggleCamera);
  for (const button of document.querySelectorAll('[data-key]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(button.dataset.key);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => keys.delete(button.dataset.key));
  }
  viewport.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    viewport.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    yaw -= (event.clientX - drag.x) * 0.0046;
    pitch = clamp(pitch - (event.clientY - drag.y) * 0.0041, -0.82, 0.92);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(type, event => { if (drag?.id === event.pointerId) drag = null; });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    distance = clamp(distance + Math.sign(event.deltaY) * 0.78, 2.9, 17.2);
  }, { passive: false });

  resize();
  goTo(currentSpot);
  renderer.shadowMap.needsUpdate = true;
  frame(performance.now());
  loading.hidden = true;
  renderer.setAnimationLoop(frame);
}

setup().catch(error => {
  loading.textContent = '3D 場景載入失敗。請重新整理頁面，並確認瀏覽器支援 WebGL 2。';
  console.error(error);
});
