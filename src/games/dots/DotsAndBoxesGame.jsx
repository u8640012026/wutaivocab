import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ArrowLeft, Volume2, Users, Bot, RotateCcw, Trophy, Clock, Sparkles } from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import { useI18n } from '../../context/I18nContext';
import { soundEngine } from '../../services/audio';
import {
  GRID_SIZE,
  getAllEdgeKeys,
  getAdjacentBoxes,
  countBoxEdges,
  createInitialBoard,
  applyEdgeMove,
  getScores,
  pickAiEdge,
  dotsToEdgeKey,
} from './dotsEngine';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const TURN_MAX_SECONDS = 30;
const BG_COURTYARD = '/assets/dots/dots_courtyard_bg.webp';
const SLATE_SLAB_IMG = '/assets/dots/dots_slate_slab.webp';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion({ book, selectedUnits, grade, alphaMode, words = [] }) {
  const units = Array.isArray(selectedUnits) ? selectedUnits : [];
  const g = Number(grade || 0);
  const isAbc = book === 'abc' || units.includes('abc') || (units.length === 0 && (g === 1 || g === 2));

  // Grade 1: Listen & pick letter (3 choices, auto-play audio)
  if (isAbc && (g === 1 || (g !== 2 && alphaMode !== 'mixed'))) {
    const target = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const displayTarget = alphaMode === 'lower' ? target.toLowerCase() : target;
    const distractors = shuffle(LETTERS.filter((l) => l !== target))
      .slice(0, 2)
      .map((l) => (alphaMode === 'lower' ? l.toLowerCase() : l));
    const options = shuffle([displayTarget, ...distractors]);
    return {
      kind: 'g1-listen',
      promptZh: '聽語音選字母',
      promptEn: 'Listen & pick letter',
      audioText: target,
      displayPrompt: '',
      options,
      answer: displayTarget,
    };
  }

  // Grade 2: Match uppercase <-> lowercase (3 choices)
  if (isAbc) {
    const target = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const showUpper = Math.random() < 0.5;
    const shown = showUpper ? target : target.toLowerCase();
    const correct = showUpper ? target.toLowerCase() : target;
    const distractors = shuffle(LETTERS.filter((l) => l !== target))
      .slice(0, 2)
      .map((l) => (showUpper ? l.toLowerCase() : l));
    const options = shuffle([correct, ...distractors]);
    return {
      kind: 'g2-case',
      promptZh: showUpper ? '選對應小寫' : '選對應大寫',
      promptEn: showUpper ? 'Pick lowercase' : 'Pick uppercase',
      audioText: target,
      displayPrompt: shown,
      options,
      answer: correct,
    };
  }

  // Grades 3-6: Vocabulary 4-choice
  const getEn = (w) => String(w?.en || w?.word || '').trim();
  const getZh = (w) => String(w?.zh || w?.meaning || '').trim();
  let pool = words.filter(
    (w) => getEn(w) && getZh(w) && (units.length === 0 || units.includes(`${w.book}-${w.lesson}`) || units.includes(w.unit))
  );
  if (pool.length < 4) pool = words.filter((w) => getEn(w) && getZh(w));
  if (pool.length < 4) {
    return {
      kind: 'g1-listen',
      promptZh: '聽語音選字母',
      promptEn: 'Listen & pick letter',
      audioText: 'A',
      displayPrompt: '',
      options: ['A', 'B', 'C'],
      answer: 'A',
    };
  }

  const target = pool[Math.floor(Math.random() * pool.length)];
  const targetEn = getEn(target);
  const targetZh = getZh(target);
  const distractors = shuffle(
    pool.filter((w) => getEn(w) !== targetEn && getZh(w) !== targetZh)
  ).slice(0, 3);
  const options = shuffle([targetZh, ...distractors.map((d) => getZh(d))]);

  return {
    kind: 'vocab-4',
    promptZh: '選中文意思',
    promptEn: 'Pick meaning',
    audioText: targetEn,
    displayPrompt: targetEn,
    options,
    answer: targetZh,
  };
}

