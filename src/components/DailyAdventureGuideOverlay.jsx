import React from 'react';
import { useI18n } from '../context/I18nContext';
import { useStudent } from '../context/StudentContext';
import { DAILY_QUICK_QUIZ_COUNT } from '../utils/dailyAdventureHelper';
import { soundEngine } from '../services/audio';
import { Compass, X } from 'lucide-react';

export const DailyAdventureGuideOverlay = ({ currentView }) => {
  const { lang, t } = useI18n();
  const isZh = lang === 'zh-TW';
  const { activeDailyAdventure, dismissDailyAdventureGuide } = useStudent();

  const task = activeDailyAdventure?.task;
  if (!task || task.category === 'game' || activeDailyAdventure?.guideDismissed) {
    return null;
  }

  // 只在進入目標館別後才顯示引導膠囊
  if (currentView !== task.targetView) {
    return null;
  }

  const getGuideText = () => {
    switch (task.id) {
      case 'adv_lab_listening':
        return isZh
          ? `點擊發光的「聽力特訓」，完成 ${DAILY_QUICK_QUIZ_COUNT} 題體驗即領 +5 金幣！`
          : `Tap the glowing Listening Lab card & finish ${DAILY_QUICK_QUIZ_COUNT} Q for +5 Coins!`;
      case 'adv_lab_speaking':
        return isZh
          ? '點擊發光的「AI 口說跟讀」，開口唸 1 句英語即領 +5 金幣！'
          : 'Tap the glowing AI Speaking card & speak 1 line for +5 Coins!';
      case 'adv_town_ai_chat':
        return isZh
          ? '點擊任一村民並按發光的「AI 聊天」，用英文聊 1 句即領 +5 金幣！'
          : 'Tap any villager & hit glowing "AI Chat" to send 1 message for +5 Coins!';
      case 'adv_phonics_quiz':
        return isZh
          ? `點擊發光的「Quiz 測驗」鈕，完成 ${DAILY_QUICK_QUIZ_COUNT} 題拼讀即領 +5 金幣！`
          : `Tap the glowing Quiz button & finish ${DAILY_QUICK_QUIZ_COUNT} Q for +5 Coins!`;
      case 'adv_exam_curriculum':
        return isZh
          ? `已為您自動選好範圍！完成 ${DAILY_QUICK_QUIZ_COUNT} 題暖身即領 +5 金幣！`
          : `Scope auto-selected! Finish ${DAILY_QUICK_QUIZ_COUNT} warm-up Q for +5 Coins!`;
      default:
        return isZh ? task.shortZh : task.shortEn;
    }
  };

  return (
    <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-1.5rem)] max-w-lg pointer-events-none">
      <div className="pointer-events-auto flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xl border-2 border-amber-200/80 dark:border-amber-300/60">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 shrink-0 animate-spin-slow" />
          <p className="text-xs sm:text-sm font-black truncate sm:whitespace-normal">
            {getGuideText()}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.click();
            dismissDailyAdventureGuide();
          }}
          title={t.dailyAdvCloseTip}
          className="p-1 rounded-lg hover:bg-white/20 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default DailyAdventureGuideOverlay;
