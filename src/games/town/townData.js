/**
 * 霧臺英語宇宙 2.0 - 霧臺小鎮 (Wutai Town) 全域資料庫
 * 整合現有 396 顆課綱單字，構建 9 大生活地標、多樣化每日輪替對話樹、外師巡迴彩蛋、道具商店與每日任務！
 */

// ── 0. 日期與隨機種子運算工具 ──
export const getTodayDateStr = () => {
  return new Date().toISOString().slice(0, 10);
};

export const getDaySeed = (dateStr = getTodayDateStr()) => {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash;
};

// 32-bit 真實整數乘法散列 (符合 MDN Math.imul 規範，防整數溢位)
export const hashInt = (x) => {
  x = Math.imul((x >>> 16) ^ x, 0x45d9f3b);
  x = Math.imul((x >>> 16) ^ x, 0x45d9f3b);
  x = (x >>> 16) ^ x;
  return x >>> 0;
};

// 取得台灣時間 (Asia/Taipei, UTC+8) 的連續日序號，完美避開跨月/跨年/閏年邊界問題
export const getTaiwanEpochDay = (dateStr = getTodayDateStr()) => {
  try {
    const timestamp = Date.parse(`${dateStr}T12:00:00+08:00`);
    if (!isNaN(timestamp)) {
      return Math.floor(timestamp / 86400000);
    }
  } catch (e) {}
  return Math.floor((Date.now() + 8 * 3600 * 1000) / 86400000);
};

// 外師巡迴的 7 個社區與商店地標 (依固定的良好混合順序輪替，連續兩天保證 0 重複，每 7 天巡迴一輪)
export const VISITING_LOCATION_CYCLE = [
  'supermarket', // 黑熊超市
  'station',     // 山林火車站
  'clinic',      // 貓頭鷹診所
  'bookstore',   // 貓頭鷹書局
  'plaza',       // 百步蛇集會所
  'park',        // 飛鼠公園
  'cinema'       // 露天電影院
];

// ── 0.5 霧臺小鎮全景地圖常數與 50 套對話樹匯入 ──
import { DIALOGUE_VARIANTS, VISITING_TEACHER_VARIANTS } from './townDialogueData.js';
import { TAG_SHOP_ITEMS } from '../world3d/tagPropsCatalog.js';
export { DIALOGUE_VARIANTS, VISITING_TEACHER_VARIANTS };

export const TOWN_MAP_PANORAMA_IMG = '/assets/town/town_map_panorama.webp';
export const TOWN_MAP_PANORAMA_NIGHT_IMG = '/assets/town/town_map_panorama_night.webp';

