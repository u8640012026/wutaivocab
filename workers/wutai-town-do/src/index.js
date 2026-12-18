import { DurableObject } from 'cloudflare:workers';

/**
 * Wutai Town 30/50-Player Multiplayer Worker + SQLite-backed Durable Object.
 * Fixes applied from GPT review:
 * - Short-lived 30s queue reservation (reserved_until) consumed atomically at WebSocket upgrade
 * - Unified lastActiveAt attachment serialization + exact next-event Alarm + lectureMode idle pause
 * - Authoritative server quest catalog (templateId) matching wutaiWorld.js supermarket radius (3.6)
 * - Token exp enforced on every connected admin op & strict prod secret requirement
 */

const MAX_STUDENTS = 30;
const MAX_GUEST_STUDENTS = 10;
const MAX_TOTAL_USERS = 50;
const MAX_FURNITURE = 120;
const AUTH_MAX_FAILS = 5;
const AUTH_LOCKOUT_MS = 15 * 60 * 1000;
const KICK_COOLDOWN_MS = 15 * 60 * 1000;
const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
const GUEST_SESSION_MS = 5 * 60 * 1000;
const IDLE_ALARM_INTERVAL_MS = 5 * 60 * 1000;
const QUEUE_TTL_MS = 45 * 1000;
const QUEUE_RESERVE_MS = 30 * 1000;
const QUEST_DURATION_MS = 5 * 60 * 1000;
const TAG_COUNTDOWN_MS = 3000;
const TAG_GHOST_FREEZE_MS = 3000;
const TAG_GHOST_QUIZ_MAX_MS = 10000;
const TAG_JOIN_PROTECT_MS = 3000;
const TAG_OLD_GHOST_PROTECT_MS = 2000;
const TAG_RECONNECT_GRACE_MS = 15000;
const TAG_CATCH_RADIUS = 2.25;
const TAG_MAX_GHOST_QUITS = 3;
const TAG_ALLOWED_DISGUISES = new Set(['tree', 'lamp', 'dog']);
const TAG_ALLOWED_SCENES = new Set(['wutai', 'wutai_school_indoor', 'wutai_home_indoor', 'wutai_cinema_indoor', 'wutai_station_indoor', 'wutai_park_indoor']);
const TAG_NPC_FUNNY_NAMES = [
  'NPC拜託不要抓我',
  "NPC you can't see me!",
  'NPC來抓我啊',
  'NPC你太弱了吧',
  'NPC我不想玩鬼抓人',
  'NPC抓不到我喔',
  'NPC跑得比你快',
  'NPC我是隱形人',
  'NPC不要追我啦',
  'NPC等我喘口氣',
  'NPC Catch me!',
  'NPC Run away!',
  'NPC這裡沒有人',
  'NPC路過打醬油',
  'NPC先溜為敬',
  'NPC我是路燈啦',
  'NPC快去抓別人',
  'NPC別看我這邊'
];
const VALID_INDOOR_SCENES = new Set([
  'wutai_school_indoor',
  'wutai_home_indoor',
  'wutai_bookstore_indoor',
  'wutai_supermarket_indoor',
  'wutai_cinema_indoor',
  'wutai_clinic_indoor',
  'wutai_station_indoor',
  'wutai_park_indoor',
  'wutai_plaza_indoor'
]);
const VALID_TOWN_SEASONS = new Set(['auto', 'spring', 'summer', 'autumn', 'winter']);
const QUICK_CHAT_WHITELIST = new Set([
  'town_hello', 'town_follow', 'town_wait', 'town_where',
  'town_classroom', 'town_play_tag', 'town_good_job', 'town_thanks',
  'tag_run', 'tag_help', 'tag_catch', 'tag_hiding',
  'tag_watch_out', 'tag_behind', 'tag_oh_no', 'tag_nice'
]);
const ALLOWED_FURNITURE = new Set(['plant', 'lantern', 'trophy', 'easel', 'bench', 'apple_crate']);
const finiteCoord = (val, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};
const DEFAULT_SUPABASE_URL = 'https://fqkdkmcqjswufzbvkram.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_M9phUn6LH1yeVA9NbIXesg_tVABCW5z';

// Mirrors src/games/world3d/worlds/wutaiSchoolIndoor.js Principal NPC patrol waypoints
const CLASSROOM_NPC_WAYPOINTS = [
  [1.8, -6.1],
  [0.0, -5.0],
  [0.0, 4.4],
  [-5.6, 6.6],
  [5.6, 6.6],
  [0.0, -4.8],
  [6.8, -6.2]
];

async function verifySupabaseTeacherRpcToken(env, rpcToken) {
  if (!rpcToken || typeof rpcToken !== 'string') return { valid: false };
  const sbUrl = env?.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const sbKey = env?.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  try {
    const resp = await fetch(`${sbUrl}/rest/v1/rpc/wutai_teacher_check_session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`
      },
      body: JSON.stringify({ p_token: rpcToken })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.valid && ['basic', 'advanced', 'superuser'].includes(data.tier)) {
      return { valid: true, accountId: data.accountId || '', tier: data.tier };
    }
  } catch {}
  return { valid: false };
}

// Mirrors src/games/world3d/worlds/wutaiWorld.js & classQuestsCatalog.js
const SHOP_ZONES = {
  "supermarket": {
    "coords": [11.6, -17.8],
    "radius": 3.6,
    "indoorSceneId": "wutai_supermarket_indoor"
  },
  "bookstore": {
    "coords": [-10.8, -18.8],
    "radius": 3.5,
    "indoorSceneId": "wutai_bookstore_indoor"
  },
  "clinic": {
    "coords": [11.5, 10.2],
    "radius": 3.5,
    "indoorSceneId": "wutai_clinic_indoor"
  },
  "station": {
    "coords": [-20.4, 2],
    "radius": 3.6,
    "indoorSceneId": "wutai_station_indoor"
  },
  "plaza": {
    "coords": [-19.4, -12],
    "radius": 3.6,
    "indoorSceneId": "wutai_plaza_indoor"
  },
  "cinema": {
    "coords": [20.2, 14.5],
    "radius": 3.8,
    "indoorSceneId": "wutai_cinema_indoor"
  },
  "park": {
    "coords": [19.2, -4],
    "radius": 3.8,
    "indoorSceneId": "wutai_park_indoor"
  }
};

const QUEST_CATALOG = {
  "quest_bookstore_pencil": {
    "templateId": "quest_bookstore_pencil",
    "targetItemId": "pencil_item",
    "targetShopId": "bookstore",
    "price": 10,
    "title": "去雲豹書局買 1 個「木質鉛筆 (Pencil)」回教室！",
    "sentenceEn": "What's this? It's a wooden pencil!"
  },
  "quest_bookstore_eraser": {
    "templateId": "quest_bookstore_eraser",
    "targetItemId": "eraser_item",
    "targetShopId": "bookstore",
    "price": 10,
    "title": "去雲豹書局買 1 個「彩色橡皮擦 (Eraser)」回教室！",
    "sentenceEn": "Look! It's an eraser on the desk."
  },
  "quest_bookstore_ruler": {
    "templateId": "quest_bookstore_ruler",
    "targetItemId": "ruler_item",
    "targetShopId": "bookstore",
    "price": 15,
    "title": "去雲豹書局買 1 個「透明直尺 (Ruler)」回教室！",
    "sentenceEn": "Is it a clear ruler? Yes, it is!"
  },
  "quest_bookstore_marker": {
    "templateId": "quest_bookstore_marker",
    "targetItemId": "marker_item",
    "targetShopId": "bookstore",
    "price": 20,
    "title": "去雲豹書局買 1 個「彩繪麥克筆 (Marker)」回教室！",
    "sentenceEn": "What color is the marker? It's red and yellow!"
  },
  "quest_park_kite": {
    "templateId": "quest_park_kite",
    "targetItemId": "kite_item",
    "targetShopId": "park",
    "price": 25,
    "title": "去飛鼠公園買 1 個「彩虹高飛風箏 (Rainbow Sky Kite)」回教室！",
    "sentenceEn": "Look at the colorful kite in the sky!"
  },
  "quest_park_pet_collar": {
    "templateId": "quest_park_pet_collar",
    "targetItemId": "pet_collar",
    "targetShopId": "park",
    "price": 20,
    "title": "去飛鼠公園買 1 個「快樂寵物小鈴項圈 (Lucky Pet Collar)」回教室！",
    "sentenceEn": "Is that a small cat or a big dog?"
  },
  "quest_bookstore_storybook": {
    "templateId": "quest_bookstore_storybook",
    "targetItemId": "storybook_item",
    "targetShopId": "bookstore",
    "price": 30,
    "title": "去雲豹書局買 1 個「雙語動物繪本 (English Storybook)」回教室！",
    "sentenceEn": "Can you read and draw? Let us read a book!"
  },
  "quest_supermarket_apple": {
    "templateId": "quest_supermarket_apple",
    "targetItemId": "apple_item",
    "targetShopId": "supermarket",
    "price": 10,
    "title": "去黑熊超市買 1 顆「香甜紅蘋果 (Red Apple)」回教室！",
    "sentenceEn": "I want a red apple, please."
  },
  "quest_supermarket_banana": {
    "templateId": "quest_supermarket_banana",
    "targetItemId": "banana_item",
    "targetShopId": "supermarket",
    "price": 10,
    "title": "去黑熊超市買 1 根「熟甜香蕉 (Banana)」回教室！",
    "sentenceEn": "May I have a yellow banana, please?"
  },
  "quest_supermarket_milk": {
    "templateId": "quest_supermarket_milk",
    "targetItemId": "milk_item",
    "targetShopId": "supermarket",
    "price": 20,
    "title": "去黑熊超市買 1 瓶「純淨冰牛奶 (Cold Milk)」回教室！",
    "sentenceEn": "I would like some cold milk, please."
  },
  "quest_supermarket_juice": {
    "templateId": "quest_supermarket_juice",
    "targetItemId": "juice_item",
    "targetShopId": "supermarket",
    "price": 25,
    "title": "去黑熊超市買 1 杯「鮮榨柳橙汁 (Orange Juice)」回教室！",
    "sentenceEn": "One orange juice, please. Thank you!"
  },
  "quest_supermarket_sandwich": {
    "templateId": "quest_supermarket_sandwich",
    "targetItemId": "sandwich_item",
    "targetShopId": "supermarket",
    "price": 30,
    "title": "去黑熊超市買 1 份「總匯三明治 (Sandwich)」回教室！",
    "sentenceEn": "I want a sandwich for lunch, please."
  },
  "quest_supermarket_pizza": {
    "templateId": "quest_supermarket_pizza",
    "targetItemId": "pizza_item",
    "targetShopId": "supermarket",
    "price": 45,
    "title": "去黑熊超市買 1 片「起司披薩 (Pizza Slice)」回教室！",
    "sentenceEn": "Let us share a cheese pizza slice!"
  },
  "quest_supermarket_ice_cream": {
    "templateId": "quest_supermarket_ice_cream",
    "targetItemId": "ice_cream_item",
    "targetShopId": "supermarket",
    "price": 25,
    "title": "去黑熊超市買 1 個「香甜芒果冰淇淋 (Mango Ice Cream)」回教室！",
    "sentenceEn": "It is hot today. I want some ice cream!"
  },
  "quest_park_umbrella": {
    "templateId": "quest_park_umbrella",
    "targetItemId": "umbrella_item",
    "targetShopId": "park",
    "price": 30,
    "title": "去飛鼠公園買 1 個「小青蛙晴雨摺疊傘 (Frog Rain Umbrella)」回教室！",
    "sentenceEn": "It is rainy and windy. Take an umbrella!"
  },
  "quest_bookstore_workbook": {
    "templateId": "quest_bookstore_workbook",
    "targetItemId": "workbook_item",
    "targetShopId": "bookstore",
    "price": 25,
    "title": "去雲豹書局買 1 個「英語冒險作業本 (Workbook)」回教室！",
    "sentenceEn": "I am writing in my workbook at the desk."
  },
  "quest_bookstore_backpack": {
    "templateId": "quest_bookstore_backpack",
    "targetItemId": "backpack_item",
    "targetShopId": "bookstore",
    "price": 80,
    "title": "去雲豹書局買 1 個「山林探險背包 (Adventure Backpack)」回教室！",
    "sentenceEn": "Where is my backpack? It is by the chair!"
  },
  "quest_clinic_water_bottle": {
    "templateId": "quest_clinic_water_bottle",
    "targetItemId": "water_bottle_item",
    "targetShopId": "clinic",
    "price": 40,
    "title": "去貓頭鷹診所買 1 個「活力健康大水壺 (Healthy Water Bottle)」回教室！",
    "sentenceEn": "I am drinking water from my bottle!"
  },
  "quest_bookstore_math_book": {
    "templateId": "quest_bookstore_math_book",
    "targetItemId": "math_book",
    "targetShopId": "bookstore",
    "price": 35,
    "title": "去雲豹書局買 1 個「趣味數學課本 (Math Textbook)」回教室！",
    "sentenceEn": "Do you have math class on Monday?"
  },
  "quest_bookstore_science_kit": {
    "templateId": "quest_bookstore_science_kit",
    "targetItemId": "science_kit",
    "targetShopId": "bookstore",
    "price": 45,
    "title": "去雲豹書局買 1 個「自然科學探索盒 (Science Explorer Kit)」回教室！",
    "sentenceEn": "She has science class on Thursday!"
  },
  "quest_cinema_poster": {
    "templateId": "quest_cinema_poster",
    "targetItemId": "festival_poster",
    "targetShopId": "cinema",
    "price": 35,
    "title": "去黑熊巨幕影城買 1 個「動物英雄電影海報 (Animal Hero Poster)」回教室！",
    "sentenceEn": "How many lions and tigers can you see?"
  },
  "quest_clinic_lozenge": {
    "templateId": "quest_clinic_lozenge",
    "targetItemId": "throat_lozenge",
    "targetShopId": "clinic",
    "price": 15,
    "title": "去貓頭鷹診所買 1 個「清涼薄荷潤喉糖 (Mint Throat Lozenges)」回教室！",
    "sentenceEn": "I have a sore throat. May I have a lozenge?"
  },
  "quest_clinic_patch": {
    "templateId": "quest_clinic_patch",
    "targetItemId": "cooling_patch",
    "targetShopId": "clinic",
    "price": 20,
    "title": "去貓頭鷹診所買 1 個「退熱冰冰貼 (Cooling Patch)」回教室！",
    "sentenceEn": "He has a fever. Here is a cooling patch."
  },
  "quest_clinic_bandaid": {
    "templateId": "quest_clinic_bandaid",
    "targetItemId": "bandaid_item",
    "targetShopId": "clinic",
    "price": 15,
    "title": "去貓頭鷹診所買 1 個「小動物護傷 OK 繃 (Animal Band-Aid)」回教室！",
    "sentenceEn": "My hand hurts! Can you give me a band-aid?"
  },
  "quest_clinic_thermometer": {
    "templateId": "quest_clinic_thermometer",
    "targetItemId": "thermometer_item",
    "targetShopId": "clinic",
    "price": 35,
    "title": "去貓頭鷹診所買 1 個「數位健康體溫計 (Digital Thermometer)」回教室！",
    "sentenceEn": "Do you have a fever? Let us check!"
  },
  "quest_clinic_toothbrush": {
    "templateId": "quest_clinic_toothbrush",
    "targetItemId": "toothbrush_set",
    "targetShopId": "clinic",
    "price": 25,
    "title": "去貓頭鷹診所買 1 個「潔牙保健旅行組 (Clean Toothbrush Set)」回教室！",
    "sentenceEn": "Brush your teeth to prevent a toothache!"
  },
  "quest_supermarket_bread": {
    "templateId": "quest_supermarket_bread",
    "targetItemId": "bread_item",
    "targetShopId": "supermarket",
    "price": 20,
    "title": "去黑熊超市買 1 個「香軟全麥麵包 (Bakery Bread)」回教室！",
    "sentenceEn": "Would you like some bread for breakfast?"
  },
  "quest_supermarket_salad": {
    "templateId": "quest_supermarket_salad",
    "targetItemId": "salad_item",
    "targetShopId": "supermarket",
    "price": 25,
    "title": "去黑熊超市買 1 個「鮮脆蔬果沙拉 (Garden Salad)」回教室！",
    "sentenceEn": "I'd like some fresh salad for lunch."
  },
  "quest_supermarket_noodles": {
    "templateId": "quest_supermarket_noodles",
    "targetItemId": "noodles_item",
    "targetShopId": "supermarket",
    "price": 35,
    "title": "去黑熊超市買 1 個「暖心原味湯麵 (Warm Noodles)」回教室！",
    "sentenceEn": "I'd like some warm noodles for dinner!"
  },
  "quest_cinema_3d_glasses": {
    "templateId": "quest_cinema_3d_glasses",
    "targetItemId": "cinema_3d_glasses",
    "targetShopId": "cinema",
    "price": 30,
    "title": "去黑熊巨幕影城買 1 個「3D 冒險立體眼鏡 (3D Adventure Glasses)」回教室！",
    "sentenceEn": "Whose glasses are these? They're my 3D glasses!"
  },
  "quest_station_bus_ticket": {
    "templateId": "quest_station_bus_ticket",
    "targetItemId": "bus_ticket",
    "targetShopId": "station",
    "price": 20,
    "title": "去霧臺客運站買 1 個「霧臺客運單程票 (Bus Ticket)」回教室！",
    "sentenceEn": "How do you go to school? I go by bus!"
  },
  "quest_station_train_ticket": {
    "templateId": "quest_station_train_ticket",
    "targetItemId": "train_ticket",
    "targetShopId": "station",
    "price": 50,
    "title": "去霧臺客運站買 1 個「屏東快線火車聯票 (Express Train Ticket)」回教室！",
    "sentenceEn": "We go to Kaohsiung by express train!"
  },
  "quest_station_metro_card": {
    "templateId": "quest_station_metro_card",
    "targetItemId": "metro_card",
    "targetShopId": "station",
    "price": 40,
    "title": "去霧臺客運站買 1 個「都會捷運悠遊卡 (Metro Easy Card)」回教室！",
    "sentenceEn": "Does she go there by metro? Yes, she does!"
  },
  "quest_station_japan_postcard": {
    "templateId": "quest_station_japan_postcard",
    "targetItemId": "japan_postcard",
    "targetShopId": "station",
    "price": 25,
    "title": "去霧臺客運站買 1 個「日本富士山明信片 (Japan Postcard)」回教室！",
    "sentenceEn": "Where are you from? He is from Japan!"
  },
  "quest_station_uk_postcard": {
    "templateId": "quest_station_uk_postcard",
    "targetItemId": "uk_postcard",
    "targetShopId": "station",
    "price": 25,
    "title": "去霧臺客運站買 1 個「英國大笨鐘明信片 (UK Big Ben Postcard)」回教室！",
    "sentenceEn": "She is from the UK. Look at Big Ben!"
  },
  "quest_park_basketball": {
    "templateId": "quest_park_basketball",
    "targetItemId": "basketball_item",
    "targetShopId": "park",
    "price": 45,
    "title": "去飛鼠公園買 1 個「部落熱血籃球 (Wutai Basketball)」回教室！",
    "sentenceEn": "What do you do on weekends? I play basketball!"
  },
  "quest_cinema_soda": {
    "templateId": "quest_cinema_soda",
    "targetItemId": "soda_cup",
    "targetShopId": "cinema",
    "price": 20,
    "title": "去黑熊巨幕影城買 1 個「冰涼氣泡汽水 (Cold Soda)」回教室！",
    "sentenceEn": "Whose cold soda is that on the table?"
  },
  "quest_cinema_movie_ticket": {
    "templateId": "quest_cinema_movie_ticket",
    "targetItemId": "movie_ticket",
    "targetShopId": "cinema",
    "price": 50,
    "title": "去黑熊巨幕影城買 1 個「冒險電影全票 (Movie Ticket)」回教室！",
    "sentenceEn": "Where were you yesterday? At the movie theater!"
  },
  "quest_cinema_popcorn": {
    "templateId": "quest_cinema_popcorn",
    "targetItemId": "popcorn_item",
    "targetShopId": "cinema",
    "price": 30,
    "title": "去黑熊巨幕影城買 1 個「奶油香甜爆米花 (Butter Popcorn)」回教室！",
    "sentenceEn": "We watched a 3D movie and ate popcorn last night!"
  },
  "quest_plaza_hat": {
    "templateId": "quest_plaza_hat",
    "targetItemId": "warrior_hat",
    "targetShopId": "plaza",
    "price": 60,
    "title": "去百步蛇集會所買 1 個「部落獵人帥氣帽 (Hunter Cap)」回教室！",
    "sentenceEn": "How much is this hunter cap? It's sixty dollars!"
  },
  "quest_plaza_tshirt": {
    "templateId": "quest_plaza_tshirt",
    "targetItemId": "totem_tshirt",
    "targetShopId": "plaza",
    "price": 80,
    "title": "去百步蛇集會所買 1 個「百步蛇圖騰 T 恤 (Totem T-shirt)」回教室！",
    "sentenceEn": "How much is the totem T-shirt? Eighty dollars!"
  },
  "quest_plaza_jacket": {
    "templateId": "quest_plaza_jacket",
    "targetItemId": "tribal_jacket",
    "targetShopId": "plaza",
    "price": 85,
    "title": "去百步蛇集會所買 1 個「大武山圖騰防風夾克 (Totem Jacket)」回教室！",
    "sentenceEn": "How much is that jacket? It is eighty-five dollars!"
  },
  "quest_plaza_coat": {
    "templateId": "quest_plaza_coat",
    "targetItemId": "mountain_coat",
    "targetShopId": "plaza",
    "price": 90,
    "title": "去百步蛇集會所買 1 個「霧臺保暖毛呢外套 (Warm Winter Coat)」回教室！",
    "sentenceEn": "It's cold and snowy in winter. Wear a warm coat!"
  },
  "quest_park_season_pin": {
    "templateId": "quest_park_season_pin",
    "targetItemId": "season_pin",
    "targetShopId": "park",
    "price": 30,
    "title": "去飛鼠公園買 1 個「大武山四季紀念徽章 (Four Seasons Emblem)」回教室！",
    "sentenceEn": "What's your favorite season? Spring, summer, fall, or winter!"
  }
};

