import * as THREE from 'three';
import { FIELD, isDirectionalLetter } from './clawRules.js';
import { labelFont, layoutLabel } from './clawText.js';

const R = FIELD.ballRadius;
const colors = ['#ff8068', '#68e1ce', '#ffb948', '#b294ff', '#f584c5', '#80c9ff', '#ff9666', '#a6dd68'];
const pi = Math.PI;

export function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function mesh(parent, shape, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(shape, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function star(ctx, x, y, size) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = pi * i / 5 - pi / 2;
    const r = i % 2 ? size * 0.56 : size;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function pattern(plush) {
  return paint(512, 256, (ctx, w, h) => {
    ctx.fillStyle = plush ? '#e1dcd9' : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (plush) {
      for (let i = 0; i < 32000; i++) {
        ctx.strokeStyle = Math.random() > 0.5 ? '#ffffffa8' : '#46183957';
        const x = Math.random() * w, y = Math.random() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.random() * 3 - 1, y + 3);
        ctx.stroke();
      }
      for (const x of [42, 213, 384]) {
        ctx.fillStyle = '#75324b46'; ctx.fillRect(x, 0, 3, h);
        ctx.fillStyle = '#ffffff80'; ctx.fillRect(x + 3, 0, 2, h);
      }
    }
  });
}

// A small curved decal follows the sphere's rotation. Its UVs are planar
// from the initial camera position, preserving letter widths across the patch.
function decalGeometry(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, Math.sqrt(Math.max(0, (R + 0.005) ** 2 - pos.getX(i) ** 2 - pos.getY(i) ** 2)));
  }
  geo.computeVertexNormals();
  return geo;
}

function cardTexture(ball) {
  const layout = layoutLabel(ball.label);
  const { lines, size } = layout ?? { lines: [ball.label], size: 64 };
  const single = ball.label.length === 1;
  const h = single ? 448 : 266;
  return paint(512, h, (ctx, w) => {
    const stitched = ball.kind === 'plush';
    if (ball.kind !== 'candy') {
      const fill = ctx.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, '#fffdf3'); fill.addColorStop(1, '#ffdfbe');
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.roundRect(5, 5, w - 10, h - 10, stitched ? 80 : 39); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = '#9f634ba6'; ctx.stroke();
      if (stitched) {
        ctx.beginPath(); ctx.roundRect(21, 21, w - 42, h - 42, 62);
        ctx.setLineDash([17, 12]); ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#b9774c'; ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#85415818';
        for (let i = 0; i < h; i += 4) ctx.fillRect(34, i, w - 68, 1);
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = labelFont(single ? 292 : size);
    ctx.fillStyle = '#161637';
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h * (single ? 0.47 : 0.53) + (i - (lines.length - 1) / 2) * size * 1.05));
    if (ball.direction && isDirectionalLetter(ball.label)) {
      ctx.fillRect(140, h * 0.84, 232, 15);
    }
  });
}