// ── 1. 霧臺小鎮 9 大社區地標清單 ──
export const TOWN_LOCATIONS = [
  {
    id: 'school',
    nameZh: '霧臺國小',
    nameEn: 'Wutai Elementary School',
    npcName: '校長 (Principal)',
    npcRole: '任務公佈欄與課堂生活',
    npcAvatar: '🏫',
    mapArea: { left: 32, top: 33, width: 29, height: 26 },
    mapCoords: { x: 46.5, y: 46 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.78, rate: 0.82, accent: 'en-GB' }, // 沉穩智慧的英國紳士腔老校長
    bgGradient: 'from-blue-600/20 via-indigo-500/20 to-teal-500/20',
    borderColor: 'border-blue-400 dark:border-blue-600',
    iconColor: 'text-blue-500',
    description: '公佈欄領取每日探索任務，分享學校英語與課堂作息。',
    dailyThemes: [
      '今日校園公告：晨光英語與操場體育活動',
      '今日校園公告：準備探險作業本與鉛筆盒',
      '今日校園公告：大武山清新晨間活力'
    ],
    bgImage: '/assets/town/bg_school.webp',
    bgImageNight: '/assets/town/bg_school_night.webp',
    npcPortrait: '/assets/town/npc_principal.webp',
    hasShop: false,
    hasQuests: true
  },
  {
    id: 'bookstore',
    nameZh: '雲豹書局',
    nameEn: 'Cloud Leopard Bookstore',
    npcName: '雲豹店長 (Manager Leopard)',
    npcRole: '文具專賣與冒險筆記',
    npcAvatar: '🐆',
    mapArea: { left: 30, top: 7, width: 20, height: 27 },
    mapCoords: { x: 40, y: 18.5 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.96, rate: 0.92, accent: 'en-US' }, // 熱情活潑清亮書卷氣的雲豹男店長
    bgGradient: 'from-amber-500/20 via-orange-500/20 to-yellow-500/20',
    borderColor: 'border-amber-400 dark:border-amber-600',
    iconColor: 'text-amber-500',
    description: '挑選鉛筆、橡皮擦與探險作業本，練習詢價購物。',
    dailyThemes: [
      '今日文具特輯：開學必備鉛筆、直尺與橡皮擦',
      '今日書局特輯：大武山山豬與飛鼠冒險繪本',
      '今日彩繪特輯：美術色彩筆與彩繪筆記本'
    ],
    bgImage: '/assets/town/bg_bookstore.webp',
    bgImageNight: '/assets/town/bg_bookstore_night.webp',
    npcPortrait: '/assets/town/npc_bookstore.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'supermarket',
    nameZh: '黑熊超市',
    nameEn: 'Black Bear Supermarket',
    npcName: '黑熊店員 (Clerk Bear)',
    npcRole: '美味點心與新鮮蔬果',
    npcAvatar: '🐻',
    mapArea: { left: 52, top: 13, width: 23, height: 26 },
    mapCoords: { x: 64, y: 25.5 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.60, rate: 0.78, accent: 'en-US' }, // 極渾厚低沉憨厚的大黑熊男音
    bgGradient: 'from-emerald-500/20 via-green-500/20 to-teal-500/20',
    borderColor: 'border-emerald-400 dark:border-emerald-600',
    iconColor: 'text-emerald-500',
    description: '採買三明治、水果與飲料，餓了渴了快來補給！',
    dailyThemes: [
      '今日美食特選：香脆蘋果與特濃起司披薩',
      '今日早餐特供：純淨鮮牛奶與酸甜柳橙汁',
      '今日野餐特刊：黃金香蕉與山林探險補給'
    ],
    bgImage: '/assets/town/bg_supermarket.webp',
    bgImageNight: '/assets/town/bg_supermarket_night.webp',
    npcPortrait: '/assets/town/npc_supermarket.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'park',
    nameZh: '飛鼠公園',
    nameEn: 'Flying Squirrel Park',
    npcName: '飛鼠長老 (Elder Squirrel)',
    npcRole: '大自然生態、四季天氣與運動小舖',
    npcAvatar: '🐿️',
    mapArea: { left: 72, top: 26, width: 26, height: 26 },
    mapCoords: { x: 85, y: 39 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 1.15, rate: 0.95, accent: 'en-US' }, // 輕快靈動有精神的飛鼠長老音
    bgGradient: 'from-teal-500/20 via-cyan-500/20 to-emerald-500/20',
    borderColor: 'border-teal-400 dark:border-teal-600',
    iconColor: 'text-teal-500',
    description: '微風吹拂的草地，觀察四季天氣與動物朋友，還可在生態小舖挑選風箏、雨傘與運動用品！',
    dailyThemes: [
      '今日大自然觀察：晴空萬里與純白百合盛開',
      '今日大自然觀察：涼爽山風與草地慢跑時光',
      '今日大自然觀察：大武山四季風景與野生動物'
    ],
    bgImage: '/assets/town/bg_park.webp',
    bgImageNight: '/assets/town/bg_park_night.webp',
    npcPortrait: '/assets/town/npc_park.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'station',
    nameZh: '霧臺客運站',
    nameEn: 'Wutai Bus Station',
    npcName: '雄鷹站長 (Station Master Eagle)',
    npcRole: '交通路線與旅行車票',
    npcAvatar: '🦅',
    mapArea: { left: 3, top: 42, width: 27, height: 25 },
    mapCoords: { x: 16.5, y: 54.5 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.85, rate: 0.90, accent: 'en-US' }, // 俐落威嚴自信的雄鷹男站長
    bgGradient: 'from-orange-500/20 via-amber-600/20 to-rose-500/20',
    borderColor: 'border-orange-400 dark:border-orange-600',
    iconColor: 'text-orange-500',
    description: '搭公車、騎自行車去旅行，出發前往屏東與高雄！',
    dailyThemes: [
      '今日路線速遞：綠色客運穿梭谷川大橋',
      '今日安全倡導：山林自行車漫遊與安全帽騎乘',
      '今日轉乘資訊：出發前往屏東與高雄城市之旅'
    ],
    bgImage: '/assets/town/bg_station.webp',
    bgImageNight: '/assets/town/bg_station_night.webp',
    npcPortrait: '/assets/town/npc_station.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'clinic',
    nameZh: '貓頭鷹診所',
    nameEn: 'Owl Health Clinic',
    npcName: '貓頭鷹醫師 (Dr. Owl)',
    npcRole: '守護健康與就醫問診',
    npcAvatar: '🦉',
    mapArea: { left: 58, top: 50, width: 19, height: 23 },
    mapCoords: { x: 67.5, y: 61.5 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.75, rate: 0.80, accent: 'en-US' }, // 溫和深沉治癒安心的貓頭鷹男醫師
    bgGradient: 'from-cyan-500/20 via-blue-500/20 to-indigo-500/20',
    borderColor: 'border-cyan-400 dark:border-cyan-600',
    iconColor: 'text-cyan-500',
    description: '感冒發燒或肚子痛？醫師為你檢查並提供健康糖果。',
    dailyThemes: [
      '今日衛教專欄：喉嚨不適舒緩與薄荷潤喉糖',
      '今日衛教專欄：多喝溫水與睡滿八小時健康法則',
      '今日衛教專欄：戶外運動防護與退熱冰冰貼'
    ],
    bgImage: '/assets/town/bg_clinic.webp',
    bgImageNight: '/assets/town/bg_clinic_night.webp',
    npcPortrait: '/assets/town/npc_clinic.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'plaza',
    nameZh: '百步蛇集會所',
    nameEn: 'Hundred-Pace Gathering Hall',
    npcName: '百合設計師 (Stylist Lily)',
    npcRole: '部落文化與服飾圖騰',
    npcAvatar: '🌺',
    mapArea: { left: 2, top: 6, width: 24, height: 32 },
    mapCoords: { x: 13.5, y: 20 },
    standeeSide: 'left',
    voiceProfile: { gender: 'female', pitch: 1.18, rate: 0.85, accent: 'en-US' }, // 優雅柔和婉約悅耳的百合女設計師
    bgGradient: 'from-purple-500/20 via-pink-500/20 to-rose-500/20',
    borderColor: 'border-purple-400 dark:border-purple-600',
    iconColor: 'text-purple-500',
    description: '欣賞美麗的百合花與琉璃珠項鍊，挑選部落帥氣獵人帽。',
    dailyThemes: [
      '今日文化傳承：魯凱族純潔百合勇士榮譽勳章',
      '今日工藝焦點：傳家七彩琉璃珠與陶壺故事',
      '今日服飾風尚：帥氣獵人帽與百步蛇圖騰背心'
    ],
    bgImage: '/assets/town/bg_plaza.webp',
    bgImageNight: '/assets/town/bg_plaza_night.webp',
    npcPortrait: '/assets/town/npc_plaza.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'cinema',
    nameZh: '黑熊巨幕影城',
    nameEn: 'Bear Cinema',
    npcName: '黑熊與野豬售票員',
    npcRole: '休閒電影與熱騰騰爆米花',
    npcAvatar: '🐻',
    mapArea: { left: 79, top: 52, width: 19, height: 29 },
    mapCoords: { x: 88.5, y: 66.5 },
    standeeSide: 'left',
    voiceProfile: { gender: 'male', pitch: 0.68, rate: 0.88, accent: 'en-US' }, // 粗曠熱情有力的山豬男售票員
    bgGradient: 'from-rose-500/20 via-pink-600/20 to-purple-600/20',
    borderColor: 'border-rose-400 dark:border-rose-600',
    iconColor: 'text-rose-500',
    description: '週末最棒的娛樂！買張電影票，配上一大桶香脆爆米花。',
    dailyThemes: [
      '今日熱映中：《雲豹大冒險 3D》(The Legend of Cloud Leopard 3D)',
      '今日熱映中：《百步蛇傳奇守護者》(The Hundred-Pace Guardian)',
      '今日熱映中：《飛鼠快俠與星空探險》(Flying Squirrel Speedster)'
    ],
    bgImage: '/assets/town/bg_cinema.webp',
    bgImageNight: '/assets/town/bg_cinema_night.webp',
    npcPortrait: '/assets/town/npc_cinema.webp',
    hasShop: true,
    hasQuests: false
  },
  {
    id: 'home',
    nameZh: '學生溫馨的家',
    nameEn: 'Player Home',
    npcName: '5 間居家房間與背包 (Cozy 5-Room Home)',
    npcRole: '客廳・臥室・廚房・浴室・書房庭院',
    npcAvatar: '🏡',
    mapArea: { left: 39, top: 73, width: 18, height: 21 },
    mapCoords: { x: 48, y: 83.5 },
    standeeSide: 'left',
    voiceProfile: null,
    bgGradient: 'from-amber-600/20 via-orange-500/20 to-lime-500/20',
    borderColor: 'border-amber-400 dark:border-amber-600',
    iconColor: 'text-amber-500',
    description: '探索客廳、臥室、廚房、浴室與書房庭院 5 間房間，練習第 4 冊方位介系詞與現在進行式，並整理探險背包！',
    dailyThemes: ['溫暖的家：自由切換 5 間互動房間，練習 Book 4 方位英語與整理個人背包'],
    bgImage: '/assets/town/bg_home.webp',
    bgImageNight: '/assets/town/bg_home_night.webp',
    npcPortrait: null,
    hasShop: false,
    hasBackpack: true
  }
];

