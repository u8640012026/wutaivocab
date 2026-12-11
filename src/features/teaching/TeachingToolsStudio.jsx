import React, { useState, useMemo, useEffect } from 'react';
import { Dices, ExternalLink, Sparkles, Target, Wrench, ArrowLeftRight, Music } from 'lucide-react';
import { AnimalPlaceSlotMachine } from './AnimalPlaceSlotMachine';
import { UnitSpinnerTool } from './UnitSpinnerTool';
import { PhonicsJumpGame } from './PhonicsJumpGame';
import { SayTheWordOnBeatGame } from './SayTheWordOnBeatGame';

const TEACHING_TOOLS = [
  {
    id: 'slot-machine',
    books: ['5'],
    units: ['3', '4', 'review2'],
    emoji: '🎰',
    Icon: Dices,
    titleZh: '動物地點拉霸機',
    titleEn: 'Animal & Place Slot Machine',
    descZh: '隨機抽出地點 (bank, museum, park...) 與 1–20 隻動物，練習 There is / are ... at the ...',
    descEn: 'Randomly spins 1 place and 1–20 animals for There is / are ... at the ... practice.',
    directView: 'slot-machine',
    render: () => <AnimalPlaceSlotMachine embedded />,
  },
  {
    id: 'phonics-jump',
    books: ['all'],
    units: ['all'],
    emoji: '🦘',
    Icon: ArrowLeftRight,
    titleZh: 'Phonics Jump 聽音左右跳',
    titleEn: 'Phonics Jump! Beat TPR',
    descZh: '全螢幕節拍對齊左右跳，支援單跳／二連跳／三連跳、鼓點伴奏與暫停淘汰！',
    descEn: 'Full-screen beat-locked TPR jump game with 1/2/3-jump combos & pause.',
    directView: 'phonics-jump',
    render: (ctx) => <PhonicsJumpGame selectedBook={ctx.selectedBook} selectedUnit={ctx.selectedUnit} lang={ctx.lang} />,
  },
  {
    id: 'say-on-beat',
    books: ['all'],
    units: ['all'],
    emoji: '🥁',
    Icon: Music,
    titleZh: 'Say The Word On Beat 節拍唸單字',
    titleEn: 'Say The Word On Beat',
    descZh: '自動帶入本單元單字與圖示，配合鼓點 4 輪從簡到難隨機節奏挑戰，支援空白鍵暫停。',
    descEn: 'Auto-loads unit vocab with 4-round progressive beat patterns & Spacebar pause.',
    directView: 'say-on-beat',
    render: (ctx) => (
      <SayTheWordOnBeatGame
        embedded
        selectedBook={ctx.selectedBook}
        selectedUnit={ctx.selectedUnit}
        unitVocab={ctx.unitVocab}
        lang={ctx.lang}
      />
    ),
  },
  {
    id: 'unit-spinner',
    books: ['all'],
    units: ['all'],
    emoji: '🎯',
    Icon: Target,
    titleZh: '本單元單字句型抽籤機',
    titleEn: 'Unit Vocab & Sentence Spinner',
    descZh: '自動提取目前單元的單字與句型，支援盲抽猜謎、朗讀與送至白板，全體師生公開使用。',
    descEn: 'Auto-extracts active unit vocab & sentences with quiz mask, TTS & board sync.',
    render: (ctx) => <UnitSpinnerTool {...ctx} />,
  },
];

const isToolUnitMatch = (tool, book, unit) => {
  const bStr = String(book ?? '');
  const uStr = String(unit ?? '');
  const bookMatch = tool.books.includes('all') || tool.books.includes(bStr);
  const unitMatch = tool.units.includes('all') || tool.units.includes(uStr);
  return bookMatch && unitMatch;
};

export function TeachingToolsStudio({
  selectedBook = '5',
  selectedUnit = '0',
  curriculumUnit = null,
  unitVocab = [],
  unitSentences = [],
  lang = 'zh',
  onSendToBoard,
}) {
  const uiLang = lang === 'en' ? 'en' : 'zh';
  const [filterMode, setFilterMode] = useState('all'); // 'unit' | 'all'
  const [activeToolId, setActiveToolId] = useState(() => {
    const dedicated = TEACHING_TOOLS.find(
      (t) => !t.books.includes('all') && isToolUnitMatch(t, selectedBook, selectedUnit)
    );
    return dedicated ? dedicated.id : 'unit-spinner';
  });

  // Automatically extract & focus the matching tool when book/unit changes
  useEffect(() => {
    const dedicated = TEACHING_TOOLS.find(
      (t) => !t.books.includes('all') && isToolUnitMatch(t, selectedBook, selectedUnit)
    );
    setActiveToolId(dedicated ? dedicated.id : 'unit-spinner');
  }, [selectedBook, selectedUnit]);

  const visibleTools = useMemo(() => {
    const list = filterMode === 'unit'
      ? TEACHING_TOOLS.filter((tool) => isToolUnitMatch(tool, selectedBook, selectedUnit))
      : TEACHING_TOOLS;
    // Put unit-specific dedicated tools first when matched
    return [...list].sort((a, b) => {
      const aDedicated = !a.books.includes('all') && isToolUnitMatch(a, selectedBook, selectedUnit) ? 0 : 1;
      const bDedicated = !b.books.includes('all') && isToolUnitMatch(b, selectedBook, selectedUnit) ? 0 : 1;
      return aDedicated - bDedicated;
    });
  }, [filterMode, selectedBook, selectedUnit]);

  const activeTool = useMemo(
    () => visibleTools.find((t) => t.id === activeToolId) || visibleTools[0] || TEACHING_TOOLS[0],
    [visibleTools, activeToolId]
  );

  const unitBadgeText = useMemo(() => {
    const uTag = selectedUnit === '0' ? 'Starter' : selectedUnit.startsWith('review') ? selectedUnit : `U${selectedUnit}`;
    return `B${selectedBook}·${uTag}`;
  }, [selectedBook, selectedUnit]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Compact Teaching Tools Sub-bar (Public & Auto-extracted by Book/Unit) */}
      <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-500 dark:text-slate-400 mr-1 shrink-0">
            <Wrench className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">{uiLang === 'zh' ? '公開教具箱' : 'Open Toolbox'}</span>
          </span>

          {/* Unit vs All Filter */}
          <button
            type="button"
            onClick={() => setFilterMode('unit')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer ${
              filterMode === 'unit'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {uiLang === 'zh' ? `本單元 (${unitBadgeText})` : `Unit (${unitBadgeText})`}
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer ${
              filterMode === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {uiLang === 'zh' ? '全部公開工具' : 'All Public Tools'}
          </button>

          <span className="text-slate-300 dark:text-slate-700 mx-0.5 shrink-0">|</span>

          {/* Tool Selector Pills */}
          {visibleTools.map((tool) => {
            const active = activeTool?.id === tool.id;
            const isUnitDedicated = !tool.books.includes('all') && isToolUnitMatch(tool, selectedBook, selectedUnit);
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
                {isUnitDedicated && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                    ★
                  </span>
                )}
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
        activeTool.render({
          selectedBook,
          selectedUnit,
          curriculumUnit,
          unitVocab,
          unitSentences,
          lang: uiLang,
          onSendToBoard,
        })
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400">
          <Sparkles className="w-8 h-8 mb-2 text-amber-500" />
          <p className="text-sm font-bold">
            {uiLang === 'zh' ? '此單元目前尚無教具' : 'No teaching tools for this unit yet'}
          </p>
        </div>
      )}
    </div>
  );
}

export default TeachingToolsStudio;
