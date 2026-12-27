import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  Volume2,
  Turtle,
  ShoppingBag,
  Store,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Minus,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { soundEngine } from '../../services/audio';
import {
  SHELF_CATEGORIES,
  MART_ITEMS,
  MART_ITEM_MAP,
  MART_MANAGER,
  generateMartOrder,
  formatItemQtyEn,
} from './wutaiMartData';
import './wutaiMart.css';

/**
 * 台灣百合品牌小徽章（集中放在店內貨架燈箱、帆布袋、收據與空白木牌）
 */
function WutaiLilyBadge({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="16" fill="#1F5E43" fillOpacity="0.16" />
      <path d="M18 5C14.8 9.2 14.5 13.5 18 17.5C21.5 13.5 21.2 9.2 18 5Z" fill="#FFFDF7" stroke="#1F5E43" strokeWidth="1.2" />
      <path d="M6.5 15.5C9.5 12.2 13.8 12.5 17.5 17.5C13 18.8 9 18.8 6.5 15.5Z" fill="#FFFDF7" stroke="#1F5E43" strokeWidth="1.2" />
      <path d="M29.5 15.5C26.5 12.2 22.2 12.5 18.5 17.5C23 18.8 27 18.8 29.5 15.5Z" fill="#FFFDF7" stroke="#1F5E43" strokeWidth="1.2" />
      <path d="M10.5 26.8C11.2 22.2 13.8 19.6 18 18C16.5 22.5 14 25.8 10.5 26.8Z" fill="#FFFDF7" stroke="#1F5E43" strokeWidth="1.2" />
      <path d="M25.5 26.8C24.8 22.2 22.2 19.6 18 18C19.5 22.5 22 25.8 25.5 26.8Z" fill="#FFFDF7" stroke="#1F5E43" strokeWidth="1.2" />
      <circle cx="18" cy="17.8" r="2.2" fill="#F2B632" />
      <circle cx="15.7" cy="16.2" r="0.9" fill="#C84B31" />
      <circle cx="20.3" cy="16.2" r="0.9" fill="#C84B31" />
    </svg>
  );
}

const DIFFICULTIES = [
  { id: 'easy', labelZh: '初階', labelEn: 'Easy' },
  { id: 'normal', labelZh: '進階', labelEn: 'Normal' },
  { id: 'challenge', labelZh: '聽力', labelEn: 'Audio' },
];