// ── 2. 今日地標主題輪換計算 ──
export const getLocationDailyTheme = (locId, dateStr = getTodayDateStr()) => {
  const loc = TOWN_LOCATIONS.find(l => l.id === locId);
  if (!loc || !loc.dailyThemes || loc.dailyThemes.length === 0) return '';
  const seed = getDaySeed(dateStr);
  return loc.dailyThemes[seed % loc.dailyThemes.length];
};

// ── 3. 小鎮道具商品總目錄 (58 件跨 7 棟商店，完整覆蓋 Here We Go 第 1～8 冊) ──
export const TOWN_ITEMS = [
  // 📚 雲豹書局文具與學科 (9 件)
  {
    id: 'pencil_item',
    shopId: 'bookstore',
    bookTag: 'Book 1 U3',
    nameEn: 'Pencil',
    nameZh: '木質鉛筆',
    price: 10,
    icon: '✏️',
    category: 'stationery',
    description: '一枝寫字滑順的小鉛筆。課堂必備！',
    descriptionEn: 'A smooth wooden pencil for English class.'
  },
  {
    id: 'eraser_item',
    shopId: 'bookstore',
    bookTag: 'Book 1 U3',
    nameEn: 'Eraser',
    nameZh: '彩色橡皮擦',
    price: 10,
    icon: '🧼',
    category: 'stationery',
    description: '能把錯字擦得乾乾淨淨的橡皮擦。',
    descriptionEn: 'A clean eraser for fixing mistakes.'
  },
  {
    id: 'ruler_item',
    shopId: 'bookstore',
    bookTag: 'Book 1 U3',
    nameEn: 'Ruler',
    nameZh: '透明直尺',
    price: 15,
    icon: '📏',
    category: 'stationery',
    description: '能畫出筆直直線與測量長度的尺。',
    descriptionEn: 'A clear ruler for drawing straight lines.'
  },
  {
    id: 'marker_item',
    shopId: 'bookstore',
    bookTag: 'Book 1 U4',
    nameEn: 'Marker',
    nameZh: '彩繪麥克筆',
    price: 20,
    icon: '🖍️',
    category: 'stationery',
    description: '美術課必備的彩色筆，顏色鮮豔亮麗。',
    descriptionEn: 'Bright color markers for art class.'
  },
  {
    id: 'workbook_item',
    shopId: 'bookstore',
    bookTag: 'Book 4 U2',
    nameEn: 'Workbook',
    nameZh: '英語冒險作業本',
    price: 25,
    icon: '📓',
    category: 'stationery',
    description: '記錄每日英語進步軌跡的精美筆記本。',
    descriptionEn: 'A neat workbook for writing daily English.'
  },
  {
    id: 'storybook_item',
    shopId: 'bookstore',
    bookTag: 'Book 2 U2',
    nameEn: 'English Storybook',
    nameZh: '雙語動物繪本',
    price: 30,
    icon: '📖',
    category: 'stationery',
    description: '充滿可愛小鳥與獅子插畫的英語故事書！',
    descriptionEn: 'An illustrated storybook for reading practice.'
  },
  {
    id: 'math_book',
    shopId: 'bookstore',
    bookTag: 'Book 5 U2',
    nameEn: 'Math Textbook',
    nameZh: '趣味數學課本',
    price: 35,
    icon: '📐',
    category: 'stationery',
    description: '星期一數學課必備，挑戰數字 60 到 100！',
    descriptionEn: 'Essential math book for Monday math class.'
  },
  {
    id: 'science_kit',
    shopId: 'bookstore',
    bookTag: 'Book 5 U2',
    nameEn: 'Science Explorer Kit',
    nameZh: '自然科學探索盒',
    price: 45,
    icon: '🔬',
    category: 'stationery',
    description: '自然課觀察放大鏡與大武山昆蟲圖鑑。',
    descriptionEn: 'Hands-on science kit for Thursday science class.'
  },
  {
    id: 'backpack_item',
    shopId: 'bookstore',
    bookTag: 'Book 6 U4',
    nameEn: 'Adventure Backpack',
    nameZh: '山林探險背包',
    price: 80,
    icon: '🎒',
    category: 'clothing',
    description: '堅固耐用的大背包，能裝下滿滿的學習寶藏！',
    descriptionEn: 'A sturdy backpack for carrying books and gear.'
  },

  // 🏪 黑熊超市美食與飲料 (10 件)
  {
    id: 'apple_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U3',
    nameEn: 'Red Apple',
    nameZh: '香甜紅蘋果',
    price: 10,
    icon: '🍎',
    category: 'food',
    description: '脆甜多汁的大紅蘋果，吃了元氣滿滿！',
    descriptionEn: 'A crisp, sweet red apple full of energy!'
  },
  {
    id: 'banana_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U3',
    nameEn: 'Banana',
    nameZh: '熟甜香蕉',
    price: 10,
    icon: '🍌',
    category: 'food',
    description: '營養豐富的黃金香蕉，運動後最佳點心。',
    descriptionEn: 'A sweet yellow banana for a healthy snack.'
  },
  {
    id: 'milk_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U4',
    nameEn: 'Cold Milk',
    nameZh: '純淨冰牛奶',
    price: 20,
    icon: '🥛',
    category: 'food',
    description: '高鈣香醇的鮮牛奶，喝了快快長大！',
    descriptionEn: 'Fresh cold milk rich in calcium.'
  },
  {
    id: 'bread_item',
    shopId: 'supermarket',
    bookTag: 'Book 6 U3',
    nameEn: 'Bakery Bread',
    nameZh: '香軟全麥麵包',
    price: 20,
    icon: '🍞',
    category: 'food',
    description: '早晨剛出爐的營養麵包，早餐首選！',
    descriptionEn: 'Warm, soft bread for a tasty breakfast.'
  },
  {
    id: 'juice_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U4',
    nameEn: 'Orange Juice',
    nameZh: '鮮榨柳橙汁',
    price: 25,
    icon: '🧃',
    category: 'food',
    description: '滿滿維他命 C 的酸甜柳橙果汁。',
    descriptionEn: 'Freshly squeezed orange juice for thirsty explorers.'
  },
  {
    id: 'salad_item',
    shopId: 'supermarket',
    bookTag: 'Book 6 U3',
    nameEn: 'Garden Salad',
    nameZh: '鮮脆蔬果沙拉',
    price: 25,
    icon: '🥗',
    category: 'food',
    description: '爽口清脆的高山蔬菜沙拉，午餐超健康！',
    descriptionEn: 'A crisp, healthy garden salad for lunch.'
  },
  {
    id: 'ice_cream_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U4',
    nameEn: 'Mango Ice Cream',
    nameZh: '香甜芒果冰淇淋',
    price: 25,
    icon: '🍦',
    category: 'food',
    description: '炎熱夏日消暑必備的屏東芒果冰淇淋！',
    descriptionEn: 'Cool mango ice cream for hot sunny days.'
  },
  {
    id: 'sandwich_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U3',
    nameEn: 'Sandwich',
    nameZh: '美味火腿三明治',
    price: 30,
    icon: '🥪',
    category: 'food',
    description: '夾著起司與新鮮蔬菜的熱騰騰三明治。',
    descriptionEn: 'A hearty sandwich with cheese and fresh veggies.'
  },
  {
    id: 'noodles_item',
    shopId: 'supermarket',
    bookTag: 'Book 6 U3',
    nameEn: 'Warm Noodles',
    nameZh: '暖心原味湯麵',
    price: 35,
    icon: '🍜',
    category: 'food',
    description: '晚餐來一碗熱呼呼的湯麵，暖胃又滿足！',
    descriptionEn: 'A comforting bowl of warm noodles for dinner.'
  },
  {
    id: 'pizza_item',
    shopId: 'supermarket',
    bookTag: 'Book 3 U4',
    nameEn: 'Pizza Slice',
    nameZh: '香濃起司披薩',
    price: 45,
    icon: '🍕',
    category: 'food',
    description: 'Mario 老師最愛的特濃起司披薩切片。',
    descriptionEn: 'Teacher Mario’s favorite cheesy pizza slice!'
  },

  // 🚌 霧臺客運站票券與各國明信片 (8 件)
  {
    id: 'bicycle_bell',
    shopId: 'station',
    bookTag: 'Book 7 U2',
    nameEn: 'Bicycle Bell',
    nameZh: '清脆單車鈴鐺',
    price: 15,
    icon: '🔔',
    category: 'special',
    description: '叮叮噹！騎腳踏車上學提醒路人的可愛鈴鐺。',
    descriptionEn: 'A bright ring bell for going to school by bike.'
  },
  {
    id: 'bus_ticket',
    shopId: 'station',
    bookTag: 'Book 7 U2',
    nameEn: 'Bus Ticket',
    nameZh: '霧臺客運單程票',
    price: 20,
    icon: '🎫',
    category: 'ticket',
    description: '搭公車前往屏東市區的客運票，可欣賞山林風光。',
    descriptionEn: 'A bus ticket for traveling down the mountain.'
  },
  {
    id: 'japan_postcard',
    shopId: 'station',
    bookTag: 'Book 7 U1',
    nameEn: 'Japan Postcard',
    nameZh: '日本富士山明信片',
    price: 25,
    icon: '🗻',
    category: 'ticket',
    description: '來自日本朋友的紀念明信片，練習介紹各國名稱！',
    descriptionEn: 'A scenic Mount Fuji postcard from Japan.'
  },
  {
    id: 'uk_postcard',
    shopId: 'station',
    bookTag: 'Book 7 U1',
    nameEn: 'UK Big Ben Postcard',
    nameZh: '英國大笨鐘明信片',
    price: 25,
    icon: '🎡',
    category: 'ticket',
    description: '印有倫敦大笨鐘的英國明信片 (from the UK)。',
    descriptionEn: 'A London Big Ben postcard from the UK.'
  },
  {
    id: 'usa_postcard',
    shopId: 'station',
    bookTag: 'Book 7 U1',
    nameEn: 'USA Bridge Postcard',
    nameZh: '美國金門大橋明信片',
    price: 25,
    icon: '🌉',
    category: 'ticket',
    description: '來自美國加州的紀念明信片 (from the USA)。',
    descriptionEn: 'A Golden Gate postcard from the USA.'
  },
  {
    id: 'india_postcard',
    shopId: 'station',
    bookTag: 'Book 7 U1',
    nameEn: 'India Heritage Postcard',
    nameZh: '印度泰姬瑪哈明信片',
    price: 25,
    icon: '🕌',
    category: 'ticket',
    description: '展現世界建築奇蹟的印度明信片 (from India)。',
    descriptionEn: 'A Taj Mahal cultural postcard from India.'
  },
  {
    id: 'metro_card',
    shopId: 'station',
    bookTag: 'Book 7 U2',
    nameEn: 'Metro Easy Card',
    nameZh: '都會捷運悠遊卡',
    price: 40,
    icon: '🚇',
    category: 'ticket',
    description: '進城搭捷運 (by metro) 最方便的感應交通卡！',
    descriptionEn: 'A smart transit card for riding by metro.'
  },
  {
    id: 'train_ticket',
    shopId: 'station',
    bookTag: 'Book 7 U2',
    nameEn: 'Express Train Ticket',
    nameZh: '屏東快線火車聯票',
    price: 50,
    icon: '🚆',
    category: 'ticket',
    description: '搭火車 (by train) 前往高雄大城市的疾速車票。',
    descriptionEn: 'An express train ticket to the big city.'
  },

  // 🏥 貓頭鷹診所保健用品 (7 件)
  {
    id: 'throat_lozenge',
    shopId: 'clinic',
    bookTag: 'Book 6 U2',
    nameEn: 'Mint Throat Lozenges',
    nameZh: '清涼薄荷潤喉糖',
    price: 15,
    icon: '🍬',
    category: 'food',
    description: '喉嚨痛 (sore throat) 時含一顆，清涼舒爽！',
    descriptionEn: 'Soothing mint lozenges for a sore throat.'
  },
  {
    id: 'bandaid_item',
    shopId: 'clinic',
    bookTag: 'Book 6 U1',
    nameEn: 'Animal Band-Aid',
    nameZh: '小動物護傷 OK 繃',
    price: 15,
    icon: '🩹',
    category: 'special',
    description: '手或腳擦傷痛痛時 (My hand hurts!) 的暖心貼布。',
    descriptionEn: 'Cute bandages when a hand or foot hurts.'
  },
  {
    id: 'cooling_patch',
    shopId: 'clinic',
    bookTag: 'Book 6 U2',
    nameEn: 'Cooling Patch',
    nameZh: '退熱冰冰貼',
    price: 20,
    icon: '❄️',
    category: 'special',
    description: '發燒 (fever) 或頭痛時的舒緩降溫好幫手。',
    descriptionEn: 'A cooling gel patch for a fever or headache.'
  },
  {
    id: 'herbal_tea_item',
    shopId: 'clinic',
    bookTag: 'Book 6 U2',
    nameEn: 'Warm Herbal Tea',
    nameZh: '暖喉草本養生茶',
    price: 20,
    icon: '🍵',
    category: 'food',
    description: '感冒或流鼻水時喝一杯溫熱草本茶，超舒服！',
    descriptionEn: 'Warm herbal tea for resting with a cold.'
  },
  {
    id: 'toothbrush_set',
    shopId: 'clinic',
    bookTag: 'Book 6 U2',
    nameEn: 'Clean Toothbrush Set',
    nameZh: '潔牙保健旅行組',
    price: 25,
    icon: '🪥',
    category: 'special',
    description: '每天早晚刷牙，遠離牙痛 (toothache)！',
    descriptionEn: 'Keep teeth clean and prevent a toothache.'
  },
  {
    id: 'thermometer_item',
    shopId: 'clinic',
    bookTag: 'Book 6 U2',
    nameEn: 'Digital Thermometer',
    nameZh: '數位健康體溫計',
    price: 35,
    icon: '🌡️',
    category: 'special',
    description: '量量看有沒有發燒，守護健康小衛士。',
    descriptionEn: 'Check your temperature to stay healthy.'
  },
  {
    id: 'water_bottle_item',
    shopId: 'clinic',
    bookTag: 'Book 6 U4',
    nameEn: 'Healthy Water Bottle',
    nameZh: '活力健康大水壺',
    price: 40,
    icon: '🍶',
    category: 'stationery',
    description: '每天多喝溫水，保持健康活力！',
    descriptionEn: 'A reusable water bottle for staying hydrated.'
  },

  // 🏛️ 百步蛇集會所傳統服飾與第 8 冊服裝 (12 件)
  {
    id: 'lily_badge',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'White Lily Cultural Badge',
    nameZh: '純潔百合學習紀念章',
    price: 50,
    icon: '⚜️',
    category: 'special',
    description: '【文化榮譽紀念】向魯凱族純潔、勇氣與傳統配飾權榮譽文化致敬的學習紀念章！',
    descriptionEn: 'Cultural emblem honoring Rukai purity and courage.'
  },
  {
    id: 'warrior_hat',
    shopId: 'plaza',
    bookTag: 'Book 8 U3',
    nameEn: 'Hunter Cap',
    nameZh: '部落獵人帥氣帽',
    price: 60,
    icon: '🧢',
    category: 'clothing',
    description: '遮陽又英氣風發的獵人隊長帽子。',
    descriptionEn: 'A handsome cap for mountain adventures.'
  },
  {
    id: 'glass_bead',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Glass Bead Necklace',
    nameZh: '琉璃珠項鍊 (勇士之珠)',
    price: 70,
    icon: '📿',
    category: 'special',
    description: '古老陶壺傳承的七彩琉璃珠，守護平安。',
    descriptionEn: 'Traditional colorful glass beads of blessing.'
  },
  {
    id: 'lily_headdress',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Sacred Lily Headdress',
    nameZh: '高山百合花頭飾',
    price: 75,
    icon: '🪻',
    category: 'clothing',
    description: '象徵純潔、勇氣與傳統配飾榮譽的高雅百合花冠。',
    descriptionEn: 'An elegant mountain lily crown.'
  },
  {
    id: 'woven_skirt',
    shopId: 'plaza',
    bookTag: 'Book 8 U3',
    nameEn: 'Rukai Woven Skirt',
    nameZh: '魯凱織紋百摺裙',
    price: 75,
    icon: '👗',
    category: 'clothing',
    description: '精緻十字繡與百步蛇幾何圖案的傳統服飾裙 (skirt)。',
    descriptionEn: 'A finely woven Rukai traditional skirt.'
  },
  {
    id: 'totem_tshirt',
    shopId: 'plaza',
    bookTag: 'Book 8 U3',
    nameEn: 'Totem T-shirt',
    nameZh: '百步蛇圖騰 T 恤',
    price: 80,
    icon: '👕',
    category: 'clothing',
    description: '印有精緻傳統幾何圖騰的舒適純棉上衣 (T-shirt)。',
    descriptionEn: 'A soft cotton T-shirt with geometric patterns.'
  },
  {
    id: 'eagle_feather',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Mountain Eagle Feather',
    nameZh: '熊鷹羽毛頭飾',
    price: 85,
    icon: '🪶',
    category: 'clothing',
    description: '大武山大冠鷲與熊鷹的尊貴飛羽，象徵勇士展翅高飛與榮譽配飾。',
    descriptionEn: 'Noble eagle feather symbolizing honor.'
  },
  {
    id: 'tribal_jacket',
    shopId: 'plaza',
    bookTag: 'Book 8 U3',
    nameEn: 'Totem Jacket',
    nameZh: '大武山圖騰防風夾克',
    price: 85,
    icon: '🧥',
    category: 'clothing',
    description: '秋季涼爽山風必備的帥氣夾克 (jacket)！',
    descriptionEn: 'A stylish windbreaker jacket for cool fall days.'
  },
  {
    id: 'sacred_urn',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Sacred Pottery Urn',
    nameZh: '神聖排灣陶甕',
    price: 90,
    icon: '🏺',
    category: 'special',
    description: '銘刻百步蛇幾何雕紋的神聖陶甕，蘊藏千古智慧。',
    descriptionEn: 'A sacred pottery urn carved with heritage motifs.'
  },
  {
    id: 'hunter_shotgun',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Hunter Traditional Prop',
    nameZh: '原住民傳統獵槍模型',
    price: 90,
    icon: '🪵',
    category: 'special',
    description: '部落勇士守護山林、巡視祖靈聖地的傳統木雕模型。',
    descriptionEn: 'A carved wooden ceremonial guardian prop.'
  },
  {
    id: 'mountain_coat',
    shopId: 'plaza',
    bookTag: 'Book 8 U3/U4',
    nameEn: 'Warm Winter Coat',
    nameZh: '霧臺保暖毛呢外套',
    price: 90,
    icon: '🧣',
    category: 'clothing',
    description: '寒冬清晨最溫暖的厚實外套 (coat)，適合冬天 (winter)！',
    descriptionEn: 'A cozy heavy coat for cold winter mornings.'
  },
  {
    id: 'ceremonial_knife',
    shopId: 'plaza',
    bookTag: 'Book 8 Culture',
    nameEn: 'Ceremonial Knife',
    nameZh: '原住民雕花禮刀',
    price: 95,
    icon: '🗡️',
    category: 'special',
    description: '部落勇士榮譽的象徵，刀鞘飾以百步蛇紋。',
    descriptionEn: 'A traditional ceremonial art piece of honor.'
  },

  // 🎬 山豬影城娛樂點心與用品 (6 件)
  {
    id: 'soda_cup',
    shopId: 'cinema',
    bookTag: 'Book 7 U0',
    nameEn: 'Cold Soda',
    nameZh: '冰涼氣泡汽水',
    price: 20,
    icon: '🥤',
    category: 'food',
    description: '看電影配爆米花的最佳清涼汽水 (soda)！',
    descriptionEn: 'A refreshing cold soda for movie time.'
  },
  {
    id: 'popcorn_item',
    shopId: 'cinema',
    bookTag: 'Book 8 U2',
    nameEn: 'Butter Popcorn',
    nameZh: '奶油香甜爆米花',
    price: 30,
    icon: '🍿',
    category: 'food',
    description: '看電影必備，香脆可口的大桶爆米花！',
    descriptionEn: 'Crispy buttered popcorn for movie night.'
  },
  {
    id: 'cinema_3d_glasses',
    shopId: 'cinema',
    bookTag: 'Book 6 U4',
    nameEn: '3D Adventure Glasses',
    nameZh: '3D 冒險立體眼鏡',
    price: 30,
    icon: '🕶️',
    category: 'clothing',
    description: '戴上眼鏡 (glasses)，體驗雲豹立體動畫世界！',
    descriptionEn: 'Cool 3D glasses for watching animated films.'
  },
  {
    id: 'festival_poster',
    shopId: 'cinema',
    bookTag: 'Book 5 U4',
    nameEn: 'Animal Hero Poster',
    nameZh: '動物英雄電影海報',
    price: 35,
    icon: '🖼️',
    category: 'special',
    description: '印有獅子、老虎與大象的珍藏版電影海報！',
    descriptionEn: 'A collector poster featuring lions, tigers, and elephants.'
  },
  {
    id: 'movie_ticket',
    shopId: 'cinema',
    bookTag: 'Book 8 U1',
    nameEn: 'Movie Ticket',
    nameZh: '冒險電影全票',
    price: 50,
    icon: '🎟️',
    category: 'ticket',
    description: '最新強檔 3D 精彩動畫電影票 (at the movie theater)。',
    descriptionEn: 'A ticket to the latest 3D adventure movie.'
  },
  {
    id: 'weekend_pass',
    shopId: 'cinema',
    bookTag: 'Book 7 U3',
    nameEn: 'Weekend Family Pass',
    nameZh: '週末親子觀影套票',
    price: 65,
    icon: '🎞️',
    category: 'ticket',
    description: '週末和家人朋友一起來看影片 (watched videos) 的超值套票！',
    descriptionEn: 'A weekend movie pass for family and friends.'
  },

  // 🐿️ 飛鼠公園生態與運動小舖 (6 件)
  {
    id: 'pet_collar',
    shopId: 'park',
    bookTag: 'Book 2 U1',
    nameEn: 'Lucky Pet Collar',
    nameZh: '快樂寵物小鈴項圈',
    price: 20,
    icon: '🐾',
    category: 'special',
    description: '帶小狗或小貓去公園散步 (walked the dog) 的可愛項圈！',
    descriptionEn: 'A cute collar for your dog or cat in the park.'
  },
  {
    id: 'kite_item',
    shopId: 'park',
    bookTag: 'Book 1 U2',
    nameEn: 'Rainbow Sky Kite',
    nameZh: '彩虹高飛風箏',
    price: 25,
    icon: '🪁',
    category: 'special',
    description: '有風的日子 (windy) 在大草原放飛彩虹風箏！',
    descriptionEn: 'A colorful kite to fly on windy park days.'
  },
  {
    id: 'umbrella_item',
    shopId: 'park',
    bookTag: 'Book 3 U1',
    nameEn: 'Frog Rain Umbrella',
    nameZh: '小青蛙晴雨摺疊傘',
    price: 30,
    icon: '☂️',
    category: 'clothing',
    description: '下雨天 (rainy) 或出太陽都能保護你的輕巧雨傘 (umbrella)。',
    descriptionEn: 'A handy umbrella for rainy or sunny days.'
  },
  {
    id: 'season_pin',
    shopId: 'park',
    bookTag: 'Book 8 U4',
    nameEn: 'Four Seasons Emblem',
    nameZh: '大武山四季紀念徽章',
    price: 30,
    icon: '🍁',
    category: 'special',
    description: '收錄春夏秋冬四季 (spring, summer, fall, winter) 美景的紀念章！',
    descriptionEn: 'An emblem celebrating spring, summer, fall, and winter.'
  },
  {
    id: 'baseball_cap',
    shopId: 'park',
    bookTag: 'Book 6 U4',
    nameEn: 'Sunny Sports Cap',
    nameZh: '陽光運動鴨舌帽',
    price: 35,
    icon: '👒',
    category: 'clothing',
    description: '週末在公園慢跑或打棒球必備的遮陽帽 (cap)！',
    descriptionEn: 'A sporty cap for jogging and baseball.'
  },
  {
    id: 'basketball_item',
    shopId: 'park',
    bookTag: 'Book 7 U3',
    nameEn: 'Wutai Basketball',
    nameZh: '部落熱血籃球',
    price: 45,
    icon: '🏀',
    category: 'special',
    description: '週末放學來公園一起打籃球 (play basketball) 吧！',
    descriptionEn: 'A bouncy basketball for weekend games.'
  },
  // 👻 外師鬼抓人專屬道具小舖 (4 件，回校後可向 Mario / Ibu 購買)
  ...TAG_SHOP_ITEMS
];

