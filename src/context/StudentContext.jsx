import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  fetchStudentProfile,
  upsertStudentProfile,
  updateStudentCoins as apiUpdateCoins,
  updateStudentQuestPoints as apiUpdateQuestPoints,
  updateStudentInventory as apiUpdateInventory,
  purchaseStudentShopItem as apiPurchaseShopItem,
  updateStudentDailyQuest as apiUpdateDailyQuest,
  syncStudentGrimoireToCloud,
  updateStudentTransferPin as apiUpdateTransferPin,
  executeStudentSelfTransfer,
  fetchStudentTownWallet,
  checkStudentHasPin,
  issueStudentTownTicket,
  teacherIssueStudentTownTicket,
  unlockAvatarPartInCloud,
  commitDailyOutfitInCloud
} from '../services/supabase';
import {
  normalizeWardrobeState,
  getTaipeiDateStr,
  encodeCompactOutfit,
  findUnlockTarget,
  consumeRecipeItemsFromInventory,
  isOutfitFullyUnlocked,
  resolveAvatarOutfit,
  DEFAULT_AVATAR_OUTFIT
} from '../games/world3d/avatarCatalog';
import {
  TAG_PROP_DURATION_MS,
  normalizeTagPropBuff,
  getTagPropById,
  pickRandomTagPropItem
} from '../games/world3d/tagPropsCatalog';
import {
  hydrateGrimoireFromProfile,
  getStudentGrimoireData,
  getStudentGrimoireHistory,
  replaceLocalGrimoire
} from '../utils/grimoireHelper';
import { encodeGuestSaveCode, decodeGuestSaveCode } from '../utils/guestSaveCodeHelper';
import { mergeDailyQuestPreservingMeta } from '../services/accountTransferHelper';
import {
  DAILY_ADVENTURE_TASK_COUNT,
  DAILY_ADVENTURE_REWARD_PER_TASK,
  DAILY_ADVENTURE_ALL_CLEAR_BONUS,
  DAILY_ADVENTURE_MIN_DURATION_MS,
  getLocalDateKey,
  getDailyAdventureTasks,
  normalizeDailyAdventureState
} from '../utils/dailyAdventureHelper';
import {
  formatStudentId,
  parseStudentId,
  isBookInOwnGrade,
  getRandomFunNickname,
  isTeacherRoleStudent,
  isSharedTeacherAccount,
  validateGuestPrefix,
  DEFAULT_GUEST_PREFIX_ZH
} from '../utils/studentIdHelper';
import { isSuperuserSession, clearTeacherVerification } from '../services/teacherAuthService';
import {
  getCurrentSemesterId,
  getSemesterDisplayName,
  checkAndApplySemesterReset
} from '../utils/semesterHelper';
import { containsProfanity } from '../services/profanityFilter';

const StudentContext = createContext(null);

const LAST_STUDENT_ID_KEY = 'wutai_last_student_id';
const TOWN_TICKET_SESSION_KEY = 'wutai_town_ticket_v1';

const loadStoredTownTicket = (studentId) => {
  try {
    const raw = sessionStorage.getItem(TOWN_TICKET_SESSION_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (
      parsed?.studentId === studentId &&
      parsed?.ticket &&
      (!parsed.expiresAt || Date.parse(parsed.expiresAt) > Date.now() + 10000)
    ) {
      return String(parsed.ticket);
    }
  } catch {}
  return '';
};

const saveStoredTownTicket = (studentId, ticket, expiresAt) => {
  try {
    if (!studentId || !ticket) {
      sessionStorage.removeItem(TOWN_TICKET_SESSION_KEY);
    } else {
      sessionStorage.setItem(TOWN_TICKET_SESSION_KEY, JSON.stringify({ studentId, ticket, expiresAt }));
    }
  } catch {}
};
const TEACHER_LOCAL_PROFILE_KEY = 'wutai_teacher_profile';
const SUPERUSER_LOCAL_PROFILE_KEY = 'wutai_superuser_profile';

const GUEST_LOCAL_PROFILE_KEY = 'wutai_guest_profile_999999';

const isIsolatedLocalAccount = (stuOrId) => {
  const sid = String(stuOrId?.student_id || stuOrId || '');
  return isSharedTeacherAccount(stuOrId) || sid === '980000' || sid === '999999';
};

const getLocalTeacherProfileConfig = (targetId) => {
  const sid = String(targetId || '');
  if (sid === '999999') {
    return {
      studentId: '999999',
      grade: '99',
      class: '99',
      seat: '99',
      storageKey: GUEST_LOCAL_PROFILE_KEY,
      defaultNick: '探索勇士',
      defaultPrefix: DEFAULT_GUEST_PREFIX_ZH,
      defaultLearningGrade: '99',
      initialCoins: 0
    };
  }
  const isSuper = sid === '980000';
  return {
    studentId: isSuper ? '980000' : '980001',
    grade: '98',
    class: '00',
    seat: isSuper ? '00' : '01',
    storageKey: isSuper ? SUPERUSER_LOCAL_PROFILE_KEY : TEACHER_LOCAL_PROFILE_KEY,
    defaultNick: isSuper ? '超級使用者' : '共用教師',
    initialCoins: 200
  };
};

const loadLocalTeacherProfile = (fallbackNick = '共用教師', targetId = '980001') => {
  const cfg = getLocalTeacherProfileConfig(targetId);
  try {
    const raw = localStorage.getItem(cfg.storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (cfg.studentId === '999999') {
          const prefixCheck = validateGuestPrefix(parsed.custom_prefix || parsed.daily_quest?._guest_prefix || '');
          const normalizedPrefix = (prefixCheck.valid && prefixCheck.cleaned) ? prefixCheck.cleaned : DEFAULT_GUEST_PREFIX_ZH;
          const rawLg = String(parsed.learning_grade || parsed.daily_quest?._learning_grade || '99').padStart(2, '0');
          const normalizedLg = /^0[1-6]$/.test(rawLg) ? rawLg : '99';
          return {
            ...parsed,
            student_id: cfg.studentId,
            grade: cfg.grade,
            class: '99',
            seat: cfg.seat,
            custom_prefix: normalizedPrefix,
            learning_grade: normalizedLg
          };
        }
        return { ...parsed, student_id: cfg.studentId, grade: cfg.grade, seat: cfg.seat };
      }
    }
  } catch (e) {}
  return {
    student_id: cfg.studentId,
    grade: cfg.grade,
    class: cfg.class,
    seat: cfg.seat,
    ...(cfg.studentId === '999999'
      ? { custom_prefix: cfg.defaultPrefix, learning_grade: cfg.defaultLearningGrade }
      : {}),
    nickname: fallbackNick || cfg.defaultNick,
    avatar_id: localStorage.getItem(`wutai_avatar_${cfg.studentId}`) || 'boy_scout',
    avatar_frame: localStorage.getItem(`wutai_frame_${cfg.studentId}`) || 'frame_slate',
    coins: cfg.initialCoins,
    quest_points: 0,
    semester_id: getCurrentSemesterId(),
    semester_history: [],
    inventory: [],
    daily_quest: {}
  };
};

