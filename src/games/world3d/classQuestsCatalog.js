/**
 * Textbook-aligned 5-minute Classroom Quest Catalog & Searchable Tree for Wutai Town 3D.
 * Covers Here We Go Books 1–8 across all 7 3D shop buildings:
 * supermarket, bookstore, clinic, station, plaza, cinema, and park.
 */

export const CLASS_QUEST_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const SHOP_COORDS_BY_ID = {
  supermarket: [11.6, -17.8],
  bookstore: [-10.8, -18.8],
  clinic: [11.5, 10.2],
  station: [-20.4, 2.0],
  plaza: [-19.4, -12.0],
  cinema: [20.2, 14.5],
  park: [19.2, -4.0]
};

export const SUPERMARKET_SHOP_COORDS = SHOP_COORDS_BY_ID.supermarket;

export const QUEST_BUILDING_META = [
  { id: 'supermarket', icon: '🏪', nameZh: '黑熊超市', nameEn: 'Bear Supermarket' },
  { id: 'bookstore', icon: '📚', nameZh: '雲豹書局', nameEn: 'Cloud Leopard Bookstore' },
  { id: 'clinic', icon: '🏥', nameZh: '貓頭鷹診所', nameEn: 'Owl Health Clinic' },
  { id: 'station', icon: '🚌', nameZh: '霧臺客運站', nameEn: 'Wutai Bus Station' },
  { id: 'plaza', icon: '🏛️', nameZh: '百步蛇集會所', nameEn: 'Gathering Hall' },
  { id: 'cinema', icon: '🎬', nameZh: '黑熊巨幕影城', nameEn: 'Bear Cinema' },
  { id: 'park', icon: '🐿️', nameZh: '飛鼠公園', nameEn: 'Flying Squirrel Park' }
];

export const QUEST_BOOK_META = [
  { book: 1, labelZh: '第 1 冊 (文具顏色)', labelEn: 'Book 1 (Stationery & Colors)' },
  { book: 2, labelZh: '第 2 冊 (寵物能力)', labelEn: 'Book 2 (Pets & Abilities)' },
  { book: 3, labelZh: '第 3 冊 (食物天氣)', labelEn: 'Book 3 (Food & Weather)' },
  { book: 4, labelZh: '第 4 冊 (居家進行式)', labelEn: 'Book 4 (Home & Actions)' },
  { book: 5, labelZh: '第 5 冊 (課表動物)', labelEn: 'Book 5 (Subjects & Animals)' },
  { book: 6, labelZh: '第 6 冊 (就醫三餐)', labelEn: 'Book 6 (Health & Meals)' },
  { book: 7, labelZh: '第 7 冊 (各國交通)', labelEn: 'Book 7 (Countries & Transit)' },
  { book: 8, labelZh: '第 8 冊 (服飾四季)', labelEn: 'Book 8 (Clothes & Seasons)' }
];

const BUILDING_BY_ID = Object.fromEntries(QUEST_BUILDING_META.map((b) => [b.id, b]));

const defineQuest = (q) => {
  const b = BUILDING_BY_ID[q.shopId] || QUEST_BUILDING_META[0];
  return {
    ...q,
    shopNameZh: b.nameZh,
    shopNameEn: b.nameEn,
    shopIcon: b.icon,
    shopCoords: SHOP_COORDS_BY_ID[q.shopId] || SUPERMARKET_SHOP_COORDS,
    title: q.title || `去${b.nameZh}買 1 個「${q.wordZh} (${q.wordEn})」回教室！`,
    titleEn: q.titleEn || `Buy 1 ${q.wordEn} at ${b.nameEn}!`
  };
};