// ── 4. 雙外師客座巡迴彩蛋系統 (Visiting Teachers: Mario & Ibu) ──
export const VISITING_TEACHERS = {
  mario: {
    id: 'mario',
    nameZh: '客座外師 Mario',
    nameEn: 'Teacher Mario',
    roleZh: '雙語活力外師 • 街頭英語互動',
    avatar: '👨‍🏫',
    portrait: '/assets/town/teacher_mario.webp',
    standeeSide: 'right',
    voiceProfile: { gender: 'male', pitch: 0.90, rate: 0.92, accent: 'en-US' }, // 活力陽光美語男外師
    bgGradient: 'from-amber-500/30 via-red-500/20 to-orange-500/30',
    tag: '🌟 客座外師 Mario 現身！',
    dialogueTree: {
      startNode: 'mario_welcome',
      nodes: {
        mario_welcome: {
          id: 'mario_welcome',
          speaker: '外師 Mario (Teacher Mario)',
          en: "What's up, superstar! I am Teacher Mario! What a great surprise to meet you here in Wutai! How is your day going?",
          zh: "嗨，大明星！我是 Mario 老師！真驚喜能在霧臺這裡遇見你！你今天過得如何？",
          options: [
            { text_en: "It is awesome to meet you, Teacher Mario!", text_zh: "太酷了，很高興遇到 Mario 老師！", target_id: 'mario_cheer' },
            { text_en: "What are you doing here today?", text_zh: "老師今天怎麼會在這裡呢？", target_id: 'mario_mission' },
            { text_en: "I love learning English with you!", text_zh: "我最喜歡和老師一起學英語了！", target_id: 'mario_practice' }
          ]
        },
        mario_cheer: {
          id: 'mario_cheer',
          speaker: '外師 Mario (Teacher Mario)',
          en: "You have fantastic energy! Keep speaking English loud and proud. Give me a high five!",
          zh: "你的朝氣真是太棒了！繼續大聲又自信地說英語。來和我擊個掌吧！",
          options: [
            { text_en: "High five! Let's practice English!", text_zh: "擊掌！我們一起練習英文！", target_id: 'mario_reward' }
          ]
        },
        mario_mission: {
          id: 'mario_mission',
          speaker: '外師 Mario (Teacher Mario)',
          en: "I am exploring our wonderful Wutai town! I love the fresh mountain breeze, delicious pizza, and friendly smiles everywhere.",
          zh: "我正在探索我們美麗的霧臺小鎮！我好喜歡這裡清新的山風、美味的披薩，還有大家親切的笑容。",
          options: [
            { text_en: "Wutai is the best place ever!", text_zh: "霧臺是最棒的地方！", target_id: 'mario_reward' }
          ]
        },
        mario_practice: {
          id: 'mario_practice',
          speaker: '外師 Mario (Teacher Mario)',
          en: "Remember my golden rule: Don't be afraid of making mistakes. Every new English word is your superpower!",
          zh: "記住我的黃金法則：不要害怕犯錯。每一個學會的新英語單字都是你的超能力！",
          options: [
            { text_en: "Yes! Every word is a superpower!", text_zh: "沒錯！每個單字都是超能力！", target_id: 'mario_reward' }
          ]
        },
        mario_reward: {
          id: 'mario_reward',
          speaker: '外師 Mario (Teacher Mario)',
          en: "You did an incredible job speaking English with me today! Here is your daily mystery bonus points! Have an amazing day!",
          zh: "你今天和我練習英語表現得太棒了！這是送給你的每日驚喜探索積分！祝你有個精彩的一天！",
          options: [
            { text_en: "Thank you so much, Teacher Mario! See you!", text_zh: "非常謝謝 Mario 老師！再見！", action: 'CLAIM_TEACHER_BONUS' }
          ]
        }
      }
    }
  },
  ibu: {
    id: 'ibu',
    nameZh: '客座外師 Ibu',
    nameEn: 'Teacher Ibu',
    roleZh: '親切雙語外師 • 文化發音互動',
    avatar: '👩‍🏫',
    portrait: '/assets/town/teacher_ibu.webp',
    standeeSide: 'right',
    voiceProfile: { gender: 'female', pitch: 1.04, rate: 0.88, accent: 'en-US' }, // 來自加州的親切溫暖美語女外師
    bgGradient: 'from-pink-500/30 via-purple-500/20 to-indigo-500/30',
    tag: '🌟 客座外師 Ibu 現身！',
    dialogueTree: {
      startNode: 'ibu_welcome',
      nodes: {
        ibu_welcome: {
          id: 'ibu_welcome',
          speaker: '外師 Ibu (Teacher Ibu)',
          en: "Hello, my wonderful learner! Sabau! I am Teacher Ibu! It is lovely to see you walking in the bright sunshine today.",
          zh: "你好，可愛的學生！Sabau！我是 Ibu 老師！真高興在明媚的陽光下遇見你。",
          options: [
            { text_en: "Hello, Teacher Ibu! Sabau!", text_zh: "Ibu 老師好！Sabau！", target_id: 'ibu_culture' },
            { text_en: "Can you teach me a nice English phrase?", text_zh: "老師可以教我一句好聽的英文嗎？", target_id: 'ibu_phrase' },
            { text_en: "I am exploring Wutai town today!", text_zh: "我今天正在探索霧臺小鎮！", target_id: 'ibu_explore' }
          ]
        },
        ibu_culture: {
          id: 'ibu_culture',
          speaker: '外師 Ibu (Teacher Ibu)',
          en: "Sabau! Combining our tribal warmth with joyful English makes my heart sing! Your pronunciation is truly wonderful.",
          zh: "Sabau！將我們部落的溫暖與歡樂的英語結合，讓我心中充滿歌唱！你的發音真好聽。",
          options: [
            { text_en: "Thank you, Teacher Ibu!", text_zh: "謝謝 Ibu 老師！", target_id: 'ibu_reward' }
          ]
        },
        ibu_phrase: {
          id: 'ibu_phrase',
          speaker: '外師 Ibu (Teacher Ibu)',
          en: "Here is a cheerful phrase for you: 'Shine bright like the morning sun!' Say it with a big warm smile!",
          zh: "送你這句充滿朝氣的話：'Shine bright like the morning sun!'（像晨光一樣閃閃發亮！）帶著大大的笑容說出來吧！",
          options: [
            { text_en: "Shine bright like the morning sun!", text_zh: "像晨光一樣閃閃發亮！", target_id: 'ibu_reward' }
          ]
        },
        ibu_explore: {
          id: 'ibu_explore',
          speaker: '外師 Ibu (Teacher Ibu)',
          en: "Exploring and learning through everyday life is the true secret to mastering languages! You are doing amazing.",
          zh: "在日常生活中探索與學習，是精通語言的秘密！你做得太棒了。",
          options: [
            { text_en: "I love exploring every day!", text_zh: "我喜歡每天探索！", target_id: 'ibu_reward' }
          ]
        },
        ibu_reward: {
          id: 'ibu_reward',
          speaker: '外師 Ibu (Teacher Ibu)',
          en: "Thank you for chatting with me today! Here are your special bonus points! Keep shining, my dear student!",
          zh: "謝謝你今天和我練習英語！這是給你的特別獎勵積分。繼續閃閃發亮吧，親愛的孩子！",
          options: [
            { text_en: "Thank you, Teacher Ibu! Goodbye!", text_zh: "謝謝 Ibu 老師！再見！", action: 'CLAIM_TEACHER_BONUS' }
          ]
        }
      }
    }
  }
};