function glassSkin() {
  // Analytic softbox reflections keep the center of the window readable,
  // including on projection hardware with no support for refraction passes.
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 v = modelViewMatrix * vec4(position,1.);
        n = normalize(normalMatrix * normal);
        eye = -v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec3 N = normalize(n);
        vec3 V = normalize(eye);
        float d = max(dot(N,V),0.);
        vec3 r = reflect(-V,N);
        float rim = pow(1.-d,2.4);
        float edge = exp(-pow(abs(d-.22)*26.,2.));
        float shine = (1.-smoothstep(.10,.18,abs(r.y-.75))) * (1.-smoothstep(.25,.37,abs(r.x+.36))) * step(.1,r.z);
        float strip = (1.-smoothstep(.025,.065,abs(r.x-.86))) * (1.-smoothstep(.22,.34,abs(r.y-.24))) * step(0.,r.z);
        float glints = (shine*.87+strip*.68)*smoothstep(.17,.44,abs(N.y));
        gl_FragColor=vec4(.86+.14*shine,.95,1.,clamp(.018+rim*.93+edge*.58+glints,0.,1.));
        #include <colorspace_fragment>
      }`,
  });
}

function fuzz() {
  const points = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < 5400; i++) {
    n.randomDirection().multiplyScalar(R - 0.002);
    points.push(n.x, n.y, n.z);
    n.multiplyScalar(1.023 + Math.random() * 0.034);
    points.push(n.x + 0.006, n.y + 0.005, n.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return geo;
}

export function createBallFactory() {
  const sphere = new THREE.SphereGeometry(R, 48, 32);
  const cap = new THREE.SphereGeometry(R + 0.002, 48, 16, 0, 2 * pi, pi * 0.594, pi * 0.406);
  const plushMap = pattern(true);
  const hairs = fuzz();
  const glass = glassSkin();
  const patch = decalGeometry(0.85, 0.44);
  const stamp = decalGeometry(0.14, 0.14);
  const gold = new THREE.MeshBasicMaterial({ map: paint(96, 96, ctx => {
    ctx.fillStyle = '#bc6423'; star(ctx, 48, 51, 46);
    ctx.fillStyle = '#ffcf50'; star(ctx, 48, 46, 44);
    ctx.fillStyle = '#fff3aa'; star(ctx, 45, 41, 32);
  }), alphaTest: 0.35 });
  const shade = paint(96, 96, ctx => {
    const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 47);
    grad.addColorStop(0, '#16072bef'); grad.addColorStop(0.47, '#170e3c8f'); grad.addColorStop(1, '#160d3000');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 96, 96);
  });
  const ring = new THREE.RingGeometry(R+0.018, R+0.056, 56);
  return function makeBall(parent, ball, camera) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    const surface = new THREE.Group();
    parent.add(root);
    root.add(body); body.add(surface);
    const color = new THREE.Color(colors[ball.color ?? ball.id % 8]);
    const capsule = ball.kind === 'capsule';
    const plush = ball.kind === 'plush';
    if (capsule) {
      const tint = color.clone().lerp(new THREE.Color('#ffffff'), 0.57);
      mesh(surface, sphere, new THREE.MeshBasicMaterial({ color: tint, side: THREE.BackSide, transparent: true, opacity: 0.34, depthWrite: false })).renderOrder = 1;
      const cup = new THREE.MeshStandardMaterial({ color, roughness: 0.24, transparent: true, depthWrite: false });
      mesh(surface, cap, cup).renderOrder = 2;
      const lip = mesh(surface, new THREE.TorusGeometry(R * 0.96, 0.012, 8, 48),
        new THREE.MeshStandardMaterial({ color: tint, roughness: 0.19, transparent: true, depthWrite: false }), 0, -0.14);
      lip.renderOrder = 2;
      lip.rotation.x = pi / 2;
      mesh(body, sphere, glass).renderOrder = 4;
    } else {
      const coat = new THREE.MeshStandardMaterial({
        color, roughness: plush ? 0.93 : 0.24, map: plush ? plushMap : null,
        bumpMap: plush ? plushMap : null, bumpScale: 0.013,
      });
      mesh(surface, sphere, coat);
      if (plush) {
        const strands = new THREE.LineSegments(hairs, new THREE.LineBasicMaterial({
          color: color.clone().lerp(new THREE.Color('#fff4e5'), 0.26), transparent: true, opacity: 0.30, depthWrite: false,
        }));
        surface.add(strands);
      }
    }
    const stars = ball.label ? [[-0.39, 0.82], [0.6, -0.78], [1.34, 0.25], [-1.6, 0.15], [3.14, 0.15]]
      : [[0, 0], [1.2, 0.6], [-1.3, -0.44], [2.9, 0.2]];
    for (const [yaw, pitch] of stars) {
      const badge = mesh(surface, stamp, gold);
      badge.rotation.set(-pitch, yaw, 0, 'YXZ');
      if (!ball.label) badge.scale.set(1.8, 1.8, 1);
      if (capsule && ball.label) badge.visible = false;
    }
    const facing = new THREE.Quaternion();
    const look = new THREE.Object3D();
    look.position.set(ball.x, R, ball.z);
    look.lookAt(camera.position);
    facing.copy(look.quaternion);
    let card;
    if (ball.label) {
      const tex = cardTexture(ball);
      const material = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.04, transparent: true, toneMapped: false });
      if (capsule) {
        const single = ball.label.length === 1;
        card = mesh(body, new THREE.PlaneGeometry(single ? 0.615 : 0.788, single ? 0.54 : 0.41), material);
        // Render the internal card over the rolling colored cup, under the glass highlights.
        card.renderOrder = 3;
      } else mesh(surface, patch, material).renderOrder = 3;
    }
    const shadow = mesh(root, new THREE.PlaneGeometry(1.29, 1.23), new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, map: shade,
    }));
    shadow.rotation.x = -pi / 2;
    const marks = [ring, new THREE.RingGeometry(R+0.067, R+0.1, 56, 1, 0, pi)].map(geo => {
      const mark = mesh(root, geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
      mark.renderOrder = 8;
      return mark;
    });
    return { root, body, surface, shadow, card, marks, facing };
  };
}
