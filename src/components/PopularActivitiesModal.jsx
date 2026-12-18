import React, { useState, useEffect } from 'react';
import { useI18n } from '../context/I18nContext';
import { fetchPopularActivities } from '../services/supabase';
import { soundEngine } from '../services/audio';
import { Flame, X, ArrowRight, Sparkles } from 'lucide-react';

export const PopularActivitiesModal = ({ isOpen, onClose, week, onSelectActivity }) => {
  const { lang, t } = useI18n();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoading(true);
    fetchPopularActivities(week)
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, week]);

  if (!isOpen) return null;

  const getHeatBadge = (heatLevel) => {
    if (heatLevel >= 3) {
      return {
        label: t.popularHeat3 || '超夯',
        flames: 3,
        cls: 'bg-rose-500/20 text-rose-300 border-rose-400/50'
      };
    }
    if (heatLevel === 2) {
      return {
        label: t.popularHeat2 || '人氣',
        flames: 2,
        cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50'
      };
    }
    return {
      label: t.popularHeat1 || '熱門',
      flames: 1,
      cls: 'bg-orange-500/15 text-orange-300 border-orange-400/40'
    };
  };

  const getRankBadgeClass = (rank) => {
    if (rank === 1) return 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-slate-950 shadow-amber-400/40';
    if (rank === 2) return 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-slate-950 shadow-slate-300/30';
    if (rank === 3) return 'bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 text-white shadow-orange-600/30';
    return 'bg-slate-800 text-slate-200 border border-white/15';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-slate-900/95 border-2 border-orange-400/50 shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-orange-600 via-rose-600 to-amber-600 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-black/25 border border-white/25 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-amber-200 fill-amber-300/40" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black font-heading truncate">
                {t.popularActivitiesTitle}
              </h2>
              <p className="text-[11px] font-bold text-orange-100/90 truncate">
                {t.popularActivitiesSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              onClose();
            }}
            className="p-2 rounded-xl bg-black/25 hover:bg-black/40 text-white transition-all cursor-pointer active:scale-95 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-4 space-y-2.5 max-h-[70dvh] overflow-y-auto">
          {isLoading ? (
            <div className="py-10 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
              <span>{lang === 'zh-TW' ? '統計本週熱門活動中...' : 'Loading popular activities...'}</span>
            </div>
          ) : (
            items.map((item) => {
              const heat = getHeatBadge(item.heatLevel);
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!onSelectActivity) return;
                    soundEngine.click();
                    onClose();
                    onSelectActivity(item);
                  }}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                    onSelectActivity
                      ? 'cursor-pointer hover:bg-white/10 active:scale-[0.99]'
                      : ''
                  } ${
                    item.rank <= 3
                      ? 'bg-white/8 border-amber-400/35 shadow-md'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm shadow-md shrink-0 ${getRankBadgeClass(
                        item.rank
                      )}`}
                    >
                      {item.rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-white truncate">
                          {lang === 'zh-TW' ? item.nameZh : item.nameEn}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-bold text-slate-300 px-1.5 py-0.5 rounded-md bg-white/10">
                          {lang === 'zh-TW' ? item.categoryZh : item.categoryEn}
                        </span>
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 ${heat.cls}`}>
                          {Array.from({ length: heat.flames }).map((_, i) => (
                            <Flame key={i} className="w-2.5 h-2.5 fill-current" />
                          ))}
                          <span>{heat.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {onSelectActivity && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-black flex items-center gap-1 shadow-sm shrink-0">
                      <span className="hidden sm:inline">{t.popularGoBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
