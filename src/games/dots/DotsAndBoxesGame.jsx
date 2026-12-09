import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ArrowLeft, Volume2, Users, Bot, RotateCcw, Trophy, Clock, Sparkles, Ban } from 'lucide-react';
import { useStudent } from '../../context/StudentContext';
import { useI18n } from '../../context/I18nContext';
import { soundEngine } from '../../services/audio';
import {
  GRID_SIZE,
  createInitialBoard,
  applyEdgeMove,
  getScores,
  pickAiEdge,
  dotsToEdgeKey,
} from './dotsEngine';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const TURN_MAX_SECONDS = 30;

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion({ book, selectedUnits, grade, alphaMode, words = [] }) {
  const isAbc = book === 'abc' || grade === 1 || grade === 2;
  const g = Number(grade || 0);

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
      promptZh: '聽語音選出正確字母',
      promptEn: 'Listen & pick the letter',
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
      promptZh: showUpper ? '選出對應的小寫字母' : '選出對應的大寫字母',
      promptEn: showUpper ? 'Pick the matching lowercase' : 'Pick the matching uppercase',
      audioText: target,
      displayPrompt: shown,
      options,
      answer: correct,
    };
  }

  // Grades 3-6: Vocabulary 4-choice
  const units = Array.isArray(selectedUnits) ? selectedUnits : [];
  let pool = words.filter((w) => units.length === 0 || units.includes(w.unit));
  if (pool.length < 4) pool = words;
  if (pool.length < 4) {
    return {
      kind: 'g1-listen',
      promptZh: '聽語音選出正確字母',
      promptEn: 'Listen & pick the letter',
      audioText: 'A',
      displayPrompt: '',
      options: ['A', 'B', 'C'],
      answer: 'A',
    };
  }

  const target = pool[Math.floor(Math.random() * pool.length)];
  const distractors = shuffle(
    pool.filter((w) => w.word !== target.word && w.meaning?.trim() !== target.meaning?.trim())
  ).slice(0, 3);
  const options = shuffle([target.meaning, ...distractors.map((d) => d.meaning)]);

  return {
    kind: 'vocab-4',
    promptZh: '選出正確的中文意思',
    promptEn: 'Pick the correct meaning',
    audioText: target.word,
    displayPrompt: target.word,
    options,
    answer: target.meaning,
  };
}

