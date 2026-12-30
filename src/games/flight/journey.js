import * as course from '../solar/course';
import * as T from 'three';
import { textures as cityMaps, createWorld as createCity } from '../skyline/world';
import { textures as spaceMaps } from '../solar/planets';
import { createWorld as createSpace } from '../solar/world';
import { count, duration as lap, firstGate, interval } from '../skyline/course';
export const launchTime = firstGate + (count - 1) * interval;
export const solarStart = launchTime + 6;
export const duration = solarStart + lap;
export const cityTheme = { takeoff: launchTime, pace: 2.25, vehicle: { paint: 0xff7103 } };
export const spaceTheme = { course, pace: 2.65, vehicle: cityTheme.vehicle };
export async function textures() {
  const [city, space] = await Promise.all([cityMaps(), spaceMaps()]);
  return { ...city, ...space };
}
// Both halves share the canvas, WebGL context and camera framing. Keep
// only one render active. Switch pipelines under the crest of the glare.
export function createWorld(canvas, maps) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const { sky, asphalt, wall, ...planetMaps } = maps;
  const city = createCity(canvas, { sky, asphalt, wall }, cityTheme, renderer);
  const space = createSpace(canvas, planetMaps, spaceTheme, renderer);
  const glow = canvas.parentElement.querySelector('.sunGlare');
  let previous = false;
  function draw(s, x, steer, drive, dt, elapsed) {
    const t = elapsed - launchTime;
    const arriving = t >= 5.1;
    if (arriving !== previous) {
      renderer.resetState();
      renderer.autoClear = !arriving;
      renderer.shadowMap.enabled = !arriving;
      previous = arriving;
    }
    const glowLevel =
      T.MathUtils.smoothstep(t, 3.55, 5.04) * (1 - T.MathUtils.smoothstep(t, 5.26, 6.02));
    glow.style.opacity = String(glowLevel);
    if (!arriving) return city.draw(s, x, steer, drive, dt);
    if (elapsed < solarStart) {
      const entry = {
        ...drive,
        s: (t - 6) * 15,
        time: 0,
        gateTime: 108,
        boost: 6 - t,
        brakingUntil: 0,
        noticeUntil: 0,
        obstacle: null,
        impact: null,
      };
      space.draw(entry.s, x, 0, entry, dt);
      return null;
    }
    return space.draw(s, x, steer, drive, dt);
  }
  return {
    draw,
    reset() {
      city.reset();
      space.reset();
      glow.style.opacity = '0';
    },
    dispose() {
      city.dispose();
      space.dispose();
      renderer.dispose();
    },
  };
}
