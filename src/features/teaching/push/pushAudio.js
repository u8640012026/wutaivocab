// Web Audio synthesized SFX + English sentence TTS for Word Push

class PushAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.lastSlideAt = 0;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  _tone({ freq = 440, endFreq = null, dur = 0.12, type = 'triangle', gain = 0.12, delay = 0 }) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore audio glitch
    }
  }

  playSlide(biome = 'arctic') {
    const now = performance.now();
    if (now - this.lastSlideAt < 180) return;
    this.lastSlideAt = now;
    if (biome === 'arctic') {
      this._tone({ freq: 520, endFreq: 740, dur: 0.08, type: 'sine', gain: 0.04 });
    } else {
      this._tone({ freq: 135, endFreq: 95, dur: 0.09, type: 'triangle', gain: 0.06 });
    }
  }

  playSnap() {
    this._tone({ freq: 520, endFreq: 880, dur: 0.08, type: 'triangle', gain: 0.14 });
    this._tone({ freq: 880, endFreq: 1046, dur: 0.09, type: 'sine', gain: 0.1, delay: 0.05 });
  }

  playEject() {
    this._tone({ freq: 440, endFreq: 210, dur: 0.13, type: 'sawtooth', gain: 0.09 });
  }

  playStampedeWarn() {
    this._tone({ freq: 240, endFreq: 180, dur: 0.18, type: 'sawtooth', gain: 0.1 });
    this._tone({ freq: 240, endFreq: 180, dur: 0.18, type: 'sawtooth', gain: 0.1, delay: 0.24 });
    this._tone({ freq: 160, endFreq: 90, dur: 0.28, type: 'triangle', gain: 0.12, delay: 0.48 });
  }

  playImpact() {
    this._tone({ freq: 120, endFreq: 42, dur: 0.22, type: 'sawtooth', gain: 0.16 });
  }

  playSubmitCharge() {
    this._tone({ freq: 587, endFreq: 784, dur: 0.14, type: 'triangle', gain: 0.1 });
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone({ freq: n, dur: 0.24, type: 'triangle', gain: 0.14, delay: idx * 0.09 });
    });
  }

  playWrongBounce() {
    this._tone({ freq: 260, endFreq: 180, dur: 0.16, type: 'square', gain: 0.08 });
    this._tone({ freq: 200, endFreq: 130, dur: 0.2, type: 'square', gain: 0.08, delay: 0.14 });
  }

  playButton() {
    this._tone({ freq: 660, endFreq: 780, dur: 0.06, type: 'sine', gain: 0.08 });
  }

  speakEnglish(text, rate = 0.92) {
    if (this.muted || typeof window === 'undefined' || !window.speechSynthesis) return;
    const clean = String(text || '').trim();
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'en-US';
      utter.rate = rate;
      const voices = window.speechSynthesis.getVoices?.() || [];
      const enVoice = voices.find((v) => /en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
      if (enVoice) utter.voice = enVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore TTS failure
    }
  }
}

export const pushAudio = new PushAudioEngine();
