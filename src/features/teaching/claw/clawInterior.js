import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EXIT, FIELD, TEAMS } from './clawRules.js';
import { mesh, paint, star } from './clawBalls.js';

export const TEAM_COLORS = { red: '#ff274d', blue: '#14c9ff' };
const pi = Math.PI;
const paintCoat = (color, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness });
const light = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });
function box(parent, size, position, surface, radius = 0.03) {
  return mesh(parent, radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size), surface, ...position);
}

function gradient(ctx, h, colors) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  colors.forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}

function sky() {
  return paint(1536, 768, (ctx, w, h) => {
    ctx.fillStyle = gradient(ctx, h, [[0,'#15122f'], [0.48,'#2a285f'], [0.86,'#605582'], [1,'#241b44']]);
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 105; j++) {
      ctx.fillStyle = j % 2 ? '#ffd5a778' : '#e3e2ff75';
      ctx.beginPath(); ctx.arc((j * 137.51) % w, (j * j * 24.9) % h, j % 3 + 0.6, 0, 2 * pi); ctx.fill();
    }
    for (const [x, y, r] of [[0.08,0.53,17],[0.17,0.32,24],[0.26,0.51,14],[0.38,0.39,21],[0.62,0.41,16],[0.75,0.30,21],[0.87,0.52,25],[0.94,0.34,12],[0.47,0.62,9]]) {
      ctx.shadowColor = '#ff923d'; ctx.shadowBlur = 35;
      ctx.fillStyle = '#fff7bd'; star(ctx, x*w, y*h, r);
      ctx.shadowBlur = 10; star(ctx, x*w, y*h, r);
    }
    ctx.fillStyle = '#fff7bf';
    ctx.shadowBlur = 36;
    ctx.beginPath(); ctx.arc(w/2, h*0.5, 49, -0.1, 4.34);
    ctx.bezierCurveTo(w/2 - 28, h*0.5, w/2 + 13, h*0.5 + 14, w/2 + 49, h*0.5 - 5);
    ctx.fill();
  });
}

