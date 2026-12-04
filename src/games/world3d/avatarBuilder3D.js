import * as THREE from 'three';
import {
  AVATAR_BODIES,
  AVATAR_SKINS,
  AVATAR_HAIRS,
  AVATAR_HAIR_COLORS,
  AVATAR_TOPS,
  AVATAR_BOTTOMS,
  findCatalogPart,
  resolveAvatarOutfit
} from './avatarCatalog';

/**
 * Shared 3D Paper-Doll Avatar Engine (Batch 3B)
 * - Uses shared unit geometries across all local, remote, and showcase avatars
 * - Generates crisp geometric CanvasTextures (NearestFilter, zero blur) cached by part ID
 * - Supports 4 body proportions, 4 skins, 11 hairstyles/headpieces, 11 tops, 11 bottoms
 */

const SHARED_GEO = {
  box1: new THREE.BoxGeometry(1, 1, 1),
  sphere12: new THREE.SphereGeometry(1, 12, 12),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  skirtCone: new THREE.CylinderGeometry(0.82, 1.18, 1, 10),
  cone6: new THREE.ConeGeometry(1, 1, 6),
  torus: new THREE.TorusGeometry(1, 0.2, 6, 12),
  shadow: (() => {
    const g = new THREE.CircleGeometry(0.45, 16);
    g.rotateX(-Math.PI / 2);
    return g;
  })()
};

const TEXTURE_CACHE = new Map();
const MATERIAL_CACHE = new Map();

const STATIC_MAT = {
  eye: new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  glassesFrame: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }),
  glassesRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  glassesCyan: new THREE.MeshBasicMaterial({ color: 0x06b6d4 }),
  shoe: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }),
  shoeSole: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.25 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.35, roughness: 0.35 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
  crimson: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.28, depthWrite: false })
};

function getCachedMaterial(key, colorHex, roughness = 0.65) {
  const cacheKey = `${key}:${colorHex}:${roughness}`;
  if (MATERIAL_CACHE.has(cacheKey)) return MATERIAL_CACHE.get(cacheKey);
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness });
  MATERIAL_CACHE.set(cacheKey, mat);
  return mat;
}

function makeCrispCanvas(w, h, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

function drawRukaiDiamonds(ctx, y, h, w, bg, c1, c2) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, y, w, h);
  const step = 16;
  for (let x = 0; x < w; x += step) {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(x + step / 2, y + 2);
    ctx.lineTo(x + step - 2, y + h / 2);
    ctx.lineTo(x + step / 2, y + h - 2);
    ctx.lineTo(x + 2, y + h / 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c2;
    ctx.fillRect(x + step / 2 - 2, y + h / 2 - 2, 4, 4);
  }
}

