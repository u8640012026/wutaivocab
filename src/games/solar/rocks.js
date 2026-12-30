import * as T from 'three';
import shapes from './rocks.json';
import { laneWidth, heading, incline } from '../skyline/course';
import { position } from './highway';

export function rockGeometry(key) {
  const [points, indices] = shapes[key];
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  const uv = [];
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = points.slice(i, i + 3);
    uv.push(
      0.5 + Math.atan2(z, x) / (2 * Math.PI),
      0.5 + Math.asin(y / Math.hypot(x, y, z)) / Math.PI,
    );
  }
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const rough = geo.toNonIndexed();
  rough.computeVertexNormals();
  geo.dispose();
  return rough;
}

export function meteors(scene, maps) {
  const geometry = rockGeometry('rock');
  const molten = new T.MeshStandardMaterial({
    map: maps.mercury,
    color: 0x9c744f,
    emissive: 0x300a02,
    roughness: 0.84,
    flatShading: true,
  });
  const ember = new T.MeshBasicMaterial({ color: 0xff852d });
  const group = new T.Group(),
    solid = new T.Group();
  const core = new T.Mesh(rockGeometry('phobos'), molten);
  core.scale.set(1.17, 0.94, 0.9);
  solid.add(core);
  const hoop = new T.Mesh(new T.TorusGeometry(1.46, 0.052, 5, 52), ember);
  solid.add(hoop);
  const fragments = new T.InstancedMesh(geometry, molten, 19);
  fragments.frustumCulled = false;
  const sparks = new T.InstancedMesh(geometry, ember, 25);
  sparks.frustumCulled = false;
  group.add(solid, fragments, sparks);
  scene.add(group);
  const pivot = new T.Object3D();
  function burst(mesh, t, spark) {
    for (let i = 0; i < mesh.count; i++) {
      const j = (i * 37) % 17;
      const sign = i % 2 ? 1 : -1;
      const scale =
        (spark ? 0.061 : 0.23 + j * 0.016) * (1 - T.MathUtils.smoothstep(t, 0.31, 0.67));
      pivot.position.set(
        sign * (0.2 + (4 + j * 0.42) * t),
        Math.max(-0.94, (2 + j * 0.42) * t - 10 * t * t),
        Math.cos(i * 17) * t * 4,
      );
      pivot.rotation.set(i + 5 * t, sign * j * t, 2 * i - t * 7);
      pivot.scale.set(scale, spark ? scale * 2 : scale, scale);
      pivot.updateMatrix();
      mesh.setMatrixAt(i, pivot.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  // Limit the ring to the obstacle's lane; shattering is reconstructed from
  // the same timestamp that debits the speed, independent of frame rate.
  function hazard(drive) {
    const event = drive.obstacle || drive.impact;
    const t = event ? Math.max(0, drive.time - event.time) : 0;
    group.visible = !!event && t < 0.67;
    if (!group.visible) return;
    const z = event.s + Math.max(0, drive.s - event.s) * (0.98 - 0.47 * t);
    group.position.copy(position(z, (event.lane - 1) * laneWidth, 1.36));
    group.rotation.set(incline(z), heading(z), 0, 'YXZ');
    solid.visible = !drive.impact;
    core.rotation.set(drive.time * 0.8, drive.time * 1.12, 0.23);
    hoop.rotation.z = drive.time;
    sparks.visible = fragments.visible = !solid.visible;
    if (fragments.visible) {
      burst(fragments, t, false);
      burst(sparks, t, true);
    }
  }
  // Ring fragments and the Mars–Jupiter belt are decorative, always outside
  // the playable lanes. Recycle their transforms in a fixed-size buffer.
  const belt = new T.InstancedMesh(
    geometry,
    new T.MeshLambertMaterial({ color: 0xffffff, map: maps.moon }),
    270,
  );
  belt.frustumCulled = false;
  scene.add(belt);
  const dust = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      color: 0x84e6ff,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
    }),
    96,
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const seeds = Array.from({ length: belt.count }, () =>
    Array.from({ length: 6 }, () => Math.random()),
  );
  const stone = new T.Color(),
    ice = new T.Color();
  let icy;
  return (drive, tier) => {
    hazard(drive);
    const t = drive.time;
    const frost = t > 57;
    const intensity = frost
      ? 1 - T.MathUtils.smoothstep(Math.abs(t - 65.5), 2.35, 4.4)
      : 1 - T.MathUtils.smoothstep(Math.abs(t - 48.8), 2.3, 5.4);
    belt.visible = intensity > 0;
    if (belt.visible && icy !== frost) {
      icy = frost;
      for (let i = 0; i < seeds.length; i++) {
        const k = seeds[i][5];
        belt.setColorAt(
          i,
          frost
            ? ice.setRGB(0.36 + k * 0.6, 0.58 + k * 0.39, 0.84 + k * 0.16)
            : stone.setRGB(0.16 + 0.26 * k, 0.095 + 0.18 * k, 0.068 + 0.13 * k),
        );
      }
      belt.instanceColor.needsUpdate = true;
    }
    for (const mesh of [dust, belt]) {
      if (!mesh.visible) continue;
      const isDust = mesh === dust;
      mesh.count = isDust ? (tier < 2 ? 42 : 96) : tier < 2 ? 120 : 270;
      for (let i = 0; i < mesh.count; i++) {
        const [a, b, c, d, e, f] = seeds[i];
        const z = drive.s + ((a * 165 - (drive.s % 165) + 165) % 165) - 12;
        const side = (i % 2 ? 1 : -1) * (10 + b * (isDust ? 22 : 52));
        const level = isDust ? c * 24 - 5 : frost ? side * 0.14 + c * 5 : 26 * c - 4;
        pivot.position.copy(position(z, side, level));
        if (isDust) {
          pivot.rotation.set(incline(z), heading(z), 0, 'YXZ');
          pivot.scale.set(0.035, 0.035, 0.42 + 1.4 * d);
        } else {
          pivot.rotation.set(4 * a + t * e, 6 * f + t * 0.44, t * 0.23);
          pivot.scale.setScalar((0.18 + 3.3 * d * d) * intensity * (frost ? 0.36 : 1));
        }
        pivot.updateMatrix();
        mesh.setMatrixAt(i, pivot.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
