import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Lock, RotateCcw, Send, Sparkles } from 'lucide-react';
import { isDirectionalLetter, normalizeToken } from './pushRules';
import { pushAudio } from './pushAudio';

function blockTexture(biome, text) {
  const len = String(text || '').trim().length;
  const sizeKey = len <= 3 ? 'short' : len <= 7 ? 'med' : 'long';
  const prefix = biome === 'savanna' ? 'stone' : 'ice';
  return `/assets/teaching/word-push/${prefix}_${sizeKey}.webp`;
}

function estimateChipWidthPct(text, total) {
  const len = Math.max(1, String(text || '').trim().length);
  const base = total >= 7 ? 13 : 16;
  return Math.min(28, Math.max(base, 9 + len * 1.4));
}

function scatterInitialBlocks(tokens, roundKey) {
  const list = Array.isArray(tokens) ? tokens : [];
  const count = Math.max(1, list.length);
  const cols = count <= 4 ? count : Math.min(5, Math.ceil(count / 2));
  const rows = Math.ceil(count / cols);
  return list.map((text, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const jitterX = (((idx * 23 + roundKey.length * 7) % 5) - 2) * 0.6;
    const jitterY = (((idx * 29 + 7) % 5) - 2) * 1.1;
    const xPct = Math.min(86, Math.max(14, ((col + 0.5) / cols) * 84 + 8 + jitterX));
    const ySpan = rows === 1 ? 0 : 18;
    const yPct = Math.min(84, Math.max(60, 63 + (rows === 1 ? 10 : (row / Math.max(1, rows - 1)) * ySpan) + jitterY));
    return {
      id: `wb-${idx}-${text}`,
      text,
      slotIndex: null,
      locked: false,
      xPct,
      yPct,
      bounced: false,
      bounceKey: 0,
    };
  });
}

function gradeLocally(answerTokens, acceptedVariants, order) {
  const normOrder = order.map((t) => normalizeToken(t));
  const variants = [
    Array.isArray(answerTokens) ? answerTokens : [],
    ...(Array.isArray(acceptedVariants) ? acceptedVariants : []),
  ].filter((v) => Array.isArray(v) && v.length === order.length);
  if (!variants.length) return { mask: order.map(() => false), solved: false };

  let bestMask = variants[0].map(() => false);
  let bestCount = -1;
  for (const variant of variants) {
    const mask = variant.map((w, idx) => Boolean(normOrder[idx] && normOrder[idx] === normalizeToken(w)));
    const count = mask.filter(Boolean).length;
    if (count === variant.length) {
      return { mask, solved: true };
    }
    if (count > bestCount) {
      bestCount = count;
      bestMask = mask;
    }
  }
  return { mask: bestMask, solved: false };
}

function fireCelebrationConfetti() {
  try {
    confetti({ particleCount: 70, spread: 75, origin: { x: 0.5, y: 0.48 }, zIndex: 90 });
    window.setTimeout(() => {
      confetti({ particleCount: 50, angle: 60, spread: 60, origin: { x: 0.14, y: 0.62 }, zIndex: 90 });
      confetti({ particleCount: 50, angle: 120, spread: 60, origin: { x: 0.86, y: 0.62 }, zIndex: 90 });
    }, 220);
    window.setTimeout(() => {
      confetti({ particleCount: 65, spread: 100, startVelocity: 40, origin: { x: 0.5, y: 0.35 }, zIndex: 90 });
    }, 480);
  } catch { /* ignore if canvas unsupported */ }
}

