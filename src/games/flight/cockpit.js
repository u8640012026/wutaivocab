import track from './journey.mp3';

const key = 'sunset-flight:mix-v1';
export function savedMix() {
  const defaults = { music: 38, effects: 70 };
  try {
    const value = JSON.parse(localStorage.getItem(key));
    for (const name of Object.keys(defaults)) {
      if (Number.isFinite(value?.[name])) defaults[name] = Math.min(100, Math.max(0, value[name]));
    }
  } catch {
    /* Some local file viewers restrict storage. */
  }
  return defaults;
}

// The MP3 is streamed through a separate gain so volume works on mobile
// without changing the system volume or decoding an entire song into RAM.
export function cockpit() {
  let ctx, master, motor, air, turbine, wind, noise, bus;
  let playing = false,
    next = 0,
    music,
    player,
    musicSource;
  let levels = savedMix();
  function mix(value) {
    levels = value;
    try {
      localStorage.setItem(key, JSON.stringify(levels));
    } catch {
      /* Keep in memory. */
    }
    if (ctx && playing) {
      master.gain.setTargetAtTime(levels.effects * 0.01, ctx.currentTime, 0.017);
      music.gain.setTargetAtTime(levels.music * 0.0075, ctx.currentTime, 0.017);
    }
  }
  function gain(v, out) {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(out);
    return g;
  }
  function oscillator(type, f, out) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = f;
    osc.connect(out);
    osc.start();
    return osc;
  }
  function rush(freq, q, out, loop = false) {
    const b = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    b.buffer = noise;
    b.loop = loop;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    b.connect(filter).connect(out);
    b.start();
    return filter;
  }
  function init() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = gain(0, ctx.destination);
        music = gain(0, ctx.destination);
        player = new Audio(track);
        player.preload = 'auto';
        musicSource = ctx.createMediaElementSource(player);
        musicSource.connect(music);
        bus = gain(1, master);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        motor = oscillator('triangle', 77, gain(0.065, bus));
        turbine = oscillator('sine', 147, gain(0.016, bus));
        air = gain(0.06, bus);
        wind = rush(410, 0.9, air, true);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return true;
    } catch {
      ctx?.close().catch(() => {});
      ctx = null;
      return false;
    }
  }
  function ramp(param, a, b, time, t) {
    param.setValueAtTime(a, t);
    param.exponentialRampToValueAtTime(b, t + time);
  }
  function burst(from, to, level, seconds, pan = 0, tone = false, delay = 0) {
    if (!ctx || !playing || levels.effects === 0) return;
    const t = ctx.currentTime + delay;
    let target = master;
    if (pan && ctx.createStereoPanner) {
      target = ctx.createStereoPanner();
      target.pan.value = pan;
      target.connect(master);
    }
    const g = gain(0, target);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(seconds * 0.16, 0.032));
    g.gain.exponentialRampToValueAtTime(0.00005, t + seconds);
    if (tone) {
      const osc = oscillator('sine', from, g);
      ramp(osc.frequency, from, to, seconds * 0.86, t);
      osc.stop(t + seconds + 0.01);
    } else {
      const filter = rush(from, 1.5, g);
      ramp(filter.frequency, from, to, seconds, t);
    }
  }
  function start(offset = 0, preview = false) {
    if (!init()) return;
    playing = true;
    next = 0;
    mix(levels);
    if (Math.abs(player.currentTime - offset) > 0.065 || offset === 0) player.currentTime = offset;
    player.play().catch(() => {
      /* An autoplay restriction must not block play. */
    });
    if (offset === 0 || preview) {
      motor.frequency.value = 80;
      turbine.frequency.value = 162;
      burst(220, 1600, 0.28, 0.68);
      burst(70, 202, 0.075, 0.46, 0, true);
    }
  }
  function stop() {
    playing = false;
    if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.014);
      music.gain.setTargetAtTime(0, ctx.currentTime, 0.014);
      player.pause();
    }
  }
  return {
    start,
    stop,
    mix,
    launch() {
      burst(165, 2200, 0.41, 0.96);
      burst(95, 545, 0.11, 0.88, 0, true);
      burst(1900, 380, 0.23, 0.9, -0.56, false, 0.1);
    },
    speed(kph, boost) {
      if (!playing || !ctx || ctx.currentTime < next) return;
      const t = ctx.currentTime;
      next = t + 0.055;
      const v = Math.max(0, (kph - 50) / 200);
      const base = 59 + 65 * v + 10 * boost;
      motor.frequency.setTargetAtTime(base, t, 0.12);
      turbine.frequency.setTargetAtTime(base * 2.028, t, 0.15);
      wind.frequency.setTargetAtTime(310 + 780 * v + 350 * boost, t, 0.12);
      air.gain.setTargetAtTime(0.045 + v * 0.078 + boost * 0.072, t, 0.12);
    },
    shift(direction) {
      burst(1760, 390, 0.23, 0.26, direction * 0.65);
      burst(290, 185, 0.026, 0.18, direction * 0.42, true);
    },
    pass(ok, combo = 1) {
      if (ok) {
        // Ascending pentatonic combo chime (C5, D5, E5, G5, A5, C6) + turbo nitro burst
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const idx = Math.min(scale.length - 1, Math.max(0, combo - 1));
        const root = scale[idx];
        burst(root * 0.75, root, 0.135, 0.28, 0, true);
        burst(root, root * 1.25, 0.095, 0.34, 0.25, true, 0.07);
        if (combo >= 3) {
          burst(root * 1.5, root * 2.0, 0.075, 0.32, -0.35, true, 0.13);
        }
        burst(420, 3600, 0.34, 0.68);
      } else {
        burst(240, 79, 0.13, 0.39, 0, true);
        burst(800, 180, 0.16, 0.4);
      }
    },
    finish(highAccuracy = false) {
      const notes = highAccuracy ? [523.25, 659.25, 783.99, 1046.5] : [440, 523.25, 659.25];
      notes.forEach((f, i) => {
        burst(f, f * 1.02, 0.13, 0.42, (i % 2 ? 0.3 : -0.3), true, i * 0.095);
      });
    },
    hit() {
      burst(148, 47, 0.23, 0.36, 0, true);
      burst(1020, 142, 0.55, 0.53);
      for (let i = 0; i < 7; i++)
        burst(
          2300 + i * 340,
          720 + i * 130,
          0.21,
          0.095 + i * 0.014,
          (i % 2 ? 1 : -1) * 0.67,
          false,
          0.016 + i * 0.026,
        );
    },
    dispose() {
      stop();
      if (player) {
        player.removeAttribute('src');
        player.load();
      }
      musicSource?.disconnect();
      ctx?.close().catch(() => {});
    },
  };
}
