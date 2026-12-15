import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ArrowLeft, Volume2, VolumeX, Sun, Moon, RotateCcw, Flame, Swords, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { soundEngine, speakEnglish } from '../../services/audio';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import { createRng } from './core/rng';
import { createMatchState, applyBonusToSide, spawnVolley, stepMatch } from './core/state';
import { rollSlotBonus } from './core/bonusPool';
import { createAiController, stepAiController } from './core/ai';
import { createCastleQuestionGenerator, resolveCastleScope } from './castleQuestionEngine';
import { castleAudio } from './castleAudioEngine';
import { CastleCanvas } from './components/CastleCanvas';
import { SlotMachineModal } from './components/SlotMachineModal';
import { QuizPanel } from './components/QuizPanel';

export const CastleWarGame = ({
  words = [],
  settings = {},
  qualifyingBook = null,
  practiceOnly = false,
  onBack,
}) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { isDark, toggleTheme } = useTheme();
  const { currentStudent } = useStudent();

  const [gameState, setGameState] = useState('ready'); // 'ready' | 'playing' | 'ended'
  const [phase, setPhase] = useState('quiz'); // 'quiz' | 'slot' | 'aim' | 'cooldown'
  const [muted, setMuted] = useState(false);
  const [aimAngle, setAimAngle] = useState(20);
  const [question, setQuestion] = useState(null);
  const [slotInfo, setSlotInfo] = useState({ open: false, tier: 'normal', bonus: null });
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [wrongFeedback, setWrongFeedback] = useState('');
  const [hudSnapshot, setHudSnapshot] = useState({
    redHp: 60,
    redMaxHp: 60,
    blueHp: 60,
    blueMaxHp: 60,
    redArchers: 10,
    blueArchers: 10,
    streak: 0,
    elapsed: 0,
    overtime: false,
    weather: 'none',
    winner: null,
    redCorrect: 0,
    redWrong: 0,
  });
  const [reviewWords, setReviewWords] = useState([]);

  const stateRef = useRef(null);
  const rngRef = useRef(null);
  const aiRef = useRef(null);
  const qGenRef = useRef(null);
  const reviewMapRef = useRef(new Map());

  const scope = useMemo(
    () => resolveCastleScope({ settings, qualifyingBook, grade: currentStudent?.grade }),
    [settings, qualifyingBook, currentStudent?.grade]
  );

  const [customNickname, setCustomNickname] = useState(() => {
    const sid = String(currentStudent?.student_id || '');
    if (!sid || sid === '999999') return '雲豹小勇士';
    const raw = String(currentStudent?.nickname || '').trim();
    return raw ? raw.slice(0, 6) : '雲豹小勇士';
  });

  const playerNickname = useMemo(() => {
    const trimmed = String(customNickname || '').trim();
    if (trimmed) return trimmed.slice(0, 6);
    return isZh ? '雲豹小勇士' : 'CloudScout';
  }, [customNickname, isZh]);

  const initMatch = useCallback(() => {
    const seed = Date.now();
    const rng = createRng(seed);
    rngRef.current = rng;
    const match = createMatchState({
      seed,
      redName: playerNickname,
      blueName: isZh ? '山豬將軍' : 'Gen. Boar',
      isNight: isDark,
    });
    stateRef.current = match;
    aiRef.current = createAiController(rng);
    qGenRef.current = createCastleQuestionGenerator({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      rng,
    });
    reviewMapRef.current = new Map();
    setReviewWords([]);
    setAimAngle(match.aimAngle);
    setSlotInfo({ open: false, tier: 'normal', bonus: null });
    setWrongFeedback('');
    setCooldownLeft(0);
    setPhase('quiz');
    const firstQ = qGenRef.current.nextQuestion();
    setQuestion(firstQ);
    setHudSnapshot({
      redHp: match.red.hp,
      redMaxHp: match.red.maxHp,
      blueHp: match.blue.hp,
      blueMaxHp: match.blue.maxHp,
      redArchers: match.red.archers.filter((a) => a.alive).length,
      blueArchers: match.blue.archers.filter((a) => a.alive).length,
      streak: 0,
      elapsed: 0,
      overtime: false,
      weather: 'none',
      winner: null,
      redCorrect: 0,
      redWrong: 0,
    });
  }, [playerNickname, isZh, isDark, words, settings, qualifyingBook, currentStudent?.grade]);

  useEffect(() => {
    initMatch();
    return () => {
      castleAudio.stopBgm();
    };
  }, [initMatch]);

  // Sync night mode to match & BGM volume
  useEffect(() => {
    if (stateRef.current) {
      stateRef.current.isNight = isDark;
    }
    castleAudio.setNightVolume(isDark);
  }, [isDark]);

  // Main simulation loop while playing
  useEffect(() => {
    if (gameState !== 'playing') return undefined;
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;
      const rng = rngRef.current;
      if (st && rng) {
        stepAiController(aiRef.current, st, rng);
        const events = stepMatch(st, dt, rng);

        for (const ev of events) {
          if (ev === 'stoneHit') castleAudio.sfx('hit');
          else if (ev === 'coverHit') castleAudio.sfx('cover');
          else if (ev === 'explosion') castleAudio.sfx('boom');
          else if (ev === 'shieldBlock') castleAudio.sfx('shield');
          else if (ev === 'archerDown') castleAudio.sfx('hit');
          else if (ev === 'splash') castleAudio.sfx('splash');
          else if (ev === 'crowCaw') castleAudio.sfx('caw');
          else if (ev === 'crowSquawk') castleAudio.sfx('squawk');
          else if (ev === 'featherBoom') castleAudio.sfx('featherBoom');
          else if (ev === 'rainStart') castleAudio.startRainSound();
          else if (ev === 'rainStop') castleAudio.stopRainSound();
          else if (ev === 'victory') {
            castleAudio.stopRainSound();
            castleAudio.sfx('horn');
            castleAudio.sfx('cheer');
            castleAudio.sfx('firework');
            confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
          } else if (ev === 'defeat') {
            castleAudio.stopRainSound();
            castleAudio.sfx('encourage');
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.1 || st.winner) {
          hudTimer = 0;
          setHudSnapshot({
            redHp: st.red.hp,
            redMaxHp: st.red.maxHp,
            blueHp: st.blue.hp,
            blueMaxHp: st.blue.maxHp,
            redArchers: st.red.archers.filter((a) => a.alive).length,
            blueArchers: st.blue.archers.filter((a) => a.alive).length,
            streak: st.red.streak,
            elapsed: st.elapsedSec,
            overtime: st.overtime,
            weather: st.eventDirector.weather,
            winner: st.winner,
            redCorrect: st.stats.redCorrect,
            redWrong: st.stats.redWrong,
          });
        }

        if (st.winner) {
          setReviewWords(Array.from(reviewMapRef.current.values()));
          setTimeout(() => {
            setGameState('ended');
          }, 2200);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameState]);

  // Cooldown countdown
  useEffect(() => {
    if (phase !== 'cooldown') return undefined;
    const id = setInterval(() => {
      setCooldownLeft((prev) => {
        if (prev <= 0.2) {
          clearInterval(id);
          setWrongFeedback('');
          setPhase('quiz');
          if (qGenRef.current) setQuestion(qGenRef.current.nextQuestion());
          return 0;
        }
        return prev - 0.2;
      });
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  const handleStart = () => {
    soundEngine.click();
    castleAudio.startBgm(isDark);
    setGameState('playing');
    if (question?.ttsText) {
      speakEnglish(question.ttsText);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    castleAudio.setMuted(next, isDark);
  };

  const handleAnswer = (opt) => {
    const st = stateRef.current;
    const rng = rngRef.current;
    if (!st || !rng || phase !== 'quiz' || st.winner) return;

    if (opt.isCorrect) {
      soundEngine.correct();
      castleAudio.sfx('right');
      st.red.streak += 1;
      st.stats.redCorrect += 1;

      const aliveArchers = st.red.archers.filter((a) => a.alive).length;
      const { tier, bonus } = rollSlotBonus(rng, {
        streak: st.red.streak,
        aliveArchers,
        castleHpRatio: st.red.hp / st.red.maxHp,
        mountainIntact: Boolean(st.mountain?.active),
        isNight: st.isNight,
      });

      applyBonusToSide(st.red, bonus.id, st.elapsedSec, rng);
      setSlotInfo({ open: true, tier, bonus });
      setPhase('slot');
    } else {
      soundEngine.wrong();
      castleAudio.sfx('wrong');
      st.red.streak = 0;
      st.stats.redWrong += 1;
      if (question?.vocabWord) {
        reviewMapRef.current.set(question.vocabWord.en, question.vocabWord);
      }
      if (question?.ttsText) {
        speakEnglish(question.ttsText);
      }
      setWrongFeedback(question?.correctAnswerLabel || '');
      setCooldownLeft(2.6);
      setPhase('cooldown');
    }
  };

  const handleSlotDone = useCallback(() => {
    setSlotInfo({ open: false, tier: 'normal', bonus: null });
    const st = stateRef.current;
    if (!st) return;
    const alive = st.red.archers.filter((a) => a.alive).length;
    if (alive > 0) {
      castleAudio.sfx('draw');
      setPhase('aim');
    } else {
      // No archers alive yet — skip aim and continue answering to revive/shield!
      setPhase('quiz');
      if (qGenRef.current) setQuestion(qGenRef.current.nextQuestion());
    }
  }, []);

  const handleFire = () => {
    const st = stateRef.current;
    const rng = rngRef.current;
    if (!st || !rng || phase !== 'aim') return;
    castleAudio.sfx('fire');
    st.aimAngle = aimAngle;
    spawnVolley(st, 'red', aimAngle, rng);
    setPhase('quiz');
    if (qGenRef.current) {
      const nextQ = qGenRef.current.nextQuestion();
      setQuestion(nextQ);
    }
  };

  const handlePlayAgain = () => {
    soundEngine.click();
    initMatch();
    setGameState('playing');
    castleAudio.startBgm(isDark);
  };

  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : qualifyingBook || (settings?.selectedBook && settings.selectedBook !== 'all' ? settings.selectedBook : null);
  const honorMode = scope.isAlphabetMode ? 'castle-abc' : 'castle-vocab';
  const totalAnswered = hudSnapshot.redCorrect + hudSnapshot.redWrong;
  const accuracyPct = totalAnswered > 0 ? Math.round((hudSnapshot.redCorrect / totalAnswered) * 100) : 0;
  const score = hudSnapshot.redCorrect * 100 + (hudSnapshot.winner === 'red' ? 500 : 0);

  const gradeBandLabel =
    scope.gradeBand === 'lower'
      ? (isZh ? '低年級：選單字' : 'Lower: Word Choice')
      : scope.gradeBand === 'middle'
      ? (isZh ? '中年級：選單字 + 辨拼錯字' : 'Middle: Choice + Spelling')
      : (isZh ? '高年級：選單字 + 辨錯字 + 句子填空' : 'Upper: Choice + Spelling + Cloze');

  return (
    <div className="relative flex flex-col h-[100dvh] w-full overflow-hidden bg-slate-100 dark:bg-slate-950 select-none">
      {/* Top Compact HUD */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-slate-900/95 text-white border-b border-slate-700 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              castleAudio.stopBgm();
              onBack?.();
            }}
            className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isZh ? '返回' : 'Back'}</span>
          </button>

          {/* Red Castle HP */}
          <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/40 rounded-lg px-2 py-1">
            <span className="text-xs font-bold text-rose-300 truncate max-w-[68px]">{playerNickname}</span>
            <div className="w-14 sm:w-24 h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${Math.max(0, Math.round((hudSnapshot.redHp / Math.max(1, hudSnapshot.redMaxHp)) * 100))}%` }}
              />
            </div>
            <span className="text-[11px] font-bold text-amber-300">🏹{hudSnapshot.redArchers}</span>
          </div>
        </div>

        {/* Center Timer & Overtime */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={`rounded-lg px-2.5 py-1 text-xs font-black tracking-wider ${
            hudSnapshot.overtime ? 'bg-rose-600 animate-pulse' : 'bg-slate-800 text-amber-300'
          }`}>
            {hudSnapshot.overtime ? '⚡ OT ' : '⏱ '}
            {Math.floor(hudSnapshot.elapsed)}s
          </div>
          {hudSnapshot.streak >= 2 && (
            <div className="hidden sm:flex items-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/50 px-2 py-1 text-xs font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              {hudSnapshot.streak}
            </div>
          )}
        </div>

        {/* Right Blue HP & Controls */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 bg-blue-950/80 border border-blue-500/40 rounded-lg px-2 py-1">
            <span className="text-[11px] font-bold text-sky-300">🏹{hudSnapshot.blueArchers}</span>
            <div className="w-14 sm:w-24 h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all"
                style={{ width: `${Math.max(0, Math.round((hudSnapshot.blueHp / Math.max(1, hudSnapshot.blueMaxHp)) * 100))}%` }}
              />
            </div>
            <span className="text-xs font-bold text-sky-300 hidden sm:inline">
              {isZh ? '山豬將軍' : 'Gen. Boar'}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300"
            aria-label="Toggle Day/Night"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            aria-label="Toggle Mute"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Upper Battlefield Canvas */}
      <div className="relative flex-1 min-h-0 w-full">
        <CastleCanvas
          stateRef={stateRef}
          phase={phase}
          aimAngle={aimAngle}
          onChangeAim={setAimAngle}
          isNight={isDark}
          isZh={isZh}
        />

        {hudSnapshot.weather !== 'none' && (
          <div className="absolute top-2 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-bold text-white backdrop-blur-xs pointer-events-none">
            {hudSnapshot.weather === 'rain'
              ? (isZh ? '🌧️ 陣雨（火／炸彈箭熄火）' : '🌧️ Rain (Fire extinguished)')
              : (isZh ? '🌫️ 山嵐濃霧（瞄準干擾）' : '🌫️ Dense Fog (Aim obscured)')}
          </div>
        )}
      </div>

      {/* Lower Quiz / Aiming Panel */}
      <div className="shrink-0 h-[44%] min-h-[220px] max-h-[340px] w-full">
        <QuizPanel
          phase={phase}
          question={question}
          aimAngle={aimAngle}
          cooldownLeft={cooldownLeft}
          wrongFeedback={wrongFeedback}
          isZh={isZh}
          onSpeak={(txt) => txt && speakEnglish(txt)}
          onAnswer={handleAnswer}
          onChangeAim={setAimAngle}
          onFire={handleFire}
        />
      </div>

      {/* Slot Machine Popup */}
      <SlotMachineModal
        open={slotInfo.open}
        tier={slotInfo.tier}
        bonus={slotInfo.bonus}
        isZh={isZh}
        onDone={handleSlotDone}
      />

      {/* Ready / Start Overlay */}
      {gameState === 'ready' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-white dark:bg-slate-900 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-lg">
              <Swords className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
              {isZh ? '霧臺城堡戰爭' : 'Wutai Castle War'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {isZh
                ? '答題拉霸強化軍團，張弓調整仰角轟垮山豬將軍的城堡！'
                : 'Answer to spin tactical bonuses, draw your bow, and crush General Boar!'}
            </p>

            <div className="mt-4 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-3 text-left text-xs space-y-2 text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{gradeBandLabel}</span>
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-200">
                  {isZh ? '守護者暱稱（最多 6 字，請勿填真實姓名）' : 'Nickname (max 6 chars, no real name)'}
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={customNickname}
                  onChange={(e) => setCustomNickname(e.target.value)}
                  placeholder={isZh ? '雲豹小勇士' : 'CloudScout'}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                🎵 BGM: emmraan《Medieval Adventure》(Pixabay Content License)
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={onBack}
                className="flex-1 rounded-2xl border border-slate-300 dark:border-slate-700 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isZh ? '返回' : 'Back'}
              </button>
              <button
                type="button"
                data-castle-start="true"
                onClick={handleStart}
                className="flex-[2] rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 py-3 text-base font-black text-white shadow-lg hover:brightness-110 active:scale-95 transition"
              >
                {isZh ? '開始守城！' : 'Start Battle!'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End / Victory / Defeat Modal */}
      {gameState === 'ended' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl my-auto">
            <div className="text-center">
              <div className={`text-3xl font-black ${
                hudSnapshot.winner === 'red' ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
              }`}>
                {hudSnapshot.winner === 'red'
                  ? (isZh ? '🎉 You Win!! 守城大捷！' : '🎉 You Win!! Victory!')
                  : (isZh ? '💪 再接再厲！下次一定贏！' : '💪 Nice Try! Play Again!')}
              </div>
              <div className="mt-2 flex justify-center gap-4 text-sm font-bold text-slate-600 dark:text-slate-300">
                <span>{isZh ? `答對 ${hudSnapshot.redCorrect} 題` : `Correct: ${hudSnapshot.redCorrect}`}</span>
                <span>•</span>
                <span>{isZh ? `正確率 ${accuracyPct}%` : `Accuracy: ${accuracyPct}%`}</span>
                <span>•</span>
                <span>{isZh ? `用時 ${Math.round(hudSnapshot.elapsed)} 秒` : `${Math.round(hudSnapshot.elapsed)}s`}</span>
              </div>
            </div>

            {reviewWords.length > 0 && (
              <div className="mt-4 rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-3">
                <div className="text-xs font-bold text-rose-700 dark:text-rose-300 mb-2">
                  {isZh ? '📖 本局錯題複習（點擊發音）' : '📖 Wrong Words Review (Tap to listen)'}
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {reviewWords.map((w, idx) => (
                    <button
                      key={`${w.en}-${idx}`}
                      type="button"
                      onClick={() => speakEnglish(w.en)}
                      className="w-full flex items-center justify-between rounded-lg bg-white dark:bg-slate-800 px-3 py-1.5 text-left text-xs hover:bg-amber-50 dark:hover:bg-slate-700"
                    >
                      <span className="font-bold text-slate-900 dark:text-white">{w.en}</span>
                      <span className="text-slate-500 dark:text-slate-300">{w.zh}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <HonorSubmissionCard
                mode={honorMode}
                book={honorBook}
                score={score}
                correctCount={hudSnapshot.redCorrect}
                totalCount={Math.max(1, totalAnswered)}
                time={Math.round(hudSnapshot.elapsed)}
                practiceOnly={practiceOnly || !honorBook}
                reviewWords={reviewWords}
              />
            </div>

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  castleAudio.stopBgm();
                  onBack?.();
                }}
                className="flex-1 rounded-2xl border border-slate-300 dark:border-slate-700 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isZh ? '回大廳' : 'Lobby'}
              </button>
              <button
                type="button"
                onClick={handlePlayAgain}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 py-2.5 text-sm font-black text-white shadow-md hover:brightness-110"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isZh ? '再戰一局' : 'Play Again'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
