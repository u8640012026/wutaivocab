import * as T from 'three';
import { heading, incline, rollCourse, duration, laneWidth } from './course';
import { trackLength } from '../skyline/drive';
import { makeCar } from '../skyline/car';
import { highway, position } from './highway';
import { makeSky } from './planets';
import { meteors } from './rocks';

function quality(canvas, renderer) {
  const levels = [370000, 660000, 1150000, 1880000];
  let tier = 3,
    frames = 0,
    elapsed = 0,
    good = 0;
  return (dt, w, h) => {
    if (dt > 0 && Number.isFinite(dt)) {
      elapsed += dt;
      frames++;
      if (elapsed >= 2) {
        const fps = frames / elapsed;
        canvas.dataset.fps = String(Math.round(fps));
        good = fps > 52 ? good + 1 : 0;
        if (fps < 34) tier = Math.max(0, tier - 1);
        if (good >= 3) {
          tier = Math.min(3, tier + 1);
          good = 0;
        }
        canvas.dataset.budget = tier <= 1 ? 'low' : 'high';
        frames = elapsed = 0;
      }
    }
    const scale = Math.min(devicePixelRatio, 1.7, Math.sqrt(levels[tier] / (w * h)));
    if (canvas.width !== Math.floor(w * scale) || canvas.height !== Math.floor(h * scale))
      renderer.setSize(w * scale, h * scale, false);
    return tier;
  };
}
function lighting(scene) {
  const sun = new T.DirectionalLight(0xffdfb9, 3.15);
  sun.position.set(6, 5, -3);
  const rim = new T.DirectionalLight(0x67ccff, 3.1);
  rim.position.set(-3, 2, 2);
  scene.add(sun, rim, new T.HemisphereLight(0xdcefff, 0x408cff, 1.35));
  const studio = document.createElement('canvas');
  studio.width = 256;
  studio.height = 128;
  const ctx = studio.getContext('2d');
  ctx.fillStyle = '#142852';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#9bdfff';
  ctx.fillRect(0, 38, 256, 9);
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, 8, 68, 35);
  ctx.fillRect(134, 15, 65, 14);
  ctx.fillStyle = '#ffc69b';
  ctx.fillRect(201, 31, 36, 32);
  scene.environment = new T.CanvasTexture(studio);
  scene.environment.mapping = T.EquirectangularReflectionMapping;
  scene.environment.colorSpace = T.SRGBColorSpace;
}

export function createWorld(canvas, maps, theme, shared) {
  const renderer = shared ?? new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  if (!shared) renderer.autoClear = false;
  const adapt = quality(canvas, renderer);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.1, 245);
  const sky = makeSky(maps);
  const rocks = meteors(scene, maps);
  lighting(scene);
  scene.fog = new T.FogExp2(0x296391, 0.008);
  const track = highway(
    scene,
    Math.max(trackLength(theme), Math.ceil(26 * theme.pace * duration + 460)),
  );
  const car = makeCar(theme.vehicle);
  const gate = new T.Group();
  const bright = new T.MeshBasicMaterial({ color: 0x8effff });
  const cube = new T.BoxGeometry();
  for (const side of [-1, 1]) {
    const pole = new T.Mesh(cube, bright);
    pole.position.set(side * 7.22, 3, 0);
    pole.scale.set(0.13, 6, 0.23);
    gate.add(pole);
  }
  const line = new T.Mesh(cube, bright);
  line.position.y = 0.018;
  line.scale.set(14.5, 0.03, 0.36);
  gate.add(line);
  scene.add(car, gate);
  function reset() {
    rollCourse();
    track.reset();
    sky.reset();
  }
  function draw(s, x, steering, drive, dt) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      aspect = w / h;
    const tier = adapt(dt, w, h);
    const rush = Math.max(0, (drive.speed - 100) / 150);
    const tall = aspect <= 1;
    camera.fov =
      Math.max(51, T.MathUtils.radToDeg(2 * Math.atan((tall ? 0.46 : 0.53) / aspect))) +
      (tall ? 3 : 6) * rush +
      drive.boost * 1.6;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (tall) camera.projectionMatrix.elements[9] = 0.13;
    const center = s - 2.1;
    car.userData.brakes(drive.time < Math.max(drive.brakingUntil, drive.noticeUntil), drive.boost);
    car.position.copy(position(center, x, 0.035));
    car.rotation.set(incline(center), heading(center) - steering * 0.105, -steering * 0.038, 'YXZ');
    camera.position.copy(position(center - 8.55, x * (tall ? 0.86 : 0.72), tall ? 3.18 : 2.74));
    camera.lookAt(position(center + 12, x * (tall ? 0.49 : 0.59), 0.59));
    track.draw(s, 1 - T.MathUtils.smoothstep(drive.time, 6, 10));
    rocks(drive, tier);
    const target = drive.gate;
    gate.visible = drive.gateTime <= (theme.duration ?? duration) && !drive.obstacle;
    gate.position.copy(position(target));
    gate.rotation.set(incline(target), heading(target), 0, 'YXZ');
    renderer.clear();
    sky.draw(renderer, drive.time, aspect, heading(center), tier);
    renderer.clearDepth();
    renderer.render(scene, camera);
    if (!gate.visible) return null;
    return [-laneWidth, 0, laneWidth].map((lateral) => {
      const point = position(target, lateral, 6.3).project(camera);
      return [((1 + point.x) * w) / 2, ((1 - point.y) * h) / 2];
    });
  }
  function dispose() {
    if (!shared) renderer.dispose();
    const resources = new Set([...Object.values(maps), scene.environment]);
    for (const root of [scene, sky.scene])
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) resources.add(o.geometry);
        if (o.material) {
          resources.add(o.material);
          if (o.material.map) resources.add(o.material.map);
        }
      });
    for (const item of resources) item.dispose();
  }
  return { draw, reset, dispose };
}
