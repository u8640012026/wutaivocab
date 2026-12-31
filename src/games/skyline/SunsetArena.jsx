import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trophy, X, ArrowLeft, ClipboardList } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { FALLBACK_WORDS } from '../../services/supabase';
import { HonorSubmissionCard } from '../../components/HonorSubmissionCard';
import { arenaDeck, practiceRound } from './vocabulary';
import Game from './Game';
import { cityRace } from './cityRace';
import { solarRace } from '../solar/solarRace';
import { flightRace } from '../flight/flightRace';
import styleCss from './style.css?inline';
import mixerCss from '../flight/mixer.css?inline';
import soundCss from '../flight/sound.css?inline';
import solarCss from '../solar/solar.css?inline';
import journeyCss from '../flight/journey.css?inline';

const FlightGame = lazy(() => import('../flight/Game'));

const VALID_TRACKS = ['city', 'solar', 'flight'];

function resolveTrack(initialTrack, isDailyQuick) {
  let raw = initialTrack;
  if (!raw) {
    try {
      raw = new URLSearchParams(window.location.search).get('track');
    } catch {
      raw = '';
    }
  }
  const normalized = VALID_TRACKS.includes(raw) ? raw : 'city';
  // Daily quick mode always uses a single 3-question track (~32s)
  if (isDailyQuick && normalized === 'flight') return 'city';
  return normalized;
}

function buildRangeText({ settings, deck, qualifyingBook, track, isDailyQuick, isZh }) {
  const trackLabel = isDailyQuick
    ? isZh
      ? '今日冒險快跑 (3題)'
      : 'Daily Quick Race (3Q)'
    : track === 'flight'
      ? isZh
        ? '追日飛行 (20題)'
        : 'Sunset to Space (20Q)'
      : track === 'solar'
        ? isZh
          ? '太陽系之旅 (10題)'
          : 'Solar Run (10Q)'
        : isZh
          ? '夕陽之城 (10題)'
          : 'Sunset City (10Q)';

  if (deck?.alphabet) {
    const gradeText =
      deck.alphaGrade === 2
        ? isZh
          ? '二年級大小寫混合順序'
          : 'G2 Mixed A-z Order'
        : isZh
          ? '一年級大寫順序'
          : 'G1 Uppercase A-Z Order';
    return `${trackLabel} · ${gradeText}`;
  }

  const bookLabel =
    qualifyingBook && qualifyingBook !== 'abc'
      ? isZh
        ? `第 ${qualifyingBook} 冊`
        : `Book ${qualifyingBook}`
      : isZh
        ? '自選範圍'
        : 'Custom Scope';
  const unitsCount = (settings?.selectedUnits || []).length;
  return unitsCount > 0
    ? `${trackLabel} · ${bookLabel} (${unitsCount} ${isZh ? '單元' : 'units'})`
    : `${trackLabel} · ${bookLabel}`;
}