function cushion() {
  return paint(1024, 608, (ctx, w, h) => {
    const image = ctx.createImageData(w,h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = Math.sin((x + y) * pi / 130);
      const b = Math.sin((x - y) * pi / 130);
      const padding = Math.abs(a*b) ** 0.32;
      const edge = Math.min(1, (w - Math.abs(2*x-w))/170, (y+12)/96);
      const value = 84 + padding * 51 + edge * 23 + Math.random()*20;
      const n = 4*(x+y*w);
      image.data[n] = value; image.data[n+1] = value - 5; image.data[n+2] = value + 41; image.data[n+3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    ctx.setLineDash([4,5]); ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#f4d6ffc0';
    for (let i = -5; i < 14; i++) {
      ctx.beginPath(); ctx.moveTo(i*130-h,h); ctx.lineTo(i*130,0); ctx.lineTo(i*130+h,h); ctx.stroke();
    }
  });
}

function polishedMetal() {
  const matcap = paint(256, 256, (ctx,w,h) => {
    ctx.fillStyle = gradient(ctx,h,[[0,'#554761'],[0.15,'#ffeedb'],[0.26,'#a5b0d4'],[0.41,'#fcffff'],
      [0.47,'#887c95'],[0.52,'#231b34'],[0.62,'#585d82'],[0.79,'#f5c6a4'],[0.91,'#f7f4fb'],[1,'#232344']]);
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#14122c86'; ctx.fillRect(32,0,32,h); ctx.fillRect(171,0,18,h);
    ctx.fillStyle = '#fff9e7bb'; ctx.fillRect(68,0,9,h); ctx.fillRect(202,0,18,h);
  });
  return new THREE.MeshMatcapMaterial({ matcap });
}

export function cabinet(stage) {
  const chrome = polishedMetal();
  const gold = paintCoat('#e9a764');
  const pearl = paintCoat('#ffde9f');
  const rubber = paintCoat('#231f3a',0.68);
  const warm = light('#ffedbc');
  const glass = new THREE.MeshStandardMaterial({ color: '#cbeaff', transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  const floor = cushion();
  const lining = paintCoat('#fffaff', 0.84);
  lining.map = floor; lining.bumpMap = floor; lining.bumpScale = 0.036;
  const backdrop = new THREE.MeshBasicMaterial({ map: sky(), toneMapped: false });
  mesh(stage,new THREE.PlaneGeometry(11,5.5),backdrop,0,2.56,-2.72);
  // The padded deck is cut into sections, leaving both prize wells open.
  function pad(x,z,w,d) {
    const geo = new THREE.PlaneGeometry(w,d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.5 + (x + (uv.getX(i)-0.5)*w)/9.2, 0.5 + ((uv.getY(i)-0.5)*d-z)/5.5);
    }
    mesh(stage,geo,lining,x,0,z).rotation.x = -pi/2;
  }
  const side = EXIT.x - EXIT.width/2, back = EXIT.z - EXIT.depth/2;
  pad(0, (back-2.7)/2, 9.2, back+2.7);
  pad(0, (back+2.7)/2, side*2, 2.7-back);
  const claws = {}, exits = {};
  for (const team of TEAMS) {
    const sign = team === 'red' ? -1 : 1;
    const x = sign * EXIT.x, z = EXIT.z;
    const color = TEAM_COLORS[team];
    const enamel = paintCoat(team === 'red' ? '#fc2445' : '#0876fa',0.17);
    const signal = light(color);
    const strip = light(team === 'red' ? '#ffadad' : '#a3f4ff');
    pad(sign*4.43,1.91,0.34,1.18);
    pad(x,2.52,EXIT.width,0.36);
    box(stage,[0.05,4.6,5.4],[sign*4.52,2.28,0],glass);
    box(stage,[0.09,4.7,5.4],[sign*4.63,2.28,0],paintCoat('#4b3b69'));
    for (const offset of [-2.59,2.56]) {
      box(stage,[0.19,4.59,0.19],[sign*4.5,2.12,offset],pearl,0.08);
      box(stage,[0.035,4.38,0.06],[sign*4.39,2.16,offset+0.05],warm);
    }
    for (const along of [-1.9, -0.7, 1.36]) {
      box(stage,[0.025,4.18,0.035],[sign*4.47,2.12,along],light('#ddb3af'));
    }
    box(stage,[0.14,0.22,5.28],[sign*4.51,0.02,0],gold);
    box(stage,[0.05,0.04,5.28],[sign*4.43,0.14,0],warm);
    box(stage,[EXIT.width,0.12,EXIT.depth],[x,-0.45,z],rubber);
    for (const edge of [-1,1]) {
      for (const across of [true,false]) {
        const ex = across ? x : x + edge*EXIT.width/2, ez = across ? z + edge*EXIT.depth/2 : z;
        const w = across ? EXIT.width+0.10 : 0.11, d = across ? 0.11 : EXIT.depth+0.1;
        box(stage,[w,0.49,d],[ex,-0.21,ez],enamel);
        box(stage,[w,0.12,d],[ex,0.055,ez],signal,0.048);
        box(stage,[w*0.96,0.019,d*0.94],[ex,0.118,ez],strip);
        if (!across || edge < 0) {
          box(stage,[across?w:0.025,0.29,across?0.025:d],[ex,0.26,ez],glass,0.008);
          box(stage,[across?w:0.016,0.016,across?0.016:d],[ex,0.41,ez],strip);
        }
      }
    }
    const glow = new THREE.PointLight(color,2.5,1.65);
    glow.position.set(x,0.46,z); stage.add(glow);
    exits[team] = glow;

    const height = team === 'red' ? 4.14 : 3.72;
    for (const sideSign of [-1,1]) {
      box(stage,[0.11,0.11,5.25],[sideSign*4.34,height,0],chrome);
      box(stage,[0.039,0.022,5.25],[sideSign*4.28,height-0.05,0],signal);
    }
    const gantryBarMat = chrome.clone();
    const fingerMat = chrome.clone();
    const barGlowMat = new THREE.MeshBasicMaterial({
      color: team === 'red' ? '#ffc966' : '#ffe47a',
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const rail = new THREE.Group(); stage.add(rail);
    rail.position.y = height;
    box(rail,[8.76,0.14,0.15],[0,0,0],gantryBarMat,0.055);
    const barGlow = box(rail,[8.82,0.22,0.22],[0,0,0],barGlowMat,0.09);
    barGlow.visible = false;
    box(rail,[8.62,0.024,0.04],[0,-0.062,0.061],signal);
    for (const s of [-1,1]) box(rail,[0.23,0.21,0.31],[s*4.32,0,0],enamel);
    const root = new THREE.Group(); stage.add(root);
    box(root,[0.72,0.31,0.46],[0,height,0],enamel,0.08);
    box(root,[0.52,0.08,0.42],[0,height-0.17,0],chrome);
    for (const s of [-1,1]) {
      mesh(root,new THREE.CylinderGeometry(0.085,0.085,0.085,20),chrome,s*0.24,height,0.243).rotation.x = pi/2;
      mesh(root,new THREE.CylinderGeometry(0.041,0.041,0.02,16),rubber,s*0.24,height,0.289).rotation.x = pi/2;
    }
    const cable = mesh(root,new THREE.CylinderGeometry(0.022,0.022,1,12),chrome);
    const wire = new THREE.CatmullRomCurve3(Array.from({length:121},(_,i)=>{
      const t = i/120;
      return new THREE.Vector3(sign*(0.065 + 0.11*t + 0.045*Math.cos(t*20*pi)),t,0.05*Math.sin(t*20*pi));
    }));
    const coil = mesh(root,new THREE.TubeGeometry(wire,180,0.014,6,false),rubber);
    const head = new THREE.Group(); root.add(head);
    const profile = [[0.01,-0.08],[0.288,-0.08],[0.29,0.01],[0.205,0.19],[0.195,0.22],[0.1,0.24],[0.06,0.29],[0.01,0.29]];
    mesh(head,new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),40),enamel);
    for (const [r,h,thick,mat] of [[0.29,-0.061,0.024,chrome],[0.285,0.003,0.014,strip],[0.207,0.2,0.016,chrome],[0.075,0.28,0.018,gold]]) {
      mesh(head,new THREE.TorusGeometry(r,thick,10,36),mat,0,h).rotation.x = pi/2;
    }
    const haloRing = mesh(
      head,
      new THREE.TorusGeometry(0.56, 0.032, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.88, toneMapped: false }),
      0, -0.32, 0
    );
    haloRing.rotation.x = pi / 2;
    haloRing.visible = false;
    const jaws = [];
    for (let i = 0; i < 3; i++) {
      const hinge = new THREE.Group(), arm = new THREE.Group();
      hinge.rotation.y = -0.22 - i * pi * 2 / 3;
      arm.position.set(0.249,-0.081,0);
      curvedFinger(arm, fingerMat, rubber);
      box(arm,[0.11,0.196,0.142],[-0.015,-0.609,0],rubber,0.038).rotation.z = -0.97;
      hinge.add(arm); head.add(hinge); jaws.push(arm);
    }
    const ring = mesh(root,new THREE.RingGeometry(FIELD.clawRadius-0.046,FIELD.clawRadius,64),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),0,0.012,0);
    ring.rotation.x = -pi/2;
    ring.renderOrder = 5;
    claws[team] = { rail, root, head, height, cable, coil, ring, jaws, gantryBarMat, fingerMat, haloRing, barGlow };
  }
  box(stage,[9.14,0.23,0.20],[0,-0.085,2.6],pearl,0.09);
  box(stage,[9.02,0.026,0.033],[0,0.027,2.654],warm);
  box(stage,[9.14,0.18,0.15],[0,4.48,-2.56],pearl,0.06);
  return { claws, exits };
}

export function curvedFinger(parent, chrome, steel) {
  const profile = new THREE.Shape();
  profile.moveTo(-0.06, 0.025);
  profile.bezierCurveTo(0.03, 0.07, 0.11, 0.005, 0.156, -0.09);
  profile.bezierCurveTo(0.29, -0.26, 0.26, -0.48, 0.205, -0.56);
  profile.bezierCurveTo(0.145, -0.65, 0.03, -0.715, -0.093, -0.72);
  profile.lineTo(-0.105, -0.661);
  profile.bezierCurveTo(0.064, -0.621, 0.141, -0.54, 0.162, -0.414);
  profile.bezierCurveTo(0.189, -0.286, 0.129, -0.194, 0.032, -0.131);
  profile.bezierCurveTo(-0.036, -0.094, -0.078, -0.028, -0.06, 0.025);
  const finger = new THREE.ExtrudeGeometry(profile, { depth: 0.084, bevelEnabled: true, bevelSegments: 3,
    steps: 1, bevelSize: 0.022, bevelThickness: 0.016, curveSegments: 12 });
  mesh(parent, finger, chrome, 0, 0, -0.042);
  mesh(parent, new THREE.CylinderGeometry(0.059, 0.059, 0.13, 14), steel, 0.012, -0.026, 0).rotation.x = Math.PI / 2;
  mesh(parent, new THREE.CylinderGeometry(0.039, 0.039, 0.017, 12), chrome, 0.012, -0.026, 0.075).rotation.x = Math.PI / 2;
}
