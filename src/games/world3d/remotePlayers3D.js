import * as THREE from 'three';
import { createOverheadQuestMarker, updateOverheadQuestMarker } from './questMarker3D';

/**
 * Lightweight 30-Player Remote Avatar Pool for Three.js (iPad Safari optimized).
 * - Shares geometries across all 30+ avatars
 * - Uses translucent ground shadow discs instead of dynamic castShadow
 * - Renders nametag via cached CanvasTexture + Sprite
 * - Renders spinning/bobbing shared 3D red (!) and gold (★) quest status markers overhead
 */

const SHARED_GEO = {
  leg: new THREE.BoxGeometry(0.22, 0.6, 0.22),
  torso: new THREE.BoxGeometry(0.58, 0.68, 0.36),
  arm: new THREE.BoxGeometry(0.18, 0.56, 0.18),
  head: new THREE.SphereGeometry(0.3, 12, 12),
  eye: new THREE.SphereGeometry(0.04, 6, 6),
  hat: new THREE.ConeGeometry(0.34, 0.26, 8),
  shadow: (() => {
    const g = new THREE.CircleGeometry(0.45, 16);
    g.rotateX(-Math.PI / 2);
    return g;
  })()
};

const SHARED_MAT = {
  leg: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
  head: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 }),
  eye: new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.28, depthWrite: false })
};

const COLOR_PALETTE = [
  0x0284c7, 0x059669, 0xd97706, 0x7c3aed, 0xdb2777, 0xe11d48, 0x0d9488, 0x4f46e5
];

function hashColor(idStr) {
  let h = 0;
  for (let i = 0; i < idStr.length; i++) {
    h = (h * 31 + idStr.charCodeAt(i)) >>> 0;
  }
  return COLOR_PALETTE[h % COLOR_PALETTE.length];
}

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

  _createAvatar(player) {
    const id = String(player.id);
    const isTeacher = Boolean(player.isVerifiedTeacher);
    const bodyColor = isTeacher ? 0xf59e0b : hashColor(id);

    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.65 });
    const hatMat = new THREE.MeshStandardMaterial({ color: isTeacher ? 0xfef08a : 0x38bdf8, roughness: 0.55 });

    const shadowDisc = new THREE.Mesh(SHARED_GEO.shadow, SHARED_MAT.shadow);
    shadowDisc.position.y = 0.02;

    const leftLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.leg);
    leftLeg.position.set(-0.15, 0.3, 0);
    const rightLeg = new THREE.Mesh(SHARED_GEO.leg, SHARED_MAT.leg);
    rightLeg.position.set(0.15, 0.3, 0);

    const torso = new THREE.Mesh(SHARED_GEO.torso, bodyMat);
    torso.position.set(0, 0.92, 0);

    const leftArm = new THREE.Mesh(SHARED_GEO.arm, bodyMat);
    leftArm.position.set(-0.4, 0.92, 0);
    const rightArm = new THREE.Mesh(SHARED_GEO.arm, bodyMat);
    rightArm.position.set(0.4, 0.92, 0);

    const head = new THREE.Mesh(SHARED_GEO.head, SHARED_MAT.head);
    head.position.set(0, 1.56, 0);

    const eyeL = new THREE.Mesh(SHARED_GEO.eye, SHARED_MAT.eye);
    eyeL.position.set(-0.1, 1.6, 0.26);
    const eyeR = new THREE.Mesh(SHARED_GEO.eye, SHARED_MAT.eye);
    eyeR.position.set(0.1, 1.6, 0.26);

    const hat = new THREE.Mesh(SHARED_GEO.hat, hatMat);
    hat.position.set(0, 1.9, 0);

    const badgeIcon = this._resolveBadgeIcon(player);
    const tex = new THREE.CanvasTexture(drawBadgeCanvas(player.displayName || id, badgeIcon, isTeacher));
    tex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 2.38, 0);
    sprite.scale.set(2.3, 0.52, 1);

    const questMarker = createOverheadQuestMarker();
    group.add(shadowDisc, leftLeg, rightLeg, torso, leftArm, rightArm, head, eyeL, eyeR, hat, sprite, questMarker.root);
    group.position.set(player.x || 0, 0, player.z || 0);
    this.root.add(group);

    return {
      group,
      limbs: { leftLeg, rightLeg, leftArm, rightArm },
      bodyMat,
      hatMat,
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

    // Remove players who left or changed scenes
    for (const [id, entry] of this.avatars.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(entry.group);
        entry.bodyMat.dispose();
        entry.hatMat.dispose();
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
        entry.limbs.leftLeg.rotation.x = -Math.PI / 2.1;
        entry.limbs.rightLeg.rotation.x = -Math.PI / 2.1;
        entry.limbs.leftLeg.position.set(-0.15, 0.52, 0.2);
        entry.limbs.rightLeg.position.set(0.15, 0.52, 0.2);
        entry.limbs.leftArm.rotation.x = -0.3;
        entry.limbs.rightArm.rotation.x = -0.3;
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
        const sw = isMoving ? Math.sin(entry.walkPhase) * 0.5 : 0;
        entry.limbs.leftLeg.rotation.x = sw;
        entry.limbs.rightLeg.rotation.x = -sw;
        entry.limbs.leftLeg.position.set(-0.15, 0.3, 0);
        entry.limbs.rightLeg.position.set(0.15, 0.3, 0);
        entry.limbs.leftArm.rotation.x = -sw * 0.75;
        entry.limbs.rightArm.rotation.x = sw * 0.75;
      }

      const distToLocal = Math.hypot(entry.group.position.x - localX, entry.group.position.z - localZ);
      entry.sprite.visible = distToLocal <= maxBadgeDist;
      updateOverheadQuestMarker(entry.questMarker, entry.questStatus, timeSec);
    });
  }

  dispose() {
    for (const entry of this.avatars.values()) {
      entry.bodyMat.dispose();
      entry.hatMat.dispose();
      entry.tex.dispose();
      entry.spriteMat.dispose();
    }
    this.avatars.clear();
    this.scene.remove(this.root);
  }
}
