import { useState, useEffect, useRef, useCallback } from 'react';
import { getTeacherToken, resolveTownWorkerHttpUrl, resolveTownWorkerWsUrl } from '../../services/teacherAuthService';
import { CLASS_QUEST_DURATION_MS, CLASS_QUEST_TEMPLATES } from './classQuestsCatalog';
import { getQuickChatPhrase } from './quickChatCatalog';

/**
 * Multiplayer & 5-Minute Timed Quest Sync Hook for Wutai Town 3D.
 * - Connects to Cloudflare Worker Durable Object WebSocket when VITE_TOWN_3D_WS_URL / ?townWs= is set.
 * - Handles 30-student / 50-total caps with lightweight 12s HTTP waiting queue polling.
 * - Sends 3Hz throttled movement packets only while moving (supports 20-min DO idle alarm).
 * - Handles 5-minute broadcast quests & 30-bot local simulation mode.
 */

const SIM_BOT_NAMES = [
  '1甲01 雲豹', '1甲02 百合', '2甲01 山豬', '2乙02 飛鼠', '3甲01 琉璃',
  '3甲02 黑熊', '3甲03 老鷹', '3甲04 穿山甲', '3甲05 小米', '3甲06 微風',
  '3乙01 青蛙', '3乙02 松鼠', '3乙03 彩虹', '4甲01 太陽', '4甲02 星星',
  '4甲03 月亮', '4甲04 白雲', '4甲05 山嵐', '4甲06 陶壺', '4甲07 溪水',
  '5甲01 勇士', '5甲02 獵人', '5甲03 歌者', '5乙01 百步蛇', '5乙02 小鹿',
  '6甲01 隊長', '6甲02 先鋒', '6甲03 守護', '6乙01 探險', '6乙02 領航'
];

