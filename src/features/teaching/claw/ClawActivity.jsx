import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleDot, ExternalLink, Gamepad2, Maximize, Pause, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import QRCode from 'qrcode';
import { useI18n } from '../../../context/I18nContext';
import { useStudent } from '../../../context/StudentContext';
import { useTheme } from '../../../context/ThemeContext';
import {
  getTeacherRpcToken,
  getTeacherToken,
  isTeacherSessionVerified,
  verifyClassroomTeacherPasscode,
} from '../../../services/teacherAuthService';
import { getUnitsForBook } from '../data/curriculumUnits';
import { TeacherDesk } from './TeacherDesk';
import { ClawScene } from './ClawScene';
import { grabTarget, isDirectionalLetter, TEAMS } from './clawRules';
import { clawQuestionBank } from './clawQuestions';
import { useCabinetSound, useClawAudio } from './useClawAudio';
import './claw.css';
import './clawClassroom.css';

const TEXT = {
  soundOn: ['開啟聲音', 'Enable sound'], soundOff: ['靜音', 'Mute'],
  limits:['同時最多 2 台 · 閒置 5 分鐘自動關閉','2 machines · 5-minute idle timeout'],
  expired:['房間已到期或控制權已轉移，請重新入場','Room or session expired. Rejoin to continue.'],
  sentence:['句型填空','Fill in the blank'], word:['單字混合','Vocabulary'], repeat:['允許重複練習','Allow repeat practice'],
  claim:['我是老師','I’m the teacher'], reclaim:['接回控制','Take control'], pair:['接手教師機','Take control'], student:['我是學生','I’m a student'],
  gear:['教師設定','Teacher settings'], frenzy:['Frenzy 自由搶球','Frenzy'], extra:['加 5 秒','+5 sec'], nextName:['下一位','Next'], balls:['顆','balls'],
  title: ['雙爪夾娃娃機', 'Double Claw'], preview: ['教學預覽', 'Classroom preview'], back: ['英語教學館', 'Teaching studio'],
  select: ['設定課堂對戰', 'Set up a match'], grade: ['年級', 'Grade'], book: ['冊次', 'Book'], unit: ['單元', 'Unit'], all: ['全冊', 'All units'],
  questions: ['題數', 'Questions'], seconds: ['抓取時間（秒）', 'Claw time (seconds)'], mode: ['讀題方式', 'Reading mode'], grouping: ['分隊方式', 'Team assignment'],
  reading: ['完整讀題', 'Full reading time'], buzzer: ['可提前搶答', 'Early buzzer'], random: ['單 QR 隨機分隊', 'One QR · balanced random teams'],
  split: ['紅藍各一個 QR', 'One QR per team'], pin: ['預覽教師碼', 'Preview teacher PIN'], create: ['建立房間', 'Create room'],
  kind: ['題型', 'Question type'], sequence: ['字母序列', 'Letter sequence'], match: ['大小寫配對', 'Match letter case'], mix: ['混合', 'Mixed'],
  zhEn: ['中選英', 'Chinese to English'], enZh: ['英選中', 'English to Chinese'], available: ['可用題數', 'Questions available'],
  smallBank: ['題數不足，請調整單元或題型。', 'Select more units or a different question type.'],
  red: ['紅隊', 'Red team'], blue: ['藍隊', 'Blue team'], scan: ['掃碼加入', 'Scan to join'], lobby: ['等待學生加入', 'Waiting for players'],
  ready: ['下一組選手', 'Up next'], play: ['抓取時間', 'Claw time'], settling: ['等待放出的球落定', 'Waiting for released prizes'],
  solo: ['1P 單人試玩', '1P solo practice'], soloStart: ['開始 1P 試玩', 'Start 1P practice'],
  teamsReady: ['雙方已就緒', 'Both teams ready'],
  round: ['題', 'Round'], waiting: ['等待上場', 'Waiting for your turn'], turn: ['本輪由你出戰', 'Your turn'],
  nextUp: ['下一題換你，準備囉！', 'You’re up next!'], firstUp: ['準備上場', 'Get ready'],
  readNow: ['輪到你了，請看大螢幕', 'Your turn · Read the screen'],
  bonusBall: ['無字球', 'Blank ball'], aim: ['瞄準', 'Target'], carrying: ['已抓到', 'Holding'],
  position: ['隊內順位', 'Queue position'], ahead: ['前面還有', 'Players ahead'], paused: ['已暫停', 'Paused'],
  grab: ['抓', 'Grab'], drop: ['放', 'Drop'], buzz: ['搶答', 'Buzz'], stick: ['搖桿', 'Joystick'],
  charge: ['集氣', 'Charge'],
  join: ['加入教室', 'Join room'], name: ['暱稱或班級座號', 'Nickname or class seat'], guest: ['帶入座號或輸入暱稱', 'Use your seat or enter a nickname'],
  screen: ['開投影', 'Open projector'], fullscreen: ['全螢幕', 'Full screen'], start: ['開始', 'Start'], add: ['讀題加 2 秒', 'Add 2 seconds'],
  pause: ['暫停', 'Pause'], resume: ['繼續', 'Resume'], restart: ['重開本題', 'Replay round'], skip: ['跳題', 'Skip round'],
  lock: ['鎖定入場', 'Lock entry'], unlock: ['開放入場', 'Open entry'], swap: ['換上場', 'Play next'], move: ['換隊', 'Switch team'],
  online: ['已連線', 'Connected'], offline: ['離線', 'Offline'], reconnect: ['連線中…', 'Connecting…'], replaced: ['控制已移到另一個分頁', 'Controller moved to another tab'],
  answer: ['正確答案', 'Correct answer'], none: ['本題無人得分', 'No points this round'], skipped: ['本題已跳過', 'Round skipped'],
  score: ['累積比分', 'Match score'], both: ['兩隊各得 1 分', 'Both teams earn a point'], wins: ['獲勝', 'wins'], point: ['得 1 分', 'earns a point'],
  tie: ['紅藍並列', 'Draw'], finish: ['結束活動', 'End match'], finished: ['最終比分', 'Final score'], next: ['收起比分', 'Close scores'], final: ['看總比分', 'View final score'],
  webgl: ['投影裝置需要啟用 WebGL。', 'Enable WebGL on the projector device.'],
  generic: ['無法連線到教學預覽。', 'The classroom preview server is unavailable.'],
  errorPin: ['教師密碼不符或尚未通過教師驗證。', 'Incorrect teacher passcode or session not verified.'], errorJoin: ['房間已鎖定、已滿或入口已失效。', 'The room is locked, full, or the invitation has expired.'],
  full:['目前已有 2 台使用中，請等其中一台結束或閒置 5 分鐘。','Both machines are busy. Try again when a room closes or idles for 5 minutes.'],
  errorRate: ['請稍候再試。', 'Wait a moment and try again.'], reset: ['返回房間設定', 'Back to setup'],
};

