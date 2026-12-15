import React, { useEffect, useRef } from 'react';
import { GROUND_Y, REF_SCREEN_W } from '../core/castleConfig';
import { clampAngle, computeAimPreviewPoints, MIN_ANGLE_DEG, MAX_ANGLE_DEG } from '../core/physics';

const VIEW_H = 420;

function loadSpriteWithKeying(src, bodyFrac, handFracX, handFracY, onReady) {
  const im = new Image();
  im.onload = () => {
    try {
      const w = im.naturalWidth;
      const h = im.naturalHeight;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0);
      const data = g.getImageData(0, 0, w, h);
      const px = data.data;
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const r = px[i];
          const gg = px[i + 1];
          const b = px[i + 2];
          const d = Math.min(255 - r, 255 - gg, 255 - b);
          px[i + 3] = d < 14 ? 0 : d > 64 ? 255 : Math.round(((d - 14) / 50) * 255);
          if (px[i + 3] > 40) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      g.putImageData(data, 0, 0);
      onReady({
        canvas: c,
        sx: minX,
        sy: minY,
        sw: Math.max(1, maxX - minX + 1),
        sh: Math.max(1, maxY - minY + 1),
        bodyFrac,
        handFracX,
        handFracY,
      });
    } catch {
      onReady(null);
    }
  };
  im.src = src;
}

