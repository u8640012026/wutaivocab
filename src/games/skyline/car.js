import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeCar(vehicle) {
  const car = new T.Group();
  const paint = new T.MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    color: vehicle.paint,
    roughness: 0.18,
    metalness: 0.34,
    envMapIntensity: 1.72,
  });
  const glass = new T.MeshStandardMaterial({ color: 0x112532, roughness: 0.15, metalness: 0.84 });
  const graphite = new T.MeshStandardMaterial({
    color: 0x14191e,
    roughness: 0.44,
    metalness: 0.46,
  });
  const chrome = new T.MeshStandardMaterial({ color: 0xb0b7ba, roughness: 0.24, metalness: 0.89 });
  const black = new T.MeshBasicMaterial({ color: 0x090c13 });
  const red = new T.MeshBasicMaterial({ color: 0xff1823 });
  const glow = new T.MeshBasicMaterial({ color: 0xff9782 });
  function add(geo, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  }
  function box(mat, x, y, z, w, h, d, r = 0) {
    return add(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
    );
  }
  // Stations along the car describe distinct shoulder and waist profiles.
  function shell(stations, mat) {
    const vertices = [],
      faces = [];
    for (const [z, w, low, high] of stations) {
      const i = vertices.length / 3;
      const rise = high - low;
      const half = [
        [0, 1],
        [0.69, 0.99],
        [0.87, 0.96],
        [0.97, 0.83],
        [1, 0.61],
        [0.99, 0.4],
        [0.94, 0.12],
        [0.84, 0],
        [0, 0],
      ];
      const contour = [
        ...half,
        ...half
          .slice(1, -1)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ];
      const n = contour.length;
      for (const [x, y] of contour) vertices.push(x * w, low + y * rise, z);
      for (let j = 0; j < n; j++) {
        const a = i + j,
          b = i + ((j + 1) % n);
        if (i) faces.push(a - n, a, b, a - n, b, b - n);
        if (j > 0 && j < n - 1) {
          if (!i) faces.push(i, a, b);
          if (z === stations.at(-1)[0]) faces.push(i, b, a);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    add(geo, mat);
  }

  shell(
    [
      [-2.22, 0.81, 0.18, 0.55],
      [-2.06, 0.95, 0.16, 0.69],
      [-1.42, 1.02, 0.16, 0.85],
      [-0.9, 0.99, 0.18, 0.87],
      [0.25, 0.96, 0.19, 0.83],
      [0.85, 1.04, 0.17, 0.91],
      [1.32, 1.08, 0.18, 0.98],
      [1.82, 1.05, 0.19, 0.94],
      [2.04, 1.01, 0.21, 0.91],
      [2.12, 0.96, 0.27, 0.88],
    ],
    paint,
  );
  shell(
    [
      [-1.22, 0.86, 0.76, 0.81],
      [-0.42, 0.79, 0.78, 1.21],
      [-0.2, 0.785, 0.78, 1.26],
      [0.56, 0.79, 0.76, 1.26],
      [0.83, 0.82, 0.78, 1.2],
      [1.66, 0.91, 0.77, 0.93],
    ],
    glass,
  );
  box(paint, 0, 1.232, 0.17, 1.39, 0.084, 0.98, 0.04);
  box(graphite, 0, 1.271, 0.17, 1.08, 0.02, 0.9);
  for (let i = 0; i < 5; i++) {
    box(graphite, 0, 1.17 - i * 0.045, 1 + i * 0.14, 1.29 + i * 0.028, 0.029, 0.08).rotation.x =
      0.3;
  }
  box(graphite, 0, 0.695, 2.1, 1.98, 0.31, 0.12, 0.058);
  box(black, 0, 0.68, 2.159, 1.89, 0.22, 0.034, 0.016);
  box(paint, 0, 0.866, 2.08, 1.97, 0.07, 0.17, 0.03);
  box(paint, 0, 0.451, 2.089, 1.91, 0.145, 0.128, 0.06);
  box(graphite, 0, 0.279, 2.056, 1.95, 0.29, 0.23, 0.065);
  box(black, 0, 0.17, 2.085, 2.06, 0.085, 0.25, 0.026);
  box(red, 0, 0.756, 2.18, 1.72, 0.019, 0.012);
  for (const sign of [-1, 1]) {
    for (const z of [-1.37, 1.32]) {
      const wheel = (mat, r, len, x) => {
        add(new T.CylinderGeometry(r, r, len, 36), mat, x * sign, 0.351, z).rotation.z =
          Math.PI / 2;
      };
      wheel(black, 0.355, 0.315, 0.93);
      wheel(graphite, 0.264, 0.33, 0.93);
      wheel(chrome, 0.19, 0.345, 0.93);
      wheel(graphite, 0.16, 0.35, 0.93);
    }
    box(graphite, sign * 0.965, 0.165, 0, 0.12, 0.115, 2.15, 0.04);
    box(graphite, sign * 0.878, 0.486, 2.147, 0.093, 0.16, 0.036, 0.018).rotation.z = -sign * 0.43;
    box(paint, sign * 0.875, 0.914, 1.4, 0.18, 0.11, 0.91, 0.05).rotation.x = 0.036;
    box(black, sign * 0.311, 0.533, 2.161, 0.048, 0.045, 0.019);
    box(paint, sign * 0.726, 0.534, 2.158, 0.165, 0.016, 0.015);
    box(graphite, sign * 0.33, 0.903, 1.91, 0.085, 0.019, 0.33).rotation.x = 0.125;
    box(paint, sign * 0.75, 1.064, 1.15, 0.14, 0.09, 1.1, 0.043).rotation.x = 0.343;
    box(graphite, sign * 0.945, 0.863, -0.64, 0.31, 0.052, 0.087);
    box(paint, sign * 1.1, 0.915, -0.635, 0.24, 0.119, 0.174, 0.055);
    box(black, sign * 1.1, 0.911, -0.54, 0.2, 0.078, 0.01);
    box(graphite, sign * 0.718, 1.008, 1.898, 0.05, 0.21, 0.148).rotation.x = 0.25;
    box(graphite, sign * 1.019, 1.117, 1.93, 0.031, 0.137, 0.305, 0.015);
    for (let i = 0; i < 3; i++) {
      const x = sign * (0.48 + i * 0.172);
      box(red, x, 0.696, 2.184, 0.142, 0.093, 0.014).rotation.z = sign * 0.16;
      box(glow, x, 0.709, 2.194, 0.112, 0.028, 0.008).rotation.z = sign * 0.16;
      box(graphite, sign * (0.12 + i * 0.15), 0.228, 2.2, 0.024, 0.16, 0.12);
    }
    for (const x of [0.665, 0.84]) {
      add(new T.CylinderGeometry(0.08, 0.08, 0.15, 24), chrome, sign * x, 0.32, 2.15).rotation.x =
        Math.PI / 2;
      add(new T.CircleGeometry(0.063, 24), black, sign * x, 0.32, 2.227);
    }
  }
  box(graphite, 0, 1.116, 1.93, 2.05, 0.053, 0.241, 0.022);
  box(red, 0, 1.11, 2.055, 0.49, 0.017, 0.007);
  // Raised trim, inset deck vents, machined exhaust rims and two-tone wing.
  for (const side of [-1, 1]) {
    box(chrome, side * 0.81, 0.996, 1.82, 0.32, 0.012, 0.05);
    box(paint, side * 0.91, 1.15, 1.93, 0.19, 0.014, 0.246);
    box(chrome, side * 0.86, 0.416, 2.159, 0.14, 0.018, 0.012);
    box(red, side * 0.86, 0.446, 2.161, 0.16, 0.03, 0.01);
    box(graphite, side * 0.155, 0.928, 1.832, 0.248, 0.025, 0.43).rotation.x = 0.1;
    box(paint, side * 0.155, 1.15, 1.93, 0.248, 0.019, 0.25);
    box(paint, side * 0.155, 1.286, 0.17, 0.248, 0.01, 0.9);
    for (let i = 0; i < 7; i++) {
      box(graphite, side * 0.862, 0.973, 1.26 + i * 0.06, 0.119, 0.019, 0.029).rotation.x = 0.08;
    }
    for (const x of [0.665, 0.84]) {
      add(new T.TorusGeometry(0.073, 0.007, 6, 24), chrome, side * x, 0.32, 2.231);
    }
    for (let j = 0; j < 3; j++) {
      box(chrome, side * (0.12 + j * 0.15), 0.272, 2.262, 0.012, 0.081, 0.007);
    }
  }
  // A local glow pass just on the light clusters, no full-screen bloom.
  const flare = document.createElement('canvas');
  flare.width = flare.height = 96;
  const penLight = flare.getContext('2d');
  const halo = penLight.createRadialGradient(48, 48, 1, 48, 48, 48);
  halo.addColorStop(0, '#ff4b32');
  halo.addColorStop(0.45, '#ff151655');
  halo.addColorStop(1, '#fa0b1000');
  penLight.fillStyle = halo;
  penLight.fillRect(0, 0, 96, 96);
  const tail = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(flare),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (const side of [-1, 1]) add(new T.PlaneGeometry(0.95, 0.46), tail, side * 0.65, 0.695, 2.217);
  const exhaust = tail.clone();
  exhaust.color.setHex(0x6bf0ff);
  const jets = [-0.84, -0.665, 0.665, 0.84].map((x) =>
    add(new T.PlaneGeometry(0.46, 0.42), exhaust, x, 0.32, 2.24),
  );
  car.userData.brakes = (braking, boost) => {
    exhaust.opacity = Math.min(1, boost * 1.25);
    exhaust.color.setHex(boost > 0.55 ? 0x80f7ff : 0xffbe6b);
    const jetScale = 0.75 + boost * 0.9;
    for (const jet of jets) {
      jet.visible = boost > 0.04;
      if (jet.visible) jet.scale.set(jetScale, jetScale, 1);
    }
    tail.opacity = braking ? 1.0 : 0.44;
    glow.color.setHex(braking ? 0xffffbd : 0xff9782);
  };
  const plate = document.createElement('canvas');
  plate.width = 256;
  plate.height = 72;
  const ctx = plate.getContext('2d');
  ctx.fillStyle = '#101b29';
  ctx.fillRect(0, 0, 256, 72);
  ctx.font = 'italic 900 47px Arial';
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  ctx.fillText('WUTAI', 128, 54);
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  add(new T.PlaneGeometry(0.49, 0.14), new T.MeshBasicMaterial({ map }), 0, 0.54, 2.19);
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 128;
  const pen = shadow.getContext('2d');
  const fade = pen.createRadialGradient(64, 64, 20, 64, 64, 64);
  fade.addColorStop(0, '#020712f5');
  fade.addColorStop(0.65, '#04060ac9');
  fade.addColorStop(1, '#02061700');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  add(new T.PlaneGeometry(4.1, 7.3), shade, -0.12, 0.045, 0.33).rotation.x = -Math.PI / 2;
  // All bodywork is rigid. Bake local transforms once and submit one mesh per finish.
  const finishes = new Map();
  for (const mesh of car.children) {
    if (mesh.material.map) continue;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    geo.deleteAttribute('uv');
    mesh.updateMatrix();
    geo.applyMatrix4(mesh.matrix);
    if (!finishes.has(mesh.material)) finishes.set(mesh.material, []);
    finishes.get(mesh.material).push(geo);
  }
  car.remove(...car.children.filter((mesh) => !mesh.material.map));
  for (const [material, parts] of finishes) add(mergeGeometries(parts), material);
  return car;
}
