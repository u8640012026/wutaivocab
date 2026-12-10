import React, { useState } from 'react';
import { useI18n } from '../context/I18nContext';
import { useStudent } from '../context/StudentContext';
import {
  DAILY_ADVENTURE_TASK_COUNT,
  DAILY_ADVENTURE_REWARD_PER_TASK
} from '../utils/dailyAdventureHelper';
import { soundEngine } from '../services/audio';
import { Compass, X, Play, CheckCircle2 } from 'lucide-react';

const ALLOWED_PILL_VIEWS = new Set([
  'lobby',
  'langlab',
  'phonics',
  'teaching',
  'textbook',
  'town',
  'leaderboard'
]);

export const DailyAdventureFloatingPill = ({ currentView, onLaunchTask }) => {
  const { lang, t } = useI18n();
  const isZh = lang === 'zh-TW';
  const { dailyAdventureTasks, dailyAdventureState, isLoggedIn } = useStudent();

  const [isExpanded, setIsExpanded] = useState(false);
  const [isTemporarilyHidden, setIsTemporarilyHidden] = useState(false);

  const completedIds = dailyAdventureState?.completedIds || [];
  const completedCount = completedIds.length;
  const isAllClear = completedCount >= DAILY_ADVENTURE_TASK_COUNT;

  // 完成後呼吸懸浮膠囊徹底消失，本日不再出現；首頁已有大橫幅、3D/測驗/遊戲中不顯示
  if (!isLoggedIn || isAllClear || isTemporarilyHidden || !ALLOWED_PILL_VIEWS.has(currentView)) {
    return null;
  }

  return (
    <div className="fixed top-[68px] right-3 sm:top-[74px] sm:right-4 z-[70] flex flex-col items-end gap-2 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 p-1 shadow-lg shadow-amber-500/30 border border-amber-300/80 animate-pulse">
        <button
          type="button"
          onClick={() => {
            soundEngine.click();
            setIsExpanded((v) => !v);
          }}
          className="flex items-center gap-1.5 pl-2.5 pr-2 py-1 text-white text-xs font-black cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.dailyAdvPillLabel}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-white/25 text-[11px] font-mono">
            {completedCount}/{DAILY_ADVENTURE_TASK_COUNT}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.click();
            setIsTemporarilyHidden(true);
          }}
          className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
          title={t.dailyAdvCloseTip}
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {isExpanded && (
        <div className="pointer-events-auto w-72 sm:w-80 rounded-2xl border-2 border-amber-400/80 dark:border-amber-600/70 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl p-3 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              {t.dailyAdvTitle} ({completedCount}/{DAILY_ADVENTURE_TASK_COUNT})
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setIsExpanded(false);
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              title={t.dailyAdvCloseTip}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            {dailyAdventureTasks.map((task) => {
              const isDone = completedIds.includes(task.id);
              return (
                <div
                  key={task.id}
                  className={`rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2 ${
                    isDone
                      ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-400/60 dark:border-emerald-700/60'
                      : 'bg-amber-50/70 dark:bg-slate-800/80 border-amber-300/70 dark:border-amber-700/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{task.icon}</span>
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                      {isZh ? task.titleZh : task.titleEn}
                    </span>
                  </div>
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        setIsExpanded(false);
                        onLaunchTask?.(task);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-[11px] font-black shrink-0 cursor-pointer active:scale-95"
                    >
                      <span>+{DAILY_ADVENTURE_REWARD_PER_TASK}🪙</span>
                      <Play className="w-2.5 h-2.5 fill-current" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default DailyAdventureFloatingPill;
