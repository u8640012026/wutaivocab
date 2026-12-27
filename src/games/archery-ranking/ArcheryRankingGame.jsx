import React, { useCallback, useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { IframeGameShell } from '../../components/common/IframeGameShell';
import { createRng } from '../castle-war/core/rng';
import { buildBridgeQuestions, resolveBridgeScope } from '../../utils/bridgeQuestionEngine';

export const ArcheryRankingGame = ({
  words = [],
  settings = {},
  qualifyingBook = null,
  practiceOnly = false,
  mode = '1p',
  roomId = null,
  playerNameOverride = null,
  multiplayerConfig = null,
  hideSettlementOverlay = false,
  onBridgeMessage,
  bridgeRef,
  onBack,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const { currentStudent } = useStudent();

  const scope = useMemo(
    () => resolveBridgeScope({ settings, qualifyingBook, grade: currentStudent?.grade }),
    [settings, qualifyingBook, currentStudent?.grade]
  );

  const playerNickname = useMemo(() => {
    if (playerNameOverride && String(playerNameOverride).trim()) {
      return String(playerNameOverride).trim().slice(0, 8);
    }
    const raw = String(currentStudent?.nickname || '').trim();
    return raw ? raw.slice(0, 8) : '雲豹小勇士';
  }, [playerNameOverride, currentStudent?.nickname]);

  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : qualifyingBook || (settings?.selectedBook && settings.selectedBook !== 'all' ? settings.selectedBook : null);
  const honorMode = scope.isAlphabetMode ? 'archery-abc' : 'archery-vocab';

  const buildInitPayload = useCallback(() => {
    const rng = createRng(Date.now());
    const { questions } = buildBridgeQuestions({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      rng,
      count: 50,
      idPrefix: 'ar',
    });

    return {
      nickname: playerNickname,
      isNight: isDark,
      lang,
      gradeBand: scope.gradeBand,
      book: honorBook || scope.bookRaw || 'all',
      practiceOnly: Boolean(practiceOnly || !honorBook),
      dailyQuick: Boolean(settings?.dailyAdventureQuick && mode === '1p'),
      mode,
      roomId,
      multiplayer: multiplayerConfig || null,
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
    mode,
    roomId,
    multiplayerConfig,
  ]);

  const buildMoreQuestions = useCallback(
    (count = 30, requestedGradeBand = null) => {
      const rng = createRng(Date.now());
      const { questions } = buildBridgeQuestions({
        words,
        settings,
        qualifyingBook,
        grade: currentStudent?.grade,
        gradeBandOverride: requestedGradeBand,
        rng,
        count,
        idPrefix: 'ar',
      });
      return questions;
    },
    [words, settings, qualifyingBook, currentStudent?.grade]
  );

  return (
    <IframeGameShell
      gameId="archery-ranking"
      src="/games/archery-ranking/index.html"
      title="霧臺反曲弓射箭賽 Wutai Archery Ranking"
      nickname={playerNickname}
      honorMode={honorMode}
      honorBook={honorBook}
      practiceOnly={practiceOnly}
      deferSettlementOverlay={true}
      settlementPillClassName="top-3 right-28 sm:top-7 sm:right-60"
      hideSettlementOverlay={hideSettlementOverlay}
      winTitleZh="🏆 射箭奪魁！成績結算"
      winTitleEn="🏆 Champion! Archery Summary"
      loseTitleZh="🎯 反曲弓賽事結算"
      loseTitleEn="🎯 Archery Match Summary"
      buildInitPayload={buildInitPayload}
      buildMoreQuestions={buildMoreQuestions}
      onBridgeMessage={onBridgeMessage}
      bridgeRef={bridgeRef}
      onBack={onBack}
    />
  );
};