export default function PushWaitingPad({ state, isZh, isDark, onSend, onBack }) {
  const L = useCallback((zh, en) => (isZh ? zh : en), [isZh]);
  const task = state?.waitingTask;
  const player = state?.player;
  const team = player?.team === 'blue' ? 'blue' : 'red';
  const biome = task?.biome === 'savanna' ? 'savanna' : 'arctic';
  const slotCount = Math.max(1, Number(task?.slotCount) || task?.answerTokens?.length || 1);
  const roundKey = `${task?.serial ?? 0}-${task?.index ?? 0}`;

  const fieldRef = useRef(null);
  const slotRefs = useRef([]);
  const dragRef = useRef(null);
  const toastTimerRef = useRef(0);

  const [blocks, setBlocks] = useState(() => scatterInitialBlocks(task?.tokens || [], roundKey));
  const [solved, setSolved] = useState(false);
  const [hoverSlot, setHoverSlot] = useState(null);
  const [dragging, setDragging] = useState(null); // { id, x, y, w, h }
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('neutral'); // 'neutral' | 'warn' | 'ok'

  // Reset blocks on new round
  useEffect(() => {
    setBlocks(scatterInitialBlocks(task?.tokens || [], roundKey));
    setSolved(Boolean(task?.mySolved));
    setHoverSlot(null);
    setDragging(null);
    setFeedbackMsg('');
    setFeedbackTone('neutral');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey]);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const showToast = useCallback((msg, tone = 'neutral') => {
    window.clearTimeout(toastTimerRef.current);
    setFeedbackMsg(msg);
    setFeedbackTone(tone);
    if (tone !== 'ok') {
      toastTimerRef.current = window.setTimeout(() => setFeedbackMsg(''), 2600);
    }
  }, []);

  const slottedByIndex = useMemo(() => {
    const arr = Array.from({ length: slotCount }, () => null);
    for (const b of blocks) {
      if (b.slotIndex !== null && b.slotIndex >= 0 && b.slotIndex < slotCount) {
        arr[b.slotIndex] = b;
      }
    }
    return arr;
  }, [blocks, slotCount]);

  const filledCount = useMemo(() => slottedByIndex.filter(Boolean).length, [slottedByIndex]);
  const allFilled = filledCount === slotCount;

  const findHoveredSlot = useCallback((clientX, clientY) => {
    const pad = 14;
    for (let i = 0; i < slotCount; i++) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad) {
        return i;
      }
    }
    return null;
  }, [slotCount]);

  const handlePointerDown = useCallback((e, block) => {
    if (solved || block.locked) return;
    pushAudio.unlock();
    const fieldRect = fieldRef.current?.getBoundingClientRect();
    const elRect = e.currentTarget.getBoundingClientRect();
    if (!fieldRect) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      blockId: block.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: e.clientX - (elRect.left + elRect.width / 2),
      offsetY: e.clientY - (elRect.top + elRect.height / 2),
      moved: false,
      w: elRect.width,
      h: elRect.height,
    };
    setDragging({
      id: block.id,
      x: e.clientX - fieldRect.left - (e.clientX - (elRect.left + elRect.width / 2)),
      y: e.clientY - fieldRect.top - (e.clientY - (elRect.top + elRect.height / 2)),
      w: elRect.width,
      h: elRect.height,
    });
  }, [solved]);

  const handlePointerMove = useCallback((e) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const fieldRect = fieldRef.current?.getBoundingClientRect();
    if (!fieldRect) return;
    const dist = Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY);
    if (dist > 7) d.moved = true;
    const cx = e.clientX - d.offsetX;
    const cy = e.clientY - d.offsetY;
    setDragging({
      id: d.blockId,
      x: cx - fieldRect.left,
      y: cy - fieldRect.top,
      w: d.w,
      h: d.h,
    });
    const over = findHoveredSlot(cx, cy);
    setHoverSlot(over !== null && !slottedByIndex[over]?.locked ? over : null);
  }, [findHoveredSlot, slottedByIndex]);

  const handlePointerEnd = useCallback((e) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const fieldRect = fieldRef.current?.getBoundingClientRect();
    const cx = e.clientX - d.offsetX;
    const cy = e.clientY - d.offsetY;
    setDragging(null);
    setHoverSlot(null);

    setBlocks((prev) => {
      const targetIdx = prev.findIndex((b) => b.id === d.blockId);
      if (targetIdx < 0 || prev[targetIdx].locked) return prev;
      const next = prev.map((b) => ({ ...b }));
      const active = next[targetIdx];

      // Quick tap behavior: snap to first empty slot, or pop out of unlocked slot
      if (!d.moved) {
        pushAudio.playButton();
        if (active.slotIndex !== null) {
          active.slotIndex = null;
          active.bounced = false;
          active.yPct = 68 + ((targetIdx * 7) % 16);
          return next;
        }
        const occupied = new Set(next.filter((b) => b.slotIndex !== null).map((b) => b.slotIndex));
        for (let i = 0; i < slotCount; i++) {
          if (!occupied.has(i)) {
            active.slotIndex = i;
            active.bounced = false;
            break;
          }
        }
        return next;
      }

      // Drag drop onto a slot pocket (swap if occupied by an unlocked block)
      const droppedSlot = findHoveredSlot(cx, cy);
      if (droppedSlot !== null) {
        const existing = next.find((b) => b.slotIndex === droppedSlot && b.id !== active.id);
        if (existing?.locked) return prev;
        const fromSlot = active.slotIndex;
        active.slotIndex = droppedSlot;
        active.bounced = false;
        if (existing) {
          if (fromSlot !== null) {
            existing.slotIndex = fromSlot;
          } else {
            existing.slotIndex = null;
            existing.xPct = active.xPct;
            existing.yPct = active.yPct;
          }
        }
        pushAudio.playButton();
        return next;
      }

      // Dropped onto open field (above OR below answer strip)
      if (fieldRect && fieldRect.width > 0 && fieldRect.height > 0) {
        const xPct = Math.min(90, Math.max(10, ((cx - fieldRect.left) / fieldRect.width) * 100));
        let yPct = Math.min(90, Math.max(10, ((cy - fieldRect.top) / fieldRect.height) * 100));
        // Push gently out of answer-strip vertical band (28%..48%)
        if (yPct >= 28 && yPct <= 48) {
          yPct = yPct < 38 ? 20 : 58;
        }
        active.slotIndex = null;
        active.bounced = false;
        active.xPct = xPct;
        active.yPct = yPct;
      }
      return next;
    });
  }, [findHoveredSlot, slotCount]);

  const handleResetUnlocked = useCallback(() => {
    if (solved) return;
    pushAudio.playButton();
    setBlocks((prev) => prev.map((b, idx) => (
      b.locked
        ? b
        : {
            ...b,
            slotIndex: null,
            bounced: false,
            xPct: 14 + ((idx * 19) % 72),
            yPct: 62 + ((idx * 9) % 22),
          }
    )));
  }, [solved]);

  const handleSubmit = useCallback(() => {
    if (solved || !allFilled) return;
    pushAudio.unlock();
    const order = slottedByIndex.map((b) => b?.text || '');
    // Send ONLY 1 compact packet to server for team consensus hints
    onSend('wait_submit', { order });

    const { mask, solved: isAllCorrect } = gradeLocally(task?.answerTokens, task?.acceptedVariants, order);
    if (isAllCorrect) {
      setBlocks((prev) => prev.map((b) => (b.slotIndex !== null ? { ...b, locked: true, bounced: false } : b)));
      setSolved(true);
      pushAudio.playWin();
      fireCelebrationConfetti();
      showToast(L('恭喜答對！已為隊友點亮提示！', 'Awesome! Hints unlocked for your team!'), 'ok');
      return;
    }

    // Pop wrong blocks out (alternating UP into upper open area and DOWN into lower open area!)
    pushAudio.playEject();
    const wrongSlots = mask.map((ok, idx) => (!ok ? idx : -1)).filter((idx) => idx >= 0);
    setBlocks((prev) => prev.map((b) => {
      if (b.slotIndex === null) return b;
      if (mask[b.slotIndex]) {
        return { ...b, locked: true, bounced: false };
      }
      const orderIdx = wrongSlots.indexOf(b.slotIndex);
      const goUp = orderIdx % 2 === 0;
      const spreadX = wrongSlots.length === 1
        ? 50
        : 16 + (orderIdx / Math.max(1, wrongSlots.length - 1)) * 68;
      return {
        ...b,
        slotIndex: null,
        locked: false,
        bounced: true,
        bounceKey: b.bounceKey + 1,
        xPct: Math.min(88, Math.max(12, spreadX + (((orderIdx * 17) % 9) - 4))),
        yPct: goUp ? (11 + (orderIdx % 3) * 4.5) : (64 + (orderIdx % 3) * 7.5),
      };
    }));
    showToast(
      L('還差一點！彈出的字磚請再拖曳排列喔！', 'Almost! Re-drag the popped blocks and try again!'),
      'warn',
    );
  }, [L, allFilled, onSend, showToast, slottedByIndex, solved, task?.acceptedVariants, task?.answerTokens]);

  const bgUrl = biome === 'savanna'
    ? '/assets/teaching/word-push/bg_savanna.webp'
    : '/assets/teaching/word-push/bg_arctic.webp';

  const queuePos = player?.queuePos ?? 1;
  const ahead = player?.ahead ?? 0;
  const teamSubmitted = task?.teamSubmittedCount ?? 0;
  const teamRequired = task?.teamRequiredCount ?? 1;
  const unlockedCount = task?.unlockedCount ?? 0;

  return (
    <div className={`wp-wait-shell ${isDark ? 'wp-wait-dark' : 'wp-wait-light'}`}>
      {/* Compact Header */}
      <header className="wp-wait-header">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-black text-white ${
              team === 'red' ? 'bg-rose-600' : 'bg-sky-600'
            }`}
          >
            {team === 'red' ? L('紅隊智囊', 'RED BENCH') : L('藍隊智囊', 'BLUE BENCH')}
          </span>
          <span className="truncate text-xs font-extrabold sm:text-sm">
            {player?.name || L('待機隊員', 'Bench Player')}
          </span>
          <span className="hidden rounded-full bg-slate-500/15 px-2 py-0.5 text-[11px] font-bold sm:inline">
            {L(`排隊 #${queuePos}（前 ${ahead} 位）`, `#${queuePos} (${ahead} ahead)`)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="wp-wait-stat">
            <Sparkles className="size-3.5 text-amber-500" />
            {L(`已送 ${teamSubmitted}/${teamRequired} · 解鎖 ${unlockedCount}/${slotCount}`, `${teamSubmitted}/${teamRequired} · ${unlockedCount}/${slotCount}`)}
          </span>
          <span className="rounded-full bg-slate-500/20 px-2 py-0.5 text-[11px] font-black tabular-nums">
            {Math.ceil((state?.timeLeftMs ?? 0) / 1000)}s
          </span>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg border border-slate-400/40 px-2 py-0.5 text-[11px] font-bold hover:bg-slate-500/15"
            >
              {L('離開', 'Leave')}
            </button>
          )}
        </div>
      </header>

      {/* Chinese Prompt Bar */}
      <div className="wp-wait-prompt">
        <span className="text-sm font-black sm:text-lg">{task?.zh || ''}</span>
        {task?.hint && (
          <span className="ml-2 text-xs font-bold opacity-75">({task.hint})</span>
        )}
      </div>

      {/* Same-Biome Interactive Drag Field (Upper open area + Sunken groove + Lower open area) */}
      <div
        ref={fieldRef}
        className={`wp-wait-field ${biome === 'savanna' ? 'wp-wait-savanna' : 'wp-wait-arctic'}`}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          className="wp-wait-field-bg"
          style={{ backgroundImage: `url(${bgUrl})` }}
          aria-hidden="true"
        />
        <div className="wp-wait-field-scrim" />

        {/* Subtle label for upper bounce zone */}
        <div className="wp-wait-zone-tag top-2">
          {L('上方暫放區', 'Upper area')}
        </div>

        {/* Recessed Answer Groove Strip */}
        <div className={`wp-wait-groove ${biome === 'savanna' ? 'wp-wait-groove-savanna' : 'wp-wait-groove-arctic'}`}>
          {Array.from({ length: slotCount }, (_, idx) => {
            const occupant = slottedByIndex[idx];
            const isHover = hoverSlot === idx && !occupant?.locked;
            return (
              <div
                key={idx}
                ref={(el) => { slotRefs.current[idx] = el; }}
                className={`wp-wait-slot ${isHover ? 'wp-wait-slot-hover' : ''} ${occupant?.locked ? 'wp-wait-slot-locked' : ''}`}
              >
                {occupant && (
                  <button
                    type="button"
                    disabled={solved || occupant.locked}
                    onPointerDown={(e) => handlePointerDown(e, occupant)}
                    className={`wp-wait-chip wp-wait-chip-slotted ${occupant.locked ? 'wp-wait-chip-locked' : ''} ${dragging?.id === occupant.id ? 'opacity-25' : ''}`}
                    style={{ backgroundImage: `url(${blockTexture(biome, occupant.text)})` }}
                  >
                    <span className={task?.direction && occupant.text.length === 1 && isDirectionalLetter(occupant.text) ? 'underline decoration-2 underline-offset-2' : ''}>
                      {occupant.text}
                    </span>
                    {occupant.locked && <CheckCircle2 className="ml-0.5 inline size-3.5 text-emerald-700" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Free-floating blocks scattered above (after bounce) or below the groove */}
        {blocks.filter((b) => b.slotIndex === null).map((block) => {
          const isBeingDragged = dragging?.id === block.id;
          return (
            <button
              key={`${block.id}-${block.bounceKey}`}
              type="button"
              disabled={solved}
              onPointerDown={(e) => handlePointerDown(e, block)}
              className={`wp-wait-chip wp-wait-chip-free ${block.bounced ? 'wp-wait-chip-bounced' : ''} ${isBeingDragged ? 'opacity-25' : ''}`}
              style={{
                left: `${block.xPct}%`,
                top: `${block.yPct}%`,
                minWidth: `${estimateChipWidthPct(block.text, blocks.length)}%`,
                backgroundImage: `url(${blockTexture(biome, block.text)})`,
              }}
            >
              <span className={task?.direction && block.text.length === 1 && isDirectionalLetter(block.text) ? 'underline decoration-2 underline-offset-2' : ''}>
                {block.text}
              </span>
            </button>
          );
        })}

        {/* Floating drag ghost */}
        {dragging && (() => {
          const dragBlock = blocks.find((b) => b.id === dragging.id);
          if (!dragBlock) return null;
          return (
            <div
              className="wp-wait-chip wp-wait-drag-ghost"
              style={{
                left: dragging.x,
                top: dragging.y,
                width: Math.max(66, dragging.w),
                height: Math.max(42, dragging.h),
                backgroundImage: `url(${blockTexture(biome, dragBlock.text)})`,
              }}
            >
              {dragBlock.text}
            </div>
          );
        })()}

        {/* Feedback Toast */}
        {feedbackMsg && !solved && (
          <div className={`wp-wait-toast ${feedbackTone === 'warn' ? 'wp-wait-toast-warn' : ''}`}>
            {feedbackMsg}
          </div>
        )}

        {/* Celebratory Confetti + Lock Overlay once 100% solved */}
        {solved && (
          <div className="wp-wait-lock-overlay" role="status" aria-live="polite">
            <div className="wp-wait-lock-card">
              <div className="mx-auto mb-2 grid size-12 place-items-center rounded-full bg-emerald-500 text-white shadow-lg">
                <Lock className="size-6" />
              </div>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                {L('恭喜答對！', 'Correct!')}
              </p>
              <p className="mt-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-base font-black text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                {(task?.answerTokens || []).join(' ')}
              </p>
              <p className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                {L('已為場上隊友送上提示！螢幕已鎖定，等待下一題或輪到你上場。', 'Hints sent to your team! Screen locked until next round or your turn.')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <footer className="wp-wait-footer">
        <span className="text-[11px] font-bold opacity-75 sm:text-xs">
          {solved
            ? L('本題已完成支援', 'Submitted & locked')
            : L('拖曳或點選字磚排滿凹槽後按送出', 'Drag or tap blocks into all slots, then submit')}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={solved}
            onClick={handleResetUnlocked}
            className="wp-wait-btn-secondary"
          >
            <RotateCcw className="size-4" />
            <span className="hidden sm:inline">{L('重排', 'Reset')}</span>
          </button>
          <button
            type="button"
            disabled={solved || !allFilled}
            onClick={handleSubmit}
            className="wp-wait-btn-submit"
          >
            <Send className="size-4" />
            {L('確認送出', 'Submit')}
            <span className="tabular-nums opacity-85">({filledCount}/{slotCount})</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