// ── 5. 計算今日值勤外師與出現地標 (連續日序號輪替，保證連續兩天地點絕對 0 重複) ──
export const getDailyVisitingTeacherInfo = (dateStr = getTodayDateStr()) => {
  const epochDay = getTaiwanEpochDay(dateStr);
  const teacherKeys = ['mario', 'ibu'];

  // 1. 每日嚴格輪流換班 (Mario 偶數日 / Ibu 奇數日，保證兩位外師均勻輪流到校)
  const teacherKey = teacherKeys[epochDay % 2];

  // 2. 7 大地標依連續日序號輪替 (7 與 2 互質，連續兩天絕對 0 重複，且每 14 天兩位老師均踏遍全部 7 地點！)
  const locIndex = epochDay % VISITING_LOCATION_CYCLE.length;
  const locationId = VISITING_LOCATION_CYCLE[locIndex];

  // 3. 每日對話樹自 5 套專屬對話中輪替 (5 與 7、2 皆互質，週期長達 70 天，豐富不重複)
  const teacherVariants = VISITING_TEACHER_VARIANTS[teacherKey] || [];
  const variantIndex = epochDay % Math.max(1, teacherVariants.length);
  const dailyDialogueTree = teacherVariants[variantIndex] || VISITING_TEACHERS[teacherKey]?.dialogueTree;

  return {
    date: dateStr,
    teacherKey,
    teacher: {
      ...VISITING_TEACHERS[teacherKey],
      dialogueTree: dailyDialogueTree
    },
    locationId
  };
};

