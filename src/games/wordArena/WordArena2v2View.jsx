import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Shield, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { soundEngine } from '../../services/audio';
import { ARENA_STAGES, PLAYABLE_FIGHTERS, getCombatStats } from './arenaRoster';

const ALPHABET_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
  id: `abc-${ch}`,
  en: ch,
  zh: `字母 ${ch}`,
  isAlphabet: true,
}));

const buildPoolFromSettings = (words, settings) => {
  const units = settings?.selectedUnits || [];
  if (units.includes('abc')) return ALPHABET_POOL;
  const filtered = (words || []).filter((w) => units.includes(`${w.book}-${w.lesson}`));
  if (filtered.length >= 4) return filtered;
  return (words && words.length >= 4) ? words : ALPHABET_POOL;
};

const makeQuestion = (pool) => {
  const safePool = (pool && pool.length >= 4) ? pool : ALPHABET_POOL;
  const target = safePool[Math.floor(Math.random() * safePool.length)];
  const distractors = [];
  const used = new Set([target.zh]);
  let guard = 0;
  while (distractors.length < 3 && guard < 60) {
    guard += 1;
    const cand = safePool[Math.floor(Math.random() * safePool.length)];
    if (!used.has(cand.zh)) {
      used.add(cand.zh);
      distractors.push(cand);
    }
  }
  while (distractors.length < 3) {
    distractors.push({ en: '?', zh: `選項 ${distractors.length + 1}` });
  }
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return {
    prompt: target.en,
    answer: target.zh,
    isAlphabet: Boolean(target.isAlphabet),
    options: options.map((o) => o.zh),
  };
};

