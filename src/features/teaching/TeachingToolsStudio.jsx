import React, { useState, useMemo } from 'react';
import { Dices, ExternalLink, Sparkles, Wrench } from 'lucide-react';
import { AnimalPlaceSlotMachine } from './AnimalPlaceSlotMachine';

const TEACHING_TOOLS = [
  {
    id: 'slot-machine',
    books: ['5'],
    emoji: '🎰',
    Icon: Dices,
    titleZh: '動物地點拉霸機',
    titleEn: 'Animal & Place Slot Machine',
    descZh: '隨機抽出地點 (bank, museum, park...) 與 1–20 隻動物，練習 There is / are ... at the ...',
    descEn: 'Randomly spins 1 place and 1–20 animals for There is / are ... at the ... practice.',
    directView: 'slot-machine',
    render: () => <AnimalPlaceSlotMachine embedded />,
  },
];

export function TeachingToolsStudio({ selectedBook = '5', lang = 'zh' }) {
  const uiLang = lang === 'en' ? 'en' : 'zh';
  const [selectedBookFilter, setSelectedBookFilter] = useState('all');
  const [activeToolId, setActiveToolId] = useState(TEACHING_TOOLS[0].id);

  const bookOptions = useMemo(() => {
    const set = new Set();
    TEACHING_TOOLS.forEach((tool) => tool.books.forEach((b) => set.add(b)));
    return ['all', ...Array.from(set).sort()];
  }, []);

  const visibleTools = useMemo(() => {
    if (selectedBookFilter === 'all') return TEACHING_TOOLS;
    return TEACHING_TOOLS.filter((tool) => tool.books.includes(selectedBookFilter));
  }, [selectedBookFilter]);

  const activeTool = useMemo(
    () => visibleTools.find((t) => t.id === activeToolId) || visibleTools[0] || TEACHING_TOOLS[0],
    [visibleTools, activeToolId]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Compact Teaching Tools Sub-bar */}
      <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-500 dark:text-slate-400 mr-1 shrink-0">
            <Wrench className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">{uiLang === 'zh' ? '課本教具區' : 'Teaching Tools'}</span>
          </span>

          {/* Book Filter Pills */}
          {bookOptions.map((b) => {
            const isSelected = selectedBookFilter === b;
            const isCurrentBook = String(selectedBook) === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBookFilter(b)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {b === 'all' ? (uiLang === 'zh' ? '全部' : 'All') : `B${b}`}
                {isCurrentBook && ' ★'}
              </button>
            );
          })}

          <span className="text-slate-300 dark:text-slate-700 mx-0.5 shrink-0">|</span>

          {/* Tool Selector Pills */}
          {visibleTools.map((tool) => {
            const active = activeTool?.id === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveToolId(tool.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{tool.emoji}</span>
                <span>{uiLang === 'zh' ? tool.titleZh : tool.titleEn}</span>
              </button>
            );
          })}
        </div>

        {activeTool?.directView && (
          <a
            href={`?view=${activeTool.directView}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center gap-1 shrink-0"
            title={uiLang === 'zh' ? '於新分頁全螢幕開啟' : 'Open standalone in new tab'}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{uiLang === 'zh' ? '獨立全螢幕' : 'Pop Out'}</span>
          </a>
        )}
      </div>

      {/* Active Tool Canvas */}
      {activeTool ? (
        activeTool.render()
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400">
          <Sparkles className="w-8 h-8 mb-2 text-amber-500" />
          <p className="text-sm font-bold">
            {uiLang === 'zh' ? '此冊別尚無教具' : 'No teaching tools for this book yet'}
          </p>
        </div>
      )}
    </div>
  );
}

export default TeachingToolsStudio;
