import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Dices,
  Volume2,
  Eye,
  EyeOff,
  Sparkles,
  Send,
  RefreshCw,
} from 'lucide-react';
import { speakEnglish, soundEngine } from '../../services/audio';

const CHALLENGES = [
  { id: 'read', zh: '大聲朗讀 2 遍', en: 'Read aloud twice', emoji: '🗣️' },
  { id: 'spell', zh: '拚出英文單字', en: 'Spell the word', emoji: '🔤' },
  { id: 'sentence', zh: '用本單元句型造句', en: 'Make a sentence', emoji: '💬' },
  { id: 'act', zh: '比手畫腳讓同學猜', en: 'Act it out!', emoji: '🎭' },
];

export function UnitSpinnerTool({
  selectedBook = '1',
  selectedUnit = '0',
  curriculumUnit = null,
  unitVocab = [],
  unitSentences = [],
  lang = 'zh',
  onSendToBoard,
}) {
  const isZh = lang !== 'en';

  const vocabPool = useMemo(() => {
    const raw = Array.isArray(unitVocab) && unitVocab.length > 0
      ? unitVocab
      : (curriculumUnit?.officialVocab || []);
    return raw
      .map((item) => ({
        en: String(item?.en || item?.word || '').trim(),
        zh: String(item?.zh || item?.meaning || '').trim(),
      }))
      .filter((item) => item.en);
  }, [unitVocab, curriculumUnit]);

  const sentencePool = useMemo(() => {
    const raw = Array.isArray(unitSentences) && unitSentences.length > 0
      ? unitSentences
      : (curriculumUnit?.sentences || []);
    return raw
      .map((item) => ({
        en: String(item?.en || item?.pattern || item?.text || '').trim(),
        zh: String(item?.zh || item?.meaning || '').trim(),
      }))
      .filter((item) => item.en);
  }, [unitSentences, curriculumUnit]);

  const [isSpinning, setIsSpinning] = useState(false);
  const [hideAnswer, setHideAnswer] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [pickedVocab, setPickedVocab] = useState(() => vocabPool[0] || null);
  const [pickedSentence, setPickedSentence] = useState(() => sentencePool[0] || null);
  const [pickedChallenge, setPickedChallenge] = useState(CHALLENGES[0]);
  const [history, setHistory] = useState([]);
  const spinTimerRef = useRef(null);

  // Sync automatically when the teacher switches book or unit
  useEffect(() => {
    if (spinTimerRef.current) {
      clearInterval(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    setIsSpinning(false);
    setRevealed(false);
    setPickedVocab(vocabPool[0] || null);
    setPickedSentence(sentencePool[0] || null);
    setPickedChallenge(CHALLENGES[0]);
    setHistory([]);
  }, [selectedBook, selectedUnit, vocabPool, sentencePool]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearInterval(spinTimerRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (isSpinning || vocabPool.length === 0) return;
    soundEngine.click();
    setIsSpinning(true);
    setRevealed(false);

    let ticks = 0;
    const maxTicks = 12;
    spinTimerRef.current = setInterval(() => {
      ticks += 1;
      const v = vocabPool[Math.floor(Math.random() * vocabPool.length)];
      const s = sentencePool.length > 0
        ? sentencePool[Math.floor(Math.random() * sentencePool.length)]
        : null;
      const c = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
      setPickedVocab(v);
      setPickedSentence(s);
      setPickedChallenge(c);

      if (ticks >= maxTicks) {
        clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
        setIsSpinning(false);
        soundEngine.correct();
        if (v?.en && !hideAnswer) {
          speakEnglish(v.en);
        }
        setHistory((prev) => [{ vocab: v, sentence: s, challenge: c }, ...prev].slice(0, 6));
      }
    }, 65);
  };

  const unitLabel = useMemo(() => {
    if (curriculumUnit?.titleZh || curriculumUnit?.titleEn) {
      return isZh
        ? (curriculumUnit.titleZh || curriculumUnit.titleEn)
        : (curriculumUnit.titleEn || curriculumUnit.titleZh);
    }
    const uTag = selectedUnit === '0' ? 'Starter' : `Unit ${selectedUnit}`;
    return isZh ? `第 ${selectedBook} 冊 · ${uTag}` : `Book ${selectedBook} · ${uTag}`;
  }, [curriculumUnit, selectedBook, selectedUnit, isZh]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-gradient-to-b from-slate-50 to-indigo-50/40 dark:from-slate-950 dark:to-slate-900">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header Banner */}
        <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 bg-white/90 dark:bg-slate-900/90 p-3.5 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xl">🎯</span>
              <h2 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 truncate">
                {isZh ? '單元單字句型抽籤機' : 'Unit Vocab & Sentence Spinner'}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                {unitLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isZh
                ? `已自動載入本單元 ${vocabPool.length} 個單字與 ${sentencePool.length} 個句型，公開開放全體師生使用。`
                : `Auto-loaded ${vocabPool.length} words & ${sentencePool.length} sentences for this unit. Open to everyone.`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.click();
              setHideAnswer((v) => !v);
              setRevealed(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              hideAnswer
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {hideAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{hideAnswer ? (isZh ? '遮罩搶答中' : 'Quiz Mask ON') : (isZh ? '顯示答案' : 'Show Answer')}</span>
          </button>
        </div>

        {/* Main 3-Slot Stage */}
        {vocabPool.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-slate-500 dark:text-slate-400">
            <Sparkles className="w-8 h-8 mx-auto mb-2 text-amber-500" />
            <p className="text-sm font-bold">
              {isZh ? '本單元目前尚無單字資料，請切換單元或上方其他教具。' : 'No vocabulary found for this unit yet.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Slot 1: Vocabulary */}
              <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between shadow-sm min-h-[140px]">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  <span>{isZh ? '目標單字 Word' : 'Target Word'}</span>
                  {pickedVocab?.en && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(pickedVocab.en)}
                      className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-300 cursor-pointer"
                      title={isZh ? '發音' : 'Speak'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="my-2 text-center">
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight break-words">
                    {hideAnswer && !revealed ? '❓❓❓' : (pickedVocab?.en || '—')}
                  </div>
                  <div className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">
                    {pickedVocab?.zh || ''}
                  </div>
                </div>
                {hideAnswer && !revealed && (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealed(true);
                      if (pickedVocab?.en) speakEnglish(pickedVocab.en);
                    }}
                    className="w-full py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-500/25 cursor-pointer"
                  >
                    {isZh ? '揭曉英文' : 'Reveal Word'}
                  </button>
                )}
              </div>

              {/* Slot 2: Sentence */}
              <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between shadow-sm min-h-[140px]">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  <span>{isZh ? '單元句型 Sentence' : 'Sentence Pattern'}</span>
                  {pickedSentence?.en && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(pickedSentence.en)}
                      className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-600 dark:text-emerald-300 cursor-pointer"
                      title={isZh ? '朗讀句型' : 'Speak sentence'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="my-2 text-center">
                  {pickedSentence ? (
                    <>
                      <div className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 leading-snug">
                        {pickedSentence.en}
                      </div>
                      {pickedSentence.zh && (
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                          {pickedSentence.zh}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xs font-bold text-slate-400 dark:text-slate-500">
                      {isZh ? '本單元為字彙／發音焦點' : 'Focus on vocabulary & phonics'}
                    </div>
                  )}
                </div>
                <div className="h-1" />
              </div>

              {/* Slot 3: Classroom Challenge */}
              <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between shadow-sm min-h-[140px]">
                <div className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  {isZh ? '課堂任務 Challenge' : 'Class Challenge'}
                </div>
                <div className="my-2 text-center">
                  <div className="text-3xl mb-1">{pickedChallenge.emoji}</div>
                  <div className="text-base font-black text-slate-800 dark:text-slate-100">
                    {isZh ? pickedChallenge.zh : pickedChallenge.en}
                  </div>
                </div>
                <div className="h-1" />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleSpin}
                disabled={isSpinning}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-sm sm:text-base shadow-lg shadow-indigo-500/25 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
              >
                {isSpinning ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Dices className="w-5 h-5" />}
                <span>{isSpinning ? (isZh ? '抽籤中...' : 'Spinning...') : (isZh ? '隨機抽籤 SPIN!' : 'SPIN!')}</span>
              </button>

              {onSendToBoard && pickedVocab?.en && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    const text = pickedSentence?.en
                      ? `${pickedVocab.en} (${pickedVocab.zh})\n${pickedSentence.en}`
                      : `${pickedVocab.en} (${pickedVocab.zh})`;
                    onSendToBoard(text);
                  }}
                  className="px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Send className="w-4 h-4 text-indigo-500" />
                  <span>{isZh ? '送到白板' : 'Send to Board'}</span>
                </button>
              )}
            </div>

            {/* Recent History */}
            {history.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-3">
                <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 mb-2">
                  {isZh ? '最近抽出紀錄' : 'Recent Picks'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {history.map((h, idx) => (
                    <button
                      key={`${h.vocab?.en}-${idx}`}
                      type="button"
                      onClick={() => h.vocab?.en && speakEnglish(h.vocab.en)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{h.challenge.emoji}</span>
                      <span>{h.vocab?.en}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default UnitSpinnerTool;
