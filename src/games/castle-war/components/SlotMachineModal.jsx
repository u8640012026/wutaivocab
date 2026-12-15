import React, { useEffect, useRef, useState } from 'react';
import { BONUS_CATALOG } from '../core/bonusPool';
import { castleAudio } from '../castleAudioEngine';

const REEL_POOL = Object.values(BONUS_CATALOG).filter((b) => b.tier !== 'negative').slice(0, 8);

export const SlotMachineModal = ({
  open,
  tier = 'normal',
  bonus,
  isZh,
  onDone,
}) => {
  const [stoppedCount, setStoppedCount] = useState(0); // 0 -> 1 -> 2 -> 3
  const [leverPulled, setLeverPulled] = useState(false);
  const [reelIndices, setReelIndices] = useState([0, 2, 5]);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!open || !bonus) return undefined;
    setStoppedCount(0);
    setLeverPulled(false);
    castleAudio.sfx('lever');

    const leverTimer = setTimeout(() => setLeverPulled(true), 30);
    const tick = setInterval(() => {
      castleAudio.sfx('spin');
      setReelIndices(([a, b, c]) => [
        (a + 1) % REEL_POOL.length,
        (b + 2) % REEL_POOL.length,
        (c + 3) % REEL_POOL.length,
      ]);
    }, 65);

    // Lock 3 reels sequentially within 0.48s, show exact reward text clearly, finish within 1s
    const t1 = setTimeout(() => setStoppedCount(1), 220);
    const t2 = setTimeout(() => setStoppedCount(2), 350);
    const t3 = setTimeout(() => {
      clearInterval(tick);
      setStoppedCount(3);
      if (bonus.id === 'kamikaze') castleAudio.sfx('kamikaze');
      else if (bonus.tier === 'negative') castleAudio.sfx('wrong');
      else castleAudio.sfx('win');
    }, 480);

    const closeTimer = setTimeout(() => {
      onDoneRef.current?.();
    }, 980);

    return () => {
      clearTimeout(leverTimer);
      clearInterval(tick);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(closeTimer);
    };
  }, [open, bonus]);

  if (!open || !bonus) return null;

  const allStopped = stoppedCount >= 3;
  const tierRing =
    tier === 'gold'
      ? 'ring-4 ring-amber-300 shadow-[0_0_45px_12px_rgba(255,193,7,0.85)]'
      : tier === 'silver'
      ? 'ring-4 ring-sky-200 shadow-[0_0_32px_8px_rgba(186,230,253,0.85)]'
      : 'shadow-2xl';

  const tierTitle =
    tier === 'gold'
      ? (isZh ? '✨ 金光獎勵拉霸機' : '✨ GOLD SLOT')
      : tier === 'silver'
      ? (isZh ? '💠 銀光獎勵拉霸機' : '💠 SILVER SLOT')
      : (isZh ? '🎰 獎勵拉霸機' : '🎰 BONUS SLOT');

  return (
    <div
      onClick={() => allStopped && onDoneRef.current?.()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 pointer-events-auto"
    >
      <div
        className={`relative w-[272px] rounded-3xl border-4 border-[#8a5a2b] bg-gradient-to-b from-[#fff6df] to-[#ffd9a0] px-4 pb-4 pt-6 text-center ${tierRing}`}
      >
        {/* Top Marquee Bulbs */}
        <div className="absolute top-1.5 left-4 right-8 flex justify-between text-[9px] text-amber-500">
          <span>●</span><span>●</span><span>●</span><span>●</span><span>●</span><span>●</span><span>●</span>
        </div>

        {/* Side Pull Lever */}
        <div className="absolute -right-5 top-10 bottom-10 w-4 flex flex-col items-center">
          <div className="w-2 h-full rounded-full bg-amber-900/80 border border-amber-700" />
          <div
            className={`absolute left-1/2 -translate-x-1/2 h-6 w-6 rounded-full border-2 border-rose-900 bg-gradient-to-br from-rose-400 to-rose-600 shadow-md transition-all duration-150 ${
              leverPulled ? 'top-[72%]' : 'top-0'
            }`}
          />
        </div>

        <div className="font-black text-sm text-[#7a3b12] mb-2">
          {tierTitle}
        </div>

        {/* 3-Reel Window */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-4 border-[#c9a86a] bg-[#fffdf6] p-2 shadow-inner">
          {[0, 1, 2].map((idx) => {
            const locked = stoppedCount > idx;
            const icon = locked ? bonus.icon : REEL_POOL[reelIndices[idx]].icon;
            return (
              <div
                key={idx}
                className="flex h-16 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 text-3xl"
              >
                <span className={locked ? 'scale-110 transition-transform' : 'animate-pulse'}>{icon}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-2.5 text-base font-black text-[#4a2f16] min-h-[24px]">
          {allStopped
            ? (isZh ? bonus.labelZh : bonus.labelEn)
            : (isZh ? '拉霸轉動中...' : 'Spinning...')}
        </div>
      </div>
    </div>
  );
};
