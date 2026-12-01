import * as T from './vendor/three.module.js';

export const groundLevel = 1.25;
export const terraceLevel = 7.4;
export const stairs = { halfWidth: 46, top: 76, bottom: 101, count: 25 };
export const coast = [
  [-112, 174], [-113, 139], [-101, 112], [-84, 99], [-68, 75], [-63, 39],
  [-60, -43], [-56, -58], [-47, -66], [-35, -70], [28, -70], [46, -67],
  [53, -60], [58, -46], [62, 32], [67, 76], [79, 109], [86, 143], [91, 174],
];
export const jetty = { minX: 65, maxX: 104, minZ: 64, maxZ: 72 };
const terrace = [[-50, 76], [-48, 37], [-47, -48], [-43, -54], [41, -54], [47, -48], [47, 76]];

export const sunlight = new T.Vector3(-0.59, 0.54, 0.58).normalize();
export const locations = {
  forecourt: { x: -80, z: 136, lookX: -9, lookZ: 11, distance: 8.7, pitch: 0.085 },
  boardwalk: { x: -63, z: 79, lookX: -15, lookZ: -7, distance: 7.8, pitch: 0.015 },
  jetty: { x: 93, z: 68, lookX: 7, lookZ: 2, distance: 7.8, pitch: 0.03 },
};

export function inside(x, z, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[i];
    const [bx, bz] = polygon[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) result = !result;
  }
  return result;
}

export function floorAt(x, z) {
  if (inside(x, z, terrace)) return terraceLevel;
  if (Math.abs(x) < stairs.halfWidth && z >= stairs.top && z < stairs.bottom) {
    const step = Math.ceil((stairs.bottom - z) / (stairs.bottom - stairs.top) * stairs.count);
    return groundLevel + (terraceLevel - groundLevel) * step / stairs.count;
  }
  if (inside(x, z, coast) || (x >= jetty.minX && x <= jetty.maxX && z >= jetty.minZ && z <= jetty.maxZ)) return groundLevel;
  return null;
}

let operaCollision;

export function setOperaCollision(collision) {
  operaCollision = collision;
}

export function blockedAt(x, y, z) {
  if (y < terraceLevel - 0.2 || !operaCollision) return false;
  const { minX, minZ, columns, rows, cells } = operaCollision;
  const col = Math.floor((x - minX) * 4);
  const row = Math.floor((z - minZ) * 4);
  return col >= 0 && col < columns && row >= 0 && row < rows && cells[row * columns + col] !== 0;
}

export function areaAt(x, y, z) {
  if (x > 74 && z > jetty.minZ - 1 && z < jetty.maxZ + 1) return '東岸碼頭';
  if (y > 6.9 && z > 49) return '歌劇院露台';
  if (Math.abs(x) < stairs.halfWidth && z > stairs.top && z < stairs.bottom) return '歌劇院大階梯';
  if (z < -51) return '北端觀景步道';
  if (x < -46 && z < 98) return '西側濱海步道';
  if (x > 46 && z < 105) return '東側濱海步道';
  return '歌劇院前廣場';
}

const up = new T.Vector3(0, 1, 0);
const boxGeometry = new T.BoxGeometry(1, 1, 1);

