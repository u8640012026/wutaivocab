import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Shuffle,
  Sparkles,
  ArrowLeft,
  SlidersHorizontal,
  Eye,
  Music,
  Check,
  ChevronDown,
  ChevronUp,
  Upload,
  Drum,
  Headphones,
  CircleCheck,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { speakEnglish, stopSpeech } from '../../services/audio';
import {
  CURRICULUM_BOOKS,
  CURRICULUM_UNITS,
  getCurriculumUnitVocab,
} from './data/curriculumUnits';
import {
  BEAT_AUDIO_SRC,
  LOCAL_ORIGINAL_BEAT_SRC,
  BEAT_TIMING,
  ORIGINAL_BEAT_TIMING,
  generateFourRoundSchedule,
  resolveWordVisual,
} from './data/sayOnBeatVocabVisuals';

const SPEED_OPTIONS = [
  { label: '0.85x', value: 0.85 },
  { label: '1.0x', value: 1.0 },
  { label: '1.15x', value: 1.15 },
  { label: '1.3x', value: 1.3 },
];

const LOCAL_AUDIO_DB_NAME = 'wutai_beat_audio_cache_v1';
const LOCAL_AUDIO_STORE = 'audio_files';
const LOCAL_AUDIO_KEY = 'local_original_mp3';
const LOCAL_AUDIO_PREF_KEY = 'wutai_say_on_beat_use_local_v1';

function openLocalAudioDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(LOCAL_AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOCAL_AUDIO_STORE)) {
        db.createObjectStore(LOCAL_AUDIO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function saveCachedLocalAudio(name, arrayBuffer) {
  const db = await openLocalAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOCAL_AUDIO_STORE, 'readwrite');
    tx.objectStore(LOCAL_AUDIO_STORE).put(
      { name, buffer: arrayBuffer.slice(0), savedAt: Date.now() },
      LOCAL_AUDIO_KEY
    );
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to cache audio'));
    };
  });
}

async function loadCachedLocalAudio() {
  const db = await openLocalAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOCAL_AUDIO_STORE, 'readonly');
    const req = tx.objectStore(LOCAL_AUDIO_STORE).get(LOCAL_AUDIO_KEY);
    req.onsuccess = () => {
      db.close();
      resolve(req.result || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to read cached audio'));
    };
  });
}

/**
 * 結束時播放清脆水鈸 (Crash/Splash Cymbal) 音效
 */
function playSplashCymbal(ctx, isMuted) {
  if (!ctx || isMuted) return;
  try {
    const now = ctx.currentTime;
    const duration = 1.8;
    const bufSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.50));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(7200, now);
    bp.Q.setValueAtTime(0.65, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.75, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // 疊加金屬泛音增加水鈸亮澤感與延音
    [1180, 1740, 2610, 3890].forEach((freq) => {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      og.gain.setValueAtTime(0.05, now);
      og.gain.exponentialRampToValueAtTime(0.0005, now + 1.05);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.07);
    });
  } catch {
    // ignore audio synth error
  }
}

