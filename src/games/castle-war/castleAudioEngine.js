/**
 * Castle War Audio Engine:
 * - BGM: /audio/bgm/castle_war_medieval.mp3 (emmraan - Medieval Adventure, Pixabay CC0/royalty-free)
 * - SFX: 100% Web Audio API synthesized (zero external audio files, zero copyright risk)
 */

class CastleAudioEngine {
  constructor() {
    this.ctx = null;
    this.bgm = null;
    this.muted = false;
    this.bgmLoaded = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async startBgm(isNight = false) {
    if (this.muted || typeof window === 'undefined') return;
    try {
      if (!this.bgm) {
        const url = '/audio/bgm/castle_war_medieval.mp3';
        const res = await fetch(url, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) return;
        const audio = new Audio(url);
        audio.loop = true;
        this.bgm = audio;
        this.bgmLoaded = true;
      }
      if (this.bgm) {
        this.bgm.volume = isNight ? 0.16 : 0.25;
        await this.bgm.play().catch(() => {});
      }
    } catch {
      // Ignore autoplay restrictions
    }
  }

  setNightVolume(isNight) {
    if (this.bgm) {
      this.bgm.volume = this.muted ? 0 : isNight ? 0.16 : 0.25;
    }
  }

  setMuted(mute, isNight = false) {
    this.muted = Boolean(mute);
    if (this.bgm) {
      if (this.muted) {
        this.bgm.pause();
      } else {
        this.bgm.volume = isNight ? 0.16 : 0.25;
        this.bgm.play().catch(() => {});
      }
    }
  }

  stopBgm() {
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
    }
  }

  _tone(freq, dur = 0.12, type = 'sine', gainVal = 0.14, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playBowDraw() {
    this._tone(180, 0.10, 'triangle', 0.08, 260);
  }

  playArrowRelease() {
    this._tone(520, 0.14, 'triangle', 0.15, 190);
  }

  playStoneHit() {
    this._tone(140, 0.11, 'square', 0.12, 55);
  }

  playExplosion() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufSize = ctx.sampleRate * 0.28;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playShieldBlock() {
    this._tone(680, 0.16, 'sine', 0.15, 920);
  }

  playArcherDown() {
    this._tone(380, 0.16, 'sawtooth', 0.09, 140);
  }

  playSlotTick() {
    this._tone(660, 0.04, 'triangle', 0.08);
  }

  playSlotWin(tier = 'normal') {
    const notes = tier === 'gold'
      ? [523, 659, 784, 1046]
      : tier === 'silver'
      ? [440, 554, 659]
      : [440, 554];
    notes.forEach((f, idx) => {
      setTimeout(() => this._tone(f, 0.16, 'triangle', 0.15), idx * 75);
    });
  }

  playCrowCaw() {
    this._tone(420, 0.15, 'sawtooth', 0.11, 290);
    setTimeout(() => this._tone(400, 0.15, 'sawtooth', 0.10, 260), 170);
  }

  playVictoryFanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, idx) => {
      setTimeout(() => this._tone(f, 0.24, 'triangle', 0.18), idx * 120);
    });
  }

  playDefeatTone() {
    [392, 349, 311, 261].forEach((f, idx) => {
      setTimeout(() => this._tone(f, 0.22, 'sine', 0.14), idx * 140);
    });
  }
}

export const castleAudio = new CastleAudioEngine();
