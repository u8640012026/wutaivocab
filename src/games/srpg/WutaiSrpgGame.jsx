import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Coins,
  Flame,
  HelpCircle,
  Heart,
  Languages,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Timer,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { getLifetimeGrimoireStars } from '../../utils/grimoireHelper';
import { soundEngine, speakEnglish, stopSpeech } from '../../services/audio';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import {
  DIR_META,
  DIRS,
  manhattan,
  tileKey
} from './isoMath.js';
import { SRPG_STAGES, SRPG_UNIT_TEMPLATES } from './srpgRoster.js';
import { SrpgPrepCamp } from './SrpgPrepCamp.jsx';
import { SrpgBossIntroBanner } from './SrpgBossIntroBanner.jsx';
import { SrpgTutorialCoach } from './SrpgTutorialCoach.jsx';
import {
  COMBO_ATK_BONUS,
  COMBO_ATK_THRESHOLD,
  QUIZ_CORRECT_COINS,
  QUIZ_STREAK_BONUS_COINS,
  calculateCombatPreview,
  cancelPendingMove,
  computeMoveAttackPreview,
  computeReachableTiles,
  computeTargetsFrom,
  createBattleState,
  finalizeUnitTurn,
  findMovePath,
  getActiveUnit,
  getComboAtkBonus,
  getTurnOrderPreview,
  getUnitAt,
  moveUnitTo,
  resolveCombatAction
} from './srpgEngine.js';
import { chooseAiTurn } from './srpgAi.js';
import { buildSrpgQuestion, buildSrpgQuestionPool, resolveSrpgQuizScope } from './srpgQuestionEngine.js';
import { SrpgCanvas } from './SrpgCanvas.jsx';

const QUIZ_TIMEOUT_SEC = 20;