// ── 7. 智慧對話樹取得函式 (支援外師巡迴與每日輪替) ──
export const getDialogueTreeForLocation = (locationId, options = {}) => {
  // 溫馨的家屬於個人專屬音樂休閒房間，不設 NPC 與對話樹
  if (locationId === 'home') {
    return null;
  }

  const {
    dateStr = getTodayDateStr(),
    isTeacherActive = false,
    teacher = null
  } = options;

  // 1. 若當前地標為外師客座駐點，且學生今日尚未完成交談，優先返回外師專屬對話樹！
  if (isTeacherActive && teacher && teacher.dialogueTree) {
    return teacher.dialogueTree;
  }

  // 2. 否則依據台灣連續日序號自多樣化對話樹池中選取當日輪替對話樹 (5 天週期循環，保證 5 天內必定能體驗全部 5 套對話)
  const variants = DIALOGUE_VARIANTS[locationId];
  if (Array.isArray(variants) && variants.length > 0) {
    const epochDay = getTaiwanEpochDay(dateStr);
    const locHashOffset = locationId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const variantIndex = (epochDay + locHashOffset) % variants.length;
    return variants[variantIndex];
  }

  // 備援回退：友善安全提示，避免跨地標出現突兀校長歡迎詞
  return {
    variantId: `${locationId}_fallback`,
    title: '小鎮日常生活',
    startNode: 'welcome',
    nodes: {
      welcome: {
        id: 'welcome',
        speaker: '小鎮居民',
        en: 'Welcome to Wutai Town! Have a wonderful day of learning!',
        zh: '歡迎來到霧臺小鎮！祝你有個充滿活力與收穫的英語學習日！',
        options: [
          { text_en: 'Thank you! Goodbye!', text_zh: '謝謝！再見！', target_id: 'END' }
        ]
      }
    }
  };
};