function getTopMaterial(topCfg) {
  const key = `top:${topCfg.id}`;
  if (MATERIAL_CACHE.has(key)) return MATERIAL_CACHE.get(key);

  const tex = makeCrispCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = topCfg.primary;
    ctx.fillRect(0, 0, w, h);

    // Collar trim
    ctx.fillStyle = topCfg.secondary || '#ffffff';
    ctx.fillRect(20, 0, 24, 6);

    switch (topCfg.pattern) {
      case 'solid_tee': {
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(0, h - 6, w, 6);
        ctx.fillRect(40, 18, 12, 12); // crisp chest pocket
        break;
      }
      case 'brunch_pixel': {
        // Pixel fried egg + toast
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(16, 16, 20, 18);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(22, 20, 8, 8);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(38, 22, 14, 14);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(18, 42, 28, 6);
        break;
      }
      case 'graffiti_hoodie': {
        // Colorful geometric graffiti blocks + drawstrings
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(8, 14, 18, 14);
        ctx.fillStyle = topCfg.accent;
        ctx.fillRect(30, 22, 22, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(14, 34, 24, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(26, 6, 3, 18);
        ctx.fillRect(35, 6, 3, 18);
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(14, 48, 36, 12); // kangaroo pocket
        break;
      }
      case 'jersey_24': {
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(0, 0, 8, h);
        ctx.fillRect(w - 8, 0, 8, h);
        ctx.fillRect(0, h - 6, w, 6);
        // Crisp block "24"
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('24', w / 2, h / 2 + 2);
        break;
      }
      case 'cinema_star': {
        // White shirt V + gold lapels + red bowtie + star
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(22, 6, 20, 32);
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(16, 6, 6, 36);
        ctx.fillRect(42, 6, 6, 36);
        ctx.fillStyle = topCfg.accent;
        ctx.fillRect(26, 10, 12, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(46, 20, 8, 8);
        break;
      }
      case 'clinic_doctor': {
        // Mint undershirt + coat lapels + emerald cross
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(22, 0, 20, 22);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(31, 22, 2, h - 22);
        // Medical cross badge
        ctx.fillStyle = '#10b981';
        ctx.fillRect(42, 20, 10, 4);
        ctx.fillRect(45, 17, 4, 10);
        break;
      }
      case 'wutai_explorer': {
        // Green undershirt + 4 utility pockets + compass badge
        ctx.fillStyle = topCfg.secondary;
        ctx.fillRect(22, 0, 20, 16);
        ctx.fillStyle = topCfg.accent;
        ctx.fillRect(8, 22, 16, 12);
        ctx.fillRect(40, 22, 16, 12);
        ctx.fillRect(8, 40, 16, 14);
        ctx.fillRect(40, 40, 16, 14);
        break;
      }
      case 'rukai_festival': {
        // Glass bead necklace + Rukai diamond bands
        ctx.fillStyle = '#facc15';
        ctx.fillRect(16, 8, 32, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(20, 12, 24, 4);
        drawRukaiDiamonds(ctx, 24, 16, w, '#7f1d1d', '#ef4444', '#facc15');
        drawRukaiDiamonds(ctx, 44, 14, w, '#0f172a', '#22c55e', '#f8fafc');
        break;
      }
      default:
        break;
    }
  });

  TEXTURE_CACHE.set(key, tex);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  MATERIAL_CACHE.set(key, mat);
  return mat;
}

function getBottomMaterial(botCfg) {
  const key = `bot:${botCfg.id}`;
  if (MATERIAL_CACHE.has(key)) return MATERIAL_CACHE.get(key);

  const tex = makeCrispCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = botCfg.primary;
    ctx.fillRect(0, 0, w, h);

    switch (botCfg.pattern) {
      case 'denim': {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, w, 8); // belt
        ctx.fillStyle = botCfg.secondary;
        ctx.fillRect(6, 12, 4, h - 12);
        ctx.fillRect(w - 10, 12, 4, h - 12);
        break;
      }
      case 'shorts': {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(0, 0, w, 8);
        ctx.fillStyle = botCfg.secondary;
        ctx.fillRect(0, h - 8, w, 8);
        break;
      }
      case 'pleated': {
        ctx.fillStyle = botCfg.secondary;
        for (let x = 0; x < w; x += 8) {
          ctx.fillRect(x, 0, 2, h);
        }
        ctx.fillRect(0, h - 6, w, 6);
        break;
      }
      case 'jogger': {
        ctx.fillStyle = botCfg.secondary;
        ctx.fillRect(0, 0, 6, h);
        ctx.fillRect(w - 6, 0, 6, h);
        ctx.fillRect(0, h - 8, w, 8);
        break;
      }
      case 'polkadot': {
        const dots = [
          [12, 12], [36, 10], [52, 22], [18, 32], [44, 38], [10, 52], [34, 54], [54, 50]
        ];
        dots.forEach(([dx, dy], idx) => {
          ctx.fillStyle = idx % 2 === 0 ? botCfg.secondary : botCfg.accent;
          ctx.fillRect(dx - 4, dy - 4, 8, 8);
        });
        break;
      }
      case 'plaid': {
        ctx.fillStyle = botCfg.secondary;
        for (let i = 0; i < w; i += 16) {
          ctx.fillRect(i, 0, 6, h);
          ctx.fillRect(0, i, w, 6);
        }
        ctx.fillStyle = botCfg.accent;
        for (let i = 8; i < w; i += 16) {
          ctx.fillRect(i, 0, 2, h);
          ctx.fillRect(0, i, w, 2);
        }
        break;
      }
      case 'camo': {
        ctx.fillStyle = botCfg.secondary;
        ctx.fillRect(4, 6, 22, 16);
        ctx.fillRect(36, 22, 24, 18);
        ctx.fillRect(10, 42, 26, 14);
        ctx.fillStyle = botCfg.accent;
        ctx.fillRect(28, 4, 18, 14);
        ctx.fillRect(6, 24, 20, 14);
        ctx.fillRect(40, 44, 18, 16);
        break;
      }
      case 'cinema_star':
      case 'clinic_doctor':
      case 'wutai_explorer': {
        ctx.fillStyle = botCfg.secondary;
        ctx.fillRect(2, 0, 6, h);
        ctx.fillRect(w - 8, 0, 6, h);
        break;
      }
      case 'rukai_festival': {
        drawRukaiDiamonds(ctx, 14, 18, w, '#7f1d1d', '#ef4444', '#facc15');
        drawRukaiDiamonds(ctx, 38, 18, w, '#0f172a', '#22c55e', '#f8fafc');
        break;
      }
      default:
        break;
    }
  });

  TEXTURE_CACHE.set(key, tex);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
  MATERIAL_CACHE.set(key, mat);
  return mat;
}

