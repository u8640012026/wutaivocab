import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  RotateCcw,
  Volume2,
  Sun,
  Moon,
  Flame,
  Trophy,
  Sparkles,
  Globe,
  Target,
} from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { soundEngine } from '../../services/audio';
import { GamePreloader } from '../../components/ui/GamePreloader';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import { HoopsCanvas3D } from './HoopsCanvas3D';
import { buildHoopsQuestion, resolveHoopsScope } from './hoopsQuestionEngine';
import {
  AUTO_RELOAD_SEC,
  HAND_X_LIMIT,
  createInitialHoops,
  createShotBall,
} from './hoopsPhysics';

const MATCH_SECONDS = 60;
const HOOPS_ASSETS = [
  '/assets/hoops/arena_bg_day.webp',
  '/assets/hoops/arena_bg_night.webp',
  '/assets/hoops/hoops_spotlight.webp',
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const ArcadeHoopsGame = ({
  words = [],
  settings,
  qualifyingBook,
  initialVariant = 'classic',
  onBack,
}) => {
  const { currentStudent } = useStudent();
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang } = useI18n();
  const isEn = lang === 'en';

  const scope = useMemo(
    () =>
      resolveHoopsScope({
        settings,
        qualifyingBook,
        grade: currentStudent?.grade,
      }),
    [settings, qualifyingBook, currentStudent?.grade]
  );

  const [variant, setVariant] = useState(() =>
    initialVariant === 'frenzy' ? 'frenzy' : 'classic'
  );
  const [isPreloading, setIsPreloading] = useState(true);
  const [gameState, setGameState] = useState('playing'); // 'playing' | 'buzzer_wait' | 'gameover'
  const [timeLeft, setTimeLeft] = useState(MATCH_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [shotsTaken, setShotsTaken] = useState(0);
  const [shotsMade, setShotsMade] = useState(0);
  const [swishCount, setSwishCount] = useState(0);
  const [isChargingUi, setIsChargingUi] = useState(false);
  const [isCancelHover, setIsCancelHover] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null); // { text, tone }

  const [question, setQuestion] = useState(() =>
    buildHoopsQuestion({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      questionIndex: 0,
      lastKey: null,
    })
  );

  // Authoritative gameplay refs (prevents side effects inside setState updaters)
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const shotsTakenRef = useRef(0);
  const shotsMadeRef = useRef(0);
  const swishCountRef = useRef(0);
  const questionIndexRef = useRef(0);
  const questionRef = useRef(question);
  const timeLeftRef = useRef(MATCH_SECONDS);
  const gameStateRef = useRef('playing');
  const isPreloadingRef = useRef(true);
  const variantRef = useRef(variant);
  const bannerTimerRef = useRef(null);
  const nextQTimerRef = useRef(null);
  const buzzerTimerRef = useRef(null);
  const questionLockedRef = useRef(false);
  const ballIdCounterRef = useRef(1);
  const keysHeldRef = useRef({ left: false, right: false });
  const activePointerIdRef = useRef(null);
  const playfieldRef = useRef(null);
  const cancelStripRef = useRef(null);

  const hudRefs = useRef({
    fillEl: null,
    needleEl: null,
    swishZoneEl: null,
    friendlyZoneEl: null,
    statusBadgeEl: null,
  });

  // Shared 60fps simulation ref consumed by HoopsCanvas3D
  const simRef = useRef({
    handX: 0,
    isCharging: false,
    chargeElapsed: 0,
    power: 0.5,
    reloadTimer: 0,
    followThroughTimer: 0,
    elapsedSec: 0,
    timeLeft: MATCH_SECONDS,
    variant: variantRef.current,
    gameState: 'playing',
    isPreloading: true,
    combo: 0,
    hoops: createInitialHoops(question.hoopCount),
    balls: [],
    lastReticleStatus: 'miss',
    lastTargetHoopIndex: -1,
  });

  questionRef.current = question;
  variantRef.current = variant;
  simRef.current.variant = variant;
  simRef.current.timeLeft = timeLeft;
  simRef.current.gameState = gameState;
  simRef.current.isPreloading = isPreloading;
  simRef.current.combo = combo;

  const showBanner = useCallback((text, tone = 'gold', durationMs = 1100) => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setBannerMsg({ text, tone });
    bannerTimerRef.current = setTimeout(() => {
      setBannerMsg(null);
    }, durationMs);
  }, []);

  const speakPrompt = useCallback((qObj) => {
    if (!qObj?.audioText || soundEngine.isMuted) return;
    soundEngine.speak(qObj.audioText);
  }, []);

  const advanceQuestion = useCallback(
    (delayMs = 420) => {
      if (nextQTimerRef.current) clearTimeout(nextQTimerRef.current);
      nextQTimerRef.current = setTimeout(() => {
        if (gameStateRef.current !== 'playing') return;
        questionIndexRef.current += 1;
        const nextQ = buildHoopsQuestion({
          words,
          settings,
          qualifyingBook,
          grade: currentStudent?.grade,
          questionIndex: questionIndexRef.current,
          lastKey: questionRef.current?.key || null,
        });
        questionRef.current = nextQ;
        questionLockedRef.current = false;
        setQuestion(nextQ);

        // Rebuild hoops only if hoopCount changed (3 vs 4), otherwise preserve smooth motion
        if (simRef.current.hoops.length !== nextQ.hoopCount) {
          simRef.current.hoops = createInitialHoops(nextQ.hoopCount);
        } else {
          simRef.current.hoops.forEach((h) => {
            h.flashState = null;
            h.flashTimer = 0;
          });
        }

        if (nextQ.autoSpeak && nextQ.audioText) {
          setTimeout(() => {
            if (gameStateRef.current === 'playing' && questionRef.current?.id === nextQ.id) {
              speakPrompt(nextQ);
            }
          }, 120);
        }
      }, delayMs);
    },
    [words, settings, qualifyingBook, currentStudent?.grade, speakPrompt]
  );

  // Sync first question & 3/4 hoop count when URL scope or async DB words finish loading before first shot
  useEffect(() => {
    if (shotsTakenRef.current > 0 || questionIndexRef.current > 0 || gameStateRef.current !== 'playing') {
      return;
    }
    const syncedQ = buildHoopsQuestion({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      questionIndex: 0,
      lastKey: null,
    });
    questionRef.current = syncedQ;
    setQuestion(syncedQ);
    if (simRef.current.hoops.length !== syncedQ.hoopCount) {
      simRef.current.hoops = createInitialHoops(syncedQ.hoopCount);
    }
  }, [scope, words, settings, qualifyingBook, currentStudent?.grade]);

  const handlePreloaderComplete = useCallback(() => {
    isPreloadingRef.current = false;
    simRef.current.isPreloading = false;
    setIsPreloading(false);
  }, []);

  // Speak initial question once preloader finishes
  useEffect(() => {
    if (!isPreloading && gameState === 'playing' && questionRef.current?.autoSpeak) {
      const t = setTimeout(() => speakPrompt(questionRef.current), 180);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isPreloading, gameState, speakPrompt]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (nextQTimerRef.current) clearTimeout(nextQTimerRef.current);
      if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);
    };
  }, []);

  const finishGame = useCallback(() => {
    if (gameStateRef.current === 'gameover') return;
    gameStateRef.current = 'gameover';
    simRef.current.gameState = 'gameover';
    simRef.current.isCharging = false;
    setIsChargingUi(false);
    setIsCancelHover(false);
    setGameState('gameover');

    if (scoreRef.current >= 250) {
      soundEngine.win();
      try {
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.55 } });
      } catch {}
    } else {
      soundEngine.hoopBuzzer();
    }
  }, []);

  // Countdown timer
  useEffect(() => {
    if (isPreloading || gameState !== 'playing') return undefined;
    const timer = setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      simRef.current.timeLeft = next;
      setTimeLeft(next);

      if (next > 0 && next <= 10) {
        soundEngine.countdownTensionTick(next);
      }

      if (next === 0) {
        clearInterval(timer);
        const hasLiveShot = simRef.current.balls.some(
          (b) => b.phase === 'flight' || b.phase === 'bounce'
        );
        if (hasLiveShot) {
          gameStateRef.current = 'buzzer_wait';
          simRef.current.gameState = 'buzzer_wait';
          simRef.current.isCharging = false;
          setIsChargingUi(false);
          setGameState('buzzer_wait');
          buzzerTimerRef.current = setTimeout(() => {
            finishGame();
          }, 850);
        } else {
          finishGame();
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPreloading, gameState, finishGame]);

  // Handle ball impact / scoring events from 3D physics
  const handleShotEvent = useCallback(
    (ev) => {
      if (ev.type === 'rim_tap' || ev.type === 'bank_tap') {
        soundEngine.hoopRimClang();
        return;
      }

      if (ev.type === 'missed') {
        return;
      }

      if (ev.type === 'scored') {
        const curQ = questionRef.current;
        if (!curQ || ev.questionId !== curQ.id || questionLockedRef.current) {
          return;
        }
        questionLockedRef.current = true;
        const opt = curQ.options[ev.hoopIndex];
        const isCorrect = Boolean(opt?.isCorrect);
        const hoop = simRef.current.hoops[ev.hoopIndex];

        if (isCorrect) {
          const nextCombo = comboRef.current + 1;
          comboRef.current = nextCombo;
          simRef.current.combo = nextCombo;
          setCombo(nextCombo);

          if (nextCombo > maxComboRef.current) {
            maxComboRef.current = nextCombo;
            setMaxCombo(nextCombo);
          }

          shotsMadeRef.current += 1;
          setShotsMade(shotsMadeRef.current);

          if (ev.isSwish) {
            swishCountRef.current += 1;
            setSwishCount(swishCountRef.current);
          }

          const basePts = ev.isSwish ? 150 : 100;
          const comboMul = nextCombo >= 5 ? 1.5 : nextCombo >= 3 ? 1.2 : 1.0;
          const isMoney = timeLeftRef.current <= 15;
          const moneyMul = isMoney ? 2 : 1;
          const isBuzzerBeater = gameStateRef.current === 'buzzer_wait';
          const earned = Math.round(basePts * comboMul * moneyMul) + (isBuzzerBeater ? 100 : 0);

          scoreRef.current += earned;
          setScore(scoreRef.current);

          if (hoop) {
            hoop.flashState = 'correct';
            hoop.flashTimer = 0.55;
          }

          if (ev.isSwish) {
            soundEngine.hoopSwish(nextCombo);
          } else {
            soundEngine.hoopBankIn();
          }

          if (curQ.audioText && !soundEngine.isMuted) {
            setTimeout(() => soundEngine.speak(curQ.audioText), 130);
          }

          const tag = isBuzzerBeater
            ? isEn
              ? `BUZZER BEATER! +${earned}`
              : `壓哨絕殺！+${earned}`
            : ev.isSwish
            ? isEn
              ? `SWISH! +${earned}`
              : `空心刷網！+${earned}`
            : `+${earned}`;
          showBanner(tag, ev.isSwish ? 'swish' : 'gold', 950);

          if (isBuzzerBeater) {
            if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);
            setTimeout(() => finishGame(), 480);
          } else {
            advanceQuestion(420);
          }
        } else {
          // Wrong backboard scored
          comboRef.current = 0;
          simRef.current.combo = 0;
          setCombo(0);
          soundEngine.hoopBuzzer();

          if (hoop) {
            hoop.flashState = 'wrong';
            hoop.flashTimer = 0.72;
          }
          const correctIdx = curQ.options.findIndex((o) => o.isCorrect);
          if (correctIdx >= 0 && simRef.current.hoops[correctIdx]) {
            simRef.current.hoops[correctIdx].flashState = 'reveal';
            simRef.current.hoops[correctIdx].flashTimer = 0.72;
          }

          showBanner(
            isEn ? `Oops! Answer: ${curQ.answerLabel}` : `投錯框囉！正解：${curQ.answerLabel}`,
            'wrong',
            900
          );

          if (gameStateRef.current === 'buzzer_wait') {
            if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);
            setTimeout(() => finishGame(), 450);
          } else {
            advanceQuestion(740);
          }
        }
      }
    },
    [advanceQuestion, finishGame, isEn, showBanner]
  );

  // Release current charged basketball
  const releaseShot = useCallback(() => {
    const sim = simRef.current;
    if (!sim.isCharging) return;
    sim.isCharging = false;
    setIsChargingUi(false);
    setIsCancelHover(false);

    if (gameStateRef.current !== 'playing' || isPreloadingRef.current) return;
    if (sim.reloadTimer > 0) return;

    const ball = createShotBall({
      id: `ball-${ballIdCounterRef.current++}`,
      shooterIndex: 0,
      questionId: questionRef.current?.id,
      handX: sim.handX,
      power: sim.power,
      hoops: sim.hoops,
      elapsedSec: sim.elapsedSec,
      timeLeft: timeLeftRef.current,
      variant: variantRef.current,
      isFireball: comboRef.current >= 3,
      isMoneyBall: timeLeftRef.current <= 15,
    });

    sim.balls.push(ball);
    sim.followThroughTimer = 0.16;
    sim.reloadTimer = AUTO_RELOAD_SEC;

    shotsTakenRef.current += 1;
    setShotsTaken(shotsTakenRef.current);
    soundEngine.hoopRelease();
  }, []);

  const startCharge = useCallback(() => {
    if (gameStateRef.current !== 'playing' || isPreloadingRef.current) return;
    const sim = simRef.current;
    if (sim.reloadTimer > 0) return;
    if (!sim.isCharging) {
      sim.isCharging = true;
      sim.chargeElapsed = 0;
      sim.power = 0;
      setIsChargingUi(true);
    }
  }, []);

  const cancelCharge = useCallback(() => {
    const sim = simRef.current;
    sim.isCharging = false;
    setIsChargingUi(false);
    setIsCancelHover(false);
  }, []);

  const mapClientXToHandX = useCallback((clientX) => {
    const el = playfieldRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = clamp((clientX - rect.left) / rect.width, 0.06, 0.94);
    const mapped = ((norm - 0.5) / 0.44) * HAND_X_LIMIT;
    simRef.current.handX = clamp(mapped, -HAND_X_LIMIT, HAND_X_LIMIT);
  }, []);

  const isInsideCancelStrip = useCallback((clientY) => {
    const strip = cancelStripRef.current;
    if (!strip) return false;
    const rect = strip.getBoundingClientRect();
    return clientY >= rect.top - 4;
  }, []);

  const handlePointerDown = (e) => {
    if (gameStateRef.current !== 'playing' || isPreloading) return;
    if (e.button !== undefined && e.button !== 0) return;
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    mapClientXToHandX(e.clientX);
    startCharge();
  };

  const handlePointerMove = (e) => {
    if (gameStateRef.current !== 'playing' || isPreloading) return;
    const isTouchOrActive =
      e.pointerType !== 'mouse' || activePointerIdRef.current === e.pointerId;
    if (e.pointerType === 'mouse' || isTouchOrActive) {
      mapClientXToHandX(e.clientX);
    }
    if (simRef.current.isCharging && activePointerIdRef.current === e.pointerId) {
      setIsCancelHover(isInsideCancelStrip(e.clientY));
    }
  };

  const handlePointerUp = (e) => {
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
      return;
    }
    activePointerIdRef.current = null;
    if (simRef.current.isCharging && isInsideCancelStrip(e.clientY)) {
      cancelCharge();
    } else {
      releaseShot();
    }
  };

  // Keyboard support (Left/Right/A/D to aim, hold Space/Up/W to charge & release to shoot)
  useEffect(() => {
    let rafId = 0;
    let lastT = performance.now();
    const stepKeys = (now) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (gameStateRef.current === 'playing' && !isPreloadingRef.current) {
        const dir = (keysHeldRef.current.right ? 1 : 0) - (keysHeldRef.current.left ? 1 : 0);
        if (dir !== 0) {
          simRef.current.handX = clamp(
            simRef.current.handX + dir * 4.8 * dt,
            -HAND_X_LIMIT,
            HAND_X_LIMIT
          );
        }
      }
      rafId = requestAnimationFrame(stepKeys);
    };
    rafId = requestAnimationFrame(stepKeys);

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysHeldRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysHeldRef.current.right = true;
      } else if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && !e.repeat) {
        e.preventDefault();
        startCharge();
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysHeldRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysHeldRef.current.right = false;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        releaseShot();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startCharge, releaseShot]);

  const restartRound = useCallback(
    (nextVariant = variantRef.current) => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (nextQTimerRef.current) clearTimeout(nextQTimerRef.current);
      if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);

      soundEngine.click();
      variantRef.current = nextVariant;
      setVariant(nextVariant);
      try {
        localStorage.setItem('wutai_hoops_variant', nextVariant);
      } catch {}

      scoreRef.current = 0;
      comboRef.current = 0;
      maxComboRef.current = 0;
      shotsTakenRef.current = 0;
      shotsMadeRef.current = 0;
      swishCountRef.current = 0;
      questionIndexRef.current = 0;
      timeLeftRef.current = MATCH_SECONDS;
      gameStateRef.current = 'playing';
      questionLockedRef.current = false;

      const freshQ = buildHoopsQuestion({
        words,
        settings,
        qualifyingBook,
        grade: currentStudent?.grade,
        questionIndex: 0,
        lastKey: null,
      });
      questionRef.current = freshQ;

      simRef.current = {
        handX: 0,
        isCharging: false,
        chargeElapsed: 0,
        power: 0.5,
        reloadTimer: 0,
        followThroughTimer: 0,
        elapsedSec: 0,
        timeLeft: MATCH_SECONDS,
        variant: nextVariant,
        gameState: 'playing',
        isPreloading: false,
        combo: 0,
        hoops: createInitialHoops(freshQ.hoopCount),
        balls: [],
        lastReticleStatus: 'miss',
        lastTargetHoopIndex: -1,
      };

      setQuestion(freshQ);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setShotsTaken(0);
      setShotsMade(0);
      setSwishCount(0);
      setTimeLeft(MATCH_SECONDS);
      setGameState('playing');
      setIsChargingUi(false);
      setIsCancelHover(false);
      setBannerMsg(null);

      if (freshQ.autoSpeak) {
        setTimeout(() => speakPrompt(freshQ), 180);
      }
    },
    [words, settings, qualifyingBook, currentStudent?.grade, speakPrompt]
  );

  const accuracyPct = shotsTaken > 0 ? Math.round((shotsMade / shotsTaken) * 100) : 0;
  const isFever = timeLeft <= 15 && gameState === 'playing';
  const honorBook = scope.isAlphabetMode ? 'abc' : qualifyingBook || '1';

  return (
    <div
      className={`relative w-full h-[100dvh] overflow-hidden select-none flex flex-col ${
        isDark ? 'bg-slate-950 text-white' : 'bg-sky-200 text-slate-900'
      }`}
    >
      {/* Preloader */}
      {isPreloading && (
        <GamePreloader
          assetUrls={HOOPS_ASSETS}
          title={isEn ? 'Entering Hoop Master Arena...' : '正在進入《籃球神射手》街機館...'}
          minDurationMs={1200}
          onComplete={handlePreloaderComplete}
        />
      )}

      {/* 3D Hybrid Basketball Court */}
      <div
        ref={playfieldRef}
        data-hoops-playfield="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={cancelCharge}
        className="relative flex-1 w-full h-full touch-none cursor-crosshair"
      >
        <HoopsCanvas3D
          simRef={simRef}
          question={question}
          isDark={isDark}
          hudRefs={hudRefs}
          onShotEvent={handleShotEvent}
        />

        {/* Top Zero-Clutter Arcade HUD */}
        <header
          onPointerDown={(e) => e.stopPropagation()}
          className={`relative z-20 flex items-center justify-between gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 border-b backdrop-blur-md ${
            isDark
              ? 'bg-slate-950/75 border-white/15 text-white'
              : 'bg-white/80 border-slate-300/80 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                onBack?.();
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/15'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-xs'
              }`}
              title={isEn ? 'Back to Lobby' : '回大廳'}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isEn ? 'Lobby' : '大廳'}</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <Target className="w-4 h-4 text-orange-500 shrink-0 hidden sm:block" />
              <span className="font-heading font-black text-sm sm:text-base truncate">
                {isEn ? 'Hoop Master' : '籃球神射手'}
              </span>
            </div>

            {/* Classic / Frenzy Switcher */}
            <div
              className={`hidden sm:flex items-center p-0.5 rounded-xl border text-[11px] font-black ${
                isDark ? 'bg-slate-900/90 border-white/15' : 'bg-slate-100 border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => restartRound('classic')}
                className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                  variant === 'classic'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn ? 'Classic' : '經典靜止'}
              </button>
              <button
                type="button"
                onClick={() => restartRound('frenzy')}
                className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                  variant === 'frenzy'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn ? 'Frenzy' : '狂熱機關'}
              </button>
            </div>
          </div>

          {/* Center Scoreboard & Shot Clock */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div
              className={`px-2.5 sm:px-3 py-1 rounded-xl font-mono font-black text-sm sm:text-base border ${
                timeLeft <= 10
                  ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                  : isFever
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : isDark
                  ? 'bg-slate-900/90 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-900 text-amber-300 border-slate-700'
              }`}
            >
              {timeLeft}s
            </div>

            <div
              className={`px-2.5 sm:px-3 py-1 rounded-xl font-mono font-black text-sm sm:text-base border ${
                isDark
                  ? 'bg-slate-900/90 text-amber-300 border-amber-500/40'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              {score}
            </div>

            {combo >= 2 && (
              <div className="flex items-center gap-0.5 px-2 py-1 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs sm:text-sm font-black shadow-md animate-bounce">
                <Flame className="w-3.5 h-3.5" />
                <span>x{combo}</span>
              </div>
            )}
          </div>

          {/* Right Utilities: Mode Switch (mobile), Restart, Theme, Lang */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => restartRound(variant === 'classic' ? 'frenzy' : 'classic')}
              className={`sm:hidden px-2 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                variant === 'frenzy'
                  ? 'bg-rose-500 text-white border-rose-300'
                  : 'bg-amber-500 text-slate-950 border-amber-300'
              }`}
            >
              {variant === 'frenzy' ? (isEn ? 'Frenzy' : '狂熱') : isEn ? 'Classic' : '經典'}
            </button>

            <button
              type="button"
              onClick={() => restartRound(variant)}
              className={`p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-slate-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title={isEn ? 'Restart' : '重新開局'}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                toggleTheme();
              }}
              className={`p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-amber-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-indigo-600'
              }`}
              title={isEn ? 'Toggle Day/Night' : '切換日夜'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                toggleLang();
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-xs font-black transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-cyan-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-sky-700'
              }`}
              title={isEn ? 'Switch Language' : '切換語言'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isEn ? 'EN' : '中'}</span>
            </button>
          </div>
        </header>

        {/* Top LED Question Board (Compact, never covers 3D backboards) */}
        <div className="relative z-10 flex flex-col items-center px-3 pt-2 pointer-events-none">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`pointer-events-auto flex items-center gap-2.5 sm:gap-3 px-4 sm:px-6 py-2 sm:py-2.5 rounded-2xl border-2 shadow-xl backdrop-blur-md max-w-[94vw] ${
              isFever
                ? 'bg-gradient-to-r from-amber-950/90 via-rose-950/90 to-amber-950/90 border-amber-400 text-white'
                : isDark
                ? 'bg-slate-950/85 border-cyan-400/50 text-white'
                : 'bg-white/90 border-orange-400 text-slate-900'
            }`}
          >
            {question.audioText && (
              <button
                type="button"
                onClick={() => speakPrompt(question)}
                className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white flex items-center justify-center shadow-md active:scale-95 cursor-pointer"
                title={isEn ? 'Listen again' : '重聽發音'}
              >
                <Volume2 className="w-5 h-5" />
              </button>
            )}

            <div className="min-w-0 text-center sm:text-left">
              <div className="text-lg sm:text-2xl font-black tracking-wide leading-tight truncate">
                {question.promptMain}
              </div>
              <div
                className={`hidden sm:block text-[11px] font-bold ${
                  isDark || isFever ? 'text-cyan-200/90' : 'text-slate-600'
                }`}
              >
                {isEn ? question.promptSubEn : question.promptSubZh}
              </div>
            </div>

            {isFever && (
              <span className="shrink-0 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black uppercase tracking-wider animate-pulse">
                {isEn ? 'MONEY BALL 2X' : '彩球 2X'}
              </span>
            )}
          </div>

          {/* Floating Shot Feedback Toast */}
          {bannerMsg && (
            <div
              className={`mt-2 px-4 py-1.5 rounded-full text-sm sm:text-base font-black shadow-lg border animate-bounce ${
                bannerMsg.tone === 'swish'
                  ? 'bg-emerald-500 text-white border-emerald-200'
                  : bannerMsg.tone === 'wrong'
                  ? 'bg-rose-600 text-white border-rose-200'
                  : 'bg-amber-500 text-slate-950 border-amber-200'
              }`}
            >
              {bannerMsg.text}
            </div>
          )}
        </div>

        {/* Right-Edge Dynamic Vertical Power Bar (updates smoothly at 60fps via refs) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-2.5 sm:right-5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 pointer-events-none"
        >
          <span
            className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${
              isDark ? 'bg-slate-950/75 text-rose-300' : 'bg-white/85 text-rose-600'
            }`}
          >
            {isEn ? 'DEEP' : '遠'}
          </span>

          <div
            ref={(el) => {
              hudRefs.current.statusBadgeEl = el;
            }}
            className={`relative w-6 sm:w-7 h-44 sm:h-56 rounded-full overflow-hidden border-2 shadow-xl backdrop-blur-sm ${
              isDark ? 'bg-slate-950/80 border-white/25' : 'bg-slate-900/75 border-white/70'
            }`}
          >
            {/* Friendly bounce zone */}
            <div
              ref={(el) => {
                hudRefs.current.friendlyZoneEl = el;
              }}
              className="absolute left-0 right-0 bg-lime-400/35 border-y border-lime-300/50 transition-none"
              style={{ bottom: '36%', height: '28%' }}
            />
            {/* Swish center zone */}
            <div
              ref={(el) => {
                hudRefs.current.swishZoneEl = el;
              }}
              className="absolute left-0 right-0 bg-emerald-400/70 border-y border-emerald-200 transition-none"
              style={{ bottom: '43%', height: '14%' }}
            />
            {/* Current charge fill */}
            <div
              ref={(el) => {
                hudRefs.current.fillEl = el;
              }}
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-500/80 via-yellow-300/85 to-rose-500/85 opacity-80"
              style={{ height: '50%' }}
            />
            {/* Crisp needle indicator */}
            <div
              ref={(el) => {
                hudRefs.current.needleEl = el;
              }}
              className="absolute left-0 right-0 h-2 bg-white shadow-[0_0_8px_#fff] rounded-full"
              style={{ bottom: 'calc(50% - 4px)' }}
            />
          </div>

          <span
            className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${
              isDark ? 'bg-slate-950/75 text-sky-300' : 'bg-white/85 text-sky-700'
            }`}
          >
            {isEn ? 'SHORT' : '近'}
          </span>
        </div>

        {/* Bottom Aim/Charge Guide & Slide-to-Cancel Strip */}
        {gameState === 'playing' && !isPreloading && (
          <div className="absolute bottom-2 inset-x-0 z-10 flex flex-col items-center gap-1.5 px-3 pointer-events-none">
            <div
              className={`px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-black backdrop-blur-md border shadow-md ${
                isChargingUi
                  ? 'bg-emerald-500/90 text-white border-emerald-200'
                  : isDark
                  ? 'bg-slate-950/75 text-slate-200 border-white/15'
                  : 'bg-white/85 text-slate-800 border-slate-300'
              }`}
            >
              {isChargingUi
                ? isEn
                  ? 'Charging... Release to Shoot!'
                  : '蓄力中⋯對準綠點放開出手！'
                : isEn
                ? 'Drag/Move to Aim • Hold & Release to Shoot'
                : '左右移動瞄準 • 按住蓄力，放開投籃！'}
            </div>

            {isChargingUi && (
              <div
                ref={cancelStripRef}
                className={`px-4 py-1 rounded-full text-[11px] font-black border transition ${
                  isCancelHover
                    ? 'bg-rose-600 text-white border-rose-200 scale-105'
                    : 'bg-slate-950/75 text-slate-300 border-white/20'
                }`}
              >
                {isEn ? '✕ Drag here to Cancel' : '✕ 滑至最底放開可取消'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Game Over Modal + Honor Submission */}
      {gameState === 'gameover' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn overflow-y-auto"
        >
          <div
            className={`w-full max-w-md rounded-3xl p-5 sm:p-6 border shadow-2xl ${
              isDark
                ? 'bg-slate-900/95 border-amber-400/35 text-white'
                : 'bg-white/95 border-orange-300 text-slate-900'
            }`}
          >
            <div className="flex flex-col items-center text-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg mb-2">
                <Trophy className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-heading font-black">
                {isEn ? 'Hoop Master Complete!' : '🏀 投籃挑戰完成！'}
              </h2>
              <p className={`text-xs font-bold mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {variant === 'frenzy'
                  ? isEn
                    ? 'Frenzy Arcade Mode • 60s'
                    : '狂熱機關模式 • 60 秒街機挑戰'
                  : isEn
                  ? 'Classic Hoops Mode • 60s'
                  : '經典靜止模式 • 60 秒街機挑戰'}
              </p>
            </div>

            <div
              className={`grid grid-cols-4 gap-2 p-3 rounded-2xl border mb-4 text-center ${
                isDark ? 'bg-black/45 border-white/10' : 'bg-orange-50 border-orange-200'
              }`}
            >
              <div>
                <div className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isEn ? 'Score' : '總分'}
                </div>
                <div className="text-xl font-mono font-black text-amber-500">{score}</div>
              </div>
              <div>
                <div className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isEn ? 'Made' : '進球'}
                </div>
                <div className="text-xl font-mono font-black text-emerald-500">{shotsMade}</div>
              </div>
              <div>
                <div className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isEn ? 'Swish' : '空心'}
                </div>
                <div className="text-xl font-mono font-black text-sky-500">{swishCount}</div>
              </div>
              <div>
                <div className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isEn ? 'Max Combo' : '最高連擊'}
                </div>
                <div className="text-xl font-mono font-black text-rose-500">{maxCombo}</div>
              </div>
            </div>

            <div className={`text-center text-xs font-bold mb-3 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isEn
                ? `Shots Attempted: ${shotsTaken} • Accuracy: ${accuracyPct}%`
                : `總出手：${shotsTaken} 球 • 命中率：${accuracyPct}%`}
            </div>

            <HonorSubmissionCard
              mode={scope.isAlphabetMode ? 'hoops-abc' : 'hoops-vocab'}
              book={honorBook}
              score={score}
              time={MATCH_SECONDS}
              correctCount={shotsMade}
              totalCount={Math.max(shotsTaken, 1)}
              rangeText={
                scope.isAlphabetMode
                  ? isEn
                    ? 'Hoop Master (ABC)'
                    : '籃球神射手 (字母 ABC)'
                  : qualifyingBook
                  ? isEn
                    ? `Book ${qualifyingBook} Hoop Master`
                    : `第 ${qualifyingBook} 冊籃球神射手`
                  : isEn
                  ? 'All Books Hoop Master'
                  : '全冊單字籃球神射手'
              }
              reviewWords={[]}
              className="mb-4"
            />

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  onBack?.();
                }}
                className={`py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-1.5 border transition active:scale-95 cursor-pointer ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isEn ? 'Lobby' : '回大廳'}</span>
              </button>
              <button
                type="button"
                onClick={() => restartRound(variant)}
                className="py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 shadow-lg transition active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : '再玩一次'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
