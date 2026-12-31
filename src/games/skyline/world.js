import { updateBarrier } from './barrier';
import * as T from 'three';
import {
  roadX,
  elevation,
  heading,
  incline,
  rollCourse,
  duration,
  laneWidth,
  setLaunch,
  rampLength,
} from './course';
import { evening, roadFurniture } from './scenery';
import { sunset, trackLength, startSpeed, maxSpeed } from './drive';
import { makeCar } from './car';
import skyUrl from './sky.webp';
import roadUrl from './clean_asphalt.webp';
import wallUrl from './concrete.webp';

// CC0, Poly Haven: kloppenheim_05_puresky, clean_asphalt and concrete.
export async function textures() {
  const loader = new T.TextureLoader();
  const [sky, asphalt, wall] = await Promise.all(
    [skyUrl, roadUrl, wallUrl].map((url) => loader.loadAsync(url)),
  );
  for (const map of [sky, asphalt, wall]) {
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
  }
  sky.mapping = T.EquirectangularReflectionMapping;
  return { sky, asphalt, wall };
}

export function position(s, lateral = 0, height = 0) {
  const yaw = heading(s);
  return new T.Vector3(
    roadX(s) + lateral * Math.cos(yaw),
    elevation(s) + height,
    -s - lateral * Math.sin(yaw),
  );
}

const box = new T.BoxGeometry();
const basic = (color) => new T.MeshBasicMaterial({ color });
const matte = (color, map = null) => new T.MeshLambertMaterial({ color, map });

function randomSource(seed = 8176) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Each pane has its own blind height, mullions and reflection gradient.
// Only the deeper structural parts need geometry.
function facade(random, tint, columns) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const pane = 512 / columns;
  for (let y = 0; y < 1024; y += 64) {
    const floorLight = random() * 0.15;
    for (let x = 0; x < 511; x += pane) {
      const glass = ctx.createLinearGradient(x, y, x + 5, y + 64);
      glass.addColorStop(0, '#183348');
      glass.addColorStop(0.68, tint);
      glass.addColorStop(1, '#aac7d5');
      ctx.fillStyle = glass;
      ctx.fillRect(x, y, pane + 1, 65);
      ctx.fillStyle = 'rgba(9,31,51,' + (random() * 0.45 + floorLight) + ')';
      ctx.fillRect(x, y, pane, 64);
      if (random() < 0.45) {
        ctx.fillStyle = random() < 0.15 ? '#ffdfaa' : '#bcc5c3';
        ctx.globalAlpha = random() * 0.45 + 0.13;
        ctx.fillRect(x, y, pane, 8 + random() * 44);
        ctx.globalAlpha = 1;
      }
      // Office lights vary in warmth, width and occupancy across a floor.
      if (random() < 0.145) {
        const glow = ctx.createLinearGradient(x, y, x, y + 51);
        glow.addColorStop(0, '#fff9ce');
        glow.addColorStop(1, random() > 0.5 ? '#e58755' : '#fbc278');
        ctx.fillStyle = glow;
        ctx.fillRect(x + 2, y + 3, pane - 3, 44);
        ctx.fillStyle = '#523446aa';
        ctx.fillRect(x + pane * 0.2, y + 41, pane * 0.69, 6);
        ctx.fillRect(x + pane * 0.49, y + 25, pane * 0.2, 11);
        ctx.fillRect(x + pane * 0.66, y + 16, 1, 31);
      }
      ctx.fillStyle = '#142733';
      ctx.fillRect(x, y, 2, 64);
      ctx.fillRect(x, y + 47, pane, 4);
      ctx.fillStyle = '#a2b6bd';
      ctx.fillRect(x + 2, y, 1, 64);
      ctx.fillRect(x, y + 51, pane, 1);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, metalness: 0.36, roughness: 0.27 });
}

