import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Minus,
  Plus,
  X,
  Sparkles,
  CheckCircle2,
  Music,
  Zap,
  ArrowLeftRight,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { speakEnglish, stopSpeech, soundEngine } from '../../services/audio';
import { INITIAL_CARDS } from '../phonics/data/phonicsData';
import { speakPhoneme } from '../phonics/utils/audio';
import {
  PHONICS_SOUND_POOL,
  getSoundById,
  resolveUnitSoundCandidates,
} from './data/phonicsJumpBank';

function playPhonemeSample(soundObj) {
  if (!soundObj) return;
  const clean = String(soundObj.id || '')
    .replace(/^-+|-+$/g, '')
    .replace(/-vless|-voiced/g, '')
    .toLowerCase();
  const mappedKey = clean === 'oi-oy' ? 'oi' : clean === 'ou-ow' ? 'ou' : clean === 'ir-ur' ? 'ir' : clean;
  const card = INITIAL_CARDS.find(
    (c) => c.grapheme.toLowerCase() === mappedKey || c.id.toLowerCase() === mappedKey
  );
  if (card) {
    speakPhoneme(card, 'phoneme').catch(() => {});
  } else if (soundObj.words?.[0]) {
    speakEnglish(soundObj.words[0], { rate: 0.9 });
  }
}

