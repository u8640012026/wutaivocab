import * as THREE from 'three';
import { createOverheadQuestMarker, updateOverheadQuestMarker } from './questMarker3D';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';
import {
  getSeededFreeOutfit,
  resolveAvatarOutfit,
  decodeCompactOutfit,
  isValidCompactOutfitCode
} from './avatarCatalog';

/**
 * Lightweight 30-Player Remote Avatar Pool for Three.js (iPad Safari optimized).
 * - Uses shared Paper-Doll geometries & cached CanvasTextures via avatarBuilder3D
 * - Uses translucent ground shadow discs instead of dynamic castShadow
 * - Renders nametag via cached CanvasTexture + Sprite
 * - Renders spinning/bobbing shared 3D red (!) and gold (★) quest status markers overhead
 */

function drawBadgeCanvas(labelText, badgeIcon, isTeacher) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Pill background
  ctx.fillStyle = isTeacher ? 'rgba(217, 119, 6, 0.92)' : 'rgba(15, 23, 42, 0.82)';
  ctx.strokeStyle = isTeacher ? 'rgba(254, 240, 138, 0.95)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;

  const w = 296;
  const h = 52;
  const x = 12;
  const y = 10;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const text = `${badgeIcon ? badgeIcon + ' ' : ''}${labelText}`.slice(0, 18);
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  return canvas;
}

export class RemotePlayerPool {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.avatars = new Map(); // playerId -> entry
  }

  _resolveOutfit(player, id, isTeacher) {
    if (isValidCompactOutfitCode(player.outfitCode)) {
      return decodeCompactOutfit(player.outfitCode);
    }
    if (player.outfit && typeof player.outfit === 'object') {
      return resolveAvatarOutfit(player.outfit);
    }
    return getSeededFreeOutfit(id, isTeacher);
  }

  _createAvatar(player) {
    const id = String(player.id);
    const isTeacher = Boolean(player.isVerifiedTeacher);
    const outfit = this._resolveOutfit(player, id, isTeacher);
    const outfitKey = JSON.stringify(outfit);

    const group = new THREE.Group();
    let doll = createPaperDollAvatar(outfit, { useShadowDisc: true, castShadow: false });
    group.add(doll);

    const badgeIcon = this._resolveBadgeIcon(player);
    const tex = new THREE.CanvasTexture(drawBadgeCanvas(player.displayName || id, badgeIcon, isTeacher));
    tex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    const topH = doll.userData?.limbs?.topHeight || 2.05;
    sprite.position.set(0, topH + 0.35, 0);
    sprite.scale.set(2.3, 0.52, 1);

    const questMarker = createOverheadQuestMarker();
    group.add(sprite, questMarker.root);
    group.position.set(player.x || 0, 0, player.z || 0);
    this.root.add(group);

    return {
      group,
      doll,
      outfitKey,
      sprite,
      spriteMat,
      tex,
      questMarker,
      questStatus: player.questStatus || 'none',
      badgeKey: `${player.displayName}|${badgeIcon}|${isTeacher}`,
      targetX: player.x || 0,
      targetZ: player.z || 0,
      targetYaw: player.yaw || 0,
      seatId: player.seatId || null,
      walkPhase: 0
    };
  }

  _resolveBadgeIcon(player) {
    if (player.isVerifiedTeacher) return '🏫';
    return '';
  }

  sync(remotePlayers, currentSceneId) {
    const activeIds = new Set();

    remotePlayers.forEach((p) => {
      if (!p || !p.id || p.sceneId !== currentSceneId) return;
      const id = String(p.id);
      activeIds.add(id);

      let entry = this.avatars.get(id);
      if (!entry) {
        entry = this._createAvatar(p);
        this.avatars.set(id, entry);
      } else if (isValidCompactOutfitCode(p.outfitCode) || (p.outfit && typeof p.outfit === 'object')) {
        const nextOutfit = this._resolveOutfit(p, id, Boolean(p.isVerifiedTeacher));
        const nextOutfitKey = JSON.stringify(nextOutfit);
        if (nextOutfitKey !== entry.outfitKey) {
          entry.outfitKey = nextOutfitKey;
          entry.group.remove(entry.doll);
          entry.doll = createPaperDollAvatar(nextOutfit, { useShadowDisc: true, castShadow: false });
          entry.group.add(entry.doll);
          const topH = entry.doll.userData?.limbs?.topHeight || 2.05;
          entry.sprite.position.set(0, topH + 0.35, 0);
        }
      }

      entry.targetX = p.x ?? entry.targetX;
      entry.targetZ = p.z ?? entry.targetZ;
      entry.targetYaw = p.yaw ?? entry.targetYaw;
      entry.seatId = p.seatId || null;
      entry.questStatus = p.questStatus || 'none';

      const badgeIcon = this._resolveBadgeIcon(p);
      const isTeacher = Boolean(p.isVerifiedTeacher);
      const nextKey = `${p.displayName}|${badgeIcon}|${isTeacher}`;
      if (nextKey !== entry.badgeKey) {
        entry.badgeKey = nextKey;
        const nextTex = new THREE.CanvasTexture(drawBadgeCanvas(p.displayName || id, badgeIcon, isTeacher));
        nextTex.colorSpace = THREE.SRGBColorSpace;
        entry.tex.dispose();
        entry.tex = nextTex;
        entry.spriteMat.map = nextTex;
        entry.spriteMat.needsUpdate = true;
      }
    });

    // Remove players who left or changed scenes (geometries/textures in avatarBuilder3D are shared & cached)
    for (const [id, entry] of this.avatars.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(entry.group);
        entry.tex.dispose();
        entry.spriteMat.dispose();
        this.avatars.delete(id);
      }
    }
  }

  update(dt, localX, localZ, isIndoor, timeSec = 0) {
    const maxBadgeDist = isIndoor ? 28 : 22;
    const lerpFactor = Math.min(1, dt * 10);

    this.avatars.forEach((entry) => {
      const dx = entry.targetX - entry.group.position.x;
      const dz = entry.targetZ - entry.group.position.z;
      const moveDist = Math.hypot(dx, dz);

      if (entry.seatId) {
        entry.group.position.set(entry.targetX, -0.24, entry.targetZ);
        entry.group.rotation.y = entry.targetYaw;
        animatePaperDollLimbs(entry.doll, { isSeated: true });
      } else {
        entry.group.position.x += dx * lerpFactor;
        entry.group.position.z += dz * lerpFactor;
        entry.group.position.y = 0;

        let diff = entry.targetYaw - entry.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.group.rotation.y += diff * lerpFactor;

        const isMoving = moveDist > 0.08;
        if (isMoving) {
          entry.walkPhase += dt * 10;
        } else {
          entry.walkPhase = 0;
        }
        animatePaperDollLimbs(entry.doll, { isMoving, walkPhase: entry.walkPhase, isSeated: false });
      }

      const distToLocal = Math.hypot(entry.group.position.x - localX, entry.group.position.z - localZ);
      entry.sprite.visible = distToLocal <= maxBadgeDist;
      updateOverheadQuestMarker(entry.questMarker, entry.questStatus, timeSec);
    });
  }

  dispose() {
    for (const entry of this.avatars.values()) {
      this.root.remove(entry.group);
      entry.tex.dispose();
      entry.spriteMat.dispose();
    }
    this.avatars.clear();
    this.scene.remove(this.root);
  }
}
