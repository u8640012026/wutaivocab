import homelyUrl from './audio/homely-arcade.mp3?url';
import toyBoxUrl from './audio/toy-box.mp3?url';
import frenzyUrl from './audio/frenzy-30.mp3?url';

const NORMAL_TRACKS = [
  { url: toyBoxUrl, weight: 0.7 },
  { url: homelyUrl, weight: 0.3 },
];

function pickNormalTrackUrl() {
  return Math.random() < NORMAL_TRACKS[0].weight ? NORMAL_TRACKS[0].url : NORMAL_TRACKS[1].url;
}

const MUSIC = {
  normal: { url: toyBoxUrl, from: 0, loop: true },
  frenzy: { url: frenzyUrl, from: 0, loop: true, loopEnd: 20 },
  finale: { url: frenzyUrl, from: 20, loop: false },
};

export function createClawAudio() {
  let context;
  let output;
  let musicGain;
  let noiseBuffer;
  let cue;
  let pending;
  let enabled = false;
  let musicVolume = 0;
  let normalUrl = pickNormalTrackUrl();
  const decoded = new Map();
  const motors = new Map();

  function init() {
    if (context) return true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0.62;
    output.connect(context.destination);
    musicGain = context.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(output);
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const noise = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = 2 * Math.random() - 1;
    return true;
  }

  function resume() {
    enabled = init();
    if (enabled && context.state !== 'running') context.resume().catch(() => {});
    return enabled;
  }

  function release(voice, seconds = 0.045) {
    if (!voice) return;
    const now = context.currentTime;
    voice.gain.gain.setTargetAtTime(0, now, seconds / 3);
    voice.source.stop(now + seconds);
  }

  function stopMusic(seconds) {
    if (cue) release(cue, seconds);
    cue = null;
  }

  function motor(team, moving) {
    if (!moving || !enabled || context.state !== 'running') {
      if (motors.has(team)) {
        release(motors.get(team), 0.095);
        motors.delete(team);
      }
      return;
    }
    if (motors.has(team)) return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const pan = context.createStereoPanner?.();
    source.buffer = noiseBuffer;
    source.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = 310;
    filter.Q.value = 1.5;
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.setTargetAtTime(0.14, context.currentTime, 0.06);
    source.connect(filter).connect(gain);
    if (pan) {
      pan.pan.value = team === 'red' ? -0.38 : 0.38;
      gain.connect(pan).connect(output);
    } else gain.connect(output);
    source.start();
    motors.set(team, { source, gain });
  }

  function tone(frequency, end, duration, volume, delay = 0, type = 'sine') {
    const at = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(output);
    osc.start(at);
    osc.stop(at + duration);
  }

  function texture(frequency, duration, volume, delay = 0) {
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.95;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(gain).connect(output);
    source.start(at, Math.random() * 0.4, duration);
  }

  function chime(notes, volume, spacing) {
    notes.forEach((note, i) => {
      tone(note, note, 0.22, volume, i * spacing, 'triangle');
      tone(note * 2, note * 2, 0.12, volume * 0.18, i * spacing);
    });
  }

  function play(event, strength = 1) {
    if (!enabled || !context) return;
    if (context.state !== 'running') {
      const active = context;
      active.resume().then(() => {
        if (context === active && context.state === 'running') play(event, strength);
      }).catch(() => {});
      return;
    }
    switch (event) {
      case 'collision':
        tone(150, 64, 0.11, 0.13 * strength);
        texture(1000, 0.07, 0.25 * strength);
        break;
      case 'bounce':
        tone(160, 245, 0.13, 0.1 * strength, 0, 'triangle');
        texture(720, 0.05, 0.12);
        break;
      case 'descend':
        tone(630, 265, 0.35, 0.08, 0, 'triangle');
        texture(870, 0.29, 0.18);
        break;
      case 'catch':
        texture(2250, 0.055, 0.24);
        chime([440, 587], 0.1, 0.075);
        break;
      case 'miss':
        texture(1250, 0.045, 0.18);
        tone(242, 150, 0.14, 0.07, 0.035, 'triangle');
        break;
      case 'return':
        texture(730, 0.13, 0.13);
        tone(245, 420, 0.16, 0.075, 0, 'triangle');
        break;
      case 'drop':
        texture(1450, 0.09, 0.12);
        tone(360, 126, 0.19, 0.07);
        break;
      case 'exit':
        texture(510, 0.13, 0.18);
        chime([660, 990], 0.13, 0.07);
        break;
      case 'red':
        chime([523, 659, 784, 1047], 0.16, 0.1);
        break;
      case 'blue':
        chime([440, 587, 740, 880], 0.16, 0.1);
        break;
      case 'both':
        chime([523, 659, 784, 880, 1047], 0.13, 0.09);
        break;
      case 'even':
        chime([440, 587], 0.085, 0.12);
        break;
      case 'stick':
        tone(410, 350, 0.055, 0.12, 0, 'triangle');
        break;
      case 'release':
        texture(1450, 0.055, 0.13);
        break;
      case 'button':
        texture(2000, 0.045, 0.23);
        tone(620, 415, 0.075, 0.1, 0, 'triangle');
        break;
      case 'charge': {
        const ratio = Math.max(0, Math.min(1, Number(strength) || 0));
        const freq = 260 + ratio * 620;
        tone(freq, freq * 1.12, 0.075, 0.11, 0, 'triangle');
        tone(freq * 1.5, freq * 1.6, 0.05, 0.04, 0, 'sine');
        break;
      }
      case 'tier1':
        chime([587, 880], 0.15, 0.08);
        break;
      case 'tier2':
        chime([523, 659, 784, 1047], 0.16, 0.07);
        break;
      default:
        break;
    }
  }

  function load(url) {
    if (!decoded.has(url)) {
      const task = fetch(url)
        .then(response => {
          if (!response.ok) throw new Error('Claw music unavailable');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .catch(() => null);
      decoded.set(url, task);
    }
    return decoded.get(url);
  }

  function music(name, volume, remaining = 0) {
    if (!enabled) return;
    const now = context.currentTime;
    if (musicVolume !== volume) {
      musicVolume = volume;
      musicGain.gain.setTargetAtTime(volume, now, 0.11);
    }
    if (!name) {
      pending = null;
      stopMusic();
      return;
    }
    const track = MUSIC[name];
    const trackUrl = name === 'normal' ? normalUrl : track.url;
    const offset = name === 'finale' ? Math.max(0, (10000 - remaining) / 1000) : 0;
    if (cue?.name === name && (name !== 'finale' || Math.abs(cue.offset + now - cue.at - offset) < 0.29)) return;
    if (pending?.name === name) {
      pending.offset = offset;
      return;
    }
    const request = { name, offset };
    pending = request;
    load(trackUrl).then(buffer => {
      if (pending !== request || !enabled) return;
      pending = null;
      if (!buffer || (name === 'finale' && request.offset >= 9.98)) return;
      stopMusic(0.05);
      const source = context.createBufferSource();
      const gain = context.createGain();
      const at = context.currentTime;
      source.buffer = buffer;
      source.loop = track.loop;
      if (track.loopEnd) source.loopEnd = track.loopEnd;
      source.connect(gain).connect(musicGain);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + 0.035);
      source.start(at, track.from + request.offset);
      cue = { name, source, gain, at, offset: request.offset };
    });
  }

  function disable() {
    enabled = false;
    pending = null;
    stopMusic();
    for (const team of motors.keys()) motor(team, false);
  }

  function close() {
    disable();
    context?.close().catch(() => {});
    context = null;
    decoded.clear();
  }

  return { resume, play, music, motor, disable, close, preload() {
    normalUrl = pickNormalTrackUrl();
    if (context) for (const url of [normalUrl, frenzyUrl]) void load(url);
  } };
}
