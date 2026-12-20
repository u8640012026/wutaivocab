import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Coins,
  Footprints,
  GraduationCap,
  Info,
  Languages,
  Lock,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Target,
  Volume2,
  Wind,
  X
} from 'lucide-react';
import { speakChinese, speakEnglish, stopSpeech } from '../../services/audio';
import { SRPG_ASSETS } from './srpgAssetManifest.js';
import { SRPG_UNIT_TEMPLATES } from './srpgRoster.js';

const PEDESTAL_POSITIONS = [
  { id: 'serpent', left: '18.8%', top: '43.5%', labelZh: '百步蛇座', labelEn: 'Serpent' },
  { id: 'sun', left: '34.4%', top: '41.2%', labelZh: '太陽座', labelEn: 'Sun' },
  { id: 'lily', left: '49.8%', top: '40.0%', labelZh: '百合座', labelEn: 'Lily' },
  { id: 'mountain', left: '65.2%', top: '41.2%', labelZh: '山稜座', labelEn: 'Mountain' },
  { id: 'river', left: '80.6%', top: '43.5%', labelZh: '河波座', labelEn: 'River' }
];

const PLAYABLE_HERO_ORDER = ['blade', 'singer', 'sambar'];
const AI_ALLY_POOL_ORDER = ['rabbit', 'frog'];