export const CLASS_QUEST_TEMPLATES = [
  // ── Book 1 ──
  defineQuest({
    id: 'quest_bookstore_pencil',
    book: 1,
    unit: 'U3',
    shopId: 'bookstore',
    targetItemId: 'pencil_item',
    icon: '✏️',
    wordEn: 'Pencil',
    wordZh: '木質鉛筆',
    sentenceEn: "What's this? It's a wooden pencil!",
    price: 10,
    keywords: ['pencil', 'stationery', 'book 1', '鉛筆', '書局']
  }),
  defineQuest({
    id: 'quest_bookstore_eraser',
    book: 1,
    unit: 'U3',
    shopId: 'bookstore',
    targetItemId: 'eraser_item',
    icon: '🧼',
    wordEn: 'Eraser',
    wordZh: '彩色橡皮擦',
    sentenceEn: "Look! It's an eraser on the desk.",
    price: 10,
    keywords: ['eraser', 'stationery', 'book 1', '橡皮擦', '書局']
  }),
  defineQuest({
    id: 'quest_bookstore_ruler',
    book: 1,
    unit: 'U3',
    shopId: 'bookstore',
    targetItemId: 'ruler_item',
    icon: '📏',
    wordEn: 'Ruler',
    wordZh: '透明直尺',
    sentenceEn: 'Is it a clear ruler? Yes, it is!',
    price: 15,
    keywords: ['ruler', 'stationery', 'book 1', '直尺', '書局']
  }),
  defineQuest({
    id: 'quest_bookstore_marker',
    book: 1,
    unit: 'U4',
    shopId: 'bookstore',
    targetItemId: 'marker_item',
    icon: '🖍️',
    wordEn: 'Marker',
    wordZh: '彩繪麥克筆',
    sentenceEn: "What color is the marker? It's red and yellow!",
    price: 20,
    keywords: ['marker', 'color', 'red', 'yellow', 'book 1', '麥克筆', '書局']
  }),
  defineQuest({
    id: 'quest_park_kite',
    book: 1,
    unit: 'U2',
    shopId: 'park',
    targetItemId: 'kite_item',
    icon: '🪁',
    wordEn: 'Rainbow Sky Kite',
    wordZh: '彩虹高飛風箏',
    sentenceEn: 'Look at the colorful kite in the sky!',
    price: 25,
    keywords: ['kite', 'windy', 'colors', 'book 1', '風箏', '公園']
  }),

  // ── Book 2 ──
  defineQuest({
    id: 'quest_park_pet_collar',
    book: 2,
    unit: 'U1',
    shopId: 'park',
    targetItemId: 'pet_collar',
    icon: '🐾',
    wordEn: 'Lucky Pet Collar',
    wordZh: '快樂寵物小鈴項圈',
    sentenceEn: 'Is that a small cat or a big dog?',
    price: 20,
    keywords: ['pet', 'dog', 'cat', 'small', 'big', 'book 2', '寵物', '公園']
  }),
  defineQuest({
    id: 'quest_bookstore_storybook',
    book: 2,
    unit: 'U2',
    shopId: 'bookstore',
    targetItemId: 'storybook_item',
    icon: '📖',
    wordEn: 'English Storybook',
    wordZh: '雙語動物繪本',
    sentenceEn: 'Can you read and draw? Let us read a book!',
    price: 30,
    keywords: ['read', 'draw', 'storybook', 'book 2', '繪本', '書局']
  }),

  // ── Book 3 (includes original 6 supermarket quests with exact IDs) ──
  defineQuest({
    id: 'quest_supermarket_apple',
    book: 3,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'apple_item',
    icon: '🍎',
    wordEn: 'Red Apple',
    wordZh: '香甜紅蘋果',
    title: '去黑熊超市買 1 顆「香甜紅蘋果 (Red Apple)」回教室！',
    sentenceEn: 'I want a red apple, please.',
    price: 10,
    keywords: ['apple', 'fruit', 'hungry', 'book 3', '蘋果', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_banana',
    book: 3,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'banana_item',
    icon: '🍌',
    wordEn: 'Banana',
    wordZh: '熟甜香蕉',
    title: '去黑熊超市買 1 根「熟甜香蕉 (Banana)」回教室！',
    sentenceEn: 'May I have a yellow banana, please?',
    price: 10,
    keywords: ['banana', 'fruit', 'yellow', 'book 3', '香蕉', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_milk',
    book: 3,
    unit: 'U4',
    shopId: 'supermarket',
    targetItemId: 'milk_item',
    icon: '🥛',
    wordEn: 'Cold Milk',
    wordZh: '純淨冰牛奶',
    title: '去黑熊超市買 1 瓶「純淨冰牛奶 (Cold Milk)」回教室！',
    sentenceEn: 'I would like some cold milk, please.',
    price: 20,
    keywords: ['milk', 'drink', 'thirsty', 'book 3', '牛奶', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_juice',
    book: 3,
    unit: 'U4',
    shopId: 'supermarket',
    targetItemId: 'juice_item',
    icon: '🧃',
    wordEn: 'Orange Juice',
    wordZh: '鮮榨柳橙汁',
    title: '去黑熊超市買 1 杯「鮮榨柳橙汁 (Orange Juice)」回教室！',
    sentenceEn: 'One orange juice, please. Thank you!',
    price: 25,
    keywords: ['juice', 'orange', 'thirsty', 'book 3', '柳橙汁', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_sandwich',
    book: 3,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'sandwich_item',
    icon: '🥪',
    wordEn: 'Sandwich',
    wordZh: '美味火腿三明治',
    title: '去黑熊超市買 1 份「總匯三明治 (Sandwich)」回教室！',
    sentenceEn: 'I want a sandwich for lunch, please.',
    price: 30,
    keywords: ['sandwich', 'lunch', 'hungry', 'book 3', '三明治', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_pizza',
    book: 3,
    unit: 'U4',
    shopId: 'supermarket',
    targetItemId: 'pizza_item',
    icon: '🍕',
    wordEn: 'Pizza Slice',
    wordZh: '香濃起司披薩',
    title: '去黑熊超市買 1 片「起司披薩 (Pizza Slice)」回教室！',
    sentenceEn: 'Let us share a cheese pizza slice!',
    price: 45,
    keywords: ['pizza', 'food', 'hungry', 'book 3', '披薩', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_ice_cream',
    book: 3,
    unit: 'U4',
    shopId: 'supermarket',
    targetItemId: 'ice_cream_item',
    icon: '🍦',
    wordEn: 'Mango Ice Cream',
    wordZh: '香甜芒果冰淇淋',
    sentenceEn: 'It is hot today. I want some ice cream!',
    price: 25,
    keywords: ['ice cream', 'hot', 'dessert', 'book 3', '冰淇淋', '超市']
  }),
  defineQuest({
    id: 'quest_park_umbrella',
    book: 3,
    unit: 'U1',
    shopId: 'park',
    targetItemId: 'umbrella_item',
    icon: '☂️',
    wordEn: 'Frog Rain Umbrella',
    wordZh: '小青蛙晴雨摺疊傘',
    sentenceEn: 'It is rainy and windy. Take an umbrella!',
    price: 30,
    keywords: ['umbrella', 'rainy', 'weather', 'book 3', '雨傘', '公園']
  }),

  // ── Book 4 ──
  defineQuest({
    id: 'quest_bookstore_workbook',
    book: 4,
    unit: 'U2',
    shopId: 'bookstore',
    targetItemId: 'workbook_item',
    icon: '📓',
    wordEn: 'Workbook',
    wordZh: '英語冒險作業本',
    sentenceEn: 'I am writing in my workbook at the desk.',
    price: 25,
    keywords: ['workbook', 'writing', 'desk', 'book 4', '作業本', '書局']
  }),
  defineQuest({
    id: 'quest_bookstore_backpack',
    book: 4,
    unit: 'U4',
    shopId: 'bookstore',
    targetItemId: 'backpack_item',
    icon: '🎒',
    wordEn: 'Adventure Backpack',
    wordZh: '山林探險背包',
    sentenceEn: 'Where is my backpack? It is by the chair!',
    price: 80,
    keywords: ['backpack', 'bag', 'chair', 'by', 'book 4', '背包', '書局']
  }),
  defineQuest({
    id: 'quest_clinic_water_bottle',
    book: 4,
    unit: 'U2',
    shopId: 'clinic',
    targetItemId: 'water_bottle_item',
    icon: '🍶',
    wordEn: 'Healthy Water Bottle',
    wordZh: '活力健康大水壺',
    sentenceEn: 'I am drinking water from my bottle!',
    price: 40,
    keywords: ['water', 'drinking', 'bottle', 'book 4', '水壺', '診所']
  }),

  // ── Book 5 ──
  defineQuest({
    id: 'quest_bookstore_math_book',
    book: 5,
    unit: 'U2',
    shopId: 'bookstore',
    targetItemId: 'math_book',
    icon: '📐',
    wordEn: 'Math Textbook',
    wordZh: '趣味數學課本',
    sentenceEn: 'Do you have math class on Monday?',
    price: 35,
    keywords: ['math', 'monday', 'subject', 'book 5', '數學', '書局']
  }),
  defineQuest({
    id: 'quest_bookstore_science_kit',
    book: 5,
    unit: 'U2',
    shopId: 'bookstore',
    targetItemId: 'science_kit',
    icon: '🔬',
    wordEn: 'Science Explorer Kit',
    wordZh: '自然科學探索盒',
    sentenceEn: 'She has science class on Thursday!',
    price: 45,
    keywords: ['science', 'thursday', 'subject', 'book 5', '自然', '書局']
  }),
  defineQuest({
    id: 'quest_cinema_poster',
    book: 5,
    unit: 'U4',
    shopId: 'cinema',
    targetItemId: 'festival_poster',
    icon: '🖼️',
    wordEn: 'Animal Hero Poster',
    wordZh: '動物英雄電影海報',
    sentenceEn: 'How many lions and tigers can you see?',
    price: 35,
    keywords: ['lion', 'tiger', 'elephant', 'animals', 'book 5', '海報', '影城']
  }),

  // ── Book 6 ──
  defineQuest({
    id: 'quest_clinic_lozenge',
    book: 6,
    unit: 'U2',
    shopId: 'clinic',
    targetItemId: 'throat_lozenge',
    icon: '🍬',
    wordEn: 'Mint Throat Lozenges',
    wordZh: '清涼薄荷潤喉糖',
    sentenceEn: 'I have a sore throat. May I have a lozenge?',
    price: 15,
    keywords: ['sore throat', 'sick', 'clinic', 'book 6', '喉嚨痛', '潤喉糖', '診所']
  }),
  defineQuest({
    id: 'quest_clinic_patch',
    book: 6,
    unit: 'U2',
    shopId: 'clinic',
    targetItemId: 'cooling_patch',
    icon: '❄️',
    wordEn: 'Cooling Patch',
    wordZh: '退熱冰冰貼',
    sentenceEn: 'He has a fever. Here is a cooling patch.',
    price: 20,
    keywords: ['fever', 'headache', 'clinic', 'book 6', '發燒', '退熱貼', '診所']
  }),
  defineQuest({
    id: 'quest_clinic_bandaid',
    book: 6,
    unit: 'U1',
    shopId: 'clinic',
    targetItemId: 'bandaid_item',
    icon: '🩹',
    wordEn: 'Animal Band-Aid',
    wordZh: '小動物護傷 OK 繃',
    sentenceEn: 'My hand hurts! Can you give me a band-aid?',
    price: 15,
    keywords: ['hand', 'foot', 'hurts', 'body', 'book 6', 'OK繃', '診所']
  }),
  defineQuest({
    id: 'quest_clinic_thermometer',
    book: 6,
    unit: 'U2',
    shopId: 'clinic',
    targetItemId: 'thermometer_item',
    icon: '🌡️',
    wordEn: 'Digital Thermometer',
    wordZh: '數位健康體溫計',
    sentenceEn: 'Do you have a fever? Let us check!',
    price: 35,
    keywords: ['fever', 'cold', 'thermometer', 'book 6', '體溫計', '診所']
  }),
  defineQuest({
    id: 'quest_clinic_toothbrush',
    book: 6,
    unit: 'U2',
    shopId: 'clinic',
    targetItemId: 'toothbrush_set',
    icon: '🪥',
    wordEn: 'Clean Toothbrush Set',
    wordZh: '潔牙保健旅行組',
    sentenceEn: 'Brush your teeth to prevent a toothache!',
    price: 25,
    keywords: ['toothache', 'teeth', 'clinic', 'book 6', '牙痛', '牙刷', '診所']
  }),
  defineQuest({
    id: 'quest_supermarket_bread',
    book: 6,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'bread_item',
    icon: '🍞',
    wordEn: 'Bakery Bread',
    wordZh: '香軟全麥麵包',
    sentenceEn: 'Would you like some bread for breakfast?',
    price: 20,
    keywords: ['bread', 'breakfast', 'meal', 'book 6', '麵包', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_salad',
    book: 6,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'salad_item',
    icon: '🥗',
    wordEn: 'Garden Salad',
    wordZh: '鮮脆蔬果沙拉',
    sentenceEn: "I'd like some fresh salad for lunch.",
    price: 25,
    keywords: ['salad', 'lunch', 'meal', 'book 6', '沙拉', '超市']
  }),
  defineQuest({
    id: 'quest_supermarket_noodles',
    book: 6,
    unit: 'U3',
    shopId: 'supermarket',
    targetItemId: 'noodles_item',
    icon: '🍜',
    wordEn: 'Warm Noodles',
    wordZh: '暖心原味湯麵',
    sentenceEn: "I'd like some warm noodles for dinner!",
    price: 35,
    keywords: ['noodles', 'dinner', 'meal', 'book 6', '湯麵', '超市']
  }),
  defineQuest({
    id: 'quest_cinema_3d_glasses',
    book: 6,
    unit: 'U4',
    shopId: 'cinema',
    targetItemId: 'cinema_3d_glasses',
    icon: '🕶️',
    wordEn: '3D Adventure Glasses',
    wordZh: '3D 冒險立體眼鏡',
    sentenceEn: "Whose glasses are these? They're my 3D glasses!",
    price: 30,
    keywords: ['glasses', 'whose', '3d', 'book 6', '眼鏡', '影城']
  }),

  // ── Book 7 ──
  defineQuest({
    id: 'quest_station_bus_ticket',
    book: 7,
    unit: 'U2',
    shopId: 'station',
    targetItemId: 'bus_ticket',
    icon: '🎫',
    wordEn: 'Bus Ticket',
    wordZh: '霧臺客運單程票',
    sentenceEn: 'How do you go to school? I go by bus!',
    price: 20,
    keywords: ['bus', 'by bus', 'transit', 'book 7', '公車', '客運站']
  }),
  defineQuest({
    id: 'quest_station_train_ticket',
    book: 7,
    unit: 'U2',
    shopId: 'station',
    targetItemId: 'train_ticket',
    icon: '🚆',
    wordEn: 'Express Train Ticket',
    wordZh: '屏東快線火車聯票',
    sentenceEn: 'We go to Kaohsiung by express train!',
    price: 50,
    keywords: ['train', 'by train', 'transit', 'book 7', '火車', '客運站']
  }),
  defineQuest({
    id: 'quest_station_metro_card',
    book: 7,
    unit: 'U2',
    shopId: 'station',
    targetItemId: 'metro_card',
    icon: '🚇',
    wordEn: 'Metro Easy Card',
    wordZh: '都會捷運悠遊卡',
    sentenceEn: 'Does she go there by metro? Yes, she does!',
    price: 40,
    keywords: ['metro', 'by metro', 'transit', 'book 7', '捷運', '客運站']
  }),
  defineQuest({
    id: 'quest_station_japan_postcard',
    book: 7,
    unit: 'U1',
    shopId: 'station',
    targetItemId: 'japan_postcard',
    icon: '🗻',
    wordEn: 'Japan Postcard',
    wordZh: '日本富士山明信片',
    sentenceEn: 'Where are you from? He is from Japan!',
    price: 25,
    keywords: ['japan', 'country', 'postcard', 'book 7', '日本', '客運站']
  }),
  defineQuest({
    id: 'quest_station_uk_postcard',
    book: 7,
    unit: 'U1',
    shopId: 'station',
    targetItemId: 'uk_postcard',
    icon: '🎡',
    wordEn: 'UK Big Ben Postcard',
    wordZh: '英國大笨鐘明信片',
    sentenceEn: 'She is from the UK. Look at Big Ben!',
    price: 25,
    keywords: ['uk', 'country', 'postcard', 'book 7', '英國', '客運站']
  }),
  defineQuest({
    id: 'quest_park_basketball',
    book: 7,
    unit: 'U3',
    shopId: 'park',
    targetItemId: 'basketball_item',
    icon: '🏀',
    wordEn: 'Wutai Basketball',
    wordZh: '部落熱血籃球',
    sentenceEn: 'What do you do on weekends? I play basketball!',
    price: 45,
    keywords: ['basketball', 'weekend', 'sports', 'book 7', '籃球', '公園']
  }),
  defineQuest({
    id: 'quest_cinema_soda',
    book: 7,
    unit: 'U0',
    shopId: 'cinema',
    targetItemId: 'soda_cup',
    icon: '🥤',
    wordEn: 'Cold Soda',
    wordZh: '冰涼氣泡汽水',
    sentenceEn: 'Whose cold soda is that on the table?',
    price: 20,
    keywords: ['soda', 'drink', 'whose', 'book 7', '汽水', '影城']
  }),

  // ── Book 8 ──
  defineQuest({
    id: 'quest_cinema_movie_ticket',
    book: 8,
    unit: 'U1',
    shopId: 'cinema',
    targetItemId: 'movie_ticket',
    icon: '🎟️',
    wordEn: 'Movie Ticket',
    wordZh: '冒險電影全票',
    sentenceEn: 'Where were you yesterday? At the movie theater!',
    price: 50,
    keywords: ['movie theater', 'yesterday', 'past', 'book 8', '電影票', '影城']
  }),
  defineQuest({
    id: 'quest_cinema_popcorn',
    book: 8,
    unit: 'U2',
    shopId: 'cinema',
    targetItemId: 'popcorn_item',
    icon: '🍿',
    wordEn: 'Butter Popcorn',
    wordZh: '奶油香甜爆米花',
    sentenceEn: 'We watched a 3D movie and ate popcorn last night!',
    price: 30,
    keywords: ['popcorn', 'last night', 'watched', 'book 8', '爆米花', '影城']
  }),
  defineQuest({
    id: 'quest_plaza_hat',
    book: 8,
    unit: 'U3',
    shopId: 'plaza',
    targetItemId: 'warrior_hat',
    icon: '🧢',
    wordEn: 'Hunter Cap',
    wordZh: '部落獵人帥氣帽',
    sentenceEn: "How much is this hunter cap? It's sixty dollars!",
    price: 60,
    keywords: ['cap', 'hat', 'how much', 'clothes', 'book 8', '帽子', '集會所']
  }),
  defineQuest({
    id: 'quest_plaza_tshirt',
    book: 8,
    unit: 'U3',
    shopId: 'plaza',
    targetItemId: 'totem_tshirt',
    icon: '👕',
    wordEn: 'Totem T-shirt',
    wordZh: '百步蛇圖騰 T 恤',
    sentenceEn: 'How much is the totem T-shirt? Eighty dollars!',
    price: 80,
    keywords: ['t-shirt', 'how much', 'clothes', 'book 8', 'T恤', '集會所']
  }),
  defineQuest({
    id: 'quest_plaza_jacket',
    book: 8,
    unit: 'U3',
    shopId: 'plaza',
    targetItemId: 'tribal_jacket',
    icon: '🧥',
    wordEn: 'Totem Jacket',
    wordZh: '大武山圖騰防風夾克',
    sentenceEn: 'How much is that jacket? It is eighty-five dollars!',
    price: 85,
    keywords: ['jacket', 'how much', 'fall', 'clothes', 'book 8', '夾克', '集會所']
  }),
  defineQuest({
    id: 'quest_plaza_coat',
    book: 8,
    unit: 'U4',
    shopId: 'plaza',
    targetItemId: 'mountain_coat',
    icon: '🧣',
    wordEn: 'Warm Winter Coat',
    wordZh: '霧臺保暖毛呢外套',
    sentenceEn: "It's cold and snowy in winter. Wear a warm coat!",
    price: 90,
    keywords: ['coat', 'winter', 'snowy', 'season', 'book 8', '外套', '集會所']
  }),
  defineQuest({
    id: 'quest_park_season_pin',
    book: 8,
    unit: 'U4',
    shopId: 'park',
    targetItemId: 'season_pin',
    icon: '🍁',
    wordEn: 'Four Seasons Emblem',
    wordZh: '大武山四季紀念徽章',
    sentenceEn: "What's your favorite season? Spring, summer, fall, or winter!",
    price: 30,
    keywords: ['season', 'spring', 'summer', 'fall', 'winter', 'book 8', '四季', '公園']
  })
];

export function searchClassQuests({ query = '', book = 'all', shopId = 'all' } = {}) {
  const qNorm = String(query || '').trim().toLowerCase();
  const bookNum = book === 'all' ? null : Number(book);

  return CLASS_QUEST_TEMPLATES.filter((item) => {
    if (bookNum && item.book !== bookNum) return false;
    if (shopId !== 'all' && item.shopId !== shopId) return false;
    if (!qNorm) return true;

    const haystack = [
      item.wordEn,
      item.wordZh,
      item.title,
      item.titleEn,
      item.sentenceEn,
      item.shopNameZh,
      item.shopNameEn,
      `book ${item.book}`,
      `b${item.book}`,
      `第${item.book}冊`,
      item.unit,
      ...(item.keywords || [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(qNorm);
  });
}

export function groupClassQuests(quests = CLASS_QUEST_TEMPLATES, mode = 'building') {
  const groups = new Map();

  if (mode === 'book') {
    QUEST_BOOK_META.forEach((bm) => {
      const items = quests.filter((q) => q.book === bm.book);
      if (items.length > 0) {
        groups.set(`book_${bm.book}`, {
          key: `book_${bm.book}`,
          icon: '📘',
          titleZh: bm.labelZh,
          titleEn: bm.labelEn,
          items
        });
      }
    });
  } else {
    QUEST_BUILDING_META.forEach((bm) => {
      const items = quests.filter((q) => q.shopId === bm.id);
      if (items.length > 0) {
        groups.set(bm.id, {
          key: bm.id,
          icon: bm.icon,
          titleZh: bm.nameZh,
          titleEn: bm.nameEn,
          items
        });
      }
    });
  }

  return Array.from(groups.values());
}
