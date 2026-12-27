import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { useEasterEgg } from '../../hooks/useEasterEgg';
import { formatStudentDisplayName, isGuestStudent, isTeacherRoleStudent } from '../../utils/studentIdHelper';
import { isSuperuserSession, isTeacherSessionVerified } from '../../services/teacherAuthService';
import { TeacherAuthModal } from '../../components/TeacherAuthModal';
import { TOWN_LOCATIONS } from '../town/townData';
import { useTownEconomy } from '../town/useTownEconomy';
import { ShopModal } from '../town/ShopModal';
import { BackpackModal } from '../town/BackpackModal';
import { QuestBoardModal } from '../town/QuestBoardModal';
import { HomeScene } from '../town/HomeScene';
import { WisdomCardModal } from '../town/WisdomCardModal';
import { WardrobeModal } from '../town/WardrobeModal';
import { soundEngine, speakEnglish, stopSpeech } from '../../services/audio';
import { recordActivityStat } from '../../services/supabase';
import { WUTAI_3D_WORLD } from './worlds/wutaiWorld';
import { WUTAI_SCHOOL_INDOOR } from './worlds/wutaiSchoolIndoor';
import { WUTAI_HOME_INDOOR } from './worlds/wutaiHomeIndoor';
import { WUTAI_BOOKSTORE_INDOOR } from './worlds/wutaiBookstoreIndoor';
import { WUTAI_SUPERMARKET_INDOOR, getSupermarketSeasonTheme } from './worlds/wutaiSupermarketIndoor';
import { WUTAI_CINEMA_INDOOR } from './worlds/wutaiCinemaIndoor';
import { WUTAI_CLINIC_INDOOR } from './worlds/wutaiClinicIndoor';
import { WUTAI_STATION_INDOOR } from './worlds/wutaiStationIndoor';
import { WUTAI_PARK_INDOOR } from './worlds/wutaiParkIndoor';
import { WUTAI_PLAZA_INDOOR } from './worlds/wutaiPlazaIndoor';
import { SYDNEY_OPERA_WORLD } from './worlds/sydneyOperaWorld';
import { LONDON_WESTMINSTER_WORLD } from './worlds/londonWestminsterWorld';
import { UNIT_VIDEO_LIBRARY } from '../../data/unitVideoQuestionData';
import { YouTubeClipPlayer } from '../../components/common/YouTubeClipPlayer';
import { World3DCanvas } from './World3DCanvas';
import { Town3DDialogueHud } from './Town3DDialogueHud';
import { useTownMultiplayer } from './useTownMultiplayer';
import { TEACHER_FURNITURE_CATALOG } from './teacherFurnitureCatalog';
import { CLASS_QUEST_TEMPLATES } from './classQuestsCatalog';
import { ClassQuestTreePicker } from './ClassQuestTreePicker';
import {
  computeTagSpeedMultiplier,
  getTagPropById,
  isTagPropItem
} from './tagPropsCatalog';
import { groupInventoryItems } from '../../utils/inventoryHelper';
import { TagQuizModal } from './TagQuizModal';
import { TagNpcController } from './tagNpcEngine';
import {
  TOWN_QUICK_CHAT_PHRASES,
  TAG_QUICK_CHAT_PHRASES
} from './quickChatCatalog';
import {
  useTownSeason,
  SEASON_META,
  VALID_SEASON_OVERRIDES,
  CONCRETE_SEASONS,
  saveGlobalTownSeason
} from '../../services/townSeasonService';
import {
  ArrowLeft, Coins, Trophy, Package, ScrollText, Sparkles,
  Compass, Music, VolumeX, Sun, Moon, Eye, Map as MapIcon, DoorOpen,
  Users, ShieldCheck, Lock, Unlock, Hammer, CheckCircle2, UserX,
  ClipboardList, Clock, Volume2, X, Globe, Ticket, ExternalLink, Shirt, Plane, Info,
  Ghost, Zap, RotateCcw, MessageSquare, ChevronLeft, ChevronRight, ArrowDown, Send, Trash2, Keyboard,
  Settings, ShoppingCart, Film, Popcorn
} from 'lucide-react';

const WORLD_REGISTRY = {
  wutai: WUTAI_3D_WORLD,
  wutai_school_indoor: WUTAI_SCHOOL_INDOOR,
  wutai_home_indoor: WUTAI_HOME_INDOOR,
  wutai_bookstore_indoor: WUTAI_BOOKSTORE_INDOOR,
  wutai_supermarket_indoor: WUTAI_SUPERMARKET_INDOOR,
  wutai_cinema_indoor: WUTAI_CINEMA_INDOOR,
  wutai_clinic_indoor: WUTAI_CLINIC_INDOOR,
  wutai_station_indoor: WUTAI_STATION_INDOOR,
  wutai_park_indoor: WUTAI_PARK_INDOOR,
  wutai_plaza_indoor: WUTAI_PLAZA_INDOOR,
  sydney_opera: SYDNEY_OPERA_WORLD,
  london_westminster: LONDON_WESTMINSTER_WORLD
};

const WORLD_TRAVEL_DESTINATIONS = [
  {
    worldId: 'london_westminster',
    flag: '🇬🇧',
    badgeZh: 'NEW・水彩 3D・日夜雙版',
    badgeEn: 'NEW · Watercolor 3D · Day/Night',
    titleZh: '倫敦西敏街・大笨鐘',
    titleEn: 'London · Bridge Street & Big Ben',
    subtitleZh: '西敏地鐵站 → 維多利亞商街・雙層紅巴士・黑頭計程車・大笨鐘・西敏橋遠眺倫敦眼',
    subtitleEn: 'Westminster Station -> Victorian shops, red bus, Black Cab, Big Ben & rotating London Eye',
    accentClass: 'from-indigo-600 to-sky-600',
    tagClass: 'bg-amber-400/25 text-amber-200 border-amber-300/40'
  },
  {
    worldId: 'sydney_opera',
    flag: '🇦🇺',
    badgeZh: '港灣實景散步',
    badgeEn: 'Harbour Walk',
    titleZh: '雪梨歌劇院港灣',
    titleEn: 'Sydney Opera House Harbour',
    subtitleZh: '沿著雪梨海港砂岩步道近距離欣賞貝殼劇院外殼與港灣海景',
    subtitleEn: 'Stroll along the sandstone harbour promenade around the Sydney Opera House',
    accentClass: 'from-teal-600 to-cyan-600',
    tagClass: 'bg-sky-400/25 text-sky-200 border-sky-300/40'
  }
];

const formatCountdown = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const isBoughtQuestStatus = (status) => status === 'bought_item' || status === 'bought_apple';

const ACTION_REJECT_MESSAGES = {
  quest_expired: '任務已超過 5 分鐘限時，本輪結束！',
  quest_mismatch: '任務場次已更換，請查看最新任務！',
  must_be_at_shop: '請站在商店攤位旁完成購買！',
  allowance_already_used: '本輪任務臨時代金僅可使用一次喔！',
  allowance_confirm_timeout: '伺服器確認任務代金逾時，請再試一次！',
  must_return_to_classroom: '請走回霧臺國小教室內再交回任務！',
  must_approach_teacher_npc: '請走近教室內校長／老師身邊再交回任務！',
  teacher_session_revoked: '您的教師工作階段已失效或變更，請重新驗證！',
  must_buy_item_first: '請先於 3D 小鎮商店購買指定商品！',
  student_verification_required: '請先輸入 4 碼認證密碼取得 3D 入房憑證，才可使用官方金幣購買！',
  insufficient_coins: '3D 課堂官方金幣餘額不足！',
  purchase_in_progress: '購買確認中，請稍候再試！',
  quest_expired_refunded: '任務剛結束，系統已自動全額退還金幣！',
  furniture_limit_reached: '小鎮教師擺設數量已達上限！',
  reconnecting: '3D 多人連線重連中，請稍候幾秒再試！',
  must_be_at_home: '請回到「學生溫馨的家」內再使用更衣室確定今日穿搭！',
  outfit_already_committed_today: '今日已完成 1 次穿搭確定，明日台灣時間 00:00 重置！',
  outfit_not_committed_in_cloud: '雲端穿搭狀態尚未完成確定，請於更衣室再試一次！',
  quest_in_progress: '目前正在執行課堂任務中，完成後才能加入鬼抓人！',
  tag_banned_today: '你今日當鬼離線已達 3 次，今日禁止加入鬼抓人（請洽老師於教室公佈欄重置）！',
  tag_npc_already_active: '場上已由其他同學啟用 AI 夥伴（+2 NPC）！',
  lecture_chat_muted: '老師講授模式開啟中，快捷對話暫時靜音！',
  classroom_typing_disabled: '老師目前尚未開放教室自由打字！'
};

const STUDENT_TYPED_COLORS = [
  'text-emerald-700 dark:text-emerald-300',
  'text-cyan-700 dark:text-cyan-300',
  'text-violet-700 dark:text-violet-300',
  'text-rose-700 dark:text-rose-300',
  'text-indigo-700 dark:text-indigo-300',
  'text-teal-700 dark:text-teal-300',
  'text-fuchsia-700 dark:text-fuchsia-300',
  'text-orange-700 dark:text-orange-300'
];

function getStudentTypedColorClass(senderId = '') {
  const str = String(senderId || '');
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return STUDENT_TYPED_COLORS[h % STUDENT_TYPED_COLORS.length];
}

/**
 * Full-screen 3D Immersive Wutai Town (?view=town-3d).
 * - 30-student / 50-total caps with lightweight waiting queue & 20-min idle eviction
 * - 5-minute timed class quests (Supermarket textbook items) + Classroom Quest Wall
 * - Verified Teacher controls & Superuser support
 */
