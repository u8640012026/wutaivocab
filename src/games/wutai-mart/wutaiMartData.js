/**
 * Wutai Mart — 2.5D 前台點單 × 後場推進式貨架資料層
 * 商品 100% 來自 Here We Go 第 1～8 冊官方核心課綱單字 (B1, B3, B4, B6, B7, B8)
 * 53 項商品平均分布於 7 面貨架（每架 5～10 項，iPad 橫向零捲動）
 */

export const SHELF_CATEGORIES = [
  {
    id: 'fruits-drinks',
    labelZh: '鮮果飲品',
    labelEn: 'Fruits & Drinks',
    emoji: '🥤',
    accent: 'from-emerald-600 to-teal-600',
    chipBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
    shelfTint: 'bg-emerald-50/70 dark:bg-emerald-950/25',
    colsClass: 'md:grid-cols-5',
  },
  {
    id: 'hot-food',
    labelZh: '熱食餐點',
    labelEn: 'Hot Food',
    emoji: '🍔',
    accent: 'from-amber-600 to-orange-600',
    chipBg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
    shelfTint: 'bg-amber-50/70 dark:bg-amber-950/25',
    colsClass: 'md:grid-cols-4',
  },
  {
    id: 'snacks',
    labelZh: '點心輕食',
    labelEn: 'Snacks & Bakery',
    emoji: '🍰',
    accent: 'from-rose-500 to-pink-600',
    chipBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
    shelfTint: 'bg-rose-50/70 dark:bg-rose-950/25',
    colsClass: 'md:grid-cols-4',
  },
  {
    id: 'stationery',
    labelZh: '文具用品',
    labelEn: 'Stationery',
    emoji: '✏️',
    accent: 'from-sky-600 to-blue-600',
    chipBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
    shelfTint: 'bg-sky-50/70 dark:bg-sky-950/25',
    colsClass: 'md:grid-cols-4',
  },
  {
    id: 'daily',
    labelZh: '生活雜貨',
    labelEn: 'Daily Items',
    emoji: '🎒',
    accent: 'from-violet-600 to-purple-600',
    chipBg: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
    shelfTint: 'bg-violet-50/70 dark:bg-violet-950/25',
    colsClass: 'md:grid-cols-5',
  },
  {
    id: 'tops-hats',
    labelZh: '上衣帽子',
    labelEn: 'Tops & Hats',
    emoji: '👕',
    accent: 'from-red-500 to-rose-600',
    chipBg: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200',
    shelfTint: 'bg-red-50/70 dark:bg-red-950/25',
    colsClass: 'md:grid-cols-3',
  },
  {
    id: 'bottoms-shoes',
    labelZh: '褲裙鞋子',
    labelEn: 'Bottoms & Shoes',
    emoji: '👟',
    accent: 'from-indigo-600 to-slate-700',
    chipBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200',
    shelfTint: 'bg-indigo-50/70 dark:bg-indigo-950/25',
    colsClass: 'md:grid-cols-3',
  },
];

