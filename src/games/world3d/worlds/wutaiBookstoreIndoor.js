/**
 * Data-driven 3D Indoor Manifest for Cloud Leopard Bookstore (雲豹書局).
 * Layout (16m x 14m):
 * - North-West [-4.4, -4.3]: Checkout Counter & Manager Leopard (雲豹店長)
 * - Center [0, -0.8]: New-Book & Storybook Display Table
 * - West Wall [-6.8, -1..3]: Stationery Shelves (文具區)
 * - North Wall [-1..5, -6.1]: Textbooks & Adventure Gear (學科與裝備區)
 * - East Wall [6.8, -4..0.5]: Bilingual Storybooks (繪本區)
 * - South-East [5.2, 3.4]: Cozy Window Reading Corner (靠窗閱讀角)
 * - South Center [0, 6.45]: Exit Door back to Wutai Town
 */
export const WUTAI_BOOKSTORE_INDOOR = {
  worldId: 'wutai_bookstore_indoor',
  sceneType: 'indoor',
  indoorKind: 'bookstore',
  parentWorldId: 'wutai',
  locationId: 'bookstore',
  allowInTag: false,
  titleZh: '雲豹書局',
  titleEn: 'Cloud Leopard Bookstore',
  roomSize: { width: 16, depth: 14, height: 4.8 },
  spawnPoint: [0, 5.1],
  spawnYaw: Math.PI,
  exitDoor: {
    position: [0, 6.45],
    triggerRadius: 1.7,
    labelZh: '走出書局回到小鎮',
    labelEn: 'Exit Bookstore'
  },
  counterNpc: {
    locationId: 'bookstore',
    nameZh: '雲豹店長 (Manager Leopard)',
    nameEn: 'Manager Leopard',
    avatar: '🐆',
    startPosition: [-4.4, -4.3],
    bodyColor: 0xb45309,
    headColor: 0xfcd34d,
    accentColor: 0xf59e0b,
    triggerRadius: 3.1
  },
  seats: [
    {
      id: 'bookstore_chair_1',
      label: '閱讀角木椅 1',
      labelEn: 'Reading Chair 1',
      position: [4.25, 3.1],
      yaw: Math.PI / 2,
      seatHeight: 0.45
    },
    {
      id: 'bookstore_chair_2',
      label: '閱讀角木椅 2',
      labelEn: 'Reading Chair 2',
      position: [5.95, 3.9],
      yaw: -Math.PI * 0.75,
      seatHeight: 0.45
    }
  ],
  customers: [
    {
      id: 'bookstore_customer_1',
      position: [5.35, -3.2],
      yaw: Math.PI / 2,
      outfit: {
        skin: 'warm',
        hairStyle: 'ponytail',
        hairColor: '#3b2f2f',
        topStyle: 'hoodie',
        topColor: '#0ea5e9',
        bottomStyle: 'pants',
        bottomColor: '#334155',
        shoeColor: '#f8fafc',
        hat: 'none',
        accessory: 'glasses'
      }
    },
    {
      id: 'bookstore_customer_2',
      position: [-5.3, 1.5],
      yaw: -Math.PI / 2,
      outfit: {
        skin: 'tan',
        hairStyle: 'short',
        hairColor: '#1e293b',
        topStyle: 'vest',
        topColor: '#10b981',
        bottomStyle: 'shorts',
        bottomColor: '#78350f',
        shoeColor: '#fbbf24',
        hat: 'cap',
        accessory: 'none'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'bookstore_pencil',
      nameZh: '鉛筆與橡皮擦架',
      nameEn: 'Pencils & Erasers',
      icon: '✏️',
      pos: [-6.6, 1.1, -0.4],
      voiceId: 'bookstore',
      sentenceEn: 'I need a pencil and an eraser for class.',
      sentenceZh: '上課需要一枝木質鉛筆和彩色橡皮擦。'
    },
    {
      id: 'bookstore_ruler',
      nameZh: '直尺與麥克筆架',
      nameEn: 'Rulers & Markers',
      icon: '📏',
      pos: [-6.6, 1.1, 2.3],
      voiceId: 'bookstore',
      sentenceEn: 'Look at the clear rulers and bright markers!',
      sentenceZh: '架上有透明直尺和彩繪麥克筆！'
    },
    {
      id: 'bookstore_storybook',
      nameZh: '雙語動物繪本桌',
      nameEn: 'Animal Storybooks',
      icon: '📖',
      pos: [-0.7, 0.9, -0.8],
      voiceId: 'bookstore',
      sentenceEn: 'This English storybook has cute animals inside.',
      sentenceZh: '這本雙語動物繪本裡有可愛的小動物。'
    },
    {
      id: 'bookstore_workbook',
      nameZh: '英語冒險作業本',
      nameEn: 'English Workbooks',
      icon: '📓',
      pos: [0.85, 0.9, -0.8],
      voiceId: 'bookstore',
      sentenceEn: 'I write new English words in my workbook.',
      sentenceZh: '我在英語冒險作業本裡寫下新單字。'
    },
    {
      id: 'bookstore_textbook',
      nameZh: '數學與自然學科架',
      nameEn: 'Math & Science Shelf',
      icon: '🔬',
      pos: [4.2, 1.2, -6.1],
      voiceId: 'bookstore',
      sentenceEn: 'Math textbooks and science kits are on this shelf.',
      sentenceZh: '趣味數學課本和自然科學探索盒在這個書架上。'
    },
    {
      id: 'bookstore_backpack',
      nameZh: '山林探險背包展示',
      nameEn: 'Adventure Backpack',
      icon: '🎒',
      pos: [0.2, 1.1, -6.0],
      voiceId: 'bookstore',
      sentenceEn: 'This adventure backpack is big and strong!',
      sentenceZh: '這個山林探險背包既堅固又能裝！'
    },
    {
      id: 'bookstore_reading_corner',
      nameZh: '靠窗閱讀角典籍',
      nameEn: 'Reading Corner Book',
      icon: '📚',
      pos: [5.2, 0.85, 3.2],
      voiceId: 'bookstore',
      specialAction: 'wisdom',
      sentenceEn: 'Let us read a story in the cozy reading corner!',
      sentenceZh: '在溫暖的靠窗閱讀角翻翻部落故事書吧！'
    }
  ]
};