export const SrpgPrepCamp = ({
  stage,
  lineup,
  onChangeLineup,
  unlockedIds = [],
  manualLimit = 2,
  lifetimeStars = 0,
  onStartBattle,
  onStartTutorial,
  tutorialDone = true,
  onDismissTutorialPrompt,
  onBack,
  isEn,
  onToggleLang,
  isDark,
  onToggleTheme
}) => {
  const maxDeploy = stage?.maxDeploy || 5;
  const effectiveManualLimit = Math.max(1, Math.min(maxDeploy, Number(manualLimit) || 2));
  const stageAiAllyCount = useMemo(() => {
    const aiSpawns = (stage?.spawns || []).filter((s) => s.team === 'p1' && (s.isAiAlly || s.controller === 'ai'));
    return aiSpawns.length;
  }, [stage]);
  const [detailUnitId, setDetailUnitId] = useState(null);
  const [bouncingSlot, setBouncingSlot] = useState(null);
  const [prepGuideStep, setPrepGuideStep] = useState(0); // 0=off, 1=pick hero, 2=click start tutorial battle
  const [promptDismissed, setPromptDismissed] = useState(false);
  const longPressTimerRef = useRef(null);

  const unlockedSet = useMemo(() => {
    const set = new Set(unlockedIds);
    PLAYABLE_HERO_ORDER.forEach((id) => {
      if (SRPG_UNIT_TEMPLATES[id]?.defaultUnlocked) set.add(id);
    });
    return set;
  }, [unlockedIds]);

  const enemyPreviewList = useMemo(() => {
    if (!stage?.spawns) return [];
    return stage.spawns
      .filter((s) => s.team === 'p2')
      .map((s) => ({
        uid: s.uid,
        isBoss: Boolean(s.isBoss),
        tpl: SRPG_UNIT_TEMPLATES[s.templateId]
      }))
      .filter((item) => Boolean(item.tpl));
  }, [stage]);

  const handleToggleHero = (heroId) => {
    const tpl = SRPG_UNIT_TEMPLATES[heroId];
    if (!tpl || tpl.aiAllyOnly || !unlockedSet.has(heroId)) return;
    const existsIdx = lineup.indexOf(heroId);
    if (existsIdx !== -1) {
      onChangeLineup(lineup.filter((id) => id !== heroId));
      return;
    }
    if (lineup.length >= effectiveManualLimit) return;
    const nextIdx = lineup.length;
    onChangeLineup([...lineup, heroId]);
    setBouncingSlot(nextIdx);
    setTimeout(() => {
      setBouncingSlot((prev) => (prev === nextIdx ? null : prev));
    }, 450);
  };

  const handleRemoveSlot = (slotIdx) => {
    if (slotIdx >= effectiveManualLimit) return;
    const heroId = lineup[slotIdx];
    if (!heroId) return;
    onChangeLineup(lineup.filter((id) => id !== heroId));
  };

  const startLongPress = (heroId) => {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setDetailUnitId(heroId);
    }, 480);
  };

  const cancelLongPress = () => {
    clearTimeout(longPressTimerRef.current);
  };

  const detailTemplate = detailUnitId ? SRPG_UNIT_TEMPLATES[detailUnitId] : null;
  const isEliteChallenge = lineup.length > 0 && lineup.length <= 2;

  const prepGuideSpeechText = useMemo(() => {
    if (prepGuideStep === 1) {
      return isEn
        ? 'Tap hero cards on the woven mat below to place them on the stone pedestals.'
        : '點擊下方苧麻蓆上的英雄卡片，角色就會跳上石座，再點一次可以收回。';
    }
    if (prepGuideStep === 2) {
      return isEn
        ? 'Ready! Click Enter Training Camp to practice movement, healing, and backstabs.'
        : '選好隊伍了！點擊進入第零關訓練營，馬上練習走位、反擊、補血與背後擊！';
    }
    return '';
  }, [prepGuideStep, isEn]);

  useEffect(() => {
    if (!prepGuideSpeechText) return undefined;
    if (isEn) {
      speakEnglish(prepGuideSpeechText);
    } else {
      speakChinese(prepGuideSpeechText);
    }
    return () => stopSpeech();
  }, [prepGuideSpeechText, isEn]);

  return (
    <div
      className={`min-h-screen w-full flex flex-col justify-between relative overflow-x-hidden select-none ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-stone-900 text-stone-100'
      }`}
    >
      {/* ── Top Bar: Back + Stage + Enemy Preview + Controls ── */}
      <header className="relative z-30 flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3 bg-gradient-to-b from-slate-950/90 via-slate-950/65 to-transparent">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900/85 hover:bg-stone-800 border border-amber-400/35 text-xs font-black text-amber-100 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isEn ? 'Lobby' : '返回'}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[10px] sm:text-xs font-black shrink-0">
                {isEn ? 'Prep Camp' : '備戰營地'}
              </span>
              <h1 className="text-sm sm:text-lg font-black text-white truncate drop-shadow">
                {isEn ? stage.titleEn : stage.titleZh}
              </h1>
            </div>
            {/* Enemy Preview Strip */}
            <div className="flex items-center gap-1.5 mt-1 overflow-x-auto">
              <span className="text-[10px] sm:text-xs font-bold text-rose-300 shrink-0">
                {isEn ? 'Enemies:' : '敵軍預覽：'}
              </span>
              {enemyPreviewList.map(({ uid, isBoss, tpl }) => (
                <button
                  key={uid}
                  type="button"
                  onClick={() => setDetailUnitId(tpl.id)}
                  title={isEn ? tpl.nameEn : tpl.nameZh}
                  className={`relative flex items-center gap-1 pr-1.5 rounded-full border text-[10px] font-bold shrink-0 cursor-pointer transition ${
                    isBoss
                      ? 'bg-rose-950/80 border-rose-400/70 text-rose-200'
                      : 'bg-slate-900/80 border-white/20 text-slate-200 hover:border-rose-300/60'
                  }`}
                >
                  <img
                    src={tpl.portrait}
                    alt={tpl.nameEn}
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover"
                  />
                  <span className="hidden sm:inline">{isEn ? tpl.nameEn : tpl.nameZh}</span>
                  {isBoss && <span className="text-[9px] text-amber-300 font-black">BOSS</span>}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Top-Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-srpg-tutorial-btn="true"
            onClick={() => {
              setPrepGuideStep(1);
              setPromptDismissed(true);
            }}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition ${
              !tutorialDone && !promptDismissed && prepGuideStep === 0
                ? 'bg-emerald-500/90 hover:bg-emerald-400 border-emerald-300 text-slate-950 animate-pulse shadow-lg shadow-emerald-500/30'
                : 'bg-stone-900/85 hover:bg-stone-800 border-emerald-400/40 text-emerald-200'
            }`}
            title={isEn ? 'Interactive Tutorial (Stage 0)' : '新手互動教學（可反覆練習）'}
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">{isEn ? 'Tutorial' : '新手教學'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="p-2 rounded-xl bg-stone-900/85 hover:bg-stone-800 border border-white/15 text-stone-200 cursor-pointer"
            title={isEn ? 'Switch to Chinese' : '切換英文'}
          >
            <Languages className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-stone-900/85 hover:bg-stone-800 border border-white/15 text-amber-300 cursor-pointer"
            title={isEn ? 'Toggle Day/Night' : '切換日夜版'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ── First-time Welcome Prompt Banner (Floating, zero layout shift) ── */}
      {!tutorialDone && !promptDismissed && prepGuideStep === 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-14 sm:top-16 z-40 flex justify-center px-3">
          <div className="pointer-events-auto w-full max-w-2xl px-3 py-2 rounded-2xl bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-emerald-950/95 border border-emerald-400/70 shadow-2xl backdrop-blur-md flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GraduationCap className="w-5 h-5 text-emerald-300 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-emerald-100">
                {isEn
                  ? 'First time playing Tactics? Learn move, front/side counter, heal & backstab in 45s!'
                  : '第一次玩戰棋嗎？花 45 秒體驗選角、移動、正/側面反擊、補血與背後擊！'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={() => {
                  setPrepGuideStep(1);
                  setPromptDismissed(true);
                }}
                className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {isEn ? 'Start Tutorial' : '開始新手教學'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptDismissed(true);
                  onDismissTutorialPrompt?.();
                }}
                className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Skip' : '略過'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Prep Camp Interactive Guide Bar (Floating, Step 1: Hero Pool / Step 2: Launch Stage 0) ── */}
      {prepGuideStep > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-14 sm:top-16 z-40 flex justify-center px-3">
          <div className="pointer-events-auto w-full max-w-2xl px-3.5 py-2.5 rounded-2xl bg-slate-950/95 border-2 border-amber-400 shadow-2xl backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-stone-100 leading-snug">
                {prepGuideStep === 1 ? (
                  <>
                    <strong className="text-amber-300">
                      {isEn ? '[Step 1/2: Deploy Heroes] ' : '【教學 1/2：選角上石座】'}
                    </strong>
                    {isEn
                      ? 'Tap hero cards on the woven mat below to place them on the 5 stone pedestals (tap again to recall). You can also tap ℹ️ to inspect skills.'
                      : '點擊下方苧麻蓆上的英雄卡片，角色就會跳上石座（再點一次可下座回池）；點右上 ℹ️ 可查看技能與反擊規則。'}
                  </>
                ) : (
                  <>
                    <strong className="text-emerald-300">
                      {isEn ? '[Step 2/2: Enter Training Camp] ' : '【教學 2/2：進入神山訓練營】'}
                    </strong>
                    {isEn
                      ? 'Ready! Enter Stage 0 to practice turn order, move, front/side counter, healing & backstab!'
                      : '選好隊伍了！點擊「進入第 0 關訓練營」，實戰練習順序條、走位、正/側面反擊、補血與背後擊！'}
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-auto">
              {prepGuideSpeechText && (
                <button
                  type="button"
                  onClick={() => (isEn ? speakEnglish(prepGuideSpeechText) : speakChinese(prepGuideSpeechText))}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer"
                  title={isEn ? 'Replay Voice' : '重聽語音'}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
              {prepGuideStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setPrepGuideStep(2)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                >
                  {isEn ? 'Next →' : '下一步 →'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPrepGuideStep(0);
                    onStartTutorial?.();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black shadow-lg cursor-pointer"
                >
                  {isEn ? 'Enter Training Camp' : '進入第 0 關訓練營'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPrepGuideStep(0);
                  onDismissTutorialPrompt?.();
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                title={isEn ? 'Close Tutorial' : '關閉教學'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Desktop / iPad Landscape 16:9 Stage Container (Aligned to Background Zones) ── */}
      <div className="hidden sm:flex flex-1 items-center justify-center px-4 pb-3 min-h-0">
        <div className="relative w-full max-w-[1200px] aspect-video max-h-[calc(100vh-84px)] rounded-3xl overflow-hidden border-2 border-amber-400/40 shadow-2xl bg-stone-950">
          {/* Background Image (Watercolour Storybook Camp) */}
          <img
            src={SRPG_ASSETS.prepBackground}
            alt="Wutai Tactics Prep Camp"
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${
              isDark ? 'brightness-75 contrast-105 saturate-90' : 'brightness-100'
            }`}
          />
          {/* Nighttime atmospheric overlay */}
          {isDark && (
            <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/35 via-transparent to-amber-950/30 pointer-events-none" />
          )}

          {/* Deploy Counter Pill */}
          <div className="absolute top-3 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-amber-400/40 text-xs font-black text-amber-200">
            <Swords className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {isEn
                ? `Manual ${lineup.length}/${effectiveManualLimit} · ⭐ ${lifetimeStars} Books`
                : `手控席位 ${lineup.length}/${effectiveManualLimit} · 生涯 ${lifetimeStars} 本書`}
            </span>
          </div>

          {/* Elite Low-Squad Bonus Tip */}
          {isEliteChallenge && (
            <div className="absolute top-3 right-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/90 text-slate-950 text-xs font-black shadow-lg">
              <Coins className="w-3.5 h-3.5" />
              <span>
                {isEn ? 'Elite Challenge: +20% Bonus Coins!' : '高手少人挑戰：通關額外 +20% 金幣！'}
              </span>
            </div>
          )}

          {/* ── Upper Zone: 5 Stone Pedestal Slots ── */}
          {PEDESTAL_POSITIONS.slice(0, maxDeploy).map((pos, idx) => {
            const isManualSlot = idx < effectiveManualLimit;
            const aiSlotOffset = idx - Math.max(lineup.length, effectiveManualLimit);
            const isAiAllySlot = !isManualSlot && aiSlotOffset >= 0 && aiSlotOffset < stageAiAllyCount;
            const requiredBooks = Math.max(1, idx - 1);
            const heroId = isManualSlot ? lineup[idx] || null : null;
            const hero = heroId ? SRPG_UNIT_TEMPLATES[heroId] : null;
            const isBouncing = bouncingSlot === idx;
            const spriteUrl = hero?.sprites?.se?.url || hero?.sprites?.sw?.url || hero?.portrait;

            return (
              <div
                key={pos.id}
                style={{ left: pos.left, top: pos.top }}
                className="absolute -translate-x-1/2 z-20 flex flex-col items-center"
              >
                {hero ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(idx)}
                    title={isEn ? 'Click to recall' : '點擊下座回池'}
                    className={`group relative flex flex-col items-center cursor-pointer focus:outline-none ${
                      isBouncing ? 'animate-bounce' : ''
                    }`}
                  >
                    {/* Sprite standing on pedestal top */}
                    <div className="relative -mt-20 md:-mt-24 lg:-mt-28 w-16 h-20 md:w-20 md:h-24 lg:w-24 lg:h-28 flex items-end justify-center">
                      <div className="absolute bottom-0.5 w-12 h-3 rounded-full bg-black/50 blur-[2px]" />
                      <img
                        src={spriteUrl}
                        alt={hero.nameEn}
                        className="relative max-h-full max-w-full object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform"
                      />
                    </div>
                    {/* Name + Role Tag below pedestal top */}
                    <div className="mt-1 px-2 py-0.5 rounded-lg bg-slate-950/85 border border-amber-400/60 shadow-md text-center whitespace-nowrap group-hover:border-rose-400">
                      <div className="text-[11px] lg:text-xs font-black text-white leading-tight">
                        {isEn ? hero.nameEn : hero.nameZh}
                      </div>
                      <div className="text-[9px] lg:text-[10px] text-amber-300 font-bold leading-tight">
                        {isEn ? hero.roleEn : hero.roleZh}
                      </div>
                    </div>
                  </button>
                ) : isManualSlot ? (
                  <div className="flex flex-col items-center pointer-events-none">
                    <div className="-mt-14 md:-mt-16 w-12 h-14 md:w-14 md:h-16 rounded-2xl border-2 border-dashed border-amber-200/60 bg-slate-950/35 backdrop-blur-[1px] flex items-center justify-center animate-pulse">
                      <Plus className="w-5 h-5 text-amber-200/80" />
                    </div>
                    <div className="mt-1.5 px-2 py-0.5 rounded-md bg-slate-950/60 text-[10px] font-bold text-stone-300">
                      {isEn ? pos.labelEn : pos.labelZh}
                    </div>
                  </div>
                ) : isAiAllySlot ? (
                  <div className="flex flex-col items-center pointer-events-none">
                    <div className="-mt-14 md:-mt-16 w-12 h-14 md:w-14 md:h-16 rounded-2xl border-2 border-dashed border-emerald-400/70 bg-emerald-950/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-0.5">
                      <Sparkles className="w-4 h-4 text-emerald-300" />
                      <span className="text-[9px] font-black text-emerald-200">AI</span>
                    </div>
                    <div className="mt-1.5 px-2 py-0.5 rounded-md bg-emerald-950/85 border border-emerald-400/40 text-[10px] font-bold text-emerald-200 whitespace-nowrap">
                      {isEn ? 'Random AI Ally' : '隨機 AI 助陣'}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center pointer-events-none">
                    <div className="-mt-14 md:-mt-16 w-12 h-14 md:w-14 md:h-16 rounded-2xl border-2 border-slate-500/50 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center gap-0.5">
                      <Lock className="w-4 h-4 text-slate-300" />
                      <span className="text-[9px] font-black text-amber-300">⭐{requiredBooks}</span>
                    </div>
                    <div className="mt-1.5 px-2 py-0.5 rounded-md bg-slate-950/80 text-[10px] font-bold text-slate-300 whitespace-nowrap">
                      {isEn ? `${requiredBooks} Book${requiredBooks > 1 ? 's' : ''}` : `需 ${requiredBooks} 本書`}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* ── Lower Zone: Woven Mat Hero Pool + Read-Only Random AI Ally Pool ── */}
          <div className="absolute inset-x-[10%] bottom-[4%] z-20 flex flex-col items-center gap-1.5">
            <div className="w-full flex items-stretch justify-center gap-2.5 lg:gap-3.5 overflow-x-auto py-1 px-2">
              {PLAYABLE_HERO_ORDER.map((heroId) => {
                const hero = SRPG_UNIT_TEMPLATES[heroId];
                if (!hero) return null;
                const isUnlocked = unlockedSet.has(heroId);
                const isDeployed = lineup.includes(heroId);
                const isManualFull = !isDeployed && lineup.length >= effectiveManualLimit;

                return (
                  <div
                    key={heroId}
                    onMouseDown={() => startLongPress(heroId)}
                    onMouseUp={cancelLongPress}
                    onMouseLeave={cancelLongPress}
                    onTouchStart={() => startLongPress(heroId)}
                    onTouchEnd={cancelLongPress}
                    className={`relative w-32 md:w-36 lg:w-40 shrink-0 rounded-2xl p-2 transition-all border-2 backdrop-blur-md ${
                      !isUnlocked
                        ? 'bg-slate-900/75 border-slate-500/40 grayscale opacity-80'
                        : isDeployed
                        ? 'bg-amber-950/85 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.45)] -translate-y-1'
                        : isManualFull
                        ? 'bg-stone-900/70 border-white/15 opacity-70'
                        : 'bg-stone-900/85 border-amber-200/35 hover:border-amber-300 hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Info Detail Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailUnitId(heroId);
                      }}
                      title={isEn ? 'Hero Details' : '角色詳情'}
                      className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-slate-950/80 hover:bg-amber-500 hover:text-slate-950 border border-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>

                    {/* Main Select Click Area */}
                    <button
                      type="button"
                      disabled={!isUnlocked || isManualFull}
                      onClick={() => handleToggleHero(heroId)}
                      title={
                        isManualFull
                          ? (isEn ? 'Unlock more books to add manual slots' : '點亮更多書本即可解鎖手控席位')
                          : undefined
                      }
                      className={`w-full text-left flex flex-col gap-1.5 ${
                        isUnlocked && !isManualFull ? 'cursor-pointer' : 'cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-white/25 shrink-0 bg-slate-950">
                          <img
                            src={hero.portrait}
                            alt={hero.nameEn}
                            className="w-full h-full object-cover"
                          />
                          {!isUnlocked && (
                            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
                              <Lock className="w-4 h-4 text-amber-300" />
                            </div>
                          )}
                          {isDeployed && (
                            <div className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-md bg-amber-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 pr-5">
                          <div className="text-xs font-black text-white truncate">
                            {isEn ? hero.nameEn : hero.nameZh}
                          </div>
                          <div className="text-[10px] font-bold text-amber-300/90 truncate">
                            {isEn ? hero.roleEn : hero.roleZh}
                          </div>
                        </div>
                      </div>

                      {isUnlocked ? (
                        <div className="grid grid-cols-3 gap-1 pt-1 border-t border-white/10 text-[10px] font-bold text-stone-200">
                          <div className="flex items-center justify-center gap-0.5 bg-white/5 rounded py-0.5" title="SPD">
                            <Wind className="w-3 h-3 text-sky-300" />
                            <span>{hero.spd}</span>
                          </div>
                          <div className="flex items-center justify-center gap-0.5 bg-white/5 rounded py-0.5" title="MOV">
                            <Footprints className="w-3 h-3 text-emerald-300" />
                            <span>{hero.mov}</span>
                          </div>
                          <div className="flex items-center justify-center gap-0.5 bg-white/5 rounded py-0.5" title="RNG">
                            <Target className="w-3 h-3 text-rose-300" />
                            <span>{hero.rng}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 border-t border-white/10 text-[10px] font-bold text-amber-200 truncate">
                          🔒 {isEn ? hero.unlockHintEn : hero.unlockHintZh}
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}

              {/* Read-only Random AI Ally Pool */}
              <div className="shrink-0 rounded-2xl px-3 py-2 border-2 border-dashed border-emerald-400/50 bg-emerald-950/65 backdrop-blur-md flex flex-col justify-center gap-1.5">
                <div className="flex items-center gap-1 text-[10px] font-black text-emerald-200 whitespace-nowrap">
                  <Sparkles className="w-3 h-3 text-emerald-300" />
                  <span>{isEn ? 'Random AI Ally Pool' : '隨機 AI 助陣池（自動）'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {AI_ALLY_POOL_ORDER.map((aiId) => {
                    const ally = SRPG_UNIT_TEMPLATES[aiId];
                    if (!ally) return null;
                    return (
                      <button
                        key={aiId}
                        type="button"
                        onClick={() => setDetailUnitId(aiId)}
                        title={isEn ? `${ally.nameEn} (AI Auto-Controlled)` : `${ally.nameZh}（AI 自動助陣，不可手控）`}
                        className="flex items-center gap-1 pr-2 rounded-xl bg-slate-950/75 hover:bg-slate-900 border border-emerald-400/35 text-[10px] font-bold text-emerald-100 cursor-pointer"
                      >
                        <img
                          src={ally.portrait}
                          alt={ally.nameEn}
                          className="w-7 h-7 rounded-lg object-cover"
                        />
                        <span>{isEn ? ally.nameEn.split(' ')[1] || ally.nameEn : ally.nameZh.slice(-2)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* ── Bottom-Right Start Battle Button ── */}
          <div className="absolute bottom-4 right-4 z-30 flex flex-col items-end gap-1">
            {lineup.length === 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-400/50 text-[11px] font-bold text-rose-200">
                {isEn ? 'Select at least 1 hero' : '請至少選擇 1 位英雄'}
              </span>
            )}
            <button
              type="button"
              data-srpg-start="true"
              disabled={lineup.length === 0}
              onClick={onStartBattle}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-base shadow-xl shadow-amber-500/35 active:scale-95 transition flex items-center gap-2 cursor-pointer"
            >
              <Swords className="w-5 h-5" />
              <span>{isEn ? 'Start Battle' : '出發戰鬥'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Mobile Portrait Layout (< 640px): Clean Stacked Adaptive View ── */}
      <div className="flex sm:hidden flex-1 flex-col justify-between relative z-20 px-3 pb-3 gap-2.5">
        <img
          src={SRPG_ASSETS.prepBackground}
          alt="Wutai Tactics Prep Camp"
          className={`fixed inset-0 w-full h-full object-cover -z-10 opacity-35 ${
            isDark ? 'brightness-75' : 'brightness-95'
          }`}
        />

        {/* Upper Pedestal Strip (5 slots) */}
        <section className="rounded-2xl bg-stone-950/80 border border-amber-400/35 p-2.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-black text-amber-200 truncate">
              {isEn
                ? `Manual ${lineup.length}/${effectiveManualLimit} · ⭐${lifetimeStars}`
                : `手控 ${lineup.length}/${effectiveManualLimit} · 生涯 ${lifetimeStars} 本`}
            </span>
            {isEliteChallenge && (
              <span className="text-[10px] font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full shrink-0">
                {isEn ? 'Elite +20% Coins' : '高手 +20% 金幣'}
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {PEDESTAL_POSITIONS.slice(0, maxDeploy).map((pos, idx) => {
              const isManualSlot = idx < effectiveManualLimit;
              const aiSlotOffset = idx - Math.max(lineup.length, effectiveManualLimit);
              const isAiAllySlot = !isManualSlot && aiSlotOffset >= 0 && aiSlotOffset < stageAiAllyCount;
              const requiredBooks = Math.max(1, idx - 1);
              const heroId = isManualSlot ? lineup[idx] : null;
              const hero = heroId ? SRPG_UNIT_TEMPLATES[heroId] : null;
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => handleRemoveSlot(idx)}
                  disabled={!hero}
                  className={`h-16 rounded-xl border flex flex-col items-center justify-center p-1 transition ${
                    hero
                      ? 'bg-amber-500/15 border-amber-400 text-white cursor-pointer'
                      : isManualSlot
                      ? 'bg-white/5 border-dashed border-white/25 text-stone-400'
                      : isAiAllySlot
                      ? 'bg-emerald-950/60 border-dashed border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-950/70 border-slate-600/50 text-slate-400'
                  }`}
                >
                  {hero ? (
                    <>
                      <img
                        src={hero.portrait}
                        alt={hero.nameEn}
                        className="w-8 h-8 rounded-lg object-cover"
                      />
                      <span className="text-[9px] font-black truncate w-full text-center mt-0.5">
                        {isEn ? hero.nameEn.split(' ')[0] : hero.nameZh.slice(0, 3)}
                      </span>
                    </>
                  ) : isManualSlot ? (
                    <Plus className="w-4 h-4 opacity-60" />
                  ) : isAiAllySlot ? (
                    <>
                      <Sparkles className="w-4 h-4 text-emerald-300" />
                      <span className="text-[8px] font-black leading-tight mt-0.5">
                        {isEn ? 'AI Ally' : 'AI助陣'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[8px] font-black text-amber-300 leading-tight mt-0.5">
                        ⭐{requiredBooks}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Lower Woven Mat Hero Pool */}
        <section className="flex-1 rounded-2xl bg-stone-950/80 border border-amber-200/25 p-2.5 backdrop-blur-md overflow-y-auto space-y-2.5">
          <div>
            <div className="text-xs font-black text-stone-200 mb-2">
              {isEn ? 'Hero Pool (Tap to deploy)' : '手控英雄池（點擊上座／ℹ️ 看技能）'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PLAYABLE_HERO_ORDER.map((heroId) => {
                const hero = SRPG_UNIT_TEMPLATES[heroId];
                if (!hero) return null;
                const isUnlocked = unlockedSet.has(heroId);
                const isDeployed = lineup.includes(heroId);
                const isManualFull = !isDeployed && lineup.length >= effectiveManualLimit;

                return (
                  <div
                    key={heroId}
                    className={`relative rounded-xl p-2 border transition ${
                      !isUnlocked
                        ? 'bg-slate-900/75 border-slate-600/40 grayscale opacity-75'
                        : isDeployed
                        ? 'bg-amber-950/85 border-amber-400'
                        : isManualFull
                        ? 'bg-stone-900/70 border-white/10 opacity-70'
                        : 'bg-stone-900/85 border-white/15'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailUnitId(heroId)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/80 text-slate-200"
                    >
                      <Info className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={!isUnlocked || isManualFull}
                      onClick={() => handleToggleHero(heroId)}
                      className="w-full text-left flex items-center gap-2"
                    >
                      <img
                        src={hero.portrait}
                        alt={hero.nameEn}
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 pr-4">
                        <div className="text-xs font-black text-white truncate">
                          {isEn ? hero.nameEn : hero.nameZh}
                        </div>
                        <div className="text-[10px] text-amber-300 truncate">
                          {isUnlocked
                            ? `⚡${hero.spd} 👣${hero.mov} 🎯${hero.rng}`
                            : `🔒 ${isEn ? hero.unlockHintEn : hero.unlockHintZh}`}
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Read-only Random AI Ally Pool */}
          <div className="rounded-xl p-2 border border-dashed border-emerald-400/45 bg-emerald-950/45">
            <div className="flex items-center gap-1 text-[10px] font-black text-emerald-200 mb-1.5">
              <Sparkles className="w-3 h-3 text-emerald-300" />
              <span>{isEn ? 'Random AI Ally Pool (Auto)' : '隨機 AI 助陣池（自動操控，不可指名）'}</span>
            </div>
            <div className="flex items-center gap-2">
              {AI_ALLY_POOL_ORDER.map((aiId) => {
                const ally = SRPG_UNIT_TEMPLATES[aiId];
                if (!ally) return null;
                return (
                  <button
                    key={aiId}
                    type="button"
                    onClick={() => setDetailUnitId(aiId)}
                    className="flex items-center gap-1.5 pr-2.5 rounded-lg bg-slate-950/75 border border-emerald-400/35 text-[10px] font-bold text-emerald-100"
                  >
                    <img
                      src={ally.portrait}
                      alt={ally.nameEn}
                      className="w-7 h-7 rounded-lg object-cover"
                    />
                    <span>{isEn ? ally.nameEn : ally.nameZh}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom Start Button */}
        <button
          type="button"
          data-srpg-start="true"
          disabled={lineup.length === 0}
          onClick={onStartBattle}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 disabled:opacity-45 text-white font-black text-base shadow-lg flex items-center justify-center gap-2"
        >
          <Swords className="w-5 h-5" />
          <span>{isEn ? 'Start Battle' : '出發戰鬥'}</span>
        </button>
      </div>

      {/* ── Hero Detail & Facing/Counter Rules Modal ── */}
      {detailTemplate && (
        <div
          onClick={() => setDetailUnitId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-stone-900 border-2 border-amber-400/60 p-4 sm:p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={detailTemplate.portrait}
                  alt={detailTemplate.nameEn}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400/70"
                />
                <div>
                  <h3 className="text-lg font-black text-white">
                    {isEn ? detailTemplate.nameEn : detailTemplate.nameZh}
                  </h3>
                  <div className="text-xs font-bold text-amber-300">
                    {isEn ? detailTemplate.roleEn : detailTemplate.roleZh}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailUnitId(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <div className="text-stone-400 text-[10px]">HP / ATK</div>
                <div className="text-white">{detailTemplate.maxHp} / {detailTemplate.atk}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <div className="text-stone-400 text-[10px]">DEF / SPD</div>
                <div className="text-sky-300">{detailTemplate.def} / {detailTemplate.spd}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <div className="text-stone-400 text-[10px]">MOV / RNG</div>
                <div className="text-emerald-300">{detailTemplate.mov} / {detailTemplate.rng}</div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'Trait & Skill' : '特性與技能'}</span>
              </div>
              <p className="text-xs text-stone-200 leading-relaxed">
                {isEn ? detailTemplate.skillEn : detailTemplate.skillZh}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/70 border border-white/10 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-300">
                <Shield className="w-3.5 h-3.5" />
                <span>{isEn ? 'Facing & Counter Rules' : '朝向與反擊規則'}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
                <div className="p-1.5 rounded-lg bg-white/5 text-stone-200">
                  {isEn ? 'Front 100%' : '正面 100%'}
                </div>
                <div className="p-1.5 rounded-lg bg-amber-500/15 text-amber-200">
                  {isEn ? 'Side +20%' : '側面 +20%'}
                </div>
                <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-200">
                  {isEn ? 'Back +50% Safe' : '背擊 +50% 免反'}
                </div>
              </div>
              <p className="text-[11px] text-stone-400">
                {isEn
                  ? 'Ranged, magic, and backstab attacks cannot be countered.'
                  : '遠程攻擊、魔法與背擊皆不會觸發近戰反擊。'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