// ── 7.5 外師巡迴完回校駐點對話樹 (不含於 50 套輪替中，獨立供學校內外師與鬼抓人道具小舖使用) ──
export const getSchoolVisitingTeacherDialogueTree = (teacher) => {
  const isMario = !teacher || teacher.id !== 'ibu';
  const nameZh = teacher?.nameZh || (isMario ? '客座外師 Mario' : '客座外師 Ibu');
  const speaker = isMario ? '外師 Mario (Teacher Mario)' : '外師 Ibu (Teacher Ibu)';
  return {
    variantId: `school_visiting_${isMario ? 'mario' : 'ibu'}`,
    title: `${nameZh} 學校小舖`,
    startNode: 'school_teacher_welcome',
    nodes: {
      school_teacher_welcome: {
        id: 'school_teacher_welcome',
        speaker,
        en: isMario
          ? "Hey, champion! I finished my walk around Wutai Town and came back to school! Ready for some Tag props?"
          : "Welcome back to school, superstar! I returned to the classroom after exploring Wutai. Looking for Tag props?",
        zh: isMario
          ? "嗨，小冠軍！我巡迴完霧臺小鎮回到學校囉！準備好挑幾個鬼抓人道具了嗎？"
          : "歡迎回到學校，小明星！我逛完霧臺小鎮回來教室了。想來看看鬼抓人道具嗎？",
        options: [
          {
            text_en: "Yes! Open the Tag Prop Shop, please!",
            text_zh: "要！請幫我打開鬼抓人道具小舖！",
            action: 'OPEN_VISITING_TEACHER_SHOP'
          },
          {
            text_en: "How do disguise props work in Tag?",
            text_zh: "偽裝道具在鬼抓人裡怎麼使用呢？",
            target_id: 'school_teacher_tip'
          }
        ]
      },
      school_teacher_tip: {
        id: 'school_teacher_tip',
        speaker,
        en: "Activate one prop in your backpack for 24 hours! Stand still for 2 seconds as a runner to disguise, and move to cancel!",
        zh: "在背包啟用道具可持續 24 小時！當逃跑者時站定 2 秒就會自動偽裝，一移動就會解除喔！",
        options: [
          {
            text_en: "Awesome! Let's browse your Tag Prop Shop!",
            text_zh: "太棒了！我要去看看道具小舖！",
            action: 'OPEN_VISITING_TEACHER_SHOP'
          }
        ]
      }
    }
  };
};