// Break up the silhouette and vary the colour inside each crown. Instancing
// keeps whole streets of greenery in a single draw call.
function leafCluster() {
  const random = randomSource();
  const geometry = new T.IcosahedronGeometry(1, 1);
  const points = geometry.getAttribute('position');
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const r = 0.93 + Math.sin(x * 26 + y * 33 + z * 7) * 0.12;
    points.setXYZ(i, x * r, y * r, z * r);
    const value = 0.56 + 0.32 * y + random() * 0.17;
    colors.push(value, value * 0.97, value * 0.92);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function roadWear() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = randomSource();
  const across = ctx.createLinearGradient(0, 0, 1024, 0);
  for (const [p, alpha] of [
    [0, 0.64],
    [0.055, 0.04],
    [0.5, 0],
    [0.945, 0.04],
    [1, 0.64],
  ]) {
    across.addColorStop(p, 'rgba(10,18,22,' + alpha + ')');
  }
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 1024, 512);
  for (const lane of [-laneWidth, 0, laneWidth]) {
    for (const wheel of [-0.88, 0.88]) {
      const center = 512 + ((lane + wheel) * 1024) / 15.6;
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = 'rgba(0,9,18,' + random() * 0.047 + ')';
        ctx.fillRect(center + (random() + random() - 1) * 42, 0, random() * 4, 512);
      }
    }
  }
  ctx.fillStyle = '#08152180';
  ctx.fillRect(0, 10, 1024, 1);
  ctx.fillStyle = '#ffffff24';
  ctx.fillRect(0, 11, 1024, 1);
  const map = new T.CanvasTexture(canvas);
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

