import React, { useEffect, useState } from 'react';
import { BONUS_CATALOG } from '../core/bonusPool';

const REEL_POOL = Object.values(BONUS_CATALOG).filter((b) => b.tier !== 'negative').slice(0, 8);

export const SlotMachineModal = ({
  open,
  tier = 'normal',
  bonus,
  isZh,
  onDone,
}) => {
  const [spinning, setSpinning] = useState(true);
  const [leverPulled, setLeverPulled] = useState(false);
  const [reelIdx, setReelIdx] = useState(0);

  useEffect(() => {
    if (!open || !bonus) return;
    setSpinning(true);
    setLeverPulled(false);

    // Pull lever immediately for tactile slot-machine feel, land < 0.7s, close at 1.15s
    const leverTimer = setTimeout(() => setLeverPulled(true), 40);
    const tick = setInterval(() => {
      setReelIdx((prev) => (prev + 1) % REEL_POOL.length);
    }, 75);

    const landTimer = setTimeout(() => {
      clearInterval(tick);
      setSpinning(false);
    }, 640);

    const closeTimer = setTimeout(() => {
      onDone?.();
    }, 1150);

    return () => {
      clearTimeout(leverTimer);
      clearInterval(tick);
      clearTimeout(landTimer);
      clearTimeout(closeTimer);
    };
  }, [open, bonus, onDone]);

  if (!open || !bonus) return null;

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

  const displayItem = spinning ? REEL_POOL[reelIdx] : bonus;

  return (
    <div
      onClick={() => !spinning && onDone?.()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 pointer-events-auto"
    >
      <div
        className={`relative w-[240px] rounded-3xl border-4 border-[#8a5a2b] bg-gradient-to-b from-[#fff6df] to-[#ffd9a0] px-5 pb-4 pt-6 text-center ${tierRing}`}
      >
        {/* Top Marquee Bulbs */}
        <div className="absolute top-1.5 left-4 right-10 flex justify-between text-[9px] text-amber-500">
          <span>●</span><span>●</span><span>●</span><span>●</span><span>●</span><span>●</span>
        </div>

        {/* Side Pull Lever */}
        <div className="absolute -right-5 top-10 bottom-10 w-4 flex flex-col items-center">
          <div className="w-2 h-full rounded-full bg-amber-900/80 border border-amber-700" />
          <div
            className={`absolute left-1/2 -translate-x-1/2 h-6 w-6 rounded-full border-2 border-rose-900 bg-gradient-to-br from-rose-400 to-rose-600 shadow-md transition-all duration-200 ${
              leverPulled ? 'top-[72%]' : 'top-0'
            }`}
          />
        </div>

        <div className="font-black text-sm text-[#7a3b12] mb-2">
          {tierTitle}
        </div>

        {/* Cream Inset Reel Window */}
        <div className="mx-auto w-[138px] h-[108px] rounded-2xl border-4 border-[#c9a86a] bg-[#fffdf6] shadow-inner flex flex-col items-center justify-center">
          <div className={`text-5xl leading-none ${spinning ? 'animate-pulse' : 'animate-bounce'}`}>
            {displayItem.icon}
          </div>
          <div className="mt-1.5 text-sm font-black text-[#4a2f16] px-1 truncate max-w-[126px]">
            {spinning
              ? (isZh ? '轉動中...' : 'Spinning...')
              : (isZh ? bonus.labelZh : bonus.labelEn)}
          </div>
        </div>
      </div>
    </div>
  );
};
