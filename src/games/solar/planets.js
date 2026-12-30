import * as T from 'three';
import sun from './maps/sun.webp';
import mercury from './maps/mercury.webp';
import venus from './maps/venus_atmosphere.webp';
import earth from './maps/earth_daymap.webp';
import night from './maps/earth_nightmap.webp';
import clouds from './maps/earth_clouds.webp';
import moon from './maps/moon.webp';
import stars from './maps/stars_milky_way.webp';
import mars from './maps/mars.webp';
import jupiter from './maps/jupiter.webp';
import saturn from './maps/saturn.webp';
import uranus from './maps/uranus.webp';
import neptune from './maps/neptune.webp';
import pluto from './maps/pluto.webp';
import ring from './maps/ring.webp';
import { rockGeometry } from './rocks';
import { firstGate, interval } from '../skyline/course';

// Maps are sampled in display space by the sky shaders.
export async function textures() {
  const loader = new T.TextureLoader();
  const urls = {
    sun,
    mercury,
    venus,
    earth,
    night,
    clouds,
    moon,
    stars,
    mars,
    jupiter,
    saturn,
    uranus,
    neptune,
    pluto,
    ring,
  };
  return Object.fromEntries(
    await Promise.all(
      Object.entries(urls).map(async ([key, url]) => {
        const map = await loader.loadAsync(url);
        map.wrapS = T.RepeatWrapping;
        return [key, map];
      }),
    ),
  );
}

const vs = `
varying vec2 tc;
varying vec3 n;
void main(){
  tc=uv;
  n=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const noise = `
float hash(vec2 p){
 vec3 p3=fract(p.xyx*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}`;
const sphereShader =
  noise +
  `
varying vec2 tc;
varying vec3 n;
uniform sampler2D albedo,clouds,night;
uniform float clock,offset,side;
uniform int kind;
uniform vec3 tint,rim;
void main(){
 vec3 N=normalize(n);
 vec2 p=tc+vec2(offset,0.);
 vec3 base=texture2D(albedo,p).rgb;
 vec3 L=normalize(vec3(-side*.85,.46,.52));
 float mu=dot(L,N);
 float limb=1.-max(0.,N.z);
 float light=smoothstep(-.12,.16,mu);
 vec3 color=base*tint;
 if(kind==0){
   float k=base.g*.7+base.r*.6;
   color=mix(vec3(.44,.045,.002),vec3(1.26,.82,.28),smoothstep(.52,1.09,k));
   color+=.22*(base.r-.58)+vec3(.52,.16,.06)*limb*limb;
   color+=vec3(1.,.84,.22)*pow(limb,8.);
 }else{
   if(kind==3){
     float sea=smoothstep(.025,.11,base.b-base.r);
     float spec=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),30.)*sea;
     float c=texture2D(clouds,p+vec2(clock*.00085,0.)).r;
     color*=vec3(1.1,1.13,1.16);
     color+=vec3(.46,.55,.68)*spec;
     color=mix(color,vec3(1.1),min(1.,c*.92));
   }
   if(kind==1)color=(base-.43)*1.52+vec3(.54,.51,.48);
   if(kind==2) color=(base-.5)*1.64+vec3(.59,.51,.38);
   if(kind==4)color=mix(base,vec3(.96,.93,.85),smoothstep(.86,.94,abs(tc.y-.5)*2.)*.9);
   if(kind==5){
     vec2 eye=vec2((fract(p.x)-.366)*32.,(p.y-.393)*26.);
     float storm=1.-smoothstep(.32,1.,length(eye));
     color=(color-.54)*1.39+.49;
     color=mix(color,color*vec3(1.29,.63,.48),storm);
   }
   if(kind==7)color*=vec3(.74,1.,1.08);
   if(kind==8){
     vec2 eye=vec2((fract(p.x)-.52)*38.,(p.y-.4)*29.);
     color*=1.-.5*(1.-smoothstep(.34,1.,length(eye)));
     float wisp=noise2(p*vec2(19.,82.)+vec2(0.,noise2(p*14.)));
     color+=vec3(.44,.5,.61)*smoothstep(.68,.94,wisp)*smoothstep(.25,.44,abs(N.y));
   }
   if(kind==9){
     // Feather the oblique edge of the New Horizons coverage. Only the
     // unobserved limb uses a synthetic extension of the high latitudes.
     float edge=.335+abs(p.x-.36)*.84+.085*smoothstep(.5,.7,p.x);
     vec2 polar=vec2(.46+.21*(p.x-.5),.82-p.y*.25)+.035*noise2(p*26.);
     vec3 fill=texture2D(albedo,polar).rgb*(.53+.32*texture2D(clouds,p).r);
     color=mix(fill,base,smoothstep(edge,edge+.081,p.y)*smoothstep(.005,.084,base.r));
   }
   // Artistic smaller moons. Distinct palettes and surface structures use
   // the same small set of texture samplers throughout the flight.
   if(kind==12){
     float hot=noise2(p*vec2(38.,19.));
     color=vec3(1.,.76,.25)*(.67+base.r)-vec3(.66,.69,.31)*smoothstep(.6,.82,hot);
     color+=vec3(1.,.25,.02)*smoothstep(.81,.85,hot);
   }
   if(kind==13||kind==14){
     float shift=noise2(p*8.)*.75+noise2(p*46.)*.15;
     float line=abs(sin(shift*6.+p.x*38.+p.y*23.));
     color=kind==13?color*.6+.42:color*.82+.14;
     color-=vec3(.12,.18,.24)*(1.-smoothstep(.04,.21,line));
   }
   if(kind==16)color=vec3(1.1,.66,.18)*(.74+.33*base.r);
   if(kind==17)color=color*.47+vec3(.45,.54,.57);
   if(kind==22)color*=vec3(1.,.99,.96)-vec3(.1,.32,.37)*smoothstep(.6,.92,N.y);
   float direct=.38+.75*sqrt(max(0.,mu));
   color*=mix(.095,direct,light);
   if(kind==3) color+=texture2D(night,p).rgb*(1.-light)*1.36;
   color+=rim*(pow(limb,2.8)*.66+pow(limb,11.)*.65)*(.22+.88*light);
   color+=vec3(.025,.035,.083)*limb;
 }
 gl_FragColor=vec4(color,1.);
}`;
const glowShader =
  noise +
  `