// Keep the racer's full-screen CSS isolated inside Shadow DOM, while rendering
// the site-wide HonorSubmissionCard settlement layer outside Shadow DOM so it
// inherits Tailwind, dark mode, i18n, and StudentContext cleanly.
export default function SunsetArena({
  settings,
  words,
  qualifyingBook = null,
  isWordsLoading = false,
  initialTrack = null,
  onBack,
}) {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const { currentStudent } = useStudent();
  const zh = lang === 'zh-TW';

  const [root, setRoot] = useState(null);
  const [finishData, setFinishData] = useState(null);
  const [isSettlementOpen, setIsSettlementOpen] = useState(false);

  const mount = useCallback((node) => {
    if (node) setRoot(node.shadowRoot || node.attachShadow({ mode: 'open' }));
  }, []);

  const isDailyQuick = Boolean(settings?.dailyAdventureQuick);
  const classic = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('mode') === 'classic';
    } catch {
      return false;
    }
  }, []);

  const track = useMemo(
    () => resolveTrack(initialTrack || settings?.racingTrack, isDailyQuick),
    [initialTrack, settings?.racingTrack, isDailyQuick],
  );
  const isFlight = !isDailyQuick && track === 'flight';
  const questionCount = isDailyQuick ? 3 : isFlight ? 20 : 10;

  const isAbcSelected = (settings?.selectedUnits || []).includes('abc') || Boolean(settings?.alphaMode);
  const effectiveWords = useMemo(
    () => (Array.isArray(words) && words.length > 0 ? words : FALLBACK_WORDS),
    [words],
  );

  const deck = useMemo(
    () =>
      classic
        ? null
        : arenaDeck(effectiveWords, settings, {
            qualifyingBook,
            grade: currentStudent?.grade,
          }),
    [effectiveWords, settings, qualifyingBook, currentStudent?.grade, classic],
  );

  const roundGenerator = useCallback(
    () => practiceRound(deck, questionCount),
    [deck, questionCount],
  );

  const combinedCss = useMemo(() => {
    const parts = [styleCss, mixerCss, soundCss];
    if (track === 'solar' || track === 'flight') parts.push(solarCss);
    if (track === 'flight') parts.push(journeyCss);
    return parts.join('\n');
  }, [track]);

  const handleFinish = useCallback((payload) => {
    setFinishData(payload);
    setIsSettlementOpen(true);
  }, []);

  const handleReset = useCallback(() => {
    setFinishData(null);
    setIsSettlementOpen(false);
  }, []);

  const isAlphabet = Boolean(deck?.alphabet);
  const honorMode = isFlight
    ? isAlphabet
      ? 'sunset-flight-abc'
      : 'sunset-flight'
    : isAlphabet
      ? 'sunset-city-abc'
      : 'sunset-city';
  const honorBook = classic ? null : isAlphabet ? 'abc' : qualifyingBook || null;
  const practiceOnly = Boolean(classic || isDailyQuick || !honorBook);

  const rangeText = useMemo(
    () =>
      buildRangeText({
        settings,
        deck,
        qualifyingBook: honorBook,
        track,
        isDailyQuick,
        isZh: zh,
      }),
    [settings, deck, honorBook, track, isDailyQuick, zh],
  );

  if (!classic && !isAbcSelected && isWordsLoading && (!words || words.length === 0)) {
    return (
      <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950 font-bold text-amber-300 tracking-widest">
        {track === 'flight' ? 'SUNSET TO SPACE' : track === 'solar' ? 'SOLAR RUN' : 'SUNSET CITY'}
      </div>
    );
  }

  if (!classic && !deck) {
    return (
      <section className="fixed inset-0 z-[100] grid place-content-center gap-5 p-5 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white">
        <h1 className="text-2xl font-black">{zh ? '3D 極速賽車' : '3D Word Racing'}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {zh
            ? '目前的範圍沒有足夠的可用單字，請返回重新選課。'
            : 'Please choose a unit with enough vocabulary.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mx-auto rounded-full px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer"
        >
          {zh ? '返回競技殿堂' : 'Back to Arena'}
        </button>
      </section>
    );
  }

  const singleRace = track === 'solar' ? solarRace : cityRace;

  return (
    <>
      <div ref={mount} data-sunset-arena="" data-track={track} className="fixed inset-0 z-[100] bg-slate-950">
        {root &&
          createPortal(
            <>
              <style>{combinedCss}</style>
              <div className={isDark ? 'dark' : ''}>
                {isFlight ? (
                  <Suspense
                    fallback={
                      <div className="loading">
                        {zh ? '載入追日飛行…' : 'LOADING SUNSET TO SPACE'}
                      </div>
                    }
                  >
                    <FlightGame
                      race={flightRace}
                      onBack={onBack}
                      generate={classic ? undefined : roundGenerator}
                      onFinish={handleFinish}
                      onReset={handleReset}
                    />
                  </Suspense>
                ) : (
                  <Game
                    race={singleRace}
                    onBack={onBack}
                    generate={classic ? undefined : roundGenerator}
                    questionCount={questionCount}
                    onFinish={handleFinish}
                    onReset={handleReset}
                  />
                )}
              </div>
            </>,
            root,
          )}
      </div>

      {/* ── Shadow DOM 外層結算系統（支援 Tailwind、深色模式、金幣、排行榜、八冊秘典、每日冒險） ── */}
      {finishData && (
        <>
          {!isSettlementOpen && (
            <button
              type="button"
              onClick={() => setIsSettlementOpen(true)}
              title={zh ? '查看成績結算與金幣獎勵' : 'View Score & Rewards'}
              aria-label={zh ? '查看成績結算與金幣獎勵' : 'View Score & Rewards'}
              className="fixed top-3 right-3 sm:top-4 sm:right-4 z-[125] flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs sm:text-sm shadow-[0_6px_24px_rgba(251,191,36,0.55)] border-2 border-amber-100 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
            >
              <Trophy className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{zh ? '結算領獎' : 'Rewards'}</span>
            </button>
          )}

          <div
            className={`fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm overflow-y-auto ${
              isSettlementOpen ? '' : 'hidden'
            }`}
          >
            <div className="relative w-full max-w-xl my-auto rounded-3xl border border-amber-400/40 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xl p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-black truncate flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
                    <span>
                      {isDailyQuick
                        ? zh
                          ? '今日冒險快跑完成！'
                          : 'Daily Quick Race Complete!'
                        : track === 'flight'
                          ? zh
                            ? '追日飛行・20 題結算'
                            : 'Sunset to Space Summary'
                          : track === 'solar'
                            ? zh
                              ? '太陽系之旅・10 題結算'
                              : 'Solar Run Summary'
                            : zh
                              ? '夕陽之城・10 題結算'
                              : 'Sunset City Summary'}
                    </span>
                  </h2>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {zh
                      ? `答對 ${finishData.correctCount}/${finishData.totalCount} 題 · 終點速度 ${finishData.finalSpeed} · 總分 ${finishData.score}`
                      : `Correct ${finishData.correctCount}/${finishData.totalCount} · Top ${finishData.finalSpeed} · Score ${finishData.score}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSettlementOpen(false)}
                  aria-label={zh ? '收合結算面板' : 'Close summary'}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <HonorSubmissionCard
                mode={honorMode}
                book={honorBook}
                score={finishData.score}
                correctCount={finishData.correctCount}
                totalCount={finishData.totalCount}
                time={finishData.elapsed}
                practiceOnly={practiceOnly}
                rangeText={rangeText}
                reviewWords={finishData.reviewWords}
              />

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsSettlementOpen(false)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm cursor-pointer transition-colors"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>{zh ? '查看覆盤 / 再跑一次' : 'Review / Race Again'}</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{zh ? '返回競技殿堂' : 'Back to Arena'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
