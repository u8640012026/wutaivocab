// Real-time MP3 Beat & Bass Energy Engine for Hoop Master
// Prioritizes custom /audio/bgm/hoops_arcade.mp3 (drop-in ready for Suno/Mixkit/Pixabay CC0 tracks),
// falling back cleanly to bundled /audio/beats/beat.mp3 + 128 BPM synth pulse if missing or blocked.

const CLASSIC_TRACK_URL = '/audio/bgm/hoops_arcade_classic.mp3';
const FRENZY_TRACK_URL = '/audio/bgm/hoops_arcade.mp3';
const FALLBACK_TRACK_URL = '/audio/beats/beat.mp3';

export function createHoopsAudioController() {
  let audioEl = null;
  let audioCtx = null;
  let analyser = null;
  let gainNode = null;
  let sourceNode = null;
  let freqData = null;

  let isStarted = false;
  let isDisposed = false;
  let isMuted = false;
  let isSprint = false;
  let resolvedUrl = null;
  const resolvedByVariant = new Map();
  const resolvePromises = new Map();

  let beatIndex = 0;
  let lastBeatTimeMs = 0;
  let smoothedBass = 0;
  let smoothedMid = 0;

  const resolveTrackUrl = async (variant = 'classic') => {
    const key = variant === 'frenzy' ? 'frenzy' : 'classic';
    if (resolvedByVariant.has(key)) {
      resolvedUrl = resolvedByVariant.get(key);
      return resolvedUrl;
    }
    if (!resolvePromises.has(key)) {
      const candidateUrl = key === 'frenzy' ? FRENZY_TRACK_URL : CLASSIC_TRACK_URL;
      resolvePromises.set(
        key,
        (async () => {
          try {
            const res = await fetch(candidateUrl, { method: 'HEAD' });
            const ct = String(res.headers.get('content-type') || '').toLowerCase();
            // Guard against Cloudflare Pages SPA returning 200 text/html for missing files
            if (res.ok && (ct.startsWith('audio/') || ct.includes('octet-stream'))) {
              resolvedByVariant.set(key, candidateUrl);
              resolvedUrl = candidateUrl;
              return candidateUrl;
            }
          } catch {}
          resolvedByVariant.set(key, FALLBACK_TRACK_URL);
          resolvedUrl = FALLBACK_TRACK_URL;
          return FALLBACK_TRACK_URL;
        })()
      );
    }
    return resolvePromises.get(key);
  };

  const ensureNodes = (url) => {
    if (typeof window === 'undefined' || isDisposed) return;
    if (!audioEl) {
      audioEl = new Audio(url);
      audioEl.loop = true;
      audioEl.preload = 'auto';
      audioEl.crossOrigin = 'anonymous';
      audioEl.volume = 0.40;
      audioEl.addEventListener('error', () => {
        if (resolvedUrl !== FALLBACK_TRACK_URL && audioEl) {
          resolvedUrl = FALLBACK_TRACK_URL;
          audioEl.src = FALLBACK_TRACK_URL;
          if (isStarted && !isMuted) {
            audioEl.play().catch(() => {});
          }
        }
      });
    } else if (audioEl.src && !audioEl.src.endsWith(url)) {
      audioEl.src = url;
    }

    if (!audioCtx && typeof (window.AudioContext || window.webkitAudioContext) === 'function') {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.68;
        freqData = new Uint8Array(analyser.frequencyBinCount);

        gainNode = audioCtx.createGain();
        gainNode.gain.value = isMuted ? 0 : 0.40;

        sourceNode = audioCtx.createMediaElementSource(audioEl);
        sourceNode.connect(gainNode);
        gainNode.connect(analyser);
        analyser.connect(audioCtx.destination);
      } catch {
        // Safe fallback: HTMLAudio still plays even if Web Audio routing is restricted
        analyser = null;
        freqData = null;
      }
    }
  };

  const syncVolume = (speaking = false) => {
    const targetVol = isMuted ? 0 : speaking ? 0.14 : 0.40;
    if (gainNode && audioCtx) {
      try {
        gainNode.gain.setTargetAtTime(targetVol, audioCtx.currentTime, 0.06);
      } catch {}
    }
    if (audioEl) {
      try {
        audioEl.volume = gainNode ? 1 : targetVol;
      } catch {}
    }
  };

  const start = async (muted = false, variant = 'classic') => {
    isMuted = Boolean(muted);
    isStarted = true;
    if (isDisposed) return;
    try {
      const url = await resolveTrackUrl(variant);
      if (isDisposed || !isStarted) return;
      ensureNodes(url);
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (audioEl) {
        audioEl.currentTime = 0;
        audioEl.playbackRate = isSprint ? 1.08 : 1.0;
        syncVolume(false);
        if (!isMuted) {
          audioEl.play().catch(() => {});
        }
      }
    } catch {}
  };

  const stop = () => {
    isStarted = false;
    isSprint = false;
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
        audioEl.playbackRate = 1.0;
      } catch {}
    }
  };

  const setSprintRate = (final15 = false) => {
    isSprint = Boolean(final15);
    if (audioEl) {
      try {
        audioEl.playbackRate = isSprint ? 1.08 : 1.0;
      } catch {}
    }
  };

  const updateDucking = (muted = false) => {
    isMuted = Boolean(muted);
    const speaking =
      typeof window !== 'undefined' &&
      Boolean(window.speechSynthesis && window.speechSynthesis.speaking);
    if (audioEl && isStarted) {
      if (isMuted && !audioEl.paused) {
        try { audioEl.pause(); } catch {}
      } else if (!isMuted && audioEl.paused) {
        audioEl.play().catch(() => {});
      }
    }
    syncVolume(speaking);
  };

  const getPulse = (nowMs = performance.now()) => {
    let rawBass = 0;
    let rawMid = 0;
    let hasLiveSignal = false;

    if (analyser && freqData && isStarted && !isMuted && audioEl && !audioEl.paused) {
      try {
        analyser.getByteFrequencyData(freqData);
        // Low-frequency kick/bass bins (0..5)
        let bassSum = 0;
        for (let i = 0; i < 6; i += 1) bassSum += freqData[i];
        rawBass = bassSum / (6 * 255);

        let midSum = 0;
        for (let i = 6; i < 22; i += 1) midSum += freqData[i];
        rawMid = midSum / (16 * 255);

        if (rawBass > 0.02 || rawMid > 0.02) {
          hasLiveSignal = true;
        }
      } catch {}
    }

    const bpm = isSprint ? 138 : 128;
    const beatMs = 60000 / bpm;

    if (hasLiveSignal) {
      smoothedBass = smoothedBass * 0.65 + rawBass * 0.35;
      smoothedMid = smoothedMid * 0.70 + rawMid * 0.30;
      if (rawBass > 0.56 && nowMs - lastBeatTimeMs > beatMs * 0.65) {
        beatIndex += 1;
        lastBeatTimeMs = nowMs;
      }
    } else {
      // Mathematical 128/138 BPM fallback pulse so marquee lights stay alive even when muted or in CI
      const phase = ((nowMs % beatMs) / beatMs) * Math.PI * 2;
      const synthetic = Math.pow(Math.max(0, Math.cos(phase)), 3);
      smoothedBass = isStarted ? 0.25 + synthetic * 0.68 : 0.18 + synthetic * 0.35;
      smoothedMid = isStarted ? 0.2 + Math.abs(Math.sin(phase * 0.5)) * 0.45 : 0.18;
      if (nowMs - lastBeatTimeMs >= beatMs) {
        beatIndex += 1;
        lastBeatTimeMs = nowMs;
      }
    }

    return {
      bassEnergy: Math.min(1, Math.max(0, smoothedBass)),
      midEnergy: Math.min(1, Math.max(0, smoothedMid)),
      beatIndex,
    };
  };

  const dispose = () => {
    isDisposed = true;
    stop();
    if (sourceNode) {
      try { sourceNode.disconnect(); } catch {}
    }
    if (gainNode) {
      try { gainNode.disconnect(); } catch {}
    }
    if (analyser) {
      try { analyser.disconnect(); } catch {}
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      try { audioCtx.close(); } catch {}
    }
    audioEl = null;
    audioCtx = null;
    analyser = null;
    gainNode = null;
    sourceNode = null;
  };

  return {
    start,
    stop,
    setSprintRate,
    updateDucking,
    getPulse,
    dispose,
  };
}
