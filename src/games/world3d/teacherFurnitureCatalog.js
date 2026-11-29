import * as THREE from 'three';

/**
 * Whitelisted Low-Poly Furniture Catalog for Verified Teacher Placement.
 * Zero arbitrary file uploads, zero executable scripts, pure JSON layout.
 */
export const TEACHER_FURNITURE_CATALOG = [
  { id: 'plant', nameZh: '盆栽樹', nameEn: 'Potted Plant', icon: '🪴', radius: 0.5 },
  { id: 'lantern', nameZh: '暖光路燈', nameEn: 'Lantern Post', icon: '🏮', radius: 0.45 },
  { id: 'trophy', nameZh: '英語獎盃座', nameEn: 'Trophy Stand', icon: '🏆', radius: 0.5 },
  { id: 'easel', nameZh: '單字立牌', nameEn: 'Word Easel', icon: '📋', radius: 0.55 },
  { id: 'bench', nameZh: '木頭長椅', nameEn: 'Wood Bench', icon: '🪑', radius: 0.85 },
  { id: 'apple_crate', nameZh: '蘋果禮籃', nameEn: 'Apple Basket', icon: '🍎', radius: 0.5 }
];

export const MAX_TEACHER_FURNITURE_ITEMS = 120;

export function buildTeacherFurnitureMesh(item) {
  const group = new THREE.Group();
  group.position.set(item.x || 0, 0, item.z || 0);
  group.rotation.y = item.rotY || 0;
  group.userData = { placedFurnitureId: item.id };

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });

  switch (item.type) {
    case 'plant': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.2, 0.44, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
      );
      pot.position.y = 0.22;
      const leaves = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.9, 7),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8, flatShading: true })
      );
      leaves.position.y = 0.82;
      group.add(pot, leaves);
      break;
    }
    case 'lantern': {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 2.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      post.position.y = 1.1;
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
      );
      lamp.position.y = 2.3;
      group.add(post, lamp);
      break;
    }
    case 'trophy': {
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.8, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      ped.position.y = 0.4;
      const cup = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.4 })
      );
      cup.position.y = 1.08;
      group.add(ped, cup);
      break;
    }
    case 'easel': {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.7, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x14532d })
      );
      board.position.y = 1.15;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), woodMat);
      stand.position.y = 0.65;
      group.add(stand, board);
      break;
    }
    case 'bench': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.5), woodMat);
      seat.position.y = 0.46;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.42), woodMat);
      legL.position.set(-0.58, 0.23, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.42), woodMat);
      legR.position.set(0.58, 0.23, 0);
      group.add(seat, legL, legR);
      break;
    }
    case 'apple_crate':
    default: {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.65), woodMat);
      crate.position.y = 0.225;
      const appleMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
      [[-0.14, -0.1], [0.14, -0.1], [0, 0.14]].forEach(([ax, az]) => {
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), appleMat);
        a.position.set(ax, 0.52, az);
        group.add(a);
      });
      group.add(crate);
      break;
    }
  }

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData = { placedFurnitureId: item.id };
    }
  });
  return group;
}