function buildHairAndAccessories(headGroup, hairCfg, hairColorCfg, headR) {
  const hairHex = hairCfg.overrideColor || hairColorCfg.hex;
  const hairMat = getCachedMaterial('hair', hairHex, 0.72);
  const style = hairCfg.style;

  // Base hair cap (slightly larger than head)
  if (style !== 'cinema_star' && style !== 'wutai_explorer') {
    const cap = new THREE.Mesh(SHARED_GEO.sphere12, hairMat);
    cap.scale.set(headR * 1.06, headR * 0.92, headR * 1.06);
    cap.position.set(0, headR * 0.16, -headR * 0.06);
    headGroup.add(cap);
  }

  switch (style) {
    case 'short': {
      const bangs = new THREE.Mesh(SHARED_GEO.box1, hairMat);
      bangs.scale.set(headR * 1.75, headR * 0.34, headR * 0.55);
      bangs.position.set(0, headR * 0.62, headR * 0.56);
      headGroup.add(bangs);
      break;
    }
    case 'parted': {
      const bangL = new THREE.Mesh(SHARED_GEO.box1, hairMat);
      bangL.scale.set(headR * 1.15, headR * 0.42, headR * 0.55);
      bangL.position.set(-headR * 0.35, headR * 0.56, headR * 0.56);
      bangL.rotation.z = 0.22;
      const bangR = new THREE.Mesh(SHARED_GEO.box1, hairMat);
      bangR.scale.set(headR * 0.75, headR * 0.34, headR * 0.55);
      bangR.position.set(headR * 0.5, headR * 0.6, headR * 0.54);
      bangR.rotation.z = -0.25;
      const bobBack = new THREE.Mesh(SHARED_GEO.box1, hairMat);
      bobBack.scale.set(headR * 2.08, headR * 1.35, headR * 1.05);
      bobBack.position.set(0, -headR * 0.15, -headR * 0.42);
      headGroup.add(bangL, bangR, bobBack);
      break;
    }
    case 'pigtails': {
      [-1, 1].forEach((side) => {
        const tie = new THREE.Mesh(SHARED_GEO.sphere12, STATIC_MAT.crimson);
        tie.scale.setScalar(headR * 0.22);
        tie.position.set(side * headR * 1.08, headR * 0.35, -headR * 0.1);
        const tail = new THREE.Mesh(SHARED_GEO.cone6, hairMat);
        tail.scale.set(headR * 0.36, headR * 1.35, headR * 0.36);
        tail.position.set(side * headR * 1.25, -headR * 0.25, -headR * 0.12);
        tail.rotation.z = side * 0.22;
        tail.rotation.x = Math.PI;
        headGroup.add(tie, tail);
      });
      break;
    }
    case 'long': {
      const back = new THREE.Mesh(SHARED_GEO.box1, hairMat);
      back.scale.set(headR * 2.1, headR * 2.25, headR * 0.85);
      back.position.set(0, -headR * 0.65, -headR * 0.58);
      headGroup.add(back);
      break;
    }
    case 'punk': {
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(SHARED_GEO.cone6, hairMat);
        spike.scale.set(headR * 0.28, headR * 0.82, headR * 0.28);
        spike.position.set(0, headR * 1.15 - i * 0.03, headR * 0.45 - i * headR * 0.35);
        spike.rotation.x = 0.25 - i * 0.24;
        headGroup.add(spike);
      }
      break;
    }
    case 'buns': {
      [-1, 1].forEach((side) => {
        const bun = new THREE.Mesh(SHARED_GEO.sphere12, hairMat);
        bun.scale.setScalar(headR * 0.46);
        bun.position.set(side * headR * 0.88, headR * 0.92, -headR * 0.05);
        const ribbon = new THREE.Mesh(SHARED_GEO.torus, STATIC_MAT.crimson);
        ribbon.scale.setScalar(headR * 0.34);
        ribbon.position.set(side * headR * 0.88, headR * 0.72, -headR * 0.05);
        ribbon.rotation.x = Math.PI / 2;
        headGroup.add(bun, ribbon);
      });
      break;
    }
    case 'scholar_curl': {
      [-1, 1].forEach((side) => {
        const puff = new THREE.Mesh(SHARED_GEO.sphere12, hairMat);
        puff.scale.setScalar(headR * 0.48);
        puff.position.set(side * headR * 0.95, 0, -headR * 0.15);
        headGroup.add(puff);
      });
      break;
    }
    case 'cinema_star': {
      // Beret + Retro 3D Red/Cyan Glasses
      const beret = new THREE.Mesh(SHARED_GEO.cyl8, hairMat);
      beret.scale.set(headR * 1.18, headR * 0.34, headR * 1.18);
      beret.position.set(0, headR * 0.95, -headR * 0.05);
      beret.rotation.z = 0.15;
      const starPin = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.gold);
      starPin.scale.setScalar(headR * 0.24);
      starPin.position.set(-headR * 0.55, headR * 0.96, headR * 0.65);

      const frame = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.white);
      frame.scale.set(headR * 1.75, headR * 0.38, headR * 0.12);
      frame.position.set(0, headR * 0.12, headR * 0.96);
      const lensL = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.glassesRed);
      lensL.scale.set(headR * 0.62, headR * 0.26, headR * 0.14);
      lensL.position.set(-headR * 0.42, headR * 0.12, headR * 0.98);
      const lensR = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.glassesCyan);
      lensR.scale.set(headR * 0.62, headR * 0.26, headR * 0.14);
      lensR.position.set(headR * 0.42, headR * 0.12, headR * 0.98);
      headGroup.add(beret, starPin, frame, lensL, lensR);
      break;
    }
    case 'clinic_doctor': {
      const band = new THREE.Mesh(SHARED_GEO.cyl8, STATIC_MAT.white);
      band.scale.set(headR * 1.08, headR * 0.22, headR * 1.08);
      band.position.set(0, headR * 0.68, 0);
      const mirror = new THREE.Mesh(SHARED_GEO.cyl8, STATIC_MAT.silver);
      mirror.scale.set(headR * 0.38, headR * 0.08, headR * 0.38);
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(0, headR * 0.72, headR * 1.08);
      headGroup.add(band, mirror);
      break;
    }
    case 'wutai_explorer': {
      const capMat = getCachedMaterial('explorer_cap', '#15803d', 0.65);
      const dome = new THREE.Mesh(SHARED_GEO.sphere12, capMat);
      dome.scale.set(headR * 1.08, headR * 0.72, headR * 1.08);
      dome.position.set(0, headR * 0.48, 0);
      const brim = new THREE.Mesh(SHARED_GEO.box1, capMat);
      brim.scale.set(headR * 1.55, headR * 0.12, headR * 0.95);
      brim.position.set(0, headR * 0.48, headR * 0.85);
      headGroup.add(dome, brim);
      break;
    }
    case 'rukai_festival': {
      const band = new THREE.Mesh(SHARED_GEO.cyl8, STATIC_MAT.crimson);
      band.scale.set(headR * 1.09, headR * 0.26, headR * 1.09);
      band.position.set(0, headR * 0.65, 0);
      const lily = new THREE.Mesh(SHARED_GEO.cone6, STATIC_MAT.white);
      lily.scale.set(headR * 0.32, headR * 0.42, headR * 0.32);
      lily.position.set(-headR * 0.88, headR * 0.72, headR * 0.48);
      lily.rotation.z = 0.6;
      const feather = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.white);
      feather.scale.set(headR * 0.14, headR * 1.45, headR * 0.34);
      feather.position.set(headR * 0.82, headR * 1.25, -headR * 0.15);
      feather.rotation.z = -0.25;
      const featherTip = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.eye);
      featherTip.scale.set(headR * 0.15, headR * 0.35, headR * 0.35);
      featherTip.position.set(headR * 0.95, headR * 1.8, -headR * 0.15);
      featherTip.rotation.z = -0.25;
      headGroup.add(band, lily, feather, featherTip);
      break;
    }
    default:
      break;
  }

  // Scholar black-rimmed glasses
  if (hairCfg.hasGlasses) {
    const bridge = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.glassesFrame);
    bridge.scale.set(headR * 1.55, headR * 0.08, headR * 0.12);
    bridge.position.set(0, headR * 0.12, headR * 0.95);
    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(SHARED_GEO.torus, STATIC_MAT.glassesFrame);
      rim.scale.setScalar(headR * 0.28);
      rim.position.set(side * headR * 0.40, headR * 0.12, headR * 0.95);
      headGroup.add(rim);
    });
    headGroup.add(bridge);
  }
}

