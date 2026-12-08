/**
 * Data-driven 3D Indoor Manifest for Hundred-Pace Gathering Hall (百步蛇集會所).
 * Layout (20m x 20m, high ceiling 6.8m):
 * - Center [0, -1.5]: Two-stepped Circular Stone Dais & Eternal Sacred Hearth Fire
 * - Council Semicircle: 8 ceremonial slate-wood council seats around the dais
 * - North Honor Wall [0, -9.6]: Viper & White Lily Emblem, Sacred Pottery Urns & Eagle Feather Stand
 * - North-West [-5.6, -5.2]: Stylist Lily (百合設計師) Boutique Counter
 * - East Wall [7.2, -1.5]: Warrior Ceremonial Knife, Hunter Cap & Carved Wood Display
 * - West Wall [-7.8, 1.5]: Seven-Color Glass Beads & Woven Textile Wall
 * - South Center [0, 9.45]: Exit Archway back to Wutai Town
 * Note: allowInTag is false (sacred cultural hall closed during Tag).
 */
export const WUTAI_PLAZA_INDOOR = {
  worldId: 'wutai_plaza_indoor',
  sceneType: 'indoor',
  indoorKind: 'plaza',
  parentWorldId: 'wutai',
  locationId: 'plaza',
  allowInTag: false,
  titleZh: '百步蛇集會所',
  titleEn: 'Hundred-Pace Gathering Hall',
  roomSize: { width: 20, depth: 20, height: 6.8 },
  spawnPoint: [0, 7.4],
  spawnYaw: 0,
  defaultCamDistance: 7.4,
  defaultCamPitch: 0.34,
  exitDoor: {
    position: [0, 9.45],
    triggerRadius: 1.85,
    labelZh: '走出集會所回到小鎮',
    labelEn: 'Exit Gathering Hall'
  },
  counterNpc: {
    locationId: 'plaza',
    nameZh: '百合設計師 (Stylist Lily)',
    nameEn: 'Stylist Lily',
    avatar: '🌺',
    startPosition: [-5.6, -5.2],
    bodyColor: 0x9333ea,
    headColor: 0xfbcfe8,
    accentColor: 0xf472b6,
    triggerRadius: 3.2
  },
  seats: [
    { id: 'plaza_council_1', label: '長老議席 1', labelEn: 'Council Seat 1', position: [-3.9, 0.2], yaw: Math.PI * 0.65, seatHeight: 0.45 },
    { id: 'plaza_council_2', label: '長老議席 2', labelEn: 'Council Seat 2', position: [-3.1, 1.9], yaw: Math.PI * 0.82, seatHeight: 0.45 },
    { id: 'plaza_council_3', label: '長老議席 3', labelEn: 'Council Seat 3', position: [-1.4, 2.9], yaw: Math.PI * 0.94, seatHeight: 0.45 },
    { id: 'plaza_council_4', label: '長老議席 4', labelEn: 'Council Seat 4', position: [1.4, 2.9], yaw: -Math.PI * 0.94, seatHeight: 0.45 },
    { id: 'plaza_council_5', label: '長老議席 5', labelEn: 'Council Seat 5', position: [3.1, 1.9], yaw: -Math.PI * 0.82, seatHeight: 0.45 },
    { id: 'plaza_council_6', label: '長老議席 6', labelEn: 'Council Seat 6', position: [3.9, 0.2], yaw: -Math.PI * 0.65, seatHeight: 0.45 },
    { id: 'plaza_council_7', label: '長老議席 7', labelEn: 'Council Seat 7', position: [3.4, -3.4], yaw: -Math.PI * 0.35, seatHeight: 0.45 },
    { id: 'plaza_council_8', label: '長老議席 8', labelEn: 'Council Seat 8', position: [-3.4, -3.4], yaw: Math.PI * 0.35, seatHeight: 0.45 }
  ],
  customers: [
    {
      id: 'plaza_guest_1',
      position: [5.4, 4.4],
      yaw: -Math.PI * 0.75,
      outfit: {
        skin: 'warm',
        hairStyle: 'ponytail',
        hairColor: '#1e293b',
        topStyle: 'vest',
        topColor: '#9333ea',
        bottomStyle: 'skirt',
        bottomColor: '#1e1b4b',
        shoeColor: '#f8fafc',
        hat: 'none',
        accessory: 'none'
      }
    },
    {
      id: 'plaza_guest_2',
      position: [-6.0, 4.6],
      yaw: Math.PI * 0.65,
      outfit: {
        skin: 'tan',
        hairStyle: 'short',
        hairColor: '#1e293b',
        topStyle: 'jacket',
        topColor: '#be123c',
        bottomStyle: 'pants',
        bottomColor: '#0f172a',
        shoeColor: '#fbbf24',
        hat: 'cap',
        accessory: 'none'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'plaza_sacred_hearth',
      nameZh: '部落永恆聖火壇',
      nameEn: 'Sacred Council Hearth',
      icon: '🔥',
      pos: [0, 1.2, -1.5],
      sentenceEn: 'Gather around the sacred fire to share stories of courage and honor.',
      sentenceZh: '圍繞部落神聖火壇，傳承魯凱族勇氣與榮耀的故事！'
    },
    {
      id: 'plaza_lily_emblem',
      nameZh: '百步蛇與高山百合聖徽',
      nameEn: 'Viper & White Lily Emblem',
      icon: '🌺',
      pos: [0, 3.2, -9.4],
      sentenceEn: 'The white lily stands for purity, and the hundred-pace viper protects our tribe.',
      sentenceZh: '純潔百合花與百步蛇圖騰，是霧臺魯凱族最尊貴的榮譽象徵！'
    },
    {
      id: 'plaza_pottery_urn',
      nameZh: '神聖百步蛇陶甕',
      nameEn: 'Sacred Pottery Urn',
      icon: '🏺',
      pos: [2.8, 1.2, -8.8],
      sentenceEn: 'This sacred pottery urn holds ancient tribal wisdom and blessings.',
      sentenceZh: '銘刻百步蛇幾何雕紋的神聖陶甕，蘊藏著祖先的祝福！'
    },
    {
      id: 'plaza_warrior_rack',
      nameZh: '勇士禮刀與獵人帽架',
      nameEn: 'Warrior Honor Display',
      icon: '🪶',
      pos: [7.6, 1.4, -1.5],
      sentenceEn: 'Look at the eagle feather, ceremonial knife, and hunter cap!',
      sentenceZh: '熊鷹羽毛、雕花禮刀與獵人帽，展現守護山林的勇士風采！'
    },
    {
      id: 'plaza_glass_beads',
      nameZh: '七彩琉璃珠與織布牆',
      nameEn: 'Glass Beads & Weaving Wall',
      icon: '📿',
      pos: [-8.4, 1.5, 1.5],
      sentenceEn: 'Colorful glass beads and woven skirts are treasures of Rukai culture.',
      sentenceZh: '七彩琉璃珠項鍊與傳統織紋百摺裙，閃耀著部落工藝之美！'
    }
  ]
};