function getSaved(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function save(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch { /* A restricted browser can still keep the session in memory. */ }
}

const DEFAULT_CLAW_WORKER_URL = 'https://wutai-claw-do.u8640012026.workers.dev';

function resolveClawBaseUrl() {
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    try {
      const override = new URLSearchParams(window.location.search).get('clawServer');
      if (override) return override.replace(/\/+$/, '');
    } catch { /* ignore */ }
  }
  const envUrl = String(import.meta.env.VITE_CLAW_WORKER_URL || '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  // Keep local LAN preview (npm run claw:preview) on same-origin /claw-api/*.
  if (import.meta.env.MODE === 'claw-preview') return '';
  return DEFAULT_CLAW_WORKER_URL;
}

async function api(action, data) {
  try {
    const base = resolveClawBaseUrl();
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
    const response = await fetch(`${base}/claw-api/${action}`, body ? {
      method: 'POST', headers, body: JSON.stringify(body),
    } : undefined);
    const payload = await response.json();
    return response.ok ? payload : { error: payload.error || 'request' };
  } catch { return { error: 'request' }; }
}

function useRoom(credentials) {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState('reconnect');
  const socket = useRef(null);
  const last = useRef(null);
  const { code, key, remote, viewer: fallback } = credentials || {};
  useEffect(() => {
    if (!code || !key) return;
    let disposed = false;
    let timer;
    let retries = 0;
    let readOnly = false;
    function connect() {
      const base = resolveClawBaseUrl() || location.origin;
      const url = new URL('/claw-api/socket', base);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.search = new URLSearchParams({ room: code, key: readOnly ? fallback : key, remote: remote ? '1' : '0' });
      const ws = new WebSocket(url);
      socket.current = ws;
      ws.onopen = () => { if (!disposed) { retries = 0; setStatus('online'); } };
      ws.onmessage = (event) => {
        if (disposed) return;
        const current = JSON.parse(event.data);
        if (current.control && !current.deck && last.current?.code === code) {
          current.deck = last.current.deck;
          current.history = last.current.history;
        }
        current.connectionKey = key;
        last.current = current;
        setState(current);
      };
      ws.onclose = (event) => {
        if (disposed) return;
        if ((event.code === 4004 || event.code === 4001) && fallback && !readOnly && !remote) {
          readOnly = true;
          connect();
          return;
        }
        if (event.code === 4004) { setState(null); setStatus('expired'); return; }
        if (event.code === 4001) { setStatus('replaced'); return; }
        setStatus('offline');
        timer = window.setTimeout(connect, Math.min(3500, 600 + retries++ * 550));
      };
    }
    connect();
    return () => { disposed = true; clearTimeout(timer); socket.current?.close(); };
  }, [code, key, remote, fallback]);
  function send(type, args = {}) {
    if (socket.current?.readyState === WebSocket.OPEN && last.current) {
      const current=last.current;
      if (!current.control && (!current.turn || (type==='move' ? !current.canMove : !current.canAct || type!==current.action))) return;
      socket.current.send(JSON.stringify({ type, serial: current.serial, ...args }));
    }
  }
  return { state: state && state.code === code && state.connectionKey === key ? state : null, status, send };
}

function CoreButton({ children, icon: Icon, className = '', ...props }) {
  return <button type="button" className={`claw-button ${className}`} {...props}>{Icon && <Icon size={16} aria-hidden="true" />}{children}</button>;
}

function TextWithDirection({ text, active }) {
  if (!active) return text;
  return text.split(/\b/).map((part, index) => isDirectionalLetter(part)
    ? <u className="claw-direction" key={index}>{part}</u> : part);
}

function QrCard({ title, url, team, t }) {
  const [data, setData] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, { margin: 2, width: 336, errorCorrectionLevel: 'M' }).then((image) => {
      if (active) setData(image);
    }).catch(() => {});
    return () => { active = false; };
  }, [url]);
  return <a className={`claw-qr ${team}`} href={url} target="_blank" rel="noreferrer">
    <strong>{title}</strong>{data && <img src={data} alt={t('scan')} width="148" height="148" />}
    <span>{t('scan')} <ExternalLink size={13} /></span>
  </a>;
}