varying vec2 tc;
uniform vec3 rim;
uniform int kind;
uniform float clock;
void main(){
 vec2 p=(tc-.5)*4.;
 float r=length(p);
 float d=max(0.,r-1.);
 if(r<.99||r>2.) discard;
 float intensity=exp(-d*28.)*.54+exp(-d*6.)*.065;
 vec3 c=rim;
 if(kind==0){
   float a=atan(p.y,p.x);
   float w=noise2(p*9.+clock*.22)+.45*noise2(p*24.-clock*.55);
   float rays=noise2(vec2(45.*a,r+clock*.2));
   intensity=.45*exp(-d*3.4)+.75*exp(-d*12.)+exp(-d*4.)*rays*.23;
   intensity+=smoothstep(.7,1.35,w-d*3.)*1.6;
   for(int i=0;i<5;i++){
     float angle=float(i)*1.92+.24+.02*clock;
     float radius=length(p-.98*vec2(cos(angle),sin(angle)));
     intensity+=.85*exp(-abs(radius-.13-w*.035)*105.)*w;
   }
   c=vec3(1.,.32,.055);
 }
 gl_FragColor=vec4(c*intensity*(1.-smoothstep(1.75,2.,r)),1.);
}`;
const skyShader = `
varying vec2 tc;
uniform float drift,aspect;
uniform sampler2D stars;
void main(){
 vec2 xy=tc-.5;
 xy.x*=aspect;
 vec2 uv=vec2(.49+drift,.41)+mat2(.94,-.34,.34,.94)*xy*vec2(.32,.63);
 vec3 galaxy=texture2D(stars,uv).rgb;
 vec3 sky=vec3(.007,.016,.068)+galaxy*vec3(1.06,1.26,1.75);
 sky+=vec3(.012,.076,.125)*exp(-4.*length(xy-vec2(-.54,.1)));
 sky+=vec3(.095,.023,.132)*exp(-4.*length(xy-vec2(.32,.06)));
 sky+=vec3(.054,.126,.245)*exp(-5.*length(xy+vec2(.06,.01)));
 gl_FragColor=vec4(sky,1.);
}`;

function uniforms(values) {
  return Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }]));
}
const vec = (rgb) => new T.Vector3(...rgb);
const itinerary = [
  // surface, facing longitude (UV), atmosphere, axial angle
  ['sun', 0.3, [1, 0.38, 0.08], -0.16],
  ['mercury', 0.11, [0.24, 0.18, 0.15], 0.3],
  ['venus', 0.5, [1, 0.6, 0.21], -0.19],
  ['earth', 0.86, [0.19, 0.64, 1.3], 0.31],
  ['mars', 0.249, [1, 0.32, 0.17], -0.28],
  ['jupiter', 0.385, [0.87, 0.64, 0.4], 0.14],
  ['saturn', 0.57, [0.62, 0.44, 0.21], 0.34],
  ['uranus', 0.43, [0.24, 0.99, 1.1], 1.43],
  ['neptune', 0.52, [0.11, 0.34, 1.45], -0.32],
  ['pluto', 0.495, [0.31, 0.54, 0.74], 0.18],
];

function planetRing(sphere, map, kind, side) {
  const saturn = kind === 6;
  const geo = new T.RingGeometry(1.17, 2.27, 160);
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { bands: { value: map }, saturn: { value: saturn }, side },
    vertexShader: `
  varying float radial;
  varying vec3 pos;
  void main(){
   radial=(length(position.xy)-1.17)/1.1;
   pos=normalMatrix*position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
    fragmentShader: `
  varying float radial;
  varying vec3 pos;
  uniform bool saturn;
  uniform float side;
  uniform sampler2D bands;
  void main(){
    vec4 t=texture2D(bands,vec2(radial,.5));
    vec3 light=normalize(vec3(-side*.85,.46,.52));
    vec3 p=normalize(pos)*(1.17+radial*1.1);
    float hit=length(p-light*min(0.,dot(p,light)));
    float shadow=mix(.21,1.,smoothstep(.92,1.,hit));
    vec3 c=vec3(1.,.874,.721)*(.61+.43*t.a);
    float a=t.a*(1.-.78*(1.-smoothstep(.017,.041,abs(radial-.698))));
    if(!saturn){
      c=vec3(.6,.93,1.);
      a=.77*exp(-abs(radial-.58)*118.)+.43*exp(-abs(radial-.44)*74.)+.68*exp(-abs(radial-.83)*160.);
    }
    gl_FragColor=vec4(c*shadow,a);
  }`,
  });
  const rings = new T.Mesh(geo, mat);
  rings.rotation.x = -Math.PI / 2;
  rings.renderOrder = 2;
  sphere.rotation.order = 'ZXY';
  sphere.rotation.x = saturn ? 0.355 : 0.245;
  sphere.add(rings);
}

