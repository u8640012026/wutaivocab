import React, { useCallback, useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { IframeGameShell } from '../../components/common/IframeGameShell';
import { resolveBridgeScope } from '../../utils/bridgeQuestionEngine';

const GRADE_BAND_MAP = {
  lower: 'g12',
  middle: 'g34',
  upper: 'g56',
};

function formatStudentGrade(rawGrade) {
  const digits = String(rawGrade ?? '').trim().replace(/^0+/, '');
  const num = Number(digits);
  if (Number.isInteger(num) && num >= 1 && num <= 6) {
    return String(num).padStart(2, '0');
  }
  return null;
}

function resolveQuestUnitPayload(selectedUnits) {
  const units = Array.isArray(selectedUnits) ? selectedUnits.filter(Boolean).map(String) : [];
  if (units.length === 1 && units[0] !== 'abc' && !units[0].endsWith('-all')) {
    const raw = units[0];
    const dashIdx = raw.indexOf('-');
    const unit = dashIdx >= 0 ? raw.slice(dashIdx + 1) : raw;
    return { unit, units };
  }
  return { unit: null, units };
}

export const WutaiQuestGame = ({
  settings = {},
  qualifyingBook = null,
  practiceOnly = false,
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
    const raw = String(currentStudent?.nickname || '').trim();
    return raw ? raw.slice(0, 8) : '雲豹小勇士';
  }, [currentStudent?.nickname]);

  const honorBook = scope.isAlphabetMode
    ? 'abc'
    : qualifyingBook || (settings?.selectedBook && settings.selectedBook !== 'all' ? settings.selectedBook : null);
  const honorMode = scope.isAlphabetMode ? 'wutai-quest-abc' : 'wutai-quest-vocab';

  const buildInitPayload = useCallback(() => {
    const { unit, units } = resolveQuestUnitPayload(settings?.selectedUnits);
    return {
      nickname: playerNickname,
      isNight: isDark,
      lang,
      grade: formatStudentGrade(currentStudent?.grade),
      gradeBand: GRADE_BAND_MAP[scope.gradeBand] || 'g12',
      book: String(honorBook || scope.bookRaw || 'all'),
      unit,
      units,
      practiceOnly: Boolean(practiceOnly || !honorBook),
      questions: [],
    };
  }, [
    settings?.selectedUnits,
    playerNickname,
    isDark,
    lang,
    currentStudent?.grade,
    scope.gradeBand,
    scope.bookRaw,
    honorBook,
    practiceOnly,
  ]);

  return (
    <IframeGameShell
      gameId="wutai-quest"
      src="/games/wutai-quest/index.html"
      title="霧臺小鎮任務 Wutai Quest"
      nickname={playerNickname}
      honorMode={honorMode}
      honorBook={honorBook}
      practiceOnly={practiceOnly}
      hideSettlementOverlay={hideSettlementOverlay}
      winTitleZh="🏘️ 任務圓滿完成！"
      winTitleEn="🏘️ Quest Complete!"
      loseTitleZh="🏘️ 任務結算"
      loseTitleEn="🏘️ Quest Summary"
      buildInitPayload={buildInitPayload}
      onBridgeMessage={onBridgeMessage}
      bridgeRef={bridgeRef}
      onBack={onBack}
    />
  );
};
