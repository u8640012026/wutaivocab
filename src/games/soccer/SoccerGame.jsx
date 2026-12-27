import React, { useCallback, useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { IframeGameShell } from '../../components/common/IframeGameShell';
import { createRng } from '../castle-war/core/rng';
import { buildBridgeQuestions, resolveBridgeScope } from '../../utils/bridgeQuestionEngine';

function decorateSoccerQuestions(questions = []) {
  return questions.map((q) => {
    const badge = String(q?.badgeZh || '');
    const isListenMeaning = badge === '聽音選意思';
    const isListenWord = badge === '聽音選字' || badge === '選字母';
    const rawHint = String(q?.hintText || '');
    const safeHint = isListenMeaning && rawHint.startsWith('🔊') ? '' : rawHint;
    return {
      ...q,
      hintText: safeHint,
      autoSpeak: Boolean(q?.autoSpeak || isListenMeaning || isListenWord),
    };
  });
}

function buildScopeLabel({ scope, honorBook, settings }) {
  const isPractice = !honorBook;
  if (scope.isAlphabetMode) {
    const modeMap = { upper: '大寫', lower: '小寫', mixed: '大小寫混合' };
    const modeText = modeMap[scope.alphaMode] || '字母';
    return `範圍：一二年級 ABC 字母（${modeText}）`;
  }
  const bookNum = String(honorBook || scope.bookRaw || '').trim();
  const units = Array.isArray(settings?.selectedUnits) ? settings.selectedUnits : [];
  const bookText = bookNum && bookNum !== 'all' ? `第 ${bookNum} 冊` : '綜合題庫';
  const unitText = units.length > 0 ? `（${units.length} 單元）` : '';
  const bandLabel =
    scope.gradeBand === 'upper'
      ? '單字＋辨錯字＋填空'
      : scope.gradeBand === 'middle'
      ? '單字＋辨錯字'
      : '聽音選義／認字';
  return `範圍：${bookText}${unitText}・${bandLabel}${isPractice ? '（純練習不上榜）' : ''}`;
}

export const SoccerGame = ({
  words = [],
  settings = {},
  qualifyingBook = null,
  practiceOnly = false,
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
    const raw = String(currentStudent?.nickname || '').trim();
    return raw ? raw.slice(0, 8) : '雲豹小勇士';
  }, [currentStudent?.nickname]);

  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : qualifyingBook || (settings?.selectedBook && settings.selectedBook !== 'all' ? settings.selectedBook : null);

  const defaultHonorMode = scope.isAlphabetMode ? 'soccer-1p-abc' : 'soccer-1p-vocab';

  const resolveHonorMode = useCallback(
    (payload = {}) => {
      const subMode = payload?.mode === 'cup' ? 'cup' : '1p';
      return scope.isAlphabetMode ? `soccer-${subMode}-abc` : `soccer-${subMode}-vocab`;
    },
    [scope.isAlphabetMode]
  );

  const scopeGradeYear = useMemo(() => {
    if (scope.isAlphabetMode) return scope.alphaGrade || 1;
    if (scope.gradeBand === 'upper') return 5;
    if (scope.gradeBand === 'middle') return 4;
    return 3;
  }, [scope.isAlphabetMode, scope.alphaGrade, scope.gradeBand]);

  const buildInitPayload = useCallback(() => {
    const rng = createRng(Date.now());
    const { questions } = buildBridgeQuestions({
      words,
      settings,
      qualifyingBook,
      grade: currentStudent?.grade,
      rng,
      count: 60,
      idPrefix: 'sc',
    });

    return {
      nickname: playerNickname,
      isNight: isDark,
      lang,
      gradeBand: scope.gradeBand,
      gradeYear: scopeGradeYear,
      book: honorBook || scope.bookRaw || 'all',
      scopeLabel: buildScopeLabel({ scope, honorBook, settings }),
      practiceOnly: Boolean(practiceOnly || !honorBook),
      dailyQuick: Boolean(settings?.dailyAdventureQuick),
      questions: decorateSoccerQuestions(questions),
    };
  }, [
    words,
    settings,
    qualifyingBook,
    currentStudent?.grade,
    playerNickname,
    isDark,
    lang,
    scope,
    scopeGradeYear,
    honorBook,
    practiceOnly,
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
        idPrefix: 'sc',
      });
      return decorateSoccerQuestions(questions);
    },
    [words, settings, qualifyingBook, currentStudent?.grade]
  );

  return (
    <IframeGameShell
      gameId="soccer"
      src="/games/soccer/index.html"
      title="霧臺足球世界盃 Wutai Soccer World Cup"
      nickname={playerNickname}
      honorMode={defaultHonorMode}
      resolveHonorMode={resolveHonorMode}
      honorBook={honorBook}
      practiceOnly={practiceOnly}
      deferSettlementOverlay={true}
      settlementPillClassName="top-3 right-3 sm:top-4 sm:right-4"
      winTitleZh="🏆 足球大捷！成績結算"
      winTitleEn="🏆 Victory! Soccer Summary"
      loseTitleZh="⚽ 霧臺足球賽事結算"
      loseTitleEn="⚽ Soccer Match Summary"
      buildInitPayload={buildInitPayload}
      buildMoreQuestions={buildMoreQuestions}
      onBridgeMessage={onBridgeMessage}
      bridgeRef={bridgeRef}
      onBack={onBack}
    />
  );
};
