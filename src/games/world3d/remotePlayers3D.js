import * as THREE from 'three';
import { createOverheadQuestMarker, updateOverheadQuestMarker } from './questMarker3D';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';
import {
  getSeededFreeOutfit,
  resolveAvatarOutfit,
  decodeCompactOutfit,
  isValidCompactOutfitCode
} from './avatarCatalog';
import {
  createTagDisguiseMesh,
  createGhostOverheadMarker,
  updateGhostOverheadMarker,
  createTagCountdownSprite,
  updateTagCountdownSprite,
  applyAvatarProtectionOpacity
} from './tagVisuals3D';

/**
 * Lightweight 30-Player Remote Avatar Pool for Three.js (iPad Safari optimized).
 * - Uses shared Paper-Doll geometries & cached CanvasTextures via avatarBuilder3D
 * - Uses translucent ground shadow discs instead of dynamic castShadow
 * - Renders nametag via cached CanvasTexture + Sprite (hidden while disguised in Tag)
 * - Renders overhead quest markers (! / ★), bouncing Tag Ghost icon, and 3/2/1 countdowns
 */

const NPC_SUIT_PALETTES = {
  neon_lime: { topHex: '#a3e635', bottomHex: '#facc15', accentHex: '#06b6d4' },
  neon_pink: { topHex: '#ec4899', bottomHex: '#22d3ee', accentHex: '#facc15' }
};