export const MART_ITEMS = [
  // 1. 鮮果飲品 (9)
  { id: 'apple', en: 'apple', plural: 'apples', zh: '蘋果', emoji: '🍎', category: 'fruits-drinks', book: 'B1/B3', countable: true },
  { id: 'banana', en: 'banana', plural: 'bananas', zh: '香蕉', emoji: '🍌', category: 'fruits-drinks', book: 'B3', countable: true },
  { id: 'orange', en: 'orange', plural: 'oranges', zh: '柳橙', emoji: '🍊', category: 'fruits-drinks', book: 'B3', countable: true },
  { id: 'watermelon', en: 'watermelon', plural: 'watermelons', zh: '西瓜', emoji: '🍉', category: 'fruits-drinks', book: 'B3', countable: true },
  { id: 'juice', en: 'juice', plural: 'juice', zh: '果汁', emoji: '🧃', category: 'fruits-drinks', book: 'B3', countable: false },
  { id: 'milk', en: 'milk', plural: 'milk', zh: '牛奶', emoji: '🥛', category: 'fruits-drinks', book: 'B3', countable: false },
  { id: 'water', en: 'water', plural: 'water', zh: '水', emoji: '💧', category: 'fruits-drinks', book: 'B3', countable: false },
  { id: 'tea', en: 'tea', plural: 'tea', zh: '茶', emoji: '🍵', category: 'fruits-drinks', book: 'B3', countable: false },
  { id: 'soda', en: 'soda', plural: 'soda', zh: '汽水', emoji: '🥤', category: 'fruits-drinks', book: 'B7', countable: false },

  // 2. 熱食餐點 (8)
  { id: 'hamburger', en: 'hamburger', plural: 'hamburgers', zh: '漢堡', emoji: '🍔', category: 'hot-food', book: 'B3', countable: true },
  { id: 'hot-dog', en: 'hot dog', plural: 'hot dogs', zh: '熱狗', emoji: '🌭', category: 'hot-food', book: 'B3', countable: true },
  { id: 'sandwich', en: 'sandwich', plural: 'sandwiches', zh: '三明治', emoji: '🥪', category: 'hot-food', book: 'B3/B7', countable: true },
  { id: 'pizza', en: 'pizza', plural: 'pizza', zh: '披薩', emoji: '🍕', category: 'hot-food', book: 'B3', countable: false },
  { id: 'rice', en: 'rice', plural: 'rice', zh: '米飯', emoji: '🍚', category: 'hot-food', book: 'B3', countable: false },
  { id: 'chicken', en: 'chicken', plural: 'chicken', zh: '雞肉', emoji: '🍗', category: 'hot-food', book: 'B6', countable: false },
  { id: 'noodles', en: 'noodles', plural: 'noodles', zh: '麵', emoji: '🍜', category: 'hot-food', book: 'B6', countable: false },
  { id: 'soup', en: 'soup', plural: 'soup', zh: '湯', emoji: '🥣', category: 'hot-food', book: 'B6', countable: false },

  // 3. 點心輕食 (8)
  { id: 'bread', en: 'bread', plural: 'bread', zh: '麵包', emoji: '🍞', category: 'snacks', book: 'B6', countable: false },
  { id: 'cake', en: 'cake', plural: 'cake', zh: '蛋糕', emoji: '🍰', category: 'snacks', book: 'B3', countable: false },
  { id: 'ice-cream', en: 'ice cream', plural: 'ice cream', zh: '冰淇淋', emoji: '🍦', category: 'snacks', book: 'B3', countable: false },
  { id: 'salad', en: 'salad', plural: 'salad', zh: '沙拉', emoji: '🥗', category: 'snacks', book: 'B6', countable: false },
  { id: 'egg', en: 'egg', plural: 'eggs', zh: '蛋', emoji: '🥚', category: 'snacks', book: 'B1', countable: true },
  { id: 'fish', en: 'fish', plural: 'fish', zh: '魚', emoji: '🐟', category: 'snacks', book: 'B1', countable: false },
  { id: 'jam', en: 'jam', plural: 'jam', zh: '果醬', emoji: '🍯', category: 'snacks', book: 'B1', countable: false },
  { id: 'nut', en: 'nut', plural: 'nuts', zh: '堅果', emoji: '🥜', category: 'snacks', book: 'B1', countable: true },

  // 4. 文具用品 (7)
  { id: 'book', en: 'book', plural: 'books', zh: '書本', emoji: '📘', category: 'stationery', book: 'B1', countable: true },
  { id: 'workbook', en: 'workbook', plural: 'workbooks', zh: '習作', emoji: '📓', category: 'stationery', book: 'B6', countable: true },
  { id: 'pen', en: 'pen', plural: 'pens', zh: '原子筆', emoji: '🖊️', category: 'stationery', book: 'B1', countable: true },
  { id: 'pencil', en: 'pencil', plural: 'pencils', zh: '鉛筆', emoji: '✏️', category: 'stationery', book: 'B1', countable: true },
  { id: 'eraser', en: 'eraser', plural: 'erasers', zh: '橡皮擦', emoji: '🧽', category: 'stationery', book: 'B1', countable: true },
  { id: 'ruler', en: 'ruler', plural: 'rulers', zh: '尺', emoji: '📏', category: 'stationery', book: 'B1', countable: true },
  { id: 'marker', en: 'marker', plural: 'markers', zh: '彩色筆', emoji: '🖍️', category: 'stationery', book: 'B1', countable: true },

  // 5. 生活雜貨 (10)
  { id: 'bag', en: 'bag', plural: 'bags', zh: '袋子', emoji: '🛍️', category: 'daily', book: 'B1/B4', countable: true },
  { id: 'backpack', en: 'backpack', plural: 'backpacks', zh: '後背包', emoji: '🎒', category: 'daily', book: 'B6', countable: true },
  { id: 'box', en: 'box', plural: 'boxes', zh: '盒子', emoji: '📦', category: 'daily', book: 'B4', countable: true },
  { id: 'cup', en: 'cup', plural: 'cups', zh: '杯子', emoji: '☕', category: 'daily', book: 'B1', countable: true },
  { id: 'kite', en: 'kite', plural: 'kites', zh: '風箏', emoji: '🪁', category: 'daily', book: 'B1', countable: true },
  { id: 'map', en: 'map', plural: 'maps', zh: '地圖', emoji: '🗺️', category: 'daily', book: 'B1', countable: true },
  { id: 'lunchbox', en: 'lunchbox', plural: 'lunchboxes', zh: '便當盒', emoji: '🍱', category: 'daily', book: 'B6', countable: true },
  { id: 'umbrella', en: 'umbrella', plural: 'umbrellas', zh: '雨傘', emoji: '☂️', category: 'daily', book: 'B6', countable: true },
  { id: 'water-bottle', en: 'water bottle', plural: 'water bottles', zh: '水壺', emoji: '🫗', category: 'daily', book: 'B6', countable: true },
  { id: 'glasses', en: 'glasses', plural: 'glasses', zh: '眼鏡', emoji: '👓', category: 'daily', book: 'B6', countable: false },

  // 6. 上衣帽子 (6)
  { id: 'hat', en: 'hat', plural: 'hats', zh: '帽子', emoji: '👒', category: 'tops-hats', book: 'B1/B8', countable: true },
  { id: 'cap', en: 'cap', plural: 'caps', zh: '鴨舌帽', emoji: '🧢', category: 'tops-hats', book: 'B6', countable: true },
  { id: 'coat', en: 'coat', plural: 'coats', zh: '外套', emoji: '🧥', category: 'tops-hats', book: 'B8', countable: true },
  { id: 'dress', en: 'dress', plural: 'dresses', zh: '洋裝', emoji: '👗', category: 'tops-hats', book: 'B8', countable: true },
  { id: 'jacket', en: 'jacket', plural: 'jackets', zh: '夾克', emoji: '🥼', category: 'tops-hats', book: 'B8', countable: true },
  { id: 't-shirt', en: 'T-shirt', plural: 'T-shirts', zh: 'T 恤', emoji: '👕', category: 'tops-hats', book: 'B8', countable: true },

  // 7. 褲裙鞋子 (5)
  { id: 'skirt', en: 'skirt', plural: 'skirts', zh: '裙子', emoji: '🩰', category: 'bottoms-shoes', book: 'B8', countable: true },
  { id: 'jeans', en: 'jeans', plural: 'jeans', zh: '牛仔褲', emoji: '👖', category: 'bottoms-shoes', book: 'B8', countable: false },
  { id: 'pants', en: 'pants', plural: 'pants', zh: '長褲', emoji: '🩳', category: 'bottoms-shoes', book: 'B8', countable: false },
  { id: 'shorts', en: 'shorts', plural: 'shorts', zh: '短褲', emoji: '🩲', category: 'bottoms-shoes', book: 'B8', countable: false },
  { id: 'shoes', en: 'shoes', plural: 'shoes', zh: '鞋子', emoji: '👟', category: 'bottoms-shoes', book: 'B6', countable: false },
];

