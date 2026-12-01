import * as T from './vendor/three.module.js';
import { box, cylinder, setOperaCollision, surfaceTexture } from './harbour.js';

const radians = Math.PI / 180;

export async function operaHouse(scene) {
  const response = await fetch(new URL('./opera-surfaces.bin?edition=refined-eaves', import.meta.url));
  if (!response.ok) throw new Error('Unable to load the reconstructed roofs.');
  const data = await response.arrayBuffer();
  const header = new Uint32Array(data, 0, 4);
  const [vertexCount, indexCount] = header;
  const positions = new Float32Array(data, 16, vertexCount * 3);
  const indices = new Uint32Array(data, 16 + positions.byteLength, indexCount);
  const glazeOffset = 16 + positions.byteLength + indices.byteLength;
  const glazing = new Uint8Array(data, glazeOffset, vertexCount);
  const maskOffset = glazeOffset + vertexCount;
  const mask = new DataView(data, maskOffset, 12);
  const columns = mask.getUint16(8, true);
  const rows = mask.getUint16(10, true);
  setOperaCollision({
    minX: mask.getFloat32(0, true),
    minZ: mask.getFloat32(4, true),
    columns,
    rows,
    cells: new Uint8Array(data, maskOffset + 12, columns * rows),
  });
  const uvs = new Float32Array(vertexCount * 2);
  for (let i = 0; i < vertexCount; i++) {
    const x = positions[3 * i];
    const y = positions[3 * i + 1];
    const z = positions[3 * i + 2];
    uvs[2 * i] = (x + y * 0.31 + z * 0.12) / 2.35;
    uvs[2 * i + 1] = (z + y * 0.62) / 2.35;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geometry.setAttribute('glassCoverage', new T.BufferAttribute(glazing, 1, true));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();

  const shell = new T.MeshStandardMaterial({ map: surfaceTexture('shell'), color: 0xfff8e8, roughness: 0.48 });
  shell.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float glassCoverage;
        varying float facadeGlass;
        varying vec3 facadePoint;
        varying vec3 facadeNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        facadeGlass = glassCoverage;
        facadePoint = position;
        facadeNormal = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float facadeGlass;
        varying vec3 facadePoint;
        varying vec3 facadeNormal;
        float mullion(float value, float width) {
          float edge = max(fwidth(value), .006);
          return 1. - smoothstep(width, width + edge, abs(fract(value) - .5));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 direction = normalize(facadeNormal);
        float endWall = smoothstep(.73, .89, abs(direction.z)) * (1. - smoothstep(.27, .51, direction.y));
        float lowWall = (1. - smoothstep(11.15, 12.55, facadePoint.y)) * (1. - smoothstep(.15, .45, direction.y));
        float opacity = smoothstep(.54, .72, facadeGlass) * max(endWall, lowWall);
        float across = mix(facadePoint.x, facadePoint.z, smoothstep(.45, .82, abs(direction.x)));
        float bars = max(mullion(across / 1.17, .025), mullion(facadePoint.y / 2.05, .016));
        vec3 pane = mix(vec3(.054, .087, .102), vec3(.205, .143, .092), bars * .78);
        float stone = 1. - smoothstep(8.25, 9.06, facadePoint.y);
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.41, .34, .262), stone), pane, opacity);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .29 + bars * .34, opacity);`);
  };
  const opera = new T.Mesh(geometry, shell);
  opera.castShadow = true;
  scene.add(opera);
  dressPodium(scene);
}

function dressPodium(scene) {
  const stone = new T.MeshStandardMaterial({ color: 0xa99985, roughness: 0.92 });
  const trim = new T.MeshStandardMaterial({ color: 0xbeb09b, roughness: 0.83 });
  const joints = new T.MeshStandardMaterial({ color: 0x8f8171, roughness: 0.95 });
  const corridor = new T.MeshStandardMaterial({ color: 0x4a626a, roughness: 0.37, metalness: 0.14 });
  const bronze = new T.MeshStandardMaterial({ color: 0x766655, roughness: 0.55, metalness: 0.26 });
  for (const { from, to, go } of [
    { from: [-47, -48], to: [-48, 37], go: true },
    { from: [-48, 37], to: [-50, 76], go: false },
    { from: [47, 76], to: [47, -48], go: true },
    { from: [41, -54], to: [-43, -54], go: true },
  ]) {
    const dx = to[0] - from[0];
    const dz = to[1] - from[1];
    const length = Math.hypot(dx, dz);
    const face = new T.Group();
    face.position.set((from[0] + to[0]) / 2 - dz / length * 0.147, 0, (from[1] + to[1]) / 2 + dx / length * 0.147);
    face.rotation.y = -Math.atan2(dz, dx);
    scene.add(face);
    box(face, stone, 0, 4.34, 0, length - 0.05, 5.975, 0.045);
    box(face, trim, 0, 7.23, 0.15, length + 0.05, 0.25, 0.35);
    for (const height of [1.62, 5.40, 6.48]) box(face, joints, 0, height, 0.027, length - 0.06, 0.035, 0.018);
    const bays = Math.round(length / 4.7);
    const stride = length / bays;
    for (let bay = 0; bay < bays; bay++) {
      const x = -length / 2 + (bay + 0.5) * stride;
      box(face, joints, x + stride / 2 - 0.02, 6.15, 0.032, 0.026, 1.9, 0.02);
      if (!go || bay < 1 || bay > bays - 2 || (bay % 7 === 5)) continue;
      const door = bay % 7 === 2;
      const lowest = door ? 1.44 : 2.28;
      const top = 4.62;
      const panelHeight = top - lowest;
      const panelWidth = stride - 0.54;
      box(face, corridor, x, (top + lowest) / 2, 0.049, panelWidth, panelHeight, 0.042);
      box(face, trim, x, top + 0.11, 0.15, panelWidth + 0.22, 0.23, 0.29);
      box(face, trim, x, lowest, 0.10, panelWidth + 0.19, 0.105, 0.22);
      if (door) box(face, bronze, x, 2.43, 0.086, panelWidth, 0.065, 0.038);
      for (let i = 0; i <= 4; i++) {
        const offset = (i / 4 - 0.5) * panelWidth;
        box(face, bronze, x + offset, (top + lowest) / 2, 0.093, 0.078, panelHeight, 0.08);
      }
    }
  }
}

export function distantHarbour(scene) {
  const bridge = new T.Group();
  bridge.position.set(-310, 2, -293);
  bridge.rotation.y = -14 * radians;
  scene.add(bridge);
  const steel = new T.MeshStandardMaterial({ color: 0x51595b, roughness: 0.85 });
  const stone = new T.MeshStandardMaterial({ color: 0xa89d86, roughness: 0.9 });
  const base = new T.MeshStandardMaterial({ color: 0x748070, roughness: 0.86 });
  box(bridge, steel, 0, 37, 0, 317, 4, 12);
  for (const x of [-139, 139]) {
    for (const z of [-8, 8]) {
      box(bridge, stone, x, 23, z, 10, 46, 9);
      box(bridge, stone, x, 46, z, 11.4, 2.6, 10);
      box(bridge, stone, x, 49, z, 8.8, 4, 7.5);
    }
  }
  for (const z of [-6.5, 6.5]) {
    const arch = (x, lift) => new T.Vector3(x, 19 + 64 * (1 - (x / 137) ** 2) + lift, z);
    for (let x = -136; x < 135; x += 8) {
      const next = x + 8;
      for (const lift of [0, 6.1]) cylinder(bridge, steel, 0.95, arch(x, lift), arch(next, lift), 5);
      cylinder(bridge, steel, 0.44, arch(x, 0), arch(next, 6.1), 4);
      if (arch(x, 0).y > 38) cylinder(bridge, steel, 0.35, new T.Vector3(x, 38, z), arch(x, 0), 5);
    }
  }
  for (let i = 0; i < 19; i++) {
    const x = -530 + i * 47;
    const z = -486 + Math.cos(i * 1.37) * 28;
    const l = new T.Mesh(new T.SphereGeometry(1, 16, 8), base);
    l.scale.set(69, 8 + 9 * (Math.sin(i * 1.9) + 1), 55);
    l.position.set(x, -5, z);
    scene.add(l);
  }
}

export function createFerry(scene) {
  const ferry = new T.Group();
  scene.add(ferry);
  const green = new T.MeshStandardMaterial({ color: 0x405f55, roughness: 0.62 });
  const cream = new T.MeshStandardMaterial({ color: 0xe6d8ad, roughness: 0.54 });
  const glass = new T.MeshStandardMaterial({ color: 0x41616a, roughness: 0.29 });
  const hullPath = new T.Shape([[-10, 0], [-8.1, -2.1], [8.1, -2.1], [11.6, 0], [8.1, 2.1], [-8.1, 2.1]].map(p => new T.Vector2(...p)));
  const hull = new T.Mesh(new T.ExtrudeGeometry(hullPath, { depth: 0.75, bevelEnabled: true, bevelThickness: 0.23, bevelSize: 0.22, bevelSegments: 2, steps: 1 }), green);
  hull.rotation.x = -Math.PI / 2;
  ferry.add(hull);
  box(ferry, cream, 0, 1.18, 0, 14.8, 1.02, 3.65);
  box(ferry, cream, 1.4, 2.14, 0, 7.7, 0.86, 3.45);
  box(ferry, green, 1.2, 2.64, 0, 8.25, 0.18, 3.68);
  for (const side of [-1, 1]) {
    for (let x = -6; x < 7; x += 1.36) box(ferry, glass, x, 1.25, side * 1.835, 1.02, 0.46, 0.045);
    for (let x = -1.6; x < 5.6; x += 1.28) box(ferry, glass, x, 2.18, side * 1.73, 1, 0.48, 0.04);
  }
  cylinder(ferry, cream, 0.055, new T.Vector3(2.9, 2.65, 0), new T.Vector3(2.9, 4.03, 0));
  return ferry;
}