// ── Lightweight Web Audio "Say the Word on Beat" Drum & Bass Synth ──
function triggerBeatStep(ctx, masterGain, stepIndex, isSpeaking) {
  if (!ctx || !masterGain) return;
  const now = ctx.currentTime;
  const targetGain = isSpeaking ? 0.16 : 0.72;
  masterGain.gain.setTargetAtTime(targetGain, now, 0.03);

  const sub = stepIndex % 4; // 0: Kick, 1: Hat, 2: Snare/Clap, 3: Hat

  if (sub === 0) {
    // Punchy Kick
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    g.gain.setValueAtTime(0.9, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.17);

    // Subtle funky bass note (ducked heavily during speech)
    if (!isSpeaking) {
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'triangle';
      const notes = [110, 110, 130.81, 98];
      bass.frequency.setValueAtTime(notes[Math.floor(stepIndex / 4) % notes.length], now);
      bg.gain.setValueAtTime(0.22, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      bass.connect(bg);
      bg.connect(masterGain);
      bass.start(now);
      bass.stop(now + 0.24);
    }
  } else if (sub === 2) {
    // Crisp Snare / Clap
    const bufferSize = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    noise.start(now);
  } else {
    // Tight Hi-Hat
    const bufferSize = Math.floor(ctx.sampleRate * 0.035);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6000, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    noise.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    noise.start(now);
  }
}

function playCueTone(ctx, freq = 880, duration = 0.09, vol = 0.22) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function estimateSyllables(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  if (w.length <= 4) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = cleaned.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function getSafeMaxBpmForWords(words) {
  const maxSyl = (words || []).reduce((acc, w) => Math.max(acc, estimateSyllables(w)), 1);
  if (maxSyl >= 3) return 95;
  if (maxSyl === 2) return 110;
  return 135;
}

function buildQuestionList(pair, jumpCount, totalQuestions) {
  const preferOneSyllable = (words) => {
    const oneSyl = words.filter((w) => estimateSyllables(w) === 1);
    return oneSyl.length >= 3 ? oneSyl : words;
  };
  const leftPool = preferOneSyllable(pair.leftWords || []);
  const rightPool = preferOneSyllable(pair.rightWords || []);
  const questions = [];

  for (let q = 0; q < totalQuestions; q += 1) {
    const items = [];
    for (let j = 0; j < jumpCount; j += 1) {
      const side = Math.random() < 0.5 ? 'left' : 'right';
      const pool = side === 'left' ? leftPool : rightPool;
      const word = pool[Math.floor(Math.random() * pool.length)] || (side === 'left' ? pair.leftLabel : pair.rightLabel);
      items.push({
        side,
        label: side === 'left' ? pair.leftLabel : pair.rightLabel,
        word,
      });
    }
    questions.push({ id: q + 1, items });
  }
  return {
    questions,
    safeMaxBpm: getSafeMaxBpmForWords(questions.flatMap((q) => q.items.map((i) => i.word))),
  };
}

export function PhonicsJumpGame({
  selectedBook = '3',
  selectedUnit = '0',
  lang = 'zh',
  standalone = false,
  embeddedStage = false,
}) {
  const isZh = lang !== 'en';

  const unitCandidates = useMemo(
    () => resolveUnitSoundCandidates(selectedBook, selectedUnit),
    [selectedBook, selectedUnit]
  );

  const [leftSoundId, setLeftSoundId] = useState(() => unitCandidates[0]?.id || 'b-');
  const [rightSoundId, setRightSoundId] = useState(() => unitCandidates[1]?.id || 'p-');

  useEffect(() => {
    if (unitCandidates.length >= 2) {
      setLeftSoundId(unitCandidates[0].id);
      setRightSoundId(unitCandidates[1].id);
    }
  }, [unitCandidates]);

  const activePair = useMemo(() => {
    const left = getSoundById(leftSoundId);
    const right = getSoundById(rightSoundId);
    return {
      leftObj: left,
      rightObj: right,
      leftLabel: left.label,
      rightLabel: right.label,
      leftWords: left.words,
      rightWords: right.words,
    };
  }, [leftSoundId, rightSoundId]);

  const soundGroups = useMemo(() => {
    const map = new Map();
    PHONICS_SOUND_POOL.forEach((s) => {
      if (!map.has(s.group)) map.set(s.group, []);
      map.get(s.group).push(s);
    });
    return Array.from(map.entries());
  }, []);

  const pairSafeMaxBpm = useMemo(() => {
    const leftPool = activePair.leftWords.filter((w) => estimateSyllables(w) === 1);
    const rightPool = activePair.rightWords.filter((w) => estimateSyllables(w) === 1);
    const usedWords = [
      ...(leftPool.length >= 3 ? leftPool : activePair.leftWords),
      ...(rightPool.length >= 3 ? rightPool : activePair.rightWords),
    ];
    return getSafeMaxBpmForWords(usedWords);
  }, [activePair]);

  // Teacher configuration
  const [jumpCount, setJumpCount] = useState(1); // 1 | 2 | 3
  const [totalQuestions, setTotalQuestions] = useState(8); // 5 | 8 | 10 | 15
  const [bpm, setBpm] = useState(85); // 65..pairSafeMaxBpm
  useEffect(() => {
    setBpm((prev) => Math.min(prev, pairSafeMaxBpm));
  }, [pairSafeMaxBpm]);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [showWordOnReveal, setShowWordOnReveal] = useState(true);
  const [revealTiming, setRevealTiming] = useState('on-beat'); // 'on-beat' | 'after-jump'

  // Game runtime state
  const [phase, setPhase] = useState('setup'); // 'setup' | 'countdown' | 'playing' | 'paused' | 'finished'
  const [countdownNum, setCountdownNum] = useState(3);
  const [questions, setQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [beatPhase, setBeatPhase] = useState('listen'); // 'listen' | 'cue' | 'reveal' | 'reset'
  const [activeBeatSlot, setActiveBeatSlot] = useState(-1);
  const [activeSide, setActiveSide] = useState(null); // 'left' | 'right' | null
  const [activeWordText, setActiveWordText] = useState('');
  const [revealedTrail, setRevealedTrail] = useState([]);
  const [pulseTick, setPulseTick] = useState(0);

  // Refs for beat loop
  const audioCtxRef = useRef(null);
  const masterGainRef = useRef(null);
  const beatTimerRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const stepCounterRef = useRef(0);
  const roundTickRef = useRef(0);
  const qIndexRef = useRef(0);
  const questionsRef = useRef([]);
  const musicEnabledRef = useRef(musicEnabled);

  const revealClearTimerRef = useRef(null);
  const preSpeakTimerRef = useRef(null);

  useEffect(() => {
    musicEnabledRef.current = musicEnabled;
  }, [musicEnabled]);

  const ensureAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const gain = ctx.createGain();
        gain.gain.value = 0.7;
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        masterGainRef.current = gain;
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const stopScheduler = useCallback(() => {
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    if (revealClearTimerRef.current) {
      clearTimeout(revealClearTimerRef.current);
      revealClearTimerRef.current = null;
    }
    if (preSpeakTimerRef.current) {
      clearTimeout(preSpeakTimerRef.current);
      preSpeakTimerRef.current = null;
    }
    stopSpeech();
    isSpeakingRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      stopScheduler();
    };
  }, [stopScheduler]);

  const speakWordWithDucking = useCallback((word) => {
    isSpeakingRef.current = true;
    const dynamicRate = Math.min(1.6, Math.max(0.85, Number(((bpm / 85) * 1.0).toFixed(2))));
    speakEnglish(word, { rate: dynamicRate });
    setTimeout(() => {
      isSpeakingRef.current = false;
    }, Math.max(360, Math.round((60000 / bpm) * 0.85)));
  }, [bpm]);

  // Beat-driven round engine (strictly even 4/6/8-beat bars locked to Kick/Snare)
  const startBeatScheduler = useCallback((startFromCurrentRound = false) => {
    stopScheduler();
    const ctx = ensureAudioCtx();
    const beatMs = Math.round(60000 / bpm);
    const halfBeatMs = Math.round(beatMs / 2);
    // Compensate Web Speech API ~150ms startup latency so the spoken word lands ON the Kick/Snare beat
    const ttsLeadMs = Math.min(165, Math.max(80, Math.round(halfBeatMs * 0.45)));

    if (!startFromCurrentRound) {
      roundTickRef.current = 0;
    }

    const scheduleUpcomingSpeechIfNeeded = (upcomingTick, curQ) => {
      if (!curQ || upcomingTick >= curQ.items.length) return;
      const word = curQ.items[upcomingTick].word;
      const delay = Math.max(0, halfBeatMs - ttsLeadMs);
      if (preSpeakTimerRef.current) clearTimeout(preSpeakTimerRef.current);
      preSpeakTimerRef.current = setTimeout(() => {
        speakWordWithDucking(word);
      }, delay);
    };

    const runQuarterBeat = () => {
      const subStep = stepCounterRef.current;
      stepCounterRef.current += 1;

      if (musicEnabledRef.current) {
        triggerBeatStep(ctx, masterGainRef.current, subStep, isSpeakingRef.current);
      }

      const qList = questionsRef.current;
      const curQIdx = qIndexRef.current;
      const curQ = qList[curQIdx];

      // On the off-beat (half-beat right BEFORE the next main beat), pre-trigger TTS so voice hits ON the next Kick/Snare!
      if (subStep % 2 !== 0) {
        if (curQ) {
          scheduleUpcomingSpeechIfNeeded(roundTickRef.current, curQ);
        }
        return;
      }

      setPulseTick((t) => t + 1);
      if (!curQ) {
        stopScheduler();
        setPhase('finished');
        soundEngine.win();
        return;
      }

      const N = curQ.items.length;
      const prepBeats = revealTiming === 'after-jump' ? 2 : 1;
      const tick = roundTickRef.current;
      roundTickRef.current += 1;

      if (tick < N) {
        // Listen Beat (voice was pre-triggered ~150ms ago, or speak now for tick 0)
        const item = curQ.items[tick];
        setBeatPhase('listen');
        setActiveBeatSlot(tick);
        setActiveSide(null);
        setActiveWordText('');
        if (tick === 0) {
          setRevealedTrail([]);
          if (subStep === 0) {
            speakWordWithDucking(item.word);
          }
        }
      } else if (tick < N + prepBeats) {
        // Jump! Cue Beat
        setBeatPhase('cue');
        setActiveBeatSlot(-1);
        setActiveSide(null);
        setActiveWordText('');
        playCueTone(ctx, tick === N ? 987.77 : 783.99, 0.08, 0.2);
      } else if (tick < N + prepBeats + N) {
        // Jump & Reveal Beat — pop on beat, then shrink back at 58% so consecutive b -> b pops TWICE!
        const revealIdx = tick - (N + prepBeats);
        const item = curQ.items[revealIdx];
        setBeatPhase('reveal');
        setActiveBeatSlot(revealIdx);
        setActiveSide(item.side);
        setActiveWordText(item.word);
        setRevealedTrail((prev) => [...prev, item]);
        playCueTone(ctx, item.side === 'left' ? 523.25 : 659.25, 0.14, 0.26);

        if (revealClearTimerRef.current) clearTimeout(revealClearTimerRef.current);
        revealClearTimerRef.current = setTimeout(() => {
          setActiveSide(null);
        }, Math.round(beatMs * 0.58));
      } else {
        // Final beat of the bar (Reset / Return to Center) & immediately queue next question for next beat
        setBeatPhase('reset');
        setActiveSide(null);
        setActiveWordText('');

        const nextIdx = curQIdx + 1;
        if (nextIdx >= qList.length) {
          setTimeout(() => {
            stopScheduler();
            setPhase('finished');
            soundEngine.win();
          }, Math.round(beatMs * 0.85));
          return;
        }
        qIndexRef.current = nextIdx;
        setQIndex(nextIdx);
        roundTickRef.current = 0;
      }
    };

    runQuarterBeat();
    beatTimerRef.current = setInterval(runQuarterBeat, halfBeatMs);
  }, [bpm, ensureAudioCtx, revealTiming, speakWordWithDucking, stopScheduler]);

  const handleStartGame = () => {
    soundEngine.click();
    ensureAudioCtx();
    const { questions: list, safeMaxBpm } = buildQuestionList(activePair, jumpCount, totalQuestions);
    setBpm((prev) => Math.min(prev, safeMaxBpm));
    questionsRef.current = list;
    setQuestions(list);
    qIndexRef.current = 0;
    setQIndex(0);
    stepCounterRef.current = 0;
    roundTickRef.current = 0;
    setRevealedTrail([]);
    setActiveSide(null);
    setActiveWordText('');
    setCountdownNum(3);
    setPhase('countdown');
  };

  // Countdown effect
  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    const ctx = audioCtxRef.current;
    playCueTone(ctx, countdownNum === 1 ? 880 : 587.33, 0.1, 0.2);

    const timer = setTimeout(() => {
      if (countdownNum > 1) {
        setCountdownNum((c) => c - 1);
      } else {
        setPhase('playing');
        startBeatScheduler(false);
      }
    }, 750);
    return () => clearTimeout(timer);
  }, [phase, countdownNum, startBeatScheduler]);

  const handlePauseToggle = useCallback(() => {
    if (phase === 'playing') {
      stopScheduler();
      setPhase('paused');
    } else if (phase === 'paused') {
      setPhase('playing');
      startBeatScheduler(true);
    }
  }, [phase, startBeatScheduler, stopScheduler]);

  const handleReplayCurrentQuestion = useCallback(() => {
    soundEngine.click();
    roundTickRef.current = 0;
    setRevealedTrail([]);
    setActiveSide(null);
    setActiveWordText('');
    setPhase('playing');
    startBeatScheduler(false);
  }, [startBeatScheduler]);

  const handleExitStage = useCallback(() => {
    stopScheduler();
    setPhase('setup');
  }, [stopScheduler]);

  // Spacebar shortcut to Pause/Resume during stage
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'paused') return undefined;
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handlePauseToggle();
      } else if (e.code === 'Escape') {
        handleExitStage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handlePauseToggle, handleExitStage]);

  const isStageOpen = phase === 'countdown' || phase === 'playing' || phase === 'paused' || phase === 'finished';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-gradient-to-b from-slate-50 to-sky-50/50 dark:from-slate-950 dark:to-slate-900">
      {/* ── Teacher Setup Panel ── */}
      <div className={isStageOpen ? 'hidden' : 'max-w-3xl mx-auto space-y-4'}>
        <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm dark:border-sky-900/80 dark:bg-slate-900 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 text-sky-800 dark:from-sky-950 dark:to-sky-900/70 dark:text-sky-200">
                <ArrowLeftRight aria-hidden="true" className="size-5" strokeWidth={1.65} />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {isZh ? '聽音左右跳' : 'Phonics Jump'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isZh
                    ? '站在中線，聽音後跟著節拍往左或往右跳。'
                    : 'Start at the centre line, listen, and jump left or right on beat.'}
                </p>
              </div>
            </div>
            {standalone && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                {isZh ? '獨立投影模式' : 'Projector Mode'}
              </span>
            )}
          </div>

          {/* Contrast Pair Selector: Unit Quick Chips + Any-vs-Any Free Picker */}
          <div className="space-y-2.5 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                {isZh ? '1. 選擇左／右對比發音（本單元自動帶入，也可自由任選跨單元發音）' : '1. Left vs Right Phonics (Unit auto-loaded or pick any)'}
              </label>
              {unitCandidates.length > 2 && (
                <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {isZh ? `本單元共有 ${unitCandidates.length} 組音，點選加入左/右` : `${unitCandidates.length} sounds in this unit`}
                </span>
              )}
            </div>

            {/* Unit Multi-Sound Quick Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 mr-1">
                {isZh ? '本單元發音：' : 'Unit sounds:'}
              </span>
              {unitCandidates.map((s) => {
                const isLeft = leftSoundId === s.id;
                const isRight = rightSoundId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (isLeft || isRight) return;
                      // Alternate replacing right then left, or replace right
                      setRightSoundId(leftSoundId);
                      setLeftSoundId(s.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer ${
                      isLeft
                        ? 'bg-sky-600 text-white border-sky-600'
                        : isRight
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {s.label}
                    {isLeft && <ArrowLeft aria-hidden="true" className="inline size-3" />}
                    {isRight && <ArrowRight aria-hidden="true" className="inline size-3" />}
                  </button>
                );
              })}
            </div>

            {/* Free Left vs Right Sound Dropdowns */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <select
                value={leftSoundId}
                onChange={(e) => setLeftSoundId(e.target.value)}
                aria-label={isZh ? '左邊發音' : 'Left sound'}
                className="rounded-xl border-2 border-sky-300 dark:border-sky-700 bg-sky-50/70 dark:bg-sky-950/40 px-2.5 py-2 text-sm font-black text-sky-900 dark:text-sky-100"
              >
                {soundGroups.map(([groupName, items]) => (
                  <optgroup key={groupName} label={groupName}>
                    {items.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.words.slice(0, 3).join(', ')})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  const prevL = leftSoundId;
                  setLeftSoundId(rightSoundId);
                  setRightSoundId(prevL);
                }}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                title={isZh ? '左右互換' : 'Swap Left & Right'}
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <select
                value={rightSoundId}
                onChange={(e) => setRightSoundId(e.target.value)}
                aria-label={isZh ? '右邊發音' : 'Right sound'}
                className="rounded-xl border-2 border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/40 px-2.5 py-2 text-sm font-black text-rose-900 dark:text-rose-100"
              >
                {soundGroups.map(([groupName, items]) => (
                  <optgroup key={groupName} label={groupName}>
                    {items.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.words.slice(0, 3).join(', ')})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Left vs Right Preview (Click to hear phoneme!) */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => playPhonemeSample(activePair.leftObj)}
                className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 hover:border-sky-400 p-2.5 text-center transition-colors cursor-pointer"
                title={isZh ? '點擊試聽發音' : 'Tap to hear phoneme'}
              >
                <div className="text-[10px] font-bold text-sky-600 dark:text-sky-400 flex items-center justify-center gap-1">
                  <span>{isZh ? '往左跳' : 'Jump left'}</span>
                  <Volume2 className="w-3 h-3" />
                </div>
                <div className="text-2xl font-black text-sky-700 dark:text-sky-200">{activePair.leftLabel}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {activePair.leftWords.slice(0, 4).join(', ')}
                </div>
              </button>
              <button
                type="button"
                onClick={() => playPhonemeSample(activePair.rightObj)}
                className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:border-rose-400 p-2.5 text-center transition-colors cursor-pointer"
                title={isZh ? '點擊試聽發音' : 'Tap to hear phoneme'}
              >
                <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1">
                  <span>{isZh ? '往右跳' : 'Jump right'}</span>
                  <Volume2 className="w-3 h-3" />
                </div>
                <div className="text-2xl font-black text-rose-700 dark:text-rose-200">{activePair.rightLabel}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {activePair.rightWords.slice(0, 4).join(', ')}
                </div>
              </button>
            </div>
          </div>

          {/* Jump Mode & Question Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-600 dark:text-slate-300 mb-1.5">
                {isZh ? '2. 跳躍題型' : '2. Jump Mode'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { val: 1, zh: '單跳 (1字)', en: 'Single (1)' },
                  { val: 2, zh: '二連跳', en: 'Double (2)' },
                  { val: 3, zh: '三連跳', en: 'Triple (3)' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setJumpCount(opt.val)}
                    className={`py-2 px-2 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                      jumpCount === opt.val
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isZh ? opt.zh : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-600 dark:text-slate-300 mb-1.5">
                {isZh ? '3. 總題數' : '3. Questions'}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 8, 10, 15].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setTotalQuestions(cnt)}
                    className={`py-2 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                      totalQuestions === cnt
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* BPM Speed Bar + Minus/Plus */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 mb-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                {isZh ? '4. 節拍速度 (BPM)' : '4. Beat Tempo (BPM)'}
                {pairSafeMaxBpm < 135 && (
                  <span className="ml-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    ({isZh ? `含多音節字，極速上限 ${pairSafeMaxBpm}` : `Max ${pairSafeMaxBpm} for multi-syllable`})
                  </span>
                )}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-black font-mono">
                {bpm} BPM {bpm <= 75 ? (isZh ? '· 慢速入門' : '· Slow') : bpm >= 110 ? (isZh ? '· 極速挑戰' : '· Fast') : (isZh ? '· 教室標準' : '· Standard')}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setBpm((v) => Math.max(65, v - 5))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                aria-label="Decrease BPM"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={65}
                max={pairSafeMaxBpm}
                step={5}
                value={Math.min(bpm, pairSafeMaxBpm)}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="flex-1 accent-amber-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setBpm((v) => Math.min(pairSafeMaxBpm, v + 5))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                aria-label="Increase BPM"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Toggles: Beat Music / Reveal Timing / Word Hint */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <button
              type="button"
              onClick={() => setMusicEnabled((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                musicEnabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              {musicEnabled ? <Music className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{musicEnabled ? (isZh ? '鼓點音樂：開 (自動閃避人聲)' : 'Beat Music: ON') : (isZh ? '鼓點音樂：關' : 'Beat Music: OFF')}</span>
            </button>

            <button
              type="button"
              onClick={() => setRevealTiming((v) => (v === 'on-beat' ? 'after-jump' : 'on-beat'))}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {revealTiming === 'on-beat'
                  ? (isZh ? '答案時機：邊跳邊亮（卡拍）' : 'Reveal: On the Beat')
                  : (isZh ? '答案時機：跳完才亮（高階）' : 'Reveal: Delayed (+1 Beat)')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowWordOnReveal((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                showWordOnReveal
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span>{showWordOnReveal ? (isZh ? '亮答案時顯示單字：開' : 'Show Word: ON') : (isZh ? '亮答案時顯示單字：關' : 'Show Word: OFF')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleStartGame}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-base sm:text-lg shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{isZh ? '開始跳躍挑戰' : 'Start the challenge'}</span>
          </button>
        </div>
      </div>

      {/* ── Full-Screen Distraction-Free Stage ── */}
      {isStageOpen && (
        <div className={`${embeddedStage ? 'absolute z-30' : 'fixed z-[120]'} inset-0 bg-slate-950 text-white flex flex-col select-none overflow-hidden`}>
          {/* Minimal Top Bar */}
          <div className="shrink-0 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 bg-slate-900/80 border-b border-white/10 z-20">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-black font-mono">
                Q {Math.min(qIndex + 1, totalQuestions)} / {totalQuestions}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {jumpCount === 1 ? (isZh ? '單跳' : '1-Jump') : jumpCount === 2 ? (isZh ? '二連跳' : '2-Jump') : (isZh ? '三連跳' : '3-Jump')} · {bpm} BPM
              </span>
            </div>

            {/* Phase & Beat Dots */}
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs sm:text-sm font-black tracking-wide transition-colors ${
                  beatPhase === 'cue'
                    ? 'bg-amber-500 text-slate-950 animate-pulse'
                    : beatPhase === 'reveal'
                    ? 'bg-emerald-500 text-slate-950'
                    : beatPhase === 'listen'
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {beatPhase === 'listen' && (isZh ? '聽音預備' : 'Listen')}
                {beatPhase === 'cue' && (isZh ? '跳！' : 'Jump!')}
                {beatPhase === 'reveal' && (isZh ? '對答案' : 'Answer')}
                {beatPhase === 'reset' && (isZh ? '回中線' : 'Back to centre')}
              </span>
              <div className="hidden xs:flex items-center gap-1">
                {Array.from({ length: jumpCount }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-full transition-all ${
                      activeBeatSlot === idx
                        ? 'bg-amber-400 scale-125'
                        : idx < activeBeatSlot
                        ? 'bg-emerald-400'
                        : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Pause & Exit */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMusicEnabled((v) => !v)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                title={isZh ? '音樂開關' : 'Toggle Beat'}
              >
                {musicEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>
              {(phase === 'playing' || phase === 'paused') && (
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                >
                  {phase === 'paused' ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
                  <span className="hidden sm:inline">{phase === 'paused' ? (isZh ? '繼續' : 'Resume') : (isZh ? '暫停 (Space)' : 'Pause')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExitStage}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white cursor-pointer"
                aria-label={isZh ? '結束這一輪' : 'End this round'}
                title={isZh ? '結束這一輪' : 'End this round'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Split Arena */}
          <div className="relative flex-1 grid grid-cols-2 items-center">
            {/* Glowing Center Vertical Line */}
            <div
              className={`pointer-events-none absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-1.5 transition-all duration-150 z-10 ${
                pulseTick % 2 === 0
                  ? 'bg-gradient-to-b from-amber-300 via-white to-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
                  : 'bg-gradient-to-b from-amber-500/70 via-white/80 to-amber-500/70 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
              }`}
            />

            {/* LEFT ZONE */}
            <div
              className={`h-full flex flex-col items-center justify-center p-4 transition-all duration-150 ${
                activeSide === 'left'
                  ? 'bg-emerald-500/20'
                  : 'bg-sky-950/35'
              }`}
            >
              <button
                type="button"
                onClick={() => playPhonemeSample(activePair.leftObj)}
                title={isZh ? '點擊示範發音' : 'Tap to hear sound'}
                className={`rounded-3xl border-4 px-8 py-6 sm:px-14 sm:py-10 transition-all duration-150 flex flex-col items-center justify-center cursor-pointer active:scale-95 ${
                  activeSide === 'left'
                    ? 'scale-125 border-emerald-400 bg-emerald-500/30 shadow-[0_0_55px_rgba(52,211,153,0.75)]'
                    : 'scale-100 border-sky-400/40 bg-sky-900/40 hover:border-sky-300'
                }`}
              >
                <span className="text-6xl sm:text-8xl md:text-9xl font-black tracking-tight text-white">
                  {activePair.leftLabel}
                </span>
                {activeSide === 'left' && showWordOnReveal && activeWordText && (
                  <span className="mt-3 px-4 py-1 rounded-full bg-white text-emerald-900 font-black text-lg sm:text-2xl shadow">
                    {activeWordText}
                  </span>
                )}
              </button>
              <span className="mt-4 text-xs sm:text-sm font-bold text-sky-300/70 flex items-center gap-1">
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>{isZh ? '往左跳' : 'Left'}</span>
                <Volume2 className="w-3.5 h-3.5 opacity-70" />
              </span>
            </div>

            {/* RIGHT ZONE */}
            <div
              className={`h-full flex flex-col items-center justify-center p-4 transition-all duration-150 ${
                activeSide === 'right'
                  ? 'bg-emerald-500/20'
                  : 'bg-rose-950/35'
              }`}
            >
              <button
                type="button"
                onClick={() => playPhonemeSample(activePair.rightObj)}
                title={isZh ? '點擊示範發音' : 'Tap to hear sound'}
                className={`rounded-3xl border-4 px-8 py-6 sm:px-14 sm:py-10 transition-all duration-150 flex flex-col items-center justify-center cursor-pointer active:scale-95 ${
                  activeSide === 'right'
                    ? 'scale-125 border-emerald-400 bg-emerald-500/30 shadow-[0_0_55px_rgba(52,211,153,0.75)]'
                    : 'scale-100 border-rose-400/40 bg-rose-900/40 hover:border-rose-300'
                }`}
              >
                <span className="text-6xl sm:text-8xl md:text-9xl font-black tracking-tight text-white">
                  {activePair.rightLabel}
                </span>
                {activeSide === 'right' && showWordOnReveal && activeWordText && (
                  <span className="mt-3 px-4 py-1 rounded-full bg-white text-emerald-900 font-black text-lg sm:text-2xl shadow">
                    {activeWordText}
                  </span>
                )}
              </button>
              <span className="mt-4 text-xs sm:text-sm font-bold text-rose-300/70 flex items-center gap-1">
                <span>{isZh ? '往右跳' : 'Right'}</span>
                <ArrowRight aria-hidden="true" className="size-4" />
                <Volume2 className="w-3.5 h-3.5 opacity-70" />
              </span>
            </div>

            {/* Center JUMP! Cue Flash */}
            {beatPhase === 'cue' && phase === 'playing' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                <div className="px-8 py-4 rounded-3xl bg-amber-400 text-slate-950 font-black text-4xl sm:text-6xl shadow-[0_0_50px_rgba(251,191,36,0.9)] animate-bounce">
                  JUMP!
                </div>
              </div>
            )}
          </div>

          {/* Bottom Revealed Answer Trail (Great for Double / Triple Jump!) */}
          <div className="shrink-0 px-4 py-3 bg-slate-900/90 border-t border-white/10 min-h-[58px] flex items-center justify-center gap-2 z-20">
            {revealedTrail.length === 0 ? (
              <span className="text-xs sm:text-sm font-bold text-slate-400">
                {isZh
                  ? '雙腳對齊中線 · 聽完音跟著鼓點左右跳！'
                  : 'Stand on the center line · Listen and jump on the beat!'}
              </span>
            ) : (
              revealedTrail.map((item, idx) => (
                <div
                  key={`${item.word}-${idx}`}
                  className={`px-3 py-1 rounded-xl font-black text-sm sm:text-base flex items-center gap-1.5 animate-fadeIn ${
                    item.side === 'left'
                      ? 'bg-sky-500/25 border border-sky-400 text-sky-200'
                      : 'bg-rose-500/25 border border-rose-400 text-rose-200'
                  }`}
                >
                  {item.side === 'left' ? <ArrowLeft aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
                  <span>{item.label}</span>
                  {showWordOnReveal && <span className="text-xs opacity-80">({item.word})</span>}
                </div>
              ))
            )}
          </div>

          {/* Countdown Overlay */}
          {phase === 'countdown' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center z-30">
              <div className="text-sm font-black text-amber-300 mb-2">
                {isZh ? '請站上中央線準備！' : 'Line up on the center line!'}
              </div>
              <div className="text-8xl sm:text-9xl font-black text-white animate-ping">
                {countdownNum}
              </div>
            </div>
          )}

          {/* Pause Overlay (For Eliminating Students!) */}
          {phase === 'paused' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 z-30">
              <div className="max-w-sm w-full rounded-3xl bg-slate-900 border-2 border-amber-400/60 p-6 text-center space-y-4 shadow-2xl">
                <Pause aria-hidden="true" className="mx-auto size-9 text-sky-200" />
                <h3 className="text-xl font-black text-white">
                  {isZh ? '遊戲暫停中' : 'Game Paused'}
                </h3>
                <p className="text-xs text-slate-300">
                  {isZh
                    ? '可先請跳錯的同學出局，準備好後按空白鍵或下方按鈕繼續！'
                    : 'Eliminate any wrong jumpers, then press Space or Resume to continue!'}
                </p>

                {/* Live BPM adjustment while paused */}
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.max(65, v - 5))}
                    className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono font-bold text-amber-300 w-20">{bpm} BPM</span>
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.min(135, v + 5))}
                    className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isZh ? '繼續遊戲 (Space)' : 'Resume (Space)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReplayCurrentQuestion}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isZh ? '重播這一題' : 'Replay This Question'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExitStage}
                    className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs cursor-pointer"
                  >
                    {isZh ? '結束並返回設定' : 'End & Return to Setup'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Finished Overlay */}
          {phase === 'finished' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 z-30">
              <div className="max-w-sm w-full rounded-3xl bg-slate-900 border-2 border-emerald-400/70 p-6 text-center space-y-4 shadow-2xl">
                <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
                <h3 className="text-2xl font-black text-white">
                  {isZh ? '本回合完成' : 'Round complete'}
                </h3>
                <p className="text-sm text-slate-300">
                  {isZh
                    ? `已完成全部 ${questions.length} 題，還站在場上的同學都是發音達人！`
                    : `All ${questions.length} questions completed!`}
                </p>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isZh ? '再玩一輪' : 'Play Again'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExitStage}
                    className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer"
                  >
                    {isZh ? '調整設定' : 'Setup'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default PhonicsJumpGame;