export function box(group, mat, x, y, z, w, h, d) {
  const mesh = new T.Mesh(boxGeometry, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function cylinder(group, material, radius, start, end, sides = 9) {
  const delta = new T.Vector3().subVectors(end, start);
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, delta.length(), sides), material);
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  group.add(mesh);
  return mesh;
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function surfaceTexture(type) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(41);
  const tile = type === 'shell';
  const wood = type === 'wood';
  ctx.fillStyle = tile ? '#ede6d3' : wood ? '#8d7761' : '#a99885';
  ctx.fillRect(0, 0, 512, 512);
  const columns = tile ? 16 : wood ? 1 : 8;
  const rows = tile ? 16 : wood ? 12 : 8;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const chevron = tile ? ((Math.abs(x - 7.5) + y) % 5 < 1.4 ? 5 : 0) : 0;
      const b = (tile ? 231 : wood ? 143 : 168) + Math.floor((random() - 0.5) * (tile ? 10 : 17)) + chevron;
      ctx.fillStyle = 'rgb(' + [b + 7, b, b - (tile ? 10 : 13)].join(',') + ')';
      ctx.fillRect(x * 512 / columns + 1, y * 512 / rows + 1, 512 / columns - 1, 512 / rows - 1);
    }
  }
  for (let i = 0; i < (tile ? 17000 : 38000); i++) {
    ctx.fillStyle = random() < 0.55 ? '#201c171c' : '#fffdf028';
    ctx.fillRect(random() * 512, random() * 512, wood ? 2 + random() * 25 : random() * 2, 0.6 + random() * (wood ? 1 : 1.7));
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function slab(group, points, level, bottom, topMaterial, sides, pattern = 10) {
  const vectors = points.map(([x, z]) => new T.Vector2(x, -z));
  const geometry = new T.ShapeGeometry(new T.Shape(vectors));
  const coords = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, coords.getX(i) / pattern, coords.getY(i) / pattern);
  const top = new T.Mesh(geometry, topMaterial);
  top.rotation.x = -Math.PI / 2;
  top.position.y = level;
  top.receiveShadow = true;
  group.add(top);
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[(i + 1) % points.length];
    const d = Math.hypot(bx - ax, bz - az);
    const wall = box(group, sides, (ax + bx) / 2, (level + bottom) / 2, (az + bz) / 2, d + 0.09, level - bottom, 0.28);
    wall.rotation.y = -Math.atan2(bz - az, bx - ax);
  }
}