// Each satellite has a separate orbit, peak flyby time and surface treatment.
const satellites = [
  [3, 'moon', 11, 5.8, 0.064, [1, 1, 1]],
  [4, 'moon', 21, 3.7, 0.044, [0.82, 0.68, 0.56], 'phobos'],
  [4, 'moon', 21, 7.4, 0.033, [0.99, 0.84, 0.75], 'deimos'],
  [5, 'mercury', 12, 2.6, 0.057, [1, 1, 1]],
  [5, 'moon', 13, 4.4, 0.054, [1.05, 0.95, 0.82]],
  [5, 'mercury', 14, 6.6, 0.078, [0.88, 0.81, 0.73]],
  [5, 'moon', 15, 8.2, 0.068, [0.69, 0.62, 0.52]],
  [6, 'venus', 16, 3.7, 0.072, [1, 1, 1]],
  [6, 'moon', 17, 7.3, 0.039, [0.84, 0.95, 1]],
  [7, 'mercury', 18, 4.5, 0.047, [0.82, 0.79, 0.84]],
  [7, 'moon', 19, 7.9, 0.058, [1, 0.95, 0.89]],
  [8, 'mercury', 20, 5.1, 0.075, [1.22, 1.05, 0.99]],
  [9, 'mercury', 22, 6.4, 0.1, [1, 0.98, 0.98]],
];