export function useTownMultiplayer({
  studentId,
  displayName,
  nickname = '',
  isTeacherVerified,
  townTicket = '',
  outfitCode = '',
  sessionGen = 0,
  onQuestBonusPoints,
  onRoomWalletSync,
  onKickedOut,
  onSeatDenied,
  onActionRejected
}) {
  const wsUrl = resolveTownWorkerWsUrl();
  const httpUrl = resolveTownWorkerHttpUrl();

  const [wsStatus, setWsStatus] = useState(wsUrl ? 'connecting' : 'offline_ready');
  const [rejectionReason, setRejectionReason] = useState(null);
  const [queueInfo, setQueueInfo] = useState(null); // { ticket, position, queueLength, studentCount, maxStudents }
  const [selfPlayerId, setSelfPlayerId] = useState('');
  const [livePlayers, setLivePlayers] = useState([]);
  const [simPlayers, setSimPlayers] = useState([]);
  const [furniture, setFurniture] = useState([]);
  const [activeQuest, setActiveQuest] = useState(null);
  const [questSecondsLeft, setQuestSecondsLeft] = useState(0);
  const [myQuestStatus, setMyQuestStatus] = useState('none');
  const [lockClass, setLockClass] = useState(null);
  const [lectureMode, setLectureMode] = useState(false);
  const [seatDeniedSignal, setSeatDeniedSignal] = useState(0);
  const [isSim30Active, setIsSim30Active] = useState(false);

  // Tag (鬼抓人) multiplayer states
  const [inTagMode, setInTagMode] = useState(false);
  const [tagState, setTagState] = useState({
    phase: 'idle',
    countdownEndsAt: 0,
    pendingGhostId: '',
    ghostId: '',
    ghostFreezeEndsAt: 0,
    ghostQuizEndsAt: 0,
    ghostActiveSince: 0
  });
  const [localTagProtectedUntil, setLocalTagProtectedUntil] = useState(0);
  const [localTagDisguise, setLocalTagDisguise] = useState(null);
  const [tagQuitBoard, setTagQuitBoard] = useState([]);
  const [myTagQuitCount, setMyTagQuitCount] = useState(0);
  const [tagMarquee, setTagMarquee] = useState(null);
  const [tagCaughtEvent, setTagCaughtEvent] = useState(null);
  const [localTagNpcs, setLocalTagNpcs] = useState([]);
  const [remoteTagNpcs, setRemoteTagNpcs] = useState([]);
  const [globalSeasonOverride, setGlobalSeasonOverrideState] = useState('auto');
  const [quickChatFeed, setQuickChatFeed] = useState([]);
  const [activeChatBubbles, setActiveChatBubbles] = useState({});
  const [chatCooldownUntil, setChatCooldownUntil] = useState(0);
  const [classroomTyping, setClassroomTyping] = useState(false);
  const [classroomChatHistory, setClassroomChatHistory] = useState([]);
  const [guestExpiresAt, setGuestExpiresAt] = useState(0);
  const [remoteJumpEvent, setRemoteJumpEvent] = useState(null);

  const wsRef = useRef(null);
  const selfIdRef = useRef('');
  const inTagModeRef = useRef(false);
  inTagModeRef.current = inTagMode;
  const marqueeTimerRef = useRef(null);
  const lastMoveSentRef = useRef({ ts: 0, x: null, z: null, sceneId: null });
  const simBotsRef = useRef([]);
  const queueTicketRef = useRef('');
  const pendingBuyRef = useRef(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;
  const nicknameRef = useRef(nickname);
  nicknameRef.current = nickname;
  const outfitCodeRef = useRef(outfitCode);
  outfitCodeRef.current = outfitCode;
  const activeQuestRef = useRef(activeQuest);
  activeQuestRef.current = activeQuest;
  const callbacksRef = useRef({ onQuestBonusPoints, onRoomWalletSync, onKickedOut, onSeatDenied, onActionRejected });
  callbacksRef.current = { onQuestBonusPoints, onRoomWalletSync, onKickedOut, onSeatDenied, onActionRejected };

  const pushTagMarquee = useCallback((text, kind = 'info') => {
    if (!text) return;
    if (marqueeTimerRef.current) clearTimeout(marqueeTimerRef.current);
    setTagMarquee({ text, kind, ts: Date.now() });
    marqueeTimerRef.current = setTimeout(() => {
      setTagMarquee(null);
    }, 4500);
  }, []);

  const tagPlayersOnly = livePlayers.filter((p) => Boolean(p.inTag));
  const isTagNpcOwner = Boolean(inTagMode && tagState?.npcOwnerId && tagState.npcOwnerId === selfPlayerId);
  const isTagNpcActive = Boolean(tagState?.npcOwnerId && (localTagNpcs.length > 0 || remoteTagNpcs.length > 0 || (tagState.npcs || []).length > 0));
  const activeTagNpcs = !tagState?.npcOwnerId
    ? []
    : isTagNpcOwner && localTagNpcs.length > 0
      ? localTagNpcs
      : remoteTagNpcs.length > 0
        ? remoteTagNpcs
        : Array.isArray(tagState?.npcs)
          ? tagState.npcs
          : [];
  const hasGraceGhost = Boolean(tagState?.disconnectedGhost && tagState.disconnectedGhost.playerId !== selfIdRef.current);
  const tagPlayerCount = tagPlayersOnly.length + (inTagMode ? 1 : 0) + activeTagNpcs.length + (hasGraceGhost ? 1 : 0);
  const remoteRealPlayers = isSim30Active
    ? simPlayers
    : livePlayers.filter((p) => Boolean(p.inTag) === inTagMode);
  const remotePlayers = !isSim30Active && inTagMode && activeTagNpcs.length > 0
    ? [...remoteRealPlayers, ...activeTagNpcs]
    : remoteRealPlayers;
  const runnerSceneCounts = (() => {
    const counts = { outdoor: 0, school: 0, home: 0 };
    tagPlayersOnly.forEach((p) => {
      if (tagState?.phase === 'playing' && p.id === tagState.ghostId) return;
      if (p.sceneId === 'wutai_school_indoor') counts.school += 1;
      else if (p.sceneId === 'wutai_home_indoor') counts.home += 1;
      else counts.outdoor += 1;
    });
    activeTagNpcs.forEach((n) => {
      if (tagState?.phase === 'playing' && n.id === tagState.ghostId) return;
      if (n.sceneId === 'wutai_school_indoor') counts.school += 1;
      else if (n.sceneId === 'wutai_home_indoor') counts.home += 1;
      else counts.outdoor += 1;
    });
    return counts;
  })();
  const questAllowance = activeQuest && myQuestStatus === 'accepted'
    ? (Number(activeQuest.allowanceCoins) || 0)
    : 0;

  // Live 1s countdown for active 5-minute broadcast quest
  useEffect(() => {
    if (!activeQuest?.expiresAt) {
      setQuestSecondsLeft(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((activeQuest.expiresAt - Date.now()) / 1000));
      setQuestSecondsLeft(rem);
      if (rem === 0) {
        setActiveQuest(null);
        setMyQuestStatus('none');
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeQuest]);

  // Connect to Cloudflare Worker Durable Object WebSocket if configured
  useEffect(() => {
    if (!wsUrl) {
      setWsStatus('offline_ready');
      return;
    }

    let isDisposed = false;
    let reconnectTimer = null;
    const socketIdentity = {
      studentId: String(studentId || '999999'),
      sessionGen: Number(sessionGen) || 0
    };

    const connect = () => {
      if (isDisposed) return;
      setWsStatus('connecting');
      const token = isTeacherVerified ? getTeacherToken() : '';
      const params = new URLSearchParams({
        studentId: String(studentId || '999999'),
        name: String(displayNameRef.current || '探索者'),
        ...(nicknameRef.current ? { nickname: String(nicknameRef.current) } : {}),
        ...(outfitCodeRef.current ? { outfit: String(outfitCodeRef.current) } : {}),
        ...(token ? { teacherToken: token } : {}),
        ...(townTicket ? { townTicket: String(townTicket) } : {}),
        ...(queueTicketRef.current ? { queueTicket: queueTicketRef.current } : {})
      });
      const sep = wsUrl.includes('?') ? '&' : '?';
      const sock = new WebSocket(`${wsUrl}${sep}${params.toString()}`);
      wsRef.current = sock;

      sock.onopen = () => {
        if (!isDisposed) setWsStatus('connected');
      };

      sock.onmessage = (evt) => {
        if (isDisposed) return;
        let msg;
        try {
          msg = JSON.parse(evt.data);
        } catch {
          return;
        }

        if (msg.type === 'room_snapshot') {
          const selfId = msg.self?.id || '';
          selfIdRef.current = selfId;
          setSelfPlayerId(selfId);
          setLivePlayers((msg.players || []).filter((p) => p.id !== selfId));
          setFurniture(Array.isArray(msg.furniture) ? msg.furniture : []);
          setActiveQuest(msg.activeQuest || null);
          setMyQuestStatus(msg.self?.questStatus || 'none');
          setLockClass(msg.lockClass || null);
          setLectureMode(Boolean(msg.lectureMode));
          setClassroomTyping(Boolean(msg.classroomTyping));
          if (msg.seasonOverride) setGlobalSeasonOverrideState(msg.seasonOverride);
          setInTagMode(Boolean(msg.self?.inTag));
          if (msg.tagState) {
            setTagState(msg.tagState);
            setRemoteTagNpcs(Array.isArray(msg.tagState.npcs) ? msg.tagState.npcs : []);
            if (msg.tagState.npcOwnerId !== selfId) setLocalTagNpcs([]);
          } else {
            setRemoteTagNpcs([]);
            setLocalTagNpcs([]);
          }
          setTagQuitBoard(Array.isArray(msg.tagQuitBoard) ? msg.tagQuitBoard : []);
          setMyTagQuitCount(Number(msg.myTagQuitCount) || 0);
          setLocalTagDisguise(msg.self?.tagDisguise || null);
          setLocalTagProtectedUntil(Number(msg.self?.tagProtectedUntil) || 0);
          setGuestExpiresAt(Number(msg.guestExpiresAt) || 0);
          setRejectionReason(null);
          setQueueInfo(null);
          queueTicketRef.current = '';
          if (msg.townWallet) {
            callbacksRef.current.onRoomWalletSync?.({
              ackIdentity: socketIdentity,
              coins: msg.townWallet.town_coins,
              questPoints: msg.townWallet.town_quest_points,
              inventory: msg.townWallet.town_inventory
            });
          }
        } else if (msg.type === 'player_joined') {
          if (msg.player?.id && msg.player.id !== selfIdRef.current) {
            setLivePlayers((prev) => [...prev.filter((p) => p.id !== msg.player.id), msg.player]);
          }
        } else if (msg.type === 'player_jumped') {
          if (msg.id && msg.id !== selfIdRef.current) {
            setRemoteJumpEvent({ id: msg.id, ts: Date.now() });
          }
        } else if (msg.type === 'player_moved') {
          setLivePlayers((prev) =>
            prev.map((p) =>
              p.id === msg.id
                ? {
                    ...p,
                    x: msg.x,
                    z: msg.z,
                    yaw: msg.yaw,
                    sceneId: msg.sceneId,
                    seatId: null,
                    ...(msg.tagDisguise === null ? { tagDisguise: null } : {})
                  }
                : p
            )
          );
        } else if (msg.type === 'player_updated') {
          if (msg.player?.id && msg.player.id === selfIdRef.current) {
            setMyQuestStatus(msg.player.questStatus || 'none');
            setLocalTagDisguise(msg.player.tagDisguise || null);
            setLocalTagProtectedUntil(Number(msg.player.tagProtectedUntil) || 0);
          } else if (msg.player?.id) {
            setLivePlayers((prev) => {
              const exists = prev.some((p) => p.id === msg.player.id);
              return exists
                ? prev.map((p) => (p.id === msg.player.id ? msg.player : p))
                : [...prev, msg.player];
            });
          }
        } else if (msg.type === 'player_left') {
          setLivePlayers((prev) => prev.filter((p) => p.id !== msg.id));
        } else if (msg.type === 'tag_joined') {
          setInTagMode(true);
          if (msg.tagState) {
            setTagState(msg.tagState);
            setRemoteTagNpcs(Array.isArray(msg.tagState.npcs) ? msg.tagState.npcs : []);
            if (msg.tagState.npcOwnerId !== selfIdRef.current) setLocalTagNpcs([]);
          }
          setLocalTagDisguise(null);
          setLocalTagProtectedUntil(Number(msg.self?.tagProtectedUntil) || 0);
        } else if (msg.type === 'tag_left') {
          setInTagMode(false);
          if (msg.tagState) {
            setTagState(msg.tagState);
            setRemoteTagNpcs(Array.isArray(msg.tagState.npcs) ? msg.tagState.npcs : []);
          }
          setLocalTagNpcs([]);
          setLocalTagDisguise(null);
          setLocalTagProtectedUntil(0);
          if (typeof msg.myTagQuitCount === 'number') setMyTagQuitCount(msg.myTagQuitCount);
        } else if (msg.type === 'tag_state') {
          if (msg.tagState) {
            setTagState(msg.tagState);
            setRemoteTagNpcs(Array.isArray(msg.tagState.npcs) ? msg.tagState.npcs : []);
            if (msg.tagState.npcOwnerId !== selfIdRef.current) setLocalTagNpcs([]);
          }
        } else if (msg.type === 'tag_npcs_moved') {
          if (Array.isArray(msg.npcs)) {
            setRemoteTagNpcs(msg.npcs);
          }
        } else if (msg.type === 'tag_caught') {
          if (msg.tagState) {
            setTagState(msg.tagState);
            setRemoteTagNpcs(Array.isArray(msg.tagState.npcs) ? msg.tagState.npcs : []);
          }
          setLocalTagDisguise(null);
          setTagCaughtEvent({
            oldGhostId: msg.oldGhostId,
            newGhostId: msg.newGhostId,
            newGhostName: msg.newGhostName,
            ts: Date.now()
          });
        } else if (msg.type === 'tag_marquee') {
          pushTagMarquee(msg.text, msg.kind);
        } else if (msg.type === 'tag_quits_updated') {
          if (Array.isArray(msg.tagQuitBoard)) {
            setTagQuitBoard(msg.tagQuitBoard);
          }
          if (typeof msg.myTagQuitCount === 'number') {
            setMyTagQuitCount(msg.myTagQuitCount);
          } else if (msg.targetStudentId && String(msg.targetStudentId) === String(studentId)) {
            setMyTagQuitCount(Number(msg.quitCount) || 0);
          }
        } else if (msg.type === 'seat_denied') {
          setSeatDeniedSignal((s) => s + 1);
          callbacksRef.current.onSeatDenied?.(msg.seatId);
        } else if (msg.type === 'quest_issued') {
          setActiveQuest(msg.quest || null);
          setMyQuestStatus('accepted');
          if (Array.isArray(msg.players)) {
            setLivePlayers((prev) => {
              const byId = new Map(msg.players.map((p) => [p.id, p]));
              return prev.map((p) => byId.get(p.id) || p);
            });
          }
        } else if (msg.type === 'quest_ended') {
          setActiveQuest(null);
          setMyQuestStatus('none');
          if (Array.isArray(msg.players)) {
            setLivePlayers(msg.players.filter((p) => p.id !== selfIdRef.current));
          } else {
            setLivePlayers((prev) => prev.map((p) => ({ ...p, questStatus: 'none', hasApple: false })));
          }
        } else if (msg.type === 'quest_bought_ack') {
          const pending = pendingBuyRef.current;
          if (
            pending &&
            Boolean(msg.opId) &&
            msg.questId === pending.questId &&
            msg.itemId === pending.itemId &&
            msg.opId === pending.opId
          ) {
            setMyQuestStatus('bought_item');
            clearTimeout(pending.timer);
            pending.resolve({
              ok: true,
              questId: msg.questId,
              itemId: msg.itemId,
              paymentMethod: msg.paymentMethod,
              opId: msg.opId,
              serverCoinsDeducted: Boolean(msg.serverCoinsDeducted),
              coins: msg.coins ?? null,
              inventory: msg.inventory ?? null
            });
            pendingBuyRef.current = null;
          } else if (activeQuestRef.current?.id === msg.questId && Boolean(msg.opId)) {
            setMyQuestStatus('bought_item');
          }
        } else if (msg.type === 'quest_submit_ack') {
          setMyQuestStatus('completed');
          if (msg.bonusPoints) {
            const curQ = activeQuestRef.current;
            callbacksRef.current.onQuestBonusPoints?.(msg.bonusPoints, {
              questId: msg.questId || curQ?.id || null,
              targetItemId: msg.targetItemId || curQ?.targetItemId || null,
              paymentMethod: msg.paymentMethod || 'coins',
              alreadyCompleted: Boolean(msg.alreadyCompleted),
              settled: Boolean(msg.settled),
              awarded: Boolean(msg.awarded),
              alreadyClaimed: Boolean(msg.alreadyClaimed),
              questPoints: msg.questPoints ?? null,
              coins: msg.coins ?? null,
              inventory: msg.inventory ?? null,
              error: msg.error || null,
              ackIdentity: {
                studentId: msg.targetStudentId || socketIdentity.studentId,
                sessionGen: socketIdentity.sessionGen
              }
            });
          }
        } else if (msg.type === 'action_rejected') {
          if (pendingBuyRef.current) {
            clearTimeout(pendingBuyRef.current.timer);
            pendingBuyRef.current.resolve({ ok: false, reason: msg.reason });
            pendingBuyRef.current = null;
          }
          if (msg.reason === 'quest_expired_refunded' && (typeof msg.coins === 'number' || Array.isArray(msg.inventory))) {
            callbacksRef.current.onRoomWalletSync?.({
              ackIdentity: socketIdentity,
              coins: msg.coins,
              inventory: msg.inventory
            });
          }
          callbacksRef.current.onActionRejected?.(msg.reason);
        } else if (msg.type === 'furniture_updated') {
          setFurniture(Array.isArray(msg.furniture) ? msg.furniture : []);
        } else if (msg.type === 'lock_updated') {
          setLockClass(msg.lockClass || null);
        } else if (msg.type === 'lecture_mode_updated') {
          setLectureMode(Boolean(msg.lectureMode));
        } else if (msg.type === 'season_updated') {
          if (msg.seasonOverride) setGlobalSeasonOverrideState(msg.seasonOverride);
        } else if (msg.type === 'classroom_typing_updated') {
          setClassroomTyping(Boolean(msg.classroomTyping));
        } else if (msg.type === 'classroom_chat_cleared') {
          setClassroomChatHistory([]);
        } else if (msg.type === 'classroom_chat_broadcast') {
          const phrase = msg.phraseId ? getQuickChatPhrase(msg.phraseId) : null;
          const cleanText = msg.isCustom ? String(msg.text || '').trim() : (phrase ? phrase.en : '');
          if (cleanText && msg.id) {
            const nowTs = Date.now();
            const senderId = String(msg.id);
            const senderName = String(msg.displayName || '探索者');
            const isSenderTeacher = Boolean(msg.isTeacher);
            setActiveChatBubbles((prev) => {
              const next = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (v && v.expiresAt > nowTs) next[k] = v;
              });
              next[senderId] = {
                phraseId: phrase?.id || '',
                text: cleanText,
                zh: !msg.isCustom && phrase ? phrase.zh : '',
                displayName: senderName,
                isTeacher: isSenderTeacher,
                sceneId: 'wutai_school_indoor',
                expiresAt: nowTs + 4200
              };
              return next;
            });
            setClassroomChatHistory((prev) => [
              ...prev.slice(-49),
              {
                key: `${senderId}_${msg.ts || nowTs}_${Math.random().toString(36).slice(2, 6)}`,
                senderId,
                displayName: senderName,
                isTeacher: isSenderTeacher,
                isCustom: Boolean(msg.isCustom),
                text: cleanText,
                zh: !msg.isCustom && phrase ? phrase.zh : '',
                ts: msg.ts || nowTs
              }
            ]);
          }
        } else if (msg.type === 'quick_chat_broadcast') {
          const phrase = getQuickChatPhrase(msg.phraseId);
          if (phrase && msg.id) {
            const nowTs = Date.now();
            const expiresAt = nowTs + 4200;
            const senderId = String(msg.id);
            const senderName = String(msg.displayName || '探索者');
            const isSenderTeacher = Boolean(msg.isTeacher);
            setActiveChatBubbles((prev) => {
              const next = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (v && v.expiresAt > nowTs) next[k] = v;
              });
              next[senderId] = {
                phraseId: phrase.id,
                text: phrase.en,
                zh: phrase.zh,
                displayName: senderName,
                isTeacher: isSenderTeacher,
                sceneId: msg.sceneId || 'wutai',
                expiresAt
              };
              return next;
            });
            setQuickChatFeed((prev) => [
              ...prev.slice(-3),
              {
                key: `${senderId}_${msg.ts || nowTs}`,
                senderId,
                displayName: senderName,
                isTeacher: isSenderTeacher,
                phraseId: phrase.id,
                en: phrase.en,
                zh: phrase.zh,
                ts: msg.ts || nowTs
              }
            ]);
          }
        } else if (msg.type === 'guest_timeout') {
          setWsStatus('rejected');
          setRejectionReason('guest_timeout');
          setGuestExpiresAt(0);
          callbacksRef.current.onKickedOut?.('訪客 5 分鐘體驗時間已到，請登入學生座號繼續暢遊 3D 小鎮！');
        } else if (msg.type === 'idle_kicked') {
          setWsStatus('rejected');
          setRejectionReason('idle_timeout');
          callbacksRef.current.onKickedOut?.('你已超過 20 分鐘未操作，系統已自動讓出 3D 小鎮座位與名額');
        } else if (msg.type === 'rejected' || msg.type === 'kicked' || msg.type === 'evicted_duplicate') {
          setWsStatus('rejected');
          setRejectionReason(msg.reason || msg.type);
          if (msg.queue) {
            queueTicketRef.current = msg.queue.ticket || '';
            setQueueInfo(msg.queue);
          }
          if (msg.type === 'kicked') {
            callbacksRef.current.onKickedOut?.('老師已暫時將你移出 3D 課堂小鎮');
          }
        }
      };

      sock.onclose = () => {
        if (pendingBuyRef.current) {
          clearTimeout(pendingBuyRef.current.timer);
          pendingBuyRef.current.resolve({ ok: false, reason: 'reconnecting' });
          pendingBuyRef.current = null;
        }
        if (isDisposed) return;
        setWsStatus((prev) => {
          if (prev === 'rejected') return prev;
          const retryMs = inTagModeRef.current ? 1500 : 3500;
          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(connect, retryMs);
          return 'connecting';
        });
      };
    };

    const handleWakeOrOnline = () => {
      if (isDisposed) return;
      if (document.visibilityState === 'hidden') return;
      const curState = wsRef.current?.readyState;
      if (curState === WebSocket.OPEN || curState === WebSocket.CONNECTING) return;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      setWsStatus((prev) => {
        if (prev === 'rejected') return prev;
        connect();
        return 'connecting';
      });
    };

    window.addEventListener('online', handleWakeOrOnline);
    document.addEventListener('visibilitychange', handleWakeOrOnline);

    connect();
    return () => {
      isDisposed = true;
      window.removeEventListener('online', handleWakeOrOnline);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        wsRef.current?.close();
      } catch {}
    };
  }, [wsUrl, studentId, isTeacherVerified, townTicket, sessionGen, reconnectNonce]);

  // Lightweight 12s HTTP polling while in Waiting Queue (room_full / total_full)
  useEffect(() => {
    if (!httpUrl || (rejectionReason !== 'room_full' && rejectionReason !== 'total_full')) return;

    const poll = async () => {
      try {
        const token = isTeacherVerified ? getTeacherToken() : '';
        const qs = new URLSearchParams({
          studentId: String(studentId || '999999'),
          ...(queueTicketRef.current ? { ticket: queueTicketRef.current } : {}),
          ...(token ? { teacherToken: token } : {})
        });
        const resp = await fetch(`${httpUrl}/api/town-queue?${qs.toString()}`);
        if (!resp.ok) return;
        const data = await resp.json();
        if (data.ticket) queueTicketRef.current = data.ticket;
        setQueueInfo(data);
        if (data.canEnter) {
          setRejectionReason(null);
          setReconnectNonce((n) => n + 1);
        }
      } catch {}
    };

    const timer = setInterval(poll, 12000);
    return () => clearInterval(timer);
  }, [httpUrl, rejectionReason, studentId, isTeacherVerified]);

  // Local 30-student classroom stress-test simulation (isolated in simPlayers)
  useEffect(() => {
    if (!isSim30Active) {
      setSimPlayers([]);
      simBotsRef.current = [];
      return;
    }

    const cols = [-7.0, -4.5, -2.0, 2.0, 4.5, 7.0];
    const rows = [-3.4, -1.2, 1.0, 3.2, 5.4];
    const bots = [];
    let idx = 0;
    rows.forEach((rz) => {
      cols.forEach((cx) => {
        const seatNum = idx + 1;
        bots.push({
          id: `sim_bot_${seatNum}`,
          studentId: `0301${String(seatNum).padStart(2, '0')}`,
          displayName: SIM_BOT_NAMES[idx] || `學生${seatNum}`,
          isVerifiedTeacher: false,
          sceneId: 'wutai_school_indoor',
          x: cx,
          z: rz + 0.72,
          yaw: Math.PI,
          seatId: `desk_${seatNum}`,
          questStatus: activeQuest ? 'accepted' : 'none',
          hasApple: false,
          _homeX: cx,
          _homeZ: rz + 0.72
        });
        idx += 1;
      });
    });

    simBotsRef.current = bots;
    setSimPlayers(bots);

    const timer = setInterval(() => {
      const targetCoords = activeQuest?.shopCoords || [11.6, -17.8];
      simBotsRef.current = simBotsRef.current.map((b, i) => {
        if (!activeQuest) {
          return {
            ...b,
            sceneId: 'wutai_school_indoor',
            x: b._homeX,
            z: b._homeZ,
            yaw: Math.PI,
            seatId: `desk_${i + 1}`,
            questStatus: 'none',
            hasApple: false
          };
        }

        if (b.questStatus === 'accepted' && Math.random() < 0.25) {
          return {
            ...b,
            sceneId: 'wutai',
            seatId: null,
            x: targetCoords[0] + (Math.random() - 0.5) * 4,
            z: targetCoords[1] + (Math.random() - 0.5) * 4,
            yaw: Math.random() * Math.PI * 2,
            questStatus: 'bought_item',
            hasApple: true
          };
        }
        if ((b.questStatus === 'bought_item' || b.questStatus === 'bought_apple') && Math.random() < 0.28) {
          return {
            ...b,
            sceneId: 'wutai_school_indoor',
            seatId: `desk_${i + 1}`,
            x: b._homeX,
            z: b._homeZ,
            yaw: Math.PI,
            questStatus: 'completed',
            hasApple: false
          };
        }
        return b;
      });
      setSimPlayers(simBotsRef.current);
    }, 1800);

    return () => clearInterval(timer);
  }, [isSim30Active, activeQuest]);

  const sendPacket = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const sendMove = useCallback((x, z, yaw, sceneId, forceFlush = false) => {
    const now = performance.now();
    const prev = lastMoveSentRef.current;
    const minIntervalMs = forceFlush ? 60 : (inTagModeRef.current ? 110 : 330);
    if (now - prev.ts < minIntervalMs) return;
    if (!forceFlush && prev.sceneId === sceneId && prev.x !== null && Math.hypot(x - prev.x, z - prev.z) < 0.08) {
      return;
    }
    lastMoveSentRef.current = { ts: now, x, z, sceneId };
    sendPacket({
      type: 'move',
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      yaw: Number(yaw.toFixed(2)),
      ...(sceneId ? { sceneId } : {})
    });
  }, [sendPacket]);

  const sendJump = useCallback(() => {
    sendPacket({ type: 'jump' });
  }, [sendPacket]);

  const joinTagGame = useCallback((hasSpeedBoost = false) => {
    const sent = sendPacket({ type: 'tag_join', hasSpeedBoost: Boolean(hasSpeedBoost) });
    if (!sent && wsUrl) {
      callbacksRef.current.onActionRejected?.('reconnecting');
    }
    return sent;
  }, [sendPacket, wsUrl]);

  const leaveTagGame = useCallback(() => {
    const sent = sendPacket({ type: 'tag_leave' });
    if (!sent) {
      setInTagMode(false);
      setLocalTagDisguise(null);
    }
    return sent;
  }, [sendPacket]);

  const sendTagDisguise = useCallback((propType) => {
    setLocalTagDisguise(propType || null);
    return sendPacket({ type: 'tag_disguise', propType: propType || null });
  }, [sendPacket]);

  const sendTagQuizDone = useCallback(() => {
    return sendPacket({ type: 'tag_quiz_done' });
  }, [sendPacket]);

  const sendTagSyncProp = useCallback((hasSpeedBoost, clearDisguise = false) => {
    if (clearDisguise) setLocalTagDisguise(null);
    return sendPacket({ type: 'tag_sync_prop', hasSpeedBoost: Boolean(hasSpeedBoost), clearDisguise: Boolean(clearDisguise) });
  }, [sendPacket]);

  const sendTagPing = useCallback(() => {
    return sendPacket({ type: 'tag_ping' });
  }, [sendPacket]);

  const toggleTagNpcs = useCallback((enabled) => {
    const sent = sendPacket({ type: 'tag_toggle_npc', enabled: Boolean(enabled) });
    if (!sent && wsUrl) {
      callbacksRef.current.onActionRejected?.('reconnecting');
    }
    return sent;
  }, [sendPacket, wsUrl]);

  const sendTagNpcSync = useCallback((npcs) => {
    if (!Array.isArray(npcs) || npcs.length === 0) return false;
    return sendPacket({ type: 'tag_npc_sync', npcs });
  }, [sendPacket]);

  const refreshTagQuits = useCallback(() => {
    return sendPacket({ type: 'tag_get_quits' });
  }, [sendPacket]);

  const resetTagQuitCount = useCallback((targetStudentId) => {
    if (!targetStudentId) return false;
    return sendPacket({ type: 'admin_reset_tag_quit', studentId: String(targetStudentId) });
  }, [sendPacket]);

  const sendSceneChange = useCallback((sceneId, x, z, yaw) => {
    lastMoveSentRef.current = { ts: performance.now(), x, z, sceneId };
    sendPacket({ type: 'scene_change', sceneId, x, z, yaw });
  }, [sendPacket]);

  const sendSeatClaim = useCallback((seat) => {
    if (!seat) return;
    sendPacket({ type: 'seat_claim', seatId: seat.id, x: seat.position[0], z: seat.position[1], yaw: seat.yaw });
  }, [sendPacket]);

  const sendSeatRelease = useCallback(() => {
    sendPacket({ type: 'seat_release' });
  }, [sendPacket]);

  const sendCommitOutfit = useCallback((nextOutfitCode) => {
    if (!nextOutfitCode) return false;
    return sendPacket({ type: 'commit_outfit', outfitCode: String(nextOutfitCode) });
  }, [sendPacket]);

  const issueClassQuest = useCallback((template = CLASS_QUEST_TEMPLATES[0], withAllowance = true) => {
    const sent = sendPacket({
      type: 'quest_issue',
      templateId: template.id,
      withAllowance: Boolean(withAllowance)
    });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      const now = Date.now();
      setActiveQuest({
        id: `local_${now}`,
        templateId: template.id,
        title: template.title,
        targetItemId: template.targetItemId,
        targetShopId: template.shopId,
        sentenceEn: template.sentenceEn,
        allowanceCoins: withAllowance ? (Number(template.price) || 0) : 0,
        icon: template.icon,
        shopCoords: template.shopCoords,
        issuedBy: displayNameRef.current,
        issuedAt: now,
        expiresAt: now + CLASS_QUEST_DURATION_MS
      });
      setMyQuestStatus('accepted');
    }
  }, [sendPacket, wsUrl]);

  const endClassQuest = useCallback(() => {
    const sent = sendPacket({ type: 'quest_end' });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setActiveQuest(null);
      setMyQuestStatus('none');
    }
  }, [sendPacket, wsUrl]);

  const notifyBoughtItem = useCallback(async (item, { paymentMethod = 'coins' } = {}) => {
    if (!item || !activeQuest) return { ok: false, reason: 'quest_expired' };
    if (item.id !== activeQuest.targetItemId) return { ok: false, reason: 'quest_mismatch' };

    const cleanMethod = paymentMethod === 'allowance' ? 'allowance' : 'coins';
    if (!wsUrl) {
      setMyQuestStatus('bought_item');
      return { ok: true, questId: activeQuest.id, itemId: item.id, paymentMethod: cleanMethod };
    }

    const opId = `${activeQuest.id}_${item.id}_${cleanMethod}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const attemptOnce = () => {
      const sent = sendPacket({
        type: 'quest_bought_item',
        questId: activeQuest.id,
        itemId: item.id,
        paymentMethod: cleanMethod,
        opId
      });
      if (!sent) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return Promise.resolve({ ok: false, reason: 'reconnecting' });
      }
      if (pendingBuyRef.current) {
        clearTimeout(pendingBuyRef.current.timer);
        pendingBuyRef.current.resolve({ ok: false, reason: 'cancelled' });
      }
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (pendingBuyRef.current?.resolve === resolve) {
            pendingBuyRef.current = null;
            resolve({ ok: false, reason: 'allowance_confirm_timeout' });
          }
        }, 4000);
        pendingBuyRef.current = {
          resolve,
          timer,
          questId: activeQuest.id,
          itemId: item.id,
          opId
        };
      });
    };

    const first = await attemptOnce();
    if (first.ok || first.reason !== 'allowance_confirm_timeout') {
      return first;
    }
    // Replay exact same opId once if the initial ACK was dropped
    const retry = await attemptOnce();
    if (!retry.ok && retry.reason === 'allowance_confirm_timeout') {
      callbacksRef.current.onActionRejected?.('allowance_confirm_timeout');
    }
    return retry;
  }, [sendPacket, activeQuest, wsUrl]);

  const submitClassQuest = useCallback(() => {
    if (!activeQuest || Date.now() > activeQuest.expiresAt) return;
    const sent = sendPacket({ type: 'quest_submit', questId: activeQuest.id });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      if (myQuestStatus === 'bought_item' || myQuestStatus === 'bought_apple') {
        setMyQuestStatus('completed');
        callbacksRef.current.onQuestBonusPoints?.(5, {
          questId: activeQuest.id,
          targetItemId: activeQuest.targetItemId,
          paymentMethod: 'allowance'
        });
      }
    }
  }, [sendPacket, activeQuest, myQuestStatus, wsUrl]);

  const acceptClassQuest = useCallback(() => {
    if (!activeQuest || Date.now() > activeQuest.expiresAt) return;
    const sent = sendPacket({ type: 'quest_accept', questId: activeQuest.id });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      if (myQuestStatus === 'none') {
        setMyQuestStatus('accepted');
      }
    }
  }, [sendPacket, activeQuest, myQuestStatus, wsUrl]);

  const confirmQuestAckReceived = useCallback((questId) => {
    if (!questId) return;
    sendPacket({ type: 'quest_ack_received', questId: String(questId) });
  }, [sendPacket]);

  const placeFurniture = useCallback((propType, sceneId, x, z, rotY = 0) => {
    const sent = sendPacket({ type: 'furniture_place', propType, x, z, rotY });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setFurniture((prev) => [
        ...prev,
        { id: `local_f_${Date.now()}`, sceneId, type: propType, x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2, rotY }
      ]);
    }
  }, [sendPacket, wsUrl]);

  const removeFurniture = useCallback((id) => {
    const sent = sendPacket({ type: 'furniture_remove', id });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setFurniture((prev) => prev.filter((item) => item.id !== id));
    }
  }, [sendPacket, wsUrl]);

  const sendQuickChat = useCallback((phraseId, { sceneId = 'wutai', senderName = '我', isTeacher = false } = {}) => {
    const phrase = getQuickChatPhrase(phraseId);
    if (!phrase) return false;
    const nowTs = Date.now();
    if (nowTs < chatCooldownUntil) return false;
    setChatCooldownUntil(nowTs + 3000);

    const selfKey = selfIdRef.current || 'local';
    setActiveChatBubbles((prev) => ({
      ...prev,
      [selfKey]: {
        phraseId: phrase.id,
        text: phrase.en,
        zh: phrase.zh,
        displayName: senderName,
        isTeacher: Boolean(isTeacher),
        sceneId,
        expiresAt: nowTs + 4200
      }
    }));

    const sent = sendPacket({ type: 'quick_chat', phraseId: phrase.id });
    if (!sent && !wsUrl) {
      setQuickChatFeed((prev) => [
        ...prev.slice(-3),
        {
          key: `${selfKey}_${nowTs}`,
          senderId: selfKey,
          displayName: senderName,
          isTeacher: Boolean(isTeacher),
          phraseId: phrase.id,
          en: phrase.en,
          zh: phrase.zh,
          ts: nowTs
        }
      ]);
      return true;
    }
    return sent;
  }, [sendPacket, wsUrl, chatCooldownUntil]);

  const sendClassroomChat = useCallback(({ phraseId = '', text = '', senderName = '我', isTeacher = false } = {}) => {
    const phrase = phraseId ? getQuickChatPhrase(phraseId) : null;
    const cleanText = phrase
      ? phrase.en
      : String(text || '').replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!cleanText) return false;
    const nowTs = Date.now();
    if (nowTs < chatCooldownUntil) return false;
    setChatCooldownUntil(nowTs + 3000);

    const selfKey = selfIdRef.current || 'local';
    setActiveChatBubbles((prev) => ({
      ...prev,
      [selfKey]: {
        phraseId: phrase?.id || '',
        text: cleanText,
        zh: phrase ? phrase.zh : '',
        displayName: senderName,
        isTeacher: Boolean(isTeacher),
        sceneId: 'wutai_school_indoor',
        expiresAt: nowTs + 4200
      }
    }));

    const sent = sendPacket(
      phrase
        ? { type: 'classroom_chat', phraseId: phrase.id }
        : { type: 'classroom_chat', text: cleanText }
    );
    if (!sent && !wsUrl) {
      setClassroomChatHistory((prev) => [
        ...prev.slice(-49),
        {
          key: `${selfKey}_${nowTs}`,
          senderId: selfKey,
          displayName: senderName,
          isTeacher: Boolean(isTeacher),
          isCustom: !phrase,
          text: cleanText,
          zh: phrase ? phrase.zh : '',
          ts: nowTs
        }
      ]);
      return true;
    }
    return sent;
  }, [sendPacket, wsUrl, chatCooldownUntil]);

  const toggleClassroomTyping = useCallback((nextEnabled) => {
    const sent = sendPacket({ type: 'admin_set_classroom_typing', enabled: Boolean(nextEnabled) });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return false;
      }
      setClassroomTyping(Boolean(nextEnabled));
    }
    return true;
  }, [sendPacket, wsUrl]);

  const clearClassroomChat = useCallback(() => {
    const sent = sendPacket({ type: 'admin_clear_classroom_chat' });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return false;
      }
      setClassroomChatHistory([]);
    }
    return true;
  }, [sendPacket, wsUrl]);

  useEffect(() => {
    if (Object.keys(activeChatBubbles).length === 0) return undefined;
    const timer = setInterval(() => {
      const now = Date.now();
      setActiveChatBubbles((prev) => {
        let changed = false;
        const next = {};
        Object.entries(prev).forEach(([k, v]) => {
          if (v && v.expiresAt > now) next[k] = v;
          else changed = true;
        });
        return changed ? next : prev;
      });
    }, 600);
    return () => clearInterval(timer);
  }, [activeChatBubbles]);

  const kickPlayer = useCallback((targetId) => {
    if (isSim30Active && String(targetId).startsWith('sim_bot_')) {
      simBotsRef.current = simBotsRef.current.filter((b) => b.id !== targetId);
      setSimPlayers(simBotsRef.current);
      return;
    }
    const sent = sendPacket({ type: 'admin_kick', targetId });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setLivePlayers((prev) => prev.filter((p) => p.id !== targetId));
    }
  }, [sendPacket, isSim30Active, wsUrl]);

  const toggleClassLock = useCallback((nextLockClass) => {
    const sent = sendPacket({ type: 'admin_set_lock', lockClass: nextLockClass });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setLockClass(nextLockClass || null);
    }
  }, [sendPacket, wsUrl]);

  const toggleLectureMode = useCallback((nextEnabled) => {
    const sent = sendPacket({ type: 'admin_set_lecture_mode', enabled: Boolean(nextEnabled) });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return;
      }
      setLectureMode(Boolean(nextEnabled));
    }
  }, [sendPacket, wsUrl]);

  const setGlobalSeasonOverride = useCallback((seasonOverride) => {
    const clean = String(seasonOverride || 'auto');
    const sent = sendPacket({ type: 'admin_set_season', seasonOverride: clean });
    if (!sent) {
      if (wsUrl) {
        callbacksRef.current.onActionRejected?.('reconnecting');
        return false;
      }
      setGlobalSeasonOverrideState(clean);
    }
    return true;
  }, [sendPacket, wsUrl]);

  return {
    isWorkerEnabled: Boolean(wsUrl),
    wsStatus,
    rejectionReason,
    queueInfo,
    selfPlayerId,
    remotePlayers,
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
    tagNpcOwnerName: tagState?.npcOwnerName || '',
    tagServerNpcs: Array.isArray(tagState?.npcs) ? tagState.npcs : [],
    remoteRealPlayers,
    setLocalTagNpcs,
    sendMove,
    sendJump,
    sendSceneChange,
    sendSeatClaim,
    sendSeatRelease,
    sendCommitOutfit,
    joinTagGame,
    leaveTagGame,
    sendTagDisguise,
    sendTagQuizDone,
    sendTagSyncProp,
    sendTagPing,
    toggleTagNpcs,
    sendTagNpcSync,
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
  };
}
