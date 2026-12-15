import React from 'react';
import { Volume2, Crosshair, Minus, Plus, Clock } from 'lucide-react';
import { clampAngle } from '../core/physics';

export const QuizPanel = ({
  phase,
  question,
  aimAngle,
  cooldownLeft,
  wrongFeedback,
  isZh,
  onSpeak,
  onAnswer,
  onChangeAim,
  onFire,
}) => {
  if (phase === 'aim') {
    return (
      <div
        data-castle-aim-panel="true"
        className="w-full h-full flex flex-col items-center justify-center gap-3 px-4 py-3 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-700"
      >
        <div className="text-sm sm:text-base font-bold text-slate-800 dark:text-amber-200 text-center">
          {isZh
            ? '🏹 上下拖曳上方戰場（或按微調鈕）調整仰角，準備齊射！'
            : '🏹 Drag up/down on the battlefield (or tap +/-) to aim, then Fire!'}
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => onChangeAim(clampAngle(aimAngle - 3))}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700 active:scale-95 transition"
            aria-label="Decrease angle"
          >
            <Minus className="w-5 h-5" />
          </button>

          <div className="min-w-[84px] text-center">
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {Math.round(aimAngle)}°
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isZh ? '發射仰角' : 'Launch Angle'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeAim(clampAngle(aimAngle + 3))}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700 active:scale-95 transition"
            aria-label="Increase angle"
          >
            <Plus className="w-5 h-5" />
          </button>

          <button
            type="button"
            data-castle-fire="true"
            onClick={onFire}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-3 text-base sm:text-lg font-black text-white shadow-lg hover:brightness-110 active:scale-95 transition"
          >
            <Crosshair className="w-5 h-5" />
            <span>{isZh ? '萬箭齊射！' : 'FIRE!'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'cooldown') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 py-3 bg-rose-50 dark:bg-rose-950/60 border-t border-rose-200 dark:border-rose-800 text-center">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-300 font-bold text-base sm:text-lg">
          <Clock className="w-5 h-5 animate-spin" />
          <span>
            {isZh
              ? `答錯冷卻中 (${cooldownLeft.toFixed(1)}s)`
              : `Cooldown (${cooldownLeft.toFixed(1)}s)`}
          </span>
        </div>
        {wrongFeedback && (
          <div className="rounded-xl bg-white/90 dark:bg-slate-900/90 px-4 py-2 border border-rose-200 dark:border-rose-700 text-slate-800 dark:text-slate-100 text-sm sm:text-base font-bold">
            {isZh ? '正確答案：' : 'Correct Answer: '}
            <span className="text-emerald-600 dark:text-emerald-400">{wrongFeedback}</span>
          </div>
        )}
      </div>
    );
  }

  if (!question) return null;

  const badgeColors =
    question.qType === 'cloze'
      ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200 border-purple-300 dark:border-purple-700'
      : question.qType === 'spellCheck'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border-amber-300 dark:border-amber-700'
      : 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200 border-sky-300 dark:border-sky-700';

  return (
    <div
      data-castle-quiz="true"
      className="w-full h-full flex flex-col justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-700"
    >
      {/* Question Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeColors}`}>
            {isZh ? question.badgeZh : question.badgeEn}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
            {question.hintText}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSpeak?.(question.ttsText)}
          className="shrink-0 flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>{isZh ? '發音' : 'Listen'}</span>
        </button>
      </div>

      {/* Prompt */}
      <div className="text-center text-base sm:text-xl font-black text-slate-900 dark:text-white leading-snug px-1">
        {isZh ? question.promptZh : question.promptEn}
      </div>

      {/* 4 Options Grid */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {question.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            data-castle-opt={opt.isCorrect ? 'correct' : 'wrong'}
            onClick={() => onAnswer(opt)}
            className="rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 px-3 py-2.5 sm:py-3 text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-slate-700 active:scale-[0.98] transition truncate"
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};
