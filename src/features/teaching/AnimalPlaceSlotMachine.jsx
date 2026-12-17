import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Home,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Languages,
  Dices,
  Sparkles,
  Trash2,
  BookOpen,
  Hospital,
  Landmark,
  LibraryBig,
  Mailbox,
  ShoppingBasket,
  Ticket,
  Trees,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { resolveWordVisual } from './data/teachingWordVisuals';

const PLACES = [
  { id: 'bank', name: 'bank', zh: '銀行', Icon: Landmark, prep: 'at the' },
  { id: 'bookstore', name: 'bookstore', zh: '書店', Icon: BookOpen, prep: 'at the' },
  { id: 'hospital', name: 'hospital', zh: '醫院', Icon: Hospital, prep: 'at the' },
  { id: 'library', name: 'library', zh: '圖書館', Icon: LibraryBig, prep: 'at the' },
  { id: 'museum', name: 'museum', zh: '博物館', Icon: Landmark, prep: 'at the' },
  { id: 'park', name: 'park', zh: '公園', Icon: Trees, prep: 'at the' },
  { id: 'post office', name: 'post office', zh: '郵局', Icon: Mailbox, prep: 'at the' },
  { id: 'supermarket', name: 'supermarket', zh: '超市', Icon: ShoppingBasket, prep: 'at the' },
];

const ANIMALS = [
  { id: 'elephant', name: 'elephant', plural: 'elephants', zh: '大象' },
  { id: 'horse', name: 'horse', plural: 'horses', zh: '馬' },
  { id: 'lion', name: 'lion', plural: 'lions', zh: '獅子' },
  { id: 'monkey', name: 'monkey', plural: 'monkeys', zh: '猴子' },
  { id: 'tiger', name: 'tiger', plural: 'tigers', zh: '老虎' },
  { id: 'turtle', name: 'turtle', plural: 'turtles', zh: '烏龜' },
  { id: 'zebra', name: 'zebra', plural: 'zebras', zh: '斑馬' },
  { id: 'koala', name: 'koala', plural: 'koalas', zh: '無尾熊' },
];

function AnimalPicture({ animal, className }) {
  const { image } = resolveWordVisual({ en: animal.name, zh: animal.zh });
  return image && (
    <img src={image} alt="" className={`shrink-0 object-contain mix-blend-multiply dark:mix-blend-screen dark:invert ${className}`} />
  );
}

const NUMBER_WORDS = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];

const LABELS = {
  zh: {
    title: '第五冊動物地點拉霸機',
    subtitle: '隨機抽出 1 個地點與 1～20 隻相同動物',
    backStudio: '回教學館',
    home: '首頁',
    quizOff: '顯示數量',
    quizOn: '猜謎隱藏',
    soundOn: '音效開',
    soundOff: '靜音',
    reelPlace: '地點',
    reelCount: '數量',
    reelAnimal: '動物',
    ready: '準備就緒',
    spinning: '抽籤中...',
    spinBtn: '開始抽題',
    spinAgain: '再抽一次',
    speakBtn: '朗讀句子',
    revealBtn: '揭曉數量',
    stageTitle: '數數看',
    emptyStage: '抽題後顯示動物',
    historyTitle: '最近紀錄',
    clear: '清除',
    noHistory: '尚無抽籤紀錄',
    singularLabel: '單數 (There is)',
    pluralLabel: '複數 (There are)',
    hiddenHint: '數數看有幾隻？',
  },
  en: {
    title: 'Book 5 Animal & Place Slot Machine',
    subtitle: 'Randomly picks 1 place and 1–20 matching animals',
    backStudio: 'Studio',
    home: 'Home',
    quizOff: 'Show Count',
    quizOn: 'Quiz Hidden',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    reelPlace: 'Place',
    reelCount: 'Count',
    reelAnimal: 'Animal',
    ready: 'Ready',
    spinning: 'Spinning...',
    spinBtn: 'SPIN!',
    spinAgain: 'SPIN AGAIN!',
    speakBtn: 'Read Aloud',
    revealBtn: 'Reveal Count',
    stageTitle: 'Animal Stage',
    emptyStage: 'Animals appear after a draw',
    historyTitle: 'Recent Spins',
    clear: 'Clear',
    noHistory: 'No spins yet',
    singularLabel: 'Singular (There is)',
    pluralLabel: 'Plural (There are)',
    hiddenHint: 'How many are there?',
  },
};

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Weighted random count: 1 (~20%), 2..10 (~60%), 11..20 (~20%)
function getWeightedCount() {
  const r = Math.random();
  if (r < 0.20) return 1;
  if (r < 0.80) return Math.floor(Math.random() * 9) + 2;
  return Math.floor(Math.random() * 10) + 11;
}