export function landscape(scene) {
  const group = new T.Group();
  scene.add(group);
  const pavings = new T.MeshStandardMaterial({ map: surfaceTexture('ground'), color: 0xc9c2b5, roughness: 0.94 });
  const podiumPaving = pavings.clone();
  podiumPaving.color.setHex(0xe3d8c8);
  const sandstone = new T.MeshStandardMaterial({ color: 0xa69989, roughness: 0.91 });
  const darkStone = new T.MeshStandardMaterial({ color: 0x68665c, roughness: 0.9 });
  const edging = new T.MeshStandardMaterial({ color: 0xc7bba8, roughness: 0.9 });
  const beam = new T.MeshStandardMaterial({ color: 0x4a595b, metalness: 0.34, roughness: 0.48 });
  const wood = new T.MeshStandardMaterial({ map: surfaceTexture('wood'), roughness: 0.87, color: 0xbdb4a0 });
  slab(group, coast, groundLevel, -0.95, pavings, darkStone);
  slab(group, terrace, terraceLevel, groundLevel, podiumPaving, sandstone);
  slab(group, [[jetty.minX, jetty.minZ], [jetty.maxX, jetty.minZ], [jetty.maxX, jetty.maxZ], [jetty.minX, jetty.maxZ]], groundLevel + 0.006, 0.82, wood, darkStone, 9);

  const treadDepth = (stairs.bottom - stairs.top) / stairs.count;
  for (let i = 0; i < stairs.count; i++) {
    const z = stairs.bottom - (i + 0.5) * treadDepth;
    const rawY = groundLevel + (terraceLevel - groundLevel) * (i + 1) / stairs.count;
    // Prevent Z-fighting on top step with terrace surface
    const y = i === stairs.count - 1 ? rawY - 0.02 : rawY;
    const riserH = Math.max(0.02, y - groundLevel - 0.07);
    const riser = box(group, sandstone, 0, groundLevel + riserH / 2, z, 2 * stairs.halfWidth, riserH, treadDepth + 0.01);
    riser.castShadow = true;
    const tread = box(group, edging, 0, y - 0.035, z, 2 * stairs.halfWidth + 0.05, 0.07, treadDepth + 0.045);
    tread.receiveShadow = true;
  }
  for (let i = 0; i < coast.length - 1; i++) {
    const [ax, az] = coast[i];
    const [bx, bz] = coast[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const coping = box(group, edging, (ax + bx) / 2, groundLevel + 0.13, (az + bz) / 2, length + 0.08, 0.25, 0.64);
    coping.rotation.y = -Math.atan2(bz - az, bx - ax);
    for (let j = 1; j < length / 4; j++) {
      const t = j * 4 / length;
      if (i % 3 === 1) box(group, darkStone, T.MathUtils.lerp(ax, bx, t), 0.59, T.MathUtils.lerp(az, bz, t), 0.07, 1.1, 0.08);
    }
  }
  for (const z of [jetty.minZ, jetty.maxZ]) {
    for (let x = 70; x <= jetty.maxX; x += 6.8) {
      cylinder(group, beam, 0.14, new T.Vector3(x, -0.35, z), new T.Vector3(x, 2.2, z));
    }
    const rail = box(group, beam, 87, 2.18, z, 34, 0.075, 0.09);
    rail.castShadow = true;
  }

  const iron = new T.MeshStandardMaterial({ color: 0x526367, roughness: 0.61, metalness: 0.21 });
  const glass = new T.MeshStandardMaterial({ color: 0xe2dbc3, roughness: 0.23, emissive: 0x66563e, emissiveIntensity: 0.24 });
  const leaf = [0x58654b, 0x6d7851, 0x485b48, 0x697951].map(color => new T.MeshStandardMaterial({ color, roughness: 1 }));
  const trunk = new T.MeshStandardMaterial({ color: 0x817260, roughness: 1 });
  const foliage = new T.IcosahedronGeometry(1, 2);
  const random = seededRandom(179);

  for (const [x, z] of [[-69, 86], [-61, 52], [-57, 19], [-55, -14], [-53, -44], [-27, -65], [7, -65], [37, -62], [54, -39], [58, 8], [62, 49], [70, 103], [77, 131], [-86, 117], [-102, 149]]) {
    const foot = groundLevel;
    const stand = cylinder(group, iron, 0.055, new T.Vector3(x, foot, z), new T.Vector3(x, foot + 4.1, z));
    stand.castShadow = true;
    box(group, iron, x, foot + 4.02, z, 0.65, 0.08, 0.24);
    box(group, glass, x, foot + 3.95, z, 0.49, 0.07, 0.19);
  }
  for (const [x, z, rotation] of [[-59, 56, 1.56], [-54, -23, 1.56], [-30, -62, 0], [25, -62, 0], [56, 20, 1.56], [-75, 105, 0.87]]) {
    const bench = new T.Group();
    bench.position.set(x, groundLevel, z);
    bench.rotation.y = rotation;
    group.add(bench);
    for (const side of [-0.84, 0.84]) box(bench, iron, side, 0.25, 0, 0.08, 0.5, 0.44);
    for (const row of [-0.19, -0.06, 0.07, 0.20]) box(bench, wood, 0, 0.48, row, 2.35, 0.065, 0.105);
    for (const y of [0.68, 0.80, 0.92]) box(bench, wood, 0, y, -0.23, 2.35, 0.08, 0.055);
  }
  for (const [x, z, h] of [[69, 120, 7.8], [74, 133, 9], [58, 157, 11.5], [80, 154, 11], [73, 171, 14], [-93, 153, 8], [-98, 163, 9], [66, 146, 7.5]]) {
    const base = new T.Vector3(x, groundLevel, z);
    cylinder(group, trunk, h / 55, base, new T.Vector3(x + 0.7, groundLevel + h * 0.83, z), 8).castShadow = true;
    for (let i = 0; i < 8; i++) {
      const crown = new T.Mesh(foliage, leaf[i % leaf.length]);
      const right = (random() - 0.5) * h * 0.68;
      const back = (random() - 0.5) * h * 0.5;
      const high = h * (0.62 + random() * 0.36);
      crown.position.set(x + right, groundLevel + high, z + back);
      crown.scale.set(h * (0.18 + random() * 0.16), h * 0.16, h * (0.16 + random() * 0.15));
      crown.rotation.set(random(), random() * 6, random());
      crown.castShadow = true;
      group.add(crown);
      if (i < 4) cylinder(group, trunk, h / 120, new T.Vector3(x, groundLevel + high * 0.62, z), crown.position, 7);
    }
  }
  return group;
}

const skyMath = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 cell=floor(p), t=fract(p); t=t*t*(3.0-2.0*t);
    return mix(mix(hash(cell),hash(cell+vec2(1,0)),t.x),mix(hash(cell+vec2(0,1)),hash(cell+vec2(1,1)),t.x),t.y);
  }
  vec3 sky(vec3 dir, vec3 sun) {
    float h=max(dir.y,0.0);
    vec3 base=mix(vec3(0.55,0.72,0.81),vec3(0.055,0.25,0.48),pow(h,0.63));
    float glow=pow(max(dot(dir,sun),0.0),10.0);
    base+=vec3(0.26,0.15,0.07)*glow;
    vec2 pos=dir.xz/max(0.16,h)*2.25+vec2(4.6,1.2);
    float f=noise(pos)*0.55+noise(pos*2.09)*0.27+noise(pos*4.12)*0.13+noise(pos*8.15)*0.05;
    float cloud=smoothstep(0.51,0.72,f)*smoothstep(0.02,0.13,h)*(1.0-smoothstep(0.65,1.0,h));
    base=mix(base,vec3(0.78,0.81,0.80)+glow*0.12,cloud*0.95);
    return base;
  }`;

export function atmosphere(scene) {
  const sphere = new T.Mesh(new T.SphereGeometry(1450, 36, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { sun: { value: sunlight } },
    vertexShader: 'varying vec3 point; void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 point;uniform vec3 sun;${skyMath}
      void main(){gl_FragColor=vec4(sky(normalize(point),sun),1.0);
      #include <colorspace_fragment>
      }`,
  }));
  sphere.renderOrder = -10;
  scene.add(sphere);
  const geometry = new T.PlaneGeometry(2520, 2520);
  geometry.rotateX(-Math.PI / 2);
  const elapsed = { value: 0 };
  const water = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { time: elapsed, sun: { value: sunlight } },
    vertexShader: 'varying vec3 point;void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}',
    fragmentShader: `varying vec3 point;uniform float time;uniform vec3 sun;${skyMath}
      void main(){
        vec2 p=point.xz; vec3 viewDir=normalize(cameraPosition-point);
        float d=length(cameraPosition-point);
        float a=p.x*.37+p.y*.22+time*1.12;
        float b=p.x*.51-p.y*.66-time*1.47;
        float c=p.x*1.35+p.y*.98+sin(a)*.75-time*2.2;
        float e=p.x*2.56-p.y*1.86-sin(b)*.45+time*2.8;
        float small=1.0-smoothstep(40.0,175.0,d);
        vec3 normal=normalize(vec3(.087*cos(a)+.057*sin(b)+small*(.066*cos(c)+.026*sin(e)),1.,.069*cos(a)-.072*sin(b)+small*(.075*cos(c)-.025*sin(e))));
        vec3 reflection=reflect(-viewDir,normal);
        float fresnel=.18+.62*pow(1.-max(dot(viewDir,normal),0.),3.0);
        vec3 color=mix(vec3(.013,.103,.143)+vec3(.01,.019,.018)*(sin(a+b)+1.),sky(reflection,sun),fresnel);
        float glint=pow(max(dot(reflection,sun),0.),142.0)*0.48+pow(max(dot(reflection,sun),0.),29.)*.08;
        color+=vec3(1.0,.83,.55)*glint;
        color=mix(color,vec3(.46,.61,.7),smoothstep(390.,1500.,d));
        gl_FragColor=vec4(color,1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(water);
  return elapsed;
}