export function makeSky(maps) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.1, 18);
  camera.position.z = 6;
  const plane = new T.PlaneGeometry();
  const globe = new T.SphereGeometry(1, 88, 56);
  const sky = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader: vs,
      fragmentShader: skyShader,
      uniforms: uniforms({ stars: maps.stars, aspect: 1, drift: 0 }),
      depthWrite: false,
    }),
  );
  sky.position.z = -6;
  sky.renderOrder = -10;
  scene.add(sky);
  // Sparse pinpoint stars at native resolution over the Milky Way.
  const points = [];
  for (let i = 0; i < 3600; i++) points.push(Math.random() * 4 - 2, Math.random() - 0.5, -4);
  const field = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points, 3)),
    new T.PointsMaterial({
      size: 1.45,
      color: 0xddefff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  field.renderOrder = -5;
  scene.add(field);
  function body([key, longitude, rim, axis], kind) {
    const group = new T.Group();
    scene.add(group);
    const params = uniforms({
      albedo: maps[key],
      clouds: kind === 3 || kind === 9 ? maps.clouds : maps[key],
      night: kind === 3 ? maps.night : maps[key],
      clock: 0,
      kind,
      side: 1,
      offset: longitude - 0.25,
      rim: vec(rim),
      tint: vec([1, 1, 1]),
    });
    const sphere = new T.Mesh(
      globe,
      new T.ShaderMaterial({ vertexShader: vs, fragmentShader: sphereShader, uniforms: params }),
    );
    sphere.rotation.z = axis;
    const halo = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        vertexShader: vs,
        fragmentShader: glowShader,
        uniforms: params,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.setScalar(4);
    group.add(sphere, halo);
    return { group, params, sphere, halo, longitude };
  }
  const worlds = itinerary.map(body);
  for (const i of [6, 7]) planetRing(worlds[i].sphere, maps.ring, i, worlds[i].params.side);
  const moons = satellites.map(([host, key, kind, peak, size, tint, rock], index) => {
    const m = body([key, 0.5, [0.22, 0.39, 0.62], index * 0.49], kind);
    m.params.tint.value = vec(tint);
    if (rock) m.sphere.geometry = rockGeometry(rock);
    if (kind === 17) {
      const jet = new T.Mesh(
        plane,
        new T.ShaderMaterial({
          vertexShader: vs,
          fragmentShader: `
     varying vec2 tc;
     void main(){
       float d=abs(tc.x-.5)/(.03+tc.y*.36);
       gl_FragColor=vec4(.52,.87,1.,exp(-d*2.)*(1.-tc.y)*.82);
     }`,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      jet.position.set(0.65, 1.72, 0);
      jet.rotation.z = -0.36;
      jet.scale.set(1.7, 2.2, 1);
      m.group.add(jet);
    }
    return { ...m, host, peak, size };
  });
  let earthFace = 0.86;
  // The browser keeps the decoded sources. Only keep a short sliding window
  // of unique planet surfaces on the GPU. Moons and debris share their maps.
  let activeStage = -1;
  const uniqueMaps = [
    [maps.sun],
    [],
    [],
    [maps.earth, maps.night],
    [maps.mars],
    [maps.jupiter],
    [maps.saturn],
    [maps.uranus],
    [maps.neptune],
    [maps.pluto],
  ];
  function reset() {
    earthFace = [0.86, 0.28, 0.54][Math.floor(Math.random() * 3)];
    for (const list of uniqueMaps) for (const map of list) map.dispose();
    activeStage = -1;
  }
  function draw(renderer, time, aspect, yaw, tier) {
    const stage = Math.floor((time - firstGate + interval) / interval);
    if (stage !== activeStage) {
      for (let j = Math.max(0, activeStage - 1); j < stage - 1; j++)
        for (const map of uniqueMaps[j]) map.dispose();
      activeStage = stage;
    }
    camera.left = -aspect / 2;
    camera.right = aspect / 2;
    camera.updateProjectionMatrix();
    sky.scale.x = aspect;
    sky.material.uniforms.aspect.value = aspect;
    sky.material.uniforms.drift.value = time * 0.0015 + yaw * 0.05;
    field.position.x = -0.0018 * time - yaw * 0.065;
    field.geometry.setDrawRange(0, tier < 2 ? 1600 : 3600);
    const portrait = aspect <= 1;
    for (const moon of moons) moon.group.visible = false;
    worlds.forEach(({ group, params, longitude, halo }, i) => {
      const age = time - (firstGate + (i - 1) * interval);
      group.visible = age >= 0 && (age < 12.1 || i === 9);
      if (!group.visible) return;
      const side = portrait || i % 2 === 0 ? 1 : -1;
      const entry = T.MathUtils.smoothstep(age, 0, 2);
      // The world moves past the outside of the chase camera. Preserve a full
      // establishing view before crossing the frame edge on the near pass.
      const exit = i === 9 ? 0 : T.MathUtils.smoothstep(age, 9.05, 11.84);
      const approach = T.MathUtils.smoothstep(age, 2.8, 9.15);
      const near = i === 9 ? approach * (1 - 0.7 * T.MathUtils.smoothstep(age, 10, 14)) : approach;
      const ringed = i === 6 || i === 7;
      const scale = ringed ? 0.65 : i === 0 ? 1.08 : 1;
      const distant =
        (portrait ? aspect * 0.185 : Math.min(0.228, 0.146 * aspect)) *
        (0.54 + 0.068 * Math.min(9, age)) *
        scale;
      const pass = portrait ? Math.min(0.54 * aspect, 0.43) : Math.min(0.601, 0.42 * aspect);
      const radius =
        entry * (distant + near * (pass * (ringed ? 0.72 : i === 0 ? 1.06 : 1) - distant));
      const sideShift = portrait ? 0.292 : i === 6 ? 0.293 : 0.337;
      const edge = portrait ? 0.498 : i === 6 ? 0.441 : 0.46;
      const x =
        side *
          ((1 - near) * sideShift +
            near * edge +
            0.009 * Math.sin(age * 0.69) +
            exit * (ringed ? 1.11 : 0.79)) *
          aspect -
        yaw * 0.024;
      const y = portrait
        ? 0.281 + near * (0.066 + Math.max(0, aspect - 0.58) * 0.17)
        : 0.217 + near * 0.08;
      group.position.set(x, y - 0.018 * Math.sin(age * 0.7) + 0.12 * exit, 0);
      group.scale.setScalar(Math.max(0.0001, radius));
      params.offset.value =
        (i === 3 ? earthFace : longitude) -
        0.25 +
        (age - 6) * (i === 9 ? 0.002 : 0.007) +
        side * 0.035 * near;
      if (i === 9) group.children[0].rotation.x = 0.51;
      params.side.value = side;
      params.clock.value = time;
      halo.visible = tier > 0 || i === 0;
      moons.forEach(({ host, peak, size, group: sat, params: satParams, halo: glow }, k) => {
        if (host !== i) return;
        const rel = age - peak;
        const jovian = host === 5;
        const fade =
          (1 - T.MathUtils.smoothstep(Math.abs(rel), jovian ? 0.74 : 1.25, jovian ? 1.83 : 3.3)) *
          entry;
        if (fade < 0.01) return;
        sat.visible = true;
        glow.visible = tier > 1;
        satParams.side.value = side;
        satParams.offset.value = 0.25 + rel * 0.017;
        sat.scale.setScalar(size * fade * (portrait ? Math.min(0.87, aspect * 1.15) : 1));
        if (jovian) {
          const arc = k % 2 ? 1 : -1;
          if (portrait) {
            const spacing = 0.116 * aspect;
            const dx = rel * spacing;
            const height = 0.147 + 0.009 * arc;
            const clearance = radius + 0.096 * aspect;
            const separation = Math.sqrt(
              Math.max(0, clearance ** 2 - (group.position.y - 0.156) ** 2),
            );
            sat.position.set(Math.min(0.085 * aspect, x - separation - spacing) + dx, height, 0.8);
          } else
            sat.position.set(
              aspect * (0.372 + 0.02 * rel),
              0.222 + 0.081 * arc + 0.005 * Math.sin(rel),
              0.8,
            );
        } else if (portrait) {
          const height = 0.15 + 0.017 * (k % 2) - 0.009 * Math.abs(rel);
          const buffer = radius + sat.scale.x + 0.016;
          const avoid = Math.sqrt(Math.max(0, buffer * buffer - (group.position.y - height) ** 2));
          sat.position.set(Math.min((0.12 + 0.088 * rel) * aspect, x - avoid), height, 0.8);
        } else
          sat.position.set(
            -side * aspect * (0.337 + 0.032 * rel),
            0.246 + 0.066 * Math.sin(rel * 0.58 + k * 2.51),
            0.8,
          );
      });
    });
    renderer.render(scene, camera);
  }
  return { scene, draw, reset };
}