function drawBadgeCanvas(labelText, badgeIcon, isTeacher, isTagNpc = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Pill background
  ctx.fillStyle = isTeacher
    ? 'rgba(217, 119, 6, 0.92)'
    : isTagNpc
      ? 'rgba(109, 40, 217, 0.92)'
      : 'rgba(15, 23, 42, 0.82)';
  ctx.strokeStyle = isTeacher
    ? 'rgba(254, 240, 138, 0.95)'
    : isTagNpc
      ? 'rgba(103, 232, 249, 0.95)'
      : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;

  const w = 376;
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
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const text = `${badgeIcon ? badgeIcon + ' ' : ''}${labelText}`.slice(0, 28);
  const maxTextWidth = w - 28;
  let chosenFontSize = 19;
  for (const size of [26, 22, 19]) {
    ctx.font = `bold ${size}px sans-serif`;
    chosenFontSize = size;
    if (ctx.measureText(text).width <= maxTextWidth) break;
  }
  ctx.font = `bold ${chosenFontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1, w - 24);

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
    const isTagNpc = Boolean(player.isTagNpc);
    const npcSuitColors = isTagNpc
      ? (NPC_SUIT_PALETTES[player.npcVariant] || NPC_SUIT_PALETTES.neon_lime)
      : null;
    const outfit = this._resolveOutfit(player, id, isTeacher);
    const outfitKey = `${JSON.stringify(outfit)}|${player.npcVariant || ''}`;

    const group = new THREE.Group();
    const doll = createPaperDollAvatar(outfit, {
      useShadowDisc: true,
      castShadow: false,
      npcSuitColors
    });
    group.add(doll);

    const badgeIcon = this._resolveBadgeIcon(player);
    const tex = new THREE.CanvasTexture(
      drawBadgeCanvas(player.displayName || id, badgeIcon, isTeacher, isTagNpc)
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    const topH = doll.userData?.limbs?.topHeight || 2.05;
    sprite.position.set(0, topH + 0.35, 0);
    sprite.scale.set(2.85, 0.52, 1);

    const questMarker = createOverheadQuestMarker();
    const ghostMarker = createGhostOverheadMarker();
    const countdownSprite = createTagCountdownSprite();

    group.add(sprite, questMarker.root, ghostMarker.root, countdownSprite.sprite);
    group.position.set(player.x || 0, 0, player.z || 0);
    this.root.add(group);

    return {
      group,
      doll,
      disguiseMesh: null,
      disguiseType: null,
      outfitKey,
      sprite,
      spriteMat,
      tex,
      questMarker,
      ghostMarker,
      countdownSprite,
      questStatus: player.questStatus || 'none',
      badgeKey: `${player.displayName}|${badgeIcon}|${isTeacher}|${isTagNpc}`,
      targetX: player.x || 0,
      targetZ: player.z || 0,
      targetYaw: player.yaw || 0,
      seatId: player.seatId || null,
      walkPhase: 0,
      isTagGhost: false,
      tagProtectedUntil: 0,
      countdownText: ''
    };
  }

  _resolveBadgeIcon(player) {
    if (player.isVerifiedTeacher) return '🏫';
    if (player.isTagNpc) return '🤖';
    return '';
  }

  sync(remotePlayers, currentSceneId, { inTagMode = false, tagState = null } = {}) {
    const activeIds = new Set();
    const now = Date.now();

    const globalCountdownText =
      inTagMode && tagState?.phase === 'countdown' && tagState.countdownEndsAt > now
        ? String(Math.min(3, Math.max(1, Math.ceil((tagState.countdownEndsAt - now) / 1000))))
        : '';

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

      const isGhost = Boolean(inTagMode && tagState?.phase === 'playing' && tagState.ghostId === id);
      const nextDisguise = inTagMode && !isGhost && p.tagDisguise ? String(p.tagDisguise) : null;
      if (nextDisguise !== entry.disguiseType) {
        if (entry.disguiseMesh) {
          entry.group.remove(entry.disguiseMesh);
          entry.disguiseMesh = null;
        }
        entry.disguiseType = nextDisguise;
        if (nextDisguise) {
          entry.disguiseMesh = createTagDisguiseMesh(nextDisguise);
          entry.group.add(entry.disguiseMesh);
          entry.doll.visible = false;
        } else {
          entry.doll.visible = true;
        }
      }

      entry.isTagGhost = isGhost;
      entry.tagProtectedUntil = inTagMode ? (Number(p.tagProtectedUntil) || 0) : 0;

      let cdText = globalCountdownText;
      if (!cdText && inTagMode && isGhost && tagState?.ghostActiveSince === 0 && tagState?.ghostFreezeEndsAt > now) {
        cdText = String(Math.min(3, Math.max(1, Math.ceil((tagState.ghostFreezeEndsAt - now) / 1000))));
      }
      if (!cdText && inTagMode && entry.tagProtectedUntil > now) {
        cdText = String(Math.min(3, Math.max(1, Math.ceil((entry.tagProtectedUntil - now) / 1000))));
      }
      entry.countdownText = cdText;

      entry.targetX = p.x ?? entry.targetX;
      entry.targetZ = p.z ?? entry.targetZ;
      entry.targetYaw = p.yaw ?? entry.targetYaw;
      entry.seatId = p.seatId || null;
      entry.questStatus = inTagMode ? 'none' : (p.questStatus || 'none');

      const badgeIcon = this._resolveBadgeIcon(p);
      const isTeacher = Boolean(p.isVerifiedTeacher);
      const isTagNpc = Boolean(p.isTagNpc);
      const nextKey = `${p.displayName}|${badgeIcon}|${isTeacher}|${isTagNpc}`;
      if (nextKey !== entry.badgeKey) {
        entry.badgeKey = nextKey;
        const nextTex = new THREE.CanvasTexture(drawBadgeCanvas(p.displayName || id, badgeIcon, isTeacher, isTagNpc));
        nextTex.colorSpace = THREE.SRGBColorSpace;
        entry.tex.dispose();
        entry.tex = nextTex;
        entry.spriteMat.map = nextTex;
        entry.spriteMat.needsUpdate = true;
      }
    });

    // Remove players who left or changed scenes
    for (const [id, entry] of this.avatars.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(entry.group);
        entry.tex.dispose();
        entry.spriteMat.dispose();
        entry.countdownSprite.tex.dispose();
        entry.countdownSprite.mat.dispose();
        this.avatars.delete(id);
      }
    }
  }

  triggerJump(playerId) {
    if (!playerId) return;
    const entry = this.avatars.get(playerId);
    if (!entry || entry.seatId) return;
    entry.jumpStartedAt = performance.now();
  }

  update(dt, localX, localZ, isIndoor, timeSec = 0) {
    const maxBadgeDist = isIndoor ? 28 : 22;
    const lerpFactor = Math.min(1, dt * 10);
    const now = Date.now();
    const perfNow = performance.now();
    const JUMP_DURATION_MS = 450;
    const JUMP_HEIGHT = 0.82;

    this.avatars.forEach((entry) => {
      const dx = entry.targetX - entry.group.position.x;
      const dz = entry.targetZ - entry.group.position.z;
      const moveDist = Math.hypot(dx, dz);

      if (entry.seatId && !entry.disguiseType) {
        entry.jumpStartedAt = 0;
        entry.group.position.set(entry.targetX, -0.24, entry.targetZ);
        entry.group.rotation.y = entry.targetYaw;
        animatePaperDollLimbs(entry.doll, { isSeated: true });
      } else {
        entry.group.position.x += dx * lerpFactor;
        entry.group.position.z += dz * lerpFactor;
        let jumpY = 0;
        if (entry.jumpStartedAt > 0) {
          const elapsed = perfNow - entry.jumpStartedAt;
          if (elapsed < JUMP_DURATION_MS) {
            const p = elapsed / JUMP_DURATION_MS;
            jumpY = 4 * JUMP_HEIGHT * p * (1 - p);
          } else {
            entry.jumpStartedAt = 0;
          }
        }
        entry.group.position.y = jumpY;

        let diff = entry.targetYaw - entry.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.group.rotation.y += diff * lerpFactor;

        if (!entry.disguiseType) {
          const isMoving = moveDist > 0.08;
          if (isMoving) {
            entry.walkPhase += dt * 10;
          } else {
            entry.walkPhase = 0;
          }
          animatePaperDollLimbs(entry.doll, { isMoving, walkPhase: entry.walkPhase, isSeated: false });
        }
      }

      const isProtected = entry.tagProtectedUntil > now;
      if (!entry.disguiseType) {
        applyAvatarProtectionOpacity(entry.doll, isProtected, timeSec);
      }

      const distToLocal = Math.hypot(entry.group.position.x - localX, entry.group.position.z - localZ);
      entry.sprite.visible = !entry.disguiseType && distToLocal <= maxBadgeDist;
      updateOverheadQuestMarker(entry.questMarker, entry.questStatus, timeSec);

      const topH = entry.doll.userData?.limbs?.topHeight || 2.05;
      updateGhostOverheadMarker(entry.ghostMarker, entry.isTagGhost, timeSec, topH + 0.72);
      updateTagCountdownSprite(
        entry.countdownSprite,
        entry.countdownText,
        entry.isTagGhost ? topH + 1.35 : topH + 0.85
      );
    });
  }

  dispose() {
    for (const entry of this.avatars.values()) {
      this.root.remove(entry.group);
      entry.tex.dispose();
      entry.spriteMat.dispose();
      entry.countdownSprite.tex.dispose();
      entry.countdownSprite.mat.dispose();
    }
    this.avatars.clear();
    this.scene.remove(this.root);
  }
}