function ScoreCard({ state, t, send, teacher }) {
  const final = state.phase === 'finished';
  const winners = final ? state.score.red === state.score.blue ? [] : [state.score.red > state.score.blue ? 'red' : 'blue'] : state.result?.winners || [];
  const total = Math.max(1, state.score.red + state.score.blue);
  const headline = final ? winners.length ? `${t(winners[0])} ${t('wins')}` : t('tie')
    : state.result?.skipped ? t('skipped') : winners.length ?
      winners.map(team=>t(team)).join(' + ')+'  +'+state.result.points : t(state.frenzy?'tie':'none');
  return <div className="claw-scorecard">
    <span className="claw-eyebrow">{t(final ? 'finished' : 'score')}</span>
    <h2>{headline}</h2>
    {!final && !state.result?.skipped && !state.frenzy && <p>{t('answer')} <strong>{state.result?.answer}</strong></p>}
    {!final && state.frenzy && <p>Frenzy · {state.tally.red} – {state.tally.blue}</p>}
    <div className="claw-score-total">
      {TEAMS.map((team) => <div key={team} className={team} aria-label={`${t(team)} ${state.score[team]}`}><b>{state.score[team]}</b><span>{t(team)}</span></div>)}
    </div>
    <div className="claw-scorebar" aria-hidden="true">
      {TEAMS.map((team) => <i key={team} className={team} style={{ width: `${state.score[team] / total * 100}%` }} />)}
    </div>
    {teacher && !final && <CoreButton className="primary" icon={ArrowRight} onClick={() => send('next')}>{t(state.index + 1 === state.total ? 'final' : 'next')}</CoreButton>}
  </div>;
}

function Stage({ state, t, english, dark, teacher = false, send, origin, children, gear, quick, connected }) {
  const [fullscreen, setFullscreen] = useState(false);
  const [qrPopupOpen, setQrPopupOpen] = useState(false);
  const stage = useRef(null);
  const sound = useCabinetSound(state, connected);
  const countdown = Math.ceil((state?.remaining ?? 0) / 1000);
  const scene = state?.scene ? { ...state.scene, paused: state.paused, chosen: state.chosen, cheer: state.cheer } : null;
  const inviteEntries = Object.entries(state?.invites ?? state?.projectorInvites ?? {});
  const lobby = state?.phase === 'lobby';
  const phase = state?.phase;
  const showQr = inviteEntries.length > 0 && phase === 'lobby';
  const canLateJoin = inviteEntries.length > 0 && !state?.locked && phase !== 'finished' && !showQr;
  const prevTierRef = useRef({ serial: -1, red: 0, blue: 0 });
  useEffect(() => {
    if (!state || !sound.enabled) return;
    if (prevTierRef.current.serial !== state.serial) {
      prevTierRef.current = { serial: state.serial, red: 0, blue: 0 };
    }
    if (phase === 'play' && state.cheer) {
      for (const team of TEAMS) {
        const nextTier = state.cheer[team]?.tier ?? 0;
        const prevTier = prevTierRef.current[team] ?? 0;
        if (nextTier > prevTier) {
          prevTierRef.current[team] = nextTier;
          sound.tap?.(nextTier >= 2 ? 'tier2' : 'tier1');
        }
      }
    }
  }, [state, phase, sound]);
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (stage.current.requestFullscreen) await stage.current.requestFullscreen();
      else setFullscreen((current) => !current);
    } catch { setFullscreen((current) => !current); }
  }
  return <section ref={stage} className={`claw-stage ${state?'cr-display':''} ${fullscreen ? 'claw-stage-expanded' : ''}`} aria-label={t('title')}>
    <div className="cr-glass" data-frenzy-finale={Boolean(state?.frenzy && phase === 'play' && countdown <= 10 && !state.paused)}>
    <ClawScene snapshot={scene} dark={dark} unavailable={t('webgl')} />
    {state && ['reading', 'play', 'settling', 'result'].includes(phase) && TEAMS.map((team) => {
      const ratio = phase === 'reading' ? 0 : Math.min(1, state.cheer?.[team]?.ratio ?? 0);
      const tier = phase === 'reading' ? 0 : (state.cheer?.[team]?.tier ?? 0);
      return (
        <div
          key={`thermo-${team}`}
          className={`cr-thermo ${team}`}
          data-tier={tier}
          aria-hidden="true"
        >
          <div className="cr-thermo-mask" style={{ height: `${Math.round((1 - ratio) * 100)}%` }} />
          <div className="cr-thermo-notch" style={{ bottom: '76%' }} />
        </div>
      );
    })}
    {(showQr || (qrPopupOpen && canLateJoin)) && (
      <div className={`claw-qr-row ${showQr && inviteEntries.length === 1 ? 'single' : ''} ${qrPopupOpen && canLateJoin ? 'cr-qr-sides' : ''}`}>
        {(qrPopupOpen && canLateJoin && inviteEntries.length === 1
          ? [inviteEntries[0], inviteEntries[0]]
          : inviteEntries
        ).map(([team, token], idx) => (
          <div key={`${token}-${idx}`} className={qrPopupOpen && canLateJoin ? 'cr-qr-side-item' : undefined} onClick={qrPopupOpen && canLateJoin ? () => setQrPopupOpen(false) : undefined}>
            <QrCard
              title={team === 'random' ? t('join') : t(team)}
              t={t}
              team={team}
              url={`${origin}/?${new URLSearchParams({ view: 'claw', room: state.code, clawJoin: token })}`}
            />
          </div>
        ))}
        {qrPopupOpen && canLateJoin && (
          <button type="button" className="cr-qr-close" onClick={() => setQrPopupOpen(false)}>
            {english ? 'Close QR' : '收起 QR'}
          </button>
        )}
      </div>
    )}
    {state?.frenzy && phase==='reading' && (
      <div className="claw-prompt cr-frenzy-intro">
        <h2>{t('frenzy')}</h2>
        {state.cheerOpen ? (
          <>
            <p className="cr-frenzy-tap-hint">
              {english ? 'TAP CHARGE! Boost Speed → Magnet Claw!' : '👆 狂按「集氣」！加速金臂 → 磁力金爪！'}
            </p>
            <strong className="claw-clock heartbeat">{Math.min(3, countdown)}</strong>
          </>
        ) : (
          <p className="cr-frenzy-tap-hint">
            {english ? 'Get Ready — Bonus Speed Round!' : '驚喜狂歡回合 · 準備集氣！'}
          </p>
        )}
      </div>
    )}
    {state?.question && <div className="claw-prompt">
      <h2><TextWithDirection active={state.question.direction} text={english ? state.question.en : state.question.zh} /></h2>
      {teacher ? <button type="button" className="claw-clock heartbeat" aria-label={t('add')} title={t('add')} onClick={() => send('add')}>{countdown}</button>
        : <strong className="claw-clock heartbeat">{countdown}</strong>}
    </div>}
    {phase === 'play' && <div className="claw-clock claw-play-clock" aria-label={t('play')}>{countdown}</div>}
    {phase === 'play' && TEAMS.map(team => {
      if (!state.chosen[team]) return null;
      const c = scene.claws[team];
      const id = c.ball ?? (c.state === 'descending' ? c.target : grabTarget(c, scene.balls)?.ball.id);
      const ball = scene.balls.find(entry => entry.id === id);
      return ball && !state.frenzy && <div key={team} className={'claw-focus ' + team}>
        <small>{t(team)} · {t(c.ball == null ? 'aim' : 'carrying')}</small>
        <strong><TextWithDirection text={ball.label || t('bonusBall')} active={ball.direction} /></strong>
      </div>;
    })}
    {phase === 'settling' && <div className="claw-state-message">{t('settling')}</div>}
    {state?.paused && <div className="claw-state-message"><Pause size={19} /> {t('paused')}</div>}
    {(phase === 'result' || phase === 'finished') && <ScoreCard state={state} t={t} teacher={false} send={send} />}
    {state && <CoreButton className="claw-fullscreen" icon={Maximize} aria-label={t('fullscreen')} title={t('fullscreen')} onClick={expand} />}
    {state && <CoreButton className="claw-audio-toggle" icon={sound.enabled ? Volume2 : VolumeX}
      aria-label={t(sound.enabled ? 'soundOff' : 'soundOn')} title={t(sound.enabled ? 'soundOff' : 'soundOn')}
      onClick={sound.toggle}>{!sound.enabled && t('soundOn')}</CoreButton>}
    {teacher && <CoreButton className="cr-gear" icon={Settings} aria-label={t('gear')} onClick={gear} />}
    </div>
    {state&&<div className="cr-strip">
      {TEAMS.map(team=><div key={team} className={'cr-team '+team}>
        <b>{lobby?state.count[team]:state.score[team]}</b>
        <div><strong>{t(team)} · {lobby?state.starters[team]||'—':state.chosen[team]||'—'}</strong>
        <small>{state.frenzy&&['play','settling','result'].includes(phase)?'Frenzy · '+state.tally[team]+' '+t('balls')
          :t('nextName')+' '+(state.nextNames[team]||'—')}</small></div>
      </div>)}
      <div className="cr-center">
        <small>{state.frenzy?'Frenzy · ':''}{t('round')} {state.index+1} / {state.total}{state.points>1?' ×'+state.points:''}{state.autoSeconds?' · '+state.autoSeconds+'s':''}</small>
        <div className="cr-center-actions">
          {teacher?quick:<strong>{t(state.paused?'paused':({lobby:'scan',reading:'ready',ready:'ready',play:'play',result:'score',settling:'settling',finished:'finished'})[phase])}</strong>}
          {canLateJoin && (
            <button
              type="button"
              className="cr-mini-qr-btn"
              onClick={() => setQrPopupOpen((v) => !v)}
              title={english ? 'Show late-join QR (joins end of queue)' : '顯示臨時加入 QR（直接排隊尾）'}
            >
              {english ? 'QR Join' : '臨時 QR'}
            </button>
          )}
        </div>
      </div>
    </div>}
    {children}
  </section>;
}

