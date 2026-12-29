import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink, Maximize, Minimize } from 'lucide-react';
import { AnimalPlaceSlotMachine } from './AnimalPlaceSlotMachine';
import { UnitSpinnerTool } from './UnitSpinnerTool';
import { PhonicsJumpGame } from './PhonicsJumpGame';
import { SayTheWordOnBeatGame } from './SayTheWordOnBeatGame';

const ClawPreview = lazy(() => import('./claw/ClawActivity'));
const WordPushPreview = lazy(() => import('./push/PushActivity'));

const ACTIVITIES = [
  {
    id: 'slot-machine',
    artwork: '/assets/exam/preA1/tiger.png',
    zh: '動物地點拉霸機',
    en: 'Animal & Place Slot Machine',
    detailZh: '練習 There is / are',
    detailEn: 'Practise There is / are',
    scopeZh: '第 5 冊 · U3、U4、Review 2',
    scopeEn: 'Book 5 · U3, U4, Review 2',
    matches: (book, unit) => book === '5' && ['3', '4', 'review2'].includes(unit),
    color: 'from-stone-50 to-amber-50/70 border-amber-200/70 hover:border-amber-400/75 dark:from-slate-900 dark:to-amber-950/25 dark:border-amber-800/60 dark:hover:border-amber-600',
    artworkColor: 'from-amber-100/90 to-stone-50 dark:from-amber-900/55 dark:to-slate-900',
    render: () => <AnimalPlaceSlotMachine embedded />,
  },
  {
    id: 'unit-spinner',
    artwork: '/assets/exam/preA1/action_read_book.png',
    zh: '單字與句型轉盤',
    en: 'Word & Sentence Spinner',
    detailZh: '從本課隨機抽題',
    detailEn: 'Draw prompts from this lesson',
    color: 'from-white to-teal-50 border-teal-200/80 hover:border-teal-400 dark:from-slate-900 dark:to-teal-950/35 dark:border-teal-800/60 dark:hover:border-teal-600',
    artworkColor: 'from-teal-100/90 to-teal-50 dark:from-teal-900/55 dark:to-slate-900',
    render: (context) => <UnitSpinnerTool {...context} />,
  },
  {
    id: 'phonics-jump',
    artwork: '/assets/exam/preA1/rabbit.png',
    zh: '聽音左右跳',
    en: 'Phonics Jump',
    detailZh: '聽辨兩組發音',
    detailEn: 'Listen for two contrasting sounds',
    projectByDefault: true,
    color: 'from-white to-sky-50 border-sky-200/80 hover:border-sky-400 dark:from-slate-900 dark:to-sky-950/35 dark:border-sky-800/60 dark:hover:border-sky-600',
    artworkColor: 'from-sky-100/90 to-sky-50 dark:from-sky-900/55 dark:to-slate-900',
    render: ({ selectedBook, selectedUnit, lang }) => (
      <PhonicsJumpGame selectedBook={selectedBook} selectedUnit={selectedUnit} lang={lang} embeddedStage />
    ),
  },
  {
    id: 'say-on-beat',
    artwork: '/assets/exam/preA1/action_sing_song.png',
    zh: '節拍唸單字',
    en: 'Say the Word on Beat',
    detailZh: '跟著節拍朗讀本課單字',
    detailEn: 'Read lesson words to the beat',
    projectByDefault: true,
    color: 'from-white to-violet-50 border-violet-200/80 hover:border-violet-400 dark:from-slate-900 dark:to-violet-950/40 dark:border-violet-800/60 dark:hover:border-violet-600',
    artworkColor: 'from-violet-100/90 to-violet-50 dark:from-violet-900/55 dark:to-slate-900',
    render: ({ selectedBook, selectedUnit, unitVocab, lang }) => (
      <SayTheWordOnBeatGame embedded selectedBook={selectedBook} selectedUnit={selectedUnit} unitVocab={unitVocab} lang={lang} />
    ),
  },
  {
    id: 'claw',
    artwork: '/assets/teaching/claw_machine.png',
    zh: '雙爪夾娃娃機',
    en: 'Double Claw',
    detailZh: '單字、句型與雙爪搶球',
    detailEn: 'Two teams race to grab the answer',
    projectByDefault: true,
    color: 'from-white to-rose-50 border-rose-200/80 hover:border-rose-400 dark:from-slate-900 dark:to-rose-950/35 dark:border-rose-800/60 dark:hover:border-rose-600',
    artworkColor: 'from-rose-100/90 to-rose-50 dark:from-rose-900/55 dark:to-slate-900',
    render: ({ selectedBook, selectedUnit, unitVocab, unitSentences }) => (
      <Suspense fallback={null}><ClawPreview embedded sentences={unitSentences} selectedBook={selectedBook} selectedUnit={selectedUnit} words={unitVocab} /></Suspense>
    ),
  },
  {
    id: 'word-push',
    artwork: '/assets/teaching/word_push.png',
    zh: '極地草原推句大賽',
    en: 'Word Push',
    detailZh: '合力推冰磚石頭排句型',
    detailEn: 'Push word blocks together to build sentences',
    projectByDefault: true,
    color: 'from-white to-cyan-50 border-cyan-200/80 hover:border-cyan-400 dark:from-slate-900 dark:to-cyan-950/35 dark:border-cyan-800/60 dark:hover:border-cyan-600',
    artworkColor: 'from-cyan-100/90 to-sky-50 dark:from-cyan-900/55 dark:to-slate-900',
    render: ({ selectedBook, selectedUnit, unitVocab, unitSentences }) => (
      <Suspense fallback={null}><WordPushPreview embedded sentences={unitSentences} selectedBook={selectedBook} selectedUnit={selectedUnit} words={unitVocab} /></Suspense>
    ),
  },
];