function buildSentence(place, count, animal, hideCount = false, forSpeech = false) {
  if (hideCount) {
    return `How many ${animal.plural} are ${place.prep} ${place.name}?`;
  }
  const verb = count === 1 ? 'is' : 'are';
  const noun = count === 1 ? animal.name : animal.plural;
  const countText = forSpeech ? (NUMBER_WORDS[count] || String(count)) : String(count);
  return `There ${verb} ${countText} ${noun} ${place.prep} ${place.name}.`;
}

export function AnimalPlaceSlotMachine({ embedded = false, onBack, onHome }) {
  const { lang, setLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const uiLang = lang === 'en' ? 'en' : 'zh';
  const t = LABELS[uiLang];

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [quizMode, setQuizMode] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);

  const [reelPlace, setReelPlace] = useState(PLACES[4]); // museum
  const [reelCountDisplay, setReelCountDisplay] = useState('?');
  const [reelAnimal, setReelAnimal] = useState(ANIMALS[0]); // elephant
  const [reelStatus, setReelStatus] = useState({ place: false, count: false, animal: false });

  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);

  const audioCtxRef = useRef(null);
  const voicesRef = useRef([]);
  const timersRef = useRef([]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices() || [];
    };
    loadVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }
    return undefined;
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const getAudioCtx = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playTick = useCallback(
    (freq = 520, duration = 0.035) => {
      if (!soundEnabled) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    },
    [soundEnabled, getAudioCtx]
  );

  const playLock = useCallback(
    (freq = 660) => {
      if (!soundEnabled) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    },
    [soundEnabled, getAudioCtx]
  );

  const playWinFanfare = useCallback(() => {
    if (!soundEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      const tid = setTimeout(() => playLock(n), idx * 90);
      timersRef.current.push(tid);
    });
  }, [soundEnabled, playLock]);

  const pickRandomVoice = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return { voice: null, targetLang: 'en-US' };
    }
    const voices = voicesRef.current.length
      ? voicesRef.current
      : (window.speechSynthesis.getVoices() || []);
    const norm = (l) => (l || '').replace('_', '-').toLowerCase();
    const usVoices = voices.filter((v) => norm(v.lang) === 'en-us');
    const gbVoices = voices.filter((v) => norm(v.lang) === 'en-gb');
    const anyEnVoices = voices.filter((v) => norm(v.lang).startsWith('en'));

    // 80% US English (male/female), 20% UK English
    const useUS = Math.random() < 0.80;
    const targetLang = useUS ? 'en-US' : 'en-GB';
    const pool = useUS
      ? (usVoices.length ? usVoices : anyEnVoices)
      : (gbVoices.length ? gbVoices : anyEnVoices);

    const voice = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    return { voice, targetLang };
  }, []);

  const speakSentence = useCallback(() => {
    if (!current || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const showCount = !quizMode || revealed;
    const text = buildSentence(current.place, current.count, current.animal, !showCount, true);
    const utter = new SpeechSynthesisUtterance(text);
    const { voice, targetLang } = pickRandomVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = targetLang;
    }
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  }, [current, quizMode, revealed, pickRandomVoice]);

  const handleSpin = useCallback(() => {
    if (spinning) return;
    clearAllTimers();
    setSpinning(true);
    setRevealed(!quizMode);
    setLeverPulled(true);

    const leverTid = setTimeout(() => setLeverPulled(false), 320);
    timersRef.current.push(leverTid);

    const finalPlace = pickRandom(PLACES);
    const finalCount = getWeightedCount();
    const finalAnimal = pickRandom(ANIMALS);

    let lockPlace = false;
    let lockCount = false;
    setReelStatus({ place: true, count: true, animal: true });

    const intervalId = setInterval(() => {
      if (!lockPlace) setReelPlace(pickRandom(PLACES));
      if (!lockCount) setReelCountDisplay(String(Math.floor(Math.random() * 20) + 1));
      setReelAnimal(pickRandom(ANIMALS));
      playTick(480 + Math.random() * 180, 0.035);
    }, 75);
    timersRef.current.push(intervalId);

    const t1 = setTimeout(() => {
      lockPlace = true;
      setReelPlace(finalPlace);
      setReelStatus((prev) => ({ ...prev, place: false }));
      playLock(587.33);
    }, 650);

    const t2 = setTimeout(() => {
      lockCount = true;
      const showCount = !quizMode;
      setReelCountDisplay(showCount ? String(finalCount) : '?');
      setReelStatus((prev) => ({ ...prev, count: false }));
      playLock(698.46);
    }, 1100);

    const t3 = setTimeout(() => {
      clearInterval(intervalId);
      setReelAnimal(finalAnimal);
      setReelStatus({ place: false, count: false, animal: false });
      const res = { place: finalPlace, count: finalCount, animal: finalAnimal };
      setCurrent(res);
      setHistory((prev) => [res, ...prev].slice(0, 8));
      setSpinning(false);
      playWinFanfare();
    }, 1550);

    timersRef.current.push(t1, t2, t3);
  }, [spinning, quizMode, clearAllTimers, playTick, playLock, playWinFanfare]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !['BUTTON', 'INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        handleSpin();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSpin]);

  const showCount = !quizMode || revealed;
  const activeCountDisplay = spinning
    ? reelCountDisplay
    : current
    ? (showCount ? String(current.count) : '?')
    : '?';

  const countSubLabel = spinning
    ? '...'
    : current
    ? (showCount ? (current.count === 1 ? t.singularLabel : t.pluralLabel) : t.hiddenHint)
    : t.ready;

  const sentenceText = spinning
    ? t.spinning
    : current
    ? buildSentence(current.place, current.count, current.animal, !showCount, false)
    : '';

  return (
    <div
      className={
        embedded
          ? 'flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-3 sm:p-5'
          : 'min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-3 sm:p-6'
      }
    >
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            {!embedded && onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.backStudio}</span>
              </button>
            )}
            {!embedded && onHome && (
              <button
                type="button"
                onClick={onHome}
                className="p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                title={t.home}
              >
                <Home className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black tracking-tight flex items-center gap-1.5 truncate">
                <Ticket aria-hidden="true" className="size-5" strokeWidth={1.65} />
                <span className="truncate">{t.title}</span>
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !quizMode;
                setQuizMode(next);
                setRevealed(!next);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                quizMode
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {quizMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{quizMode ? t.quizOn : t.quizOff}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
              title={soundEnabled ? t.soundOn : t.soundOff}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-500" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              <span className="hidden sm:inline">{soundEnabled ? t.soundOn : t.soundOff}</span>
            </button>

            {!embedded && (
              <>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Toggle theme"
                >
                  {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
                </button>
                <button
                  type="button"
                  onClick={() => setLang(uiLang === 'zh' ? 'en' : 'zh-TW')}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{uiLang === 'zh' ? 'EN' : '中'}</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Slot Machine Cabinet */}
        <section className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-stretch gap-3 sm:gap-4">
            {/* 3 Reels */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
              {/* Place Reel */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 flex flex-col items-center justify-center min-h-[120px]">
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                  {t.reelPlace}
                </span>
                <div className={`flex flex-col items-center text-center transition-transform ${reelStatus.place ? 'animate-pulse scale-95' : ''}`}>
                  <reelPlace.Icon aria-hidden="true" className="mb-1.5 size-9 text-teal-700 dark:text-teal-300 sm:size-11" strokeWidth={1.5} />
                  <div className="text-sm sm:text-base font-extrabold capitalize">
                    {uiLang === 'zh' ? `${reelPlace.name} (${reelPlace.zh})` : reelPlace.name}
                  </div>
                </div>
              </div>

              {/* Count Reel */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 flex flex-col items-center justify-center min-h-[120px]">
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                  {t.reelCount}
                </span>
                <div className={`flex flex-col items-center text-center transition-transform ${reelStatus.count ? 'animate-pulse scale-95' : ''}`}>
                  <div className="text-4xl sm:text-5xl font-black tabular-nums text-amber-600 dark:text-amber-400 leading-none mb-1.5">
                    {activeCountDisplay}
                  </div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {countSubLabel}
                  </div>
                </div>
              </div>

              {/* Animal Reel */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 flex flex-col items-center justify-center min-h-[120px]">
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                  {t.reelAnimal}
                </span>
                <div className={`flex flex-col items-center text-center transition-transform ${reelStatus.animal ? 'animate-pulse scale-95' : ''}`}>
                  <AnimalPicture animal={reelAnimal} className="mb-1.5 size-10 text-teal-700 dark:text-teal-300 sm:size-12" />
                  <div className="text-sm sm:text-base font-extrabold capitalize">
                    {uiLang === 'zh' ? `${reelAnimal.name} (${reelAnimal.zh})` : reelAnimal.name}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Lever */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              aria-label="Pull lever to spin"
              className="hidden sm:flex flex-col items-center justify-end w-12 pb-2 pt-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 group disabled:opacity-60"
            >
              <div
                className={`flex flex-col items-center transition-transform duration-300 origin-bottom ${
                  leverPulled ? 'scale-y-50 translate-y-4' : ''
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-rose-500 border-2 border-rose-300 shadow-sm group-hover:scale-110 transition-transform" />
                <div className="w-2 h-14 bg-slate-400 dark:bg-slate-600 rounded-b-full" />
              </div>
              <div className="w-6 h-3 rounded bg-slate-300 dark:bg-slate-700 mt-0.5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="w-full sm:w-auto sm:min-w-[240px] px-7 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-black text-base sm:text-lg shadow-sm active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Dices className="w-5 h-5" />
              <span>{spinning ? t.spinning : current ? t.spinAgain : t.spinBtn}</span>
            </button>

            <button
              type="button"
              onClick={speakSentence}
              disabled={!current || spinning}
              className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-sm transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Volume2 className="w-4 h-4 text-indigo-500" />
              <span>{t.speakBtn}</span>
            </button>
          </div>
        </section>

        {/* Sentence Banner */}
        {current && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <p className="text-sm sm:text-base font-bold tracking-wide">{sentenceText}</p>
            </div>
            {quizMode && !revealed && !spinning && (
              <button
                type="button"
                onClick={() => {
                  setRevealed(true);
                  playLock(880);
                }}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
              >
                {t.revealBtn}
              </button>
            )}
          </section>
        )}

        {/* Generated Animals Stage */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              {current && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <current.place.Icon aria-hidden="true" className="size-3.5" />
                  {current.place.name}
                  {uiLang === 'zh' ? ` (${current.place.zh})` : ''}
                </span>
              )}
              <span>{t.stageTitle}</span>
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {current ? (showCount ? `${current.count} / 20` : '? / 20') : '0 / 20'}
            </span>
          </div>

          <div className="min-h-[150px] rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 sm:p-4 flex items-center justify-center">
            {!current ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center">{t.emptyStage}</p>
            ) : (
              <div className="w-full grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-3 place-items-center">
                {Array.from({ length: current.count }).map((_, idx) => (
                  <div
                    key={`${current.animal.id}-${idx}-${current.count}`}
                    className="w-full aspect-square max-w-[74px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col items-center justify-center select-none shadow-xs animate-fadeIn"
                    style={{ animationDelay: `${Math.min(idx * 35, 600)}ms` }}
                  >
                    <AnimalPicture animal={current.animal} className="size-8 text-teal-700 dark:text-teal-300 sm:size-11" />
                    <span className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-1">
                      {showCount ? `#${idx + 1}` : '•'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent History */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.historyTitle}
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t.clear}</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
            {history.length === 0 ? (
              <span>{t.noHistory}</span>
            ) : (
              history.map((h, i) => (
                <span
                  key={`${h.place.id}-${h.animal.id}-${h.count}-${i}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                >
                  <h.place.Icon aria-hidden="true" className="size-3.5" />
                  {h.place.name} · {h.count} × {h.animal.name}
                </span>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default AnimalPlaceSlotMachine;