function Joystick({ enabled, send, t, fx }) {
  const pad = useRef(null);
  const pointer = useRef(null);
  const axis = useRef({ x: 0, z: 0 });
  const latest = useRef(send);
  const [offset, setOffset] = useState({ x: 0, z: 0 });
  const [dragging, setDragging] = useState(false);
  useEffect(() => { latest.current = send; }, [send]);
  const neutral = useCallback(() => {
    pointer.current = null;
    axis.current = { x: 0, z: 0 };
    setDragging(false);
    setOffset(axis.current);
    if(enabled) latest.current('move', axis.current);
  }, [enabled]);
  useEffect(() => {
    if (!enabled) { neutral(); return; }
    const id = window.setInterval(() => { if (pointer.current !== null) latest.current('move', axis.current); }, 64);
    window.addEventListener('blur', neutral);
    window.addEventListener('pagehide', neutral);
    document.addEventListener('visibilitychange', neutral);
    return () => {
      clearInterval(id);
      window.removeEventListener('blur', neutral);
      window.removeEventListener('pagehide', neutral);
      document.removeEventListener('visibilitychange', neutral);
    };
  }, [enabled, neutral]);
  function point(event) {
    const { x, y, width, height } = pad.current.getBoundingClientRect();
    const rawX = (event.clientX - x - width / 2) / (width * 0.30);
    const rawZ = (event.clientY - y - height / 2) / (height * 0.30);
    const rawMag = Math.hypot(rawX, rawZ);
    const clampScale = Math.max(1, rawMag);
    // Visual knob follows the student's finger 1:1 inside the ring
    setOffset({ x: rawX / clampScale, z: rawZ / clampScale });

    // Control signal keeps 12% deadzone + quadratic curve for precise claw aiming
    const mag = Math.min(1, rawMag);
    const deadzone = 0.12;
    if (mag < deadzone) {
      axis.current = { x: 0, z: 0 };
    } else {
      const normalized = (mag - deadzone) / (1 - deadzone);
      const curved = normalized * normalized;
      const scale = curved / Math.max(rawMag, 0.0001);
      axis.current = { x: rawX * scale, z: rawZ * scale };
    }
  }
  function begin(event) {
    if (!enabled || pointer.current !== null) return;
    pointer.current = event.pointerId;
    pad.current.setPointerCapture(event.pointerId);
    setDragging(true);
    try { navigator.vibrate?.(12); } catch { /* unsupported */ }
    fx('stick');
    point(event);
    latest.current('move', axis.current);
  }
  return <div ref={pad} className={`claw-stick ${enabled ? 'active' : ''}`} data-dragging={dragging ? 'true' : 'false'} aria-label={t('stick')}
    onPointerDown={begin} onPointerMove={(event) => { if (event.pointerId === pointer.current) point(event); }}
    onPointerUp={(event) => { if (event.pointerId === pointer.current) { fx('release'); neutral(); } }}
    onPointerCancel={(event) => { if (event.pointerId === pointer.current) neutral(); }}
    onLostPointerCapture={(event) => { if (event.pointerId === pointer.current) neutral(); }}>
    <b className="claw-axis north">▲</b><b className="claw-axis east">▶</b>
    <b className="claw-axis south">▼</b><b className="claw-axis west">◀</b>
    <span className="claw-stick-head" style={{ transform: `translate(${offset.x * 65}%, ${offset.z * 65}%)` }} />
  </div>;
}

