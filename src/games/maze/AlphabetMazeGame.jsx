import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Button3D } from '../../components/ui/Button3D';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { enterFullscreen, exitFullscreen } from '../../services/fullscreen';
import { soundEngine, speakEnglish } from '../../services/audio';
import { generateAlphabetMaze, getRecommendedGridSize } from './mazeGenerator';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import confetti from 'canvas-confetti';
import {
  Compass, ArrowLeft, RotateCcw, Volume2, VolumeX,
  Sparkles, Trophy, Award, CheckCircle2, ChevronRight,
  HelpCircle, Eye, EyeOff, Maximize2, Flag, Footprints,
  Play, Settings, Flame, ShieldAlert, Mountain, Rocket,
  Undo2
} from 'lucide-react';

const ALPHABET_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const ALPHABET_LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');

export const AlphabetMazeGame = ({ onBack, qualifyingBook, settings }) => {
  const { t, lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const {
    activeDailyAdventure,
    dailyAdventureTasks,
    dailyAdventureState,
    completeDailyAdventureTask
  } = useStudent();
  const [dailyAdvResult, setDailyAdvResult] = useState(null);
  const dailyTaskTriggeredRef = useRef(false);

  const isMazeDailyActive = activeDailyAdventure?.task?.id === 'adv_game_maze';
  const isMazeInTodayUnfinished =
    Array.isArray(dailyAdventureTasks) &&
    dailyAdventureTasks.some((item) => item.id === 'adv_game_maze') &&
    !(dailyAdventureState?.completedIds || []).includes('adv_game_maze');
  const canCompleteMazeDaily = isMazeDailyActive || isMazeInTodayUnfinished;

  // ── 遊戲模式狀態 ──
  // 'playing' (遊戲中), 'settlement' (通關結算)
  const [gameState, setGameState] = useState('playing');

  // 模式層級：'beginner' (新手級), 'standard' (標準級), 'challenge' (挑戰級 10x10)
  const [tier, setTier] = useState(() => {
    return localStorage.getItem('wutai_maze_tier') || 'standard';
  });

  // 大小寫切換：false = 大寫 (A-Z), true = 小寫 (a-z)
  const [isLowercase, setIsLowercase] = useState(() => {
    return localStorage.getItem('wutai_maze_isLowercase') === 'true';
  });

  // 主題外觀：'snake' (霧台神山百步蛇), 'cosmic' (星際光軌巡航)
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('wutai_maze_theme') || 'snake';
  });

  // ── 新手級自選起訖字母 ──
  const [startChar, setStartChar] = useState(() => {
    return localStorage.getItem('wutai_maze_startChar') || 'A';
  });
  const [endChar, setEndChar] = useState(() => {
    return localStorage.getItem('wutai_maze_endChar') || 'H';
  });

  // ── 迷宮資料結構與玩家足跡 ──
  const [mazeData, setMazeData] = useState(null);
  // trail: 已走過的路徑儲存陣列 [{ r, c, char, index }]
  const [trail, setTrail] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [poppedCell, setPoppedCell] = useState(null); // 反悔回退時的吐出動畫目標

  // ── 計時與計分狀態 (挑戰級使用) ──
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const timerRef = useRef(null);
  const startTimeRef = useRef(0);

  // ── 提示狀態控制 (標準級停頓 1 秒自適應提示) ──
  const [isHintActive, setIsHintActive] = useState(false);
  const hintTimerRef = useRef(null);

  // ── 結算成績統計 (支援完美通關與走偏診斷) ──
  const [settlementResult, setSettlementResult] = useState({
    isPerfect: true,
    accuracy: 100,
    correctCount: 0,
    totalCount: 0,
    wrongStepsCount: 0,
    score: 0,
    time: 0
  });

  // ── 觸控與手勢安全防護 ──
  const gridContainerRef = useRef(null);
  const lastTouchCellRef = useRef(null);

  // 卸載時還原全螢幕
  useEffect(() => {
    return () => {
      exitFullscreen();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleToggleTheme = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('wutai_maze_theme', newTheme);
    soundEngine.click();
  };

  // ── 根據難度與設定計算目標序列與網格大小 ──
  // 從每日冒險任務進場時強制切回 standard 6x6（A–F 快速體驗），避免舊 localStorage 的 challenge 10x10 蓋掉
  useEffect(() => {
    if (settings?.dailyAdventureQuick && tier !== 'standard') {
      setTier('standard');
    }
  }, [settings?.dailyAdventureQuick, tier]);

  const { sequence, gridRows, gridCols } = useMemo(() => {
    const alphabet = isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER;

    if (tier === 'beginner') {
      const sIdx = alphabet.indexOf(isLowercase ? startChar.toLowerCase() : startChar.toUpperCase());
      const eIdx = alphabet.indexOf(isLowercase ? endChar.toLowerCase() : endChar.toUpperCase());
      const validS = Math.max(0, sIdx === -1 ? 0 : sIdx);
      const validE = Math.max(validS + 1, eIdx === -1 ? validS + 3 : eIdx);
      const seq = alphabet.slice(validS, validE + 1);
      const { rows, cols } = getRecommendedGridSize(seq.length);
      return { sequence: seq, gridRows: rows, gridCols: cols };
    }

    if (tier === 'standard') {
      if (settings?.dailyAdventureQuick) {
        return { sequence: alphabet.slice(0, 6), gridRows: 6, gridCols: 6 };
      }
      return { sequence: alphabet, gridRows: 8, gridCols: 8 };
    }

    // 挑戰級：固定 10x10 網格
    return { sequence: alphabet, gridRows: 10, gridCols: 10 };
  }, [tier, isLowercase, startChar, endChar, settings?.dailyAdventureQuick]);

  // ── 初始化或重新生成迷宮 ──
  const startNewMaze = useCallback(() => {
    try {
      const generated = generateAlphabetMaze({
        rows: gridRows,
        cols: gridCols,
        sequence,
        isLowercase
      });
      setMazeData(generated);
      // 百步蛇初始出生於起點 A，蛇頭與蛇尾重合於入口
      const initTrail = [{
        r: generated.startCell.r,
        c: generated.startCell.c,
        char: generated.sequence[0],
        index: 0
      }];
      setTrail(initTrail);
      setPoppedCell(null);
      setElapsedTime(0);
      setTimerRunning(false);
      lastTouchCellRef.current = null;
      dailyTaskTriggeredRef.current = false;
      setDailyAdvResult(null);
      setIsHintActive(tier === 'beginner');
    } catch (e) {
      console.error('Maze generation error:', e);
    }
  }, [gridRows, gridCols, sequence, isLowercase, tier]);

  // 掛載時自動全螢幕並初始化生成迷宮
  useEffect(() => {
    startNewMaze();
  }, [startNewMaze]);

  // 進入遊戲畫面
  const handleLaunchGame = (selectedTier = tier) => {
    enterFullscreen();
    soundEngine.click();
    setTier(selectedTier);
    setIsHintActive(selectedTier === 'beginner');
    setGameState('playing');
    // 生成全新迷宮
    const alphabet = isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER;
    let seq = alphabet;
    let r = 8, c = 8;

    if (selectedTier === 'beginner') {
      const sIdx = alphabet.indexOf(isLowercase ? startChar.toLowerCase() : startChar.toUpperCase());
      const eIdx = alphabet.indexOf(isLowercase ? endChar.toLowerCase() : endChar.toUpperCase());
      const validS = Math.max(0, sIdx === -1 ? 0 : sIdx);
      const validE = Math.max(validS + 1, eIdx === -1 ? validS + 3 : eIdx);
      seq = alphabet.slice(validS, validE + 1);
      const rec = getRecommendedGridSize(seq.length);
      r = rec.rows;
      c = rec.cols;
    } else if (selectedTier === 'standard' && settings?.dailyAdventureQuick) {
      seq = alphabet.slice(0, 6);
      r = 6;
      c = 6;
    } else if (selectedTier === 'challenge') {
      r = 10;
      c = 10;
    }

    const generated = generateAlphabetMaze({
      rows: r,
      cols: c,
      sequence: seq,
      isLowercase
    });
    setMazeData(generated);
    // 百步蛇初始出生於起點 A，蛇頭與蛇尾重合於入口
    const initTrail = [{
      r: generated.startCell.r,
      c: generated.startCell.c,
      char: generated.sequence[0],
      index: 0
    }];
    setTrail(initTrail);
    setPoppedCell(null);
    setElapsedTime(0);
    setTimerRunning(false);
    lastTouchCellRef.current = null;
    dailyTaskTriggeredRef.current = false;
    setDailyAdvResult(null);
  };

  // 計時器管理
  useEffect(() => {
    if (timerRunning) {
      startTimeRef.current = Date.now() - elapsedTime * 1000;
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 500);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  // ── 通關判定與終點結算 (支援完美通關與走偏診斷) ──
  const handleFinishSettlement = useCallback((finalTrail) => {
    if (!mazeData) return;
    setTimerRunning(false);

    const { sequence } = mazeData;
    const isPerfect =
      finalTrail.length === sequence.length &&
      finalTrail.every((step, idx) => step.char === sequence[idx]);

    let correctMatches = 0;
    finalTrail.forEach((step, idx) => {
      if (idx < sequence.length && step.char === sequence[idx]) {
        correctMatches++;
      }
    });

    const accuracy = Math.max(0, Math.round((correctMatches / sequence.length) * 100));
    const wrongStepsCount = Math.max(0, finalTrail.length - correctMatches);
    const challengeScore = isPerfect ? Math.max(10, 1000 - elapsedTime * 5) : 0;

    setSettlementResult({
      isPerfect,
      accuracy,
      correctCount: correctMatches,
      totalCount: sequence.length,
      wrongStepsCount,
      score: challengeScore,
      time: elapsedTime
    });

    if (isPerfect) {
      soundEngine.win();
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch (e) {}
    } else {
      soundEngine.laser();
    }

    setGameState('settlement');
  }, [mazeData, elapsedTime]);

  // ── 今日冒險任務自動核銷（全難度 beginner / standard / challenge 皆可解！）──
  useEffect(() => {
    if (gameState !== 'settlement' || !canCompleteMazeDaily || dailyTaskTriggeredRef.current) return;
    dailyTaskTriggeredRef.current = true;
    const elapsedFromSession = activeDailyAdventure?.startedAt
      ? (Date.now() - activeDailyAdventure.startedAt)
      : 0;
    const durationMs = Math.max(elapsedFromSession, (Number(settlementResult.time) || 0) * 1000);
    completeDailyAdventureTask?.('adv_game_maze', {
      durationMs,
      interactionsCount: Math.max(1, Number(settlementResult.totalCount) || 1),
      skipDurationCheck: true
    })?.then((res) => {
      if (res?.ok) setDailyAdvResult(res);
    })?.catch(() => {});
  }, [gameState, canCompleteMazeDaily, settlementResult, activeDailyAdventure, completeDailyAdventureTask]);

  // ── 倒退修正：從結算畫面返回迷宮繼續倒退修改 ──
  const handleResumeAndBacktrack = useCallback(() => {
    // 退出結算，回到遊戲畫面，並將蛇頭退回至出口的前一格，讓學生可以繼續往回倒退
    setTrail(prev => (prev.length > 1 ? prev.slice(0, prev.length - 1) : prev));
    setGameState('playing');
    setTimerRunning(true);
  }, []);

  // ── 核心路徑推進與反悔回退判定 ──
  const handleStepTo = useCallback((r, c) => {
    if (!mazeData) return;
    const { grid, sequence } = mazeData;
    const targetCell = grid[r]?.[c];
    if (!targetCell) return;

    setTrail(prevTrail => {
      // 情況 A：如果目前尚未踩在起點上
      if (prevTrail.length === 0) {
        if (targetCell.isStart) {
          // 正式踩入起點！
          soundEngine.correct();
          speakEnglish(targetCell.char);
          setTimerRunning(true);
          return [{ r, c, char: targetCell.char, index: 0 }];
        }
        return prevTrail;
      }

      const currentHead = prevTrail[prevTrail.length - 1];

      // 情況 B：點擊或滑動到當前蛇頭 (無動作)
      if (currentHead.r === r && currentHead.c === c) {
        return prevTrail;
      }

      // 情況 C：滑動反悔回退 (BACKTRACKING)
      // 若碰觸的是上一格 (prevTrail[length - 2])，立即吐回最後一顆字母！
      if (prevTrail.length >= 2) {
        const prevStep = prevTrail[prevTrail.length - 2];
        if (prevStep.r === r && prevStep.c === c) {
          // 觸發吐回字母動畫與音效
          soundEngine.laser();
          setPoppedCell({ r: currentHead.r, c: currentHead.c, char: currentHead.char, time: Date.now() });
          setTimeout(() => setPoppedCell(null), 400);
          return prevTrail.slice(0, prevTrail.length - 1);
        }
      }

      // 情況 D：檢查是否為正交相鄰移動 (嚴格正交：曼哈頓距離為 1)
      const dist = Math.abs(currentHead.r - r) + Math.abs(currentHead.c - c);
      if (dist !== 1) {
        // 斜角或非相鄰：禁止移動
        return prevTrail;
      }

      // 檢查是否回頭撞到自己的蛇身 (Self-avoiding)
      const alreadyInTrail = prevTrail.some(step => step.r === r && step.c === c);
      if (alreadyInTrail) {
        soundEngine.wrong();
        return prevTrail;
      }

      // 玩家踏出移動，若計時器尚未啟動則啟動
      if (!timerRunning) {
        setTimerRunning(true);
      }

      const expectedChar = sequence[prevTrail.length];

      // ── 分難度等級處理移動防呆與推進 ──
      if (tier === 'beginner') {
        // 新手級：嚴格字母防呆！只能走向下一個正確字母
        if (targetCell.char === expectedChar) {
          soundEngine.correct();
          speakEnglish(targetCell.char);

          const newTrail = [
            ...prevTrail,
            { r, c, char: targetCell.char, index: prevTrail.length }
          ];

          // 新手級走到最後一個字母直接過關
          if (newTrail.length === sequence.length) {
            setTimeout(() => handleFinishSettlement(newTrail), 350);
          }

          return newTrail;
        } else {
          // 踩到錯誤字母：擋住不前進
          soundEngine.wrong();
          return prevTrail;
        }
      } else {
        // 標準級與挑戰級：無防呆自由滑行，走到哪唸到哪！
        speakEnglish(targetCell.char);

        if (targetCell.char === expectedChar) {
          soundEngine.correct();
        } else {
          soundEngine.click();
        }

        const newTrail = [
          ...prevTrail,
          { r, c, char: targetCell.char, index: prevTrail.length }
        ];

        // 檢查是否抵達終點出口
        if (targetCell.isEnd || (r === mazeData.endCell.r && c === mazeData.endCell.c)) {
          setTimeout(() => handleFinishSettlement(newTrail), 350);
        }

        return newTrail;
      }
    });
  }, [mazeData, tier, timerRunning, handleFinishSettlement]);

  // ── 觸控與指標座標轉換 ──
  const getCellFromCoords = (clientX, clientY) => {
    if (!gridContainerRef.current || !mazeData) return null;
    const rect = gridContainerRef.current.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const c = Math.floor(((clientX - rect.left) / rect.width) * mazeData.cols);
    const r = Math.floor(((clientY - rect.top) / rect.height) * mazeData.rows);
    if (r >= 0 && r < mazeData.rows && c >= 0 && c < mazeData.cols) {
      return { r, c };
    }
    return null;
  };

  const handlePointerDown = (e) => {
    setIsDragging(true);
    const cell = getCellFromCoords(e.clientX, e.clientY);
    if (cell) {
      lastTouchCellRef.current = `${cell.r},${cell.c}`;
      handleStepTo(cell.r, cell.c);
    }
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const cell = getCellFromCoords(e.clientX, e.clientY);
    if (cell) {
      const key = `${cell.r},${cell.c}`;
      if (lastTouchCellRef.current !== key) {
        lastTouchCellRef.current = key;
        handleStepTo(cell.r, cell.c);
      }
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    lastTouchCellRef.current = null;
  };

  // 點擊格子支援 (供偏好逐格點擊的低年級學生)
  const handleCellClick = (r, c) => {
    handleStepTo(r, c);
  };

  // ── 檢查目前路徑是否完全在正確字母序列軌道上 ──
  const isOnCorrectTrack = useMemo(() => {
    if (!mazeData || trail.length === 0) return true;
    const { sequence } = mazeData;
    if (trail.length > sequence.length) return false;
    return trail.every((step, idx) => step.char === sequence[idx]);
  }, [mazeData, trail]);

  // ── 停頓 1 秒自適應提示定時器 ──
  // 新手級：永遠常駐提示
  // 標準級：若在正確路徑上，停頓滿 1 秒（1000ms）才高亮下一步；一滑動即關閉；走偏則不提示
  // 挑戰級：永遠不給提示
  useEffect(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }

    if (tier === 'beginner') {
      setIsHintActive(true);
    } else if (tier === 'standard') {
      setIsHintActive(false);
      // 只有在正確路徑上且尚未走滿全程時，原地停留滿 1 秒才啟用提示
      if (isOnCorrectTrack && mazeData && trail.length < mazeData.sequence.length) {
        hintTimerRef.current = setTimeout(() => {
          setIsHintActive(true);
        }, 1000);
      }
    } else {
      setIsHintActive(false);
    }

    return () => {
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };
  }, [trail, tier, isOnCorrectTrack, mazeData]);

  // ── 計算下一格的期待提示 ──
  const nextTargetInfo = useMemo(() => {
    if (!mazeData || !isHintActive || tier === 'challenge') return null;
    const { sequence, grid, rows, cols } = mazeData;
    if (trail.length === 0) {
      return {
        expectedChar: sequence[0],
        nextCells: [mazeData.startCell]
      };
    }
    if (trail.length >= sequence.length) return null;

    const expectedChar = sequence[trail.length];
    const head = trail[trail.length - 1];
    if (!head) return null;

    // 尋找正交相鄰且字元相符的下一格
    const validNeighbors = [];
    const dirs = [
      { dr: -1, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 }
    ];

    for (const { dr, dc } of dirs) {
      const nr = head.r + dr;
      const nc = head.c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        if (grid[nr][nc].char === expectedChar && !trail.some(t => t.r === nr && t.c === nc)) {
          validNeighbors.push({ r: nr, c: nc });
        }
      }
    }

    return { expectedChar, nextCells: validNeighbors };
  }, [mazeData, trail, tier, isHintActive]);

  // 退出至大廳
  const handleBackToLobby = () => {
    exitFullscreen();
    onBack();
  };

  // 退出至迷宮模式選單 (回大廳專屬整備室)
  const handleBackToMenu = () => {
    exitFullscreen();
    onBack();
  };

  // ─── 畫面 1：迷宮主選單與難度設定 ───
  if (gameState === 'menu') {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-4 sm:py-6 space-y-6 animate-fadeIn pb-16">
        {/* 頂部導覽列 */}
        <div className="flex items-center justify-between">
          <Button3D variant="slate" size="sm" onClick={handleBackToLobby} icon={ArrowLeft}>
            {t.backToVocabLobby || '回單字學習館'}
          </Button3D>

          {/* 雙主題切換鈕 */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => handleToggleTheme('snake')}
              className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                theme === 'snake'
                  ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>百步蛇巡航</span>
            </button>
            <button
              onClick={() => handleToggleTheme('cosmic')}
              className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                theme === 'cosmic'
                  ? 'bg-indigo-600 text-white shadow-md font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>星際光軌</span>
            </button>
          </div>
        </div>

        {/* 歡迎橫幅 */}
        <GlassCard className="text-center p-6 sm:p-8 relative overflow-hidden bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-300 dark:border-amber-700/60 shadow-lg">
          <div className="w-20 h-20 rounded-3xl mx-auto mb-4 flex items-center justify-center bg-gradient-to-tr from-amber-500 to-yellow-400 text-stone-950 shadow-xl shadow-amber-500/30">
            {theme === 'snake' ? (
              <span className="text-5xl select-none animate-bounce">🐍</span>
            ) : (
              <Compass className="w-10 h-10 text-white animate-spin-slow" />
            )}
          </div>

          <h2 className="text-2xl sm:text-4xl font-black font-heading text-slate-800 dark:text-white mb-2">
            {theme === 'snake' ? '⛰️ 霧台神山 • 百步蛇字母巡航' : '🌌 星際字母巡航迷宮'}
          </h2>
          <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
            {theme === 'snake'
              ? '化身排灣與魯貴族守護神百步蛇，手指靈活劃過蜿蜒山徑，按照字母順序一路吃下字母直抵出口！'
              : '專為國小低年級打造的英文字母迷宮！手指從入口 A 順著字母順序滑向出口 Z，鍛鍊空間與字母敏捷力！'}
          </p>

          {/* 大小寫即時切換 */}
          <div className="mt-5 inline-flex items-center gap-2 p-1.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 shadow-sm">
            <button
              onClick={() => { setIsLowercase(false); soundEngine.click(); }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                !isLowercase
                  ? 'bg-amber-500 text-stone-950 shadow-md font-extrabold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              🔤 大寫字母 (A - Z)
            </button>
            <button
              onClick={() => { setIsLowercase(true); soundEngine.click(); }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                isLowercase
                  ? 'bg-amber-500 text-stone-950 shadow-md font-extrabold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              🔡 小寫字母 (a - z)
            </button>
          </div>
        </GlassCard>

        {/* ── 三大難度層級便當卡 ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. 新手級 (Beginner) */}
          <GlassCard className="p-6 flex flex-col justify-between border-2 border-emerald-300/80 dark:border-emerald-700/60 relative overflow-hidden group">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500 text-white shadow-sm">
                  🌱 入門啟蒙
                </span>
                <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">
                  {gridRows}x{gridCols} 網格
                </span>
              </div>

              <h3 className="text-xl font-black font-heading text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>新手級</span>
              </h3>

              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed">
                自選起訖字母區間，動態調整網格 (5x5 ~ 8x8)。全程常駐發光提示，並具備防呆保護（走錯格擋住不前進），低年級入門最安心！
              </p>

              {/* 新手級自選字母區塊 */}
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-slate-700 dark:text-slate-200">
                  <span>起點字母：</span>
                  <select
                    value={startChar}
                    onChange={(e) => {
                      setStartChar(e.target.value);
                      if (e.target.value >= endChar) {
                        const alpha = isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER;
                        const idx = alpha.indexOf(e.target.value);
                        setEndChar(alpha[Math.min(alpha.length - 1, idx + 3)]);
                      }
                    }}
                    className="p-1 px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-black text-xs outline-none"
                  >
                    {(isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER).slice(0, 22).map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between text-xs font-black text-slate-700 dark:text-slate-200">
                  <span>終點字母：</span>
                  <select
                    value={endChar}
                    onChange={(e) => setEndChar(e.target.value)}
                    className="p-1 px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-black text-xs outline-none"
                  >
                    {(isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER)
                      .slice(
                        (isLowercase ? ALPHABET_LOWER : ALPHABET_UPPER).indexOf(startChar) + 2
                      )
                      .map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                  </select>
                </div>

                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 text-center pt-1 border-t border-emerald-200/60 dark:border-emerald-800/60">
                  🎯 區間共 {sequence.length} 個字母 • 全程發光提示與防呆
                </div>
              </div>
            </div>

            <Button3D
              variant="emerald"
              size="md"
              onClick={() => handleLaunchGame('beginner')}
              className="w-full mt-4"
            >
              開始新手練習
            </Button3D>
          </GlassCard>

          {/* 2. 標準級 (Standard) */}
          <GlassCard className="p-6 flex flex-col justify-between border-2 border-blue-300/80 dark:border-blue-700/60 relative overflow-hidden group">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-500 text-white shadow-sm">
                  ⭐ 全字母巡航
                </span>
                <span className="text-xs font-mono font-black text-blue-600 dark:text-blue-400">
                  8x8 網格
                </span>
              </div>

              <h3 className="text-xl font-black font-heading text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>標準級</span>
              </h3>

              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed">
                完整 26 個英文字母 ({isLowercase ? 'a-z' : 'A-Z'})，8x8 網格。無防呆自由滑行，停頓 1 秒給予提示；走偏時不提示，抵達出口結算正確率！
              </p>

              <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>自由探索滑行（走到哪唸到哪）</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>停留 1 秒自適應提示（走偏自動隱藏）</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>到出口結算正確率，支援退回修正</span>
                </div>
              </div>
            </div>

            <Button3D
              variant="blue"
              size="md"
              onClick={() => handleLaunchGame('standard')}
              className="w-full mt-4"
            >
              進入標準巡航
            </Button3D>
          </GlassCard>

          {/* 3. 挑戰級 (Challenge - 10x10) */}
          <GlassCard className="p-6 flex flex-col justify-between border-2 border-amber-400/90 dark:border-amber-600/80 relative overflow-hidden bg-gradient-to-b from-amber-500/5 to-orange-500/10">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm flex items-center gap-1">
                  <Flame className="w-3 h-3 animate-pulse" />
                  <span>Top 50 英雄榜</span>
                </span>
                <span className="text-xs font-mono font-black text-amber-600 dark:text-amber-400">
                  10x10 大網格
                </span>
              </div>

              <h3 className="text-xl font-black font-heading text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>挑戰級</span>
              </h3>

              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed">
                100 格巨型迷宮！全程無提示、無防呆，走到哪唸到哪！唯有 100% 完美依序通關才能記錄秒數角逐全校 Top 50 榮譽榜！
              </p>

              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>零提示盲走挑戰（考驗空間辨識）</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Footprints className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>走到哪唸到哪（即時英文發音）</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>需 100% 完美順序通關才可登榜</span>
                </div>
              </div>
            </div>

            <Button3D
              variant="amber"
              size="md"
              onClick={() => handleLaunchGame('challenge')}
              className="w-full mt-4"
            >
              挑戰 10x10 英雄榜
            </Button3D>
          </GlassCard>
        </div>
      </div>
    );
  }

  // ─── 畫面 2：遊戲進行中 (滿版防誤觸全螢幕設計) ───
  if (gameState === 'playing') {
    if (!mazeData) {
      return (
        <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center text-white z-50">
          <Compass className="w-12 h-12 text-teal-400 animate-spin" />
          <p className="mt-4 text-sm font-black text-teal-300">正在生成神山迷宮航道...</p>
        </div>
      );
    }
    const isIndigenous = theme === 'snake';
    const isChallenge = tier === 'challenge';
    const currentStep = trail.length;
    const totalSteps = mazeData.sequence.length;
    const progressPercent = Math.round((currentStep / totalSteps) * 100);

    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-between p-2 sm:p-4 select-none touch-none overscroll-none overflow-hidden"
        style={{
          backgroundColor: isIndigenous ? '#0f172a' : '#090d16',
          backgroundImage: isIndigenous
            ? 'radial-gradient(circle at 50% 20%, rgba(245, 158, 11, 0.08) 0%, rgba(15, 23, 42, 0.95) 100%)'
            : 'radial-gradient(circle at 50% 20%, rgba(99, 102, 241, 0.12) 0%, rgba(9, 13, 22, 0.98) 100%)'
        }}
      >
        {/* ── 頂部 HUD 資訊防卡死控制列 ── */}
        <div className="w-full max-w-2xl flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {/* 防遊戲卡死必備按鈕：點擊立刻返回大廳整備 */}
            <button
              onClick={handleBackToLobby}
              className="px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-white text-xs font-black flex items-center gap-1.5 border border-white/20 shadow-md transition-all cursor-pointer"
              title="回大廳整備"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">回大廳整備</span>
            </button>

            {/* 快速返回單字學習館 */}
            <button
              onClick={handleBackToLobby}
              className="px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-slate-300 hover:text-white text-xs font-black flex items-center gap-1 border border-white/15 shadow-md transition-all cursor-pointer"
              title="回單字學習館"
            >
              <span>回單字館</span>
            </button>

            {/* 重新生成迷宮按鈕 */}
            <button
              onClick={startNewMaze}
              className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-white border border-white/20 shadow-md transition-all cursor-pointer"
              title="重新生成地圖"
            >
              <RotateCcw className="w-4 h-4 text-emerald-400" />
            </button>
          </div>

          {/* 模式標籤與計時器 */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-black/40 border border-white/10 text-white font-mono font-black text-xs sm:text-sm">
              <span className="text-amber-400">⏱️</span>
              <span>{elapsedTime}s</span>
            </div>

            <div className="px-3 py-1 rounded-full text-xs font-black shadow-sm flex items-center gap-1 bg-white/15 text-white border border-white/20">
              {isIndigenous ? '🐍' : '🚀'}
              <span>{tier === 'beginner' ? '新手級' : tier === 'standard' ? '標準級' : '挑戰級 10x10'}</span>
            </div>
          </div>
        </div>

        {/* ── 進度提示條與目前目標字母 (HUD) ── */}
        <div className="w-full max-w-2xl px-2 my-1 shrink-0 flex items-center justify-between gap-3 text-xs font-black">
          <div className="flex-1 bg-white/10 h-3 rounded-full overflow-hidden border border-white/10 p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isIndigenous
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400'
                  : 'bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="text-white shrink-0 font-mono">
            <span className="text-amber-400 text-sm font-black">{currentStep}</span> / {totalSteps}
          </div>

          {/* 新手級：永遠常駐目標提示 */}
          {tier === 'beginner' && nextTargetInfo && (
            <div className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center gap-1.5 animate-pulse text-[11px]">
              <span>目標:</span>
              <span className="text-base font-black text-emerald-200 underline">{nextTargetInfo.expectedChar}</span>
            </div>
          )}

          {/* 標準級：在正軌上停頓 1 秒自適應提示，走偏時警示 */}
          {tier === 'standard' && (
            isOnCorrectTrack ? (
              isHintActive && nextTargetInfo ? (
                <div className="px-2.5 py-1 rounded-xl bg-amber-500/25 border border-amber-400 text-amber-200 flex items-center gap-1.5 animate-pulse shadow-md text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>提示下一步:</span>
                  <span className="text-base font-black text-amber-200 underline">{nextTargetInfo.expectedChar}</span>
                </div>
              ) : (
                <div className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/20 text-slate-300 flex items-center gap-1 text-[11px]">
                  <span>停留1秒提示</span>
                </div>
              )
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-rose-500/25 border border-rose-400/50 text-rose-200 flex items-center gap-1.5 animate-pulse text-[11px]">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span>路線已走偏 (滑回上一格可退回修正)</span>
              </div>
            )
          )}
        </div>

        {/* ── 核心字母迷宮網格 (零捲動全螢幕適配) ── */}
        <div className="w-full flex-1 flex items-center justify-center p-1 sm:p-2">
          <div
            ref={gridContainerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative aspect-square w-full max-w-[min(88vw,70vh)] max-h-[70vh] rounded-3xl p-2 sm:p-3 shadow-2xl border-2 select-none touch-none"
            style={{
              backgroundColor: isIndigenous ? '#1e293b' : '#0f172a',
              borderColor: isIndigenous ? 'rgba(245, 158, 11, 0.4)' : 'rgba(99, 102, 241, 0.4)',
              boxShadow: isIndigenous
                ? '0 0 30px rgba(245, 158, 11, 0.15)'
                : '0 0 30px rgba(99, 102, 241, 0.2)'
            }}
          >
            {/* ── 百步蛇 / 光軌 SVG 連線身體圖層 (細長身軀，約 36% 格寬) ── */}
            {(() => {
              const tailPos = trail[0] || mazeData.startCell;
              const headPos = trail[trail.length - 1] || mazeData.startCell;

              const tailAngle = trail.length >= 2
                ? (Math.atan2(trail[0].r - trail[1].r, trail[0].c - trail[1].c) * 180) / Math.PI
                : (mazeData.startCell.r === 0 ? -90 : mazeData.startCell.r === mazeData.rows - 1 ? 90 : mazeData.startCell.c === 0 ? 180 : 0);

              const headAngle = trail.length >= 2
                ? (Math.atan2(headPos.r - trail[trail.length - 2].r, headPos.c - trail[trail.length - 2].c) * 180) / Math.PI
                : (mazeData.startCell.r === 0 ? 90 : mazeData.startCell.r === mazeData.rows - 1 ? -90 : mazeData.startCell.c === 0 ? 0 : 180);

              const points = trail.map(step => `${step.c * 100 + 50},${step.r * 100 + 50}`).join(' ');

              return (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
                  viewBox={`0 0 ${mazeData.cols * 100} ${mazeData.rows * 100}`}
                >
                  <defs>
                    {/* 百步蛇金褐漸層皮鱗紋理 */}
                    <linearGradient id="snakeSkinGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#78350f" />
                      <stop offset="30%" stopColor="#b45309" />
                      <stop offset="65%" stopColor="#d97706" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>

                    {/* 星際光軌雷射漸層 */}
                    <linearGradient id="cosmicLaserGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#06b6d4" />
                      <stop offset="50%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>

                  {/* 繪製平滑相連的蛇身軌跡線 (寬度 36，纖細靈活，不遮蔽視野) */}
                  {trail.length >= 2 && (
                    <>
                      {/* 底層立體陰影 */}
                      <polyline
                        points={points}
                        fill="none"
                        stroke="rgba(0,0,0,0.5)"
                        strokeWidth="44"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* 蛇身深色外包邊 */}
                      <polyline
                        points={points}
                        fill="none"
                        stroke={isIndigenous ? '#451a03' : '#1e1b4b'}
                        strokeWidth="40"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* 蛇身主體皮鱗 (細長約 34~36% 格寬) */}
                      <polyline
                        points={points}
                        fill="none"
                        stroke={isIndigenous ? 'url(#snakeSkinGradient)' : 'url(#cosmicLaserGradient)'}
                        strokeWidth="34"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* 百步蛇神聖金色背脊線 */}
                      <polyline
                        points={points}
                        fill="none"
                        stroke={isIndigenous ? '#fde047' : '#a5f3fc'}
                        strokeWidth="4"
                        strokeDasharray="6 8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.9"
                      />
                    </>
                  )}

                  {/* 百步蛇骨節幾何菱形紋飾 (沿蛇身各節與轉折處點綴) */}
                  {isIndigenous && trail.length >= 2 && trail.map((step, idx) => {
                    if (idx === 0 || idx === trail.length - 1) return null;
                    const cx = step.c * 100 + 50;
                    const cy = step.r * 100 + 50;
                    return (
                      <g key={`diamond-node-${idx}`}>
                        <polygon
                          points={`${cx},${cy - 14} ${cx + 14},${cy} ${cx},${cy + 14} ${cx - 14},${cy}`}
                          fill="#451a03"
                          stroke="#fef08a"
                          strokeWidth="2"
                        />
                        <polygon
                          points={`${cx},${cy - 7} ${cx + 7},${cy} ${cx},${cy + 7} ${cx - 7},${cy}`}
                          fill="#dc2626"
                        />
                      </g>
                    );
                  })}

                  {/* 蛇尾 (固定留在入口起點 A 處，尾端往外延展收尖，尾端永遠錨定在起點) */}
                  <g transform={`translate(${tailPos.c * 100 + 50}, ${tailPos.r * 100 + 50}) rotate(${tailAngle})`}>
                    {isIndigenous ? (
                      <>
                        {/* 百步蛇尖錐尾 */}
                        <path
                          d="M 0,-14 C -14,-14 -28,-6 -42,0 C -28,6 -14,14 0,14 Z"
                          fill="#78350f"
                          stroke="#fef08a"
                          strokeWidth="2.5"
                        />
                        {/* 尾部金色與紅色環形骨節 */}
                        <line x1="-12" y1="-10" x2="-12" y2="10" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
                        <line x1="-22" y1="-7" x2="-22" y2="7" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="-32" y1="-4" x2="-32" y2="4" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
                        <circle cx="-42" cy="0" r="3.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />
                      </>
                    ) : (
                      <>
                        {/* 星際光軌起點基地雷達台 */}
                        <circle cx="0" cy="0" r="18" fill="#1e1b4b" stroke="#06b6d4" strokeWidth="2.5" />
                        <circle cx="0" cy="0" r="10" fill="#06b6d4" opacity="0.6" className="animate-ping" />
                        <circle cx="0" cy="0" r="5" fill="#ffffff" />
                      </>
                    )}
                  </g>

                  {/* 蛇頭 (始終跟隨最前緣手指/最新踩到的字母，帶百步蛇王冠與紅色舌信) */}
                  <g
                    transform={`translate(${headPos.c * 100 + 50}, ${headPos.r * 100 + 50}) rotate(${headAngle})`}
                    className="transition-transform duration-100"
                  >
                    {isIndigenous ? (
                      <>
                        {/* 蛇頭陰影 */}
                        <path
                          d="M -18,-24 C -8,-24 16,-16 32,-4 C 38,-1 40,0 40,0 C 40,0 38,1 32,4 C 16,16 -8,24 -18,24 C -26,14 -26,-14 -18,-24 Z"
                          fill="rgba(0,0,0,0.3)"
                          transform="translate(2, 3)"
                        />
                        {/* 百步蛇特有三角形立體頭部 */}
                        <path
                          d="M -18,-24 C -8,-24 16,-16 32,-4 C 38,-1 40,0 40,0 C 40,0 38,1 32,4 C 16,16 -8,24 -18,24 C -26,14 -26,-14 -18,-24 Z"
                          fill="#78350f"
                          stroke="#fef08a"
                          strokeWidth="3"
                        />
                        {/* 蛇頭金黃菱形圖騰頭冠 */}
                        <polygon points="8,0 -6,-11 -16,0 -6,11" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
                        <polygon points="5,0 -5,-7 -12,0 -5,7" fill="#dc2626" />
                        {/* 雙眼與黑色直立瞳孔 */}
                        <ellipse cx="6" cy="-12" rx="4.5" ry="3.5" fill="#facc15" stroke="#451a03" strokeWidth="1" />
                        <ellipse cx="6" cy="-12" rx="1.2" ry="3" fill="#000" />
                        <circle cx="7" cy="-13" r="1.2" fill="#fff" />
                        <ellipse cx="6" cy="12" rx="4.5" ry="3.5" fill="#facc15" stroke="#451a03" strokeWidth="1" />
                        <ellipse cx="6" cy="12" rx="1.2" ry="3" fill="#000" />
                        <circle cx="7" cy="11" r="1.2" fill="#fff" />
                        {/* 鼻部熱感應凹坑 */}
                        <circle cx="22" cy="-4" r="1.5" fill="#451a03" />
                        <circle cx="22" cy="4" r="1.5" fill="#451a03" />
                        {/* 紅色分叉吐信動態 */}
                        <path
                          d="M 40,0 L 58,0 M 58,0 L 66,-5 M 58,0 L 66,5"
                          stroke="#ef4444"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          className="animate-pulse"
                        />
                        {/* 霧台神山純白百合花小頭飾 🌸 */}
                        <g transform="translate(-14, -16) scale(0.9)">
                          <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#fde047" strokeWidth="1.5" />
                          <circle cx="0" cy="0" r="2" fill="#f59e0b" />
                        </g>
                      </>
                    ) : (
                      <>
                        {/* 星際光軌巡航太空船頭 */}
                        <path
                          d="M -20,-18 L 30,0 L -20,18 L -12,0 Z"
                          fill="#3b82f6"
                          stroke="#67e8f9"
                          strokeWidth="3"
                        />
                        <circle cx="-5" cy="0" r="6" fill="#06b6d4" />
                        {/* 推進火箭火焰 */}
                        <path
                          d="M -20,-8 L -36,0 L -20,8 Z"
                          fill="#f97316"
                          className="animate-pulse"
                        />
                      </>
                    )}
                  </g>
                </svg>
              );
            })()}

            {/* ── 網格本體 (CSS Grid) ── */}
            <div
              className="w-full h-full grid gap-1 sm:gap-1.5"
              style={{
                gridTemplateRows: `repeat(${mazeData.rows}, minmax(0, 1fr))`,
                gridTemplateColumns: `repeat(${mazeData.cols}, minmax(0, 1fr))`
              }}
            >
              {mazeData.grid.map((row, r) =>
                row.map((cell, c) => {
                  const trailIndex = trail.findIndex(t => t.r === r && t.c === c);
                  const isVisited = trailIndex !== -1;
                  const isHead = isVisited && trailIndex === trail.length - 1;
                  const isTail = isVisited && trailIndex === 0;
                  const isStart = cell.isStart;
                  const isEnd = cell.isEnd;

                  // 檢查是否為提示候選格 (新手級常駐，標準級停頓 1 秒且在正軌上觸發)
                  const isNextHint = !isChallenge && isHintActive && nextTargetInfo?.nextCells.some(nc => nc.r === r && nc.c === c);

                  // 檢查是否剛被吐回反悔
                  const isPopping = poppedCell && poppedCell.r === r && poppedCell.c === c;

                  return (
                    <div
                      key={`${r}-${c}`}
                      onClick={() => handleCellClick(r, c)}
                      className={`
                        relative rounded-xl sm:rounded-2xl flex items-center justify-center font-heading font-black
                        transition-all duration-150 cursor-pointer select-none
                        ${cell.char.length > 1 ? 'text-xs' : 'text-sm sm:text-base md:text-lg'}
                        ${
                          isHead
                            ? isIndigenous
                              ? 'bg-amber-500/80 text-stone-950 scale-105 shadow-xl shadow-amber-500/50 z-20 border-2 border-amber-300'
                              : 'bg-cyan-400 text-slate-950 scale-105 shadow-xl shadow-cyan-400/50 z-20 border-2 border-white'
                            : isVisited
                            ? isIndigenous
                              ? 'bg-amber-950/70 text-amber-100 border border-amber-600/40 z-10'
                              : 'bg-indigo-950/70 text-indigo-100 border border-indigo-500/40 z-10'
                            : isNextHint
                            ? 'bg-amber-500/25 text-amber-200 border-2 border-amber-400 animate-pulse scale-100 shadow-md ring-2 ring-amber-400/50'
                            : isStart
                            ? 'bg-emerald-500/30 text-emerald-300 border-2 border-emerald-400 hover:scale-105'
                            : isEnd
                            ? 'bg-rose-500/30 text-rose-300 border-2 border-rose-400 hover:scale-105'
                            : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5'
                        }
                        ${isPopping ? 'animate-ping' : ''}
                      `}
                    >
                      {/* 格子字母 */}
                      <span className={`tracking-tight ${isHead ? 'scale-110 font-extrabold text-stone-950 dark:text-white' : isVisited ? 'font-black text-amber-100 drop-shadow-md' : ''}`}>
                        {cell.char}
                      </span>

                      {/* 入口 START 標記 */}
                      {isStart && (
                        <span className="absolute -top-1 -left-1 px-1 py-0.2 rounded-md bg-emerald-500 text-white font-mono font-black text-[8px] sm:text-[9px] shadow-sm pointer-events-none">
                          IN
                        </span>
                      )}

                      {/* 出口 EXIT 標記 */}
                      {isEnd && (
                        <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded-md bg-rose-500 text-white font-mono font-black text-[8px] sm:text-[9px] shadow-sm pointer-events-none">
                          OUT
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ── 底部操作導引提示 ── */}
        <div className="w-full max-w-2xl px-2 py-1 shrink-0 flex items-center justify-between text-slate-400 text-[11px] font-bold">
          <span>💡 手指沿著字母滑動或點擊前進（走到哪唸到哪）</span>
          <span className="text-amber-400/80">滑回上一格即可反悔回退重走</span>
        </div>
      </div>
    );
  }

  // ─── 畫面 3：遊戲結算畫面 (通關榮譽登榜與路線診斷) ───
  if (gameState === 'settlement') {
    const isChallenge = tier === 'challenge';
    const isIndigenous = theme === 'snake';
    const {
      isPerfect,
      accuracy,
      correctCount,
      totalCount,
      wrongStepsCount,
      score,
      time
    } = settlementResult;

    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 animate-fadeIn">
        <GlassCard className="max-w-md w-full text-center p-6 sm:p-8 border shadow-2xl relative overflow-hidden">
          {/* 通關勳章 */}
          {isPerfect ? (
            <div className="w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center bg-gradient-to-tr from-amber-500 to-yellow-300 text-stone-950 shadow-xl shadow-amber-500/30">
              {isIndigenous ? (
                <span className="text-4xl">👑</span>
              ) : (
                <Trophy className="w-10 h-10 text-stone-950 animate-bounce" />
              )}
            </div>
          ) : (
            <div className="w-20 h-20 rounded-full mx-auto mb-3 flex items-center justify-center bg-gradient-to-tr from-amber-500 to-rose-400 text-white shadow-xl shadow-amber-500/20">
              <Flag className="w-10 h-10 text-white" />
            </div>
          )}

          <h2 className="text-2xl sm:text-3xl font-black font-heading text-slate-800 dark:text-slate-100 mb-1">
            {isPerfect
              ? isIndigenous
                ? '⛰️ 百步蛇巡航通關！'
                : '🎉 字母迷宮完美通關！'
              : '⛳ 抵達迷宮出口！'}
          </h2>

          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-5">
            {isPerfect
              ? '成功以 100% 正確字母順序連接至出口 • 耗費時間：'
              : '順利抵達出口 • 耗費時間：'}
            <span className="text-amber-500 font-black text-lg ml-1 font-mono">
              {time} 秒
            </span>
          </p>

          {/* 模式成果看板 */}
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 mb-5 flex flex-col items-center">
            {isPerfect ? (
              <>
                <span className="text-3xl font-black text-amber-500 font-mono">
                  {isChallenge ? `${score} 分` : `100% (${totalCount}/${totalCount})`}
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1">
                  {isChallenge ? '挑戰級巡航競技積分' : '已完成全部目標字母順序'}
                </span>
              </>
            ) : (
              <>
                <div className="flex items-center justify-around w-full border-b border-amber-200/60 dark:border-amber-800/60 pb-3 mb-2">
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
                      {accuracy}%
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">路線正確率</span>
                  </div>
                  <div className="w-[1px] h-8 bg-amber-200 dark:bg-amber-800" />
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      {correctCount}/{totalCount}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">正確字母</span>
                  </div>
                  <div className="w-[1px] h-8 bg-amber-200 dark:bg-amber-800" />
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-rose-500 font-mono">
                      {wrongStepsCount} 格
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">走偏/多踩</span>
                  </div>
                </div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 text-center leading-relaxed">
                  {isChallenge
                    ? `挑戰級英雄榜需 100% 完美路線才可登錄（目前正確率 ${accuracy}%）。建議點擊下方退回修正或重新挑戰！`
                    : `很棒的探索！抵達出口但途中包含非目標字母（正確率 ${accuracy}%）。可點選「退回修正」回迷宮繼續修改！`}
                </p>
              </>
            )}
          </div>

          {/* 今日冒險獎勵橫幅（挑戰級完美通關已由 HonorSubmissionCard 顯示，避免重複） */}
          {dailyAdvResult?.ok && !(isChallenge && isPerfect) && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/15 to-emerald-500/15 border-2 border-amber-400 text-amber-800 dark:text-amber-200 text-xs font-black mb-4">
              {dailyAdvResult.isGuestDemo
                ? (isZh ? '🎉 今日冒險體驗完成！登入座號即可領取 +5 金幣！' : '🎉 Daily Adventure demo done! Sign in to earn +5 Coins!')
                : dailyAdvResult.alreadyCompleted
                  ? (isZh ? '✅ 今日冒險「字母巡航迷宮」已完成！' : '✅ Daily Adventure Maze already cleared!')
                  : (isZh
                      ? `🎉 今日冒險任務達成！獲得 +${dailyAdvResult.earnedCoins} 宇宙金幣${dailyAdvResult.allClearBonusGranted ? '（含全達成加碼 +10！）' : ''}`
                      : `🎉 Daily Adventure Cleared! +${dailyAdvResult.earnedCoins} Coins!`)}
            </div>
          )}

          {/* 挑戰級專屬：提報全校 Top 50 榮譽榜 (僅限 100% 完美路線) */}
          {isChallenge ? (
            isPerfect ? (
              <HonorSubmissionCard
                mode={isLowercase ? 'maze-lower' : 'maze-upper'}
                book={qualifyingBook || 'abc'}
                score={score}
                time={time}
                totalCount={totalCount || 26}
                rangeText={isLowercase ? '10x10 小寫字母迷宮' : '10x10 大寫字母迷宮'}
                reviewWords={[]}
              />
            ) : (
              <div className="p-3 rounded-2xl bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 mb-4">
                ⚠️ 本局路線正確率為 {accuracy}%，尚未達到 100% 完美通關標準，因此無法提交英雄榜。再接再厲！
              </div>
            )
          ) : (
            isPerfect ? (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-4 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>太棒了！所有字母順序完全正確。想登錄英雄榜歡迎前往「挑戰級」！</span>
              </div>
            ) : null
          )}

          {/* 按鈕群組 */}
          <div className="space-y-2 mt-4">
            {/* 若未完全正確，提供「退回修正」回到迷宮繼續倒退修改！ */}
            {!isPerfect && (
              <Button3D
                variant="amber"
                size="lg"
                onClick={handleResumeAndBacktrack}
                icon={Undo2}
                className="w-full text-base font-black shadow-lg shadow-amber-500/20"
              >
                ↩️ 退回修正（回到迷宮繼續修改）
              </Button3D>
            )}

            <Button3D
              variant={isPerfect ? 'amber' : 'blue'}
              size={isPerfect ? 'lg' : 'md'}
              onClick={() => handleLaunchGame(tier)}
              className="w-full"
            >
              再玩一次（全新地圖）
            </Button3D>

            <Button3D
              variant="slate"
              size="md"
              onClick={handleBackToMenu}
              className="w-full"
            >
              回迷宮整備室
            </Button3D>

            <Button3D
              variant="slate"
              size="md"
              onClick={handleBackToLobby}
              className="w-full"
            >
              {t.backToVocabLobby || '回單字學習館'}
            </Button3D>
          </div>
        </GlassCard>
      </div>
    );
  }

  return null;
};