export const MART_ITEM_MAP = Object.fromEntries(MART_ITEMS.map((item) => [item.id, item]));

export const MART_MANAGER = {
  id: 'manager',
  nameZh: '黑熊店長',
  nameEn: 'Bear Manager',
  src: '/assets/town/npc_supermarket.webp',
  framing: 'tall',
};

export const MART_CUSTOMERS = [
  // 霧臺小鎮 NPC 與師長（9 位，膝上/大腿以上立繪，拉低讓櫃檯切在腰際）
  { id: 'principal', nameZh: '雲豹校長', nameEn: 'Principal Leopard', src: '/assets/town/npc_principal.webp', greeting: 'Good morning!', framing: 'tall' },
  { id: 'ibu', nameZh: 'Ibu 老師', nameEn: 'Teacher Ibu', src: '/assets/town/teacher_ibu.webp', greeting: 'Hello!', framing: 'tall' },
  { id: 'mario', nameZh: 'Mario 老師', nameEn: 'Teacher Mario', src: '/assets/town/teacher_mario.webp', greeting: 'Hi there!', framing: 'tall' },
  { id: 'bookstore', nameZh: '雲豹書局老闆', nameEn: 'Leopard Bookseller', src: '/assets/town/npc_bookstore.webp', greeting: 'Excuse me!', framing: 'tall' },
  { id: 'cinema', nameZh: '山豬驗票員', nameEn: 'Boar Conductor', src: '/assets/town/npc_cinema.webp', greeting: 'Hi!', framing: 'tall' },
  { id: 'clinic', nameZh: '貓頭鷹醫師', nameEn: 'Dr. Owl', src: '/assets/town/npc_clinic.webp', greeting: 'Hello there!', framing: 'tall' },
  { id: 'park', nameZh: '松鼠長老', nameEn: 'Squirrel Elder', src: '/assets/town/npc_park.webp', greeting: 'Good afternoon!', framing: 'tall' },
  { id: 'plaza', nameZh: '百合織布姊姊', nameEn: 'Lily Weaver', src: '/assets/town/npc_plaza.webp', greeting: 'Hello, friend!', framing: 'tall' },
  { id: 'station', nameZh: '老鷹站長', nameEn: 'Eagle Stationmaster', src: '/assets/town/npc_station.webp', greeting: 'Hi, quick order!', framing: 'tall' },

  // 雙語聽說探險館夥伴（2 位）
  { id: 'owl-sensei', nameZh: '貓頭鷹學長', nameEn: 'Owl Sensei', src: '/assets/langlab/mentor_owl_standee.webp', greeting: 'Hello, young clerk!', framing: 'mid' },
  { id: 'student-bear', nameZh: '小黑熊同學', nameEn: 'Bear Student', src: '/assets/langlab/student_bear_standee.webp', greeting: 'Yay, shopping time!', framing: 'tall' },

  // 霧臺部落動物夥伴與少年（10 位，依耳朵/鹿角/舉手高度細分 mid 與 bust）
  { id: 'mate-bear', nameZh: '台灣黑熊', nameEn: 'Black Bear', src: '/games/archery-ranking/assets/mate-bear.webp', greeting: 'Hey friend!', framing: 'bust' },
  { id: 'mate-boar', nameZh: '部落山豬', nameEn: 'Wild Boar', src: '/games/archery-ranking/assets/mate-boar.webp', greeting: 'Hello! I am hungry!', framing: 'bust' },
  { id: 'mate-deer', nameZh: '台灣水鹿', nameEn: 'Sambar Deer', src: '/games/archery-ranking/assets/mate-deer.webp', greeting: 'Good day!', framing: 'mid' },
  { id: 'mate-frog', nameZh: '樹蛙小弟', nameEn: 'Tree Frog', src: '/games/archery-ranking/assets/mate-frog.webp', greeting: 'Ribbit! Hi!', framing: 'bust' },
  { id: 'mate-leopard', nameZh: '小雲豹', nameEn: 'Little Leopard', src: '/games/archery-ranking/assets/mate-leopard.webp', greeting: 'Hi! May I order?', framing: 'bust' },
  { id: 'mate-rabbit', nameZh: '山兔朋友', nameEn: 'Mountain Rabbit', src: '/games/archery-ranking/assets/mate-rabbit.webp', greeting: 'Hello!', framing: 'mid' },
  { id: 'mate-snake', nameZh: '百步蛇長老', nameEn: 'Viper Elder', src: '/games/archery-ranking/assets/mate-snake.webp', greeting: 'Greetings!', framing: 'bust' },
  { id: 'mate-squirrel', nameZh: '可愛飛鼠', nameEn: 'Flying Squirrel', src: '/games/archery-ranking/assets/mate-squirrel.webp', greeting: 'Hi there!', framing: 'bust' },
  { id: 'youth-boy', nameZh: '部落少年', nameEn: 'Tribal Boy', src: '/games/archery-ranking/assets/player-celebrate.webp', greeting: 'Awesome shop!', framing: 'mid' },
  { id: 'youth-girl', nameZh: '部落少女', nameEn: 'Tribal Girl', src: '/games/archery-ranking/assets/player-celebrate-girl.webp', greeting: 'Hi! Ready to order!', framing: 'mid' },
];

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'];