// ── 8. 相容預設對話樹導出 (Backward Compatibility) ──
export const DIALOGUE_TREES = {
  school: DIALOGUE_VARIANTS.school[0],
  bookstore: DIALOGUE_VARIANTS.bookstore[0],
  supermarket: DIALOGUE_VARIANTS.supermarket[0],
  park: DIALOGUE_VARIANTS.park[0],
  station: DIALOGUE_VARIANTS.station[0],
  clinic: DIALOGUE_VARIANTS.clinic[0],
  plaza: DIALOGUE_VARIANTS.plaza[0],
  cinema: DIALOGUE_VARIANTS.cinema[0]
};

// ── 9. 每日任務系統清單 (52 款任務大師池，兩級制防通膨：普通 0 元 +10 點，高級 10 元 +20 點) ──
import {
  MAX_DAILY_QUESTS,
  DAILY_QUEST_MASTER_POOL,
  NORMAL_QUESTS,
  ADVANCED_QUESTS,
  getDailyQuestBoard
} from './townQuestData.js';

export {
  MAX_DAILY_QUESTS,
  DAILY_QUEST_MASTER_POOL,
  NORMAL_QUESTS,
  ADVANCED_QUESTS,
  getDailyQuestBoard
};

export const DAILY_QUEST_TEMPLATES = DAILY_QUEST_MASTER_POOL;