const saveLocalTeacherProfile = (profile) => {
  try {
    if (profile) {
      const cfg = getLocalTeacherProfileConfig(profile.student_id);
      localStorage.setItem(cfg.storageKey, JSON.stringify(profile));
    }
  } catch (e) {}
};

export const StudentProvider = ({ children }) => {
  const [currentStudent, setCurrentStudent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [semesterNotice, setSemesterNotice] = useState(null);
  const [townWallet, setTownWallet] = useState(null);
  const [townEntryTicket, setTownEntryTicket] = useState('');
  const [hasTransferPin, setHasTransferPin] = useState(false);
  const [sessionGen, setSessionGen] = useState(0);
  const claimedQuestLockRef = React.useRef(new Set());
  const sessionGenRef = React.useRef(0);

  // 初始化：嘗試自本機記憶載入上次漫遊座號或訪客狀態
  useEffect(() => {
    let isCancelled = false;
    const initStudent = async () => {
      try {
        const lastId = localStorage.getItem(LAST_STUDENT_ID_KEY);
        if (lastId && lastId.length === 6) {
          // 980000 超級使用者絕不在無驗證會話下跨重整自動還原
          if (lastId === '980000' && !isSuperuserSession()) {
            try { localStorage.removeItem(LAST_STUDENT_ID_KEY); } catch (e) {}
            return;
          }
          // 共用教師帳號 (980001) 與 980000 超級使用者採本機隔離儲存，絕不寫入公開 student_profiles
          if (isIsolatedLocalAccount(lastId)) {
            if (!isCancelled) {
              const fallbackNick = lastId === '980000' ? '超級使用者' : lastId === '999999' ? '探索勇士' : '共用教師';
              const localTeacher = loadLocalTeacherProfile(fallbackNick, lastId);
              const avatarId = localStorage.getItem(`wutai_avatar_${lastId}`) || localTeacher.avatar_id || 'boy_scout';
              const frameId = localStorage.getItem(`wutai_frame_${lastId}`) || localTeacher.avatar_frame || 'frame_slate';
              setCurrentStudent({ ...localTeacher, avatar_id: avatarId, avatar_frame: frameId });
            }
            return;
          }

          try {
            const profile = await fetchStudentProfile(lastId);
            if (!isCancelled && profile) {
              const avatarId = localStorage.getItem(`wutai_avatar_${lastId}`) || profile.avatar_id || 'boy_scout';
              const frameId = localStorage.getItem(`wutai_frame_${lastId}`) || profile.avatar_frame || 'frame_slate';
              const enriched = { ...profile, avatar_id: avatarId, avatar_frame: frameId };
              const hydrated = hydrateGrimoireFromProfile(lastId, enriched);
              if (hydrated.localHadNewer) {
                syncStudentGrimoireToCloud(lastId, hydrated.progress, hydrated.history).catch(() => {});
              }
              setCurrentStudent(enriched);
              setTownEntryTicket(loadStoredTownTicket(lastId));
              fetchStudentTownWallet(lastId).then((w) => {
                if (!isCancelled && w) setTownWallet(w);
              }).catch(() => {});
              checkStudentHasPin(lastId).then((hp) => {
                if (!isCancelled) setHasTransferPin(Boolean(hp));
              }).catch(() => {});
              if (profile.has_just_reset_semester) {
                setSemesterNotice(profile.last_reset_notice || '🎉 歡迎進入新學期！全新學期競賽已開跑！');
              }
              return;
            }
          } catch (e) {}

          const parsed = parseStudentId(lastId);
          if (parsed.isValid && !isCancelled) {
            const fallbackProfile = {
              student_id: lastId,
              grade: parsed.grade,
              classNum: parsed.classNum,
              seat: parsed.seat,
              nickname: parsed.isGuest ? '神秘訪客勇士' : `學生${lastId.slice(-2)}`,
              coins: 0,
              quest_points: 0,
              avatar_id: localStorage.getItem(`wutai_avatar_${lastId}`) || 'boy_scout',
              avatar_frame: localStorage.getItem(`wutai_frame_${lastId}`) || 'frame_slate'
            };
            setCurrentStudent(fallbackProfile);
            return;
          }
        }
        // 嘗試載入離線/訪客存檔
        const guestSaved = localStorage.getItem('wutai_guest_student');
        if (guestSaved && !isCancelled) {
          try {
            const parsed = JSON.parse(guestSaved);
            const checked = checkAndApplySemesterReset(parsed);
            const avatarId = localStorage.getItem('wutai_avatar_guest') || checked.avatar_id || 'boy_scout';
            const frameId = localStorage.getItem('wutai_frame_guest') || checked.avatar_frame || 'frame_slate';
            const enriched = { ...checked, avatar_id: avatarId, avatar_frame: frameId };
            setCurrentStudent(enriched);
            if (checked.has_just_reset_semester) {
              setSemesterNotice(checked.last_reset_notice);
              try { localStorage.setItem('wutai_guest_student', JSON.stringify(enriched)); } catch (e) {}
            }
          } catch (e) {}
        }
      } catch (e) {
        console.warn('載入上次學生身分失敗:', e);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    initStudent();
    return () => {
      isCancelled = true;
    };
  }, []);

  /**
   * 登入 / 切換座號雲端漫遊身分
   */
  const loginStudent = useCallback(async ({
    grade,
    classNum,
    seat,
    nickname,
    explicitStudentId = null,
    customPrefix = '',
    learningGrade = ''
  }) => {
    const loginGen = ++sessionGenRef.current;
    setSessionGen(loginGen);
    setTownWallet(null);
    setTownEntryTicket('');
    setHasTransferPin(false);
    saveStoredTownTicket(null, null);
    setIsLoading(true);
    try {
      let studentId = explicitStudentId ? String(explicitStudentId) : formatStudentId(grade, classNum, seat);
      if (studentId === '980000' && !isSuperuserSession()) {
        studentId = '980001';
      }
      // 登入任何非 98 教師之學生/訪客帳號，立即清除本機所有教師與超級使用者驗證痕跡
      if (!studentId.startsWith('98')) {
        clearTeacherVerification();
      }
      let cleanNick = (nickname || '').trim();
      if (!cleanNick) {
        cleanNick = getRandomFunNickname();
      } else if (containsProfanity(cleanNick)) {
        cleanNick = '文明好學生';
      }

      // 共用教師帳號 (980001)、980000 超級使用者與 999999 校外探索者採本機隔離設定檔，絕不寫入公開 student_profiles
      if (isIsolatedLocalAccount(studentId)) {
        const cfg = getLocalTeacherProfileConfig(studentId);
        const existingLocal = loadLocalTeacherProfile(cleanNick, studentId);
        const localAvatar = localStorage.getItem(`wutai_avatar_${studentId}`) || existingLocal.avatar_id || 'boy_scout';
        const localFrame = localStorage.getItem(`wutai_frame_${studentId}`) || existingLocal.avatar_frame || 'frame_slate';
        let guestExtra = {};
        if (studentId === '999999') {
          const prefixCheck = validateGuestPrefix(customPrefix);
          const resolvedPrefix = (prefixCheck.valid && prefixCheck.cleaned)
            ? prefixCheck.cleaned
            : (existingLocal.custom_prefix || DEFAULT_GUEST_PREFIX_ZH);
          const lgStr = String(learningGrade || '').trim().padStart(2, '0');
          const resolvedLg = /^0[1-6]$/.test(lgStr)
            ? lgStr
            : (String(learningGrade) === '99' ? '99' : (existingLocal.learning_grade || '99'));
          guestExtra = {
            class: '99',
            custom_prefix: resolvedPrefix,
            learning_grade: resolvedLg
          };
        }
        const teacherProfile = {
          ...existingLocal,
          student_id: studentId,
          grade: cfg.grade,
          class: studentId === '999999' ? '99' : '00',
          seat: cfg.seat,
          nickname: cleanNick,
          avatar_id: localAvatar,
          avatar_frame: localFrame,
          semester_id: existingLocal.semester_id || getCurrentSemesterId(),
          ...guestExtra
        };
        saveLocalTeacherProfile(teacherProfile);
        setCurrentStudent(teacherProfile);
        localStorage.setItem(LAST_STUDENT_ID_KEY, studentId);
        setIsModalOpen(false);
        return { success: true, student: teacherProfile };
      }

      const parsed = parseStudentId(studentId);
      // 先嘗試自雲端或快取取得既有資料
      const existing = await fetchStudentProfile(studentId);
      const currentSem = getCurrentSemesterId();
      const localAvatar = localStorage.getItem(`wutai_avatar_${studentId}`) || existing?.avatar_id || 'boy_scout';
      const localFrame = localStorage.getItem(`wutai_frame_${studentId}`) || existing?.avatar_frame || 'frame_slate';
      const profileToSave = {
        student_id: studentId,
        grade: parsed.isValid ? parsed.grade : String(grade).padStart(2, '0'),
        class: parsed.isValid ? parsed.classNum : String(classNum).padStart(2, '0'),
        seat: parsed.isValid ? parsed.seat : String(seat).padStart(2, '0'),
        nickname: cleanNick,
        avatar_id: localAvatar,
        avatar_frame: localFrame,
        coins: existing?.coins ?? 0,
        quest_points: existing?.quest_points ?? 0,
        semester_id: existing?.semester_id || currentSem,
        semester_history: Array.isArray(existing?.semester_history) ? existing.semester_history : [],
        inventory: Array.isArray(existing?.inventory) ? existing.inventory : [],
        daily_quest: (typeof existing?.daily_quest === 'object' && existing?.daily_quest) ? existing.daily_quest : {}
      };

      const saved = await upsertStudentProfile(profileToSave);
      if (sessionGenRef.current !== loginGen) {
        return { success: false, error: 'Session switched' };
      }
      const finalProfile = saved || profileToSave;

      const hydrated = hydrateGrimoireFromProfile(studentId, finalProfile);
      if (hydrated.localHadNewer) {
        syncStudentGrimoireToCloud(studentId, hydrated.progress, hydrated.history).catch(() => {});
      }

      setCurrentStudent(finalProfile);
      setTownEntryTicket(loadStoredTownTicket(studentId));
      fetchStudentTownWallet(studentId).then((w) => {
        if (sessionGenRef.current === loginGen && w) setTownWallet(w);
      }).catch(() => {});
      checkStudentHasPin(studentId).then((hp) => {
        if (sessionGenRef.current === loginGen) setHasTransferPin(Boolean(hp));
      }).catch(() => {});
      localStorage.setItem(LAST_STUDENT_ID_KEY, studentId);
      setIsModalOpen(false);
      return { success: true, student: finalProfile };
    } catch (err) {
      console.error('登入學生失敗:', err);
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * 登出當前身分 (切換前置作業，確保共用 iPad 不殘留上一位學生座號)
   */
  const logoutStudent = useCallback(() => {
    const nextGen = ++sessionGenRef.current;
    setSessionGen(nextGen);
    setTownWallet(null);
    setTownEntryTicket('');
    setHasTransferPin(false);
    saveStoredTownTicket(null, null);
    setCurrentStudent(null);
    clearTeacherVerification();
    try {
      localStorage.removeItem(LAST_STUDENT_ID_KEY);
    } catch (e) {}
  }, []);

  /**
   * 增加金幣 (樂觀更新 + 雲端同步)
   */
  const addCoins = useCallback(async (amount) => {
    if (typeof amount !== 'number' || amount <= 0) return 0;
    
    // 若尚未登入或為訪客，在前端本地狀態依然累加金幣
    if (!currentStudent?.student_id) {
      const nextCoins = ((currentStudent?.coins ?? 100) + amount);
      setCurrentStudent(prev => {
        const updated = {
          nickname: prev?.nickname || '好學生',
          student_id: prev?.student_id || 'guest',
          grade: prev?.grade || '00',
          coins: nextCoins,
          quest_points: prev?.quest_points || 0,
          inventory: prev?.inventory || []
        };
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
      return nextCoins;
    }

    const newCoins = (currentStudent.coins || 0) + amount;
    setCurrentStudent(prev => {
      const updated = prev ? { ...prev, coins: newCoins } : null;
      if (isIsolatedLocalAccount(currentStudent)) saveLocalTeacherProfile(updated);
      return updated;
    });

    if (isIsolatedLocalAccount(currentStudent)) return newCoins;

    try {
      await apiUpdateCoins(currentStudent.student_id, amount);
    } catch (e) {
      console.warn('雲端金幣同步異常:', e);
    }
    return newCoins;
  }, [currentStudent]);

  /**
   * 消費金幣 (樂觀更新 + 雲端同步)
   * 若餘額不足返回 false
   */
  const spendCoins = useCallback(async (amount) => {
    if (typeof amount !== 'number' || amount <= 0) return false;
    const currentCoins = currentStudent?.coins || 0;
    if (currentCoins < amount) {
      return false; // 金幣不足
    }

    const newCoins = currentCoins - amount;
    setCurrentStudent(prev => {
      const updated = prev ? { ...prev, coins: newCoins } : null;
      if (!currentStudent?.student_id) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (currentStudent?.student_id && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await apiUpdateCoins(currentStudent.student_id, -amount);
      } catch (e) {
        console.warn('雲端金幣扣除同步異常:', e);
      }
    }
    return true;
  }, [currentStudent]);

  /**
   * 增加探索積分
   */
  const addQuestPoints = useCallback(async (amount) => {
    if (typeof amount !== 'number' || amount <= 0) return 0;

    // 若尚未登入或為訪客，在前端本地狀態依然累加積分
    if (!currentStudent?.student_id) {
      const nextPoints = ((currentStudent?.quest_points ?? 0) + amount);
      setCurrentStudent(prev => {
        const updated = {
          nickname: prev?.nickname || '好學生',
          student_id: prev?.student_id || 'guest',
          grade: prev?.grade || '00',
          coins: prev?.coins ?? 100,
          quest_points: nextPoints,
          inventory: prev?.inventory || []
        };
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
      return nextPoints;
    }

    const newPoints = (currentStudent.quest_points || 0) + amount;
    setCurrentStudent(prev => {
      const updated = prev ? { ...prev, quest_points: newPoints } : null;
      if (isIsolatedLocalAccount(currentStudent)) saveLocalTeacherProfile(updated);
      return updated;
    });

    if (isIsolatedLocalAccount(currentStudent)) return newPoints;

    try {
      await apiUpdateQuestPoints(currentStudent.student_id, amount);
    } catch (e) {
      console.warn('雲端積分同步異常:', e);
    }
    return newPoints;
  }, [currentStudent]);

  const authenticateTownEntry = useCallback(async (pin4) => {
    const sid = currentStudent?.student_id;
    const callGen = sessionGenRef.current;
    if (!sid || isIsolatedLocalAccount(currentStudent)) {
      return { ok: false, error: '需登入正式學生座號' };
    }
    const res = await issueStudentTownTicket(sid, pin4, 'wutai-main-town');
    if (sessionGenRef.current !== callGen) {
      return { ok: false, error: 'Session switched' };
    }
    if (res?.ok && res.ticket) {
      saveStoredTownTicket(sid, res.ticket, res.expiresAt);
      setTownEntryTicket(res.ticket);
      fetchStudentTownWallet(sid).then((w) => {
        if (sessionGenRef.current === callGen && w) setTownWallet(w);
      }).catch(() => {});
      return { ok: true, ticket: res.ticket };
    }
    return { ok: false, error: res?.error || '驗證失敗' };
  }, [currentStudent]);

  const teacherIssueTownPass = useCallback(async () => {
    const sid = currentStudent?.student_id;
    const callGen = sessionGenRef.current;
    if (!sid || isIsolatedLocalAccount(currentStudent)) return { ok: false };
    const res = await teacherIssueStudentTownTicket(sid, 'wutai-main-town');
    if (sessionGenRef.current !== callGen) return { ok: false };
    if (res?.ok && res.ticket) {
      saveStoredTownTicket(sid, res.ticket, res.expiresAt);
      setTownEntryTicket(res.ticket);
      return { ok: true, ticket: res.ticket };
    }
    return { ok: false, error: res?.error || '核發失敗' };
  }, [currentStudent]);

  /**
   * 套用伺服器端 3D 錢包狀態（嚴格核對原始帳號與 sessionGen，避免共用平板切換帳號時覆蓋他人資料）
   */
  const applyTownWalletSnapshot = useCallback(({
    expectedStudentId = null,
    expectedSessionGen = null,
    coins = null,
    questPoints = null,
    inventory = null
  }) => {
    const activeSid = currentStudent?.student_id || 'guest';
    if (expectedStudentId && expectedStudentId !== activeSid) return false;
    if (expectedSessionGen != null && expectedSessionGen !== sessionGenRef.current) return false;
    setTownWallet((prev) => ({
      student_id: activeSid,
      town_coins: typeof coins === 'number' ? Math.max(0, coins) : (prev?.town_coins ?? 0),
      town_quest_points: typeof questPoints === 'number' ? Math.max(0, questPoints) : (prev?.town_quest_points ?? 0),
      town_inventory: Array.isArray(inventory) ? inventory : (prev?.town_inventory ?? [])
    }));
    return true;
  }, [currentStudent?.student_id]);

  /**
   * 原子完成 3D 課堂任務結算：
   * - 正式雲端學生帳號由 DO Worker 透過 service_role RPC 於 wutai_town_wallets 完成結算，前端嚴格核對原始連線帳號與 sessionGen；
   * - 訪客與本機隔離教師帳號 (980000 / 980001) 採本機結算；跨帳號切換時絕不將舊結果寫入新學生。
   */
  const completeTownClassQuest = useCallback(async ({
    questId,
    bonusPoints = 5,
    paymentMethod = 'allowance',
    settledFromWorker = false,
    awarded = false,
    alreadyClaimed = false,
    questPoints = null,
    coins = null,
    inventory = null,
    expectedStudentId = null,
    expectedSessionGen = null
  }) => {
    const cleanQId = String(questId || '').trim();
    if (!cleanQId || bonusPoints <= 0) return { awarded: false, okToAck: false };

    const activeSid = currentStudent?.student_id || 'guest';
    if (expectedStudentId && expectedStudentId !== activeSid) {
      return { awarded: false, staleSession: true, okToAck: false };
    }
    if (expectedSessionGen != null && expectedSessionGen !== sessionGenRef.current) {
      return { awarded: false, staleSession: true, okToAck: false };
    }
    const callGen = sessionGenRef.current;
    const lockKey = `${activeSid}::${cleanQId}`;
    if (claimedQuestLockRef.current.has(lockKey)) {
      return { awarded: false, alreadyClaimed: true, okToAck: true };
    }

    // 正式雲端學生：只接受 DO Worker 已驗證並經 service_role RPC 完成之 3D 錢包結算結果
    if (currentStudent?.student_id && !isIsolatedLocalAccount(currentStudent)) {
      if (!settledFromWorker) {
        return { awarded: false, okToAck: false };
      }
      claimedQuestLockRef.current.add(lockKey);
      if (awarded || alreadyClaimed) {
        applyTownWalletSnapshot({
          expectedStudentId: activeSid,
          expectedSessionGen: callGen,
          coins,
          questPoints,
          inventory
        });
      }
      return {
        awarded: Boolean(awarded),
        alreadyClaimed: Boolean(alreadyClaimed),
        questPoints,
        okToAck: true
      };
    }

    const baseDq = (typeof currentStudent?.daily_quest === 'object' && currentStudent?.daily_quest)
      ? currentStudent.daily_quest
      : {};
    const existingClaimed = Array.isArray(baseDq._claimed_quests) ? baseDq._claimed_quests : [];
    if (existingClaimed.includes(cleanQId)) {
      claimedQuestLockRef.current.add(lockKey);
      return { awarded: false, alreadyClaimed: true, okToAck: true };
    }

    claimedQuestLockRef.current.add(lockKey);
    const nextClaimed = [...existingClaimed, cleanQId].slice(-40);
    const nextDq = { ...baseDq, _claimed_quests: nextClaimed };
    const nextPoints = (currentStudent?.quest_points || 0) + Number(bonusPoints || 0);

    const prevInv = Array.isArray(currentStudent?.inventory) ? [...currentStudent.inventory] : [];
    let nextInv = prevInv;
    if (paymentMethod !== 'allowance' && prevInv.length > 0) {
      const idx = prevInv.findIndex((it) => it?.questId === cleanQId);
      if (idx !== -1) {
        nextInv = [...prevInv];
        nextInv.splice(idx, 1);
      }
    }

    if (!currentStudent?.student_id) {
      const updated = {
        nickname: currentStudent?.nickname || '好學生',
        student_id: 'guest',
        grade: currentStudent?.grade || '00',
        coins: currentStudent?.coins ?? 100,
        quest_points: nextPoints,
        inventory: nextInv,
        daily_quest: nextDq
      };
      setCurrentStudent((prev) => (sessionGenRef.current === callGen ? updated : prev));
      try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      return { awarded: true, questPoints: nextPoints, okToAck: true };
    }

    const updatedProfile = {
      ...currentStudent,
      quest_points: nextPoints,
      inventory: nextInv,
      daily_quest: nextDq,
      updated_at: new Date().toISOString()
    };
    setCurrentStudent((prev) => (prev?.student_id === activeSid && sessionGenRef.current === callGen ? updatedProfile : prev));
    saveLocalTeacherProfile(updatedProfile);
    return { awarded: true, questPoints: nextPoints, okToAck: true };
  }, [currentStudent, applyTownWalletSnapshot]);

  /**
   * 更新背包物品庫
   */
  const updateInventory = useCallback(async (newInventory) => {
    if (!currentStudent || !Array.isArray(newInventory)) return;
    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    setCurrentStudent(prev => {
      const updated = prev ? { ...prev, inventory: newInventory } : null;
      if (isGuestPlain) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (isGuestPlain || isIsolatedLocalAccount(currentStudent)) return;

    try {
      await apiUpdateInventory(currentStudent.student_id, newInventory);
    } catch (e) {
      console.warn('雲端背包同步異常:', e);
    }
  }, [currentStudent]);

  /**
   * 商店單筆交易同步扣金幣與寫入背包
   */
  const purchaseShopItem = useCallback(async (item) => {
    if (!currentStudent || !item || typeof item.price !== 'number') return false;
    const currentCoins = currentStudent?.coins || 0;
    if (currentCoins < item.price) return false;

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const prevInventory = Array.isArray(currentStudent.inventory) ? currentStudent.inventory : [];
    const nextCoins = currentCoins - item.price;
    const nextInventory = [
      ...prevInventory,
      { ...item, purchasedAt: new Date().toISOString() }
    ];

    setCurrentStudent(prev => {
      const updated = prev ? { ...prev, coins: nextCoins, inventory: nextInventory } : null;
      if (isGuestPlain) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (isGuestPlain || isIsolatedLocalAccount(currentStudent)) {
      return true;
    }

    try {
      const res = await apiPurchaseShopItem(currentStudent.student_id, item, {
        ...currentStudent,
        coins: currentCoins,
        inventory: prevInventory
      });
      if (!res?.success) {
        setCurrentStudent(prev => (prev ? { ...prev, coins: currentCoins, inventory: prevInventory } : null));
        return false;
      }
      return true;
    } catch (e) {
      console.warn('雲端購買同步異常:', e);
      setCurrentStudent(prev => (prev ? { ...prev, coins: currentCoins, inventory: prevInventory } : null));
      return false;
    }
  }, [currentStudent]);

  /**
   * 家中更衣室：消耗背包道具永久解鎖單品或主題套裝
   */
  const unlockAvatarOption = useCallback(async ({ unlockType, targetId }) => {
    if (!currentStudent) return { ok: false, error: 'not_logged_in' };
    const target = findUnlockTarget({ unlockType, targetId });
    if (!target) return { ok: false, error: 'invalid_target' };

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const isLocalOnly = isGuestPlain || isIsolatedLocalAccount(currentStudent);

    if (isLocalOnly) {
      const currentWardrobe = normalizeWardrobeState(currentStudent?.daily_quest?._avatar_wardrobe);
      const alreadyAll = target.grantPartIds.every((id) => currentWardrobe.unlocked.includes(id));
      if (alreadyAll) {
        return { ok: true, alreadyUnlocked: true, wardrobe: currentWardrobe, inventory: currentStudent.inventory || [] };
      }
      const { ok, nextInventory, status } = consumeRecipeItemsFromInventory(target.recipe, currentStudent.inventory || []);
      if (!ok) {
        return { ok: false, error: 'insufficient_items', status };
      }
      const nextWardrobe = normalizeWardrobeState({
        ...currentWardrobe,
        unlocked: [...currentWardrobe.unlocked, ...target.grantPartIds]
      });
      setCurrentStudent((prev) => {
        if (!prev) return null;
        const updated = {
          ...prev,
          inventory: nextInventory,
          daily_quest: { ...(prev.daily_quest || {}), _avatar_wardrobe: nextWardrobe },
          updated_at: new Date().toISOString()
        };
        if (isGuestPlain) {
          try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
        } else {
          saveLocalTeacherProfile(updated);
        }
        return updated;
      });
      return { ok: true, alreadyUnlocked: false, inventory: nextInventory, wardrobe: nextWardrobe };
    }

    const res = await unlockAvatarPartInCloud(currentStudent.student_id, unlockType, targetId);
    if (res?.ok) {
      const nextWardrobe = normalizeWardrobeState(res.wardrobe);
      setCurrentStudent((prev) => {
        if (!prev || prev.student_id !== currentStudent.student_id) return prev;
        return {
          ...prev,
          inventory: Array.isArray(res.inventory) ? res.inventory : prev.inventory,
          daily_quest: {
            ...(prev.daily_quest || {}),
            _avatar_wardrobe: nextWardrobe
          }
        };
      });
    }
    return res;
  }, [currentStudent]);

  /**
   * 家中更衣室：「確定今日穿搭」每日台灣時間 00:00 限 1 次鎖定寫入雲端
   */
  const commitDailyOutfit = useCallback(async (rawOutfit) => {
    if (!currentStudent) return { ok: false, error: 'not_logged_in' };
    const outfit = resolveAvatarOutfit(rawOutfit || DEFAULT_AVATAR_OUTFIT);
    const code = encodeCompactOutfit(outfit);
    const currentWardrobe = normalizeWardrobeState(currentStudent?.daily_quest?._avatar_wardrobe);
    if (!isOutfitFullyUnlocked(outfit, currentWardrobe)) {
      return { ok: false, error: 'part_locked' };
    }

    const taipeiToday = getTaipeiDateStr();
    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const isLocalOnly = isGuestPlain || isIsolatedLocalAccount(currentStudent);

    if (isLocalOnly) {
      if (currentWardrobe.lastCommitDate === taipeiToday) {
        return { ok: false, error: 'already_committed_today', lastCommitDate: taipeiToday, wardrobe: currentWardrobe };
      }
      const nextWardrobe = normalizeWardrobeState({
        ...currentWardrobe,
        committedCode: code,
        committedOutfit: outfit,
        lastCommitDate: taipeiToday
      });
      setCurrentStudent((prev) => {
        if (!prev) return null;
        const updated = {
          ...prev,
          daily_quest: { ...(prev.daily_quest || {}), _avatar_wardrobe: nextWardrobe },
          updated_at: new Date().toISOString()
        };
        if (isGuestPlain) {
          try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
        } else {
          saveLocalTeacherProfile(updated);
        }
        return updated;
      });
      return { ok: true, committedCode: code, committedOutfit: outfit, lastCommitDate: taipeiToday, wardrobe: nextWardrobe };
    }

    const res = await commitDailyOutfitInCloud(currentStudent.student_id, code);
    if (res?.ok) {
      const nextWardrobe = normalizeWardrobeState(res.wardrobe || {
        ...currentWardrobe,
        committedCode: code,
        committedOutfit: outfit,
        lastCommitDate: res.lastCommitDate || taipeiToday
      });
      setCurrentStudent((prev) => {
        if (!prev || prev.student_id !== currentStudent.student_id) return prev;
        return {
          ...prev,
          daily_quest: {
            ...(prev.daily_quest || {}),
            _avatar_wardrobe: nextWardrobe
          }
        };
      });
    }
    return res;
  }, [currentStudent]);

  /**
   * 更新每日任務（保留 _grimoire / _transfer_pin 等系統中繼欄位）
   */
  const updateDailyQuest = useCallback(async (dailyQuestData) => {
    if (!currentStudent?.student_id || typeof dailyQuestData !== 'object') return;
    setCurrentStudent(prev => {
      if (!prev) return null;
      const updated = {
        ...prev,
        daily_quest: mergeDailyQuestPreservingMeta(prev.daily_quest || {}, dailyQuestData)
      };
      if (isIsolatedLocalAccount(currentStudent)) saveLocalTeacherProfile(updated);
      return updated;
    });

    if (isIsolatedLocalAccount(currentStudent)) return;

    try {
      await apiUpdateDailyQuest(currentStudent.student_id, dailyQuestData);
    } catch (e) {
      console.warn('雲端每日任務同步異常:', e);
    }
  }, [currentStudent]);

  /**
   * 領取今日客座外師彩蛋獎勵 (+5~10 探索積分)
   */
  const claimTeacherBonus = useCallback(async (bonusPoints, teacherName) => {
    if (!currentStudent?.student_id || typeof bonusPoints !== 'number') return 0;
    const today = new Date().toISOString().slice(0, 10);
    const newPoints = (currentStudent.quest_points || 0) + bonusPoints;

    const currentDailyQuest = (typeof currentStudent.daily_quest === 'object' && currentStudent.daily_quest) ? currentStudent.daily_quest : {};
    const updatedDailyQuest = {
      ...currentDailyQuest,
      teacherMetDate: today,
      lastTeacherName: teacherName,
      lastTeacherBonus: bonusPoints
    };

    const updated = {
      ...currentStudent,
      quest_points: newPoints,
      daily_quest: updatedDailyQuest
    };

    setCurrentStudent(updated);
    if (isIsolatedLocalAccount(currentStudent)) {
      saveLocalTeacherProfile(updated);
      return newPoints;
    }

    try {
      await apiUpdateQuestPoints(currentStudent.student_id, bonusPoints);
      await apiUpdateDailyQuest(currentStudent.student_id, updatedDailyQuest);
    } catch (e) {
      console.warn('客座外師獎勵同步異常:', e);
    }
    return newPoints;
  }, [currentStudent]);

  /**
   * 重新拉取最新雲端學生檔案
   */
  const refreshStudentProfile = useCallback(async () => {
    if (!currentStudent?.student_id || isIsolatedLocalAccount(currentStudent)) return;
    try {
      const refreshed = await fetchStudentProfile(currentStudent.student_id);
      if (refreshed) {
        const hydrated = hydrateGrimoireFromProfile(currentStudent.student_id, refreshed);
        if (hydrated.localHadNewer) {
          syncStudentGrimoireToCloud(currentStudent.student_id, hydrated.progress, hydrated.history).catch(() => {});
        }
        setCurrentStudent(refreshed);
      }
    } catch (e) {}
  }, [currentStudent?.student_id]);

  /**
   * 設定或變更 4 碼換機／換號密碼
   */
  const setTransferPin = useCallback(async (pin4, oldPin4 = '') => {
    if (!currentStudent?.student_id) {
      return { success: false, error: '請先登入正式 6 碼座號。' };
    }
    const res = await apiUpdateTransferPin(currentStudent.student_id, pin4, oldPin4);
    if (res.success) {
      setHasTransferPin(true);
    }
    return res;
  }, [currentStudent?.student_id]);

  /**
   * 軌道二：以舊 6 碼座號 ＋ 4 碼換機密碼自行匯入舊資料
   */
  const importOldSeatData = useCallback(async (sourceStudentId, pin4) => {
    if (!currentStudent?.student_id) {
      return { success: false, error: '請先登入您的新座號後再執行匯入。' };
    }
    const res = await executeStudentSelfTransfer({
      sourceStudentId,
      pin4,
      targetStudentId: currentStudent.student_id
    });
    if (res.success && res.targetProfile) {
      setCurrentStudent(prev => ({
        ...res.targetProfile,
        avatar_id: prev?.avatar_id || 'boy_scout',
        avatar_frame: prev?.avatar_frame || 'frame_slate'
      }));
    }
    return res;
  }, [currentStudent?.student_id]);

  /**
   * 判斷是否為學生本年級教材 (支援字母模式直接符合一、二年級)
   */
  const isOwnGradeBook = useCallback((book, mode = null) => {
    if (!currentStudent) return true; // 未登入前不限制
    return isBookInOwnGrade(book, currentStudent.grade, mode);
  }, [currentStudent]);

  /**
   * 切換自訂勇士頭像立繪與石板神槽外框
   */
  const updateAvatar = useCallback(async (avatarId, frameId = null) => {
    if (!currentStudent) return;
    const nextAvatar = avatarId || currentStudent.avatar_id || 'boy_scout';
    const nextFrame = frameId || currentStudent.avatar_frame || 'frame_slate';
    const studentId = currentStudent.student_id || 'guest';

    const updated = {
      ...currentStudent,
      avatar_id: nextAvatar,
      avatar_frame: nextFrame
    };

    setCurrentStudent(updated);

    try {
      localStorage.setItem(`wutai_avatar_${studentId}`, nextAvatar);
      localStorage.setItem(`wutai_frame_${studentId}`, nextFrame);
      if (!currentStudent.student_id || currentStudent.student_id === 'guest') {
        localStorage.setItem('wutai_guest_student', JSON.stringify(updated));
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
    } catch (e) {}

    if (currentStudent.student_id && currentStudent.student_id !== 'guest' && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await upsertStudentProfile(updated);
      } catch (e) {
        console.warn('更新頭像雲端同步暫緩:', e);
      }
    }
    return updated;
  }, [currentStudent]);

  const avatarWardrobe = React.useMemo(
    () => normalizeWardrobeState(currentStudent?.daily_quest?._avatar_wardrobe),
    [currentStudent?.daily_quest]
  );
  const committedOutfit = avatarWardrobe.committedOutfit;
  const committedOutfitCode = avatarWardrobe.committedCode;
  const hasCommittedOutfitToday = avatarWardrobe.lastCommitDate === getTaipeiDateStr();

  const activeTagPropBuff = React.useMemo(
    () => normalizeTagPropBuff(currentStudent?.daily_quest?._tag_prop_buff),
    [currentStudent?.daily_quest]
  );

  /**
   * 啟用背包中的鬼抓人道具 (有效 24 小時；同時僅限 1 個生效，使用新道具會覆蓋舊道具)
   */
  const activateTagProp = useCallback(async (itemId) => {
    if (!currentStudent) return { ok: false, error: 'not_logged_in' };
    const propMeta = getTagPropById(itemId);
    if (!propMeta) return { ok: false, error: 'unknown_tag_prop' };

    const inv = Array.isArray(currentStudent.inventory) ? [...currentStudent.inventory] : [];
    const idx = inv.findIndex((it) => (typeof it === 'string' ? it : it?.id) === propMeta.id);
    if (idx === -1) return { ok: false, error: 'not_in_inventory' };

    const itemEntry = inv[idx];
    if (itemEntry && typeof itemEntry === 'object' && (Number(itemEntry.count) || 1) > 1) {
      inv[idx] = { ...itemEntry, count: Number(itemEntry.count) - 1 };
    } else {
      inv.splice(idx, 1);
    }

    const now = Date.now();
    const prevBuff = normalizeTagPropBuff(currentStudent?.daily_quest?._tag_prop_buff, now);
    const nextBuff = {
      itemId: propMeta.id,
      effectType: propMeta.effectType,
      disguiseType: propMeta.disguiseType || null,
      activatedAt: now,
      expiresAt: now + TAG_PROP_DURATION_MS
    };

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const nextDq = mergeDailyQuestPreservingMeta(currentStudent.daily_quest || {}, {
      ...(currentStudent.daily_quest || {}),
      _tag_prop_buff: nextBuff
    });

    setCurrentStudent((prev) => {
      if (!prev) return null;
      const updated = {
        ...prev,
        inventory: inv,
        daily_quest: nextDq
      };
      if (isGuestPlain) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (!isGuestPlain && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await apiUpdateInventory(currentStudent.student_id, inv);
        await apiUpdateDailyQuest(currentStudent.student_id, nextDq);
      } catch (e) {
        console.warn('鬼抓人道具啟用雲端同步異常:', e);
      }
    }

    return {
      ok: true,
      buff: nextBuff,
      prop: propMeta,
      replacedItemId: prevBuff && prevBuff.itemId !== propMeta.id ? prevBuff.itemId : null
    };
  }, [currentStudent]);

  /**
   * 完成付費任務 / 課堂 5 分鐘任務時，隨機贈送 1 個鬼抓人道具進共用背包
   */
  const grantRandomTagProp = useCallback(async () => {
    if (!currentStudent) return null;
    const prop = pickRandomTagPropItem();
    const prevInv = Array.isArray(currentStudent.inventory) ? currentStudent.inventory : [];
    const nextInv = [
      ...prevInv,
      { ...prop, purchasedAt: new Date().toISOString(), giftedByQuest: true }
    ];
    await updateInventory(nextInv);
    return prop;
  }, [currentStudent, updateInventory]);

  const srpgUnlocked = React.useMemo(() => {
    const raw = currentStudent?.daily_quest?._srpg_progress?.unlocked;
    return Array.isArray(raw) ? Array.from(new Set(raw.filter(Boolean))) : [];
  }, [currentStudent?.daily_quest]);

  const unlockSrpgPartner = useCallback(async (partnerId, meta = {}) => {
    if (!partnerId) return { ok: false, newlyUnlocked: false };
    const prevProgress = currentStudent?.daily_quest?._srpg_progress || {};
    const prevList = Array.isArray(prevProgress.unlocked) ? prevProgress.unlocked : [];
    const prevStages = Array.isArray(prevProgress.clearedStages) ? prevProgress.clearedStages : [];
    const stageId = meta?.stageId || null;

    const alreadyHasPartner = prevList.includes(partnerId);
    const alreadyHasStage = !stageId || prevStages.includes(stageId);
    if (alreadyHasPartner && alreadyHasStage) {
      return { ok: true, newlyUnlocked: false, unlocked: prevList };
    }

    const nextList = Array.from(new Set([...prevList, partnerId]));
    const nextStages = stageId ? Array.from(new Set([...prevStages, stageId])) : prevStages;

    if (!currentStudent) {
      return { ok: true, newlyUnlocked: !alreadyHasPartner, unlocked: nextList };
    }

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const nextDq = mergeDailyQuestPreservingMeta(currentStudent.daily_quest || {}, {
      ...(currentStudent.daily_quest || {}),
      _srpg_progress: {
        ...prevProgress,
        unlocked: nextList,
        clearedStages: nextStages,
        updatedAt: Date.now()
      }
    });

    setCurrentStudent((prev) => {
      if (!prev) return null;
      const updated = { ...prev, daily_quest: nextDq };
      if (isGuestPlain) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (!isGuestPlain && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await apiUpdateDailyQuest(currentStudent.student_id, nextDq);
      } catch (e) {
        console.warn('SRPG 夥伴解鎖雲端同步異常:', e);
      }
    }

    return { ok: true, newlyUnlocked: !alreadyHasPartner, unlocked: nextList };
  }, [currentStudent]);

  const arenaUnlocked = React.useMemo(() => {
    const raw = currentStudent?.daily_quest?._arena_unlocked;
    return Array.isArray(raw) ? Array.from(new Set(raw.filter(Boolean))) : [];
  }, [currentStudent?.daily_quest]);

  const unlockArenaFighter = useCallback(async (fighterId) => {
    if (!fighterId) return { ok: false, newlyUnlocked: false };
    const prevList = Array.isArray(currentStudent?.daily_quest?._arena_unlocked)
      ? currentStudent.daily_quest._arena_unlocked
      : [];
    if (prevList.includes(fighterId)) {
      return { ok: true, newlyUnlocked: false, unlocked: prevList };
    }
    const nextList = Array.from(new Set([...prevList, fighterId]));
    if (!currentStudent) {
      return { ok: true, newlyUnlocked: true, unlocked: nextList };
    }

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const nextDq = mergeDailyQuestPreservingMeta(currentStudent.daily_quest || {}, {
      ...(currentStudent.daily_quest || {}),
      _arena_unlocked: nextList
    });

    setCurrentStudent((prev) => {
      if (!prev) return null;
      const updated = { ...prev, daily_quest: nextDq };
      if (isGuestPlain) {
        try { localStorage.setItem('wutai_guest_student', JSON.stringify(updated)); } catch (e) {}
      } else if (isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (!isGuestPlain && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await apiUpdateDailyQuest(currentStudent.student_id, nextDq);
      } catch (e) {
        console.warn('Arena 角色解鎖雲端同步異常:', e);
      }
    }

    return { ok: true, newlyUnlocked: true, unlocked: nextList };
  }, [currentStudent]);

  // ── 今日冒險任務 (Daily Adventure) ──────────────────────────────────
  const dailyAdventureTodayStr = getLocalDateKey();
  const [activeDailyAdventure, setActiveDailyAdventure] = useState(null);

  const dailyAdventureTasks = useMemo(
    () => getDailyAdventureTasks(currentStudent, dailyAdventureTodayStr),
    [currentStudent, dailyAdventureTodayStr]
  );

  const dailyAdventureState = useMemo(
    () => normalizeDailyAdventureState(currentStudent?.daily_quest?._daily_adventure, dailyAdventureTodayStr),
    [currentStudent?.daily_quest, dailyAdventureTodayStr]
  );

  const startDailyAdventureSession = useCallback((task) => {
    if (!task) return;
    setActiveDailyAdventure({
      task,
      startedAt: Date.now(),
      guideDismissed: false
    });
  }, []);

  const dismissDailyAdventureGuide = useCallback(() => {
    setActiveDailyAdventure((prev) => (prev ? { ...prev, guideDismissed: true } : null));
  }, []);

  const clearDailyAdventureSession = useCallback(() => {
    setActiveDailyAdventure(null);
  }, []);

  const persistDailyAdventureState = useCallback(async (nextAdvState) => {
    if (!currentStudent) return;
    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const nextDq = mergeDailyQuestPreservingMeta(currentStudent.daily_quest || {}, {
      ...(currentStudent.daily_quest || {}),
      _daily_adventure: nextAdvState
    });

    setCurrentStudent((prev) => {
      if (!prev) return null;
      const updated = { ...prev, daily_quest: nextDq };
      // 訪客不寫入 localStorage 跨人紀錄，避免公用平板鎖死下一位訪客
      if (!isGuestPlain && isIsolatedLocalAccount(currentStudent)) {
        saveLocalTeacherProfile(updated);
      }
      return updated;
    });

    if (!isGuestPlain && !isIsolatedLocalAccount(currentStudent)) {
      try {
        await apiUpdateDailyQuest(currentStudent.student_id, nextDq);
      } catch (e) {
        console.warn('今日冒險任務雲端同步異常:', e);
      }
    }
  }, [currentStudent]);

  const completeDailyAdventureTask = useCallback(async (taskId, options = {}) => {
    if (!currentStudent) return { ok: false, reason: 'not_logged_in' };
    if (!taskId) return { ok: false, reason: 'invalid_task' };

    const { durationMs = 0, interactionsCount = 1, skipDurationCheck = false } = options;
    const todayStr = getLocalDateKey();
    const curState = normalizeDailyAdventureState(currentStudent?.daily_quest?._daily_adventure, todayStr);

    if (curState.completedIds.includes(taskId)) {
      setActiveDailyAdventure((prev) => (prev?.task?.id === taskId ? null : prev));
      return { ok: true, alreadyCompleted: true, earnedCoins: 0, state: curState };
    }

    if (!skipDurationCheck && (durationMs < DAILY_ADVENTURE_MIN_DURATION_MS || interactionsCount < 1)) {
      return { ok: false, reason: 'too_fast_or_idle' };
    }

    const isGuestPlain = !currentStudent.student_id || currentStudent.student_id === 'guest';
    const nextCompletedIds = [...curState.completedIds, taskId];
    const isNowAllClear = nextCompletedIds.length >= DAILY_ADVENTURE_TASK_COUNT;
    const shouldGrantAllClearBonus = !isGuestPlain && isNowAllClear && !curState.bonusClaimed;
    const earnedCoins = isGuestPlain
      ? 0
      : (DAILY_ADVENTURE_REWARD_PER_TASK + (shouldGrantAllClearBonus ? DAILY_ADVENTURE_ALL_CLEAR_BONUS : 0));

    const nextAdvState = {
      ...curState,
      date: todayStr,
      completedIds: nextCompletedIds,
      bonusClaimed: curState.bonusClaimed || shouldGrantAllClearBonus,
      completedAt: curState.completedAt || (isNowAllClear ? Date.now() : null),
      dismissedBanner: curState.dismissedBanner
    };

    await persistDailyAdventureState(nextAdvState);
    if (earnedCoins > 0) {
      await addCoins(earnedCoins);
    }
    setActiveDailyAdventure((prev) => (prev?.task?.id === taskId ? null : prev));

    return {
      ok: true,
      alreadyCompleted: false,
      isGuestDemo: isGuestPlain,
      earnedCoins,
      allClearBonusGranted: shouldGrantAllClearBonus,
      state: nextAdvState
    };
  }, [currentStudent, persistDailyAdventureState, addCoins]);

  const dismissDailyAdventureBanner = useCallback(async () => {
    if (!currentStudent) return;
    const todayStr = getLocalDateKey();
    const curState = normalizeDailyAdventureState(currentStudent?.daily_quest?._daily_adventure, todayStr);
    if (curState.dismissedBanner) return;
    await persistDailyAdventureState({
      ...curState,
      date: todayStr,
      dismissedBanner: true
    });
  }, [currentStudent, persistDailyAdventureState]);

  const exportGuestSaveCode = useCallback(() => {
    if (!currentStudent || currentStudent.student_id !== '999999') return '';
    return encodeGuestSaveCode({
      profile: currentStudent,
      grimoireProgress: getStudentGrimoireData('999999'),
      grimoireHistory: getStudentGrimoireHistory('999999')
    });
  }, [currentStudent]);

  const importGuestSaveCode = useCallback(async (rawCode, lang = 'zh-TW') => {
    const res = decodeGuestSaveCode(rawCode, lang);
    if (!res?.ok) {
      return { ok: false, error: res?.error || 'Invalid save code' };
    }
    const loginGen = ++sessionGenRef.current;
    setSessionGen(loginGen);
    setTownWallet(null);
    setTownEntryTicket('');
    setHasTransferPin(false);
    saveStoredTownTicket(null, null);
    clearTeacherVerification();

    const imported = res.profile;
    saveLocalTeacherProfile(imported);
    try {
      localStorage.setItem('wutai_avatar_999999', imported.avatar_id || 'boy_scout');
      localStorage.setItem('wutai_frame_999999', imported.avatar_frame || 'frame_slate');
      localStorage.setItem(LAST_STUDENT_ID_KEY, '999999');
    } catch (e) {}
    replaceLocalGrimoire('999999', res.grimoireProgress || {}, res.grimoireHistory || []);
    setCurrentStudent(imported);
    return { ok: true, student: imported, summary: res.summary };
  }, []);

  const value = {
    currentStudent,
    isLoggedIn: Boolean(currentStudent),
    isLoading,
    isModalOpen,
    openModal: () => setIsModalOpen(true),
    closeModal: () => setIsModalOpen(false),
    loginStudent,
    logoutStudent,
    exportGuestSaveCode,
    importGuestSaveCode,
    updateAvatar,
    avatarId: currentStudent?.avatar_id || 'boy_scout',
    avatarFrame: currentStudent?.avatar_frame || 'frame_slate',
    avatarWardrobe,
    committedOutfit,
    committedOutfitCode,
    hasCommittedOutfitToday,
    activeTagPropBuff,
    activateTagProp,
    grantRandomTagProp,
    arenaUnlocked,
    unlockArenaFighter,
    srpgUnlocked,
    unlockSrpgPartner,
    unlockAvatarOption,
    commitDailyOutfit,
    addCoins,
    spendCoins,
    purchaseShopItem,
    addQuestPoints,
    completeTownClassQuest,
    applyTownWalletSnapshot,
    authenticateTownEntry,
    teacherIssueTownPass,
    townWallet,
    townEntryTicket,
    hasTransferPin,
    sessionGen,
    updateInventory,
    updateDailyQuest,
    claimTeacherBonus,
    refreshStudentProfile,
    setTransferPin,
    importOldSeatData,
    isOwnGradeBook,
    studentGrade: currentStudent?.grade || '00',
    coins: currentStudent?.coins || 0,
    questPoints: currentStudent?.quest_points || 0,
    inventory: currentStudent?.inventory || [],
    currentSemesterId: getCurrentSemesterId(),
    semesterName: getSemesterDisplayName(),
    semesterNotice,
    clearSemesterNotice: () => setSemesterNotice(null),
    dailyAdventureTasks,
    dailyAdventureState,
    activeDailyAdventure,
    startDailyAdventureSession,
    dismissDailyAdventureGuide,
    clearDailyAdventureSession,
    completeDailyAdventureTask,
    dismissDailyAdventureBanner
  };

  return (
    <StudentContext.Provider value={value}>
      {children}
    </StudentContext.Provider>
  );
};

export const useStudent = () => {
  const context = useContext(StudentContext);
  if (!context) {
    throw new Error('useStudent must be used within a StudentProvider');
  }
  return context;
};
