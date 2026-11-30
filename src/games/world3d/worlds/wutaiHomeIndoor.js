import { HOME_ROOMS } from '../../town/homeRoomsData.js';

/**
 * Data-driven 3D Indoor Manifest for Student's Cozy Home (學生溫馨的家 — 5 間互動房間).
 * Layout (22m x 18m):
 * - Center-South [0, 3.6]: Living Room (客廳)
 * - North-West [-6.6, -4.6]: Bedroom (臥室)
 * - North-East [6.6, -4.6]: Kitchen & Dining Room (廚房飯廳)
 * - South-East [6.6, 4.4]: Bathroom (浴室)
 * - South-West [-6.6, 4.4]: Study & Yard (書房／庭院)
 */
export const WUTAI_HOME_INDOOR = {
  worldId: 'wutai_home_indoor',
  sceneType: 'indoor',
  indoorKind: 'home',
  parentWorldId: 'wutai',
  locationId: 'home',
  titleZh: '學生溫馨的家（5 間房間）',
  titleEn: 'Cozy Home (5 Rooms)',
  roomSize: { width: 22, depth: 18, height: 4.8 },
  spawnPoint: [0, 7.25],
  spawnYaw: Math.PI,
  exitDoor: {
    position: [0, 8.45],
    triggerRadius: 1.7,
    labelZh: '走出家門回到小鎮',
    labelEn: 'Exit to Town'
  },
  rooms: HOME_ROOMS.map((r) => ({
    id: r.id,
    nameZh: r.nameZh,
    nameEn: r.nameEn,
    shortZh: r.shortZh,
    shortEn: r.shortEn,
    icon: r.icon,
    center: r.center3D,
    floorColor: r.floorColor,
    rugColor: r.rugColor,
    patternEn: r.patternEn,
    patternZh: r.patternZh
  })),
  seats: [
    {
      id: 'home_sofa_1',
      label: '客廳沙發左座',
      labelEn: 'Living Room Sofa',
      position: [-0.7, 2.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'home_sofa_2',
      label: '客廳沙發右座',
      labelEn: 'Living Room Sofa',
      position: [0.7, 2.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'home_bedroom_chair',
      label: '臥室書桌椅',
      labelEn: 'Bedroom Chair',
      position: [-7.2, -5.8],
      yaw: Math.PI,
      seatHeight: 0.45
    },
    {
      id: 'home_kitchen_chair_1',
      label: '飯廳餐椅',
      labelEn: 'Dining Chair',
      position: [5.4, -4.3],
      yaw: Math.PI / 2,
      seatHeight: 0.45
    },
    {
      id: 'home_study_chair',
      label: '書房電腦椅',
      labelEn: 'Study Chair',
      position: [-7.0, 2.8],
      yaw: Math.PI,
      seatHeight: 0.45
    }
  ],
  interactiveProps: [
    // Living Room
    {
      id: 'living_table_book',
      roomId: 'living_room',
      pos: [0, 0.72, 3.6],
      nameZh: '茶几故事書',
      nameEn: 'Book on Table',
      icon: '📕',
      sentenceEn: 'Where is the storybook? It is on the table in the living room!',
      sentenceZh: '故事書在客廳的茶几桌面上！'
    },
    {
      id: 'living_tv',
      roomId: 'living_room',
      pos: [0, 1.3, 6.2],
      nameZh: '客廳電視',
      nameEn: 'Living Room TV',
      icon: '📺',
      sentenceEn: 'We watch English cartoons in the living room!',
      sentenceZh: '我們在客廳一起看英語動畫！'
    },
    {
      id: 'living_backpack',
      roomId: 'living_room',
      pos: [1.9, 0.45, 2.2],
      nameZh: '沙發旁書包',
      nameEn: 'Backpack by Sofa',
      icon: '🎒',
      specialAction: 'backpack',
      sentenceEn: 'My backpack is by the sofa! Let us open it.',
      sentenceZh: '書包就在沙發旁邊，一起打開吧！'
    },
    // Bedroom
    {
      id: 'bedroom_bed',
      roomId: 'bedroom',
      pos: [-8.4, 0.55, -6.2],
      nameZh: '溫暖大床',
      nameEn: 'Cozy Bed',
      icon: '🛌',
      sentenceEn: 'I am in the bedroom. I go to bed at nine thirty!',
      sentenceZh: '我在臥室裡，九點半上床睡覺！'
    },
    {
      id: 'bedroom_wisdom',
      roomId: 'bedroom',
      pos: [-7.2, 1.0, -7.2],
      nameZh: '書桌魔法卡',
      nameEn: 'Wisdom Book',
      icon: '📖',
      specialAction: 'wisdom',
      sentenceEn: 'The magic Wisdom Book is on the desk in the bedroom!',
      sentenceZh: '靈感魔法書在臥室書桌上！'
    },
    {
      id: 'bedroom_box',
      roomId: 'bedroom',
      pos: [-6.4, 0.25, -5.6],
      nameZh: '床邊玩具箱',
      nameEn: 'Toy Box',
      icon: '🧰',
      sentenceEn: 'Where is the box? It is under the bed in the bedroom!',
      sentenceZh: '盒子在臥室床底下！'
    },
    {
      id: 'bedroom_wardrobe',
      roomId: 'bedroom',
      pos: [-9.8, 1.45, -2.4],
      nameZh: '魔法更衣鏡',
      nameEn: 'Magic Wardrobe',
      icon: '🪞',
      specialAction: 'wardrobe',
      sentenceEn: 'Let us try on our favorite outfit in the magic wardrobe!',
      sentenceZh: '在臥室更衣鏡前試穿並確定今日穿搭吧！'
    },
    // Kitchen & Dining
    {
      id: 'kitchen_dining_table',
      roomId: 'kitchen',
      pos: [6.8, 0.85, -4.3],
      nameZh: '餐桌果盤',
      nameEn: 'Dining Table',
      icon: '🍎',
      sentenceEn: 'I am eating apples and drinking juice at the dining table!',
      sentenceZh: '我正在餐桌吃蘋果、喝果汁！'
    },
    {
      id: 'kitchen_fridge',
      roomId: 'kitchen',
      pos: [9.2, 1.3, -7.2],
      nameZh: '鮮乳冰箱',
      nameEn: 'Refrigerator',
      icon: '🧊',
      sentenceEn: 'Cold milk is in the refrigerator in the kitchen!',
      sentenceZh: '冰牛奶在廚房的冰箱裡！'
    },
    // Bathroom
    {
      id: 'bath_tub',
      roomId: 'bathroom',
      pos: [8.4, 0.6, 5.2],
      nameZh: '浴缸小黃鴨',
      nameEn: 'Bathtub & Duck',
      icon: '🦆',
      sentenceEn: 'The yellow duck is in the bathtub in the bathroom!',
      sentenceZh: '黃色小鴨正在浴室的浴缸裡！'
    },
    {
      id: 'bath_sink',
      roomId: 'bathroom',
      pos: [5.4, 1.0, 6.8],
      nameZh: '洗手台明鏡',
      nameEn: 'Sink & Mirror',
      icon: '🪞',
      sentenceEn: 'I wash my hands and brush my teeth in the bathroom!',
      sentenceZh: '我在浴室洗手台旁洗手刷牙！'
    },
    // Study & Yard
    {
      id: 'study_computer',
      roomId: 'study_yard',
      pos: [-7.0, 1.0, 1.5],
      nameZh: '學習電腦',
      nameEn: 'Computer on Desk',
      icon: '💻',
      sentenceEn: 'The computer is on the desk! I am studying English.',
      sentenceZh: '電腦在書桌上，我正在學習英文！'
    },
    {
      id: 'yard_tree_dog',
      roomId: 'study_yard',
      pos: [-8.6, 0.7, 6.0],
      nameZh: '樹下小狗',
      nameEn: 'Dog Under Tree',
      icon: '🐶',
      sentenceEn: 'The cute dog is under the tree in the yard!',
      sentenceZh: '可愛的小狗在庭院的大樹底下！'
    }
  ]
};