export function DotsAndBoxesGame({
  words = [],
  settings,
  onBack,
  initialMode = null,
  initialPlayerName = '',
}) {
  const { currentStudent, addCoins, addQuestPoints } = useStudent();
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const [mode, setMode] = useState(initialMode); // null | '1p' | '2p'
  const [p1Name, setP1Name] = useState(() => initialPlayerName || currentStudent?.name || (isEn ? 'Player 1' : '玩家 1'));
  const [p2Name, setP2Name] = useState(() => (isEn ? 'Player 2' : '玩家 2'));

  const [board, setBoard] = useState(() => createInitialBoard());
  const [turn, setTurn] = useState('p1'); // 'p1' | 'p2'
  const [phase, setPhase] = useState('answering'); // 'answering' | 'drawing' | 'ai-thinking' | 'gameover'
  const [timeLeft, setTimeLeft] = useState(TURN_MAX_SECONDS);
  const [question, setQuestion] = useState(() =>
    initialMode
      ? buildQuestion({
          book: settings?.book,
          selectedUnits: settings?.selectedUnits || [],
          grade: currentStudent?.grade,
          alphaMode: settings?.alphaMode,
          words,
        })
      : null
  );
  const [statusMsg, setStatusMsg] = useState('');
  const [boardShake, setBoardShake] = useState(false);
  const [lastAiEdge, setLastAiEdge] = useState(null); // Highlight AI's last drawn edge with breathing glow
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [tapStartDot, setTapStartDot] = useState(null);

  // Drag-to-connect state
  const [dragStartDot, setDragStartDot] = useState(null);
  const [dragPointer, setDragPointer] = useState(null);
  const svgRef = useRef(null);
  const rewardedRef = useRef(false);

  const scores = useMemo(() => getScores(board), [board]);

  const nextQuestion = useCallback(() => {
    const q = buildQuestion({
      book: settings?.book,
      selectedUnits: settings?.selectedUnits || [],
      grade: currentStudent?.grade,
      alphaMode: settings?.alphaMode,
      words,
    });
    setQuestion(q);
    if (q.kind === 'g1-listen' && q.audioText) {
      setTimeout(() => {
        soundEngine.speak?.(q.audioText);
      }, 180);
    }
  }, [settings?.book, settings?.selectedUnits, settings?.alphaMode, currentStudent?.grade, words]);

  const startGame = useCallback(
    (selectedMode) => {
      soundEngine.click?.();
      rewardedRef.current = false;
      setMode(selectedMode);
      setBoard(createInitialBoard());
      setTurn('p1');
      setPhase('answering');
      setTimeLeft(TURN_MAX_SECONDS);
      setStatusMsg('');
      setLastAiEdge(null);
      nextQuestion();
    },
    [nextQuestion]
  );

  const switchTurn = useCallback(
    (nextPlayer) => {
      setTurn(nextPlayer);
      setTimeLeft(TURN_MAX_SECONDS);
      setDragStartDot(null);
      setDragPointer(null);
      setTapStartDot(null);
      setConfirmRestart(false);
      if (mode === '1p' && nextPlayer === 'p2') {
        setPhase('ai-thinking');
        setStatusMsg(isEn ? 'AI is thinking...' : '電腦思考中...');
      } else {
        setPhase('answering');
        setStatusMsg('');
        nextQuestion();
      }
    },
    [mode, isEn, nextQuestion]
  );

  // Countdown timer
  useEffect(() => {
    if (!mode || (phase !== 'answering' && phase !== 'drawing')) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, phase]);

  const applyPenaltyEdge = useCallback(
    (curBoard, activeTurn, reasonZh, reasonEn) => {
      const available = getAllEdgeKeys().filter((k) => !curBoard.edges[k]);
      if (available.length === 0) {
        setPhase('gameover');
        return;
      }
      // Prefer edges that do NOT complete a box so penalized player never gains points
      const nonScoring = available.filter((k) =>
        getAdjacentBoxes(k).every(({ r, c }) => countBoxEdges(curBoard.edges, r, c) < 3)
      );
      const pool = nonScoring.length > 0 ? nonScoring : available;
      const chosenEdge = pool[Math.floor(Math.random() * pool.length)];
      const opponent = activeTurn === 'p1' ? 'p2' : 'p1';
      // If forced to complete a box on a penalty move, credit the box to the opponent
      const { nextBoard } = applyEdgeMove(curBoard, chosenEdge, opponent);
      // Keep the edge visually attributed to activeTurn's turn while crediting any forced box to opponent
      const fixedBoard = {
        ...nextBoard,
        edges: { ...nextBoard.edges, [chosenEdge]: activeTurn },
      };
      if (activeTurn === 'p2') setLastAiEdge(chosenEdge);
      setBoard(fixedBoard);
      if (getScores(fixedBoard).remaining === 0) {
        soundEngine.win?.();
        setPhase('gameover');
        return;
      }
      soundEngine.click?.();
      setStatusMsg(isEn ? reasonEn : reasonZh);
      switchTurn(opponent);
    },
    [isEn, switchTurn]
  );

  useEffect(() => {
    if (!mode || timeLeft > 0) return;
    if (phase === 'answering') {
      soundEngine.wrong?.();
      applyPenaltyEdge(board, turn, '作答超時！強制補畫一線並換手', 'Time up! Penalty line drawn.');
    } else if (phase === 'drawing') {
      soundEngine.wrong?.();
      applyPenaltyEdge(board, turn, '畫線超時！系統代畫一線並換手', 'Drawing time up! Auto-drawn 1 line.');
    }
  }, [timeLeft, mode, phase, turn, board, applyPenaltyEdge]);

  // AI turn execution
  useEffect(() => {
    if (mode !== '1p' || phase !== 'ai-thinking' || turn !== 'p2') return;
    const timer = setTimeout(() => {
      const edgeKey = pickAiEdge(board);
      if (!edgeKey) {
        setPhase('gameover');
        return;
      }
      const { completedBoxes, nextBoard } = applyEdgeMove(board, edgeKey, 'p2');
      setBoard(nextBoard);
      setLastAiEdge(edgeKey);
      const nextScores = getScores(nextBoard);
      if (nextScores.remaining === 0) {
        setPhase('gameover');
        return;
      }
      if (completedBoxes.length > 0) {
        soundEngine.correct?.();
        setStatusMsg(isEn ? 'AI claimed a tile & chains!' : '電腦圍成一格，繼續畫線！');
      } else {
        soundEngine.click?.();
        switchTurn('p1');
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [mode, phase, turn, board, isEn, switchTurn]);

  // Endgame rewards (1P vs AI only; 2P local shared-device does not farm coins/wins)
  useEffect(() => {
    if (phase !== 'gameover' || rewardedRef.current) return;
    rewardedRef.current = true;
    const p1Won = scores.p1 > scores.p2;
    if (mode === '2p') {
      soundEngine.win?.();
      return;
    }
    if (p1Won) {
      soundEngine.win?.();
      addCoins?.(10);
      addQuestPoints?.(15);
    } else {
      soundEngine.click?.();
      addCoins?.(4);
      addQuestPoints?.(5);
    }
  }, [phase, mode, scores.p1, scores.p2, addCoins, addQuestPoints]);

  const handleAnswer = (playerSide, choice) => {
    if (phase !== 'answering' || turn !== playerSide || !question) return;
    if (choice === question.answer) {
      soundEngine.correct?.();
      setPhase('drawing');
      setTapStartDot(null);
      setStatusMsg(isEn ? 'Correct! Connect 2 adjacent dots.' : '答對了！請連兩點或點擊石槽畫線');
    } else {
      soundEngine.wrong?.();
      applyPenaltyEdge(board, turn, '答錯了！強制補畫一線並換手', 'Wrong! Penalty line drawn.');
    }
  };

  const triggerInvalidMove = (msg) => {
    soundEngine.wrong?.();
    setStatusMsg(msg);
    setBoardShake(true);
    setTimeout(() => setBoardShake(false), 320);
  };

  const commitEdge = (edgeKey) => {
    if (phase !== 'drawing') return;
    if (!edgeKey) {
      triggerInvalidMove(isEn ? 'Dots must be adjacent!' : '請連接相鄰的兩個點！');
      return;
    }
    const { valid, completedBoxes, nextBoard } = applyEdgeMove(board, edgeKey, turn);
    if (!valid) {
      triggerInvalidMove(isEn ? 'Line already drawn!' : '這條線已經畫過了！');
      return;
    }

    if (turn === 'p2') setLastAiEdge(edgeKey);
    setBoard(nextBoard);
    const nextScores = getScores(nextBoard);
    if (nextScores.remaining === 0) {
      soundEngine.win?.();
      setPhase('gameover');
      return;
    }

    if (completedBoxes.length > 0) {
      soundEngine.powerUp?.();
      setTimeLeft((prev) => Math.min(TURN_MAX_SECONDS, prev + 5));
      setStatusMsg(
        isEn
          ? `Nice! +5s & draw another line!`
          : `圍成 ${completedBoxes.length} 格！+5 秒再畫一線`
      );
    } else {
      soundEngine.click?.();
      switchTurn(turn === 'p1' ? 'p2' : 'p1');
    }
  };

  // SVG coordinates aligned inside the carved Rukai border of dots_slate_slab.webp
  const SVG_SIZE = 320;
  const PADDING = 62;
  const STEP = (SVG_SIZE - PADDING * 2) / GRID_SIZE;

  const getDotPos = (r, c) => ({
    x: PADDING + c * STEP,
    y: PADDING + r * STEP,
  });

  const getSvgCoords = (clientX, clientY) => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * SVG_SIZE,
      y: ((clientY - rect.top) / rect.height) * SVG_SIZE,
    };
  };

  const findNearestDot = (pt, maxDist = 30) => {
    if (!pt) return null;
    let best = null;
    let bestD = maxDist;
    for (let r = 0; r <= GRID_SIZE; r++) {
      for (let c = 0; c <= GRID_SIZE; c++) {
        const pos = getDotPos(r, c);
        const d = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        if (d < bestD) {
          bestD = d;
          best = { r, c };
        }
      }
    }
    return best;
  };

  const handlePointerDown = (e) => {
    if (phase !== 'drawing') return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    const dot = findNearestDot(pt, 16);
    if (dot) {
      setDragStartDot(dot);
      setDragPointer(pt);
    }
  };

  const handlePointerMove = (e) => {
    if (!dragStartDot || phase !== 'drawing') return;
    setDragPointer(getSvgCoords(e.clientX, e.clientY));
  };

  const handlePointerUp = (e) => {
    if (!dragStartDot || phase !== 'drawing') return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    const endDot = findNearestDot(pt, 30);
    const start = dragStartDot;
    setDragStartDot(null);
    setDragPointer(null);

    if (!endDot) return;
    if (endDot.r === start.r && endDot.c === start.c) {
      if (tapStartDot) {
        if (tapStartDot.r === endDot.r && tapStartDot.c === endDot.c) {
          setTapStartDot(null);
        } else {
          const edgeKey = dotsToEdgeKey(tapStartDot, endDot);
          setTapStartDot(null);
          commitEdge(edgeKey);
        }
      } else {
        setTapStartDot(endDot);
      }
      return;
    }
    setTapStartDot(null);
    const edgeKey = dotsToEdgeKey(start, endDot);
    commitEdge(edgeKey);
  };

  // Mode Selection Screen (when opened directly from Lobby without initialMode)
  if (!mode) {
    return (
      <div className="relative min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-4 text-white overflow-hidden">
        <div className="fixed inset-0 pointer-events-none z-0">
          <img src={BG_COURTYARD} alt="" className="w-full h-full object-cover brightness-[0.45]" />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/45 to-slate-950/85" />
        </div>

        <div className="relative z-10 w-full max-w-lg rounded-3xl bg-slate-900/90 backdrop-blur-md border border-amber-400/30 shadow-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm font-bold text-slate-300 hover:text-amber-400"
            >
              <ArrowLeft className="w-4 h-4" />
              {isEn ? 'Back' : '返回'}
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              4×4 {isEn ? 'Slate Edition' : '石板圍地盤'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-center mb-2">
            {isEn ? 'Slate Dots & Boxes' : '石板圍地盤'}
          </h1>
          <p className="text-xs sm:text-sm text-center text-slate-300 mb-6">
            {isEn
              ? 'Answer English questions to carve lines on the Rukai slate!'
              : '答對英語題目取得畫線權，在霧臺石板上圍出最多地盤！'}
          </p>

          <div className="space-y-3 mb-6">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                {isEn ? 'Player 1 Name' : '1P 玩家暱稱'}
              </label>
              <input
                type="text"
                value={p1Name}
                onChange={(e) => setP1Name(e.target.value)}
                maxLength={14}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                {isEn ? 'Player 2 Name (2P Mode)' : '2P 玩家暱稱（雙人同機用）'}
              </label>
              <input
                type="text"
                value={p2Name}
                onChange={(e) => setP2Name(e.target.value)}
                maxLength={14}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => startGame('1p')}
              className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white font-bold shadow-lg hover:scale-[1.02] active:scale-95 transition"
            >
              <Bot className="w-7 h-7" />
              <span className="text-base">{isEn ? '1P vs AI' : '1P 單人挑戰 AI'}</span>
              <span className="text-[11px] opacity-90">{isEn ? 'Instant start' : '免房號直接開打'}</span>
            </button>

            <button
              onClick={() => startGame('2p')}
              className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-bold shadow-lg hover:scale-[1.02] active:scale-95 transition"
            >
              <Users className="w-7 h-7" />
              <span className="text-base">{isEn ? '2P Local' : '2P 雙人同機'}</span>
              <span className="text-[11px] opacity-90">{isEn ? 'Share 1 device' : '共用平板輪流搶地盤'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const p2Display = mode === '1p' ? (isEn ? 'Wutai AI' : '霧臺電腦') : p2Name;

  const renderPlayerPanel = (side) => {
    const isMyTurn = turn === side;
    const isP1 = side === 'p1';
    const label = isP1 ? p1Name : p2Display;
    const accentBorder = isP1 ? 'border-amber-400/60' : 'border-sky-400/60';
    const activeRing = isMyTurn ? (isP1 ? 'ring-2 ring-amber-400 shadow-amber-500/20' : 'ring-2 ring-sky-400 shadow-sky-500/20') : 'opacity-70';

    if (mode === '1p' && !isP1) {
      return (
        <div className={`rounded-2xl bg-slate-900/85 backdrop-blur-md border ${accentBorder} ${activeRing} p-3 flex flex-col justify-center items-center text-center min-h-[118px] transition-all`}>
          <Bot className={`w-7 h-7 mb-1 ${isMyTurn ? 'text-sky-400 animate-bounce' : 'text-slate-400'}`} />
          <div className="text-xs font-black text-sky-300">{label}</div>
          <div className="text-[11px] text-slate-300 mt-1">
            {isMyTurn
              ? (isEn ? 'Carving on the slate...' : '正在石板上思考連線...')
              : (isEn ? 'Waiting for your move' : '等待你的回合')}
          </div>
        </div>
      );
    }

    return (
      <div className={`rounded-2xl bg-slate-900/88 backdrop-blur-md border ${accentBorder} ${activeRing} p-2.5 sm:p-3 flex flex-col justify-between min-h-[118px] transition-all`}>
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${isP1 ? 'bg-amber-500/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'}`}>
            {label} {isMyTurn ? (isEn ? '• Active' : '• 回合中') : ''}
          </span>
          {isMyTurn && phase === 'answering' && question && (
            <button
              onClick={() => soundEngine.speak?.(question.audioText)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 text-[11px] font-bold hover:bg-sky-500/30"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {isEn ? 'Play' : '播音'}
            </button>
          )}
        </div>

        {!isMyTurn ? (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-400 font-bold">
            {isEn ? 'Opponent turn...' : '等待對手作答中...'}
          </div>
        ) : phase === 'drawing' ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-center">
            <div className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 animate-pulse" />
              {isEn ? 'Connect 2 adjacent dots on the slate!' : '請在中央石板連兩點畫線！'}
            </div>
            <p className="text-[11px] text-slate-400">
              {isEn ? 'Completing a box requires drawing another line (+5s).' : '圍成一格後必須再畫一線（+5 秒），直到未成格為止'}
            </p>
          </div>
        ) : (
          question && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] sm:text-xs font-bold text-slate-300">
                  {isEn ? question.promptEn : question.promptZh}
                </span>
                {question.displayPrompt && (
                  <span className="text-lg sm:text-2xl font-black text-amber-200 tracking-wide">
                    {question.displayPrompt}
                  </span>
                )}
              </div>
              <div className={`grid gap-1.5 ${question.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {question.options.map((opt, idx) => (
                  <button
                    key={`${opt}-${idx}`}
                    onClick={() => handleAnswer(side, opt)}
                    className="py-2.5 px-2 rounded-xl bg-slate-800/95 hover:bg-amber-500 hover:text-stone-950 border border-slate-600 font-bold text-xs sm:text-sm text-white transition active:scale-95 truncate"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    );
  };

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col justify-between text-white overflow-hidden p-2 sm:p-3">
      {/* Dawn Dawu Mountain & Wutai Slate Courtyard Backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 select-none">
        <img src={BG_COURTYARD} alt="Wutai Slate Courtyard" className="w-full h-full object-cover brightness-[0.58]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-transparent to-slate-950/90" />
      </div>

      {/* Top Scoreboard & Timer */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/85 border border-white/15 text-xs font-bold hover:border-amber-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{isEn ? 'Back' : '返回'}</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`px-3 py-1 rounded-xl border text-xs sm:text-sm font-black transition ${
              turn === 'p1'
                ? 'bg-amber-500 text-stone-950 border-amber-300 shadow-lg scale-105'
                : 'bg-slate-900/85 border-white/15 text-slate-200'
            }`}
          >
            {p1Name}: {scores.p1}
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/90 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-black">
            <Clock className="w-3.5 h-3.5" />
            <span>{timeLeft}s</span>
          </div>

          <div
            className={`px-3 py-1 rounded-xl border text-xs sm:text-sm font-black transition ${
              turn === 'p2'
                ? 'bg-sky-500 text-stone-950 border-sky-300 shadow-lg scale-105'
                : 'bg-slate-900/85 border-white/15 text-slate-200'
            }`}
          >
            {p2Display}: {scores.p2}
          </div>
        </div>

        <button
          onClick={() => {
            if (phase === 'gameover') startGame(mode);
            else setConfirmRestart(true);
          }}
          className="p-2 rounded-xl bg-slate-900/85 border border-white/15 hover:text-amber-400"
          title={isEn ? 'Restart' : '重新開局'}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {confirmRestart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900 border border-amber-400/50 p-5 text-center shadow-2xl">
            <h3 className="text-base font-black text-white mb-1">
              {isEn ? 'Restart Match?' : '確定要重新開局嗎？'}
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {isEn ? 'Current board progress will be cleared.' : '目前的石板進度與分數將會清除。'}
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => setConfirmRestart(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 border border-slate-600"
              >
                {isEn ? 'Cancel' : '取消'}
              </button>
              <button
                onClick={() => {
                  setConfirmRestart(false);
                  startGame(mode);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-xs font-black text-stone-950"
              >
                {isEn ? 'Restart' : '確定重開'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Arena: Portrait/Desktop = Top Slate + Bottom Panels; Mobile Landscape = Left Slate + Right Panel */}
      <div className="relative z-10 flex-1 max-w-5xl w-full mx-auto flex flex-col max-md:landscape:flex-row items-center justify-center gap-2 sm:gap-3 my-1">
        {/* Center / Left: Realistic Rukai Slate Slab */}
        <div className="flex flex-col items-center justify-center shrink-0">
          <div
            className={`relative w-[245px] h-[245px] max-md:landscape:w-[215px] max-md:landscape:h-[215px] sm:w-[320px] sm:h-[320px] rounded-2xl shadow-[0_18px_45px_rgba(0,0,0,0.75)] ${
              boardShake ? 'animate-pulse ring-2 ring-rose-500' : ''
            }`}
          >
          <img
            src={SLATE_SLAB_IMG}
            alt="Rukai Slate Board"
            className="absolute inset-0 w-full h-full object-cover rounded-2xl select-none pointer-events-none"
          />

          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            className="relative z-10 w-full h-full touch-none select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <defs>
              <radialGradient id="stone-pit" cx="42%" cy="42%" r="58%">
                <stop offset="0%" stopColor="#09090b" />
                <stop offset="65%" stopColor="#1c1917" />
                <stop offset="100%" stopColor="#44403c" />
              </radialGradient>
              <filter id="glow-amber" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="glow-sky" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Claimed & Disabled Boxes */}
            {Array.from({ length: GRID_SIZE }).map((_, r) =>
              Array.from({ length: GRID_SIZE }).map((__, c) => {
                const key = `${r}-${c}`;
                const owner = board.boxes[key];
                const pos = getDotPos(r, c);
                let fill = 'transparent';
                if (owner === 'disabled') fill = 'rgba(12,10,9,0.72)';
                else if (owner === 'p1') fill = 'rgba(245,158,11,0.28)';
                else if (owner === 'p2') fill = 'rgba(56,189,248,0.28)';

                return (
                  <g key={key}>
                    <rect
                      x={pos.x + 3}
                      y={pos.y + 3}
                      width={STEP - 6}
                      height={STEP - 6}
                      rx={6}
                      fill={fill}
                    />
                    {owner === 'disabled' && (
                      <text
                        x={pos.x + STEP / 2}
                        y={pos.y + STEP / 2 + 6}
                        textAnchor="middle"
                        fontSize="18"
                        fill="#78716c"
                      >
                        ✕
                      </text>
                    )}
                    {(owner === 'p1' || owner === 'p2') && (
                      <text
                        x={pos.x + STEP / 2}
                        y={pos.y + STEP / 2 + 5}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="900"
                        fill={owner === 'p1' ? '#fde68a' : '#bae6fd'}
                      >
                        {owner === 'p1' ? '1P' : mode === '1p' ? 'AI' : '2P'}
                      </text>
                    )}
                  </g>
                );
              })
            )}

            {/* Horizontal Edges */}
            {Array.from({ length: GRID_SIZE + 1 }).map((_, r) =>
              Array.from({ length: GRID_SIZE }).map((__, c) => {
                const key = `h-${r}-${c}`;
                const owner = board.edges[key];
                const isLastAi = key === lastAiEdge;
                const pA = getDotPos(r, c);
                const pB = getDotPos(r, c + 1);
                const stroke =
                  owner === 'p1'
                    ? '#fbbf24'
                    : owner === 'p2'
                      ? '#38bdf8'
                      : '#a8a29e';
                const glowStroke =
                  owner === 'p1' ? '#f59e0b' : owner === 'p2' ? '#0ea5e9' : '#78716c';
                return (
                  <g
                    key={key}
                    onPointerDown={(e) => {
                      if (phase === 'drawing' && !owner) e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      commitEdge(key);
                    }}
                    className="cursor-pointer"
                  >
                    <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="transparent" strokeWidth={24} />
                    {/* Recessed stone groove */}
                    <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="rgba(9,9,11,0.52)" strokeWidth={2.5} strokeLinecap="round" />
                    <line x1={pA.x} y1={pA.y + 1.2} x2={pB.x} y2={pB.y + 1.2} stroke="rgba(255,255,255,0.07)" strokeWidth={1} strokeLinecap="round" />
                    {/* Drawn line outer glow (real SVG breathing pulse for AI last edge) */}
                    {owner && (owner === 'p1' || owner === 'p2') && (
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={isLastAi ? '#bae6fd' : glowStroke}
                        strokeWidth={isLastAi ? 14 : 9}
                        strokeLinecap="round"
                        opacity={isLastAi ? 0.85 : 0.32}
                      >
                        {isLastAi && (
                          <>
                            <animate attributeName="stroke-width" values="6;12;6" dur="1.1s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.1s" repeatCount="indefinite" />
                          </>
                        )}
                      </line>
                    )}
                    {/* Drawn line core */}
                    {owner && (
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={stroke}
                        strokeWidth={5}
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Vertical Edges */}
            {Array.from({ length: GRID_SIZE }).map((_, r) =>
              Array.from({ length: GRID_SIZE + 1 }).map((__, c) => {
                const key = `v-${r}-${c}`;
                const owner = board.edges[key];
                const isLastAi = key === lastAiEdge;
                const pA = getDotPos(r, c);
                const pB = getDotPos(r + 1, c);
                const stroke =
                  owner === 'p1'
                    ? '#fbbf24'
                    : owner === 'p2'
                      ? '#38bdf8'
                      : '#a8a29e';
                const glowStroke =
                  owner === 'p1' ? '#f59e0b' : owner === 'p2' ? '#0ea5e9' : '#78716c';
                return (
                  <g
                    key={key}
                    onPointerDown={(e) => {
                      if (phase === 'drawing' && !owner) e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      commitEdge(key);
                    }}
                    className="cursor-pointer"
                  >
                    <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="transparent" strokeWidth={24} />
                    {/* Recessed stone groove */}
                    <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="rgba(9,9,11,0.52)" strokeWidth={2.5} strokeLinecap="round" />
                    <line x1={pA.x + 1.2} y1={pA.y} x2={pB.x + 1.2} y2={pB.y} stroke="rgba(255,255,255,0.07)" strokeWidth={1} strokeLinecap="round" />
                    {/* Drawn line outer glow (real SVG breathing pulse for AI last edge) */}
                    {owner && (owner === 'p1' || owner === 'p2') && (
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={isLastAi ? '#bae6fd' : glowStroke}
                        strokeWidth={isLastAi ? 14 : 9}
                        strokeLinecap="round"
                        opacity={isLastAi ? 0.85 : 0.32}
                      >
                        {isLastAi && (
                          <>
                            <animate attributeName="stroke-width" values="7;17;7" dur="1.1s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.1s" repeatCount="indefinite" />
                          </>
                        )}
                      </line>
                    )}
                    {/* Drawn line core */}
                    {owner && (
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={stroke}
                        strokeWidth={5}
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Active Drag Line */}
            {dragStartDot && dragPointer && (
              <line
                x1={getDotPos(dragStartDot.r, dragStartDot.c).x}
                y1={getDotPos(dragStartDot.r, dragStartDot.c).y}
                x2={dragPointer.x}
                y2={dragPointer.y}
                stroke={turn === 'p1' ? '#fbbf24' : '#38bdf8'}
                strokeWidth={5}
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
            )}

            {/* 5x5 Chiseled Stone-Notch Dots */}
            {Array.from({ length: GRID_SIZE + 1 }).map((_, r) =>
              Array.from({ length: GRID_SIZE + 1 }).map((__, c) => {
                const pos = getDotPos(r, c);
                const isStart =
                  (dragStartDot?.r === r && dragStartDot?.c === c) ||
                  (tapStartDot?.r === r && tapStartDot?.c === c);
                return (
                  <g key={`dot-${r}-${c}`}>
                    <circle cx={pos.x + 0.8} cy={pos.y + 0.8} r={isStart ? 9.5 : 7} fill="rgba(255,255,255,0.12)" />
                    <circle cx={pos.x} cy={pos.y} r={isStart ? 9 : 6.5} fill="url(#stone-pit)" stroke="#0c0a09" strokeWidth={1} />
                    {isStart && <circle cx={pos.x} cy={pos.y} r={4.2} fill="#fbbf24" />}
                  </g>
                );
              })
            )}
          </svg>
        </div>

        {statusMsg && (
          <div className="mt-1 px-3 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/30 text-[11px] sm:text-xs font-bold text-amber-300 text-center">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Bottom / Right Arena Panels */}
      {phase === 'gameover' ? (
        <div className="w-full max-w-xl mx-auto rounded-3xl bg-slate-900/95 backdrop-blur-md border-2 border-amber-400/60 p-4 sm:p-5 text-center shadow-2xl">
          <Trophy className="w-10 h-10 text-amber-400 mx-auto mb-1" />
          <h2 className="text-xl sm:text-2xl font-black">
            {scores.p1 > scores.p2
              ? `${p1Name} ${isEn ? 'Wins!' : '獲勝！'}`
              : `${p2Display} ${isEn ? 'Wins!' : '獲勝！'}`}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {p1Name}: {scores.p1} — {p2Display}: {scores.p2}
            {mode === '2p' && (isEn ? ' (Local practice)' : '（2P 同機切磋不計獎勵）')}
          </p>
          <div className="flex gap-3 justify-center mt-3">
            <button
              onClick={() => startGame(mode)}
              className="px-5 py-2 rounded-xl bg-amber-500 text-stone-950 font-black text-sm hover:bg-amber-400"
            >
              {isEn ? 'Play Again' : '再戰一局'}
            </button>
            <button
              onClick={onBack}
              className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold text-sm border border-slate-600"
            >
              {isEn ? 'Back' : '返回'}
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-md:landscape:flex-1 grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div className={mode === '2p' && turn !== 'p1' ? 'hidden lg:block' : ''}>
            {renderPlayerPanel('p1')}
          </div>
          <div className={mode === '1p' || turn !== 'p2' ? 'hidden lg:block' : ''}>
            {renderPlayerPanel('p2')}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