export function formatItemQtyEn(item, qty) {
  const numWord = NUMBER_WORDS[qty] || String(qty);
  if (qty === 1) {
    if (!item.countable) return `one ${item.en}`;
    return `${numWord} ${item.en}`;
  }
  return `${numWord} ${item.countable ? item.plural : item.en}`;
}

export function buildOrderSpeech(order, customer) {
  const greeting = customer?.greeting || 'Hi!';
  const parts = order.items.map(({ item, qty }) => formatItemQtyEn(item, qty));
  if (parts.length === 1) return `${greeting} I want ${parts[0]}, please.`;
  if (parts.length === 2) return `${greeting} I want ${parts[0]} and ${parts[1]}, please.`;
  const head = parts.slice(0, -1).join(', ');
  return `${greeting} I want ${head}, and ${parts[parts.length - 1]}, please.`;
}

export function generateMartOrder(difficulty = 'easy', prevCustomerId = null) {
  const poolCustomers = MART_CUSTOMERS.filter((c) => c.id !== prevCustomerId);
  const customer = poolCustomers[Math.floor(Math.random() * poolCustomers.length)] || MART_CUSTOMERS[0];

  let distinctCount = 2;
  let maxQty = 2;
  if (difficulty === 'easy') {
    distinctCount = Math.random() < 0.45 ? 1 : 2;
    maxQty = 2;
  } else if (difficulty === 'normal') {
    distinctCount = Math.random() < 0.5 ? 2 : 3;
    maxQty = 3;
  } else {
    distinctCount = 3;
    maxQty = 3;
  }

  const shuffled = [...MART_ITEMS].sort(() => Math.random() - 0.5);
  const chosen = shuffled.slice(0, distinctCount).map((item) => ({
    item,
    qty: 1 + Math.floor(Math.random() * maxQty),
  }));

  return {
    id: `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    customer,
    items: chosen,
    speech: buildOrderSpeech({ items: chosen }, customer),
    difficulty,
  };
}
