import React, { useState, useEffect, useRef } from 'react';
import { useI18n } from '../../context/I18nContext';
import { buildTagQuizQuestion } from './tagVocabQuiz';
import { soundEngine, speakEnglish } from '../../services/audio';
import { Clock, Volume2, Zap, CheckCircle2, XCircle } from 'lucide-react';

const MAX_QUIZ_SECONDS = 10;

/**
 * 10-Second Vocab Unlock Modal for a newly tagged Ghost (after the 3-second freeze).
 * - Attempt 1: 4 options -> Attempt 2: 3 options -> Attempt 3+: 2 options
 * - Unlocks immediately on correct answer, or auto-unlocks at 10s timeout.
 */
export const TagQuizModal = ({
  isOpen,
  words = [],
  studentId = '',
  isTeacher = false,
  onComplete
}) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';

  const [attemptIndex, setAttemptIndex] = useState(0);
  const [question, setQuestion] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(MAX_QUIZ_SECONDS);
  const [feedback, setFeedback] = useState(null); // { type: 'wrong'|'correct', chosenIdx, correctZh }

  const usedWordsRef = useRef([]);
  const completedRef = useRef(false);
  const advanceTimerRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isOpen) {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      return;
    }

    completedRef.current = false;
    usedWordsRef.current = [];
    setAttemptIndex(0);
    setFeedback(null);
    setSecondsLeft(MAX_QUIZ_SECONDS);

    const firstQ = buildTagQuizQuestion({
      words,
      studentId,
      isTeacher,
      attemptIndex: 0,
      excludeWords: []
    });
    usedWordsRef.current = [firstQ.en];
    setQuestion(firstQ);
    if (firstQ?.en) {
      speakEnglish(firstQ.en);
    }

    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const rem = Math.max(0, MAX_QUIZ_SECONDS - elapsed);
      setSecondsLeft(rem);
      if (rem <= 0 && !completedRef.current) {
        completedRef.current = true;
        clearInterval(timer);
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        onCompleteRef.current?.({ reason: 'timeout' });
      }
    }, 100);

    return () => {
      clearInterval(timer);
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, [isOpen, words, studentId, isTeacher]);

  if (!isOpen || !question) return null;

  const handleSelectOption = (idx) => {
    if (completedRef.current || feedback) return;
    const isRight = idx === question.correctIndex;
    if (isRight) {
      completedRef.current = true;
      soundEngine.correct();
      setFeedback({ type: 'correct', chosenIdx: idx, correctZh: question.zh });
      advanceTimerRef.current = setTimeout(() => {
        onCompleteRef.current?.({ reason: 'answered' });
      }, 280);
      return;
    }

    soundEngine.wrong();
    setFeedback({ type: 'wrong', chosenIdx: idx, correctZh: question.zh });
    const nextAttempt = attemptIndex + 1;
    advanceTimerRef.current = setTimeout(() => {
      if (completedRef.current) return;
      const nextQ = buildTagQuizQuestion({
        words,
        studentId,
        isTeacher,
        attemptIndex: nextAttempt,
        excludeWords: usedWordsRef.current
      });
      usedWordsRef.current = [...usedWordsRef.current, nextQ.en];
      setAttemptIndex(nextAttempt);
      setQuestion(nextQ);
      setFeedback(null);
      if (nextQ?.en) speakEnglish(nextQ.en);
    }, 550);
  };

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / MAX_QUIZ_SECONDS) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pointer-events-auto">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border-2 border-rose-500 dark:border-rose-500/80 shadow-2xl overflow-hidden animate-scaleUp">
        {/* Progress Header */}
        <div className="bg-gradient-to-r from-rose-600 to-amber-600 px-4 py-3 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl shrink-0">👻</span>
            <div className="min-w-0">
              <div className="text-sm font-black truncate">
                {isZh ? '單字解凍挑戰（答對立即開追）' : 'Ghost Unlock Vocab'}
              </div>
              <div className="text-[11px] font-bold text-rose-100">
                {isZh
                  ? `Book ${question.book} U${question.lesson}・${question.optionCount} 選 1`
                  : `Book ${question.book} U${question.lesson} · ${question.optionCount} choices`}
              </div>
            </div>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-black/30 font-mono text-xs font-black flex items-center gap-1 shrink-0">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span>{Math.ceil(secondsLeft)}s</span>
          </div>
        </div>

        {/* 10s Bar */}
        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Prompt Word */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-center space-y-2">
            <div className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              {isZh ? '選出正確的中文意思' : 'Pick the matching Chinese meaning'}
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-wide">
                {question.en}
              </span>
              <button
                type="button"
                onClick={() => speakEnglish(question.en)}
                className="p-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 cursor-pointer"
                title={isZh ? '再聽一次' : 'Speak'}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Choices */}
          <div className="grid grid-cols-1 gap-2">
            {question.options.map((optZh, idx) => {
              const isChosen = feedback?.chosenIdx === idx;
              const isAnswer = idx === question.correctIndex;
              let btnStyle = 'bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 border-slate-200 dark:border-slate-700 hover:border-rose-400 text-slate-800 dark:text-white';
              if (feedback) {
                if (isAnswer) {
                  btnStyle = 'bg-emerald-500 border-emerald-400 text-white';
                } else if (isChosen && feedback.type === 'wrong') {
                  btnStyle = 'bg-rose-500 border-rose-400 text-white';
                } else {
                  btnStyle = 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 opacity-60';
                }
              }

              return (
                <button
                  key={`${attemptIndex}-${idx}`}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  disabled={Boolean(feedback)}
                  className={`w-full px-4 py-3 rounded-2xl border-2 font-black text-sm sm:text-base transition-all flex items-center justify-between gap-2 cursor-pointer active:scale-98 ${btnStyle}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-black/10 dark:bg-white/10 text-xs font-mono flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="truncate">{optZh}</span>
                  </span>
                  {feedback && isAnswer && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                  {feedback && isChosen && feedback.type === 'wrong' && <XCircle className="w-5 h-5 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="text-center text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>
              {isZh
                ? '答錯會換題並減少選項（4 → 3 → 2）；滿 10 秒自動開追！'
                : 'Wrong answers swap to fewer choices (4 → 3 → 2); auto-starts at 10s!'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TagQuizModal;
