import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize,
  Minimize,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Settings,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useI18n } from '../../../context/I18nContext';
import { useTheme } from '../../../context/ThemeContext';
import { useStudent } from '../../../context/StudentContext';
import {
  getTeacherRpcToken,
  getTeacherToken,
  isTeacherSessionVerified,
  verifyTeacherPasscode,
} from '../../../services/teacherAuthService';
import { createArenaState, ejectBlockForPlayer, stepArena } from '../../../../scripts/push-physics.mjs';
import { STAMPEDE_WARN_MS, TEAM_SLOT_NAMES, TEAM_SLOT_PALETTE, clamp, getArenaLayout, normalizeToken } from './pushRules';
import { buildPushQuestionBank, getDemoPushDeck } from './pushQuestions';
import { pushAudio } from './pushAudio';
import { PushCanvas } from './PushCanvas';
import { PushTeacherDesk } from './PushTeacherDesk';
import PushWaitingPad from './PushWaitingPad';
import './push.css';

const DEFAULT_PUSH_WORKER_URL = 'https://wutai-claw-do.u8640012026.workers.dev';

function resolvePushBaseUrl() {
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    try {
      const override = new URLSearchParams(window.location.search).get('pushServer');
      if (override) return override.replace(/\/+$/, '');
    } catch { /* ignore */ }
  }
  const envUrl = String(import.meta.env.VITE_PUSH_WORKER_URL || import.meta.env.VITE_CLAW_WORKER_URL || '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (import.meta.env.MODE === 'push-preview' || import.meta.env.MODE === 'claw-preview') return '';
  return DEFAULT_PUSH_WORKER_URL;
}

async function pushApi(action, data) {
  try {
    const base = resolvePushBaseUrl();
    const rpcToken = (action === 'create' || action === 'claim') ? getTeacherRpcToken() : '';
    const token = (action === 'create' || action === 'claim') ? getTeacherToken() : '';
    const headers = { 'Content-Type': 'application/json' };
    if (rpcToken || token) headers.Authorization = `Bearer ${rpcToken || token}`;
    const body = data
      ? {
          ...data,
          ...(rpcToken && !data.rpcToken ? { rpcToken } : {}),
          ...(token && !data.teacherToken ? { teacherToken: token } : {}),
        }
      : undefined;
    const resp = await fetch(`${base}/push-api/${action}`, body ? {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    } : undefined);
    const json = await resp.json();
    return resp.ok ? json : { error: json.error || 'request' };
  } catch {
    return { error: 'network' };
  }
}

function makeDemoPlayers(team, count) {
  const names = team === 'red' ? ['阿勇', '小風', '小雲'] : ['小嵐', '阿海', '小星'];
  return Array.from({ length: count }, (_, i) => ({
    id: `demo-${team}-${i}`,
    name: names[i] || `P${i + 1}`,
    team,
    online: true,
  }));
}

/**
 * Lightweight local 3v3 demo AI so teachers can immediately preview cooperative pushing,
 * stampede dodging, wind drift, and all-in Submit charging on one screen.
 */
function driveDemoBots(arena, card, userControllingP0) {
  const layout = arena.layout || getArenaLayout(arena.team || 'red');
  const tokens = card?.tokens || [];
  const slots = arena.slots || [];
  const allFilled = slots.length > 0 && slots.every((s) => s.blockId !== null);
  const stampede = arena.stampede;
  const subCx = layout.submitZone.x + layout.submitZone.w / 2;
  const subCy = layout.submitZone.y + layout.submitZone.h / 2;

  arena.players.forEach((player, idx) => {
    if (userControllingP0 && idx === 0) return;

    // 1. Dodge incoming Savanna stampede warning/charge if in affected lane
    if (stampede && Math.abs(player.y - stampede.y) < stampede.halfH + 18) {
      const safeY = stampede.y < (layout.fieldMinY + layout.fieldMaxY) / 2
        ? layout.fieldMaxY - 22
        : layout.fieldMinY + 22;
      const dy = safeY - player.y;
      player.axisX = 0;
      player.axisY = clamp(dy / 20, -1, 1);
      return;
    }

    // 2. If all slots filled, rush into the Submit safety zone
    if (allFilled) {
      const targetX = subCx + (idx - 1) * 16;
      const targetY = subCy + (idx === 1 ? -8 : 8);
      const dx = targetX - player.x;
      const dy = targetY - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) {
        player.axisX = 0;
        player.axisY = 0;
      } else {
        player.axisX = dx / d;
        player.axisY = dy / d;
      }
      return;
    }

    // 3. Pick an empty slot matching this bot's turn index (spread teammates nicely)
    const emptySlots = slots.filter((s) => s.blockId === null);
    if (!emptySlots.length) {
      player.axisX = 0;
      player.axisY = 0;
      return;
    }
    const targetSlot = emptySlots[idx % emptySlots.length];
    const desiredNorm = normalizeToken(tokens[targetSlot.index] || '');
    const block = arena.blocks.find(
      (b) => b.snappedSlot === null && !b.arc && normalizeToken(b.text) === desiredNorm,
    ) || arena.blocks.find((b) => b.snappedSlot === null && !b.arc);

    if (!block) {
      player.axisX = 0;
      player.axisY = 0;
      return;
    }

    // Compute push vector from block toward target slot
    const bx = targetSlot.cx - block.x;
    const by = targetSlot.cy - block.y;
    const bDist = Math.hypot(bx, by) || 1;
    const dirX = bx / bDist;
    const dirY = by / bDist;

    // Stand behind block relative to push direction, then push forward!
    const behindX = block.x - dirX * (block.w * 0.42 + 20);
    const behindY = block.y - dirY * (block.h * 0.42 + 20);
    const toBehindX = behindX - player.x;
    const toBehindY = behindY - player.y;
    const toBehindDist = Math.hypot(toBehindX, toBehindY);

    let moveX = 0;
    let moveY = 0;
    if (toBehindDist > 34) {
      moveX = toBehindX / toBehindDist;
      moveY = toBehindY / toBehindDist;
    } else {
      moveX = dirX;
      moveY = dirY;
    }
    player.axisX = clamp(moveX, -1, 1);
    player.axisY = clamp(moveY, -1, 1);
  });
}

