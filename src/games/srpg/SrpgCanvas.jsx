import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIRS,
  DIR_DELTA,
  computeBoardLayout,
  getDirectionBetween,
  inBounds,
  screenToTile,
  tileCenter,
  tileDiamondPoints,
  tileKey
} from './isoMath.js';
import { SRPG_ASSETS } from './srpgAssetManifest.js';

function drawDiamond(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();
}

function getIsoFacingArrows(col, row, layout) {
  const ctr = tileCenter(col, row, layout);
  const out = {};
  for (const dir of DIRS) {
    const d = DIR_DELTA[dir];
    const adj = tileCenter(col + d.dc, row + d.dr, layout);
    const vx = adj.x - ctr.x;
    const vy = adj.y - ctr.y;
    const ux = ((d.dc + d.dr) * layout.tw) / 2;
    const uy = ((d.dr - d.dc) * layout.th) / 2;
    out[dir] = {
      hitCenter: { x: ctr.x + vx * 0.74, y: ctr.y + vy * 0.74 },
      poly: [
        { x: ctr.x + vx * 0.96, y: ctr.y + vy * 0.96 },
        { x: ctr.x + vx * 0.56 - ux * 0.25, y: ctr.y + vy * 0.56 - uy * 0.25 },
        { x: ctr.x + vx * 0.65, y: ctr.y + vy * 0.65 },
        { x: ctr.x + vx * 0.56 + ux * 0.25, y: ctr.y + vy * 0.56 + uy * 0.25 }
      ]
    };
  }
  return out;
}

function findUnitByVisualSprite(sx, sy, state, layout) {
  const ordered = [...state.units]
    .filter((u) => u.hp > 0)
    .sort((a, b) => b.col + b.row - (a.col + a.row));
  for (const u of ordered) {
    const ctr = tileCenter(u.col, u.row, layout);
    const drawH = layout.tw * 1.16 * (u.scale || 1);
    const hitW = layout.tw * 0.56 * (u.scale || 1);
    const footY = ctr.y + layout.th * 0.08;
    if (
      sx >= ctr.x - hitW / 2 &&
      sx <= ctr.x + hitW / 2 &&
      sy >= footY - drawH &&
      sy <= footY + layout.th * 0.12
    ) {
      return u;
    }
  }
  return null;
}

