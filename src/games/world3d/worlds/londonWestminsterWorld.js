/**
 * Data-driven 3D World Manifest for London Westminster (西敏寺・皇家衛兵・大笨鐘・西敏橋・倫敦眼南岸).
 * Built with Blender 5.2 + local 1536px procedural watercolor textures & 10 tangent-space Normal Maps
 * (0 external API credits), true Westminster geography across 3 seamlessly connected zones:
 * [West] Parliament Square, Twin-Towered Westminster Abbey & Whitehall Royal Guard Sentry Boxes
 * [Center] Westminster Underground Station, Bridge Street, Routemaster Bus, K6 Phone Boxes, Big Ben & Parliament
 * [East] Full Westminster Bridge (over Thames River Cruiser) -> South Bank London Eye Promenade & County Hall
 */

export const LONDON_WESTMINSTER_WORLD = {
  worldId: 'london_westminster',
  sceneType: 'glb_landmark',
  landmarkKind: 'london_westminster',
  customThemeLighting: true,
  flagEmoji: '🇬🇧',
  titleZh: '倫敦西敏寺・大笨鐘・倫敦眼',
  titleEn: 'London · Abbey, Big Ben & Eye',
  modelUrl: '/assets/world3d/london-bridge-street-v2.glb?v=5',
  worldRadius: 118,
  cameraFar: 340,
  walkBounds: {
    minX: -59.5,
    maxX: 83.0,
    minZ: -34.5,
    maxZ: 34.5
  },
  // Spawn right outside Westminster Underground Station — golden hub between Westminster Abbey (West) & Big Ben/London Eye (East)!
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
    titleZh: '倫敦三大地標實景（西敏寺＆皇家衛兵 ↔ 大笨鐘 ↔ 跨橋倫敦眼）',
    titleEn: 'London Grand Westminster Walk (Abbey, Royal Guards, Big Ben & Eye)',
    descZh:
      '從霧臺車站直達倫敦西敏站！往西散步進入國會廣場，近距離仰望雙塔哥德名剎「西敏寺（Westminster Abbey）」玫瑰花窗，還能跟白廳哨亭前戴黑熊皮帽的「英國皇家衛兵」合影；往東走過 Bridge Street 的 K6 紅電話亭、雙層紅巴士與大笨鐘，再橫跨綠色鑄鐵西敏橋直抵泰晤士河南岸的倫敦眼正下方、炸魚薯條小亭與巴洛克郡政廳！',
    descEn:
      'Arrive at Westminster Station straight from Wutai! Head West into Parliament Square to admire twin-towered Westminster Abbey and pose beside the King’s Guards in their Whitehall sentry boxes, or head East past Bridge Street’s K6 phone boxes, Routemaster bus, and Big Ben across Westminster Bridge to the rotating London Eye, Fish & Chips kiosk, and County Hall!',
    attribution: 'Blender 5.2 手工建模 ＋ 本機 1536px 水彩＆法線凹凸貼圖 ｜ Three.js ACES PBR 即時渲染'
  },
  buildings: []
};
