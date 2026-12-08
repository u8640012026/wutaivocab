import React, { useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext';
import { useStudent } from '../context/StudentContext';
import {
  DAILY_ADVENTURE_TASK_COUNT,
  DAILY_ADVENTURE_REWARD_PER_TASK,
  DAILY_ADVENTURE_CELEBRATION_HIDE_MS
} from '../utils/dailyAdventureHelper';
import { soundEngine } from '../services/audio';
import { Sparkles, CheckCircle2, Play, Coins, X, Compass } from 'lucide-react';

export const DailyAdventureBanner = ({ onLaunchTask }) => {
  const { lang, t } = useI18n();
  const isZh = lang === 'zh-TW';
  const {
    dailyAdventureTasks,
    dailyAdventureState,
    dismissDailyAdventureBanner
  } = useStudent();

  const [nowMs, setNowMs] = useState(() => Date.now());

  const completedIds = dailyAdventureState?.completedIds || [];
  const completedCount = completedIds.length;
  const isAllClear = completedCount >= DAILY_ADVENTURE_TASK_COUNT;
  const completedAt = dailyAdventureState?.completedAt;
  const dismissedBanner = Boolean(dailyAdventureState?.dismissedBanner);

  // 全完成 5 分鐘後自動收掉慶祝條，徹底回歸一般畫面
  useEffect(() => {
    if (!isAllClear || !completedAt || dismissedBanner) return;
    const elapsed = Date.now() - completedAt;
    const remaining = DAILY_ADVENTURE_CELEBRATION_HIDE_MS - elapsed;
    if (remaining <= 0) {
      setNowMs(Date.now());
      return;
    }
    const timer = setTimeout(() => {
      setNowMs(Date.now());
    }, remaining + 100);
    return () => clearTimeout(timer);
  }, [isAllClear, completedAt, dismissedBanner]);

  const isCelebrationExpired = Boolean(
    isAllClear &&
    completedAt &&
    (nowMs - completedAt >= DAILY_ADVENTURE_CELEBRATION_HIDE_MS)
  );

  if (isAllClear && (dismissedBanner || isCelebrationExpired)) {
    return null;
  }

  // 全達成慶祝條
  if (isAllClear) {
    return (
      <div className="mb-3 rounded-2xl border-2 border-emerald-400/80 dark:border-emerald-600/70 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-amber-500/15 dark:from-emerald-950/60 dark:via-slate-900/70 dark:to-amber-950/40 px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-2 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200 truncate">
              {t.dailyAdvAllClearTitle}
            </p>
            <p className="hidden sm:block text-[11px] font-bold text-emerald-700/80 dark:text-emerald-300/80 truncate">
              {t.dailyAdvAllClearSub}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.click();
            dismissDailyAdventureBanner();
          }}
          title={t.dailyAdvCloseTip}
          className="p-1.5 rounded-xl text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label={t.dailyAdvTitle}
      className="mb-3 sm:mb-4 rounded-2xl border-2 border-amber-400/70 dark:border-amber-600/60 bg-white/80 dark:bg-slate-900/75 backdrop-blur-md p-2.5 sm:p-3.5 shadow-md"
    >
      {/* 標題列 */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-sm shrink-0">
            <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </span>
          <h2 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 truncate">
            {t.dailyAdvTitle}
          </h2>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300/70 dark:border-amber-700/60 shrink-0">
            {completedCount}/{DAILY_ADVENTURE_TASK_COUNT}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black bg-gradient-to-r from-amber-500/15 to-orange-500/15 dark:from-amber-500/20 dark:to-orange-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/50 dark:border-amber-600/50 shrink-0">
          <Coins className="w-3 h-3 text-amber-500" />
          <span className="truncate">{t.dailyAdvBonusBadge}</span>
        </span>
      </div>

      {/* 手機極簡 3 格並排 (< 640px) */}
      <div className="grid grid-cols-3 gap-1.5 sm:hidden">
        {dailyAdventureTasks.map((task, idx) => {
          const isDone = completedIds.includes(task.id);
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => {
                soundEngine.click();
                if (!isDone) onLaunchTask?.(task);
              }}
              disabled={isDone}
              className={`rounded-xl p-2 border text-left transition-all flex flex-col justify-between gap-1 ${
                isDone
                  ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-400/60 dark:border-emerald-700/60 opacity-85'
                  : 'bg-gradient-to-b from-amber-50/90 to-white dark:from-slate-800/90 dark:to-slate-900/90 border-amber-300/80 dark:border-amber-700/60 active:scale-95 cursor-pointer shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-base leading-none">{task.icon}</span>
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <span className="text-[10px] font-black text-amber-600 dark:text-amber-400">
                    +{DAILY_ADVENTURE_REWARD_PER_TASK}🪙
                  </span>
                )}
              </div>
              <div className="text-[11px] font-black text-slate-800 dark:text-slate-100 truncate">
                {t.dailyAdvMobileSlot} {idx + 1}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                {isZh ? task.titleZh : task.titleEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* 桌機與平板 3 欄緊湊卡片 (>= 640px) */}
      <div className="hidden sm:grid sm:grid-cols-3 gap-2.5">
        {dailyAdventureTasks.map((task) => {
          const isDone = completedIds.includes(task.id);
          const scopeLabel = isZh ? task.autoScope?.scopeLabelZh : task.autoScope?.scopeLabelEn;
          return (
            <div
              key={task.id}
              onClick={() => {
                if (isDone) return;
                soundEngine.click();
                onLaunchTask?.(task);
              }}
              className={`rounded-xl px-3 py-2.5 border transition-all flex items-center justify-between gap-2 ${
                isDone
                  ? 'bg-emerald-500/10 dark:bg-emerald-950/35 border-emerald-400/60 dark:border-emerald-700/60'
                  : 'bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60 dark:from-slate-800/85 dark:via-slate-850/90 dark:to-slate-900/90 border-amber-300/80 dark:border-amber-700/60 hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md cursor-pointer group'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-slate-700 flex items-center justify-center text-lg shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                  {task.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-[13px] font-black text-slate-800 dark:text-slate-100 truncate">
                      {isZh ? task.titleZh : task.titleEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                    <span>{isZh ? task.shortZh : task.shortEn}</span>
                    {scopeLabel && (
                      <span className="px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700/70 text-[10px] text-slate-700 dark:text-slate-300 shrink-0">
                        {scopeLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isDone ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-black shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.dailyAdvDoneBadge}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.click();
                    onLaunchTask?.(task);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-[11px] font-black shadow-sm shrink-0 cursor-pointer active:scale-95 transition-all"
                >
                  <span>+{DAILY_ADVENTURE_REWARD_PER_TASK}🪙</span>
                  <Play className="w-3 h-3 fill-current" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default DailyAdventureBanner;