export const SrpgCanvas = ({
  state,
  isDark = false,
  reachableMap,
  moveAttackPreviewMap,
  inspectedMoveMap,
  inspectedUnitTeam,
  targetInfo,
  cursorTile,
  previewTile,
  activeEffects = [],
  onHoverTile,
  onTileActivate,
  onTouchPreviewTile,
  onSelectFacing
}) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 960, height: 540 });
  const imagesRef = useRef({ bg: null, sprites: {}, poses: {} });
  const particlesRef = useRef(
    Array.from({ length: 18 }, (_, i) => ({
      x: (i * 0.061) % 1,
      y: (i * 0.083) % 0.62,
      speed: 0.008 + (i % 5) * 0.003,
      phase: i * 1.1,
      size: 1.8 + (i % 3) * 1.1
    }))
  );
  const fxStateRef = useRef([]);
  const moveAnimRef = useRef(new Map());

  // Sync incoming activeEffects into local animated particles/banners & walk paths
  useEffect(() => {
    if (!Array.isArray(activeEffects) || activeEffects.length === 0) return;
    const now = performance.now();
    const combatFx = [];
    for (let idx = 0; idx < activeEffects.length; idx += 1) {
      const ev = activeEffects[idx];
      if (ev.type === 'move' && ev.unitId && Array.isArray(ev.path) && ev.path.length > 1) {
        moveAnimRef.current.set(ev.unitId, {
          path: ev.path,
          startMs: now,
          msPerStep: 135
        });
      } else {
        const isCounter = ev.type === 'counter';
        const isSecondSwing = ev.type === 'attack' && ev.swingIndex === 1;
        const startOffset = isCounter ? 760 : ev.type === 'heal' ? idx * 80 : 0;
        const popupDelayMs =
          ev.type === 'attack'
            ? isSecondSwing
              ? 440
              : ev.totalSwings > 1
              ? 230
              : 140
            : isCounter
            ? 120
            : 0;
        combatFx.push({
          ...ev,
          startMs: now + startOffset,
          popupDelayMs,
          durationMs: ev.type === 'heal' ? 900 : 880
        });
      }
    }
    if (combatFx.length > 0) {
      fxStateRef.current = [
        ...fxStateRef.current.filter((f) => now - f.startMs < f.durationMs),
        ...combatFx
      ];
    }
  }, [activeEffects]);

  // Preload background & 20 sprite WebPs once
  useEffect(() => {
    let alive = true;
    const bgImg = new Image();
    bgImg.onload = () => {
      if (alive) imagesRef.current.bg = bgImg;
    };
    bgImg.src = SRPG_ASSETS.background;

    for (const [roleId, dirs] of Object.entries(SRPG_ASSETS.sprites)) {
      if (!imagesRef.current.sprites[roleId]) imagesRef.current.sprites[roleId] = {};
      for (const [dir, meta] of Object.entries(dirs)) {
        const img = new Image();
        img.onload = () => {
          if (alive) imagesRef.current.sprites[roleId][dir] = img;
        };
        img.src = meta.url;
      }
    }

    for (const [roleId, poseMap] of Object.entries(SRPG_ASSETS.poses || {})) {
      if (!imagesRef.current.poses[roleId]) imagesRef.current.poses[roleId] = {};
      for (const [poseName, dirs] of Object.entries(poseMap)) {
        if (!imagesRef.current.poses[roleId][poseName]) {
          imagesRef.current.poses[roleId][poseName] = {};
        }
        for (const [dir, meta] of Object.entries(dirs)) {
          const img = new Image();
          img.onload = () => {
            if (alive) imagesRef.current.poses[roleId][poseName][dir] = img;
          };
          img.src = meta.url;
        }
      }
    }
    return () => {
      alive = false;
    };
  }, []);

  // Measure container cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const isMobilePortrait = size.width < 640 && size.height >= size.width;
  const layout = useMemo(
    () => computeBoardLayout(size.width, size.height, state.cols, state.rows, isMobilePortrait),
    [size.width, size.height, state.cols, state.rows, isMobilePortrait]
  );

  // Latest props ref for smooth 60fps requestAnimationFrame loop
  const renderDataRef = useRef({});
  renderDataRef.current = {
    state,
    layout,
    size,
    isDark,
    reachableMap,
    moveAttackPreviewMap,
    inspectedMoveMap,
    inspectedUnitTeam,
    targetInfo,
    cursorTile,
    previewTile
  };

  useEffect(() => {
    let rafId = 0;
    const draw = (now) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const {
        state: st,
        layout: lay,
        size: sz,
        isDark: darkMode,
        reachableMap: reachMap,
        moveAttackPreviewMap: previewMap,
        inspectedMoveMap: inspMap,
        inspectedUnitTeam: inspTeam,
        targetInfo: tgtInfo,
        cursorTile: curTile,
        previewTile: pvwTile
      } = renderDataRef.current;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(sz.width * dpr);
      const targetH = Math.round(sz.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, sz.width, sz.height);

      // Active VFX filter + camera punch
      fxStateRef.current = fxStateRef.current.filter((f) => now - f.startMs < f.durationMs + 200);
      let shakeX = 0;
      let shakeY = 0;
      let camScale = 1;
      for (const fx of fxStateRef.current) {
        const elapsed = now - fx.startMs;
        if (elapsed >= 0 && elapsed < 360 && (fx.type === 'attack' || fx.type === 'counter')) {
          const decay = 1 - elapsed / 360;
          shakeX += Math.sin(elapsed * 0.08) * 5 * decay;
          shakeY += Math.cos(elapsed * 0.1) * 3.5 * decay;
          camScale = Math.max(camScale, 1 + 0.035 * decay);
        }
      }

      if (camScale > 1 || shakeX !== 0) {
        ctx.translate(sz.width / 2 + shakeX, sz.height / 2 + shakeY);
        ctx.scale(camScale, camScale);
        ctx.translate(-sz.width / 2, -sz.height / 2);
      }

      // 1. Background (cover, no black bars)
      const bgImg = imagesRef.current.bg;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
        const viewAspect = sz.width / sz.height;
        let dw = sz.width;
        let dh = sz.height;
        let dx = 0;
        let dy = 0;
        if (viewAspect > imgAspect) {
          dw = sz.width;
          dh = sz.width / imgAspect;
          dy = (sz.height - dh) * 0.55;
        } else {
          dh = sz.height;
          dw = sz.height * imgAspect;
          dx = (sz.width - dw) * 0.5;
        }
        ctx.drawImage(bgImg, dx, dy, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, sz.height);
        grad.addColorStop(0, darkMode ? '#1e293b' : '#b8d8e8');
        grad.addColorStop(0.45, darkMode ? '#1e3a2f' : '#8db88d');
        grad.addColorStop(1, darkMode ? '#14261c' : '#658b52');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, sz.width, sz.height);
      }

      // Dark mode twilight tint
      if (darkMode) {
        ctx.fillStyle = 'rgba(10, 20, 42, 0.38)';
        ctx.fillRect(0, 0, sz.width, sz.height);
      }

      // Subtle lake shimmer & floating particles (petals in day, fireflies at night)
      for (const p of particlesRef.current) {
        const px = ((p.x + (now * 0.000018 * (p.speed * 100))) % 1) * sz.width;
        const py = p.y * sz.height + Math.sin(now * 0.002 + p.phase) * 5;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = darkMode
          ? `rgba(253, 224, 71, ${0.35 + 0.35 * Math.sin(now * 0.004 + p.phase)})`
          : `rgba(255, 250, 240, ${0.28 + 0.25 * Math.sin(now * 0.003 + p.phase)})`;
        ctx.fill();
      }

      const activeUnit = st.units.find((u) => u.uid === st.activeUid && u.hp > 0);
      const breathAlpha = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin((now / 1200) * Math.PI * 2));

      // 2. Ground tiles + 3. Range overlays (painter's order col + row)
      const tilesOrdered = [];
      for (let sum = 0; sum <= st.cols - 1 + (st.rows - 1); sum += 1) {
        for (let c = 0; c < st.cols; c += 1) {
          const r = sum - c;
          if (r >= 0 && r < st.rows) tilesOrdered.push({ col: c, row: r });
        }
      }

      for (const { col, row } of tilesOrdered) {
        const pts = tileDiamondPoints(col, row, lay);
        const key = tileKey(col, row);
        const isEven = (col + row) % 2 === 0;

        drawDiamond(ctx, pts);
        ctx.fillStyle = darkMode
          ? isEven
            ? 'rgba(34, 84, 61, 0.38)'
            : 'rgba(22, 62, 46, 0.44)'
          : isEven
          ? 'rgba(134, 182, 92, 0.34)'
          : 'rgba(104, 154, 70, 0.38)';
        ctx.fill();
        ctx.strokeStyle = darkMode ? 'rgba(186, 230, 253, 0.22)' : 'rgba(255, 251, 235, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Range paint
        const isMoveOrigin =
          st.phase === 'move' && activeUnit && activeUnit.col === col && activeUnit.row === row;
        const reachInfo = st.phase === 'move' ? reachMap?.get(key) : null;
        const isAtkPreview = st.phase === 'move' && previewMap?.has(key);
        const isTargetAttack =
          st.phase === 'target' &&
          tgtInfo?.attackTiles?.has(key) &&
          (st.selectedActionMode !== 'heal' || tgtInfo?.attackTargets?.some((u) => u.col === col && u.row === row));
        const isTargetHeal =
          st.phase === 'target' &&
          tgtInfo?.healTiles?.has(key) &&
          (st.selectedActionMode === 'heal' || tgtInfo?.healTargets?.some((u) => u.col === col && u.row === row));

        const isPreviewSelected =
          pvwTile && pvwTile.col === col && pvwTile.row === row;
        const isHovered = curTile && curTile.col === col && curTile.row === row;
        const isInspectedMove = inspMap?.has(key) && !reachInfo && !isMoveOrigin;

        if (isInspectedMove) {
          drawDiamond(ctx, pts);
          ctx.fillStyle =
            inspTeam === 'p2' ? 'rgba(168, 85, 247, 0.36)' : 'rgba(6, 182, 212, 0.36)';
          ctx.fill();
          ctx.strokeStyle =
            inspTeam === 'p2' ? 'rgba(216, 180, 254, 0.78)' : 'rgba(103, 232, 249, 0.78)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        if (isMoveOrigin) {
          drawDiamond(ctx, pts);
          ctx.fillStyle = isPreviewSelected
            ? 'rgba(245, 158, 11, 0.72)'
            : 'rgba(245, 158, 11, 0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (reachInfo) {
          drawDiamond(ctx, pts);
          ctx.fillStyle = isPreviewSelected
            ? 'rgba(59, 130, 246, 0.78)'
            : 'rgba(59, 130, 246, 0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(191, 219, 254, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Step number inside blue tile
          const ctr = tileCenter(col, row, lay);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.font = `700 ${Math.max(10, Math.round(lay.th * 0.34))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(reachInfo.steps), ctr.x, ctr.y);
        } else if (isAtkPreview) {
          drawDiamond(ctx, pts);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.30)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(252, 165, 165, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (isTargetAttack) {
          drawDiamond(ctx, pts);
          ctx.fillStyle = isPreviewSelected
            ? 'rgba(220, 38, 38, 0.76)'
            : 'rgba(239, 68, 68, 0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 202, 202, 0.9)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (isTargetHeal) {
          drawDiamond(ctx, pts);
          ctx.fillStyle = isPreviewSelected
            ? 'rgba(22, 163, 74, 0.76)'
            : 'rgba(34, 197, 94, 0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(187, 247, 208, 0.9)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // 4. Cursor / Preview glow
        if (isHovered || isPreviewSelected) {
          drawDiamond(ctx, pts);
          if (isHovered && !isPreviewSelected) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.fill();
          }
          ctx.strokeStyle = `rgba(255, 255, 255, ${isPreviewSelected ? 0.98 : breathAlpha})`;
          ctx.lineWidth = isPreviewSelected ? 3.5 : 2.8;
          ctx.stroke();
        }
      }

      // Highlight valid enemy / healable unit rings during target phase
      if (st.phase === 'target' && tgtInfo) {
        for (const tUnit of tgtInfo.attackTargets || []) {
          const ctr = tileCenter(tUnit.col, tUnit.row, lay);
          ctx.beginPath();
          ctx.ellipse(ctr.x, ctr.y, lay.tw * 0.34, lay.th * 0.34, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(248, 113, 113, ${0.65 + 0.35 * Math.sin(now * 0.008)})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        for (const tUnit of tgtInfo.healTargets || []) {
          const ctr = tileCenter(tUnit.col, tUnit.row, lay);
          ctx.beginPath();
          ctx.ellipse(ctr.x, ctr.y, lay.tw * 0.36, lay.th * 0.36, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(74, 222, 128, ${0.65 + 0.35 * Math.sin(now * 0.008)})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }

      // 5. Units sorted by col + row ascending (depth occlusion)
      const sortedUnits = [...st.units]
        .filter((u) => {
          if (u.hp > 0) return true;
          return fxStateRef.current.some(
            (fx) => fx.ko && fx.defenderId === u.uid && now - fx.startMs < 650
          );
        })
        .sort((a, b) => a.col + a.row - (b.col + b.row));

      for (const unit of sortedUnits) {
        let ctr = tileCenter(unit.col, unit.row, lay);
        let drawFacing = unit.facing;
        let walkHopY = 0;

        const walkAnim = moveAnimRef.current.get(unit.uid);
        if (walkAnim && walkAnim.path.length > 1) {
          const wElapsed = now - walkAnim.startMs;
          const totalSteps = walkAnim.path.length - 1;
          const totalDur = totalSteps * walkAnim.msPerStep;
          if (wElapsed >= 0 && wElapsed < totalDur) {
            const seg = Math.min(totalSteps - 1, Math.floor(wElapsed / walkAnim.msPerStep));
            const segT = (wElapsed - seg * walkAnim.msPerStep) / walkAnim.msPerStep;
            const p0 = walkAnim.path[seg];
            const p1 = walkAnim.path[seg + 1];
            const c0 = tileCenter(p0.col, p0.row, lay);
            const c1 = tileCenter(p1.col, p1.row, lay);
            ctr = {
              x: c0.x + (c1.x - c0.x) * segT,
              y: c0.y + (c1.y - c0.y) * segT
            };
            walkHopY = -Math.sin(segT * Math.PI) * lay.th * 0.34;
            drawFacing = getDirectionBetween(p0, p1, unit.facing);
          } else if (wElapsed >= totalDur) {
            moveAnimRef.current.delete(unit.uid);
          }
        }

        // Compute pose, dash offset, hit-flash & KO fade from activeEffects
        let offsetX = 0;
        let offsetY = 0;
        let hitFlash = false;
        let koAlpha = unit.hp <= 0 ? 0 : 1;
        let activePose = 'idle';
        let bladeSlashPhase = null; // { phase: 1 | 2, t: 0..1 }
        let singerCastElapsed = -1;
        let sambarCastElapsed = -1;
        let castIsHeal = false;

        for (const fx of fxStateRef.current) {
          const elapsed = now - fx.startMs;
          if (elapsed < 0 || elapsed > 860) continue;

          // Attacker / Caster choreography (run once on primary swingIndex 0)
          if (
            (fx.attackerId === unit.uid || fx.casterId === unit.uid) &&
            (!fx.swingIndex || fx.swingIndex === 0)
          ) {
            if (unit.templateId === 'blade' && fx.from && fx.to) {
              const fromC = tileCenter(fx.from.col, fx.from.row, lay);
              const toC = tileCenter(fx.to.col, fx.to.row, lay);
              const dx = (toC.x - fromC.x) * 0.52;
              const dy = (toC.y - fromC.y) * 0.52;
              if (elapsed < 140) {
                const p = elapsed / 140;
                offsetX += dx * p;
                offsetY += dy * p;
              } else if (elapsed < 220) {
                offsetX += dx;
                offsetY += dy;
                activePose = 'windup';
              } else if (elapsed < 430) {
                offsetX += dx;
                offsetY += dy;
                activePose = 'slash1';
                if (elapsed < 380) {
                  bladeSlashPhase = { phase: 1, t: (elapsed - 220) / 160 };
                }
              } else if (elapsed < 590) {
                offsetX += dx;
                offsetY += dy;
                activePose = 'slash2';
                bladeSlashPhase = { phase: 2, t: (elapsed - 430) / 160 };
              } else if (elapsed < 820) {
                const backP = 1 - (elapsed - 590) / 230;
                offsetX += dx * backP;
                offsetY += dy * backP;
                activePose = 'idle';
              }
            } else if (unit.templateId === 'singer') {
              if (elapsed >= 90 && elapsed < 640) {
                activePose = 'cast';
              }
              singerCastElapsed = elapsed;
              castIsHeal = fx.type === 'heal';
            } else if (unit.templateId === 'sambar') {
              if (elapsed >= 80 && elapsed < 600) {
                activePose = 'cast';
              }
              sambarCastElapsed = elapsed;
              castIsHeal = fx.type === 'heal';
            } else if (fx.from && fx.to && elapsed < 300) {
              const p = Math.sin((elapsed / 300) * Math.PI);
              const fromC = tileCenter(fx.from.col, fx.from.row, lay);
              const toC = tileCenter(fx.to.col, fx.to.row, lay);
              offsetX += (toC.x - fromC.x) * 0.35 * p;
              offsetY += (toC.y - fromC.y) * 0.35 * p;
            }
          }

          // Defender hit / dodge reaction per swing
          if (fx.defenderId === unit.uid) {
            const reactStart = fx.popupDelayMs || 140;
            if (elapsed >= reactStart && elapsed < reactStart + 220) {
              if (fx.dodged) {
                const dProg = (elapsed - reactStart) / 220;
                offsetX += Math.sin(dProg * Math.PI * 2) * 14;
              } else {
                if (imagesRef.current.poses?.[unit.templateId]?.hit?.[drawFacing]) {
                  activePose = 'hit';
                }
                hitFlash = elapsed < reactStart + 95;
              }
            }
          }

          if (fx.ko && fx.defenderId === unit.uid && elapsed >= (fx.popupDelayMs || 140)) {
            koAlpha = Math.max(0, 1 - (elapsed - (fx.popupDelayMs || 140)) / 520);
          }
        }

        if (koAlpha <= 0.01) continue;

        // Occlusion fade: if cursor/preview is behind this foreground unit, fade unit so ground tile is visible
        let occlusionAlpha = 1;
        const focusTile = pvwTile || curTile;
        if (
          focusTile &&
          unit.hp > 0 &&
          unit.col + unit.row > focusTile.col + focusTile.row
        ) {
          const fCtr = tileCenter(focusTile.col, focusTile.row, lay);
          const uH = lay.tw * 1.16 * (unit.scale || 1);
          if (
            Math.abs(fCtr.x - ctr.x) < lay.tw * 0.44 &&
            fCtr.y >= ctr.y - uH &&
            fCtr.y <= ctr.y + lay.th * 0.15
          ) {
            occlusionAlpha = 0.38;
          }
        }

        ctx.save();
        ctx.globalAlpha = koAlpha * occlusionAlpha;

        // Ground elliptical shadow (essential anchor)
        ctx.beginPath();
        ctx.ellipse(ctr.x, ctr.y, lay.tw * 0.25, lay.th * 0.25, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        ctx.fill();

        // Active unit pulsing halo ring
        if (unit.uid === st.activeUid && unit.hp > 0) {
          ctx.beginPath();
          ctx.ellipse(ctr.x, ctr.y, lay.tw * 0.32, lay.th * 0.32, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.65 + 0.35 * Math.sin(now * 0.006)})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }

        const poseMeta =
          SRPG_ASSETS.poses?.[unit.templateId]?.[activePose]?.[drawFacing] ||
          SRPG_ASSETS.sprites?.[unit.templateId]?.[drawFacing];
        const spriteImg =
          imagesRef.current.poses?.[unit.templateId]?.[activePose]?.[drawFacing] ||
          imagesRef.current.sprites?.[unit.templateId]?.[drawFacing];
        const baseDrawH = lay.tw * 1.16 * (unit.scale || 1);
        const drawH = baseDrawH * (poseMeta?.heightRatio || 1);
        const bob =
          unit.hp > 0 && activePose === 'idle'
            ? Math.sin(now * 0.0035 + unit.orderIndex) * 1.4
            : 0;
        const footY = ctr.y + lay.th * 0.08 + offsetY + bob + walkHopY;
        const footX = ctr.x + offsetX;

        const pivotX = poseMeta?.pivotNorm ? poseMeta.pivotNorm[0] : 0.5;
        const pivotY = poseMeta?.pivotNorm ? poseMeta.pivotNorm[1] : 1.0;

        // Singer spiral particles: back half (drawn behind character)
        if (singerCastElapsed >= 90 && singerCastElapsed < 660) {
          const pNorm = Math.min(1, (singerCastElapsed - 90) / 570);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(footX, footY, lay.tw * 0.34, lay.th * 0.34, 0, 0, Math.PI * 2);
          ctx.strokeStyle = castIsHeal
            ? `rgba(74, 222, 128, ${0.75 * (1 - pNorm)})`
            : `rgba(251, 191, 36, ${0.75 * (1 - pNorm)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          for (let i = 0; i < 12; i += 1) {
            const ang = (i / 12) * Math.PI * 2 + pNorm * Math.PI * 3;
            if (Math.sin(ang) < 0) {
              const px = footX + Math.cos(ang) * lay.tw * 0.3;
              const py = footY - pNorm * drawH * 0.9 - (i % 3) * 8 + Math.sin(ang) * lay.th * 0.28;
              ctx.beginPath();
              ctx.arc(px, py, 2.2 + (i % 2), 0, Math.PI * 2);
              ctx.fillStyle = castIsHeal ? 'rgba(134, 239, 172, 0.9)' : 'rgba(253, 224, 71, 0.9)';
              ctx.fill();
            }
          }
          ctx.restore();
        }

        let drawW = drawH * 0.55;
        let imgLeft = footX - drawW * pivotX;
        let imgTop = footY - drawH * pivotY;

        if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
          drawW = (spriteImg.naturalWidth / spriteImg.naturalHeight) * drawH;
          imgLeft = footX - drawW * pivotX;
          imgTop = footY - drawH * pivotY;
          if (hitFlash) {
            ctx.filter = 'brightness(2.4) contrast(0.9)';
          } else if (unit.hasActed && unit.uid !== st.activeUid && activePose === 'idle') {
            ctx.filter = 'saturate(0.65) brightness(0.86)';
          }
          ctx.drawImage(spriteImg, imgLeft, imgTop, drawW, drawH);
          ctx.filter = 'none';
        } else {
          ctx.beginPath();
          ctx.arc(footX, footY - drawH * 0.4, lay.tw * 0.2, 0, Math.PI * 2);
          ctx.fillStyle = unit.team === 'p1' ? '#3b82f6' : '#ef4444';
          ctx.fill();
        }

        // Singer spiral particles: front half (drawn over character)
        if (singerCastElapsed >= 90 && singerCastElapsed < 660) {
          const pNorm = Math.min(1, (singerCastElapsed - 90) / 570);
          ctx.save();
          for (let i = 0; i < 12; i += 1) {
            const ang = (i / 12) * Math.PI * 2 + pNorm * Math.PI * 3;
            if (Math.sin(ang) >= 0) {
              const px = footX + Math.cos(ang) * lay.tw * 0.3;
              const py = footY - pNorm * drawH * 0.9 - (i % 3) * 8 + Math.sin(ang) * lay.th * 0.28;
              ctx.beginPath();
              ctx.arc(px, py, 2.4 + (i % 2), 0, Math.PI * 2);
              ctx.fillStyle = castIsHeal ? 'rgba(74, 222, 128, 0.95)' : 'rgba(254, 240, 138, 0.95)';
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Blade slash arc anchored from bladeTipNorm
        if (bladeSlashPhase && poseMeta?.bladeTipNorm) {
          const tipX = imgLeft + drawW * poseMeta.bladeTipNorm[0];
          const tipY = imgTop + drawH * poseMeta.bladeTipNorm[1];
          const stProg = bladeSlashPhase.t;
          ctx.save();
          ctx.strokeStyle = `rgba(254, 249, 195, ${Math.max(0, 1 - stProg)})`;
          ctx.lineWidth = 4.5 * (1 - stProg * 0.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          const dirSign = bladeSlashPhase.phase === 1 ? 1 : -1;
          ctx.arc(
            tipX,
            tipY,
            lay.tw * 0.26,
            dirSign * (-0.9 + stProg * 1.4),
            dirSign * (0.4 + stProg * 1.4),
            bladeSlashPhase.phase === 2
          );
          ctx.stroke();
          ctx.restore();
        }

        // Sambar staff orb glow anchored from orbNorm
        if (sambarCastElapsed >= 110 && sambarCastElapsed < 610 && poseMeta?.orbNorm) {
          const orbX = imgLeft + drawW * poseMeta.orbNorm[0];
          const orbY = imgTop + drawH * poseMeta.orbNorm[1];
          const oProg = (sambarCastElapsed - 110) / 500;
          const orbAlpha = oProg < 0.5 ? oProg * 2 : (1 - oProg) * 2;
          ctx.save();
          const rad = lay.tw * (0.1 + 0.14 * Math.sin(oProg * Math.PI));
          const grad = ctx.createRadialGradient(orbX, orbY, 1, orbX, orbY, rad);
          grad.addColorStop(
            0,
            castIsHeal ? `rgba(187, 247, 208, ${orbAlpha})` : `rgba(186, 230, 253, ${orbAlpha})`
          );
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(orbX, orbY, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Unit HP bar + facing chevron
        if (unit.hp > 0) {
          const barW = Math.max(34, lay.tw * 0.46);
          const barH = 5;
          const bx = footX - barW / 2;
          const by = footY - drawH - 10;
          const ratio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));

          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          ctx.fillStyle = unit.team === 'p1' ? '#22c55e' : '#ef4444';
          ctx.fillRect(bx, by, barW * ratio, barH);

          // Small facing indicator dot on shadow rim
          const fDelta = DIR_DELTA[unit.facing] || DIR_DELTA.sw;
          const fxX = ctr.x + ((fDelta.dc - fDelta.dr) * lay.tw) * 0.16;
          const fxY = ctr.y + ((fDelta.dc + fDelta.dr) * lay.th) * 0.16;
          ctx.beginPath();
          ctx.arc(fxX, fxY, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = unit.team === 'p1' ? '#fde047' : '#fb7185';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.restore();
      }

      // 6. Combat VFX (slashes, heal rings, floating damage / block / dodge popups)
      for (const fx of fxStateRef.current) {
        const popElapsed = now - (fx.startMs + (fx.popupDelayMs || 0));
        if (popElapsed < 0 || popElapsed > 680) continue;
        const t = popElapsed / 680;

        if ((fx.type === 'attack' || fx.type === 'counter') && fx.to) {
          const targetC = tileCenter(fx.to.col, fx.to.row, lay);
          ctx.save();
          if (!fx.dodged) {
            if (fx.attackType === 'magic') {
              ctx.beginPath();
              ctx.arc(targetC.x, targetC.y - lay.th * 0.5, lay.tw * (0.2 + 0.35 * t), 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(56, 189, 248, ${1 - t})`;
              ctx.lineWidth = 4 * (1 - t);
              ctx.stroke();
            } else {
              ctx.strokeStyle = `rgba(254, 240, 138, ${1 - t})`;
              ctx.lineWidth = 4.5 * (1 - t);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(targetC.x, targetC.y - lay.th * 0.55, lay.tw * 0.32, -0.7 + t * 1.4, 0.8 + t * 1.4);
              ctx.stroke();
            }
          }

          // Stagger X slightly on 2nd swing so both numbers stay clearly readable
          const xOffset = fx.swingIndex === 1 ? 16 : fx.totalSwings > 1 ? -14 : 0;
          const floatY = targetC.y - lay.tw * 0.82 - t * 34 - (fx.swingIndex === 1 ? 10 : 0);
          ctx.font = `900 ${Math.max(15, Math.round(lay.tw * 0.18))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';

          let tag = `-${fx.damage}`;
          let fill = '#ffffff';
          if (fx.dodged) {
            tag = 'DODGE!';
            fill = '#38bdf8';
          } else if (fx.blocked) {
            tag = `BLOCK! -${fx.damage}`;
            fill = '#fbbf24';
          } else if (fx.arc === 'back') {
            tag = `BACK! -${fx.damage}`;
            fill = '#fde047';
          } else if (fx.arc === 'side') {
            tag = `FLANK -${fx.damage}`;
          }

          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.94)';
          ctx.strokeText(tag, targetC.x + xOffset, floatY);
          ctx.fillStyle = fill;
          ctx.fillText(tag, targetC.x + xOffset, floatY);
          ctx.restore();
        } else if (fx.type === 'heal') {
          const targetC = tileCenter(fx.col, fx.row, lay);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(targetC.x, targetC.y - t * 24, lay.tw * 0.3, lay.th * 0.3, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(74, 222, 128, ${1 - t})`;
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.font = `900 ${Math.max(15, Math.round(lay.tw * 0.18))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          const tag = `+${fx.amount}`;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(6, 78, 59, 0.92)';
          ctx.strokeText(tag, targetC.x, targetC.y - lay.tw * 0.85 - t * 28);
          ctx.fillStyle = '#4ade80';
          ctx.fillText(tag, targetC.x, targetC.y - lay.tw * 0.85 - t * 28);
          ctx.restore();
        }
      }

      // 7. Flat isometric ground-aligned 4-direction arrows during 'facing' phase
      if (st.phase === 'facing' && activeUnit) {
        const arrows = getIsoFacingArrows(activeUnit.col, activeUnit.row, lay);
        for (const dir of DIRS) {
          const { poly } = arrows[dir];
          const isCurrent = activeUnit.facing === dir;
          ctx.save();
          drawDiamond(ctx, poly);
          ctx.fillStyle = isCurrent
            ? 'rgba(251, 191, 36, 0.95)'
            : `rgba(248, 250, 252, ${0.65 + 0.25 * Math.sin(now * 0.006)})`;
          ctx.fill();
          ctx.strokeStyle = isCurrent ? '#78350f' : '#0f172a';
          ctx.lineWidth = isCurrent ? 2.4 : 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getLocalCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { sx: 0, sy: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top
    };
  };

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const { sx, sy } = getLocalCoords(e);
    if (state.phase === 'target') {
      const spriteHit = findUnitByVisualSprite(sx, sy, state, layout);
      if (spriteHit) {
        onHoverTile?.({ col: spriteHit.col, row: spriteHit.row });
        return;
      }
    }
    const tile = screenToTile(sx, sy, layout);
    if (inBounds(tile.col, tile.row, state.cols, state.rows)) {
      onHoverTile?.(tile);
    } else {
      onHoverTile?.(null);
    }
  };

  const handlePointerDown = (e) => {
    const { sx, sy } = getLocalCoords(e);

    // Check flat isometric facing arrows OR adjacent 4 tiles when in facing phase
    if (state.phase === 'facing') {
      const activeUnit = state.units.find((u) => u.uid === state.activeUid && u.hp > 0);
      if (activeUnit) {
        const arrows = getIsoFacingArrows(activeUnit.col, activeUnit.row, layout);
        const hitRadiusSq = Math.pow(layout.tw * 0.28, 2);
        for (const dir of DIRS) {
          const hc = arrows[dir].hitCenter;
          const dx = sx - hc.x;
          const dy = sy - hc.y;
          if (dx * dx + dy * dy <= hitRadiusSq) {
            onSelectFacing?.(dir);
            return;
          }
        }
        const clickedTile = screenToTile(sx, sy, layout);
        for (const dir of DIRS) {
          const d = DIR_DELTA[dir];
          if (
            clickedTile.col === activeUnit.col + d.dc &&
            clickedTile.row === activeUnit.row + d.dr
          ) {
            onSelectFacing?.(dir);
            return;
          }
        }
      }
    }

    let tile = screenToTile(sx, sy, layout);
    if (state.phase === 'target') {
      const spriteHit = findUnitByVisualSprite(sx, sy, state, layout);
      if (spriteHit) {
        tile = { col: spriteHit.col, row: spriteHit.row };
      }
    } else if (state.phase === 'move') {
      const spriteHit = findUnitByVisualSprite(sx, sy, state, layout);
      if (spriteHit) {
        const groundIsBlue =
          inBounds(tile.col, tile.row, state.cols, state.rows) &&
          reachableMap?.has(tileKey(tile.col, tile.row));
        const sameTile = spriteHit.col === tile.col && spriteHit.row === tile.row;
        const groundCtr = tileCenter(tile.col, tile.row, layout);
        const nearGroundCenter =
          Math.abs(sx - groundCtr.x) < layout.tw * 0.3 &&
          Math.abs(sy - groundCtr.y) < layout.th * 0.36;
        const cursorAlreadyBehind =
          cursorTile && cursorTile.col === tile.col && cursorTile.row === tile.row;

        if (!(groundIsBlue && !sameTile && (nearGroundCenter || cursorAlreadyBehind))) {
          tile = { col: spriteHit.col, row: spriteHit.row };
        }
      }
    }
    if (!inBounds(tile.col, tile.row, state.cols, state.rows)) return;

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (previewTile && previewTile.col === tile.col && previewTile.row === tile.row) {
        onTileActivate?.(tile);
      } else {
        onTouchPreviewTile?.(tile);
      }
    } else {
      onTileActivate?.(tile);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        data-srpg-canvas="true"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => onHoverTile?.(null)}
        onPointerDown={handlePointerDown}
        className="w-full h-full block touch-none cursor-pointer"
      />
    </div>
  );
};