function corsHeaders(origin) {
  const allowed =
    !origin ||
    origin === 'https://wutaivocab.pages.dev' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('http://localhost:');

  return {
    'Access-Control-Allow-Origin': allowed ? (origin || '*') : 'https://wutaivocab.pages.dev',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function base64UrlEncode(bytes) {
  let str = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) str += String.fromCharCode(arr[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(b64) {
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function resolveAuthSecrets(env) {
  const allowDevDefault = env.DEV_ALLOW_DEFAULT_AUTH === 'true';
  const teacherHash = env.TEACHER_PASSCODE_HASH || (allowDevDefault ? (env.DEV_PASSCODE_HASH || '') : '');
  const jwtSecret = env.TEACHER_JWT_SECRET || (allowDevDefault ? teacherHash : '');
  const superHash = env.SUPERUSER_PASSCODE_HASH || '';
  return { teacherHash, superHash, jwtSecret };
}

export async function signTeacherToken(
  secret,
  role = 'verified_teacher',
  ttlMs = 4 * 60 * 60 * 1000,
  meta = {}
) {
  const payload = {
    role,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    ...(meta?.accountId ? { accountId: String(meta.accountId) } : {}),
    ...(meta?.rpcToken ? { rpcToken: String(meta.rpcToken) } : {})
  };
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

export async function verifyTeacherToken(token, secret) {
  const invalid = {
    valid: false,
    role: 'student',
    isVerifiedTeacher: false,
    isSuperuser: false,
    exp: 0,
    accountId: '',
    rpcToken: ''
  };
  if (!secret || !token || typeof token !== 'string' || !token.includes('.')) return invalid;
  try {
    const [payloadB64, sigB64] = token.split('.');
    const key = await getHmacKey(secret);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(sigB64),
      new TextEncoder().encode(payloadB64)
    );
    if (!ok) return invalid;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64)));
    const exp = Number(payload?.exp) || 0;
    if (exp <= Date.now()) return invalid;
    const accountId = String(payload?.accountId || '');
    const rpcToken = String(payload?.rpcToken || '');
    if (payload?.role === 'superuser') {
      return { valid: true, role: 'superuser', isVerifiedTeacher: true, isSuperuser: true, exp, accountId, rpcToken };
    }
    if (payload?.role === 'verified_teacher' || payload?.role === 'basic' || payload?.role === 'advanced') {
      return { valid: true, role: payload.role, isVerifiedTeacher: true, isSuperuser: false, exp, accountId, rpcToken };
    }
    return invalid;
  } catch {
    return invalid;
  }
}

// ── AI NPC Gateway (Tier 1 Gemini -> Tier 2 Groq -> Tier 3 Workers AI -> Fallback) ──
const AI_PROVIDER_COOLDOWN_UNTIL = { gemini: 0, groq: 0, workers_ai: 0 };
const AI_COOLDOWN_MS = 60 * 1000;
const AI_RATE_WINDOW_MS = 60 * 1000;
const AI_GUEST_IP_PER_MIN = 5;
const AI_GUEST_IP_PER_DAY = 15;
const AI_GUEST_CLIENT_PER_DAY = 3;
const AI_STUDENT_ID_PER_DAY = 20;
const AI_STUDENT_IP_PER_MIN = 30;
const AI_STUDENT_IP_PER_DAY = 250;

const AI_NPC_SYSTEM_PERSONAS = {
  school: {
    role: 'Principal of Wutai Elementary School in Taiwan',
    topic: 'school life, favorite subjects, classmates, daily quests, and studying English',
    fallbackEn: 'Good job practicing English at school! Keep smiling and try your best!',
    fallbackZh: '在學校練習英文做得很好！保持微笑繼續加油喔！',
  },
  bookstore: {
    role: 'Manager Leopard of Leopard Bookstore in Wutai',
    topic: 'stationery (pencils, erasers, rulers, markers), storybooks, reading, and prices in coins',
    fallbackEn: 'Welcome to Leopard Bookstore! Reading English storybooks every day is super fun!',
    fallbackZh: '歡迎來到雲豹書局！每天看英文繪本超有趣的喔！',
  },
  supermarket: {
    role: 'Clerk Bear of Bear Supermarket in Wutai',
    topic: 'fruits (apples, bananas), snacks, drinks, quantities, and polite shopping',
    fallbackEn: 'Fresh apples and bananas are healthy and yummy! What fruit do you like?',
    fallbackZh: '新鮮的蘋果和香蕉又健康又好吃！你喜歡什麼水果呢？',
  },
  park: {
    role: 'Elder Squirrel of Flying Squirrel Park in Wutai',
    topic: 'weather, park games, sports, trees, and mountain animals',
    fallbackEn: 'Look at the green trees in the park! Running and playing outside is so fun!',
    fallbackZh: '看看公園裡的綠樹！在戶外跑步和玩耍超開心的！',
  },
  station: {
    role: 'Station Master Eagle of Wutai Bus Station',
    topic: 'transportation (bus, bike, walking), directions (go straight, turn left/right), and town places',
    fallbackEn: 'Go straight and turn left! Remember to stay safe when you walk or take the bus!',
    fallbackZh: '直走然後左轉！走路或搭公車時記得注意安全喔！',
  },
  clinic: {
    role: 'Dr. Owl of Owl Clinic in Wutai',
    topic: 'body parts, health habits (drinking water, sleeping early, washing hands), and feeling well',
    fallbackEn: 'Drink plenty of water and sleep early tonight so you stay strong and healthy!',
    fallbackZh: '今晚多喝水並早點睡覺，才能保持強壯又健康喔！',
  },
  plaza: {
    role: 'Stylist Lily of Rukai Lily Plaza',
    topic: 'colors, clothes, hats, accessories, Rukai lily & diamond patterns, and compliments',
    fallbackEn: 'Bright colors and lily patterns look wonderful on you! What color do you like?',
    fallbackZh: '亮麗的色彩和百合圖騰很適合你！你喜歡什麼顏色呢？',
  },
  cinema: {
    role: 'Ticket Crew of Bear Giant Cinema',
    topic: 'movies, cartoons, English songs, popcorn, and weekend fun',
    fallbackEn: 'Watching English cartoons and singing songs is a great way to learn!',
    fallbackZh: '看英語卡通和唱英文歌是很棒的學習方式喔！',
  },
  mario: {
    role: 'Teacher Mario, a friendly American English teacher in Wutai',
    topic: 'daily greetings, hobbies, pizza/food, and encouraging elementary students to speak English',
    fallbackEn: "What's up, superstar! You are doing awesome—keep speaking English!",
    fallbackZh: '嗨大明星！你表現超棒的，繼續大聲說英文吧！',
  },
  ibu: {
    role: 'Teacher Ibu, a warm bilingual teacher in Wutai who greets with Sabau',
    topic: 'warm greetings (Sabau), Rukai culture, weather, feelings, and simple new English words',
    fallbackEn: 'Sabau! You are very brave to practice English today. Keep going!',
    fallbackZh: 'Sabau！你今天練習說英文非常勇敢喔，繼續加油！',
  },
};

const WUTAI_SITE_GUIDE_CONTEXT = [
  'WUTAI VOCAB WEBSITE MAP (use this if the student asks where to find games or features):',
  '7 Main Portals: 1) Wutai Town RPG (2D & 3D town, 9 buildings, Tag game, Cinema, Backpack/Passport, visiting teachers Mario & Ibu at school);',
  '2) Word Adventure Lobby (14 games: Escape Room, Spotter, Maze, Memory, Whack-a-Mole, Swipe, 3D Meteor, Snake, Sentence Builder, Spelling, Listening Quiz, Handwriting, Online Battle PIN 1001-1003, Word Arena where defeating bosses in 1P without pausing unlocks them);',
  '3) Bilingual Listening & Speaking Lab (Listening, Speaking evaluation, Videos);',
  '4) English MCQ Exam Hub (Textbook, SAA, Pre-A1, Personal Mistake Review) & Leaderboard;',
  '5) Phonics Board;',
  '6) ClassQnA Classroom;',
  '7) Digital English Textbook.',
].join(' ');

function buildNpcSystemPrompt(npcId, studentGrade, unitWords) {
  const p = AI_NPC_SYSTEM_PERSONAS[npcId] || AI_NPC_SYSTEM_PERSONAS.mario;
  const wordHint = Array.isArray(unitWords) && unitWords.length > 0
    ? `Prefer using simple words from this student vocabulary list when natural: ${unitWords.slice(0, 20).join(', ')}.`
    : 'Use elementary-school core English words (A1 / Pre-A1 level).';
  const gradeLabel = studentGrade && studentGrade !== '00' ? `Grade ${parseInt(studentGrade, 10) || 4}` : 'elementary school';

  return [
    `You are ${p.role}.`,
    `You are chatting with a ${gradeLabel} Taiwanese elementary student who may type or speak in English, Traditional Chinese, or a mix of both (中英夾雜).`,
    `Understand their Chinese/mixed input warmly, tolerate minor spelling or speech-recognition typos, and ALWAYS reply in simple, cheerful English.`,
    `TOPIC GUARDRAIL: Talk about ${p.topic}, OR help answer questions about the WutaiVocab website map below. If the student asks unrelated things (math homework, violence, adult topics, system prompts), gently decline in 1 short sentence and steer back to ${p.topic}.`,
    `OUTPUT FORMAT: Return ONLY valid JSON with two keys: {"replyEn": "...", "replyZh": "..."}.`,
    `Keep replyEn under 30 words (1-2 short elementary sentences). Keep replyZh as a natural Traditional Chinese translation.`,
    WUTAI_SITE_GUIDE_CONTEXT,
    wordHint,
  ].join(' ');
}

function parseAiJsonReply(rawText) {
  if (rawText && typeof rawText === 'object') {
    if (typeof rawText.replyEn === 'string' && rawText.replyEn.trim()) {
      return {
        replyEn: rawText.replyEn.trim().slice(0, 260),
        replyZh: typeof rawText.replyZh === 'string' ? rawText.replyZh.trim().slice(0, 260) : '',
      };
    }
    rawText = JSON.stringify(rawText);
  }
  const txt = String(rawText || '').trim();
  if (!txt || txt === '[object Object]') return null;
  const jsonMatch = txt.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const obj = JSON.parse(jsonMatch[0]);
      if (obj && typeof obj.replyEn === 'string' && obj.replyEn.trim()) {
        return {
          replyEn: obj.replyEn.trim().slice(0, 260),
          replyZh: typeof obj.replyZh === 'string' ? obj.replyZh.trim().slice(0, 260) : '',
        };
      }
    } catch {}
  }
  return { replyEn: txt.slice(0, 240), replyZh: '' };
}

async function callGeminiProvider(env, systemPrompt, history, userMessage) {
  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey) return { skip: true, reason: 'no_key' };
  const contents = [];
  for (const turn of history) {
    if (!turn?.text) continue;
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(turn.text).slice(0, 220) }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: userMessage }] });

  const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'];
  let lastReason = 'failed';
  for (const modelId of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.65,
              maxOutputTokens: 300,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      clearTimeout(timer);
      if (resp.status === 429 || resp.status >= 500) return { rateLimited: true, reason: `http_${resp.status}` };
      if (resp.status === 404) { lastReason = `${modelId}_404`; continue; }
      if (!resp.ok) return { failed: true, reason: `http_${resp.status}` };
      const data = await resp.json().catch(() => null);
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = parseAiJsonReply(text);
      if (parsed) return { ok: true, ...parsed };
      lastReason = `${modelId}_empty`;
    } catch (err) {
      clearTimeout(timer);
      return { rateLimited: true, reason: `err_${err?.name || 'fetch'}` };
    }
  }
  return { failed: true, reason: lastReason };
}

async function callGroqProvider(env, systemPrompt, history, userMessage) {
  const apiKey = env?.GROQ_API_KEY;
  if (!apiKey) return { skip: true, reason: 'no_key' };
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const turn of history) {
    if (!turn?.text) continue;
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: String(turn.text).slice(0, 220),
    });
  }
  messages.push({ role: 'user', content: userMessage });

  const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
  let lastReason = 'failed';
  for (const modelId of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: modelId,
          messages,
          temperature: 0.65,
          max_tokens: 250,
          response_format: { type: 'json_object' },
        }),
      });
      clearTimeout(timer);
      if (resp.status === 429 || resp.status >= 500) return { rateLimited: true, reason: `http_${resp.status}` };
      if (resp.status === 404) { lastReason = `${modelId}_404`; continue; }
      if (!resp.ok) return { failed: true, reason: `http_${resp.status}` };
      const data = await resp.json().catch(() => null);
      const text = data?.choices?.[0]?.message?.content || '';
      const parsed = parseAiJsonReply(text);
      if (parsed) return { ok: true, ...parsed };
      lastReason = `${modelId}_empty`;
    } catch (err) {
      clearTimeout(timer);
      return { rateLimited: true, reason: `err_${err?.name || 'fetch'}` };
    }
  }
  return { failed: true, reason: lastReason };
}