function buildCity(scene, maps, length) {
  const random = randomSource(Math.floor(Math.random() * 4294967296));
  const stone = matte(0xe7e4d9, maps.wall);
  const ivory = matte(0xebe5d9);
  const metal = matte(0x536678);
  const dark = matte(0x213343);
  const orange = matte(0xfa652c);
  const white = matte(0xfdfaf0);
  const windows = ['#5b9ab6', '#468197', '#6993ab', '#a49b8e', '#557693', '#7a9dbc'].map(
    (tint, i) => facade(random, tint, 8 + i * 2),
  );
  const batches = new Map();
  const transform = new T.Object3D();
  function block(material, point, width, height, depth, yaw = 0, pitch = 0) {
    transform.position.copy(point);
    transform.rotation.set(pitch, yaw, 0, 'YXZ');
    transform.scale.set(width, height, depth);
    transform.updateMatrix();
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(transform.matrix.clone());
  }

  function beam(a, b, width, material, height = width) {
    const axis = b.clone().sub(a);
    const yaw = Math.atan2(axis.x, axis.z);
    block(
      material,
      a.clone().lerp(b, 0.5),
      width,
      height,
      axis.length(),
      yaw,
      -Math.atan2(axis.y, Math.hypot(axis.x, axis.z)),
    );
  }

  const rim = basic(0xffbf7e);
  const trim = [ivory, metal, matte(0xbf7850), matte(0xabb8be), matte(0xd1be9e)];
  const landscaping = randomSource();
  const crowns = [];
  function garden(x, y, z, length) {
    block(ivory, new T.Vector3(x, y, z), 3.3, 0.56, length);
    for (let i = 1; i < length; i += 2.45) {
      const h = 0.6 + landscaping() ** 3 * 2.4;
      const point = new T.Vector3(x, y + h * 0.64, z - length / 2 + i);
      block(dark, point, 0.14, h * 1.25, 0.14);
      for (let k = 0; k < 3; k++) {
        const center = point
          .clone()
          .add(
            new T.Vector3(
              landscaping() * 1.5 - 0.75,
              h * 0.66 + landscaping(),
              landscaping() * 1.8 - 0.9,
            ),
          );
        crowns.push({
          center,
          radius: 0.56 + landscaping() * 0.75,
          color: new T.Color().setHSL(
            0.21 + landscaping() * 0.08,
            0.43,
            0.23 + landscaping() * 0.21,
          ),
        });
      }
    }
  }
  function tower(x, z, width, depth, top, close) {
    const foot = -49;
    const height = top - foot;
    const skin = windows[Math.floor(random() * windows.length)];
    const frame = trim[Math.floor(random() * trim.length)];
    const floors = Math.ceil(height / 3.55);
    const step = height / floors;
    const balcony = random() < 0.38;
    const corner = Math.sign(x - roadX(-z));
    const face = x - (corner * width) / 2;
    const front = z + depth / 2;
    const center = (foot + top) / 2;
    const point = (a, b, c) => new T.Vector3(a, b, c);
    const panels = Math.ceil(floors / 16);
    for (let k = 0; k < panels; k++) {
      block(skin, point(x, foot + ((k + 0.5) * height) / panels, z), width, height / panels, depth);
    }
    block(frame, point(x, top, z), width + 0.7, 1, depth + 0.7);
    if (top > 32 && random() < 0.55) {
      block(rim, point(x, top - 0.7, front + 0.42), width, 0.19, 0.12);
      block(rim, point(face - corner * 0.45, top - 0.7, z), 0.13, 0.19, depth);
      block(rim, point(face - corner * 0.45, top - 6, z), 0.14, 11, 0.14);
    }
    block(metal, point(x - 1, top + 1.8, z), width * 0.63, 3.5, depth * 0.54);
    if (random() < 0.38) block(dark, point(x, top + 6, z), 0.22, 12, 0.22);
    if (!close) {
      if (Math.abs(x) < 110) {
        const fins = Math.floor(landscaping() * 7) + 3;
        const rib = landscaping() * 1.05 + 0.28;
        for (let k = 0; k <= fins; k++) {
          block(frame, point(x + width * (k / fins - 0.5), center, front), rib, height + 1, 0.85);
          block(frame, point(face, center, front - (k * depth) / fins), 0.7, height + 1, rib);
        }
        for (let y = top - 1; y > -8; y -= step * 5) {
          block(frame, point(x, y, z), width + 0.64, 0.72, depth + 0.64);
        }
      }
      return;
    }
    for (let y = top - 3.6; y > -12; y -= step * 6) {
      garden(face - corner * 2.2, y, z, depth * 0.94);
    }
    const spacing = 2 + Math.floor(random() * 4);
    const rib = balcony ? 0.42 : 0.82;
    for (let k = 0; k <= spacing; k++) {
      block(frame, point(face, center, front - (k * depth) / spacing), rib, height, rib, 0);
      block(frame, point(x + width * (k / spacing - 0.5), center, front), rib, height, rib);
    }
    const band = random() < 0.5 ? 1 : 2;
    for (let floor = 0; floor < floors && top - floor * step > -25; floor += band) {
      const y = top - floor * step;
      block(frame, point(x, y, front), width + 0.5, 0.29, 0.84);
      block(frame, point(face, y, z), 0.9, 0.29, depth);
      if (balcony && floor > 0) {
        const offset = ((Math.floor(floor / 4) % 2) - 0.5) * depth * 0.35;
        block(ivory, point(face - corner * 0.82, y, z + offset), 2.25, 0.3, depth * 0.58);
        block(metal, point(face - corner * 1.85, y + 0.5, z + offset), 0.13, 0.85, depth * 0.58);
        block(white, point(face - corner * 1.85, y + 0.96, z + offset), 0.16, 0.07, depth * 0.58);
      }
    }
    block(stone, point(x + corner * width * 0.26, center, front + 0.3), width * 0.16, height, 1);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let s = -22; s < length + 100; s += 29 + random() * 16) {
        if (row === 0 && s % 608 > 145 && s % 608 < 325) continue;
        if (row === 0 && side > 0 && s % 608 < 90) continue;
        const x = roadX(s) + side * (36 + random() * 9 + row * 40);
        tower(
          x,
          -s,
          16 + random() * 13,
          18 + random() * 10,
          elevation(s) + 4 + random() * (row ? 66 : 34),
          row === 0,
        );
      }
    }
  }
  // Lit observation decks and needle spires punctuate the open river spans.
  const beacon = basic(0xff6240),
    gold = basic(0xffcb74);
  for (let section = 0; section < length; section += 608) {
    const x = section % 1216 === 0 ? -50 : 50;
    for (const [side, offset] of [
      [x, 218],
      [-x, 313],
    ]) {
      const s = section + offset;
      const base = elevation(s) + 53;
      const shaft = (mat, y, w, h) => block(mat, new T.Vector3(side, y, -s), w, h, w, Math.PI / 4);
      shaft(ivory, base - 49, 4.6, 98);
      shaft(metal, base + 18, 0.8, 52);
      for (let i = 0; i < 6; i++) {
        shaft(i % 2 ? metal : ivory, base + i * 1.45, 10 + i * 1.22, 1.53);
      }
      shaft(windows[2], base + 10, 15, 5);
      shaft(gold, base + 7.7, 16, 0.43);
      shaft(gold, base + 12.5, 16, 0.45);
      shaft(metal, base + 13.6, 16, 1.6);
      shaft(ivory, base + 17, 5, 6);
      shaft(orange, base + 23, 2, 6);
      shaft(beacon, base + 44, 0.99, 1.7);
    }
  }
  // Harbour skyline glimpsed between the spans.
  for (let i = 0; i < length / 9; i++) {
    const side = i % 2 ? 1 : -1;
    tower(
      side * (130 + random() * 180),
      -random() * length,
      25,
      28,
      18 + random() ** 2 * 97,
      false,
    );
  }
  // Stepped, planted podiums along the exposed side of the viaduct.
  for (const [x, z, top] of [
    [34, -29, 18],
    [-39, -127, 8],
    [23, -336, 6],
    [-34, -411, 1],
  ]) {
    const side = Math.sign(x);
    for (let i = 0; i < 3; i++) {
      const y = top - i * 5;
      const face = roadX(-z) + side * (36 - i * 3);
      block(windows[2], new T.Vector3(face + side * 8, y - 2.5, z), 16, 5, 31);
      garden(face - side * 1.6, y - 0.3, z, 31);
      block(ivory, new T.Vector3(face + side * 8, y, z), 16, 0.55, 31.5);
    }
  }
  const leaves = leafCluster();
  const foliage = new T.MeshLambertMaterial({ vertexColors: true });
  const groves = new Map();
  for (const crown of crowns) {
    const id = Math.floor(-crown.center.z / 140);
    if (!groves.has(id)) groves.set(id, []);
    groves.get(id).push(crown);
  }
  for (const group of groves.values()) {
    const trees = new T.InstancedMesh(leaves, foliage, group.length);
    group.forEach(({ center, radius, color }, i) => {
      transform.scale.set(radius, radius * 1.24, radius);
      transform.position.copy(center);
      transform.rotation.set(i, i * 0.51, 0);
      transform.updateMatrix();
      trees.setMatrixAt(i, transform.matrix);
      trees.setColorAt(i, color);
    });
    trees.castShadow = trees.receiveShadow = true;
    scene.add(trees);
  }
  block(matte(0x7c627a), new T.Vector3(0, -34, -length / 2), 1500, 1, length + 650);
  const amber = basic(0xffca42);
  // Mark the outside of the faster bends with roadside reflectors.
  for (let start = 36; start < length - 40; start += 54) {
    const turn = heading(start + 30) - heading(start);
    if (Math.abs(turn) < 0.11) continue;
    const side = Math.sign(turn);
    for (let i = 0; i < 5; i++) {
      const s = start + i * 6;
      const yaw = heading(s) + side * 0.26;
      const base = position(s, side * 7.68, 2.12);
      block(dark, base, 0.97, 1.1, 0.13, yaw);
      for (const dir of [-1, 1]) {
        const p = base
          .clone()
          .add(new T.Vector3(Math.sin(yaw) * 0.09, dir * 0.215, Math.cos(yaw) * 0.09));
        transform.position.copy(p);
        transform.rotation.set(0, yaw, side * dir * 0.7, 'YXZ');
        transform.scale.set(0.79, 0.23, 0.06);
        transform.updateMatrix();
        if (!batches.has(amber)) batches.set(amber, []);
        batches.get(amber).push(transform.matrix.clone());
      }
    }
  }
  const light = basic(0xfff7d2);
  const edge = matte(0xa4abb0);
  const steel = matte(0xe0edf2);
  for (let s = -20; s < length; s += 4) {
    for (const side of [-1, 1]) {
      const point = (x, y) => position(s, x * side, y);
      const part = (mat, x, y, w, h, d) => block(mat, point(x, y), w, h, d, heading(s), incline(s));
      part(white, laneWidth / 2, 0.014, 0.15, 0.015, 2.15);
      part(metal, 7.58, 1.14, 0.12, 0.72, 0.15);
      part(dark, 7.44, 0.66, 0.15, 0.26, 0.48);
      part(edge, 7.48, 0.43, 0.07, 0.86, 0.07);
      if (s % 12 === 0) {
        part(white, 7.61, 1.73, 0.16, 0.41, 0.18);
        part(orange, 7.61, 1.86, 0.17, 0.15, 0.19);
      }
      part(amber, 7.42, 0.68, 0.13, 0.17, 0.28);
      if (s % 24 === 0) {
        part(metal, 7.94, 3.9, 0.14, 8, 0.14);
        beam(point(7.94, 7.8), point(6.25, 8.39), 0.13, metal);
        part(dark, 5.85, 8.39, 1.06, 0.16, 0.44);
        part(light, 5.85, 8.31, 0.91, 0.04, 0.34);
        part(stone, 4.6, -23, 2.1, 44, 2.6);
      }
      if (s % 608 >= 152 && s % 608 <= 304 && s % 8 === 0) {
        const pylon = Math.floor(s / 608) * 608 + (s % 608 < 232 ? 188 : 268);
        beam(
          point(8.5, 0),
          position(pylon, side * 8.5, 45 - Math.abs(pylon - s) * 0.36),
          0.13,
          steel,
        );
      }
    }
  }
  for (let section = 0; section < length; section += 608) {
    for (const s of [section + 188, section + 268]) {
      for (const side of [-1, 1]) {
        block(ivory, position(s, 8.65 * side, 8), 1.65, 76, 2.2, heading(s));
        block(orange, position(s, 8.65 * side, 44), 1.7, 2, 2.25, heading(s));
      }
      block(ivory, position(s, 0, 34), 18, 2, 2, heading(s));
    }
  }

  // Continuous ribbons share the exact same sampled cross sections, including bank edges.
  function ribbon(left, bottom, right, top, material, scale = 4) {
    const points = [],
      uv = [],
      indices = [];
    for (let s = -28; s <= length; s++) {
      const i = points.length / 3;
      points.push(...position(s, left, bottom).toArray(), ...position(s, right, top).toArray());
      uv.push(0, s / scale, Math.hypot(left - right, top - bottom) / scale, s / scale);
      if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    material.side = T.DoubleSide;
    const mesh = new T.Mesh(geo, material);
    mesh.userData.strip = [left, bottom, right, top];
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  ribbon(-7.8, 0, 7.8, 0, matte(0xe1e3e9, maps.asphalt), 6);
  ribbon(-7.8, 0.006, 7.8, 0.006, roadWear(), 15.6);
  for (const sign of [-1, 1]) {
    ribbon(6.82 * sign, 0.018, 6.99 * sign, 0.018, white);
    ribbon(7.18 * sign, 0.02, 7.29 * sign, 0.02, matte(0xffb833));
    ribbon(7.46 * sign, -1.45, 7.57 * sign, 0.92, stone);
    ribbon(7.57 * sign, 0.92, 8 * sign, 0.92, ivory);
    ribbon(7.52 * sign, 1.42, 7.52 * sign, 1.55, steel);
    ribbon(7.52 * sign, 1.55, 7.7 * sign, 1.55, ivory);
  }

  // Spatial batches keep distant geometry out of the tablet's vertex workload.
  for (const [material, matrices] of batches) {
    const sections = new Map();
    for (const matrix of matrices) {
      const id = Math.floor(-matrix.elements[14] / 190);
      if (!sections.has(id)) sections.set(id, []);
      sections.get(id).push(matrix);
    }
    for (const chunk of sections.values()) {
      const mesh = new T.InstancedMesh(box, material, chunk.length);
      chunk.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = !material.isMeshBasicMaterial && material !== white;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
}

export function createWorld(canvas, maps, theme = sunset, shared) {
  const renderer = shared ?? new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.environment = maps.sky;
  scene.environmentIntensity = 0.49;
  const dome = evening(maps.sky);
  scene.add(dome);
  scene.fog = new T.FogExp2(0xf39a86, 0.005);
  const length = trackLength(theme);
  const sun = new T.DirectionalLight(0xffa15a, 3.15);
  sun.target.position.set(0, 0, -length / 2);
  sun.position.set(1560, 1480, -length / 2 - 540);
  sun.castShadow = true;
  const shadowWidth = Math.min(renderer.capabilities.maxTextureSize, 4096);
  sun.shadow.mapSize.set(shadowWidth, 1024);
  Object.assign(sun.shadow.camera, {
    left: -length / 2 - 150,
    right: length / 2 + 150,
    top: 830,
    bottom: -830,
    near: 1,
    far: 3800,
  });
  sun.shadow.normalBias = 0.16;
  sun.shadow.bias = -0.00015;
  scene.add(sun, sun.target, new T.HemisphereLight(0xd1c6ff, 0xe9968f, 1.32));
  const city = new T.Group();
  scene.add(city);
  buildCity(city, maps, length);
  const { gate, barrier } = roadFurniture(scene);
  const car = makeCar(theme.vehicle);
  const contactShadow = car.children.find((m) => m.geometry?.parameters?.width === 4.1);
  const plumes = new T.Group();
  for (const x of [-0.75, 0.75]) {
    for (const core of [false, true]) {
      const jet = new T.Mesh(
        new T.ConeGeometry(core ? 0.092 : 0.155, 1, 12, 1, true),
        new T.MeshBasicMaterial({
          color: core ? 0xffedb2 : 0xff791a,
          transparent: true,
          opacity: core ? 0.85 : 0.38,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      jet.rotation.x = Math.PI / 2;
      jet.scale.y = core ? 0.56 : 1;
      jet.position.set(x, 0, jet.scale.y / 2);
      plumes.add(jet);
    }
  }
  plumes.position.set(0, 0.32, 2.24);
  car.add(plumes);
  let launch;
  const ramp = new T.Group();
  scene.add(ramp);
  const marking = new T.MeshBasicMaterial({ color: 0xffed79 });
  function prepareJump(where) {
    launch = Math.floor(where);
    setLaunch(launch);
    const end = launch + rampLength;
    for (const mesh of city.children) {
      if (mesh.userData.strip) {
        const [left, bottom, right, top] = mesh.userData.strip;
        const pos = mesh.geometry.attributes.position;
        for (let z = launch; z <= end; z++) {
          const a = position(z, left, bottom),
            b = position(z, right, top);
          const index = (z + 28) * 2;
          pos.setXYZ(index, a.x, a.y, a.z);
          pos.setXYZ(index + 1, b.x, b.y, b.z);
        }
        pos.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        mesh.frustumCulled = false;
      } else if (mesh.isInstancedMesh) {
        // Remove old deck furniture in the actual jump corridor only.
        const matrix = new T.Matrix4(),
          removed = new T.Matrix4().makeScale(0, 0, 0);
        let changed = false;
        for (let j = 0; j < mesh.count; j++) {
          mesh.getMatrixAt(j, matrix);
          const z = -matrix.elements[14];
          if (z >= launch - 6 && z < end + 380 && Math.abs(matrix.elements[12] - roadX(z)) < 40) {
            matrix.setPosition(0, -9000, 0);
            mesh.setMatrixAt(j, removed.copyPosition(matrix));
            changed = true;
          }
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (let z = launch + 4; z < end - 2; z += 5) {
      for (const side of [-1, 1]) {
        const stripe = new T.Mesh(box, marking);
        stripe.position.copy(position(z, 2.3 * side, 0.045));
        stripe.rotation.set(incline(z), heading(z), 0, 'YXZ');
        stripe.scale.set(0.16, 0.05, 3);
        ramp.add(stripe);
        if ((z - launch - 4) % 15 === 0) {
          const holder = new T.Group();
          holder.position.copy(position(z, 0, 0.08));
          holder.rotation.copy(stripe.rotation);
          const chevron = new T.Mesh(box, marking);
          chevron.rotation.y = -side * 0.52;
          chevron.scale.set(2.11, 0.04, 0.4);
          chevron.position.x = side * 0.88;
          holder.add(chevron);
          ramp.add(holder);
        }
      }
    }
    renderer.shadowMap.needsUpdate = true;
  }
  function reset() {
    ramp.clear();
    launch = undefined;
    const resources = new Set();
    city.children.forEach((mesh) => {
      if (mesh.isInstancedMesh) mesh.dispose();
      if (mesh.geometry !== box) resources.add(mesh.geometry);
      resources.add(mesh.material);
      if (mesh.material.map && !Object.values(maps).includes(mesh.material.map))
        resources.add(mesh.material.map);
    });
    city.clear();
    resources.forEach((r) => r.dispose());
    rollCourse();
    buildCity(city, maps, length);
    renderer.shadowMap.needsUpdate = true;
  }
  scene.add(car);
  const camera = new T.PerspectiveCamera(54, 1, 0.1, 410);
  const projected = new T.Vector3();
  // Downshift quickly, require three good windows before restoring a tier.
  const levels = [
    { pixels: 420000, view: 195, trees: 78 },
    { pixels: 710000, view: 245, trees: 130 },
    { pixels: 1200000, view: 315, trees: 185 },
    { pixels: 1950000, view: 380, trees: 295 },
  ];
  let tier = 3,
    windowTime = 0,
    frames = 0,
    good = 0;
  function draw(s, x, steering, drive, dt) {
    if (
      theme.takeoff &&
      launch === undefined &&
      (drive.launchS != null || (drive.gateTime === theme.takeoff && !drive.obstacle))
    )
      prepareJump(drive.launchS ?? drive.gate);
    const flight = Math.max(0, drive.time - (theme.takeoff ?? Infinity));
    const takeoff = launch === undefined ? 0 : T.MathUtils.smoothstep(s - launch, 0, rampLength);
    const climb = launch === undefined ? 0 : Math.max(0, s - launch - rampLength);
    const soar = T.MathUtils.smoothstep(climb, 0, 145);
    if (contactShadow) contactShadow.material.opacity = 1 - T.MathUtils.smoothstep(climb, 0, 5);
    plumes.visible = takeoff > 0.1;
    plumes.scale.z = takeoff * (1.8 + 0.17 * Math.sin(flight * 27) + soar);
    dome.material.uniforms.lift.value = takeoff;
    dome.material.uniforms.approach.value = T.MathUtils.smoothstep(flight, 2.1, 5.25);
    ramp.visible = launch !== undefined;
    if (dt > 0 && Number.isFinite(dt)) {
      frames++;
      windowTime += dt;
      if (windowTime >= 2) {
        const fps = frames / windowTime;
        canvas.dataset.fps = String(Math.round(fps));
        good = fps > 52 ? good + 1 : 0;
        if (fps < 34) tier = Math.max(0, tier - 1);
        if (good >= 3) {
          tier = Math.min(3, tier + 1);
          good = 0;
        }
        canvas.dataset.budget = tier <= 1 ? 'low' : 'high';
        frames = windowTime = 0;
      }
    }
    const { pixels: budget, view, trees } = levels[tier];
    scene.fog.density += (1.82 / view - scene.fog.density) * 0.04;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const aspect = width / height;
    const scale = Math.min(devicePixelRatio, 1.65, Math.sqrt(budget / (width * height)));
    if (
      canvas.width !== Math.floor(width * scale) ||
      canvas.height !== Math.floor(height * scale)
    ) {
      renderer.setSize(width * scale, height * scale, false);
    }
    const rush = Math.max(0, (drive.speed - startSpeed) / (maxSpeed - startSpeed));
    const fov =
      Math.max(51, T.MathUtils.radToDeg(2 * Math.atan((aspect <= 1 ? 0.46 : 0.53) / aspect))) +
      (aspect <= 1 ? 3 : 6) * rush +
      drive.boost * 1.6;
    if (camera.aspect !== aspect || Math.abs(camera.fov - fov) > 0.01) {
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      if (aspect <= 1) camera.projectionMatrix.elements[9] = 0.13;
    }
    const center = s - 2.1;
    car.userData.brakes(
      drive.time < Math.max(drive.brakingUntil, drive.noticeUntil),
      Math.max(drive.boost, takeoff),
    );
    car.position.copy(position(center, x, 0.035));
    car.rotation.set(incline(center), heading(center) - steering * 0.105, -steering * 0.038, 'YXZ');
    const eye = position(
      center - 8.55 - soar * 3.5,
      x * (aspect <= 1 ? 0.86 : 0.72),
      (aspect <= 1 ? 3.18 : 2.74) + soar * 1.1,
    );
    camera.position.copy(eye);
    camera.lookAt(position(center + 12, x * (aspect <= 1 ? 0.49 : 0.59), 0.59 + soar * 3.2));
    dome.position.copy(eye);
    const target = drive.gate;
    gate.visible = drive.gateTime <= (theme.duration ?? duration) && !drive.obstacle;
    gate.position.copy(position(target));
    gate.rotation.set(incline(target), heading(target), 0, 'YXZ');
    updateBarrier(barrier, drive, (object, lane, where) => {
      object.position.copy(position(where, (lane - 1) * laneWidth));
      object.rotation.set(incline(where), heading(where), 0, 'YXZ');
    });
    // Each ribbon has six indices per unit. Submit only the visible span,
    // independent of the distance the student has already travelled.
    const startIndex = Math.max(0, Math.floor(s) - 24 + 28) * 6;
    const indexCount = (view + 52) * 6;
    for (const mesh of city.children) {
      if (!mesh.isInstancedMesh) {
        const available =
          launch === undefined
            ? indexCount
            : Math.max(0, (launch + rampLength + 28) * 6 - startIndex);
        mesh.geometry.setDrawRange(startIndex, Math.min(indexCount, available));
        continue;
      }
      if (!mesh.boundingBox) mesh.computeBoundingBox();
      mesh.visible =
        renderer.shadowMap.needsUpdate ||
        (mesh.boundingBox.max.z >= -s - (mesh.geometry === box ? view : trees) &&
          mesh.boundingBox.min.z <= -s + 25);
    }
    renderer.render(scene, camera);
    if (!gate.visible) return null;
    const project = (lateral) => {
      projected.copy(position(target, lateral, 6.3)).project(camera);
      return [((1 + projected.x) * width) / 2, ((1 - projected.y) * height) / 2];
    };
    return [project(-laneWidth), project(0), project(laneWidth)];
  }
  function dispose() {
    if (!shared) renderer.dispose();
    const resources = new Set(Object.values(maps));
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry && obj.geometry !== box) resources.add(obj.geometry);
      if (obj.material) {
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
      }
    });
    resources.forEach((r) => r.dispose());
    sun.shadow.dispose();
    marking.dispose();
  }
  return { draw, reset, dispose };
}
