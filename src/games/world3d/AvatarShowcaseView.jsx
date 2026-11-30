import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, Moon, Sun, Shuffle, Footprints, Armchair, Sparkles, Compass } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { TOWN_ITEMS } from '../town/townData';
import {
  AVATAR_BODIES,
  AVATAR_SKINS,
  AVATAR_HAIRS,
  AVATAR_HAIR_COLORS,
  AVATAR_TOPS,
  AVATAR_BOTTOMS,
  AVATAR_SETS,
  DEFAULT_AVATAR_OUTFIT
} from './avatarCatalog';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';

const ITEM_BY_ID = new Map(TOWN_ITEMS.map((it) => [it.id, it]));

/**
 * Local 3D Paper-Doll Avatar Showcase (?view=avatar-preview) — Batch 3B.
 * Pure client-side turntable preview for testing all 4 bodies, 4 skins,
 * 11 hairstyles/headpieces, 11 tops, 11 bottoms, and 4 themed sets.
 */
export const AvatarShowcaseView = ({ onBack, onOpenTown3D }) => {
  const { lang, setLang } = useI18n();
  const isZh = lang !== 'en';
  const { isDark, toggleTheme } = useTheme();

  const [outfit, setOutfit] = useState(DEFAULT_AVATAR_OUTFIT);
  const [activeTab, setActiveTab] = useState('sets'); // 'sets' | 'body' | 'hair' | 'top' | 'bottom'
  const [pose, setPose] = useState('walk'); // 'idle' | 'walk' | 'sit'
  const [autoSpin, setAutoSpin] = useState(true);

  const mountRef = useRef(null);
  const dollHolderRef = useRef(null);
  const poseRef = useRef(pose);
  poseRef.current = pose;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const lightsRef = useRef(null);

  // Initialize Three.js turntable stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const darkInit = isDarkRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkInit ? 0x0f172a : 0xe0f2fe);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      50
    );
    camera.position.set(0, 1.55, 3.6);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, darkInit ? 0.85 : 1.1);
    const dir = new THREE.DirectionalLight(0xffffff, darkInit ? 1.0 : 1.25);
    dir.position.set(2.5, 4.5, 3.5);
    scene.add(hemi, dir);
    lightsRef.current = { scene, hemi, dir };

    // Turntable plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.18, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 })
    );
    plinth.position.y = -0.07;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.02, 24),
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
      yaw += (x - lastX) * 0.012;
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
        const curPose = poseRef.current;
        if (curPose === 'walk') {
          walkPhase += dt * 8;
          doll.position.y = Math.abs(Math.sin(walkPhase)) * 0.04;
          animatePaperDollLimbs(doll, { isMoving: true, walkPhase, isSeated: false });
        } else if (curPose === 'sit') {
          doll.position.y = -0.18;
          animatePaperDollLimbs(doll, { isSeated: true });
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

  // Sync theme lighting
  useEffect(() => {
    const l = lightsRef.current;
    if (!l) return;
    l.scene.background = new THREE.Color(isDark ? 0x0f172a : 0xe0f2fe);
    l.hemi.intensity = isDark ? 0.85 : 1.1;
    l.dir.intensity = isDark ? 1.0 : 1.25;
  }, [isDark]);

  // Rebuild doll on outfit change
  useEffect(() => {
    const holder = dollHolderRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
    const doll = createPaperDollAvatar(outfit, { useShadowDisc: true, castShadow: false });
    holder.add(doll);
  }, [outfit]);

  const randomizeOutfit = () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    setOutfit({
      body: pick(AVATAR_BODIES),
      skin: pick(AVATAR_SKINS),
      hair: pick(AVATAR_HAIRS),
      hairColor: pick(AVATAR_HAIR_COLORS),
      top: pick(AVATAR_TOPS),
      bottom: pick(AVATAR_BOTTOMS)
    });
  };

  const renderRecipe = (recipe) => {
    if (!recipe || recipe.length === 0) return null;
    return (
      <div className="mt-1.5 flex flex-wrap gap-1">
        {recipe.map((r) => {
          const item = ITEM_BY_ID.get(r.itemId);
          const label = item ? (isZh ? item.name_zh : item.name_en) : r.itemId;
          return (
            <span
              key={r.itemId}
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-100/90 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200"
            >
              {item?.icon || '📦'} {label} ×{r.count}
            </span>
          );
        })}
      </div>
    );
  };

  const tabs = useMemo(() => [
    { id: 'sets', zh: '主題套裝', en: 'Sets' },
    { id: 'body', zh: '身形膚色', en: 'Body' },
    { id: 'hair', zh: '髮型頭飾', en: 'Hair' },
    { id: 'top', zh: '上衣', en: 'Tops' },
    { id: 'bottom', zh: '下身', en: 'Bottoms' }
  ], []);

  const tierBadge = (tier) => {
    if (tier === 'free') {
      return (
        <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          {isZh ? '免費' : 'Free'}
        </span>
      );
    }
    if (tier === 'set') {
      return (
        <span className="rounded-full bg-purple-100 dark:bg-purple-900/40 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
          {isZh ? '套裝' : 'Set'}
        </span>
      );
    }
    return (
      <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
        {isZh ? '單品解鎖' : 'Unlock'}
      </span>
    );
  };

  return (
    <div className="flex h-screen w-full flex-col bg-sky-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-hidden">
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-3 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isZh ? '返回' : 'Back'}</span>
          </button>
          <h1 className="truncate text-sm sm:text-base font-extrabold tracking-tight">
            {isZh ? '🎨 紙娃娃 3D 造型預覽室' : '🎨 3D Paper-Doll Avatar Studio'}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenTown3D && (
            <button
              type="button"
              onClick={onOpenTown3D}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isZh ? '進 3D 小鎮' : 'Enter 3D Town'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setLang(isZh ? 'en' : 'zh-TW')}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
          >
            {isZh ? 'EN' : '中'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-800"
            aria-label={isZh ? '切換日夜主題' : 'Toggle theme'}
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
          </button>
        </div>
      </header>

      {/* Main Split: 3D Turntable + Selector */}
      <div className="flex flex-1 flex-col sm:flex-row min-h-0">
        {/* Left/Top 3D Stage */}
        <div className="relative h-[42vh] sm:h-auto sm:flex-1">
          <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing touch-none" />

          {/* Floating Stage Controls */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-2xl border border-white/40 bg-white/80 px-2.5 py-1.5 shadow-lg backdrop-blur-md dark:border-slate-700/60 dark:bg-slate-900/80">
            <button
              type="button"
              onClick={() => setPose(pose === 'walk' ? 'idle' : 'walk')}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                pose === 'walk' ? 'bg-sky-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              {isZh ? '踏步' : 'Walk'}
            </button>
            <button
              type="button"
              onClick={() => setPose(pose === 'sit' ? 'idle' : 'sit')}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                pose === 'sit' ? 'bg-sky-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Armchair className="h-3.5 w-3.5" />
              {isZh ? '坐姿' : 'Sit'}
            </button>
            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                autoSpin ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isZh ? '旋轉' : 'Spin'}
            </button>
            <button
              type="button"
              onClick={randomizeOutfit}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-amber-400"
            >
              <Shuffle className="h-3.5 w-3.5" />
              {isZh ? '隨機' : 'Random'}
            </button>
          </div>
        </div>

        {/* Right/Bottom Catalog Panel */}
        <aside className="flex flex-1 sm:flex-none sm:w-[400px] lg:w-[440px] flex-col border-t sm:border-t-0 sm:border-l border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-900/95 min-h-0">
          {/* Category Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-slate-200 p-2 dark:border-slate-800 shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isZh ? tab.zh : tab.en}
              </button>
            ))}
          </div>

          {/* Options List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {activeTab === 'sets' && (
              <div className="space-y-2.5">
                {AVATAR_SETS.map((s) => {
                  const active =
                    outfit.hair === s.hairId && outfit.top === s.topId && outfit.bottom === s.bottomId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setOutfit((prev) => ({
                          ...prev,
                          hair: s.hairId,
                          top: s.topId,
                          bottom: s.bottomId
                        }))
                      }
                      className={`w-full rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-sky-500 bg-sky-50/80 dark:border-sky-400 dark:bg-sky-900/30'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">
                          {s.icon} {isZh ? s.nameZh : s.nameEn}
                        </span>
                        {tierBadge('set')}
                      </div>
                      {renderRecipe(s.recipe)}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'body' && (
              <div className="space-y-4">
                <div>
                  <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isZh ? '身形 (免費 4 選 1)' : 'Body Type (4 Free)'}
                  </h2>
                  <div className="grid grid-cols-2 gap-2">
                    {AVATAR_BODIES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setOutfit((prev) => ({ ...prev, body: b.id }))}
                        className={`rounded-xl border p-2.5 text-left text-xs font-bold transition ${
                          outfit.body === b.id
                            ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                        }`}
                      >
                        {isZh ? b.nameZh : b.nameEn}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isZh ? '膚色 (免費 4 色)' : 'Skin Tone (4 Free)'}
                  </h2>
                  <div className="grid grid-cols-2 gap-2">
                    {AVATAR_SKINS.map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => setOutfit((prev) => ({ ...prev, skin: sk.id }))}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition ${
                          outfit.skin === sk.id
                            ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: sk.hex }}
                        />
                        {isZh ? sk.nameZh : sk.nameEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'hair' && (
              <div className="space-y-4">
                <div>
                  <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isZh ? '基礎髮色' : 'Hair Color'}
                  </h2>
                  <div className="grid grid-cols-4 gap-2">
                    {AVATAR_HAIR_COLORS.map((hc) => (
                      <button
                        key={hc.id}
                        type="button"
                        onClick={() => setOutfit((prev) => ({ ...prev, hairColor: hc.id }))}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold transition ${
                          outfit.hairColor === hc.id
                            ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-black/20"
                          style={{ backgroundColor: hc.hex }}
                        />
                        <span className="truncate max-w-full">{isZh ? hc.nameZh : hc.nameEn}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {AVATAR_HAIRS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setOutfit((prev) => ({ ...prev, hair: h.id }))}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        outfit.hair === h.id
                          ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                          : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span>{isZh ? h.nameZh : h.nameEn}</span>
                        {tierBadge(h.tier)}
                      </div>
                      {renderRecipe(h.recipe)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'top' && (
              <div className="space-y-2">
                {AVATAR_TOPS.map((top) => (
                  <button
                    key={top.id}
                    type="button"
                    onClick={() => setOutfit((prev) => ({ ...prev, top: top.id }))}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      outfit.top === top.id
                        ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                        : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-4 w-4 rounded border border-black/15 shrink-0"
                          style={{ backgroundColor: top.primary }}
                        />
                        {isZh ? top.nameZh : top.nameEn}
                      </span>
                      {tierBadge(top.tier)}
                    </div>
                    {renderRecipe(top.recipe)}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'bottom' && (
              <div className="space-y-2">
                {AVATAR_BOTTOMS.map((bot) => (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => setOutfit((prev) => ({ ...prev, bottom: bot.id }))}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      outfit.bottom === bot.id
                        ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-900/30'
                        : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-4 w-4 rounded border border-black/15 shrink-0"
                          style={{ backgroundColor: bot.primary }}
                        />
                        {isZh ? bot.nameZh : bot.nameEn}
                      </span>
                      {tierBadge(bot.tier)}
                    </div>
                    {renderRecipe(bot.recipe)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