function Controller({ state, t, english, send, status }) {
  const [sent, setSent] = useState('');
  const [cheerCount, setCheerCount] = useState(0);
  const cheerSentRef = useRef(-1);
  const cheerCountRef = useRef(0);
  const prevPhaseRef = useRef(state.phase);
  const sound = useClawAudio(true);
  const active = status === 'online' && state.canMove;
  const isTurn = Boolean(state.turn && state.phase !== 'finished');
  const isNext = Boolean(!isTurn && state.nextUp && state.phase !== 'finished');
  const isCheering = Boolean(!state.turn && state.phase === 'reading' && state.cheerOpen !== false && !state.paused);
  const readingSeconds = Math.max(3, Number(state.readingSeconds) || (state.frenzy ? 3 : 7));
  const maxCheer = Math.round(readingSeconds * 5);
  const cheerRatio = Math.min(1, cheerCount / maxCheer);
  const cheerTier = cheerRatio >= 1 ? 2 : cheerRatio >= 3.8 / 5 ? 1 : 0;
  const aheadCount = Math.max(0, (state.position ?? 1) - 1);

  // Reset local thermometer on every new round
  useEffect(() => {
    setCheerCount(0);
    cheerCountRef.current = 0;
    cheerSentRef.current = -1;
  }, [state.serial]);

  // Send 1 single jittered summary packet right when reading ends (0 packets while tapping!)
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if (
      prevPhase === 'reading' &&
      state.phase === 'play' &&
      !state.turn &&
      cheerSentRef.current !== state.serial
    ) {
      cheerSentRef.current = state.serial;
      const finalCount = cheerCountRef.current;
      const serialToSend = state.serial;
      const delay = Math.floor(Math.random() * 250);
      const timer = window.setTimeout(() => {
        send('cheer', { count: finalCount, serial: serialToSend });
      }, delay);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [state.phase, state.turn, state.serial, send]);

  const message = status !== 'online' ? status : state.paused ? 'paused'
    : state.phase === 'finished' ? 'finished' : state.turn ? (state.phase === 'reading' ? 'readNow' : 'turn')
      : isCheering ? 'waiting'
        : state.nextUp ? (state.phase === 'lobby' && state.position === 1 ? 'firstUp' : 'nextUp') : 'waiting';
  const waitCopy = isTurn
    ? (english ? 'Your turn right now!' : '現在就是你的回合！')
    : isCheering
      ? (english ? 'Tap Charge to power up your team!' : '連點集氣幫隊友充能！')
      : isNext
        ? (english ? 'Get ready — you are next!' : '下一位就輪到你，準備囉！')
        : state.phase === 'finished'
          ? (english ? 'Game over — great job!' : '本場結束，辛苦啦！')
          : aheadCount > 0
            ? (english ? `${aheadCount} more before your turn` : `再 ${aheadCount} 位就輪到你`)
            : (english ? 'Waiting for the round to start' : '等待開始中');
  const ticket = `${state.serial}:${state.action}`;
  useEffect(() => {
    if (!sent) return;
    const timeout = window.setTimeout(() => setSent(''), 280);
    return () => clearTimeout(timeout);
  }, [sent]);
  function act() {
    if (isCheering) {
      if (status !== 'online') return;
      const next = Math.min(maxCheer, cheerCountRef.current + 1);
      const prevRatio = cheerCountRef.current / maxCheer;
      const nextRatio = next / maxCheer;
      cheerCountRef.current = next;
      setCheerCount(next);
      try { navigator.vibrate?.(8); } catch { /* unsupported */ }
      if (prevRatio < 1 && nextRatio >= 1) {
        sound.tap('tier2');
      } else if (prevRatio < 3.8 / 5 && nextRatio >= 3.8 / 5) {
        sound.tap('tier1');
      } else {
        sound.tap('charge', nextRatio);
      }
      return;
    }
    if (!state.canAct || status !== 'online') return;
    sound.tap('button');
    setSent(ticket);
    send(state.action);
  }
  return <section
    className={`claw-controller ${state.team}`}
    data-active={isTurn ? 'true' : 'false'}
    data-next={isNext ? 'true' : 'false'}
  >
    <div className="claw-controller-header">
      <div className="claw-player-badges">
        <span className="claw-team-pill"><CircleDot size={15} /> {t(state.team)}</span>
        <strong className="claw-player-name">{state.name}</strong>
      </div>
      <div className="claw-live-status"><i data-online={status === 'online'} className="claw-dot" />{t(status)}
        <CoreButton className="claw-pad-audio" icon={sound.enabled ? Volume2 : VolumeX}
          aria-label={t(sound.enabled ? 'soundOff' : 'soundOn')} onClick={sound.toggle} />
      </div>
    </div>
    <div className="claw-controller-identity">
      <h1 aria-live="polite" className={isTurn || isNext ? 'claw-turn' : ''}>
        {state.frenzy && state.turn && state.phase === 'reading'
          ? (state.cheerOpen ? `${t('frenzy')} · ${Math.min(3, Math.ceil(state.remaining / 1000))}` : t('frenzy'))
          : t(message)}
      </h1>
      <p className="claw-wait-copy" aria-live="polite">{waitCopy}</p>
      <div><span>{t('position')} <b>{state.position}</b></span><span>{t('ahead')} <b>{aheadCount}</b></span></div>
      {(isCheering || cheerCount > 0) && state.phase !== 'finished' && (
        <div className="claw-pad-thermo" data-tier={cheerTier} aria-hidden="true">
          <div className="claw-pad-thermo-mask" style={{ width: `${Math.round((1 - cheerRatio) * 100)}%` }} />
          <div className="claw-pad-thermo-notch" style={{ left: '76%' }} />
        </div>
      )}
    </div>
    <div className="claw-controls">
      <Joystick enabled={active} send={send} t={t} fx={sound.tap} />
      <button
        type="button"
        className={`claw-main-action ${isCheering ? 'is-cheering' : ''}`}
        data-tier={isCheering ? cheerTier : 0}
        disabled={isCheering ? status !== 'online' : (!state.canAct || status !== 'online' || sent === ticket)}
        onClick={act}
      >
        <Gamepad2 size={31} aria-hidden="true" />{isCheering ? t('charge') : t(state.action)}
      </button>
    </div>
    <div className="claw-controller-footer">
      <span>{t('round')} {state.index + 1} / {state.total}</span>
      {state.phase === 'play' && <strong>{Math.ceil(state.remaining / 1000)} s</strong>}
      <span>{t('red')} {state.score.red} · {t('blue')} {state.score.blue}</span>
    </div>
  </section>;
}

