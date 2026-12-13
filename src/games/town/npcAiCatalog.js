/**
 * Shared AI NPC Persona Catalog & 1->2->3 Cascading Gateway Client
 * Used by both 2D WutaiTown (DialogueEngine) and 3D WutaiTown (Town3DDialogueHud).
 */

const DEFAULT_WORKER_HTTP_URL = 'https://wutai-town-do.u8640012026.workers.dev';

export const getAiNpcEndpoint = () => {
  const raw =
    import.meta.env.VITE_TOWN_AI_URL ||
    import.meta.env.VITE_TOWN_WS_URL ||
    DEFAULT_WORKER_HTTP_URL;
  return raw
    .replace(/^wss:/i, 'https:')
    .replace(/^ws:/i, 'http:')
    .replace(/\/ws\/town.*$/i, '')
    .replace(/\/+$/, '') + '/api/ai-npc';
};

export const AI_NPC_PERSONAS = {
  school: {
    id: 'school',
    nameZh: '校長',
    nameEn: 'Principal',
    avatar: '🏫',
    topicZh: '校園生活、科目、課堂任務與學習鼓勵',
    topicEn: 'School life, subjects, class quests & encouragement',
    greetingEn: "Sabau! Welcome to Wutai Elementary School. What subject do you like?",
    greetingZh: '你好！歡迎來到霧臺國小，你最喜歡什麼科目呢？',
    starters: [
      { en: 'I like English class!', zh: '我喜歡英語課！' },
      { en: 'What is your favorite subject?', zh: '你最喜歡什麼科目？' },
      { en: 'Good morning, Principal!', zh: '校長早安！' },
    ],
    fallbacks: [
      { replyEn: "That is wonderful! Keep practicing English every day at school!", replyZh: '太棒了！每天在學校繼續練習英語喔！' },
      { replyEn: "Great job! Remember to help your classmates and smile today!", replyZh: '做得好！今天也要記得幫助同學並保持微笑喔！' },
    ],
  },
  bookstore: {
    id: 'bookstore',
    nameZh: '雲豹店長',
    nameEn: 'Manager Leopard',
    avatar: '🐆',
    topicZh: '文具（鉛筆/橡皮擦/直尺）、繪本與價格問答',
    topicEn: 'Stationery, storybooks & shopping prices',
    greetingEn: "Welcome to Leopard Bookstore! Are you looking for a pen or a storybook?",
    greetingZh: '歡迎光臨雲豹書局！你想找筆還是繪本呢？',
    starters: [
      { en: 'How much is the pencil?', zh: '這枝鉛筆多少錢？' },
      { en: 'I want a storybook, please.', zh: '我想要一本繪本。' },
      { en: 'Do you have a blue ruler?', zh: '你有藍色的尺嗎？' },
    ],
    fallbacks: [
      { replyEn: "Reading a storybook every day makes your English super strong!", replyZh: '每天看一本繪本，你的英語會變得超強喔！' },
      { replyEn: "A pencil is 10 coins and a ruler is 15 coins. Good choice!", replyZh: '鉛筆 10 金幣，尺 15 金幣，很棒的選擇！' },
    ],
  },
  supermarket: {
    id: 'supermarket',
    nameZh: '黑熊店員',
    nameEn: 'Clerk Bear',
    avatar: '🐻',
    topicZh: '水果、食物飲料、數量與口味喜好',
    topicEn: 'Fruits, snacks, drinks & quantities',
    greetingEn: "Hello! Welcome to Bear Supermarket! Do you like apples or bananas?",
    greetingZh: '你好！歡迎來到黑熊超市！你喜歡蘋果還是香蕉呢？',
    starters: [
      { en: 'I want two apples, please.', zh: '我想要兩顆蘋果。' },
      { en: 'Do you have cold milk?', zh: '你有冰牛奶嗎？' },
      { en: 'I like sweet bananas!', zh: '我喜歡甜香蕉！' },
    ],
    fallbacks: [
      { replyEn: "Fresh apples and bananas are yummy and healthy for you!", replyZh: '新鮮的蘋果和香蕉又好吃又健康！' },
      { replyEn: "Here you go! Thank you for shopping at Bear Supermarket!", replyZh: '給你！謝謝你光臨黑熊超市！' },
    ],
  },
  park: {
    id: 'park',
    nameZh: '飛鼠長老',
    nameEn: 'Elder Squirrel',
    avatar: '🐿️',
    topicZh: '天氣、公園遊戲、運動與大自然',
    topicEn: 'Weather, park games, sports & nature',
    greetingEn: "Wheee! The mountain air feels great! How is the weather today?",
    greetingZh: '哇！山上的空氣好清新！今天天氣如何呢？',
    starters: [
      { en: 'It is sunny today!', zh: '今天天氣晴朗！' },
      { en: 'Let us play in the park!', zh: '我們一起在公園玩吧！' },
      { en: 'What animals live here?', zh: '這裡住著什麼動物？' },
    ],
    fallbacks: [
      { replyEn: "Sunny days are great for running, jumping, and playing together!", replyZh: '晴天最適合一起跑步、跳躍和玩耍了！' },
      { replyEn: "Look at the tall trees! Nature in Wutai is so beautiful!", replyZh: '看看這些大樹！霧臺的大自然真美！' },
    ],
  },
  station: {
    id: 'station',
    nameZh: '雄鷹站長',
    nameEn: 'Station Master Eagle',
    avatar: '🦅',
    topicZh: '交通工具（公車/腳踏車/走路）、問路與地點',
    topicEn: 'Transportation, directions & places',
    greetingEn: "Welcome to Wutai Bus Station! How do you go to school?",
    greetingZh: '歡迎來到霧臺客運站！你怎麼去上學呢？',
    starters: [
      { en: 'I go to school by bus.', zh: '我搭公車上學。' },
      { en: 'Where is the park?', zh: '公園在哪裡？' },
      { en: 'I walk to school!', zh: '我走路去上學！' },
    ],
    fallbacks: [
      { replyEn: "Walking or taking the bus is great! Always stay safe on the road!", replyZh: '走路或搭公車都很棒！在路上要隨時注意安全喔！' },
      { replyEn: "Go straight and turn left—you will see the park right there!", replyZh: '直走然後左轉，你就會看到公園了！' },
    ],
  },
  clinic: {
    id: 'clinic',
    nameZh: '貓頭鷹醫師',
    nameEn: 'Dr. Owl',
    avatar: '🦉',
    topicZh: '身體部位、健康習慣、感冒與休息提醒',
    topicEn: 'Body parts, health habits & feeling well',
    greetingEn: "Hoo-hoo! Welcome to Owl Clinic. Are you feeling happy and healthy today?",
    greetingZh: '呼呼！歡迎來到貓頭鷹診所。你今天覺得健康開心嗎？',
    starters: [
      { en: 'I feel great today!', zh: '我今天感覺很棒！' },
      { en: 'My head hurts a little.', zh: '我的頭有點痛。' },
      { en: 'How can I stay healthy?', zh: '我要怎麼保持健康？' },
    ],
    fallbacks: [
      { replyEn: "Drink lots of water, eat fruit, and sleep early every night!", replyZh: '每天多喝水、吃水果，還要早睡喔！' },
      { replyEn: "Take a good rest! Your body will feel strong again soon!", replyZh: '好好休息一下！你的身體很快就會恢復活力！' },
    ],
  },
  plaza: {
    id: 'plaza',
    nameZh: '百合設計師',
    nameEn: 'Stylist Lily',
    avatar: '🌺',
    topicZh: '顏色、服裝配件、魯凱圖騰與穿搭讚美',
    topicEn: 'Colors, clothes, Rukai patterns & style',
    greetingEn: "Hello, fashion star! What color clothes do you like to wear?",
    greetingZh: '哈囉，時尚小明星！你喜歡穿什麼顏色的衣服呢？',
    starters: [
      { en: 'I like red and blue!', zh: '我喜歡紅色和藍色！' },
      { en: 'Do you like my hat?', zh: '你喜歡我的帽子嗎？' },
      { en: 'What should I wear today?', zh: '我今天該穿什麼呢？' },
    ],
    fallbacks: [
      { replyEn: "Red, yellow, and blue look amazing together! You have great style!", replyZh: '紅、黃、藍搭起來超好看！你很有品味喔！' },
      { replyEn: "Lily flowers and diamond patterns make every outfit shine!", replyZh: '百合花和菱形圖騰讓每一套衣服都閃閃發亮！' },
    ],
  },
  cinema: {
    id: 'cinema',
    nameZh: '影城售票員',
    nameEn: 'Cinema Crew',
    avatar: '🎬',
    topicZh: '電影類型、爆米花點心與英文歌曲故事',
    topicEn: 'Movies, popcorn & English story videos',
    greetingEn: "Welcome to Bear Cinema! Do you like funny movies or adventure stories?",
    greetingZh: '歡迎來到黑熊影城！你喜歡搞笑電影還是冒險故事呢？',
    starters: [
      { en: 'I like adventure movies!', zh: '我喜歡冒險電影！' },
      { en: 'Can I have some popcorn?', zh: '可以給我一點爆米花嗎？' },
      { en: 'What song is playing?', zh: '現在在放什麼歌？' },
    ],
    fallbacks: [
      { replyEn: "Adventure stories are so exciting! Grab your popcorn and enjoy!", replyZh: '冒險故事超刺激的！拿好爆米花好好欣賞吧！' },
      { replyEn: "Watching English songs and stories is a fun way to learn!", replyZh: '看英語歌謠和故事是超有趣的學習方式喔！' },
    ],
  },
  mario: {
    id: 'mario',
    nameZh: '外師 Mario',
    nameEn: 'Teacher Mario',
    avatar: '🧑‍🏫',
    topicZh: '美式日常打招呼、興趣、食物與課堂複習',
    topicEn: 'Daily greetings, hobbies, food & class review',
    greetingEn: "What's up, superstar! I'm Teacher Mario! What did you do today?",
    greetingZh: '嗨，大明星！我是 Mario 老師！你今天做了什麼呢？',
    starters: [
      { en: 'I played English games!', zh: '我玩了英語遊戲！' },
      { en: 'Do you like pizza, Mario?', zh: 'Mario 老師你喜歡披薩嗎？' },
      { en: 'How do you say 加油 in English?', zh: '加油的英文怎麼說？' },
    ],
    fallbacks: [
      { replyEn: "Awesome! I love pizza and I love seeing you try your best!", replyZh: '太讚了！我超愛披薩，更愛看你全力以赴！' },
      { replyEn: "In English we say 'You can do it!' or 'Keep going!' You rock!", replyZh: '英文可以說 You can do it! 或 Keep going! 你超棒！' },
    ],
  },
  ibu: {
    id: 'ibu',
    nameZh: '外師 Ibu',
    nameEn: 'Teacher Ibu',
    avatar: '👩‍🏫',
    topicZh: '魯凱族文化問候、天氣、日常分享與鼓勵',
    topicEn: 'Cultural greetings, weather & warm encouragement',
    greetingEn: "Sabau, my friend! I'm Teacher Ibu! How are you feeling today?",
    greetingZh: 'Sabau，我的朋友！我是 Ibu 老師！你今天心情如何呢？',
    starters: [
      { en: 'I am happy today!', zh: '我今天很開心！' },
      { en: 'Sabau, Teacher Ibu!', zh: 'Ibu 老師好！Sabau！' },
      { en: 'Can you teach me a new word?', zh: '可以教我一個新單字嗎？' },
    ],
    fallbacks: [
      { replyEn: "Sabau! Keep smiling and try speaking one English sentence today!", replyZh: 'Sabau！保持微笑，今天試著說出一句英文吧！' },
      { replyEn: "Try the word 'brave'—it means 勇敢的! You are very brave!", replyZh: '試試看 brave 這個字——意思是「勇敢的」！你非常勇敢喔！' },
    ],
  },
};

