import React, { useEffect } from 'react';
import { Sparkles, Swords, X } from 'lucide-react';
import { SRPG_UNIT_TEMPLATES } from './srpgRoster.js';

export const SrpgBossIntroBanner = ({ bossIntro, isEn, onClose }) => {
  useEffect(() => {
    if (!bossIntro) return undefined;
    const timer = setTimeout(() => {
      onClose?.();
    }, 3200);
    return () => clearTimeout(timer);
  }, [bossIntro, onClose]);

  if (!bossIntro) return null;
  const tpl = SRPG_UNIT_TEMPLATES[bossIntro.unitId];
  if (!tpl) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-14 sm:top-16 z-30 flex justify-center px-3 animate-[fadeIn_0.25s_ease-out]">
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-gradient-to-r from-stone-950/95 via-rose-950/95 to-stone-950/95 border-2 border-amber-400/80 p-3 sm:p-4 shadow-2xl backdrop-blur-md flex items-center gap-3">
        <div className="relative shrink-0">
          <img
            src={tpl.portrait}
            alt={tpl.nameEn}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-amber-300 shadow-lg"
          />
          <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black shadow">
            BOSS
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[10px] font-black">
              <Sparkles className="w-3 h-3" />
              {isEn ? bossIntro.badgeEn : bossIntro.badgeZh}
            </span>
            <span className="text-sm sm:text-base font-black text-white">
              {isEn ? tpl.nameEn : tpl.nameZh}
            </span>
          </div>
          <p className="text-xs text-amber-100 font-bold italic truncate sm:whitespace-normal">
            {isEn ? bossIntro.quoteEn : bossIntro.quoteZh}
          </p>
          <p className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
            <Swords className="w-3 h-3 shrink-0" />
            <span>{isEn ? bossIntro.tipEn : bossIntro.tipZh}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-stone-200 shrink-0 cursor-pointer"
          title={isEn ? 'Dismiss' : '關閉'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
