import React, { useCallback, useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { IframeGameShell } from '../../components/common/IframeGameShell';
import { createRng } from './core/rng';
import { buildCastleBridgeQuestions, resolveCastleScope } from './castleQuestionEngine';

export const CastleWarGame = ({
  words = [],
  settings = {},
  qualifyingBook = null,
  practiceOnly = false,
  onBack,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const { currentStudent } = useStudent();

  const scope = useMemo(
    () => resolveCastleScope({ settings, qualifyingBook, grade: currentStudent?.grade }),
    [settings, qualifyingBook, currentStudent?.grade]
  );

  const playerNickname = useMemo(() => {
    const sid = String(currentStudent?.student_id || '');
    if (!sid || sid === '999999') return '雲豹小勇士';
    const raw = String(currentStudent?.nickname || '').trim();
    return raw ? raw.slice(0, 6) : '雲豹小勇士';
  }, [currentStudent?.student_id, currentStudent?.nickname]);

  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : qualifyingBook || (settings?.selectedBook && settings.selectedBook !== 'all' ? settings.selectedBook : null);
  const honorMode = scope.isAlphabetMode ? 'castle-abc' : 'castle-vocab';

  const buildInitPayload = useCallback(() => {
    const rng = createRng(Date.now());
    const { questions } = buildCastleBridgeQuestions({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      rng,
      count: 50,
    });

    return {
      nickname: playerNickname,
      isNight: isDark,
      lang,
      gradeBand: scope.gradeBand,
      book: honorBook || scope.bookRaw || 'all',
      practiceOnly: Boolean(practiceOnly || !honorBook),
      dailyQuick: Boolean(settings?.dailyAdventureQuick),
      mode: '1p',
      roomId: null,
      questions,
    };
  }, [
    words,
    settings,
    qualifyingBook,
    currentStudent?.grade,
    playerNickname,
    isDark,
    lang,
    scope.gradeBand,
    scope.bookRaw,
    honorBook,
    practiceOnly,
  ]);

  const buildMoreQuestions = useCallback(
    (count = 30, requestedGradeBand = null) => {
      const rng = createRng(Date.now());
      const { questions } = buildCastleBridgeQuestions({
        words,
        settings,
        qualifyingBook,
        grade: currentStudent?.grade,
        gradeBandOverride: requestedGradeBand,
        rng,
        count,
      });
      return questions;
    },
    [words, settings, qualifyingBook, currentStudent?.grade]
  );

  return (
    <IframeGameShell
      gameId="castle-war"
      src="/games/castle-war/index.html"
      title="霧臺城堡戰爭 Wutai Castle War"
      honorMode={honorMode}
      honorBook={honorBook}
      practiceOnly={practiceOnly}
      buildInitPayload={buildInitPayload}
      buildMoreQuestions={buildMoreQuestions}
      onBack={onBack}
    />
  );
};