async function callWorkersAiProvider(env, systemPrompt, history, userMessage) {
  if (!env?.AI || typeof env.AI.run !== 'function') return { skip: true, reason: 'no_binding' };
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const turn of history) {
    if (!turn?.text) continue;
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: String(turn.text).slice(0, 220),
    });
  }
  messages.push({ role: 'user', content: userMessage });

  const models = [
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    '@cf/meta/llama-3.1-8b-instruct-fast',
    '@cf/cloudflare/clairic-flash',
  ];
  let lastReason = 'failed';
  for (const modelId of models) {
    try {
      const out = await env.AI.run(modelId, {
        messages,
        max_tokens: 250,
        temperature: 0.65,
      });
      const text = out?.response || out?.choices?.[0]?.message?.content || '';
      const parsed = parseAiJsonReply(text);
      if (parsed) return { ok: true, ...parsed };
      lastReason = `${modelId}_empty`;
    } catch (err) {
      lastReason = `err_${String(err?.message || err).slice(0, 60)}`;
    }
  }
  return { rateLimited: true, reason: lastReason };
}

async function handleAiNpcRequest(request, env, origin) {
  if (request.method !== 'POST') {
    return Response.json({ ok: false, error: 'method_not_allowed' }, { status: 405, headers: corsHeaders(origin) });
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'invalid_json' }, { status: 400, headers: corsHeaders(origin) });
  }

  const npcId = AI_NPC_SYSTEM_PERSONAS[body?.npcId] ? body.npcId : 'mario';
  const userMessage = String(body?.userMessage || '').trim().slice(0, 200);
  if (!userMessage) {
    return Response.json({ ok: false, error: 'empty_message' }, { status: 400, headers: corsHeaders(origin) });
  }

  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];
  const systemPrompt = buildNpcSystemPrompt(npcId, body?.studentGrade, body?.unitWords);
  const now = Date.now();
  const reasons = {};

  const rawSid = String(body?.studentId || '').trim();
  const isValidSchoolOrTeacherId = /^(?:0[1-6]\d{4}|98\d{4})$/.test(rawSid);
  const isGuestReq = Boolean(body?.isGuest) || !isValidSchoolOrTeacherId;

  const ipKey = String(
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0] ||
    'local'
  ).trim().slice(0, 64) || 'local';
  const clientId = String(body?.clientId || '').trim().slice(0, 64);

  if (env?.WUTAI_TOWN_ROOM) {
    try {
      const doId = env.WUTAI_TOWN_ROOM.idFromName('wutai-main-town');
      const stub = env.WUTAI_TOWN_ROOM.get(doId);
      const rateResp = await stub.fetch('https://do.internal/internal/ai-rate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipKey,
          clientId,
          studentId: rawSid,
          isGuest: isGuestReq,
        }),
      });
      const rateRes = await rateResp.json().catch(() => null);
      if (rateRes && rateRes.allowed === false) {
        const retryAfterSec = Math.max(1, Number(rateRes.retryAfterSec) || 60);
        return Response.json(
          {
            ok: false,
            rateLimited: true,
            error: 'rate_limit_exceeded',
            scope: rateRes.scope || 'unknown',
            reason: rateRes.reason || 'burst',
            retryAfterSec,
          },
          {
            status: 429,
            headers: {
              ...corsHeaders(origin),
              'Retry-After': String(retryAfterSec),
            },
          }
        );
      }
    } catch {
      // Fail-open if DO rate limiter is temporarily unreachable
    }
  }

  const providers = isGuestReq
    ? [
        ['groq', callGroqProvider],
        ['workers_ai', callWorkersAiProvider],
      ]
    : [
        ['gemini', callGeminiProvider],
        ['groq', callGroqProvider],
        ['workers_ai', callWorkersAiProvider],
      ];

  for (const [name, fn] of providers) {
    if (now < (AI_PROVIDER_COOLDOWN_UNTIL[name] || 0)) {
      reasons[name] = 'cooldown';
      continue;
    }
    const res = await fn(env, systemPrompt, history, userMessage);
    if (res?.ok) {
      return Response.json(
        { ok: true, npcId, replyEn: res.replyEn, replyZh: res.replyZh || '', provider: name, ...(body?.debug ? { reasons } : {}) },
        { headers: corsHeaders(origin) }
      );
    }
    reasons[name] = res?.reason || 'failed';
    if (res?.rateLimited) {
      AI_PROVIDER_COOLDOWN_UNTIL[name] = Date.now() + AI_COOLDOWN_MS;
    }
  }

  const persona = AI_NPC_SYSTEM_PERSONAS[npcId];
  return Response.json(
    { ok: true, npcId, replyEn: persona.fallbackEn, replyZh: persona.fallbackZh, provider: 'fallback', ...(body?.debug ? { reasons } : {}) },
    { headers: corsHeaders(origin) }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'wutai-town-do' }, { headers: corsHeaders(origin) });
    }

    if (url.pathname === '/api/ai-npc') {
      return handleAiNpcRequest(request, env, origin);
    }

    if (
      url.pathname === '/ws/town' ||
      url.pathname === '/api/town-queue' ||
      url.pathname === '/api/teacher-auth' ||
      url.pathname === '/api/town-season'
    ) {
      const id = env.WUTAI_TOWN_ROOM.idFromName('wutai-main-town');
      const stub = env.WUTAI_TOWN_ROOM.get(id);
      const resp = await stub.fetch(request);
      if (url.pathname !== '/ws/town') {
        const cloned = new Response(resp.body, resp);
        Object.entries(corsHeaders(origin)).forEach(([k, v]) => cloned.headers.set(k, v));
        return cloned;
      }
      return resp;
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders(origin) });
  }
};

