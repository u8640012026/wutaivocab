/**
 * Data-driven 3D World Manifest for Sydney Opera House Harbour (雪梨歌劇院港灣).
 * Integrates V3 smoothed exterior GLB (1.95 MB) with V3-calibrated harbour promenade,
 * forecourt steps, pier, water shader, and outer-wall collision.
 * Pure client-side local 3D experience (no multiplayer sync / no classmate avatars).
 */

export const SYDNEY_OPERA_WORLD = {
  worldId: 'sydney_opera',
  sceneType: 'glb_landmark',
  titleZh: '雪梨歌劇院港灣',
  titleEn: 'Sydney Opera House',
  modelUrl: '/assets/world3d/sydney-opera-exterior-v3.glb',
  worldRadius: 62,
  walkBounds: {
    minX: -36.5,
    maxX: 36.5,
    minZ: -32.5,
    maxZ: 43.5
  },
  spawnPoint: [0, 39],
  spawnYaw: 0,
  returnPier: {
    position: [0, 43],
    triggerRadius: 3.6,
    labelZh: '霧臺返航碼頭',
    labelEn: 'Wutai Return Pier'
  },
  creditInfo: {
    titleZh: '雪梨歌劇院港灣（V3 實景外殼整合版）',
    titleEn: 'Sydney Opera House Harbour',
    descZh: '沿著砂岩濱海步道環繞雪梨歌劇院散步，走到正前方大階梯入口與建物外牆時會自動停在建物外側。走回南側渡輪碼頭即可搭船返回霧臺小鎮。',
    descEn: 'Stroll along the sandstone harbour promenade around the Sydney Opera House. Outer-wall collision keeps you outside the building at the entrance. Return to the South Pier to sail back to Wutai Town.',
    attribution: '歌劇院外殼比例與輪廓取自 Brian Trepanier 的 "Sydney Opera House, Sydney, Australia"（CC BY 4.0）｜Three.js 即時 3D 渲染'
  },
  buildings: []
};
