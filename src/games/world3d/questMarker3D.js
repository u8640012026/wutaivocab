import * as THREE from 'three';

function createStarShape(outerR = 0.23, innerR = 0.105, points = 5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

const MARKER_GEO = {
  bangBar: new THREE.CylinderGeometry(0.08, 0.05, 0.34, 8),
  bangDot: new THREE.SphereGeometry(0.072, 8, 8),
  star: (() => {
    const geo = new THREE.ExtrudeGeometry(createStarShape(), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 1
    });
    geo.center();
    return geo;
  })()
};

const MARKER_MAT = {
  red: new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.3
  }),
  gold: new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.4,
    metalness: 0.55,
    roughness: 0.25
  })
};

/**
 * Creates a lightweight shared-geometry overhead 3D quest status indicator:
 * - 'accepted': spinning/bobbing red exclamation mark (!)
 * - 'bought_item' | 'bought_apple': spinning/bobbing gold 3D star (★)
 * - 'completed' | 'none': hidden
 */
export function createOverheadQuestMarker() {
  const root = new THREE.Group();
  root.position.set(0, 2.86, 0);
  root.visible = false;

  const exclamation = new THREE.Group();
  const bar = new THREE.Mesh(MARKER_GEO.bangBar, MARKER_MAT.red);
  bar.position.y = 0.14;
  const dot = new THREE.Mesh(MARKER_GEO.bangDot, MARKER_MAT.red);
  dot.position.y = -0.14;
  exclamation.add(bar, dot);

  const star = new THREE.Mesh(MARKER_GEO.star, MARKER_MAT.gold);
  star.visible = false;

  root.add(exclamation, star);
  return { root, exclamation, star };
}

export function updateOverheadQuestMarker(marker, questStatus, timeSec) {
  if (!marker) return;
  const { root, exclamation, star } = marker;
  if (questStatus === 'accepted') {
    root.visible = true;
    exclamation.visible = true;
    star.visible = false;
  } else if (questStatus === 'bought_item' || questStatus === 'bought_apple') {
    root.visible = true;
    exclamation.visible = false;
    star.visible = true;
  } else {
    root.visible = false;
    return;
  }

  root.rotation.y = (timeSec * 2.1) % (Math.PI * 2);
  root.position.y = 2.86 + Math.abs(Math.sin(timeSec * 3.8)) * 0.14;
}