function Setup({ t, source, selectedBook, selectedUnit, sentences, onCreate, error, pending }) {
  const initialBook = Number(selectedBook) || 1;
  const [grade, setGrade] = useState(initialBook > 0 && initialBook <= 8 ? 3 + Math.floor((initialBook - 1) / 2) : 3);
  const [semester, setSemester] = useState(initialBook % 2 === 0 ? 2 : 1);
  const [unit, setUnit] = useState(selectedUnit || 'all');
  const [kind, setKind] = useState('mix');
  const [count, setCount] = useState('10');
  const [repeat,setRepeat] = useState(false);
  const [duration, setDuration] = useState('30');
  const isCloudMode = Boolean(resolveClawBaseUrl());
  const teacherVerified = isTeacherSessionVerified();
  const [pin, setPin] = useState('');
  const [grouping, setGrouping] = useState('random');
  const [buzz, setBuzz] = useState(false);
  const book = (grade - 3) * 2 + semester;
  const allUnits = grade >= 3 ? getUnitsForBook(book) : [];
  const selected = unit === 'all' || allUnits.some((lesson) => lesson.unit === unit) ? unit : 'all';
  const options = grade === 1 ? [['sequence', 'sequence']] : grade === 2 ? [['mix', 'mix'], ['sequence', 'sequence'], ['match', 'match']]
    : [['mix', 'mix'], ['zh-en', 'zhEn'], ['en-zh', 'enZh'], ['sentence','sentence'], ['word','word']];
  const activeKind = options.some(([value]) => value === kind) ? kind : options[0][0];
  const lesson = Number(selectedBook) === book && String(selectedUnit) === String(selected) && sentences?.length ? sentences : undefined;
  const bank = useMemo(()=>clawQuestionBank({ grade, book, unit:selected, kind:activeKind, words:source, sentences:lesson }),
    [grade,book,selected,activeKind,source,lesson]);
  const available = repeat && bank.length ? 60 : Math.min(bank.length,60);
  const valid = Number.isInteger(Number(count)) && +count >= 1 && +count <= available;
  async function submit(event) {
    event.preventDefault();
    if (!valid || pending) return;
    if (isCloudMode && !isTeacherSessionVerified()) {
      if (!pin.trim()) {
        onCreate({ __authFailed: true });
        return;
      }
      const auth = await verifyClassroomTeacherPasscode(pin.trim());
      if (!auth?.success) {
        onCreate({ __authFailed: true });
        return;
      }
    }
    const totalQuestions = +count;
    const deck = Array.from({ length: totalQuestions }, (_, i) => ({ ...bank[i % bank.length], grade }));
    // Auto-inject 1 random Frenzy round per 10 questions (never on round #1 so students warm up first)
    const frenzyCount = Math.floor(totalQuestions / 10);
    const pool = Array.from({ length: Math.max(0, totalQuestions - 1) }, (_, i) => i + 1);
    for (let f = 0; f < frenzyCount && pool.length > 0; f++) {
      const pick = Math.floor(Math.random() * pool.length);
      deck[pool.splice(pick, 1)[0]].frenzy = true;
    }
    onCreate({ pin, grouping, buzz, course:{book:grade<3?-grade:book,unit:selected}, duration: Number(duration), deck });
  }
  return <form className="claw-setup" onSubmit={submit}>
    <h1>{t('select')}</h1>
    <small className="cr-note">{t('limits')}</small>
    <div className="claw-fields">
      <label>{t('grade')}<select value={grade} onChange={(event) => { setGrade(Number(event.target.value)); setUnit('all'); setKind('mix'); }}>
        {[1, 2, 3, 4, 5, 6].map((value) => <option key={value} value={value}>{value}</option>)}
      </select></label>
      {grade >= 3 && <label>{t('book')}<select value={semester} onChange={(event) => { setSemester(Number(event.target.value)); setUnit('all'); }}>
        {[1, 2].map((value) => <option key={value} value={value}>{(grade - 3) * 2 + value}</option>)}
      </select></label>}
      {grade >= 3 && <label>{t('unit')}<select value={selected} onChange={(event) => setUnit(event.target.value)}>
        <option value="all">{t('all')}</option>{allUnits.map((lesson) => <option key={lesson.id} value={lesson.unit}>{lesson.unit}</option>)}
      </select></label>}
      <label>{t('kind')}<select value={activeKind} onChange={(event) => setKind(event.target.value)}>
        {options.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
      </select></label>
      <label>{t('questions')}<input type="number" min="1" max={Math.max(1,available)} value={count} onChange={(event) => setCount(event.target.value)} required /></label>
      <label>{t('seconds')}<input inputMode="numeric" type="number" min="10" max="90" value={duration} onChange={(event) => setDuration(event.target.value)} required /></label>
      <label>{t('mode')}<select value={String(buzz)} onChange={(event) => setBuzz(event.target.value === 'true')}><option value="false">{t('reading')}</option><option value="true">{t('buzzer')}</option></select></label>
      <label>{t('grouping')}<select value={grouping} onChange={(event) => setGrouping(event.target.value)}><option value="random">{t('random')}</option><option value="split">{t('split')}</option></select></label>
      {isCloudMode && teacherVerified ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center">
          {t('title') === 'Double Claw' ? '✓ Teacher verified — ready to host' : '✓ 已驗證教師身分，可直接建立房間'}
        </div>
      ) : (
        <label>
          {isCloudMode
            ? (t('title') === 'Double Claw' ? 'Teacher passcode' : '教師密碼')
            : t('pin')}
          <input
            type="password"
            autoComplete={isCloudMode ? 'current-password' : 'off'}
            inputMode={isCloudMode ? 'text' : 'numeric'}
            placeholder="••••••••"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            required
          />
        </label>
      )}
    </div>
    <div className="claw-setup-footer"><span>{t('available')} <b>{bank.length}</b></span><CoreButton type="submit" icon={Play} className="primary" disabled={!valid || pending}>{t('create')}</CoreButton></div>
    {bank.length>0 && <label className="cr-repeat"><input type="checkbox" checked={repeat} onChange={event=>setRepeat(event.target.checked)} />{t('repeat')}</label>}
    {!valid && <p className="claw-error" role="status">{t('smallBank')}</p>}
    {error && <p className="claw-error" role="alert">{error}</p>}
  </form>;
}