/**
 * Creates a complete Paper-Doll 3D Avatar Group.
 * @param {object} rawOutfit - { body, skin, hair, hairColor, top, bottom }
 * @param {object} opts - { useShadowDisc?: boolean, castShadow?: boolean, locationId?: string }
 */
export function createPaperDollAvatar(rawOutfit = {}, opts = {}) {
  const outfit = resolveAvatarOutfit(rawOutfit);
  const bodyCfg = findCatalogPart(AVATAR_BODIES, outfit.body);
  const skinCfg = findCatalogPart(AVATAR_SKINS, outfit.skin, 1);
  const hairCfg = findCatalogPart(AVATAR_HAIRS, outfit.hair);
  const hairColorCfg = findCatalogPart(AVATAR_HAIR_COLORS, outfit.hairColor);
  const topCfg = findCatalogPart(AVATAR_TOPS, outfit.top);
  const botCfg = findCatalogPart(AVATAR_BOTTOMS, outfit.bottom);

  const p = bodyCfg.proportions;
  const castShadow = opts.castShadow ?? false;

  const root = new THREE.Group();
  root.userData = {
    locationId: opts.locationId || null,
    outfit,
    proportions: p
  };

  if (opts.useShadowDisc) {
    const shadowDisc = new THREE.Mesh(SHARED_GEO.shadow, STATIC_MAT.shadow);
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);
  }

  const skinMat = getCachedMaterial('skin', skinCfg.hex, 0.62);
  const topMat = opts.npcSuitColors?.topHex
    ? getCachedMaterial('npcTop', opts.npcSuitColors.topHex, 0.35)
    : getTopMaterial(topCfg);
  const botMat = opts.npcSuitColors?.bottomHex
    ? getCachedMaterial('npcBot', opts.npcSuitColors.bottomHex, 0.42)
    : getBottomMaterial(botCfg);

  const legX = p.torsoW * 0.26;
  const baseLegY = p.legH * 0.5;
  const hipY = p.legH;
  const torsoY = hipY + p.torsoH * 0.5;
  const headY = hipY + p.torsoH + p.headR * 0.92;

  // Legs (pants vs shorts/skirt exposed lower leg)
  const makeLeg = (xPos) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xPos, baseLegY, 0);

    if (botCfg.shape === 'pants') {
      const pantLeg = new THREE.Mesh(SHARED_GEO.box1, botMat);
      pantLeg.scale.set(p.legW, p.legH * 0.86, p.legW);
      pantLeg.position.y = p.legH * 0.07;
      pantLeg.castShadow = castShadow;
      legGroup.add(pantLeg);
    } else if (botCfg.shape === 'shorts') {
      const upper = new THREE.Mesh(SHARED_GEO.box1, botMat);
      upper.scale.set(p.legW * 1.06, p.legH * 0.48, p.legW * 1.06);
      upper.position.y = p.legH * 0.26;
      upper.castShadow = castShadow;
      const lower = new THREE.Mesh(SHARED_GEO.box1, skinMat);
      lower.scale.set(p.legW * 0.85, p.legH * 0.42, p.legW * 0.85);
      lower.position.y = -p.legH * 0.16;
      legGroup.add(upper, lower);
    } else {
      // Skirt -> exposed legs below skirt
      const lower = new THREE.Mesh(SHARED_GEO.box1, skinMat);
      lower.scale.set(p.legW * 0.86, p.legH * 0.84, p.legW * 0.86);
      lower.position.y = p.legH * 0.06;
      legGroup.add(lower);
    }

    // Crisp sneaker shoe
    const shoe = new THREE.Mesh(SHARED_GEO.box1, STATIC_MAT.shoe);
    shoe.scale.set(p.legW * 1.08, p.legH * 0.18, p.legW * 1.32);
    shoe.position.set(0, -p.legH * 0.41, p.legW * 0.14);
    legGroup.add(shoe);

    return legGroup;
  };

  const leftLeg = makeLeg(-legX);
  const rightLeg = makeLeg(legX);

  // Skirt frustum (when bottom shape is skirt)
  let skirtMesh = null;
  if (botCfg.shape === 'skirt') {
    skirtMesh = new THREE.Mesh(SHARED_GEO.skirtCone, botMat);
    skirtMesh.scale.set(p.torsoW * 0.56, p.legH * 0.58, p.torsoD * 0.82);
    skirtMesh.position.set(0, hipY - p.legH * 0.16, 0);
    skirtMesh.castShadow = castShadow;
    root.add(skirtMesh);
  }

  // Torso
  const torso = new THREE.Mesh(SHARED_GEO.box1, topMat);
  torso.scale.set(p.torsoW, p.torsoH, p.torsoD);
  torso.position.set(0, torsoY, 0);
  torso.castShadow = castShadow;

  // Arms (sleeveless jersey shows skin arms)
  const armMat = topCfg.sleeveless ? skinMat : topMat;
  const armX = p.torsoW * 0.5 + p.armW * 0.62;
  const makeArm = (xPos) => {
    const arm = new THREE.Mesh(SHARED_GEO.box1, armMat);
    arm.scale.set(p.armW, p.armH, p.armW);
    arm.position.set(xPos, torsoY + (p.torsoH - p.armH) * 0.15, 0);
    arm.castShadow = castShadow;
    return arm;
  };
  const leftArm = makeArm(-armX);
  const rightArm = makeArm(armX);

  // Top 3D accessories (hood, backpack, stethoscope)
  if (topCfg.hasHood) {
    const hood = new THREE.Mesh(SHARED_GEO.box1, topMat);
    hood.scale.set(p.torsoW * 0.72, p.torsoH * 0.34, p.torsoD * 0.62);
    hood.position.set(0, hipY + p.torsoH - 0.04, -p.torsoD * 0.55);
    root.add(hood);
  }
  if (topCfg.hasBackpack || opts.forceBackpack) {
    const packMat = getCachedMaterial('pack', '#d97706', 0.68);
    const pack = new THREE.Mesh(SHARED_GEO.box1, packMat);
    pack.scale.set(p.torsoW * 0.72, p.torsoH * 0.74, p.torsoD * 0.68);
    pack.position.set(0, torsoY, -p.torsoD * 0.78);
    pack.castShadow = castShadow;
    root.add(pack);
  }
  if (topCfg.pattern === 'clinic_doctor') {
    const steth = new THREE.Mesh(SHARED_GEO.torus, STATIC_MAT.silver);
    steth.scale.set(p.torsoW * 0.34, p.torsoD * 0.52, 0.18);
    steth.rotation.x = Math.PI / 2.2;
    steth.position.set(0, hipY + p.torsoH - 0.04, p.torsoD * 0.1);
    root.add(steth);
  }

  // Head + Face + Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0);

  const head = new THREE.Mesh(SHARED_GEO.sphere12, skinMat);
  head.scale.setScalar(p.headR);
  head.castShadow = castShadow;

  const eyeL = new THREE.Mesh(SHARED_GEO.sphere12, STATIC_MAT.eye);
  eyeL.scale.setScalar(p.headR * 0.14);
  eyeL.position.set(-p.headR * 0.34, p.headR * 0.12, p.headR * 0.88);
  const eyeR = new THREE.Mesh(SHARED_GEO.sphere12, STATIC_MAT.eye);
  eyeR.scale.setScalar(p.headR * 0.14);
  eyeR.position.set(p.headR * 0.34, p.headR * 0.12, p.headR * 0.88);

  headGroup.add(head, eyeL, eyeR);
  buildHairAndAccessories(headGroup, hairCfg, hairColorCfg, p.headR);

  if (opts.npcSuitColors?.accentHex) {
    const glowBandMat = getCachedMaterial('npcBand', opts.npcSuitColors.accentHex, 0.25);
    const glowBand = new THREE.Mesh(SHARED_GEO.torus, glowBandMat);
    glowBand.scale.setScalar(p.headR * 1.05);
    glowBand.rotation.x = Math.PI / 2;
    glowBand.position.y = p.headR * 0.42;
    headGroup.add(glowBand);
  }

  root.add(leftLeg, rightLeg, torso, leftArm, rightArm, headGroup);

  if (opts.locationId) {
    root.traverse((obj) => {
      if (obj.isMesh) obj.userData = { locationId: opts.locationId };
    });
  }

  root.userData.limbs = {
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torso,
    headGroup,
    baseLegY,
    legX,
    torsoY,
    headY,
    topHeight: headY + p.headR * 1.45
  };

  return root;
}

/**
 * Animates a Paper-Doll Avatar's limbs cleanly regardless of body proportion.
 */
export function animatePaperDollLimbs(avatarRoot, { isMoving = false, walkPhase = 0, isSeated = false } = {}) {
  const limbs = avatarRoot?.userData?.limbs;
  if (!limbs) return;
  const { leftLeg, rightLeg, leftArm, rightArm, baseLegY, legX } = limbs;

  if (isSeated) {
    leftLeg.rotation.x = -Math.PI / 2.1;
    rightLeg.rotation.x = -Math.PI / 2.1;
    leftLeg.position.set(-legX, baseLegY + 0.22, 0.21);
    rightLeg.position.set(legX, baseLegY + 0.22, 0.21);
    leftArm.rotation.x = -0.35;
    rightArm.rotation.x = -0.35;
    return;
  }

  const swing = isMoving ? Math.sin(walkPhase) * 0.55 : 0;
  leftLeg.rotation.x = swing;
  rightLeg.rotation.x = -swing;
  leftLeg.position.set(-legX, baseLegY, 0);
  rightLeg.position.set(legX, baseLegY, 0);
  leftArm.rotation.x = -swing * 0.8;
  rightArm.rotation.x = swing * 0.8;
}