export function DotsAndBoxesGame({ words = [], settings, onBack, initialMode = null, initialPlayerName = '' }) {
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

  // Countdown timer for answering & drawing phases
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

  // Handle timeout when timeLeft hits 0
  useEffect(() => {
    if (!mode || timeLeft > 0) return;
    if (phase === 'answering' || phase === 'drawing') {
      soundEngine.wrong?.();
      setStatusMsg(isEn ? 'Time is up! Turn switched.' : '時間到！換對手回合');
      switchTurn(turn === 'p1' ? 'p2' : 'p1');
    }
  }, [timeLeft, mode, phase, turn, isEn, switchTurn]);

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
    }, 650);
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

  const handleAnswer = (choice) => {
    if (phase !== 'answering' || !question) return;
    if (choice === question.answer) {
      soundEngine.correct?.();
      setPhase('drawing');
      setStatusMsg(isEn ? 'Correct! Connect 2 adjacent dots.' : '答對了！請連兩點畫線');
    } else {
      soundEngine.wrong?.();
      setStatusMsg(isEn ? 'Wrong answer! Turn switched.' : '答錯了！換對手回合');
      switchTurn(turn === 'p1' ? 'p2' : 'p1');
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
          : `太棒了！圍成 ${completedBoxes.length} 格，+5 秒再畫一線！`
      );
    } else {
      soundEngine.click?.();
      switchTurn(turn === 'p1' ? 'p2' : 'p1');
    }
  };

  // SVG coordinate helpers (5x5 dots in 320x320 viewBox)
  const SVG_SIZE = 320;
  const PADDING = 36;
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

  const findNearestDot = (pt, maxDist = 26) => {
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
    const dot = findNearestDot(pt);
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

    if (!endDot || (endDot.r === start.r && endDot.c === start.c)) return;
    const edgeKey = dotsToEdgeKey(start, endDot);
    commitEdge(edgeKey);
  };

  // Mode Selection Screen
  if (!mode) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-4 bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-lg rounded-3xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-amber-500"
            >
              <ArrowLeft className="w-4 h-4" />
              {isEn ? 'Back' : '返回'}
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
              4×4 {isEn ? 'Slate Edition' : '石板圍地盤'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-center mb-2">
            {isEn ? 'Slate Dots & Boxes' : '石板圍地盤'}
          </h1>
          <p className="text-xs sm:text-sm text-center text-slate-500 dark:text-slate-400 mb-6">
            {isEn
              ? 'Answer English questions to draw lines on the Rukai slate!'
              : '答對英語題目取得畫線權，圍出最多石板地盤獲勝！'}
          </p>

          <div className="space-y-3 mb-6">
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Player 1 Name' : '1P 玩家暱稱'}
              </label>
              <input
                type="text"
                value={p1Name}
                onChange={(e) => setP1Name(e.target.value)}
                maxLength={14}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Player 2 Name (2P Mode)' : '2P 玩家暱稱（雙人同機用）'}
              </label>
              <input
                type="text"
                value={p2Name}
                onChange={(e) => setP2Name(e.target.value)}
                maxLength={14}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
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

  return (
    <div className="min-h-[calc(100vh-64px)] flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-2 sm:p-4">
      {/* Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-2 mb-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{isEn ? 'Lobby' : '返回大廳'}</span>
        </button>

        {/* Scoreboard */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-black transition ${
              turn === 'p1'
                ? 'bg-amber-500 text-white border-amber-400 shadow-md scale-105'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {p1Name}: {scores.p1}
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 text-amber-300 text-xs sm:text-sm font-black">
            <Clock className="w-3.5 h-3.5" />
            <span>{timeLeft}s</span>
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-black transition ${
              turn === 'p2'
                ? 'bg-sky-500 text-white border-sky-400 shadow-md scale-105'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {p2Display}: {scores.p2}
          </div>
        </div>

        <button
          onClick={() => startGame(mode)}
          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:text-amber-500"
          title={isEn ? 'Restart' : '重新開局'}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Main Arena: Slate Board + Answer Area */}
      <div className="max-w-4xl w-full mx-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        {/* Left: Rukai Slate Board */}
        <div className="flex flex-col items-center">
          <div
            className={`relative p-3 sm:p-4 rounded-3xl bg-gradient-to-br from-stone-700 via-stone-800 to-stone-900 border-4 border-stone-600 shadow-2xl ${
              boardShake ? 'animate-pulse ring-2 ring-rose-500' : ''
            }`}
          >
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="w-[270px] h-[270px] sm:w-[320px] sm:h-[320px] touch-none select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            >
              {/* Boxes */}
              {Array.from({ length: GRID_SIZE }).map((_, r) =>
                Array.from({ length: GRID_SIZE }).map((__, c) => {
                  const key = `${r}-${c}`;
                  const owner = board.boxes[key];
                  const pos = getDotPos(r, c);
                  let fill = 'transparent';
                  if (owner === 'disabled') fill = 'rgba(24,24,27,0.75)';
                  else if (owner === 'p1') fill = 'rgba(245,158,11,0.35)';
                  else if (owner === 'p2') fill = 'rgba(14,165,233,0.35)';

                  return (
                    <g key={key}>
                      <rect
                        x={pos.x + 3}
                        y={pos.y + 3}
                        width={STEP - 6}
                        height={STEP - 6}
                        rx={8}
                        fill={fill}
                      />
                      {owner === 'disabled' && (
                        <text
                          x={pos.x + STEP / 2}
                          y={pos.y + STEP / 2 + 6}
                          textAnchor="middle"
                          fontSize="20"
                          fill="#71717a"
                        >
                          ✕
                        </text>
                      )}
                      {(owner === 'p1' || owner === 'p2') && (
                        <text
                          x={pos.x + STEP / 2}
                          y={pos.y + STEP / 2 + 6}
                          textAnchor="middle"
                          fontSize="16"
                          fontWeight="900"
                          fill={owner === 'p1' ? '#fcd34d' : '#7dd3fc'}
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
                  const pA = getDotPos(r, c);
                  const pB = getDotPos(r, c + 1);
                  const stroke =
                    owner === 'p1'
                      ? '#f59e0b'
                      : owner === 'p2'
                        ? '#38bdf8'
                        : owner
                          ? '#a8a29e'
                          : 'rgba(255,255,255,0.12)';
                  return (
                    <g key={key} onClick={() => commitEdge(key)} className="cursor-pointer">
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke="transparent"
                        strokeWidth={18}
                      />
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={stroke}
                        strokeWidth={owner ? 6 : 3}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })
              )}

              {/* Vertical Edges */}
              {Array.from({ length: GRID_SIZE }).map((_, r) =>
                Array.from({ length: GRID_SIZE + 1 }).map((__, c) => {
                  const key = `v-${r}-${c}`;
                  const owner = board.edges[key];
                  const pA = getDotPos(r, c);
                  const pB = getDotPos(r + 1, c);
                  const stroke =
                    owner === 'p1'
                      ? '#f59e0b'
                      : owner === 'p2'
                        ? '#38bdf8'
                        : owner
                          ? '#a8a29e'
                          : 'rgba(255,255,255,0.12)';
                  return (
                    <g key={key} onClick={() => commitEdge(key)} className="cursor-pointer">
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke="transparent"
                        strokeWidth={18}
                      />
                      <line
                        x1={pA.x}
                        y1={pA.y}
                        x2={pB.x}
                        y2={pB.y}
                        stroke={stroke}
                        strokeWidth={owner ? 6 : 3}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })
              )}

              {/* Active Drag Preview Line */}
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

              {/* 5x5 Slate Dots */}
              {Array.from({ length: GRID_SIZE + 1 }).map((_, r) =>
                Array.from({ length: GRID_SIZE + 1 }).map((__, c) => {
                  const pos = getDotPos(r, c);
                  const isStart = dragStartDot?.r === r && dragStartDot?.c === c;
                  return (
                    <circle
                      key={`dot-${r}-${c}`}
                      cx={pos.x}
                      cy={pos.y}
                      r={isStart ? 9 : 6.5}
                      fill={isStart ? '#fbbf24' : '#e7e5e4'}
                      stroke="#44403c"
                      strokeWidth={2}
                    />
                  );
                })
              )}
            </svg>
          </div>
          {statusMsg && (
            <p className="mt-2 text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-300 text-center">
              {statusMsg}
            </p>
          )}
        </div>

        {/* Right: Answer / Drawing Control Panel */}
        <div className="rounded-3xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-xl p-5 sm:p-6">
          {phase === 'gameover' ? (
            <div className="text-center space-y-4">
              <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
              <h2 className="text-2xl font-black">
                {scores.p1 > scores.p2
                  ? `${p1Name} ${isEn ? 'Wins!' : '獲勝！'}`
                  : `${p2Display} ${isEn ? 'Wins!' : '獲勝！'}`}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {p1Name}: {scores.p1} — {p2Display}: {scores.p2}
              </p>
              <div className="flex gap-3 justify-center pt-2">
                <button
                  onClick={() => startGame(mode)}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 text-white font-bold shadow hover:bg-amber-600"
                >
                  {isEn ? 'Play Again' : '再戰一局'}
                </button>
                <button
                  onClick={onBack}
                  className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
                >
                  {isEn ? 'Lobby' : '回大廳'}
                </button>
              </div>
            </div>
          ) : phase === 'drawing' ? (
            <div className="text-center space-y-4 py-4">
              <Sparkles className="w-10 h-10 text-amber-500 mx-auto animate-bounce" />
              <h2 className="text-lg sm:text-xl font-black">
                {isEn ? 'Draw a line on the slate!' : '請在石板上連線畫一條邊！'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Drag between 2 adjacent dots. Completing a box gives +5s & another line!'
                  : '用手指拖曳連接相鄰兩點；圍成一格可 +5 秒並再畫一線。'}
              </p>
              <button
                onClick={() => switchTurn(turn === 'p1' ? 'p2' : 'p1')}
                className="w-full py-3 rounded-2xl bg-slate-800 dark:bg-slate-700 text-white font-bold hover:bg-slate-700 flex items-center justify-center gap-2"
              >
                <Ban className="w-4 h-4" />
                {isEn ? 'End Turn' : '結束回合'}
              </button>
            </div>
          ) : phase === 'ai-thinking' ? (
            <div className="text-center py-10 space-y-3">
              <Bot className="w-12 h-12 text-sky-500 mx-auto animate-pulse" />
              <p className="font-bold text-slate-500 dark:text-slate-400">
                {isEn ? 'AI is choosing a line...' : '電腦正在思考要畫哪一條線...'}
              </p>
            </div>
          ) : (
            question && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    {turn === 'p1' ? p1Name : p2Display} {isEn ? 'Turn' : '回合'}
                  </span>
                  <button
                    onClick={() => soundEngine.speak?.(question.audioText)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 text-xs font-bold hover:bg-sky-500/25"
                  >
                    <Volume2 className="w-4 h-4" />
                    {isEn ? 'Listen' : '播放語音'}
                  </button>
                </div>

                <div className="text-center py-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {isEn ? question.promptEn : question.promptZh}
                  </p>
                  {question.displayPrompt && (
                    <div className="text-3xl sm:text-4xl font-black tracking-wide text-slate-900 dark:text-white">
                      {question.displayPrompt}
                    </div>
                  )}
                </div>

                <div
                  className={`grid gap-2.5 ${
                    question.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  {question.options.map((opt, idx) => (
                    <button
                      key={`${opt}-${idx}`}
                      onClick={() => handleAnswer(opt)}
                      className="py-3.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-white border border-slate-200 dark:border-slate-700 font-bold text-base sm:text-lg transition active:scale-95"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
