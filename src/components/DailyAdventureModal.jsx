import React from 'react';
import { useI18n } from '../context/I18nContext';
import { useStudent } from '../context/StudentContext';
import {
  DAILY_ADVENTURE_TASK_COUNT,
  DAILY_ADVENTURE_REWARD_PER_TASK
} from '../utils/dailyAdventureHelper';
import { soundEngine } from '../services/audio';
import { X, Play, CheckCircle2, Sparkles } from 'lucide-react';

export const DailyAdventureModal = ({ isOpen, onClose, onLaunchTask }) => {
  const { lang, t } = useI18n();
  const isZh = lang === 'zh-TW';
  const { dailyAdventureTasks, dailyAdventureState } = useStudent();

  if (!isOpen) return null;

  const completedIds = dailyAdventureState?.completedIds || [];
  const completedCount = completedIds.length;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn"
      onClick={() => {
        soundEngine.click();
        onClose?.();
      }}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border-2 border-amber-400/80 dark:border-amber-600/70 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.click();
            onClose?.();
          }}
          title={t.dailyAdvCloseTip}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1.5 pr-7">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.dailyAdvTitle} ({completedCount}/{DAILY_ADVENTURE_TASK_COUNT})</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100">
            {t.dailyAdvModalHeadline}
          </h3>
          <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
            {t.dailyAdvModalDesc}
          </p>
        </div>

        <div className="space-y-2.5">
          {dailyAdventureTasks.map((task) => {
            const isDone = completedIds.includes(task.id);
            const scopeLabel = isZh ? task.autoScope?.scopeLabelZh : task.autoScope?.scopeLabelEn;
            return (
              <div
                key={task.id}
                className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 transition-all ${
                  isDone
                    ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-400/60 dark:border-emerald-700/60'
                    : 'bg-amber-50/70 dark:bg-slate-800/80 border-amber-300/80 dark:border-amber-700/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-700 flex items-center justify-center text-xl shrink-0 shadow-xs">
                    {task.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                        {isZh ? task.titleZh : task.titleEn}
                      </p>
                    </div>
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 truncate">
                      {isZh ? task.shortZh : task.shortEn}
                      {scopeLabel ? ` · ${scopeLabel}` : ''}
                    </p>
                  </div>
                </div>

                {isDone ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-black shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    {t.dailyAdvDoneBadge}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.click();
                      onClose?.();
                      onLaunchTask?.(task);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-black shadow-sm shrink-0 cursor-pointer active:scale-95 transition-all"
                  >
                    <span>+{DAILY_ADVENTURE_REWARD_PER_TASK}🪙</span>
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              onClose?.();
            }}
            className="px-4 py-2 rounded-xl text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t.dailyAdvLaterBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DailyAdventureModal;
