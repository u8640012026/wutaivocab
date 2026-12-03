import * as THREE from 'three';

/**
 * Lightweight 3D Visuals for Wutai Town Tag (鬼抓人):
 * - Disguise meshes with intentional subtle tells (chubby short red-berry tree,
 *   short cyan diamond streetlamp, plump red-bandana puppy)
 * - Bouncing overhead Ghost marker for the active Ghost
 * - Crisp 3 / 2 / 1 overhead countdown sprite
 */

const SHARED_TAG_MATS = {
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.92 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
  berry: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 }),
  lampCyan: new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.85,
    roughness: 0.25
  }),
  dogCoat: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 }),
  dogBelly: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }),
  dogBandana: new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.6 }),
  dogDark: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
  ghostBody: new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    transparent: true,
    opacity: 0.94
  }),
  ghostEye: new THREE.MeshBasicMaterial({ color: 0xbe123c }),
  shadowDisc: new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.25,
    depthWrite: false
  })
};

const SHADOW_DISC_GEO = new THREE.CircleGeometry(0.45, 14);
SHADOW_DISC_GEO.rotateX(-Math.PI / 2);

/**
 * Create a disguise 3D prop mesh with deliberate subtle differences from world props.
 */
export function createTagDisguiseMesh(propType) {
  const group = new THREE.Group();
  const disc = new THREE.Mesh(SHADOW_DISC_GEO, SHARED_TAG_MATS.shadowDisc);
  disc.position.y = 0.02;
  group.add(disc);

  if (propType === 'tree') {
    // Deliberate tells: extra thick trunk, shorter height, bright red berry on crown
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.95, 10), SHARED_TAG_MATS.trunk);
    trunk.position.y = 0.475;
    const crownA = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.25, 9), SHARED_TAG_MATS.foliage);
    crownA.position.y = 1.45;
    const crownB = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.95, 9), SHARED_TAG_MATS.foliage);
    crownB.position.y = 2.05;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), SHARED_TAG_MATS.berry);
    berry.position.set(0.36, 1.9, 0.28);
    group.add(trunk, crownA, crownB, berry);
    group.userData.topHeight = 2.65;
    return group;
  }

  if (propType === 'lamp') {
    // Deliberate tells: shorter pole, cyan diamond-shaped lantern head instead of warm box
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 10), SHARED_TAG_MATS.pole);
    base.position.y = 0.11;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.05, 8), SHARED_TAG_MATS.pole);
    pole.position.y = 1.24;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), SHARED_TAG_MATS.pole);
    cap.position.y = 2.52;
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), SHARED_TAG_MATS.lampCyan);
    lantern.position.y = 2.3;
    group.add(base, pole, lantern, cap);
    group.userData.topHeight = 2.7;
    return group;
  }

  // 'dog': plump puppy with red bandana (and stays completely motionless)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.78), SHARED_TAG_MATS.dogCoat);
  body.position.set(0, 0.38, 0);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.62), SHARED_TAG_MATS.dogBelly);
  belly.position.set(0, 0.24, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.4), SHARED_TAG_MATS.dogCoat);
  head.position.set(0, 0.66, 0.34);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.14), SHARED_TAG_MATS.dogDark);
  earL.position.set(-0.2, 0.78, 0.32);
  const earR = earL.clone();
  earR.position.x = 0.2;
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.12, 10), SHARED_TAG_MATS.dogBandana);
  bandana.position.set(0, 0.5, 0.27);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), SHARED_TAG_MATS.dogDark);
  nose.position.set(0, 0.64, 0.56);
  const legGeo = new THREE.BoxGeometry(0.14, 0.24, 0.14);
  const legCoords = [[-0.18, 0.12, 0.24], [0.18, 0.12, 0.24], [-0.18, 0.12, -0.24], [0.18, 0.12, -0.24]];
  legCoords.forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, SHARED_TAG_MATS.dogCoat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  });
  group.add(body, belly, head, earL, earR, bandana, nose);
  group.userData.topHeight = 1.05;
  return group;
}

/**
 * Overhead bouncing 3D Ghost icon shown only above the active Ghost.
 */
export function createGhostOverheadMarker() {
  const root = new THREE.Group();
  root.visible = false;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), SHARED_TAG_MATS.ghostBody);
  head.position.y = 0.22;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.34, 12), SHARED_TAG_MATS.ghostBody);
  skirt.position.y = 0.04;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), SHARED_TAG_MATS.ghostEye);
  eyeL.position.set(-0.08, 0.24, 0.21);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;

  root.add(head, skirt, eyeL, eyeR);
  root.position.set(0, 2.7, 0);
  return { root };
}

export function updateGhostOverheadMarker(marker, isVisible, timeSec = 0, baseHeight = 2.65) {
  if (!marker?.root) return;
  marker.root.visible = Boolean(isVisible);
  if (isVisible) {
    marker.root.position.y = baseHeight + Math.abs(Math.sin(timeSec * 5.2)) * 0.34;
    marker.root.rotation.y = Math.sin(timeSec * 2.4) * 0.35;
  }
}

/**
 * Overhead 3 / 2 / 1 countdown sprite rendered above players during countdown / protection / freeze.
 */
export function createTagCountdownSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.15, 1.15, 1);
  sprite.position.set(0, 3.0, 0);
  sprite.visible = false;
  return { sprite, canvas, tex, mat, lastText: '' };
}

export function updateTagCountdownSprite(entry, text, topY = 2.9) {
  if (!entry) return;
  const next = text ? String(text) : '';
  if (!next) {
    entry.sprite.visible = false;
    return;
  }
  entry.sprite.visible = true;
  entry.sprite.position.y = topY;
  if (entry.lastText !== next) {
    entry.lastText = next;
    const ctx = entry.canvas.getContext('2d');
    ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);

    ctx.beginPath();
    ctx.arc(80, 80, 62, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();

    ctx.font = '900 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(next, 80, 84);
    entry.tex.needsUpdate = true;
  }
}

/**
 * Apply translucent breathing opacity to a paper-doll avatar during 3-second join protection.
 */
export function applyAvatarProtectionOpacity(rootObj, isProtected, timeSec = 0) {
  if (!rootObj) return;
  const opacity = isProtected ? 0.38 + (Math.sin(timeSec * 8) * 0.5 + 0.5) * 0.34 : 1;
  rootObj.traverse((obj) => {
    if (obj.isMesh && obj.material && !obj.userData?.isShadowDisc && obj.geometry?.type !== 'CircleGeometry') {
      if (obj.userData._origTransparent === undefined) {
        obj.userData._origTransparent = Boolean(obj.material.transparent);
        obj.userData._origOpacity = obj.material.opacity ?? 1;
      }
      if (isProtected) {
        if (!obj.userData._clonedMatForTag) {
          obj.material = obj.material.clone();
          obj.userData._clonedMatForTag = true;
        }
        obj.material.transparent = true;
        obj.material.opacity = opacity;
      } else if (obj.userData._clonedMatForTag) {
        obj.material.transparent = obj.userData._origTransparent;
        obj.material.opacity = obj.userData._origOpacity;
      }
    }
  });
}