export function SayTheWordOnBeatGame({
  selectedBook: propBook,
  selectedUnit: propUnit,
  unitVocab: propUnitVocab,
  lang: propLang,
  embedded = false,
  onBack,
}) {
  const { lang: ctxLang } = useI18n();
  const uiLang = (propLang || ctxLang) === 'en' ? 'en' : 'zh';

  // 若為獨立全螢幕模式 (?view=say-on-beat)，提供冊別與單元切換；嵌入教具箱時自動同步外部冊課
  const [localBook, setLocalBook] = useState(() => String(propBook || '3'));
  const [localUnit, setLocalUnit] = useState(() => String(propUnit || '2'));

  useEffect(() => {
    if (propBook !== undefined && propBook !== null) {
      setLocalBook(String(propBook));
    }
  }, [propBook]);

  useEffect(() => {
    if (propUnit !== undefined && propUnit !== null) {
      setLocalUnit(String(propUnit));
    }
  }, [propUnit]);

  const activeBook = embedded && propBook ? String(propBook) : localBook;
  const activeUnit = embedded && propUnit ? String(propUnit) : localUnit;

  const bookUnits = useMemo(
    () => CURRICULUM_UNITS.filter((u) => String(u.book) === String(activeBook)),
    [activeBook]
  );

  // 取得當前單元單字與同冊備援字庫
  const unitWords = useMemo(() => {
    if (embedded && Array.isArray(propUnitVocab) && propUnitVocab.length > 0) {
      return propUnitVocab;
    }
    return getCurriculumUnitVocab(activeBook, activeUnit);
  }, [embedded, propUnitVocab, activeBook, activeUnit]);

  const bookFallbackWords = useMemo(() => {
    const all = [];
    const seen = new Set();
    bookUnits.forEach((u) => {
      const list = getCurriculumUnitVocab(activeBook, u.unit);
      list.forEach((w) => {
        const key = String(w.en || '').toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          all.push(w);
        }
      });
    });
    return all;
  }, [bookUnits, activeBook]);

  // 老師勾選的單字（切換單元時自動全選該單元單字）
  const [selectedKeys, setSelectedKeys] = useState([]);
  useEffect(() => {
    setSelectedKeys(unitWords.map((w) => String(w.en || '').toLowerCase()));
  }, [unitWords]);

  const selectedWords = useMemo(() => {
    const keySet = new Set(selectedKeys);
    return unitWords.filter((w) => keySet.has(String(w.en || '').toLowerCase()));
  }, [unitWords, selectedKeys]);

  // 顯示模式 & 播放控制
  const [displayMode, setDisplayMode] = useState('image-only'); // 'image-only' | 'image-en' | 'image-en-zh'
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [skipSilence, setSkipSilence] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [showWordPicker, setShowWordPicker] = useState(false);
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [isReadingPreview, setIsReadingPreview] = useState(false);
  const [useLocalOriginal, setUseLocalOriginal] = useState(() => {
    try {
      return localStorage.getItem(LOCAL_AUDIO_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [customAudioName, setCustomAudioName] = useState('');
  const [beatShiftSec, setBeatShiftSec] = useState(0);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_AUDIO_PREF_KEY, useLocalOriginal ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }, [useLocalOriginal]);

  const activeTiming = useLocalOriginal ? ORIGINAL_BEAT_TIMING : BEAT_TIMING;

  // 4 輪隨機排列狀態
  const [schedule, setSchedule] = useState([]);
  const rebuildSchedule = useCallback(() => {
    setSchedule(generateFourRoundSchedule(selectedWords, bookFallbackWords));
  }, [selectedWords, bookFallbackWords]);

  useEffect(() => {
    rebuildSchedule();
  }, [rebuildSchedule]);

  // 音訊與節拍引擎狀態
  const [audioReady, setAudioReady] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [playState, setPlayState] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'finished'
  const [beatState, setBeatState] = useState({
    phase: 'idle', // 'idle' | 'leadin' | 'intro' | 'reveal' | 'say' | 'finished'
    introBeat: 0,
    roundIdx: 0,
    beatInPhase: 0,
    revealCount: 0,
    activeCell: -1,
  });

  const audioCtxRef = useRef(null);
  const audioBufferRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const gainNodeRef = useRef(null);
  const rafRef = useRef(null);
  const startCtxTimeRef = useRef(0);
  const offsetAtStartRef = useRef(0);
  const pausedAtSecRef = useRef(0);
  const rateRef = useRef(playbackRate);
  const playStateRef = useRef(playState);
  const isMutedRef = useRef(isMuted);
  const cymbalTriggeredRef = useRef(false);

  useEffect(() => {
    rateRef.current = playbackRate;
    if (sourceNodeRef.current) {
      sourceNodeRef.current.playbackRate.value = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    playStateRef.current = playState;
  }, [playState]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setValueAtTime(isMuted ? 0 : 1, audioCtxRef.current.currentTime);
    }
  }, [isMuted]);

  const stopAudioSource = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore already stopped
      }
      sourceNodeRef.current = null;
    }
  }, []);

  // 預載解碼預設 beat.mp3 或本機原音樂
  const decodeArrayBufferToEngine = useCallback(async (arrBuf) => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new Ctx();
    }
    const decoded = await audioCtxRef.current.decodeAudioData(arrBuf);
    audioBufferRef.current = decoded;
    setAudioReady(true);
    setAudioError('');
  }, []);

  useEffect(() => {
    let cancelled = false;
    setAudioReady(false);
    setAudioError('');
    (async () => {
      try {
        if (useLocalOriginal) {
          // 1. 優先讀取瀏覽器 IndexedDB 記憶的自選本機音檔（免重傳、跨重整保留）
          try {
            const cached = await loadCachedLocalAudio();
            if (cached?.buffer && !cancelled) {
              await decodeArrayBufferToEngine(cached.buffer.slice(0));
              if (!cancelled) setCustomAudioName(cached.name || '已記憶本機音檔');
              return;
            }
          } catch {
            // IndexedDB 無法讀取時自動 fallback 到同資料夾音檔
          }
        }
        const targetUrl = useLocalOriginal ? encodeURI(LOCAL_ORIGINAL_BEAT_SRC) : BEAT_AUDIO_SRC;
        const res = await fetch(targetUrl);
        const ctype = res.headers.get('content-type') || '';
        if (!res.ok || ctype.includes('text/html')) {
          throw new Error(
            useLocalOriginal
              ? uiLang === 'zh'
                ? '找不到同資料夾原音樂，請點「選取本機音檔」載入（載入後會自動記住）'
                : 'Local original MP3 not found; click Pick Local MP3 (auto-remembered)'
              : `HTTP ${res.status}`
          );
        }
        const arrBuf = await res.arrayBuffer();
        if (!cancelled) {
          await decodeArrayBufferToEngine(arrBuf);
          if (useLocalOriginal) setCustomAudioName('本機資料夾原音樂');
        }
      } catch (err) {
        if (!cancelled) {
          setAudioReady(false);
          setAudioError(err?.message || 'Audio load failed');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [useLocalOriginal, decodeArrayBufferToEngine, uiLang]);

  useEffect(() => {
    return () => {
      stopAudioSource();
      stopSpeech();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopAudioSource]);

  const handleLocalFileChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = '';
      try {
        stopAudioSource();
        setPlayState('idle');
        const arrBuf = await file.arrayBuffer();
        const copyForCache = arrBuf.slice(0);
        await decodeArrayBufferToEngine(arrBuf);
        try {
          await saveCachedLocalAudio(file.name, copyForCache);
        } catch {
          // ignore IndexedDB failure
        }
        setUseLocalOriginal(true);
        setCustomAudioName(file.name);
      } catch (err) {
        setAudioError(err?.message || 'Failed to decode local audio');
      }
    },
    [decodeArrayBufferToEngine, stopAudioSource]
  );

  const computeBeatFromTrackSec = useCallback(
    (trackSec) => {
      const firstBeat = activeTiming.firstBeatSec + (useLocalOriginal ? beatShiftSec : 0);
      const floatBeat = (trackSec - firstBeat) / activeTiming.beatIntervalSec;
      if (floatBeat < 0) {
        return {
          phase: 'leadin',
          introBeat: 0,
          roundIdx: 0,
          beatInPhase: 0,
          revealCount: 0,
          activeCell: -1,
        };
      }
      if (floatBeat < activeTiming.introBeats) {
        return {
          phase: 'intro',
          introBeat: Math.floor(floatBeat),
          roundIdx: 0,
          beatInPhase: Math.floor(floatBeat),
          revealCount: 0,
          activeCell: -1,
        };
      }
      const gameBeat = Math.floor(floatBeat) - activeTiming.introBeats;
      if (gameBeat >= 64) {
        return {
          phase: 'finished',
          introBeat: 7,
          roundIdx: 3,
          beatInPhase: 7,
          revealCount: 8,
          activeCell: -1,
        };
      }
      const roundIdx = Math.floor(gameBeat / 16);
      const beatInRound = gameBeat % 16;
      if (beatInRound < 8) {
        return {
          phase: 'reveal',
          introBeat: 7,
          roundIdx,
          beatInPhase: beatInRound,
          revealCount: beatInRound + 1,
          activeCell: -1,
        };
      }
      const sayIdx = beatInRound - 8;
      return {
        phase: 'say',
        introBeat: 7,
        roundIdx,
        beatInPhase: sayIdx,
        revealCount: 8,
        activeCell: sayIdx,
      };
    },
    [activeTiming, beatShiftSec, useLocalOriginal]
  );

  const startLoopFromOffset = useCallback(
    async (offsetSec) => {
      if (!audioBufferRef.current) return;
      stopSpeech();
      setIsReadingPreview(false);
      stopAudioSource();

      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      if (!gainNodeRef.current) {
        gainNodeRef.current = ctx.createGain();
        gainNodeRef.current.connect(ctx.destination);
      }
      gainNodeRef.current.gain.setValueAtTime(isMutedRef.current ? 0 : 1, ctx.currentTime);

      const source = ctx.createBufferSource();
      source.buffer = audioBufferRef.current;
      source.playbackRate.value = rateRef.current;
      source.connect(gainNodeRef.current);

      const safeOffset = Math.max(0, Math.min(offsetSec, audioBufferRef.current.duration - 0.05));
      startCtxTimeRef.current = ctx.currentTime;
      offsetAtStartRef.current = safeOffset;
      sourceNodeRef.current = source;
      cymbalTriggeredRef.current = false;

      source.onended = () => {
        if (playStateRef.current === 'playing') {
          setPlayState('finished');
          setBeatState((prev) => ({ ...prev, phase: 'finished', activeCell: -1 }));
        }
      };

      source.start(0, safeOffset);
      setPlayState('playing');

      const tick = () => {
        if (playStateRef.current !== 'playing' || !audioCtxRef.current) return;
        const elapsed = (audioCtxRef.current.currentTime - startCtxTimeRef.current) * rateRef.current;
        const trackSec = offsetAtStartRef.current + elapsed;
        const nextBeat = computeBeatFromTrackSec(trackSec);
        setBeatState(nextBeat);

        // 第 4 輪第 8 拍（roundIdx === 3, phase === 'say', activeCell === 7）瞬間疊上水鈸並漸弱原音，蓋掉第 5 輪前聲
        if (
          !cymbalTriggeredRef.current &&
          nextBeat.roundIdx === 3 &&
          nextBeat.phase === 'say' &&
          nextBeat.activeCell === 7
        ) {
          cymbalTriggeredRef.current = true;
          playSplashCymbal(audioCtxRef.current, isMutedRef.current);
          if (gainNodeRef.current) {
            const now = audioCtxRef.current.currentTime;
            gainNodeRef.current.gain.setValueAtTime(isMutedRef.current ? 0 : 1, now);
            gainNodeRef.current.gain.linearRampToValueAtTime(0.001, now + 0.32);
          }
        }

        if (nextBeat.phase === 'finished') {
          if (!cymbalTriggeredRef.current) {
            cymbalTriggeredRef.current = true;
            playSplashCymbal(audioCtxRef.current, isMutedRef.current);
          }
          stopAudioSource();
          setPlayState('finished');
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [computeBeatFromTrackSec, stopAudioSource]
  );

  const handlePlayOrResume = useCallback(() => {
    if (!audioReady || schedule.length === 0) return;
    if (playState === 'paused') {
      startLoopFromOffset(pausedAtSecRef.current);
      return;
    }
    if (playState === 'finished') {
      rebuildSchedule();
    }
    const startOffset = skipSilence ? activeTiming.skipSilenceOffsetSec : 0;
    pausedAtSecRef.current = startOffset;
    startLoopFromOffset(startOffset);
  }, [audioReady, schedule.length, playState, skipSilence, activeTiming.skipSilenceOffsetSec, startLoopFromOffset, rebuildSchedule]);

  const handlePause = useCallback(() => {
    if (playState !== 'playing' || !audioCtxRef.current) return;
    const elapsed = (audioCtxRef.current.currentTime - startCtxTimeRef.current) * rateRef.current;
    pausedAtSecRef.current = offsetAtStartRef.current + elapsed;
    stopAudioSource();
    setPlayState('paused');
  }, [playState, stopAudioSource]);

  const handleReset = useCallback(
    (reshuffle = true) => {
      stopAudioSource();
      stopSpeech();
      setIsReadingPreview(false);
      pausedAtSecRef.current = 0;
      setPlayState('idle');
      setBeatState({
        phase: 'idle',
        introBeat: 0,
        roundIdx: 0,
        beatInPhase: 0,
        revealCount: 0,
        activeCell: -1,
      });
      if (reshuffle) {
        rebuildSchedule();
      }
    },
    [stopAudioSource, rebuildSchedule]
  );

  // 切換冊別／單元時停止當前播放並重置
  useEffect(() => {
    handleReset(false);
  }, [activeBook, activeUnit, handleReset]);

  // 空白鍵暫停/繼續、R 重來、M 靜音
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (playStateRef.current === 'playing') {
          handlePause();
        } else {
          handlePlayOrResume();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset(true);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePause, handlePlayOrResume, handleReset]);

  // 帶讀暖身：依序朗讀所選單字
  const handleWarmupTTS = useCallback(() => {
    if (isReadingPreview) {
      stopSpeech();
      setIsReadingPreview(false);
      return;
    }
    const list = selectedWords.length > 0 ? selectedWords : unitWords;
    if (list.length === 0) return;
    setIsReadingPreview(true);
    let idx = 0;
    const speakNext = () => {
      if (idx >= list.length) {
        setIsReadingPreview(false);
        return;
      }
      const w = list[idx];
      idx += 1;
      speakEnglish(w.en, {
        rate: 0.85,
        onEnd: () => {
          setTimeout(speakNext, 260);
        },
      });
    };
    speakNext();
  }, [isReadingPreview, selectedWords, unitWords]);

  const toggleWordSelection = (en) => {
    const key = String(en || '').toLowerCase();
    setSelectedKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev; // 至少保留 1 個字
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const currentRoundData = useMemo(
    () => schedule[beatState.roundIdx] || schedule[0] || { round: 1, patternLabel: '', cards: [] },
    [schedule, beatState.roundIdx]
  );
  const previewCards = useMemo(() => {
    if (currentRoundData.cards.length > 0) return currentRoundData.cards;
    return Array.from({ length: 8 }, (_, i) => {
      const w = selectedWords[i % Math.max(1, selectedWords.length)] || { en: 'apple', zh: '蘋果' };
      return { ...w, visual: resolveWordVisual(w), gridIdx: i };
    });
  }, [currentRoundData, selectedWords]);

  const currentUnitMeta = useMemo(
    () => CURRICULUM_UNITS.find((u) => String(u.book) === String(activeBook) && String(u.unit) === String(activeUnit)),
    [activeBook, activeUnit]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/60 text-slate-900 dark:text-slate-100 overflow-y-auto">
      {/* 頂部控制列 */}
      <div className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!embedded && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              title={uiLang === 'zh' ? '返回' : 'Back'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-2 min-w-0">
            <Drum aria-hidden="true" className="size-5 shrink-0 text-violet-700 dark:text-violet-300 sm:size-6" strokeWidth={1.65} />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black tracking-tight truncate">
                {uiLang === 'zh' ? '節拍唸單字' : 'Say the Word on Beat'}
              </h1>
              <p className="hidden sm:block text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                {uiLang === 'zh'
                  ? currentUnitMeta?.titleZh || `第 ${activeBook} 冊 · Unit ${activeUnit}`
                  : `Book ${activeBook} · Unit ${activeUnit}`}
              </p>
            </div>
          </div>
        </div>

        {/* 獨立模式時的冊別與單元選單 */}
        {!embedded && (
          <div className="flex items-center gap-1.5">
            <select
              value={activeBook}
              onChange={(e) => {
                const nextBook = e.target.value;
                setLocalBook(nextBook);
                const firstU = CURRICULUM_UNITS.find((u) => String(u.book) === nextBook);
                if (firstU) setLocalUnit(String(firstU.unit));
              }}
              aria-label={uiLang === 'zh' ? '選擇冊別' : 'Select Book'}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {CURRICULUM_BOOKS.map((b) => (
                <option key={b.book} value={b.book}>
                  {uiLang === 'zh' ? b.labelZh : `Book ${b.book}`}
                </option>
              ))}
            </select>

            <select
              value={activeUnit}
              onChange={(e) => setLocalUnit(e.target.value)}
              aria-label={uiLang === 'zh' ? '選擇單元' : 'Select Unit'}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 max-w-[160px] cursor-pointer"
            >
              {bookUnits.map((u) => (
                <option key={u.id} value={u.unit}>
                  {u.titleZh}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 顯示模式 & 速度 & 選字鈕 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
            {[
              { id: 'image-only', zh: '純看圖', en: 'Pic' },
              { id: 'image-en', zh: '圖+英', en: 'Pic+En' },
              { id: 'image-en-zh', zh: '全顯', en: 'All' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDisplayMode(m.id)}
                className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                  displayMode === m.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {uiLang === 'zh' ? m.zh : m.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={showAudioSettings}
            onClick={() => {
              setShowAudioSettings((open) => !open);
              setShowWordPicker(false);
            }}
            className={`flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
              showAudioSettings
                ? 'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Music aria-hidden="true" className="size-4" strokeWidth={1.65} />
            <span>{uiLang === 'zh' ? (useLocalOriginal ? '本機音樂' : '音樂') : (useLocalOriginal ? 'Local music' : 'Music')}</span>
            <ChevronDown aria-hidden="true" className={`size-3 transition-transform ${showAudioSettings ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            aria-expanded={showWordPicker}
            onClick={() => {
              setShowWordPicker((v) => !v);
              setShowAudioSettings(false);
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
              showWordPicker
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {uiLang === 'zh' ? `選字 (${selectedWords.length})` : `Words (${selectedWords.length})`}
            </span>
            {showWordPicker ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMuted((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title={uiLang === 'zh' ? '靜音 (M)' : 'Mute (M)'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {showAudioSettings && (
        <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                {uiLang === 'zh' ? '速度:' : 'Speed:'}
              </span>
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp.value}
                  type="button"
                  onClick={() => setPlaybackRate(sp.value)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    playbackRate === sp.value
                      ? 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sp.label}
                </button>
              ))}

              <label className="ml-2 inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipSilence}
                  onChange={(e) => setSkipSilence(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span>{uiLang === 'zh' ? '跳過前奏空白' : 'Skip Intro Silence'}</span>
              </label>

              <label className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useLocalOriginal}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    stopAudioSource();
                    setPlayState('idle');
                    setUseLocalOriginal(checked);
                  }}
                  className="rounded accent-amber-500"
                />
                <span>{uiLang === 'zh' ? '使用本機音樂' : 'Use local music'}</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleLocalFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200 dark:hover:bg-violet-900"
                title={uiLang === 'zh' ? '從電腦選取本地 MP3 音檔（不上傳伺服器）' : 'Pick local MP3 file (in-browser only)'}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uiLang === 'zh' ? '選取本機音檔' : 'Pick Local MP3'}</span>
              </button>

              {useLocalOriginal && customAudioName && (
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 truncate max-w-[180px]" title={customAudioName}>
                  {customAudioName}
                </span>
              )}

              {useLocalOriginal && (
                <div className="inline-flex items-center gap-1 ml-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span>{uiLang === 'zh' ? '對拍微調:' : 'Offset:'}</span>
                  <button
                    type="button"
                    onClick={() => setBeatShiftSec((v) => +(v - 0.1).toFixed(2))}
                    className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    -0.1s
                  </button>
                  <span className="font-mono w-10 text-center">{beatShiftSec >= 0 ? `+${beatShiftSec}` : beatShiftSec}s</span>
                  <button
                    type="button"
                    onClick={() => setBeatShiftSec((v) => +(v + 0.1).toFixed(2))}
                    className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    +0.1s
                  </button>
                </div>
              )}
            </div>
        </div>
      )}
      {showWordPicker && (
        <div className="shrink-0 px-3 sm:px-6 py-3 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedKeys(unitWords.map((w) => String(w.en || '').toLowerCase()))}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {uiLang === 'zh' ? '全選' : 'All'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedKeys(unitWords.slice(0, 4).map((w) => String(w.en || '').toLowerCase()))}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {uiLang === 'zh' ? '精選前4字' : 'Top 4'}
              </button>
              <button
                type="button"
                onClick={handleWarmupTTS}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  isReadingPreview
                    ? 'bg-rose-500 text-white'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isReadingPreview ? (uiLang === 'zh' ? '停止帶讀' : 'Stop TTS') : (uiLang === 'zh' ? '語音帶讀暖身' : 'TTS Warmup')}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {unitWords.map((w) => {
              const key = String(w.en || '').toLowerCase();
              const active = selectedKeys.includes(key);
              const vis = resolveWordVisual(w);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleWordSelection(w.en)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 opacity-70'
                  }`}
                >
                  {vis.image && <img src={vis.image} alt="" className="size-5 object-contain mix-blend-multiply dark:mix-blend-screen dark:invert" />}
                  <span>{w.en}</span>
                  <span className="text-[10px] opacity-80">{w.zh}</span>
                  {active && <Check className="w-3 h-3" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 主舞台 */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-between p-3 sm:p-5 max-w-6xl w-full mx-auto gap-3">
        {/* 狀態與 8 拍進度列 */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-indigo-600 text-white">
              {beatState.phase === 'idle' || beatState.phase === 'leadin' || beatState.phase === 'intro'
                ? uiLang === 'zh'
                  ? '準備階段'
                  : 'GET READY'
                : beatState.phase === 'finished'
                  ? uiLang === 'zh'
                    ? '挑戰完成'
                    : 'FINISHED'
                  : `ROUND ${currentRoundData.round} / 4`}
            </span>

            {beatState.phase === 'reveal' && (
              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-sky-500/15 text-sky-700 dark:text-sky-300 animate-pulse">
                {uiLang === 'zh' ? '看圖記位置' : 'Watch and remember'}
              </span>
            )}
            {beatState.phase === 'say' && (
              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-amber-500/20 text-amber-700 dark:text-amber-300 animate-pulse">
                {uiLang === 'zh' ? '跟著節拍唸' : 'Say it on beat'}
              </span>
            )}
            {currentRoundData.patternLabel && (
              <span className="hidden md:inline-block text-[11px] font-mono font-bold text-slate-400 dark:text-slate-500">
                [{currentRoundData.patternLabel}]
              </span>
            )}
          </div>

          {/* 8 拍節奏視覺指示燈 */}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 8 }, (_, idx) => {
              const isLit =
                (beatState.phase === 'intro' && beatState.introBeat === idx) ||
                ((beatState.phase === 'reveal' || beatState.phase === 'say') && beatState.beatInPhase === idx);
              const isPassed =
                (beatState.phase === 'intro' && idx < beatState.introBeat) ||
                ((beatState.phase === 'reveal' || beatState.phase === 'say') && idx < beatState.beatInPhase);
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full transition-all duration-75 flex items-center justify-center text-[9px] font-black ${
                    isLit
                      ? beatState.phase === 'say'
                        ? 'bg-amber-400 text-slate-950 scale-125 shadow-md shadow-amber-400/50'
                        : 'bg-sky-500 text-white scale-125 shadow-md shadow-sky-500/50'
                      : isPassed
                        ? 'bg-indigo-500/40 dark:bg-indigo-400/40 text-transparent'
                        : 'bg-slate-200 dark:bg-slate-700 text-transparent'
                  }`}
                >
                  {idx + 1}
                </div>
              );
            })}
          </div>
        </div>

        {/* 中央 4x2 圖卡舞台 或 前奏大字動畫 */}
        <div className="relative flex-1 w-full min-h-[280px] flex items-center justify-center">
          {(beatState.phase === 'leadin' || beatState.phase === 'intro') && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl bg-slate-900/90 dark:bg-slate-950/92 backdrop-blur-md text-white p-6 text-center shadow-2xl border border-indigo-500/30">
              <div className="text-5xl sm:text-7xl mb-4 animate-bounce">
                {beatState.phase === 'leadin'
                  ? <Headphones aria-hidden="true" className="mx-auto size-14 text-indigo-500 dark:text-indigo-300" strokeWidth={1.5} />
                  : <Drum aria-hidden="true" className="mx-auto size-14 text-violet-500 dark:text-violet-300" strokeWidth={1.5} />}
              </div>
              <h2 className="text-3xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 bg-clip-text text-transparent">
                {beatState.phase === 'leadin'
                  ? uiLang === 'zh'
                    ? 'Get Ready...'
                    : 'Get Ready...'
                  : beatState.introBeat < 4
                    ? 'Are you ready?'
                    : "Let's go!"}
              </h2>
              <p className="mt-3 text-base sm:text-xl font-bold text-slate-300">
                {beatState.phase === 'intro'
                  ? `${uiLang === 'zh' ? '跟著鼓點暖身' : 'Feel the beat'} · ${beatState.introBeat + 1} / 8`
                  : uiLang === 'zh'
                    ? '前奏倒數中...'
                    : 'Starting...'}
              </p>
            </div>
          )}

          {beatState.phase === 'finished' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-6 text-center shadow-2xl border border-emerald-500/40">
              <CircleCheck aria-hidden="true" className="mx-auto mb-3 size-12 text-teal-700 dark:text-teal-300" strokeWidth={1.5} />
              <h2 className="text-2xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">
                {uiLang === 'zh' ? '4 輪挑戰全部完成！' : 'All 4 Rounds Complete!'}
              </h2>
              <p className="mt-2 text-sm sm:text-base font-bold text-slate-600 dark:text-slate-300">
                {uiLang === 'zh'
                  ? '要換一組新的隨機節奏排列再來一次嗎？'
                  : 'Ready to shuffle a fresh pattern and play again?'}
              </p>
              <button
                type="button"
                onClick={() => {
                  rebuildSchedule();
                  const startOffset = skipSilence ? activeTiming.skipSilenceOffsetSec : 0;
                  startLoopFromOffset(startOffset);
                }}
                className="mt-5 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-base shadow-lg flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <Shuffle className="w-5 h-5" />
                <span>{uiLang === 'zh' ? '換新排列再來一次' : 'Shuffle & Play Again'}</span>
              </button>
            </div>
          )}

          {/* 4x2 圖卡格子 */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            {previewCards.map((card, idx) => {
              const isIdlePreview = beatState.phase === 'idle';
              const isRevealed = isIdlePreview || idx < beatState.revealCount;
              const isActive = beatState.phase === 'say' && beatState.activeCell === idx;
              const isJustPopped = beatState.phase === 'reveal' && beatState.revealCount === idx + 1;
              const vis = card.visual || resolveWordVisual(card);

              return (
                <div
                  key={`${currentRoundData.round}-${idx}`}
                  onClick={() => speakEnglish(card.en, { rate: 0.9 })}
                  className={`relative rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col items-center justify-center min-h-[120px] sm:min-h-[168px] border-2 transition-all duration-100 select-none cursor-pointer ${
                    !isRevealed
                      ? 'bg-slate-200/50 dark:bg-slate-800/40 border-dashed border-slate-300 dark:border-slate-700 opacity-30 scale-95'
                      : isActive
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 ring-4 ring-amber-400/50 shadow-2xl shadow-amber-500/25 scale-[1.06] z-10'
                        : isJustPopped
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 ring-2 ring-sky-400/40 shadow-lg scale-[1.03]'
                          : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-500'
                  }`}
                >
                  {/* 格號角標 */}
                  <span
                    className={`absolute top-2 left-2.5 w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${
                      isActive
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </span>

                  {isRevealed ? (
                    <>
                      {vis.image ? (
                        <img
                          src={vis.image}
                          alt={vis.fallbackZh}
                          className="mb-1.5 size-14 object-contain mix-blend-multiply dark:mix-blend-screen dark:invert sm:size-24"
                        />
                      ) : (
                        <div className={`text-indigo-700 dark:text-indigo-300 text-center leading-tight px-1 ${vis.numeral ? 'text-4xl font-bold tabular-nums sm:text-6xl' : 'text-2xl font-black sm:text-3xl'}`}>
                          {vis.numeral || vis.fallbackZh}
                        </div>
                      )}

                      {displayMode !== 'image-only' && (
                        <div className="mt-1 text-base sm:text-2xl font-black tracking-tight text-slate-800 dark:text-white text-center break-words">
                          {card.en}
                        </div>
                      )}

                      {displayMode === 'image-en-zh' && (vis.image || vis.numeral) && card.zh && (
                        <div className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 text-center">
                          {card.zh}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-2xl font-black text-slate-400 dark:text-slate-600">?</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 底部主控按鈕列 */}
        <div className="w-full shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3 sm:px-5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            {playState === 'playing' ? (
              <button
                type="button"
                onClick={handlePause}
                className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-sm sm:text-base flex items-center gap-2 shadow-md cursor-pointer active:scale-95 transition-transform"
              >
                <Pause className="w-5 h-5" />
                <span>{uiLang === 'zh' ? '暫停 (Space)' : 'Pause (Space)'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!audioReady || selectedWords.length === 0}
                onClick={handlePlayOrResume}
                className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-black text-sm sm:text-base flex items-center gap-2 shadow-md cursor-pointer active:scale-95 transition-transform"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {!audioReady
                    ? uiLang === 'zh'
                      ? '載入鼓點中...'
                      : 'Loading Beat...'
                    : playState === 'paused'
                      ? uiLang === 'zh'
                        ? '繼續 (Space)'
                        : 'Resume (Space)'
                      : uiLang === 'zh'
                        ? '開始節拍挑戰 (Space)'
                        : 'Start Beat (Space)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleReset(false)}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              title={uiLang === 'zh' ? '回到開頭' : 'Restart'}
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">{uiLang === 'zh' ? '重來' : 'Reset'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleReset(true);
              }}
              className="px-3.5 py-2.5 rounded-2xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              title={uiLang === 'zh' ? '重新隨機生成 4 輪排列' : 'Shuffle new 4-round patterns'}
            >
              <Shuffle className="w-4 h-4" />
              <span>{uiLang === 'zh' ? '換隨機排列' : 'Shuffle'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            {audioError ? (
              <span className="text-rose-500">{audioError}</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Music className="w-3.5 h-3.5 text-indigo-500" />
                <span>{Math.round(activeTiming.bpm * playbackRate)} BPM</span>
                <span className="hidden md:inline">· {uiLang === 'zh' ? '點卡片可單獨發音' : 'Click card for TTS'}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SayTheWordOnBeatGame;