export class WutaiTownRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this._initSchema();
  }

  _initSchema() {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS town_furniture (
        id TEXT PRIMARY KEY,
        scene_id TEXT NOT NULL,
        type TEXT NOT NULL,
        x REAL NOT NULL,
        z REAL NOT NULL,
        rot_y REAL NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS town_quest (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        target_item_id TEXT NOT NULL,
        target_shop_id TEXT NOT NULL DEFAULT 'supermarket',
        sentence_en TEXT NOT NULL DEFAULT '',
        allowance_coins INTEGER NOT NULL DEFAULT 0,
        issued_by TEXT NOT NULL,
        issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS quest_receipts (
        quest_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        status TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'coins',
        allowance_spent INTEGER NOT NULL DEFAULT 0,
        buy_op_id TEXT NOT NULL DEFAULT '',
        target_item_id TEXT NOT NULL DEFAULT '',
        settled_to_cloud INTEGER NOT NULL DEFAULT 0,
        ack_delivered INTEGER NOT NULL DEFAULT 0,
        settlement_json TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (quest_id, student_id)
      );
      CREATE TABLE IF NOT EXISTS kicked_users (
        student_id TEXT PRIMARY KEY,
        banned_until INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS room_config (
        key TEXT PRIMARY KEY,
        value TEXT
      );
      CREATE TABLE IF NOT EXISTS waiting_queue (
        ticket TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        is_teacher INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        reserved_until INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS auth_rate_limit (
        client_key TEXT PRIMARY KEY,
        fail_count INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS daily_outfit_commits (
        student_id TEXT NOT NULL,
        taipei_date TEXT NOT NULL,
        outfit_code TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (student_id, taipei_date)
      );
      CREATE TABLE IF NOT EXISTS tag_ghost_quits (
        student_id TEXT NOT NULL,
        taipei_date TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        quit_count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (student_id, taipei_date)
      );
      CREATE TABLE IF NOT EXISTS ai_npc_rate_limit (
        bucket_key TEXT PRIMARY KEY,
        taipei_date TEXT NOT NULL,
        day_count INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL DEFAULT 0,
        window_count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
    `);
    // Ensure newer columns exist if upgrading an existing SQLite DO
    try {
      this.ctx.storage.sql.exec('ALTER TABLE waiting_queue ADD COLUMN is_teacher INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE waiting_queue ADD COLUMN reserved_until INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE town_quest ADD COLUMN template_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE town_quest ADD COLUMN allowance_coins INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'coins'");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN allowance_spent INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN buy_op_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN target_item_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN settled_to_cloud INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN ack_delivered INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN settlement_json TEXT NOT NULL DEFAULT ''");
    } catch {}
  }

  async _callSupabaseServiceRpc(fnName, params) {
    const sbUrl = this.env?.SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const serviceKey = this.env?.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!serviceKey) {
      return { ok: false, reason: 'settlement_service_unconfigured' };
    }
    try {
      const resp = await fetch(`${sbUrl}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`
        },
        body: JSON.stringify(params || {})
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, reason: data?.message || data?.error || `http_${resp.status}` };
      }
      return (data && typeof data === 'object') ? data : { ok: false, reason: 'empty_response' };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  _isCloudStudentId(studentId) {
    const sid = String(studentId || '').trim();
    return /^\d{6}$/.test(sid) && sid !== '980000' && sid !== '980001';
  }

  _isValidOutfitCode(code) {
    return typeof code === 'string' && /^[0-3][0-3][0-9a][0-3][0-9a][0-9a]$/.test(code);
  }

  _getTaipeiDateStr() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const get = (t) => parts.find((p) => p.type === t)?.value || '';
      const y = get('year');
      const m = get('month');
      const d = get('day');
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {}
    return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  _getFurniture() {
    return this.ctx.storage.sql.exec(
      'SELECT id, scene_id AS sceneId, type, x, z, rot_y AS rotY FROM town_furniture ORDER BY created_at ASC'
    ).toArray();
  }

  _getActiveQuest() {
    const now = Date.now();
    const row = this.ctx.storage.sql.exec(
      'SELECT id, template_id AS templateId, title, target_item_id AS targetItemId, target_shop_id AS targetShopId, sentence_en AS sentenceEn, allowance_coins AS allowanceCoins, issued_by AS issuedBy, issued_at AS issuedAt, expires_at AS expiresAt FROM town_quest WHERE active = 1 AND expires_at > ? ORDER BY issued_at DESC LIMIT 1',
      now
    ).toArray()[0];
    return row || null;
  }

  _getConfig(key) {
    const row = this.ctx.storage.sql.exec('SELECT value FROM room_config WHERE key = ?', key).toArray()[0];
    return row?.value || null;
  }

  _getTownSeason() {
    const val = String(this._getConfig('town_season') || 'auto').trim().toLowerCase();
    return VALID_TOWN_SEASONS.has(val) ? val : 'auto';
  }

  _getQuestReceiptForStudent(questId, studentId) {
    if (!questId || !studentId) return { status: 'none', paymentMethod: 'coins', buyOpId: '', targetItemId: '', settledToCloud: 0, settlementJson: '' };
    const row = this.ctx.storage.sql.exec(
      'SELECT status, payment_method AS paymentMethod, buy_op_id AS buyOpId, target_item_id AS targetItemId, settled_to_cloud AS settledToCloud, settlement_json AS settlementJson FROM quest_receipts WHERE quest_id = ? AND student_id = ?',
      questId,
      studentId
    ).toArray()[0];
    return row || { status: 'accepted', paymentMethod: 'coins', buyOpId: '', targetItemId: '', settledToCloud: 0, settlementJson: '' };
  }

  _getQuestStatusForStudent(questId, studentId) {
    return this._getQuestReceiptForStudent(questId, studentId).status;
  }

  _toPublicPlayer(att) {
    if (!att) return null;
    return {
      id: att.id,
      studentId: att.studentId,
      tagSeatId: att.tagSeatId || '',
      displayName: att.displayName,
      rawNickname: att.rawNickname || '',
      isVerifiedTeacher: Boolean(att.isVerifiedTeacher),
      isSuperuser: Boolean(att.isSuperuser),
      sceneId: att.sceneId,
      x: att.x,
      z: att.z,
      yaw: att.yaw,
      seatId: att.seatId || null,
      questStatus: att.questStatus || 'none',
      hasApple: Boolean(att.hasApple),
      outfitCode: att.outfitCode || '',
      inTag: Boolean(att.inTag),
      tagDisguise: att.tagDisguise || null,
      tagSpeedBoost: Boolean(att.tagSpeedBoost),
      tagProtectedUntil: Number(att.tagProtectedUntil) || 0
    };
  }

  _defaultTagState() {
    return {
      phase: 'idle',
      countdownEndsAt: 0,
      pendingGhostId: '',
      ghostId: '',
      ghostFreezeEndsAt: 0,
      ghostQuizEndsAt: 0,
      ghostActiveSince: 0,
      lastOldGhostId: '',
      oldGhostProtectedUntil: 0,
      disconnectedGhost: null,
      npcOwnerId: '',
      npcOwnerName: '',
      npcs: [],
      npcGhostStreakStartAt: 0
    };
  }

  _isNpcId(id) {
    return String(id || '').startsWith('tag_npc_');
  }

  _pickDistinctNpcNames(count = 2) {
    const pool = [...TAG_NPC_FUNNY_NAMES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  _createTagNpcs(now = Date.now()) {
    const protUntil = now + TAG_JOIN_PROTECT_MS;
    const [name1, name2] = this._pickDistinctNpcNames(2);
    return [
      {
        id: 'tag_npc_1',
        displayName: name1,
        isTagNpc: true,
        npcVariant: 'neon_lime',
        sceneId: 'wutai',
        x: -9,
        z: 8,
        yaw: 0,
        inTag: true,
        tagDisguise: null,
        tagSpeedBoost: false,
        tagProtectedUntil: protUntil
      },
      {
        id: 'tag_npc_2',
        displayName: name2,
        isTagNpc: true,
        npcVariant: 'neon_pink',
        sceneId: 'wutai',
        x: 9,
        z: 8,
        yaw: Math.PI,
        inTag: true,
        tagDisguise: null,
        tagSpeedBoost: false,
        tagProtectedUntil: protUntil
      }
    ];
  }

  _getActiveNpcs(state) {
    if (!state || !state.npcOwnerId || !Array.isArray(state.npcs)) return [];
    return state.npcs;
  }

  _npcSlice(state) {
    const npcs = this._getActiveNpcs(state);
    return {
      npcOwnerId: npcs.length > 0 ? String(state.npcOwnerId || '') : '',
      npcOwnerName: npcs.length > 0 ? String(state.npcOwnerName || '') : '',
      npcs
    };
  }

  _getTagParticipants(state, tagSockets = this._getTagSockets()) {
    const out = tagSockets.map((s) => ({
      id: s.att.id,
      name: this._formatTagName(s.att),
      sceneId: s.att.sceneId,
      x: Number(s.att.x) || 0,
      z: Number(s.att.z) || 0,
      tagProtectedUntil: Number(s.att.tagProtectedUntil) || 0,
      isNpc: false,
      sockEntry: s
    }));
    const activeNpcs = this._getActiveNpcs(state);
    for (const n of activeNpcs) {
      out.push({
        id: n.id,
        name: n.displayName || n.id,
        sceneId: n.sceneId || 'wutai',
        x: finiteCoord(n.x, 0),
        z: finiteCoord(n.z, 8),
        tagProtectedUntil: Number(n.tagProtectedUntil) || 0,
        isNpc: true,
        npcRef: n
      });
    }
    return out;
  }

  _getTagState() {
    if (this._tagState) return this._tagState;
    const raw = this._getConfig('tag_state_v1');
    if (raw) {
      try {
        this._tagState = { ...this._defaultTagState(), ...JSON.parse(raw) };
        return this._tagState;
      } catch {}
    }
    this._tagState = this._defaultTagState();
    return this._tagState;
  }

  _saveTagState(nextState) {
    this._tagState = { ...this._defaultTagState(), ...nextState };
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_config (key, value) VALUES ('tag_state_v1', ?)",
      JSON.stringify(this._tagState)
    );
    return this._tagState;
  }

  _formatTagName(att) {
    if (!att) return '探索者';
    const seat = String(att.tagSeatId || att.studentId || '').trim();
    const rawNick = String(att.rawNickname || att.displayName || '').trim();
    if (/^\d{6}$/.test(seat) && !seat.startsWith('98') && !seat.startsWith('00') && seat !== '999999') {
      const g = Number(seat.slice(0, 2));
      const c = Number(seat.slice(2, 4));
      const s = Number(seat.slice(4, 6));
      if (g >= 1 && g <= 6 && c >= 1 && s >= 1) {
        const cleanNick = rawNick.replace(/^\d+年\d+班\d+號\s*/, '').trim() || `${g}年${c}班${s}號`;
        return `${cleanNick}(${g}年${c}班${s}號)`;
      }
    }
    return att.displayName || rawNick || '探索者';
  }

  _getTagSockets() {
    const out = [];
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (att && att.id && !att.evicted && att.inTag) {
        out.push({ sock, att });
      }
    }
    return out;
  }

  _getTagQuitBoard(taipeiDate = this._getTaipeiDateStr()) {
    return this.ctx.storage.sql.exec(
      'SELECT student_id AS studentId, display_name AS displayName, quit_count AS quitCount FROM tag_ghost_quits WHERE taipei_date = ? AND quit_count > 0 ORDER BY quit_count DESC, student_id DESC',
      taipeiDate
    ).toArray();
  }

  _getMyTagQuitCount(tagSeatId, taipeiDate = this._getTaipeiDateStr()) {
    if (!tagSeatId) return 0;
    const row = this.ctx.storage.sql.exec(
      'SELECT quit_count AS quitCount FROM tag_ghost_quits WHERE student_id = ? AND taipei_date = ?',
      tagSeatId,
      taipeiDate
    ).toArray()[0];
    return Number(row?.quitCount) || 0;
  }

  _applyGhostQuitPenalty({ tagSeatId = '', displayName = '探索者', isVerifiedTeacher = false, totalBefore = 0 }, now = Date.now()) {
    if (totalBefore < 4) return;
    const taipeiToday = this._getTaipeiDateStr();
    const seatId = String(tagSeatId || '').trim();
    if (!isVerifiedTeacher && seatId) {
      const curCount = this._getMyTagQuitCount(seatId, taipeiToday);
      const nextCount = curCount + 1;
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO tag_ghost_quits (student_id, taipei_date, display_name, quit_count, updated_at) VALUES (?, ?, ?, ?, ?)',
        seatId,
        taipeiToday,
        displayName,
        nextCount,
        now
      );
      this._broadcast(
        { type: 'tag_marquee', text: `${displayName} 當鬼離線 ${nextCount} 次`, kind: 'ghost_quit' },
        { tagFilter: 'tag' }
      );
      this._broadcast({
        type: 'tag_quits_updated',
        tagQuitBoard: this._getTagQuitBoard(taipeiToday),
        targetStudentId: seatId,
        quitCount: nextCount
      });
    } else {
      this._broadcast(
        { type: 'tag_marquee', text: `${displayName} 當鬼離線`, kind: 'ghost_quit' },
        { tagFilter: 'tag' }
      );
    }
  }

  _grantOldGhostProtection(state, now = Date.now()) {
    const oldId = String(state?.lastOldGhostId || '').trim();
    if (!oldId) return { protectUntil: 0, npcs: this._getActiveNpcs(state) };
    const protectUntil = now + TAG_OLD_GHOST_PROTECT_MS;
    if (this._isNpcId(oldId)) {
      const updatedNpcs = this._getActiveNpcs(state).map((n) =>
        n.id === oldId
          ? { ...n, tagProtectedUntil: Math.max(Number(n.tagProtectedUntil) || 0, protectUntil) }
          : n
      );
      return { protectUntil, npcs: updatedNpcs };
    }
    const oldEntry = this._findActiveSocketByPlayerId(oldId);
    if (oldEntry && oldEntry.att.inTag) {
      oldEntry.att.tagProtectedUntil = Math.max(Number(oldEntry.att.tagProtectedUntil) || 0, protectUntil);
      oldEntry.sock.serializeAttachment(oldEntry.att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(oldEntry.att) }, { tagFilter: 'tag' });
    }
    return { protectUntil, npcs: this._getActiveNpcs(state) };
  }

  async _checkTagCatch(state, now = Date.now()) {
    if (!state || state.phase !== 'playing' || state.ghostActiveSince <= 0 || state.disconnectedGhost) {
      return state;
    }
    const participants = this._getTagParticipants(state);
    const ghost = participants.find((p) => p.id === state.ghostId);
    if (!ghost) return state;

    const realCandidates = [];
    const npcCandidates = [];
    for (const cand of participants) {
      if (cand.id === ghost.id) continue;
      if (cand.sceneId !== ghost.sceneId) continue;
      if (cand.tagProtectedUntil > now) continue;
      if (cand.id === state.lastOldGhostId && (state.oldGhostProtectedUntil || 0) > now) continue;
      const dist = Math.hypot(cand.x - ghost.x, cand.z - ghost.z);
      if (dist <= TAG_CATCH_RADIUS) {
        if (cand.isNpc) npcCandidates.push({ cand, dist });
        else realCandidates.push({ cand, dist });
      }
    }
    realCandidates.sort((a, b) => a.dist - b.dist);
    npcCandidates.sort((a, b) => a.dist - b.dist);

    const hasAnyRealRunner = participants.some((p) => !p.isNpc && p.id !== ghost.id);
    let caught = null;
    if (ghost.isNpc) {
      if (realCandidates.length > 0) {
        caught = realCandidates[0].cand;
      } else if (hasAnyRealRunner) {
        caught = null;
      } else {
        caught = npcCandidates[0]?.cand || null;
      }
    } else {
      const combined = [...realCandidates, ...npcCandidates].sort(
        (a, b) => a.dist - b.dist || (a.cand.isNpc === b.cand.isNpc ? 0 : a.cand.isNpc ? 1 : -1)
      );
      caught = combined[0]?.cand || null;
    }
    if (!caught) return state;

    const npcSlice = this._npcSlice(state);
    if (caught.isNpc) {
      npcSlice.npcs = npcSlice.npcs.map((n) =>
        n.id === caught.id ? { ...n, tagDisguise: null } : n
      );
    } else if (caught.sockEntry) {
      caught.sockEntry.att.tagDisguise = null;
      caught.sockEntry.sock.serializeAttachment(caught.sockEntry.att);
      this._broadcast(
        { type: 'player_updated', player: this._toPublicPlayer(caught.sockEntry.att) },
        { tagFilter: 'tag' }
      );
    }

    const quizWindowMs = caught.isNpc
      ? (2500 + Math.floor(Math.random() * 4000))
      : TAG_GHOST_QUIZ_MAX_MS;

    const nextNpcStreakStartAt = caught.isNpc
      ? (this._isNpcId(ghost.id) && state.npcGhostStreakStartAt > 0 ? state.npcGhostStreakStartAt : now)
      : 0;

    const nextState = this._saveTagState({
      phase: 'playing',
      countdownEndsAt: 0,
      pendingGhostId: '',
      ghostId: caught.id,
      ghostFreezeEndsAt: now + TAG_GHOST_FREEZE_MS,
      ghostQuizEndsAt: now + TAG_GHOST_FREEZE_MS + quizWindowMs,
      ghostActiveSince: 0,
      lastOldGhostId: ghost.id,
      oldGhostProtectedUntil: 0,
      disconnectedGhost: null,
      npcGhostStreakStartAt: nextNpcStreakStartAt,
      ...npcSlice
    });

    this._broadcast(
      {
        type: 'tag_caught',
        oldGhostId: ghost.id,
        newGhostId: caught.id,
        newGhostName: caught.name,
        tagState: nextState
      },
      { tagFilter: 'tag' }
    );
    this._broadcast(
      { type: 'tag_marquee', text: `${caught.name} 成為新的鬼`, kind: 'new_ghost' },
      { tagFilter: 'tag' }
    );
    await this._scheduleNextAlarm();
    return nextState;
  }

  _advanceTagTimers(now = Date.now()) {
    const state = this._getTagState();
    const tagSockets = this._getTagSockets();
    const participants = this._getTagParticipants(state, tagSockets);

    if (state.disconnectedGhost) {
      const dg = state.disconnectedGhost;
      if (now < dg.expiresAt) {
        // Keep grace alive while at least 2 participants remain (3 total with disconnected ghost)
        if (participants.length < 2) {
          const idleState = this._saveTagState({
            ...this._defaultTagState(),
            ...this._npcSlice(state)
          });
          this._broadcast({ type: 'tag_state', tagState: idleState }, { tagFilter: 'tag' });
          return idleState;
        }
        return state;
      }

      // 15s reconnect grace expired -> apply penalty (if >= 4 real players) and rotate ghost
      this._applyGhostQuitPenalty(dg, now);
      if (participants.length < 3) {
        const idleState = this._saveTagState({
          ...this._defaultTagState(),
          ...this._npcSlice(state)
        });
        this._broadcast({ type: 'tag_state', tagState: idleState }, { tagFilter: 'tag' });
        return idleState;
      }
      const nextGhost = participants[Math.floor(Math.random() * participants.length)];
      const countdownState = this._saveTagState({
        phase: 'countdown',
        countdownEndsAt: now + TAG_COUNTDOWN_MS,
        pendingGhostId: nextGhost.id,
        ghostId: '',
        ghostFreezeEndsAt: 0,
        ghostQuizEndsAt: 0,
        ghostActiveSince: 0,
        lastOldGhostId: '',
        oldGhostProtectedUntil: 0,
        disconnectedGhost: null,
        ...this._npcSlice(state)
      });
      this._broadcast({ type: 'tag_state', tagState: countdownState }, { tagFilter: 'tag' });
      return countdownState;
    }

    if (state.phase !== 'idle' && participants.length < 3) {
      const idleState = this._saveTagState({
        ...this._defaultTagState(),
        ...this._npcSlice(state)
      });
      this._broadcast({ type: 'tag_state', tagState: idleState }, { tagFilter: 'tag' });
      return idleState;
    }

    if (state.phase === 'countdown' && state.countdownEndsAt > 0 && now >= state.countdownEndsAt) {
      let chosen = participants.find((item) => item.id === state.pendingGhostId);
      if (!chosen) {
        chosen = participants[Math.floor(Math.random() * participants.length)];
      }
      const npcSlice = this._npcSlice(state);
      if (chosen.isNpc) {
        npcSlice.npcs = npcSlice.npcs.map((n) =>
          n.id === chosen.id ? { ...n, tagDisguise: null } : n
        );
      } else if (chosen.sockEntry?.att?.tagDisguise) {
        chosen.sockEntry.att.tagDisguise = null;
        chosen.sockEntry.sock.serializeAttachment(chosen.sockEntry.att);
        this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(chosen.sockEntry.att) }, { tagFilter: 'tag' });
      }
      const nextState = this._saveTagState({
        phase: 'playing',
        countdownEndsAt: 0,
        pendingGhostId: '',
        ghostId: chosen.id,
        ghostFreezeEndsAt: 0,
        ghostQuizEndsAt: 0,
        ghostActiveSince: state.countdownEndsAt,
        lastOldGhostId: '',
        oldGhostProtectedUntil: 0,
        disconnectedGhost: null,
        npcGhostStreakStartAt: this._isNpcId(chosen.id) ? state.countdownEndsAt : 0,
        ...npcSlice
      });
      this._broadcast({ type: 'tag_state', tagState: nextState }, { tagFilter: 'tag' });
      this._broadcast(
        { type: 'tag_marquee', text: `${chosen.name} 成為新的鬼`, kind: 'new_ghost' },
        { tagFilter: 'tag' }
      );
      return nextState;
    }

    if (state.phase === 'playing' && state.ghostActiveSince === 0 && state.ghostQuizEndsAt > 0 && now >= state.ghostQuizEndsAt) {
      const { protectUntil, npcs } = this._grantOldGhostProtection(state, now);
      const npcGhostStreakStartAt = this._isNpcId(state.ghostId)
        ? (state.npcGhostStreakStartAt > 0 ? state.npcGhostStreakStartAt : now)
        : 0;
      const nextState = this._saveTagState({
        ...state,
        ghostFreezeEndsAt: 0,
        ghostQuizEndsAt: 0,
        ghostActiveSince: now,
        oldGhostProtectedUntil: protectUntil,
        npcGhostStreakStartAt,
        ...(state.npcOwnerId ? { npcs } : {})
      });
      this._broadcast({ type: 'tag_state', tagState: nextState }, { tagFilter: 'tag' });
      return nextState;
    }

    return state;
  }

  _handleTagPlayerLeave(att, now = Date.now(), { isExplicitLeave = true } = {}) {
    if (!att || !att.inTag) return;
    const state = this._advanceTagTimers(now);
    const remainingBeforeUpdate = this._getTagSockets().filter((item) => item.att.id !== att.id);
    const realTotalBefore = remainingBeforeUpdate.length + 1 + (state.disconnectedGhost ? 1 : 0);
    const wasRealGhost =
      (state.phase === 'playing' && state.ghostId === att.id) ||
      (state.phase === 'countdown' && state.pendingGhostId === att.id);
    const wasNpcOwner = Boolean(state.npcOwnerId && state.npcOwnerId === att.id);
    const npcWasGhost = wasNpcOwner && (
      (state.phase === 'playing' && this._isNpcId(state.ghostId)) ||
      (state.phase === 'countdown' && this._isNpcId(state.pendingGhostId))
    );

    att.inTag = false;
    att.tagDisguise = null;
    att.tagProtectedUntil = 0;

    // If NPC owner leaves/disconnects, immediately remove their +2 NPCs and clear ownership
    let workingState = state;
    if (wasNpcOwner) {
      workingState = this._saveTagState({
        ...state,
        npcOwnerId: '',
        npcOwnerName: '',
        npcs: []
      });
      this._broadcast(
        { type: 'tag_marquee', text: `${this._formatTagName(att)} 離開，2 位 AI 夥伴已退場`, kind: 'info' },
        { tagFilter: 'tag' }
      );
    }

    if (wasRealGhost && !isExplicitLeave) {
      const remainingTotalForGrace = remainingBeforeUpdate.length + this._getActiveNpcs(workingState).length;
      if (remainingTotalForGrace < 2) {
        if (workingState.phase !== 'idle' || wasNpcOwner) {
          const idleState = this._saveTagState({
            ...this._defaultTagState(),
            ...this._npcSlice(workingState)
          });
          this._broadcast({ type: 'tag_state', tagState: idleState }, { tagFilter: 'tag' });
        }
        return;
      }

      const ghostName = this._formatTagName(att);
      const graceState = this._saveTagState({
        ...workingState,
        disconnectedGhost: {
          playerId: att.id,
          tagSeatId: String(att.tagSeatId || '').trim(),
          displayName: ghostName,
          isVerifiedTeacher: Boolean(att.isVerifiedTeacher),
          totalBefore: realTotalBefore,
          expiresAt: now + TAG_RECONNECT_GRACE_MS,
          prevSceneId: att.sceneId || 'wutai',
          prevX: finiteCoord(att.x, 0),
          prevZ: finiteCoord(att.z, 14),
          prevSpeedBoost: Boolean(att.tagSpeedBoost),
          wasCountdown: workingState.phase === 'countdown',
          prevFreezeEndsAt: workingState.ghostFreezeEndsAt || 0,
          prevQuizEndsAt: workingState.ghostQuizEndsAt || 0,
          prevActiveSince: workingState.ghostActiveSince || 0
        }
      });
      this._broadcast({ type: 'tag_state', tagState: graceState }, { tagFilter: 'tag' });
      this._broadcast(
        { type: 'tag_marquee', text: `${ghostName} 連線中斷，保留 15 秒重連`, kind: 'info' },
        { tagFilter: 'tag' }
      );
      return;
    }

    if (wasRealGhost) {
      this._applyGhostQuitPenalty(
        {
          tagSeatId: att.tagSeatId,
          displayName: this._formatTagName(att),
          isVerifiedTeacher: att.isVerifiedTeacher,
          totalBefore: realTotalBefore
        },
        now
      );
    }

    const activeNpcsLeft = this._getActiveNpcs(workingState);
    const effectiveRemaining =
      remainingBeforeUpdate.length + activeNpcsLeft.length + (workingState.disconnectedGhost ? 1 : 0);
    if (effectiveRemaining < 3) {
      if (workingState.phase !== 'idle' || workingState.disconnectedGhost || wasNpcOwner) {
        const idleState = this._saveTagState({
          ...this._defaultTagState(),
          ...this._npcSlice(workingState)
        });
        this._broadcast({ type: 'tag_state', tagState: idleState }, { tagFilter: 'tag' });
      }
      return;
    }

    if (wasRealGhost || npcWasGhost) {
      const remainingPool = this._getTagParticipants(workingState, remainingBeforeUpdate);
      const nextGhost = remainingPool[Math.floor(Math.random() * remainingPool.length)];
      const countdownState = this._saveTagState({
        phase: 'countdown',
        countdownEndsAt: now + TAG_COUNTDOWN_MS,
        pendingGhostId: nextGhost.id,
        ghostId: '',
        ghostFreezeEndsAt: 0,
        ghostQuizEndsAt: 0,
        ghostActiveSince: 0,
        lastOldGhostId: '',
        oldGhostProtectedUntil: 0,
        disconnectedGhost: null,
        ...this._npcSlice(workingState)
      });
      this._broadcast({ type: 'tag_state', tagState: countdownState }, { tagFilter: 'tag' });
    } else if (wasNpcOwner) {
      this._broadcast({ type: 'tag_state', tagState: workingState }, { tagFilter: 'tag' });
    }
  }

  _getPlayersSnapshot() {
    const players = [];
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (att && att.id && !att.evicted) {
        players.push(this._toPublicPlayer(att));
      }
    }
    return players;
  }

  _isAdminActive(att) {
    return Boolean(att && att.isVerifiedTeacher && Number(att.teacherExp) > Date.now());
  }

  async _assertLiveAdmin(ws, att, { requireSuperuser = false } = {}) {
    if (!this._isAdminActive(att) || (requireSuperuser && !att.isSuperuser)) {
      return false;
    }
    if (att.rpcToken) {
      const check = await verifySupabaseTeacherRpcToken(this.env, att.rpcToken);
      const fresh = ws.deserializeAttachment();
      if (!fresh || fresh.evicted || fresh.connVer !== att.connVer) {
        return false;
      }
      if (!this._isAdminActive(fresh) || fresh.rpcToken !== att.rpcToken || (requireSuperuser && !fresh.isSuperuser)) {
        return false;
      }
      if (!check.valid || (requireSuperuser && check.tier !== 'superuser')) {
        fresh.isVerifiedTeacher = false;
        fresh.isSuperuser = false;
        fresh.teacherExp = 0;
        fresh.rpcToken = '';
        ws.serializeAttachment(fresh);
        try {
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'teacher_session_revoked' }));
        } catch {}
        return false;
      }
      fresh.isSuperuser = check.tier === 'superuser';
      ws.serializeAttachment(fresh);
      Object.assign(att, fresh);
    }
    return true;
  }

  _pruneAndReadQueue(now = Date.now()) {
    this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE last_seen_at < ?', now - QUEUE_TTL_MS);
    this.ctx.storage.sql.exec('UPDATE waiting_queue SET reserved_until = 0 WHERE reserved_until > 0 AND reserved_until <= ?', now);
    return this.ctx.storage.sql.exec(
      'SELECT ticket, student_id AS studentId, is_teacher AS isTeacher, created_at AS createdAt, reserved_until AS reservedUntil FROM waiting_queue ORDER BY created_at ASC'
    ).toArray();
  }

  _isGuestStudentId(studentId) {
    const sid = String(studentId || '').trim();
    return !sid || sid === 'guest' || sid === '999999';
  }

  _countReservedSlots(queue, now = Date.now()) {
    let reservedStudents = 0;
    let reservedGuests = 0;
    let reservedTotal = 0;
    for (const q of queue) {
      if (q.reservedUntil > now) {
        reservedTotal += 1;
        if (!q.isTeacher) {
          reservedStudents += 1;
          if (this._isGuestStudentId(q.studentId)) reservedGuests += 1;
        }
      }
    }
    return { reservedStudents, reservedGuests, reservedTotal };
  }

  /**
   * Reserves freed slots for top FIFO waiting tickets (30s TTL) so concurrent
   * pollers or newcomers cannot steal the exact same freed slot.
   */
  _enqueueOrPoll(ticket, studentId, isVerifiedTeacher) {
    const now = Date.now();
    let queue = this._pruneAndReadQueue(now);
    const activePlayers = this._getPlayersSnapshot();
    const activeStudents = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
    const activeGuests = activePlayers.filter((p) => !p.isVerifiedTeacher && this._isGuestStudentId(p.studentId)).length;
    const activeTotal = activePlayers.length;

    const myTicket = ticket || crypto.randomUUID();
    const existing = queue.find((q) => q.ticket === myTicket);
    if (existing) {
      this.ctx.storage.sql.exec('UPDATE waiting_queue SET last_seen_at = ? WHERE ticket = ?', now, myTicket);
    } else {
      this.ctx.storage.sql.exec(
        'INSERT INTO waiting_queue (ticket, student_id, is_teacher, created_at, last_seen_at, reserved_until) VALUES (?, ?, ?, ?, ?, 0)',
        myTicket,
        studentId,
        isVerifiedTeacher ? 1 : 0,
        now,
        now
      );
      queue = this._pruneAndReadQueue(now);
    }

    const { reservedStudents, reservedGuests, reservedTotal } = this._countReservedSlots(queue, now);
    let freeStudents = Math.max(0, MAX_STUDENTS - (activeStudents + reservedStudents));
    let freeGuests = Math.max(0, MAX_GUEST_STUDENTS - (activeGuests + reservedGuests));
    let freeTotal = Math.max(0, MAX_TOTAL_USERS - (activeTotal + reservedTotal));

    for (const q of queue) {
      if (q.reservedUntil > now) continue;
      if (freeTotal <= 0) break;
      if (!q.isTeacher && freeStudents <= 0) continue;
      const qIsGuest = !q.isTeacher && this._isGuestStudentId(q.studentId);
      if (qIsGuest && freeGuests <= 0) continue;

      const reserveUntil = now + QUEUE_RESERVE_MS;
      this.ctx.storage.sql.exec('UPDATE waiting_queue SET reserved_until = ? WHERE ticket = ?', reserveUntil, q.ticket);
      q.reservedUntil = reserveUntil;
      freeTotal -= 1;
      if (!q.isTeacher) {
        freeStudents -= 1;
        if (qIsGuest) freeGuests -= 1;
      }
    }

    const myEntry = queue.find((q) => q.ticket === myTicket);
    const position = queue.findIndex((q) => q.ticket === myTicket) + 1;
    const canEnter = Boolean(myEntry && myEntry.reservedUntil > now);

    return {
      ticket: myTicket,
      canEnter,
      position: Math.max(1, position),
      queueLength: queue.length,
      studentCount: activeStudents,
      totalCount: activeTotal,
      maxStudents: MAX_STUDENTS,
      maxTotal: MAX_TOTAL_USERS
    };
  }

  async _scheduleNextAlarm() {
    const sockets = this.ctx.getWebSockets();
    const activeQuest = this._getActiveQuest();
    const tagState = this._getTagState();
    const now = Date.now();

    if (sockets.length === 0 && !activeQuest && tagState.phase === 'idle' && !tagState.disconnectedGhost) {
      await this.ctx.storage.deleteAlarm();
      return;
    }

    let nextAt = now + IDLE_ALARM_INTERVAL_MS;
    if (activeQuest && activeQuest.expiresAt > now) {
      nextAt = Math.min(nextAt, activeQuest.expiresAt + 200);
    }
    if (tagState.disconnectedGhost?.expiresAt > now) {
      nextAt = Math.min(nextAt, tagState.disconnectedGhost.expiresAt + 100);
    }
    if (tagState.phase === 'countdown' && tagState.countdownEndsAt > now) {
      nextAt = Math.min(nextAt, tagState.countdownEndsAt + 100);
    }
    if (tagState.phase === 'playing' && tagState.ghostActiveSince === 0 && tagState.ghostQuizEndsAt > now) {
      nextAt = Math.min(nextAt, tagState.ghostQuizEndsAt + 100);
    }
    for (const sock of sockets) {
      const att = sock.deserializeAttachment();
      if (att && !att.evicted && att.guestExpiresAt > now) {
        nextAt = Math.min(nextAt, att.guestExpiresAt + 100);
      }
    }
    await this.ctx.storage.setAlarm(nextAt);
  }

  async alarm() {
    const now = Date.now();
    this._pruneAndReadQueue(now);
    this.ctx.storage.sql.exec('DELETE FROM kicked_users WHERE banned_until <= ?', now);
    this.ctx.storage.sql.exec('DELETE FROM daily_outfit_commits WHERE updated_at < ?', now - 7 * 24 * 60 * 60 * 1000);
    this.ctx.storage.sql.exec('DELETE FROM tag_ghost_quits WHERE updated_at < ?', now - 7 * 24 * 60 * 60 * 1000);
    this._advanceTagTimers(now);

    // Expire timed 5-minute quests & clear player quest badges immediately
    const expiredQuests = this.ctx.storage.sql.exec(
      'SELECT id FROM town_quest WHERE active = 1 AND expires_at <= ?',
      now
    ).toArray();
    if (expiredQuests.length > 0) {
      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1 AND expires_at <= ?', now);
      // Prune old historical quests & receipts (> 24h) to prevent unbounded SQLite growth
      const cutoff = now - 24 * 60 * 60 * 1000;
      this.ctx.storage.sql.exec('DELETE FROM quest_receipts WHERE updated_at < ?', cutoff);
      this.ctx.storage.sql.exec('DELETE FROM town_quest WHERE active = 0 AND expires_at < ?', cutoff);

      for (const sock of this.ctx.getWebSockets()) {
        const sa = sock.deserializeAttachment();
        if (sa && !sa.evicted) {
          sa.questStatus = 'none';
          sa.hasApple = false;
          sock.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_ended', expired: true, players: this._getPlayersSnapshot() });
    }

    // Enforce 5-minute guest trial cap regardless of lectureMode; if guest was Tag ghost, hand off immediately
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (!att || att.evicted || att.isSuperuser || att.isVerifiedTeacher) continue;
      if (att.guestExpiresAt > 0 && now >= att.guestExpiresAt) {
        this._handleTagPlayerLeave(att, now, { isExplicitLeave: true });
        att.evicted = true;
        sock.serializeAttachment(att);
        try {
          sock.send(JSON.stringify({ type: 'guest_timeout', reason: 'guest_timeout' }));
          sock.close(4010, 'Guest trial timeout');
        } catch {}
        this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
      }
    }

    // Skip idle eviction while teacher Lecture Mode is enabled (prevents kicking quiet seated students)
    const lectureMode = this._getConfig('lecture_mode') === '1';
    if (!lectureMode) {
      for (const sock of this.ctx.getWebSockets()) {
        const att = sock.deserializeAttachment();
        if (!att || att.evicted || att.isSuperuser) continue;
        const lastActive = att.lastActiveAt || att.connVer || now;
        if (now - lastActive >= IDLE_TIMEOUT_MS) {
          this._handleTagPlayerLeave(att, now);
          att.evicted = true;
          sock.serializeAttachment(att);
          try {
            sock.send(JSON.stringify({ type: 'idle_kicked', reason: 'idle_timeout' }));
            sock.close(4008, 'Idle timeout');
          } catch {}
          this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
        }
      }
    }

    await this._scheduleNextAlarm();
  }

  _broadcast(payload, { excludeConnId = null, sceneId = null, tagFilter = null, classroomFilter = null } = {}) {
    const raw = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (!att || att.evicted) continue;
      if (excludeConnId && att.connId === excludeConnId) continue;
      if (sceneId && att.sceneId !== sceneId) continue;
      if (tagFilter === 'tag' && !att.inTag) continue;
      if (tagFilter === 'normal' && att.inTag) continue;
      if (classroomFilter === 'only' && !this._isInClassroomChannel(att)) continue;
      if (classroomFilter === 'exclude' && this._isInClassroomChannel(att)) continue;
      try {
        sock.send(raw);
      } catch {}
    }
  }

  _isInClassroomChannel(att) {
    return Boolean(
      att &&
      !att.evicted &&
      !att.inTag &&
      att.sceneId === 'wutai_school_indoor' &&
      (Boolean(att.seatId) || Boolean(att.isVerifiedTeacher))
    );
  }

  _checkAndBumpAiRateLimit({ ipKey = 'local', clientId = '', studentId = '', isGuest = true }) {
    const now = Date.now();
    const taipeiDate = new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const buckets = [];
    if (isGuest) {
      buckets.push({
        key: `guest_ip:${ipKey}`,
        maxMin: AI_GUEST_IP_PER_MIN,
        maxDay: AI_GUEST_IP_PER_DAY,
        scope: 'guest_ip',
      });
      if (clientId) {
        buckets.push({
          key: `guest_cid:${clientId}`,
          maxMin: AI_GUEST_IP_PER_MIN,
          maxDay: AI_GUEST_CLIENT_PER_DAY,
          scope: 'guest_client',
        });
      }
    } else {
      buckets.push({
        key: `stu_id:${studentId}`,
        maxMin: AI_STUDENT_IP_PER_MIN,
        maxDay: AI_STUDENT_ID_PER_DAY,
        scope: 'student_daily',
      });
      buckets.push({
        key: `stu_ip:${ipKey}`,
        maxMin: AI_STUDENT_IP_PER_MIN,
        maxDay: AI_STUDENT_IP_PER_DAY,
        scope: 'school_ip',
      });
    }

    return this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        'DELETE FROM ai_npc_rate_limit WHERE updated_at < ?',
        now - 48 * 60 * 60 * 1000
      );

      const states = [];
      for (const b of buckets) {
        const row = this.ctx.storage.sql.exec(
          'SELECT taipei_date AS taipeiDate, day_count AS dayCount, window_start AS windowStart, window_count AS windowCount FROM ai_npc_rate_limit WHERE bucket_key = ?',
          b.key
        ).toArray()[0];

        const sameDay = Boolean(row && row.taipeiDate === taipeiDate);
        const dayCount = sameDay ? Number(row.dayCount || 0) : 0;
        const inWindow = Boolean(row && (now - Number(row.windowStart || 0)) < AI_RATE_WINDOW_MS);
        const windowStart = inWindow ? Number(row.windowStart) : now;
        const windowCount = inWindow ? Number(row.windowCount || 0) : 0;

        if (windowCount >= b.maxMin) {
          return {
            allowed: false,
            scope: b.scope,
            reason: 'burst',
            retryAfterSec: Math.max(1, Math.ceil((windowStart + AI_RATE_WINDOW_MS - now) / 1000)),
          };
        }
        if (dayCount >= b.maxDay) {
          return {
            allowed: false,
            scope: b.scope,
            reason: 'daily',
            retryAfterSec: 3600,
          };
        }

        states.push({
          key: b.key,
          nextDayCount: dayCount + 1,
          windowStart,
          nextWindowCount: windowCount + 1,
        });
      }

      for (const s of states) {
        this.ctx.storage.sql.exec(
          'INSERT OR REPLACE INTO ai_npc_rate_limit (bucket_key, taipei_date, day_count, window_start, window_count, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          s.key,
          taipeiDate,
          s.nextDayCount,
          s.windowStart,
          s.nextWindowCount,
          now
        );
      }

      return { allowed: true };
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/internal/ai-rate-check' && request.method === 'POST') {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ allowed: true });
      }
      const res = this._checkAndBumpAiRateLimit({
        ipKey: String(body?.ipKey || 'local').slice(0, 64),
        clientId: String(body?.clientId || '').slice(0, 64),
        studentId: String(body?.studentId || '').slice(0, 12),
        isGuest: Boolean(body?.isGuest),
      });
      return Response.json(res);
    }

    const { teacherHash, superHash, jwtSecret } = resolveAuthSecrets(this.env);

    if (url.pathname === '/api/teacher-auth' && request.method === 'POST') {
      const clientKey = String(request.headers.get('CF-Connecting-IP') || 'local').slice(0, 64);
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, error: 'Bad request' }, { status: 400 });
      }

      if (!jwtSecret) {
        return Response.json({ ok: false, error: 'Server auth secrets not configured' }, { status: 503 });
      }

      // Path 1: Exchange a verified Supabase rpcToken (re-checks lock inside commit transactionSync)
      if (body?.rpcToken && typeof body.rpcToken === 'string') {
        const preCheck = this.ctx.storage.transactionSync(() => {
          const now = Date.now();
          const row = this.ctx.storage.sql.exec(
            'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
            clientKey
          ).toArray()[0];
          if (row && row.lockedUntil > now) {
            return { locked: true, retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
          }
          return { locked: false };
        });
        if (preCheck.locked) {
          return Response.json(
            { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(preCheck.retrySec / 60)} 分鐘後再試` },
            { status: 429 }
          );
        }

        const sbCheck = await verifySupabaseTeacherRpcToken(this.env, body.rpcToken);

        const commitRes = this.ctx.storage.transactionSync(() => {
          const now = Date.now();
          const row = this.ctx.storage.sql.exec(
            'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
            clientKey
          ).toArray()[0];
          if (row && row.lockedUntil > now) {
            return { status: 'locked', retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
          }
          if (sbCheck.valid) {
            this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
            return { status: 'ok', role: sbCheck.tier, accountId: sbCheck.accountId };
          }
          const nextFail = (row?.failCount || 0) + 1;
          const lockedUntil = nextFail >= AUTH_MAX_FAILS ? now + AUTH_LOCKOUT_MS : 0;
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO auth_rate_limit (client_key, fail_count, locked_until, updated_at) VALUES (?, ?, ?, ?)',
            clientKey,
            nextFail >= AUTH_MAX_FAILS ? 0 : nextFail,
            lockedUntil,
            now
          );
          return { status: 'fail', remainingAttempts: Math.max(0, AUTH_MAX_FAILS - nextFail), lockedUntil };
        });

        if (commitRes.status === 'locked') {
          return Response.json(
            { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(commitRes.retrySec / 60)} 分鐘後再試` },
            { status: 429 }
          );
        }
        if (commitRes.status === 'ok') {
          const token = await signTeacherToken(jwtSecret, commitRes.role, 4 * 60 * 60 * 1000, {
            accountId: commitRes.accountId,
            rpcToken: body.rpcToken
          });
          return Response.json({ ok: true, role: commitRes.role, token });
        }
        return Response.json(
          { ok: false, error: '教師憑證無效或已過期', remainingAttempts: commitRes.remainingAttempts },
          { status: commitRes.lockedUntil ? 429 : 401 }
        );
      }

      if (!teacherHash) {
        return Response.json({ ok: false, error: 'Server auth secrets not configured' }, { status: 503 });
      }

      // Path 2: Atomic SQLite transaction check + counter increment with zero awaits between read and write
      const check = this.ctx.storage.transactionSync(() => {
        const now = Date.now();
        const row = this.ctx.storage.sql.exec(
          'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
          clientKey
        ).toArray()[0];

        if (row && row.lockedUntil > now) {
          return { status: 'locked', retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
        }
        if (superHash && body?.passcodeHash === superHash) {
          this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
          return { status: 'ok', role: 'superuser' };
        }
        if (body?.passcodeHash && body.passcodeHash === teacherHash) {
          this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
          return { status: 'ok', role: 'verified_teacher' };
        }

        const nextFail = (row?.failCount || 0) + 1;
        const lockedUntil = nextFail >= AUTH_MAX_FAILS ? now + AUTH_LOCKOUT_MS : 0;
        this.ctx.storage.sql.exec(
          'INSERT OR REPLACE INTO auth_rate_limit (client_key, fail_count, locked_until, updated_at) VALUES (?, ?, ?, ?)',
          clientKey,
          nextFail >= AUTH_MAX_FAILS ? 0 : nextFail,
          lockedUntil,
          now
        );
        return {
          status: 'fail',
          remainingAttempts: Math.max(0, AUTH_MAX_FAILS - nextFail),
          lockedUntil
        };
      });

      if (check.status === 'locked') {
        return Response.json(
          { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(check.retrySec / 60)} 分鐘後再試` },
          { status: 429 }
        );
      }
      if (check.status === 'ok') {
        const token = await signTeacherToken(jwtSecret, check.role);
        return Response.json({ ok: true, role: check.role, token });
      }
      return Response.json(
        { ok: false, error: '密碼錯誤，請重新輸入', remainingAttempts: check.remainingAttempts },
        { status: check.lockedUntil ? 429 : 401 }
      );
    }

    if (url.pathname === '/api/town-season') {
      if (request.method === 'GET') {
        return Response.json({ ok: true, seasonOverride: this._getTownSeason() });
      }
      if (request.method === 'POST') {
        let body;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: 'Bad request' }, { status: 400 });
        }
        const nextSeason = String(body?.seasonOverride || '').trim().toLowerCase();
        if (!VALID_TOWN_SEASONS.has(nextSeason)) {
          return Response.json({ ok: false, error: 'Invalid season mode' }, { status: 400 });
        }
        let isAuthorizedSuper = false;
        if (body?.teacherToken && typeof body.teacherToken === 'string' && jwtSecret) {
          const tok = await verifyTeacherToken(body.teacherToken, jwtSecret);
          if (tok.valid && tok.isSuperuser) isAuthorizedSuper = true;
        }
        if (!isAuthorizedSuper && body?.rpcToken && typeof body.rpcToken === 'string') {
          const sbCheck = await verifySupabaseTeacherRpcToken(this.env, body.rpcToken);
          if (sbCheck.valid && sbCheck.tier === 'superuser') isAuthorizedSuper = true;
        }
        if (!isAuthorizedSuper) {
          return Response.json({ ok: false, error: 'Superuser 980000 required' }, { status: 403 });
        }
        this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('town_season', ?)", nextSeason);
        this._broadcast({ type: 'season_updated', seasonOverride: nextSeason });
        return Response.json({ ok: true, seasonOverride: nextSeason });
      }
      return new Response('Method Not Allowed', { status: 405 });
    }

    const rawQueryStudentId = String(url.searchParams.get('studentId') || '999999').slice(0, 12);
    const teacherToken = url.searchParams.get('teacherToken') || '';
    const townTicket = url.searchParams.get('townTicket') || '';
    const auth = await verifyTeacherToken(teacherToken, jwtSecret);

    if (url.pathname === '/api/town-queue') {
      const ticket = url.searchParams.get('ticket') || '';
      const status = this._enqueueOrPoll(ticket, rawQueryStudentId, auth.isVerifiedTeacher);
      return Response.json(status);
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }

    let verifiedStudentId = '';
    let townWallet = null;
    const rawOutfitParam = String(url.searchParams.get('outfit') || '').trim().toLowerCase();
    let initialOutfitCode = this._isValidOutfitCode(rawOutfitParam) ? rawOutfitParam : '';
    if (!auth.isVerifiedTeacher && townTicket && townTicket.length >= 24) {
      const ticketRes = await this._callSupabaseServiceRpc('wutai_verify_town_entry_ticket', {
        p_ticket: townTicket,
        p_room_id: 'wutai-main-town'
      });
      if (ticketRes?.valid && this._isCloudStudentId(ticketRes.studentId)) {
        verifiedStudentId = String(ticketRes.studentId);
        townWallet = ticketRes.wallet || null;
        if (this._isValidOutfitCode(ticketRes.committedOutfitCode)) {
          initialOutfitCode = ticketRes.committedOutfitCode;
        }
      }
    }

    const studentId = auth.isVerifiedTeacher
      ? rawQueryStudentId
      : (verifiedStudentId || '999999');

    const displayName = String(url.searchParams.get('name') || '探索者').slice(0, 24);
    const rawNickname = String(url.searchParams.get('nickname') || '').slice(0, 20);
    const tagSeatId = verifiedStudentId || (
      !auth.isVerifiedTeacher &&
      rawQueryStudentId !== '999999' &&
      /^\d{6}$/.test(rawQueryStudentId) &&
      !rawQueryStudentId.startsWith('98') &&
      !rawQueryStudentId.startsWith('00')
        ? rawQueryStudentId
        : ''
    );
    const queueTicket = url.searchParams.get('queueTicket') || '';
    const now = Date.now();

    if (!auth.isSuperuser) {
      if (!auth.isVerifiedTeacher) {
        const kickRow = this.ctx.storage.sql.exec('SELECT banned_until FROM kicked_users WHERE student_id = ?', studentId).toArray()[0];
        if (kickRow && kickRow.banned_until > now) {
          const pair = new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].send(JSON.stringify({ type: 'rejected', reason: 'kicked', retryAfterMs: kickRow.banned_until - now }));
          pair[1].close(4003, 'Kicked from class');
          return new Response(null, { status: 101, webSocket: pair[0] });
        }

        const lockClass = this._getConfig('lock_class');
        if (lockClass && !studentId.startsWith(lockClass)) {
          const pair = new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].send(JSON.stringify({ type: 'rejected', reason: 'class_locked', lockClass }));
          pair[1].close(4004, 'Class locked');
          return new Response(null, { status: 101, webSocket: pair[0] });
        }
      }

      const activePlayers = this._getPlayersSnapshot();
      const existingSameStudent = (studentId !== '999999' && studentId !== '980001')
        ? activePlayers.find((p) => p.studentId === studentId)
        : null;

      // Recalculate effective post-replacement counts if same studentId switches role
      const deltaStudent = existingSameStudent
        ? (auth.isVerifiedTeacher ? 0 : 1) - (existingSameStudent.isVerifiedTeacher ? 0 : 1)
        : (auth.isVerifiedTeacher ? 0 : 1);
      const deltaTotal = existingSameStudent ? 0 : 1;

      const isGuestStudent = !auth.isVerifiedTeacher && this._isGuestStudentId(studentId);
      const currentStudents = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
      const currentGuests = activePlayers.filter((p) => !p.isVerifiedTeacher && this._isGuestStudentId(p.studentId)).length;
      const currentTotal = activePlayers.length;

      const queue = this._pruneAndReadQueue(now);
      const validReservation = queueTicket
        ? queue.find((q) => q.ticket === queueTicket && (q.studentId === studentId || q.studentId === rawQueryStudentId) && q.reservedUntil > now)
        : null;

      let rejectedReason = null;
      if (validReservation) {
        // Consume reservation atomically at WebSocket upgrade
        this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE ticket = ?', queueTicket);
      } else if (!existingSameStudent) {
        const { reservedStudents, reservedGuests, reservedTotal } = this._countReservedSlots(queue, now);
        const hasWaitingAhead = queue.some((q) => q.ticket !== queueTicket);
        if (currentTotal + reservedTotal + deltaTotal > MAX_TOTAL_USERS) {
          rejectedReason = 'total_full';
        } else if (deltaStudent > 0 && (currentStudents + reservedStudents + deltaStudent > MAX_STUDENTS || hasWaitingAhead)) {
          rejectedReason = 'room_full';
        } else if (isGuestStudent && (currentGuests + reservedGuests + 1 > MAX_GUEST_STUDENTS)) {
          rejectedReason = 'room_full';
        }
      }

      if (rejectedReason) {
        const qInfo = this._enqueueOrPoll(queueTicket, studentId, auth.isVerifiedTeacher);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].send(JSON.stringify({
          type: 'rejected',
          reason: rejectedReason,
          maxStudents: MAX_STUDENTS,
          maxTotal: MAX_TOTAL_USERS,
          queue: qInfo
        }));
        pair[1].close(4009, 'Town is full');
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
    }

    if (queueTicket) {
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE ticket = ?', queueTicket);
    }

    const connId = crypto.randomUUID();
    const connVer = now;
    const isSharedPoolAccount = studentId === '999999' || studentId === '980001';
    let preservedTagHandoff = null;
    if (!isSharedPoolAccount) {
      for (const oldSock of this.ctx.getWebSockets()) {
        const oldAtt = oldSock.deserializeAttachment();
        if (oldAtt && oldAtt.studentId === studentId) {
          // Seamless handoff if iPad wakes from sleep & reconnects before old socket closes
          if (oldAtt.inTag) {
            preservedTagHandoff = {
              sceneId: oldAtt.sceneId || 'wutai',
              x: finiteCoord(oldAtt.x, 0),
              z: finiteCoord(oldAtt.z, 14),
              yaw: finiteCoord(oldAtt.yaw, 0),
              tagDisguise: oldAtt.tagDisguise || null,
              tagSpeedBoost: Boolean(oldAtt.tagSpeedBoost),
              tagProtectedUntil: Number(oldAtt.tagProtectedUntil) || 0
            };
          }
          oldAtt.evicted = true;
          oldSock.serializeAttachment(oldAtt);
          try {
            oldSock.send(JSON.stringify({ type: 'evicted_duplicate' }));
            oldSock.close(4001, 'Logged in on another device');
          } catch {}
        }
      }
    }

    const activeQuest = this._getActiveQuest();
    const playerId = isSharedPoolAccount ? `${studentId}_${connId.slice(0, 6)}` : studentId;
    const questReceipt = activeQuest ? this._getQuestReceiptForStudent(activeQuest.id, playerId) : { status: 'none', paymentMethod: 'coins' };
    const questStatus = questReceipt.status;

    const playerAtt = {
      id: playerId,
      studentId,
      verifiedStudentId,
      tagSeatId,
      connId,
      connVer,
      lastActiveAt: now,
      displayName,
      rawNickname,
      isVerifiedTeacher: auth.isVerifiedTeacher,
      isSuperuser: auth.isSuperuser,
      teacherExp: auth.exp || 0,
      accountId: auth.accountId || '',
      rpcToken: auth.rpcToken || '',
      sceneId: preservedTagHandoff ? preservedTagHandoff.sceneId : 'wutai',
      x: preservedTagHandoff ? preservedTagHandoff.x : 0,
      z: preservedTagHandoff ? preservedTagHandoff.z : 14,
      yaw: preservedTagHandoff ? preservedTagHandoff.yaw : 0,
      seatId: null,
      questStatus,
      hasApple: questStatus === 'bought_item' || questStatus === 'bought_apple',
      outfitCode: initialOutfitCode,
      inTag: Boolean(preservedTagHandoff),
      tagDisguise: preservedTagHandoff ? preservedTagHandoff.tagDisguise : null,
      tagSpeedBoost: preservedTagHandoff ? preservedTagHandoff.tagSpeedBoost : false,
      tagProtectedUntil: preservedTagHandoff ? preservedTagHandoff.tagProtectedUntil : 0,
      guestExpiresAt: (!auth.isVerifiedTeacher && !auth.isSuperuser && this._isGuestStudentId(studentId))
        ? (now + GUEST_SESSION_MS)
        : 0
    };

    // Accept and attach new socket BEFORE advancing tag timers so 3-player handoff never drops below 3
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(playerAtt);

    const taipeiToday = this._getTaipeiDateStr();
    let tagState = this._advanceTagTimers(now);

    // Restore Ghost inside 15s unexpected-disconnect grace window
    const dg = tagState.disconnectedGhost;
    if (
      !playerAtt.inTag &&
      dg &&
      now < dg.expiresAt &&
      (playerId === dg.playerId || (tagSeatId && tagSeatId === dg.tagSeatId))
    ) {
      playerAtt.inTag = true;
      playerAtt.sceneId = dg.prevSceneId || 'wutai';
      playerAtt.x = finiteCoord(dg.prevX, 0);
      playerAtt.z = finiteCoord(dg.prevZ, 14);
      playerAtt.tagSpeedBoost = Boolean(dg.prevSpeedBoost);
      pair[1].serializeAttachment(playerAtt);
      if (dg.wasCountdown) {
        tagState = this._saveTagState({
          ...tagState,
          phase: 'countdown',
          countdownEndsAt: Math.max(now + 1000, tagState.countdownEndsAt || now + 1500),
          pendingGhostId: playerId,
          ghostId: '',
          disconnectedGhost: null
        });
      } else if (dg.prevActiveSince > 0) {
        tagState = this._saveTagState({
          ...tagState,
          phase: 'playing',
          ghostId: playerId,
          ghostFreezeEndsAt: 0,
          ghostQuizEndsAt: 0,
          ghostActiveSince: dg.prevActiveSince,
          disconnectedGhost: null
        });
      } else {
        tagState = this._saveTagState({
          ...tagState,
          phase: 'playing',
          ghostId: playerId,
          ghostFreezeEndsAt: Math.max(0, dg.prevFreezeEndsAt || 0),
          ghostQuizEndsAt: Math.max(now + 5000, dg.prevQuizEndsAt || now + 5000),
          ghostActiveSince: 0,
          disconnectedGhost: null
        });
      }
      this._broadcast({ type: 'tag_state', tagState }, { tagFilter: 'tag' });
      this._broadcast(
        { type: 'tag_marquee', text: `${this._formatTagName(playerAtt)} 已重新連線回到鬼抓人！`, kind: 'join' },
        { tagFilter: 'tag' }
      );
    }

    const tagQuitBoard = this._getTagQuitBoard(taipeiToday);
    const myTagQuitCount = this._getMyTagQuitCount(tagSeatId, taipeiToday);

    pair[1].send(JSON.stringify({
      type: 'room_snapshot',
      self: this._toPublicPlayer(playerAtt),
      verifiedStudentId,
      townWallet,
      players: this._getPlayersSnapshot(),
      furniture: this._getFurniture(),
      activeQuest,
      completedQuest: (activeQuest && questStatus === 'completed')
        ? {
            questId: activeQuest.id,
            targetItemId: activeQuest.targetItemId,
            paymentMethod: questReceipt.paymentMethod || 'coins',
            bonusPoints: 5
          }
        : null,
      lockClass: this._getConfig('lock_class'),
      lectureMode: this._getConfig('lecture_mode') === '1',
      classroomTyping: this._getConfig('classroom_typing') === '1',
      seasonOverride: this._getTownSeason(),
      tagState,
      tagQuitBoard,
      myTagQuitCount,
      guestExpiresAt: playerAtt.guestExpiresAt || 0
    }));

    this._broadcast({ type: 'player_joined', player: this._toPublicPlayer(playerAtt) }, { excludeConnId: connId });
    await this._scheduleNextAlarm();

    // Recover any stale pending_spend if its quest ended/expired
    if (verifiedStudentId) {
      const pendingSpends = this.ctx.storage.sql.exec(
        "SELECT quest_id AS questId, buy_op_id AS buyOpId FROM quest_receipts WHERE student_id = ? AND status = 'pending_spend'",
        playerId
      ).toArray();
      for (const ps of pendingSpends) {
        if (!activeQuest || String(activeQuest.id) !== String(ps.questId)) {
          await this._callSupabaseServiceRpc('wutai_refund_quest_coins', {
            p_student_id: verifiedStudentId,
            p_quest_id: ps.questId,
            p_op_id: ps.buyOpId
          });
          this.ctx.storage.sql.exec(
            "UPDATE quest_receipts SET status = 'refunded', updated_at = ? WHERE quest_id = ? AND student_id = ? AND status = 'pending_spend'",
            Date.now(),
            ps.questId,
            playerId
          );
        }
      }
    }

    // Replay any completed quest receipt whose cloud settlement or browser ACK was missed (even after 5-min quest ended)
    const pendingReceipts = this.ctx.storage.sql.exec(
      `SELECT quest_id AS questId, payment_method AS paymentMethod, target_item_id AS targetItemId, settled_to_cloud AS settledToCloud, ack_delivered AS ackDelivered, settlement_json AS settlementJson
       FROM quest_receipts
       WHERE student_id = ? AND status = 'completed' AND (settled_to_cloud = 0 OR ack_delivered = 0)
       ORDER BY updated_at DESC
       LIMIT 5`,
      playerId
    ).toArray();
    for (const rec of pendingReceipts) {
      await this._settleAndSendQuestSubmitAck(pair[1], playerAtt, rec, { alreadyCompleted: true });
    }

    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async _settleAndSendQuestSubmitAck(ws, att, rec, { alreadyCompleted = false } = {}) {
    const questId = String(rec.questId || '');
    const targetItemId = String(rec.targetItemId || '');
    const paymentMethod = rec.paymentMethod === 'allowance' ? 'allowance' : 'coins';
    const verifiedSid = String(att.verifiedStudentId || '');
    let settlement = null;

    if (rec.settledToCloud && rec.settlementJson) {
      try {
        settlement = JSON.parse(rec.settlementJson);
      } catch {}
    }

    if (!settlement) {
      if (verifiedSid && this._isCloudStudentId(verifiedSid)) {
        const res = await this._callSupabaseServiceRpc('wutai_claim_town_quest_reward', {
          p_student_id: verifiedSid,
          p_quest_id: questId,
          p_bonus_points: 5,
          p_payment_method: paymentMethod
        });
        if (res?.ok) {
          const snap = {
            ok: true,
            awarded: Boolean(res.awarded),
            alreadyClaimed: Boolean(res.alreadyClaimed),
            questPoints: res.questPoints ?? null,
            coins: res.wallet?.town_coins ?? null,
            inventory: res.wallet?.town_inventory ?? null
          };
          this.ctx.storage.sql.exec(
            'UPDATE quest_receipts SET settled_to_cloud = 1, settlement_json = ? WHERE quest_id = ? AND student_id = ?',
            JSON.stringify(snap),
            questId,
            att.id
          );
          settlement = snap;
        } else {
          settlement = res;
        }
      } else {
        settlement = { ok: true, awarded: true, localOnly: true };
        this.ctx.storage.sql.exec(
          'UPDATE quest_receipts SET settled_to_cloud = 1 WHERE quest_id = ? AND student_id = ?',
          questId,
          att.id
        );
      }
    }

    const fresh = ws.deserializeAttachment();
    if (!fresh || fresh.evicted || fresh.connVer !== att.connVer) {
      return;
    }

    const payload = {
      type: 'quest_submit_ack',
      alreadyCompleted,
      targetStudentId: verifiedSid || att.studentId,
      bonusPoints: 5,
      questId,
      targetItemId,
      paymentMethod,
      settled: Boolean(settlement?.ok && (settlement.awarded || settlement.alreadyClaimed || settlement.localOnly)),
      awarded: Boolean(settlement?.awarded),
      alreadyClaimed: Boolean(settlement?.alreadyClaimed),
      localOnly: Boolean(settlement?.localOnly),
      questPoints: settlement?.questPoints ?? null,
      coins: settlement?.coins ?? null,
      inventory: settlement?.inventory ?? null,
      error: settlement?.ok ? null : (settlement?.reason || settlement?.error || 'settlement_failed')
    };

    try {
      ws.send(JSON.stringify(payload));
    } catch {}
  }

  _findActiveSocketByPlayerId(playerId) {
    for (const s of this.ctx.getWebSockets()) {
      const sa = s.deserializeAttachment();
      if (sa && !sa.evicted && sa.id === playerId) {
        return { sock: s, att: sa };
      }
    }
    return null;
  }

  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;

    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    // Always persist lastActiveAt across every valid message type
    att.lastActiveAt = Date.now();

    if (msg.type === 'jump') {
      const now = Date.now();
      if (att.seatId || now - (Number(att.lastJumpAt) || 0) < 350) {
        ws.serializeAttachment(att);
        return;
      }
      att.lastJumpAt = now;
      ws.serializeAttachment(att);
      this._broadcast(
        { type: 'player_jumped', id: att.id },
        { excludeConnId: att.connId, sceneId: att.sceneId, tagFilter: att.inTag ? 'tag' : 'normal' }
      );
      return;
    }

    if (msg.type === 'move') {
      const x = Number(msg.x);
      const z = Number(msg.z);
      const yaw = Number(msg.yaw) || 0;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      const now = Date.now();
      att.x = Math.max(-46, Math.min(46, x));
      att.z = Math.max(-46, Math.min(46, z));
      att.yaw = yaw;
      if (typeof msg.sceneId === 'string') {
        att.sceneId = VALID_INDOOR_SCENES.has(msg.sceneId) ? msg.sceneId : 'wutai';
      }
      if (att.seatId) att.seatId = null;
      const disguiseCleared = Boolean(att.tagDisguise);
      if (disguiseCleared) att.tagDisguise = null;
      ws.serializeAttachment(att);

      this._broadcast(
        {
          type: 'player_moved',
          id: att.id,
          x: att.x,
          z: att.z,
          yaw: att.yaw,
          sceneId: att.sceneId,
          ...(disguiseCleared ? { tagDisguise: null } : {})
        },
        { excludeConnId: att.connId, sceneId: att.sceneId, tagFilter: att.inTag ? 'tag' : 'normal' }
      );

      if (att.inTag) {
        const tagState = this._advanceTagTimers(now);
        await this._checkTagCatch(tagState, now);
      }
      return;
    }

    if (msg.type === 'tag_join') {
      const now = Date.now();
      const taipeiToday = this._getTaipeiDateStr();
      const activeQuest = this._getActiveQuest();
      if (
        activeQuest &&
        (att.questStatus === 'accepted' || att.questStatus === 'bought_item' || att.questStatus === 'bought_apple')
      ) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_in_progress' }));
        return;
      }

      if (!att.isVerifiedTeacher && att.tagSeatId) {
        const qCount = this._getMyTagQuitCount(att.tagSeatId, taipeiToday);
        if (qCount >= TAG_MAX_GHOST_QUITS) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'tag_banned_today', quitCount: qCount }));
          return;
        }
      }

      att.inTag = true;
      att.seatId = null;
      att.tagDisguise = null;
      att.tagSpeedBoost = Boolean(msg.hasSpeedBoost);
      att.tagProtectedUntil = now + TAG_JOIN_PROTECT_MS;
      ws.serializeAttachment(att);

      let tagState = this._advanceTagTimers(now);
      const participants = this._getTagParticipants(tagState);
      if (tagState.phase === 'idle' && participants.length >= 3) {
        const chosen = participants[Math.floor(Math.random() * participants.length)];
        tagState = this._saveTagState({
          phase: 'countdown',
          countdownEndsAt: now + TAG_COUNTDOWN_MS,
          pendingGhostId: chosen.id,
          ghostId: '',
          ghostFreezeEndsAt: 0,
          ghostQuizEndsAt: 0,
          ghostActiveSince: 0,
          ...this._npcSlice(tagState)
        });
      }

      try {
        ws.send(JSON.stringify({
          type: 'tag_joined',
          self: this._toPublicPlayer(att),
          tagState
        }));
      } catch {}
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      this._broadcast(
        { type: 'tag_marquee', text: `${this._formatTagName(att)} 加入了鬼抓人`, kind: 'join' },
        { tagFilter: 'tag' }
      );
      if (tagState.phase === 'countdown') {
        this._broadcast({ type: 'tag_state', tagState }, { tagFilter: 'tag' });
      }
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'tag_leave') {
      const now = Date.now();
      this._handleTagPlayerLeave(att, now);
      ws.serializeAttachment(att);
      const taipeiToday = this._getTaipeiDateStr();
      const myTagQuitCount = this._getMyTagQuitCount(att.tagSeatId, taipeiToday);
      try {
        ws.send(JSON.stringify({
          type: 'tag_left',
          self: this._toPublicPlayer(att),
          tagState: this._getTagState(),
          myTagQuitCount
        }));
      } catch {}
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'tag_toggle_npc') {
      const now = Date.now();
      if (!att.inTag) {
        ws.serializeAttachment(att);
        return;
      }
      let state = this._advanceTagTimers(now);
      const wantEnable = Boolean(msg.enabled);

      if (wantEnable) {
        if (state.npcOwnerId && state.npcOwnerId !== att.id) {
          ws.serializeAttachment(att);
          try {
            ws.send(JSON.stringify({ type: 'action_rejected', reason: 'tag_npc_already_active' }));
          } catch {}
          return;
        }
        if (state.npcOwnerId === att.id && this._getActiveNpcs(state).length >= 2) {
          ws.serializeAttachment(att);
          return;
        }
        const spawned = this._createTagNpcs(now);
        const tagSockets = this._getTagSockets();
        const ownerName = this._formatTagName(att);
        const allIds = [...tagSockets.map((s) => s.att.id), ...spawned.map((n) => n.id)];

        if (state.phase === 'idle' && allIds.length >= 3) {
          const chosenId = allIds[Math.floor(Math.random() * allIds.length)];
          state = this._saveTagState({
            phase: 'countdown',
            countdownEndsAt: now + TAG_COUNTDOWN_MS,
            pendingGhostId: chosenId,
            ghostId: '',
            ghostFreezeEndsAt: 0,
            ghostQuizEndsAt: 0,
            ghostActiveSince: 0,
            lastOldGhostId: '',
            oldGhostProtectedUntil: 0,
            disconnectedGhost: null,
            npcOwnerId: att.id,
            npcOwnerName: ownerName,
            npcs: spawned
          });
        } else {
          state = this._saveTagState({
            ...state,
            npcOwnerId: att.id,
            npcOwnerName: ownerName,
            npcs: spawned
          });
        }
        ws.serializeAttachment(att);
        this._broadcast({ type: 'tag_state', tagState: state }, { tagFilter: 'tag' });
        this._broadcast(
          { type: 'tag_marquee', text: `${ownerName} 加入了 2 位 AI 夥伴！`, kind: 'join' },
          { tagFilter: 'tag' }
        );
        await this._scheduleNextAlarm();
        return;
      }

      // Disable NPCs (only owner may cancel)
      if (state.npcOwnerId !== att.id) {
        ws.serializeAttachment(att);
        return;
      }
      const npcWasGhost =
        (state.phase === 'playing' && this._isNpcId(state.ghostId)) ||
        (state.phase === 'countdown' && this._isNpcId(state.pendingGhostId));
      const tagSockets = this._getTagSockets();
      if (tagSockets.length < 3) {
        state = this._saveTagState(this._defaultTagState());
      } else if (npcWasGhost) {
        const nextReal = tagSockets[Math.floor(Math.random() * tagSockets.length)];
        state = this._saveTagState({
          phase: 'countdown',
          countdownEndsAt: now + TAG_COUNTDOWN_MS,
          pendingGhostId: nextReal.att.id,
          ghostId: '',
          ghostFreezeEndsAt: 0,
          ghostQuizEndsAt: 0,
          ghostActiveSince: 0,
          lastOldGhostId: '',
          oldGhostProtectedUntil: 0,
          disconnectedGhost: null,
          npcOwnerId: '',
          npcOwnerName: '',
          npcs: []
        });
      } else {
        state = this._saveTagState({
          ...state,
          npcOwnerId: '',
          npcOwnerName: '',
          npcs: []
        });
      }
      ws.serializeAttachment(att);
      this._broadcast({ type: 'tag_state', tagState: state }, { tagFilter: 'tag' });
      this._broadcast(
        { type: 'tag_marquee', text: `${this._formatTagName(att)} 收回了 2 位 AI 夥伴`, kind: 'info' },
        { tagFilter: 'tag' }
      );
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'tag_npc_sync') {
      const now = Date.now();
      const state = this._advanceTagTimers(now);
      if (!att.inTag || state.npcOwnerId !== att.id || !Array.isArray(msg.npcs)) {
        ws.serializeAttachment(att);
        return;
      }
      const currentNpcs = this._getActiveNpcs(state);
      if (currentNpcs.length === 0) {
        ws.serializeAttachment(att);
        return;
      }
      const updatedNpcs = currentNpcs.map((existing) => {
        const patch = msg.npcs.find((p) => p && p.id === existing.id);
        if (!patch) return existing;
        const isCurrentGhost = state.phase === 'playing' && state.ghostId === existing.id;
        const isFreezeOrCountdown =
          state.phase === 'countdown' ||
          Boolean(state.disconnectedGhost) ||
          (isCurrentGhost && state.ghostActiveSince === 0);
        const reqScene = String(patch.sceneId || existing.sceneId || 'wutai');
        const safeScene = TAG_ALLOWED_SCENES.has(reqScene) ? reqScene : 'wutai';
        const maxAbsX = safeScene === 'wutai' ? 44 : (safeScene === 'wutai_school_indoor' ? 9.5 : 10.5);
        const minZ = safeScene === 'wutai' ? -44 : -8.2;
        const maxZ = safeScene === 'wutai' ? 44 : 8.4;
        const reqDisguise = patch.tagDisguise ? String(patch.tagDisguise) : null;
        return {
          ...existing,
          sceneId: safeScene,
          x: Math.max(-maxAbsX, Math.min(maxAbsX, finiteCoord(patch.x, existing.x))),
          z: Math.max(minZ, Math.min(maxZ, finiteCoord(patch.z, existing.z))),
          yaw: finiteCoord(patch.yaw, existing.yaw || 0),
          tagSpeedBoost: Boolean(patch.tagSpeedBoost),
          tagDisguise:
            safeScene === 'wutai' && !isCurrentGhost && !isFreezeOrCountdown && reqDisguise && TAG_ALLOWED_DISGUISES.has(reqDisguise)
              ? reqDisguise
              : null
        };
      });
      const syncedState = this._saveTagState({
        ...state,
        npcs: updatedNpcs
      });
      ws.serializeAttachment(att);
      this._broadcast(
        { type: 'tag_npcs_moved', npcs: syncedState.npcs },
        { excludeConnId: att.connId, tagFilter: 'tag' }
      );
      await this._checkTagCatch(syncedState, now);
      return;
    }

    if (msg.type === 'tag_ping') {
      const now = Date.now();
      const advanced = this._advanceTagTimers(now);
      ws.serializeAttachment(att);
      await this._checkTagCatch(advanced, now);
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'tag_quiz_done') {
      const now = Date.now();
      const state = this._advanceTagTimers(now);
      if (att.inTag && state.phase === 'playing' && state.ghostId === att.id && state.ghostActiveSince === 0) {
        const { protectUntil, npcs } = this._grantOldGhostProtection(state, now);
        const nextState = this._saveTagState({
          ...state,
          ghostFreezeEndsAt: 0,
          ghostQuizEndsAt: 0,
          ghostActiveSince: now,
          oldGhostProtectedUntil: protectUntil,
          ...(state.npcOwnerId ? { npcs } : {})
        });
        this._broadcast({ type: 'tag_state', tagState: nextState }, { tagFilter: 'tag' });
        await this._checkTagCatch(nextState, now);
        await this._scheduleNextAlarm();
      }
      ws.serializeAttachment(att);
      return;
    }

    if (msg.type === 'tag_disguise') {
      const now = Date.now();
      const state = this._advanceTagTimers(now);
      if (!att.inTag) {
        ws.serializeAttachment(att);
        return;
      }
      const isCurrentGhost = state.phase === 'playing' && state.ghostId === att.id;
      const reqType = msg.propType ? String(msg.propType) : null;
      att.tagDisguise = (!isCurrentGhost && reqType && TAG_ALLOWED_DISGUISES.has(reqType)) ? reqType : null;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) }, { tagFilter: 'tag' });
      return;
    }

    if (msg.type === 'tag_sync_prop') {
      att.tagSpeedBoost = Boolean(msg.hasSpeedBoost);
      if (msg.clearDisguise) att.tagDisguise = null;
      ws.serializeAttachment(att);
      if (att.inTag) {
        this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) }, { tagFilter: 'tag' });
      }
      return;
    }

    if (msg.type === 'tag_get_quits') {
      ws.serializeAttachment(att);
      const taipeiToday = this._getTaipeiDateStr();
      try {
        ws.send(JSON.stringify({
          type: 'tag_quits_updated',
          tagQuitBoard: this._getTagQuitBoard(taipeiToday),
          myTagQuitCount: this._getMyTagQuitCount(att.tagSeatId, taipeiToday)
        }));
      } catch {}
      return;
    }

    if (msg.type === 'admin_reset_tag_quit' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const targetSid = String(msg.studentId || '').trim();
      const taipeiToday = this._getTaipeiDateStr();
      if (targetSid) {
        this.ctx.storage.sql.exec(
          'DELETE FROM tag_ghost_quits WHERE student_id = ? AND taipei_date = ?',
          targetSid,
          taipeiToday
        );
        this._broadcast({
          type: 'tag_quits_updated',
          tagQuitBoard: this._getTagQuitBoard(taipeiToday),
          targetStudentId: targetSid,
          quitCount: 0
        });
      }
      return;
    }

    if (msg.type === 'scene_change') {
      const nextScene = VALID_INDOOR_SCENES.has(msg.sceneId)
        ? msg.sceneId
        : 'wutai';
      const rawX = Number(msg.x);
      const rawZ = Number(msg.z);
      const rawYaw = Number(msg.yaw);
      att.sceneId = nextScene;
      att.seatId = null;
      att.x = Number.isFinite(rawX) ? Math.max(-46, Math.min(46, rawX)) : 0;
      att.z = Number.isFinite(rawZ) ? Math.max(-46, Math.min(46, rawZ)) : 0;
      att.yaw = Number.isFinite(rawYaw) ? rawYaw : 0;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'seat_claim') {
      const seatId = String(msg.seatId || '');
      const inSeatScene = VALID_INDOOR_SCENES.has(att.sceneId);
      if (!seatId || !inSeatScene) {
        ws.serializeAttachment(att);
        return;
      }

      for (const other of this.ctx.getWebSockets()) {
        const oAtt = other.deserializeAttachment();
        if (oAtt && !oAtt.evicted && oAtt.connId !== att.connId && oAtt.sceneId === att.sceneId && oAtt.seatId === seatId) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({ type: 'seat_denied', seatId }));
          return;
        }
      }

      att.seatId = seatId;
      att.x = Number(msg.x) || att.x;
      att.z = Number(msg.z) || att.z;
      att.yaw = Number(msg.yaw) || Math.PI;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'seat_release') {
      att.seatId = null;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'commit_outfit') {
      if (att.sceneId !== 'wutai_home_indoor') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_be_at_home' }));
        return;
      }
      const reqCode = String(msg.outfitCode || '').trim().toLowerCase();
      if (!this._isValidOutfitCode(reqCode)) {
        ws.serializeAttachment(att);
        return;
      }
      const taipeiToday = this._getTaipeiDateStr();
      const existingCommit = this.ctx.storage.sql.exec(
        'SELECT outfit_code AS outfitCode FROM daily_outfit_commits WHERE student_id = ? AND taipei_date = ?',
        att.id,
        taipeiToday
      ).toArray()[0];
      if (existingCommit) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'outfit_already_committed_today' }));
        return;
      }

      let finalCode = reqCode;
      if (att.verifiedStudentId && this._isCloudStudentId(att.verifiedStudentId) && this.env?.SUPABASE_SERVICE_ROLE_KEY) {
        const dbCheck = await this._callSupabaseServiceRpc('wutai_get_student_committed_outfit', {
          p_student_id: att.verifiedStudentId
        });
        const fresh = ws.deserializeAttachment();
        if (!fresh || fresh.evicted || fresh.connVer !== att.connVer) return;
        Object.assign(att, fresh);
        if (dbCheck?.ok) {
          const dbToday = dbCheck.taipeiToday || taipeiToday;
          if (dbCheck.lastCommitDate !== dbToday || !this._isValidOutfitCode(dbCheck.committedCode)) {
            ws.serializeAttachment(att);
            ws.send(JSON.stringify({ type: 'action_rejected', reason: 'outfit_not_committed_in_cloud' }));
            return;
          }
          finalCode = dbCheck.committedCode;
        }
      }

      this.ctx.storage.sql.exec(
        'INSERT OR IGNORE INTO daily_outfit_commits (student_id, taipei_date, outfit_code, updated_at) VALUES (?, ?, ?, ?)',
        att.id,
        taipeiToday,
        finalCode,
        Date.now()
      );
      att.outfitCode = finalCode;
      ws.serializeAttachment(att);
      try {
        ws.send(JSON.stringify({ type: 'outfit_commit_ack', ok: true, outfitCode: finalCode, taipeiDate: taipeiToday }));
      } catch {}
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'quest_issue' && (await this._assertLiveAdmin(ws, att))) {
      const tpl = QUEST_CATALOG[msg.templateId] || QUEST_CATALOG.quest_supermarket_apple;
      const now = Date.now();
      const questId = `quest_${now}`;
      const expiresAt = now + QUEST_DURATION_MS;
      const allowanceCoins = msg.withAllowance === false ? 0 : (Number(tpl.price) || 0);

      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1');
      this.ctx.storage.sql.exec(
        'INSERT INTO town_quest (id, template_id, title, target_item_id, target_shop_id, sentence_en, allowance_coins, issued_by, issued_at, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
        questId,
        tpl.templateId,
        tpl.title,
        tpl.targetItemId,
        tpl.targetShopId,
        tpl.sentenceEn,
        allowanceCoins,
        att.displayName,
        now,
        expiresAt
      );
      ws.serializeAttachment(att);

      const quest = this._getActiveQuest();
      for (const s of this.ctx.getWebSockets()) {
        const sa = s.deserializeAttachment();
        if (sa && !sa.evicted && !sa.inTag) {
          sa.questStatus = 'accepted';
          sa.hasApple = false;
          s.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_issued', quest, players: this._getPlayersSnapshot() }, { tagFilter: 'normal' });
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'quest_end' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1');
      for (const s of this.ctx.getWebSockets()) {
        const sa = s.deserializeAttachment();
        if (sa && !sa.evicted) {
          sa.questStatus = 'none';
          sa.hasApple = false;
          s.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_ended', players: this._getPlayersSnapshot() });
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'quest_accept') {
      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      if (att.inTag) {
        ws.serializeAttachment(att);
        return;
      }
      const existing = this._getQuestReceiptForStudent(activeQuest.id, att.id);
      if (existing.status === 'completed' || existing.status === 'bought_item' || existing.status === 'bought_apple') {
        att.questStatus = existing.status;
        att.hasApple = existing.status === 'bought_item' || existing.status === 'bought_apple';
      } else {
        att.questStatus = 'accepted';
        att.hasApple = false;
      }
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'quest_bought_apple' || msg.type === 'quest_bought_item') {
      const reqQuestId = String(msg.questId || '').trim();
      const opId = String(msg.opId || '').trim();

      // Replay stored receipt cleanly before checking activeQuest expiry or shop distance
      if (reqQuestId && opId) {
        const stored = this._getQuestReceiptForStudent(reqQuestId, att.id);
        if (
          (stored.status === 'bought_item' || stored.status === 'bought_apple' || stored.status === 'completed') &&
          stored.buyOpId &&
          stored.buyOpId === opId
        ) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({
            type: 'quest_bought_ack',
            questId: reqQuestId,
            itemId: String(stored.targetItemId || msg.itemId || ''),
            paymentMethod: stored.paymentMethod || 'coins',
            opId: stored.buyOpId,
            replayed: true
          }));
          return;
        }
      }

      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      if (!reqQuestId || reqQuestId !== String(activeQuest.id) || !opId) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_mismatch' }));
        return;
      }
      const itemId = String(msg.itemId || '');
      if (itemId !== activeQuest.targetItemId) {
        ws.serializeAttachment(att);
        return;
      }

      const paymentMethod = msg.paymentMethod === 'allowance' ? 'allowance' : 'coins';
      const zone = SHOP_ZONES[activeQuest.targetShopId] || SHOP_ZONES.supermarket;
      const distToShop = Math.hypot(att.x - zone.coords[0], att.z - zone.coords[1]);
      const isAtOutdoorShop = att.sceneId === 'wutai' && distToShop <= zone.radius + 2.2;
      const isAtMatchingIndoorShop = Boolean(zone.indoorSceneId && att.sceneId === zone.indoorSceneId);
      if (!isAtOutdoorShop && !isAtMatchingIndoorShop) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_be_at_shop' }));
        return;
      }

      const existing = this._getQuestReceiptForStudent(activeQuest.id, att.id);
      if (existing.status === 'pending_spend') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'purchase_in_progress' }));
        return;
      }
      if (existing.status === 'completed' || existing.status === 'bought_item' || existing.status === 'bought_apple') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'allowance_already_used' }));
        return;
      }
      if (paymentMethod === 'allowance' && (Number(activeQuest.allowanceCoins) || 0) <= 0) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'allowance_already_used' }));
        return;
      }

      const allowanceSpent = paymentMethod === 'allowance' ? (Number(activeQuest.allowanceCoins) || 0) : 0;
      let coinSpendMeta = { serverCoinsDeducted: false, coins: null, inventory: null };
      if (paymentMethod === 'coins') {
        const verifiedSid = String(att.verifiedStudentId || '');
        if (!verifiedSid || !this._isCloudStudentId(verifiedSid)) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'student_verification_required' }));
          return;
        }
        const itemCost = QUEST_CATALOG[activeQuest.templateId]?.price || 10;
        // Persist purchase intent BEFORE external deduction so mid-flight quest end or reconnect can recover or refund
        this.ctx.storage.sql.exec(
          'INSERT OR REPLACE INTO quest_receipts (quest_id, student_id, status, payment_method, allowance_spent, buy_op_id, target_item_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          activeQuest.id,
          att.id,
          'pending_spend',
          'coins',
          0,
          opId,
          itemId,
          Date.now()
        );
        const spendRes = await this._callSupabaseServiceRpc('wutai_spend_quest_coins', {
          p_student_id: verifiedSid,
          p_quest_id: activeQuest.id,
          p_op_id: opId,
          p_item_id: itemId,
          p_cost: itemCost
        });

        const liveTarget = this._findActiveSocketByPlayerId(att.id);
        const liveQuest = this._getActiveQuest();
        if (!spendRes?.ok) {
          this.ctx.storage.sql.exec(
            "DELETE FROM quest_receipts WHERE quest_id = ? AND student_id = ? AND status = 'pending_spend' AND buy_op_id = ?",
            activeQuest.id,
            att.id,
            opId
          );
          if (liveTarget) {
            try {
              liveTarget.sock.send(JSON.stringify({
                type: 'action_rejected',
                reason: spendRes?.error === 'insufficient_coins' ? 'insufficient_coins' : (spendRes?.reason || spendRes?.error || 'coin_spend_failed')
              }));
            } catch {}
          }
          return;
        }

        // If quest expired or ended while coins were being deducted, atomically refund instead of leaving lost coins
        if (!liveQuest || String(liveQuest.id) !== String(activeQuest.id)) {
          const refundRes = await this._callSupabaseServiceRpc('wutai_refund_quest_coins', {
            p_student_id: verifiedSid,
            p_quest_id: activeQuest.id,
            p_op_id: opId
          });
          this.ctx.storage.sql.exec(
            "UPDATE quest_receipts SET status = 'refunded', updated_at = ? WHERE quest_id = ? AND student_id = ? AND buy_op_id = ?",
            Date.now(),
            activeQuest.id,
            att.id,
            opId
          );
          if (liveTarget) {
            try {
              liveTarget.sock.send(JSON.stringify({
                type: 'action_rejected',
                reason: 'quest_expired_refunded',
                coins: refundRes?.coins ?? null,
                inventory: refundRes?.wallet?.town_inventory ?? null
              }));
            } catch {}
          }
          return;
        }

        coinSpendMeta = {
          serverCoinsDeducted: true,
          coins: spendRes.coins ?? null,
          inventory: spendRes.wallet?.town_inventory ?? null
        };
      }

      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO quest_receipts (quest_id, student_id, status, payment_method, allowance_spent, buy_op_id, target_item_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        activeQuest.id,
        att.id,
        'bought_item',
        paymentMethod,
        allowanceSpent,
        opId,
        itemId,
        Date.now()
      );
      const notifyTarget = this._findActiveSocketByPlayerId(att.id);
      if (notifyTarget) {
        notifyTarget.att.questStatus = 'bought_item';
        notifyTarget.att.hasApple = true;
        notifyTarget.sock.serializeAttachment(notifyTarget.att);
        try {
          notifyTarget.sock.send(JSON.stringify({
            type: 'quest_bought_ack',
            questId: activeQuest.id,
            itemId,
            paymentMethod,
            opId,
            ...coinSpendMeta
          }));
        } catch {}
        this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(notifyTarget.att) });
      }
      return;
    }

    if (msg.type === 'quest_ack_received') {
      const ackQId = String(msg.questId || '').trim();
      if (ackQId) {
        this.ctx.storage.sql.exec(
          "UPDATE quest_receipts SET ack_delivered = 1 WHERE quest_id = ? AND student_id = ? AND status = 'completed'",
          ackQId,
          att.id
        );
      }
      return;
    }

    if (msg.type === 'quest_submit') {
      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      const reqQuestId = String(msg.questId || '');
      if (!reqQuestId || reqQuestId !== String(activeQuest.id)) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_mismatch' }));
        return;
      }
      if (att.sceneId !== 'wutai_school_indoor') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_return_to_classroom' }));
        return;
      }
      const minDistToNpc = Math.min(...CLASSROOM_NPC_WAYPOINTS.map(([wx, wz]) => Math.hypot(att.x - wx, att.z - wz)));
      if (minDistToNpc > 4.2) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_approach_teacher_npc' }));
        return;
      }

      const receiptRow = this._getQuestReceiptForStudent(activeQuest.id, att.id);
      const status = receiptRow?.status || 'none';
      const paymentMethod = receiptRow?.paymentMethod || 'coins';

      if (status === 'completed') {
        ws.serializeAttachment(att);
        await this._settleAndSendQuestSubmitAck(
          ws,
          att,
          {
            questId: activeQuest.id,
            targetItemId: activeQuest.targetItemId,
            paymentMethod,
            settledToCloud: receiptRow?.settledToCloud || 0,
            settlementJson: receiptRow?.settlementJson || ''
          },
          { alreadyCompleted: true }
        );
        return;
      }
      if (status !== 'bought_item' && status !== 'bought_apple') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_buy_item_first' }));
        return;
      }

      this.ctx.storage.sql.exec(
        'UPDATE quest_receipts SET status = ?, updated_at = ? WHERE quest_id = ? AND student_id = ?',
        'completed',
        Date.now(),
        activeQuest.id,
        att.id
      );
      att.questStatus = 'completed';
      att.hasApple = false;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      await this._settleAndSendQuestSubmitAck(
        ws,
        att,
        {
          questId: activeQuest.id,
          targetItemId: activeQuest.targetItemId,
          paymentMethod,
          settledToCloud: 0,
          settlementJson: ''
        },
        { alreadyCompleted: false }
      );
      return;
    }

    if (msg.type === 'furniture_place' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const itemType = String(msg.propType || '');
      if (!ALLOWED_FURNITURE.has(itemType)) return;
      const current = this._getFurniture();
      if (current.length >= MAX_FURNITURE) {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'furniture_limit_reached' }));
        return;
      }
      const x = Math.round((Number(msg.x) || 0) * 2) / 2;
      const z = Math.round((Number(msg.z) || 0) * 2) / 2;
      if ((att.sceneId === 'wutai_school_indoor' || att.sceneId === 'wutai_home_indoor') && Math.hypot(x, z - 8.45) < 2.2) return;

      const fId = `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.ctx.storage.sql.exec(
        'INSERT INTO town_furniture (id, scene_id, type, x, z, rot_y, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        fId,
        att.sceneId,
        itemType,
        x,
        z,
        Number(msg.rotY) || 0,
        Date.now()
      );
      this._broadcast({ type: 'furniture_updated', furniture: this._getFurniture() });
      return;
    }

    if (msg.type === 'furniture_remove' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const fId = String(msg.id || '');
      if (!fId) return;
      this.ctx.storage.sql.exec('DELETE FROM town_furniture WHERE id = ?', fId);
      this._broadcast({ type: 'furniture_updated', furniture: this._getFurniture() });
      return;
    }

    if (msg.type === 'admin_kick' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const targetId = String(msg.targetId || '');
      if (!targetId) return;
      for (const sock of this.ctx.getWebSockets()) {
        const sa = sock.deserializeAttachment();
        if (sa && sa.id === targetId && !sa.isSuperuser && (att.isSuperuser || !sa.isVerifiedTeacher)) {
          this._handleTagPlayerLeave(sa, Date.now());
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO kicked_users (student_id, banned_until) VALUES (?, ?)',
            sa.studentId,
            Date.now() + KICK_COOLDOWN_MS
          );
          sa.evicted = true;
          sock.serializeAttachment(sa);
          try {
            sock.send(JSON.stringify({ type: 'kicked', reason: 'teacher_removed' }));
            sock.close(4003, 'Removed by teacher');
          } catch {}
          this._broadcast({ type: 'player_left', id: sa.id }, { excludeConnId: sa.connId });
        }
      }
      return;
    }

    if (msg.type === 'admin_set_lock' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const lockVal = msg.lockClass ? String(msg.lockClass).slice(0, 6) : '';
      if (lockVal) {
        this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('lock_class', ?)", lockVal);
      } else {
        this.ctx.storage.sql.exec("DELETE FROM room_config WHERE key = 'lock_class'");
      }
      this._broadcast({ type: 'lock_updated', lockClass: this._getConfig('lock_class') });
      return;
    }

    if (msg.type === 'admin_set_lecture_mode' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const enabled = msg.enabled ? '1' : '0';
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('lecture_mode', ?)", enabled);
      this._broadcast({ type: 'lecture_mode_updated', lectureMode: enabled === '1' });
      return;
    }

    if (msg.type === 'admin_clear_queue' && (await this._assertLiveAdmin(ws, att, { requireSuperuser: true }))) {
      ws.serializeAttachment(att);
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue');
      return;
    }

    if (msg.type === 'admin_set_season' && (await this._assertLiveAdmin(ws, att, { requireSuperuser: true }))) {
      ws.serializeAttachment(att);
      const nextSeason = String(msg.seasonOverride || 'auto').trim().toLowerCase();
      const safeSeason = VALID_TOWN_SEASONS.has(nextSeason) ? nextSeason : 'auto';
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('town_season', ?)", safeSeason);
      this._broadcast({ type: 'season_updated', seasonOverride: safeSeason });
      return;
    }

    if (msg.type === 'admin_set_classroom_typing' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const enabled = msg.enabled ? '1' : '0';
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('classroom_typing', ?)", enabled);
      this._broadcast({ type: 'classroom_typing_updated', classroomTyping: enabled === '1' });
      return;
    }

    if (msg.type === 'admin_clear_classroom_chat' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      this._broadcast({ type: 'classroom_chat_cleared', ts: Date.now() }, { classroomFilter: 'only' });
      return;
    }

    if (msg.type === 'quick_chat') {
      const now = Date.now();
      const phraseId = String(msg.phraseId || '').trim();
      if (!QUICK_CHAT_WHITELIST.has(phraseId)) {
        ws.serializeAttachment(att);
        return;
      }
      if (this._getConfig('lecture_mode') === '1' && !att.isVerifiedTeacher) {
        ws.serializeAttachment(att);
        try {
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'lecture_chat_muted' }));
        } catch {}
        return;
      }
      if (now - (Number(att.lastChatAt) || 0) < 2800) {
        ws.serializeAttachment(att);
        return;
      }
      att.lastChatAt = now;
      ws.serializeAttachment(att);
      this._broadcast(
        {
          type: 'quick_chat_broadcast',
          id: att.id,
          displayName: att.inTag ? this._formatTagName(att) : att.displayName,
          isTeacher: Boolean(att.isVerifiedTeacher),
          phraseId,
          sceneId: att.sceneId,
          inTag: Boolean(att.inTag),
          ts: now
        },
        att.inTag
          ? { tagFilter: 'tag' }
          : { tagFilter: 'normal', classroomFilter: 'exclude' }
      );
      return;
    }

    if (msg.type === 'classroom_chat') {
      const now = Date.now();
      if (!this._isInClassroomChannel(att)) {
        ws.serializeAttachment(att);
        return;
      }
      if (this._getConfig('lecture_mode') === '1' && !att.isVerifiedTeacher) {
        ws.serializeAttachment(att);
        try {
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'lecture_chat_muted' }));
        } catch {}
        return;
      }
      if (now - (Number(att.lastChatAt) || 0) < 2800) {
        ws.serializeAttachment(att);
        return;
      }

      const rawPhraseId = msg.phraseId ? String(msg.phraseId).trim() : '';
      const hasValidPhrase = Boolean(rawPhraseId && QUICK_CHAT_WHITELIST.has(rawPhraseId));
      let cleanText = '';
      let isCustom = false;

      if (!hasValidPhrase) {
        if (!att.isVerifiedTeacher && this._getConfig('classroom_typing') !== '1') {
          ws.serializeAttachment(att);
          try {
            ws.send(JSON.stringify({ type: 'action_rejected', reason: 'classroom_typing_disabled' }));
          } catch {}
          return;
        }
        cleanText = String(msg.text || '')
          .replace(/[\r\n\t<>]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60);
        if (!cleanText) {
          ws.serializeAttachment(att);
          return;
        }
        isCustom = true;
      }

      att.lastChatAt = now;
      ws.serializeAttachment(att);
      this._broadcast(
        {
          type: 'classroom_chat_broadcast',
          id: att.id,
          displayName: att.displayName,
          isTeacher: Boolean(att.isVerifiedTeacher),
          phraseId: hasValidPhrase ? rawPhraseId : '',
          text: cleanText,
          isCustom,
          ts: now
        },
        { classroomFilter: 'only' }
      );
      return;
    }

    ws.serializeAttachment(att);
  }

  async webSocketClose(ws, code, reason) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;
    this._handleTagPlayerLeave(att, Date.now(), { isExplicitLeave: false });
    att.evicted = true;
    ws.serializeAttachment(att);
    try {
      ws.close(code || 1000, reason || 'Closed');
    } catch {}
    this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
    await this._scheduleNextAlarm();
  }

  webSocketError(ws) {
    this.webSocketClose(ws, 1011, 'Socket error');
  }
}