export const WutaiSrpgGame = ({ words = [], settings = {}, onBack }) => {
  const { lang, setLang } = useI18n();
  const isEn = lang === 'en';
  const { isDark, toggleTheme } = useTheme();
  const { currentStudent, srpgUnlocked, unlockSrpgPartner, addCoins, addQuestPoints } = useStudent();

  const studentIdKey = currentStudent?.student_id || 'guest';
  const [activeStageId, setActiveStageId] = useState('lakeside_meadow');
  const stage = SRPG_STAGES[activeStageId] || SRPG_STAGES.lakeside_meadow;
  const isTutorialStage = Boolean(stage.isTutorial);
  const lineupStorageKey = `wutai_srpg_lineup_${studentIdKey}`;
  const tutorialStorageKey = `wutai_srpg_tutorial_done_${studentIdKey}`;

  const [tutorialDone, setTutorialDone] = useState(() => {
    try {
      return localStorage.getItem(tutorialStorageKey) === '1';
    } catch (e) {
      return false;
    }
  });
  const [tutorialIntroStep, setTutorialIntroStep] = useState(0);
  const [showBossIntro, setShowBossIntro] = useState(false);

  const lifetimeMastered = useMemo(
    () => getLifetimeGrimoireStars(studentIdKey),
    [studentIdKey, currentStudent?.daily_quest]
  );
  const lifetimeStars = lifetimeMastered?.stars || 0;
  const manualSlotLimit = Math.min(stage.maxDeploy || 5, 2 + lifetimeStars);

  const [lineup, setLineup] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(lineupStorageKey) || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        const valid = saved.filter((id) => {
          const tpl = SRPG_UNIT_TEMPLATES[id];
          return tpl && !tpl.aiAllyOnly && (tpl.defaultUnlocked || srpgUnlocked?.includes(id));
        });
        if (valid.length > 0) return valid.slice(0, manualSlotLimit);
      }
    } catch (e) {}
    return ['blade', 'singer'];
  });

  const effectiveLineup = useMemo(() => {
    const valid = (Array.isArray(lineup) ? lineup : []).filter((id) => {
      const tpl = SRPG_UNIT_TEMPLATES[id];
      return tpl && !tpl.aiAllyOnly && (tpl.defaultUnlocked || srpgUnlocked?.includes(id));
    });
    const limited = valid.slice(0, manualSlotLimit);
    return limited.length > 0 ? limited : ['blade', 'singer'].slice(0, manualSlotLimit);
  }, [lineup, srpgUnlocked, manualSlotLimit]);

  const handleChangeLineup = useCallback(
    (nextLineup) => {
      const sanitized = (Array.isArray(nextLineup) ? nextLineup : [])
        .filter((id) => {
          const tpl = SRPG_UNIT_TEMPLATES[id];
          return tpl && !tpl.aiAllyOnly && (tpl.defaultUnlocked || srpgUnlocked?.includes(id));
        })
        .slice(0, manualSlotLimit);
      setLineup(sanitized);
      try {
        localStorage.setItem(lineupStorageKey, JSON.stringify(sanitized));
      } catch (e) {}
    },
    [lineupStorageKey, manualSlotLimit, srpgUnlocked]
  );

  const scope = useMemo(
    () =>
      resolveSrpgQuizScope({
        settings,
        qualifyingBook: settings?.qualifyingBook || settings?.selectedBook,
        grade: currentStudent?.grade
      }),
    [settings, currentStudent?.grade]
  );

  const questionPool = useMemo(() => buildSrpgQuestionPool(words, scope), [words, scope]);

  const [battleState, setBattleState] = useState(() =>
    createBattleState({ stageId: 'lakeside_meadow', mode: '1p' })
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(() => Boolean(soundEngine.isMuted));
  const [showRulesModal, setShowRulesModal] = useState(false);

  // Cursor & touch preview state (shared across mouse / keyboard / touch)
  const [cursorTile, setCursorTile] = useState(null);
  const [previewTile, setPreviewTile] = useState(null);
  const [inspectedUnitUid, setInspectedUnitUid] = useState(null);

  // Quiz state (20s countdown starts ONLY when quiz opens)
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizTimeLeft, setQuizTimeLeft] = useState(QUIZ_TIMEOUT_SEC);
  const [quizFeedback, setQuizFeedback] = useState(null); // { isCorrect, label, en, zh }

  // Active VFX events sent to canvas
  const [activeEffects, setActiveEffects] = useState([]);
  const [newlyUnlockedId, setNewlyUnlockedId] = useState(null);

  const usedWordIdsRef = useRef(new Set());
  const matchStartMsRef = useRef(Date.now());
  const quizLockedRef = useRef(false);
  const settledMatchRef = useRef(false);
  const timersRef = useRef([]);
  const battleStateRef = useRef(battleState);
  battleStateRef.current = battleState;
  const aiRunningTurnRef = useRef('');

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      stopSpeech();
    };
  }, [clearAllTimers]);

  const activeUnit = useMemo(() => getActiveUnit(battleState), [battleState]);
  const comboBonus = getComboAtkBonus(battleState.streak);

  const reachableMap = useMemo(() => {
    if (!activeUnit || battleState.phase !== 'move') return new Map();
    return computeReachableTiles(battleState, activeUnit.uid);
  }, [battleState, activeUnit]);

  const moveAttackPreviewMap = useMemo(() => {
    if (!activeUnit || battleState.phase !== 'move') return new Map();
    return computeMoveAttackPreview(battleState, activeUnit, reachableMap);
  }, [battleState, activeUnit, reachableMap]);

  const inspectedUnit = useMemo(
    () => battleState.units.find((u) => u.uid === inspectedUnitUid && u.hp > 0) || null,
    [battleState.units, inspectedUnitUid]
  );

  const inspectedMoveMap = useMemo(() => {
    if (!inspectedUnit) return null;
    return computeReachableTiles(battleState, inspectedUnit.uid);
  }, [battleState, inspectedUnit]);

  const targetInfo = useMemo(() => {
    if (!activeUnit || battleState.phase !== 'target') return null;
    return computeTargetsFrom(battleState, activeUnit);
  }, [battleState, activeUnit]);

  const turnOrderList = useMemo(
    () => getTurnOrderPreview(battleState.units, 8, battleState.activeUid),
    [battleState.units, battleState.activeUid]
  );

  // Initialize cursor on active unit when entering a human turn
  useEffect(() => {
    if (!hasStarted || !activeUnit) return;
    if (battleState.phase === 'move') {
      setCursorTile({ col: activeUnit.col, row: activeUnit.row });
      setPreviewTile(null);
      setInspectedUnitUid(null);
    }
  }, [hasStarted, battleState.phase, battleState.activeUid, activeUnit]);

  // Quiz 20s countdown timer (runs ONLY during 'quiz' phase when feedback is not showing)
  useEffect(() => {
    if (!hasStarted || battleState.phase !== 'quiz' || !activeQuiz || quizFeedback) {
      return undefined;
    }

    const interval = setInterval(() => {
      setQuizTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        if (prev <= 6) {
          soundEngine.countdownTensionTick(prev - 1);
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [hasStarted, battleState.phase, activeQuiz, quizFeedback]);

  const handleWrongOrTimeoutQuiz = useCallback(
    (quizObj, isTimeout = false) => {
      if (!quizObj || quizLockedRef.current) return;
      quizLockedRef.current = true;
      soundEngine.wrong();

      const slowSpeakText = quizObj.ttsText || quizObj.correctEn || quizObj.correctLabel;
      if (slowSpeakText) {
        speakEnglish(slowSpeakText, { rate: 0.78 });
      }

      setQuizFeedback({
        isCorrect: false,
        isTimeout,
        correctLabel: quizObj.correctLabel,
        correctZh: quizObj.correctZh,
        correctEn: quizObj.correctEn || quizObj.correctLabel
      });

      setBattleState((prev) => {
        const missedEntry = quizObj.wordMeta
          ? {
              en: quizObj.wordMeta.en || quizObj.correctLabel,
              zh: quizObj.wordMeta.zh || quizObj.correctZh
            }
          : null;
        const alreadyLogged =
          missedEntry &&
          prev.wrongWords.some((w) => w.en.toLowerCase() === missedEntry.en.toLowerCase());
        return {
          ...prev,
          streak: 0,
          answeredCount: prev.answeredCount + 1,
          wrongWords:
            missedEntry && !alreadyLogged ? [...prev.wrongWords, missedEntry] : prev.wrongWords
        };
      });

      // Rest in place after brief review of correct answer -> proceed to facing phase
      scheduleTimer(() => {
        setActiveQuiz(null);
        setQuizFeedback(null);
        quizLockedRef.current = false;
        setBattleState((prev) => ({
          ...prev,
          phase: 'facing'
        }));
      }, 1700);
    },
    [scheduleTimer]
  );

  // Trigger timeout handler when quizTimeLeft hits 0
  useEffect(() => {
    if (battleState.phase === 'quiz' && activeQuiz && !quizFeedback && quizTimeLeft === 0) {
      handleWrongOrTimeoutQuiz(activeQuiz, true);
    }
  }, [battleState.phase, activeQuiz, quizFeedback, quizTimeLeft, handleWrongOrTimeoutQuiz]);

  const openQuizForUnit = useCallback(
    (nextState, unit) => {
      const targets = computeTargetsFrom(nextState, unit);
      const hasAttack = targets.attackTargets.length > 0;
      const hasHeal = targets.healTargets.length > 0;

      if (!hasAttack && !hasHeal) {
        // No targets in range: skip quiz cleanly and go to facing selection
        setBattleState({ ...nextState, phase: 'facing' });
        return;
      }

      const defaultMode = !hasAttack && hasHeal ? 'heal' : 'attack';
      const q = buildSrpgQuestion(questionPool, usedWordIdsRef.current);
      if (q?.wordId) usedWordIdsRef.current.add(q.wordId);

      quizLockedRef.current = false;
      setQuizFeedback(null);
      setQuizTimeLeft(QUIZ_TIMEOUT_SEC);
      setActiveQuiz(q);
      setPreviewTile(null);

      if (q?.ttsText && !soundEngine.isMuted) {
        speakEnglish(q.ttsText, { rate: 0.95 });
      }

      setBattleState({
        ...nextState,
        selectedActionMode: defaultMode,
        phase: 'quiz'
      });
    },
    [questionPool]
  );

  const handleConfirmMoveTo = useCallback(
    (destCol, destRow) => {
      if (!activeUnit || battleState.phase !== 'move') return;
      const key = tileKey(destCol, destRow);
      if (!reachableMap.has(key)) return;

      soundEngine.blockSnap(1);
      const path = findMovePath(battleState, activeUnit.uid, destCol, destRow);
      if (path.length > 1) {
        setActiveEffects([{ type: 'move', unitId: activeUnit.uid, path }]);
      }
      const moved = moveUnitTo(battleState, activeUnit.uid, destCol, destRow);
      const movedUnit = moved.units.find((u) => u.uid === activeUnit.uid);
      openQuizForUnit(moved, movedUnit);
    },
    [activeUnit, battleState, reachableMap, openQuizForUnit]
  );

  const handleSelectQuizOption = useCallback(
    (optIndex) => {
      if (battleState.phase !== 'quiz' || !activeQuiz || quizFeedback || quizLockedRef.current) return;
      const picked = activeQuiz.options[optIndex];
      if (!picked) return;

      if (!picked.isCorrect) {
        handleWrongOrTimeoutQuiz(activeQuiz, false);
        return;
      }

      quizLockedRef.current = true;
      const nextStreak = battleState.streak + 1;
      const earned =
        QUIZ_CORRECT_COINS + (nextStreak >= COMBO_ATK_THRESHOLD ? QUIZ_STREAK_BONUS_COINS : 0);

      if (nextStreak >= COMBO_ATK_THRESHOLD) {
        soundEngine.combo(nextStreak);
      } else {
        soundEngine.correct();
      }

      setQuizFeedback({
        isCorrect: true,
        earned,
        nextStreak,
        correctLabel: activeQuiz.correctLabel,
        correctZh: activeQuiz.correctZh
      });

      setBattleState((prev) => ({
        ...prev,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        matchCoins: prev.matchCoins + earned,
        answeredCount: prev.answeredCount + 1,
        correctCount: prev.correctCount + 1
      }));

      scheduleTimer(() => {
        setActiveQuiz(null);
        setQuizFeedback(null);
        quizLockedRef.current = false;
        setBattleState((prev) => ({
          ...prev,
          phase: 'target'
        }));
      }, 650);
    },
    [battleState.phase, battleState.streak, activeQuiz, quizFeedback, handleWrongOrTimeoutQuiz, scheduleTimer]
  );

  const playCombatEventsSfx = useCallback(
    (events = []) => {
      for (const ev of events) {
        if (ev.type === 'heal') {
          soundEngine.classroomSparkle();
          continue;
        }
        const delayMs =
          ev.type === 'counter'
            ? 840
            : ev.swingIndex === 1
            ? 430
            : ev.totalSwings > 1
            ? 220
            : 120;
        scheduleTimer(() => {
          if (ev.dodged) soundEngine.click();
          else if (ev.blocked) soundEngine.blockSnap(2);
          else if (ev.ko) soundEngine.arcadeKo();
          else if (ev.swingIndex === 1 || ev.arc === 'back') soundEngine.arcadeHitHeavy();
          else soundEngine.arcadeHitLight();
        }, delayMs);
      }
    },
    [scheduleTimer]
  );

  const executePlayerTarget = useCallback(
    (targetUnit) => {
      if (!activeUnit || !targetUnit || battleState.phase !== 'target') return;

      const isHealTarget =
        battleState.selectedActionMode === 'heal' &&
        targetInfo?.healTargets?.some((u) => u.uid === targetUnit.uid);
      const isAttackTarget =
        battleState.selectedActionMode !== 'heal' &&
        targetInfo?.attackTargets?.some((u) => u.uid === targetUnit.uid);

      // Allow smart direct click on ally/enemy if only the other mode matches
      let resolvedMode = null;
      if (isHealTarget) resolvedMode = 'heal';
      else if (isAttackTarget) resolvedMode = 'attack';
      else if (targetInfo?.healTargets?.some((u) => u.uid === targetUnit.uid)) resolvedMode = 'heal';
      else if (targetInfo?.attackTargets?.some((u) => u.uid === targetUnit.uid)) resolvedMode = 'attack';
      else return;

      const { nextState, events } = resolveCombatAction(battleState, {
        attackerId: activeUnit.uid,
        targetId: targetUnit.uid,
        targetTile: { col: targetUnit.col, row: targetUnit.row },
        actionType: resolvedMode,
        comboBonus
      });

      playCombatEventsSfx(events);
      setActiveEffects(events);
      setPreviewTile(null);

      const actingNow = nextState.units.find((u) => u.uid === activeUnit.uid);
      const p2Dead = !nextState.units.some((u) => u.team === 'p2' && u.hp > 0);
      const p1Dead = !nextState.units.some((u) => u.team === 'p1' && u.hp > 0);
      const hasCounter = events.some((ev) => ev.type === 'counter');
      const settleDelay = hasCounter ? 1150 : 880;

      if (p2Dead || p1Dead || !actingNow || actingNow.hp <= 0) {
        setBattleState({
          ...nextState,
          phase: 'resolving'
        });
        scheduleTimer(() => {
          setBattleState((prev) => finalizeUnitTurn(prev, activeUnit.uid, actingNow?.facing || 'sw'));
        }, settleDelay);
      } else {
        setBattleState({
          ...nextState,
          phase: 'facing'
        });
      }
    },
    [activeUnit, battleState, targetInfo, comboBonus, scheduleTimer, playCombatEventsSfx]
  );

  const handleSelectFacing = useCallback(
    (dir) => {
      if (!activeUnit || battleState.phase !== 'facing') return;
      soundEngine.click();
      setPreviewTile(null);
      setBattleState((prev) => finalizeUnitTurn(prev, activeUnit.uid, dir));
    },
    [activeUnit, battleState.phase]
  );

  const handleSkipTargetToFacing = useCallback(() => {
    if (!activeUnit || battleState.phase !== 'target') return;
    soundEngine.click();
    setPreviewTile(null);
    setBattleState((prev) => ({
      ...prev,
      phase: 'facing'
    }));
  }, [activeUnit, battleState.phase]);

  const handleCancelMoveFromTarget = useCallback(() => {
    if (!activeUnit || battleState.phase !== 'target') return;
    soundEngine.click();
    setPreviewTile(null);
    setBattleState((prev) => cancelPendingMove(prev, activeUnit.uid));
  }, [activeUnit, battleState.phase]);

  // AI Turn Orchestration (guarded against re-entry on intermediate state updates)
  useEffect(() => {
    if (!hasStarted || battleState.phase !== 'ai_acting') {
      aiRunningTurnRef.current = '';
      return undefined;
    }

    const turnSig = `${battleState.turnNumber}:${battleState.activeUid}`;
    if (aiRunningTurnRef.current === turnSig) return undefined;
    aiRunningTurnRef.current = turnSig;

    const snap = battleStateRef.current;
    const aiUnit = getActiveUnit(snap);
    if (!aiUnit) {
      aiRunningTurnRef.current = '';
      return undefined;
    }

    scheduleTimer(() => {
      // In Stage 0 Tutorial Camp, enemy dummy holds position so drills stay deterministic
      if (snap.stageId === 'tutorial_camp') {
        setBattleState((prev) => finalizeUnitTurn(prev, aiUnit.uid, aiUnit.facing));
        return;
      }

      const plan = chooseAiTurn(snap, aiUnit.uid);
      if (!plan) {
        setBattleState((prev) => finalizeUnitTurn(prev, aiUnit.uid, aiUnit.facing));
        return;
      }

      const path = findMovePath(snap, aiUnit.uid, plan.dest.col, plan.dest.row);
      if (path.length > 1) {
        setActiveEffects([{ type: 'move', unitId: aiUnit.uid, path }]);
      }
      const moved = moveUnitTo(snap, aiUnit.uid, plan.dest.col, plan.dest.row);
      setBattleState(moved);
      soundEngine.blockSnap(0);

      const walkWaitMs = Math.max(460, (path.length - 1) * 140 + 160);
      scheduleTimer(() => {
        if (plan.actionType === 'wait' || !plan.targetId) {
          setBattleState((prev) => finalizeUnitTurn(prev, aiUnit.uid, plan.endFacing));
          return;
        }

        const { nextState, events } = resolveCombatAction(moved, {
          attackerId: aiUnit.uid,
          targetId: plan.targetId,
          targetTile: plan.targetTile,
          actionType: plan.actionType,
          comboBonus: 0
        });

        playCombatEventsSfx(events);
        setActiveEffects(events);
        setBattleState(nextState);

        const aiSettleMs = events.some((ev) => ev.type === 'counter') ? 1150 : 880;
        scheduleTimer(() => {
          setBattleState((prev) => finalizeUnitTurn(prev, aiUnit.uid, plan.endFacing));
        }, aiSettleMs);
      }, walkWaitMs);
    }, 520);

    return undefined;
  }, [hasStarted, battleState.phase, battleState.turnNumber, battleState.activeUid, scheduleTimer, playCombatEventsSfx]);

  // Victory / Defeat settlement side effects (outside setState updater)
  useEffect(() => {
    if (settledMatchRef.current) return;
    if (battleState.phase !== 'victory' && battleState.phase !== 'defeat') return;
    settledMatchRef.current = true;

    if (battleState.phase === 'victory') {
      soundEngine.win();
      if (isTutorialStage) {
        try {
          localStorage.setItem(tutorialStorageKey, '1');
        } catch (e) {}
        setTutorialDone(true);
        addCoins?.(10);
        return;
      }
      const baseCoins = battleState.matchCoins + 15;
      const isEliteSquad = effectiveLineup.length > 0 && effectiveLineup.length <= 2;
      const totalCoins = isEliteSquad ? Math.round(baseCoins * 1.2) : baseCoins;
      if (totalCoins > 0) addCoins?.(totalCoins);
      addQuestPoints?.(20);
      if (stage.unlockReward) {
        unlockSrpgPartner?.(stage.unlockReward, { stageId: stage.id })
          .then((res) => {
            if (res?.newlyUnlocked) {
              setNewlyUnlockedId(stage.unlockReward);
              soundEngine.powerUp();
            }
          })
          .catch(() => {});
      }
    } else {
      soundEngine.wrong();
      if (battleState.matchCoins > 0) {
        addCoins?.(Math.floor(battleState.matchCoins * 0.5));
      }
      addQuestPoints?.(5);
    }
  }, [
    battleState.phase,
    battleState.matchCoins,
    addCoins,
    addQuestPoints,
    unlockSrpgPartner,
    stage.unlockReward,
    stage.id,
    effectiveLineup.length,
    isTutorialStage,
    tutorialStorageKey
  ]);

  const handleTileActivate = useCallback(
    (tile) => {
      if (!hasStarted || !activeUnit) return;
      setCursorTile(tile);
      setPreviewTile(null);

      if (battleState.phase === 'move') {
        const unitOnTile = getUnitAt(battleState, tile.col, tile.row);
        if (unitOnTile && unitOnTile.uid !== activeUnit.uid) {
          setInspectedUnitUid((prev) => (prev === unitOnTile.uid ? null : unitOnTile.uid));
          return;
        }
        setInspectedUnitUid(null);
        if (reachableMap.has(tileKey(tile.col, tile.row))) {
          handleConfirmMoveTo(tile.col, tile.row);
        }
      } else if (battleState.phase === 'target') {
        const unitOnTile = getUnitAt(battleState, tile.col, tile.row);
        if (unitOnTile) {
          executePlayerTarget(unitOnTile);
        }
      }
    },
    [
      hasStarted,
      activeUnit,
      battleState,
      reachableMap,
      handleConfirmMoveTo,
      executePlayerTarget
    ]
  );

  const handleTouchPreviewTile = useCallback(
    (tile) => {
      if (!hasStarted) return;
      soundEngine.click();
      setCursorTile(tile);
      setPreviewTile(tile);
      const tileUnit = getUnitAt(battleState, tile.col, tile.row);
      if (battleState.phase === 'move' && tileUnit && tileUnit.uid !== activeUnit?.uid) {
        setInspectedUnitUid(tileUnit.uid);
      } else if (battleState.phase === 'move') {
        setInspectedUnitUid(null);
      }
    },
    [hasStarted, battleState, activeUnit?.uid]
  );

  // Keyboard support: WASD / Arrows, Enter/Space, Esc, 1/2/3
  useEffect(() => {
    if (!hasStarted || showRulesModal) return undefined;

    const onKeyDown = (e) => {
      const key = e.key;

      if (battleState.phase === 'quiz' && activeQuiz && !quizFeedback) {
        if (key === '1' || key === '2' || key === '3') {
          e.preventDefault();
          handleSelectQuizOption(Number(key) - 1);
        }
        return;
      }

      if (battleState.phase === 'facing') {
        const keyMap = {
          ArrowDown: 'sw',
          s: 'sw',
          S: 'sw',
          ArrowRight: 'se',
          d: 'se',
          D: 'se',
          ArrowLeft: 'nw',
          a: 'nw',
          A: 'nw',
          ArrowUp: 'ne',
          w: 'ne',
          W: 'ne'
        };
        if (keyMap[key]) {
          e.preventDefault();
          handleSelectFacing(keyMap[key]);
          return;
        }
        if (key === 'Enter' || key === ' ') {
          e.preventDefault();
          handleSelectFacing(activeUnit?.facing || 'sw');
        }
        return;
      }

      if (battleState.phase === 'move' || battleState.phase === 'target') {
        const moveDelta = {
          ArrowUp: { dc: 0, dr: -1 },
          w: { dc: 0, dr: -1 },
          W: { dc: 0, dr: -1 },
          ArrowDown: { dc: 0, dr: 1 },
          s: { dc: 0, dr: 1 },
          S: { dc: 0, dr: 1 },
          ArrowLeft: { dc: -1, dr: 0 },
          a: { dc: -1, dr: 0 },
          A: { dc: -1, dr: 0 },
          ArrowRight: { dc: 1, dr: 0 },
          d: { dc: 1, dr: 0 },
          D: { dc: 1, dr: 0 }
        }[key];

        if (moveDelta) {
          e.preventDefault();
          setCursorTile((prev) => {
            const base = prev || (activeUnit ? { col: activeUnit.col, row: activeUnit.row } : { col: 0, row: 0 });
            return {
              col: Math.max(0, Math.min(battleState.cols - 1, base.col + moveDelta.dc)),
              row: Math.max(0, Math.min(battleState.rows - 1, base.row + moveDelta.dr))
            };
          });
          return;
        }

        if (key === 'Enter' || key === ' ') {
          e.preventDefault();
          const target = previewTile || cursorTile;
          if (target) handleTileActivate(target);
          return;
        }

        if (key === 'Escape') {
          e.preventDefault();
          if (previewTile) setPreviewTile(null);
          else if (battleState.phase === 'target') handleSkipTargetToFacing();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasStarted,
    showRulesModal,
    battleState.phase,
    battleState.cols,
    battleState.rows,
    activeQuiz,
    quizFeedback,
    activeUnit,
    cursorTile,
    previewTile,
    handleSelectQuizOption,
    handleSelectFacing,
    handleTileActivate,
    handleSkipTargetToFacing
  ]);

  const handleRestart = useCallback(() => {
    clearAllTimers();
    stopSpeech();
    soundEngine.init();
    soundEngine.click();
    usedWordIdsRef.current.clear();
    settledMatchRef.current = false;
    quizLockedRef.current = false;
    aiRunningTurnRef.current = '';
    matchStartMsRef.current = Date.now();
    setNewlyUnlockedId(null);
    setActiveQuiz(null);
    setQuizFeedback(null);
    setPreviewTile(null);
    setActiveEffects([]);
    setBattleState(
      createBattleState({
        stageId: 'lakeside_meadow',
        mode: '1p',
        lineup: effectiveLineup,
        manualLimit: manualSlotLimit
      })
    );
    setHasStarted(true);
  }, [clearAllTimers, effectiveLineup, manualSlotLimit]);

  const handleStartBattle = useCallback(() => {
    soundEngine.init();
    soundEngine.powerUp();
    usedWordIdsRef.current.clear();
    settledMatchRef.current = false;
    quizLockedRef.current = false;
    aiRunningTurnRef.current = '';
    matchStartMsRef.current = Date.now();
    setActiveStageId('lakeside_meadow');
    setNewlyUnlockedId(null);
    setActiveQuiz(null);
    setQuizFeedback(null);
    setPreviewTile(null);
    setActiveEffects([]);
    setBattleState(
      createBattleState({
        stageId: 'lakeside_meadow',
        mode: '1p',
        lineup: effectiveLineup,
        manualLimit: manualSlotLimit
      })
    );
    setShowBossIntro(Boolean(SRPG_STAGES.lakeside_meadow?.bossIntro));
    setHasStarted(true);
  }, [effectiveLineup, manualSlotLimit]);

  const handleStartTutorialBattle = useCallback(() => {
    soundEngine.init();
    soundEngine.powerUp();
    usedWordIdsRef.current.clear();
    settledMatchRef.current = false;
    quizLockedRef.current = false;
    aiRunningTurnRef.current = '';
    matchStartMsRef.current = Date.now();
    setActiveStageId('tutorial_camp');
    setTutorialIntroStep(0);
    setShowBossIntro(false);
    setNewlyUnlockedId(null);
    setActiveQuiz(null);
    setQuizFeedback(null);
    setPreviewTile(null);
    setActiveEffects([]);
    setBattleState(
      createBattleState({
        stageId: 'tutorial_camp',
        mode: '1p'
      })
    );
    setHasStarted(true);
  }, []);

  const handleDismissTutorialPrompt = useCallback(() => {
    try {
      localStorage.setItem(tutorialStorageKey, '1');
    } catch (e) {}
    setTutorialDone(true);
  }, [tutorialStorageKey]);

  const handleSkipTutorial = useCallback(() => {
    clearAllTimers();
    stopSpeech();
    handleDismissTutorialPrompt();
    setActiveStageId('lakeside_meadow');
    setHasStarted(false);
  }, [clearAllTimers, handleDismissTutorialPrompt]);

  const handleProceedToStage1 = useCallback(() => {
    clearAllTimers();
    stopSpeech();
    handleDismissTutorialPrompt();
    setActiveStageId('lakeside_meadow');
    handleStartBattle();
  }, [clearAllTimers, handleDismissTutorialPrompt, handleStartBattle]);

  // Hover inspection info chip
  const inspectTile = previewTile || cursorTile;
  const hoverInspector = useMemo(() => {
    if (!inspectTile || !activeUnit) return null;
    const hoveredUnit = getUnitAt(battleState, inspectTile.col, inspectTile.row);
    const key = tileKey(inspectTile.col, inspectTile.row);
    const reachInfo = battleState.phase === 'move' ? reachableMap.get(key) : null;

    if (battleState.phase === 'target' && hoveredUnit && hoveredUnit.team !== activeUnit.team) {
      const canHit = targetInfo?.attackTargets?.some((u) => u.uid === hoveredUnit.uid);
      if (canHit) {
        const preview = calculateCombatPreview(activeUnit, hoveredUnit, comboBonus);
        return {
          type: 'combat',
          unit: hoveredUnit,
          preview
        };
      }
    }

    if (battleState.phase === 'move' && reachInfo) {
      const tempPos = { col: inspectTile.col, row: inspectTile.row };
      const reachTargets = computeTargetsFrom(battleState, activeUnit, tempPos);
      const nearestOpp = battleState.units
        .filter((u) => u.hp > 0 && u.team !== activeUnit.team)
        .reduce((min, u) => Math.min(min, manhattan(tempPos, u)), Infinity);
      return {
        type: 'move',
        steps: reachInfo.steps,
        nearestOpp: Number.isFinite(nearestOpp) ? nearestOpp : 0,
        canAttackCount: reachTargets.attackTargets.length,
        canHealCount: reachTargets.healTargets.length
      };
    }

    if (hoveredUnit) {
      return { type: 'unit', unit: hoveredUnit };
    }
    return null;
  }, [inspectTile, activeUnit, battleState, reachableMap, targetInfo, comboBonus]);

  const isTouchPreviewValid = useMemo(() => {
    if (!previewTile || !activeUnit) return false;
    const key = tileKey(previewTile.col, previewTile.row);
    if (battleState.phase === 'move') return reachableMap.has(key);
    if (battleState.phase === 'target') {
      const u = getUnitAt(battleState, previewTile.col, previewTile.row);
      if (!u) return false;
      return Boolean(
        targetInfo?.attackTargets?.some((t) => t.uid === u.uid) ||
          targetInfo?.healTargets?.some((t) => t.uid === u.uid)
      );
    }
    return false;
  }, [previewTile, activeUnit, battleState, reachableMap, targetInfo]);

  const isEnded = battleState.phase === 'victory' || battleState.phase === 'defeat';
  const matchElapsedSec = Math.max(1, Math.round((Date.now() - matchStartMsRef.current) / 1000));
  const finalScore =
    battleState.correctCount * 100 +
    battleState.bestStreak * 30 +
    (battleState.phase === 'victory' ? 300 : 0);
  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : settings?.qualifyingBook || (scope.bookRaw && scope.bookRaw !== 'all' ? scope.bookRaw : null);

  if (!hasStarted) {
    return (
      <SrpgPrepCamp
        stage={SRPG_STAGES.lakeside_meadow}
        lineup={effectiveLineup}
        onChangeLineup={handleChangeLineup}
        unlockedIds={srpgUnlocked || []}
        manualLimit={manualSlotLimit}
        lifetimeStars={lifetimeStars}
        onStartBattle={handleStartBattle}
        onStartTutorial={handleStartTutorialBattle}
        tutorialDone={tutorialDone}
        onDismissTutorialPrompt={handleDismissTutorialPrompt}
        onBack={() => {
          soundEngine.click();
          stopSpeech();
          onBack?.();
        }}
        isEn={isEn}
        onToggleLang={() => setLang(isEn ? 'zh' : 'en')}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <div
      data-srpg-root="true"
      className={`h-[100dvh] w-full overflow-hidden flex flex-col select-none ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-stone-900 text-stone-100'
      }`}
    >
      {/* ── Boss Intro Loading / Transition Banner (Stage 1+) ── */}
      {!isTutorialStage && showBossIntro && !isEnded && (
        <SrpgBossIntroBanner
          bossIntro={stage.bossIntro}
          isEn={isEn}
          onClose={() => setShowBossIntro(false)}
        />
      )}

      {/* ── Stage 0 Interactive Tutorial Coach ── */}
      {isTutorialStage && !isEnded && (
        <SrpgTutorialCoach
          introStep={tutorialIntroStep}
          onNextIntro={() => setTutorialIntroStep((s) => Math.min(3, s + 1))}
          onSkipTutorial={handleSkipTutorial}
          battleState={battleState}
          activeUnit={activeUnit}
          isEn={isEn}
        />
      )}

      {/* ── Top Compact Rukai HUD Bar ── */}
      <header
        className={`shrink-0 z-20 flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5 bg-gradient-to-r from-stone-950 via-red-950/90 to-stone-950 border-b-2 border-amber-500/50 shadow-md ${
          isTutorialStage && tutorialIntroStep === 0 ? 'ring-2 ring-emerald-400 animate-pulse' : ''
        }`}
      >
        {/* Left: Back + Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              stopSpeech();
              onBack?.();
            }}
            className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 text-xs font-bold transition cursor-pointer shrink-0"
            aria-label={isEn ? 'Back to Lobby' : '返回大廳'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isEn ? 'Lobby' : '大廳'}</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <Shield className="w-4 h-4 text-amber-400 shrink-0 hidden xs:block" />
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black tracking-wide text-amber-100 truncate">
                {isEn ? stage.titleEn : stage.titleZh}
              </h1>
            </div>
          </div>
        </div>

        {/* Center: 8-Slot Initiative Turn Order Strip (portraits safely framed, zero badge clipping) */}
        <div className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-2xl bg-black/40 border border-amber-500/30">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300/90 px-1">
            {isEn ? 'Order' : '順序'}
          </span>
          {turnOrderList.map((slot, idx) => (
            <div
              key={`${slot.uid}-${idx}`}
              title={`${isEn ? slot.nameEn : slot.nameZh} (SPD ${slot.spd})`}
              className={`relative w-8 h-8 rounded-full p-0.5 transition-transform ${
                idx === 0 ? 'scale-110 ring-2 ring-amber-300 shadow-md shadow-amber-500/40' : 'opacity-85'
              } ${slot.team === 'p1' ? 'bg-sky-500' : 'bg-rose-500'}`}
            >
              <img
                src={slot.portrait}
                alt={slot.nameEn}
                className="w-full h-full rounded-full object-cover bg-amber-50"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-slate-950 border border-amber-400/70 text-[9px] font-black text-amber-200 flex items-center justify-center leading-none">
                {idx + 1}
              </span>
            </div>
          ))}
        </div>

        {/* Right: Streak + Coins + Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            className={`px-2 py-0.5 rounded-xl text-[11px] font-black flex items-center gap-1 border ${
              comboBonus > 0
                ? 'bg-orange-500/30 border-orange-400 text-orange-200 animate-pulse'
                : 'bg-white/10 border-white/15 text-slate-200'
            }`}
            title={isEn ? '3+ streak grants +2 ATK & +5 bonus coins' : '連對 3 題起攻擊 +2、額外 +5 金幣'}
          >
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            <span>{battleState.streak}</span>
            {comboBonus > 0 && <span className="hidden sm:inline text-amber-300">+{COMBO_ATK_BONUS}</span>}
          </div>

          <div className="px-2 py-0.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-black flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{battleState.matchCoins}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              setShowRulesModal(true);
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 transition cursor-pointer"
            title={isEn ? 'Rules & Controls' : '規則與操作說明'}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const nextMuted = soundEngine.toggleMute();
              setIsMuted(nextMuted);
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title={isEn ? 'Toggle Audio' : '音效開關'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              toggleTheme?.();
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 transition cursor-pointer"
            title={isEn ? 'Day / Night Mode' : '日夜模式'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              setLang?.(isEn ? 'zh-TW' : 'en');
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200 transition cursor-pointer hidden xs:flex items-center gap-1 text-[11px] font-black"
            title={isEn ? 'Switch Language' : '中英切換'}
          >
            <Languages className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEn ? 'EN' : '中'}</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Turn Order Strip (< md) */}
      <div className="md:hidden shrink-0 flex items-center justify-center gap-1.5 px-2 py-1 bg-stone-950/95 border-b border-amber-500/25 overflow-x-auto">
        {turnOrderList.slice(0, 6).map((slot, idx) => (
          <div
            key={`mob-${slot.uid}-${idx}`}
            className={`relative w-7 h-7 rounded-full p-0.5 shrink-0 ${
              idx === 0 ? 'ring-2 ring-amber-300 scale-105' : 'opacity-80'
            } ${slot.team === 'p1' ? 'bg-sky-500' : 'bg-rose-500'}`}
          >
            <img
              src={slot.portrait}
              alt={slot.nameEn}
              className="w-full h-full rounded-full object-cover bg-amber-50"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-slate-950 border border-amber-400/70 text-[8px] font-black text-amber-200 flex items-center justify-center leading-none">
              {idx + 1}
            </span>
          </div>
        ))}
      </div>

      {/* ── Responsive Split Workspace: Left Battlefield + Right Command/Quiz Panel (Desktop/iPad) | Top/Bottom (Mobile) ── */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* ── Main Battlefield Canvas ── */}
        <main
          className={`relative flex-1 min-w-0 min-h-0 ${
            isTutorialStage && tutorialIntroStep === 1 ? 'ring-4 ring-inset ring-sky-400/90' : ''
          }`}
        >
        <SrpgCanvas
          state={battleState}
          isDark={isDark}
          reachableMap={reachableMap}
          moveAttackPreviewMap={moveAttackPreviewMap}
          inspectedMoveMap={inspectedMoveMap}
          inspectedUnitTeam={inspectedUnit?.team}
          targetInfo={targetInfo}
          cursorTile={cursorTile}
          previewTile={previewTile}
          activeEffects={activeEffects}
          onHoverTile={setCursorTile}
          onTileActivate={handleTileActivate}
          onTouchPreviewTile={handleTouchPreviewTile}
          onSelectFacing={handleSelectFacing}
        />

        {/* Lightweight Top-Left Hover / Tactical Inspector Chip */}
        {hasStarted && hoverInspector && !isEnded && (
          <div className="pointer-events-none absolute top-2 left-2 z-10 max-w-[260px] px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-amber-400/35 text-xs shadow-lg">
            {hoverInspector.type === 'combat' && (
              <div className="space-y-0.5">
                <div className="font-black text-rose-300 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>{isEn ? hoverInspector.unit.nameEn : hoverInspector.unit.nameZh}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200">
                    {hoverInspector.preview.arc === 'back'
                      ? isEn
                        ? 'BACK +50%'
                        : '背擊 +50%'
                      : hoverInspector.preview.arc === 'side'
                      ? isEn
                        ? 'SIDE +20%'
                        : '側擊 +20%'
                      : isEn
                      ? 'FRONT 100%'
                      : '正面 100%'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-200">
                  {isEn
                    ? `Dmg ${hoverInspector.preview.damage} • ${
                        hoverInspector.preview.canCounter
                          ? `Counter -${hoverInspector.preview.counterDamage}`
                          : 'No Counter'
                      }`
                    : `預計傷害 ${hoverInspector.preview.damage} • ${
                        hoverInspector.preview.canCounter
                          ? `會反擊 -${hoverInspector.preview.counterDamage}`
                          : '無反擊'
                      }`}
                </div>
              </div>
            )}

            {hoverInspector.type === 'move' && (
              <div className="text-[11px] text-slate-100 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-black text-sky-300">
                  {isEn ? `${hoverInspector.steps} steps` : `${hoverInspector.steps} 步`}
                </span>
                <span className="text-slate-300">
                  {isEn ? `Nearest foe: ${hoverInspector.nearestOpp}` : `距最近敵: ${hoverInspector.nearestOpp}`}
                </span>
                {hoverInspector.canAttackCount > 0 && (
                  <span className="font-bold text-rose-300">
                    {isEn ? `⚔️ ${hoverInspector.canAttackCount} in range` : `⚔️ 可攻 ${hoverInspector.canAttackCount}`}
                  </span>
                )}
                {hoverInspector.canHealCount > 0 && (
                  <span className="font-bold text-emerald-300">
                    {isEn ? `💚 Heal ${hoverInspector.canHealCount}` : `💚 可補 ${hoverInspector.canHealCount}`}
                  </span>
                )}
              </div>
            )}

            {hoverInspector.type === 'unit' && (
              <div className="text-[11px] flex items-center gap-2">
                <span
                  className={`font-black ${
                    hoverInspector.unit.team === 'p1' ? 'text-sky-300' : 'text-rose-300'
                  }`}
                >
                  {isEn ? hoverInspector.unit.nameEn : hoverInspector.unit.nameZh}
                  {hoverInspector.unit.isAiAlly ? ' (AI)' : ''}
                </span>
                <span className="text-slate-200 font-mono">
                  HP {hoverInspector.unit.hp}/{hoverInspector.unit.maxHp}
                </span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Right Command & Quiz Panel (Desktop/iPad) / Bottom Fixed Panel (Mobile) ── */}
      <aside
        className={`shrink-0 z-20 w-full h-[196px] md:h-auto md:w-80 lg:w-[340px] bg-stone-950/95 border-t-2 md:border-t-0 md:border-l-2 border-amber-500/40 px-3 py-2.5 md:p-4 flex flex-col justify-center overflow-y-auto ${
          isTutorialStage && tutorialIntroStep === 2 ? 'ring-4 ring-inset ring-amber-400/90' : ''
        }`}
      >
        <div className="w-full space-y-3">
          {/* MOVE PHASE */}
          {hasStarted && !isEnded && battleState.phase === 'move' && activeUnit && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={activeUnit.portrait}
                  alt={activeUnit.nameEn}
                  className="w-11 h-11 rounded-xl object-cover border-2 border-sky-400 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-white truncate">
                      {isEn ? activeUnit.nameEn : activeUnit.nameZh}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300">
                      HP {activeUnit.hp}/{activeUnit.maxHp}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-200/90 leading-snug">
                    {isEn ? 'Tap blue tile to move • Tap unit to inspect range' : '點藍格移動 • 點角色看移動範圍'}
                  </p>
                </div>
              </div>

              {inspectedUnit && (
                <div className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/15 flex items-center justify-between text-xs">
                  <span className={inspectedUnit.team === 'p1' ? 'font-black text-cyan-300' : 'font-black text-purple-300'}>
                    {isEn ? inspectedUnit.nameEn : inspectedUnit.nameZh}
                    {inspectedUnit.isAiAlly ? ' (AI)' : ''}
                  </span>
                  <span className="font-mono text-slate-200">
                    HP {inspectedUnit.hp}/{inspectedUnit.maxHp}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {previewTile && (
                  <>
                    <button
                      type="button"
                      disabled={!isTouchPreviewValid}
                      onClick={() => handleTileActivate(previewTile)}
                      className={`flex-1 py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1 transition cursor-pointer ${
                        isTouchPreviewValid
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-md'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>{isEn ? 'OK' : '確定 OK'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        setPreviewTile(null);
                      }}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs flex items-center gap-1 transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>{isEn ? 'Cancel' : '取消'}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleConfirmMoveTo(activeUnit.col, activeUnit.row)}
                  className="w-full md:w-auto flex-1 py-2 px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 font-black text-xs transition cursor-pointer"
                >
                  {isEn ? 'Stay Here' : '原地行動'}
                </button>
              </div>
            </div>
          )}

          {/* QUIZ PHASE (20s countdown, full multi-line support) */}
          {hasStarted && !isEnded && battleState.phase === 'quiz' && activeQuiz && (
            <div data-srpg-quiz="true" className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => speakEnglish(activeQuiz.ttsText, { rate: 0.95 })}
                    className="p-1.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/50 text-sky-200 shrink-0 cursor-pointer"
                    title={isEn ? 'Play pronunciation' : '播放發音'}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(activeQuiz.ttsText, { rate: 0.78 })}
                    className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-black text-amber-200 shrink-0 cursor-pointer"
                  >
                    0.78x
                  </button>
                  <div className="text-xs sm:text-sm md:text-base font-black text-white leading-snug break-words">
                    {isEn ? activeQuiz.promptEn : activeQuiz.promptZh}
                  </div>
                </div>

                <div
                  className={`px-2 py-1 rounded-xl font-mono text-xs font-black flex items-center gap-1 shrink-0 border ${
                    quizTimeLeft <= 5
                      ? 'bg-rose-500/30 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{quizTimeLeft}s</span>
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    quizTimeLeft <= 5 ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.max(0, (quizTimeLeft / QUIZ_TIMEOUT_SEC) * 100)}%` }}
                />
              </div>

              {quizFeedback ? (
                <div
                  className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-black leading-snug break-words ${
                    quizFeedback.isCorrect
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-rose-500/25 border-rose-400 text-rose-200'
                  }`}
                >
                  {quizFeedback.isCorrect
                    ? isEn
                      ? `Correct! +${quizFeedback.earned} coins (Streak ${quizFeedback.nextStreak})`
                      : `答對了！+${quizFeedback.earned} 金幣（連對 ${quizFeedback.nextStreak}）`
                    : isEn
                    ? `${quizFeedback.isTimeout ? 'Time up!' : 'Wrong!'} Answer: ${quizFeedback.correctEn} (${quizFeedback.correctZh}) — Resting`
                    : `${quizFeedback.isTimeout ? '逾時！' : '答錯了！'}正解：${quizFeedback.correctEn}（${quizFeedback.correctZh}）— 原地休息`}
                </div>
              ) : (
                <div className="grid grid-cols-3 md:grid-cols-1 gap-2">
                  {activeQuiz.options.map((opt, idx) => (
                    <button
                      key={opt.id || idx}
                      type="button"
                      data-srpg-quiz-opt={idx}
                      onClick={() => handleSelectQuizOption(idx)}
                      className="px-2.5 py-2 md:px-3.5 md:py-3 rounded-xl bg-stone-800 hover:bg-amber-500/25 border border-amber-400/40 hover:border-amber-300 text-white font-black text-xs sm:text-sm flex items-center justify-start gap-2 transition active:scale-98 cursor-pointer text-left whitespace-normal break-words leading-snug"
                    >
                      <span className="w-5 h-5 rounded-md bg-white/10 text-amber-300 text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="break-words">{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TARGET PHASE */}
          {hasStarted && !isEnded && battleState.phase === 'target' && activeUnit && (
            <div className="space-y-2.5">
              {targetInfo?.attackTargets?.length > 0 && targetInfo?.healTargets?.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.click();
                      setBattleState((prev) => ({ ...prev, selectedActionMode: 'attack' }));
                    }}
                    className={`py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                      battleState.selectedActionMode !== 'heal'
                        ? 'bg-rose-500 text-white'
                        : 'text-slate-300'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5 inline mr-1" />
                    {isEn ? 'Attack' : '攻擊'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.click();
                      setBattleState((prev) => ({ ...prev, selectedActionMode: 'heal' }));
                    }}
                    className={`py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                      battleState.selectedActionMode === 'heal'
                        ? 'bg-emerald-500 text-white'
                        : 'text-slate-300'
                    }`}
                  >
                    <Heart className="w-3.5 h-3.5 inline mr-1" />
                    {isEn ? 'Heal' : '補血'}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap md:flex-col gap-1.5">
                {(battleState.selectedActionMode === 'heal'
                  ? targetInfo?.healTargets
                  : targetInfo?.attackTargets
                )?.map((tUnit) => (
                  <button
                    key={tUnit.uid}
                    type="button"
                    onClick={() => executePlayerTarget(tUnit)}
                    className={`px-3 py-2 rounded-xl text-xs font-black border flex items-center justify-between gap-2 transition cursor-pointer ${
                      battleState.selectedActionMode === 'heal'
                        ? 'bg-emerald-500/25 hover:bg-emerald-500/45 border-emerald-400 text-emerald-100'
                        : 'bg-rose-500/25 hover:bg-rose-500/45 border-rose-400 text-rose-100'
                    }`}
                  >
                    <span>{isEn ? tUnit.nameEn : tUnit.nameZh}</span>
                    <span className="font-mono text-[11px] opacity-90">
                      HP {tUnit.hp}/{tUnit.maxHp}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {previewTile && isTouchPreviewValid && (
                  <button
                    type="button"
                    onClick={() => handleTileActivate(previewTile)}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isEn ? 'OK' : '確定 OK'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCancelMoveFromTarget}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs cursor-pointer"
                >
                  {isEn ? 'Undo Move' : '重選走位'}
                </button>
                <button
                  type="button"
                  onClick={handleSkipTargetToFacing}
                  className="flex-1 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 font-black text-xs cursor-pointer"
                >
                  {isEn ? 'Rest' : '原地待機'}
                </button>
              </div>
            </div>
          )}

          {/* FACING PHASE */}
          {hasStarted && !isEnded && battleState.phase === 'facing' && activeUnit && (
            <div className="space-y-2.5">
              <div className="text-xs sm:text-sm font-black text-amber-200">
                {isEn
                  ? `${activeUnit.nameEn} Facing:`
                  : `選擇「${activeUnit.nameZh}」朝向：`}
              </div>
              <div className="grid grid-cols-4 md:grid-cols-2 gap-1.5">
                {DIRS.map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => handleSelectFacing(dir)}
                    className={`py-2 px-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                      activeUnit.facing === dir
                        ? 'bg-amber-500 text-stone-950 border-amber-300'
                        : 'bg-stone-800 hover:bg-stone-700 text-white border-white/20'
                    }`}
                  >
                    {isEn ? DIR_META[dir].labelEn : DIR_META[dir].labelZh}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* AI ACTING */}
          {hasStarted && !isEnded && battleState.phase === 'ai_acting' && activeUnit && (
            <div className="flex items-center justify-center gap-2.5 py-2 text-xs sm:text-sm font-black text-rose-300">
              <img
                src={activeUnit.portrait}
                alt={activeUnit.nameEn}
                className="w-9 h-9 rounded-full object-cover border-2 border-rose-400"
              />
              <span>
                {isEn
                  ? `${activeUnit.nameEn} is acting...`
                  : `${activeUnit.nameZh} 行動中...`}
              </span>
            </div>
          )}
        </div>
      </aside>
    </div>

      {/* ── Rules & Legend Modal (Replaces heavy permanent sidebar) ── */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-stone-900 border-2 border-amber-400/50 p-5 text-stone-100 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-amber-200 flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                <span>{isEn ? 'Tactics Guide' : '戰棋規則與操作'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs space-y-1.5 text-stone-200 leading-relaxed">
              <li>
                • <strong className="text-sky-300">{isEn ? 'Blue Tiles:' : '藍格／淡紅圈：'}</strong>
                {isEn ? 'Move range (step count) & pale-red attack preview.' : '可移動步數；外圈淡紅為移動後可攻擊範圍。'}
              </li>
              <li>
                • <strong className="text-amber-300">{isEn ? 'English Quiz (20s):' : '英文答題（20 秒）：'}</strong>
                {isEn
                  ? '+10 coins per hit; 3+ streak grants +2 ATK & +5 coins. Wrong/timeout rests in place.'
                  : '答對 +10 金幣，連對 3 題起攻擊 +2 且多 +5 金幣；答錯或超時原地休息。'}
              </li>
              <li>
                • <strong className="text-rose-300">{isEn ? 'Facing & Counter:' : '朝向與反擊：'}</strong>
                {isEn
                  ? 'Front 100% / Side +20% / Back +50%. Backstab, Magic & Ranged uncountered.'
                  : '正面 100%、側面 +20%、背面 +50%；背擊、魔法、遠程不被近戰反擊。'}
              </li>
              <li>
                • <strong className="text-emerald-300">{isEn ? 'Controls:' : '三棲操作：'}</strong>
                {isEn
                  ? 'Mouse click, Touch preview (OK/Cancel), or WASD/Arrows + Enter + 1/2/3.'
                  : '滑鼠直點、平板觸控預覽（確定/取消）、鍵盤 WASD/方向鍵 + Enter + 1/2/3。'}
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* ── Victory / Defeat Settlement Modal ── */}
      {isEnded && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-stone-900 border-2 border-amber-400/60 p-4 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="text-center space-y-1">
              <div className="text-3xl">
                {isTutorialStage ? '🎓' : battleState.phase === 'victory' ? '🏆' : '🌿'}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {isTutorialStage
                  ? isEn
                    ? 'Training Camp Complete!'
                    : '新手訓練營通關！'
                  : battleState.phase === 'victory'
                  ? isEn
                    ? 'Lakeside Meadow Secured!'
                    : '湖畔草原守護勝利！'
                  : isEn
                  ? 'Retreat & Regroup!'
                  : '先撤退整隊再戰！'}
              </h2>
              <p className="text-xs text-stone-300">
                {isTutorialStage
                  ? isEn
                    ? 'You mastered front/side counter, healing & backstab (+10 Coins)!'
                    : '已掌握正面/側面反擊、補血救援與背後必殺（獎勵 ＋10 金幣）！'
                  : isEn
                  ? `Quiz: ${battleState.correctCount}/${battleState.answeredCount} • Best Streak: ${battleState.bestStreak}`
                  : `英文答對：${battleState.correctCount}/${battleState.answeredCount} 題 • 最高連對：${battleState.bestStreak}`}
              </p>
            </div>

            {!isTutorialStage && battleState.phase === 'victory' && (newlyUnlockedId || srpgUnlocked?.includes('sambar')) && (
              <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-400/60 flex items-center gap-3">
                <img
                  src="/assets/srpg/portraits/sambar.webp"
                  alt="Sambar Guardian"
                  className="w-12 h-12 rounded-xl object-cover border-2 border-amber-300 shrink-0"
                />
                <div className="text-xs">
                  <div className="font-black text-amber-200">
                    {newlyUnlockedId
                      ? isEn
                        ? 'New Companion Unlocked: Sambar Guardian!'
                        : '解鎖新夥伴：水鹿靈使！'
                      : isEn
                      ? 'Companion Collected: Sambar Guardian'
                      : '已收編夥伴：水鹿靈使'}
                  </div>
                  <div className="text-stone-300">
                    {isEn ? 'Recorded in your cross-device passport.' : '已永久寫入跨裝置護照典藏。'}
                  </div>
                </div>
              </div>
            )}

            {battleState.wrongWords.length > 0 && (
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 max-h-32 overflow-y-auto">
                <div className="text-xs font-black text-rose-300">
                  {isEn ? 'Missed Words Review (Tap to hear):' : '本場錯題慢速複習（點擊發音）：'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {battleState.wrongWords.map((w, idx) => (
                    <button
                      key={`${w.en}-${idx}`}
                      type="button"
                      onClick={() => speakEnglish(w.en, { rate: 0.78 })}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-xs text-rose-100 flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{w.en}</span>
                      <span className="opacity-80">({w.zh})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isTutorialStage && (
              <HonorSubmissionCard
                mode={scope.isAlphabetMode ? 'srpg-abc' : 'srpg-vocab'}
                book={honorBook}
                score={finalScore}
                time={matchElapsedSec}
                correctCount={battleState.correctCount}
                totalCount={Math.max(1, battleState.answeredCount)}
                rangeText={isEn ? stage.titleEn : stage.titleZh}
                reviewWords={battleState.wrongWords}
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  stopSpeech();
                  onBack?.();
                }}
                className="py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isEn ? 'Lobby' : '回大廳'}</span>
              </button>
              <button
                type="button"
                onClick={isTutorialStage ? handleProceedToStage1 : handleRestart}
                className="py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {isTutorialStage
                    ? isEn
                      ? 'Start Stage 1'
                      : '挑戰第一關'
                    : isEn
                    ? 'Play Again'
                    : '再戰一局'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
