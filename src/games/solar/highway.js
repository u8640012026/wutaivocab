import * as T from 'three';
import { roadX, elevation, heading } from '../skyline/course';

export function position(s, lateral = 0, height = 0) {
  const yaw = heading(s);
  return new T.Vector3(
    roadX(s) + lateral * Math.cos(yaw),
    elevation(s) + height,
    -s - lateral * Math.sin(yaw),
  );
}

// One surface, in road coordinates. Derivative filtering keeps subpixel seams
// from flickering as the camera accelerates over the deck.
const deck = `
varying vec2 tc;
uniform float travel,heat;
float stripe(float x, float w){
 float aa=min(.3,fwidth(x))+.001;
 return 1.-smoothstep(w-aa,w+aa,abs(x));
}
void main(){
 float x=abs(tc.x),s=tc.y;
 float lane=abs(mod(x+2.3,4.6)-2.3);
 float range=max(0.,s-travel);
 float sharp=1.-smoothstep(6.,70.,range);
 vec3 blue=vec3(.08,.76,1.);
 vec3 light=vec3(.58,.98,1.);
 float center=abs(lane-2.3);
 float panel=abs(mod(s,5.)-2.5);
 vec3 c=vec3(.078,.126,.222)+vec3(.055,.078,.091)*smoothstep(.3,1.7,lane);
 c+=vec3(.045,.073,.118)*exp(-center*2.);
 c+=vec3(.011,.033,.068)*sin(s*.6+x*.085);
 c+=vec3(.32,.102,.021)*heat*exp(-abs(tc.x-2.)*.56);
 c+=vec3(.038,.089,.13)*exp(-abs(tc.x+2.1)*.7);
 float seam=stripe(2.5-panel,.022)+stripe(lane-1.9,.018);
 c*=1.-min(1.,seam)*sharp*.74;
 c+=stripe(panel-2.4,.021)*sharp*vec3(.08,.11,.17);
 c+=stripe(lane-1.77,.012)*sharp*vec3(.06,.1,.17);
 float dash=smoothstep(2.7,3.,mod(s,7.5));
 c+=blue*.52*exp(-center*6.)+stripe(center,.032)*blue*.5;
 c+=stripe(center,.092)*light*dash;
 c+=light*stripe(x-6.9,.09);
 c+=blue*(.4*exp(-abs(x-6.85)*2.3)+stripe(x-6.62,.033));
 float pad=1.-smoothstep(1.4,1.53,lane);
 float arrow=mod(s+lane*.53,38.);
 c+=pad*sharp*vec3(.15,.42,.56)*(stripe(arrow-2.,.14)+stripe(arrow-3.,.14));
 c+=blue*.22*smoothstep(6.6,7.3,x);
 c+=light*stripe(x-7.3,.1)*step(.48,fract(s*.66))*sharp;
 gl_FragColor=vec4(mix(c,vec3(.19,.46,.66),smoothstep(20.,210.,range)),1.);
}`;

export function highway(scene, length) {
  const ribbons = [];
  const material = new T.ShaderMaterial({
    uniforms: { travel: { value: 0 }, heat: { value: 0 } },
    vertexShader: `varying vec2 tc;
 void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: deck,
    side: T.DoubleSide,
  });
  const cyan = new T.MeshBasicMaterial({ color: 0x82faff, side: T.DoubleSide });
  const cobalt = new T.MeshBasicMaterial({ color: 0x1474cd, side: T.DoubleSide });
  const dark = new T.MeshBasicMaterial({ color: 0x102543, side: T.DoubleSide });
  const box = new T.BoxGeometry();
  const amber = new T.MeshBasicMaterial({ color: 0xff9853 });
  const bands = [[-7.55, 0, 7.55, 0, material]];
  for (const side of [-1, 1]) {
    bands.push(
      [7.46 * side, -0.52, 7.58 * side, 0.31, dark],
      [7.58 * side, 0.31, 7.66 * side, 0.4, cyan],
      [7.65 * side, 0.4, 7.8 * side, 0.46, cobalt],
      [7.74 * side, 0.78, 7.79 * side, 0.84, cyan],
    );
  }
  for (const [a, b, c, d, mat] of bands) {
    const g = new T.PlaneGeometry(1, 1, 1, length + 32);
    const mesh = new T.Mesh(g, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    ribbons.push({ g, a, b, c, d });
  }
  const racks = [];
  function rack(mat, x, y, w, h, l, period) {
    const count = Math.ceil(244 / period) * 2;
    const mesh = new T.InstancedMesh(box, mat, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    racks.push({ mesh, x, y, w, h, l, period, previous: NaN });
  }
  rack(dark, 7.82, 0.48, 0.32, 1.3, 0.4, 6);
  rack(cyan, 7.63, 0.65, 0.06, 0.55, 0.28, 6);
  rack(amber, 7.74, 0.93, 0.28, 0.14, 1.64, 12);
  rack(cobalt, 8.1, 1.16, 0.39, 2.76, 0.7, 36);
  rack(cyan, 8.1, 2.64, 0.4, 0.33, 0.73, 36);
  rack(dark, 9.83, -0.56, 5.7, 0.46, 1.84, 18);
  rack(cyan, 12.65, -0.46, 0.22, 0.32, 1.76, 18);
  const temp = new T.Object3D();
  function reset() {
    for (const r of racks) r.previous = NaN;
    for (const { g, a, b, c, d } of ribbons) {
      const { position: pos, uv } = g.attributes;
      for (let j = 0; j <= length + 32; j++) {
        const s = j - 32;
        const u = position(s, a, b),
          v = position(s, c, d);
        pos.setXYZ(2 * j, u.x, u.y, u.z);
        pos.setXYZ(2 * j + 1, v.x, v.y, v.z);
        uv.setXY(2 * j, a, s);
        uv.setXY(2 * j + 1, c, s);
      }
      pos.needsUpdate = true;
      uv.needsUpdate = true;
    }
  }
  reset();
  return {
    reset,
    draw(s, heat) {
      material.uniforms.travel.value = s;
      material.uniforms.heat.value = heat;
      for (const { g } of ribbons) g.setDrawRange((Math.floor(s) + 6) * 6, 240 * 6);
      for (const r of racks) {
        const { mesh, x, y, w, h, l, period } = r;
        const first = Math.floor((s - 16) / period);
        if (first === r.previous) continue;
        r.previous = first;
        temp.scale.set(w, h, l);
        for (let i = 0; i < mesh.count; i++) {
          const z = (first + Math.floor(i / 2)) * period;
          temp.position.copy(position(z, i % 2 ? x : -x, y));
          temp.rotation.y = heading(z);
          temp.updateMatrix();
          mesh.setMatrixAt(i, temp.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
