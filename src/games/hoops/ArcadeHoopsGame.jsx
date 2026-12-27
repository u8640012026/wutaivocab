import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Flame,
  Trophy,
  Sparkles,
  Globe,
  Coins,
} from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { soundEngine } from '../../services/audio';
import { GamePreloader } from '../../components/ui/GamePreloader';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import { HoopsCanvas3D } from './HoopsCanvas3D';
import { buildHoopsQuestion, resolveHoopsScope } from './hoopsQuestionEngine';
import { createHoopsAudioController } from './hoopsAudioEngine';
import {
  BALL_TROUGH_Y,
  BALL_TROUGH_Z,
  FLICK_COOLDOWN_SEC,
  computeArcadePoints,
  createFlickShotBall,
  createInitialHoops,
  getMatchDuration,
  resolveFlickGesture,
} from './hoopsPhysics';

const HOOPS_ASSETS = [
  '/assets/hoops/arena_bg_day.webp',
  '/assets/hoops/arcade_hall_night.webp',
  '/assets/hoops/cabinet_lcd_bg.webp',
  '/assets/hoops/cabinet_chassis_decal.webp',
  '/assets/hoops/cabinet_ramp_deck.webp',
  '/assets/hoops/hoops_spotlight.webp',
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const computeNextBonusPreview = (combo) => {
  const nextStreak = combo + 1;
  return computeArcadePoints({ streak: nextStreak, isSwish: false });
};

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

  const isDailyQuick = Boolean(settings?.dailyAdventureQuick);
  const [variant, setVariant] = useState(() =>
    initialVariant === 'frenzy' ? 'frenzy' : 'classic'
  );
  const [isPreloading, setIsPreloading] = useState(true);
  const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'buzzer_wait' | 'gameover'
  const [timeLeft, setTimeLeft] = useState(() => (isDailyQuick ? 20 : getMatchDuration(initialVariant)));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [shotsTaken, setShotsTaken] = useState(0);
  const [shotsMade, setShotsMade] = useState(0);
  const [swishCount, setSwishCount] = useState(0);
  const [isMuted, setIsMuted] = useState(() => Boolean(soundEngine.isMuted));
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

  // Authoritative refs (zero side effects inside setState updaters)
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const shotsTakenRef = useRef(0);
  const shotsMadeRef = useRef(0);
  const swishCountRef = useRef(0);
  const questionIndexRef = useRef(0);
  const questionRef = useRef(question);
  const timeLeftRef = useRef(isDailyQuick ? 20 : getMatchDuration(initialVariant));
  const gameStateRef = useRef('idle');
  const isPreloadingRef = useRef(true);
  const variantRef = useRef(variant);

  const bannerTimerRef = useRef(null);
  const nextQTimerRef = useRef(null);
  const buzzerTimerRef = useRef(null);
  const questionLockedRef = useRef(false);
  const ballIdCounterRef = useRef(1);
  const lastFlickAtRef = useRef(0);
  const activeFlicksRef = useRef(new Map());
  const playfieldRef = useRef(null);
  const audioCtrlRef = useRef(null);

  const simRef = useRef({
    elapsedSec: 0,
    timeLeft: isDailyQuick ? 20 : getMatchDuration(initialVariant),
    score: 0,
    nextBonus: 20,
    combo: 0,
    variant: variantRef.current,
    gameState: 'idle',
    isPreloading: true,
    hoops: createInitialHoops(question.hoopCount, -1),
    balls: [],
    chaseWaves: [],
    isDragging: false,
    grabbedPos: null,
    flickPreview: null,
  });

  questionRef.current = question;
  variantRef.current = variant;
  simRef.current.variant = variant;
  simRef.current.timeLeft = timeLeft;
  simRef.current.score = score;
  simRef.current.combo = combo;
  simRef.current.nextBonus = computeNextBonusPreview(combo);
  simRef.current.gameState = gameState;
  simRef.current.isPreloading = isPreloading;

  // Initialize & dispose BGM/Beat Analyzer controller
  useEffect(() => {
    const ctrl = createHoopsAudioController();
    audioCtrlRef.current = ctrl;
    const duckTimer = setInterval(() => {
      ctrl.updateDucking(soundEngine.isMuted);
    }, 150);
    return () => {
      clearInterval(duckTimer);
      ctrl.dispose();
      audioCtrlRef.current = null;
    };
  }, []);

  const showBanner = useCallback((text, tone = 'gold', durationMs = 950) => {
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

  // Pick a shimmering Gold Bonus Hoop (+120) 40% of the time during Frenzy final 15s (always on the correct answer!)
  const resolveGoldBonusIndex = useCallback((qObj) => {
    if (variantRef.current !== 'frenzy' || timeLeftRef.current > 15) return -1;
    if (Math.random() > 0.40) return -1;
    return qObj?.options?.findIndex((o) => o.isCorrect) ?? -1;
  }, []);

  const advanceQuestion = useCallback(
    (delayMs = 180) => {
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

        const goldIdx = resolveGoldBonusIndex(nextQ);
        if (simRef.current.hoops.length !== nextQ.hoopCount) {
          simRef.current.hoops = createInitialHoops(nextQ.hoopCount, goldIdx);
        } else {
          simRef.current.hoops.forEach((h, idx) => {
            h.flashState = null;
            h.flashTimer = 0;
            h.isGoldBonus = idx === goldIdx;
          });
        }

        if (nextQ.autoSpeak && nextQ.audioText) {
          setTimeout(() => {
            if (gameStateRef.current === 'playing' && questionRef.current?.id === nextQ.id) {
              speakPrompt(nextQ);
            }
          }, 90);
        }
      }, delayMs);
    },
    [words, settings, qualifyingBook, currentStudent?.grade, resolveGoldBonusIndex, speakPrompt]
  );

  // Sync first question & 2x2 / 2+1 hoop count if URL scope or DB words finish loading while idle
  useEffect(() => {
    if (gameStateRef.current !== 'idle' || shotsTakenRef.current > 0) return;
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
      simRef.current.hoops = createInitialHoops(syncedQ.hoopCount, -1);
    }
  }, [scope, words, settings, qualifyingBook, currentStudent?.grade]);

  const handlePreloaderComplete = useCallback(() => {
    isPreloadingRef.current = false;
    simRef.current.isPreloading = false;
    setIsPreloading(false);
  }, []);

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
    simRef.current.isDragging = false;
    simRef.current.flickPreview = null;
    activeFlicksRef.current.clear();
    audioCtrlRef.current?.stop();
    setGameState('gameover');

    soundEngine.hoopGateClack();
    if (scoreRef.current >= 500) {
      soundEngine.hoopCrowdCheer();
      simRef.current.confettiBurstSeq = (simRef.current.confettiBurstSeq || 0) + 1;
      try {
        confetti({ particleCount: 90, spread: 95, origin: { y: 0.52 } });
      } catch {}
    } else if (scoreRef.current >= 200) {
      soundEngine.win();
      try {
        confetti({ particleCount: 60, spread: 80, origin: { y: 0.55 } });
      } catch {}
    } else {
      soundEngine.hoopBuzzer();
    }
  }, []);

  // Countdown shot clock
  useEffect(() => {
    if (isPreloading || gameState !== 'playing') return undefined;
    const timer = setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      simRef.current.timeLeft = next;
      setTimeLeft(next);

      if (next === 15) {
        audioCtrlRef.current?.setSprintRate(true);
        simRef.current.confettiBurstSeq = (simRef.current.confettiBurstSeq || 0) + 1;
        showBanner(
          isEn ? 'FINAL 15s! MONEY BALL 2X!' : '最後 15 秒！黃金彩球 2 倍分！',
          'gold',
          1300
        );
      }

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
          simRef.current.isDragging = false;
          simRef.current.flickPreview = null;
          setGameState('buzzer_wait');
          soundEngine.hoopGateClack();
          buzzerTimerRef.current = setTimeout(() => {
            finishGame();
          }, 780);
        } else {
          finishGame();
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPreloading, gameState, finishGame, isEn, showBanner]);

  // Handle in-flight & active ball scoring with anti-spam combo logic
  const handleShotEvent = useCallback(
    (ev) => {
      if (ev.type === 'rim_tap' || ev.type === 'bank_tap') {
        soundEngine.hoopRimClang();
        return;
      }
      if (ev.type === 'missed') {
        // Missed rim shots never deduct score or break combo
        return;
      }
      if (ev.type !== 'scored') return;

      const curQ = questionRef.current;
      const hoop = simRef.current.hoops[ev.hoopIndex];

      // ── Case B: In-flight ball from a previous question that just transitioned ──
      if (!curQ || ev.questionId !== curQ.id || questionLockedRef.current) {
        if (ev.targetWasCorrectAtLaunch) {
          // Fair follow-up ball that was genuinely aimed at the previous correct hoop!
          const followPts = 10;
          scoreRef.current += followPts;
          setScore(scoreRef.current);
          shotsMadeRef.current += 1;
          setShotsMade(shotsMadeRef.current);
          simRef.current.chaseWaves.push({ progress: 0, laps: 1, color: 'emerald' });
          soundEngine.hoopBankIn();
          showBanner(isEn ? 'Follow-up +10!' : '追擊進框 +10！', 'gold', 700);
        } else {
          // Stray blind-flick ball aimed at a wrong hoop still breaks combo!
          comboRef.current = 0;
          simRef.current.combo = 0;
          setCombo(0);
          soundEngine.hoopBuzzer();
          if (hoop) {
            hoop.flashState = 'wrong';
            hoop.flashTimer = 0.45;
          }
          showBanner(isEn ? 'Stray Miss! Combo Reset' : '盲甩中錯框！連擊歸零', 'wrong', 850);
        }
        return;
      }

      // ── Case A: Matches active question ──
      const opt = curQ.options[ev.hoopIndex];
      const isCorrect = Boolean(opt?.isCorrect);

      if (isCorrect) {
        questionLockedRef.current = true;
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

        const isBuzzer = gameStateRef.current === 'buzzer_wait';
        const earned = computeArcadePoints({
          streak: nextCombo,
          isSwish: ev.isSwish,
          isGoldBonusHoop: ev.isGoldBonusHoop,
          isMoneyBall: ev.isMoneyBall,
          isBuzzerBeater: isBuzzer,
        });

        scoreRef.current += earned;
        setScore(scoreRef.current);

        if (hoop) {
          hoop.flashState = 'correct';
          hoop.flashTimer = 0.35;
        }
        simRef.current.chaseWaves.push({
          progress: 0,
          laps: ev.isSwish ? 2 : 1,
          color: ev.isSwish ? 'gold' : 'emerald',
        });

        if (ev.isSwish) soundEngine.hoopSwish(nextCombo);
        else soundEngine.hoopBankIn();
        if (nextCombo >= 3 || ev.isGoldBonusHoop) {
          soundEngine.hoopBonusChime(nextCombo);
        }
        if (nextCombo >= 5 && nextCombo % 2 === 1) {
          simRef.current.confettiBurstSeq = (simRef.current.confettiBurstSeq || 0) + 1;
        }

        if (curQ.audioText && !soundEngine.isMuted) {
          setTimeout(() => soundEngine.speak(curQ.audioText), 90);
        }

        const tag = isBuzzer
          ? isEn
            ? `BUZZER BEATER! +${earned}`
            : `壓哨絕殺！+${earned}`
          : ev.isSwish
          ? isEn
            ? `SWISH x${nextCombo}! +${earned}`
            : `空心 x${nextCombo}！+${earned}`
          : isEn
          ? `NICE x${nextCombo}! +${earned}`
          : `連對 x${nextCombo}！+${earned}`;
        showBanner(tag, ev.isSwish ? 'swish' : 'gold', 850);

        if (isBuzzer) {
          if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);
          setTimeout(() => finishGame(), 420);
        } else {
          advanceQuestion(180);
        }
      } else {
        // Wrong hoop: NO score deduction, NO lock, just reset combo & keep playing!
        comboRef.current = 0;
        simRef.current.combo = 0;
        setCombo(0);
        soundEngine.hoopBuzzer();

        if (hoop) {
          hoop.flashState = 'wrong';
          hoop.flashTimer = 0.50;
        }
        showBanner(
          isEn ? 'Wrong Hoop! Combo Reset' : '投錯框！連擊歸零（繼續投！）',
          'wrong',
          800
        );

        if (gameStateRef.current === 'buzzer_wait') {
          if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);
          setTimeout(() => finishGame(), 350);
        }
      }
    },
    [advanceQuestion, finishGame, isEn, showBanner]
  );

  const startRound = useCallback(
    (selectedVariant = variantRef.current) => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (nextQTimerRef.current) clearTimeout(nextQTimerRef.current);
      if (buzzerTimerRef.current) clearTimeout(buzzerTimerRef.current);

      const cleanVariant = selectedVariant === 'frenzy' ? 'frenzy' : 'classic';
      const duration = isDailyQuick ? 20 : getMatchDuration(cleanVariant);

      variantRef.current = cleanVariant;
      setVariant(cleanVariant);
      try {
        localStorage.setItem('wutai_hoops_variant', cleanVariant);
      } catch {}

      scoreRef.current = 0;
      comboRef.current = 0;
      maxComboRef.current = 0;
      shotsTakenRef.current = 0;
      shotsMadeRef.current = 0;
      swishCountRef.current = 0;
      questionIndexRef.current = 0;
      timeLeftRef.current = duration;
      gameStateRef.current = 'playing';
      questionLockedRef.current = false;
      activeFlicksRef.current.clear();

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
        elapsedSec: 0,
        timeLeft: duration,
        score: 0,
        nextBonus: 20,
        combo: 0,
        variant: cleanVariant,
        gameState: 'playing',
        isPreloading: false,
        hoops: createInitialHoops(freshQ.hoopCount, -1),
        balls: [],
        chaseWaves: [{ progress: 0, laps: 1, color: 'gold' }],
        isDragging: false,
        grabbedPos: null,
        flickPreview: null,
      };

      setQuestion(freshQ);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setShotsTaken(0);
      setShotsMade(0);
      setSwishCount(0);
      setTimeLeft(duration);
      setBannerMsg(null);
      setGameState('playing');

      soundEngine.hoopCoinStart();
      setTimeout(() => soundEngine.hoopGateClack(), 140);
      audioCtrlRef.current?.setSprintRate(false);
      audioCtrlRef.current?.start(soundEngine.isMuted, cleanVariant);

      if (freshQ.autoSpeak) {
        setTimeout(() => {
          if (gameStateRef.current === 'playing') speakPrompt(freshQ);
        }, 280);
      }
    },
    [words, settings, qualifyingBook, currentStudent?.grade, speakPrompt]
  );

  // ── Pure Hand-Trajectory Flick Controls (100% mouse & touch identical, zero keyboard shortcuts) ──
  const getNormCoords = useCallback((clientX, clientY) => {
    const el = playfieldRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    return {
      x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    };
  }, []);

  const handlePointerDown = (e) => {
    if (gameStateRef.current !== 'playing' || isPreloading) return;
    if (e.button !== undefined && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    const norm = getNormCoords(e.clientX, e.clientY);
    activeFlicksRef.current.set(e.pointerId, {
      startNormX: norm.x,
      startNormY: norm.y,
      currNormX: norm.x,
      currNormY: norm.y,
      startTimeMs: performance.now(),
    });
    simRef.current.isDragging = true;
    simRef.current.grabbedPos = {
      x: clamp((norm.x - 0.5) * 3.1, -1.55, 1.55),
      y: BALL_TROUGH_Y + 0.14,
      z: BALL_TROUGH_Z - 0.1,
    };
    simRef.current.flickPreview = null;
  };

  const handlePointerMove = (e) => {
    if (gameStateRef.current !== 'playing' || isPreloading) return;
    const flick = activeFlicksRef.current.get(e.pointerId);
    if (!flick) return;

    const norm = getNormCoords(e.clientX, e.clientY);
    flick.currNormX = norm.x;
    flick.currNormY = norm.y;

    const durSec = (performance.now() - flick.startTimeMs) / 1000;
    const gesture = resolveFlickGesture({
      startNormX: flick.startNormX,
      startNormY: flick.startNormY,
      currNormX: flick.currNormX,
      currNormY: flick.currNormY,
      durationSec: durSec,
      hoops: simRef.current.hoops,
    });

    const liftY = clamp((flick.startNormY - norm.y) * 1.4, 0, 0.55);
    simRef.current.grabbedPos = {
      x: clamp((norm.x - 0.5) * 3.2, -1.65, 1.65),
      y: BALL_TROUGH_Y + 0.14 + liftY,
      z: BALL_TROUGH_Z - liftY * 1.1,
    };
    simRef.current.flickPreview = gesture.ready ? gesture : null;
  };

  const handlePointerUp = (e) => {
    const flick = activeFlicksRef.current.get(e.pointerId);
    if (!flick) return;
    activeFlicksRef.current.delete(e.pointerId);

    const hasMore = activeFlicksRef.current.size > 0;
    if (!hasMore) {
      simRef.current.isDragging = false;
      simRef.current.grabbedPos = null;
      simRef.current.flickPreview = null;
    }

    if (gameStateRef.current !== 'playing' || isPreloadingRef.current) return;

    const norm = getNormCoords(e.clientX, e.clientY);
    const nowSec = performance.now() / 1000;
    if (nowSec - lastFlickAtRef.current < FLICK_COOLDOWN_SEC) return;

    const durSec = (performance.now() - flick.startTimeMs) / 1000;
    const gesture = resolveFlickGesture({
      startNormX: flick.startNormX,
      startNormY: flick.startNormY,
      currNormX: norm.x,
      currNormY: norm.y,
      durationSec: durSec,
      hoops: simRef.current.hoops,
    });

    if (!gesture.ready) return;

    lastFlickAtRef.current = nowSec;
    const curQ = questionRef.current;
    const targetOpt = curQ?.options?.[gesture.targetHoopIndex];
    const targetHoop = simRef.current.hoops[gesture.targetHoopIndex];

    const ball = createFlickShotBall({
      id: `ball-${ballIdCounterRef.current++}`,
      shooterIndex: 0,
      questionId: curQ?.id,
      targetWasCorrectAtLaunch: Boolean(targetOpt?.isCorrect),
      isGoldBonusHoop: Boolean(targetHoop?.isGoldBonus),
      gesture,
      hoops: simRef.current.hoops,
      elapsedSec: simRef.current.elapsedSec,
      timeLeft: timeLeftRef.current,
      variant: variantRef.current,
      isFireball: comboRef.current >= 3,
      isMoneyBall: timeLeftRef.current <= 15,
    });

    if (simRef.current.balls.length >= 8) {
      simRef.current.balls.shift();
    }
    simRef.current.balls.push(ball);
    shotsTakenRef.current += 1;
    setShotsTaken(shotsTakenRef.current);
    soundEngine.hoopRelease();
  };

  const handlePointerCancel = (e) => {
    activeFlicksRef.current.delete(e.pointerId);
    if (activeFlicksRef.current.size === 0) {
      simRef.current.isDragging = false;
      simRef.current.grabbedPos = null;
      simRef.current.flickPreview = null;
    }
  };

  const toggleAudioMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
    audioCtrlRef.current?.updateDucking(nextMuted);
  };

  const matchDuration = isDailyQuick ? 20 : getMatchDuration(variant);
  const accuracyPct = shotsTaken > 0 ? Math.round((shotsMade / shotsTaken) * 100) : 0;
  const isFinal10 = gameState === 'playing' && timeLeft <= 10;
  const isFinal15 = gameState === 'playing' && timeLeft <= 15;
  const honorBook = scope.isAlphabetMode ? 'abc' : qualifyingBook || '1';

  return (
    <div
      className={`relative w-full h-[100dvh] overflow-hidden select-none flex flex-col ${
        isDark ? 'bg-slate-950 text-white' : 'bg-sky-200 text-slate-900'
      }`}
    >
      {isPreloading && (
        <GamePreloader
          assetUrls={HOOPS_ASSETS}
          title={isEn ? 'Powering Up Arcade Cabinet...' : '正在啟動《籃球神射手》電子機台...'}
          minDurationMs={1200}
          onComplete={handlePreloaderComplete}
        />
      )}

      {/* Fullscreen Playfield */}
      <div
        ref={playfieldRef}
        data-hoops-playfield="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="relative flex-1 w-full h-full touch-none cursor-grab active:cursor-grabbing"
      >
        <HoopsCanvas3D
          simRef={simRef}
          question={question}
          isDark={isDark}
          audioCtrlRef={audioCtrlRef}
          onShotEvent={handleShotEvent}
        />

        {/* Final 10s Full-Screen Breathing Red Tension Vignette */}
        {isFinal10 && (
          <div
            className="pointer-events-none fixed inset-0 z-10 border-4 sm:border-8 border-rose-500/80 shadow-[inset_0_0_95px_rgba(244,63,94,0.78)] animate-pulse"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, transparent 56%, rgba(225, 29, 72, 0.28) 100%)',
            }}
          />
        )}

        {/* Top Minimal Arcade Header (mobile single-row, zero overlap) */}
        <header
          onPointerDown={(e) => e.stopPropagation()}
          className={`relative z-20 flex items-center justify-between gap-1.5 px-2.5 sm:px-4 py-1.5 border-b backdrop-blur-md ${
            isDark
              ? 'bg-slate-950/75 border-white/15 text-white'
              : 'bg-white/80 border-slate-300/80 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                audioCtrlRef.current?.stop();
                onBack?.();
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/15'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-xs'
              }`}
              title={isEn ? 'Back to Lobby' : '回大廳'}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isEn ? 'Lobby' : '大廳'}</span>
            </button>

            <span className="font-heading font-black text-sm sm:text-base truncate">
              {isEn ? 'Hoop Master' : '籃球神射手'}
            </span>

            <div
              className={`hidden sm:flex items-center p-0.5 rounded-xl border text-[11px] font-black ${
                isDark ? 'bg-slate-900/90 border-white/15' : 'bg-slate-100 border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => startRound('classic')}
                className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                  variant === 'classic'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn ? 'Classic 45s' : '經典 45s'}
              </button>
              <button
                type="button"
                onClick={() => startRound('frenzy')}
                className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                  variant === 'frenzy'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn ? 'Frenzy 60s' : '狂熱 60s'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {combo >= 2 && (
              <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-black shadow-md animate-pulse">
                <Flame className="w-3.5 h-3.5" />
                <span>x{combo}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => startRound(variant === 'classic' ? 'frenzy' : 'classic')}
              className={`sm:hidden px-2 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                variant === 'frenzy'
                  ? 'bg-rose-500 text-white border-rose-300'
                  : 'bg-amber-500 text-slate-950 border-amber-300'
              }`}
            >
              {variant === 'frenzy' ? '60s' : '45s'}
            </button>

            <button
              type="button"
              onClick={toggleAudioMute}
              className={`p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-cyan-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title={isMuted ? (isEn ? 'Unmute' : '開啟聲音') : isEn ? 'Mute' : '靜音'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => startRound(variant)}
              className={`p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-slate-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title={isEn ? 'Restart' : '重新投幣開局'}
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

        {/* Compact Top Question Prompt Pill (sits above the 3D LED Crown without blocking hoops) */}
        {gameState !== 'idle' && (
          <div className="relative z-10 flex flex-col items-center px-2 pt-1.5 pointer-events-none">
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className={`pointer-events-auto flex items-center gap-2 px-3.5 sm:px-5 py-1.5 rounded-2xl border-2 shadow-xl backdrop-blur-md max-w-[95vw] ${
                isFinal15
                  ? 'bg-gradient-to-r from-amber-950/90 via-rose-950/90 to-amber-950/90 border-amber-400 text-white'
                  : isDark
                  ? 'bg-slate-950/90 border-cyan-400/60 text-white'
                  : 'bg-white/95 border-orange-400 text-slate-900'
              }`}
            >
              {question.audioText && (
                <button
                  type="button"
                  onClick={() => speakPrompt(question)}
                  className="shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white flex items-center justify-center shadow-md active:scale-95 cursor-pointer"
                  title={isEn ? 'Listen again' : '重聽發音'}
                >
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              )}

              <div className="min-w-0 text-center sm:text-left">
                <div className="text-base sm:text-xl font-black tracking-wide leading-tight truncate">
                  {question.promptMain}
                </div>
                <div
                  className={`hidden sm:block text-[11px] font-bold ${
                    isDark || isFinal15 ? 'text-cyan-200/90' : 'text-slate-600'
                  }`}
                >
                  {isEn ? question.promptSubEn : question.promptSubZh}
                </div>
              </div>

              {isFinal15 && (
                <span className="shrink-0 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black uppercase animate-pulse">
                  2X
                </span>
              )}
            </div>

            {bannerMsg && (
              <div
                className={`mt-1.5 px-3.5 py-1 rounded-full text-xs sm:text-sm font-black shadow-lg border animate-bounce ${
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
        )}

        {/* Idle Attract-Mode Start Overlay (Unlocks Web Audio BGM & Drops Ball Gate!) */}
        {gameState === 'idle' && !isPreloading && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 z-20 flex flex-col items-center justify-end pb-5 sm:pb-8 px-4 pointer-events-none"
          >
            <div
              className={`pointer-events-auto w-full max-w-sm rounded-3xl p-3.5 sm:p-5 border-2 shadow-2xl backdrop-blur-md text-center ${
                isDark
                  ? 'bg-slate-950/90 border-cyan-400/60 text-white'
                  : 'bg-white/95 border-orange-400 text-slate-900'
              }`}
            >
              <div
                className={`text-xs font-black uppercase tracking-widest mb-1 ${
                  isDark ? 'text-cyan-400' : 'text-orange-600'
                }`}
              >
                {isEn
                  ? question?.hoopCount === 3
                    ? '2+1 UPRIGHT ARCADE BASKETBALL'
                    : '2×2 UPRIGHT ARCADE BASKETBALL'
                  : question?.hoopCount === 3
                  ? '2+1 電子霓虹街機投籃機'
                  : '2×2 電子霓虹街機投籃機'}
              </div>
              <h2 className="text-xl sm:text-2xl font-heading font-black mb-1.5">
                {isEn ? 'Flick Up to Shoot!' : '往上甩球連環開投！'}
              </h2>
              <p className={`text-xs font-bold mb-3 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {isEn
                  ? 'Swipe toward any hoop (short=bottom, fast/high=top). Chain streaks for huge bonus!'
                  : '朝籃框向上滑甩（輕甩投下排、高甩投上排），連對狂飆倍數加分！'}
              </p>

              {/* Mode Selector */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    setVariant('classic');
                    setTimeLeft(getMatchDuration('classic'));
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    variant === 'classic'
                      ? 'bg-amber-500 text-slate-950 border-amber-200 shadow-md'
                      : isDark
                      ? 'bg-slate-900 text-slate-300 border-white/15'
                      : 'bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  {isEn ? '🏀 Classic 45s' : '🏀 經典 45 秒'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    setVariant('frenzy');
                    setTimeLeft(getMatchDuration('frenzy'));
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    variant === 'frenzy'
                      ? 'bg-rose-500 text-white border-rose-200 shadow-md'
                      : isDark
                      ? 'bg-slate-900 text-slate-300 border-white/15'
                      : 'bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  {isEn ? '🔥 Frenzy 60s' : '🔥 狂熱 60 秒'}
                </button>
              </div>

              <button
                type="button"
                data-hoops-start="true"
                onClick={() => startRound(variant)}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:from-amber-300 hover:to-rose-400 text-white font-heading font-black text-base sm:text-lg shadow-[0_0_25px_rgba(249,115,22,0.7)] border-2 border-amber-200 flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer animate-pulse"
              >
                <Coins className="w-5 h-5" />
                <span>{isEn ? 'INSERT COIN • START' : '投入代幣 • 開始投籃！'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom Minimal Flick Hint */}
        {gameState === 'playing' && !isPreloading && (
          <div className="pointer-events-none absolute bottom-2 inset-x-0 z-10 flex justify-center px-3">
            <div
              className={`px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-black backdrop-blur-md border shadow ${
                isDark
                  ? 'bg-slate-950/75 text-cyan-200 border-cyan-400/35'
                  : 'bg-white/85 text-slate-800 border-slate-300'
              }`}
            >
              {isEn
                ? 'Swipe Up Toward Any Hoop • Rapid Multi-Ball Enabled!'
                : '手指／滑鼠朝目標向上滑甩即可連環出手（輕甩下排 • 高甩上排）'}
            </div>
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
                ? 'bg-slate-900/95 border-amber-400/40 text-white'
                : 'bg-white/95 border-orange-300 text-slate-900'
            }`}
          >
            <div className="flex flex-col items-center text-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg mb-2">
                <Trophy className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-heading font-black">
                {isEn ? 'Hoop Master Complete!' : '🏀 街機投籃結算！'}
              </h2>
              <p className={`text-xs font-bold mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {variant === 'frenzy'
                  ? isEn
                    ? `Frenzy Arcade • ${matchDuration}s`
                    : `狂熱機關模式 • ${matchDuration} 秒`
                  : isEn
                  ? `Classic Arcade • ${matchDuration}s`
                  : `經典街機模式 • ${matchDuration} 秒`}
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
                  {isEn ? 'Max Combo' : '最高連對'}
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
              time={matchDuration}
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
                  audioCtrlRef.current?.stop();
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
                onClick={() => startRound(variant)}
                className="py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white shadow-lg transition active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : '再投一局'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
