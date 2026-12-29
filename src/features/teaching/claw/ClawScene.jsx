import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { JAW_OFFSET, TEAMS, clawPose, grabTarget } from './clawRules';
import { cabinet, TEAM_COLORS } from './clawInterior';
import { createBallFactory } from './clawBalls';

const samples = [...'ABCDCADB'].map((label, id) => ({
  id, label, x: (id % 4 - 1.5) * (id < 4 ? 1.93 : 1.61), y: 0.485, z: id < 4 ? -1 : 1.28,
  state: 'pool', kind: ['plush', 'capsule', 'candy'][id % 3], color: id, start: 0,
}));

function dispose(root) {
  const objects = new Set();
  root.traverse(obj => {
    if (obj.geometry) objects.add(obj.geometry);
    if (obj.material) {
      objects.add(obj.material);
      if (obj.material.map) objects.add(obj.material.map);
      if (obj.material.matcap) objects.add(obj.material.matcap);
    }
  });
  objects.forEach(obj => obj.dispose());
  root.removeFromParent();
}

function aimFor(c, scene) {
  if (c.state === 'descending') return c.target;
  return c.state === 'idle' ? grabTarget(c, scene.balls)?.ball.id : null;
}

export function ClawScene({ snapshot, dark, unavailable }) {
  const mount = useRef(null);
  const live = useRef({ snapshot, dark, at: performance.now() });
  const [failed, setFailed] = useState(false);
  useEffect(() => { live.current = { snapshot, dark, at: performance.now() }; }, [snapshot, dark]);

  useEffect(() => {
    const element = mount.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(1.55, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    element.append(renderer.domElement);
    const stage = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, 1, 0.2, 60);
    camera.position.set(0, 6.78, 11.45);
    camera.lookAt(0, 1.72, 0);
    stage.add(new THREE.HemisphereLight('#fff2f1','#775487',1.56));
    const key = new THREE.DirectionalLight('#ffedcc',2.48);
    key.position.set(-4,8,5); stage.add(key);
    const rim = new THREE.DirectionalLight('#cbddff',2.03);
    rim.position.set(4,3,-4); stage.add(rim);
    const rig = cabinet(stage);
    const models = new Map();
    const pool = new THREE.Group();
    stage.add(pool);
    let serial, frame, lastTime = -1, lastNight, lastScene, dirty = true;
    let makeBall;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(3.28,5.76/camera.aspect) / 12.5));
      camera.updateProjectionMatrix();
      renderer.setSize(w,h);
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    const rotate = new THREE.Quaternion(), angles = new THREE.Euler();
    const render = () => {
      frame = requestAnimationFrame(render);
      const { snapshot: state, dark: night, at } = live.current;
      const inMotion = state && !state.paused && ['reading','play','settling'].includes(state.phase);
      const key = state?.balls.length ? state.serial : -1;
      const time = state?.time ?? 0;
      // The countdown is HTML. Stop repainting WebGL once the pile and
      // carriages have come to rest, and resume on the next changed snapshot.
      const scene = state ? JSON.stringify([state.phase, state.claws, state.balls]) : '';
      if (dirty || lastNight !== night || serial !== key || scene !== lastScene) {
        lastScene = scene;
        lastTime = time;
      } else if (!inMotion || time - lastTime > 170) return;
      lastNight = night; dirty = false;
      renderer.toneMappingExposure = night ? 1.04 : 1.17;
      const now = time + (inMotion ? Math.min(60, performance.now() - at) : 0);
      if (key !== serial) {
        if (models.size) {
          dispose(pool);
          pool.clear(); stage.add(pool);
          models.clear();
        }
        makeBall = createBallFactory();
        serial = key;
      }
      const aims = {};
      for (const team of TEAMS) {
        const parts = rig.claws[team];
        const c = state?.claws[team] ?? { x: team === 'red' ? -2.75 : 2.75, z: -1.95, state: 'idle', start: 0, end: 0 };
        const pose = clawPose(c, now);
        const smooth = state?.phase === 'play' && c.state !== 'descending' && !state.paused ? 0.60 : 1;
        parts.root.position.x = THREE.MathUtils.lerp(parts.root.position.x, c.x, smooth);
        parts.root.position.z = THREE.MathUtils.lerp(parts.root.position.z, c.z, smooth);
        parts.rail.position.z = parts.root.position.z;
        parts.head.position.y = pose.height + JAW_OFFSET;
        const length = parts.height - parts.head.position.y;
        parts.cable.scale.y = length;
        parts.cable.position.y = parts.height - length/2;
        parts.coil.position.y = parts.head.position.y + 0.28;
        parts.coil.scale.y = Math.max(0.1, length - 0.45);
        parts.jaws.forEach(arm => { arm.rotation.z = THREE.MathUtils.lerp(0.63,0.27,pose.closed); });
        // Cheer-charge visual upgrades (Gold-Red / Gold-Blue gantry + tight subtle glow sleeve)
        const cheerTier = state?.cheer?.[team]?.tier ?? 0;
        if (parts.gantryBarMat) {
          if (cheerTier >= 1) {
            if (team === 'red') {
              parts.gantryBarMat.color.set('#ffe299');
              parts.gantryBarMat.emissive?.set('#ff5e3a');
              if (parts.gantryBarMat.emissiveIntensity !== undefined) parts.gantryBarMat.emissiveIntensity = 0.78;
            } else {
              parts.gantryBarMat.color.set('#fff3b0');
              parts.gantryBarMat.emissive?.set('#2dc8ff');
              if (parts.gantryBarMat.emissiveIntensity !== undefined) parts.gantryBarMat.emissiveIntensity = 0.72;
            }
          } else {
            parts.gantryBarMat.color.set('#cdd4e3');
            parts.gantryBarMat.emissive?.set('#000000');
            if (parts.gantryBarMat.emissiveIntensity !== undefined) parts.gantryBarMat.emissiveIntensity = 0;
          }
        }
        if (parts.barGlow) {
          parts.barGlow.visible = cheerTier >= 1;
          if (parts.barGlow.visible) {
            parts.barGlow.material.opacity = cheerTier >= 2
              ? 0.34 + Math.sin(now * 0.007) * 0.08
              : 0.24 + Math.sin(now * 0.006) * 0.06;
          }
        }
        if (parts.fingerMat) {
          if (cheerTier >= 2) {
            // Warm amber-gold (zero yellow-green tint against the cool night backdrop)
            parts.fingerMat.color.set('#ffd04d');
            parts.fingerMat.emissive?.set('#e07a00');
            if (parts.fingerMat.emissiveIntensity !== undefined) parts.fingerMat.emissiveIntensity = 0.95;
            if (parts.fingerMat.roughness !== undefined) parts.fingerMat.roughness = 0.20;
            if (parts.fingerMat.metalness !== undefined) parts.fingerMat.metalness = 0.55;
          } else {
            parts.fingerMat.color.set('#cdd4e3');
            parts.fingerMat.emissive?.set('#000000');
            if (parts.fingerMat.emissiveIntensity !== undefined) parts.fingerMat.emissiveIntensity = 0;
            if (parts.fingerMat.roughness !== undefined) parts.fingerMat.roughness = 0.22;
            if (parts.fingerMat.metalness !== undefined) parts.fingerMat.metalness = 0.85;
          }
        }
        if (parts.haloRing) {
          // Keep fingers unrestricted; show no outer ring wrapping the jaws
          parts.haloRing.visible = false;
        }
        parts.ring.visible = state?.phase === 'play' && Boolean(state.chosen[team]) && ['idle','descending'].includes(c.state);
        aims[team] = parts.ring.visible ? aimFor(c,state) : null;
        parts.ring.material.opacity = aims[team] != null ? 1 : 0.78;
        rig.exits[team].intensity = c.state === 'held' ? 5.2 : 1.6;
      }
      for (const b of key === -1 ? samples : state.balls) {
        let model = models.get(b.id);
        if (!model) {
          model = makeBall(pool,b,camera);
          models.set(b.id, model);
          model.root.position.set(b.x,b.y,b.z);
        }
        const { root, body, surface, shadow, card, marks, facing } = model;
        root.visible = b.state !== 'scored' && (key === -1 || now >= b.start);
        if (!root.visible) continue;
        if (b.state === 'held') {
          const parts = rig.claws[b.team];
          const clawState = state?.claws?.[b.team];
          const hasExtra = clawState?.extraBall != null;
          const isExtra = clawState?.extraBall === b.id;
          if (hasExtra && isExtra) {
            // Secondary ball hangs right beneath & slightly right so both read as one double-grab
            root.position.set(
              parts.root.position.x + 0.42,
              parts.head.position.y - JAW_OFFSET - 0.62,
              parts.root.position.z - 0.18
            );
          } else if (hasExtra) {
            // Shift primary ball slightly left when cradling a second bonus ball
            root.position.set(
              parts.root.position.x - 0.22,
              parts.head.position.y - JAW_OFFSET + 0.04,
              parts.root.position.z + 0.08
            );
          } else {
            root.position.set(parts.root.position.x, parts.head.position.y - JAW_OFFSET, parts.root.position.z);
          }
        } else {
          const t = inMotion && b.state !== 'enter' ? 0.64 : 1;
          root.position.x += (b.x-root.position.x)*t;
          root.position.y += (b.y-root.position.y)*t;
          root.position.z += (b.z-root.position.z)*t;
        }
        const squash = (b.impact || 0) * (b.kind === 'plush' ? 0.21 : b.kind === 'candy' ? 0.14 : 0.055);
        body.scale.set(1+squash*0.54,1-squash,1+squash*0.54);
        body.position.y = -0.38*squash;
        rotate.setFromEuler(angles.set(b.roll || 0,0,b.spin || 0));
        surface.quaternion.copy(facing).multiply(rotate);
        if (card) {
          card.quaternion.copy(camera.quaternion);
          card.rotateZ(b.tilt ?? 0);
          card.position.set(0,0,0.09).applyQuaternion(camera.quaternion);
        }
        shadow.position.y = 0.008 - root.position.y;
        shadow.material.opacity = THREE.MathUtils.clamp(1.18 - root.position.y * 0.54,0.12,0.97);
        const red = aims.red === b.id, blue = aims.blue === b.id;
        marks[0].visible = red || blue;
        marks[1].visible = red && blue;
        for (const [i, mark] of marks.entries()) {
          if (!mark.visible) continue;
          mark.material.color.set(red && !i ? TEAM_COLORS.red : TEAM_COLORS.blue);
          mark.quaternion.copy(camera.quaternion);
        }
      }
      renderer.render(stage,camera);
    };
    render();
    return () => {
      observer.disconnect(); cancelAnimationFrame(frame);
      dispose(stage); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  return <div ref={mount} className="claw-canvas" aria-hidden={!failed}>{failed && <p className="claw-webgl-error">{unavailable}</p>}</div>;
}