function Quick({state,t,send,status,reset,open}) {
  const online = status==='online';
  const button=(title,type,disabled=false,fn,Icon=Play)=><CoreButton className="primary" icon={Icon} disabled={!online||disabled}
    onClick={fn||(()=>send(type))}>{t(title)}</CoreButton>;
  if(state.phase==='finished')return button('reset','',false,reset);
  if(state.phase==='result')return button(state.index+1===state.total?'final':'next','next',false,null,ArrowRight);
  if(['ready','lobby'].includes(state.phase))return button(state.readyTeams===1?'soloStart':'start','start',!state.readyTeams,()=>{send('start');open(false)});
  return <div className="cr-quick">
    {!state.paused&&state.phase==='reading'&&!state.frenzy&&button('add','add',false,null,null)}
    {button(state.paused?'resume':'pause','pause',false,null,state.paused?Play:Pause)}
  </div>
}

function PinForm({t,pending,submit,error,isCloudMode,english}){
  const verified = isCloudMode && isTeacherSessionVerified();
  return <form className="cr-pin" onSubmit={e=>{
    e.preventDefault();
    const raw = new FormData(e.currentTarget).get('pin');
    submit(String(raw ?? '').trim());
  }}>
    {verified ? (
      <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
        {english ? '✓ Teacher session verified — tap below to take control' : '✓ 已驗證教師身分，點下方即可直接接手'}
      </div>
    ) : (
      <label>{isCloudMode ? (english ? 'Teacher passcode (same as Teacher Hub)' : '教師密碼（與全站教師登入相同）') : t('pin')}
        <input name="pin" inputMode={isCloudMode ? 'text' : 'numeric'} autoComplete={isCloudMode ? 'current-password' : 'off'} type="password" maxLength={64} required />
      </label>
    )}
    <button type="submit" disabled={pending} className="claw-button primary">{t('pair')}</button>
    {error&&<p role="alert">{t(error)}</p>}
  </form>
}

const EMPTY = [];

