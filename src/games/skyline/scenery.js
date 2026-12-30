import * as T from 'three';

// Tint the source cloud luminance and paint the sun in the same pass.
export function evening(sky) {
  return new T.Mesh(
    new T.SphereGeometry(390, 32, 20),
    new T.ShaderMaterial({
      uniforms: { clouds: { value: sky } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 dir;
      uniform sampler2D clouds;
      void main(){
        vec3 ray=normalize(dir);
        float y=max(ray.y,0.);
        vec2 uv=vec2(atan(ray.z,ray.x)*0.159155+0.65,asin(ray.y)*0.31831+0.5);
        vec3 sampleSky=texture2D(clouds,uv).rgb;
        float cloud=smoothstep(.14,.72,sampleSky.r);
        vec3 rgb=mix(vec3(1.,.65,.42), vec3(.94,.36,.42),smoothstep(.03,.26,y));
        rgb=mix(rgb,vec3(.15,.17,.4),smoothstep(.13,.62,y));
        rgb+=vec3(.28,.23,.18)*cloud;
        float d=length(ray-normalize(vec3(.08,.145,-1.)));
        rgb+=vec3(.48,.34,.09)*exp(-5.*d);
        rgb=mix(rgb,vec3(1.,1.,.83),1.-smoothstep(.055,.057,d));
        gl_FragColor=vec4(rgb,1.);
      }`,
    }),
  );
}

export function roadFurniture(scene) {
  const gate = new T.Group(),
    barrier = new T.Group();
  scene.add(gate, barrier);
  const cube = new T.BoxGeometry();
  const white = new T.MeshBasicMaterial({ color: 0xfff7db });
  const dark = new T.MeshLambertMaterial({ color: 0x344057 });
  const red = new T.MeshBasicMaterial({ color: 0xff3724 });
  const lamp = new T.MeshBasicMaterial({ color: 0xffd64a });
  function part(group, material, x, y, z, w, h, d) {
    const mesh = new T.Mesh(cube, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  for (const side of [-1, 1]) {
    part(gate, dark, side * 7.28, 3.34, 0, 0.29, 6.7, 0.36);
    part(gate, white, side * 7.28, 1, 0, 0.45, 2, 0.46);
    part(barrier, dark, side * 1.33, 0.49, 0, 0.19, 0.96, 0.24);
    part(barrier, dark, side * 1.33, 0.12, 0, 0.5, 0.23, 0.76);
    part(barrier, lamp, side * 1.33, 1.36, 0, 0.21, 0.31, 0.21);
  }
  part(gate, dark, 0, 6.3, 0, 15, 0.61, 0.34);
  const flag = new T.DataTexture(
    new Uint8Array([255, 255, 255, 255, 20, 13, 25, 255, 20, 13, 25, 255, 255, 255, 255, 255]),
    2,
    2,
  );
  flag.wrapS = T.RepeatWrapping;
  flag.repeat.x = 18;
  flag.needsUpdate = true;
  const stripe = new T.Mesh(new T.PlaneGeometry(14, 0.78), new T.MeshBasicMaterial({ map: flag }));
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.y = 0.06;
  gate.add(stripe);
  part(barrier, red, 0, 0.86, 0, 3.6, 0.82, 0.24);
  for (let i = -2; i <= 2; i++)
    part(barrier, white, i * 0.66, 0.86, 0.126, 0.3, 0.84, 0.025).rotation.z = -0.39;
  return { gate, barrier };
}
