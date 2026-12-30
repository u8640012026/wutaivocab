import { useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { arenaDeck, practiceRound } from './vocabulary';
import Game from './Game';
import { cityRace } from './cityRace';
import css from './style.css?inline';

// Keep the racer's full-screen CSS local, while using the app's actual
// translation, theme and keyboard context. The separate /skyline/ page
// continues to work offline with its original cloze bank.
export default function SunsetArena({ settings, words, onBack }) {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [root, setRoot] = useState(null);
  const mount = useCallback((node) => {
    if (node) setRoot(node.shadowRoot || node.attachShadow({ mode: 'open' }));
  }, []);
  const classic = new URLSearchParams(window.location.search).get('mode') === 'classic';
  const deck = useMemo(
    () => (classic ? null : arenaDeck(words, settings)),
    [words, settings, classic],
  );
  const round = useCallback(() => practiceRound(deck), [deck]);
  const zh = lang === 'zh-TW';
  if (!classic && !deck)
    return (
      <section className="min-h-screen grid place-content-center gap-5 p-5 text-center text-slate-900 dark:text-white">
        <h1 className="text-2xl font-black">{zh ? '夕陽之城' : 'Sunset City'}</h1>
        <p>
          {zh
            ? '目前的範圍沒有足夠的可用單字，請重新選課。'
            : 'Please choose a unit with enough vocabulary.'}
        </p>
        <button
          onClick={onBack}
          className="rounded-full px-6 py-3 bg-amber-400 text-slate-950 font-bold"
        >
          {zh ? '返回競技殿堂' : 'Back to arena'}
        </button>
      </section>
    );
  return (
    <div ref={mount} data-sunset-arena="" className="fixed inset-0 z-[100] bg-slate-950">
      {root &&
        createPortal(
          <>
            <style>{css}</style>
            <div className={isDark ? 'dark' : ''}>
              <Game race={cityRace} onBack={onBack} generate={classic ? undefined : round} />
            </div>
          </>,
          root,
        )}
    </div>
  );
}