export const WordArena2v2View = ({ words = [], settings = {}, onlineSession, onBack }) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';

  const roster = onlineSession?.team2v2Roster;
  const myDeviceId = onlineSession?.myDeviceId || '';
  const isHost = Boolean(onlineSession?.isHost);
  const onlineDeviceIds = onlineSession?.onlineDeviceIds || [];
  const channel = onlineSession?.channel || null;

  const slotList = useMemo(() => ['left1', 'left2', 'right1', 'right2'], []);
  const mySlot = useMemo(() => {
    for (const s of slotList) {
      if (roster?.[s]?.deviceId === myDeviceId) return s;
    }
    return 'left1';
  }, [roster, myDeviceId, slotList]);
  const mySide = mySlot.startsWith('left') ? 'left' : 'right';

  const fighterBySlot = useMemo(() => {
    const out = {};
    for (const s of slotList) {
      const fId = roster?.[s]?.fighterId || 'leopard_god';
      const f = PLAYABLE_FIGHTERS.find((item) => item.id === fId) || PLAYABLE_FIGHTERS[0];
      out[s] = {
        ...roster?.[s],
        slot: s,
        side: s.startsWith('left') ? 'left' : 'right',
        fighter: f,
        stats: getCombatStats(f, true, true),
      };
    }
    return out;
  }, [roster, slotList]);

  const leftMaxHp = fighterBySlot.left1.stats.maxHp + fighterBySlot.left2.stats.maxHp;
  const rightMaxHp = fighterBySlot.right1.stats.maxHp + fighterBySlot.right2.stats.maxHp;

  const { isDark } = useTheme();
  const stage = ARENA_STAGES.altar;
  const stageBgSrc = isDark && stage.hasNativeNight ? stage.bgNight : stage.bgDay;
  const pool = useMemo(() => buildPoolFromSettings(words, settings), [words, settings]);

  const [question, setQuestion] = useState(() => makeQuestion(pool));
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted);
  const [stunnedUntil, setStunnedUntil] = useState(0);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [beamFx, setBeamFx] = useState(null); // { fromSide, kind, ts }

  const makeInitialState = useCallback(() => {
    const slots = {};
    for (const s of slotList) {
      slots[s] = {
        combo: 0,
        gauge: 0,
        shieldUntil: 0,
        airUntil: 0,
        stacks: 0,
        pose: 'idle',
      };
    }
    return {
      leftHp: leftMaxHp,
      rightHp: rightMaxHp,
      leftShieldHpTriggered: [false, false],
      rightShieldHpTriggered: [false, false],
      leftPoison: [],
      rightPoison: [],
      slots,
      lastEventText: isZh ? '⚔️ 2v2 團體決戰開打！' : '⚔️ 2v2 Team Battle Start!',
      finished: false,
      winnerSide: null,
    };
  }, [slotList, leftMaxHp, rightMaxHp, isZh]);

  const [battleState, setBattleState] = useState(makeInitialState);
  const stateRef = useRef(battleState);
  stateRef.current = battleState;

  const onlineIdsRef = useRef(onlineDeviceIds);
  onlineIdsRef.current = onlineDeviceIds;

  const seqRef = useRef(0);
  const settledRef = useRef(false);
  const aiNextAtRef = useRef({ left1: 0, left2: 0, right1: 0, right2: 0 });
  const lastTickRef = useRef(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowTs(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isMuted && question?.prompt) {
      soundEngine.speak(question.prompt, 'standard_us');
    }
  }, [question, isMuted]);

  const triggerOutcome = useCallback((winnerSide) => {
    if (settledRef.current) return;
    settledRef.current = true;
    const didWin = winnerSide === mySide;
    if (didWin) soundEngine.win();
    else soundEngine.arcadeKo();
    onlineSession?.onMatchFinish?.(didWin ? 'win' : 'lose');
  }, [mySide, onlineSession]);

  const broadcast2v2State = useCallback((nextState, beam = null) => {
    if (!channel) return;
    channel.send({
      type: 'broadcast',
      event: 'arena-2v2-state',
      payload: { state: nextState, beam },
    });
  }, [channel]);

  const applySlotActionHost = useCallback((slotKey, isCorrect) => {
    const prev = stateRef.current;
    if (prev.finished) return;
    const now = Date.now();

    const meta = fighterBySlot[slotKey];
    if (!meta) return;
    const myTeamKey = meta.side;
    const oppTeamKey = myTeamKey === 'left' ? 'right' : 'left';
    const myHpKey = myTeamKey === 'left' ? 'leftHp' : 'rightHp';
    const oppHpKey = oppTeamKey === 'left' ? 'leftHp' : 'rightHp';
    const myMaxHp = myTeamKey === 'left' ? leftMaxHp : rightMaxHp;
    const oppPoisonKey = oppTeamKey === 'left' ? 'leftPoison' : 'rightPoison';

    const nextSlots = { ...prev.slots };
    const actor = { ...nextSlots[slotKey] };
    nextSlots[slotKey] = actor;

    if (!isCorrect) {
      actor.combo = 0;
      actor.pose = 'idle';
      const nextState = {
        ...prev,
        slots: nextSlots,
        lastEventText: isZh ? `${meta.name} 答錯連擊中斷！` : `${meta.name} missed!`,
      };
      stateRef.current = nextState;
      setBattleState(nextState);
      broadcast2v2State(nextState, null);
      return;
    }

    actor.combo += 1;
    actor.gauge = Math.min(8, actor.gauge + 1);

    let kind = 'none';
    if (actor.gauge >= 8) {
      kind = 'super';
      actor.gauge = 0;
    } else if (actor.combo % 5 === 0) {
      kind = 'heavy';
    } else if (actor.combo % 2 === 0) {
      kind = 'light';
    } else if (meta.fighter.special?.id === 'quick_thrust') {
      kind = 'thrust';
    }

    if (kind === 'none') {
      actor.pose = 'attack';
      const nextState = {
        ...prev,
        slots: nextSlots,
        lastEventText: isZh ? `${meta.name} 蓄力 ${actor.combo} 連擊！` : `${meta.name} ${actor.combo}x Combo!`,
      };
      stateRef.current = nextState;
      setBattleState(nextState);
      broadcast2v2State(nextState, null);
      return;
    }

    const ov = meta.stats.pvp2v2 || {};
    let dmg = kind === 'thrust' ? meta.stats.thrustDamage : meta.stats.damage[kind];
    let myHp = prev[myHpKey];
    let oppHp = prev[oppHpKey];
    let nextOppPoison = [...prev[oppPoisonKey]];

    if (meta.fighter.special?.id === 'flame_enrage' && myHp <= myMaxHp * (ov.enrageHpRatio || 0.50)) {
      dmg *= (ov.enrageMult || 1.5);
    }
    if (meta.fighter.special?.id === 'titan_stack') {
      dmg *= Math.pow(ov.stackMult || 1.06, actor.stacks);
      actor.stacks += 1;
    }
    if (meta.fighter.special?.id === 'iron_guard' && kind === 'heavy') {
      actor.shieldUntil = Math.max(actor.shieldUntil, now + (ov.shieldMs || 4800));
    }
    if (meta.fighter.special?.id === 'lily_blessing') {
      myHp = Math.min(myMaxHp, myHp + (meta.stats.healOnHit || 30));
      if (Math.random() < (ov.drainChance || 0.24)) {
        const oppSlot = oppTeamKey === 'left' ? (Math.random() < 0.5 ? 'left1' : 'left2') : (Math.random() < 0.5 ? 'right1' : 'right2');
        nextSlots[oppSlot] = { ...nextSlots[oppSlot], gauge: Math.max(0, nextSlots[oppSlot].gauge - 1) };
      }
    }
    if (meta.fighter.special?.id === 'viper_venom') {
      if (kind === 'heavy') {
        const oppSlot = oppTeamKey === 'left' ? (Math.random() < 0.5 ? 'left1' : 'left2') : (Math.random() < 0.5 ? 'right1' : 'right2');
        nextSlots[oppSlot] = { ...nextSlots[oppSlot], gauge: Math.max(0, nextSlots[oppSlot].gauge - 1) };
      } else if (kind === 'super') {
        nextOppPoison.push({ start: now, until: now + ((ov.poisonDurationSec || 5) * 1000), dps: ov.poisonDps || 110 });
      }
    }
    if (meta.fighter.special?.id === 'spring_heal' && kind === 'super') {
      myHp = Math.min(myMaxHp, myHp + (ov.healAmount || 740));
    }
    if (meta.fighter.special?.id === 'airborne_glide' && kind === 'super') {
      actor.airUntil = now + (ov.airborneMs || 5500);
    }

    const oppSlotNames = oppTeamKey === 'left' ? ['left1', 'left2'] : ['right1', 'right2'];
    let dodged = false;
    for (const os of oppSlotNames) {
      const dmMeta = fighterBySlot[os];
      const dmState = nextSlots[os];
      const dmOv = dmMeta.stats.pvp2v2 || {};
      if (dmMeta.fighter.special?.id === 'airborne_glide' && now < (dmState.airUntil || 0)) {
        if (Math.random() < (dmOv.dodgeChance || 0.16)) {
          dodged = true;
          break;
        }
        dmg *= (dmOv.airMult || 0.68);
      }
    }

    if (!dodged) {
      for (const os of oppSlotNames) {
        const dmMeta = fighterBySlot[os];
        const dmState = nextSlots[os];
        const dmOv = dmMeta.stats.pvp2v2 || {};
        if (dmMeta.fighter.special?.id === 'iron_guard' && now < (dmState.shieldUntil || 0)) {
          dmg *= (dmOv.shieldMult || 0.76);
        }
      }
      oppHp = Math.max(0, oppHp - Math.round(dmg));
      if (kind === 'super') {
        for (const os of oppSlotNames) {
          const dmMeta = fighterBySlot[os];
          const dmOv = dmMeta.stats.pvp2v2 || {};
          if (dmMeta.fighter.special?.id === 'airborne_glide') {
            nextSlots[os] = { ...nextSlots[os], airUntil: now + (dmOv.airborneMs || 5500) };
          }
        }
      }
    }

    actor.pose = kind === 'super' ? 'special' : 'attack';
    const finished = oppHp <= 0;
    const winnerSide = finished ? myTeamKey : null;

    const eventLabel = dodged
      ? (isZh ? `💨 ${meta.name} 的攻擊被飛鼠閃避！` : `💨 ${meta.name}'s attack dodged!`)
      : (isZh
          ? `${kind === 'super' ? '🔥 大招' : kind === 'heavy' ? '💥 重擊' : '⚡ 攻擊'} ${meta.name} 造成 ${Math.round(dmg)} 傷害！`
          : `${meta.name} dealt ${Math.round(dmg)} dmg!`);

    const nextState = {
      ...prev,
      [myHpKey]: myHp,
      [oppHpKey]: oppHp,
      [oppPoisonKey]: nextOppPoison,
      slots: nextSlots,
      lastEventText: eventLabel,
      finished,
      winnerSide,
    };

    const beam = { fromSide: myTeamKey, kind, ts: now };
    stateRef.current = nextState;
    setBattleState(nextState);
    setBeamFx(beam);
    if (kind === 'super') soundEngine.arcadeSuperCutIn();
    else if (kind === 'heavy') soundEngine.arcadeHitHeavy();
    else soundEngine.arcadeHitLight();

    broadcast2v2State(nextState, beam);
    if (finished) triggerOutcome(winnerSide);
  }, [fighterBySlot, leftMaxHp, rightMaxHp, isZh, broadcast2v2State, triggerOutcome]);

  // Register incoming listeners for BattleGame
  useEffect(() => {
    if (!onlineSession?.incomingRef) return;
    onlineSession.incomingRef.current = {
      on2v2Action: (payload) => {
        if (!isHost || !payload?.slot) return;
        applySlotActionHost(payload.slot, Boolean(payload.isCorrect));
      },
      on2v2State: (payload) => {
        if (isHost || !payload?.state) return;
        stateRef.current = payload.state;
        setBattleState(payload.state);
        if (payload.beam) {
          setBeamFx(payload.beam);
          if (payload.beam.kind === 'super') soundEngine.arcadeSuperCutIn();
          else if (payload.beam.kind === 'heavy') soundEngine.arcadeHitHeavy();
          else soundEngine.arcadeHitLight();
        }
        if (payload.state.finished && payload.state.winnerSide) {
          triggerOutcome(payload.state.winnerSide);
        }
      },
    };
    return () => {
      if (onlineSession?.incomingRef) onlineSession.incomingRef.current = null;
    };
  }, [onlineSession, isHost, applySlotActionHost, triggerOutcome]);

  // Host authoritative tick: regen, poison, 60% shield, and AI / disconnected-slot takeover
  useEffect(() => {
    if (!isHost) return;
    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const prev = stateRef.current;
      if (prev.finished) return;
      const now = Date.now();
      const dt = Math.max(0, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;

      let leftHp = prev.leftHp;
      let rightHp = prev.rightHp;
      const leftRegen = fighterBySlot.left1.stats.regenPerSec + fighterBySlot.left2.stats.regenPerSec;
      const rightRegen = fighterBySlot.right1.stats.regenPerSec + fighterBySlot.right2.stats.regenPerSec;
      if (leftRegen > 0 && leftHp > 0) leftHp = Math.min(leftMaxHp, leftHp + Math.round(leftRegen * dt));
      if (rightRegen > 0 && rightHp > 0) rightHp = Math.min(rightMaxHp, rightHp + Math.round(rightRegen * dt));

      const applyPoison = (hp, list) => {
        let nextHp = hp;
        for (const p of list) {
          if (now > p.start && p.until > now - dt * 1000) {
            nextHp = Math.max(0, nextHp - Math.round(p.dps * dt));
          }
        }
        return [nextHp, list.filter((p) => p.until > now)];
      };
      let nextLeftPoison;
      let nextRightPoison;
      [leftHp, nextLeftPoison] = applyPoison(leftHp, prev.leftPoison);
      [rightHp, nextRightPoison] = applyPoison(rightHp, prev.rightPoison);

      const nextSlots = { ...prev.slots };
      const nextLTrig = [...prev.leftShieldHpTriggered];
      const nextRTrig = [...prev.rightShieldHpTriggered];
      [['left1', 0, 'left', leftHp, leftMaxHp, nextLTrig], ['left2', 1, 'left', leftHp, leftMaxHp, nextLTrig],
        ['right1', 0, 'right', rightHp, rightMaxHp, nextRTrig], ['right2', 1, 'right', rightHp, rightMaxHp, nextRTrig]].forEach(([s, idx, , hp, maxHp, trig]) => {
        const m = fighterBySlot[s];
        if (m.fighter.special?.id === 'iron_guard' && !trig[idx] && hp > 0 && hp <= maxHp * 0.6) {
          trig[idx] = true;
          const ms = m.stats.pvp2v2?.shieldMs || 4800;
          nextSlots[s] = { ...nextSlots[s], shieldUntil: Math.max(nextSlots[s].shieldUntil, now + ms) };
        }
      });

      const finished = leftHp <= 0 || rightHp <= 0;
      const winnerSide = finished ? (leftHp > 0 ? 'left' : 'right') : null;

      if (leftHp !== prev.leftHp || rightHp !== prev.rightHp || finished) {
        const nextState = {
          ...prev,
          leftHp,
          rightHp,
          leftPoison: nextLeftPoison,
          rightPoison: nextRightPoison,
          leftShieldHpTriggered: nextLTrig,
          rightShieldHpTriggered: nextRTrig,
          slots: nextSlots,
          finished,
          winnerSide,
        };
        stateRef.current = nextState;
        setBattleState(nextState);
        broadcast2v2State(nextState, null);
        if (finished) {
          triggerOutcome(winnerSide);
          return;
        }
      }

      // Run AI for AI-filled slots OR disconnected human slots
      for (const s of slotList) {
        const slotMeta = fighterBySlot[s];
        const isAliveOnline = onlineIdsRef.current.includes(slotMeta.deviceId);
        const shouldAiRun = slotMeta.isAi || (slotMeta.deviceId !== myDeviceId && !isAliveOnline);
        if (!shouldAiRun) continue;
        if (!aiNextAtRef.current[s]) {
          aiNextAtRef.current[s] = now + 1500 + Math.random() * 800;
        }
        if (now >= aiNextAtRef.current[s]) {
          aiNextAtRef.current[s] = now + 1650 + Math.random() * 600;
          const ok = Math.random() < 0.86;
          applySlotActionHost(s, ok);
        }
      }
    }, 350);
    return () => clearInterval(timer);
  }, [isHost, fighterBySlot, leftMaxHp, rightMaxHp, slotList, myDeviceId, broadcast2v2State, triggerOutcome, applySlotActionHost]);

  const handleAnswer = (opt) => {
    if (battleState.finished || nowTs < stunnedUntil) return;
    const isCorrect = opt === question.answer;
    if (isCorrect) {
      soundEngine.click();
    } else {
      soundEngine.wrong();
      setStunnedUntil(Date.now() + 900);
    }

    if (isHost) {
      applySlotActionHost(mySlot, isCorrect);
    } else if (channel) {
      seqRef.current += 1;
      channel.send({
        type: 'broadcast',
        event: 'arena-2v2-action',
        payload: { slot: mySlot, isCorrect, seq: seqRef.current },
      });
    }
    setQuestion(makeQuestion(pool));
  };

  const renderFighterSlot = (slotKey, posClass) => {
    const meta = fighterBySlot[slotKey];
    const sState = battleState.slots[slotKey] || {};
    const isRight = meta.side === 'right';
    const isMe = slotKey === mySlot;
    const isDisconnectedAi = !meta.isAi && meta.deviceId !== myDeviceId && !onlineDeviceIds.includes(meta.deviceId);
    const hasShield = meta.fighter.special?.id === 'iron_guard' && nowTs < (sState.shieldUntil || 0);
    const isAirborne = meta.fighter.special?.id === 'airborne_glide' && nowTs < (sState.airUntil || 0);
    const poseSrc = meta.fighter.poses?.[sState.pose] || meta.fighter.poses?.idle;

    return (
      <div className={`absolute ${posClass} flex flex-col items-center pointer-events-none transition-transform duration-200 ${isAirborne ? '-translate-y-4' : ''}`}>
        <div className="flex items-center gap-1 mb-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 border border-white/20 text-[10px] font-black text-white shadow">
          <span className={isMe ? 'text-amber-300' : 'text-slate-200'}>
            {meta.name}{isMe ? (isZh ? ' (你)' : ' (You)') : ''}
          </span>
          {(meta.isAi || isDisconnectedAi) && (
            <span className="px-1 rounded bg-sky-500/30 text-sky-200 text-[9px]">AI</span>
          )}
          {sState.combo > 0 && (
            <span className="text-amber-400 font-mono">{sState.combo}C</span>
          )}
          {hasShield && <Shield className="w-3 h-3 text-amber-300" />}
          {isAirborne && <Sparkles className="w-3 h-3 text-sky-300" />}
        </div>
        <img
          src={poseSrc}
          alt={meta.fighter.nameZh}
          className={`w-20 h-20 sm:w-28 sm:h-28 object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)] ${isRight ? '-scale-x-100' : ''}`}
        />
        <div className="w-16 sm:w-20 h-1.5 rounded-full bg-slate-900/90 border border-white/20 overflow-hidden mt-0.5">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-150"
            style={{ width: `${Math.min(100, ((sState.gauge || 0) / 8) * 100)}%` }}
          />
        </div>
      </div>
    );
  };

  const leftPct = Math.max(0, Math.min(100, (battleState.leftHp / Math.max(1, leftMaxHp)) * 100));
  const rightPct = Math.max(0, Math.min(100, (battleState.rightHp / Math.max(1, rightMaxHp)) * 100));
  const isStunned = nowTs < stunnedUntil;

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-slate-950 text-white select-none overflow-hidden p-2 sm:p-4">
      <img
        src={stageBgSrc}
        alt={isZh ? stage.nameZh : stage.nameEn}
        className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/30 to-slate-950/90 pointer-events-none" />

      {/* Top Team HP Bars */}
      <div className="relative z-20 w-full max-w-5xl mx-auto flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900/85 border border-white/20 text-xs font-black flex items-center gap-1 cursor-pointer hover:bg-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isZh ? '離開' : 'Exit'}</span>
          </button>
          <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-black">
            ⚔️ {isZh ? '2v2 團體對戰' : '2v2 Team Battle'}
          </span>
          <button
            type="button"
            onClick={() => setIsMuted(soundEngine.toggleMute())}
            className="p-2 rounded-xl bg-slate-900/85 border border-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 items-center">
          <div className="p-2 rounded-2xl bg-slate-900/85 border border-sky-400/40">
            <div className="flex justify-between text-[11px] font-black mb-1">
              <span className="text-sky-300">{isZh ? '藍隊 (1P+3P)' : 'Blue Team'}</span>
              <span className="font-mono">{Math.max(0, Math.round(battleState.leftHp))} / {leftMaxHp}</span>
            </div>
            <div className="h-3 rounded-full bg-slate-950 overflow-hidden border border-white/15">
              <div className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-200" style={{ width: `${leftPct}%` }} />
            </div>
          </div>

          <div className="p-2 rounded-2xl bg-slate-900/85 border border-rose-400/40">
            <div className="flex justify-between text-[11px] font-black mb-1">
              <span className="text-rose-300">{isZh ? '紅隊 (2P+4P)' : 'Red Team'}</span>
              <span className="font-mono">{Math.max(0, Math.round(battleState.rightHp))} / {rightMaxHp}</span>
            </div>
            <div className="h-3 rounded-full bg-slate-950 overflow-hidden border border-white/15">
              <div className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-200" style={{ width: `${rightPct}%` }} />
            </div>
          </div>
        </div>

        <div className="text-center text-xs font-black text-amber-200 bg-slate-900/75 border border-white/10 rounded-xl py-1 px-3 truncate">
          {battleState.lastEventText}
        </div>
      </div>

      {/* Center 2v2 Stage: Left (1P upper-back + 2P lower-foreground) vs Right mirrored */}
      <div className="relative z-10 flex-1 w-full max-w-5xl mx-auto my-2 min-h-[190px] sm:min-h-[250px]">
        <div className="relative w-full h-full">
          {renderFighterSlot('left1', 'left-[10%] sm:left-[18%] top-2 z-10')}
          {renderFighterSlot('left2', 'left-[2%] sm:left-[6%] bottom-1 z-20')}
          {renderFighterSlot('right1', 'right-[10%] sm:right-[18%] top-2 z-10')}
          {renderFighterSlot('right2', 'right-[2%] sm:right-[6%] bottom-1 z-20')}

          {beamFx && nowTs - beamFx.ts < 420 && (
            <div
              className={`absolute top-1/2 -translate-y-1/2 left-1/4 right-1/4 h-2.5 rounded-full animate-pulse ${
                beamFx.fromSide === 'left'
                  ? 'bg-gradient-to-r from-sky-400 via-white to-amber-400'
                  : 'bg-gradient-to-l from-rose-400 via-white to-amber-400'
              } shadow-[0_0_24px_rgba(255,255,255,0.9)]`}
            />
          )}
        </div>
      </div>

      {/* Bottom Question Panel */}
      {!battleState.finished ? (
        <div className="relative z-20 w-full max-w-3xl mx-auto p-3 sm:p-4 rounded-3xl bg-slate-900/90 border-2 border-indigo-400/40 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-indigo-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              {isZh ? '各自作答・即時合擊！' : 'Answer fast to strike!'}
            </span>
            <button
              type="button"
              onClick={() => soundEngine.speak(question.prompt, 'standard_us')}
              className="px-2.5 py-1 rounded-xl bg-indigo-500/30 border border-indigo-400/40 text-xs font-black cursor-pointer"
            >
              🔊 {question.prompt}
            </button>
          </div>
          <div className="text-center text-2xl sm:text-3xl font-black text-white mb-3 tracking-wide">
            {question.prompt}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {question.options.map((opt, idx) => (
              <button
                key={`${seqRef.current}-${question.prompt}-${idx}`}
                type="button"
                disabled={isStunned}
                onClick={(e) => {
                  e.currentTarget?.blur?.();
                  handleAnswer(opt);
                }}
                style={{ WebkitTapHighlightColor: 'transparent' }}
                className="py-2.5 sm:py-3 px-3 rounded-2xl bg-slate-800/90 [@media(hover:hover)]:hover:bg-indigo-600/80 active:scale-95 disabled:opacity-45 border border-white/15 text-sm sm:text-base font-black text-white transition cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative z-30 w-full max-w-md mx-auto p-6 rounded-3xl bg-slate-900/95 border-2 border-amber-400 text-center space-y-3 shadow-2xl">
          <div className="text-4xl">{battleState.winnerSide === mySide ? '🏆' : '💪'}</div>
          <h3 className="text-2xl font-black text-amber-300">
            {battleState.winnerSide === mySide
              ? (isZh ? '我方 2v2 獲勝！' : 'Your Team Wins!')
              : (isZh ? '對手 2v2 獲勝！' : 'Opposing Team Wins!')}
          </h3>
          <p className="text-xs font-bold text-slate-300">
            {isZh ? '感謝參與 2v2 雙人合體連線對決！' : 'Great 2v2 team battle!'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 font-black text-white cursor-pointer shadow-lg"
          >
            {isZh ? '返回對戰大廳' : 'Back to Battle Hub'}
          </button>
        </div>
      )}
    </div>
  );
};

export default WordArena2v2View;
