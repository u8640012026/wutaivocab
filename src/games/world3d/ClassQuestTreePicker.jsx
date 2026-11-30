import React, { useState, useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { speakEnglish } from '../../services/audio';
import {
  CLASS_QUEST_TEMPLATES,
  QUEST_BOOK_META,
  QUEST_BUILDING_META,
  searchClassQuests,
  groupClassQuests
} from './classQuestsCatalog';
import { Search, Volume2, X, Layers, MapPin } from 'lucide-react';

/**
 * Shared Searchable Class Quest Tree Picker (關鍵字 / 冊別 / 建築地標搜尋任務樹).
 * Used in both Teacher 3D Classroom Console (compact) and Unified TeacherHub (full grid).
 */
export const ClassQuestTreePicker = ({
  compact = false,
  selectedId = null,
  onSelect = null
}) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';

  const [query, setQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState('all');
  const [selectedShop, setSelectedShop] = useState('all');
  const [groupMode, setGroupMode] = useState('building'); // 'building' | 'book'

  const filtered = useMemo(
    () => searchClassQuests({ query, book: selectedBook, shopId: selectedShop }),
    [query, selectedBook, selectedShop]
  );

  const grouped = useMemo(
    () => groupClassQuests(filtered, groupMode),
    [filtered, groupMode]
  );

  const surfaceCls = compact
    ? 'bg-slate-800/80 border-white/15 text-white'
    : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100';

  const pillInactiveCls = compact
    ? 'bg-white/10 hover:bg-white/20 text-slate-200 border-white/15'
    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

  return (
    <div className="space-y-2.5">
      {/* Search + Group Mode Toggle */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[160px]">
          <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${compact ? 'text-slate-400' : 'text-slate-400'}`} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isZh ? '搜尋關鍵字：蘋果 / Book 4 / by bus / jacket...' : 'Search: apple, Book 4, jacket...'}
            className={`w-full pl-8 pr-7 py-1.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-amber-400 ${surfaceCls}`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setGroupMode('building')}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer ${
              groupMode === 'building'
                ? 'bg-amber-500 border-amber-300 text-white'
                : pillInactiveCls
            }`}
            title={isZh ? '依 7 棟建築分組' : 'Group by Building'}
          >
            <MapPin className="w-3 h-3" />
            <span>{isZh ? '地標' : 'Shop'}</span>
          </button>
          <button
            type="button"
            onClick={() => setGroupMode('book')}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer ${
              groupMode === 'book'
                ? 'bg-indigo-500 border-indigo-300 text-white'
                : pillInactiveCls
            }`}
            title={isZh ? '依第 1～8 冊分組' : 'Group by Book 1–8'}
          >
            <Layers className="w-3 h-3" />
            <span>{isZh ? '冊別' : 'Book'}</span>
          </button>
        </div>
      </div>

      {/* Book 1-8 Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
        <button
          type="button"
          onClick={() => setSelectedBook('all')}
          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 cursor-pointer ${
            selectedBook === 'all' ? 'bg-indigo-500 border-indigo-300 text-white' : pillInactiveCls
          }`}
        >
          {isZh ? `全 8 冊 (${CLASS_QUEST_TEMPLATES.length})` : `All (${CLASS_QUEST_TEMPLATES.length})`}
        </button>
        {QUEST_BOOK_META.map((bm) => (
          <button
            key={bm.book}
            type="button"
            onClick={() => setSelectedBook(String(bm.book))}
            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 cursor-pointer ${
              selectedBook === String(bm.book)
                ? 'bg-indigo-500 border-indigo-300 text-white'
                : pillInactiveCls
            }`}
          >
            {isZh ? `B${bm.book}` : `B${bm.book}`}
          </button>
        ))}
      </div>

      {/* Building Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
        <button
          type="button"
          onClick={() => setSelectedShop('all')}
          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 cursor-pointer ${
            selectedShop === 'all' ? 'bg-emerald-500 border-emerald-300 text-white' : pillInactiveCls
          }`}
        >
          {isZh ? '全地標' : 'All Shops'}
        </button>
        {QUEST_BUILDING_META.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setSelectedShop(b.id)}
            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 flex items-center gap-1 cursor-pointer ${
              selectedShop === b.id
                ? 'bg-emerald-500 border-emerald-300 text-white'
                : pillInactiveCls
            }`}
          >
            <span>{b.icon}</span>
            <span>{isZh ? b.nameZh.replace('霧臺', '').replace('黑熊巨幕', '') : b.nameEn.split(' ')[0]}</span>
          </button>
        ))}
      </div>

      {/* Grouped Quest Tree List */}
      <div className={`${compact ? 'max-h-48' : 'max-h-[460px]'} overflow-y-auto space-y-2.5 pr-1`}>
        {grouped.length === 0 ? (
          <div className={`p-4 rounded-xl border text-center text-xs font-bold ${surfaceCls}`}>
            {isZh ? '找不到符合條件的課本任務，請調整關鍵字或篩選。' : 'No quests match your filter.'}
          </div>
        ) : (
          grouped.map((grp) => (
            <div key={grp.key} className="space-y-1.5">
              <div className={`flex items-center justify-between text-[11px] font-black px-1 ${compact ? 'text-amber-300' : 'text-slate-600 dark:text-amber-300'}`}>
                <span className="flex items-center gap-1">
                  <span>{grp.icon}</span>
                  <span>{isZh ? grp.titleZh : grp.titleEn}</span>
                </span>
                <span className="text-[10px] opacity-75">{grp.items.length}</span>
              </div>

              <div className={compact ? 'space-y-1' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'}>
                {grp.items.map((q) => {
                  const isSelected = selectedId === q.id;
                  return (
                    <div
                      key={q.id}
                      onClick={() => onSelect?.(q.id)}
                      className={`p-2.5 rounded-xl border transition-all flex flex-col justify-between gap-1.5 ${
                        onSelect ? 'cursor-pointer' : ''
                      } ${
                        isSelected
                          ? 'bg-amber-500/25 border-amber-400 ring-1 ring-amber-300'
                          : compact
                          ? 'bg-white/5 hover:bg-white/10 border-white/10'
                          : 'bg-white dark:bg-slate-800/80 hover:border-amber-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={compact ? 'text-lg shrink-0' : 'text-2xl shrink-0'}>{q.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-black truncate">
                              {q.wordEn} {isZh ? `(${q.wordZh})` : ''}
                            </div>
                            <div className={`text-[10px] font-bold truncate ${compact ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                              B{q.book} {q.unit} · {q.shopIcon} {isZh ? q.shopNameZh : q.shopNameEn}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                          compact ? 'bg-amber-500/25 text-amber-200' : 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
                        }`}>
                          {q.price}
                        </span>
                      </div>

                      {!compact && (
                        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {isZh ? q.title : q.titleEn}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglish(q.sentenceEn, 'school');
                        }}
                        className={`self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                          compact
                            ? 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            : 'bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        <Volume2 className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[220px]">{q.sentenceEn}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ClassQuestTreePicker;