export const CastleCanvas = ({
  stateRef,
  phase,
  aimAngle,
  onChangeAim,
  isNight,
  isZh,
}) => {
  const canvasRef = useRef(null);
  const dragRef = useRef({ active: false, startY: 0, startAngle: 20 });
  const imgRef = useRef({ bg: null, red: null, blue: null });

  // Load Muse's watercolor valley & Rukai/Boar archer sprites
  useEffect(() => {
    const bgImg = new Image();
    bgImg.onload = () => {
      imgRef.current.bg = bgImg;
    };
    bgImg.src = '/assets/castle-war/background-valley.webp';

    loadSpriteWithKeying('/assets/castle-war/archer-red.webp', 0.30, 0.96, 0.27, (spr) => {
      imgRef.current.red = spr;
    });
    loadSpriteWithKeying('/assets/castle-war/archer-blue.webp', 0.60, 0.05, 0.31, (spr) => {
      imgRef.current.blue = spr;
    });
  }, []);

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      if (canvas && st) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(180, Math.floor(hFromRect(rect)));

        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);

        const maxCastleH = Math.max(st.red.geo.totalH, st.blue.geo.totalH) + 96;
        const viewScale = Math.min(w / REF_SCREEN_W, h / Math.max(360, maxCastleH + 48));
        const worldViewW = w / viewScale;
        const worldViewH = h / viewScale;

        const maxCamX = Math.max(0, st.worldWidth - worldViewW);
        let desiredCam = st.camera.targetX;
        const hasRedFlying = st.arrows.some((a) => a.alive && a.from === 'red');
        if (st.camera.mode === 'winner' && st.winner) {
          desiredCam = st.winner === 'red' ? 0 : maxCamX;
        } else if (phase === 'aim' || (!hasRedFlying && st.camera.mode !== 'intro')) {
          desiredCam = 0;
        }
        desiredCam = Math.max(0, Math.min(maxCamX, desiredCam));
        st.camera.x += (desiredCam - st.camera.x) * 0.14;
        const camX = st.camera.x;

        const weather = st.eventDirector.weather;
        const isRaining = weather === 'rain';
        const isFoggy = weather === 'fog';

        // 1. Sky base gradient (aligned with Muse prototype)
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        if (isNight) {
          sky.addColorStop(0, '#0c122e');
          sky.addColorStop(0.5, '#19234e');
          sky.addColorStop(0.9, '#33406b');
          sky.addColorStop(1, '#3d4a72');
        } else if (isRaining) {
          sky.addColorStop(0, '#6d8798');
          sky.addColorStop(0.55, '#93a8ae');
          sky.addColorStop(0.82, '#aebfae');
          sky.addColorStop(1, '#cfd2b8');
        } else if (isFoggy) {
          sky.addColorStop(0, '#b7cdd2');
          sky.addColorStop(0.55, '#d8e6e2');
          sky.addColorStop(0.82, '#e6eee6');
          sky.addColorStop(1, '#f4ecd8');
        } else {
          sky.addColorStop(0, '#f6dfae');
          sky.addColorStop(0.42, '#fbeec9');
          sky.addColorStop(0.66, '#f8e3b4');
          sky.addColorStop(0.86, '#eef0d8');
          sky.addColorStop(1, '#fdf0d0');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Stars & Crescent Moon at Night
        if (isNight) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          for (let i = 0; i < 30; i++) {
            const sx = (i * 97 + 31) % w;
            const sy = (i * 53 + 17) % (h * 0.55);
            ctx.beginPath();
            ctx.arc(sx, sy, i % 3 === 0 ? 1.7 : 1.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(w * 0.84, h * 0.17, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#121a40';
          ctx.beginPath();
          ctx.arc(w * 0.84 + 6, h * 0.17 - 4, 13, 0, Math.PI * 2);
          ctx.fill();
        }

        // World transform anchored so wooden signposts (groundY + 26) are never clipped
        const maxGroundY = Math.max(GROUND_Y, st.red.geo.groundY, st.blue.geo.groundY);
        ctx.save();
        ctx.scale(viewScale, viewScale);
        const yOffset = worldViewH - (maxGroundY + 38);
        ctx.translate(-camX, yOffset);

        // 2. Muse Watercolor Valley Background (mirrored tiling + 0.45 parallax + upward sky extension)
        const bg = imgRef.current.bg;
        if (bg && bg.naturalWidth > 0) {
          const imgW = (VIEW_H * bg.naturalWidth) / bg.naturalHeight;
          const sliceH = VIEW_H * 0.16;
          const sliceSrcH = bg.naturalHeight * 0.16;
          const bgStartY = GROUND_Y + 34 - VIEW_H;
          if (isNight) ctx.globalAlpha = 0.5;
          const parallaxOffset = camX * 0.55;
          const startX = parallaxOffset - (parallaxOffset % (imgW * 2)) - imgW;

          for (let x = startX; x < camX + worldViewW + imgW; x += imgW) {
            const tile = Math.round((x - parallaxOffset) / imgW);
            ctx.save();
            let dx = x;
            if (tile % 2 !== 0) {
              ctx.translate(x + imgW, 0);
              ctx.scale(-1, 1);
              dx = 0;
            }
            // Extend top 16% cloud layer upward so high zoom/arrows never clip
            for (let k = 12; k >= 1; k--) {
              ctx.save();
              ctx.globalAlpha = (isNight ? 0.5 : 1) * Math.max(0.16, 0.96 - k * 0.06);
              ctx.translate(0, bgStartY - (k - 1) * sliceH);
              if (k % 2 === 1) ctx.scale(1, -1);
              ctx.drawImage(bg, 0, 0, bg.naturalWidth, sliceSrcH, dx, 0, imgW, sliceH);
              ctx.restore();
            }
            ctx.drawImage(bg, dx, bgStartY, imgW, VIEW_H);
            ctx.restore();
          }
          ctx.globalAlpha = 1;

          // Soft sky fade over extended top
          const fade = ctx.createLinearGradient(0, bgStartY - 620, 0, bgStartY + 26);
          if (isNight) {
            fade.addColorStop(0, 'rgba(16,24,58,.92)');
            fade.addColorStop(0.7, 'rgba(28,38,80,.45)');
            fade.addColorStop(1, 'rgba(28,38,80,0)');
          } else if (isRaining) {
            fade.addColorStop(0, 'rgba(125,151,168,.88)');
            fade.addColorStop(1, 'rgba(125,151,168,0)');
          } else if (isFoggy) {
            fade.addColorStop(0, 'rgba(195,213,216,.88)');
            fade.addColorStop(1, 'rgba(195,213,216,0)');
          } else {
            fade.addColorStop(0, 'rgba(248,227,180,.82)');
            fade.addColorStop(0.7, 'rgba(251,238,201,.34)');
            fade.addColorStop(1, 'rgba(251,238,201,0)');
          }
          ctx.fillStyle = fade;
          ctx.fillRect(camX - 40, bgStartY - 620, worldViewW + 80, 646);
        } else {
          // Ground fallback before bg finishes decoding
          ctx.fillStyle = isNight ? '#065f46' : '#65a30d';
          ctx.fillRect(-200, GROUND_Y, st.worldWidth + 500, 120);
        }

        // Drifting cloud wisps & daytime distant birds
        ctx.fillStyle = isNight ? 'rgba(190,205,240,.16)' : 'rgba(255,255,255,.32)';
        for (let i = 0; i < 5; i++) {
          const wx = ((i * 310 + st.elapsedSec * (10 + i * 3) - camX * 0.3) % (st.worldWidth + 400)) - 200 + camX;
          const wy = 48 + (i % 3) * 34;
          ctx.beginPath();
          ctx.ellipse(wx, wy, 72, 14, 0, 0, Math.PI * 2);
          ctx.ellipse(wx + 40, wy + 6, 46, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!isNight) {
          ctx.strokeStyle = 'rgba(60,70,80,.6)';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          for (let i = 0; i < 4; i++) {
            const bx = ((i * 380 + st.elapsedSec * 28) % (st.worldWidth + 200)) - 100;
            const by = 68 + (i % 2) * 28;
            const flap = Math.sin(st.elapsedSec * 7 + i) * 3.5;
            ctx.beginPath();
            ctx.moveTo(bx - 7, by + flap);
            ctx.quadraticCurveTo(bx, by - 3, bx + 1, by);
            ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
            ctx.stroke();
          }
        }

        // 2b. Subtle Watercolor Terrain Contour (preserves Muse watercolor valley background!)
        const lx = st.red.geo.x + st.red.geo.width + 52;
        const rx = st.blue.geo.x - 52;
        const midX = st.midX;
        const terrainYAt = (x) => {
          if (x <= lx) return st.red.geo.groundY;
          if (x >= rx) return st.blue.geo.groundY;
          if (x < midX) {
            const t = (x - lx) / Math.max(1, midX - lx);
            return st.red.geo.groundY + (GROUND_Y - st.red.geo.groundY) * (t * t * (3 - 2 * t));
          }
          const t2 = (rx - x) / Math.max(1, rx - midX);
          return st.blue.geo.groundY + (GROUND_Y - st.blue.geo.groundY) * (t2 * t2 * (3 - 2 * t2));
        };
        const tGrad = ctx.createLinearGradient(0, GROUND_Y - 50, 0, GROUND_Y + 70);
        if (isNight) {
          tGrad.addColorStop(0, 'rgba(20, 48, 40, 0.36)');
          tGrad.addColorStop(1, 'rgba(12, 26, 22, 0.55)');
        } else {
          tGrad.addColorStop(0, 'rgba(130, 165, 84, 0.24)');
          tGrad.addColorStop(1, 'rgba(92, 128, 56, 0.42)');
        }
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.moveTo(-200, GROUND_Y + 140);
        for (let tx = -200; tx <= st.worldWidth + 300; tx += 28) {
          ctx.lineTo(tx, terrainYAt(tx));
        }
        ctx.lineTo(st.worldWidth + 300, GROUND_Y + 140);
        ctx.closePath();
        ctx.fill();

        // 3. Central Mountain Obstacle (Muse snow-capped strata + pine trees + crow nest)
        if (st.mountain && st.mountain.active) {
          const m = st.mountain;
          const halfW = m.width / 2;
          const mCx = m.x + halfW;
          ctx.fillStyle = isNight ? 'rgba(8,14,34,0.4)' : 'rgba(40,60,30,0.28)';
          ctx.beginPath();
          ctx.ellipse(mCx, GROUND_Y + 10, halfW + 26, 15, 0, 0, Math.PI * 2);
          ctx.fill();

          for (const b of m.blocks) {
            if (b.hp <= 0) continue;
            const seed = b.col * 23 + b.row * 41 + 7;
            const v = srand(seed);
            const high = Math.max(0, Math.min(1, (m.rows - b.row) / 6));
            const base = isNight
              ? [74 + high * 34, 84 + high * 36, 112 + high * 40]
              : [118 + high * 38, 108 + high * 34, 96 + high * 30];
            const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w * 0.5, b.y + b.h);
            grad.addColorStop(0, `rgb(${Math.round(base[0] + v * 20 - 8)},${Math.round(base[1] + v * 16 - 6)},${Math.round(base[2] + v * 14 - 4)})`);
            grad.addColorStop(1, `rgb(${Math.round(base[0] - 34 + v * 14)},${Math.round(base[1] - 32 + v * 12)},${Math.round(base[2] - 28 + v * 10)})`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(b.x + 0.7, b.y + 0.7, b.w - 1.4, b.h - 1.4, 4);
            ctx.fill();
            ctx.strokeStyle = isNight ? 'rgba(16,24,52,0.42)' : 'rgba(52,44,34,0.38)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Strata line
            ctx.strokeStyle = isNight ? 'rgba(160,180,225,0.16)' : 'rgba(70,60,46,0.3)';
            ctx.beginPath();
            ctx.moveTo(b.x + 3, b.y + b.h * (0.35 + v * 0.3));
            ctx.quadraticCurveTo(b.x + b.w / 2, b.y + b.h * (0.5 + v * 0.2), b.x + b.w - 3, b.y + b.h * (0.4 + v * 0.25));
            ctx.stroke();

            // High-altitude snow cap on top rows
            if (b.row <= 1) {
              ctx.fillStyle = isNight ? 'rgba(222,234,255,0.94)' : 'rgba(252,253,255,0.95)';
              ctx.beginPath();
              ctx.moveTo(b.x + 1, b.y + 10);
              ctx.quadraticCurveTo(b.x + b.w * 0.3, b.y + 1, b.x + b.w * 0.55, b.y + 7);
              ctx.quadraticCurveTo(b.x + b.w * 0.8, b.y + 1, b.x + b.w - 1, b.y + 10);
              ctx.lineTo(b.x + b.w - 1, b.y + 1);
              ctx.lineTo(b.x + 1, b.y + 1);
              ctx.closePath();
              ctx.fill();
            }

            if (b.hp < b.maxHp) {
              ctx.strokeStyle = 'rgba(24,16,10,0.88)';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(b.x + 5, b.y + 2);
              ctx.lineTo(b.x + 12, b.y + 11);
              ctx.lineTo(b.x + 6, b.y + 18);
              ctx.lineTo(b.x + 14, b.y + b.h - 2);
              ctx.stroke();
            }
          }

          // Mountain slope directional shading
          const mShade = ctx.createLinearGradient(mCx - halfW, 0, mCx + halfW, 0);
          mShade.addColorStop(0, isNight ? 'rgba(190,210,255,0.10)' : 'rgba(255,246,220,0.16)');
          mShade.addColorStop(0.5, 'rgba(0,0,0,0)');
          mShade.addColorStop(1, isNight ? 'rgba(6,10,30,0.30)' : 'rgba(60,44,30,0.22)');
          ctx.fillStyle = mShade;
          ctx.beginPath();
          ctx.moveTo(mCx - halfW, GROUND_Y);
          ctx.lineTo(mCx, m.topY);
          ctx.lineTo(mCx + halfW, GROUND_Y);
          ctx.closePath();
          ctx.fill();

          // Twig nest on mountain peak
          ctx.strokeStyle = '#5d4037';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(mCx, m.topY - 2, 14, 5, 0, 0, Math.PI);
          ctx.stroke();

          // Mountain slope pine trees
          drawPine(ctx, mCx - halfW * 0.65, GROUND_Y - 6, 0.85, isNight);
          drawPine(ctx, mCx + halfW * 0.68, GROUND_Y - 4, 0.95, isNight);
        }

        // Foreground Bamboo & Taiwan Lilies (layered depth along valley)
        const bambooX1 = st.red.geo.x + st.red.geo.width + 135;
        const bambooX2 = st.blue.geo.x - 140;
        drawBamboo(ctx, bambooX1, terrainYAt(bambooX1) + 4, 0.95, isNight);
        drawBamboo(ctx, bambooX2, terrainYAt(bambooX2) + 4, 0.9, isNight);
        for (let fi = 0; fi < 10; fi++) {
          const fx = st.red.geo.x + st.red.geo.width + 95 + fi * 95;
          if (fx < st.blue.geo.x - 60) {
            drawLily(ctx, fx, terrainYAt(fx) + 3, 0.85 + (fi % 3) * 0.12, isNight);
          }
        }

        // 4. Castles & Muse Archer Sprites
        drawCastleSide(
          ctx,
          st.red,
          st.elapsedSec,
          isNight,
          st.winner === 'red',
          aimAngle,
          phase === 'aim',
          imgRef.current.red
        );
        drawCastleSide(
          ctx,
          st.blue,
          st.elapsedSec,
          isNight,
          st.winner === 'blue',
          22,
          false,
          imgRef.current.blue
        );

        // 5. Protractor & Short Trajectory Preview (aligned with Muse drawProtractor)
        if (phase === 'aim' && !st.winner) {
          const alive = st.red.archers.filter((a) => a.alive);
          if (alive.length > 0) {
            const lead = alive[0];
            const ox = lead.x + 16;
            const oy = lead.y - 26;
            const R = 68;
            const angRad = (aimAngle * Math.PI) / 180;
            const foggyAlpha = isFoggy && !st.red.pendingBuff.kamikaze
              ? 0.16 + 0.58 * Math.pow(Math.abs(Math.sin(st.elapsedSec * 2.6)), 3)
              : 1;

            const pts = computeAimPreviewPoints(
              ox,
              oy,
              'red',
              aimAngle,
              st.red.pendingBuff.tailwind,
              isFoggy ? 4 : 8,
              0.045
            );

            ctx.save();
            ctx.globalAlpha = foggyAlpha;

            // Fan sector
            ctx.fillStyle = 'rgba(255, 213, 79, 0.28)';
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.arc(ox, oy, R, -angRad, 0);
            ctx.closePath();
            ctx.fill();

            // Arc & ticks
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ox, oy, R, (-MAX_ANGLE_DEG * Math.PI) / 180, (-MIN_ANGLE_DEG * Math.PI) / 180);
            ctx.stroke();

            ctx.strokeStyle = '#b3261e';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(ox, oy, R, -angRad, 0);
            ctx.stroke();

            // Short dashed preview
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            pts.forEach((p, idx) => {
              if (idx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            });
            ctx.stroke();
            ctx.setLineDash([]);

            // Angle pill
            ctx.font = '900 13px sans-serif';
            ctx.fillStyle = '#fef08a';
            ctx.strokeStyle = 'rgba(0,0,0,0.65)';
            ctx.lineWidth = 3;
            const labelTxt = isFoggy ? '??°' : `${Math.round(aimAngle)}°`;
            ctx.strokeText(labelTxt, ox + R + 6, oy - 12);
            ctx.fillText(labelTxt, ox + R + 6, oy - 12);
            ctx.restore();
          }
        }

        // 6. Crow Easter Egg
        const crow = st.eventDirector.crow;
        if (crow.active) {
          drawCrow(ctx, crow, st.elapsedSec);
        }

        // 7. Flying Arrows
        for (const arr of st.arrows) {
          if (!arr.alive || arr.delay > 0) continue;
          drawArrow(ctx, arr, isNight);
        }

        // 8. Particles & Floating Popups
        for (const p of st.particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const pop of st.popups) {
          ctx.globalAlpha = Math.max(0, pop.life);
          ctx.font = 'bold 14px sans-serif';
          ctx.fillStyle = pop.color;
          ctx.textAlign = 'center';
          ctx.fillText(pop.text, pop.x, pop.y);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';

        // Victory "You Win!!" floating banner over winning castle
        if (st.winner === 'red') {
          ctx.save();
          ctx.font = '900 32px sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(0,0,0,0.6)';
          ctx.lineWidth = 5;
          const winX = st.red.geo.centerX + 40;
          const winY = st.red.geo.bodyTop - 75 + Math.sin(st.elapsedSec * 5) * 4;
          ctx.strokeText('🎉 You Win!!', winX, winY);
          ctx.fillStyle = '#fde047';
          ctx.fillText('🎉 You Win!!', winX, winY);
          ctx.textAlign = 'left';
          ctx.restore();
        }

        ctx.restore(); // End world transform

        // Weather Overlay (Screen Space)
        if (isRaining) {
          ctx.save();
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
          ctx.lineWidth = 1.5;
          const t = st.elapsedSec * 420;
          for (let i = 0; i < 48; i++) {
            const rx = ((i * 57 + t * 0.3) % (w + 40)) - 20;
            const ry = ((i * 89 + t) % (h + 40)) - 20;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 5, ry + 14);
            ctx.stroke();
          }
          ctx.restore();
        } else if (isFoggy) {
          const fogGrad = ctx.createLinearGradient(0, 0, 0, h);
          fogGrad.addColorStop(0, 'rgba(226, 232, 240, 0.18)');
          fogGrad.addColorStop(0.7, 'rgba(226, 232, 240, 0.42)');
          fogGrad.addColorStop(1, 'rgba(226, 232, 240, 0.55)');
          ctx.fillStyle = fogGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // Incoming enemy warning vignette
        if (st.camera.incomingWarning && !st.winner) {
          ctx.save();
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + 0.35 * Math.sin(st.elapsedSec * 12)})`;
          ctx.lineWidth = 6;
          ctx.strokeRect(3, 3, w - 6, h - 6);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.88)';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(isZh ? '⚠️ 敵箭來襲！' : '⚠️ Incoming!', w - 102, 22);
          ctx.restore();
        }

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [stateRef, phase, aimAngle, isNight, isZh]);

  const handlePointerDown = (e) => {
    if (phase !== 'aim') return;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragRef.current = { active: true, startY: clientY, startAngle: aimAngle };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active || phase !== 'aim') return;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dy = dragRef.current.startY - clientY;
    onChangeAim(clampAngle(Math.round(dragRef.current.startAngle + dy * 0.35)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <canvas
      ref={canvasRef}
      data-castle-canvas="true"
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
      className={`w-full h-full block touch-none select-none ${phase === 'aim' ? 'cursor-ns-resize' : ''}`}
    />
  );
};

function hFromRect(rect) {
  return rect.height || 240;
}

function srand(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawCastleSide(ctx, sideState, elapsedSec, isNight, isWinner, aimDeg, isAiming, archerSprite) {
  const { side, geo, blocks, covers, archers, name, shieldPoints, shieldUntil, fortifyLevel } = sideState;
  const isRed = side === 'red';
  const dir = isRed ? 1 : -1;
  const accent = isRed ? '#c0392b' : '#2563eb';
  const gy = geo.groundY ?? GROUND_Y;
  const baseY = geo.bodyBottom;
  const xStart = geo.x;
  const w = geo.width;
  const bodyH = geo.bodyH;
  const topY = geo.bodyTop;
  const gx = geo.centerX;

  const colAlive = (colIdx) => blocks.some((b) => b.col === colIdx && b.hp > 0);
  const blockAtAlive = (colIdx, rowFromBottom) => {
    const targetRow = geo.cfg.rows - 1 - rowFromBottom;
    return blocks.some((b) => b.col === colIdx && b.row === targetRow && b.hp > 0);
  };

  // 1. Ground shadow & Pedestal (moat + bridge + reeds / rock + steps / terrace)
  ctx.fillStyle = 'rgba(40,60,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(xStart + w / 2, gy + 9, w * 0.64, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  if (geo.cfg.pedestalType === 'moat') {
    const moatW = 114;
    const zX1 = isRed ? xStart + w - 4 : xStart - moatW + 4;
    const zCx = zX1 + moatW / 2;
    const wy = gy + 4;

    ctx.fillStyle = 'rgba(40,60,30,0.22)';
    ctx.beginPath();
    ctx.ellipse(zCx, wy + 11, 60, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    const wg = ctx.createLinearGradient(0, wy - 6, 0, wy + 26);
    wg.addColorStop(0, isNight ? '#1e4e68' : '#9fd6ec');
    wg.addColorStop(0.55, isNight ? '#153a52' : '#6ebee0');
    wg.addColorStop(1, isNight ? '#0e283a' : '#4f9cc8');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(zCx, wy + 5, 57, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Water ripples
    for (let i = 0; i < 4; i++) {
      const rx = zCx - 38 + i * 25 + Math.sin(elapsedSec * 1.7 + i * 2.1 + xStart) * 4;
      ctx.beginPath();
      ctx.ellipse(rx, wy + 6 + ((i * 5) % 9), 13, 2.8, 0, 0, Math.PI);
      ctx.stroke();
    }

    // Lily pads & lotus
    [[-30, 8], [16, 11], [36, 4]].forEach(([ox, oy]) => {
      ctx.fillStyle = 'rgba(72,150,84,0.9)';
      ctx.beginPath();
      ctx.ellipse(zCx + ox, wy + oy, 8.5, 3.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#f6c9d8';
    ctx.beginPath();
    ctx.arc(zCx + 16, wy + 8, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Shore stones
    ctx.fillStyle = '#9a9186';
    for (let j = 0; j < 7; j++) {
      const a = Math.PI * (0.08 + j * 0.14);
      const sx2 = zCx + Math.cos(a) * 57;
      const sy2 = wy + 5 + Math.sin(a) * 13;
      ctx.beginPath();
      ctx.ellipse(sx2, sy2, 6.5 - (j % 3), 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cattail reeds
    [zX1 + 7, zX1 + 15, zX1 + moatW - 8, zX1 + moatW - 16, zCx - 44].forEach((rx3, idx) => {
      const rh = 26 + ((idx * 13) % 14);
      ctx.strokeStyle = 'rgba(62,125,68,0.9)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rx3, wy + 12);
      ctx.quadraticCurveTo(rx3 + (idx % 2 ? 3 : -3), wy + 12 - rh * 0.6, rx3 + (idx % 2 ? 6 : -6), wy + 12 - rh);
      ctx.stroke();
      ctx.fillStyle = '#8a6238';
      ctx.beginPath();
      ctx.ellipse(rx3 + (idx % 2 ? 6 : -6), wy + 8 - rh, 2.6, 6, idx % 2 ? 0.25 : -0.25, 0, Math.PI * 2);
      ctx.fill();
    });

    // Wooden bridge
    const bx = isRed ? xStart + w - 8 : zX1 - 4;
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.roundRect(bx, gy - 5, 102, 7.5, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#6d4c2f';
    [bx + 8, bx + 50, bx + 92].forEach((px) => ctx.fillRect(px - 2.4, gy + 1, 4.8, 11));
  } else if (geo.baseH > 0) {
    const rock = geo.cfg.pedestalType === 'rock';
    const tl = isRed ? xStart - 8 : xStart - 10;
    const tr = isRed ? xStart + w + 10 : xStart + w + 8;
    const bl = isRed ? xStart - 24 : xStart - 32;
    const br = isRed ? xStart + w + 32 : xStart + w + 24;
    const grad = ctx.createLinearGradient(0, baseY, 0, gy + 8);
    if (rock) {
      grad.addColorStop(0, isNight ? '#4b453d' : '#a08c72');
      grad.addColorStop(0.55, isNight ? '#3c362e' : '#857257');
      grad.addColorStop(1, isNight ? '#2a251f' : '#66553f');
    } else {
      grad.addColorStop(0, isNight ? '#44403c' : '#968a76');
      grad.addColorStop(1, isNight ? '#292524' : '#6f6455');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tl, baseY);
    ctx.lineTo(tr, baseY);
    if (rock) {
      ctx.lineTo(tr + 9, baseY + geo.baseH * 0.38);
      ctx.lineTo(tr + 15, baseY + geo.baseH * 0.72);
    }
    ctx.lineTo(br, gy + 7);
    ctx.lineTo(bl, gy + 7);
    if (rock) {
      ctx.lineTo(bl + 8, baseY + geo.baseH * 0.7);
      ctx.lineTo(bl + 13, baseY + geo.baseH * 0.36);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (rock) {
      // Moss & stone steps
      ctx.fillStyle = 'rgba(86,140,74,0.55)';
      [[0.18, 0.55, 16], [0.58, 0.8, 20], [0.84, 0.45, 13]].forEach(([mx, my, mr]) => {
        ctx.beginPath();
        ctx.ellipse(xStart + w * mx, baseY + geo.baseH * my, mr, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      for (let si = 0; si < 3; si++) {
        const sw = 48 - si * 7;
        const sy = baseY + si * (geo.baseH / 3);
        ctx.fillStyle = si % 2 ? '#9a8a72' : '#a8977c';
        ctx.beginPath();
        ctx.roundRect(gx - sw / 2, sy, sw, geo.baseH / 3 + 1.5, 2.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(52,40,28,0.5)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  // Pedestal top slate ledge
  ctx.fillStyle = isRed ? '#7d6f5c' : '#646e82';
  ctx.beginPath();
  ctx.roundRect(xStart - 9, baseY - 9, w + 18, 11, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,40,28,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 2. Rear Tower Wall (behind blocks)
  const towerW = 62;
  const towerLift = 58;
  const tx = isRed ? xStart + 6 : xStart + w - 6 - towerW;
  const ty = topY - towerLift;
  const tAlive = colAlive(isRed ? 0 : geo.cfg.cols - 1) || colAlive(isRed ? 1 : geo.cfg.cols - 2);
  if (tAlive) {
    const tGrad = ctx.createLinearGradient(tx, ty, tx, ty + 70);
    tGrad.addColorStop(0, isRed ? '#b3a189' : '#9aa0b4');
    tGrad.addColorStop(1, isRed ? '#84755f' : '#6d7488');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty + 16, towerW, towerLift - 8, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // 3. Stone Blocks with Paiwan/Rukai Hundred-Pacer Diamond Carvings
  for (const b of blocks) {
    if (b.hp <= 0) continue;
    const seed = b.col * 17 + b.row * 31 + (isRed ? 1 : 99);
    const v = srand(seed);
    const baseRgb = isRed ? [168, 150, 128] : [150, 152, 168];
    const nightDim = isNight ? 0.62 : 1;
    const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w * 0.4, b.y + b.h);
    grad.addColorStop(
      0,
      `rgb(${Math.round((baseRgb[0] + v * 22 - 8) * nightDim)},${Math.round((baseRgb[1] + v * 18 - 6) * nightDim)},${Math.round((baseRgb[2] + v * 14 - 4) * nightDim)})`
    );
    grad.addColorStop(
      1,
      `rgb(${Math.round((baseRgb[0] - 38 + v * 16) * nightDim)},${Math.round((baseRgb[1] - 36 + v * 14) * nightDim)},${Math.round((baseRgb[2] - 30 + v * 10) * nightDim)})`
    );

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(b.x + 0.8, b.y + 0.8, b.w - 1.6, b.h - 1.6, 3.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.5)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Top highlight
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.fillRect(b.x + 2, b.y + 1.6, b.w - 4, 2.4);

    // Seeded stone grain
    ctx.fillStyle = 'rgba(70,56,40,0.25)';
    for (let i = 0; i < 4; i++) {
      const px = b.x + 4 + srand(seed + i * 3.1) * (b.w - 8);
      const py = b.y + 4 + srand(seed + i * 7.7) * (b.h - 8);
      ctx.beginPath();
      ctx.arc(px, py, 1 + srand(seed + i) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Paiwan Hundred-Pacer snake diamond carving
    const dColor = isRed ? 'rgba(190,52,36,0.52)' : 'rgba(29,78,158,0.52)';
    ctx.strokeStyle = dColor;
    ctx.lineWidth = 1.4;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6.5);
    ctx.lineTo(cx + 8.5, cy);
    ctx.lineTo(cx, cy + 6.5);
    ctx.lineTo(cx - 8.5, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = dColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Armor rivets if fortified
    if (fortifyLevel > 0) {
      ctx.strokeStyle = 'rgba(84,96,110,0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(b.x + 2.4, b.y + 2.4, b.w - 4.8, b.h - 4.8, 3);
      ctx.stroke();
    }

    // Nighttime warm windows
    if (isNight && b.row % 2 === 1 && b.col % 2 === 1) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(b.x + 11, b.y + 7, 10, 11);
    }

    // Cracks
    if (b.hp < b.maxHp) {
      ctx.strokeStyle = 'rgba(28,18,12,0.88)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const sx = b.x + 5 + srand(seed * 2) * 10;
      ctx.moveTo(sx, b.y + 2);
      ctx.lineTo(sx + 7, b.y + 10);
      ctx.lineTo(sx + 1, b.y + 16);
      ctx.lineTo(sx + 10, b.y + b.h - 2);
      ctx.stroke();
    }
  }

  // 4. Castle Gate + Hanging Lanterns + Banners + Climbing Vines
  const midCol = Math.floor((geo.cfg.cols - 1) / 2);
  if (blockAtAlive(midCol, 0) || blockAtAlive(midCol, 1)) {
    ctx.fillStyle = '#3d2c1c';
    ctx.beginPath();
    ctx.roundRect(gx - 16, baseY - 48, 32, 48, 13);
    ctx.fill();
    ctx.fillStyle = '#6d4c2f';
    ctx.beginPath();
    ctx.roundRect(gx - 13, baseY - 45, 26, 45, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,26,14,0.7)';
    ctx.lineWidth = 1.6;
    [-7, 0, 7].forEach((off) => {
      ctx.beginPath();
      ctx.moveTo(gx + off, baseY - 44);
      ctx.lineTo(gx + off, baseY - 1);
      ctx.stroke();
    });
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(gx - 16, baseY - 48, 32, 48, 13);
    ctx.stroke();
    ctx.strokeStyle = '#e8c766';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(gx - 6, baseY - 22, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + 6, baseY - 22, 3.6, 0, Math.PI * 2);
    ctx.stroke();

    // Hanging glowing lanterns
    [-30, 30].forEach((off) => {
      const lx = gx + off;
      const ly = baseY - 56 + Math.sin(elapsedSec * 2.4 + off) * 1.6;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 17);
      glow.addColorStop(0, isNight ? 'rgba(255,205,95,0.92)' : 'rgba(255,190,90,0.7)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(lx - 3, ly - 10, 6, 3);
      ctx.fillRect(lx - 3, ly + 7, 6, 3);
    });
  }

  // Hanging vertical banners
  [-52, 52].forEach((off) => {
    const bx = gx + off;
    const by = topY + 8;
    const wave = Math.sin(elapsedSec * 3.4 + off) * 2.4;
    const bc = Math.max(0, Math.min(geo.cfg.cols - 1, Math.floor((bx - xStart) / geo.cfg.blockW)));
    if (!colAlive(bc)) return;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by);
    ctx.lineTo(bx + 8, by);
    ctx.lineTo(bx + 8 + wave, by + 34);
    ctx.lineTo(bx, by + 27);
    ctx.lineTo(bx - 8 + wave, by + 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,33,24,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by + 7);
    ctx.lineTo(bx + 4.6, by + 13);
    ctx.lineTo(bx, by + 19);
    ctx.lineTo(bx - 4.6, by + 13);
    ctx.closePath();
    ctx.stroke();
  });

  // Climbing ivy vines
  const vineH = Math.min(96, bodyH - 14);
  [14, w - 16].forEach((off, idx) => {
    const vx = xStart + off;
    if (!colAlive(Math.max(0, Math.min(geo.cfg.cols - 1, Math.floor(off / geo.cfg.blockW))))) return;
    ctx.strokeStyle = 'rgba(62,125,68,0.75)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(vx, baseY - 4);
    ctx.quadraticCurveTo(vx + (idx ? -7 : 7), baseY - vineH * 0.55, vx, baseY - vineH);
    ctx.stroke();
    ctx.fillStyle = 'rgba(76,150,80,0.85)';
    for (let i = 0; i < 6; i++) {
      const ly = baseY - 16 - (i * (vineH - 20)) / 5;
      ctx.beginPath();
      ctx.ellipse(vx + (i % 2 ? 6 : -6), ly, 6, 3.2, i % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 5. Archers (Muse's keyed WebP sprites + nocked bow at hand)
  for (const arc of archers) {
    if (!arc.alive) continue;
    const cheerJump = isWinner ? Math.abs(Math.sin(elapsedSec * 6.4 + arc.bobPhase)) * 11 : 0;
    const bob = Math.sin(elapsedSec * 2.1 + arc.bobPhase) * 1.0;
    const sway = Math.sin(elapsedSec * 1.6 + arc.bobPhase) * 0.7;
    const ax = arc.x + sway;
    const ay = arc.y - cheerJump + bob;
    const h = 42;
    const drawAngle = isWinner ? 62 + Math.sin(elapsedSec * 6.4 + arc.bobPhase) * 16 : aimDeg;

    let hx = ax + dir * 12;
    let hy = ay - h * 0.72;

    if (archerSprite) {
      const sw = (h * archerSprite.sw) / archerSprite.sh;
      const dx = ax - sw * archerSprite.bodyFrac;
      const dy = ay - h;
      ctx.fillStyle = 'rgba(40,60,30,0.22)';
      ctx.beginPath();
      ctx.ellipse(ax, ay + 2, sw * 0.3, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(
        archerSprite.canvas,
        archerSprite.sx,
        archerSprite.sy,
        archerSprite.sw,
        archerSprite.sh,
        dx,
        dy,
        sw,
        h
      );
      hx = dx + sw * archerSprite.handFracX;
      hy = dy + h * archerSprite.handFracY;
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(ax - 6, ay - h, 12, h, 6);
      ctx.fill();
    }

    // Muse's wooden bow with bowstring & nocked arrow
    const aimRad = (drawAngle * Math.PI) / 180;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(dir, 1);
    ctx.rotate(-aimRad);
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(2, 0, 13, -1.28, 1.28);
    ctx.stroke();
    const bx = 2 + Math.cos(1.28) * 13;
    const by = Math.sin(1.28) * 13;
    const pull = isAiming ? -7 : 1;
    ctx.strokeStyle = 'rgba(255,252,240,0.95)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bx, -by);
    ctx.lineTo(pull, 0);
    ctx.lineTo(bx, by);
    ctx.stroke();
    if (isAiming) {
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pull, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      ctx.fillStyle = '#eceff1';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(19, -3.2);
      ctx.lineTo(19, 3.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Front Covers: Merlons (城垛) on actual surviving top + 2nd-story Arrow-Slit Parapet + Gate Walls + Tower Spire
  const merlons = Math.max(5, geo.cfg.cols);
  for (let i = 0; i < merlons; i++) {
    const mx = xStart + 6 + (i * (w - 12)) / (merlons - 1);
    const colIdx = Math.max(0, Math.min(geo.cfg.cols - 1, Math.floor((mx - xStart) / geo.cfg.blockW)));
    const colBlocks = blocks.filter((b) => b.col === colIdx && b.hp > 0);
    if (colBlocks.length < geo.cfg.rows - 1) continue;
    const colTopY = Math.min(...colBlocks.map((b) => b.y));
    const nearCov = covers.find((c) => c.kind === 'merlon' && Math.abs(c.x - mx) < 26);
    const broken = nearCov && nearCov.hp <= 0;
    const mh = broken ? 7 : 17;
    ctx.fillStyle = isRed ? '#97836a' : '#7c8499';
    ctx.beginPath();
    ctx.roundRect(mx - 8, colTopY - mh, 16, mh + 3, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(mx - 6, colTopY - mh + 1.5, 12, 2.4);
  }

  // Second-story arrow-slit parapet (二層射箭孔胸牆)
  const slitCovers = covers.filter((c) => c.kind === 'arrowSlit' && c.hp > 0);
  if (slitCovers.length > 0 && blockAtAlive(midCol, 1)) {
    const bandY = baseY - bodyH * 0.56;
    ctx.fillStyle = isRed ? 'rgba(151,131,106,0.96)' : 'rgba(124,132,153,0.96)';
    ctx.beginPath();
    ctx.roundRect(xStart + 22, bandY, w - 44, 20, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (const sc of slitCovers) {
      ctx.fillStyle = '#2e2418';
      ctx.beginPath();
      ctx.roundRect(sc.x - 3.2, bandY + 3, 6.4, 13, 3);
      ctx.fill();
    }
  }

  // Gate side low walls
  [24, w - 24].forEach((off) => {
    const wx = xStart + off;
    const colIdx = Math.max(0, Math.min(geo.cfg.cols - 1, Math.floor(off / geo.cfg.blockW)));
    if (!blockAtAlive(colIdx, 0)) return;
    ctx.fillStyle = isRed ? '#97836a' : '#7c8499';
    ctx.beginPath();
    ctx.roundRect(wx - 19, baseY - 27, 38, 27, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,40,28,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Pointed Tower Spire + Flag
  if (tAlive) {
    ctx.fillStyle = isRed ? '#8a4a38' : '#3d5a80';
    ctx.beginPath();
    ctx.moveTo(tx - 9, ty + 20);
    ctx.lineTo(tx + towerW / 2, ty - 20);
    ctx.lineTo(tx + towerW + 9, ty + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,33,24,0.6)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.4;
    for (let j = 1; j < 4; j++) {
      ctx.beginPath();
      ctx.moveTo(tx - 9 + (j * (towerW / 2 + 9)) / 4, ty + 20 - j * 10);
      ctx.lineTo(tx + towerW + 9 - (j * (towerW / 2 + 9)) / 4, ty + 20 - j * 10);
      ctx.stroke();
    }
    const fx = tx + towerW / 2;
    const fy = ty - 20;
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 24);
    ctx.stroke();
    const flap = Math.sin(elapsedSec * 6 + fx) * 3;
    const flen = 24 + (sideState.pendingBuff?.tailwind ? 12 : 0) + (sideState.pendingBuff?.kamikaze ? 16 : 0);
    ctx.fillStyle = sideState.pendingBuff?.kamikaze ? '#f2c14e' : accent;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 24);
    ctx.lineTo(fx + dir * flen, fy - 18 + flap);
    ctx.lineTo(fx, fy - 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(fx + dir * 8, fy - 17.5 + flap * 0.4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shield Dome
  if (shieldPoints > 0 && elapsedSec < shieldUntil) {
    const r = Math.max(w, bodyH) * 0.65;
    ctx.save();
    ctx.strokeStyle = `rgba(79,195,247,${0.35 + 0.65 * (shieldPoints / 30)})`;
    ctx.fillStyle = 'rgba(129,212,250,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, geo.centerY, r, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Wooden Name Signpost (no terrain words!)
  const signY = gy + 6;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(gx - 48, signY, 96, 20);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx - 48, signY, 96, 20);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name.slice(0, 8), gx, signY + 14);
  ctx.textAlign = 'left';
}

function drawArrow(ctx, arr, isNight) {
  const angle = Math.atan2(arr.vy, arr.vx);

  if (arr.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = arr.kamikaze
      ? 'rgba(250, 204, 21, 0.85)'
      : arr.kind === 'fire'
      ? 'rgba(251, 146, 60, 0.7)'
      : arr.kind === 'bomb'
      ? 'rgba(239, 68, 68, 0.75)'
      : isNight
      ? 'rgba(226, 232, 240, 0.25)'
      : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = arr.kamikaze || arr.kind !== 'normal' ? 3 : 1.5;
    ctx.beginPath();
    arr.trail.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(arr.x, arr.y);
  ctx.rotate(angle);

  ctx.strokeStyle = isNight && arr.kind === 'normal' ? 'rgba(203, 213, 225, 0.55)' : '#fef3c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();

  if (arr.kind === 'fire') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (arr.kind === 'bomb') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(7, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(10, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = arr.from === 'red' ? '#ef4444' : '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(5, -3);
    ctx.lineTo(5, 3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawCrow(ctx, crow, elapsedSec) {
  const isHit = crow.state === 'hit' || crow.state === 'roasted';
  const isRoasted = crow.state === 'roasted';
  const body = isRoasted ? '#2e2119' : '#14181d';
  const sheen = isRoasted ? '#4a3423' : '#2c3644';

  ctx.save();
  ctx.translate(crow.x, crow.y);
  if (isHit) ctx.rotate(Math.sin(elapsedSec * 14) * 0.45);
  else ctx.rotate(Math.sin(elapsedSec * 5.2) * 0.06);

  // Tail feathers (3 slender)
  ctx.fillStyle = body;
  for (let i = -1; i <= 1; i++) {
    ctx.save();
    ctx.translate(6.5, 1);
    ctx.rotate(i * 0.3);
    ctx.beginPath();
    ctx.ellipse(4.5, 0, 5.2, 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Slender teardrop body (~2/3 archer height)
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 4.9, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(-2, -2.2, 7.5, 2.6, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Wing
  const flapA = crow.state === 'flying' ? Math.sin(elapsedSec * 15) * 0.85 : 1.1;
  ctx.save();
  ctx.translate(0, -2);
  ctx.rotate(-flapA);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(7, -9, 15, -8);
  ctx.quadraticCurveTo(9, -1, 2, 2.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Kicking legs when hit
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  const kick = isHit ? Math.sin(elapsedSec * 26) * 2.6 : 0;
  ctx.beginPath();
  ctx.moveTo(-2.5, 4.2);
  ctx.lineTo(-3.5 + kick, 8.6);
  ctx.moveTo(2, 4.2);
  ctx.lineTo(3 - kick, 8.6);
  ctx.stroke();

  // Head
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(-10.5, -4, 5.4, 0, Math.PI * 2);
  ctx.fill();

  // Beak (wide open with pink tongue on hit!)
  ctx.fillStyle = '#454b54';
  if (isHit) {
    ctx.beginPath();
    ctx.moveTo(-14.5, -6.8);
    ctx.lineTo(-20.5, -10.6);
    ctx.lineTo(-14.8, -4.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14.5, -2.8);
    ctx.lineTo(-19.5, 1.6);
    ctx.lineTo(-14, -1.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c96a7a';
    ctx.beginPath();
    ctx.ellipse(-15.2, -3.2, 2.8, 1.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14.8, -6.2);
    ctx.lineTo(-20, -3.6);
    ctx.lineTo(-14.8, -1.8);
    ctx.closePath();
    ctx.fill();
  }

  // Eyes (exaggerated mismatched eyes on hit, glowing yellow when woken at night)
  if (isHit) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-12.4, -5.6, 3.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-6.8, -7.2, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181d';
    ctx.beginPath();
    ctx.arc(-13.6, -6.1, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-7.4, -7.5, 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (crow.state === 'awake') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-12, -5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-12, -5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181d';
    ctx.beginPath();
    ctx.arc(-12.6, -5, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isRoasted) {
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔥', 14, -6 + Math.sin(elapsedSec * 17) * 1.6);
  }

  ctx.restore();
}

function drawPine(ctx, x, y, s, isNight) {
  ctx.save();
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 14 * s);
  ctx.stroke();
  ctx.fillStyle = isNight ? 'rgba(30,72,48,0.85)' : 'rgba(52,118,70,0.78)';
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * s;
    const ty = y - (12 + i * 13) * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, ty);
    ctx.lineTo(x, ty - 20 * s);
    ctx.lineTo(x + w / 2, ty);
    ctx.quadraticCurveTo(x, ty + 5 * s, x - w / 2, ty);
    ctx.fill();
  }
  ctx.restore();
}

function drawBamboo(ctx, x, y, s, isNight) {
  ctx.save();
  const stalks = [-8, 0, 9];
  stalks.forEach((off, idx) => {
    const bx = x + off * s;
    const h = (38 + idx * 7) * s;
    ctx.strokeStyle = isNight ? '#2d5a3c' : '#558b2f';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + (idx - 1) * 3 * s, y - h);
    ctx.stroke();
    ctx.fillStyle = isNight ? '#3d734e' : '#7cb342';
    ctx.beginPath();
    ctx.ellipse(bx + 5 * s, y - h * 0.75, 6 * s, 2.2 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawLily(ctx, x, y, s, isNight) {
  ctx.save();
  ctx.strokeStyle = isNight ? '#2e6041' : '#558b2f';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 11 * s);
  ctx.stroke();
  ctx.fillStyle = isNight ? '#e2e8f0' : '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x - 3 * s, y - 12 * s, 3.2 * s, 1.8 * s, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + 3 * s, y - 12 * s, 3.2 * s, 1.8 * s, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(x, y - 12 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