export function TeachingToolsStudio({
  selectedBook = '5',
  selectedUnit = '0',
  curriculumUnit = null,
  unitVocab = [],
  unitSentences = [],
  lang = 'zh',
  onSendToBoard,
  isExpanded,
  onExpandedChange,
}) {
  const isZh = lang !== 'en';
  const [activeId, setActiveId] = useState(null);
  const [showOtherActivities, setShowOtherActivities] = useState(false);
  const lastActivityRef = useRef(null);
  const returnButtonRef = useRef(null);
  const cardRefs = useRef({});
  const active = ACTIVITIES.find((activity) => activity.id === activeId);
  const matchesLesson = (activity) => !activity.matches || activity.matches(String(selectedBook), String(selectedUnit));
  const lessonActivities = ACTIVITIES.filter(matchesLesson);
  const otherActivities = ACTIVITIES.filter((activity) => !matchesLesson(activity));

  useEffect(() => {
    if (activeId) {
      returnButtonRef.current?.focus({ preventScroll: true });
    } else if (lastActivityRef.current) {
      cardRefs.current[lastActivityRef.current]?.focus({ preventScroll: true });
    }
  }, [activeId]);

  const closeActivity = () => {
    setActiveId(null);
    onExpandedChange(false);
  };

  if (active) {
    return (
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden" aria-label={isZh ? active.zh : active.en}>
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <button
            ref={returnButtonRef}
            type="button"
            onClick={closeActivity}
            className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {isZh ? '活動列表' : 'Activities'}
          </button>
          <div className="flex items-center gap-1">
            {!isExpanded && active.id !== 'unit-spinner' && (
              <a
                href={`?view=${active.id}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={isZh ? '在新分頁開啟獨立版' : 'Open standalone in a new tab'}
                title={isZh ? '在新分頁開啟獨立版' : 'Open standalone in a new tab'}
                className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onExpandedChange(!isExpanded)}
              className="flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isExpanded ? <Minimize aria-hidden="true" className="size-4" /> : <Maximize aria-hidden="true" className="size-4" />}
              {isExpanded ? (isZh ? '退出滿版' : 'Exit expanded view') : (isZh ? '滿版投影' : 'Expand for projection')}
            </button>
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {active.render({
            selectedBook, selectedUnit, curriculumUnit, unitVocab, unitSentences, lang, onSendToBoard,
          })}
        </div>
      </section>
    );
  }

  const activityCard = (activity, detail) => (
    <button
      key={activity.id}
      ref={(element) => { cardRefs.current[activity.id] = element; }}
      type="button"
      onClick={() => {
        lastActivityRef.current = activity.id;
        setActiveId(activity.id);
        onExpandedChange(Boolean(activity.projectByDefault));
      }}
      className={`group grid min-w-0 grid-cols-[5.5rem_1fr] overflow-hidden rounded-2xl border bg-gradient-to-br text-left shadow-sm shadow-slate-900/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 lg:grid-cols-1 ${activity.color}`}
    >
      <span className={`grid min-h-24 place-items-center border-r border-slate-900/5 bg-gradient-to-br p-3 dark:border-white/5 lg:min-h-36 lg:border-b lg:border-r-0 ${activity.artworkColor}`}>
        {activity.icon ? <activity.icon aria-hidden="true" className="size-12 text-indigo-800 dark:text-indigo-200 lg:size-16" />
          : <img src={activity.artwork} alt="" className="size-16 object-contain mix-blend-multiply dark:mix-blend-screen dark:invert lg:size-24" />}
      </span>
      <span className="flex min-w-0 items-center gap-2 px-3 py-3 sm:px-4 lg:min-h-24 lg:px-5">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-snug text-slate-900 dark:text-slate-100 sm:text-lg">
            {isZh ? activity.zh : activity.en}
          </span>
          <span className="mt-1 block text-sm leading-snug text-slate-600 dark:text-slate-300">{detail}</span>
        </span>
        <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 dark:text-slate-300" strokeWidth={1.65} />
      </span>
    </button>
  );

  return (
    <section className="min-h-0 flex-1 overflow-y-auto bg-gradient-to-br from-white via-slate-50 to-indigo-50/50 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/35">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-8 sm:pt-10">
        <div className="mb-5 sm:mb-7">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            {isZh ? '本課活動' : 'Lesson activities'}
          </h2>
          {isZh && curriculumUnit && (
            <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">{curriculumUnit.titleZh}</p>
          )}
        </div>
        <div className={`grid gap-3 sm:grid-cols-2 sm:gap-4 ${lessonActivities.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          {lessonActivities.map((activity) => activityCard(activity, isZh ? activity.detailZh : activity.detailEn))}
        </div>
        {otherActivities.length > 0 && (
          <div className="mt-5 border-t border-slate-200/80 pt-3 dark:border-slate-800 sm:mt-8">
            <button
              type="button"
              aria-expanded={showOtherActivities}
              aria-controls="other-teaching-activities"
              onClick={() => setShowOtherActivities((visible) => !visible)}
              className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {isZh ? '其他單元活動' : 'Other unit activities'}
              <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${showOtherActivities ? 'rotate-180' : ''}`} strokeWidth={1.65} />
            </button>
            <div id="other-teaching-activities" className={showOtherActivities ? 'mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-sm lg:grid-cols-1' : 'hidden'}>
              {otherActivities.map((activity) => activityCard(activity, isZh ? activity.scopeZh : activity.scopeEn))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default TeachingToolsStudio;
