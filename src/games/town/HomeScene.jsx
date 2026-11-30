import React, { useState, useEffect, useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { soundEngine, speakEnglish, stopSpeech } from '../../services/audio';
import { WisdomCardModal } from './WisdomCardModal';
import { WardrobeModal } from './WardrobeModal';
import { HOME_ROOMS, getHomeRoomById } from './homeRoomsData';
import {
  ArrowLeft, Music, VolumeX, Sparkles, Package, Coins, Trophy,
  Volume2, X, Sun, Moon, Globe, Pin, Trash2, Box, Target, CheckCircle2, Shirt
} from 'lucide-react';

const pinnedCardStorageKey = 'wutai_pinned_wisdom_card';

const CATEGORY_TABS = [
  { id: 'all', labelZh: '全部收藏', labelEn: 'All' },
  { id: 'stationery', labelZh: '文具圖書', labelEn: 'Stationery' },
  { id: 'food', labelZh: '美味點心', labelEn: 'Food' },
  { id: 'ticket', labelZh: '車票紀念', labelEn: 'Tickets' },
  { id: 'clothing', labelZh: '服飾圖騰', labelEn: 'Clothing' },
  { id: 'special', labelZh: '部落寶物', labelEn: 'Special' }
];

const ROOM_STAGE_THEMES = {
  living_room: {
    dayWall: 'from-amber-100 via-orange-50 to-amber-200',
    nightWall: 'from-slate-900 via-amber-950/60 to-slate-950',
    dayFloor: 'from-amber-700/75 via-amber-800/80 to-stone-800/90',
    nightFloor: 'from-stone-900 via-slate-900 to-slate-950',
    rugColor: 'bg-amber-500/35 border-amber-400/60'
  },
  bedroom: {
    dayWall: 'from-indigo-100 via-sky-50 to-amber-100',
    nightWall: 'from-slate-950 via-indigo-950/70 to-slate-900',
    dayFloor: 'from-amber-700/75 via-orange-900/75 to-stone-900/90',
    nightFloor: 'from-slate-900 via-indigo-950/80 to-slate-950',
    rugColor: 'bg-sky-500/30 border-sky-400/50'
  },
  kitchen: {
    dayWall: 'from-emerald-50 via-lime-50 to-amber-100',
    nightWall: 'from-slate-900 via-emerald-950/50 to-slate-950',
    dayFloor: 'from-amber-600/65 via-yellow-800/70 to-stone-800/85',
    nightFloor: 'from-slate-900 via-stone-900 to-slate-950',
    rugColor: 'bg-emerald-500/30 border-emerald-400/60'
  },
  bathroom: {
    dayWall: 'from-sky-100 via-cyan-50 to-teal-100',
    nightWall: 'from-slate-950 via-cyan-950/60 to-slate-900',
    dayFloor: 'from-cyan-700/65 via-sky-800/75 to-slate-800/85',
    nightFloor: 'from-slate-900 via-cyan-950/70 to-slate-950',
    rugColor: 'bg-cyan-400/35 border-cyan-300/60'
  },
  study_yard: {
    dayWall: 'from-lime-100 via-emerald-50 to-sky-100',
    nightWall: 'from-slate-950 via-teal-950/60 to-slate-900',
    dayFloor: 'from-emerald-700/75 via-green-800/80 to-stone-800/90',
    nightFloor: 'from-slate-900 via-emerald-950/70 to-slate-950',
    rugColor: 'bg-lime-500/30 border-lime-400/60'
  }
};

export const HomeScene = ({
  onClose,
  initialRoomId = 'bedroom',
  onSwitchTo3DHome = null,
  onQuestProgress = null,
  onOutfitCommitted = null
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { currentStudent, coins, questPoints, inventory, semesterName, openModal } = useStudent();

  const [activeRoomId, setActiveRoomId] = useState(initialRoomId);
  const [activeCategory, setActiveCategory] = useState('all');
  const [isBgmPlaying, setIsBgmPlaying] = useState(true);
  const [isBackpackOpen, setIsBackpackOpen] = useState(false);
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(false);
  const [isNoticeBoardOpen, setIsNoticeBoardOpen] = useState(false);
  const [isWisdomModalOpen, setIsWisdomModalOpen] = useState(false);
  const [pinnedWisdomCard, setPinnedWisdomCard] = useState(null);
  const [useToast, setUseToast] = useState(null);
  const [bgError, setBgError] = useState(false);
  const [activeChallengeIdx, setActiveChallengeIdx] = useState(null);
  const [solvedChallengeIds, setSolvedChallengeIds] = useState([]);

  const activeRoom = useMemo(() => getHomeRoomById(activeRoomId), [activeRoomId]);
  const stageTheme = ROOM_STAGE_THEMES[activeRoom.id] || ROOM_STAGE_THEMES.living_room;
  const activeChallenge = activeChallengeIdx !== null
    ? (activeRoom.challenges?.[activeChallengeIdx] || null)
    : null;

  const showToastMsg = (msg) => {
    setUseToast(msg);
    setTimeout(() => setUseToast(null), 3600);
  };

  const loadPinnedCard = () => {
    try {
      const saved = localStorage.getItem(pinnedCardStorageKey);
      setPinnedWisdomCard(saved ? JSON.parse(saved) : null);
    } catch {
      setPinnedWisdomCard(null);
    }
  };

  useEffect(() => {
    loadPinnedCard();
  }, [isNoticeBoardOpen, isWisdomModalOpen]);

  const handleUnpinCard = (e) => {
    if (e) e.stopPropagation();
    soundEngine.click();
    localStorage.removeItem(pinnedCardStorageKey);
    setPinnedWisdomCard(null);
    showToastMsg(isZh ? '📌 已取下告示板上的靈感卡！' : '📌 Unpinned the Wisdom Card!');
  };

  const triggerAudio = () => {
    soundEngine.init();
    if (soundEngine.ctx && soundEngine.ctx.state === 'suspended') {
      soundEngine.ctx.resume().then(() => {
        soundEngine.startSceneBgm('home');
        setIsBgmPlaying(true);
      }).catch(() => {});
    } else {
      soundEngine.startSceneBgm('home');
      setIsBgmPlaying(true);
    }
  };

  useEffect(() => {
    triggerAudio();
    return () => {
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    onQuestProgress?.('dialogue', 'home', activeRoomId);
  }, [activeRoomId, onQuestProgress]);

  const handleSelectRoom = (room) => {
    soundEngine.click();
    setActiveRoomId(room.id);
    setActiveChallengeIdx(null);
    speakEnglish(room.patternEn, 'ibu');
    showToastMsg(isZh ? `${room.icon} 進入「${room.nameZh}」：${room.patternZh}` : `${room.icon} ${room.nameEn}: ${room.patternEn}`);
  };

  const handleToggleBgm = (e) => {
    if (e) e.stopPropagation();
    soundEngine.click();
    const active = soundEngine.toggleHomeBgm();
    setIsBgmPlaying(active);
  };

  const handleLeaveHome = (e) => {
    if (e) e.stopPropagation();
    stopSpeech();
    if (onClose) onClose();
  };

  const handleOpenBackpack = (e) => {
    if (e) e.stopPropagation();
    triggerAudio();
    soundEngine.click();
    if (openModal) {
      openModal();
    } else {
      setIsBackpackOpen(true);
    }
    setIsNoticeBoardOpen(false);
  };

  const handleOpenNoticeBoard = (e) => {
    if (e) e.stopPropagation();
    triggerAudio();
    soundEngine.click();
    setIsNoticeBoardOpen(true);
    setIsBackpackOpen(false);
  };

  const handleObjectInteract = (obj, e) => {
    if (e) e.stopPropagation();
    triggerAudio();

    if (activeChallenge) {
      if (obj.id === activeChallenge.targetObjectId) {
        soundEngine.win();
        speakEnglish(activeChallenge.answerEn, 'ibu');
        setSolvedChallengeIds((prev) => (prev.includes(activeChallenge.id) ? prev : [...prev, activeChallenge.id]));
        showToastMsg(`🎉 ${isZh ? activeChallenge.answerZh : activeChallenge.answerEn}`);
        const nextIdx = activeChallengeIdx + 1;
        if (nextIdx < (activeRoom.challenges?.length || 0)) {
          setTimeout(() => setActiveChallengeIdx(nextIdx), 1100);
        } else {
          setTimeout(() => setActiveChallengeIdx(null), 1400);
        }
        return;
      }
      soundEngine.wrong();
      speakEnglish(`That is ${obj.nameEn}. Try again!`, 'ibu');
      showToastMsg(isZh
        ? `💡 這是「${obj.nameZh} (${obj.prepositionZh})」，再找找看題目指定的物品喔！`
        : `💡 That's ${obj.nameEn} (${obj.prepositionEn}). Try again!`);
      return;
    }

    if (obj.actionType === 'backpack') {
      handleOpenBackpack(e);
      return;
    }
    if (obj.actionType === 'wardrobe') {
      soundEngine.click();
      setIsWardrobeOpen(true);
      return;
    }
    if (obj.actionType === 'wisdom') {
      soundEngine.click();
      setIsWisdomModalOpen(true);
      return;
    }
    if (obj.actionType === 'notice') {
      handleOpenNoticeBoard(e);
      return;
    }
    if (obj.actionType === 'eat_snack') {
      soundEngine.correct();
      speakEnglish(obj.sentenceEn, 'ibu');
      showToastMsg(`${obj.icon} ${isZh ? obj.sentenceZh : obj.sentenceEn}`);
      return;
    }

    soundEngine.correct();
    speakEnglish(obj.sentenceEn, 'ibu');
    showToastMsg(`${obj.icon} ${isZh ? `${obj.nameZh} (${obj.prepositionZh})：${obj.sentenceZh}` : `${obj.nameEn} (${obj.prepositionEn}): ${obj.sentenceEn}`}`);
  };

  const handleUseItem = (item) => {
    soundEngine.correct();
    if (item.nameEn) {
      speakEnglish(item.nameEn);
    }
    if (item.category === 'food') {
      showToastMsg(isZh ? `😋 你在${activeRoom.nameZh}品嘗了「${item.nameZh}」！` : `😋 Enjoyed "${item.nameEn}" in the ${activeRoom.nameEn}!`);
    } else if (item.category === 'clothing' || item.category === 'special') {
      showToastMsg(isZh ? `✨ 你穿戴上了「${item.nameZh}」，充滿勇士風采！` : `✨ Equipped "${item.nameEn}"!`);
    } else if (item.category === 'stationery') {
      showToastMsg(isZh ? `📝 你拿出了「${item.nameZh}」寫下英語筆記！` : `📝 Used "${item.nameEn}" at the desk!`);
    } else {
      showToastMsg(isZh ? `🎫 你整理了「${item.nameZh}」，準備下一次探險！` : `🎫 Organized "${item.nameEn}"!`);
    }
  };

  const items = inventory || [];
  const filteredItems = activeCategory === 'all'
    ? items
    : items.filter((it) => it.category === activeCategory);

  return (
    <div
      onClick={triggerAudio}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 overflow-hidden select-none animate-fadeIn"
    >
      {/* ── Main Cozy Home Stage (Full-height on mobile <640px, 16:9 Cinema Stage on tablet/desktop) ── */}
      <div className="relative w-full h-full sm:h-auto sm:aspect-[16/9] sm:max-h-screen flex flex-col justify-between overflow-hidden shadow-2xl bg-slate-950">
        {/* Room Backdrop Layer */}
        {activeRoom.id === 'bedroom' && !bgError ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-br from-amber-700/30 via-orange-800/20 to-lime-900/30" />
            <img
              src={isDark ? '/assets/town/bg_home_night.webp' : '/assets/town/bg_home.webp'}
              alt={isZh ? '學生溫馨臥室' : 'Cozy Bedroom'}
              fetchPriority="high"
              decoding="async"
              onError={() => setBgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center filter brightness-[0.95] contrast-[1.02] pointer-events-none transition-all duration-700"
            />
          </>
        ) : (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {/* Upper Wall */}
            <div className={`absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b ${isDark ? stageTheme.nightWall : stageTheme.dayWall} transition-colors duration-500`} />
            {/* Scenic Window */}
            <div className={`absolute top-[14%] left-1/2 -translate-x-1/2 w-[30%] max-w-[260px] h-[28%] rounded-2xl border-4 ${isDark ? 'border-slate-700 bg-gradient-to-b from-indigo-950 to-slate-900' : 'border-amber-700/60 bg-gradient-to-b from-sky-300 to-emerald-200'} shadow-inner overflow-hidden`}>
              <div className="absolute top-2 right-3 text-lg sm:text-2xl">{isDark ? '🌙' : '☀️'}</div>
              {isDark && <div className="absolute top-3 left-4 text-xs text-amber-200">✨ ⭐</div>}
              <div className="absolute inset-x-0 bottom-0 h-1/3 bg-emerald-700/50 rounded-t-full scale-x-125" />
              <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-white/35" />
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-white/35" />
            </div>
            {/* Wainscot Trim */}
            <div className={`absolute inset-x-0 top-[60%] h-3 ${isDark ? 'bg-slate-800 border-y border-white/10' : 'bg-amber-800/40 border-y border-amber-900/20'}`} />
            {/* Wooden / Tiled Floor */}
            <div className={`absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-b ${isDark ? stageTheme.nightFloor : stageTheme.dayFloor} transition-colors duration-500`} />
            {/* Cozy Room Rug */}
            <div className={`absolute left-1/2 -translate-x-1/2 bottom-[8%] w-[64%] h-[22%] rounded-[40px] border-2 ${stageTheme.rugColor} backdrop-blur-[1px] shadow-inner`} />
          </div>
        )}

        {/* ── Top Minimal Glass HUD (Responsive & <640px friendly) ── */}
        <div className="relative z-30 m-2 sm:m-3 px-2.5 sm:px-4 py-2 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-between gap-2 shadow-lg pointer-events-auto">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              onClick={handleLeaveHome}
              className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-black text-xs sm:text-sm border border-white/25 flex items-center gap-1 shadow active:scale-95 transition-all cursor-pointer shrink-0"
              title={isZh ? '返回霧臺小鎮' : 'Back to Town'}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{isZh ? '返回小鎮' : 'Back'}</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base sm:text-lg shrink-0">{activeRoom.icon}</span>
              <span className="text-xs sm:text-base font-black text-white font-heading truncate">
                {isZh
                  ? `${currentStudent?.nickname || '好學生'} 的家 • ${activeRoom.nameZh}`
                  : `${currentStudent?.nickname || 'Explorer'}'s ${activeRoom.nameEn}`}
              </span>
              <span className="hidden lg:inline text-[10px] font-mono font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-400/30">
                {activeRoom.bookTag}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {onSwitchTo3DHome && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  stopSpeech();
                  onSwitchTo3DHome(activeRoom.id);
                }}
                className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-emerald-500/35 hover:bg-emerald-500/55 border border-emerald-300/50 text-emerald-100 text-[11px] font-black flex items-center gap-1 cursor-pointer active:scale-95"
                title={isZh ? '切換至 3D 5 間房間室內漫步' : 'Switch to 3D 5-Room Home'}
              >
                <Box className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isZh ? '3D 室內' : '3D Home'}</span>
              </button>
            )}

            <button
              onClick={(e) => { e.stopPropagation(); soundEngine.click(); toggleLang(); }}
              className="p-1.5 sm:px-2 sm:py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-sky-200 border border-white/20 text-xs font-black flex items-center gap-1 cursor-pointer"
              title={isZh ? 'Switch to English' : '切換繁體中文'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isZh ? 'EN' : '中'}</span>
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); soundEngine.click(); toggleTheme(); }}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-amber-300 border border-white/20 cursor-pointer"
              title={isDark ? (isZh ? '切換白天' : 'Day') : (isZh ? '切換夜晚' : 'Night')}
            >
              {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={handleToggleBgm}
              className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1 cursor-pointer ${
                isBgmPlaying
                  ? 'bg-amber-500/30 hover:bg-amber-500/40 text-amber-200 border-amber-400/50'
                  : 'bg-white/15 hover:bg-white/25 text-slate-300 border-white/20'
              }`}
              title={isBgmPlaying ? (isZh ? '靜音' : 'Mute') : (isZh ? '播放音樂' : 'Play BGM')}
            >
              {isBgmPlaying ? <Music className="w-3.5 h-3.5 text-amber-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            </button>

            <div className="px-2 py-1 rounded-xl bg-amber-500/20 border border-amber-300/40 flex items-center gap-1 text-amber-200 text-xs font-black">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono">{coins}</span>
            </div>

            <div className="hidden md:flex px-2 py-1 rounded-xl bg-indigo-500/20 border border-indigo-300/40 items-center gap-1 text-indigo-200 text-xs font-black">
              <Trophy className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-mono">{questPoints}</span>
            </div>
          </div>
        </div>

        {/* ── 5-Room Switcher Strip + Book 4 Sentence & Challenge Bar ── */}
        <div className="relative z-30 px-2 sm:px-4 flex flex-col items-center gap-1.5 pointer-events-auto">
          <div className="w-full max-w-2xl flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
            {HOME_ROOMS.map((room) => {
              const active = room.id === activeRoom.id;
              return (
                <button
                  key={room.id}
                  onClick={(e) => { e.stopPropagation(); handleSelectRoom(room); }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 border transition-all cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-amber-500 text-white border-amber-200 shadow-lg scale-[1.02]'
                      : 'bg-slate-950/65 hover:bg-slate-900/85 text-slate-200 border-white/20 backdrop-blur-md'
                  }`}
                >
                  <span>{room.icon}</span>
                  <span>{isZh ? room.shortZh : room.shortEn}</span>
                </button>
              );
            })}
          </div>

          {/* Book 4 Room Dialogue / Challenge Pill */}
          <div className="max-w-2xl w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 text-white shadow-md">
            {activeChallenge ? (
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Target className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-amber-300 truncate">
                    {isZh ? activeChallenge.promptZh : activeChallenge.promptEn}
                  </div>
                  <div className="hidden sm:block text-[10px] font-bold text-slate-300 truncate">
                    {activeChallenge.promptEn}
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); speakEnglish(activeChallenge.promptEn, 'ibu'); }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 cursor-pointer shrink-0"
                  title={isZh ? '朗讀題目' : 'Speak Prompt'}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setActiveChallengeIdx(null); }}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-black cursor-pointer shrink-0"
                >
                  {isZh ? '結束' : 'Done'}
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglish(`${activeRoom.patternEn} ${activeRoom.actionEn}`, 'ibu');
                  }}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <Volume2 className="w-4 h-4 text-emerald-300 shrink-0 group-hover:scale-110 transition-transform" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">{activeRoom.patternEn}</div>
                    <div className="text-[10px] font-bold text-emerald-200 truncate hidden sm:block">
                      {isZh ? `${activeRoom.patternZh} • ${activeRoom.actionEn}` : activeRoom.actionEn}
                    </div>
                  </div>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.click();
                    setActiveChallengeIdx(0);
                    const ch = activeRoom.challenges?.[0];
                    if (ch) speakEnglish(ch.promptEn, 'ibu');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-indigo-500/80 hover:bg-indigo-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0 border border-indigo-300/40 cursor-pointer active:scale-95"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{isZh ? '方位挑戰' : 'Quiz'}</span>
                  {solvedChallengeIds.some((id) => activeRoom.challenges?.some((c) => c.id === id)) && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── Interactive Room Hotspots (Desktop/Tablet positioned on scene; Mobile clean card grid) ── */}
        <div className="relative z-20 flex-1 w-full overflow-y-auto sm:overflow-visible px-3 py-2 sm:p-0">
          {/* Tablet & Desktop Scenic Hotspots */}
          <div className="hidden sm:block relative w-full h-full">
            {activeRoom.objects.map((obj) => (
              <button
                key={obj.id}
                onClick={(e) => handleObjectInteract(obj, e)}
                style={{
                  left: `${obj.pos2d.left}%`,
                  top: `${obj.pos2d.top}%`,
                  width: `${obj.pos2d.width}%`,
                  height: `${obj.pos2d.height}%`
                }}
                className="absolute cursor-pointer rounded-2xl group transition-all duration-200 flex flex-col items-center justify-center hover:scale-105 active:scale-95"
                title={isZh ? `${obj.nameZh} (${obj.prepositionZh})` : `${obj.nameEn} (${obj.prepositionEn})`}
              >
                <div className={`w-full h-full rounded-2xl border-2 transition-all flex items-center justify-center ${
                  activeRoom.id === 'bedroom'
                    ? 'border-amber-300/70 bg-slate-950/15 group-hover:bg-amber-400/20 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                    : 'border-white/40 bg-slate-950/30 backdrop-blur-[2px] group-hover:bg-amber-500/35 group-hover:border-amber-300 shadow-xl'
                }`}>
                  {activeRoom.id !== 'bedroom' && (
                    <span className="text-3xl md:text-4xl drop-shadow-lg">{obj.icon}</span>
                  )}
                </div>
                <div className="mt-1 px-2.5 py-0.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-300/50 text-white text-[11px] font-black flex items-center gap-1 shadow-xl whitespace-nowrap">
                  <span>{obj.icon}</span>
                  <span>{isZh ? obj.nameZh : obj.nameEn}</span>
                  <span className="text-[10px] text-amber-300 font-mono hidden md:inline">({obj.prepositionEn})</span>
                </div>
              </button>
            ))}
          </div>

          {/* Mobile (<640px) Clean 2-Column Interactive Grid */}
          <div className="sm:hidden grid grid-cols-2 gap-2.5 pt-2 pb-20">
            {activeRoom.objects.map((obj) => (
              <button
                key={obj.id}
                onClick={(e) => handleObjectInteract(obj, e)}
                className="p-3 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/25 text-left text-white flex flex-col gap-1.5 shadow-lg active:scale-95 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{obj.icon}</span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-amber-500/25 text-amber-200 border border-amber-400/30">
                    {obj.prepositionEn}
                  </span>
                </div>
                <div className="text-xs font-black">{isZh ? obj.nameZh : obj.nameEn}</div>
                <div className="text-[10px] font-bold text-slate-300 line-clamp-2">{obj.sentenceEn}</div>
              </button>
            ))}
          </div>
        </div>

        {/* ── Bottom Quick Bar (Mobile-safe single row) ── */}
        <div className="relative z-30 mb-2 sm:mb-3 mx-auto px-2.5 sm:px-3 py-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-white shadow-lg flex items-center gap-1.5 sm:gap-2 pointer-events-auto max-w-[96vw]">
          <button
            onClick={handleOpenBackpack}
            className="px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-500/35 hover:bg-emerald-500/55 text-emerald-100 border border-emerald-400/40 text-xs font-black flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" />
            <span>{isZh ? `書包 (${items.length})` : `Bag (${items.length})`}</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              triggerAudio();
              soundEngine.click();
              setIsWardrobeOpen(true);
            }}
            className="px-2 sm:px-3 py-1.5 rounded-xl bg-sky-500/40 hover:bg-sky-500/60 text-sky-100 border border-sky-300/50 text-xs font-black flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>{isZh ? '更衣室' : 'Wardrobe'}</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              triggerAudio();
              soundEngine.click();
              setIsWisdomModalOpen(true);
            }}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-500/35 hover:bg-indigo-500/55 text-indigo-100 border border-indigo-400/40 text-xs font-black flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <span>📖</span>
            <span className="hidden sm:inline">{isZh ? '靈感卡' : 'Wisdom'}</span>
          </button>

          <button
            onClick={handleOpenNoticeBoard}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/35 hover:bg-amber-500/55 text-amber-100 border border-amber-400/40 text-xs font-black flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <span>📜</span>
            <span className="hidden sm:inline">{isZh ? '告示板' : 'Board'}</span>
          </button>

          <button
            onClick={handleLeaveHome}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-slate-200 border border-white/20 text-xs font-black flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <span>🚪</span>
            <span>{isZh ? '離開' : 'Exit'}</span>
          </button>
        </div>

        {/* ── Interactive Toast ── */}
        {useToast && (
          <div className="absolute top-28 sm:top-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl bg-slate-900/95 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-2xl border border-amber-400/60 backdrop-blur-md max-w-[92vw]">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{useToast}</span>
          </div>
        )}
      </div>

      {/* ── Wisdom Card Modal ── */}
      {isWisdomModalOpen && (
        <WisdomCardModal onClose={() => setIsWisdomModalOpen(false)} />
      )}

      {/* ── Interactive 3D Wardrobe Mirror Modal (Home-only) ── */}
      {isWardrobeOpen && (
        <WardrobeModal
          onClose={() => setIsWardrobeOpen(false)}
          onOutfitCommitted={onOutfitCommitted}
        />
      )}

      {/* ── Backpack Modal (fallback if StudentContext.openModal not present) ── */}
      {isBackpackOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
        >
          <div className="w-full max-w-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-3xl shadow-2xl border-2 border-emerald-400 dark:border-emerald-600 overflow-hidden flex flex-col max-h-[85vh] animate-scaleUp">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-2xl shadow-sm">🎒</span>
                <div>
                  <h3 className="text-base sm:text-lg font-heading font-black">
                    {isZh ? '個人探險書包 • 道具收納' : 'Explorer Backpack'}
                  </h3>
                  <p className="text-xs font-bold text-emerald-100">
                    {isZh ? '點擊道具可點讀英語發音，並在房間內使用' : 'Tap any item to hear English and use it at home'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBackpackOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-100 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { soundEngine.click(); setActiveCategory(tab.id); }}
                  className={`px-3 py-1 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                    activeCategory === tab.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {isZh ? tab.labelZh : tab.labelEn}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 min-h-[220px]">
              {filteredItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
                  <span className="text-5xl opacity-80 animate-pulse">📦</span>
                  <p className="text-sm font-black text-slate-600 dark:text-slate-300">
                    {isZh ? '書包裡目前沒有此類物品喔！' : 'No items in this category yet!'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {filteredItems.map((item, idx) => (
                    <div
                      key={`${item.id}_${idx}`}
                      onClick={() => handleUseItem(item)}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-2 border-slate-200 hover:border-emerald-400 dark:border-slate-700 dark:hover:border-emerald-500 transition-all shadow-sm cursor-pointer flex items-start gap-3"
                    >
                      <span className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center text-2xl shrink-0">
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-white truncate">{item.nameEn}</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); speakEnglish(item.nameEn); }}
                            className="p-1 rounded-lg hover:bg-emerald-200 dark:hover:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{item.nameZh}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Notice Board Modal ── */}
      {isNoticeBoardOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
        >
          <div className="w-full max-w-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-3xl shadow-2xl border-2 border-amber-400 dark:border-amber-600 overflow-hidden flex flex-col animate-scaleUp max-h-[85vh]">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-600 to-orange-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-2xl shadow-sm">📜</span>
                <div>
                  <h3 className="text-base sm:text-lg font-heading font-black">
                    {isZh ? '學習榮譽告示板 • 個人成果' : 'Honor Notice Board'}
                  </h3>
                  <p className="text-xs font-bold text-amber-100">
                    {isZh ? '霧臺國小自主英語探險家榮譽榜' : 'Wutai Explorer Achievements'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsNoticeBoardOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span className="w-12 h-12 rounded-xl bg-amber-500 text-white font-black text-xl flex items-center justify-center shadow-md">🎓</span>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-base font-black text-slate-800 dark:text-white font-heading">
                      {currentStudent?.nickname || (isZh ? '好學生' : 'Student')}
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                      {isZh ? '探險家' : 'Explorer'}
                    </span>
                    {semesterName && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-700 dark:text-indigo-300">
                        {semesterName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {isZh ? '學生座號：' : 'ID: '}{currentStudent?.student_id || (isZh ? '訪客身分' : 'Guest')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-300/50">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isZh ? '金幣' : 'Coins'}</span>
                  </div>
                  <div className="text-xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">{coins}</div>
                </div>
                <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-300/50">
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center justify-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{isZh ? '積分' : 'Points'}</span>
                  </div>
                  <div className="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-1">{questPoints}</div>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-300/50">
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1">
                    <Package className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{isZh ? '寶物' : 'Items'}</span>
                  </div>
                  <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">{items.length}</div>
                </div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-900/10 dark:bg-amber-950/30 border-2 border-amber-400/50">
                <div className="flex items-center justify-between pb-2 border-b border-amber-300/40 dark:border-amber-700/40">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-800 dark:text-amber-300">
                    <Pin className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                    <span>{isZh ? '今日英語靈感展示區' : 'Pinned Wisdom Card'}</span>
                  </div>
                  {pinnedWisdomCard && (
                    <button
                      onClick={handleUnpinCard}
                      className="text-[10px] text-rose-500 hover:text-rose-600 font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{isZh ? '取下' : 'Unpin'}</span>
                    </button>
                  )}
                </div>
                {pinnedWisdomCard ? (
                  <div className="mt-3 p-3 rounded-2xl bg-amber-50 dark:bg-slate-800 border border-amber-300 dark:border-amber-600/60 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/20 flex items-center justify-center text-xl shrink-0">
                      {pinnedWisdomCard.icon || '✨'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-black text-sm text-slate-800 dark:text-white">{pinnedWisdomCard.word}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs font-black text-slate-800 dark:text-white">"{pinnedWisdomCard.quoteEn}"</p>
                        <button
                          onClick={() => { soundEngine.click(); speakEnglish(pinnedWisdomCard.quoteEn); }}
                          className="p-1 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-1">{pinnedWisdomCard.quoteZh}</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400 text-center py-2">
                    {isZh ? '在臥室或書房打開「靈感卡」即可釘選喜愛的英語金句！' : 'Open Wisdom Card in your Bedroom or Study to pin a quote!'}
                  </p>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex justify-end shrink-0">
              <button
                onClick={() => setIsNoticeBoardOpen(false)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs cursor-pointer shadow-sm"
              >
                {isZh ? '好的，回到房間' : 'Back to Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomeScene;
