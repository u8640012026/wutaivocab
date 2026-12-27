/**
 * Data-driven 3D World Manifest for London Westminster & South Bank (倫敦西敏街・西敏橋・倫敦眼南岸).
 * Built with Blender 5.2 + local 1536px procedural watercolor textures & tangent-space Normal Maps
 * (0 external API credits), true Westminster geography:
 * Westminster Station -> Bridge Street -> Big Ben & Palace of Westminster ->
 * Full Westminster Bridge (over Thames River Cruiser) -> South Bank London Eye Promenade,
 * Fish & Chips Kiosk, Jubilee Gardens & Edwardian Baroque County Hall.
 */

export const LONDON_WESTMINSTER_WORLD = {
  worldId: 'london_westminster',
  sceneType: 'glb_landmark',
  landmarkKind: 'london_westminster',
  customThemeLighting: true,
  flagEmoji: '🇬🇧',
  titleZh: '倫敦西敏街・倫敦眼南岸',
  titleEn: 'London · Big Ben & Eye',
  modelUrl: '/assets/world3d/london-bridge-street-v2.glb?v=4',
  worldRadius: 96,
  cameraFar: 320,
  walkBounds: {
    minX: -27.2,
    maxX: 83.0,
    minZ: -34.5,
    maxZ: 34.5
  },
  // Spawn right outside Westminster Underground Station facing East-Southeast toward Big Ben & London Eye!
  spawnPoint: [-13.0, -6.4],
  spawnYaw: -1.18,
  defaultCamDistance: 7.2,
  defaultCamPitch: 0.14,
  minFirstPitch: -1.05,
  minThirdPitch: -0.18,
  returnPier: {
    position: [-13.0, -8.2],
    triggerRadius: 2.8,
    icon: '🚇',
    labelZh: '西敏站・返回霧臺',
    labelEn: 'Westminster · Return'
  },
  creditInfo: {
    flag: '🇬🇧',
    titleZh: '倫敦西敏街・跨西敏橋・泰晤士河南岸（水彩 3D 雙岸實景）',
    titleEn: 'London Westminster Bridge & South Bank (Watercolor 3D)',
    descZh:
      '從霧臺車站搭車直達倫敦西敏站！沿著真實地理方位的 Bridge Street 漫步，經過維多利亞商街、K6 紅電話亭、11 號雙層紅巴士、大笨鐘與國會大廈，接著直接橫跨綠色鑄鐵西敏橋（橋下可見泰晤士觀光遊船），抵達對岸泰晤士河南岸：左轉走到緩緩轉動的倫敦眼正下方、英式炸魚薯條小亭與銀禧花園，右轉欣賞巴洛克石柱郡政廳，回頭就能飽覽明信片級大笨鐘全景！',
    descEn:
      'Arrive at Westminster Station straight from Wutai! Stroll along authentic Bridge Street past Victorian shopfronts, K6 phone boxes, a Routemaster bus, Big Ben and Parliament, then cross the full span of Westminster Bridge over a Thames river cruiser to the South Bank: walk right beneath the rotating London Eye, visit the Fish & Chips kiosk and Jubilee Gardens, or admire County Hall’s Baroque colonnade!',
    attribution: 'Blender 5.2 手工建模 ＋ 本機 1536px 水彩＆法線凹凸貼圖 ｜ Three.js ACES PBR 即時渲染'
  },
  buildings: []
};