export const WutaiTown3DGame = ({ initialSceneId = 'wutai', words = [], onBack, onSwitchTo2D, onOpenTeacherHub }) => {
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang } = useI18n();
  const isZh = lang === 'zh-TW';
  const {
    currentStudent,
    coins,
    questPoints,
    inventory,
    updateInventory,
    updateDailyQuest,
    claimTeacherBonus,
    addCoins,
    addQuestPoints,
    completeTownClassQuest,
    applyTownWalletSnapshot,
    authenticateTownEntry,
    townWallet,
    townEntryTicket,
    sessionGen,
    committedOutfit,
    committedOutfitCode,
    activeTagPropBuff,
    activateTagProp,
    grantRandomTagProp
  } = useStudent();

  const isCloudStudent = Boolean(currentStudent?.student_id && !currentStudent.student_id.startsWith('98'));
  const [isTownPinModalOpen, setIsTownPinModalOpen] = useState(false);
  const [townPinInput, setTownPinInput] = useState('');
  const [townPinError, setTownPinError] = useState('');
  const [isTownPinBusy, setIsTownPinBusy] = useState(false);

  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;
  const updateInventoryRef = useRef(updateInventory);
  updateInventoryRef.current = updateInventory;

  const {
    teacherInfo,
    hasMetTeacherToday,
    townDialogueToast,
    teacherBonusToast,
    handleDialogueComplete,
    handleTeacherBonusClaimed,
    handleQuestProgress
  } = useTownEconomy({
    currentStudent,
    addCoins,
    addQuestPoints,
    updateDailyQuest,
    claimTeacherBonus
  });

  const locationsById = useMemo(() => {
    const map = {};
    TOWN_LOCATIONS.forEach((loc) => {
      map[loc.id] = loc;
    });
    return map;
  }, []);

  const [isTeacherVerified, setIsTeacherVerified] = useState(() => isTeacherSessionVerified());
  const [isSuperuser, setIsSuperuser] = useState(() => isSuperuserSession());

  // Sync verified teacher state immediately when student identity changes (ensures WS tears down admin rights)
  useEffect(() => {
    setIsTeacherVerified(isTeacherSessionVerified());
    setIsSuperuser(isSuperuserSession());
  }, [currentStudent?.student_id]);
  const [isTeacherAuthOpen, setIsTeacherAuthOpen] = useState(false);
  const handleHiddenTeacherTrigger = useEasterEgg(() => setIsTeacherAuthOpen(true), 5, 2000);
  const [isTeacherPanelOpen, setIsTeacherPanelOpen] = useState(false);
  const [isQuestWallOpen, setIsQuestWallOpen] = useState(false);
  const [selectedQuestTemplateId, setSelectedQuestTemplateId] = useState(CLASS_QUEST_TEMPLATES[0].id);
  const [questWithAllowance, setQuestWithAllowance] = useState(true);
  const [teacherBuildProp, setTeacherBuildProp] = useState(null);
  const [seasonControlScope, setSeasonControlScope] = useState('global');

  const [activeSceneId, setActiveSceneId] = useState(() => {
    const urlScene = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('scene') : null;
    if (urlScene && WORLD_REGISTRY[urlScene]) return urlScene;
    return WORLD_REGISTRY[initialSceneId] ? initialSceneId : 'wutai';
  });
  const [sydneyLoadProgress, setSydneyLoadProgress] = useState(0);
  const [isSydneyLoaded, setIsSydneyLoaded] = useState(false);
  const [isSydneyInfoOpen, setIsSydneyInfoOpen] = useState(false);
  const [isTravelModalOpen, setIsTravelModalOpen] = useState(false);
  const [homeInitialRoomId, setHomeInitialRoomId] = useState('living_room');
  const [isWisdomModalOpen, setIsWisdomModalOpen] = useState(false);
  const [outdoorReturnSpawn, setOutdoorReturnSpawn] = useState(null);
  const [transitionBanner, setTransitionBanner] = useState(null);
  const [cameraMode, setCameraMode] = useState('third');
  const [seatedInfo, setSeatedInfo] = useState(null);
  const [standUpSignal, setStandUpSignal] = useState(0);
  const [chalkToast, setChalkToast] = useState(null);
  const [kickBanner, setKickBanner] = useState(null);
  const [hasShoppingCart, setHasShoppingCart] = useState(false);
  const [supermarketSeasonMonth, setSupermarketSeasonMonth] = useState(null);
  const [isMobileGearOpen, setIsMobileGearOpen] = useState(false);
  const isSupermarketIndoor = activeSceneId === 'wutai_supermarket_indoor';
  const [cinemaTicketMovie, setCinemaTicketMovie] = useState(null);
  const [hasPopcorn, setHasPopcorn] = useState(false);
  const [isCinemaTicketModalOpen, setIsCinemaTicketModalOpen] = useState(false);
  const isCinemaIndoor = activeSceneId === 'wutai_cinema_indoor';
  const isCinemaScreening = Boolean(isCinemaIndoor && seatedInfo && cinemaTicketMovie);

  const [activeDialogueLocation, setActiveDialogueLocation] = useState(null);
  const [activeDialogueIsTeacher, setActiveDialogueIsTeacher] = useState(false);
  const [isSchoolTeacherMode, setIsSchoolTeacherMode] = useState(false);
  const [activeShopLocationId, setActiveShopLocationId] = useState(null);
  const [isHomeOpen, setIsHomeOpen] = useState(false);
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(false);
  const [isBackpackOpen, setIsBackpackOpen] = useState(false);
  const [isQuestBoardOpen, setIsQuestBoardOpen] = useState(false);
  const [questWallTab, setQuestWallTab] = useState('quests'); // 'quests' | 'tag_quits'
  const [isTagPropDrawerOpen, setIsTagPropDrawerOpen] = useState(false);
  const [pendingTagOverwriteProp, setPendingTagOverwriteProp] = useState(null);
  const [isLeaveTagWarnOpen, setIsLeaveTagWarnOpen] = useState(false);
  const [tagTickNow, setTagTickNow] = useState(() => Date.now());
  const tagDoorCooldownRef = useRef(0);
  const lastTagPingKeyRef = useRef('');
  const localPosRef = useRef({ sceneId: 'wutai', x: 0, z: 4, yaw: 0 });
  const npcControllerRef = useRef(null);
  const npcLoopDataRef = useRef({});
  const [isCompassDrawerOpen, setIsCompassDrawerOpen] = useState(false);
  const [isQuickChatOpen, setIsQuickChatOpen] = useState(false);
  const [isTeacherTownChatCollapsed, setIsTeacherTownChatCollapsed] = useState(true);
  const [isClassroomChatOpen, setIsClassroomChatOpen] = useState(false);
  const [isClassroomPhraseOpen, setIsClassroomPhraseOpen] = useState(false);
  const [classroomInput, setClassroomInput] = useState('');
  const [classroomUnreadCount, setClassroomUnreadCount] = useState(0);
  const [hasClassroomTeacherUnread, setHasClassroomTeacherUnread] = useState(false);
  const [isClassroomAtBottom, setIsClassroomAtBottom] = useState(true);
  const classroomScrollRef = useRef(null);
  const lastSeenClassroomKeyRef = useRef('');
  const [quickChatTickNow, setQuickChatTickNow] = useState(() => Date.now());
  const [isTownBgmActive, setIsTownBgmActive] = useState(true);
  const [teleportRequest, setTeleportRequest] = useState(null);
  const radarDotRef = useRef(null);
  const isTouchDevice = useMemo(
    () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0),
    []
  );
  const hudBlur = isTouchDevice ? '' : 'backdrop-blur-md';

  const joystickRef = useRef({ x: 0, y: 0 });
  const [joystickKnob, setJoystickKnob] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef(null);
  const transitionLockRef = useRef(false);

  const activeWorldManifest = WORLD_REGISTRY[activeSceneId] || WUTAI_3D_WORLD;
  const isIndoor = activeWorldManifest.sceneType === 'indoor';
  const isSydneyLandmark = activeWorldManifest.sceneType === 'glb_landmark';
  const isSydneyIframe = activeSceneId === 'sydney_opera';
  const isStationIndoor = activeSceneId === 'wutai_station_indoor';
  const isHomeIndoor = activeWorldManifest.indoorKind === 'home';
  const isClassroomIndoor = isIndoor && !isHomeIndoor;

  const displayName = useMemo(() => {
    if (!currentStudent) return '探索訪客';
    return formatStudentDisplayName(currentStudent, 'zh-TW');
  }, [currentStudent]);

  const confirmQuestAckRef = useRef(null);

  const handleRoomWalletSync = useCallback((walletMsg) => {
    if (!walletMsg?.ackIdentity) return;
    applyTownWalletSnapshot({
      expectedStudentId: walletMsg.ackIdentity.studentId,
      expectedSessionGen: walletMsg.ackIdentity.sessionGen,
      coins: walletMsg.coins,
      questPoints: walletMsg.questPoints,
      inventory: walletMsg.inventory
    });
  }, [applyTownWalletSnapshot]);

  const handleQuestBonusPoints = useCallback(async (pts, questMeta = null) => {
    const targetQId = questMeta?.questId;
    if (!targetQId) return;

    const ackIdentity = questMeta?.ackIdentity;
    const result = await completeTownClassQuest({
      questId: targetQId,
      bonusPoints: pts,
      paymentMethod: questMeta?.paymentMethod || 'coins',
      settledFromWorker: Boolean(questMeta?.settled),
      awarded: Boolean(questMeta?.awarded),
      alreadyClaimed: Boolean(questMeta?.alreadyClaimed),
      questPoints: questMeta?.questPoints ?? null,
      coins: questMeta?.coins ?? null,
      inventory: questMeta?.inventory ?? null,
      expectedStudentId: ackIdentity?.studentId ?? (currentStudent?.student_id || 'guest'),
      expectedSessionGen: ackIdentity?.sessionGen ?? sessionGen
    });
    if (result?.okToAck) {
      confirmQuestAckRef.current?.(targetQId);
    }
    if (!result?.awarded) {
      return;
    }
    const giftedProp = grantRandomTagProp ? await grantRandomTagProp() : null;
    soundEngine.win();
    setChalkToast(
      giftedProp
        ? (isZh
            ? `完成 5 分鐘課堂任務！獲得 3D 積分 +${pts}，並獲贈鬼抓人道具「${giftedProp.icon} ${giftedProp.nameZh}」！`
            : `Quest delivered! +${pts} pts & bonus Tag prop "${giftedProp.icon} ${giftedProp.nameEn}"!`)
        : (isZh ? `完成 5 分鐘課堂任務！獲得 3D 積分 +${pts}！` : `Quest delivered! +${pts} 3D Points!`)
    );
    setTimeout(() => setChalkToast(null), 4500);
  }, [completeTownClassQuest, currentStudent?.student_id, sessionGen, grantRandomTagProp, isZh]);

  const handleKickedOut = useCallback((msg) => {
    setKickBanner(msg || '你已被暫時移出 3D 課堂小鎮');
    setTimeout(() => {
      onSwitchTo2D?.();
    }, 2800);
  }, [onSwitchTo2D]);

  const handleSeatDenied = useCallback(() => {
    setSeatedInfo(null);
    setChalkToast('這張座位剛被同學坐走了，請選另一張空位！');
    setTimeout(() => setChalkToast(null), 3200);
  }, []);

  const handleActionRejected = useCallback((reason) => {
    const msg = ACTION_REJECT_MESSAGES[reason];
    if (!msg) return;
    setChalkToast(msg);
    setTimeout(() => setChalkToast(null), 3500);
  }, []);

  const {
    isWorkerEnabled,
    wsStatus,
    rejectionReason,
    queueInfo,
    selfPlayerId,
    remotePlayers,
    remoteRealPlayers,
    furniture,
    activeQuest,
    questSecondsLeft,
    questAllowance,
    myQuestStatus,
    lockClass,
    lectureMode,
    classroomTyping,
    globalSeasonOverride,
    quickChatFeed,
    classroomChatHistory,
    activeChatBubbles,
    chatCooldownUntil,
    seatDeniedSignal,
    isSim30Active,
    setIsSim30Active,
    inTagMode,
    tagState,
    guestExpiresAt,
    remoteJumpEvent,
    tagPlayerCount,
    runnerSceneCounts,
    localTagProtectedUntil,
    localTagDisguise,
    tagQuitBoard,
    myTagQuitCount,
    tagMarquee,
    tagCaughtEvent,
    isTagNpcOwner,
    isTagNpcActive,
    tagNpcOwnerName,
    tagServerNpcs,
    setLocalTagNpcs,
    sendMove,
    sendJump,
    sendSceneChange,
    sendSeatClaim,
    sendSeatRelease,
    sendCommitOutfit,
    joinTagGame,
    leaveTagGame,
    toggleTagNpcs,
    sendTagNpcSync,
    sendTagDisguise,
    sendTagQuizDone,
    sendTagSyncProp,
    sendTagPing,
    refreshTagQuits,
    resetTagQuitCount,
    issueClassQuest,
    endClassQuest,
    notifyBoughtItem,
    acceptClassQuest,
    submitClassQuest,
    confirmQuestAckReceived,
    placeFurniture,
    removeFurniture,
    kickPlayer,
    toggleClassLock,
    toggleLectureMode,
    setGlobalSeasonOverride,
    sendQuickChat,
    sendClassroomChat,
    toggleClassroomTyping,
    clearClassroomChat
  } = useTownMultiplayer({
    studentId: currentStudent?.student_id || '999999',
    displayName,
    nickname: currentStudent?.nickname || '',
    isTeacherVerified,
    townTicket: townEntryTicket,
    outfitCode: committedOutfitCode,
    sessionGen,
    onQuestBonusPoints: handleQuestBonusPoints,
    onRoomWalletSync: handleRoomWalletSync,
    onKickedOut: handleKickedOut,
    onSeatDenied: handleSeatDenied,
    onActionRejected: handleActionRejected
  });
  confirmQuestAckRef.current = confirmQuestAckReceived;

  const {
    globalOverride: townGlobalSeason,
    localPreview: townLocalPreview,
    effectiveSeason: townEffectiveSeason,
    setLocalPreview: setTownLocalPreview
  } = useTownSeason(globalSeasonOverride);

  const isInsideClassroom = activeSceneId === 'wutai_school_indoor' && !inTagMode;
  const inClassroomChannel = Boolean(isInsideClassroom && (Boolean(seatedInfo) || isTeacherVerified));

  useEffect(() => {
    if (!inClassroomChannel) {
      setIsClassroomChatOpen(false);
      setIsClassroomPhraseOpen(false);
      setClassroomUnreadCount(0);
      setHasClassroomTeacherUnread(false);
    } else if (!isTeacherVerified) {
      // Student seated in classroom cannot use Town public chat
      setIsQuickChatOpen(false);
    }
  }, [inClassroomChannel, isTeacherVerified]);

  useEffect(() => {
    if (isInsideClassroom && isTeacherVerified) {
      setIsTeacherTownChatCollapsed(true);
      setIsQuickChatOpen(false);
    } else {
      setIsTeacherTownChatCollapsed(false);
    }
  }, [isInsideClassroom, isTeacherVerified]);

  useEffect(() => {
    const latest = classroomChatHistory[classroomChatHistory.length - 1];
    if (!latest) {
      lastSeenClassroomKeyRef.current = '';
      setClassroomUnreadCount(0);
      setHasClassroomTeacherUnread(false);
      return;
    }
    if (isClassroomChatOpen) {
      lastSeenClassroomKeyRef.current = latest.key;
      setClassroomUnreadCount(0);
      setHasClassroomTeacherUnread(false);
      if (isClassroomAtBottom && classroomScrollRef.current) {
        classroomScrollRef.current.scrollTop = classroomScrollRef.current.scrollHeight;
      }
      return;
    }
    if (inClassroomChannel && latest.key !== lastSeenClassroomKeyRef.current) {
      lastSeenClassroomKeyRef.current = latest.key;
      setClassroomUnreadCount((c) => Math.min(99, c + 1));
      if (latest.isTeacher) setHasClassroomTeacherUnread(true);
    }
  }, [classroomChatHistory, isClassroomChatOpen, inClassroomChannel, isClassroomAtBottom]);

  useEffect(() => {
    const now = Date.now();
    const hasRecentFeed = quickChatFeed.some((m) => now - m.ts < 8000);
    if (!hasRecentFeed && chatCooldownUntil <= now && !isQuickChatOpen && !isClassroomChatOpen) {
      return undefined;
    }
    setQuickChatTickNow(now);
    const timer = setInterval(() => {
      setQuickChatTickNow(Date.now());
    }, 500);
    return () => clearInterval(timer);
  }, [quickChatFeed, chatCooldownUntil, isQuickChatOpen, isClassroomChatOpen]);

  // Ensure direct indoor entry (e.g. from 2D Home -> 3D Home) syncs server sceneId on WS connect
  useEffect(() => {
    if (wsStatus === 'connected' && activeSceneId !== 'wutai' && !isSydneyLandmark) {
      const target = WORLD_REGISTRY[activeSceneId];
      if (target) {
        sendSceneChange(activeSceneId, target.spawnPoint[0], target.spawnPoint[1], Math.PI);
      }
    }
  }, [wsStatus, activeSceneId, isSydneyLandmark, sendSceneChange]);

  const isGuestSession = !isTeacherRoleStudent(currentStudent) && isGuestStudent(currentStudent);
  const [localGuestExpiresAt, setLocalGuestExpiresAt] = useState(0);
  useEffect(() => {
    if (!isGuestSession) {
      setLocalGuestExpiresAt(0);
      return;
    }
    setLocalGuestExpiresAt((prev) => (prev > 0 ? prev : Date.now() + 5 * 60 * 1000));
  }, [isGuestSession]);

  const effectiveGuestExpiresAt = guestExpiresAt > 0 ? guestExpiresAt : localGuestExpiresAt;
  const [guestSecondsLeft, setGuestSecondsLeft] = useState(0);
  const guestWarnedRef = useRef(false);
  const guestExpiredTriggeredRef = useRef(false);
  useEffect(() => {
    if (!effectiveGuestExpiresAt || effectiveGuestExpiresAt <= 0) {
      setGuestSecondsLeft(0);
      guestWarnedRef.current = false;
      guestExpiredTriggeredRef.current = false;
      return;
    }
    const updateLeft = () => {
      const left = Math.max(0, Math.ceil((effectiveGuestExpiresAt - Date.now()) / 1000));
      setGuestSecondsLeft(left);
      if (left > 0 && left <= 30 && !guestWarnedRef.current) {
        guestWarnedRef.current = true;
        setChalkToast(
          isZh
            ? '⏳ 訪客體驗剩最後 30 秒，登入座號可無限暢遊 3D 小鎮！'
            : '⏳ 30s left in guest trial. Log in with your student ID for unlimited access!'
        );
        setTimeout(() => setChalkToast(null), 4000);
      }
      if (left <= 0 && !guestExpiredTriggeredRef.current) {
        guestExpiredTriggeredRef.current = true;
        handleKickedOut(
          isZh
            ? '訪客 5 分鐘體驗時間已到，請登入學生座號繼續暢遊 3D 小鎮！'
            : 'Guest 5-minute trial ended — log in with your student ID to continue!'
        );
      }
    };
    updateLeft();
    const timer = setInterval(updateLeft, 1000);
    return () => clearInterval(timer);
  }, [effectiveGuestExpiresAt, isZh, handleKickedOut]);

  const [jumpSignal, setJumpSignal] = useState(0);
  const handleLocalJump = useCallback(() => {
    soundEngine.click();
    if (!isSydneyLandmark) {
      sendJump();
    }
  }, [isSydneyLandmark, sendJump]);

  const useServerTownWallet = Boolean(isWorkerEnabled && isCloudStudent && townEntryTicket);
  const serverTownCoins = townWallet?.town_coins ?? 0;
  const displayCoins = coins ?? 0;
  const displayQuestPoints = useServerTownWallet ? (townWallet?.town_quest_points ?? 0) : (questPoints ?? 0);

  const handleEnterIndoor = useCallback((indoorWorldId, exitSpawn) => {
    if (transitionLockRef.current || !WORLD_REGISTRY[indoorWorldId]) return;
    const target = WORLD_REGISTRY[indoorWorldId];
    if (inTagMode && target.allowInTag === false) {
      setChalkToast(isZh ? `🚪 鬼抓人期間 ${target.titleZh} 暫停營業，請往教室或家裡躲藏！` : `🚪 ${target.titleEn} is closed during Tag! Hide in School or Home.`);
      setTimeout(() => setChalkToast(null), 2200);
      return;
    }
    if (inTagMode) {
      const remMs = 4000 - (Date.now() - tagDoorCooldownRef.current);
      if (remMs > 0) {
        setChalkToast(isZh ? `🚪 鬼抓人進門冷卻中（剩 ${Math.ceil(remMs / 1000)} 秒）` : `🚪 Tag door cooldown (${Math.ceil(remMs / 1000)}s)`);
        setTimeout(() => setChalkToast(null), 1600);
        return;
      }
      tagDoorCooldownRef.current = Date.now();
    }
    transitionLockRef.current = true;
    stopSpeech();
    soundEngine.click();
    setOutdoorReturnSpawn(exitSpawn);
    setTransitionBanner(isZh ? `🏫 走進 ${target.titleZh}...` : `🏫 Entering ${target.titleEn}...`);

    setTimeout(() => {
      setActiveSceneId(indoorWorldId);
      setSeatedInfo(null);
      sendSceneChange(indoorWorldId, target.spawnPoint[0], target.spawnPoint[1], Math.PI);
      setTimeout(() => {
        setTransitionBanner(null);
        transitionLockRef.current = false;
      }, 280);
    }, 220);
  }, [sendSceneChange, inTagMode, isZh]);

  const handleTravelToCity = useCallback((targetWorldId) => {
    if (transitionLockRef.current || !WORLD_REGISTRY[targetWorldId] || inTagMode) return;
    if (activeSceneId === targetWorldId) {
      setIsTravelModalOpen(false);
      return;
    }
    transitionLockRef.current = true;
    stopSpeech();
    soundEngine.click();
    setIsTravelModalOpen(false);
    setIsSydneyInfoOpen(false);
    setOutdoorReturnSpawn({ x: -20.4, z: 2.0, yaw: 0 });
    setIsSydneyLoaded(false);
    setSydneyLoadProgress(0);
    setTransitionBanner(
      targetWorldId === 'london_westminster'
        ? (isZh ? '🇬🇧 從霧臺車站出發，抵達倫敦西敏站・大笨鐘...' : '🇬🇧 Departing Wutai Station for London Westminster & Big Ben...')
        : (isZh ? '🇦🇺 從霧臺車站出發，飛往雪梨歌劇院港灣...' : '🇦🇺 Departing Wutai Station for Sydney Opera House...')
    );

    setTimeout(() => {
      setActiveSceneId(targetWorldId);
      setSeatedInfo(null);
      setTimeout(() => {
        setTransitionBanner(null);
        transitionLockRef.current = false;
      }, 280);
    }, 260);
  }, [activeSceneId, isZh, inTagMode]);

  const handleExitIndoor = useCallback(() => {
    if (transitionLockRef.current) return;
    if (inTagMode && !isSydneyLandmark) {
      const remMs = 4000 - (Date.now() - tagDoorCooldownRef.current);
      if (remMs > 0) {
        setChalkToast(isZh ? `🚪 鬼抓人出門冷卻中（剩 ${Math.ceil(remMs / 1000)} 秒）` : `🚪 Tag door cooldown (${Math.ceil(remMs / 1000)}s)`);
        setTimeout(() => setChalkToast(null), 1600);
        return;
      }
      tagDoorCooldownRef.current = Date.now();
    }
    transitionLockRef.current = true;
    stopSpeech();
    soundEngine.click();
    const returnedCart = activeSceneId === 'wutai_supermarket_indoor' && hasShoppingCart;
    if (returnedCart) {
      setHasShoppingCart(false);
    }
    if (activeSceneId === 'wutai_cinema_indoor') {
      setCinemaTicketMovie(null);
      setHasPopcorn(false);
      setIsCinemaTicketModalOpen(false);
    }
    setTransitionBanner(
      activeSceneId === 'london_westminster'
        ? (isZh ? '🚇 離開倫敦西敏站，搭車返回霧臺小鎮...' : '🚇 Leaving London Westminster, returning to Wutai Town...')
        : isSydneyLandmark
        ? (isZh ? '🚢 搭船離開雪梨港，返回霧臺小鎮...' : '🚢 Sailing back from Sydney Harbour to Wutai Town...')
        : isHomeIndoor
        ? (isZh ? '🏡 走出家門回到霧臺小鎮...' : '🏡 Exiting Home to Wutai Town...')
        : activeSceneId === 'wutai_bookstore_indoor'
        ? (isZh ? '📚 走出雲豹書局回到霧臺小鎮...' : '📚 Exiting Bookstore to Wutai Town...')
        : activeSceneId === 'wutai_supermarket_indoor'
        ? (isZh
            ? (returnedCart ? '🛒 已自動歸還購物推車，走出黑熊超市回到霧臺小鎮...' : '🐻 走出黑熊超市回到霧臺小鎮...')
            : (returnedCart ? '🛒 Cart returned! Exiting Supermarket to Wutai Town...' : '🐻 Exiting Supermarket to Wutai Town...'))
        : activeSceneId === 'wutai_cinema_indoor'
        ? (isZh ? '🎬 走出山豬影城回到霧臺小鎮...' : '🎬 Exiting Cinema to Wutai Town...')
        : activeSceneId === 'wutai_clinic_indoor'
        ? (isZh ? '🦉 走出貓頭鷹診所回到霧臺小鎮...' : '🦉 Exiting Clinic to Wutai Town...')
        : activeSceneId === 'wutai_station_indoor'
        ? (isZh ? '🚌 走出霧臺客運站回到霧臺小鎮...' : '🚌 Exiting Bus Station to Wutai Town...')
        : activeSceneId === 'wutai_park_indoor'
        ? (isZh ? '🐿️ 走出飛鼠公園回到霧臺小鎮...' : '🐿️ Exiting Park to Wutai Town...')
        : activeSceneId === 'wutai_plaza_indoor'
        ? (isZh ? '🌺 走出百步蛇集會所回到霧臺小鎮...' : '🌺 Exiting Gathering Hall to Wutai Town...')
        : (isZh ? '🏔️ 走出教室回到霧臺小鎮...' : '🏔️ Exiting Classroom to Wutai Town...')
    );

    setTimeout(() => {
      const defaultReturn = (activeSceneId === 'sydney_opera' || activeSceneId === 'london_westminster')
        ? { x: -20.4, z: 2.0, yaw: 0 }
        : activeSceneId === 'wutai_home_indoor'
        ? { x: -10.4, z: 15.8, yaw: 0 }
        : activeSceneId === 'wutai_bookstore_indoor'
        ? { x: -10.8, z: -17.2, yaw: 0 }
        : activeSceneId === 'wutai_supermarket_indoor'
        ? { x: 11.6, z: -16.8, yaw: 0 }
        : activeSceneId === 'wutai_cinema_indoor'
        ? { x: 20.2, z: 13.5, yaw: 0 }
        : activeSceneId === 'wutai_clinic_indoor'
        ? { x: 11.5, z: 10.2, yaw: 0 }
        : activeSceneId === 'wutai_station_indoor'
        ? { x: -20.4, z: 2.0, yaw: 0 }
        : activeSceneId === 'wutai_park_indoor'
        ? { x: 19.2, z: -4.0, yaw: 0 }
        : activeSceneId === 'wutai_plaza_indoor'
        ? { x: -19.4, z: -12.0, yaw: 0 }
        : { x: 0, z: -6.2, yaw: 0 };
      const ex = outdoorReturnSpawn || defaultReturn;
      setOutdoorReturnSpawn(ex);
      setIsWardrobeOpen(false);
      setIsSydneyInfoOpen(false);
      setActiveSceneId('wutai');
      setSeatedInfo(null);
      sendSceneChange('wutai', ex.x, ex.z, ex.yaw);
      setTimeout(() => {
        setTransitionBanner(null);
        transitionLockRef.current = false;
      }, 280);
    }, 220);
  }, [outdoorReturnSpawn, sendSceneChange, activeSceneId, isHomeIndoor, isSydneyLandmark, isZh, inTagMode, hasShoppingCart]);

  const handleToggleShoppingCart = useCallback(() => {
    soundEngine.click();
    setHasShoppingCart((prev) => {
      const next = !prev;
      setChalkToast(
        next
          ? (isZh ? '🛒 已推上購物推車！走出結帳出口會自動歸還。' : '🛒 Pushing shopping cart! Auto-returns on exit.')
          : (isZh ? '🛒 已歸還購物推車。' : '🛒 Shopping cart returned.')
      );
      setTimeout(() => setChalkToast(null), 2200);
      return next;
    });
  }, [isZh]);

  const handleClaimPopcorn = useCallback((silentIfRepeat = false) => {
    soundEngine.click();
    setHasPopcorn(true);
    const sid = currentStudent?.student_id || 'guest';
    const todayStr = new Date().toISOString().split('T')[0];
    const key = `wutai_cinema_popcorn_${sid}_${todayStr}`;
    let already = false;
    try {
      already = localStorage.getItem(key) === 'true';
    } catch {
      already = false;
    }
    if (!already) {
      try {
        localStorage.setItem(key, 'true');
      } catch {
        // ignore storage quota
      }
      addQuestPoints?.(2);
      setChalkToast(isZh ? '🍿 領取香甜爆米花！今日首次領取 +2 探索積分！' : '🍿 Popcorn claimed! First time today: +2 Quest Points!');
      setTimeout(() => setChalkToast(null), 2600);
    } else if (!silentIfRepeat) {
      setChalkToast(isZh ? '🍿 已領取爆米花（今日積分已領過，祝觀影愉快）！' : '🍿 Enjoy your popcorn! (Daily bonus already claimed)');
      setTimeout(() => setChalkToast(null), 2200);
    }
  }, [currentStudent?.student_id, addQuestPoints, isZh]);

  const handleSelectCinemaMovie = useCallback((movie) => {
    if (!movie) return;
    setCinemaTicketMovie(movie);
    handleClaimPopcorn(true);
    setIsCinemaTicketModalOpen(false);
    setChalkToast(
      isZh
        ? `🎫 已領取免費電影票《${movie.shortTitle || movie.title}》＋ 🍿 爆米花！請入內廳選座觀影`
        : `🎫 Free ticket & popcorn ready! Enter the hall and take a seat.`
    );
    setTimeout(() => setChalkToast(null), 3000);
  }, [handleClaimPopcorn, isZh]);

  const handleTicketRequiredBounce = useCallback(() => {
    soundEngine.click();
    setChalkToast(isZh ? '🎫 您還沒有買票哦！請先到右側售票處免費選片領票！' : '🎫 No ticket yet! Please pick a free movie at the ticket counter first.');
    setTimeout(() => setChalkToast(null), 2600);
  }, [isZh]);

  const handleExitScreeningSeat = useCallback(() => {
    soundEngine.click();
    setStandUpSignal((s) => s + 1);
    setSeatedInfo(null);
    sendSeatRelease();
  }, [sendSeatRelease]);

  useEffect(() => {
    if (isCinemaScreening) {
      soundEngine.pauseSceneBgm();
    } else if (isTownBgmActive) {
      soundEngine.resumeSceneBgm();
    }
  }, [isCinemaScreening, isTownBgmActive]);

  const handleSeatChange = useCallback((seat) => {
    setSeatedInfo(seat);
    if (seat) {
      sendSeatClaim(seat);
    } else {
      sendSeatRelease();
    }
  }, [sendSeatClaim, sendSeatRelease]);

  const handlePositionUpdate = useCallback((pos) => {
    localPosRef.current = { sceneId: activeSceneId, x: pos.x, z: pos.z, yaw: pos.yaw };
    if (radarDotRef.current) {
      const px = 50 + (pos.x / WUTAI_3D_WORLD.worldRadius) * 44;
      const py = 50 + (pos.z / WUTAI_3D_WORLD.worldRadius) * 44;
      radarDotRef.current.style.left = `${px}%`;
      radarDotRef.current.style.top = `${py}%`;
    }
    if (!isSydneyLandmark) {
      let forceFlush = false;
      const liveTag = npcLoopDataRef.current?.tagState;
      const isActiveGhostNow = Boolean(
        inTagMode &&
        liveTag?.phase === 'playing' &&
        liveTag?.ghostId === selfPlayerId &&
        liveTag?.ghostActiveSince > 0
      );
      if (isActiveGhostNow) {
        const nowTs = Date.now();
        const cands = [
          ...(npcLoopDataRef.current?.remoteRealPlayers || []).filter((p) => p?.inTag),
          ...(npcLoopDataRef.current?.tagServerNpcs || [])
        ];
        forceFlush = cands.some((c) => {
          if (!c || c.id === selfPlayerId) return false;
          if ((c.sceneId || 'wutai') !== activeSceneId) return false;
          if ((Number(c.tagProtectedUntil) || 0) > nowTs) return false;
          return Math.hypot((Number(c.x) || 0) - pos.x, (Number(c.z) || 0) - pos.z) <= 2.35;
        });
      }
      sendMove(pos.x, pos.z, pos.yaw, activeSceneId, forceFlush);
    }
  }, [sendMove, activeSceneId, isSydneyLandmark, inTagMode, selfPlayerId]);

  useEffect(() => {
    localPosRef.current.sceneId = activeSceneId;
  }, [activeSceneId]);

  const handleOpenLocation = useCallback((locId) => {
    if (inTagMode) return;
    const loc = locationsById[locId];
    if (!loc) return;
    stopSpeech();
    soundEngine.click();
    soundEngine.init();
    if (soundEngine.ctx && soundEngine.ctx.state === 'suspended') {
      soundEngine.ctx.resume().catch(() => {});
    }
    if (loc.id === 'home') {
      handleEnterIndoor('wutai_home_indoor', { x: -10.4, z: 15.8, yaw: 0 });
      return;
    }
    const isTeacher = Boolean(loc.id === teacherInfo.locationId && !hasMetTeacherToday);
    setIsSchoolTeacherMode(false);
    setActiveDialogueIsTeacher(isTeacher);
    setActiveDialogueLocation(loc);
  }, [locationsById, teacherInfo.locationId, hasMetTeacherToday, handleEnterIndoor, inTagMode]);

  const handleOpenSchoolVisitingTeacher = useCallback(() => {
    if (inTagMode) return;
    const schoolLoc = locationsById.school;
    if (!schoolLoc) return;
    stopSpeech();
    soundEngine.click();
    setActiveDialogueIsTeacher(false);
    setIsSchoolTeacherMode(true);
    setActiveDialogueLocation(schoolLoc);
  }, [locationsById, inTagMode]);

  const handleBlackboardSpeak = useCallback((textEn) => {
    if (!textEn) return;
    soundEngine.click();
    speakEnglish(textEn, 'school');
    setChalkToast(`🖤 黑板朗讀："${textEn}"`);
    setTimeout(() => setChalkToast(null), 3200);
  }, []);

  const handleHomePropInteract = useCallback((propData) => {
    if (!propData) return;
    soundEngine.correct();
    if (propData.sentenceEn) {
      speakEnglish(propData.sentenceEn, propData.voiceId || 'ibu');
    }
    if (propData.roomId) {
      handleQuestProgress('dialogue', 'home', propData.roomId);
    }
    if (propData.specialAction === 'backpack') {
      setIsBackpackOpen(true);
    } else if (propData.specialAction === 'wisdom') {
      setIsWisdomModalOpen(true);
    } else if (propData.specialAction === 'world_travel') {
      if (!inTagMode) {
        setIsTravelModalOpen(true);
      }
    } else if (propData.specialAction === 'wardrobe') {
      setIsWardrobeOpen(true);
    }
    setChalkToast(`${propData.icon || '🏡'} ${isZh ? propData.sentenceZh : propData.sentenceEn}`);
    setTimeout(() => setChalkToast(null), 3800);
  }, [handleQuestProgress, isZh, inTagMode]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key.toLowerCase() === 'v' && !activeDialogueLocation) {
        setCameraMode((prev) => (prev === 'third' ? 'first' : 'third'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDialogueLocation]);

  useEffect(() => {
    if (!isTownBgmActive) {
      soundEngine.stopSceneBgm();
      return;
    }
    soundEngine.init();
    if (soundEngine.ctx && soundEngine.ctx.state === 'suspended') {
      soundEngine.ctx.resume().catch(() => {});
    }
    if (isHomeOpen) {
      soundEngine.startSceneBgm('home');
    } else if (activeDialogueLocation) {
      soundEngine.startSceneBgm(activeDialogueLocation.id);
    } else if (isIndoor && activeWorldManifest.locationId) {
      soundEngine.startSceneBgm(activeWorldManifest.locationId);
    } else {
      soundEngine.startSceneBgm('town');
    }
  }, [isHomeOpen, activeDialogueLocation, isTownBgmActive, isIndoor, activeWorldManifest.locationId]);

  useEffect(() => {
    return () => {
      stopSpeech();
      soundEngine.stopSceneBgm();
    };
  }, []);

  const handleJoystickStart = (e) => {
    e.stopPropagation();
    const touch = e.touches ? e.touches[0] : e;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      maxR: rect.width * 0.38
    };
    updateJoystick(touch.clientX, touch.clientY);
  };

  const updateJoystick = (clientX, clientY) => {
    if (!joyOriginRef.current) return;
    const { cx, cy, maxR } = joyOriginRef.current;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joystickRef.current = { x: dx / maxR, y: dy / maxR };
    setJoystickKnob({ x: dx, y: dy });
  };

  const handleJoystickMove = (e) => {
    if (!joyOriginRef.current) return;
    const touch = e.touches ? e.touches[0] : e;
    updateJoystick(touch.clientX, touch.clientY);
  };

  const handleJoystickEnd = () => {
    joyOriginRef.current = null;
    joystickRef.current = { x: 0, y: 0 };
    setJoystickKnob({ x: 0, y: 0 });
  };

  const studentCountInTown = remoteRealPlayers.filter((p) => !p.isVerifiedTeacher).length + (isTeacherVerified ? 0 : 1);
  const totalCountInTown = remoteRealPlayers.length + 1;
  const teacherClassCode = currentStudent?.grade && !isTeacherRoleStudent(currentStudent)
    ? `${String(currentStudent.grade).padStart(2, '0')}${String(currentStudent.class || '01').padStart(2, '0')}`
    : '0301';

  const questProgressSummary = useMemo(() => {
    const all = [
      { id: 'self', displayName, questStatus: myQuestStatus, isVerifiedTeacher: isTeacherVerified },
      ...remoteRealPlayers
    ].filter((p) => !p.isVerifiedTeacher);
    const completed = all.filter((p) => p.questStatus === 'completed');
    const bought = all.filter((p) => isBoughtQuestStatus(p.questStatus));
    return { all, completed, bought };
  }, [remoteRealPlayers, displayName, myQuestStatus, isTeacherVerified]);

  const activeQuestMeta = useMemo(() => {
    if (!activeQuest) return null;
    return CLASS_QUEST_TEMPLATES.find((q) => q.targetItemId === activeQuest.targetItemId) || CLASS_QUEST_TEMPLATES[0];
  }, [activeQuest]);

  // ── Tag (鬼抓人) Derived State & Timers ──
  const isExecutingClassQuest = Boolean(
    activeQuest && !inTagMode && myQuestStatus !== 'completed' && myQuestStatus !== 'none'
  );
  const isTagTeacher = Boolean(isTeacherVerified || isTeacherRoleStudent(currentStudent));
  const isLocalGhost = Boolean(inTagMode && tagState?.phase === 'playing' && tagState.ghostId === selfPlayerId);
  const isLocalPendingGhost = Boolean(inTagMode && tagState?.phase === 'countdown' && tagState.pendingGhostId === selfPlayerId);
  const isLocalFrozen = Boolean(
    inTagMode && (tagState?.phase === 'countdown' || (isLocalGhost && tagState.ghostActiveSince === 0))
  );

  useEffect(() => {
    if (!inTagMode) return;
    const needsTick =
      tagState?.phase !== 'idle' ||
      Boolean(tagState?.disconnectedGhost) ||
      localTagProtectedUntil > Date.now();
    if (!needsTick) return;
    setTagTickNow(Date.now());
    const timer = setInterval(() => {
      setTagTickNow(Date.now());
    }, 250);
    return () => clearInterval(timer);
  }, [inTagMode, tagState?.phase, tagState?.countdownEndsAt, tagState?.ghostActiveSince, tagState?.ghostQuizEndsAt, tagState?.disconnectedGhost, localTagProtectedUntil]);

  useEffect(() => {
    if (inTagMode && tagState?.phase === 'playing' && Number(tagState?.ghostActiveSince || 0) > 0) {
      recordActivityStat('town-tag');
    }
  }, [inTagMode, tagState?.phase, tagState?.ghostActiveSince]);

  // Owner-computed +2 NPC local AI simulation & sync loop
  npcLoopDataRef.current = {
    tagState,
    tagServerNpcs,
    remoteRealPlayers,
    localTagProtectedUntil,
    selfPlayerId,
    activeSceneId
  };

  useEffect(() => {
    if (isTagNpcOwner && npcControllerRef.current && Array.isArray(tagServerNpcs) && tagServerNpcs.length > 0) {
      npcControllerRef.current.syncFromServer(tagServerNpcs, Date.now());
    }
  }, [isTagNpcOwner, tagServerNpcs]);

  useEffect(() => {
    if (!inTagMode || !isTagNpcOwner) {
      if (npcControllerRef.current) npcControllerRef.current.reset();
      setLocalTagNpcs([]);
      return undefined;
    }
    if (!npcControllerRef.current) {
      npcControllerRef.current = new TagNpcController();
    }
    if (Array.isArray(npcLoopDataRef.current.tagServerNpcs) && npcLoopDataRef.current.tagServerNpcs.length > 0) {
      npcControllerRef.current.syncFromServer(npcLoopDataRef.current.tagServerNpcs, Date.now());
    }
    let lastTickAt = Date.now();
    let lastSyncAt = 0;

    const stepOwnerNpcs = () => {
      const now = Date.now();
      const dt = Math.min(0.2, Math.max(0.02, (now - lastTickAt) / 1000));
      lastTickAt = now;
      const d = npcLoopDataRef.current;
      const realTagPlayers = [];
      for (const p of d.remoteRealPlayers || []) {
        if (p?.inTag) {
          realTagPlayers.push(p);
        }
      }
      if (d.selfPlayerId) {
        realTagPlayers.push({
          id: d.selfPlayerId,
          sceneId: localPosRef.current.sceneId || d.activeSceneId || 'wutai',
          x: localPosRef.current.x,
          z: localPosRef.current.z,
          inTag: true,
          tagProtectedUntil: d.localTagProtectedUntil || 0
        });
      }
      const next = npcControllerRef.current.step({
        dt,
        now,
        tagState: d.tagState,
        realTagPlayers
      });
      if (next.length > 0) {
        setLocalTagNpcs(next);
        if (now - lastSyncAt >= 250) {
          lastSyncAt = now;
          sendTagNpcSync(next);
        }
      }
    };

    stepOwnerNpcs();
    const timer = setInterval(stepOwnerNpcs, 100);
    return () => clearInterval(timer);
  }, [inTagMode, isTagNpcOwner, setLocalTagNpcs, sendTagNpcSync]);

  // Trigger Worker timer advance right when 3s countdown, 10s quiz, or 15s reconnect grace expires
  useEffect(() => {
    if (!inTagMode) {
      lastTagPingKeyRef.current = '';
      return;
    }
    if (tagState?.disconnectedGhost?.expiresAt > 0 && tagTickNow >= tagState.disconnectedGhost.expiresAt) {
      const k = `dg_${tagState.disconnectedGhost.expiresAt}`;
      if (lastTagPingKeyRef.current !== k) {
        lastTagPingKeyRef.current = k;
        sendTagPing();
      }
    } else if (tagState?.phase === 'countdown' && tagState.countdownEndsAt > 0 && tagTickNow >= tagState.countdownEndsAt) {
      const k = `cd_${tagState.countdownEndsAt}`;
      if (lastTagPingKeyRef.current !== k) {
        lastTagPingKeyRef.current = k;
        sendTagPing();
      }
    } else if (tagState?.phase === 'playing' && tagState.ghostActiveSince === 0 && tagState.ghostQuizEndsAt > 0 && tagTickNow >= tagState.ghostQuizEndsAt) {
      const k = `qz_${tagState.ghostQuizEndsAt}`;
      if (lastTagPingKeyRef.current !== k) {
        lastTagPingKeyRef.current = k;
        sendTagPing();
      }
    }
  }, [inTagMode, tagState, tagTickNow, sendTagPing]);

  // Sound feedback when caught
  useEffect(() => {
    if (!inTagMode || !tagCaughtEvent) return;
    if (tagCaughtEvent.newGhostId === selfPlayerId) {
      soundEngine.wrong();
    } else if (tagCaughtEvent.oldGhostId === selfPlayerId) {
      soundEngine.win();
    }
  }, [inTagMode, tagCaughtEvent, selfPlayerId]);

  const showTagQuizModal = Boolean(
    inTagMode &&
    isLocalGhost &&
    tagState?.ghostActiveSince === 0 &&
    tagState.ghostFreezeEndsAt <= tagTickNow &&
    tagState.ghostQuizEndsAt > tagTickNow
  );

  const hasSpeedBoost = Boolean(activeTagPropBuff?.effectType === 'speed');
  const activeDisguiseProp = activeTagPropBuff?.effectType === 'disguise' ? activeTagPropBuff.disguiseType : null;
  const ghostActiveSec = isLocalGhost && tagState?.ghostActiveSince > 0
    ? Math.max(0, (tagTickNow - tagState.ghostActiveSince) / 1000)
    : 0;
  const tagSpeedMult = computeTagSpeedMultiplier({
    isTeacher: isTagTeacher,
    isGhost: isLocalGhost,
    ghostActiveSec,
    hasSpeedBoost
  });

  const tagPropsInBackpack = useMemo(
    () => groupInventoryItems(inventory || []).filter((it) => isTagPropItem(it)),
    [inventory]
  );

  const handleJoinTagClick = () => {
    soundEngine.click();
    if (isIndoor || isSydneyLandmark) return;
    if (isExecutingClassQuest) {
      handleActionRejected('quest_in_progress');
      return;
    }
    if (!isTagTeacher && myTagQuitCount >= 3) {
      handleActionRejected('tag_banned_today');
      return;
    }
    if (!isWorkerEnabled || wsStatus !== 'connected') {
      setChalkToast(isZh ? '⚠️ 需連線至 3D 多人伺服器才能遊玩鬼抓人！' : '⚠️ Multiplayer connection required for Tag.');
      setTimeout(() => setChalkToast(null), 3000);
      return;
    }
    setActiveDialogueLocation(null);
    setIsCompassDrawerOpen(false);
    setIsQuestBoardOpen(false);
    setIsBackpackOpen(false);
    setIsWardrobeOpen(false);
    setIsTeacherPanelOpen(false);
    joinTagGame(hasSpeedBoost);
  };

  const handleRequestLeaveTag = () => {
    soundEngine.click();
    const realTagPlayerCount = remoteRealPlayers.length + (inTagMode ? 1 : 0);
    if ((isLocalGhost || isLocalPendingGhost) && realTagPlayerCount >= 4) {
      setIsLeaveTagWarnOpen(true);
      return;
    }
    setIsTagPropDrawerOpen(false);
    leaveTagGame();
  };

  const handleActivateTagPropInGame = async (propItem, bypassConfirm = false) => {
    if (!propItem) return;
    if (!bypassConfirm && activeTagPropBuff && activeTagPropBuff.itemId !== propItem.id) {
      setPendingTagOverwriteProp(propItem);
      return;
    }
    const res = await activateTagProp?.(propItem.id);
    setPendingTagOverwriteProp(null);
    if (!res?.ok) {
      soundEngine.wrong();
      return;
    }
    soundEngine.win();
    const nextIsSpeed = res.prop?.effectType === 'speed';
    if (inTagMode) {
      sendTagSyncProp(nextIsSpeed, true);
      if (res.prop?.effectType === 'disguise' && !isLocalGhost && !isLocalFrozen) {
        sendTagDisguise(res.prop.disguiseType);
      }
    }
    setIsTagPropDrawerOpen(false);
    setChalkToast(
      isZh
        ? `👻 已啟用「${res.prop.icon} ${res.prop.nameZh}」（有效 24 小時）！`
        : `👻 Activated "${res.prop.icon} ${res.prop.nameEn}" (24h)!`
    );
    setTimeout(() => setChalkToast(null), 3000);
  };

  const tagCenterCountdown = (() => {
    if (!inTagMode) return null;
    if (tagState?.phase === 'countdown' && tagState.countdownEndsAt > tagTickNow) {
      const sec = Math.min(3, Math.max(1, Math.ceil((tagState.countdownEndsAt - tagTickNow) / 1000)));
      return {
        num: sec,
        label: isZh ? '鬼抓人即將開始！隨機選鬼中...' : 'Tag starting! Picking Ghost...'
      };
    }
    if (isLocalGhost && tagState?.ghostActiveSince === 0 && tagState.ghostFreezeEndsAt > tagTickNow) {
      const sec = Math.min(3, Math.max(1, Math.ceil((tagState.ghostFreezeEndsAt - tagTickNow) / 1000)));
      return {
        num: sec,
        label: isZh ? '你成為新的鬼！定身倒數後答題開追！' : 'You are IT! Freeze countdown!'
      };
    }
    if (localTagProtectedUntil > tagTickNow) {
      const sec = Math.min(3, Math.max(1, Math.ceil((localTagProtectedUntil - tagTickNow) / 1000)));
      return {
        num: sec,
        label: isZh ? '新加入半透明無敵保護中' : 'Join protection active'
      };
    }
    return null;
  })();

  const renderWorldTravelModal = () => {
    if (!isTravelModalOpen) return null;
    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pointer-events-auto"
        onClick={() => setIsTravelModalOpen(false)}
      >
        <div
          className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 p-4 sm:p-5 shadow-2xl text-slate-800 dark:text-slate-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2 mb-3.5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-400/30 mb-1">
                <Plane className="w-3 h-3" />
                <span>{isZh ? '霧臺車站・國際旅遊線' : 'Wutai Station · World Travel'}</span>
              </div>
              <h3 className="text-base sm:text-lg font-black font-heading flex items-center gap-2">
                <span>🌍</span>
                <span>{isZh ? '選擇要探訪的異國城市' : 'Choose a World City to Explore'}</span>
              </h3>
            </div>
            <button
              onClick={() => setIsTravelModalOpen(false)}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            {WORLD_TRAVEL_DESTINATIONS.map((dest) => {
              const isHere = activeSceneId === dest.worldId;
              return (
                <button
                  key={dest.worldId}
                  onClick={() => handleTravelToCity(dest.worldId)}
                  className={`w-full text-left p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r ${dest.accentClass} text-white shadow-lg border border-white/25 hover:brightness-110 active:scale-[0.99] transition cursor-pointer flex items-center gap-3`}
                >
                  <div className="text-3xl sm:text-4xl shrink-0 drop-shadow">{dest.flag}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                      <span className="font-black text-sm sm:text-base leading-tight">
                        {isZh ? dest.titleZh : dest.titleEn}
                      </span>
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full border ${dest.tagClass}`}>
                        {isZh ? dest.badgeZh : dest.badgeEn}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-white/90 leading-snug line-clamp-2">
                      {isZh ? dest.subtitleZh : dest.subtitleEn}
                    </p>
                  </div>
                  <div className="shrink-0 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/25 text-xs font-black">
                    {isHere ? (isZh ? '目前在此' : 'Here') : (isZh ? '出發 →' : 'Go →')}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {isZh
                ? '💡 提示：進入倫敦後可點右上角切換「第一／第三人稱」與「日／夜」喔！'
                : '💡 Tip: In London, toggle 1st/3rd person & Day/Night from the top-right bar!'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  if (isSydneyIframe) {
    return (
      <div className="relative w-full h-[100dvh] bg-slate-950 overflow-hidden select-none">
        <iframe
          src="/sydney-harbour/index.html"
          title={isZh ? '雪梨港散步' : 'Sydney Harbour Walk'}
          className="w-full h-full border-0"
          allowFullScreen
        />
        <div className="absolute top-3 right-3 z-40 flex items-center gap-2">
          <button
            onClick={() => { soundEngine.click(); setIsTravelModalOpen(true); }}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-white text-xs sm:text-sm font-black backdrop-blur-md border border-sky-300/50 flex items-center gap-1.5 shadow-xl cursor-pointer active:scale-95"
            title={isZh ? '切換其他旅遊城市' : 'Switch Travel City'}
          >
            <Plane className="w-4 h-4" />
            <span className="hidden sm:inline">{isZh ? '去旅遊' : 'Travel'}</span>
          </button>
          <button
            onClick={handleExitIndoor}
            className="px-3 py-1.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-white text-xs sm:text-sm font-black backdrop-blur-md border border-amber-200/50 flex items-center gap-1.5 shadow-xl cursor-pointer active:scale-95"
            title={isZh ? '搭船返回霧臺小鎮' : 'Return to Wutai Town'}
          >
            <DoorOpen className="w-4 h-4" />
            <span>{isZh ? '回霧臺小鎮' : 'Back to Wutai'}</span>
          </button>
          <button
            onClick={() => {
              if (inTagMode) leaveTagGame();
              stopSpeech();
              soundEngine.stopSceneBgm();
              onBack?.();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white text-xs font-black backdrop-blur-md border border-white/20 flex items-center gap-1 shadow-xl cursor-pointer active:scale-95"
            title={isZh ? '回學習宇宙' : 'Home'}
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">{isZh ? '回學習宇宙' : 'Home'}</span>
          </button>
        </div>
        {renderWorldTravelModal()}
        {transitionBanner && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center text-white animate-fadeIn pointer-events-auto">
            <div className="text-lg sm:text-xl font-black font-heading animate-pulse">
              {transitionBanner}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[100dvh] bg-slate-950 overflow-hidden select-none">
      {/* ── 3D WebGL Town / Classroom World ── */}
      <World3DCanvas
        worldManifest={activeWorldManifest}
        spawnOverride={isIndoor ? null : outdoorReturnSpawn}
        locationsById={locationsById}
        visitingTeacherLocationId={teacherInfo.locationId}
        visitingTeacherId={teacherInfo.teacherKey}
        hasMetTeacherToday={hasMetTeacherToday}
        isDark={isDark}
        season={townEffectiveSeason}
        cameraMode={cameraMode}
        isDialogueOpen={Boolean(activeDialogueLocation) || showTagQuizModal}
        activeLocationId={activeDialogueLocation?.id || null}
        teleportRequest={teleportRequest}
        standUpSignal={standUpSignal}
        seatDeniedSignal={seatDeniedSignal}
        jumpSignal={jumpSignal}
        remoteJumpEvent={remoteJumpEvent}
        onJump={handleLocalJump}
        hasJumpButton={!seatedInfo}
        joystickRef={joystickRef}
        remotePlayers={isSydneyLandmark ? [] : remotePlayers}
        myQuestStatus={myQuestStatus}
        avatarOutfit={committedOutfit}
        isZh={isZh}
        placedFurniture={furniture}
        teacherBuildProp={isTeacherVerified && !inTagMode ? teacherBuildProp : null}
        inTagMode={inTagMode}
        tagState={tagState}
        tagSpeedMult={tagSpeedMult}
        isTagFrozen={isLocalFrozen}
        isLocalGhost={isLocalGhost}
        localTagProtectedUntil={localTagProtectedUntil}
        activeDisguiseProp={activeDisguiseProp}
        localTagDisguise={localTagDisguise}
        activeChatBubbles={activeChatBubbles}
        selfPlayerId={selfPlayerId}
        onTagDisguiseChange={sendTagDisguise}
        onInteractVisitingTeacher={handleOpenSchoolVisitingTeacher}
        onPlaceFurniture={placeFurniture}
        onRemoveFurniture={removeFurniture}
        onInteractLocation={handleOpenLocation}
        onEnterIndoor={handleEnterIndoor}
        onExitIndoor={handleExitIndoor}
        onBlackboardSpeak={handleBlackboardSpeak}
        onHomePropInteract={handleHomePropInteract}
        onOpenQuestWall={() => {
          setQuestWallTab('quests');
          setIsQuestWallOpen(true);
        }}
        onSeatChange={handleSeatChange}
        onPositionUpdate={handlePositionUpdate}
        onSceneLoadProgress={(pct) => setSydneyLoadProgress(pct)}
        onSceneLoaded={() => {
          setSydneyLoadProgress(100);
          setIsSydneyLoaded(true);
        }}
        hasShoppingCart={hasShoppingCart}
        supermarketSeasonMonth={supermarketSeasonMonth}
        onToggleShoppingCart={handleToggleShoppingCart}
        hasCinemaTicket={Boolean(cinemaTicketMovie)}
        hasPopcorn={hasPopcorn}
        onOpenCinemaTicketModal={() => setIsCinemaTicketModalOpen(true)}
        onTicketRequiredBounce={handleTicketRequiredBounce}
      />

      {/* ── Top Floating Glass HUD (Normal / Executing Class Quest / Tag Minimalist) ── */}
      <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
        {inTagMode ? (
          <div className="w-full flex flex-col items-center gap-2 pointer-events-none">
            {/* Row 1: Tag Top Bar (Left Status + Right Props Dropdown & View/Lang/Sound) */}
            <div className="w-full flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-wrap min-w-0">
                {!isIndoor && (
                  <button
                    onClick={handleRequestLeaveTag}
                    className="px-2 sm:px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-black border border-rose-300/50 flex items-center gap-1 shadow-lg cursor-pointer active:scale-95"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{isZh ? '離開鬼抓人' : 'Leave Tag'}</span>
                    <span className="sm:hidden">{isZh ? '離開' : 'Exit'}</span>
                  </button>
                )}

                <div className={`px-2 sm:px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 shadow-lg ${
                  isLocalGhost
                    ? 'bg-rose-950/90 dark:bg-rose-950/95 border-rose-400/70 text-rose-200'
                    : 'bg-slate-900/85 dark:bg-slate-950/90 border-emerald-400/40 text-emerald-200'
                }`}>
                  <Ghost className="w-3.5 h-3.5 shrink-0" />
                  {tagPlayerCount < 3 || tagState?.phase === 'idle' ? (
                    <span>
                      {isZh ? `等待加入 (${tagPlayerCount}/3)` : `Waiting (${tagPlayerCount}/3)`}
                    </span>
                  ) : tagState?.phase === 'countdown' ? (
                    <span>
                      {isZh ? `倒數選鬼 (${tagPlayerCount}人)` : `Starting (${tagPlayerCount})`}
                    </span>
                  ) : isLocalGhost ? (
                    <span>
                      {isZh ? `你是鬼！${tagSpeedMult}x (${tagPlayerCount}人)` : `IT! ${tagSpeedMult}x`}
                    </span>
                  ) : (
                    <span>
                      {isZh ? `逃跑中 ${tagSpeedMult}x (${tagPlayerCount}人)` : `Run ${tagSpeedMult}x (${tagPlayerCount})`}
                    </span>
                  )}
                </div>

                {(() => {
                  const lockedByOther = Boolean(isTagNpcActive && !isTagNpcOwner);
                  return (
                    <label
                      title={
                        lockedByOther
                          ? (isZh ? `已由 ${tagNpcOwnerName || '其他玩家'} 運算 +2 NPC` : `+2 NPC controlled by ${tagNpcOwnerName || 'another player'}`)
                          : (isZh ? '勾選後由你的裝置負責運算 2 名室外 AI 玩家（離開時自動退場）' : 'Spawn & host 2 outdoor AI NPCs on your device')
                      }
                      className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-black shadow-lg select-none transition-colors ${
                        lockedByOther
                          ? 'bg-slate-900/75 dark:bg-slate-950/85 border-slate-500/40 text-slate-300 cursor-not-allowed opacity-80'
                          : isTagNpcOwner
                          ? 'bg-violet-700/90 dark:bg-violet-800/95 border-violet-300/60 text-white cursor-pointer hover:bg-violet-600/95'
                          : 'bg-slate-900/85 dark:bg-slate-950/90 border-violet-400/40 text-violet-200 cursor-pointer hover:bg-slate-800/95 dark:hover:bg-slate-900/95'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isTagNpcActive}
                        disabled={lockedByOther}
                        onChange={(e) => {
                          soundEngine.click();
                          toggleTagNpcs(e.target.checked);
                        }}
                        className="w-3.5 h-3.5 rounded accent-violet-400 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span className="sm:hidden">🤖 +2</span>
                      <span className="hidden sm:inline">🤖 +2 NPC</span>
                      {lockedByOther && tagNpcOwnerName && (
                        <span className="hidden md:inline text-[10px] font-bold text-slate-300/90 max-w-[84px] truncate">
                          ({tagNpcOwnerName})
                        </span>
                      )}
                    </label>
                  );
                })()}

                {isLocalGhost && tagState?.phase === 'playing' && (
                  <div className="px-2 sm:px-2.5 py-1 rounded-xl bg-slate-900/85 dark:bg-slate-950/90 border border-amber-400/40 text-amber-200 text-[11px] font-black shadow-lg">
                    {isZh
                      ? `逃跑者：🏔️${runnerSceneCounts.outdoor} 🏫${runnerSceneCounts.school} 🏡${runnerSceneCounts.home}`
                      : `Runners: 🏔️${runnerSceneCounts.outdoor} 🏫${runnerSceneCounts.school} 🏡${runnerSceneCounts.home}`}
                  </div>
                )}

                {tagState?.disconnectedGhost && (
                  <div className="px-2 sm:px-2.5 py-1 rounded-xl bg-amber-950/90 border border-amber-400/60 text-amber-200 text-[11px] font-black shadow-lg animate-pulse">
                    {(() => {
                      const secLeft = Math.max(0, Math.ceil((tagState.disconnectedGhost.expiresAt - tagTickNow) / 1000));
                      return isZh
                        ? `⏳ 等待鬼重連 (${secLeft}s)`
                        : `⏳ Ghost reconnecting (${secLeft}s)`;
                    })()}
                  </div>
                )}

                {localTagDisguise && !isLocalGhost && (
                  <div className="px-2 sm:px-2.5 py-1 rounded-xl bg-emerald-600/90 border border-emerald-200/60 text-white text-[11px] font-black shadow-lg animate-pulse">
                    {isZh ? '🎭 偽裝生效中（移動即解除）' : '🎭 Disguised (Move to cancel)'}
                  </div>
                )}

                {isIndoor && (
                  <button
                    onClick={handleExitIndoor}
                    className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-white text-xs font-black border border-amber-200/50 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isZh ? '回街道' : 'Exit'}</span>
                  </button>
                )}
              </div>

              {/* Tag Top-Right: Locked Prop Pill + Downward Drawer + View/Lang/Sound */}
              <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
                {!showTagQuizModal && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        setIsTagPropDrawerOpen((p) => !p);
                      }}
                      className="px-2 sm:px-3 py-1.5 rounded-xl bg-slate-900/90 dark:bg-slate-950/95 hover:bg-slate-800 border border-amber-400/70 text-white text-xs font-black shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95"
                      title={isZh ? '鬼抓人道具' : 'Tag Props'}
                    >
                      {activeTagPropBuff ? (() => {
                        const meta = getTagPropById(activeTagPropBuff.itemId);
                        const hrs = Math.max(1, Math.ceil((activeTagPropBuff.expiresAt - Date.now()) / 3600000));
                        return (
                          <>
                            <span>{meta?.icon || '✨'}</span>
                            <span className="hidden sm:inline">{isZh ? (meta?.nameZh || '道具') : (meta?.nameEn || 'Prop')}</span>
                            <span className="text-amber-300">({hrs}h)</span>
                          </>
                        );
                      })() : (
                        <>
                          <Zap className="w-3.5 h-3.5 text-amber-400" />
                          <span className="hidden sm:inline">{isZh ? '道具' : 'Props'}</span>
                          <span className="text-amber-300">({tagPropsInBackpack.length})</span>
                        </>
                      )}
                    </button>

                    {isTagPropDrawerOpen && (
                      <div className="absolute top-full right-0 mt-2 z-50 w-72 max-w-[90vw] rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 border border-amber-400/60 p-3 text-white shadow-2xl space-y-2">
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                          <span className="text-xs font-black text-amber-300 flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5" />
                            <span>{isZh ? '鬼抓人道具（有效 24 小時）' : 'Tag Props (24h)'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsTagPropDrawerOpen(false)}
                            className="text-xs text-slate-400 hover:text-white cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                        {tagPropsInBackpack.length === 0 ? (
                          <div className="text-[11px] text-slate-400 font-bold py-2 text-center">
                            {isZh ? '背包內暫無道具，找回學校的外師或完成任務可獲得！' : 'No Tag props in backpack yet.'}
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-48 overflow-y-auto">
                            {tagPropsInBackpack.map((item) => (
                              <div
                                key={item.id}
                                className="px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-black truncate">
                                    {item.icon} {isZh ? item.nameZh : item.nameEn}
                                    {item.count > 1 && <span className="ml-1 text-amber-300">x{item.count}</span>}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {item.effectType === 'speed'
                                      ? (isZh ? '全身分跑速 +6%' : '+6% Speed (all roles)')
                                      : (isZh ? '逃跑者靜止 2 秒變身' : 'Stand still 2s to morph')}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleActivateTagPropInGame(item)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-[11px] font-black shrink-0 cursor-pointer"
                                >
                                  {isZh ? '啟用' : 'Use'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={() => setCameraMode((prev) => (prev === 'third' ? 'first' : 'third'))}
                  className={`px-2 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1 shadow-lg cursor-pointer active:scale-95 ${
                    cameraMode === 'first'
                      ? 'bg-sky-500/90 border-sky-200 text-white'
                      : 'bg-slate-900/80 dark:bg-slate-950/90 border-white/20 text-white hover:bg-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{cameraMode === 'first' ? (isZh ? '第一視角' : '1st') : (isZh ? '第三視角' : '3rd')}</span>
                </button>
                <button
                  onClick={() => { soundEngine.click(); toggleLang(); }}
                  className="p-1.5 sm:px-2 sm:py-1.5 rounded-xl bg-slate-900/80 dark:bg-slate-950/90 hover:bg-slate-800 text-sky-300 text-xs font-black border border-white/20 flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isZh ? 'EN' : '中'}</span>
                </button>
                <button
                  onClick={() => { soundEngine.click(); setIsTownBgmActive((p) => !p); }}
                  className="p-1.5 rounded-xl bg-slate-900/80 dark:bg-slate-950/90 hover:bg-slate-800 text-slate-200 border border-white/20 shadow-lg cursor-pointer"
                >
                  {isTownBgmActive ? <Music className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                </button>
              </div>
            </div>

            {/* Row 2: Steady Tag Broadcast Marquee directly under Top Bar (zero bounce, never clipped) */}
            {tagMarquee && (
              <div
                className={`px-4 sm:px-5 py-1.5 sm:py-2 rounded-2xl border-2 text-xs sm:text-sm font-black shadow-2xl max-w-[94vw] text-center tracking-wide pointer-events-none ${
                  tagMarquee.kind === 'new_ghost' || tagMarquee.kind === 'ghost_quit'
                    ? 'bg-gradient-to-r from-rose-700/95 via-amber-600/95 to-rose-700/95 border-amber-200/85 text-white'
                    : 'bg-slate-900/95 dark:bg-slate-950/95 border-amber-400/80 text-amber-100'
                }`}
              >
                📣 {tagMarquee.text}
              </div>
            )}

            {/* Row 3: Auto-stacked Tag Toast & Countdown beneath Marquee (zero overlap) */}
            {chalkToast && (
              <div className="px-4 py-2 rounded-2xl bg-emerald-900/95 border border-emerald-400/60 text-white text-xs sm:text-sm font-black shadow-xl max-w-[92vw] text-center pointer-events-none">
                {chalkToast}
              </div>
            )}

            {tagCenterCountdown && !showTagQuizModal && (
              <div className="flex flex-col items-center gap-1 pt-1 pointer-events-none">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-rose-600/90 border-4 border-amber-300 text-white font-black text-2xl sm:text-3xl flex items-center justify-center shadow-2xl">
                  {tagCenterCountdown.num}
                </div>
                <div className="px-3 py-1 rounded-full bg-slate-900/90 dark:bg-slate-950/95 border border-white/25 text-white text-xs font-black shadow-lg">
                  {tagCenterCountdown.label}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-wrap">
              <button
                onClick={() => {
                  if (inTagMode) leaveTagGame();
                  stopSpeech();
                  soundEngine.stopSceneBgm();
                  onBack?.();
                }}
                className="px-2 sm:px-3 py-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-white text-xs font-black backdrop-blur-md border border-white/20 flex items-center gap-1 shadow-lg cursor-pointer active:scale-95"
                title={isZh ? '回學習宇宙' : 'Home'}
              >
                <ArrowLeft className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">{isZh ? '回學習宇宙' : 'Home'}</span>
              </button>

              <div
                onClick={handleHiddenTeacherTrigger}
                className="px-2 sm:px-3 py-1.5 rounded-xl bg-slate-900/75 backdrop-blur-md border border-white/20 text-white text-xs sm:text-sm font-black font-heading flex items-center gap-1.5 shadow-lg cursor-pointer select-none"
              >
                <span>{activeWorldManifest.flagEmoji || (isSydneyLandmark ? '🌍' : isHomeIndoor ? '🏡' : isStationIndoor ? '🚌' : isIndoor ? '🏫' : '🏔️')}</span>
                <span className="hidden xs:inline">
                  {isSydneyLandmark || isIndoor
                    ? (isZh ? activeWorldManifest.titleZh : activeWorldManifest.titleEn)
                    : (isZh ? '霧臺小鎮 3D' : 'Wutai 3D')}
                </span>
                {isSydneyLandmark ? (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-sky-500/30 text-sky-200 border border-sky-400/40">
                    {isZh ? '單機探索' : 'Solo'}
                  </span>
                ) : (
                  <span
                    title={isZh ? `學生 ${studentCountInTown}/30・全鎮總人數 ${totalCountInTown}/50` : `Students ${studentCountInTown}/30 · Total ${totalCountInTown}/50`}
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono flex items-center gap-1 ${
                      wsStatus === 'connected'
                        ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-400/40'
                        : isSim30Active
                        ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>{studentCountInTown}/30</span>
                  </span>
                )}
                {!isSydneyLandmark && guestSecondsLeft > 0 && (
                  <span
                    title={isZh ? '訪客體驗剩餘時間（登入座號可無限暢遊）' : 'Guest trial time left (Log in for unlimited access)'}
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black border flex items-center gap-0.5 ${
                      guestSecondsLeft <= 30
                        ? 'bg-rose-500/35 text-rose-200 border-rose-400/50 animate-pulse'
                        : 'bg-amber-500/25 text-amber-200 border-amber-400/40'
                    }`}
                  >
                    ⏱ {Math.floor(guestSecondsLeft / 60)}:{String(guestSecondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
              </div>

              {isExecutingClassQuest && (
                <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/90 text-white text-xs font-black border border-amber-200/60 shadow-lg flex items-center gap-1">
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>{isZh ? '執行課堂任務中' : 'Class Quest Active'}</span>
                </div>
              )}

              {!isExecutingClassQuest && !isIndoor && !isSydneyLandmark && (
                <button
                  onClick={handleJoinTagClick}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1 shadow-lg cursor-pointer active:scale-95 ${
                    !isTagTeacher && myTagQuitCount >= 3
                      ? 'bg-slate-800/90 border-rose-400/50 text-rose-300'
                      : 'bg-gradient-to-r from-rose-600/90 to-purple-600/90 hover:from-rose-500 hover:to-purple-500 border-rose-300/50 text-white'
                  }`}
                  title={isZh ? '加入平行空間鬼抓人遊戲' : 'Join 3D Tag Game'}
                >
                  <Ghost className="w-3.5 h-3.5" />
                  <span>
                    {!isTagTeacher && myTagQuitCount >= 3
                      ? (isZh ? '今日鬼抓人禁玩' : 'Tag Banned')
                      : (isZh ? '我要玩鬼抓人' : 'Play Tag')}
                  </span>
                  {tagPlayerCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-black/30 font-mono text-[10px]">
                      {tagPlayerCount}
                    </span>
                  )}
                </button>
              )}

              {!isExecutingClassQuest && (!isIndoor || isStationIndoor) && (
                <button
                  onClick={() => { soundEngine.click(); setIsTravelModalOpen(true); }}
                  className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-white text-xs font-black backdrop-blur-md border border-sky-300/50 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                  title={isZh ? '從霧臺車站出發探訪異國城市（倫敦／雪梨）' : 'Travel to World Cities (London / Sydney)'}
                >
                  <Plane className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isZh ? '去旅遊' : 'Travel'}</span>
                </button>
              )}

              {isSydneyLandmark && (
                <>
                  <button
                    onClick={handleExitIndoor}
                    className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-white text-xs font-black backdrop-blur-md border border-amber-200/50 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                    title={isZh ? '返回霧臺小鎮' : 'Return to Wutai Town'}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isZh ? '回霧臺' : 'Wutai'}</span>
                  </button>
                  <button
                    onClick={() => { soundEngine.click(); setIsSydneyInfoOpen(true); }}
                    className="p-1.5 sm:px-2.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-sky-200 text-xs font-black backdrop-blur-md border border-white/20 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                    title={isZh ? '景點介紹與模型資訊' : 'Landmark Info & Attribution'}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isZh ? '景點資訊' : 'Info'}</span>
                  </button>
                </>
              )}

              {isIndoor && (
                <>
                  <button
                    onClick={handleExitIndoor}
                    className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-500/85 hover:bg-amber-400 text-white text-xs font-black backdrop-blur-md border border-amber-200/50 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                    title={isZh ? '走出室內回到街道' : 'Exit to Street'}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isZh ? '回街道' : 'Exit'}</span>
                  </button>
                  {isClassroomIndoor && (
                    <button
                      onClick={() => { setQuestWallTab('quests'); setIsQuestWallOpen(true); }}
                      className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-teal-600/85 hover:bg-teal-500 text-white text-xs font-black backdrop-blur-md border border-teal-300/40 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                      title={isZh ? '查看教室公佈欄（任務進度 / 當鬼離線統計）' : 'Classroom Bulletin Board'}
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{isZh ? '公佈欄' : 'Board'}</span>
                    </button>
                  )}
                  {!isExecutingClassQuest && isHomeIndoor && (
                    <>
                      <button
                        onClick={() => {
                          soundEngine.click();
                          setIsWardrobeOpen(true);
                        }}
                        className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-white text-xs font-black backdrop-blur-md border border-sky-300/50 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                        title={isZh ? '家中互動更衣室（3D 試穿 & 確定今日穿搭）' : 'Home Wardrobe (3D Mirror & Daily Outfit)'}
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{isZh ? '更衣室' : 'Wardrobe'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setHomeInitialRoomId('living_room');
                          setIsHomeOpen(true);
                        }}
                        className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-lime-600/85 hover:bg-lime-500 text-white text-xs font-black backdrop-blur-md border border-lime-300/40 flex items-center gap-1 shadow cursor-pointer active:scale-95"
                        title={isZh ? '切換為 2D 溫馨房間與方位小挑戰' : 'Open 2D Room View & Quiz'}
                      >
                        <MapIcon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{isZh ? '2D 房間' : '2D Rooms'}</span>
                      </button>
                    </>
                  )}
                </>
              )}

              {!isExecutingClassQuest && !isIndoor && onSwitchTo2D && (
                <button
                  onClick={() => { stopSpeech(); soundEngine.stopSceneBgm(); onSwitchTo2D(); }}
                  className="hidden md:flex px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-slate-100 text-xs font-black backdrop-blur-md border border-white/20 items-center gap-1 shadow cursor-pointer"
                  title={isZh ? '切換回 2D 全景版小鎮' : 'Switch to 2D Town'}
                >
                  <MapIcon className="w-3.5 h-3.5 text-sky-300" />
                  <span>{isZh ? '2D 版' : '2D'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto flex-wrap justify-end">
              {/* ── Desktop: Full Utility Row (>= 640px) ── */}
              <div className="hidden sm:flex items-center gap-1.5">
                {isTeacherVerified ? (
                  <button
                    onClick={() => setIsTeacherPanelOpen((p) => !p)}
                    className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-black backdrop-blur-md border flex items-center gap-1 shadow-lg cursor-pointer active:scale-95 ${
                      isTeacherPanelOpen || teacherBuildProp
                        ? 'bg-amber-500 border-amber-200 text-white'
                        : 'bg-amber-600/85 hover:bg-amber-500 border-amber-300/40 text-white'
                    }`}
                    title={isZh ? '教師課堂控台（擺設、5分鐘任務、踢出/鎖定）' : 'Teacher Classroom Console'}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isSuperuser ? (isZh ? '超級控台' : 'Super Admin') : (isZh ? '教師控台' : 'Teacher')}</span>
                  </button>
                ) : !isExecutingClassQuest ? (
                  <button
                    onClick={() => setIsTeacherAuthOpen(true)}
                    className="px-2 py-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-amber-300 text-xs font-black backdrop-blur-md border border-amber-400/30 flex items-center gap-1 shadow-lg cursor-pointer"
                    title={isZh ? '輸入教師後台密碼以解鎖教師控台' : 'Teacher Login'}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{isZh ? '教師驗證' : 'Teacher'}</span>
                  </button>
                ) : null}

                <button
                  onClick={() => setCameraMode((prev) => (prev === 'third' ? 'first' : 'third'))}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-black backdrop-blur-md border flex items-center gap-1 shadow-lg cursor-pointer active:scale-95 transition-all ${
                    cameraMode === 'first'
                      ? 'bg-sky-500/90 border-sky-200 text-white'
                      : 'bg-slate-900/75 border-white/20 text-white hover:bg-slate-800'
                  }`}
                  title={isZh ? '切換第一人稱 / 第三人稱視角 (快捷鍵 V)' : 'Toggle 1st / 3rd Person View (V)'}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{cameraMode === 'first' ? (isZh ? '第一視角' : '1st View') : (isZh ? '第三視角' : '3rd View')}</span>
                </button>

                {!isExecutingClassQuest && (
                  <button
                    onClick={() => setIsQuestBoardOpen(true)}
                    className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-indigo-600/85 hover:bg-indigo-500 text-white text-xs font-black backdrop-blur-md border border-indigo-300/40 flex items-center gap-1 shadow-lg cursor-pointer"
                    title={isZh ? '每日個人探索任務' : 'Daily Quests'}
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{isZh ? '每日' : 'Quests'}</span>
                  </button>
                )}

                {!isExecutingClassQuest && (
                  <button
                    onClick={() => setIsBackpackOpen(true)}
                    className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-amber-600/85 hover:bg-amber-500 text-white text-xs font-black backdrop-blur-md border border-amber-300/40 flex items-center gap-1 shadow-lg cursor-pointer"
                    title={isZh ? '冒險背包' : 'Backpack'}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{inventory?.length || 0}</span>
                  </button>
                )}

                <button
                  onClick={() => { soundEngine.click(); toggleLang(); }}
                  className="p-1.5 sm:px-2 sm:py-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-sky-300 text-xs font-black backdrop-blur-md border border-white/20 flex items-center gap-1 shadow-lg cursor-pointer"
                  title={isZh ? 'Switch to English' : '切換繁體中文'}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isZh ? 'EN' : '中'}</span>
                </button>

                <button
                  onClick={() => { soundEngine.click(); toggleTheme(); }}
                  className="p-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-amber-300 backdrop-blur-md border border-white/20 shadow-lg cursor-pointer"
                  title={isDark ? (isZh ? '切換為日間風景' : 'Day Sky') : (isZh ? '切換為星空夜景' : 'Night Sky')}
                >
                  {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>

                <button
                  onClick={() => { soundEngine.click(); setIsTownBgmActive((p) => !p); }}
                  className="p-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-slate-200 backdrop-blur-md border border-white/20 shadow-lg cursor-pointer"
                  title={isTownBgmActive ? (isZh ? '靜音背景音樂' : 'Mute BGM') : (isZh ? '播放背景音樂' : 'Play BGM')}
                >
                  {isTownBgmActive ? <Music className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                </button>
              </div>

              {!isIndoor && (
                <button
                  onClick={() => setIsCompassDrawerOpen((prev) => !prev)}
                  className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs font-black backdrop-blur-md border border-emerald-300/40 flex items-center gap-1 shadow-lg cursor-pointer active:scale-95"
                  title={isZh ? '小鎮地標快速導航傳送' : 'Landmark Teleport'}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isZh ? '地標傳送' : 'Map'}</span>
                </button>
              )}

              {isSupermarketIndoor && hasShoppingCart && (
                <button
                  onClick={handleToggleShoppingCart}
                  className="px-2 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-black backdrop-blur-md border border-emerald-300/40 flex items-center gap-1 shadow-lg cursor-pointer"
                  title={isZh ? '目前正推著購物推車（點擊可收起/歸還）' : 'Pushing Shopping Cart'}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isZh ? '推車中' : 'Cart'}</span>
                </button>
              )}

              {isSupermarketIndoor && (
                <select
                  value={supermarketSeasonMonth ?? ''}
                  onChange={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null;
                    setSupermarketSeasonMonth(v);
                  }}
                  aria-label={isZh ? '預覽超市季節特展月份' : 'Preview Supermarket Season Month'}
                  className="px-2 py-1.5 rounded-xl bg-slate-900/85 text-amber-300 text-[11px] font-black border border-amber-400/35 shadow-lg cursor-pointer outline-none"
                >
                  <option value="">{isZh ? '📅 本月特展' : '📅 Current'}</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
                    const th = getSupermarketSeasonTheme(m);
                    return (
                      <option key={m} value={m}>
                        {th.icon} {isZh ? `${m}月` : `M${m}`}
                      </option>
                    );
                  })}
                </select>
              )}

              <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md border border-white/20 text-xs font-black text-white shadow-lg">
                {questAllowance > 0 && (
                  <span
                    title={isZh ? '本輪任務專用臨時代金（不影響真實金幣）' : 'Temporary Quest Allowance'}
                    className="flex items-center gap-0.5 text-emerald-300 border-r border-white/20 pr-1.5"
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    +{questAllowance}
                  </span>
                )}
                <span
                  className="flex items-center gap-1 text-amber-300"
                  title={isZh ? '個人宇宙金幣（日常採購存入 2D+3D 共用背包）' : 'Personal Coins (Shared 2D+3D Backpack)'}
                >
                  <Coins className="w-3.5 h-3.5" />
                  {displayCoins}
                </span>
                {useServerTownWallet && (
                  <span
                    className="hidden md:flex items-center gap-0.5 text-indigo-300 border-l border-white/20 pl-1.5"
                    title={isZh ? '3D 官方課堂錢包（限課堂任務使用）' : '3D Official Quest Wallet'}
                  >
                    <span>🏛️</span>
                    {serverTownCoins}
                  </span>
                )}
                <span className="hidden xs:flex items-center gap-1 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5" />
                  {displayQuestPoints}
                </span>
              </div>

              {/* ── Mobile: Downward Gear Dropdown (< 640px) ── */}
              <div className="relative sm:hidden">
                <button
                  onClick={() => { soundEngine.click(); setIsMobileGearOpen((p) => !p); }}
                  className={`p-1.5 rounded-xl backdrop-blur-md border shadow-lg cursor-pointer transition-all ${
                    isMobileGearOpen
                      ? 'bg-emerald-600 border-emerald-300 text-white'
                      : 'bg-slate-900/80 border-white/25 text-slate-100'
                  }`}
                  title={isZh ? '更多功能設定' : 'Settings & Tools'}
                >
                  <Settings className="w-4 h-4" />
                </button>
                {isMobileGearOpen && (
                  <div className="absolute right-0 top-full mt-2 w-48 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/20 shadow-2xl p-1.5 flex flex-col gap-1 z-50 text-xs font-black text-white">
                    <button
                      onClick={() => {
                        setCameraMode((prev) => (prev === 'third' ? 'first' : 'third'));
                        setIsMobileGearOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left"
                    >
                      <Eye className="w-4 h-4 text-sky-400" />
                      <span>{cameraMode === 'first' ? (isZh ? '切回第三視角' : '3rd Person View') : (isZh ? '切第一人稱視角' : '1st Person View')}</span>
                    </button>
                    {!isExecutingClassQuest && (
                      <button
                        onClick={() => { setIsQuestBoardOpen(true); setIsMobileGearOpen(false); }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left"
                      >
                        <ScrollText className="w-4 h-4 text-indigo-400" />
                        <span>{isZh ? '每日探索任務' : 'Daily Quests'}</span>
                      </button>
                    )}
                    {!isExecutingClassQuest && (
                      <button
                        onClick={() => { setIsBackpackOpen(true); setIsMobileGearOpen(false); }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center justify-between text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Package className="w-4 h-4 text-amber-400" />
                          <span>{isZh ? '冒險背包' : 'Backpack'}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/25 text-amber-300 text-[10px]">{inventory?.length || 0}</span>
                      </button>
                    )}
                    <button
                      onClick={() => { soundEngine.click(); toggleLang(); setIsMobileGearOpen(false); }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left"
                    >
                      <Globe className="w-4 h-4 text-sky-300" />
                      <span>{isZh ? 'Switch to English' : '切換繁體中文'}</span>
                    </button>
                    <button
                      onClick={() => { soundEngine.click(); toggleTheme(); setIsMobileGearOpen(false); }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left"
                    >
                      {isDark ? <Moon className="w-4 h-4 text-cyan-300" /> : <Sun className="w-4 h-4 text-amber-300" />}
                      <span>{isDark ? (isZh ? '切換日間風景' : 'Day Sky') : (isZh ? '切換星空夜景' : 'Night Sky')}</span>
                    </button>
                    <button
                      onClick={() => { soundEngine.click(); setIsTownBgmActive((p) => !p); setIsMobileGearOpen(false); }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-left"
                    >
                      {isTownBgmActive ? <Music className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                      <span>{isTownBgmActive ? (isZh ? '靜音背景音樂' : 'Mute BGM') : (isZh ? '播放背景音樂' : 'Play BGM')}</span>
                    </button>
                    {isTeacherVerified ? (
                      <button
                        onClick={() => { setIsTeacherPanelOpen((p) => !p); setIsMobileGearOpen(false); }}
                        className="w-full px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 flex items-center gap-2.5 text-left"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{isSuperuser ? (isZh ? '超級控台' : 'Super Admin') : (isZh ? '教師控台' : 'Teacher Console')}</span>
                      </button>
                    ) : !isExecutingClassQuest ? (
                      <button
                        onClick={() => { setIsTeacherAuthOpen(true); setIsMobileGearOpen(false); }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-amber-300 flex items-center gap-2.5 text-left"
                      >
                        <Lock className="w-4 h-4" />
                        <span>{isZh ? '教師驗證' : 'Teacher Login'}</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>

              {!isExecutingClassQuest && isWorkerEnabled && isCloudStudent && !isTeacherVerified && !townEntryTicket && (
                <button
                  onClick={() => { setTownPinError(''); setTownPinInput(''); setIsTownPinModalOpen(true); }}
                  className="px-2 py-1 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white text-[11px] font-black border border-indigo-300/50 shadow-lg cursor-pointer animate-pulse"
                  title={isZh ? '輸入 4 碼密碼驗證座號以啟用 3D 官方錢包與任務領獎' : 'Verify 4-digit PIN for official 3D wallet'}
                >
                  {isZh ? '🔐 認證 3D 錢包' : '🔐 Verify 3D'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Top-Center Stacked Banners (5-Min Quest Banner + 3D Home 5-Room Quick Bar, Zero Overlap) ── */}
      {!inTagMode && !activeDialogueLocation && ((activeQuest) || isHomeIndoor) && (
        <div className="absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1.5 w-[94vw] max-w-2xl pointer-events-none">
          {activeQuest && (
            <div className="pointer-events-auto px-3.5 sm:px-4 py-2 rounded-2xl bg-slate-900/90 backdrop-blur-md border-2 border-amber-400/60 text-white shadow-xl flex items-center gap-3 w-full">
              <span className="text-xl shrink-0">{activeQuestMeta?.icon || '🍎'}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-amber-300 truncate">
                    {isZh ? activeQuest.title : (activeQuestMeta?.titleEn || `Buy 1 ${activeQuestMeta?.wordEn || 'Item'} at ${activeQuestMeta?.shopNameEn || 'Shop'}!`)}
                  </span>
                  {questAllowance > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-black">
                      🎫 {isZh ? `臨時代金 +${questAllowance}` : `Allowance +${questAllowance}`}
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-black flex items-center gap-1 ${
                    questSecondsLeft <= 60 ? 'bg-rose-500 text-white animate-pulse' : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                  }`}>
                    <Clock className="w-3 h-3" />
                    <span>{formatCountdown(questSecondsLeft)}</span>
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-200 flex items-center gap-2 flex-wrap mt-0.5">
                  <span>
                    {myQuestStatus === 'completed'
                      ? (isZh ? '✅ 已完成本輪 5 分鐘任務！' : '✅ 5-min class quest completed!')
                      : isBoughtQuestStatus(myQuestStatus)
                      ? (isClassroomIndoor
                          ? (isZh ? '已回教室！點右側按鈕交任務' : 'Back in class! Click right button to submit')
                          : (isZh ? '🛒 已買到物品！請於倒數前走回霧臺國小教室交差' : '🛒 Item bought! Return to classroom before timer ends'))
                      : (isClassroomIndoor
                          ? (isZh
                              ? `1. 走出教室 → 2. 於 3D ${activeQuestMeta?.shopNameZh || '小鎮商店'}購買目標物 → 3. 回教室交差`
                              : `1. Exit room → 2. Buy item at ${activeQuestMeta?.shopNameEn || 'Shop'} → 3. Return & submit`)
                          : (isZh
                              ? `請前往「${activeQuestMeta?.shopNameZh || '小鎮商店'}」於 3D 商店購買指定商品，再回國小教室交差`
                              : `Go to ${activeQuestMeta?.shopNameEn || 'Shop'} & buy the target item, then submit in classroom`))}
                  </span>
                  {activeQuest.sentenceEn && (
                    <button
                      onClick={() => speakEnglish(activeQuest.sentenceEn, 'school')}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 text-[10px] cursor-pointer"
                      title={isZh ? '朗讀課本例句' : 'Speak sentence'}
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{activeQuest.sentenceEn}</span>
                    </button>
                  )}
                </div>
              </div>

              {!inTagMode && myQuestStatus === 'none' && (
                <button
                  onClick={() => {
                    soundEngine.click();
                    acceptClassQuest();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center gap-1 shrink-0 shadow cursor-pointer animate-pulse"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>{isZh ? '接取任務' : 'Accept Quest'}</span>
                </button>
              )}

              {isBoughtQuestStatus(myQuestStatus) && isClassroomIndoor && (
                <button
                  onClick={submitClassQuest}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black flex items-center gap-1 shrink-0 shadow cursor-pointer animate-pulse"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isZh ? '交回任務 (+5分)' : 'Submit (+5 pts)'}</span>
                </button>
              )}
            </div>
          )}

          {isHomeIndoor && (
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-2xl bg-slate-900/85 backdrop-blur-md border border-amber-400/40 shadow-xl max-w-full overflow-x-auto scrollbar-none">
              {(WUTAI_HOME_INDOOR.rooms || []).map((rm) => (
                <button
                  key={rm.id}
                  onClick={() => {
                    soundEngine.click();
                    setTeleportRequest({ roomId: rm.id, ts: Date.now() });
                    speakEnglish(rm.patternEn, 'ibu');
                    handleQuestProgress('dialogue', 'home', rm.id);
                    setChalkToast(`${rm.icon} ${isZh ? rm.patternZh : rm.patternEn}`);
                    setTimeout(() => setChalkToast(null), 3200);
                  }}
                  className="px-2 sm:px-2.5 py-1 rounded-xl bg-white/10 hover:bg-amber-500/80 text-white text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  <span>{rm.icon}</span>
                  <span>{isZh ? rm.shortZh : rm.shortEn}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Verified Teacher Build Mode Indicator ── */}
      {isTeacherVerified && teacherBuildProp && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-amber-500/95 text-white text-xs font-black shadow-xl flex items-center gap-2">
          <Hammer className="w-3.5 h-3.5" />
          <span>擺設模式：點擊地面放置「{TEACHER_FURNITURE_CATALOG.find(f => f.id === teacherBuildProp)?.nameZh}」，點擊已擺物件可移除</span>
          <button
            onClick={() => setTeacherBuildProp(null)}
            className="px-2 py-0.5 rounded-full bg-black/30 hover:bg-black/50 text-[11px] cursor-pointer"
          >
            完成
          </button>
        </div>
      )}

      {/* ── Verified Teacher Classroom Control Drawer ── */}
      {isTeacherVerified && isTeacherPanelOpen && (
        <div className="absolute top-16 right-3 sm:right-4 z-30 w-80 max-w-[92vw] rounded-2xl bg-slate-900/95 backdrop-blur-xl border-2 border-amber-400/50 p-3.5 shadow-2xl text-white space-y-3 animate-fadeIn max-h-[78vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isSuperuser
                  ? (isZh ? '超級管理者 3D 控台' : 'Superuser 3D Console')
                  : (isZh ? '教師 3D 課堂控台 (已驗證)' : 'Verified Teacher 3D Console')}
              </span>
            </span>
            <div className="flex items-center gap-2">
              {onOpenTeacherHub && (
                <button
                  onClick={() => { setIsTeacherPanelOpen(false); onOpenTeacherHub(); }}
                  className="px-2 py-0.5 rounded-lg bg-indigo-500/30 hover:bg-indigo-500/50 border border-indigo-400/40 text-[10px] font-black text-indigo-200 flex items-center gap-1 cursor-pointer"
                  title={isZh ? '開啟統一教師後台 (3D 分頁)' : 'Open Unified Teacher Hub'}
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isZh ? '完整後台' : 'Full Hub'}</span>
                </button>
              )}
              <button onClick={() => setIsTeacherPanelOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
          </div>

          {/* 1. 5-Minute Books 1–8 Cross-Building Quest Tree Dispatch */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-slate-300">
              {isZh ? '1. 派發 5 分鐘跨冊限時任務（支援搜尋／冊別／地標）' : '1. Dispatch 5-Min Quest Tree'}
            </div>
            <ClassQuestTreePicker
              compact
              selectedId={selectedQuestTemplateId}
              onSelect={setSelectedQuestTemplateId}
            />
            <label className="flex items-center gap-2 px-1 text-[11px] font-bold text-emerald-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={questWithAllowance}
                onChange={(e) => setQuestWithAllowance(e.target.checked)}
                className="accent-emerald-500 rounded cursor-pointer"
              />
              <span>
                {isZh ? '附發本輪任務臨時代金（0 元體驗不扣學生金幣）' : 'Grant Temp Allowance (0 personal coins)'}
              </span>
            </label>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  const tpl = CLASS_QUEST_TEMPLATES.find((q) => q.id === selectedQuestTemplateId) || CLASS_QUEST_TEMPLATES[0];
                  issueClassQuest(tpl, questWithAllowance);
                }}
                className="flex-1 py-2 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer active:scale-95"
              >
                {isZh ? '⏱️ 派發 5 分鐘任務' : '⏱️ Issue 5m Quest'}
              </button>
              {activeQuest && (
                <button
                  onClick={endClassQuest}
                  className="py-2 px-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-black cursor-pointer"
                >
                  {isZh ? '提早結束' : 'End Early'}
                </button>
              )}
            </div>
          </div>

          {/* 2. Teacher-Only Whitelisted Furniture Builder */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-slate-300 flex items-center justify-between">
              <span>{isZh ? '2. 教師建置物品（點選後點擊地面）' : '2. Teacher Props (Tap ground to place)'}</span>
              {teacherBuildProp && (
                <button onClick={() => setTeacherBuildProp(null)} className="text-amber-300 underline cursor-pointer">
                  {isZh ? '取消擺設' : 'Cancel'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {TEACHER_FURNITURE_CATALOG.map((item) => {
                const active = teacherBuildProp === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTeacherBuildProp(active ? null : item.id)}
                    className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500 border-amber-200 text-white'
                        : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200'
                    }`}
                  >
                    <div className="text-base">{item.icon}</div>
                    <div className="text-[10px] font-black truncate">{isZh ? item.nameZh : (item.nameEn || item.nameZh)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Room Lock, Lecture Mode & 30-Bot Stress Test */}
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
            <button
              onClick={() => toggleClassLock(lockClass ? null : teacherClassCode)}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 border cursor-pointer ${
                lockClass
                  ? 'bg-rose-600/80 border-rose-300 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-200'
              }`}
            >
              {lockClass ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{lockClass ? (isZh ? `已鎖定 (${lockClass})` : `Locked (${lockClass})`) : (isZh ? '鎖定本班進入' : 'Lock Class')}</span>
            </button>

            <button
              onClick={() => toggleLectureMode(!lectureMode)}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                lectureMode
                  ? 'bg-indigo-600 border-indigo-300 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-200'
              }`}
              title={isZh ? '講授中保留所有教室內座位與學生連線，不被 20 分鐘閒置踢出' : 'Keep seated students connected during lecture'}
            >
              {lectureMode ? (isZh ? '🏫 講授護航中' : '🏫 Lecture On') : (isZh ? '🏫 講授不踢出' : '🏫 Lecture Mode')}
            </button>

            <button
              onClick={() => toggleClassroomTyping(!classroomTyping)}
              className={`w-full py-1.5 px-2 rounded-xl text-[11px] font-black border cursor-pointer flex items-center justify-center gap-1.5 ${
                classroomTyping
                  ? 'bg-sky-600 border-sky-300 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-200'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>
                {classroomTyping
                  ? (isZh ? '教室自由打字：已開放' : 'Classroom Typing: ON')
                  : (isZh ? '教室自由打字：關閉（僅快捷）' : 'Classroom Typing: OFF')}
              </span>
            </button>

            <button
              onClick={() => setIsSim30Active((v) => !v)}
              className={`w-full py-1.5 px-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                isSim30Active
                  ? 'bg-emerald-600 border-emerald-300 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-slate-200'
              }`}
            >
              {isSim30Active ? (isZh ? '🧪 關閉 30 人模擬' : '🧪 Stop 30-Bot Sim') : (isZh ? '🧪 模擬 30 人測試' : '🧪 Simulate 30 Students')}
            </button>
          </div>

          {isSuperuser && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                <span className="text-sky-300">
                  {isZh ? '🌦️ 四季風格（980000 專屬）' : '🌦️ Seasons (980000)'}
                </span>
                <div className="flex items-center gap-1 bg-white/10 rounded-lg p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSeasonControlScope('global')}
                    className={`px-1.5 py-0.5 rounded font-black cursor-pointer ${
                      seasonControlScope === 'global' ? 'bg-sky-500 text-white' : 'text-slate-300'
                    }`}
                  >
                    {isZh ? '全校' : 'All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeasonControlScope('local')}
                    className={`px-1.5 py-0.5 rounded font-black cursor-pointer ${
                      seasonControlScope === 'local' ? 'bg-violet-500 text-white' : 'text-slate-300'
                    }`}
                  >
                    {isZh ? '預覽' : 'Local'}
                  </button>
                </div>
              </div>
              {seasonControlScope === 'global' ? (
                <div className="grid grid-cols-5 gap-1">
                  {VALID_SEASON_OVERRIDES.map((mode) => {
                    const meta = SEASON_META[mode];
                    const active = townGlobalSeason === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={async () => {
                          const sent = wsStatus === 'connected' && setGlobalSeasonOverride(mode);
                          if (!sent) await saveGlobalTownSeason(mode);
                          setChalkToast(
                            isZh
                              ? `已切換全校季節為「${meta.icon} ${meta.zh}」`
                              : `Global season: ${meta.en}`
                          );
                          setTimeout(() => setChalkToast(null), 2400);
                        }}
                        className={`py-1 px-1 rounded-lg text-[10px] font-black border text-center cursor-pointer transition-all ${
                          active
                            ? 'bg-sky-500 border-sky-200 text-white'
                            : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200'
                        }`}
                      >
                        <div>{meta.icon}</div>
                        <div className="truncate">{isZh ? meta.shortZh : meta.shortEn}</div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1">
                  <button
                    type="button"
                    onClick={() => setTownLocalPreview(null)}
                    className={`py-1 px-1 rounded-lg text-[10px] font-black border text-center cursor-pointer ${
                      !townLocalPreview
                        ? 'bg-emerald-600 border-emerald-200 text-white'
                        : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200'
                    }`}
                  >
                    <div>🌐</div>
                    <div className="truncate">{isZh ? '跟隨' : 'Sync'}</div>
                  </button>
                  {CONCRETE_SEASONS.map((s) => {
                    const meta = SEASON_META[s];
                    const active = townLocalPreview === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setTownLocalPreview(s)}
                        className={`py-1 px-1 rounded-lg text-[10px] font-black border text-center cursor-pointer ${
                          active
                            ? 'bg-violet-600 border-violet-200 text-white'
                            : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200'
                        }`}
                      >
                        <div>{meta.icon}</div>
                        <div className="truncate">{isZh ? meta.shortZh : meta.shortEn}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. Live Roster & Kick */}
          <div className="space-y-1 pt-1 border-t border-white/10">
            <div className="text-[11px] font-black text-slate-300 flex items-center justify-between">
              <span>
                {isZh
                  ? `3. 小鎮在線名單（學生 ${studentCountInTown}/30・總計 ${totalCountInTown}/50）`
                  : `3. Online Roster (${studentCountInTown}/30 Students · ${totalCountInTown}/50)`}
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {remotePlayers.length === 0 ? (
                <div className="text-[11px] text-slate-400 py-1">
                  {isZh ? '目前無其他在線成員（可按「模擬 30 人測試」預覽）' : 'No other players online yet'}
                </div>
              ) : (
                remotePlayers.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/5 text-[11px]">
                    <div className="min-w-0 flex-1 truncate">
                      <span className="font-black text-white">{p.displayName}</span>
                      <span className="ml-1.5 text-[10px] text-emerald-300">
                        {p.sceneId === 'wutai_school_indoor'
                          ? (p.seatId ? `🪑${p.seatId.replace('desk_', '')}` : (isZh ? '🏫教室' : '🏫Class'))
                          : p.sceneId === 'wutai_home_indoor'
                          ? (isZh ? '🏡在家' : '🏡Home')
                          : (isZh ? '🏔️室外' : '🏔️Out')}
                      </span>
                      {p.questStatus === 'accepted' && <span className="ml-1 text-rose-400 font-black">!</span>}
                      {isBoughtQuestStatus(p.questStatus) && <span className="ml-1 text-amber-300">★</span>}
                      {p.questStatus === 'completed' && <span className="ml-1">✅</span>}
                    </div>
                    {(!p.isVerifiedTeacher || isSuperuser) && (
                      <button
                        onClick={() => kickPlayer(p.id)}
                        className="p-1 rounded bg-rose-500/25 hover:bg-rose-500 text-rose-200 hover:text-white cursor-pointer"
                        title={isZh ? '踢出 15 分鐘' : 'Kick 15m'}
                      >
                        <UserX className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Classroom Quest Wall Modal (Public Class Progress Board + Tag Ghost Quit Stats) ── */}
      {isQuestWallOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border-2 border-emerald-400/50 p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-black font-heading">{isZh ? '教室公佈欄' : 'Classroom Bulletin Board'}</h3>
                  <p className="text-[11px] text-slate-400 font-bold">
                    {isZh
                      ? '課堂 5 分鐘任務進度 & 當日鬼抓人「當鬼離線」次數統計'
                      : '5-Min Class Quest & Daily Tag Ghost Quit Records'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsQuestWallOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuestWallTab('quests')}
                className={`py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                  questWallTab === 'quests'
                    ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                📋 {isZh ? '全班任務進度' : 'Class Quest'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuestWallTab('tag_quits');
                  refreshTagQuits();
                }}
                className={`py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                  questWallTab === 'tag_quits'
                    ? 'bg-rose-600 border-rose-300 text-white shadow'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                👻 {isZh ? `當鬼離線統計 (${tagQuitBoard.length})` : `Ghost Quits (${tagQuitBoard.length})`}
              </button>
            </div>

            {questWallTab === 'tag_quits' ? (
              <div className="space-y-2.5">
                <div className="text-[11px] text-slate-300 font-bold flex items-center justify-between gap-2">
                  <span>{isZh ? '依離線次數降冪（同次數依 6 碼座號降冪）；滿 3 次當日禁玩' : 'Sorted by quits DESC, ID DESC; 3 quits = banned today'}</span>
                  <button
                    type="button"
                    onClick={() => refreshTagQuits()}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isZh ? '更新' : 'Refresh'}</span>
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {tagQuitBoard.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white/5 border border-white/10 text-center text-xs text-slate-400 font-bold">
                      {isZh ? '今日目前無人當鬼惡意離線，表現非常棒！' : 'No ghost quits recorded today!'}
                    </div>
                  ) : (
                    tagQuitBoard.map((row) => (
                      <div
                        key={row.studentId}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          row.quitCount >= 3
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                            : 'bg-white/5 border-white/10 text-slate-200'
                        }`}
                      >
                        <div className="min-w-0 flex-1 truncate">
                          <span className="font-black">{row.displayName || row.studentId}</span>
                          <span className="ml-2 text-[10px] font-mono text-slate-400">#{row.studentId}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-black ${
                            row.quitCount >= 3 ? 'bg-rose-500 text-white' : 'bg-amber-500/30 text-amber-200'
                          }`}>
                            {row.quitCount} {isZh ? '次' : 'x'}{row.quitCount >= 3 ? (isZh ? ' 🚫禁玩' : ' 🚫Ban') : ''}
                          </span>
                          {isTeacherVerified && (
                            <button
                              type="button"
                              onClick={() => resetTagQuitCount(row.studentId)}
                              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              {isZh ? '重置' : 'Reset'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <>
                {activeQuest ? (
                  <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-amber-300">
                        {activeQuestMeta?.icon || '🍎'} {isZh ? activeQuest.title : (activeQuestMeta?.titleEn || `Buy 1 ${activeQuestMeta?.wordEn || 'Item'} at ${activeQuestMeta?.shopNameEn || 'Shop'}!`)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/30 font-mono text-xs font-black text-amber-200">
                        {isZh ? `剩 ${formatCountdown(questSecondsLeft)}` : formatCountdown(questSecondsLeft)}
                      </span>
                    </div>
                    {activeQuest.sentenceEn && (
                      <button
                        onClick={() => speakEnglish(activeQuest.sentenceEn, 'school')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isZh ? '課本句型：' : 'Sentence: '}"{activeQuest.sentenceEn}"</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center text-xs text-slate-300 font-bold">
                    {isZh ? '目前沒有進行中的 5 分鐘限時任務，等待老師從控台派發！' : 'No active 5-min class quest right now.'}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-black text-slate-300">
                    <span>{isZh ? '全班進度統計' : 'Class Progress'}</span>
                    <span>
                      {isZh
                        ? `已完成 ${questProgressSummary.completed.length} / ${questProgressSummary.all.length} 人（待交件 ${questProgressSummary.bought.length} 人）`
                        : `Done ${questProgressSummary.completed.length} / ${questProgressSummary.all.length} (${questProgressSummary.bought.length} ★)`}
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto grid grid-cols-2 gap-1.5 pr-1">
                    {questProgressSummary.all.map((p) => (
                      <div
                        key={p.id}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
                          p.questStatus === 'completed'
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                            : isBoughtQuestStatus(p.questStatus)
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        <span className="truncate">{p.displayName}</span>
                        <span className="shrink-0 ml-1">
                          {p.questStatus === 'completed' ? '✅' : isBoughtQuestStatus(p.questStatus) ? '★' : '!'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Outdoor Mini Radar ── */}
      {!inTagMode && !isIndoor && !activeDialogueLocation && (
        <div className={`hidden sm:block absolute top-16 left-4 z-20 w-28 h-28 rounded-2xl bg-slate-900/80 ${hudBlur} border border-white/20 shadow-xl p-1.5 pointer-events-none`}>
          <div className="relative w-full h-full rounded-xl bg-emerald-950/60 overflow-hidden">
            {WUTAI_3D_WORLD.buildings.map((b) => {
              const px = 50 + (b.position[0] / WUTAI_3D_WORLD.worldRadius) * 44;
              const py = 50 + (b.position[1] / WUTAI_3D_WORLD.worldRadius) * 44;
              const isTeacher = b.locationId === teacherInfo.locationId && !hasMetTeacherToday;
              return (
                <div
                  key={b.locationId}
                  style={{ left: `${px}%`, top: `${py}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full ${
                    isTeacher ? 'bg-amber-400 ring-2 ring-amber-200 animate-ping' : 'bg-emerald-300/80'
                  }`}
                />
              );
            })}
            <div
              ref={radarDotRef}
              style={{
                left: `${50 + (0 / WUTAI_3D_WORLD.worldRadius) * 44}%`,
                top: `${50 + (14 / WUTAI_3D_WORLD.worldRadius) * 44}%`
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-sky-400 border border-white shadow"
            />
          </div>
        </div>
      )}

      {/* ── Seated Stand-Up Pill + Personal Seat Checklist ── */}
      {seatedInfo && !activeDialogueLocation && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/85 backdrop-blur-md border border-sky-400/50 text-white shadow-xl">
          <span className="text-xs font-black text-sky-300">
            💺 {isZh ? seatedInfo.label : (seatedInfo.labelEn || seatedInfo.id.replace('desk_', 'Seat #'))}
            {activeQuest && `・${
              myQuestStatus === 'completed'
                ? (isZh ? '✅ 任務已完成' : '✅ Done')
                : isBoughtQuestStatus(myQuestStatus)
                ? (isZh ? '★ 可立即交任務' : '★ Ready to Submit')
                : (isZh ? '! 任務進行中' : '! Quest Active')
            }`}
          </span>
          <button
            onClick={() => setStandUpSignal((s) => s + 1)}
            className="px-2.5 py-1 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-xs font-black cursor-pointer active:scale-95"
          >
            {isZh ? '站起來' : 'Stand Up'}
          </button>
        </div>
      )}

      {/* ── Compass Landmark Teleport Drawer ── */}
      {isCompassDrawerOpen && !isIndoor && (
        <div className="absolute top-16 right-3 sm:right-4 z-30 w-72 max-w-[90vw] rounded-2xl bg-slate-900/92 backdrop-blur-xl border border-white/20 p-3 shadow-2xl text-white animate-fadeIn">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              <span>{isZh ? '點擊地標瞬移前往' : 'Teleport to Landmark'}</span>
            </span>
            <button
              onClick={() => setIsCompassDrawerOpen(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 max-h-[55vh] overflow-y-auto">
            {TOWN_LOCATIONS.map((loc) => {
              const isTeacherHere = loc.id === teacherInfo.locationId && !hasMetTeacherToday;
              return (
                <button
                  key={loc.id}
                  onClick={() => {
                    setTeleportRequest({ locationId: loc.id, ts: Date.now() });
                    setIsCompassDrawerOpen(false);
                    soundEngine.click();
                  }}
                  className="w-full p-2 rounded-xl bg-white/5 hover:bg-emerald-500/25 border border-white/10 hover:border-emerald-400/50 flex items-center justify-between text-left transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-lg">{loc.npcAvatar}</span>
                    <span>
                      <div className="text-xs font-black">{loc.nameZh}</div>
                      <div className="text-[10px] text-slate-400">{loc.nameEn}</div>
                    </span>
                  </span>
                  {isTeacherHere && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black">
                      外師在此
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Quick English Chat Pill & Phrase Picker (Hidden for seated students; collapsible left for Teachers in Classroom) ── */}
      {!activeDialogueLocation && (!inClassroomChannel || isTeacherVerified) && (() => {
        const activePhrases = inTagMode ? TAG_QUICK_CHAT_PHRASES : TOWN_QUICK_CHAT_PHRASES;
        const cdSec = Math.max(0, Math.ceil((chatCooldownUntil - quickChatTickNow) / 1000));
        const isMutedByLecture = Boolean(lectureMode && !isTeacherVerified);
        const recentVisibleFeed = quickChatFeed.filter((m) => quickChatTickNow - m.ts < 8000).slice(-3);

        if (isTeacherVerified && isInsideClassroom && isTeacherTownChatCollapsed) {
          return (
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setIsTeacherTownChatCollapsed(false);
              }}
              className={`absolute left-0 bottom-36 sm:bottom-40 z-25 flex items-center gap-1 pl-2 pr-2.5 py-2 rounded-r-2xl bg-slate-900/75 dark:bg-slate-950/85 ${hudBlur} border border-l-0 border-white/20 text-sky-200 hover:bg-slate-800/90 shadow-xl text-xs font-black cursor-pointer transition-all`}
              title={isZh ? '展開小鎮公頻快捷對話' : 'Show Town Public Chat'}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          );
        }

        return (
          <div className="absolute bottom-36 sm:bottom-40 left-4 sm:left-6 z-25 flex flex-col items-start gap-1.5 pointer-events-none max-w-[88vw] sm:max-w-xs">
            <style>{`
              @keyframes wutaiFeedUpFade {
                0% { opacity: 0; transform: translate3d(0, 8px, 0); }
                100% { opacity: 1; transform: translate3d(0, 0, 0); }
              }
            `}</style>
            {recentVisibleFeed.length > 0 && (
              <div className="flex flex-col gap-1 pointer-events-none">
                {recentVisibleFeed.map((m) => (
                  <div
                    key={m.key}
                    style={{ animation: 'wutaiFeedUpFade 220ms ease-out forwards' }}
                    className={`px-2.5 py-1 rounded-xl ${hudBlur} border text-[11px] font-bold shadow-md max-w-[230px] sm:max-w-[270px] truncate flex items-center gap-1 ${
                      m.isTeacher
                        ? 'bg-amber-950/85 border-amber-400/70 text-amber-100'
                        : 'bg-slate-900/75 dark:bg-slate-950/85 border-white/15 text-white'
                    }`}
                  >
                    {m.isTeacher && <ShieldCheck className="w-3 h-3 text-amber-300 shrink-0" />}
                    <span className={`font-black shrink-0 ${m.isTeacher ? 'text-amber-300' : 'text-sky-300'}`}>
                      {m.displayName}:
                    </span>
                    <span className="truncate">{m.en}</span>
                    {isZh && m.zh && (
                      <span className="hidden sm:inline text-slate-300/80 text-[10px] shrink-0">({m.zh})</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isQuickChatOpen && (
              <div className={`pointer-events-auto w-[270px] sm:w-[310px] rounded-2xl bg-slate-900/92 dark:bg-slate-950/95 ${hudBlur} border border-sky-400/40 p-2.5 shadow-2xl text-white animate-fadeIn space-y-2`}>
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="text-[11px] font-black text-sky-300 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      {inTagMode
                        ? (isZh ? '鬼抓人快捷英語' : 'Tag Quick Chat')
                        : (isZh ? '小鎮快捷英語對話' : 'Quick English Chat')}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    {cdSec > 0 && (
                      <span className="text-[10px] font-mono font-black text-amber-300">
                        {cdSec}s
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsQuickChatOpen(false)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isMutedByLecture ? (
                  <div className="py-2 px-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] font-bold text-amber-200 text-center">
                    {isZh ? '老師講授模式開啟中，快捷對話暫時靜音' : 'Lecture Mode active: quick chat muted'}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {activePhrases.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={cdSec > 0}
                        onClick={() => {
                          soundEngine.click();
                          sendQuickChat(p.id, {
                            sceneId: activeSceneId,
                            senderName: displayName,
                            isTeacher: isTeacherVerified
                          });
                          setIsQuickChatOpen(false);
                        }}
                        className="px-2 py-1.5 rounded-xl bg-white/10 hover:bg-sky-500/35 disabled:opacity-45 border border-white/15 hover:border-sky-300/60 text-left transition-all cursor-pointer active:scale-95 disabled:cursor-not-allowed"
                      >
                        <div className="text-[11px] font-black text-white leading-tight truncate">{p.en}</div>
                        <div className="text-[10px] font-bold text-slate-300 leading-tight truncate mt-0.5">{p.zh}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setIsQuickChatOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2 rounded-full border shadow-xl text-xs font-black transition-all cursor-pointer active:scale-95 ${
                  isQuickChatOpen
                    ? 'bg-sky-500 border-sky-200 text-white'
                    : `bg-slate-900/80 dark:bg-slate-950/90 ${hudBlur} hover:bg-sky-600/90 border-sky-400/45 text-sky-200`
                }`}
                title={isZh ? '發送快捷英語對話氣泡' : 'Quick English Chat'}
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">
                  {cdSec > 0 ? `${isZh ? '冷卻' : 'Wait'} ${cdSec}s` : (isZh ? '快捷英語' : 'Chat')}
                </span>
                {cdSec > 0 && <span className="sm:hidden font-mono text-[10px]">{cdSec}</span>}
              </button>

              {isTeacherVerified && isInsideClassroom && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    setIsQuickChatOpen(false);
                    setIsTeacherTownChatCollapsed(true);
                  }}
                  className={`p-2 rounded-full bg-slate-900/75 dark:bg-slate-950/85 ${hudBlur} border border-white/20 text-slate-300 hover:text-white shadow-lg cursor-pointer`}
                  title={isZh ? '向左收合小鎮公頻' : 'Collapse Town Chat Left'}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── Right-Edge Frosted-Glass Classroom Discussion Tab & Slide-In Drawer (Seated Students & Classroom Teachers) ── */}
      {!activeDialogueLocation && inClassroomChannel && (() => {
        const cdSec = Math.max(0, Math.ceil((chatCooldownUntil - quickChatTickNow) / 1000));
        const canStudentType = classroomTyping || isTeacherVerified;
        const isMutedByLecture = Boolean(lectureMode && !isTeacherVerified);

        const handleSubmitClassroomText = (e) => {
          e.preventDefault();
          if (!classroomInput.trim() || cdSec > 0 || isMutedByLecture || !canStudentType) return;
          soundEngine.click();
          const ok = sendClassroomChat({
            text: classroomInput,
            senderName: displayName,
            isTeacher: isTeacherVerified
          });
          if (ok) {
            setClassroomInput('');
            setIsClassroomAtBottom(true);
          }
        };

        return (
          <>
            {!isClassroomChatOpen && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setIsClassroomChatOpen(true);
                  setIsClassroomAtBottom(true);
                }}
                className={`absolute right-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-1.5 pl-2.5 pr-2 sm:pl-3 sm:pr-2.5 py-2.5 rounded-l-2xl bg-white/80 dark:bg-slate-900/80 ${hudBlur} border border-r-0 shadow-2xl transition-all cursor-pointer active:scale-95 ${
                  hasClassroomTeacherUnread
                    ? 'border-amber-400 ring-2 ring-amber-400/60 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200/80 dark:border-white/20 text-slate-800 dark:text-white hover:bg-white/95 dark:hover:bg-slate-900/95'
                }`}
                title={isZh ? '點擊開啟課堂發言表' : 'Open Class Discussion'}
              >
                <ChevronLeft className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                <span className="hidden sm:inline text-xs font-black whitespace-nowrap">
                  {isZh ? '課堂發言' : 'Class Chat'}
                </span>
                {classroomUnreadCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black text-white shadow-sm ${
                      hasClassroomTeacherUnread ? 'bg-amber-500 animate-pulse' : 'bg-rose-500'
                    }`}
                  >
                    {classroomUnreadCount}
                  </span>
                )}
              </button>
            )}

            <div
              className={`absolute top-16 sm:top-20 right-0 z-35 w-[84vw] max-w-[340px] sm:w-[340px] h-[64dvh] sm:h-[70dvh] rounded-l-3xl bg-white/82 dark:bg-slate-900/86 ${hudBlur} border border-r-0 border-slate-200/80 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
                isClassroomChatOpen ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'
              }`}
            >
              {/* Header */}
              <div className="px-3.5 py-2.5 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.click();
                      setIsClassroomChatOpen(false);
                    }}
                    className="p-1 rounded-lg bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/80 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 cursor-pointer"
                    title={isZh ? '向右收合' : 'Collapse'}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
                  <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-white truncate">
                    {isZh ? '課堂發言表' : 'Class Discussion'}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                    {classroomChatHistory.length}/50
                  </span>
                </div>

                {isTeacherVerified && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        toggleClassroomTyping(!classroomTyping);
                      }}
                      className={`p-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition-all ${
                        classroomTyping
                          ? 'bg-sky-500 border-sky-300 text-white'
                          : 'bg-slate-200/70 dark:bg-white/10 border-transparent text-slate-600 dark:text-slate-300'
                      }`}
                      title={classroomTyping ? (isZh ? '關閉學生打字' : 'Disable Student Typing') : (isZh ? '允許學生打字' : 'Allow Student Typing')}
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        clearClassroomChat();
                      }}
                      className="p-1.5 rounded-lg bg-slate-200/70 dark:bg-white/10 hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer transition-all"
                      title={isZh ? '清空全班課堂紀錄' : 'Clear Class History'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Scrollable Message History (up to 50 in-memory messages) */}
              <div className="relative flex-1 min-h-0">
                <div
                  ref={classroomScrollRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
                    setIsClassroomAtBottom(atBottom);
                  }}
                  className="h-full overflow-y-auto px-3 py-2.5 space-y-2"
                >
                  {classroomChatHistory.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs font-bold text-slate-500 dark:text-slate-400 gap-1.5">
                      <MessageSquare className="w-6 h-6 text-slate-400/70" />
                      <span>
                        {isZh
                          ? '目前尚無課堂發言，點選下方快捷短語開始互動！'
                          : 'No messages yet. Tap a phrase below to start!'}
                      </span>
                    </div>
                  ) : (
                    classroomChatHistory.map((m) => {
                      const nameColor = m.isTeacher
                        ? 'text-amber-700 dark:text-amber-300'
                        : m.isCustom
                        ? getStudentTypedColorClass(m.senderId)
                        : 'text-sky-700 dark:text-sky-300';
                      return (
                        <div
                          key={m.key}
                          className={`px-2.5 py-2 rounded-2xl border text-xs leading-snug shadow-sm ${
                            m.isTeacher
                              ? 'bg-amber-50/90 dark:bg-amber-950/55 border-amber-400/60'
                              : 'bg-white/75 dark:bg-slate-800/75 border-slate-200/70 dark:border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-1 mb-0.5">
                            {m.isTeacher && <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                            <span className={`font-black text-[11px] truncate ${nameColor}`}>
                              {m.displayName}
                            </span>
                          </div>
                          <div className="font-bold text-slate-800 dark:text-slate-100 break-words">
                            {m.text}
                          </div>
                          {isZh && m.zh && (
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                              {m.zh}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {!isClassroomAtBottom && classroomChatHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (classroomScrollRef.current) {
                        classroomScrollRef.current.scrollTop = classroomScrollRef.current.scrollHeight;
                        setIsClassroomAtBottom(true);
                      }
                    }}
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black shadow-lg flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span>{isZh ? '最新發言' : 'Latest'}</span>
                  </button>
                )}
              </div>

              {/* Quick Phrase Picker Popover inside Classroom Drawer */}
              {isClassroomPhraseOpen && !isMutedByLecture && (
                <div className="px-3 py-2 border-t border-slate-200/70 dark:border-white/10 bg-slate-100/80 dark:bg-slate-950/60 grid grid-cols-2 gap-1.5 shrink-0 max-h-40 overflow-y-auto">
                  {TOWN_QUICK_CHAT_PHRASES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={cdSec > 0}
                      onClick={() => {
                        soundEngine.click();
                        sendClassroomChat({
                          phraseId: p.id,
                          senderName: displayName,
                          isTeacher: isTeacherVerified
                        });
                        setIsClassroomPhraseOpen(false);
                        setIsClassroomAtBottom(true);
                      }}
                      className="px-2 py-1.5 rounded-xl bg-white/90 dark:bg-slate-800/90 hover:bg-sky-100 dark:hover:bg-sky-500/25 disabled:opacity-45 border border-slate-200/80 dark:border-white/10 text-left cursor-pointer transition-all"
                    >
                      <div className="text-[11px] font-black text-slate-800 dark:text-white truncate">{p.en}</div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">{p.zh}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Composer */}
              <div className="p-2.5 border-t border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-slate-950/50 shrink-0">
                {isMutedByLecture ? (
                  <div className="py-1.5 text-center text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    {isZh ? '老師講授模式開啟中，學生發言暫停' : 'Lecture Mode active: student chat paused'}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitClassroomText} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.click();
                        setIsClassroomPhraseOpen((v) => !v);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-black shrink-0 cursor-pointer transition-all flex items-center gap-1 ${
                        isClassroomPhraseOpen
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-white/90 dark:bg-slate-800 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{isZh ? '快捷' : 'Quick'}</span>
                    </button>

                    {canStudentType ? (
                      <>
                        <input
                          type="text"
                          value={classroomInput}
                          maxLength={60}
                          onChange={(e) => setClassroomInput(e.target.value)}
                          placeholder={cdSec > 0 ? `${cdSec}s...` : (isZh ? '輸入英語回覆 (限60字)...' : 'Type reply (max 60)...')}
                          className="min-w-0 flex-1 px-2.5 py-2 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-sky-500"
                        />
                        <button
                          type="submit"
                          disabled={cdSec > 0 || !classroomInput.trim()}
                          className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white cursor-pointer shrink-0 transition-all"
                          title={isZh ? '送出' : 'Send'}
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <div className="flex-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate px-1">
                        {cdSec > 0
                          ? (isZh ? `發言冷卻 ${cdSec} 秒` : `Cooldown ${cdSec}s`)
                          : (isZh ? '僅開放快捷短語（老師可開啟打字）' : 'Quick phrases only (Teacher can enable typing)')}
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          </>
        );
      })()}

      {/* ── Bottom Controls ── */}
      {!activeDialogueLocation && (
        <>
          <div
            onMouseDown={handleJoystickStart}
            onMouseMove={handleJoystickMove}
            onMouseUp={handleJoystickEnd}
            onMouseLeave={handleJoystickEnd}
            onTouchStart={handleJoystickStart}
            onTouchMove={handleJoystickMove}
            onTouchEnd={handleJoystickEnd}
            className={`absolute bottom-5 left-4 sm:left-6 z-20 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-900/65 ${hudBlur} border-2 border-white/25 flex items-center justify-center touch-none cursor-pointer shadow-xl`}
            title="拖曳搖桿移動角色"
          >
            <div
              style={{ transform: `translate(${joystickKnob.x}px, ${joystickKnob.y}px)` }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-emerald-400/85 border-2 border-white shadow-lg pointer-events-none"
            />
          </div>

          {!seatedInfo && (
            <button
              type="button"
              onClick={() => setJumpSignal((n) => n + 1)}
              disabled={isLocalFrozen}
              className={`absolute bottom-5 right-4 sm:right-6 z-20 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-500/85 dark:bg-amber-500/80 hover:bg-amber-400 active:scale-90 disabled:opacity-45 ${hudBlur} border-2 border-white/60 text-stone-950 font-black flex flex-col items-center justify-center shadow-xl touch-none cursor-pointer transition-transform`}
              title={isZh ? '跳躍 (空白鍵 Space)' : 'Jump (Spacebar)'}
              aria-label={isZh ? '跳躍' : 'Jump'}
            >
              <span className="text-lg sm:text-xl leading-none">🦘</span>
              <span className="text-[11px] sm:text-xs font-black tracking-tight mt-0.5">
                {isZh ? 'Jump!' : 'Jump!'}
              </span>
            </button>
          )}

          <div className={`hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-slate-900/80 ${hudBlur} border border-white/15 text-[11px] font-bold text-slate-200 items-center gap-3 pointer-events-none`}>
            <span>⌨️ WASD / 方向鍵</span>
            <span>🦘 {isZh ? 'Space 跳' : 'Space Jump'}</span>
            <span>🖱️ 點地面走 / 拖曳視角</span>
            {isHomeIndoor ? (
              <>
                <span>💺 {isZh ? '點沙發/椅子入座' : 'Click Seat'}</span>
                <span>🔍 {isZh ? '點家具學 Book 4 方位英語' : 'Click Furniture for Book 4'}</span>
              </>
            ) : isIndoor ? (
              <>
                <span>💺 {isZh ? '點課桌椅入座' : 'Click Desk'}</span>
                <span>📋 {isZh ? '點右牆看任務牆' : 'Click Quest Wall'}</span>
              </>
            ) : (
              <span>👁️ {isZh ? 'V 切第一視角' : 'V 1st Person'}</span>
            )}
            <span>💬 E 互動</span>
          </div>
        </>
      )}

      {/* ── Live 3D RPG Dialogue HUD ── */}
      {!inTagMode && activeDialogueLocation && activeDialogueLocation.id !== 'home' && (
        <Town3DDialogueHud
          key={activeDialogueLocation.id + (activeDialogueIsTeacher ? '_teacher' : '') + (isSchoolTeacherMode ? '_school_teacher' : '')}
          location={activeDialogueLocation}
          onClose={() => {
            stopSpeech();
            setActiveDialogueLocation(null);
            setActiveDialogueIsTeacher(false);
            setIsSchoolTeacherMode(false);
          }}
          onOpenShop={(shopId) => {
            stopSpeech();
            setActiveShopLocationId(shopId);
          }}
          onOpenQuests={() => {
            stopSpeech();
            setIsQuestBoardOpen(true);
          }}
          onOpenWorldTravel={() => {
            stopSpeech();
            setActiveDialogueLocation(null);
            setActiveDialogueIsTeacher(false);
            setIsSchoolTeacherMode(false);
            setIsTravelModalOpen(true);
          }}
          onQuestProgress={handleQuestProgress}
          isVisitingTeacher={activeDialogueIsTeacher}
          visitingTeacher={teacherInfo.teacher}
          hasMetTeacherToday={hasMetTeacherToday}
          isSchoolVisitingTeacher={isSchoolTeacherMode}
          onSwitchToSchoolTeacher={() => setIsSchoolTeacherMode(true)}
          onTeacherBonusClaimed={() =>
            handleTeacherBonusClaimed(() => {
              setActiveDialogueLocation(null);
              setActiveDialogueIsTeacher(false);
              setIsSchoolTeacherMode(false);
            })
          }
          onDialogueComplete={handleDialogueComplete}
        />
      )}

      {/* ── Waiting Queue / Kick / Idle / Rejection Overlays ── */}
      {(kickBanner || rejectionReason) && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-white">
          <div className="max-w-md w-full p-6 rounded-3xl bg-slate-900 border border-amber-400/50 shadow-2xl space-y-3">
            <div className="text-3xl">
              {rejectionReason === 'room_full' || rejectionReason === 'total_full' ? '⏳' : rejectionReason === 'guest_timeout' ? '⏱️' : '🚫'}
            </div>
            <h3 className="text-lg font-black">
              {kickBanner
                ? kickBanner
                : rejectionReason === 'guest_timeout'
                ? (isZh ? '訪客 5 分鐘體驗時間已到，請登入座號繼續暢遊' : 'Guest 5-minute trial ended — log in to continue')
                : rejectionReason === 'room_full'
                ? (isZh ? '3D 小鎮目前學生已達 30 人上限 — 排隊等候中' : 'Classroom Full (30/30) — In Queue')
                : rejectionReason === 'total_full'
                ? (isZh ? '3D 小鎮總連線已達 50 人上限 — 排隊等候中' : 'Server Full (50/50) — In Queue')
                : rejectionReason === 'idle_timeout'
                ? (isZh ? '超過 20 分鐘未動作，已自動移出小鎮' : 'Removed after 20 minutes of inactivity')
                : (isZh ? '目前無法進入 3D 小鎮' : 'Unable to enter 3D Town')}
            </h3>

            {(rejectionReason === 'room_full' || rejectionReason === 'total_full') && (
              <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-xs font-bold text-amber-200 space-y-1">
                <div>
                  {isZh ? '目前排隊順位：第 ' : 'Queue position: #'}
                  <span className="text-base font-black text-white">{queueInfo?.position || 1}</span>
                  {isZh ? ` 位（共 ${queueInfo?.queueLength || 1} 人排隊）` : ` (${queueInfo?.queueLength || 1} waiting)`}
                </div>
                <div className="text-[11px] text-slate-300">
                  {isZh
                    ? `目前在線：學生 ${queueInfo?.studentCount ?? 30}/30・每 12 秒自動檢查空位，有同學離開會依序自動進入！`
                    : `Online: ${queueInfo?.studentCount ?? 30}/30 · Auto-checks every 12s!`}
                </div>
              </div>
            )}

            {rejectionReason === 'class_locked' && (
              <p className="text-xs text-slate-300 font-bold">
                {isZh ? '目前為教師上課鎖定時間，僅限指定班級同學進入。' : 'Room is currently locked for another class.'}
              </p>
            )}

            {onSwitchTo2D && (
              <button
                onClick={onSwitchTo2D}
                className="w-full px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black cursor-pointer"
              >
                {isZh ? '先切換回 2D 霧臺小鎮探索' : 'Switch back to 2D Wutai Town'}
              </button>
            )}
          </div>
        </div>
      )}

      {isSydneyLandmark && Boolean(activeWorldManifest.modelUrl) && !isSydneyLoaded && !transitionBanner && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center text-white px-6 pointer-events-auto">
          <div className="text-3xl mb-3 animate-bounce">✈️</div>
          <div className="text-base sm:text-lg font-black font-heading mb-3 text-center">
            {sydneyLoadProgress >= 99
              ? (isZh ? '正在解碼與組裝 3D 實景（約需 3～5 秒）...' : 'Decoding 3D geometry (a few seconds)...')
              : (isZh
                  ? `正在載入${activeWorldManifest.titleZh} 3D 實景...`
                  : `Loading ${activeWorldManifest.titleEn} 3D...`)}
          </div>
          <div className="w-60 sm:w-72 h-2.5 rounded-full bg-white/15 overflow-hidden border border-white/20">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
              style={{ width: `${Math.max(8, sydneyLoadProgress)}%` }}
            />
          </div>
          <div className="text-xs text-sky-200 font-mono mt-2">{sydneyLoadProgress}%</div>
        </div>
      )}

      {renderWorldTravelModal()}

      {isSydneyInfoOpen && activeWorldManifest.creditInfo && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 shadow-2xl text-slate-800 dark:text-slate-100">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-base sm:text-lg font-black font-heading flex items-center gap-2">
                <span>{activeWorldManifest.creditInfo.flag || activeWorldManifest.flagEmoji || '🌍'}</span>
                <span>{isZh ? activeWorldManifest.creditInfo.titleZh : activeWorldManifest.creditInfo.titleEn}</span>
              </h3>
              <button
                onClick={() => setIsSydneyInfoOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
              {isZh ? activeWorldManifest.creditInfo.descZh : activeWorldManifest.creditInfo.descEn}
            </p>
            <div className="text-[11px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              {activeWorldManifest.creditInfo.attribution}
            </div>
          </div>
        </div>
      )}

      {transitionBanner && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center text-white animate-fadeIn pointer-events-auto">
          <div className="text-lg sm:text-xl font-black font-heading animate-pulse">
            {transitionBanner}
          </div>
        </div>
      )}

      {!inTagMode && chalkToast && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl bg-emerald-900/90 border border-emerald-400/50 text-white text-xs sm:text-sm font-black shadow-xl backdrop-blur-md">
          {chalkToast}
        </div>
      )}

      {townDialogueToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-indigo-600 text-white flex items-center gap-3 shadow-2xl animate-bounce border border-white/40 max-w-[90vw]">
          <span className="text-2xl">{townDialogueToast.icon}</span>
          <div>
            <div className="font-black text-sm">{townDialogueToast.title}</div>
            <div className="text-xs text-white/90 font-bold">{townDialogueToast.desc}</div>
          </div>
        </div>
      )}

      {teacherBonusToast && (
        <div className="fixed top-16 right-4 z-50 p-4 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 text-white flex items-center gap-3 shadow-2xl animate-bounce">
          <Sparkles className="w-6 h-6" />
          <div>
            <div className="font-black text-sm">獲得 {teacherBonusToast.teacherName} 的每日驚喜獎勵！</div>
            <div className="text-xs font-bold">探索積分 +{teacherBonusToast.points} 點！外師已回到霧臺國小，可找他買鬼抓人道具！</div>
          </div>
        </div>
      )}

      {/* ── Shared Sub-Modals ── */}
      {isHomeOpen && (
        <HomeScene
          initialRoomId={homeInitialRoomId}
          onClose={() => setIsHomeOpen(false)}
          onQuestProgress={handleQuestProgress}
          onOutfitCommitted={(_, code) => sendCommitOutfit(code)}
          onSwitchTo3DHome={(roomId) => {
            setIsHomeOpen(false);
            if (!isHomeIndoor) {
              handleEnterIndoor('wutai_home_indoor', { x: -10.4, z: 15.8, yaw: 0 });
            }
            if (roomId) {
              setTimeout(() => setTeleportRequest({ roomId, ts: Date.now() }), 320);
            }
          }}
        />
      )}

      {isHomeIndoor && isWardrobeOpen && (
        <WardrobeModal
          onClose={() => setIsWardrobeOpen(false)}
          onOutfitCommitted={(_, code) => sendCommitOutfit(code)}
        />
      )}

      {isWisdomModalOpen && (
        <WisdomCardModal onClose={() => setIsWisdomModalOpen(false)} />
      )}

      {activeShopLocationId && (
        <ShopModal
          locationId={activeShopLocationId}
          visitingTeacher={activeShopLocationId === 'visiting_teacher' ? teacherInfo.teacher : null}
          activeQuest={activeQuest}
          myQuestStatus={myQuestStatus}
          questAllowance={questAllowance}
          serverCoinsQuestMode={useServerTownWallet}
          coinsOverride={useServerTownWallet ? serverTownCoins : null}
          onClose={() => setActiveShopLocationId(null)}
          onQuestProgress={handleQuestProgress}
          onPurchaseSuccess={async (item, meta) => {
            const expectedSid = currentStudent?.student_id || 'guest';
            const expectedGen = sessionGen;
            const ack = await notifyBoughtItem(item, {
              paymentMethod: meta?.usedQuestAllowance ? 'allowance' : 'coins'
            });
            if (ack?.ok && ack.serverCoinsDeducted) {
              applyTownWalletSnapshot({
                expectedStudentId: expectedSid,
                expectedSessionGen: expectedGen,
                coins: ack.coins,
                inventory: ack.inventory
              });
            }
            return ack;
          }}
        />
      )}

      {/* ── New Ghost 10s Vocab Unlock Quiz Modal ── */}
      <TagQuizModal
        isOpen={showTagQuizModal}
        words={words}
        studentId={currentStudent?.student_id || ''}
        isTeacher={isTagTeacher}
        onComplete={() => {
          sendTagQuizDone();
        }}
      />

      {/* ── Confirm Replacing Active Tag Prop ── */}
      {pendingTagOverwriteProp && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border-2 border-amber-400 p-5 shadow-2xl space-y-3 text-slate-900 dark:text-white">
            <h4 className="text-sm font-black">
              {isZh ? '⚠️ 確定覆蓋目前使用中的道具嗎？' : '⚠️ Replace active Tag prop?'}
            </h4>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {isZh
                ? `同時只能有 1 個鬼抓人道具有效，啟用「${pendingTagOverwriteProp.icon} ${pendingTagOverwriteProp.nameZh}」後舊道具將自動失效。`
                : `Only 1 Tag prop can be active at once. Activating "${pendingTagOverwriteProp.nameEn}" replaces the current prop.`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingTagOverwriteProp(null)}
                className="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-black cursor-pointer"
              >
                {isZh ? '取消' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleActivateTagPropInGame(pendingTagOverwriteProp, true)}
                className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
              >
                {isZh ? '確定覆蓋' : 'Replace'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Ghost Leave Warning (>= 4 Players) ── */}
      {isLeaveTagWarnOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border-2 border-rose-500 p-5 shadow-2xl space-y-3 text-slate-900 dark:text-white">
            <h4 className="text-sm font-black text-rose-600 dark:text-rose-400">
              {isZh ? '⚠️ 你目前是鬼！確定要離開嗎？' : '⚠️ You are currently IT! Leave anyway?'}
            </h4>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {isZh
                ? '場上達 4 人以上時當鬼離開會累計「當鬼離線次數」+1（當日累計 3 次將禁止今日再玩鬼抓人）。'
                : 'Quitting while IT with 4+ players counts as 1 ghost quit (3 quits = banned from Tag today).'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsLeaveTagWarnOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-black cursor-pointer"
              >
                {isZh ? '繼續當鬼' : 'Stay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLeaveTagWarnOpen(false);
                  setIsTagPropDrawerOpen(false);
                  leaveTagGame();
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
              >
                {isZh ? '確定離開' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isTownPinModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border-2 border-indigo-400/50 p-5 shadow-2xl space-y-3 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">
                {isZh ? '🔐 3D 課堂官方錢包認證' : '🔐 Verify 3D Official Wallet'}
              </h3>
              <button
                onClick={() => setIsTownPinModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {isZh
                ? `請輸入座號 ${currentStudent?.student_id} 的 4 位數認證密碼以取得伺服器入房憑證（若尚未設定請洽老師啟用；未認證仍可於練習模式探索）。`
                : `Enter the 4-digit PIN for ID ${currentStudent?.student_id} to unlock official 3D wallet & rewards (ask your teacher if unset).`}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={townPinInput}
              onChange={(e) => setTownPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={isZh ? '輸入 4 碼數字密碼' : 'Enter 4-digit PIN'}
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/20 text-center text-lg font-mono font-black tracking-widest outline-none focus:border-indigo-500"
            />
            {townPinError && (
              <div className="text-xs font-bold text-rose-600 dark:text-rose-400 text-center">{townPinError}</div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setIsTownPinModalOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-black cursor-pointer"
              >
                {isZh ? '稍後練習逛逛' : 'Browse Later'}
              </button>
              <button
                disabled={isTownPinBusy || !/^\d{4}$/.test(townPinInput)}
                onClick={async () => {
                  setIsTownPinBusy(true);
                  setTownPinError('');
                  try {
                    const res = await authenticateTownEntry(townPinInput);
                    if (res?.ok) {
                      setIsTownPinModalOpen(false);
                      setChalkToast(isZh ? '✅ 已取得 3D 官方入房憑證，連線同步中！' : '✅ Verified 3D entry ticket active!');
                      setTimeout(() => setChalkToast(null), 3500);
                    } else {
                      setTownPinError(res?.error || (isZh ? '密碼驗證失敗' : 'Verification failed'));
                    }
                  } finally {
                    setIsTownPinBusy(false);
                  }
                }}
                className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
              >
                {isTownPinBusy ? (isZh ? '驗證中...' : 'Verifying...') : (isZh ? '確認認證' : 'Verify')}
              </button>
            </div>
          </div>
        </div>
      )}

      {isBackpackOpen && <BackpackModal onClose={() => setIsBackpackOpen(false)} />}

      {isQuestBoardOpen && (
        <QuestBoardModal
          onClose={() => setIsQuestBoardOpen(false)}
          onNavigateLocation={(targetLocId) => {
            if (isIndoor) {
              const targetBuilding = WUTAI_3D_WORLD.buildings.find((b) => b.locationId === targetLocId);
              const nx = targetBuilding?.npcPosition?.[0] ?? 0;
              const nz = targetBuilding?.npcPosition?.[1] ?? 14;
              const len = Math.hypot(nx, nz) || 1;
              const px = nx - (nx / len) * 2.3;
              const pz = nz - (nz / len) * 2.3;
              const faceYaw = Math.atan2(nx - px, nz - pz);
              if (seatedInfo) {
                setSeatedInfo(null);
                sendSeatRelease();
              }
              setOutdoorReturnSpawn({
                x: px,
                z: pz,
                yaw: faceYaw,
                camYaw: Math.atan2(-(nx - px), -(nz - pz))
              });
              setActiveSceneId('wutai');
              sendSceneChange('wutai', px, pz, faceYaw);
            }
            setTeleportRequest({ locationId: targetLocId, ts: Date.now() });
            setIsQuestBoardOpen(false);
          }}
        />
      )}

      <TeacherAuthModal
        isOpen={isTeacherAuthOpen}
        mode="teacher"
        onClose={() => setIsTeacherAuthOpen(false)}
        onSuccess={() => {
          setIsTeacherAuthOpen(false);
          setIsTeacherVerified(true);
          setIsSuperuser(isSuperuserSession());
          setIsTeacherPanelOpen(true);
        }}
      />

      {/* ── Wild Boar Cinema: Free Ticket & Popcorn Counter Modal ── */}
      {isCinemaTicketModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[86dvh] rounded-3xl bg-white dark:bg-slate-900 border-2 border-rose-500/60 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-white">
            <div className="px-4 py-3 bg-gradient-to-r from-rose-700 to-amber-600 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black truncate">
                    {isZh ? '🐗 山豬影城・今日免費放映片單' : '🐗 Wild Boar Cinema・Free Showtimes'}
                  </h3>
                  <p className="text-[11px] text-amber-100 truncate">
                    {isZh ? '點選影片免費領票（自動附贈爆米花）！' : 'Pick any movie for a free ticket & popcorn!'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCinemaTicketModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
                aria-label={isZh ? '關閉' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 flex-1">
              {cinemaTicketMovie && (
                <div className="px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Ticket className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {isZh
                      ? `目前已持票：《${cinemaTicketMovie.shortTitle || cinemaTicketMovie.title}》（可直接進入內廳入座，或點下方換片）`
                      : `Current Ticket: ${cinemaTicketMovie.shortTitle || cinemaTicketMovie.title}`}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {UNIT_VIDEO_LIBRARY.map((movie) => {
                  const isSelected = cinemaTicketMovie?.id === movie.id;
                  return (
                    <button
                      key={movie.id}
                      onClick={() => handleSelectCinemaMovie(movie)}
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                        isSelected
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white">
                          {movie.hallName || (isZh ? '影廳特映' : 'Screening')}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {isZh ? '免費' : 'FREE'} · {Math.round((movie.totalDuration || 120) / 60)}m
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 line-clamp-2">
                        {movie.shortTitle || movie.title}
                      </div>
                      <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-auto">
                        <Ticket className="w-3.5 h-3.5" />
                        <span>{isSelected ? (isZh ? '已選此片（點擊重領）' : 'Selected') : (isZh ? '領免費票＋爆米花' : 'Get Ticket + Popcorn')}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                onClick={() => handleClaimPopcorn(false)}
                className="px-3.5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-xs sm:text-sm font-black shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Popcorn className="w-4 h-4" />
                <span>{isZh ? '我要領取爆米花' : 'Claim Popcorn'}</span>
              </button>
              <button
                onClick={() => setIsCinemaTicketModalOpen(false)}
                className="px-3.5 py-2 rounded-2xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer"
              >
                {isZh ? '關閉' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Wild Boar Cinema: Full-Black Immersive Screening Mode ── */}
      {isCinemaScreening && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between p-3 sm:p-5 text-white">
          <div className="w-full max-w-5xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400 shrink-0" />
              <span className="text-xs sm:text-sm font-black truncate">
                {cinemaTicketMovie.shortTitle || cinemaTicketMovie.title}
              </span>
              <span className="hidden sm:inline text-xs text-slate-400 shrink-0">
                · {isZh ? seatedInfo?.label : seatedInfo?.labelEn}
              </span>
            </div>
            <button
              onClick={handleExitScreeningSeat}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95"
            >
              <span>🧍 {isZh ? '站起來' : 'Stand Up'}</span>
            </button>
          </div>

          <div className="w-full max-w-5xl flex-1 flex items-center justify-center my-2 min-h-0">
            <div className="w-full aspect-video max-h-[78dvh] rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-black">
              <YouTubeClipPlayer
                youtubeId={cinemaTicketMovie.youtubeId}
                startSeconds={0}
                endSeconds={cinemaTicketMovie.totalDuration || 180}
                autoplay={true}
                hideControls={false}
                onClipFinished={handleExitScreeningSeat}
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-400 font-bold text-center">
            {isZh ? '🎬 影廳放映中（影片播畢或點擊右上角「站起來」即可離開座位）' : '🎬 Now Playing (Stand up anytime to leave your seat)'}
          </p>
        </div>
      )}
    </div>
  );
};

export default WutaiTown3DGame;
