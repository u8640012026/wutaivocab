import * as T from 'three';
import fragments from './barrier.json';

// Ten reusable meshes. Bake the Blender colors into vertices once per scene.
export function makeBarrier() {
  const group = new T.Group();
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  for (const parts of fragments) {
    const positions = [],
      colors = [];
    for (const [hex, vertices, indices] of parts) {
      const color = new T.Color('#' + hex);
      for (const i of indices) {
        positions.push(vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2]);
        colors.push(color.r, color.g, color.b);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const origin = geo.boundingBox.getCenter(new T.Vector3());
    geo.center();
    const piece = new T.Mesh(geo, paint);
    piece.position.copy(origin);
    piece.userData.origin = origin;
    group.add(piece);
  }
  return group;
}

// Reconstruct each arc from race time, including after pause or a dropped frame.
export function updateBarrier(group, drive, pose) {
  const event = drive.obstacle || drive.impact;
  const t = event ? Math.max(0, drive.time - event.time) : 0;
  group.visible = !!event && t < 0.58;
  if (!group.visible) return;
  const travel = drive.s - event.s;
  pose(group, event.lane, event.s + Math.max(0, travel) * (0.94 - 0.55 * t));
  const fade = 1 - T.MathUtils.smoothstep(t, 0.31, 0.58);
  group.children.forEach((piece, i) => {
    const p = piece.userData.origin,
      sign = Math.sign(p.x);
    const phase = (i * 7) % 11;
    const launch = 3.4 + phase * 0.32;
    piece.position.set(
      p.x + sign * t * (6 + phase * 0.45),
      Math.max(0.14, p.y + launch * t - 10 * t * t),
      p.z + t * (phase - 5) * 0.58,
    );
    piece.rotation.set(t * (5 + phase), sign * t * 6, sign * t * (4 - phase));
    piece.scale.setScalar(fade);
  });
}