export default function ClawActivity({ selectedBook, selectedUnit, words = EMPTY, sentences, embedded = false, onBack }) {
  const { lang } = useI18n();
  const { theme } = useTheme();
  const { currentStudent } = useStudent();
  const english = lang === 'en';
  const t = (key) => TEXT[key]?.[english ? 1 : 0] ?? key;
  const [params] = useState(() => new URLSearchParams(embedded ? '' : location.search));
  const code = params.get('room');
  const invite = params.get('clawJoin');
  const viewer = params.get('screen');
  const role = invite ? 'player' : viewer ? 'viewer' : 'teacher';
  const storage = role === 'player' ? `wutai-claw-player-${code}` : 'wutai-claw-teacher';
  const [credentials, setCredentials] = useState(() => viewer ? { code, key: viewer } : getSaved(storage));
  const [drawer,setDrawer]=useState(false);
  const [pairing,setPairing]=useState(false);
  const { state, status, send } = useRoom(credentials);
  const remote=credentials?.remote;
  const course=credentials?.course || {book:selectedBook,unit:selectedUnit};
  const [origin, setOrigin] = useState(() => credentials?.lanOrigin || location.origin);
  const [name, setName] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let active = true;
    if (role !== 'player') api('info').then((data) => { if (active && data.lanOrigin) setOrigin(data.lanOrigin); });
    return () => { active = false; };
  }, [role]);

  async function enter(action, payload) {
    if (payload?.__authFailed) {
      setError('errorPin');
      return;
    }
    setPending(true);
    setError('');
    if (action === 'claim' && Boolean(resolveClawBaseUrl()) && !isTeacherSessionVerified()) {
      const auth = await verifyClassroomTeacherPasscode(payload?.pin || '');
      if (!auth?.success) {
        setPending(false);
        setError('errorPin');
        return;
      }
    }
    const token = await api(action, payload);
    setPending(false);
    if (token.error) {
      setError({ pin: 'errorPin', join: 'errorJoin', rate: 'errorRate', full:'full', deck: 'smallBank' }[token.error] || 'generic');
      return;
    }
    if (token.lanOrigin) setOrigin(token.lanOrigin);
    token.remote = role==='player' && action==='claim';
    token.course = token.course || payload.course || credentials?.course;
    setPairing(false);
    setDrawer(false);
    save(storage, token);
    setCredentials(token);
  }

  function reset() {
    if(state?.control && state.phase==='finished')send('close');
    save(storage, null);
    setDrawer(false);setPairing(false);
    setCredentials(null);
    setError('');
  }

  const knownStudent = currentStudent?.student_id && currentStudent.student_id !== '999999';
  const seat = knownStudent ? (currentStudent.nickname || currentStudent.student_id) : '';
  const pinForm=<PinForm t={t} error={error} pending={pending} isCloudMode={Boolean(resolveClawBaseUrl())} english={english} submit={pin=>enter('claim',{
    pin,code:credentials?.code||code,proof:invite||credentials?.viewer
  })}/>;
  const player=role==='player'&&!remote;
  if (player) return <main className="claw-app claw-pad-page">
    {state ? <Controller state={state} t={t} english={english} send={send} status={status} /> : <div className="claw-join">
      <div className="claw-brandmark"><Gamepad2 size={33} /></div>
      <div className="claw-eyebrow">{t('preview')}</div><h1>{t('title')}</h1>
      {!credentials ? <>
        {pairing ? pinForm : <form onSubmit={event=>{event.preventDefault();if(!pending)enter('join',{code,invite,name:name??seat})}}>
          <label>{t('name')}<input maxLength="18" placeholder={t('guest')} autoComplete="off" value={name??seat} onChange={e=>setName(e.target.value)}/></label>
          <CoreButton type="submit" className="primary" disabled={pending}>{t('join')}</CoreButton>
          {error&&<p className="claw-error" role="alert">{t(error)}</p>}
        </form>}
        <CoreButton className="cr-claim" onClick={()=>{setPairing(!pairing);setError('')}}>{t(pairing?'student':'claim')}</CoreButton>
      </>:<><p>{t(status)}</p><CoreButton onClick={reset}>{t('reset')}</CoreButton></>}
    </div>}
  </main>;
  if (credentials && (!state || status==='replaced'))return <div className="claw-app claw-pad-page"><div className="claw-join">
    <p>{t(status)}</p>{!viewer&&<CoreButton onClick={reset}>{t('reset')}</CoreButton>}
  </div></div>;
  if(state){
    const teacher=!!state.control;
    const quick=<Quick {...{state,t,send,status,reset}} open={setDrawer}/>;
    const desk=teacher&&(remote||drawer)&&<TeacherDesk {...{state,send,t,english,remote,course,words,origin,quick}} connected={status==='online'} onReset={reset} close={()=>setDrawer(false)}/>;
    const reclaim=!teacher&&!viewer&&<div className="cr-reclaim">
      {pairing&&pinForm}
      <CoreButton onClick={()=>setPairing(!pairing)}>{pairing?'×':t('reclaim')}</CoreButton>
      {state.phase==='finished'&&<CoreButton onClick={reset}>{t('reset')}</CoreButton>}
    </div>;
    if(remote)return <main className="claw-app cr-remote">{desk||<div className="claw-join">{t('replaced')}{reclaim}<CoreButton onClick={reset}>{t('reset')}</CoreButton></div>}</main>;
    return <main className={'claw-app claw-projector cr-room'+(embedded?' embedded':'')}>
      <Stage {...{state,t,english,origin,teacher,send,quick}} dark={theme==='dark'} connected={status==='online'} gear={()=>setDrawer(!drawer)}>
        {desk}{reclaim}
        {teacher&&state.expireSoon&&!drawer&&state.phase!=='finished'&&<button className="cr-warning" onClick={()=>send('keep')}>{state.expires>=state.hardLimit?(english?'Session limit soon':'房間即將達 4 小時上限'):(english?'Room expiring · Extend':'即將清房，點此延長')}</button>}
        {status!=='online'&&<p role="status" className="claw-projector-status">{t(status)}</p>}
      </Stage>
    </main>
  }

  return <div className={`claw-app claw-teacher ${embedded ? 'embedded' : ''}`}>
    <header className="claw-header">
      {!embedded && (onBack ? <CoreButton icon={ArrowLeft} onClick={onBack}>{t('back')}</CoreButton>
        : <a className="claw-button" href="/?view=teaching"><ArrowLeft size={16} />{t('back')}</a>)}
      <div className="claw-identity"><span className="claw-brandmark"><Gamepad2 size={24} /></span><div><span className="claw-eyebrow">{t('preview')}</span><strong>{t('title')}</strong></div></div>
    </header>
    <div className="claw-setup-layout">
      <Stage t={t} english={english} dark={theme==='dark'} origin={origin}/>
      <Setup t={t} source={words} selectedBook={selectedBook} selectedUnit={selectedUnit} sentences={sentences}
        pending={pending} error={error?t(error):''} onCreate={payload=>enter('create',payload)} />
    </div>
  </div>;
}
