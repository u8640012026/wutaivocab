import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import confetti from 'canvas-confetti';
import {
  X, Sparkles, Lock, CheckCircle2, Footprints, RotateCcw,
  Shirt, Scissors, User, Layers, ShoppingBag, RefreshCw
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';
import { soundEngine } from '../../services/audio';
import { TOWN_ITEMS } from './townData';
import {
  AVATAR_BODIES,
  AVATAR_SKINS,
  AVATAR_HAIRS,
  AVATAR_HAIR_COLORS,
  AVATAR_TOPS,
  AVATAR_BOTTOMS,
  AVATAR_SETS,
  isPartUnlocked,
  isSetUnlocked,
  isOutfitFullyUnlocked,
  sanitizeOutfitToUnlocked,
  getRecipeInventoryStatus
} from '../world3d/avatarCatalog';
import { createPaperDollAvatar, animatePaperDollLimbs } from '../world3d/avatarBuilder3D';

const ITEM_BY_ID = new Map(TOWN_ITEMS.map((it) => [it.id, it]));

/**
 * Interactive Home Wardrobe & 3D Mirror Modal (Batch 3C).
 * - Strictly opened inside Student's Cozy Home (2D HomeScene or 3D wutai_home_indoor).
 * - Unlimited free local 360° + walking try-on (zero network packets).
 * - Unlocks singles & themed sets by atomically consuming shared backpack items.
 * - Commits today's outfit once per Asia/Taipei day (resets 00:00 Taipei) & carries over across days.
 */
export const WardrobeModal = ({ onClose, onOutfitCommitted }) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { isDark } = useTheme();
  const {
    inventory,
    avatarWardrobe,
    committedOutfit,
    hasCommittedOutfitToday,
    unlockAvatarOption,
    commitDailyOutfit,
    isLoggedIn
  } = useStudent();

  const [previewOutfit, setPreviewOutfit] = useState(() => committedOutfit);
  const [activeTab, setActiveTab] = useState('sets'); // 'sets' | 'body' | 'hair' | 'top' | 'bottom'
  const [isWalking, setIsWalking] = useState(true);
  const [autoSpin, setAutoSpin] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [toast, setToast] = useState(null); // { type: 'ok'|'err', msg }

  const mountRef = useRef(null);
  const dollHolderRef = useRef(null);
  const isWalkingRef = useRef(isWalking);
  isWalkingRef.current = isWalking;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const lightsRef = useRef(null);

  const showToast = (msg, type = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sync 3D mirror turntable
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const darkInit = isDarkRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkInit ? 0x0f172a : 0xf0f9ff);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40
    );
    camera.position.set(0, 1.52, 3.45);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, darkInit ? 0.9 : 1.15);
    const dir = new THREE.DirectionalLight(0xffffff, darkInit ? 1.0 : 1.25);
    dir.position.set(2.4, 4.2, 3.4);
    scene.add(hemi, dir);
    lightsRef.current = { scene, hemi, dir };

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.12, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 })
    );
    plinth.position.y = -0.07;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 0.98, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    const holder = new THREE.Group();
    scene.add(holder);
    dollHolderRef.current = holder;

    let yaw = 0.35;
    let dragging = false;
    let lastX = 0;

    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const x = e.clientX ?? e.touches?.[0]?.clientX ?? lastX;
      yaw += (x - lastX) * 0.014;
      lastX = x;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let walkPhase = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!dragging && autoSpinRef.current) {
        yaw += dt * 0.55;
      }
      holder.rotation.y = yaw;

      const doll = holder.children[0];
      if (doll) {
        if (isWalkingRef.current) {
          walkPhase += dt * 8.2;
          doll.position.y = Math.abs(Math.sin(walkPhase)) * 0.045;
          animatePaperDollLimbs(doll, { isMoving: true, walkPhase, isSeated: false });
        } else {
          doll.position.y = 0;
          animatePaperDollLimbs(doll, { isMoving: false, isSeated: false });
        }
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  useEffect(() => {
    const l = lightsRef.current;
    if (!l) return;
    l.scene.background = new THREE.Color(isDark ? 0x0f172a : 0xf0f9ff);
    l.hemi.intensity = isDark ? 0.9 : 1.15;
    l.dir.intensity = isDark ? 1.0 : 1.25;
  }, [isDark]);

  useEffect(() => {
    const holder = dollHolderRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
    const doll = createPaperDollAvatar(previewOutfit, { useShadowDisc: true, castShadow: false });
    holder.add(doll);
  }, [previewOutfit]);

  const previewAllUnlocked = useMemo(
    () => isOutfitFullyUnlocked(previewOutfit, avatarWardrobe),
    [previewOutfit, avatarWardrobe]
  );

  const handleUnlock = async (unlockType, targetId, label, equipPatch) => {
    if (busyKey) return;
    if (!isLoggedIn) {
      showToast(isZh ? '請先登入座號才能解鎖並保存造型！' : 'Please log in first to unlock & save!', 'err');
      return;
    }
    soundEngine.click();
    setBusyKey(`${unlockType}:${targetId}`);
    try {
      const res = await unlockAvatarOption({ unlockType, targetId });
      if (res?.ok) {
        soundEngine.win();
        try {
          confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
        } catch {}
        if (equipPatch) {
          setPreviewOutfit((prev) => ({ ...prev, ...equipPatch }));
        }
        showToast(
          isZh
            ? `✨ 已永久解鎖「${label}」！已試穿於更衣鏡。`
            : `✨ Unlocked "${label}" permanently!`
        );
      } else {
        soundEngine.wrong();
        showToast(
          res?.error === 'insufficient_items'
            ? (isZh ? '背包所需道具數量不足，快去小鎮商店採買吧！' : 'Not enough backpack items yet!')
            : (res?.error || (isZh ? '解鎖失敗，請稍後再試' : 'Unlock failed')),
          'err'
        );
      }
    } finally {
      setBusyKey('');
    }
  };

  const handleCommitOutfit = async () => {
    if (busyKey || hasCommittedOutfitToday || !previewAllUnlocked) return;
    if (!isLoggedIn) {
      showToast(isZh ? '請先登入座號才能確定今日穿搭！' : 'Please log in first!', 'err');
      return;
    }
    soundEngine.click();
    setBusyKey('commit');
    try {
      const res = await commitDailyOutfit(previewOutfit);
      if (res?.ok) {
        soundEngine.win();
        try {
          confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
        } catch {}
        onOutfitCommitted?.(res.committedOutfit || previewOutfit, res.committedCode);
        showToast(
          isZh
            ? '🎉 已確定今日穿搭並同步至小鎮！（明日台灣時間 00:00 重置）'
            : '🎉 Today’s outfit committed & synced! (Resets 00:00 Taipei)'
        );
      } else {
        soundEngine.wrong();
        showToast(
          res?.error === 'already_committed_today'
            ? (isZh ? '今日已完成 1 次穿搭鎖定，明日 00:00 重置後可再更換！' : 'Already committed today! Resets at 00:00 Taipei.')
            : res?.error === 'part_locked'
            ? (isZh ? '預覽包含未解鎖單品，請先解鎖！' : 'Preview contains locked items!')
            : (res?.error || (isZh ? '同步穿搭失敗' : 'Commit failed')),
          'err'
        );
      }
    } finally {
      setBusyKey('');
    }
  };

  const renderRecipeRow = (recipe) => {
    if (!recipe || recipe.length === 0) return null;
    const status = getRecipeInventoryStatus(recipe, inventory);
    return {
      canCraft: status.canCraft,
      node: (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {status.rows.map((r) => {
            const item = ITEM_BY_ID.get(r.itemId);
            const label = item ? (isZh ? item.nameZh : item.nameEn) : r.itemId;
            return (
              <span
                key={r.itemId}
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                  r.ok
                    ? 'bg-emerald-100/90 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-50/90 dark:bg-slate-800 border-amber-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span>{item?.icon || '🏺'}</span>
                <span>{label}</span>
                <span className="font-mono font-black">({r.have}/{r.need})</span>
              </span>
            );
          })}
        </div>
      )
    };
  };

  const tabs = useMemo(() => [
    { id: 'sets', icon: Layers, zh: '主題套裝', en: 'Sets' },
    { id: 'body', icon: User, zh: '身形膚色', en: 'Body' },
    { id: 'hair', icon: Scissors, zh: '髮型頭飾', en: 'Hair' },
    { id: 'top', icon: Shirt, zh: '上衣', en: 'Tops' },
    { id: 'bottom', icon: ShoppingBag, zh: '下身', en: 'Bottoms' }
  ], []);

  const renderSinglePartList = (list, slotKey, unlockType) => (
    <div className="space-y-2">
      {list.map((entry) => {
        const unlocked = isPartUnlocked(entry.id, avatarWardrobe);
        const selected = previewOutfit[slotKey] === entry.id;
        const recipeInfo = !unlocked && entry.tier === 'unlockable' ? renderRecipeRow(entry.recipe) : null;
        const parentSet = entry.tier === 'set' ? AVATAR_SETS.find((s) => s.id === entry.setId) : null;

        return (
          <div
            key={entry.id}
            onClick={() => {
              soundEngine.click();
              setPreviewOutfit((prev) => ({ ...prev, [slotKey]: entry.id }));
            }}
            className={`rounded-2xl border p-2.5 transition-all cursor-pointer ${
              selected
                ? 'border-sky-500 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/50 ring-2 ring-sky-400/25'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/60 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {entry.primary && (
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: entry.primary }}
                  />
                )}
                <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                  {isZh ? entry.nameZh : entry.nameEn}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {unlocked ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    {entry.tier === 'free' ? (isZh ? '免費' : 'Free') : (isZh ? '已擁有' : 'Owned')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
                    <Lock className="w-3 h-3" />
                    {isZh ? '未解鎖' : 'Locked'}
                  </span>
                )}
              </div>
            </div>

            {recipeInfo && (
              <div className="mt-1.5 flex items-end justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-0">{recipeInfo.node}</div>
                <button
                  type="button"
                  disabled={!recipeInfo.canCraft || Boolean(busyKey)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleUnlock(unlockType, entry.id, isZh ? entry.nameZh : entry.nameEn, { [slotKey]: entry.id });
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition shrink-0 ${
                    recipeInfo.canCraft
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer active:scale-95'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {busyKey === `${unlockType}:${entry.id}`
                    ? (isZh ? '解鎖中...' : 'Unlocking...')
                    : (isZh ? '消耗道具解鎖' : 'Unlock')}
                </button>
              </div>
            )}

            {!unlocked && parentSet && (
              <div className="mt-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                {isZh
                  ? `於「主題套裝」分頁解鎖 ${parentSet.icon} ${parentSet.nameZh} 後即可單穿或配對`
                  : `Unlock via "${parentSet.nameEn}" in Sets tab`}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
    >
      <div className="w-full max-w-4xl h-[92dvh] sm:h-[86vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border-2 border-sky-400/70 dark:border-sky-600/70 overflow-hidden flex flex-col animate-scaleUp">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-sky-600 via-indigo-600 to-teal-600 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center text-xl shrink-0">🪞</span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-heading font-black truncate">
                {isZh ? '家中互動更衣室 • 3D 魔鏡試穿' : 'Home Wardrobe • 3D Mirror'}
              </h3>
              <p className="hidden sm:block text-[11px] font-bold text-sky-100 truncate">
                {isZh
                  ? '家內可無限次免費試穿（不發廣播）；每日台灣時間 00:00 可確定今日出門穿搭 1 次'
                  : 'Try on infinitely at home (local only); commit 1 town outfit per day (resets 00:00 Taipei)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer shrink-0"
            title={isZh ? '關閉更衣室' : 'Close Wardrobe'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`mx-3 mt-2 px-3 py-2 rounded-2xl text-xs font-black text-white flex items-center gap-2 shadow-md shrink-0 ${
              toast.type === 'err' ? 'bg-rose-600' : 'bg-emerald-600'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{toast.msg}</span>
          </div>
        )}

        {/* Main Split: 3D Mirror + Catalog */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0">
          {/* 3D Mirror Stage */}
          <div className="relative h-[34vh] sm:h-auto sm:w-[44%] bg-sky-50 dark:bg-slate-950 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 shrink-0">
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

            {/* Status Pill */}
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black backdrop-blur-md border shadow-sm ${
                previewAllUnlocked
                  ? 'bg-emerald-500/85 border-emerald-200 text-white'
                  : 'bg-amber-500/90 border-amber-200 text-white'
              }`}>
                {previewAllUnlocked
                  ? (isZh ? '✓ 可確定穿搭' : '✓ Unlocked')
                  : (isZh ? '👀 試穿預覽（含未解鎖）' : '👀 Preview (Locked parts)')}
              </span>
              <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-slate-900/60 text-white text-[10px] font-bold backdrop-blur-md">
                {isZh ? '拖曳可 360° 旋轉' : 'Drag 360°'}
              </span>
            </div>

            {/* Turntable Controls */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-2xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200 dark:border-slate-700 px-2 py-1 shadow-lg">
              <button
                type="button"
                onClick={() => setIsWalking((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-black cursor-pointer ${
                  isWalking ? 'bg-sky-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>{isZh ? '快樂踏步' : 'Walk'}</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoSpin((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-black cursor-pointer ${
                  autoSpin ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isZh ? '360°' : 'Spin'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.click();
                  setPreviewOutfit(sanitizeOutfitToUnlocked(committedOutfit, avatarWardrobe));
                }}
                className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-black text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                title={isZh ? '還原為上次已確定穿搭' : 'Reset to committed outfit'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">{isZh ? '還原' : 'Reset'}</span>
              </button>
            </div>
          </div>

          {/* Right/Bottom Selector Panel */}
          <div className="flex-1 flex flex-col min-h-0">
            {/* Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none p-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 shrink-0">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => { soundEngine.click(); setActiveTab(tab.id); }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 cursor-pointer transition ${
                      active
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{isZh ? tab.zh : tab.en}</span>
                  </button>
                );
              })}
            </div>

            {/* Catalog List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {activeTab === 'sets' && (
                <div className="space-y-2.5">
                  {AVATAR_SETS.map((s) => {
                    const unlocked = isSetUnlocked(s, avatarWardrobe);
                    const active = previewOutfit.hair === s.hairId && previewOutfit.top === s.topId && previewOutfit.bottom === s.bottomId;
                    const recipeInfo = !unlocked ? renderRecipeRow(s.recipe) : null;

                    return (
                      <div
                        key={s.id}
                        onClick={() => {
                          soundEngine.click();
                          setPreviewOutfit((prev) => ({
                            ...prev,
                            hair: s.hairId,
                            top: s.topId,
                            bottom: s.bottomId
                          }));
                        }}
                        className={`rounded-2xl border p-3 transition-all cursor-pointer ${
                          active
                            ? 'border-sky-500 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/50 ring-2 ring-sky-400/25'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                            {s.icon} {isZh ? s.nameZh : s.nameEn}
                          </span>
                          {unlocked ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              {isZh ? '已擁有套裝' : 'Owned'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-purple-100 dark:bg-purple-950 px-2 py-0.5 text-[10px] font-black text-purple-700 dark:text-purple-300 shrink-0">
                              <Lock className="w-3 h-3" />
                              {isZh ? '主題套裝' : 'Set'}
                            </span>
                          )}
                        </div>

                        {recipeInfo && (
                          <div className="mt-2 flex items-end justify-between gap-2 flex-wrap">
                            <div className="flex-1 min-w-0">{recipeInfo.node}</div>
                            <button
                              type="button"
                              disabled={!recipeInfo.canCraft || Boolean(busyKey)}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUnlock('set', s.id, isZh ? s.nameZh : s.nameEn, {
                                  hair: s.hairId,
                                  top: s.topId,
                                  bottom: s.bottomId
                                });
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition shrink-0 ${
                                recipeInfo.canCraft
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer active:scale-95'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {busyKey === `set:${s.id}`
                                ? (isZh ? '解鎖中...' : 'Unlocking...')
                                : (isZh ? '消耗道具解鎖套裝' : 'Unlock Set')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'body' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="mb-2 text-xs font-black text-slate-500 dark:text-slate-400">
                      {isZh ? '身形 (免費 4 選 1)' : 'Body Type (4 Free)'}
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {AVATAR_BODIES.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => { soundEngine.click(); setPreviewOutfit((p) => ({ ...p, body: b.id })); }}
                          className={`rounded-xl border p-2.5 text-left text-xs font-black cursor-pointer transition ${
                            previewOutfit.body === b.id
                              ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isZh ? b.nameZh : b.nameEn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="mb-2 text-xs font-black text-slate-500 dark:text-slate-400">
                      {isZh ? '膚色 (免費 4 色)' : 'Skin Tone (4 Free)'}
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {AVATAR_SKINS.map((sk) => (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => { soundEngine.click(); setPreviewOutfit((p) => ({ ...p, skin: sk.id })); }}
                          className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-black cursor-pointer transition ${
                            previewOutfit.skin === sk.id
                              ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: sk.hex }} />
                          <span>{isZh ? sk.nameZh : sk.nameEn}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'hair' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="mb-2 text-xs font-black text-slate-500 dark:text-slate-400">
                      {isZh ? '基礎髮色' : 'Hair Color'}
                    </h4>
                    <div className="grid grid-cols-4 gap-2">
                      {AVATAR_HAIR_COLORS.map((hc) => (
                        <button
                          key={hc.id}
                          type="button"
                          onClick={() => { soundEngine.click(); setPreviewOutfit((p) => ({ ...p, hairColor: hc.id })); }}
                          className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-black cursor-pointer transition ${
                            previewOutfit.hairColor === hc.id
                              ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full border border-black/20" style={{ backgroundColor: hc.hex }} />
                          <span className="truncate max-w-full">{isZh ? hc.nameZh : hc.nameEn}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {renderSinglePartList(AVATAR_HAIRS, 'hair', 'hair')}
                </div>
              )}

              {activeTab === 'top' && renderSinglePartList(AVATAR_TOPS, 'top', 'top')}
              {activeTab === 'bottom' && renderSinglePartList(AVATAR_BOTTOMS, 'bottom', 'bottom')}
            </div>
          </div>
        </div>

        {/* Footer Action Bar (Mobile-safe) */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 min-w-0 truncate">
            {hasCommittedOutfitToday
              ? (isZh ? '🔒 今日已鎖定出門穿搭（台灣 00:00 重置）' : '🔒 Committed today (resets 00:00 Taipei)')
              : !previewAllUnlocked
              ? (isZh ? '⚠️ 預覽含未解鎖項目，解鎖後才可確定' : '⚠️ Unlock previewed items to commit')
              : (isZh ? '✨ 今日剩餘 1 次確定機會（跨日未改將沿用）' : '✨ 1 daily commit left (persists across days)')}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer"
            >
              {isZh ? '收起鏡子' : 'Close'}
            </button>
            <button
              type="button"
              disabled={hasCommittedOutfitToday || !previewAllUnlocked || busyKey === 'commit'}
              onClick={handleCommitOutfit}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition ${
                hasCommittedOutfitToday
                  ? 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-400 cursor-not-allowed'
                  : !previewAllUnlocked
                  ? 'bg-amber-200 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 cursor-not-allowed'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white cursor-pointer active:scale-95'
              }`}
            >
              {hasCommittedOutfitToday ? <Lock className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>
                {busyKey === 'commit'
                  ? (isZh ? '同步中...' : 'Saving...')
                  : hasCommittedOutfitToday
                  ? (isZh ? '今日已確定' : 'Committed')
                  : (isZh ? '確定今日穿搭' : 'Commit Outfit')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WardrobeModal;