export const getNpcPersona = (npcId) =>
  AI_NPC_PERSONAS[npcId] || AI_NPC_PERSONAS.mario;

const DAILY_LIMIT_KEY_PREFIX = 'wutai_ai_npc_quota_';

const getTodayKey = (studentId = 'guest') => {
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${DAILY_LIMIT_KEY_PREFIX}${studentId}_${ymd}`;
};

export const DAILY_AI_CHAT_LIMIT = 20;
export const DAILY_AI_CHAT_LIMIT_GUEST = 3;

export const isGuestAiStudent = (studentId = 'guest') => {
  const sid = String(studentId || 'guest').trim();
  return !sid || sid === 'guest' || sid === '999999';
};

export const getDailyAiChatLimit = (studentId = 'guest') => (
  isGuestAiStudent(studentId) ? DAILY_AI_CHAT_LIMIT_GUEST : DAILY_AI_CHAT_LIMIT
);

export const getRemainingAiChatsToday = (studentId = 'guest') => {
  const limit = getDailyAiChatLimit(studentId);
  try {
    const used = Number(localStorage.getItem(getTodayKey(studentId)) || 0);
    return Math.max(0, limit - used);
  } catch {
    return limit;
  }
};

export const consumeLocalAiChatQuota = (studentId = 'guest') => {
  try {
    const key = getTodayKey(studentId);
    const used = Number(localStorage.getItem(key) || 0);
    localStorage.setItem(key, String(used + 1));
  } catch {
    // Ignore storage error
  }
};

const getAiClientId = () => {
  try {
    const KEY = 'wutai_device_id_v2';
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = `dev_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return '';
  }
};

