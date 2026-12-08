import React, { useState } from 'react';
import { Button3D } from '../../components/ui/Button3D';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { TOWN_ITEMS, TOWN_LOCATIONS } from './townData';
import { soundEngine, speakEnglish } from '../../services/audio';
import {
  ShoppingBag, X, Coins, Check, AlertCircle, Volume2,
  Sparkles, PackageCheck, Ticket
} from 'lucide-react';
import confetti from 'canvas-confetti';

export const ShopModal = ({
  locationId,
  onClose,
  onQuestProgress,
  onPurchaseSuccess,
  activeQuest = null,
  myQuestStatus = 'none',
  questAllowance = 0,
  serverCoinsQuestMode = false,
  coinsOverride = null,
  visitingTeacher = null
}) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { coins, purchaseShopItem, spendCoins, inventory, updateInventory, isLoggedIn } = useStudent();
  const serverCoins = typeof coinsOverride === 'number' ? coinsOverride : null;
  const [isBuying, setIsBuying] = useState(false);
  const [purchaseToast, setPurchaseToast] = useState(null);
  const [errorToast, setErrorToast] = useState(null);

  const isVisitingTeacherShop = locationId === 'visiting_teacher';
  const schoolLoc = TOWN_LOCATIONS[0];
  const location = isVisitingTeacherShop
    ? {
        id: 'visiting_teacher',
        nameZh: isZh ? `${visitingTeacher?.nameZh || '客座外師'} • 鬼抓人小舖` : `${visitingTeacher?.nameEn || 'Visiting Teacher'} • Tag Shop`,
        nameEn: `${visitingTeacher?.nameEn || 'Visiting Teacher'} Tag Prop Shop`,
        npcName: visitingTeacher?.nameZh || 'Mario / Ibu',
        npcAvatar: visitingTeacher?.avatar || '👨‍🏫',
        npcPortrait: visitingTeacher?.portrait || null,
        bgImage: schoolLoc?.bgImage,
        bgImageNight: schoolLoc?.bgImageNight,
        bgGradient: visitingTeacher?.bgGradient || 'from-amber-500/30 via-rose-500/20 to-indigo-500/30'
      }
    : (TOWN_LOCATIONS.find(loc => loc.id === locationId) || TOWN_LOCATIONS[1]);
  const items = TOWN_ITEMS.filter(it => it.shopId === locationId);

  const isQuestTargetItem = (item) => Boolean(
    activeQuest &&
    myQuestStatus === 'accepted' &&
    item.id === activeQuest.targetItemId
  );

  const isAllowanceEligible = (item) => Boolean(
    isQuestTargetItem(item) &&
    questAllowance >= item.price
  );

  const isServerQuestCoinsEligible = (item) => Boolean(
    serverCoinsQuestMode &&
    serverCoins !== null &&
    isQuestTargetItem(item) &&
    !isAllowanceEligible(item)
  );

  const handleBuyItem = async (item) => {
    if (isBuying) return;
    soundEngine.click();

    const useAllowance = isAllowanceEligible(item);
    if (useAllowance) {
      setIsBuying(true);
      try {
        let confirmed = true;
        let rejectReason = '';
        if (onPurchaseSuccess) {
          const ack = await onPurchaseSuccess(item, { usedQuestAllowance: true });
          if (ack && ack.ok === false) {
            confirmed = false;
            rejectReason = String(ack.reason || '');
          }
        }
        if (!confirmed) {
          soundEngine.wrong();
          const reasonMapZh = {
            must_be_at_shop: '請進入對應商店或站於商店旁完成購買！',
            allowance_already_used: '本輪任務臨時代金已使用或已買過囉！',
            quest_expired: '本輪限時任務已結束！',
            quest_mismatch: '任務場次已更換，請重新查看最新任務！',
            reconnecting: '3D 連線重連中，請稍候幾秒再試！'
          };
          const reasonMapEn = {
            must_be_at_shop: 'Please enter or stand near the target shop to complete purchase!',
            allowance_already_used: 'Allowance already used for this quest!',
            quest_expired: 'This 5-minute quest has expired!',
            quest_mismatch: 'Quest changed; please check the latest quest!',
            reconnecting: 'Reconnecting to 3D Town, please retry in a moment!'
          };
          setErrorToast(
            isZh
              ? (reasonMapZh[rejectReason] || '任務臨時代金尚未獲伺服器確認（請確認站於商店旁或連線穩定）')
              : (reasonMapEn[rejectReason] || 'Quest allowance confirmation failed; stand near shop or retry.')
          );
          setTimeout(() => setErrorToast(null), 3500);
          return;
        }
        soundEngine.correct();
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        } catch (e) {}
        setPurchaseToast(
          isZh
            ? `🎫 已用任務臨時代金購得「${item.nameZh} (${item.nameEn})」！請回教室交回任務（不扣真實金幣、不進個人背包）。`
            : `🎫 Bought "${item.nameEn}" with Quest Allowance! Return to class to turn it in.`
        );
        setTimeout(() => setPurchaseToast(null), 3500);
        if (onQuestProgress) {
          onQuestProgress('buy', item.category, item.id);
        }
      } finally {
        setIsBuying(false);
      }
      return;
    }

    const useServerQuestWallet = isServerQuestCoinsEligible(item);
    if (useServerQuestWallet) {
      if (!isLoggedIn) {
        setErrorToast(
          isZh
            ? '請先登入學生座號，才能使用 3D 官方錢包完成課堂任務！'
            : 'Please log in with your student ID first.'
        );
        setTimeout(() => setErrorToast(null), 3000);
        return;
      }
      if (serverCoins < item.price) {
        soundEngine.wrong();
        setErrorToast(
          isZh
            ? `3D 課堂官方金幣不足！還需要 ${item.price - serverCoins} 任務幣。`
            : `Not enough 3D official quest coins! Need ${item.price - serverCoins} more.`
        );
        setTimeout(() => setErrorToast(null), 3500);
        return;
      }
      setIsBuying(true);
      try {
        const ack = onPurchaseSuccess ? await onPurchaseSuccess(item, { usedQuestAllowance: false }) : null;
        if (ack?.ok) {
          soundEngine.correct();
          try {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
          } catch (e) {}
          setPurchaseToast(
            isZh
              ? `🏛️ 已用 3D 官方錢包購得任務物「${item.nameZh}」！請走回教室交回任務。`
              : `🏛️ Bought quest item "${item.nameEn}" with 3D Wallet! Return to classroom.`
          );
          setTimeout(() => setPurchaseToast(null), 3500);
          if (onQuestProgress) {
            onQuestProgress('buy', item.category, item.id);
          }
        } else {
          soundEngine.wrong();
          setErrorToast(isZh ? '3D 官方任務購買失敗，請確認站於商店旁並再試一次' : '3D quest purchase failed; stand near shop and retry.');
          setTimeout(() => setErrorToast(null), 3000);
        }
      } finally {
        setIsBuying(false);
      }
      return;
    }

    if (!isLoggedIn) {
      setErrorToast(
        isZh
          ? '請先登入學生座號，才能使用個人金幣購買並存入共用背包喔！'
          : 'Please log in with your student ID to purchase items into your shared backpack.'
      );
      setTimeout(() => setErrorToast(null), 3000);
      return;
    }

    if (coins < item.price) {
      soundEngine.wrong();
      setErrorToast(
        isZh
          ? `個人宇宙金幣不足！還需要 ${item.price - coins} 金幣，快去挑戰單字遊戲獲得金幣吧！`
          : `Not enough coins! Need ${item.price - coins} more coins from vocab games.`
      );
      setTimeout(() => setErrorToast(null), 3500);
      return;
    }

    setIsBuying(true);
    try {
      const questTaggedItem = isQuestTargetItem(item)
        ? { ...item, questId: activeQuest.id }
        : item;
      let success = false;
      if (purchaseShopItem) {
        success = await purchaseShopItem(questTaggedItem);
      } else {
        success = await spendCoins(item.price);
        if (success) {
          const newInventory = [...(inventory || []), { ...questTaggedItem, purchasedAt: new Date().toISOString() }];
          await updateInventory(newInventory);
        }
      }

      if (success) {
        soundEngine.correct();
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        } catch (e) {}

        setPurchaseToast(
          isZh
            ? `成功購買「${item.nameZh} (${item.nameEn})」！已存入 2D+3D 共用背包。`
            : `Purchased "${item.nameEn}"! Added to your shared 2D+3D backpack.`
        );
        setTimeout(() => setPurchaseToast(null), 3000);

        if (onQuestProgress) {
          onQuestProgress('buy', item.category, item.id);
        }
        if (onPurchaseSuccess && isQuestTargetItem(item)) {
          await onPurchaseSuccess(item, { usedQuestAllowance: false });
        }
      } else {
        soundEngine.wrong();
        setErrorToast(isZh ? '購買同步失敗，請稍後再試' : 'Purchase sync failed, please retry.');
        setTimeout(() => setErrorToast(null), 3000);
      }
    } finally {
      setIsBuying(false);
    }
  };

  const { isDark } = useTheme();
  const shopBg = (isDark && location.bgImageNight) ? location.bgImageNight : location.bgImage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border-2 border-amber-400 dark:border-amber-600 overflow-hidden relative max-h-[85vh] flex flex-col animate-scaleUp">
        {/* 頂部商標橫幅 */}
        <div className="relative p-4 sm:p-5 flex items-center justify-between shrink-0 border-b border-slate-200 dark:border-slate-800 overflow-hidden">
          {shopBg ? (
            <div className="absolute inset-0 pointer-events-none">
              <img src={shopBg} alt="" className="w-full h-full object-cover filter brightness-[0.35] contrast-125" />
              <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
            </div>
          ) : (
            <div className={`absolute inset-0 bg-gradient-to-r ${location.bgGradient}`} />
          )}

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/90 dark:bg-slate-800/90 shadow-md flex items-center justify-center overflow-hidden shrink-0 border border-white/20">
              {location.npcPortrait ? (
                <img src={location.npcPortrait} alt="" className="w-full h-full object-contain" />
              ) : (
                <span className="text-2xl">{location.npcAvatar}</span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-heading font-black text-white">
                  {isZh ? `${location.nameZh} • 專屬商店` : `${location.nameEn} • Shop`}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-white shadow-sm">
                  Shop
                </span>
              </div>
              <p className="text-xs font-bold text-amber-200">
                {isZh ? `店長：${location.npcName}` : `Host: ${location.npcName}`}
              </p>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
            {questAllowance > 0 && (
              <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/35 border border-emerald-300/80 backdrop-blur-md flex items-center gap-1 text-emerald-100 text-xs font-black shadow-sm">
                <Ticket className="w-3.5 h-3.5 text-emerald-300" />
                <span>{isZh ? `臨時代金 +${questAllowance}` : `Allowance +${questAllowance}`}</span>
              </div>
            )}
            {serverCoinsQuestMode && serverCoins !== null && (
              <div
                className="px-2.5 py-1.5 rounded-xl bg-indigo-500/35 border border-indigo-300/80 backdrop-blur-md flex items-center gap-1 text-indigo-100 text-xs font-black shadow-sm"
                title={isZh ? '3D 官方錢包（課堂任務專用金幣）' : '3D Official Quest Wallet'}
              >
                <span className="text-[10px]">{isZh ? '3D任務幣' : '3D'}</span>
                <span className="font-mono text-sm">{serverCoins}</span>
              </div>
            )}
            {/* 目前個人金幣餘額顯示（全站 2D+3D 共用日常採購） */}
            <div
              className="px-3 py-1.5 rounded-xl bg-amber-500/30 border border-amber-400/80 backdrop-blur-md flex items-center gap-1.5 text-amber-200 text-xs font-black shadow-sm"
              title={isZh ? '個人宇宙金幣（日常採購存入 2D+3D 共用背包）' : 'Personal Coins (Shared Backpack)'}
            >
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono text-sm">{coins}</span>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer border border-white/20"
              title={isZh ? '關閉商店' : 'Close Shop'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 提示橫幅 */}
        {purchaseToast && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-emerald-500 text-white font-black text-xs flex items-center gap-2 shadow-md animate-fadeIn">
            <PackageCheck className="w-4 h-4 shrink-0" />
            <span>{purchaseToast}</span>
          </div>
        )}

        {errorToast && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-rose-500 text-white font-black text-xs flex items-center gap-2 shadow-md animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorToast}</span>
          </div>
        )}

        {/* 商品陳列網格 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {items.map((item) => {
              const useAllowance = isAllowanceEligible(item);
              const useServerQuest = isServerQuestCoinsEligible(item);
              const effectiveBalance = useServerQuest ? serverCoins : coins;
              const canAfford = useAllowance || effectiveBalance >= item.price;
              const alreadyOwnedCount = (inventory || []).filter(inv => inv.id === item.id).length;

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border flex flex-col justify-between transition-all shadow-sm ${
                    useAllowance
                      ? 'border-emerald-400 dark:border-emerald-500 ring-2 ring-emerald-400/30'
                      : useServerQuest
                      ? 'border-indigo-400 dark:border-indigo-500 ring-2 ring-indigo-400/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-500'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-700 flex items-center justify-center text-2xl shadow-inner shrink-0">
                          {item.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 font-heading">
                              {item.nameZh}
                            </h4>
                            <button
                              type="button"
                              onClick={() => speakEnglish(item.nameEn)}
                              className="text-slate-400 hover:text-emerald-500"
                              title="朗讀英文名稱"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 font-mono">
                            {item.nameEn}
                          </span>
                        </div>
                      </div>

                      {alreadyOwnedCount > 0 && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                          {isZh ? `已擁有 x${alreadyOwnedCount}` : `Owned x${alreadyOwnedCount}`}
                        </span>
                      )}
                      {item.bookTag && !alreadyOwnedCount && (
                        <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 shrink-0">
                          {item.bookTag}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                      {isZh ? item.description : (item.descriptionEn || item.description)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                    {useAllowance ? (
                      <div className="flex items-center gap-1 font-black text-xs text-emerald-600 dark:text-emerald-400">
                        <Ticket className="w-4 h-4 text-emerald-500" />
                        <span>{isZh ? '臨時代金折抵 (0幣)' : 'Quest Allowance (Free)'}</span>
                      </div>
                    ) : (
                      <div className={`flex items-center gap-1 font-mono font-black text-sm ${
                        useServerQuest ? 'text-indigo-600 dark:text-indigo-400' : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        <Coins className={`w-4 h-4 ${useServerQuest ? 'text-indigo-500' : 'text-amber-500'}`} />
                        <span>
                          {item.price} {useServerQuest ? (isZh ? '3D任務幣' : '3D Coins') : (isZh ? '金幣' : 'Coins')}
                        </span>
                      </div>
                    )}

                    <Button3D
                      variant={useAllowance ? 'emerald' : useServerQuest ? (canAfford ? 'indigo' : 'slate') : (canAfford ? 'amber' : 'slate')}
                      size="sm"
                      onClick={() => handleBuyItem(item)}
                      disabled={isBuying || (!useAllowance && !canAfford && isLoggedIn)}
                    >
                      {isBuying
                        ? (isZh ? '處理中...' : 'Buying...')
                        : useAllowance
                        ? (isZh ? '任務兌領' : 'Claim Task')
                        : useServerQuest
                        ? (isZh ? '任務購買' : 'Quest Buy')
                        : (isLoggedIn ? (isZh ? '立即購買' : 'Buy Now') : (isZh ? '登入購買' : 'Log In'))}
                    </Button3D>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 底部按鈕 */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 text-center shrink-0">
          <Button3D variant="slate" size="sm" onClick={onClose} className="w-full sm:w-auto">
            {isZh ? '離開商店' : 'Leave Shop'}
          </Button3D>
        </div>
      </div>
    </div>
  );
};