export default function WutaiMartGame({ onBack, onHideHeader }) {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const isZh = lang === 'zh-TW';

  const [scene, setScene] = useState('counter'); // 'counter' | 'shelves'
  const [difficulty, setDifficulty] = useState('easy');
  const [order, setOrder] = useState(() => generateMartOrder('easy'));
  const [customerPhase, setCustomerPhase] = useState('enter'); // 'enter' | 'idle' | 'exit'
  const [activeCategory, setActiveCategory] = useState(SHELF_CATEGORIES[0].id);
  const [basket, setBasket] = useState({}); // { [itemId]: qty }
  const [pushVersions, setPushVersions] = useState({}); // { [itemId]: number } triggers push-forward animation
  const [flyingItems, setFlyingItems] = useState([]);
  const [bagBouncing, setBagBouncing] = useState(false);
  const [bagPlusKey, setBagPlusKey] = useState(0);
  const [orderExpanded, setOrderExpanded] = useState(true);
  const [revealChallengeText, setRevealChallengeText] = useState(false);
  const [feedback, setFeedback] = useState(null); // null | { ok: boolean, lines: [], coinsEarned: number }
  const [servedCount, setServedCount] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [showManagerIntro, setShowManagerIntro] = useState(true);

  const bagRef = useRef(null);
  const timersRef = useRef([]);

  const scheduleTimer = useCallback((fn, ms) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    if (onHideHeader) onHideHeader(true);
    return () => {
      if (onHideHeader) onHideHeader(false);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [onHideHeader]);

  const speakOrder = useCallback((targetOrder, slow = false) => {
    if (!targetOrder?.speech) return;
    try {
      soundEngine.speak(targetOrder.speech, slow ? { rate: 0.78 } : { rate: 0.96 });
    } catch {
      // ignore TTS failure on unsupported browsers
    }
  }, []);

  const announceCustomerArrival = useCallback((nextOrder) => {
    try {
      soundEngine.classroomDingDong();
    } catch {
      // ignore
    }
    setCustomerPhase('enter');
    scheduleTimer(() => {
      setCustomerPhase('idle');
      speakOrder(nextOrder, false);
    }, 760);
  }, [scheduleTimer, speakOrder]);

  const startNextCustomer = useCallback((nextDifficulty = difficulty) => {
    const nextOrder = generateMartOrder(nextDifficulty, order?.customer?.id);
    setOrder(nextOrder);
    setBasket({});
    setFeedback(null);
    setRevealChallengeText(false);
    setScene('counter');
    announceCustomerArrival(nextOrder);
  }, [difficulty, order?.customer?.id, announceCustomerArrival]);

  const handleStartShift = () => {
    setShowManagerIntro(false);
    announceCustomerArrival(order);
  };

  const handleDifficultyChange = (nextDiff) => {
    if (nextDiff === difficulty) return;
    try {
      soundEngine.click();
    } catch {
      // ignore
    }
    setDifficulty(nextDiff);
    if (!showManagerIntro) {
      startNextCustomer(nextDiff);
    } else {
      setOrder(generateMartOrder(nextDiff));
    }
  };

  const currentShelfItems = useMemo(
    () => MART_ITEMS.filter((it) => it.category === activeCategory),
    [activeCategory]
  );

  const currentCategoryObj = useMemo(
    () => SHELF_CATEGORIES.find((c) => c.id === activeCategory) || SHELF_CATEGORIES[0],
    [activeCategory]
  );

  const totalBasketCount = useMemo(
    () => Object.values(basket).reduce((acc, n) => acc + n, 0),
    [basket]
  );

  const basketEntries = useMemo(
    () =>
      Object.entries(basket)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ item: MART_ITEM_MAP[id], qty }))
        .filter((entry) => Boolean(entry.item)),
    [basket]
  );

  const handlePickItem = (item, event) => {
    // 1. Trigger crisp sound & TTS outside state updater
    try {
      soundEngine.blockPop();
      soundEngine.speak(item.en, { rate: 1.0 });
    } catch {
      // ignore
    }

    // 2. Compute parabolic trajectory from tapped card to canvas tote bag
    const cardRect = event.currentTarget.getBoundingClientRect();
    const bagRect = bagRef.current?.getBoundingClientRect();
    if (bagRect) {
      const startX = cardRect.left + cardRect.width / 2 - 22;
      const startY = cardRect.top + cardRect.height / 2 - 22;
      const targetX = bagRect.left + bagRect.width / 2 - 22;
      const targetY = bagRect.top + bagRect.height / 2 - 22;
      const flyId = `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setFlyingItems((prev) => [
        ...prev,
        {
          id: flyId,
          emoji: item.emoji,
          left: startX,
          top: startY,
          dx: targetX - startX,
          dy: targetY - startY,
        },
      ]);

      scheduleTimer(() => {
        setFlyingItems((prev) => prev.filter((f) => f.id !== flyId));
        setBagBouncing(true);
        setBagPlusKey((k) => k + 1);
        scheduleTimer(() => setBagBouncing(false), 360);
      }, 520);
    } else {
      setBagBouncing(true);
      setBagPlusKey((k) => k + 1);
      scheduleTimer(() => setBagBouncing(false), 360);
    }

    // 3. Pure state updates: add to basket + advance push-shelf animation version
    setBasket((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] || 0) + 1,
    }));
    setPushVersions((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] || 0) + 1,
    }));
  };

  const handleRemoveOne = (itemId) => {
    try {
      soundEngine.click();
    } catch {
      // ignore
    }
    setBasket((prev) => {
      const nextQty = (prev[itemId] || 0) - 1;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handleSwitchCategory = (catId) => {
    if (catId === activeCategory) return;
    try {
      soundEngine.click();
    } catch {
      // ignore
    }
    setActiveCategory(catId);
  };

  const handleGoToShelves = () => {
    try {
      soundEngine.blockSnap(1);
    } catch {
      // ignore
    }
    setFeedback(null);
    setScene('shelves');
  };

  const handleBackToCounter = () => {
    try {
      soundEngine.blockSnap(0);
    } catch {
      // ignore
    }
    setScene('counter');
  };

  const handleHandOver = () => {
    const requiredMap = {};
    order.items.forEach(({ item, qty }) => {
      requiredMap[item.id] = qty;
    });

    const lines = [];
    let allOk = true;

    order.items.forEach(({ item, qty }) => {
      const got = basket[item.id] || 0;
      if (got === qty) {
        lines.push({ item, status: 'ok', got, expected: qty });
      } else if (got < qty) {
        allOk = false;
        lines.push({ item, status: 'missing', got, expected: qty });
      } else {
        allOk = false;
        lines.push({ item, status: 'extra', got, expected: qty });
      }
    });

    Object.entries(basket).forEach(([id, got]) => {
      if (got > 0 && !requiredMap[id] && MART_ITEM_MAP[id]) {
        allOk = false;
        lines.push({ item: MART_ITEM_MAP[id], status: 'wrong', got, expected: 0 });
      }
    });

    if (allOk) {
      const earned = difficulty === 'easy' ? 5 : difficulty === 'normal' ? 8 : 12;
      try {
        soundEngine.correct();
        soundEngine.classroomSparkle();
        soundEngine.speak('Thank you so much!', { rate: 1.0 });
      } catch {
        // ignore
      }
      setServedCount((c) => c + 1);
      setSessionCoins((c) => c + earned);
      setFeedback({ ok: true, lines, coinsEarned: earned });
    } else {
      try {
        soundEngine.wrong();
        soundEngine.hintPing();
      } catch {
        // ignore
      }
      setFeedback({ ok: false, lines, coinsEarned: 0 });
    }
  };

  const handleNextAfterSuccess = () => {
    setCustomerPhase('exit');
    scheduleTimer(() => {
      startNextCustomer(difficulty);
    }, 460);
  };

  const showHintEmoji = difficulty === 'easy' || (difficulty === 'challenge' && revealChallengeText);
  const showHintZh = difficulty === 'easy';
  const hideOrderWords = difficulty === 'challenge' && !revealChallengeText;

  const activePortrait = showManagerIntro ? MART_MANAGER : order.customer;
  const framingKey = activePortrait?.framing || 'tall';
  // Doorway sky opening starts at y=29.9%; counter back lip sits at y=76.7% (23.3% from bottom).
  // Keep every customer head comfortably below y=36% with lower body tucked behind the counter lip.
  const portraitBox =
    framingKey === 'bust'
      ? { bottom: '18%', height: '41%' } // top=41%, hides bottom 13% behind counter
      : framingKey === 'mid'
      ? { bottom: '14%', height: '49%' } // top=37%, hides bottom 19% behind counter
      : { bottom: '6%', height: '58%' }; // top=36%, hides bottom 30% behind counter (waist cut)

  return (
    <div className="relative w-full h-[100dvh] flex flex-col overflow-hidden bg-[#2b2016] dark:bg-slate-950 text-slate-800 dark:text-slate-100 select-none">
      {/* Slim Top Bar: floating glass over ceiling on counter scene, compact docked bar on shelves */}
      <div
        className={`z-40 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 ${
          scene === 'counter'
            ? 'absolute top-2 inset-x-0 pointer-events-none'
            : 'relative bg-[#FAF5EA]/95 dark:bg-slate-900/95 border-b border-amber-200/80 dark:border-slate-700/80 backdrop-blur-sm shrink-0'
        }`}
      >
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0 px-2 py-1 rounded-2xl bg-[#FAF5EA]/90 dark:bg-slate-900/90 border border-amber-200/90 dark:border-slate-700/80 backdrop-blur-md shadow-md">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer shrink-0"
            aria-label={isZh ? '返回' : 'Back'}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isZh ? '返回' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0 sm:pr-1">
            <WutaiLilyBadge className="w-6 h-6 shrink-0" />
            <span className="hidden min-[430px]:inline text-xs sm:text-sm font-black tracking-tight text-[#1F5E43] dark:text-emerald-300 whitespace-nowrap">
              Wutai Mart
            </span>
          </div>
        </div>

        {/* Single-row Difficulty pills (works on mobile too without a 2nd strip!) */}
        <div className="pointer-events-auto flex items-center gap-0.5 p-0.5 sm:p-1 rounded-2xl bg-[#FAF5EA]/90 dark:bg-slate-900/90 border border-amber-200/90 dark:border-slate-700/80 backdrop-blur-md shadow-md">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleDifficultyChange(d.id)}
              className={`px-2 sm:px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-black transition cursor-pointer whitespace-nowrap ${
                difficulty === d.id
                  ? 'bg-[#1F5E43] text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700'
              }`}
            >
              {isZh ? d.labelZh : d.labelEn}
            </button>
          ))}
        </div>

        {/* Session stats */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 rounded-2xl bg-[#FAF5EA]/90 dark:bg-slate-900/90 border border-amber-200/90 dark:border-slate-700/80 backdrop-blur-md shadow-md shrink-0">
          <div className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-xl bg-emerald-100/90 dark:bg-emerald-950/70 text-[11px] sm:text-xs font-black text-emerald-900 dark:text-emerald-200">
            <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{servedCount}</span>
          </div>
          <div className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-xl bg-amber-100/90 dark:bg-amber-950/70 text-[11px] sm:text-xs font-black text-amber-900 dark:text-amber-200">
            <span>🪙</span>
            <span>{sessionCoins}</span>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════
          SCENE 1: Full-Bleed First-Person Clerk Counter (前台點單櫃檯)
          ════════════════════════════════════════════════════════════════ */}
      {scene === 'counter' && (
        <div className="wm-counter-scene relative flex-1 w-full h-full overflow-hidden">
          {/* Locked 16:9 cover stage: Layer 0 (bg) + sign + Layer 1 (customer) + Layer 2 (counter mask) stay 100% pixel-aligned */}
          <div className="wm-cover-stage">
            {/* Layer 0: Counter POV background (CSS twilight filter in Dark Mode, 0 extra quota) */}
            <img
              src="/assets/wutai-mart/counter_day.jpg"
              alt="Wutai Mart counter"
              className={`absolute inset-0 w-full h-full block transition-all duration-500 ${
                isDark ? 'brightness-[0.58] contrast-[1.08] saturate-[0.88]' : ''
              }`}
              draggable={false}
            />

            {/* Subtle ambient night glow overlay */}
            {isDark && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 50% 24%, rgba(242, 182, 50, 0.22) 0%, rgba(15, 23, 42, 0.42) 60%, rgba(15, 23, 42, 0.68) 100%)',
                }}
              />
            )}

            {/* Dynamic i18n sign text printed directly onto the blank wooden plaque (x=42.1..57.8%, y=5.6..14.3%) */}
            <div className="absolute left-[42.1%] top-[5.6%] w-[15.7%] h-[8.7%] flex items-center justify-center gap-1 z-10 pointer-events-none">
              <WutaiLilyBadge className="hidden sm:block w-[16%] max-w-[26px] aspect-square shrink-0" />
              <div className="flex flex-col items-center leading-none text-[#422713] dark:text-amber-100 drop-shadow-[0_1px_0_rgba(255,245,220,0.45)]">
                <span className="text-[clamp(10px,1.25cqw,18px)] font-black tracking-wide whitespace-nowrap">
                  {isZh ? '霧臺商號' : 'Wutai Mart'}
                </span>
                {isZh && (
                  <span className="hidden sm:block text-[clamp(7px,0.72cqw,11px)] font-extrabold tracking-widest opacity-85 whitespace-nowrap">
                    WUTAI MART
                  </span>
                )}
              </div>
            </div>

            {/* Layer 1: Customer stands right behind the counter back lip (y = 76.7% from top / 23.3% from bottom) */}
            <div
              className="absolute inset-x-0 flex justify-center items-end z-10 pointer-events-none"
              style={portraitBox}
            >
              <img
                key={showManagerIntro ? 'manager-intro' : order.id}
                src={activePortrait.src}
                alt={isZh ? activePortrait.nameZh : activePortrait.nameEn}
                className={`h-full w-auto max-w-[88vw] object-contain object-bottom drop-shadow-[0_10px_22px_rgba(0,0,0,0.26)] ${
                  showManagerIntro
                    ? 'wm-customer-idle'
                    : customerPhase === 'enter'
                    ? 'wm-customer-enter'
                    : customerPhase === 'exit'
                    ? 'wm-customer-exit'
                    : 'wm-customer-idle'
                }`}
                draggable={false}
              />
            </div>

            {/* Layer 2: Solid foreground wooden counter slice (exact lip y = 580/756 = 76.7%) masks customer lower body cleanly */}
            <img
              src="/assets/wutai-mart/counter_day.jpg"
              alt=""
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full block z-20 pointer-events-none transition-all duration-500 ${
                isDark ? 'brightness-[0.62] contrast-[1.06] saturate-[0.9]' : ''
              }`}
              style={{ clipPath: 'inset(76.7% 0 0 0)' }}
              draggable={false}
            />
          </div>

          {/* Manager Welcome Card — compact, resting right on the wooden counter */}
          {showManagerIntro && (
            <div className="absolute inset-x-0 bottom-2.5 sm:bottom-4 z-30 flex justify-center px-3">
              <div className="w-full max-w-2xl rounded-2xl sm:rounded-3xl bg-[#FAF5EA]/95 dark:bg-slate-900/95 border-2 border-[#1F5E43]/40 dark:border-emerald-700/70 shadow-2xl px-4 py-3 sm:px-5 sm:py-3.5 backdrop-blur-md flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-[#1F5E43] text-white shrink-0">
                      {isZh ? MART_MANAGER.nameZh : MART_MANAGER.nameEn}
                    </span>
                    <span className="text-[11px] font-bold text-amber-800/85 dark:text-amber-300/85 truncate">
                      {isZh ? '歡迎來到 Wutai Mart（原型測試・不更動雲端金幣）' : 'Welcome to Wutai Mart (Prototype · local coins)'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-snug">
                    {isZh
                      ? '聽「叮咚」門鈴後，客人從左邊來到櫃檯點單！轉身去 7 面 2.5D 貨架拿齊商品與數量，再回來交付就過關囉。'
                      : 'Listen for the chime! Customers slide in to order. Pick the exact items from 7 back-room shelves, then hand them over!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartShift}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#1F5E43] to-emerald-600 hover:from-[#184b35] hover:to-emerald-700 text-white text-sm sm:text-base font-black shadow-lg active:scale-95 transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isZh ? '開店接單！' : 'Open Shop!'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Active Customer Speech Bubble — sleek counter-resting bar */}
          {!showManagerIntro && !feedback && (
            <div className="absolute inset-x-0 bottom-2 sm:bottom-3.5 z-30 flex justify-center px-2.5 sm:px-4">
              <div className="w-full max-w-4xl rounded-2xl sm:rounded-3xl bg-[#FAF5EA]/95 dark:bg-slate-900/95 border-2 border-amber-300/90 dark:border-amber-600/60 shadow-2xl px-3.5 py-2.5 sm:px-5 sm:py-3 backdrop-blur-md">
                <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-[#C84B31] text-white shrink-0">
                          {isZh ? order.customer.nameZh : order.customer.nameEn}
                        </span>
                        <p
                          className={`hidden sm:block text-sm font-black leading-snug text-slate-900 dark:text-white ${
                            hideOrderWords ? 'blur-sm select-none' : ''
                          }`}
                        >
                          “{order.speech}”
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {difficulty === 'challenge' && (
                          <button
                            type="button"
                            onClick={() => setRevealChallengeText((v) => !v)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                            title={isZh ? '提示' : 'Hint'}
                          >
                            {revealChallengeText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => speakOrder(order, false)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#1F5E43] text-white text-[11px] font-bold hover:bg-[#174833] transition cursor-pointer"
                          title={isZh ? '重聽訂單' : 'Replay order'}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{isZh ? '重聽' : 'Listen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakOrder(order, true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-bold hover:bg-amber-600 transition cursor-pointer"
                          title={isZh ? '慢速播放' : 'Slow speech'}
                        >
                          <Turtle className="w-3.5 h-3.5" />
                          <span>0.78×</span>
                        </button>
                      </div>
                    </div>

                    {/* Mobile full-width wrapping order sentence */}
                    <p
                      className={`sm:hidden text-[13px] font-black leading-snug text-slate-900 dark:text-white mb-1.5 ${
                        hideOrderWords ? 'blur-sm select-none' : ''
                      }`}
                    >
                      “{order.speech}”
                    </p>

                    {/* Structured item chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {order.items.map(({ item, qty }) => (
                        <div
                          key={item.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black shadow-xs"
                        >
                          {showHintEmoji && <span className="text-sm">{item.emoji}</span>}
                          <span className="text-[#C84B31] dark:text-amber-400">×{qty}</span>
                          <span className={hideOrderWords ? 'blur-sm' : ''}>
                            {formatItemQtyEn(item, qty).replace(/^[a-z]+\s/, '')}
                          </span>
                          {showHintZh && (
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              {item.zh}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleGoToShelves}
                      className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-[#1F5E43] to-emerald-600 hover:from-[#184b35] hover:to-emerald-700 text-white text-xs sm:text-sm font-black shadow-md active:scale-95 transition cursor-pointer whitespace-nowrap"
                    >
                      <Store className="w-4 h-4" />
                      <span>
                        {totalBasketCount > 0
                          ? isZh
                            ? '繼續去拿'
                            : 'Shelves'
                          : isZh
                          ? '接單去拿！'
                          : 'Accept & Pick'}
                      </span>
                    </button>

                    {totalBasketCount > 0 && (
                      <button
                        type="button"
                        onClick={handleHandOver}
                        className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs sm:text-sm font-black shadow-md active:scale-95 transition cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>
                          {isZh ? `交付結帳（${totalBasketCount} 件）` : `Hand Over (${totalBasketCount})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Checkout Verification / Wutai Mart Lily Receipt */}
          {feedback && (
            <div className="absolute inset-0 z-30 flex items-end sm:items-center justify-center p-3 sm:p-5 bg-slate-950/35 backdrop-blur-[2px]">
              <div className="w-full max-w-md rounded-3xl bg-[#FAF5EA] dark:bg-slate-900 border-2 border-[#1F5E43]/40 dark:border-emerald-700 shadow-2xl overflow-hidden">
                <div className="h-2.5 wm-diamond-ribbon" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-dashed border-slate-300 dark:border-slate-700">
                    <div className="flex items-center gap-2">
                      <WutaiLilyBadge className="w-7 h-7" />
                      <div>
                        <div className="text-base font-black text-[#1F5E43] dark:text-emerald-300">
                          {feedback.ok
                            ? isZh
                              ? '完美交付！'
                              : 'Order Complete!'
                            : isZh
                            ? '再核對一下喔'
                            : 'Almost There!'}
                        </div>
                        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          Wutai Mart · {isZh ? '小收據' : 'Receipt'}
                        </div>
                      </div>
                    </div>
                    {feedback.ok && (
                      <div className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-xs font-black text-amber-800 dark:text-amber-300">
                        +🪙 {feedback.coinsEarned}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 mb-4 max-h-48 overflow-y-auto pr-1">
                    {feedback.lines.map((line) => (
                      <div
                        key={`${line.item.id}-${line.status}`}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold ${
                          line.status === 'ok'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg">{line.item.emoji}</span>
                          <span className="truncate">
                            {line.item.en} {isZh ? `(${line.item.zh})` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 text-[11px] sm:text-xs font-black">
                          {line.status === 'ok' && (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>{line.got}/{line.expected}</span>
                            </>
                          )}
                          {line.status === 'missing' && (
                            <>
                              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                              <span>{isZh ? `少 ${line.expected - line.got}` : `Need ${line.expected - line.got}`}</span>
                            </>
                          )}
                          {line.status === 'extra' && (
                            <>
                              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              <span>{isZh ? `多 ${line.got - line.expected}` : `+${line.got - line.expected} extra`}</span>
                            </>
                          )}
                          {line.status === 'wrong' && (
                            <>
                              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              <span>{isZh ? `不用這個 (×${line.got})` : `Wrong (×${line.got})`}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {feedback.ok ? (
                      <button
                        type="button"
                        onClick={handleNextAfterSuccess}
                        className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#1F5E43] to-emerald-600 hover:from-[#184b35] hover:to-emerald-700 text-white text-sm sm:text-base font-black shadow-md active:scale-95 transition cursor-pointer"
                      >
                        {isZh ? '迎接下一位客人！' : 'Next Customer!'}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleGoToShelves}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-[#1F5E43] text-white text-sm font-black shadow-md active:scale-95 transition cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{isZh ? '回去調整' : 'Adjust Bag'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedback(null)}
                          className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer"
                        >
                          {isZh ? '關閉' : 'Close'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          SCENE 2: 7 Balanced 2.5D Push-Shelf Stockroom (後場推進式貨架)
          ════════════════════════════════════════════════════════════════ */}
      {scene === 'shelves' && (
        <div className="relative flex-1 flex flex-col min-h-0 bg-gradient-to-b from-[#f3ead8] via-[#efe3ca] to-[#e4d2b1] dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
          {/* Compact Sticky Order Reminder */}
          <div className="px-3 sm:px-5 pt-2.5 pb-1.5 shrink-0">
            <div className="rounded-2xl bg-[#FAF5EA] dark:bg-slate-800/95 border border-amber-300/80 dark:border-amber-700/60 shadow-sm px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOrderExpanded((v) => !v)}
                  className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                >
                  <img
                    src={order.customer.src}
                    alt={isZh ? order.customer.nameZh : order.customer.nameEn}
                    className="w-7 h-7 rounded-full object-cover object-top border border-amber-400 bg-amber-50 shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                    {isZh ? `${order.customer.nameZh} 的訂單` : `${order.customer.nameEn}'s Order`}
                  </span>
                  {orderExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakOrder(order, false)}
                    className="p-1.5 rounded-xl bg-[#1F5E43] text-white hover:bg-[#184b35] cursor-pointer"
                    title={isZh ? '重聽訂單' : 'Replay order'}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => speakOrder(order, true)}
                    className="px-2 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-black hover:bg-amber-600 cursor-pointer"
                  >
                    0.78×
                  </button>
                </div>
              </div>

              {orderExpanded && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {order.items.map(({ item, qty }) => {
                    const got = basket[item.id] || 0;
                    const done = got === qty;
                    return (
                      <div
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-black ${
                          done
                            ? 'bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-400 text-emerald-900 dark:text-emerald-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {showHintEmoji && <span>{item.emoji}</span>}
                        <span className={hideOrderWords ? 'blur-sm' : ''}>{item.en}</span>
                        {showHintZh && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">({item.zh})</span>
                        )}
                        <span className={done ? 'text-emerald-700 dark:text-emerald-300' : 'text-[#C84B31] dark:text-amber-400'}>
                          {got}/{qty}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 7 Shelf Category Tabs */}
          <div className="flex items-center gap-1.5 px-3 sm:px-5 py-1.5 overflow-x-auto no-scrollbar shrink-0">
            {SHELF_CATEGORIES.map((cat) => {
              const active = cat.id === activeCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSwitchCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap border transition cursor-pointer shrink-0 ${
                    active
                      ? `bg-gradient-to-r ${cat.accent} text-white border-transparent shadow-md scale-[1.02]`
                      : 'bg-white/85 dark:bg-slate-800/85 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{isZh ? cat.labelZh : cat.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* 2.5D Vending-Machine Push-Shelf Rack */}
          <div className="flex-1 min-h-0 px-3 sm:px-5 py-2 overflow-y-auto md:overflow-hidden flex flex-col">
            <div className={`flex-1 flex flex-col rounded-3xl border-2 border-[#7c5c3e]/35 dark:border-slate-700 shadow-inner overflow-hidden ${currentCategoryObj.shelfTint}`}>
              {/* Shelf Lightbox Header with Wutai Lily Brand Mark */}
              <div className={`relative flex items-center justify-between px-4 py-2 bg-gradient-to-r ${currentCategoryObj.accent} text-white shrink-0`}>
                <div className="flex items-center gap-2">
                  <WutaiLilyBadge className="w-6 h-6 bg-white/90 rounded-full p-0.5" />
                  <span className="text-sm sm:text-base font-black tracking-wide">
                    {isZh ? currentCategoryObj.labelZh : currentCategoryObj.labelEn}
                  </span>
                </div>
                <span className="text-[11px] font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
                  {isZh
                    ? `共 ${currentShelfItems.length} 樣・點一下飛進袋子`
                    : `${currentShelfItems.length} items · Tap to pick`}
                </span>
              </div>

              {/* 2.5D Stacked Item Grid (2 rows, zero scroll on iPad landscape!) */}
              <div
                className={`flex-1 grid grid-cols-2 sm:grid-cols-3 ${currentCategoryObj.colsClass} gap-3 sm:gap-4 p-3 sm:p-5 items-stretch wm-shelf-perspective`}
              >
                {currentShelfItems.map((item) => {
                  const pickedQty = basket[item.id] || 0;
                  const ver = pushVersions[item.id] || 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => handlePickItem(item, e)}
                      className="group relative flex flex-col items-center justify-between rounded-2xl bg-gradient-to-b from-white/95 to-[#f5ecdc]/95 dark:from-slate-800/95 dark:to-slate-900/95 border border-[#b08d67]/40 dark:border-slate-700 shadow-[0_8px_0_#9d7a56,0_12px_18px_rgba(0,0,0,0.14)] dark:shadow-[0_8px_0_#1e293b,0_12px_18px_rgba(0,0,0,0.45)] hover:-translate-y-1 active:translate-y-0.5 active:shadow-[0_4px_0_#9d7a56] transition-all p-2.5 sm:p-3 cursor-pointer overflow-visible"
                    >
                      {/* Badge if already in bag */}
                      {pickedQty > 0 && (
                        <span className="absolute -top-2 -right-2 z-20 min-w-[26px] h-[26px] px-1.5 rounded-full bg-[#C84B31] text-white text-xs font-black flex items-center justify-center shadow-md ring-2 ring-white dark:ring-slate-900">
                          ×{pickedQty}
                        </span>
                      )}

                      {/* 2.5D stacked vending-machine depth lane */}
                      <div className="relative flex-1 w-full min-h-[76px] sm:min-h-[96px] flex items-center justify-center">
                        {/* Back stock #3 */}
                        <span
                          aria-hidden="true"
                          className="absolute text-3xl sm:text-4xl md:text-5xl opacity-35 scale-[0.76] -translate-y-5 blur-[0.3px] select-none pointer-events-none"
                        >
                          {item.emoji}
                        </span>
                        {/* Middle stock #2 slides forward on click */}
                        <span
                          key={`mid-${ver}`}
                          aria-hidden="true"
                          className={`absolute text-4xl sm:text-5xl md:text-6xl opacity-72 scale-[0.88] -translate-y-2.5 brightness-90 select-none pointer-events-none ${
                            ver > 0 ? 'wm-push-mid' : ''
                          }`}
                        >
                          {item.emoji}
                        </span>
                        {/* Front item #1 slides forward smoothly after pick */}
                        <span
                          key={`front-${ver}`}
                          className={`relative z-10 text-5xl sm:text-6xl md:text-[68px] drop-shadow-[0_6px_8px_rgba(0,0,0,0.22)] group-hover:scale-110 transition-transform ${
                            ver > 0 ? 'wm-push-front' : ''
                          }`}
                        >
                          {item.emoji}
                        </span>
                      </div>

                      {/* Shelf front label plate */}
                      <div className="w-full mt-1.5 pt-1.5 border-t border-amber-200/80 dark:border-slate-700 text-center">
                        <div className="text-xs sm:text-sm md:text-base font-black text-slate-800 dark:text-slate-100 leading-tight truncate">
                          {item.en}
                        </div>
                        <div className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 truncate">
                          {isZh ? item.zh : item.book}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Wutai Mart Canvas Tote Bag Bar */}
          <div className="relative z-30 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 bg-[#FAF5EA]/95 dark:bg-slate-900/95 border-t-2 border-[#b08d67]/50 dark:border-slate-700 shrink-0">
            {/* Tote Bag target icon */}
            <div ref={bagRef} className={`relative flex items-center gap-2 shrink-0 ${bagBouncing ? 'wm-bag-bounce' : ''}`}>
              <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#efe2c6] dark:bg-slate-800 border-2 border-[#1F5E43] dark:border-emerald-500 flex flex-col items-center justify-center shadow-md">
                <WutaiLilyBadge className="w-5 h-5" />
                <span className="text-[9px] font-black text-[#1F5E43] dark:text-emerald-300 leading-none">
                  BAG
                </span>
                <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 rounded-full bg-[#C84B31] text-white text-[11px] font-black flex items-center justify-center shadow">
                  {totalBasketCount}
                </span>
              </div>
              {bagPlusKey > 0 && (
                <span
                  key={bagPlusKey}
                  className="wm-plus-pop absolute left-6 -top-1 text-xs font-black text-[#C84B31] dark:text-amber-400 pointer-events-none"
                >
                  +1
                </span>
              )}
            </div>

            {/* Picked item pills (tap to remove 1) */}
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {basketEntries.length === 0 ? (
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 truncate">
                  {isZh ? '點上面的商品，就會飛進帆布袋囉！' : 'Tap any item above to toss it into the bag!'}
                </span>
              ) : (
                basketEntries.map(({ item, qty }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleRemoveOne(item.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-xs font-black shrink-0 cursor-pointer transition"
                    title={isZh ? '點一下放回 1 個' : 'Tap to return 1'}
                  >
                    <span className="text-base">{item.emoji}</span>
                    <span>×{qty}</span>
                    <Minus className="w-3 h-3 text-rose-500" />
                  </button>
                ))
              )}
            </div>

            {/* Back to Counter CTA */}
            <button
              type="button"
              onClick={handleBackToCounter}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs sm:text-sm font-black shadow-md active:scale-95 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>{isZh ? '回櫃檯交付' : 'To Counter'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Parabolic Flying Item Clones */}
      {flyingItems.map((f) => (
        <div
          key={f.id}
          className="wm-flying-item text-4xl sm:text-5xl drop-shadow-xl"
          style={{
            left: `${f.left}px`,
            top: `${f.top}px`,
            '--dx': `${f.dx}px`,
            '--dy': `${f.dy}px`,
          }}
        >
          {f.emoji}
        </div>
      ))}
    </div>
  );
}