export async function sendNpcAiChat({
  npcId,
  userMessage,
  history = [],
  studentId = 'guest',
  studentGrade = '00',
  unitWords = [],
}) {
  const persona = getNpcPersona(npcId);
  const endpoint = getAiNpcEndpoint();
  const isGuest = isGuestAiStudent(studentId);
  const clientId = getAiClientId();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        npcId: persona.id,
        userMessage: String(userMessage || '').slice(0, 200),
        history: Array.isArray(history) ? history.slice(-6) : [],
        studentId: String(studentId || 'guest'),
        studentGrade: String(studentGrade || '00'),
        isGuest,
        clientId,
        unitWords: Array.isArray(unitWords) ? unitWords.slice(0, 25) : [],
      }),
    });
    clearTimeout(timer);

    if (resp.status === 429) {
      const rateData = await resp.json().catch(() => null);
      const reason = rateData?.reason || 'burst';
      const retryAfterSec = Math.max(1, Number(rateData?.retryAfterSec) || 60);
      return {
        ok: true,
        rateLimited: true,
        rateLimitReason: reason,
        retryAfterSec,
        provider: 'rate-limited',
        replyEn: reason === 'burst'
          ? `Whoa, slow down a little! Let's chat again in ${retryAfterSec} seconds!`
          : (isGuest
              ? 'Explorer daily chat limit reached on this connection! Sign in with a school seat ID or come back tomorrow!'
              : 'Daily AI chat limit reached for today! Let us practice again tomorrow!'),
        replyZh: reason === 'burst'
          ? `聊太快囉！休息 ${retryAfterSec} 秒後再繼續用英文聊吧！`
          : (isGuest
              ? '今日校外探索 AI 對話額度已滿，明天再來或登入本校座號繼續聊喔！'
              : '今日 AI 對話已達上限，明天再來聊天喔！'),
      };
    }

    if (resp.ok) {
      const data = await resp.json().catch(() => null);
      if (data?.ok && data?.replyEn) {
        return {
          ok: true,
          replyEn: data.replyEn,
          replyZh: data.replyZh || '',
          provider: data.provider || 'ai',
        };
      }
    }
  } catch {
    // Fall through to local offline fallback
  }

  const fb = persona.fallbacks[Math.floor(Math.random() * persona.fallbacks.length)];
  return {
    ok: true,
    replyEn: fb.replyEn,
    replyZh: fb.replyZh,
    provider: 'offline-fallback',
  };
}
