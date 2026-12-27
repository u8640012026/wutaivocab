import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { useTheme } from '../../context/ThemeContext';
import { soundEngine } from '../../services/audio';
import { WordArena2v2View } from './WordArena2v2View';
import {
  ARENA_DAMAGE,
  ARENA_MATCH_DURATION_SEC,
  ARENA_MAX_HP,
  ARENA_ROSTER,
  ARENA_WRONG_STUN_MS,
  COMBO_MILESTONES,
  PLAYABLE_BEASTS,
  PLAYABLE_FIGHTERS,
  PLAYABLE_HEROES,
  getArenaStageForMatch,
  getCombatStats,
  getFighterById,
  isFighterUnlocked,
} from './arenaRoster';
import {
  buildArenaQuestion,
  extractBookCatalog,
  filterArenaWordPool,
  normalizeArenaWords,
} from './arenaWordEngine';
import { ArenaFxCanvas } from './ArenaFxCanvas';

const P1_KEY_MAP = { a: 0, s: 1, d: 2, f: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
const P2_KEY_MAP = { j: 0, k: 1, l: 2, ';': 3 };
const P1_KEY_LABELS = ['A', 'S', 'D', 'F'];
const P2_KEY_LABELS = ['J', 'K', 'L', ';'];

const createSideState = (question, fighter = null, isPvP = false) => {
  const maxHp = getCombatStats(fighter, isPvP).maxHp;
  return {
    hp: maxHp,
    maxHp,
    trailHp: maxHp,
    combo: 0,
    gauge: 0,
    maxCombo: 0,
    correctCount: 0,
    wrongCount: 0,
    supersUsed: 0,
    pose: 'idle',
    dashPhase: 'none', // 'none' | 'light' | 'heavy' | 'super' | 'recoil'
    hitFlash: false,
    chargeGlow: false,
    stunUntil: 0,
    question,
    bannerText: '',
    bannerTone: 'neutral',
    airborne: false,
    shieldUntil: 0,
    shieldHpTriggered: false,
    poisonTicks: 0,
    enraged: false,
    titanStacks: 0,
    springFocused: false,
  };
};

function WordArena1v1Inner({
  words = [],
  settings,
  qualifyingBook = null,
  initialMode = '1p',
  onlineSession = null,
  balancedArena = false,
  onBack,
}) {
  const { lang, toggleLang, t } = useI18n();
  const { arenaUnlocked, unlockArenaFighter, activeDailyAdventure, completeDailyAdventureTask } = useStudent();
  const { isDark, toggleTheme } = useTheme();
  const isZh = lang === 'zh-TW';
  const isOnline = Boolean(onlineSession);

  // ── Audio & Fullscreen ──
  const [isMuted, setIsMuted] = useState(soundEngine.isMuted);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // ── Word pool from WutaiVocab curriculum ──
  const normalizedWords = useMemo(() => normalizeArenaWords(words), [words]);
  const bookCatalog = useMemo(() => extractBookCatalog(normalizedWords), [normalizedWords]);

  const [selectedBook, setSelectedBook] = useState(() => settings?.selectedBook || 'all');
  const [selectedUnits, setSelectedUnits] = useState(() =>
    Array.isArray(settings?.selectedUnits) ? settings.selectedUnits : []
  );
  const [questionMode, setQuestionMode] = useState('mixed'); // 'mixed' | 'en2zh' | 'zh2en'
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isScopePopoverOpen, setIsScopePopoverOpen] = useState(false);

  useEffect(() => {
    if (settings?.selectedBook) setSelectedBook(settings.selectedBook);
    if (Array.isArray(settings?.selectedUnits)) setSelectedUnits(settings.selectedUnits);
  }, [settings?.selectedBook, settings?.selectedUnits]);

  const activePool = useMemo(
    () =>
      filterArenaWordPool(
        normalizedWords,
        selectedBook,
        selectedUnits,
        settings?.alphaMode || 'upper'
      ),
    [normalizedWords, selectedBook, selectedUnits, settings?.alphaMode]
  );

  // ── Setup / Roster Selection ──
  const [phase, setPhase] = useState(() => (onlineSession ? 'battle' : 'setup')); // 'setup' | 'battle' | 'ko' | 'result'
  const [matchMode, setMatchMode] = useState(() =>
    onlineSession ? 'online' : initialMode === '2p' ? '2p' : '1p'
  ); // '1p' | '2p' | 'online'

  useEffect(() => {
    if (!onlineSession) {
      setMatchMode(initialMode === '2p' ? '2p' : '1p');
    }
  }, [initialMode, onlineSession]);
  const [leftFighterId, setLeftFighterId] = useState(() => onlineSession?.myFighterId || 'rukai_warrior');
  const [rightFighterId, setRightFighterId] = useState(() => onlineSession?.opponentFighterId || 'deer_walker');

  const leftFighter = useMemo(() => getFighterById(leftFighterId), [leftFighterId]);
  const rightFighter = useMemo(() => getFighterById(rightFighterId), [rightFighterId]);

  const activeStage = useMemo(
    () => getArenaStageForMatch({ matchMode, isOnline, rightFighter }),
    [isOnline, matchMode, rightFighter]
  );
  const stageBgSrc = isDark && activeStage.hasNativeNight ? activeStage.bgNight : activeStage.bgDay;
  const needsCssNightFilter = isDark && !activeStage.hasNativeNight;

  // ── Battle State & Refs ──
  const [leftState, setLeftState] = useState(() => createSideState(null, leftFighter));
  const [rightState, setRightState] = useState(() => createSideState(null, rightFighter));
  const [roundBanner, setRoundBanner] = useState(null); // { title, subtitle }
  const [superCutIn, setSuperCutIn] = useState(null); // { side, fighter, moveName }
  const [shakeLevel, setShakeLevel] = useState('none'); // 'none' | 'light' | 'heavy' | 'super'
  const [hitstop, setHitstop] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [usedPauseInMatch, setUsedPauseInMatch] = useState(false);
  const [justUnlockedFighter, setJustUnlockedFighter] = useState(null);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const [isResolvingTimeUp, setIsResolvingTimeUp] = useState(false);
  const [remainingSec, setRemainingSec] = useState(ARENA_MATCH_DURATION_SEC);
  const [finalSeconds, setFinalSeconds] = useState(0);
  const [winnerSide, setWinnerSide] = useState(null); // 'left' | 'right' | 'draw' | 'void'
  const [finishReason, setFinishReason] = useState('ko'); // 'ko' | 'timeup' | 'forfeit' | 'void_forfeit'
  const [stunNow, setStunNow] = useState(Date.now());
  const [matchRoundKey, setMatchRoundKey] = useState(0);
  const [bossFocused, setBossFocused] = useState(false);

  // Enforce unlock progress for P1 (1P/2P) and P2 (2P) in setup phase (skipped in balancedArena)
  useEffect(() => {
    if (balancedArena || isOnline || phase !== 'setup') return;
    if (!isFighterUnlocked(leftFighterId, arenaUnlocked)) {
      setLeftFighterId('rukai_warrior');
    }
    if (matchMode === '2p' && !isFighterUnlocked(rightFighterId, arenaUnlocked)) {
      setRightFighterId('rukai_maiden');
    }
  }, [arenaUnlocked, balancedArena, isOnline, leftFighterId, matchMode, phase, rightFighterId]);

  const fxRef = useRef(null);
  const aiProgressBarRef = useRef(null);
  const matchStartMsRef = useRef(0);
  const pausedAtMsRef = useRef(0);
  const pausedAccumMsRef = useRef(0);
  const lastPointerDownRef = useRef({ left: 0, right: 0 });
  const timeUpLockedRef = useRef(false);
  const matchRef = useRef({
    phase: 'setup',
    isPaused: false,
    left: createSideState(null),
    right: createSideState(null),
    aiNextActionAt: 0,
    aiDurationMs: 3900,
    aiStartedAt: 0,
    aiAccuracyBonus: 0,
    bossPressure: 0,
    leftQuestionShownAt: 0,
  });
  const timersRef = useRef([]);
  const onlineRewardedRef = useRef(false);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const toggleMute = () => {
    const next = soundEngine.toggleMute();
    setIsMuted(next);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted browsers
    }
  };

  const speakWord = useCallback(
    (word) => {
      if (!autoSpeak || isMuted || !word) return;
      soundEngine.speak(word, 'standard_us');
    },
    [autoSpeak, isMuted]
  );

  const triggerShake = useCallback(
    (level, duration = 220) => {
      setShakeLevel(level);
      scheduleTimeout(() => setShakeLevel('none'), duration);
    },
    [scheduleTimeout]
  );

  // Sync ref helper so all updates are explicit and never run side-effects inside React updaters
  const commitSideState = useCallback((side, nextState) => {
    if (side === 'left') {
      matchRef.current.left = nextState;
      setLeftState(nextState);
    } else {
      matchRef.current.right = nextState;
      setRightState(nextState);
    }
  }, []);

  const nextAiTargetTime = useCallback((fighter, options = {}) => {
    const aiCfg = fighter.ai || {};
    let baseMs = aiCfg.reactionMs ?? 3000;
    let minMs = aiCfg.minReactionMs ?? 900;
    if (matchMode === '1p' && !isOnline && fighter.tier === 'hard') {
      const pressure = Math.max(0, Math.min(1, matchRef.current.bossPressure || 0));
      if (pressure > 0) {
        baseMs = baseMs + (1500 - baseMs) * pressure;
        minMs = minMs + (1350 - minMs) * pressure;
      }
    }
    const rightMaxHp = matchRef.current.right?.maxHp || fighter.maxHp || ARENA_MAX_HP;
    const rightHpRatio = (matchRef.current.right?.hp ?? rightMaxHp) / rightMaxHp;

    if (aiCfg.enrageHpRatio && rightHpRatio <= aiCfg.enrageHpRatio && aiCfg.enrageSpeedMult) {
      baseMs *= aiCfg.enrageSpeedMult;
    }
    if (matchRef.current.right?.springFocused && fighter.special?.focusSpeedMult) {
      baseMs *= fighter.special.focusSpeedMult;
    }
    if (options.afterMiss && aiCfg.recoverySpeedMult) {
      baseMs *= aiCfg.recoverySpeedMult;
    }
    if (aiCfg.highComboSlowMs && (matchRef.current.right?.gauge ?? 0) >= COMBO_MILESTONES.heavy) {
      baseMs += aiCfg.highComboSlowMs;
    }

    const jitter = 1 + (Math.random() * 2 - 1) * (aiCfg.jitterRatio ?? 0.16);
    const dur = Math.max(Math.round(minMs), Math.round(baseMs * jitter));
    const now = performance.now();
    matchRef.current.aiStartedAt = now;
    matchRef.current.aiDurationMs = dur;
    matchRef.current.aiNextActionAt = now + dur;
  }, [isOnline, matchMode]);

  // ── Return to Setup (Reset Transient Visual & Match State) ──
  const returnToSetup = useCallback(
    (nextRightId = null) => {
      clearAllTimers();
      fxRef.current?.clear();
      if (nextRightId) {
        setRightFighterId(nextRightId);
      }
      matchRef.current.phase = 'setup';
      matchRef.current.isPaused = false;
      matchRef.current.aiAccuracyBonus = 0;
      matchRef.current.bossPressure = 0;
      matchRef.current.leftQuestionShownAt = 0;
      setBossFocused(false);
      timeUpLockedRef.current = false;
      setIsPaused(false);
      setUsedPauseInMatch(false);
      setJustUnlockedFighter(null);
      setIsLeaveConfirmOpen(false);
      setIsResolvingTimeUp(false);
      setHitstop(false);
      setSuperCutIn(null);
      setShakeLevel('none');
      setRoundBanner(null);
      setWinnerSide(null);
      setFinishReason('ko');
      setRemainingSec(ARENA_MATCH_DURATION_SEC);
      setPhase('setup');
    },
    [clearAllTimers]
  );

  // ── Start / Restart Match ──
  const startMatch = useCallback(() => {
    clearAllTimers();
    fxRef.current?.clear();
    soundEngine.init();
    soundEngine.click();
    setMatchRoundKey((k) => k + 1);

    const qLeft = buildArenaQuestion(activePool, normalizedWords, questionMode, null);
    const qRight = buildArenaQuestion(activePool, normalizedWords, questionMode, qLeft?.wordId);

    let effectiveRightFighter = rightFighter;
    if (balancedArena && matchMode === '1p' && !isOnline) {
      const candidates = PLAYABLE_FIGHTERS.filter((f) => f.id !== leftFighterId);
      const picked = candidates[Math.floor(Math.random() * candidates.length)] || PLAYABLE_FIGHTERS[0];
      setRightFighterId(picked.id);
      effectiveRightFighter = picked;
    }

    const isPvP = balancedArena || isOnline || matchMode === '2p';
    const initLeft = createSideState(qLeft, leftFighter, isPvP);
    const initRight = createSideState(qRight, effectiveRightFighter, isPvP);

    matchRef.current.phase = 'battle';
    matchRef.current.isPaused = false;
    matchRef.current.left = initLeft;
    matchRef.current.right = initRight;
    matchRef.current.aiAccuracyBonus = 0;
    matchRef.current.bossPressure = 0;
    matchRef.current.leftQuestionShownAt = 0;
    setBossFocused(false);
    onlineRewardedRef.current = false;
    timeUpLockedRef.current = false;
    matchStartMsRef.current = Date.now();
    pausedAtMsRef.current = 0;
    pausedAccumMsRef.current = 0;

    setLeftState(initLeft);
    setRightState(initRight);
    setPhase('battle');
    setIsPaused(false);
    setUsedPauseInMatch(false);
    setJustUnlockedFighter(null);
    setIsLeaveConfirmOpen(false);
    setIsResolvingTimeUp(false);
    setWinnerSide(null);
    setFinishReason('ko');
    setRemainingSec(ARENA_MATCH_DURATION_SEC);
    setFinalSeconds(0);
    setSuperCutIn(null);
    setHitstop(false);
    setShakeLevel('none');
    setRoundBanner({
      title: 'ROUND 1',
      subtitle: isZh ? '答對累積連擊・2 / 5 / 8 連發動必殺技！' : 'Build 2 / 5 / 8 Combos to Strike!',
    });

    scheduleTimeout(() => {
      setRoundBanner({ title: 'FIGHT!', subtitle: '' });
      soundEngine.powerUp();
      matchRef.current.leftQuestionShownAt = performance.now();
      if (matchMode === '1p') {
        nextAiTargetTime(effectiveRightFighter);
        if (qLeft?.en) speakWord(qLeft.en);
      }
      scheduleTimeout(() => setRoundBanner(null), 700);
    }, 850);
  }, [
    activePool,
    clearAllTimers,
    isZh,
    leftFighter,
    matchMode,
    nextAiTargetTime,
    normalizedWords,
    questionMode,
    rightFighter,
    scheduleTimeout,
    speakWord,
  ]);

  // ── Handle KO / Time-Up / Forfeit Sequence ──
  const triggerKoSequence = useCallback(
    (winSide, skipBroadcast = false, { reason = 'ko', syncSnapshot = null } = {}) => {
      if (matchRef.current.phase !== 'battle') return;
      matchRef.current.phase = 'ko';
      timeUpLockedRef.current = true;
      setIsResolvingTimeUp(false);

      // Zero-answer online forfeit guard: abort early quits cleanly without free +15 win farming
      let effectiveWinSide = winSide;
      let effectiveReason = reason;
      if (isOnline && (reason === 'forfeit' || reason === 'void_forfeit')) {
        const survCorrect =
          winSide === 'left'
            ? (matchRef.current.left?.correctCount ?? 0)
            : (matchRef.current.right?.correctCount ?? 0);
        if (winSide === 'void' || reason === 'void_forfeit' || survCorrect < 1) {
          effectiveWinSide = 'void';
          effectiveReason = 'void_forfeit';
        }
      }

      setFinishReason(effectiveReason);
      const isVoid = effectiveWinSide === 'void';
      const isDraw = effectiveWinSide === 'draw';
      const isNeutralEnd = isDraw || isVoid;
      const loseSide = effectiveWinSide === 'left' ? 'right' : 'left';
      const lockedSecs =
        effectiveReason === 'timeup'
          ? ARENA_MATCH_DURATION_SEC
          : Math.max(
              2,
              Math.min(
                ARENA_MATCH_DURATION_SEC,
                Math.round((Date.now() - matchStartMsRef.current - pausedAccumMsRef.current) / 1000)
              )
            );
      setFinalSeconds(lockedSecs);

      if (isOnline && !skipBroadcast && onlineSession?.channel) {
        try {
          onlineSession.channel.send({
            type: 'broadcast',
            event: 'arena-ko',
            payload: {
              senderId: onlineSession.myDeviceId,
              matchId: onlineSession.matchId || '',
              winnerIsSender: effectiveWinSide === 'left',
              winnerSide: isVoid
                ? 'void'
                : isDraw
                  ? 'draw'
                  : effectiveWinSide === 'left'
                    ? 'sender'
                    : 'receiver',
              reason: effectiveReason,
              ...(syncSnapshot ? { syncSnapshot } : {}),
            },
          });
        } catch {
          // Ignore network send error on KO
        }
      }

      setPhase('ko');
      setWinnerSide(effectiveWinSide);
      setIsLeaveConfirmOpen(false);
      setSuperCutIn(null);
      setHitstop(effectiveReason === 'ko');
      triggerShake(effectiveReason === 'ko' ? 'super' : 'light', 550);
      soundEngine.arcadeKo();
      if (effectiveReason === 'ko' && !isNeutralEnd) {
        fxRef.current?.spawnKoBurst(loseSide);
      }

      if (isNeutralEnd) {
        const lCur = matchRef.current.left;
        const rCur = matchRef.current.right;
        commitSideState('left', { ...lCur, pose: 'idle', dashPhase: 'none', hitFlash: false });
        commitSideState('right', { ...rCur, pose: 'idle', dashPhase: 'none', hitFlash: false });
      } else {
        const loseCur = matchRef.current[loseSide];
        commitSideState(loseSide, {
          ...loseCur,
          hp: effectiveReason === 'ko' ? 0 : loseCur.hp,
          pose: 'defeat',
          dashPhase: effectiveReason === 'ko' ? 'recoil' : 'none',
          hitFlash: effectiveReason === 'ko',
        });

        const winCur = matchRef.current[effectiveWinSide];
        commitSideState(effectiveWinSide, {
          ...winCur,
          pose: 'victory',
          dashPhase: 'none',
          chargeGlow: true,
        });
      }

      scheduleTimeout(() => {
        if (!isNeutralEnd && effectiveReason === 'ko') {
          const curLose = matchRef.current[loseSide];
          commitSideState(loseSide, {
            ...curLose,
            trailHp: 0,
            hitFlash: false,
          });
        }
        setHitstop(false);
      }, 260);
      scheduleTimeout(() => {
        matchRef.current.phase = 'result';
        setPhase('result');
        if (!isVoid) soundEngine.win();
        if (!isVoid && (effectiveWinSide === 'left' || matchMode === '2p' || isDraw)) {
          confetti({
            particleCount: isDraw ? 55 : 95,
            spread: 80,
            origin: { y: 0.58 },
          });
        }
        if (!isOnline && matchMode === '1p' && activeDailyAdventure?.task?.targetView === 'word-arena') {
          completeDailyAdventureTask?.(activeDailyAdventure.task.id, { skipDurationCheck: true });
        }
        if (
          !isOnline &&
          matchMode === '1p' &&
          effectiveWinSide === 'left' &&
          effectiveReason === 'ko' &&
          !usedPauseInMatch &&
          rightFighter?.role === 'beast'
        ) {
          unlockArenaFighter(rightFighter.id).then((res) => {
            if (res?.newlyUnlocked) {
              setJustUnlockedFighter(rightFighter);
            }
          });
        }
        if (isOnline && !onlineRewardedRef.current && typeof onlineSession?.onMatchFinish === 'function') {
          onlineRewardedRef.current = true;
          const outcome = isVoid
            ? 'void'
            : isDraw
              ? 'draw'
              : effectiveWinSide === 'left'
                ? 'win'
                : 'lose';
          onlineSession.onMatchFinish(outcome);
        }
      }, 1250);
    },
    [commitSideState, isOnline, matchMode, onlineSession, rightFighter, scheduleTimeout, triggerShake, unlockArenaFighter, usedPauseInMatch]
  );

  // ── Apply Attack / Damage / Animation Sequence ──
  const executeComboAttack = useCallback(
    (attackerSide, tier, newCombo, _newGauge, netOverrides = null) => {
      const defenderSide = attackerSide === 'left' ? 'right' : 'left';
      const attackerFighter = attackerSide === 'left' ? leftFighter : rightFighter;
      const defenderFighter = defenderSide === 'left' ? leftFighter : rightFighter;
      const moveLabel = isZh
        ? attackerFighter.moves[tier].zh
        : attackerFighter.moves[tier].en;

      const applyHitImpact = (poseAtk, poseDef, dashType, shakeType, fxFn) => {
        const latestAtt = matchRef.current[attackerSide];
        const latestDef = matchRef.current[defenderSide];
        const nowTs = Date.now();

        // 1. Compute base + attacker special damage
        const isPvP = balancedArena || isOnline || matchMode === '2p';
        let rawDamage = getCombatStats(attackerFighter, isPvP).damage?.[tier] ?? ARENA_DAMAGE[tier];
        if (attackerFighter.special?.id === 'flame_enrage' && latestAtt.enraged) {
          rawDamage = Math.round(rawDamage * (attackerFighter.special.enrageDamageMult || 1.5));
        }
        let nextTitanStacks = latestAtt.titanStacks || 0;
        if (attackerFighter.special?.id === 'titan_stack') {
          rawDamage = Math.round(
            rawDamage * Math.pow(attackerFighter.special.stackMult || 1.05, nextTitanStacks)
          );
          nextTitanStacks += 1;
        }

        // 2. Compute defender mitigation (Squirrel airborne / Boar iron_guard)
        let dodged = false;
        let finalDamage = rawDamage;
        if (netOverrides && typeof netOverrides.damage === 'number') {
          finalDamage = netOverrides.damage;
          dodged = Boolean(netOverrides.dodged);
        } else {
          if (defenderFighter.special?.id === 'airborne_glide' && latestDef.airborne) {
            if (Math.random() < (defenderFighter.special.dodgeChance || 0.2)) {
              dodged = true;
              finalDamage = 0;
            } else {
              finalDamage = Math.round(rawDamage * (defenderFighter.special.damageMult || 0.5));
            }
          }
          if (!dodged && defenderFighter.special?.id === 'iron_guard' && nowTs < (latestDef.shieldUntil || 0)) {
            finalDamage = Math.round(finalDamage * (defenderFighter.special.damageMult || 0.5));
          }
        }

        const nextDefHp = Math.max(0, latestDef.hp - finalDamage);

        // 3. Attacker special triggers (Deer heal, Squirrel airborne, Boar shield, Viper drain/poison)
        let nextAttHp = latestAtt.hp;
        let nextAttTrailHp = latestAtt.trailHp;
        let attSpecialBanner = `${moveLabel}!`;
        let nextAttAirborne = latestAtt.airborne;
        let nextAttShieldUntil = latestAtt.shieldUntil || 0;

        if (attackerFighter.special?.id === 'spring_heal' && tier === 'super') {
          const heal = attackerFighter.special.healAmount || 800;
          nextAttHp = Math.min(latestAtt.maxHp, latestAtt.hp + heal);
          nextAttTrailHp = Math.max(latestAtt.trailHp, nextAttHp);
          attSpecialBanner = `${moveLabel} +${heal} HP!`;
        }
        if (attackerFighter.special?.id === 'airborne_glide' && tier === 'super' && !nextAttAirborne) {
          nextAttAirborne = true;
          attSpecialBanner = isZh ? `${moveLabel}・起飛！` : `${moveLabel} AIRBORNE!`;
        }
        if (attackerFighter.special?.id === 'iron_guard' && tier === 'heavy') {
          nextAttShieldUntil = nowTs + (attackerFighter.special.shieldDurationMs || 6000);
          attSpecialBanner = isZh ? `${moveLabel}・舉盾！` : `${moveLabel} GUARD!`;
        }

        // Defender state mutations
        let nextDefAirborne = latestDef.airborne;
        let nextDefShieldUntil = latestDef.shieldUntil || 0;
        let nextDefShieldHpTriggered = latestDef.shieldHpTriggered;
        let nextDefSpringFocused = latestDef.springFocused;
        let nextDefEnraged = latestDef.enraged;
        let nextDefGauge = latestDef.gauge;
        let nextDefPoisonTicks = latestDef.poisonTicks || 0;
        let defBanner = dodged ? (isZh ? '閃避 DODGE!' : 'DODGE!') : latestDef.bannerText;

        if (tier === 'super' && defenderFighter.special?.id === 'spring_heal') {
          nextDefSpringFocused = true;
        }
        if (tier === 'super' && defenderFighter.special?.id === 'airborne_glide' && !nextDefAirborne) {
          nextDefAirborne = true;
        }
        if (
          defenderFighter.special?.id === 'iron_guard' &&
          !nextDefShieldHpTriggered &&
          nextDefHp > 0 &&
          nextDefHp <= latestDef.maxHp * (defenderFighter.special.hpTriggerRatio || 0.6)
        ) {
          nextDefShieldHpTriggered = true;
          nextDefShieldUntil = nowTs + (defenderFighter.special.shieldDurationMs || 6000);
        }
        if (
          defenderFighter.special?.id === 'flame_enrage' &&
          nextDefHp > 0 &&
          nextDefHp <= latestDef.maxHp * (defenderFighter.special.enrageHpRatio || 0.45)
        ) {
          nextDefEnraged = true;
        }

        if (attackerFighter.special?.id === 'viper_venom') {
          if (tier === 'heavy') {
            nextDefGauge = Math.max(0, nextDefGauge - (attackerFighter.special.heavyDrainGauge || 1));
            attSpecialBanner = isZh ? `${moveLabel} 削氣-1!` : `${moveLabel} -1 GAUGE!`;
          } else if (tier === 'super') {
            nextDefPoisonTicks = attackerFighter.special.poisonDurationSec || 5;
            attSpecialBanner = isZh ? `${moveLabel} 毒霧!` : `${moveLabel} POISON!`;
          }
        }

        commitSideState(attackerSide, {
          ...latestAtt,
          hp: nextAttHp,
          trailHp: nextAttTrailHp,
          pose: poseAtk,
          dashPhase: dashType,
          hitFlash: false,
          chargeGlow: true,
          airborne: nextAttAirborne,
          shieldUntil: nextAttShieldUntil,
          titanStacks: nextTitanStacks,
          bannerText: attSpecialBanner,
          bannerTone: tier,
        });

        commitSideState(defenderSide, {
          ...latestDef,
          hp: nextDefHp,
          gauge: nextDefGauge,
          pose: nextDefHp <= 0 ? 'defeat' : dodged ? 'idle' : poseDef,
          dashPhase: dodged ? 'none' : 'recoil',
          hitFlash: !dodged,
          airborne: nextDefAirborne,
          shieldUntil: nextDefShieldUntil,
          shieldHpTriggered: nextDefShieldHpTriggered,
          springFocused: nextDefSpringFocused,
          enraged: nextDefEnraged,
          poisonTicks: nextDefPoisonTicks,
          bannerText: dodged ? defBanner : latestDef.bannerText,
          bannerTone: dodged ? 'charge' : latestDef.bannerTone,
        });

        // Delayed trailing red HP drain
        scheduleTimeout(() => {
          const curDef = matchRef.current[defenderSide];
          commitSideState(defenderSide, {
            ...curDef,
            trailHp: nextDefHp,
            hitFlash: false,
          });
        }, 120);

        if (!dodged) {
          fxFn(finalDamage);
          triggerShake(shakeType, tier === 'super' ? 420 : tier === 'heavy' ? 280 : 170);
        }

        if (nextDefHp <= 0) {
          triggerKoSequence(attackerSide);
          return;
        }

        const recoverMs = tier === 'super' ? 620 : tier === 'heavy' ? 480 : 340;
        scheduleTimeout(() => {
          if (matchRef.current.phase !== 'battle') return;
          const a = matchRef.current[attackerSide];
          commitSideState(attackerSide, {
            ...a,
            pose: 'idle',
            dashPhase: 'none',
            chargeGlow: false,
            bannerText: '',
          });
          const d = matchRef.current[defenderSide];
          commitSideState(defenderSide, {
            ...d,
            pose: 'idle',
            dashPhase: 'none',
            hitFlash: false,
            bannerText: d.bannerText === defBanner && dodged ? '' : d.bannerText,
          });
        }, recoverMs);
      };

      if (tier === 'light') {
        soundEngine.arcadeHitLight();
        applyHitImpact('atk_light', 'hit_light', 'light', 'light', (dmg) => {
          fxRef.current?.spawnLightHit(attackerSide, attackerFighter.accentHex, dmg);
        });
      } else if (tier === 'heavy') {
        soundEngine.arcadeHitHeavy();
        setHitstop(true);
        scheduleTimeout(() => setHitstop(false), 90);
        applyHitImpact('atk_heavy', 'hit_heavy', 'heavy', 'heavy', (dmg) => {
          fxRef.current?.spawnHeavySlash(attackerSide, attackerFighter.accentHex, dmg);
        });
      } else if (tier === 'super') {
        // 8-Combo Dramatic Cut-In -> Full-screen dash thrust
        soundEngine.arcadeSuperCutIn();
        setSuperCutIn({
          side: attackerSide,
          fighter: attackerFighter,
          moveName: moveLabel,
        });
        const attSnap = matchRef.current[attackerSide];
        commitSideState(attackerSide, {
          ...attSnap,
          supersUsed: attSnap.supersUsed + 1,
          chargeGlow: true,
          bannerText: `${newCombo} COMBO MAX!`,
          bannerTone: 'super',
        });

        scheduleTimeout(() => {
          setSuperCutIn(null);
          if (matchRef.current.phase !== 'battle') return;
          soundEngine.arcadeHitHeavy();
          setHitstop(true);
          scheduleTimeout(() => setHitstop(false), 120);
          applyHitImpact('atk_super', 'hit_heavy', 'super', 'super', (dmg) => {
            fxRef.current?.spawnSuperBeam(attackerSide, attackerFighter.glowHex, dmg);
          });
        }, 620);
      }
    },
    [commitSideState, isZh, leftFighter, rightFighter, scheduleTimeout, triggerKoSequence, triggerShake]
  );

  // ── Handle Side Answer (Human P1/P2 or AI) ──
  const handleSideResult = useCallback(
    (side, isCorrect, isHuman = true) => {
      if (matchRef.current.phase !== 'battle' || matchRef.current.isPaused) return;
      if (isHuman && timeUpLockedRef.current) return;
      const cur = matchRef.current[side];
      if (isHuman && Date.now() < cur.stunUntil) return;

      const fighter = side === 'left' ? leftFighter : rightFighter;
      const nextQuestion = isHuman
        ? buildArenaQuestion(activePool, normalizedWords, questionMode, cur.question?.wordId)
        : cur.question;

      if (isHuman && side === 'left' && matchMode === '1p' && !isOnline) {
        const nowPerf = performance.now();
        const prevShown = matchRef.current.leftQuestionShownAt || nowPerf;
        const answerMs = Math.max(0, nowPerf - prevShown);
        matchRef.current.leftQuestionShownAt = nowPerf;
        if (rightFighter.tier === 'hard') {
          let nextPressure = matchRef.current.bossPressure || 0;
          if (isCorrect) {
            if (answerMs < 1100) {
              nextPressure = Math.min(1, nextPressure + 0.3);
            } else if (answerMs < 1600) {
              nextPressure = Math.min(1, nextPressure + 0.15);
            } else if (answerMs > 2200) {
              nextPressure = Math.max(0, nextPressure - 0.18);
            }
          } else {
            nextPressure = Math.max(0, nextPressure - 0.18);
          }
          matchRef.current.bossPressure = nextPressure;
          setBossFocused(nextPressure >= 0.5);
        }
      }

      if (isCorrect) {
        const newCombo = cur.combo + 1;
        const rawGauge = (cur.gauge % COMBO_MILESTONES.super) + 1;
        const hitTier =
          rawGauge === COMBO_MILESTONES.light
            ? 'light'
            : rawGauge === COMBO_MILESTONES.heavy
              ? 'heavy'
              : rawGauge === COMBO_MILESTONES.super
                ? 'super'
                : 'charge';
        // Reset gauge immediately upon triggering 8-hit Super so Q9+ during animation charges cleanly from 0->1
        const nextGauge = hitTier === 'super' ? 0 : rawGauge;

        // Female Warrior: heal on every correct answer (capped at maxHp)
        let nextHp = cur.hp;
        let nextTrailHp = cur.trailHp;
        let healOnHit = 0;
        if (fighter.special?.id === 'lily_blessing' && cur.hp > 0 && cur.hp < cur.maxHp) {
          healOnHit = getCombatStats(fighter, balancedArena || isOnline || matchMode === '2p').healOnHit || 35;
          nextHp = Math.min(cur.maxHp, cur.hp + healOnHit);
          nextTrailHp = Math.max(cur.trailHp, nextHp);
        }

        // Female Warrior: 20% chance on non-skill hit to drain 1 enemy gauge
        const otherSide = side === 'left' ? 'right' : 'left';
        const otherFighter = otherSide === 'left' ? leftFighter : rightFighter;
        const otherCur = matchRef.current[otherSide];
        let drainGauge = 0;
        if (
          hitTier === 'charge' &&
          fighter.special?.id === 'lily_blessing' &&
          otherCur.gauge > 0 &&
          Math.random() < (fighter.special.drainChance || 0.2)
        ) {
          drainGauge = fighter.special.drainGauge || 1;
        }

        // Male Warrior: +50 thrust damage on non-skill correct answer
        let thrustDmg = 0;
        let thrustDodged = false;
        if (hitTier === 'charge' && fighter.special?.id === 'quick_thrust') {
          let rawThrust = getCombatStats(fighter, balancedArena || isOnline || matchMode === '2p').thrustDamage || fighter.special.thrustDamage || 50;
          if (otherFighter.special?.id === 'airborne_glide' && otherCur.airborne) {
            if (Math.random() < (otherFighter.special.dodgeChance || 0.2)) {
              thrustDodged = true;
              rawThrust = 0;
            } else {
              rawThrust = Math.round(rawThrust * (otherFighter.special.damageMult || 0.5));
            }
          }
          if (!thrustDodged && otherFighter.special?.id === 'iron_guard' && Date.now() < (otherCur.shieldUntil || 0)) {
            rawThrust = Math.round(rawThrust * (otherFighter.special.damageMult || 0.5));
          }
          thrustDmg = rawThrust;
        }

        let chargeBanner = `POWER +1 (${newCombo})`;
        if (hitTier === 'charge') {
          if (thrustDmg > 0) {
            chargeBanner = isZh ? `突刺 -${thrustDmg}!` : `THRUST -${thrustDmg}!`;
          } else if (thrustDodged) {
            chargeBanner = isZh ? '閃避!' : 'DODGED!';
          } else if (drainGauge > 0) {
            chargeBanner = isZh ? `削氣 -${drainGauge}!` : `DRAIN -${drainGauge}!`;
          } else if (healOnHit > 0) {
            chargeBanner = `+${healOnHit} HP`;
          }
        }

        const nextState = {
          ...cur,
          hp: nextHp,
          trailHp: nextTrailHp,
          combo: newCombo,
          gauge: nextGauge,
          maxCombo: Math.max(cur.maxCombo, newCombo),
          correctCount: cur.correctCount + 1,
          question: nextQuestion,
          hitFlash: false,
          chargeGlow: true,
          pose: hitTier === 'charge' && thrustDmg > 0 ? 'atk_light' : cur.pose,
          bannerText: hitTier !== 'charge' ? cur.bannerText : chargeBanner,
          bannerTone: 'charge',
        };
        commitSideState(side, nextState);

        if (hitTier === 'charge' && (thrustDmg > 0 || drainGauge > 0)) {
          const nextOtherHp = Math.max(0, otherCur.hp - thrustDmg);
          const nextOtherGauge = Math.max(0, otherCur.gauge - drainGauge);
          let nextOtherShieldUntil = otherCur.shieldUntil || 0;
          let nextOtherShieldHpTriggered = otherCur.shieldHpTriggered;
          if (
            otherFighter.special?.id === 'iron_guard' &&
            !nextOtherShieldHpTriggered &&
            nextOtherHp > 0 &&
            nextOtherHp <= otherCur.maxHp * (otherFighter.special.hpTriggerRatio || 0.6)
          ) {
            nextOtherShieldHpTriggered = true;
            nextOtherShieldUntil = Date.now() + (otherFighter.special.shieldDurationMs || 6000);
          }
          let nextOtherEnraged = otherCur.enraged;
          if (
            otherFighter.special?.id === 'flame_enrage' &&
            nextOtherHp > 0 &&
            nextOtherHp <= otherCur.maxHp * (otherFighter.special.enrageHpRatio || 0.45)
          ) {
            nextOtherEnraged = true;
          }
          commitSideState(otherSide, {
            ...otherCur,
            hp: nextOtherHp,
            trailHp: thrustDmg > 0 ? nextOtherHp : otherCur.trailHp,
            gauge: nextOtherGauge,
            shieldUntil: nextOtherShieldUntil,
            shieldHpTriggered: nextOtherShieldHpTriggered,
            enraged: nextOtherEnraged,
            hitFlash: thrustDmg > 0,
          });
          if (thrustDmg > 0) {
            fxRef.current?.spawnLightHit(side, fighter.accentHex, thrustDmg);
            if (nextOtherHp <= 0) {
              triggerKoSequence(side);
              return;
            }
          }
        }

        if (isHuman && (matchMode === '1p' || isOnline) && nextQuestion?.en) {
          scheduleTimeout(() => speakWord(nextQuestion.en), 120);
        }

        if (isOnline && side === 'left' && onlineSession?.channel) {
          try {
            onlineSession.channel.send({
              type: 'broadcast',
              event: 'arena-action',
              payload: {
                senderId: onlineSession.myDeviceId,
                matchId: onlineSession.matchId || '',
                kind: hitTier,
                combo: newCombo,
                gauge: nextGauge,
                correctCount: nextState.correctCount,
                healOnHit,
                drainGauge,
                thrustDmg,
                thrustDodged,
              },
            });
          } catch {
            // Ignore transient broadcast errors
          }
        }

        if (hitTier !== 'charge') {
          executeComboAttack(side, hitTier, newCombo, nextGauge);
        } else {
          soundEngine.arcadeCharge(nextGauge);
          fxRef.current?.spawnCharge(side, fighter.glowHex);
          scheduleTimeout(() => {
            if (matchRef.current.phase !== 'battle') return;
            const latest = matchRef.current[side];
            if (latest.pose === 'idle' || latest.pose === 'atk_light') {
              commitSideState(side, { ...latest, pose: 'idle', chargeGlow: false, bannerText: '' });
            }
            if (thrustDmg > 0) {
              const latestOther = matchRef.current[otherSide];
              if (latestOther.hitFlash) {
                commitSideState(otherSide, { ...latestOther, hitFlash: false });
              }
            }
          }, 320);
        }
      } else {
        // Wrong answer -> Combo break + stun (AI bosses can keep partial combo via hidden missGaugePenalty)
        if (isHuman) soundEngine.wrong();
        const stunEnd = isHuman ? Date.now() + ARENA_WRONG_STUN_MS : 0;
        const aiPenalty = !isHuman && typeof fighter.ai?.missGaugePenalty === 'number'
          ? fighter.ai.missGaugePenalty
          : null;
        const nextCombo = aiPenalty !== null ? Math.max(0, cur.combo - aiPenalty) : 0;
        const nextGauge = aiPenalty !== null ? Math.max(0, cur.gauge - aiPenalty) : 0;
        commitSideState(side, {
          ...cur,
          combo: nextCombo,
          gauge: nextGauge,
          wrongCount: cur.wrongCount + 1,
          stunUntil: stunEnd,
          hitFlash: false,
          chargeGlow: false,
          bannerText: isHuman ? 'BREAK!' : isZh ? '神獸失誤！' : 'BEAST MISS!',
          bannerTone: 'miss',
          question: nextQuestion,
        });
        if (isOnline && side === 'left' && onlineSession?.channel) {
          try {
            onlineSession.channel.send({
              type: 'broadcast',
              event: 'arena-action',
              payload: {
                senderId: onlineSession.myDeviceId,
                matchId: onlineSession.matchId || '',
                kind: 'miss',
                combo: 0,
                gauge: 0,
              },
            });
          } catch {
            // Ignore transient broadcast errors
          }
        }
        if (isHuman && (matchMode === '1p' || isOnline) && nextQuestion?.en) {
          scheduleTimeout(() => speakWord(nextQuestion.en), 220);
        }
        scheduleTimeout(() => {
          if (matchRef.current.phase !== 'battle') return;
          const latest = matchRef.current[side];
          commitSideState(side, { ...latest, bannerText: '' });
        }, ARENA_WRONG_STUN_MS);
      }
    },
    [
      activePool,
      commitSideState,
      executeComboAttack,
      isOnline,
      isZh,
      leftFighter,
      matchMode,
      normalizedWords,
      onlineSession,
      questionMode,
      rightFighter,
      scheduleTimeout,
      speakWord,
    ]
  );

  // ── Online 1v1 Session Auto-Start & Incoming Broadcast Handler ──
  useEffect(() => {
    if (!isOnline || !onlineSession) return undefined;
    if (onlineSession.incomingRef) {
      onlineSession.incomingRef.current = {
        onAction: (payload) => {
          if (!payload || payload.senderId === onlineSession.myDeviceId) return;
          if (onlineSession.matchId && payload.matchId !== onlineSession.matchId) return;
          if (onlineSession.opponentDeviceId && payload.senderId && payload.senderId !== onlineSession.opponentDeviceId) return;
          if (matchRef.current.phase !== 'battle') return;
          const cur = matchRef.current.right;
          if (payload.kind === 'miss') {
            commitSideState('right', {
              ...cur,
              combo: 0,
              gauge: 0,
              chargeGlow: false,
              bannerText: 'BREAK!',
              bannerTone: 'miss',
            });
            scheduleTimeout(() => {
              if (matchRef.current.phase !== 'battle') return;
              const latest = matchRef.current.right;
              commitSideState('right', { ...latest, bannerText: '' });
            }, ARENA_WRONG_STUN_MS);
            return;
          }

          const rawGauge = payload.gauge ?? ((cur.gauge % COMBO_MILESTONES.super) + 1);
          const incomingGauge = payload.kind === 'super' ? 0 : rawGauge;
          const healOnHit = Number(payload.healOnHit) || 0;
          const nextRightHp = healOnHit > 0 ? Math.min(cur.maxHp, cur.hp + healOnHit) : cur.hp;
          const thrustDmg = Number(payload.thrustDmg) || 0;
          const drainGauge = Number(payload.drainGauge) || 0;

          const nextState = {
            ...cur,
            hp: nextRightHp,
            trailHp: healOnHit > 0 ? Math.max(cur.trailHp, nextRightHp) : cur.trailHp,
            combo: payload.combo ?? cur.combo + 1,
            gauge: incomingGauge,
            correctCount: payload.correctCount ?? cur.correctCount + 1,
            maxCombo: Math.max(cur.maxCombo, payload.combo ?? cur.combo + 1),
            chargeGlow: true,
            pose: payload.kind === 'charge' && thrustDmg > 0 ? 'atk_light' : cur.pose,
          };
          commitSideState('right', nextState);

          if (payload.kind === 'charge' && (thrustDmg > 0 || drainGauge > 0)) {
            const leftCur = matchRef.current.left;
            const nextLeftHp = Math.max(0, leftCur.hp - thrustDmg);
            const nextLeftGauge = Math.max(0, leftCur.gauge - drainGauge);
            commitSideState('left', {
              ...leftCur,
              hp: nextLeftHp,
              trailHp: thrustDmg > 0 ? nextLeftHp : leftCur.trailHp,
              gauge: nextLeftGauge,
              hitFlash: thrustDmg > 0,
            });
            if (thrustDmg > 0) {
              fxRef.current?.spawnLightHit('right', rightFighter.accentHex, thrustDmg);
              if (nextLeftHp <= 0) {
                triggerKoSequence('right', true);
                return;
              }
            }
          }

          if (payload.kind === 'light' || payload.kind === 'heavy' || payload.kind === 'super') {
            executeComboAttack('right', payload.kind, nextState.combo, incomingGauge);
          } else {
            soundEngine.arcadeCharge(incomingGauge);
            fxRef.current?.spawnCharge('right', rightFighter.glowHex);
            scheduleTimeout(() => {
              if (matchRef.current.phase !== 'battle') return;
              const latest = matchRef.current.right;
              if (latest.pose === 'idle' || latest.pose === 'atk_light') {
                commitSideState('right', { ...latest, pose: 'idle', chargeGlow: false });
              }
              if (thrustDmg > 0) {
                const latestLeft = matchRef.current.left;
                if (latestLeft.hitFlash) {
                  commitSideState('left', { ...latestLeft, hitFlash: false });
                }
              }
            }, 300);
          }
        },
        onKo: (payload) => {
          if (!payload || payload.senderId === onlineSession.myDeviceId) return;
          if (onlineSession.matchId && payload.matchId !== onlineSession.matchId) return;
          if (onlineSession.opponentDeviceId && payload.senderId && payload.senderId !== onlineSession.opponentDeviceId) return;
          if (payload.syncSnapshot) {
            const snap = payload.syncSnapshot;
            const curLeft = matchRef.current.left;
            const curRight = matchRef.current.right;
            commitSideState('left', {
              ...curLeft,
              hp: typeof snap.receiverHp === 'number' ? snap.receiverHp : curLeft.hp,
              trailHp: typeof snap.receiverHp === 'number' ? snap.receiverHp : curLeft.trailHp,
              correctCount: typeof snap.receiverCorrect === 'number' ? snap.receiverCorrect : curLeft.correctCount,
              maxCombo: typeof snap.receiverMaxCombo === 'number' ? snap.receiverMaxCombo : curLeft.maxCombo,
            });
            commitSideState('right', {
              ...curRight,
              hp: typeof snap.senderHp === 'number' ? snap.senderHp : curRight.hp,
              trailHp: typeof snap.senderHp === 'number' ? snap.senderHp : curRight.trailHp,
              correctCount: typeof snap.senderCorrect === 'number' ? snap.senderCorrect : curRight.correctCount,
              maxCombo: typeof snap.senderMaxCombo === 'number' ? snap.senderMaxCombo : curRight.maxCombo,
            });
          }
          const resolvedSide =
            payload.winnerSide === 'void'
              ? 'void'
              : payload.winnerSide === 'draw'
                ? 'draw'
                : payload.winnerSide === 'sender'
                  ? 'right'
                  : payload.winnerSide === 'receiver'
                    ? 'left'
                    : payload.winnerIsSender
                      ? 'right'
                      : 'left';
          triggerKoSequence(resolvedSide, true, { reason: payload.reason || 'ko' });
        },
        onOpponentLeft: () => {
          if (timeUpLockedRef.current || matchRef.current.phase !== 'battle') return;
          triggerKoSequence('left', true, { reason: 'forfeit' });
        },
      };
    }

    // Initialize online battle automatically on mount
    if (matchRef.current.phase !== 'battle' && !matchRef.current.left.question) {
      startMatch();
    }
    return () => {
      if (onlineSession.incomingRef) {
        onlineSession.incomingRef.current = null;
      }
    };
  }, [
    commitSideState,
    executeComboAttack,
    isOnline,
    onlineSession,
    rightFighter.glowHex,
    scheduleTimeout,
    startMatch,
    triggerKoSequence,
  ]);

  // ── Keyboard Controls (1P: A/S/D/F or 1/2/3/4, 2P: A/S/D/F vs J/K/L/;) ──
  useEffect(() => {
    const onKeyDown = (e) => {
      if (matchRef.current.phase !== 'battle' || matchRef.current.isPaused || timeUpLockedRef.current) return;
      const key = e.key.toLowerCase();
      if (key in P1_KEY_MAP) {
        e.preventDefault();
        const opt = matchRef.current.left.question?.options?.[P1_KEY_MAP[key]];
        if (opt) handleSideResult('left', opt.isCorrect, true);
      } else if (matchMode === '2p' && key in P2_KEY_MAP) {
        e.preventDefault();
        const opt = matchRef.current.right.question?.options?.[P2_KEY_MAP[key]];
        if (opt) handleSideResult('right', opt.isCorrect, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSideResult, matchMode]);

  // ── 90s Countdown Match Clock, 1s Regen/Poison Tick & Stun Refresh ──
  useEffect(() => {
    if (phase !== 'battle' || isPaused) return undefined;
    let tickCount = 0;
    const id = setInterval(() => {
      if (matchRef.current.phase !== 'battle' || matchRef.current.isPaused) return;
      tickCount += 1;
      const nowMs = Date.now();
      const activeElapsedMs = Math.max(
        0,
        nowMs - matchStartMsRef.current - pausedAccumMsRef.current
      );
      const nextRem = Math.max(0, ARENA_MATCH_DURATION_SEC - Math.floor(activeElapsedMs / 1000));
      setRemainingSec(nextRem);
      setStunNow(nowMs);

      // Every 1s (4 x 250ms): apply Female Warrior +10/s regen & Viper -100/s poison (offsetting to -90/s)
      if (tickCount % 4 === 0 && !timeUpLockedRef.current) {
        const sides = [
          ['left', leftFighter],
          ['right', rightFighter],
        ];
        for (const [sName, fObj] of sides) {
          const curS = matchRef.current[sName];
          if (!curS || curS.hp <= 0) continue;
          let delta = 0;
          let nextPoison = curS.poisonTicks || 0;
          if (fObj.special?.id === 'lily_blessing' && nowMs >= (curS.stunUntil || 0)) {
            delta += getCombatStats(fObj, balancedArena || isOnline || matchMode === '2p').regenPerSec || 10;
          }
          if (nextPoison > 0) {
            delta -= 100;
            nextPoison -= 1;
          }
          if (delta !== 0 || nextPoison !== (curS.poisonTicks || 0)) {
            const nextHp = Math.max(0, Math.min(curS.maxHp, curS.hp + delta));
            let nextEnraged = curS.enraged;
            if (
              fObj.special?.id === 'flame_enrage' &&
              nextHp > 0 &&
              nextHp <= curS.maxHp * (fObj.special.enrageHpRatio || 0.45)
            ) {
              nextEnraged = true;
            }
            commitSideState(sName, {
              ...curS,
              hp: nextHp,
              trailHp: delta > 0 ? Math.max(curS.trailHp, nextHp) : nextHp,
              poisonTicks: nextPoison,
              enraged: nextEnraged,
            });
            if (nextHp <= 0) {
              triggerKoSequence(sName === 'left' ? 'right' : 'left');
              return;
            }
          }
        }
      }

      if (nextRem <= 0) {
        if (!isOnline) {
          const leftHp = matchRef.current.left?.hp ?? 0;
          const rightHp = matchRef.current.right?.hp ?? 0;
          const winSide = leftHp > rightHp ? 'left' : rightHp > leftHp ? 'right' : 'draw';
          triggerKoSequence(winSide, false, { reason: 'timeup' });
        } else if (!timeUpLockedRef.current) {
          // Lock answers immediately and let Host referee after 700ms so late-arriving 89.x hits apply uniformly
          timeUpLockedRef.current = true;
          setIsResolvingTimeUp(true);
          if (onlineSession?.isHost) {
            scheduleTimeout(() => {
              if (matchRef.current.phase !== 'battle') return;
              const lCur = matchRef.current.left;
              const rCur = matchRef.current.right;
              const winSide = lCur.hp > rCur.hp ? 'left' : rCur.hp > lCur.hp ? 'right' : 'draw';
              triggerKoSequence(winSide, false, {
                reason: 'timeup',
                syncSnapshot: {
                  senderHp: lCur.hp,
                  receiverHp: rCur.hp,
                  senderCorrect: lCur.correctCount,
                  receiverCorrect: rCur.correctCount,
                  senderMaxCombo: lCur.maxCombo,
                  receiverMaxCombo: rCur.maxCombo,
                },
              });
            }, 700);
          } else {
            // Guest safety fallback ONLY if Host dropped right at 00:00
            scheduleTimeout(() => {
              if (matchRef.current.phase !== 'battle') return;
              const lCur = matchRef.current.left;
              const rCur = matchRef.current.right;
              const winSide = lCur.hp > rCur.hp ? 'left' : rCur.hp > lCur.hp ? 'right' : 'draw';
              triggerKoSequence(winSide, true, { reason: 'timeup' });
            }, 3500);
          }
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [commitSideState, isOnline, isPaused, leftFighter, onlineSession?.isHost, phase, rightFighter, scheduleTimeout, triggerKoSequence]);

  // ── 1P Beast AI Loop (direct DOM width update for 60fps smoothness) ──
  useEffect(() => {
    if (phase !== 'battle' || matchMode !== '1p' || isPaused) return undefined;

    let rafId = null;
    const tick = () => {
      if (matchRef.current.phase !== 'battle' || matchRef.current.isPaused) return;
      const now = performance.now();
      const total = Math.max(1, matchRef.current.aiDurationMs);
      const elapsed = Math.max(0, now - matchRef.current.aiStartedAt);
      const pct = Math.min(100, (elapsed / total) * 100);
      if (aiProgressBarRef.current) {
        aiProgressBarRef.current.style.width = `${pct.toFixed(1)}%`;
      }

      if (now >= matchRef.current.aiNextActionAt) {
        const aiCfg = rightFighter.ai || {};
        const rawBaseAcc = aiCfg.baseAccuracy ?? (1 - (aiCfg.errorRate ?? 0.32));
        const pressure =
          matchMode === '1p' && !isOnline && rightFighter.tier === 'hard'
            ? Math.max(0, Math.min(1, matchRef.current.bossPressure || 0))
            : 0;
        const baseAcc =
          pressure > 0 ? rawBaseAcc + (0.9 - rawBaseAcc) * pressure : rawBaseAcc;
        const maxAcc = aiCfg.maxAccuracy ?? 0.95;
        const rightMaxHp = matchRef.current.right?.maxHp || rightFighter.maxHp || ARENA_MAX_HP;
        const hpRatio = (matchRef.current.right?.hp ?? rightMaxHp) / rightMaxHp;
        const enrageAcc =
          aiCfg.enrageHpRatio && hpRatio <= aiCfg.enrageHpRatio
            ? (aiCfg.enrageAccuracyBonus ?? 0)
            : 0;
        const focusAcc =
          matchRef.current.right?.springFocused && rightFighter.special?.focusAccBonus
            ? rightFighter.special.focusAccBonus
            : 0;
        const effectiveAcc = Math.min(
          maxAcc,
          baseAcc + (matchRef.current.aiAccuracyBonus || 0) + enrageAcc + focusAcc
        );
        const aiSuccess = Math.random() < effectiveAcc;

        if (!aiSuccess) {
          matchRef.current.aiAccuracyBonus = Math.min(
            Math.max(0, maxAcc - baseAcc),
            (matchRef.current.aiAccuracyBonus || 0) + (aiCfg.missBoost ?? 0.1)
          );
          nextAiTargetTime(rightFighter, { afterMiss: true });
        } else {
          const nextGauge =
            ((matchRef.current.right?.gauge ?? 0) % COMBO_MILESTONES.super) + 1;
          if (nextGauge === COMBO_MILESTONES.super) {
            matchRef.current.aiAccuracyBonus = 0;
          }
          nextAiTargetTime(rightFighter, { afterMiss: false });
        }

        handleSideResult('right', aiSuccess, false);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [handleSideResult, isPaused, matchMode, nextAiTargetTime, phase, rightFighter]);

  const formattedClock = useMemo(() => {
    const mins = Math.floor(remainingSec / 60);
    const secs = remainingSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [remainingSec]);

  const toggleUnit = (unitKey) => {
    setSelectedUnits((prev) =>
      prev.includes(unitKey) ? prev.filter((u) => u !== unitKey) : [...prev, unitKey]
    );
  };

  const currentBookObj = useMemo(
    () => bookCatalog.find((b) => String(b.book) === String(selectedBook)) || null,
    [bookCatalog, selectedBook]
  );

  const scopeSummaryLabel = useMemo(() => {
    const isAbc =
      selectedUnits.includes('abc') || String(selectedBook).toLowerCase() === 'abc';
    if (isAbc) {
      return isZh ? 'Aa 字母全套 (26)' : 'Aa Alphabet (26)';
    }
    if (selectedUnits.length > 0) {
      const books = Array.from(new Set(selectedUnits.map((u) => u.split('-')[0])));
      if (books.length === 1) {
        return isZh
          ? `第${books[0]}冊 · ${selectedUnits.length} 單元 (${activePool.length}字)`
          : `B${books[0]} · ${selectedUnits.length}U (${activePool.length})`;
      }
      return isZh
        ? `已選 ${selectedUnits.length} 單元 (${activePool.length}字)`
        : `${selectedUnits.length} Units (${activePool.length})`;
    }
    if (selectedBook && selectedBook !== 'all') {
      return isZh
        ? `第${selectedBook}冊 (${activePool.length}字)`
        : `Book ${selectedBook} (${activePool.length})`;
    }
    return isZh ? `全冊題庫 (${activePool.length}字)` : `All (${activePool.length})`;
  }, [activePool.length, isZh, selectedBook, selectedUnits]);

  const cycleFighter = useCallback(
    (list, currentId, delta, setter, enforceUnlock = false) => {
      if (!list || list.length === 0) return;
      const pool = enforceUnlock
        ? list.filter((item) => isFighterUnlocked(item, arenaUnlocked))
        : list;
      if (pool.length === 0) return;
      soundEngine.click();
      const curIdx = pool.findIndex((item) => item.id === currentId);
      const baseIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = (baseIdx + delta + pool.length) % pool.length;
      setter(pool[nextIdx].id);
    },
    [arenaUnlocked]
  );

  // Setup keyboard navigation for dual turntables
  useEffect(() => {
    if (phase !== 'setup' || isScopePopoverOpen) return undefined;
    const rightRoster = matchMode === '1p' ? PLAYABLE_BEASTS : PLAYABLE_FIGHTERS;
    const onSetupKey = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') {
        e.preventDefault();
        cycleFighter(PLAYABLE_FIGHTERS, leftFighterId, -1, setLeftFighterId, !balancedArena);
      } else if (k === 'd' || k === 'arrowright') {
        e.preventDefault();
        cycleFighter(PLAYABLE_FIGHTERS, leftFighterId, 1, setLeftFighterId, !balancedArena);
      } else if (k === 'j') {
        e.preventDefault();
        cycleFighter(rightRoster, rightFighterId, -1, setRightFighterId, matchMode === '2p' && !balancedArena);
      } else if (k === 'l') {
        e.preventDefault();
        cycleFighter(rightRoster, rightFighterId, 1, setRightFighterId, matchMode === '2p' && !balancedArena);
      } else if (k === 'enter' && e.target?.tagName !== 'BUTTON') {
        e.preventDefault();
        startMatch();
      }
    };
    window.addEventListener('keydown', onSetupKey);
    return () => window.removeEventListener('keydown', onSetupKey);
  }, [cycleFighter, isScopePopoverOpen, leftFighterId, matchMode, phase, rightFighterId, startMatch]);

  // ── Fighter Transform & Dash Afterimage Helpers ──
  const getDashVector = (side, dashPhase) => {
    const dir = side === 'left' ? 1 : -1;
    if (dashPhase === 'light') return { tx: 95 * dir, ty: 0, scaleMod: 1 };
    if (dashPhase === 'heavy') return { tx: 225 * dir, ty: 0, scaleMod: 1.08 };
    if (dashPhase === 'super') return { tx: 390 * dir, ty: 0, scaleMod: 1.18 };
    if (dashPhase === 'recoil') return { tx: -38 * dir, ty: -8, scaleMod: 1 };
    return { tx: 0, ty: 0, scaleMod: 1 };
  };

  const getBattleFighterScale = (side, fighter) => {
    if (matchMode === '1p' && !isOnline && side === 'right') {
      return Math.min(fighter.scale || 1, 1.26);
    }
    return 1.0;
  };

  const resolveDisplayPoseSrc = (state, fighter) => {
    if (state.pose === 'idle' && fighter.poses?.special) {
      const nowTs = Date.now();
      const hasShield = fighter.special?.id === 'iron_guard' && nowTs < (state.shieldUntil || 0);
      const isTitanLit = fighter.special?.id === 'titan_stack' && (state.titanStacks || 0) >= 2;
      if (state.airborne || state.enraged || hasShield || state.springFocused || isTitanLit) {
        return fighter.poses.special;
      }
    }
    return fighter.poses[state.pose] || fighter.poses.idle;
  };

  const getFighterAnimStyle = (side, state, fighter) => {
    const isLeft = side === 'left';
    const { tx, ty, scaleMod } = getDashVector(side, state.dashPhase);
    const battleScale = getBattleFighterScale(side, fighter);
    const baseScale = Math.min(battleScale * scaleMod, 1.3);

    let filter = 'drop-shadow(0 12px 14px rgba(0,0,0,0.65))';
    if (state.hitFlash) {
      filter = 'drop-shadow(0 0 22px rgba(255,255,255,0.95))';
    } else if (fighter.special?.id === 'titan_stack' && (state.titanStacks || 0) > 0) {
      // Cap Bear Titan golden aura brightness at 5 stacks so it never obscures the sprite
      const vStacks = Math.min(state.titanStacks || 0, fighter.special.maxVisualStacks || 5);
      const px = 6 + vStacks * 4;
      const alpha = (0.28 + vStacks * 0.13).toFixed(2);
      filter = `drop-shadow(0 0 ${px}px rgba(250, 204, 21, ${alpha})) drop-shadow(0 10px 14px rgba(0,0,0,0.65))`;
    } else if (state.enraged) {
      filter = 'drop-shadow(0 0 20px rgba(168, 85, 247, 0.9)) drop-shadow(0 0 10px rgba(245, 158, 11, 0.7))';
    } else if (state.chargeGlow) {
      filter = `drop-shadow(0 0 18px ${fighter.glowHex})`;
    }

    return {
      opacity: state.hitFlash ? 0.82 : 1,
      transform: `translate3d(${tx}px, ${ty}px, 0) scaleX(${isLeft ? baseScale : -baseScale}) scaleY(${baseScale})`,
      filter,
    };
  };

  const renderAfterimages = (side, state, fighter) => {
    if (state.dashPhase !== 'light' && state.dashPhase !== 'heavy' && state.dashPhase !== 'super') {
      return null;
    }
    const isLeft = side === 'left';
    const { tx, scaleMod } = getDashVector(side, state.dashPhase);
    const baseScale = Math.min(getBattleFighterScale(side, fighter) * scaleMod, 1.3);
    const poseSrc = fighter.poses[state.pose] || fighter.poses.idle;
    const trails = [
      { factor: 0.35, opacity: 0.24 },
      { factor: 0.68, opacity: 0.42 },
    ];
    return trails.map((tr, idx) => (
      <img
        key={idx}
        src={poseSrc}
        alt=""
        aria-hidden="true"
        style={{
          opacity: tr.opacity,
          transform: `translate3d(${Math.round(tx * tr.factor)}px, 0, 0) scaleX(${isLeft ? baseScale : -baseScale}) scaleY(${baseScale})`,
          filter: `drop-shadow(0 0 14px ${fighter.glowHex}) saturate(1.4)`,
        }}
        className="pointer-events-none absolute bottom-0 h-full w-auto max-w-none object-contain origin-bottom"
      />
    ));
  };

  // ═══════════════════════════════════════════════════════════════
  // 1. DIABLO / WOW STYLE DUAL TURNTABLE CHARACTER SELECT (ON STAGE)
  // ═══════════════════════════════════════════════════════════════
  const renderTurntablePedestal = ({
    side,
    fighter,
    rosterList,
    selectedId,
    onSelectId,
    badgeText,
    keyHint,
    enforceUnlock = false,
  }) => {
    const isLeft = side === 'left';
    const fighterHp = getCombatStats(fighter, balancedArena || matchMode === '2p').maxHp;
    return (
      <div className="relative flex flex-col items-center justify-between h-full min-h-0 px-1 sm:px-3 pt-1 pb-1">
        {/* Top Floating Nameplate */}
        <div className="relative z-20 flex flex-col items-center text-center shrink-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black border shadow ${
                isLeft
                  ? 'bg-rose-600/90 border-rose-300/60 text-white'
                  : 'bg-indigo-600/90 border-indigo-300/60 text-white'
              }`}
            >
              {badgeText}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black bg-black/75 border border-emerald-400/50 text-emerald-300 tabular-nums">
              {fighterHp} HP
            </span>
            {fighter.role === 'beast' && matchMode === '1p' && !isLeft && (
              <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black bg-black/75 border border-amber-400/60 text-amber-300">
                {isZh ? fighter.tierLabelZh : fighter.tierLabelEn}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] tracking-tight leading-tight">
            {isZh ? fighter.nameZh : fighter.nameEn}
          </h2>
          {fighter.special && (
            <div className="mt-0.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-amber-300/40 text-[10px] sm:text-[11px] font-bold text-amber-200 max-w-[260px] sm:max-w-[340px] truncate">
              ✦ {isZh ? fighter.special.nameZh : fighter.special.nameEn} ·{' '}
              <span className="text-slate-200/90 font-normal">
                {isZh ? fighter.special.descZh : fighter.special.descEn}
              </span>
            </div>
          )}
        </div>

        {/* Center Character Standing on 3D Perspective Turntable Pedestal */}
        <div className="relative flex-1 min-h-0 w-full flex items-end justify-center my-1">
          {/* Upward Spotlight Beam */}
          <div
            className="pointer-events-none absolute bottom-4 sm:bottom-6 w-36 sm:w-64 md:w-72 h-[78%] opacity-45 blur-md"
            style={{
              background: `linear-gradient(to top, ${fighter.glowHex}77 0%, ${fighter.glowHex}22 45%, transparent 100%)`,
              clipPath: 'polygon(18% 100%, 82% 100%, 98% 0%, 2% 0%)',
            }}
          />

          {/* 3D Perspective Rotating Rune Pedestal */}
          <div className="pointer-events-none absolute bottom-0 sm:bottom-2 flex items-center justify-center">
            <div
              className="w-40 h-40 sm:w-64 sm:h-64 md:w-72 md:h-72 relative flex items-center justify-center"
              style={{ transform: 'perspective(440px) rotateX(70deg)' }}
            >
              {/* Outer Slate Ring */}
              <div
                className="absolute inset-0 rounded-full border-4 bg-slate-950/70 shadow-2xl"
                style={{
                  borderColor: fighter.glowHex,
                  boxShadow: `0 0 32px ${fighter.glowHex}88, inset 0 0 24px ${fighter.glowHex}55`,
                }}
              />
              {/* Spinning Inner Rune Ring */}
              <div
                className="animate-arena-pedestal absolute inset-3 rounded-full border-2 border-dashed"
                style={{
                  borderColor: '#fef08a',
                  background: `radial-gradient(circle, ${fighter.glowHex}44 0%, transparent 72%)`,
                }}
              />
              <div
                className="animate-arena-pedestal absolute inset-8 rounded-full border border-white/40"
                style={{ animationDirection: 'reverse', animationDuration: '9s' }}
              />
            </div>
          </div>

          {/* Left / Right Turntable Cycle Buttons */}
          <button
            type="button"
            onClick={() => cycleFighter(rosterList, selectedId, -1, onSelectId, enforceUnlock)}
            aria-label={isLeft ? 'Previous P1 fighter' : 'Previous P2 fighter'}
            className="absolute left-0 sm:left-2 md:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-slate-950/75 hover:bg-amber-500 hover:text-slate-950 border-2 border-amber-300/60 text-amber-200 flex items-center justify-center shadow-lg transition active:scale-90 cursor-pointer backdrop-blur-sm"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          <button
            type="button"
            onClick={() => cycleFighter(rosterList, selectedId, 1, onSelectId, enforceUnlock)}
            aria-label={isLeft ? 'Next P1 fighter' : 'Next P2 fighter'}
            className="absolute right-0 sm:right-2 md:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-slate-950/75 hover:bg-amber-500 hover:text-slate-950 border-2 border-amber-300/60 text-amber-200 flex items-center justify-center shadow-lg transition active:scale-90 cursor-pointer backdrop-blur-sm"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Character Model on Pedestal (Uniform Height 1.0x on Setup, Mirrored on Right) */}
          <div className="relative z-20 mb-5 sm:mb-7 w-40 h-[32vh] min-h-[175px] max-h-[280px] sm:w-60 sm:h-[40vh] sm:max-h-[340px] md:w-68 md:h-[43vh] md:max-h-[365px] flex items-end justify-center pointer-events-none">
            <div key={fighter.id} className="h-full w-auto flex items-end justify-center animate-arena-summon">
              <div
                style={{
                  transform: `scaleX(${isLeft ? 1 : -1}) scaleY(1)`,
                  filter: `drop-shadow(0 0 18px ${fighter.glowHex}88) drop-shadow(0 12px 16px rgba(0,0,0,0.8))`,
                }}
                className="h-full w-auto flex items-end justify-center origin-bottom"
              >
                <img
                  src={fighter.poses.idle}
                  alt={isZh ? fighter.nameZh : fighter.nameEn}
                  className="h-full w-auto max-w-none object-contain animate-arena-breathe"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Quick Thumbnail Strip */}
        <div className="relative z-20 flex flex-col items-center gap-1 shrink-0">
          <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-[172px] sm:max-w-[380px] md:max-w-none">
            {rosterList.map((f) => {
              const active = f.id === selectedId;
              const unlocked = balancedArena || !enforceUnlock || isFighterUnlocked(f, arenaUnlocked);
              return (
                <button
                  key={f.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (!unlocked) return;
                    soundEngine.click();
                    onSelectId(f.id);
                  }}
                  title={
                    unlocked
                      ? isZh
                        ? f.nameZh
                        : f.nameEn
                      : isZh
                        ? `${f.nameZh}（1P 無暫停 KO 擊敗即可解鎖）`
                        : `${f.nameEn} (KO in 1P without pause to unlock)`
                  }
                  className={`relative w-9 h-9 sm:w-11 sm:h-11 rounded-xl border-2 p-0.5 transition-all overflow-hidden backdrop-blur-sm ${
                    !unlocked
                      ? 'border-white/15 bg-slate-950/80 opacity-50 cursor-not-allowed grayscale'
                      : active
                        ? isLeft
                          ? 'border-rose-400 bg-rose-500/35 scale-110 shadow-[0_0_16px_rgba(244,63,94,0.7)] cursor-pointer'
                          : 'border-amber-300 bg-indigo-500/35 scale-110 shadow-[0_0_16px_rgba(251,191,36,0.7)] cursor-pointer'
                        : 'border-white/25 bg-slate-950/65 hover:border-white/60 opacity-80 hover:opacity-100 cursor-pointer'
                  }`}
                >
                  <img
                    src={f.poses.idle}
                    alt={isZh ? f.nameZh : f.nameEn}
                    className={`w-full h-full object-contain ${isLeft ? '' : '-scale-x-100'}`}
                  />
                  {!unlocked && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/55">
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="hidden md:inline text-[10px] font-bold text-slate-300/80">
            {keyHint}
          </span>
        </div>
      </div>
    );
  };

  if (phase === 'setup') {
    const rightRosterList = matchMode === '1p' ? PLAYABLE_BEASTS : PLAYABLE_FIGHTERS;

    return (
      <div className="fixed inset-0 z-[50] h-[100dvh] w-screen bg-slate-950 text-white flex flex-col justify-between overflow-hidden select-none">
        {/* Full-bleed Tier/Theme Stage Background */}
        <img
          src={stageBgSrc}
          alt={isZh ? activeStage.nameZh : activeStage.nameEn}
          className={`absolute inset-0 w-full h-full object-cover object-bottom transition-all duration-500 ${
            needsCssNightFilter
              ? 'brightness-[0.65] contrast-[1.12] saturate-[0.88] hue-rotate-[-10deg]'
              : 'brightness-[0.95]'
          }`}
        />
        <div
          className={`absolute inset-0 pointer-events-none ${
            isDark
              ? 'bg-gradient-to-b from-slate-950/70 via-slate-950/15 to-slate-950/85'
              : 'bg-gradient-to-b from-slate-950/60 via-transparent to-slate-950/80'
          }`}
        />

        {/* Compact Top Bar */}
        <header className="relative z-30 px-2.5 sm:px-5 py-2 flex items-center justify-between gap-2 bg-slate-950/55 backdrop-blur-md border-b border-white/10 shrink-0">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition active:scale-95 cursor-pointer shrink-0"
              title={t.backToPortal}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                <Swords className="w-3 h-3" /> {t.wordArenaBadge}
              </div>
              <h1 className="text-sm sm:text-lg font-black tracking-tight truncate">
                {t.wordArenaTitle}
              </h1>
            </div>
          </div>

          {/* Center: 1P vs 2P Pill Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/55 border border-white/15 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setMatchMode('1p');
                if (rightFighter.role !== 'beast') {
                  setRightFighterId('deer_walker');
                }
              }}
              className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                matchMode === '1p'
                  ? 'bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isZh ? '1P 打神獸' : '1P VS AI'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setMatchMode('2p');
              }}
              className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                matchMode === '2p'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{isZh ? '2P 同屏' : '2P VS'}</span>
            </button>
          </div>

          {/* Right: Inherited Scope Pill + Utilities */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setIsScopePopoverOpen((o) => !o);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 border border-emerald-300/40 text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
              title={t.wordArenaVocabScope}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline max-w-[165px] truncate">{scopeSummaryLabel}</span>
              <SlidersHorizontal className="w-3 h-3 opacity-80" />
            </button>

            <button
              onClick={toggleLang}
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-black cursor-pointer"
            >
              {isZh ? 'EN' : '繁中'}
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
              title={isDark ? t.themeDay : t.themeNight}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-sky-200" />}
            </button>
            <button
              onClick={toggleMute}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
              title={isMuted ? t.soundOff : t.soundOn}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
            <button
              onClick={toggleFullscreen}
              className="hidden sm:inline-flex p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
              title="Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Optional Scope & Quiz Settings Popover (Hidden by default; inherits Lobby selection automatically) */}
        {isScopePopoverOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-black text-base">
                  <BookOpen className="w-5 h-5 text-emerald-500" />
                  <span>{t.wordArenaVocabScope}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsScopePopoverOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {isZh ? '目前出題：' : 'Active Pool: '}
                {scopeSummaryLabel}
              </div>

              {/* Book Selector */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBook('all');
                    setSelectedUnits([]);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                    selectedBook === 'all' && selectedUnits.length === 0
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isZh ? '全冊' : 'All'}
                </button>
                {bookCatalog.map((b) => (
                  <button
                    key={b.book}
                    type="button"
                    onClick={() => {
                      setSelectedBook(b.book);
                      setSelectedUnits([]);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                      String(selectedBook) === String(b.book) && selectedUnits.length === 0
                        ? 'bg-emerald-600 text-white shadow'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isZh ? `第${b.book}冊` : `B${b.book}`}
                  </button>
                ))}
              </div>

              {currentBookObj && currentBookObj.units.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {currentBookObj.units.map((u) => {
                    const key = `${currentBookObj.book}-${u}`;
                    const active = selectedUnits.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleUnit(key)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        U{u}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'mixed', zh: '混合題型', en: 'Mix' },
                    { id: 'en2zh', zh: '英選中', en: 'EN→ZH' },
                    { id: 'zh2en', zh: '中選英', en: 'ZH→EN' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setQuestionMode(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black transition cursor-pointer ${
                        questionMode === m.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isZh ? m.zh : m.en}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer ${
                    autoSpeak
                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {isZh ? '自動發音' : 'Auto TTS'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsScopePopoverOpen(false)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm cursor-pointer"
              >
                {isZh ? '確定套用' : 'Apply'}
              </button>
            </div>
          </div>
        )}

        {/* Dual Diablo / WoW Turntable Stage */}
        <div className="relative z-20 flex-1 min-h-0 w-full max-w-7xl mx-auto grid grid-cols-2 items-stretch px-1 sm:px-6 md:px-10 py-1">
          {/* Center Floating VS Emblem */}
          <div className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center">
            <div className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-b from-amber-300 via-orange-500 to-rose-700 p-0.5 shadow-[0_0_30px_rgba(245,158,11,0.75)] flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-slate-950/90 flex items-center justify-center">
                <span className="text-lg sm:text-2xl md:text-3xl font-black italic text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-rose-500">
                  VS
                </span>
              </div>
            </div>
          </div>

          {renderTurntablePedestal({
            side: 'left',
            fighter: leftFighter,
            rosterList: PLAYABLE_FIGHTERS,
            selectedId: leftFighterId,
            onSelectId: setLeftFighterId,
            badgeText: 'P1',
            keyHint: isZh ? '鍵盤 A / D 切換角色' : 'A / D to rotate',
            enforceUnlock: !balancedArena,
          })}

          {balancedArena && matchMode === '1p' ? (
            <div className="flex flex-col items-center justify-center rounded-3xl bg-slate-900/80 backdrop-blur-md border-2 border-purple-400/40 p-5 text-center shadow-2xl min-h-[220px]">
              <div className="w-16 h-16 rounded-2xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center text-3xl mb-3">
                🎲
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-500/25 text-purple-200 border border-purple-400/40 mb-2">
                {isZh ? '隨機盲抽對手' : 'RANDOM OPPONENT'}
              </span>
              <h3 className="text-lg font-black text-white mb-1">
                {isZh ? '開戰時隨機配對' : 'Matched on Start'}
              </h3>
              <p className="text-xs text-slate-300 max-w-[220px]">
                {isZh
                  ? '全 8 角套用五五波競技數值，開打後才會揭曉本場對手！'
                  : 'All 8 fighters use balanced PvP stats. Opponent revealed at match start!'}
              </p>
            </div>
          ) : (
            renderTurntablePedestal({
              side: 'right',
              fighter: rightFighter,
              rosterList: rightRosterList,
              selectedId: rightFighterId,
              onSelectId: setRightFighterId,
              badgeText: matchMode === '1p' ? 'BOSS' : 'P2',
              keyHint: isZh ? '鍵盤 J / L 切換對手' : 'J / L to rotate',
              enforceUnlock: matchMode === '2p' && !balancedArena,
            })
          )}
        </div>

        {/* Bottom Fight Launch Bar */}
        <footer className="relative z-30 shrink-0 px-3 sm:px-6 py-2.5 sm:py-3 bg-slate-950/75 backdrop-blur-md border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="hidden md:flex items-center gap-2 text-xs font-bold text-slate-300">
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200">
              {isZh ? activeStage.nameZh : activeStage.nameEn}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-white/10 text-amber-300">2 · 5 · 8 COMBO</span>
            <span>{isZh ? '輕刺 -160 · 衝刺斬 -340 · 全屏大招 -620' : 'Jab -160 · Slash -340 · Super -620'}</span>
          </div>

          <button
            onClick={startMatch}
            className="w-full sm:w-auto min-w-[260px] px-8 py-3 rounded-2xl bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 hover:brightness-110 text-white font-black text-base sm:text-lg shadow-[0_0_28px_rgba(244,63,94,0.45)] active:scale-95 transition flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Swords className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>{t.wordArenaStartBtn}</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
            {(() => {
              const pending = ARENA_ROSTER.filter((r) => r.comingSoon);
              if (pending.length === 0) {
                return (
                  <span className="text-amber-300">
                    {isZh ? '⚔️ 霧臺 8 大勇士神獸全陣容就緒' : '⚔️ Full 8-Fighter Roster Ready'}
                  </span>
                );
              }
              return (
                <span>
                  {isZh ? '籌備擴充：' : 'Soon: '}
                  {pending
                    .map((r) => (isZh ? r.nameZh.replace('（籌備中）', '') : r.nameEn.replace(' (Soon)', '')))
                    .join(' / ')}
                </span>
              );
            })()}
          </div>
        </footer>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // 2. ARCADE BATTLE STAGE & 2.5D VICTORY SHOWCASE
  // ═══════════════════════════════════════════════════════════════
  const isLeftStunned = stunNow < leftState.stunUntil;
  const isRightStunned = stunNow < rightState.stunUntil;
  const shakeClass =
    shakeLevel === 'super'
      ? 'animate-bounce'
      : shakeLevel === 'heavy'
        ? '-translate-x-1.5 translate-y-1'
        : shakeLevel === 'light'
          ? 'translate-x-1 -translate-y-0.5'
          : '';

  const renderFighterAuraOverlay = (state, fighter) => {
    const nowTs = stunNow;
    const hasShield = fighter.special?.id === 'iron_guard' && nowTs < (state.shieldUntil || 0);
    const hasPoison = (state.poisonTicks || 0) > 0;
    const isTitan = fighter.special?.id === 'titan_stack' && (state.titanStacks || 0) > 0;
    const vStacks = Math.min(state.titanStacks || 0, fighter.special?.maxVisualStacks || 5);

    return (
      <>
        {state.springFocused && (
          <div className="pointer-events-none absolute -inset-2 rounded-full border-2 border-dashed border-emerald-400/75 animate-spin" style={{ animationDuration: '6s' }} />
        )}
        {state.airborne && (
          <div className="pointer-events-none absolute inset-x-2 -bottom-1 h-4 rounded-full bg-cyan-400/35 blur-md animate-pulse" />
        )}
        {hasShield && (
          <div className="pointer-events-none absolute inset-1 rounded-3xl border-2 border-amber-400/80 bg-amber-400/15 shadow-[0_0_24px_rgba(251,191,36,0.55)] animate-pulse" />
        )}
        {hasPoison && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-purple-500/20 border border-emerald-400/50 blur-[1px] animate-ping" style={{ animationDuration: '1.6s' }} />
          </div>
        )}
        {state.enraged && (
          <div className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-t from-purple-600/30 via-amber-500/15 to-transparent blur-md animate-pulse" />
        )}
        {isTitan && (
          <div
            className="pointer-events-none absolute -inset-1 rounded-full bg-amber-300 blur-md animate-pulse"
            style={{ opacity: 0.12 + vStacks * 0.06 }}
          />
        )}
      </>
    );
  };

  const renderHpAndGaugeBar = (side, state, fighter) => {
    const isLeft = side === 'left';
    const maxHp = state.maxHp || fighter.maxHp || ARENA_MAX_HP;
    const hpPct = Math.max(0, Math.min(100, (state.hp / maxHp) * 100));
    const trailPct = Math.max(0, Math.min(100, (state.trailHp / maxHp) * 100));
    const hasShield = fighter.special?.id === 'iron_guard' && stunNow < (state.shieldUntil || 0);

    return (
      <div className={`flex-1 min-w-0 flex flex-col ${isLeft ? 'items-start' : 'items-end'}`}>
        {/* Name & HP readout */}
        <div
          className={`w-full flex items-center justify-between gap-2 mb-1 ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          <div className={`flex items-center gap-1.5 min-w-0 ${isLeft ? 'flex-row' : 'flex-row-reverse'}`}>
            <span className="px-1.5 py-0.5 rounded bg-black/70 text-amber-300 text-[10px] sm:text-xs font-black border border-amber-400/40">
              {isOnline
                ? isLeft
                  ? 'YOU'
                  : 'LIVE'
                : isLeft
                  ? 'P1'
                  : matchMode === '1p'
                    ? 'BOSS'
                    : 'P2'}
            </span>
            <span className="font-black text-xs sm:text-sm md:text-base text-white drop-shadow truncate">
              {isOnline
                ? isLeft
                  ? `${onlineSession.myName || (isZh ? fighter.nameZh : fighter.nameEn)}`
                  : `${onlineSession.opponentName || (isZh ? fighter.nameZh : fighter.nameEn)}`
                : isZh
                  ? fighter.nameZh
                  : fighter.nameEn}
            </span>
            {state.airborne && (
              <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/85 text-slate-950 text-[9px] font-black shrink-0">
                {isZh ? '🪽 起飛' : '🪽 AIR'}
              </span>
            )}
            {hasShield && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/90 text-slate-950 text-[9px] font-black shrink-0 animate-pulse">
                {isZh ? '🛡️ 減傷50%' : '🛡️ -50%'}
              </span>
            )}
            {(state.poisonTicks || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-purple-600/90 text-white text-[9px] font-black shrink-0 animate-pulse">
                {isZh ? `☠️ 毒${state.poisonTicks}s` : `☠️ ${state.poisonTicks}s`}
              </span>
            )}
            {state.enraged && (
              <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-purple-600 to-amber-500 text-white text-[9px] font-black shrink-0 animate-pulse">
                {isZh ? '🔥 1.5x' : '🔥 1.5x'}
              </span>
            )}
            {fighter.special?.id === 'titan_stack' && (state.titanStacks || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-yellow-400/90 text-slate-950 text-[9px] font-black shrink-0">
                {`⚡×${state.titanStacks}`}
              </span>
            )}
            {!isLeft && matchMode === '1p' && !isOnline && bossFocused && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600/90 dark:bg-rose-500/90 text-white text-[9px] font-black shrink-0 animate-pulse">
                {isZh ? '⚡ 認真' : '⚡ Focused'}
              </span>
            )}
          </div>
          <span className="text-[11px] sm:text-xs font-black text-amber-200 tabular-nums drop-shadow">
            {state.hp} / {maxHp}
          </span>
        </div>

        {/* Dual-layer Arcade HP Bar */}
        <div className="w-full h-4 sm:h-6 rounded-lg bg-slate-950/90 border-2 border-amber-300/80 p-0.5 shadow-lg overflow-hidden relative">
          {/* Delayed Red Trail */}
          <div
            className={`absolute top-0.5 bottom-0.5 ${isLeft ? 'right-0.5' : 'left-0.5'} rounded bg-rose-600 transition-all duration-700 ease-out`}
            style={{
              width: `calc(${trailPct}% - 4px)`,
              left: isLeft ? '2px' : 'auto',
              right: isLeft ? 'auto' : '2px',
            }}
          />
          {/* Instant Bright HP Bar */}
          <div
            className={`absolute top-0.5 bottom-0.5 rounded transition-all duration-150 ${
              hpPct > 50
                ? 'bg-gradient-to-r from-emerald-400 to-lime-300'
                : hpPct > 25
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                  : 'bg-gradient-to-r from-rose-600 to-orange-400'
            }`}
            style={{
              width: `calc(${hpPct}% - 4px)`,
              left: isLeft ? '2px' : 'auto',
              right: isLeft ? 'auto' : '2px',
            }}
          />
        </div>

        {/* 8-Step Combo Energy Gauge (2 / 5 / 8 Milestones) */}
        <div className={`w-full flex items-center gap-1.5 mt-1.5 ${isLeft ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className={`flex-1 grid grid-cols-8 gap-1 ${isLeft ? '' : 'direction-rtl'}`}>
            {Array.from({ length: 8 }).map((_, idx) => {
              const step = idx + 1;
              const filled = state.gauge >= step;
              const isMilestone = step === 2 || step === 5 || step === 8;
              return (
                <div
                  key={step}
                  className={`h-2.5 sm:h-3 rounded-sm border transition-all relative flex items-center justify-center ${
                    filled
                      ? step === 8
                        ? 'bg-gradient-to-r from-rose-500 to-amber-300 border-white shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                        : step >= 5
                          ? 'bg-orange-400 border-amber-200'
                          : 'bg-sky-400 border-sky-200'
                      : isMilestone
                        ? 'bg-slate-900/80 border-amber-400/70'
                        : 'bg-slate-950/75 border-slate-700/80'
                  }`}
                >
                  {isMilestone && (
                    <span className="text-[8px] leading-none font-black text-white drop-shadow">
                      {step}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {state.combo > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-rose-600 text-white text-[10px] sm:text-xs font-black italic shadow whitespace-nowrap">
              {state.combo} COMBO
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderQuestionDeck = (side, state, isStunned, isDisabled) => {
    const q = state.question;
    const isLeft = side === 'left';
    const keyLabels = isLeft ? P1_KEY_LABELS : P2_KEY_LABELS;
    const accentRing = isLeft
      ? 'border-rose-500/40 bg-slate-900/90'
      : 'border-indigo-500/40 bg-slate-900/90';

    return (
      <div
        className={`rounded-2xl border-2 ${accentRing} p-2.5 sm:p-3.5 [@media(max-height:460px)]:p-1.5 flex flex-col justify-between gap-2 [@media(max-height:460px)]:gap-1 relative overflow-hidden`}
      >
        {/* Stun Overlay */}
        {isStunned && (
          <div className="absolute inset-0 z-20 bg-rose-950/85 backdrop-blur-sm flex flex-col items-center justify-center text-white animate-pulse">
            <ShieldAlert className="w-7 h-7 text-rose-400 mb-1" />
            <span className="font-black text-sm sm:text-base tracking-wider">
              COMBO BREAK!
            </span>
          </div>
        )}

        {/* Prompt Header */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-slate-400">
            {q?.mode === 'en2zh'
              ? isZh
                ? '看英文選中文'
                : 'EN → ZH'
              : isZh
                ? '看中文選英文'
                : 'ZH → EN'}
          </span>
          {q?.en && (
            <button
              onClick={() => speakWord(q.en)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              title="Speak"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isZh ? '發音' : 'Audio'}</span>
            </button>
          )}
        </div>

        <div className="text-center py-0.5 sm:py-1 [@media(max-height:460px)]:py-0">
          <div className="text-lg sm:text-2xl [@media(max-height:460px)]:text-sm font-black text-white tracking-wide truncate leading-tight">
            {q?.promptText || '...'}
          </div>
        </div>

        {/* 4 Multi-Touch / Keyboard Options */}
        <div className="grid grid-cols-2 gap-2 [@media(max-height:460px)]:gap-1.5">
          {(q?.options || []).map((opt, idx) => (
            <button
              key={`${side}-${state.correctCount}-${state.wrongCount}-${q?.id || 'q'}-${idx}`}
              type="button"
              disabled={isDisabled || isStunned}
              onPointerDown={(e) => {
                if (isDisabled || isStunned) return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                e.preventDefault();
                e.currentTarget?.blur?.();
                lastPointerDownRef.current[side] = performance.now();
                handleSideResult(side, opt.isCorrect, true);
              }}
              onClick={(e) => {
                e.currentTarget?.blur?.();
                if (isDisabled || isStunned) return;
                if (performance.now() - (lastPointerDownRef.current[side] || 0) < 500) return;
                handleSideResult(side, opt.isCorrect, true);
              }}
              style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
              className={`min-h-[44px] sm:min-h-[52px] [@media(max-height:460px)]:min-h-[34px] px-2.5 py-2 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:py-1 rounded-xl border-2 text-left flex items-center gap-2 [@media(max-height:460px)]:gap-1.5 font-black text-xs sm:text-sm md:text-base [@media(max-height:460px)]:text-xs transition active:scale-95 select-none cursor-pointer ${
                isLeft
                  ? 'bg-slate-800 [@media(hover:hover)]:hover:bg-rose-900/60 border-slate-700 [@media(hover:hover)]:hover:border-rose-400 text-white'
                  : 'bg-slate-800 [@media(hover:hover)]:hover:bg-indigo-900/60 border-slate-700 [@media(hover:hover)]:hover:border-indigo-400 text-white'
              } disabled:opacity-50`}
            >
              <span className="w-5 h-5 sm:w-6 sm:h-6 [@media(max-height:460px)]:w-4 [@media(max-height:460px)]:h-4 rounded-md bg-black/50 text-amber-300 text-[10px] sm:text-xs font-black flex items-center justify-center shrink-0">
                {keyLabels[idx]}
              </span>
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const winnerFighter = winnerSide === 'left' ? leftFighter : winnerSide === 'right' ? rightFighter : null;

  return (
    <div className="fixed inset-0 z-[70] h-[100dvh] w-screen bg-slate-950 text-white flex flex-col overflow-hidden select-none">
      {/* ── STAGE VIEWPORT (TOP ~58-64%, compacts cleanly on short landscape viewports) ── */}
      <div
        className={`relative flex-1 min-h-[140px] sm:min-h-[180px] [@media(max-height:460px)]:min-h-[110px] overflow-hidden transition-transform duration-100 ${shakeClass}`}
      >
        {/* Stage Background (Dynamic per Tier + Native Night Altar / Moonlit Grading) */}
        <img
          src={stageBgSrc}
          alt={isZh ? activeStage.nameZh : activeStage.nameEn}
          className={`absolute inset-0 w-full h-full object-cover object-bottom transition-all duration-500 ${
            needsCssNightFilter
              ? 'brightness-[0.62] contrast-[1.14] saturate-[0.88] hue-rotate-[-12deg]'
              : 'brightness-[0.98]'
          }`}
        />
        <div
          className={`absolute inset-0 pointer-events-none ${
            isDark
              ? 'bg-gradient-to-b from-indigo-950/60 via-transparent to-slate-950/80'
              : 'bg-gradient-to-b from-black/50 via-transparent to-black/70'
          }`}
        />

        {/* Hitstop Freeze Flash */}
        {hitstop && (phase === 'battle' || phase === 'ko') && (
          <div className="absolute inset-0 bg-white/25 z-30 pointer-events-none" />
        )}

        {/* Top HUD: HP Bars + Center Clock + Controls */}
        <div className="relative z-30 px-2.5 sm:px-5 pt-2 sm:pt-3 [@media(max-height:460px)]:pt-1 flex items-start gap-2 sm:gap-4">
          {renderHpAndGaugeBar('left', leftState, leftFighter)}

          {/* Center 90s Countdown Clock & Utility Buttons */}
          <div className="shrink-0 flex flex-col items-center">
            <div
              className={`px-3 py-1 [@media(max-height:460px)]:py-0.5 rounded-xl bg-slate-950/90 border-2 shadow-lg flex flex-col items-center ${
                remainingSec <= 15 ? 'border-rose-500 animate-pulse' : 'border-amber-400'
              }`}
            >
              <span className="text-[10px] font-black tracking-widest text-rose-400 leading-none">
                KO
              </span>
              <span
                className={`text-sm sm:text-lg [@media(max-height:460px)]:text-sm font-black tabular-nums leading-tight ${
                  remainingSec <= 15 ? 'text-rose-300' : 'text-white'
                }`}
              >
                {formattedClock}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-1">
              {isOnline ? (
                <button
                  onClick={() => setIsLeaveConfirmOpen(true)}
                  className="px-2 py-1 rounded-lg bg-rose-900/80 hover:bg-rose-700 border border-rose-400/50 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                  title={isZh ? '退出對局' : 'Leave Match'}
                >
                  <LogOut className="w-3 h-3" />
                  <span className="hidden sm:inline">{isZh ? '退出' : 'Leave'}</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    const next = !isPaused;
                    if (next) {
                      pausedAtMsRef.current = Date.now();
                      if (matchMode === '1p') setUsedPauseInMatch(true);
                    } else if (pausedAtMsRef.current > 0) {
                      pausedAccumMsRef.current += Date.now() - pausedAtMsRef.current;
                      pausedAtMsRef.current = 0;
                    }
                    matchRef.current.isPaused = next;
                    setIsPaused(next);
                  }}
                  className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/20 cursor-pointer"
                  title={isPaused ? 'Resume' : 'Pause'}
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 border border-white/20 cursor-pointer"
                title={isMuted ? t.soundOff : t.soundOn}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
            </div>
          </div>

          {renderHpAndGaugeBar('right', rightState, rightFighter)}
        </div>

        {/* Fighters Layer (Bottom-Anchored on Stone Floor — Grounded Breathing + Dash Afterimages) */}
        <div className="absolute inset-x-0 bottom-[2%] sm:bottom-[4%] z-10 flex items-end justify-between px-[3%] sm:px-[7%] md:px-[10%] pointer-events-none">
          {/* Left Fighter */}
          <div className="relative flex flex-col items-center">
            {leftState.bannerText && (
              <div
                className={`mb-2 px-3 py-1 rounded-full text-xs sm:text-sm font-black italic shadow-lg whitespace-nowrap animate-bounce ${
                  leftState.bannerTone === 'miss'
                    ? 'bg-rose-600 text-white'
                    : leftState.bannerTone === 'super'
                      ? 'bg-gradient-to-r from-amber-400 to-rose-600 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                }`}
              >
                {leftState.bannerText}
              </div>
            )}
            <div className={`w-40 h-[28vh] min-h-[110px] [@media(max-height:460px)]:h-[24vh] [@media(max-height:460px)]:min-h-[82px] max-h-[235px] sm:w-56 sm:h-[34vh] sm:max-h-[285px] md:w-64 md:h-[36vh] md:max-h-[310px] flex items-end justify-center relative ${leftState.airborne ? '-translate-y-3 sm:-translate-y-4 transition-transform duration-500' : ''}`}>
              <div className="absolute bottom-1 w-32 sm:w-48 md:w-56 h-6 rounded-full bg-black/55 blur-sm" />
              {renderFighterAuraOverlay(leftState, leftFighter)}
              {renderAfterimages('left', leftState, leftFighter)}
              <div
                key={`left-${matchRoundKey}-${leftFighter.id}`}
                style={getFighterAnimStyle('left', leftState, leftFighter)}
                className="h-full w-auto flex items-end justify-center origin-bottom transition-transform duration-150 ease-out"
              >
                <img
                  src={resolveDisplayPoseSrc(leftState, leftFighter)}
                  alt={leftFighter.nameZh}
                  className={`h-full w-auto max-w-none object-contain ${
                    leftState.pose === 'idle' && leftState.dashPhase === 'none'
                      ? leftState.airborne
                        ? 'animate-bounce'
                        : 'animate-arena-breathe'
                      : ''
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Right Fighter (Mirrored to Face Left; Larger Boss Scale in 1P Within Safe Viewport Bounds) */}
          <div className="relative flex flex-col items-center">
            {rightState.bannerText && (
              <div
                style={{
                  marginBottom: `${Math.round(Math.max(0, getBattleFighterScale('right', rightFighter) - 1) * 260) + 8}px`,
                }}
                className={`relative z-20 px-3 py-1 rounded-full text-xs sm:text-sm font-black italic shadow-lg whitespace-nowrap animate-bounce ${
                  rightState.bannerTone === 'miss'
                    ? 'bg-rose-600 text-white'
                    : rightState.bannerTone === 'super'
                      ? 'bg-gradient-to-r from-amber-400 to-rose-600 text-slate-950'
                      : 'bg-sky-400 text-slate-950'
                }`}
              >
                {rightState.bannerText}
              </div>
            )}
            <div className={`w-40 h-[28vh] min-h-[110px] [@media(max-height:460px)]:h-[24vh] [@media(max-height:460px)]:min-h-[82px] max-h-[235px] sm:w-56 sm:h-[34vh] sm:max-h-[285px] md:w-64 md:h-[36vh] md:max-h-[310px] flex items-end justify-center relative ${rightState.airborne ? '-translate-y-3 sm:-translate-y-4 transition-transform duration-500' : ''}`}>
              <div className="absolute bottom-1 w-32 sm:w-48 md:w-56 h-6 rounded-full bg-black/55 blur-sm" />
              {renderFighterAuraOverlay(rightState, rightFighter)}
              {renderAfterimages('right', rightState, rightFighter)}
              <div
                key={`right-${matchRoundKey}-${rightFighter.id}`}
                style={getFighterAnimStyle('right', rightState, rightFighter)}
                className="h-full w-auto flex items-end justify-center origin-bottom transition-transform duration-150 ease-out"
              >
                <img
                  src={resolveDisplayPoseSrc(rightState, rightFighter)}
                  alt={rightFighter.nameZh}
                  className={`h-full w-auto max-w-none object-contain ${
                    rightState.pose === 'idle' && rightState.dashPhase === 'none'
                      ? rightState.airborne
                        ? 'animate-bounce'
                        : 'animate-arena-breathe'
                      : ''
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2D Canvas FX Overlay (Combat Impacts Only) */}
        <ArenaFxCanvas ref={fxRef} />

        {/* Round 1 / FIGHT! / K.O.! / TIME UP! / Syncing Overlay */}
        {(roundBanner || phase === 'ko' || (isResolvingTimeUp && phase === 'battle')) && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-none bg-black/25">
            <div className="text-4xl sm:text-7xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-rose-600 drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)] animate-pulse">
              {phase === 'ko'
                ? finishReason === 'timeup'
                  ? winnerSide === 'draw'
                    ? 'DRAW!'
                    : 'TIME UP!'
                  : finishReason === 'void_forfeit'
                    ? isZh
                      ? '對局取消'
                      : 'MATCH VOID'
                    : finishReason === 'forfeit'
                      ? isZh
                        ? '對手離開'
                        : 'OPPONENT LEFT'
                      : 'K.O.!'
                : isResolvingTimeUp
                  ? 'TIME UP!'
                  : roundBanner?.title}
            </div>
            {(roundBanner?.subtitle || (isResolvingTimeUp && phase === 'battle')) && (
              <div className="mt-2 px-4 py-1 rounded-full bg-black/75 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-bold">
                {isResolvingTimeUp && phase === 'battle'
                  ? isZh
                    ? '⏳ 正在同步最終戰果...'
                    : '⏳ Syncing final result...'
                  : roundBanner.subtitle}
              </div>
            )}
          </div>
        )}

        {/* 8-Combo Dramatic Cut-In Banner (Left->Right for P1, Right->Left for P2/Boss; text never mirrored) */}
        {superCutIn && (() => {
          const isRightSuper = superCutIn.side === 'right';
          return (
            <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center overflow-hidden pointer-events-none">
              <div
                className={`relative w-full py-4 sm:py-7 border-y-4 border-amber-200 shadow-[0_0_50px_rgba(251,191,36,0.65)] flex items-center justify-center gap-4 sm:gap-10 px-4 overflow-hidden ${
                  isRightSuper
                    ? `flex-row-reverse bg-gradient-to-l ${superCutIn.fighter.badgeClass} animate-arena-cutin-right`
                    : `flex-row bg-gradient-to-r ${superCutIn.fighter.badgeClass} animate-arena-cutin-left`
                }`}
              >
                {/* Directional Anime Speedlines */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 opacity-30 pointer-events-none ${
                    isRightSuper ? 'animate-arena-speedlines-right' : 'animate-arena-speedlines-left'
                  }`}
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(255,255,255,0.55) 0px 28px, transparent 28px 90px)',
                  }}
                />
                {/* Fighter Portrait (Mirrored ONLY on Right so character charges Right -> Left) */}
                <img
                  src={superCutIn.fighter.poses.atk_super}
                  alt={superCutIn.fighter.nameZh}
                  className={`relative z-10 h-44 sm:h-64 md:h-72 max-h-[68vh] w-auto object-contain drop-shadow-[0_0_24px_rgba(0,0,0,0.85)] ${
                    isRightSuper ? '-scale-x-100' : ''
                  }`}
                />
                {/* Move Name Text (Strictly Un-Mirrored & Readable) */}
                <div className={`relative z-10 min-w-0 ${isRightSuper ? 'text-right' : 'text-left'}`}>
                  <div
                    className={`text-xs sm:text-base font-black uppercase tracking-widest text-amber-200 flex items-center gap-1.5 ${
                      isRightSuper ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <Zap className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    <span>8 COMBO SUPER ART</span>
                  </div>
                  <div className="text-3xl sm:text-5xl md:text-7xl font-black italic text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)] leading-tight">
                    {superCutIn.moveName}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Pause Modal (Offline 1P / 2P Only) */}
        {!isOnline && isPaused && phase === 'battle' && (
          <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-3xl bg-slate-900 border-2 border-slate-700 p-5 text-center space-y-3 shadow-2xl">
              <h3 className="text-xl font-black text-amber-300">
                {isZh ? '對戰暫停' : 'PAUSED'}
              </h3>
              {matchMode === '1p' && (
                <p className="text-[11px] font-bold text-amber-200/90 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3 py-1.5">
                  {isZh
                    ? '⏸️ 本局已暫停：仍可完賽練習，但不計入競速排行榜'
                    : '⏸️ Paused: playable for practice, excluded from speed leaderboard'}
                </p>
              )}
              <button
                onClick={() => {
                  if (pausedAtMsRef.current > 0) {
                    pausedAccumMsRef.current += Date.now() - pausedAtMsRef.current;
                    pausedAtMsRef.current = 0;
                  }
                  matchRef.current.isPaused = false;
                  setIsPaused(false);
                }}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black cursor-pointer"
              >
                {isZh ? '繼續對戰' : 'Resume'}
              </button>
              <button
                onClick={startMatch}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 font-black cursor-pointer"
              >
                {isZh ? '重新開局' : 'Restart'}
              </button>
              <button
                onClick={() => returnToSetup()}
                className="w-full py-3 rounded-xl bg-slate-700 hover:bg-slate-600 font-black cursor-pointer"
              >
                {isZh ? '更換角色 / 題庫' : 'Back to Setup'}
              </button>
              <button
                onClick={() => {
                  clearAllTimers();
                  onBack?.();
                }}
                className="w-full py-3 rounded-xl bg-rose-700 hover:bg-rose-600 font-black cursor-pointer"
              >
                {isZh ? '返回單字冒險館' : 'Back to Hub'}
              </button>
            </div>
          </div>
        )}

        {/* Online Leave Confirm Overlay (Opponent keeps fighting live in background) */}
        {isOnline && isLeaveConfirmOpen && phase === 'battle' && (
          <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-3xl bg-slate-900 border-2 border-rose-500/50 p-5 text-center space-y-3 shadow-2xl">
              <h3 className="text-lg font-black text-rose-300">
                {isZh ? '確定要退出連線對局？' : 'Forfeit Live Match?'}
              </h3>
              <p className="text-xs font-bold text-slate-300 leading-relaxed">
                {isZh
                  ? '連線擂台為即時對戰（無法暫停），現在離開將視為棄權並結束本場對決。'
                  : 'Online duels run live without pause. Leaving now forfeits the match.'}
              </p>
              <button
                onClick={() => setIsLeaveConfirmOpen(false)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-sm cursor-pointer"
              >
                {isZh ? '繼續對戰' : 'Keep Fighting'}
              </button>
              <button
                onClick={() => {
                  if (onlineSession?.channel) {
                    try {
                      onlineSession.channel.send({
                        type: 'broadcast',
                        event: 'arena-ko',
                        payload: {
                          senderId: onlineSession.myDeviceId,
                          matchId: onlineSession.matchId || '',
                          winnerIsSender: false,
                          winnerSide: 'receiver',
                          reason: 'forfeit',
                        },
                      });
                    } catch {
                      // Ignore leave broadcast errors
                    }
                  }
                  clearAllTimers();
                  if (typeof onlineSession?.onLeave === 'function') {
                    onlineSession.onLeave();
                  } else {
                    onBack?.();
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 font-black text-sm cursor-pointer"
              >
                {isZh ? '確認棄權退出' : 'Forfeit & Leave'}
              </button>
            </div>
          </div>
        )}

        {/* 2.5D Arcade Victory Showcase Overlay */}
        {phase === 'result' && winnerSide && (() => {
          const isAlphabetMode =
            qualifyingBook === 'abc' ||
            selectedUnits.includes('abc') ||
            String(selectedBook).toLowerCase() === 'abc';
          const effectiveQualifyingBook = isAlphabetMode
            ? 'abc'
            : qualifyingBook ||
              (selectedBook && selectedBook !== 'all' ? String(selectedBook) : null);
          const matchSeconds = Math.max(2, finalSeconds || 2);
          const isDraw = winnerSide === 'draw';
          const isVoid = winnerSide === 'void';
          const isNeutralResult = isDraw || isVoid;
          const is1PVictory = matchMode === '1p' && !isOnline && winnerSide === 'left' && !isNeutralResult;
          const isVersusSummary = matchMode === '2p' || isOnline;
          const leftDisplayName = isOnline
            ? onlineSession?.myName || (isZh ? leftFighter.nameZh : leftFighter.nameEn)
            : 'P1';
          const rightDisplayName = isOnline
            ? onlineSession?.opponentName || (isZh ? rightFighter.nameZh : rightFighter.nameEn)
            : 'P2';
          const finishReasonLabel =
            finishReason === 'timeup'
              ? isZh
                ? '90秒時間到・殘血判定'
                : '90s Time Up · HP Decision'
              : finishReason === 'void_forfeit'
                ? isZh
                  ? '開場未達作答門檻提前結束'
                  : 'Ended Before First Answer'
                : finishReason === 'forfeit'
                  ? isZh
                    ? '對手離線棄權'
                    : 'Opponent Forfeit'
                  : isZh
                    ? 'KO 決勝'
                    : 'K.O. Finish';

          return (
            <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md overflow-y-auto p-3 sm:p-6">
              {/* Spinning Anime Speedlines */}
              <div
                className="fixed inset-[-60%] opacity-20 animate-spin pointer-events-none"
                style={{
                  animationDuration: '14s',
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(251,191,36,0.55) 0deg 8deg, transparent 8deg 20deg)',
                }}
              />

              <div className="relative z-10 max-w-xl w-full mx-auto min-h-full flex flex-col items-center justify-center text-center py-2">
                {/* 2.5D Spotlight Ring + Winner or Draw/Void Portraits */}
                <div className="relative flex flex-col items-center mb-2">
                  <div
                    className="absolute -bottom-2 w-44 sm:w-56 h-10 rounded-full border-4 border-amber-300/70 bg-amber-400/20 blur-[1px]"
                    style={{ transform: 'perspective(300px) rotateX(62deg)' }}
                  />
                  {isNeutralResult || !winnerFighter ? (
                    <div className="flex items-end justify-center gap-3">
                      <img
                        src={leftFighter.poses.idle}
                        alt={leftFighter.nameZh}
                        className="h-32 sm:h-44 max-h-[28vh] w-auto object-contain drop-shadow-[0_0_20px_rgba(251,191,36,0.55)]"
                      />
                      <img
                        src={rightFighter.poses.idle}
                        alt={rightFighter.nameZh}
                        className="h-32 sm:h-44 max-h-[28vh] w-auto object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.55)] -scale-x-100"
                      />
                    </div>
                  ) : (
                    <img
                      src={winnerFighter.poses.victory}
                      alt={winnerFighter.nameZh}
                      className={`h-40 sm:h-56 max-h-[34vh] w-auto object-contain drop-shadow-[0_0_28px_rgba(251,191,36,0.75)] scale-110 transition-transform duration-700 ${
                        winnerSide === 'right' ? '-scale-x-100' : ''
                      }`}
                    />
                  )}
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-300 text-xs font-black mb-1">
                  <Trophy className="w-4 h-4" />
                  <span>
                    {isNeutralResult
                      ? finishReasonLabel
                      : `${isZh ? winnerFighter.nameZh : winnerFighter.nameEn} · ${finishReasonLabel}`}
                  </span>
                </div>

                <h2 className="text-3xl sm:text-5xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-300 to-orange-500 drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]">
                  {isVoid
                    ? isZh
                      ? '對局提前結束'
                      : 'MATCH VOID'
                    : isDraw
                      ? isZh
                        ? 'DRAW! 平手'
                        : 'DRAW!'
                      : matchMode === '1p' || isOnline
                        ? winnerSide === 'left'
                          ? 'YOU WIN!'
                          : 'DEFEAT...'
                        : winnerSide === 'left'
                          ? 'P1 WINS!'
                          : 'P2 WINS!'}
                </h2>

                {/* Match Stats: Side-by-Side Comparison for 2P/Online vs Single Player Card for 1P */}
                {isVersusSummary ? (
                  <div className="mt-3 w-full max-w-md space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-xs font-black text-sky-200">
                      <span>{isZh ? '對戰歷時' : 'Match Time'}:</span>
                      <span className="text-sky-300">{matchSeconds}{isZh ? '秒' : 's'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-left">
                      {[
                        {
                          side: 'left',
                          title: leftDisplayName,
                          fighter: leftFighter,
                          stats: leftState,
                          isWin: winnerSide === 'left',
                        },
                        {
                          side: 'right',
                          title: rightDisplayName,
                          fighter: rightFighter,
                          stats: rightState,
                          isWin: winnerSide === 'right',
                        },
                      ].map((row) => (
                        <div
                          key={row.side}
                          className={`rounded-2xl p-3 border-2 ${
                            row.isWin
                              ? 'bg-amber-500/15 border-amber-400/70 shadow-lg shadow-amber-500/10'
                              : 'bg-white/10 border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-2">
                            <span className="text-xs font-black text-white truncate">
                              {row.title}
                            </span>
                            {row.isWin && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">
                                WIN
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-slate-300 truncate mb-1.5">
                            {isZh ? row.fighter.nameZh : row.fighter.nameEn}
                          </div>
                          <div className="space-y-1 text-xs font-black">
                            <div className="flex justify-between">
                              <span className="text-slate-300">{isZh ? '剩餘血量' : 'HP'}</span>
                              <span className="text-rose-300">{row.stats.hp}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-300">{isZh ? '答對題數' : 'Hits'}</span>
                              <span className="text-emerald-300">{row.stats.correctCount}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-300">{isZh ? '最高連擊' : 'Max Combo'}</span>
                              <span className="text-amber-300">{row.stats.maxCombo}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-4 gap-2 w-full max-w-md">
                    <div className="rounded-2xl bg-white/10 border border-sky-300/35 px-2 py-2">
                      <div className="text-[10px] text-sky-200 font-bold">
                        {isZh ? '通關秒數' : 'Time'}
                      </div>
                      <div className="text-base sm:text-lg font-black text-sky-300">
                        {matchSeconds}{isZh ? '秒' : 's'}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/10 border border-rose-300/35 px-2 py-2">
                      <div className="text-[10px] text-rose-200 font-bold">
                        {isZh ? '剩餘血量' : 'Left HP'}
                      </div>
                      <div className="text-base sm:text-lg font-black text-rose-300">
                        {leftState.hp}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/10 border border-white/15 px-2 py-2">
                      <div className="text-[10px] text-slate-300 font-bold">
                        {isZh ? 'P1 答對' : 'Hits'}
                      </div>
                      <div className="text-base sm:text-lg font-black text-emerald-300">
                        {leftState.correctCount}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/10 border border-white/15 px-2 py-2">
                      <div className="text-[10px] text-slate-300 font-bold">
                        {isZh ? '最高連擊' : 'Combo'}
                      </div>
                      <div className="text-base sm:text-lg font-black text-amber-300">
                        {leftState.maxCombo}
                      </div>
                    </div>
                  </div>
                )}

                {/* Newly Unlocked Boss Celebration */}
                {justUnlockedFighter && (
                  <div className="mt-3 w-full max-w-md rounded-2xl bg-gradient-to-r from-amber-500/25 via-emerald-500/25 to-amber-500/25 border-2 border-amber-300 px-4 py-2.5 flex items-center gap-3 shadow-lg">
                    <img
                      src={justUnlockedFighter.poses.idle}
                      alt={justUnlockedFighter.nameZh}
                      className="w-11 h-11 object-contain shrink-0"
                    />
                    <div className="text-left min-w-0">
                      <div className="text-xs font-black text-amber-300">
                        {isZh ? '🔓 成功討伐・新解鎖參戰角色！' : '🔓 Boss Defeated — Fighter Unlocked!'}
                      </div>
                      <div className="text-xs font-bold text-white truncate">
                        {isZh
                          ? `${justUnlockedFighter.nameZh} 已加入你的 1P / 2P 出戰陣容！`
                          : `${justUnlockedFighter.nameEn} is now playable in 1P & 2P!`}
                      </div>
                    </div>
                  </div>
                )}

                {/* Mode-Specific Leaderboard & Coin Settlement */}
                {matchMode === '1p' && !isOnline && (
                  is1PVictory && !usedPauseInMatch ? (
                    <div className="mt-3 w-full max-w-md text-left">
                      <HonorSubmissionCard
                        mode={isAlphabetMode ? 'word-arena-abc' : 'word-arena'}
                        book={effectiveQualifyingBook}
                        qualifyingBook={effectiveQualifyingBook}
                        score={leftState.hp}
                        correctCount={leftState.correctCount}
                        time={matchSeconds}
                        totalCount={Math.max(leftState.correctCount + leftState.wrongCount, 1)}
                        rangeText={`${scopeSummaryLabel} · ${isZh ? rightFighter.nameZh : rightFighter.nameEn} (${leftState.hp} HP)`}
                      />
                    </div>
                  ) : is1PVictory && usedPauseInMatch ? (
                    <div className="mt-3 w-full max-w-md rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs font-bold text-amber-200">
                      {isZh
                        ? '⏸️ 本局曾使用暫停，成績保留為練習紀錄（不計入競速英雄榜）；不暫停再戰一場即可上榜並賺取金幣！'
                        : '⏸️ Paused during this match — saved as practice only (excluded from speed leaderboard). Rematch without pausing to rank!'}
                    </div>
                  ) : (
                    <div className="mt-3 w-full max-w-md rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-2.5 text-xs font-bold text-rose-200">
                      {isZh
                        ? '⚔️ 擊敗神獸即可登錄「最快通關英雄榜」（秒數越快越前，同秒數比剩餘血量）並賺取宇宙金幣！'
                        : '⚔️ Defeat the Guardian to rank on the Fastest Clear Leaderboard (Time ASC, ties broken by remaining HP) and earn coins!'}
                    </div>
                  )
                )}

                {matchMode === '2p' && !isOnline && (
                  <div className="mt-3 w-full max-w-md rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs font-bold text-amber-200">
                    {isZh
                      ? '🎮 2P 同屏友誼對戰（純同樂，不計入排行榜與金幣；切換 1P 挑戰神獸或多人連線對戰可上榜並賺金幣！）'
                      : '🎮 2P Same-Screen Friendly Match (for fun — no leaderboard/coins; play 1P or Online VS for rankings & coins!)'}
                  </div>
                )}

                {isOnline && (
                  <div className={`mt-3 w-full max-w-md rounded-2xl px-4 py-2.5 text-xs font-black border ${
                    isVoid
                      ? 'bg-slate-800/80 border-slate-600 text-slate-200'
                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  }`}>
                    {isVoid
                      ? isZh
                        ? '⚠️ 雙方尚未答題即離場結束，本次不計入勝場與金幣（房間已釋出）。'
                        : '⚠️ Match ended before any correct answer — 0 wins & 0 coins awarded (room released).'
                      : winnerSide === 'left'
                        ? isZh
                          ? '👑 恭喜勝出！連線勝場已計入英雄榜 ＋ 獲得 +15 宇宙金幣！'
                          : '👑 Victory! Win recorded on Hall of Fame + 15 Coins!'
                        : isDraw
                          ? isZh
                            ? '🤝 勢均力敵平手收場！獲得完賽鼓勵 +5 宇宙金幣！'
                            : '🤝 Evenly matched draw! Participation reward: +5 Coins!'
                          : isZh
                            ? '👏 精彩交鋒！獲得完賽鼓勵 +5 宇宙金幣！'
                            : '👏 Great duel! Participation reward: +5 Coins!'}
                  </div>
                )}

                {/* Post-match Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  {isOnline ? (
                    <button
                      onClick={() => {
                        clearAllTimers();
                        if (typeof onlineSession?.onLeave === 'function') {
                          onlineSession.onLeave();
                        } else {
                          onBack?.();
                        }
                      }}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 hover:brightness-110 font-black text-sm shadow-lg cursor-pointer"
                    >
                      {isZh ? '返回多人連線擂台' : 'Return to Live Lobby'}
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={startMatch}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 font-black text-sm flex items-center gap-1.5 shadow-lg cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{isZh ? '再戰一場' : 'Rematch'}</span>
                      </button>
                      {matchMode === '1p' && winnerSide === 'left' && (() => {
                        const curIdx = PLAYABLE_BEASTS.findIndex((b) => b.id === rightFighterId);
                        const nextBeast = curIdx >= 0 && curIdx + 1 < PLAYABLE_BEASTS.length
                          ? PLAYABLE_BEASTS[curIdx + 1]
                          : null;
                        if (!nextBeast) return null;
                        return (
                          <button
                            onClick={() => returnToSetup(nextBeast.id)}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:brightness-110 font-black text-sm flex items-center gap-1.5 shadow-lg cursor-pointer"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>
                              {isZh ? `挑戰下一階：${nextBeast.nameZh}` : `Next: ${nextBeast.nameEn}`}
                            </span>
                          </button>
                        );
                      })()}
                      <button
                        onClick={() => returnToSetup()}
                        className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-black text-sm cursor-pointer"
                      >
                        {isZh ? '回選角旋轉台' : 'Character Select'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── BOTTOM ANSWER DECK (1P Wide + AI Gauge OR Online Rival OR 2P Split Screen) ── */}
      <div className="shrink-0 bg-slate-950 border-t border-slate-800 px-2.5 sm:px-5 py-2.5 sm:py-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:py-1.5">
        {matchMode === '1p' || isOnline ? (
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
            <div className="md:col-span-8">
              {renderQuestionDeck('left', leftState, isLeftStunned, phase !== 'battle' || isResolvingTimeUp)}
            </div>

            {/* Right Opponent Status Panel (AI Guardian or Live Online Rival) */}
            <div className="md:col-span-4 rounded-2xl border-2 border-indigo-500/40 bg-slate-900/90 p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400">
                    {isOnline
                      ? isZh
                        ? '跨機即時連線對手'
                        : 'Live Online Rival'
                      : isZh
                        ? '神獸 AI 讀題蓄氣'
                        : 'AI Guardian Gauge'}
                  </div>
                  <div className="text-sm sm:text-base font-black text-white truncate">
                    {isOnline
                      ? onlineSession.opponentName || (isZh ? rightFighter.nameZh : rightFighter.nameEn)
                      : isZh
                        ? rightFighter.nameZh
                        : rightFighter.nameEn}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-indigo-950 border border-indigo-400/40 text-indigo-200 text-xs font-black shrink-0">
                  {isOnline
                    ? 'LIVE 1v1'
                    : isZh
                      ? rightFighter.tierLabelZh
                      : rightFighter.tierLabelEn}
                </span>
              </div>

              {isOnline ? (
                <div className="my-2 px-3 py-2 rounded-xl bg-slate-950/90 border border-emerald-500/30 text-xs font-bold text-emerald-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                  <span>{isZh ? '雙機各自作答，2/5/8 連擊即時互轟！' : 'Real-time 2/5/8 combo battle!'}</span>
                </div>
              ) : (
                <div className="my-2">
                  <div className="w-full h-3.5 rounded-full bg-slate-950 border border-indigo-400/40 overflow-hidden p-0.5">
                    <div
                      ref={aiProgressBarRef}
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-rose-500 transition-none"
                      style={{ width: '0%' }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  {isZh ? `命中 ${rightState.correctCount}` : `Hits ${rightState.correctCount}`}
                </span>
                <span>
                  {isZh ? `連擊 ${rightState.combo}` : `Combo ${rightState.combo}`}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
            {renderQuestionDeck('left', leftState, isLeftStunned, phase !== 'battle' || isResolvingTimeUp)}
            {renderQuestionDeck('right', rightState, isRightStunned, phase !== 'battle' || isResolvingTimeUp)}
          </div>
        )}
      </div>
    </div>
  );
}

export function WordArenaGame(props) {
  if (props.onlineSession?.is2v2 && props.onlineSession?.team2v2Roster) {
    return <WordArena2v2View {...props} />;
  }
  return <WordArena1v1Inner {...props} />;
}
