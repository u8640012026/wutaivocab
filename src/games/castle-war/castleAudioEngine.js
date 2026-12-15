/**
 * Castle War Audio Engine — exact Web Audio synthesis from Muse AUDIO.md
 * - 19 synthesized SFX + continuous filtered-noise rain loop
 * - BGM: /audio/bgm/castle_war_medieval.mp3 (emmraan - Medieval Adventure, Pixabay Content License)
 *   Day volume: 0.22, Night volume: 0.15
 */

class CastleAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgm = null;
    this.muted = false;
    this.rainSrc = null;
    this.rainGain = null;
  }

  _ensureAudio() {
    if (typeof window === 'undefined') return false;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
      this.masterGain.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  tone(f, d = 0.12, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (this.muted || !this._ensureAudio()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + d);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  }

  noiseBurst(d, vol, freq = 900, delay = 0) {
    if (this.muted || !this._ensureAudio()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * d));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
  }

  sfx(name) {
    if (this.muted) return;
    if (name === 'right') {
      this.tone(880, 0.12, 'sine', 0.14);
      this.tone(1320, 0.16, 'sine', 0.14, null, 0.09);
    } else if (name === 'wrong') {
      this.tone(220, 0.25, 'sawtooth', 0.06, 160);
    } else if (name === 'spin') {
      this.tone(660 + Math.random() * 220, 0.05, 'square', 0.035);
    } else if (name === 'lever') {
      this.noiseBurst(0.08, 0.12, 1400);
      this.tone(300, 0.1, 'triangle', 0.1, 180, 0.02);
    } else if (name === 'win') {
      [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.14, null, i * 0.09));
    } else if (name === 'draw') {
      this.tone(140, 0.22, 'sawtooth', 0.025, 210);
    } else if (name === 'fire') {
      this.noiseBurst(0.22, 0.13, 2400);
      this.tone(520, 0.16, 'triangle', 0.07, 180);
    } else if (name === 'hit') {
      this.noiseBurst(0.1, 0.14, 700);
      this.tone(150, 0.1, 'square', 0.06, 90);
    } else if (name === 'cover') {
      this.tone(980, 0.09, 'triangle', 0.1, 760);
    } else if (name === 'shield') {
      this.tone(1240, 0.16, 'sine', 0.1, 1860);
    } else if (name === 'boom') {
      this.noiseBurst(0.5, 0.3, 320);
      this.tone(68, 0.45, 'sawtooth', 0.15, 40);
    } else if (name === 'caw') {
      this.tone(880, 0.16, 'sawtooth', 0.045, 540);
      this.noiseBurst(0.12, 0.05, 1800);
      this.tone(740, 0.2, 'sawtooth', 0.045, 420, 0.17);
      this.noiseBurst(0.14, 0.05, 1500, 0.17);
    } else if (name === 'squawk') {
      this.tone(1250, 0.13, 'square', 0.055, 580);
      this.noiseBurst(0.16, 0.09, 2200);
    } else if (name === 'splash') {
      this.noiseBurst(0.28, 0.09, 520);
      this.tone(420, 0.16, 'sine', 0.05, 170);
    } else if (name === 'featherBoom') {
      this.noiseBurst(0.4, 0.2, 620);
      this.tone(90, 0.35, 'sawtooth', 0.1, 45);
    } else if (name === 'kamikaze') {
      this.tone(523, 0.5, 'sine', 0.1, 1046);
      this.noiseBurst(0.6, 0.05, 3000);
    } else if (name === 'horn') {
      [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, i === 6 ? 0.85 : 0.34, 'sawtooth', 0.045, null, i * 0.21);
        this.tone(f / 2, i === 6 ? 0.85 : 0.34, 'triangle', 0.06, null, i * 0.21);
      });
    } else if (name === 'cheer') {
      if (this._ensureAudio()) {
        const dur = 2.4;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 950;
        bp.Q.value = 0.55;
        const g = this.ctx.createGain();
        const t0 = this.ctx.currentTime;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.35);
        g.gain.exponentialRampToValueAtTime(0.11, t0 + 1.3);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        src.start(t0);
      }
      for (let w = 0; w < 5; w++) {
        const f1 = 1500 + Math.random() * 600;
        const f2 = 2100 + Math.random() * 500;
        this.tone(f1, 0.28, 'sine', 0.028, f2, 0.25 + w * 0.34);
      }
    } else if (name === 'firework') {
      this.noiseBurst(0.32, 0.13, 1500);
      this.tone(180, 0.3, 'triangle', 0.07, 60);
    } else if (name === 'encourage') {
      [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.08, null, i * 0.22));
    }
  }

  startRainSound() {
    if (this.muted || this.rainSrc || !this._ensureAudio()) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.rainSrc = this.ctx.createBufferSource();
    this.rainSrc.buffer = buf;
    this.rainSrc.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 1100;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainGain.gain.linearRampToValueAtTime(0.055, this.ctx.currentTime + 1.2);
    this.rainSrc.connect(flt);
    flt.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    this.rainSrc.start();
  }

  stopRainSound() {
    if (!this.rainSrc || !this.ctx) return;
    try {
      this.rainGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.8);
      const src = this.rainSrc;
      setTimeout(() => {
        try {
          src.stop();
        } catch {}
      }, 900);
    } catch {}
    this.rainSrc = null;
    this.rainGain = null;
  }

  async startBgm(isNight = false) {
    if (typeof window === 'undefined') return;
    try {
      if (!this.bgm) {
        const url = '/audio/bgm/castle_war_medieval.mp3';
        const res = await fetch(url, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) return;
        const audio = new Audio(url);
        audio.loop = true;
        audio.preload = 'auto';
        this.bgm = audio;
      }
      if (this.bgm) {
        this.bgm.volume = isNight ? 0.15 : 0.22;
        if (!this.muted) {
          await this.bgm.play().catch(() => {});
        }
      }
    } catch {}
  }

  setNightVolume(isNight) {
    if (this.bgm) {
      this.bgm.volume = this.muted ? 0 : isNight ? 0.15 : 0.22;
    }
  }

  setMuted(mute, isNight = false) {
    this.muted = Boolean(mute);
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
    }
    if (this.muted) {
      this.stopRainSound();
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    }
    if (this.bgm) {
      if (this.muted) {
        this.bgm.pause();
      } else {
        this.bgm.volume = isNight ? 0.15 : 0.22;
        this.bgm.play().catch(() => {});
      }
    }
  }

  stopBgm() {
    this.stopRainSound();
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
    }
  }
}

export const castleAudio = new CastleAudioEngine();