function StudentJoystickPad({ state, isZh, isDark, onSend, onBack }) {
  const joyRef = useRef(null);
  const knobRef = useRef(null);
  const activePtrRef = useRef(null);
  const lastSendRef = useRef(0);
  const currentVecRef = useRef({ x: 0, y: 0 });
  const L = (zh, en) => (isZh ? zh : en);

  const player = state?.player;
  const isWaiting = Boolean(state?.isWaiting);
  const team = player?.team === 'blue' ? 'blue' : 'red';
  const slotIndex = Math.max(0, Math.min(2, Number(player?.slotIndex) || 0));
  const personalColor = TEAM_SLOT_PALETTE[team][slotIndex];
  const personalName = TEAM_SLOT_NAMES[team][slotIndex];
  const canPlay = !isWaiting && state?.phase === 'play' && !state?.paused;

  const sendVector = useCallback((x, y, force = false) => {
    const now = performance.now();
    if (!force && now - lastSendRef.current < 125) return; // ~8 Hz throttle
    lastSendRef.current = now;
    currentVecRef.current = { x, y };
    if (canPlay) onSend('move', { x, y });
  }, [canPlay, onSend]);

  const updateStick = useCallback((clientX, clientY) => {
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const ratio = dist > maxR ? maxR / dist : 1;
    const px = dx * ratio;
    const py = dy * ratio;
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${px}px, ${py}px)`;
    }
    const nx = dist / maxR < 0.12 ? 0 : clamp(dx / maxR, -1, 1);
    const ny = dist / maxR < 0.12 ? 0 : clamp(dy / maxR, -1, 1);
    sendVector(Number(nx.toFixed(2)), Number(ny.toFixed(2)));
  }, [sendVector]);

  const resetStick = useCallback(() => {
    activePtrRef.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
    if (currentVecRef.current.x !== 0 || currentVecRef.current.y !== 0) {
      sendVector(0, 0, true);
    }
  }, [sendVector]);

  useEffect(() => {
    window.addEventListener('blur', resetStick);
    return () => window.removeEventListener('blur', resetStick);
  }, [resetStick]);

  // Bench Hint Squad: interactive same-biome finger-drag pad when waiting assist is enabled during play
  if (isWaiting && state?.waitingAssistEnabled !== false && state?.phase === 'play' && state?.waitingTask) {
    return (
      <PushWaitingPad
        state={state}
        isZh={isZh}
        isDark={isDark}
        onSend={onSend}
        onBack={onBack}
      />
    );
  }

  // Strictly static, dimmed, non-glowing, inactive screen while waiting in queue (0 packets sent!)
  if (isWaiting || !canPlay) {
    const pos = (player?.queuePos ?? 0) + 1;
    const ahead = player?.ahead ?? 0;
    return (
      <div className="wp-pad-shell wp-pad-waiting">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-slate-400">
            {team === 'red' ? L('紅隊', 'RED TEAM') : L('藍隊', 'BLUE TEAM')} · {player?.name || ''}
          </span>
          {onBack && (
            <button type="button" onClick={onBack} className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-400">
              {L('離開', 'Leave')}
            </button>
          )}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <div className="rounded-2xl border border-slate-700 bg-slate-900/70 px-8 py-6">
            <p className="text-xl font-black text-slate-400">
              {isWaiting ? L('排隊候場中', 'Waiting in Queue') : L('等待開始', 'Stand By')}
            </p>
            {isWaiting && (
              <p className="mt-2 text-sm font-bold text-slate-500">
                {L(`目前順位 #${pos} · 前面還有 ${ahead} 位`, `Position #${pos} · ${ahead} ahead`)}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-600">
              {L('輪到你時手把會自動亮起', 'Controller activates when your turn begins')}
            </p>
          </div>
        </div>
        <div className="text-center text-[11px] text-slate-600">
          {L('紅隊', 'Red')} {state?.score?.red ?? 0} : {state?.score?.blue ?? 0} {L('藍隊', 'Blue')}
        </div>
      </div>
    );
  }

  return (
    <div className={`wp-pad-shell ${team === 'red' ? 'wp-pad-active-red' : 'wp-pad-active-blue'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="rounded-full px-3 py-1 text-xs font-black text-white shadow"
            style={{ backgroundColor: personalColor }}
          >
            {team === 'red' ? L('紅隊', 'RED') : L('藍隊', 'BLUE')} · {isZh ? personalName.zh : personalName.en}
          </span>
          <span className="text-sm font-extrabold">{player?.name}</span>
        </div>
        <div className="text-xs font-black opacity-90">
          {state?.slotsFilled ?? 0}/{state?.slotsTotal ?? 0} · {Math.ceil((state?.timeLeftMs ?? 0) / 1000)}s
        </div>
      </div>

      <div className="wp-pad-body">
        <div
          ref={joyRef}
          className="wp-joy-base"
          style={{ borderColor: personalColor, boxShadow: `0 0 28px ${personalColor}88` }}
          onPointerDown={(e) => {
            pushAudio.unlock();
            activePtrRef.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePtrRef.current !== e.pointerId) return;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePtrRef.current === e.pointerId) resetStick();
          }}
          onPointerCancel={resetStick}
        >
          <div ref={knobRef} className="wp-joy-knob" />
        </div>

        <button
          type="button"
          className="wp-push-btn"
          onPointerDown={() => {
            pushAudio.unlock();
            pushAudio.playButton();
            onSend('eject', {});
          }}
        >
          <span>{L('推', 'PUSH')}</span>
          <span className="text-[11px] font-bold opacity-80">{L('頂出已吸附', 'Pop block')}</span>
        </button>
      </div>

      <div className="text-center text-xs font-bold opacity-80">
        {state?.prompt?.zh || ''}
      </div>
    </div>
  );
}

export default function PushActivity({
  words = [],
  sentences = null,
  selectedBook = '5',
  selectedUnit = 'all',
  embedded = false,
  onBack,
}) {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const { currentStudent } = useStudent();
  const isZh = lang !== 'en';
  const L = useCallback((zh, en) => (isZh ? zh : en), [isZh]);

  const urlParams = useMemo(() => {
    try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); }
  }, []);
  const joinRoomCode = urlParams.get('room') || '';
  const joinInvite = urlParams.get('pushJoin') || '';
  const teacherProof = urlParams.get('pushTeacher') || '';
  const waitPreviewParam = urlParams.get('waitPreview') || '';
  const demoHintsParam = urlParams.get('demoHints') === '1';
  const isStudentEntry = Boolean(joinRoomCode && joinInvite);
  const isTeacherClaimEntry = Boolean(joinRoomCode && teacherProof);

  // Mode: 'demo' (instant local 16:9 sandbox) | 'room' (live Cloudflare DO / LAN WebSocket) | 'join' | 'teacher-claim' | 'player'
  const [appMode, setAppMode] = useState(
    isTeacherClaimEntry ? 'teacher-claim' : isStudentEntry ? 'join' : 'demo',
  );
  const [muted, setMuted] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const [deskOpen, setDeskOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [joinName, setJoinName] = useState(() => currentStudent?.nickname || '');
  const [teacherPin, setTeacherPin] = useState('');
  const [showPinError, setShowPinError] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  // QR data URLs
  const [studentRedQr, setStudentRedQr] = useState('');
  const [studentBlueQr, setStudentBlueQr] = useState('');
  const [teacherQr, setTeacherQr] = useState('');

  // Room credentials & socket state
  const [creds, setCreds] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [wsStatus, setWsStatus] = useState('idle');
  const wsRef = useRef(null);

  // Local instant demo state (uses pure scripts/push-physics.mjs — zero node:crypto!)
  const [demoDeck, setDemoDeck] = useState(() => {
    const built = buildPushQuestionBank({ book: Number(selectedBook) || 5, unit: selectedUnit, mode: 'sentence', words, sentences });
    return [getDemoPushDeck()[0], ...built.slice(0, 11)];
  });
  const [demoSettings, setDemoSettings] = useState({
    biomeMode: 'arctic',
    effectsEnabled: true,
    waitingAssistEnabled: true,
    distractorCount: 1,
    playersPerTeam: 3,
    duration: 90,
  });
  const [waitPreviewSubmitted, setWaitPreviewSubmitted] = useState(0);
  const [waitPreviewUnlocked, setWaitPreviewUnlocked] = useState(0);
  const [waitPreviewSolved, setWaitPreviewSolved] = useState(false);
  const [demoIndex, setDemoIndex] = useState(0);
  const [demoPhase, setDemoPhase] = useState('lobby'); // 'lobby' | 'play' | 'result'
  const [demoPaused, setDemoPaused] = useState(false);
  const [demoAutoSim, setDemoAutoSim] = useState(true);
  const [demoScore, setDemoScore] = useState({ red: 0, blue: 0 });
  const [demoSnapshot, setDemoSnapshot] = useState(null);

  const demoRef = useRef({
    red: null,
    blue: null,
    biome: 'arctic',
    elapsedMs: 0,
    timeLeftMs: 90000,
    nextStampedeMs: 4500,
    stampedeEvent: null,
    stampedeSeq: 0,
    keys: new Set(),
    prevSpace: false,
  });

  const rootRef = useRef(null);

  const resolveBiome = useCallback((mode) => {
    if (mode === 'random') return Math.random() < 0.5 ? 'arctic' : 'savanna';
    return mode === 'savanna' ? 'savanna' : 'arctic';
  }, []);

  const initDemoRound = useCallback((idx, settingsOverride = null, deckOverride = null) => {
    const cfg = settingsOverride || demoSettings;
    const deck = deckOverride || demoDeck;
    const card = deck[idx % deck.length] || getDemoPushDeck()[0];
    const biome = resolveBiome(cfg.biomeMode);
    const count = clamp(Number(cfg.playersPerTeam) || 3, 1, 3);
    const red = createArenaState(card, biome, makeDemoPlayers('red', count), {
      team: 'red',
      effectsEnabled: cfg.effectsEnabled,
      distractorCount: cfg.distractorCount,
    });
    const blue = createArenaState(card, biome, makeDemoPlayers('blue', count), {
      team: 'blue',
      effectsEnabled: cfg.effectsEnabled,
      distractorCount: cfg.distractorCount,
    });
    demoRef.current.red = red;
    demoRef.current.blue = blue;
    demoRef.current.biome = biome;
    demoRef.current.elapsedMs = 0;
    demoRef.current.timeLeftMs = (Number(cfg.duration) || 90) * 1000;
    demoRef.current.nextStampedeMs = 4500;
    demoRef.current.stampedeEvent = null;
    setDemoSnapshot({
      code: 'DEMO',
      control: true,
      phase: 'lobby',
      paused: false,
      biome,
      biomeMode: cfg.biomeMode,
      effectsEnabled: cfg.effectsEnabled,
      waitingAssistEnabled: cfg.waitingAssistEnabled !== false,
      distractorCount: cfg.distractorCount,
      playersPerTeam: count,
      durationMs: (Number(cfg.duration) || 90) * 1000,
      timeLeftMs: (Number(cfg.duration) || 90) * 1000,
      index: idx % deck.length,
      total: deck.length,
      score: { ...demoScore },
      prompt: { zh: card.zh, hint: card.hint || '', direction: Boolean(card.direction) },
      deck,
      queues: { red: red.players, blue: blue.players },
      activeIds: { red: red.players.map((p) => p.id), blue: blue.players.map((p) => p.id) },
      arenas: { red, blue },
    });
  }, [demoDeck, demoScore, demoSettings, resolveBiome]);

  useEffect(() => {
    if (appMode === 'demo' && !demoRef.current.red) {
      initDemoRound(0);
    }
  }, [appMode, initDemoRound]);

  // Demo keyboard listeners (Arrows/WASD control Red P1, Space pops block)
  useEffect(() => {
    if (appMode !== 'demo') return undefined;
    const onDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        if (!deskOpen) e.preventDefault();
      }
      demoRef.current.keys.add(e.key.toLowerCase());
    };
    const onUp = (e) => demoRef.current.keys.delete(e.key.toLowerCase());
    const onBlur = () => demoRef.current.keys.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [appMode, deskOpen]);

  // Demo physics loop (~30Hz authoritative step)
  useEffect(() => {
    if (appMode !== 'demo') return undefined;
    const timer = window.setInterval(() => {
      const ref = demoRef.current;
      if (!ref.red || !ref.blue) return;
      const card = demoDeck[demoIndex % demoDeck.length] || getDemoPushDeck()[0];

      if (demoPhase === 'play' && !demoPaused) {
        const dtMs = 33;
        ref.elapsedMs += dtMs;
        const simNow = ref.elapsedMs;
        ref.timeLeftMs = Math.max(0, ref.timeLeftMs - dtMs);

        // Keyboard controls Red P1
        const k = ref.keys;
        let ax = 0;
        let ay = 0;
        if (k.has('arrowleft') || k.has('a')) ax -= 1;
        if (k.has('arrowright') || k.has('d')) ax += 1;
        if (k.has('arrowup') || k.has('w')) ay -= 1;
        if (k.has('arrowdown') || k.has('s')) ay += 1;
        if (ax && ay) {
          const inv = 1 / Math.SQRT2;
          ax *= inv;
          ay *= inv;
        }
        if (ref.red.players[0]) {
          ref.red.players[0].axisX = ax;
          ref.red.players[0].axisY = ay;
        }
        const userMovingP0 = ax !== 0 || ay !== 0;
        if (demoAutoSim) {
          driveDemoBots(ref.red, card, userMovingP0);
          driveDemoBots(ref.blue, card, false);
        }
        const spaceNow = k.has(' ');
        if (spaceNow && !ref.prevSpace && ref.red.players[0]) {
          const popped = ejectBlockForPlayer(ref.red, ref.red.players[0], simNow);
          if (popped) pushAudio.playEject();
        }
        ref.prevSpace = spaceNow;

        // Symmetrical Savanna stampede scheduler
        if (ref.biome === 'savanna' && demoSettings.effectsEnabled) {
          ref.nextStampedeMs -= dtMs;
          if (!ref.stampedeEvent && ref.nextStampedeMs <= 0) {
            const animal = Math.random() < 0.5 ? 'rhino' : 'elephant';
            const side = Math.random() < 0.5 ? 'left' : 'right';
            const yRatio = Math.round(Math.random() * 1000) / 1000;
            const lane = yRatio < 0.34 ? 'top' : yRatio > 0.66 ? 'bottom' : 'mid';
            ref.stampedeSeq += 1;
            ref.stampedeEvent = {
              id: `st-${ref.stampedeSeq}`,
              animal,
              side,
              lane,
              yRatio,
              warningStart: simNow,
              chargeStart: simNow + STAMPEDE_WARN_MS,
              durationMs: STAMPEDE_WARN_MS + (animal === 'rhino' ? 2500 : 4400),
            };
            pushAudio.playStampedeWarn();
          }
          if (ref.stampedeEvent && simNow > ref.stampedeEvent.warningStart + ref.stampedeEvent.durationMs) {
            ref.stampedeEvent = null;
            ref.nextStampedeMs = 9000 + Math.random() * 4000;
          }
        } else {
          ref.stampedeEvent = null;
        }

        stepArena(ref.red, dtMs, simNow, { stampedeEvent: ref.stampedeEvent, question: card });
        stepArena(ref.blue, dtMs, simNow, { stampedeEvent: ref.stampedeEvent, question: card });

        if (ref.red.solved || ref.blue.solved) {
          pushAudio.playWin();
          pushAudio.speakEnglish(card.en || (card.tokens || []).join(' '));
          setDemoScore((prev) => ({
            red: prev.red + (ref.red.solved ? 1 : 0),
            blue: prev.blue + (ref.blue.solved ? 1 : 0),
          }));
          setDemoPhase('result');
        } else if (ref.timeLeftMs <= 0) {
          setDemoPhase('result');
        }
      }

      const demoHintList = demoHintsParam && card.tokens?.length
        ? card.tokens.map((w, idx) => (idx === 0 || idx === card.tokens.length - 1 ? w : null))
        : [];
      setDemoSnapshot({
        code: 'DEMO',
        control: true,
        phase: demoPhase,
        paused: demoPaused,
        biome: ref.biome,
        biomeMode: demoSettings.biomeMode,
        effectsEnabled: demoSettings.effectsEnabled,
        waitingAssistEnabled: demoSettings.waitingAssistEnabled !== false,
        distractorCount: demoSettings.distractorCount,
        playersPerTeam: demoSettings.playersPerTeam,
        durationMs: demoSettings.duration * 1000,
        timeLeftMs: ref.timeLeftMs,
        index: demoIndex % demoDeck.length,
        total: demoDeck.length,
        score: demoScore,
        prompt: { zh: card.zh, hint: card.hint || '', direction: Boolean(card.direction) },
        deck: demoDeck,
        queues: { red: ref.red.players, blue: ref.blue.players },
        activeIds: { red: ref.red.players.map((p) => p.id), blue: ref.blue.players.map((p) => p.id) },
        arenas: {
          red: { ...ref.red, blocks: [...ref.red.blocks], players: [...ref.red.players], slots: [...ref.red.slots], unlockedHints: demoHintList },
          blue: { ...ref.blue, blocks: [...ref.blue.blocks], players: [...ref.blue.players], slots: [...ref.blue.slots], unlockedHints: [] },
        },
      });
    }, 33);
    return () => window.clearInterval(timer);
  }, [appMode, demoAutoSim, demoDeck, demoHintsParam, demoIndex, demoPaused, demoPhase, demoScore, demoSettings]);

  // WebSocket room connection
  useEffect(() => {
    if (!creds?.code || !creds?.key) return undefined;
    let disposed = false;
    let retryTimer = 0;
    const connect = () => {
      const base = resolvePushBaseUrl() || window.location.origin;
      const url = new URL('/push-api/socket', base);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.search = new URLSearchParams({
        room: creds.code,
        key: creds.key,
        remote: creds.remote ? '1' : '0',
      });
      const ws = new WebSocket(url);
      wsRef.current = ws;
      ws.onopen = () => {
        if (!disposed) setWsStatus('online');
      };
      ws.onmessage = (ev) => {
        if (disposed) return;
        try {
          const data = JSON.parse(ev.data);
          setRoomState((prev) => ({
            ...data,
            deck: data.deck ?? prev?.deck,
          }));
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        if (disposed) return;
        setWsStatus('offline');
        retryTimer = window.setTimeout(connect, 1800);
      };
    };
    connect();
    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [creds]);

  const sendRoomCommand = useCallback((type, args = {}) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, ...args }));
    }
  }, []);

  // Build QR codes for live room
  useEffect(() => {
    const activeState = appMode === 'room' ? roomState : null;
    if (!activeState?.code || !activeState?.invites) return;
    const origin = window.location.origin;
    const makeUrl = (invite) => `${origin}/?view=word-push&room=${encodeURIComponent(activeState.code)}&pushJoin=${encodeURIComponent(invite)}`;
    if (activeState.invites.red) {
      QRCode.toDataURL(makeUrl(activeState.invites.red), { width: 220, margin: 1 }).then(setStudentRedQr).catch(() => {});
    }
    if (activeState.invites.blue) {
      QRCode.toDataURL(makeUrl(activeState.invites.blue), { width: 220, margin: 1 }).then(setStudentBlueQr).catch(() => {});
    }
    const proof = creds?.viewer || activeState.invites.red || activeState.invites.random || '';
    if (proof) {
      const teacherUrl = `${origin}/?view=word-push&room=${encodeURIComponent(activeState.code)}&pushTeacher=${encodeURIComponent(proof)}`;
      QRCode.toDataURL(teacherUrl, { width: 220, margin: 1 }).then(setTeacherQr).catch(() => {});
    }
  }, [appMode, roomState, creds?.viewer]);

  const handleCommand = useCallback((type, args = {}) => {
    pushAudio.unlock();
    if (appMode === 'room') {
      sendRoomCommand(type, args);
      return;
    }
    // Demo local commands
    if (type === 'start') {
      setDemoPaused(false);
      setDemoPhase('play');
    } else if (type === 'pause') {
      setDemoPaused(true);
    } else if (type === 'resume') {
      setDemoPaused(false);
    } else if (type === 'restart') {
      initDemoRound(demoIndex);
      setDemoPaused(false);
      setDemoPhase('play');
    } else if (type === 'skip' || type === 'next') {
      const nextIdx = (demoIndex + 1) % demoDeck.length;
      setDemoIndex(nextIdx);
      initDemoRound(nextIdx);
      setDemoPaused(false);
      setDemoPhase('play');
    } else if (type === 'settings') {
      setDemoSettings((prev) => {
        const next = { ...prev, ...args };
        initDemoRound(demoIndex, next);
        return next;
      });
    } else if (type === 'edit') {
      setDemoDeck((prev) => {
        let next = [...prev];
        if (args.op === 'insert' && args.card) next.splice(args.index ?? next.length, 0, args.card);
        else if (args.op === 'remove' && next.length > 1) next.splice(args.index, 1);
        else if (args.op === 'bank' && Array.isArray(args.deck) && args.deck.length) next = args.deck;
        initDemoRound(0, demoSettings, next);
        setDemoIndex(0);
        return next;
      });
    }
  }, [appMode, demoDeck.length, demoIndex, demoSettings, initDemoRound, sendRoomCommand]);

  const handleCreateLiveRoom = async () => {
    pushAudio.unlock();
    setShowPinError('');
    if (!isTeacherSessionVerified() && !teacherPin.trim()) {
      setShowPinError(L('請先登入教師帳號或輸入教師密碼', 'Sign in as teacher or enter teacher PIN'));
      return;
    }
    if (!isTeacherSessionVerified() && teacherPin.trim()) {
      const ok = await verifyTeacherPasscode(teacherPin.trim());
      if (!ok) {
        setShowPinError(L('教師密碼不正確', 'Incorrect teacher passcode'));
        return;
      }
    }
    setIsCreatingRoom(true);
    const res = await pushApi('create', {
      pin: teacherPin.trim(),
      deck: demoDeck,
      ...demoSettings,
      grouping: 'split',
      course: { book: Number(selectedBook) || 5, unit: selectedUnit },
    });
    setIsCreatingRoom(false);
    if (res.error || !res.code) {
      setShowPinError(L('無法建立連線房（請確認 Cloud DO 已部署 /push-api/* 或啟動 npm run push:preview）', 'Could not create live room (deploy /push-api/* or run npm run push:preview).'));
      return;
    }
    setCreds({ code: res.code, key: res.key, viewer: res.viewer, remote: false });
    setAppMode('room');
    setQrModalOpen(true);
  };

  const handleStudentJoin = async (e) => {
    e.preventDefault();
    pushAudio.unlock();
    const res = await pushApi('join', { code: joinRoomCode, invite: joinInvite, name: joinName.trim() });
    if (res.error || !res.key) {
      setShowPinError(L('加入失敗，房間可能已鎖定或已滿', 'Could not join room.'));
      return;
    }
    setCreds({ code: res.code, key: res.key, remote: false });
    setAppMode('player');
  };

  const handleTeacherClaim = async (e) => {
    e?.preventDefault?.();
    pushAudio.unlock();
    setShowPinError('');
    if (!isTeacherSessionVerified() && !teacherPin.trim()) {
      setShowPinError(L('請先登入教師帳號或輸入教師密碼', 'Sign in as teacher or enter teacher PIN'));
      return;
    }
    if (!isTeacherSessionVerified() && teacherPin.trim()) {
      const ok = await verifyTeacherPasscode(teacherPin.trim());
      if (!ok) {
        setShowPinError(L('教師密碼不正確', 'Incorrect teacher passcode'));
        return;
      }
    }
    const res = await pushApi('claim', {
      code: joinRoomCode,
      proof: teacherProof,
      pin: teacherPin.trim(),
    });
    if (res.error || !res.key) {
      setShowPinError(L('接手失敗，房間可能已關閉或連結失效', 'Could not take over room.'));
      return;
    }
    setCreds({ code: res.code, key: res.key, viewer: res.viewer, remote: true });
    setAppMode('room');
    setDeskOpen(true);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    pushAudio.setMuted(next);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await rootRef.current?.requestFullscreen?.();
        setIsFs(true);
      } else {
        await document.exitFullscreen?.();
        setIsFs(false);
      }
    } catch { /* ignore */ }
  };

  // Remote Teacher Phone claim screen
  if (appMode === 'teacher-claim') {
    return (
      <div className="wp-pad-shell wp-pad-active-blue items-center justify-center">
        <form onSubmit={handleTeacherClaim} className="w-full max-w-sm rounded-2xl border border-indigo-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
          <h1 className="text-xl font-black text-white">{L('接手教師控場台', 'Take Over Teacher Phone')}</h1>
          <p className="mt-1 text-xs font-bold text-slate-400">#{joinRoomCode}</p>
          {!isTeacherSessionVerified() && (
            <input
              type="password"
              value={teacherPin}
              onChange={(e) => setTeacherPin(e.target.value)}
              placeholder={L('輸入教師密碼', 'Teacher passcode')}
              className="mt-4 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-center text-base font-bold text-white"
            />
          )}
          {showPinError && <p className="mt-2 text-xs font-bold text-rose-400">{showPinError}</p>}
          <button type="submit" className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-base font-black text-white hover:bg-indigo-700">
            {L('驗證並接手控場', 'Verify & Take Control')}
          </button>
        </form>
      </div>
    );
  }

  // Student join prompt screen
  if (appMode === 'join') {
    return (
      <div className="wp-pad-shell wp-pad-active-blue items-center justify-center">
        <form onSubmit={handleStudentJoin} className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900/95 p-6 text-center shadow-2xl">
          <h1 className="text-xl font-black text-white">{L('極地草原推句大賽', 'Word Push')}</h1>
          <p className="mt-1 text-xs font-bold text-slate-400">#{joinRoomCode}</p>
          <input
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            maxLength={12}
            placeholder={L('輸入暱稱或座號', 'Nickname or seat #')}
            className="mt-4 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-center text-base font-bold text-white"
          />
          {showPinError && <p className="mt-2 text-xs font-bold text-rose-400">{showPinError}</p>}
          <button type="submit" className="mt-4 w-full rounded-xl bg-emerald-600 py-3 text-base font-black text-white hover:bg-emerald-700">
            {L('加入隊伍', 'Join Team')}
          </button>
        </form>
      </div>
    );
  }

  // Direct preview of the waiting bench drag pad (?view=word-push&waitPreview=1 or =savanna)
  if (appMode === 'demo' && waitPreviewParam) {
    const previewBiome = waitPreviewParam === 'savanna' ? 'savanna' : 'arctic';
    const previewCard = {
      zh: '現在幾點？',
      en: 'What time is it?',
      tokens: ['What', 'time', 'is', 'it?'],
      acceptedVariants: [],
      direction: false,
      hint: '',
    };
    const previewState = {
      role: 'player',
      isWaiting: true,
      waitingAssistEnabled: true,
      biome: previewBiome,
      phase: 'play',
      paused: false,
      timeLeftMs: 75000,
      score: { red: 1, blue: 0 },
      player: { id: 'demo-wait', name: '小安', team: 'red', queuePos: 4, ahead: 3, batchSize: 3 },
      waitingTask: {
        serial: 1,
        index: 0,
        biome: previewBiome,
        zh: previewCard.zh,
        direction: false,
        hint: previewCard.hint,
        tokens: ['is', 'it?', 'What', 'time'],
        answerTokens: previewCard.tokens,
        acceptedVariants: previewCard.acceptedVariants,
        slotCount: previewCard.tokens.length,
        teamSubmittedCount: waitPreviewSubmitted,
        teamOnlineWaiters: 3,
        teamRequiredCount: 2,
        unlockedCount: waitPreviewUnlocked,
        mySolved: waitPreviewSolved,
      },
    };
    return (
      <PushWaitingPad
        state={previewState}
        isZh={isZh}
        isDark={isDark}
        onSend={(type, payload) => {
          if (type === 'wait_submit' && Array.isArray(payload?.order)) {
            const matched = previewCard.tokens.filter(
              (w, idx) => normalizeToken(payload.order[idx]) === normalizeToken(w),
            ).length;
            setWaitPreviewSubmitted((c) => Math.max(c, 2));
            setWaitPreviewUnlocked(matched);
            if (matched === previewCard.tokens.length) setWaitPreviewSolved(true);
          }
        }}
        onBack={onBack}
      />
    );
  }

  // Student active/waiting controller
  if (appMode === 'player') {
    return (
      <StudentJoystickPad
        state={roomState}
        isZh={isZh}
        isDark={isDark}
        onSend={sendRoomCommand}
        onBack={() => { setCreds(null); setAppMode('join'); }}
      />
    );
  }

  const activeState = appMode === 'room' ? roomState : demoSnapshot;
  const hudCollapsed = activeState?.phase === 'play' && !activeState?.paused && !deskOpen;

  return (
    <div ref={rootRef} className={`wp-root ${embedded ? 'wp-embedded' : ''} ${!isDark ? 'wp-light' : ''}`}>
      {/* Auto-collapsing Top HUD (overlays Red arena top, slides away cleanly on play!) */}
      <div className={`wp-top-hud ${hudCollapsed ? 'wp-hud-collapsed' : ''}`}>
        <div className="flex items-center gap-2">
          {!embedded && onBack && (
            <button type="button" onClick={onBack} className="wp-icon-btn" title={L('返回教學館', 'Back')}>
              <ArrowLeft className="size-4" />
            </button>
          )}
          <span className="text-sm font-black tracking-wide sm:text-base">
            {L('極地草原推句大賽', 'Word Push')}
          </span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">
            {activeState?.biome === 'savanna' ? L('非洲大草原', 'Savanna') : L('北極冰原', 'Arctic')}
            {activeState?.effectsEnabled === false ? L(' · 純淨', ' · Pure') : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {appMode === 'demo' && (
            <>
              <button
                type="button"
                onClick={() => handleCommand('settings', { biomeMode: demoSettings.biomeMode === 'arctic' ? 'savanna' : 'arctic' })}
                className="wp-icon-btn gap-1 px-3"
              >
                <Sparkles className="size-3.5" />
                {demoSettings.biomeMode === 'arctic' ? L('切草原', 'Savanna') : L('切冰原', 'Arctic')}
              </button>
              <button
                type="button"
                onClick={() => setDemoAutoSim((v) => !v)}
                className={`wp-icon-btn gap-1 px-3 ${demoAutoSim ? 'border-cyan-400/60 bg-cyan-600/80' : ''}`}
              >
                {demoAutoSim ? L('模擬AI開', 'AI Sim ON') : L('模擬AI關', 'AI Sim OFF')}
              </button>
              <button
                type="button"
                onClick={handleCreateLiveRoom}
                disabled={isCreatingRoom}
                className="wp-icon-btn gap-1 border-emerald-400/50 bg-emerald-600/85 px-3 hover:bg-emerald-600"
              >
                <QrCode className="size-3.5" />
                {isCreatingRoom ? '...' : L('開連線房', 'Live Room')}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => handleCommand(activeState?.phase === 'play' ? (activeState?.paused ? 'resume' : 'pause') : 'start')}
            className="wp-icon-btn gap-1 border-amber-300/60 bg-amber-500 px-3 text-slate-950 hover:bg-amber-400"
          >
            {activeState?.phase === 'play' && !activeState?.paused ? <Pause className="size-4" /> : <Play className="size-4" />}
            {activeState?.phase === 'play' && !activeState?.paused ? L('暫停', 'Pause') : L('開始', 'Start')}
          </button>
          <button type="button" onClick={() => handleCommand('restart')} className="wp-icon-btn" title={L('重開本題', 'Replay')}>
            <RotateCcw className="size-4" />
          </button>
          <button type="button" onClick={() => handleCommand('skip')} className="wp-icon-btn" title={L('下一題', 'Next')}>
            <SkipForward className="size-4" />
          </button>
        </div>
      </div>

      {/* Tiny corner floating pills always visible during play */}
      <div className="wp-corner-left" style={{ opacity: hudCollapsed ? 1 : 0, pointerEvents: hudCollapsed ? 'auto' : 'none', transition: 'opacity 0.25s' }}>
        <div className="wp-mini-pill">
          <span className="text-rose-400">{L('紅', 'R')} {activeState?.score?.red ?? 0}</span>
          <span className="opacity-50">:</span>
          <span className="text-sky-400">{activeState?.score?.blue ?? 0} {L('藍', 'B')}</span>
        </div>
        <div className="wp-mini-pill tabular-nums">
          {Math.ceil((activeState?.timeLeftMs ?? 0) / 1000)}s
        </div>
        <button type="button" onClick={() => handleCommand('pause')} className="wp-icon-btn" title={L('暫停／展開工具列', 'Pause / Show HUD')}>
          <Pause className="size-3.5" />
        </button>
      </div>

      <div className="wp-corner-right">
        <button type="button" onClick={() => setQrModalOpen(true)} className="wp-icon-btn" title={L('顯示 QR 加入／重連', 'Show QR Code')}>
          <QrCode className="size-4" />
        </button>
        <button type="button" onClick={() => setDeskOpen(true)} className="wp-icon-btn" title={L('教師設定與教師機', 'Teacher Settings')}>
          <Settings className="size-4" />
        </button>
        <button type="button" onClick={toggleMute} className="wp-icon-btn" title={muted ? L('開啟聲音', 'Unmute') : L('靜音', 'Mute')}>
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
        <button type="button" onClick={toggleFullscreen} className="wp-icon-btn" title={L('全螢幕', 'Fullscreen')}>
          {isFs ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
        </button>
      </div>

      {/* Main 16:9 Stage */}
      <div className="wp-stage-shell">
        <PushCanvas state={activeState} isZh={isZh} />

        {/* Result overlay */}
        {activeState?.phase === 'result' && (
          <div className="wp-backdrop">
            <div className="wp-modal max-w-md p-6 text-center">
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {activeState?.arenas?.red?.solved
                  ? L('紅隊搶先答對！', 'Red Team Wins!')
                  : activeState?.arenas?.blue?.solved
                    ? L('藍隊搶先答對！', 'Blue Team Wins!')
                    : L('時間到！', 'Time Up!')}
              </p>
              <p className="mt-2 text-lg font-extrabold">{activeState?.prompt?.zh}</p>
              <p className="mt-1 text-base font-black text-indigo-600 dark:text-indigo-300">
                {(demoDeck[demoIndex % demoDeck.length]?.en) || ''}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleCommand('restart')}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold dark:border-slate-600"
                >
                  {L('再玩一次', 'Replay')}
                </button>
                <button
                  type="button"
                  onClick={() => handleCommand('next')}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-black text-white hover:bg-emerald-700"
                >
                  {L('下一題', 'Next Round')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Demo hint pill */}
        {appMode === 'demo' && activeState?.phase === 'play' && !activeState?.paused && (
          <div className="wp-demo-hint">
            <span>{L('試玩操作：方向鍵 / WASD 移動紅隊 1 號 · Space 頂出已吸附字磚', 'Demo: Arrows / WASD move Red P1 · Space pops snapped block')}</span>
          </div>
        )}

        {showPinError && appMode === 'demo' && (
          <div className="fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-lg">
            {showPinError}
            <button type="button" onClick={() => setShowPinError('')} className="ml-2 underline">OK</button>
          </div>
        )}
      </div>

      {/* Center QR Rejoin / Live Room Modal */}
      {qrModalOpen && (
        <div className="wp-backdrop" role="dialog" aria-modal="true">
          <div className="wp-modal max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h2 className="text-base font-black">{L('掃碼加入／斷線重連 QR', 'Join / Reconnect QR')}</h2>
              <button type="button" onClick={() => setQrModalOpen(false)} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="size-5" />
              </button>
            </div>
            {appMode === 'room' && roomState?.code ? (
              <div className="mt-4 grid grid-cols-2 gap-4 text-center">
                <div className="rounded-xl border-2 border-rose-300 bg-rose-50 p-3 dark:border-rose-800 dark:bg-rose-950/30">
                  <p className="mb-2 text-sm font-black text-rose-600">{L('紅隊入口', 'Red Team')}</p>
                  {studentRedQr && <img src={studentRedQr} alt="Red QR" className="mx-auto size-40 rounded-lg bg-white p-1" />}
                </div>
                <div className="rounded-xl border-2 border-sky-300 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/30">
                  <p className="mb-2 text-sm font-black text-sky-600">{L('藍隊入口', 'Blue Team')}</p>
                  {studentBlueQr && <img src={studentBlueQr} alt="Blue QR" className="mx-auto size-40 rounded-lg bg-white p-1" />}
                </div>
                <p className="col-span-2 text-xs text-slate-500">
                  {L(`房號 #${roomState.code} · 連線狀態：${wsStatus}`, `Room #${roomState.code} · Status: ${wsStatus}`)}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-center text-sm">
                <p className="text-slate-600 dark:text-slate-300">
                  {L('目前為本機單機預覽模式。輸入教師密碼（或先於首頁登入教師帳號）即可開啟多人 QR 連線房！', 'Currently in local instant demo. Verify as a teacher to open a live QR room.')}
                </p>
                {!isTeacherSessionVerified() && (
                  <input
                    type="password"
                    value={teacherPin}
                    onChange={(e) => setTeacherPin(e.target.value)}
                    placeholder={L('教師密碼', 'Teacher passcode')}
                    className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2 text-center dark:border-slate-600 dark:bg-slate-900"
                  />
                )}
                {showPinError && <p className="text-xs font-bold text-rose-500">{showPinError}</p>}
                <div>
                  <button
                    type="button"
                    onClick={handleCreateLiveRoom}
                    disabled={isCreatingRoom}
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-black text-white hover:bg-emerald-700"
                  >
                    {isCreatingRoom ? L('建立中...', 'Creating...') : L('建立連線房間', 'Create Live Room')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Teacher Settings & Teacher Phone Desk */}
      <PushTeacherDesk
        open={deskOpen}
        onClose={() => setDeskOpen(false)}
        isZh={isZh}
        state={activeState}
        words={words}
        sentences={sentences}
        course={{ book: Number(selectedBook) || 5, unit: selectedUnit }}
        teacherQrUrl={teacherQr}
        isRemoteTeacher={Boolean(creds?.remote)}
        onCommand={handleCommand}
        onReclaim={() => {
          if (creds?.code && creds?.viewer) {
            setShowPinError('');
            setAppMode('teacher-claim');
          }
        }}
      />
    </div>
  );
}
