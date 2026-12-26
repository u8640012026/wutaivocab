import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, ArrowLeft, X, Trophy } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { HonorSubmissionCard } from '../HonorSubmissionCard';
import { speakEnglish } from '../../services/audio';

/**
 * Reusable WutaiVocab Bridge v1.0 iframe shell for standalone HTML games
 * placed in public/games/<gameId>/index.html.
 */
export const IframeGameShell = ({
  gameId,
  src,
  title,
  nickname = '',
  honorMode,
  honorBook,
  resolveHonorMode,
  settlementDelayMs = 900,
  deferSettlementOverlay = false,
  settlementPillClassName = 'bottom-3 right-3 sm:bottom-4 sm:right-4',
  practiceOnly = false,
  hideSettlementOverlay = false,
  winTitleZh = '🎉 守城大捷！成績結算',
  winTitleEn = '🎉 Victory! Match Summary',
  loseTitleZh = '💪 再接再厲！戰績結算',
  loseTitleEn = '💪 Nice Try! Match Summary',
  buildInitPayload,
  buildMoreQuestions,
  onBridgeMessage,
  bridgeRef,
  onBack,
}) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { isDark, toggleTheme } = useTheme();
  const iframeRef = useRef(null);
  const [completion, setCompletion] = useState(null);
  const [isSettlementOpen, setIsSettlementOpen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const initSentRef = useRef(false);
  const callbacksRef = useRef({
    buildInitPayload,
    buildMoreQuestions,
    onBridgeMessage,
    resolveHonorMode,
    settlementDelayMs,
    deferSettlementOverlay,
    toggleTheme,
    onBack,
    hideSettlementOverlay,
  });

  useEffect(() => {
    callbacksRef.current = {
      buildInitPayload,
      buildMoreQuestions,
      onBridgeMessage,
      resolveHonorMode,
      settlementDelayMs,
      deferSettlementOverlay,
      toggleTheme,
      onBack,
      hideSettlementOverlay,
    };
  }, [buildInitPayload, buildMoreQuestions, onBridgeMessage, resolveHonorMode, settlementDelayMs, deferSettlementOverlay, toggleTheme, onBack, hideSettlementOverlay]);

  const postToGame = (msg) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(msg, window.location.origin);
  };

  useEffect(() => {
    if (!bridgeRef) return undefined;
    bridgeRef.current = {
      postToGame,
      sendNetRecv: (payload) => postToGame({ type: 'WUTAI_NET_RECV', payload }),
      sendHonorResult: (payload) => postToGame({ type: 'WUTAI_HONOR_RESULT', payload }),
    };
    return () => {
      bridgeRef.current = null;
    };
  }, [bridgeRef]);

  // Real-time theme sync
  useEffect(() => {
    postToGame({ type: 'WUTAI_THEME_CHANGE', payload: { isNight: isDark } });
  }, [isDark]);

  // Real-time language sync
  useEffect(() => {
    postToGame({ type: 'WUTAI_LANG_CHANGE', payload: { lang } });
  }, [lang]);

  // Real-time nickname sync (covers late StudentContext hydration or profile updates)
  useEffect(() => {
    if (!initSentRef.current || !nickname) return;
    postToGame({ type: 'WUTAI_NICKNAME_CHANGE', payload: { nickname } });
  }, [nickname]);

  // Listen to Bridge v1.0 messages from iframe (registered once so READY is never missed)
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      switch (data.type) {
        case 'WUTAI_GAME_READY': {
          initSentRef.current = true;
          const payload = callbacksRef.current.buildInitPayload?.() || {};
          postToGame({ type: 'WUTAI_INIT', payload });
          break;
        }
        case 'WUTAI_REQUEST_QUESTIONS': {
          const count = Number(data.count) || 30;
          const requestedBand = data.gradeBand || data.payload?.gradeBand || null;
          const questions = callbacksRef.current.buildMoreQuestions?.(count, requestedBand) || [];
          postToGame({
            type: 'WUTAI_QUESTIONS',
            payload: { questions, replace: Boolean(data.replace || requestedBand) },
          });
          break;
        }
        case 'WUTAI_TOGGLE_THEME': {
          callbacksRef.current.toggleTheme?.();
          break;
        }
        case 'WUTAI_MATCH_START': {
          setCompletion(null);
          setIsSettlementOpen(false);
          break;
        }
        case 'WUTAI_GAME_COMPLETE': {
          const p = data.payload || {};
          const resolvedMode = callbacksRef.current.resolveHonorMode?.(p) || null;
          const nextCompletion = {
            won: Boolean(p.won),
            score: Number(p.score) || 0,
            correctCount: Number(p.correctCount) || 0,
            totalCount: Math.max(1, Number(p.totalCount) || 1),
            durationSec: Math.max(1, Math.round(Number(p.durationSec ?? p.elapsedSeconds) || 1)),
            wrongItems: Array.isArray(p.wrongItems) ? p.wrongItems : [],
            subMode: p.mode || null,
            honorMode: resolvedMode,
            practiceOnlyOverride: p.mode === 'vs',
          };
          callbacksRef.current.onBridgeMessage?.(data);
          if (!callbacksRef.current.hideSettlementOverlay) {
            if (callbacksRef.current.deferSettlementOverlay) {
              setCompletion(nextCompletion);
              setIsSettlementOpen(false);
            } else {
              const delayMs = Number(callbacksRef.current.settlementDelayMs);
              const waitMs = Number.isFinite(delayMs) && delayMs >= 0 ? delayMs : 900;
              setTimeout(() => {
                setCompletion(nextCompletion);
                setIsSettlementOpen(true);
              }, waitMs);
            }
          }
          break;
        }
        case 'WUTAI_NET_SEND': {
          callbacksRef.current.onBridgeMessage?.(data);
          break;
        }
        case 'WUTAI_EXIT_GAME': {
          callbacksRef.current.onBridgeMessage?.(data);
          callbacksRef.current.onBack?.();
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handlePlayAgain = () => {
    initSentRef.current = false;
    setCompletion(null);
    setIsSettlementOpen(false);
    setIframeKey((k) => k + 1);
  };

  return (
    <div
      data-iframe-game={gameId}
      className="relative h-[100dvh] w-full overflow-hidden bg-slate-950"
    >
      <iframe
        key={iframeKey}
        ref={iframeRef}
        src={src}
        title={title}
        onLoad={() => {
          if (!initSentRef.current) {
            initSentRef.current = true;
            const payload = callbacksRef.current.buildInitPayload?.() || {};
            postToGame({ type: 'WUTAI_INIT', payload });
          }
        }}
        className="h-full w-full border-0 block"
        allow="autoplay"
      />

      {/* Minimalist icon-only floating button when settlement is deferred */}
      {completion && !hideSettlementOverlay && deferSettlementOverlay && !isSettlementOpen && (
        <button
          type="button"
          onClick={() => setIsSettlementOpen(true)}
          aria-label={isZh ? '成績結算與榮譽榜' : 'Results & Leaderboard'}
          title={isZh ? '成績結算與榮譽榜' : 'Results & Leaderboard'}
          className={`fixed ${settlementPillClassName} z-40 flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-amber-200/80 dark:border-amber-300/70 bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-amber-950 shadow-[0_6px_22px_rgba(245,158,11,0.55)] ring-2 ring-amber-200/50 dark:ring-amber-400/40 animate-pulse hover:scale-105 active:scale-95 transition-transform cursor-pointer`}
        >
          <Trophy className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.4]" />
        </button>
      )}

      {/* Unified WutaiVocab Settlement & Honor Overlay (mounted immediately for silent background settlement) */}
      {completion && !hideSettlementOverlay && (
        <div
          className={
            isSettlementOpen
              ? 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto'
              : 'hidden'
          }
        >
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl my-auto">
            <button
              type="button"
              onClick={() => setIsSettlementOpen(false)}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center">
              <div className={`text-2xl sm:text-3xl font-black ${
                completion.won ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'
              }`}>
                {completion.won
                  ? (isZh ? winTitleZh : winTitleEn)
                  : (isZh ? loseTitleZh : loseTitleEn)}
              </div>
              <div className="mt-2 flex justify-center gap-3 text-sm font-bold text-slate-600 dark:text-slate-300">
                <span>{isZh ? `答對 ${completion.correctCount}/${completion.totalCount} 題` : `${completion.correctCount}/${completion.totalCount} Correct`}</span>
                <span>•</span>
                <span>{completion.durationSec}s</span>
                <span>•</span>
                <span>{completion.score} {isZh ? '分' : 'pts'}</span>
              </div>
            </div>

            {completion.wrongItems.length > 0 && (
              <div className="mt-4 rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-3">
                <div className="text-xs font-bold text-rose-700 dark:text-rose-300 mb-2">
                  {isZh ? '📖 本局錯題複習（點擊發音）' : '📖 Wrong Words Review (Tap to listen)'}
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {completion.wrongItems.map((w, idx) => (
                    <button
                      key={`${w.en}-${idx}`}
                      type="button"
                      onClick={() => speakEnglish(w.en)}
                      className="w-full flex items-center justify-between rounded-lg bg-white dark:bg-slate-800 px-3 py-1.5 text-left text-xs hover:bg-amber-50 dark:hover:bg-slate-700"
                    >
                      <span className="font-bold text-slate-900 dark:text-white">{w.en}</span>
                      <span className="text-slate-500 dark:text-slate-300">{w.zh}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <HonorSubmissionCard
                mode={completion.honorMode || honorMode}
                book={honorBook}
                score={completion.score}
                correctCount={completion.correctCount}
                totalCount={completion.totalCount}
                time={completion.durationSec}
                practiceOnly={Boolean(practiceOnly || completion.practiceOnlyOverride || !honorBook)}
                reviewWords={completion.wrongItems}
              />
            </div>

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={onBack}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300 dark:border-slate-700 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isZh ? '回大廳' : 'Lobby'}</span>
              </button>
              <button
                type="button"
                onClick={handlePlayAgain}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 py-2.5 text-sm font-black text-white shadow-md hover:brightness-110"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isZh ? '再戰一局' : 'Play Again'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
