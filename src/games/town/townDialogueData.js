/**
 * 霧臺英語宇宙 2.0 - 霧臺小鎮 50 套不重複情境對話樹 (Here We Go 第 1～8 冊全覆蓋版)
 * 涵蓋 8 大社區地標 (各 5 套) + 2 位外師 Mario & Ibu (各 5 套) = 50 套完整樹狀英語對話。
 * - 每套對應不同冊別與生活情境（問候、能力、時間、居家方位、課表、看診、各國交通、服飾詢價、四季氣候）。
 * - 全面去除高頻套語與重複結尾句，保留 OPEN_QUESTS / OPEN_SHOP / OPEN_THEATER / CLAIM_TEACHER_BONUS 動作連結。
 */

const buildVariant = (variantId, title, speaker, startNode, nodeMap) => {
  const nodes = {};
  for (const [id, def] of Object.entries(nodeMap)) {
    nodes[id] = {
      id,
      speaker,
      en: def.en,
      zh: def.zh,
      options: def.options
    };
  }
  return { variantId, title, startNode, nodes };
};

export const DIALOGUE_VARIANTS = {
  // ── 1. 霧臺國小 (Principal) ──
  school: [
    buildVariant('school_v0', '開學問候與星期課表篇 (Books 1 & 5)', '校長 (Principal)', 'welcome', {
      welcome: {
        en: 'Good morning! Welcome to Wutai Elementary School. What day is today?',
        zh: '早安！歡迎來到霧臺國小。今天是星期幾呢？',
        options: [
          { text_en: "It's Monday! We have English and math class.", text_zh: '今天是星期一！我們有英文課和數學課。', target_id: 'monday_plan' },
          { text_en: "It's Friday! I like PE and music today.", text_zh: '今天是星期五！我喜歡今天的體育課和音樂課。', target_id: 'friday_fun' }
        ]
      },
      monday_plan: {
        en: 'Awesome! Check our Quest Board for five-minute missions and daily stars.',
        zh: '太棒了！去任務公佈欄看看今天的探索委託和星星獎勵吧。',
        options: [
          { text_en: 'Open the Quest Board right now!', text_zh: '馬上開啟任務公佈欄！', action: 'OPEN_QUESTS' },
          { text_en: 'Got it! Off to Monday class!', text_zh: '了解！我去上星期一的課囉！', target_id: 'END' }
        ]
      },
      friday_fun: {
        en: 'PE and music are super fun! Remember to drink warm water after running.',
        zh: '體育和音樂超好玩！跑步完記得多喝溫水喔。',
        options: [
          { text_en: 'Let me check today’s quests first!', text_zh: '我先看看今天的探索任務！', action: 'OPEN_QUESTS' },
          { text_en: 'I have my water bottle ready!', text_zh: '我的水壺已經準備好了！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('school_v1', '年齡問候與能力挑戰篇 (Books 1 & 2)', '校長 (Principal)', 'welcome', {
      welcome: {
        en: 'Hello, young explorer! How old are you, and what can you do?',
        zh: '哈囉，小小探險家！你今年幾歲，又會做什麼呢？',
        options: [
          { text_en: 'I am nine years old. I can read and write!', text_zh: '我九歲了。我會閱讀和寫字！', target_id: 'praise_skill' },
          { text_en: 'I am ten. I can sing, dance, and draw!', text_zh: '我十歲了。我會唱歌、跳舞和畫畫！', target_id: 'talent_cheer' }
        ]
      },
      praise_skill: {
        en: 'Reading and writing are great superpowers! Do you need new pencils or workbooks?',
        zh: '閱讀與寫字是很棒的超能力！你需要新的鉛筆或作業本嗎？',
        options: [
          { text_en: 'Yes, I will check Cloud Leopard Bookstore.', text_zh: '好的，我會去雲豹書局逛逛。', target_id: 'END' },
          { text_en: 'Let me grab a study quest first!', text_zh: '我先接一個學習任務！', action: 'OPEN_QUESTS' }
        ]
      },
      talent_cheer: {
        en: 'What a bright artist and singer! Share your joyful talent across Wutai Town.',
        zh: '真是位閃亮的畫家與歌手！把你的快樂才藝分享到霧臺小鎮吧。',
        options: [
          { text_en: 'I am ready to explore the town!', text_zh: '我準備好探索小鎮了！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('school_v2', '時間作息與現在進行式篇 (Book 4)', '校長 (Principal)', 'welcome', {
      welcome: {
        en: 'Look at the classroom clock! What time is it now?',
        zh: '看看教室的時鐘！現在幾點了呢？',
        options: [
          { text_en: "It's seven thirty! Time for morning reading.", text_zh: '現在七點半！是晨讀時間。', target_id: 'reading_time' },
          { text_en: "It's twelve o'clock! Hurry up, it's lunchtime!", text_zh: '現在十二點！快點，吃午餐時間到了！', target_id: 'lunch_time' }
        ]
      },
      reading_time: {
        en: 'Look around the classroom. What are your classmates doing right now?',
        zh: '看看教室周圍，你的同學們現在正在做什麼呢？',
        options: [
          { text_en: 'They are reading books and writing notes!', text_zh: '他們正在讀書和寫筆記！', target_id: 'END' },
          { text_en: 'Let us check our morning missions!', text_zh: '一起看看早晨探索任務！', action: 'OPEN_QUESTS' }
        ]
      },
      lunch_time: {
        en: 'Enjoy a healthy lunch! Salad, noodles, or fruit will keep you strong.',
        zh: '享用健康的午餐吧！沙拉、湯麵或水果會讓你很有精神。',
        options: [
          { text_en: 'Time to head to Bear Supermarket!', text_zh: '出發去黑熊超市看看！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('school_v3', '上學交通與昨日回憶篇 (Books 7 & 8)', '校長 (Principal)', 'welcome', {
      welcome: {
        en: 'Good morning! How do you go to school every day?',
        zh: '早安！你每天都怎麼來上學的呢？',
        options: [
          { text_en: 'I come to school on foot with my sister.', text_zh: '我和妹妹走路來上學。', target_id: 'walk_praise' },
          { text_en: 'I go to school by bus or by bike.', text_zh: '我搭公車或騎腳踏車來上學。', target_id: 'transit_note' }
        ]
      },
      walk_praise: {
        en: 'Walking in the fresh mountain air is wonderful! Where were you yesterday afternoon?',
        zh: '在清新的山林空氣中散步真棒！昨天下午你在哪裡呢？',
        options: [
          { text_en: 'I was at home. I cleaned my room!', text_zh: '我在家，我打掃了我的房間！', target_id: 'END' },
          { text_en: 'I was at the park with my dog!', text_zh: '我和我的狗在公園！', target_id: 'END' }
        ]
      },
      transit_note: {
        en: 'Remember to wear your helmet on a bike and say hello to the bus driver!',
        zh: '騎腳踏車記得戴安全帽，搭車也要跟司機叔叔打招呼喔！',
        options: [
          { text_en: 'Safety first! See you around campus!', text_zh: '安全第一！校園見！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('school_v4', '失物認領與健康關懷篇 (Book 6)', '校長 (Principal)', 'welcome', {
      welcome: {
        en: 'Wait a minute! Whose green backpack is on the bench?',
        zh: '等一下！長椅上的那個綠色後背包是誰的呢？',
        options: [
          { text_en: "It's my backpack! My workbook is inside.", text_zh: '是我的後背包！我的作業本在裡面。', target_id: 'pack_check' },
          { text_en: 'Maybe it belongs to a friend in PE class.', text_zh: '也許是體育課朋友忘記拿的。', target_id: 'kind_helper' }
        ]
      },
      pack_check: {
        en: 'Keep your backpack, cap, and water bottle safe! Ready for today’s adventure?',
        zh: '收好你的後背包、帽子和水壺！準備好今天的冒險了嗎？',
        options: [
          { text_en: 'Show me today’s Quest Board!', text_zh: '請給我看今天的任務布告欄！', action: 'OPEN_QUESTS' },
          { text_en: 'All packed and ready to go!', text_zh: '打包完成，出發囉！', target_id: 'END' }
        ]
      },
      kind_helper: {
        en: 'You are so helpful! Let us return it to the classroom lost-and-found desk.',
        zh: '你真樂於助人！我們一起把它放回教室失物招領桌吧。',
        options: [
          { text_en: 'Glad to help out at school!', text_zh: '很高興能在學校幫忙！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 2. 雲豹書局 (Manager Leopard) ──
  bookstore: [
    buildVariant('bookstore_v0', '文具顏色識別篇 (Book 1)', '雲豹店長 (Manager Leopard)', 'welcome', {
      welcome: {
        en: "Welcome to Cloud Leopard Bookstore! Look at this desk. What's this?",
        zh: '歡迎光臨雲豹書局！看看這張書桌，這是什麼呢？',
        options: [
          { text_en: "It's a yellow ruler and a blue eraser!", text_zh: '這是一把黃色直尺和一個藍色橡皮擦！', target_id: 'color_quiz' },
          { text_en: "It's a red marker for drawing!", text_zh: '這是一枝畫畫用的紅色麥克筆！', target_id: 'browse_shelf' }
        ]
      },
      color_quiz: {
        en: 'Spot on! We also have white notebooks and black pens on the shelf.',
        zh: '答對了！書架上還有白色筆記本和黑色原子筆喔。',
        options: [
          { text_en: 'Let me pick my stationery supplies!', text_zh: '讓我挑挑看文具用品！', action: 'OPEN_SHOP' },
          { text_en: 'Thanks for showing me the colors!', text_zh: '謝謝店長介紹這些顏色！', target_id: 'END' }
        ]
      },
      browse_shelf: {
        en: 'Red, yellow, blue, and green markers make every art project shine!',
        zh: '紅、黃、藍、綠麥克筆能讓每張美術作品都閃閃發亮！',
        options: [
          { text_en: 'Take me to the stationery counter!', text_zh: '帶我去文具櫃檯挑選吧！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('bookstore_v1', '動物繪本與能力探索篇 (Book 2)', '雲豹店長 (Manager Leopard)', 'welcome', {
      welcome: {
        en: 'Shh, peek at our new animal storybook! Is that a small bird or a big lion?',
        zh: '噓，偷看我們的新動物繪本！那是小鳥還是大獅子呢？',
        options: [
          { text_en: 'It is a big lion! Can it jump and run?', text_zh: '是大獅子！牠會跳和跑嗎？', target_id: 'lion_story' },
          { text_en: 'I see a small fish! Can a fish swim?', text_zh: '我看到一條小魚！魚會游泳嗎？', target_id: 'fish_story' }
        ]
      },
      lion_story: {
        en: 'Yes, it can run fast across the grass! Would you like to take a storybook home?',
        zh: '會的，牠可以在草地上跑得飛快！想帶一本故事書回家讀嗎？',
        options: [
          { text_en: 'Check out the bookstore shelves!', text_zh: '看看書局架上的故事書！', action: 'OPEN_SHOP' },
          { text_en: 'I will tell my little brother this story!', text_zh: '我要講這個故事給弟弟聽！', target_id: 'END' }
        ]
      },
      fish_story: {
        en: 'Yes, it can swim in the clear mountain river! Reading builds your imagination.',
        zh: '會的，牠能在清澈的山溪裡游泳！閱讀能培養豐富的想像力。',
        options: [
          { text_en: 'See the storybooks on sale!', text_zh: '看看有哪些故事書！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('bookstore_v2', '星期與八大學科備貨篇 (Book 5)', '雲豹店長 (Manager Leopard)', 'welcome', {
      welcome: {
        en: 'Busy Tuesday! Do you have math or science class tomorrow?',
        zh: '忙碌的星期二！你明天有數學課還是自然課呢？',
        options: [
          { text_en: 'I have math on Wednesday and science on Thursday!', text_zh: '我星期三有數學課、星期四有自然課！', target_id: 'subject_kit' },
          { text_en: 'I have social studies and art this week.', text_zh: '我這週有社會課和美術課。', target_id: 'art_tip' }
        ]
      },
      subject_kit: {
        en: 'We stocked up on Math Textbooks and Science Explorer Kits just for fifth graders!',
        zh: '我們特別幫五年級進了趣味數學課本和自然科學探索盒喔！',
        options: [
          { text_en: 'Show me the subject textbooks!', text_zh: '帶我看學科課本和探索盒！', action: 'OPEN_SHOP' },
          { text_en: 'I will pack my schoolbag tonight.', text_zh: '我今晚就整理書包。', target_id: 'END' }
        ]
      },
      art_tip: {
        en: 'Drawing maps for social studies is awesome with colorful markers and a clear ruler.',
        zh: '用彩色筆和直尺來畫社會課地圖最棒了。',
        options: [
          { text_en: 'Let me grab markers and a ruler!', text_zh: '來去挑麥克筆和直尺！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('bookstore_v3', '方位介系詞與物主尋物篇 (Books 4 & 6)', '雲豹店長 (Manager Leopard)', 'welcome', {
      welcome: {
        en: "Oh dear, where's my English workbook? Is it under the chair?",
        zh: '哎呀，我的英語作業本在哪裡？在椅子底下嗎？',
        options: [
          { text_en: 'Look! It is on the desk, by the computer!', text_zh: '你看！它在書桌上，電腦旁邊！', target_id: 'found_it' },
          { text_en: 'Wait—whose glasses are on the table?', text_zh: '等一下——桌上的眼鏡是誰的？', target_id: 'glasses_check' }
        ]
      },
      found_it: {
        en: 'Phew, right on the desk! Keeping your study room tidy saves lots of time.',
        zh: '呼，就在書桌上！把書房整理乾淨真的很省時間呢。',
        options: [
          { text_en: 'Need a fresh workbook for home!', text_zh: '我要挑一本新作業本帶回家！', action: 'OPEN_SHOP' },
          { text_en: 'Catch you later at the bookstore!', text_zh: '書局下次見！', target_id: 'END' }
        ]
      },
      glasses_check: {
        en: 'Those are my reading glasses! Thank you for spotting them by the notebook.',
        zh: '那是我的老花閱讀眼鏡！謝謝你在筆記本旁發現它。',
        options: [
          { text_en: 'Happy to help! Have a cozy afternoon!', text_zh: '很樂意幫忙！祝你下午愉快！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('bookstore_v4', '課餘嗜好與昨晚閱讀篇 (Books 7 & 8)', '雲豹店長 (Manager Leopard)', 'welcome', {
      welcome: {
        en: 'What do you do in your free time? Do you surf the Internet or read books?',
        zh: '你空閒時間都做什麼呢？你會上網還是看書？',
        options: [
          { text_en: 'I study English and read in my study room.', text_zh: '我在書房讀英文和看書。', target_id: 'bookworm' },
          { text_en: 'Last night I listened to music and wrote a diary.', text_zh: '昨晚我一邊聽音樂一邊寫日記。', target_id: 'diary_praise' }
        ]
      },
      bookworm: {
        en: 'Great habit! A quiet study desk and a good workbook make learning effortless.',
        zh: '好習慣！安靜的書桌配上一本好作業本，學習起來事半功倍。',
        options: [
          { text_en: 'Browse books and stationery!', text_zh: '瀏覽書局精選商品！', action: 'OPEN_SHOP' }
        ]
      },
      diary_praise: {
        en: 'Writing English sentences before bed is a secret trick used by top students!',
        zh: '睡前寫幾句英文日記可是頂尖學生的秘密法寶喔！',
        options: [
          { text_en: 'Let me pick a new notebook for my diary!', text_zh: '挑一本新筆記本來寫日記！', action: 'OPEN_SHOP' },
          { text_en: 'I will write three sentences tonight!', text_zh: '我今晚要寫三個句子！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 3. 黑熊超市 (Clerk Bear) ──
  supermarket: [
    buildVariant('supermarket_v0', '飢餓口渴與水果點心篇 (Book 3)', '黑熊店員 (Clerk Bear)', 'welcome', {
      welcome: {
        en: 'Ho ho! Welcome! Are you hungry or thirsty after walking around Wutai?',
        zh: '呵呵！歡迎光臨！在霧臺小鎮走了一圈，你肚子餓了還是口渴了呢？',
        options: [
          { text_en: 'I am hungry! Do you have apples or pizza?', text_zh: '我好餓！這裡有蘋果或披薩嗎？', target_id: 'food_pick' },
          { text_en: 'I am thirsty! I want some milk or juice.', text_zh: '我好渴！我想要一些牛奶或果汁。', target_id: 'drink_pick' }
        ]
      },
      food_pick: {
        en: 'We have twenty-five sweet red apples, yellow bananas, and hot cheese pizza!',
        zh: '我們有二十五顆香甜紅蘋果、黃香蕉和熱騰騰起司披薩！',
        options: [
          { text_en: 'Let me check the supermarket shelves!', text_zh: '帶我看看超市貨架！', action: 'OPEN_SHOP' },
          { text_en: 'Yum! My stomach feels full already.', text_zh: '哇，光聽就飽了！', target_id: 'END' }
        ]
      },
      drink_pick: {
        en: 'Cold milk and fresh orange juice are right in the cooler. Would you like some ice cream too?',
        zh: '冰牛奶和鮮榨柳橙汁就在冷藏櫃，想順便來一球冰淇淋嗎？',
        options: [
          { text_en: 'Yes! Take me to the drink aisle!', text_zh: '好呀！去飲料冰品區逛逛！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('supermarket_v1', '早午晚餐健康點餐篇 (Book 6 U3)', '黑熊店員 (Clerk Bear)', 'welcome', {
      welcome: {
        en: 'Hello, chef-in-training! What would you like for lunch or dinner today?',
        zh: '哈囉，小小美食家！今天午餐或晚餐想吃些什麼呢？',
        options: [
          { text_en: "I'd like some bread and salad for lunch!", text_zh: '我午餐想要來點麵包和蔬菜沙拉！', target_id: 'healthy_lunch' },
          { text_en: "I'd like a warm bowl of noodles for dinner.", text_zh: '我晚餐想吃一碗暖暖的湯麵。', target_id: 'dinner_bowl' }
        ]
      },
      healthy_lunch: {
        en: 'Crisp garden salad and soft bakery bread make a balanced lunch!',
        zh: '鮮脆蔬果沙拉配上軟綿全麥麵包，是最均衡的午餐組合！',
        options: [
          { text_en: 'Pick up bread and salad now!', text_zh: '現在就去買麵包和沙拉！', action: 'OPEN_SHOP' },
          { text_en: 'Healthy lunch ideas noted!', text_zh: '記下健康午餐靈感了！', target_id: 'END' }
        ]
      },
      dinner_bowl: {
        en: 'Warm noodles taste amazing on chilly mountain evenings!',
        zh: '在涼涼的山城夜晚吃一碗熱湯麵最幸福了！',
        options: [
          { text_en: 'Grab noodles from the market!', text_zh: '去超市挑碗湯麵吧！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('supermarket_v2', '數字盤點與烘焙甜點篇 (Books 3 & 4)', '黑熊店員 (Clerk Bear)', 'welcome', {
      welcome: {
        en: 'Help me count! I have thirty bananas and forty oranges on the cart!',
        zh: '幫我數一數！推車上有三十根香蕉和四十顆柳橙呢！',
        options: [
          { text_en: 'Whoa! Can I have one banana and some ice cream?', text_zh: '哇！我可以買一根香蕉和冰淇淋嗎？', target_id: 'count_deal' },
          { text_en: 'Thirty plus forty makes seventy fruits!', text_zh: '三十加四十總共有七十顆水果！', target_id: 'math_bear' }
        ]
      },
      count_deal: {
        en: 'Of course! Mango ice cream is super refreshing when it is hot and sunny.',
        zh: '當然可以！大熱天來支芒果冰淇淋最消暑了。',
        options: [
          { text_en: 'See the fruit & dessert counter!', text_zh: '前往水果冰品櫃檯！', action: 'OPEN_SHOP' }
        ]
      },
      math_bear: {
        en: 'What a math whiz! You are sharp with numbers up to one hundred!',
        zh: '真是數學小天才！一百以內的數字都難不倒你！',
        options: [
          { text_en: 'Numbers are easy and fun!', text_zh: '數字超簡單又好玩！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('supermarket_v3', '十二點午餐時間與點心籃篇 (Book 7)', '黑熊店員 (Clerk Bear)', 'welcome', {
      welcome: {
        en: 'Ding-dong! What time do you usually have lunch?',
        zh: '叮咚！你平常都幾點吃午餐呢？',
        options: [
          { text_en: 'I have lunch at twelve o’clock, and do homework at five.', text_zh: '我十二點吃午餐，五點做功課。', target_id: 'routine_meal' },
          { text_en: 'Right now! I want a sandwich and milk.', text_zh: '就是現在！我想要三明治配牛奶。', target_id: 'quick_basket' }
        ]
      },
      routine_meal: {
        en: 'Eating on time keeps your brain sharp for afternoon classes and homework!',
        zh: '準時吃飯能讓下午上課和寫功課更有精神喔！',
        options: [
          { text_en: 'Stock up on snacks for home!', text_zh: '採買點心帶回溫馨的家！', action: 'OPEN_SHOP' },
          { text_en: 'See you after class, Clerk Bear!', text_zh: '下課見，黑熊店員！', target_id: 'END' }
        ]
      },
      quick_basket: {
        en: 'One ham sandwich and a bottle of cold milk coming right up!',
        zh: '一份火腿三明治和一瓶冰牛奶馬上為您準備！',
        options: [
          { text_en: 'Pick them up in the store!', text_zh: '進超市把美食帶走！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('supermarket_v4', '價格詢問與購物中心見聞篇 (Book 8)', '黑熊店員 (Clerk Bear)', 'welcome', {
      welcome: {
        en: 'Welcome back! How much is a sandwich or pizza slice today?',
        zh: '歡迎回來！猜猜看今天的三明治或起司披薩多少錢？',
        options: [
          { text_en: 'The sandwich is thirty coins, and pizza is forty-five!', text_zh: '三明治三十金幣，披薩四十五金幣！', target_id: 'price_pro' },
          { text_en: 'I was at the restaurant yesterday, so today I cook at home!', text_zh: '我昨天去餐廳吃，今天想買食材回家煮！', target_id: 'home_cook' }
        ]
      },
      price_pro: {
        en: 'You know every price tag by heart! Ready to fill your kitchen fridge?',
        zh: '每個價錢你都背起來了呢！準備好塞滿家裡的冰箱了嗎？',
        options: [
          { text_en: 'Check out the fresh groceries!', text_zh: '逛逛生鮮美食區！', action: 'OPEN_SHOP' }
        ]
      },
      home_cook: {
        en: 'Home-cooked meals in the kitchen are the best! Grab some bread, salad, and noodles.',
        zh: '在家裡廚房親手做的料理最棒了！帶些麵包、沙拉和湯麵回去吧。',
        options: [
          { text_en: 'Take me to the food shelves!', text_zh: '帶我去挑選食材！', action: 'OPEN_SHOP' },
          { text_en: 'Dinner tonight will be delicious!', text_zh: '今晚的晚餐一定超美味！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 4. 飛鼠公園 (Elder Squirrel) ──
  park: [
    buildVariant('park_v0', '天氣觀察與風箏晴雨傘篇 (Book 3 U1)', '飛鼠長老 (Elder Squirrel)', 'welcome', {
      welcome: {
        en: 'Whew, feel that breeze! How is the weather in Wutai today?',
        zh: '呼，吹吹這陣山風！今天霧臺的天氣如何呢？',
        options: [
          { text_en: "It's warm and windy! Let's fly a kite!", text_zh: '既溫暖又有風！我們來放風箏吧！', target_id: 'windy_kite' },
          { text_en: "It's cloudy and rainy! Do you have an umbrella?", text_zh: '多雲又下雨！你有帶雨傘嗎？', target_id: 'rainy_umbrella' }
        ]
      },
      windy_kite: {
        en: 'A rainbow kite dances high in the windy sky! Visit my Park Kiosk to pick one up.',
        zh: '彩虹風箏會在有風的天空高高飛舞喔！來我的公園小舖挑一隻吧。',
        options: [
          { text_en: 'Browse the Park Eco Kiosk!', text_zh: '逛逛飛鼠公園生態小舖！', action: 'OPEN_SHOP' },
          { text_en: 'Watch the kites soar above the trees!', text_zh: '看風箏在大樹上方高飛！', target_id: 'END' }
        ]
      },
      rainy_umbrella: {
        en: 'A cute frog umbrella keeps your head dry when raindrops fall!',
        zh: '下雨天有一把小青蛙雨傘就不會淋濕啦！',
        options: [
          { text_en: 'Pick up an umbrella at the kiosk!', text_zh: '去公園小舖買把雨傘！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('park_v1', '公園寵物與小動物能力篇 (Book 2)', '飛鼠長老 (Elder Squirrel)', 'welcome', {
      welcome: {
        en: 'Look near that big tree! Is that a small cat or a playful dog?',
        zh: '看那棵大樹附近！那是一隻小貓還是愛玩的小狗？',
        options: [
          { text_en: 'It is a cute dog! It can jump and run!', text_zh: '是可愛的小狗！牠會跳也會跑！', target_id: 'pet_love' },
          { text_en: 'Look up! Two birds can sing in the tree.', text_zh: '往上看！兩隻小鳥在樹上唱歌。', target_id: 'bird_song' }
        ]
      },
      pet_love: {
        en: 'I walked my dog here last night too! We even have lucky pet collars at the park.',
        zh: '我昨晚也帶狗狗來這裡散步呢！公園小舖還有可愛的寵物小鈴項圈喔。',
        options: [
          { text_en: 'See pet accessories at the park!', text_zh: '去公園小舖看看寵物用品！', action: 'OPEN_SHOP' },
          { text_en: 'Dogs and cats are great friends!', text_zh: '狗狗和貓咪都是好朋友！', target_id: 'END' }
        ]
      },
      bird_song: {
        en: 'Listen to the mountain birds! Nature sings its own music class every morning.',
        zh: '聽聽大武山的小鳥唱歌！大自然每天早上都在上音樂課呢。',
        options: [
          { text_en: 'Enjoy the peaceful forest song!', text_zh: '享受寧靜的森林樂章！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('park_v2', '社區地圖與野生動物清點篇 (Book 5)', '飛鼠長老 (Elder Squirrel)', 'welcome', {
      welcome: {
        en: 'Look at the town map! Where is Flying Squirrel Park?',
        zh: '看看小鎮地圖！飛鼠公園在哪條路上呢？',
        options: [
          { text_en: 'It is on Green Street, near the zoo animals!', text_zh: '它在綠街上，靠近野生動物區！', target_id: 'animal_count' },
          { text_en: 'I want to visit the library and museum next.', text_zh: '我待會還想去圖書館和博物館。', target_id: 'map_guide' }
        ]
      },
      animal_count: {
        en: 'How many turtles, zebras, and koalas can you spot on our park sign?',
        zh: '你在公園看板上能找到幾隻烏龜、斑馬和無尾熊呢？',
        options: [
          { text_en: 'There are three turtles and one koala!', text_zh: '有三隻烏龜和一隻無尾熊！', target_id: 'END' },
          { text_en: 'Check out nature items at the kiosk!', text_zh: '看看公園小舖的生態紀念品！', action: 'OPEN_SHOP' }
        ]
      },
      map_guide: {
        en: 'From here, walk west past the bank and post office to reach the school!',
        zh: '從這裡往西走，經過銀行和郵局就能抵達學校囉！',
        options: [
          { text_en: 'Got the directions! Off I go!', text_zh: '記住方向了！出發！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('park_v3', '週末運動與戶外休閒篇 (Book 7 U3)', '飛鼠長老 (Elder Squirrel)', 'welcome', {
      welcome: {
        en: 'What do you do on weekends? Do you go jogging or play basketball?',
        zh: '你週末都做什麼運動？去慢跑還是打籃球呢？',
        options: [
          { text_en: 'I play basketball and ride a bike!', text_zh: '我會打籃球和騎腳踏車！', target_id: 'sports_gear' },
          { text_en: 'I go jogging with my father on Saturday.', text_zh: '我星期六會跟爸爸去慢跑。', target_id: 'jog_club' }
        ]
      },
      sports_gear: {
        en: 'Great stamina! Grab a Wutai Basketball or Sunny Sports Cap at our kiosk!',
        zh: '體力真好！來我們小舖挑顆部落熱血籃球或遮陽鴨舌帽吧！',
        options: [
          { text_en: 'Check out sports gear at the kiosk!', text_zh: '去看看運動裝備！', action: 'OPEN_SHOP' }
        ]
      },
      jog_club: {
        en: 'Jogging along the mountain trail makes your legs strong and your heart happy.',
        zh: '沿著山林步道慢跑能讓雙腿強壯、心情飛揚喔！',
        options: [
          { text_en: 'See you on the trail this weekend!', text_zh: '週末步道見！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('park_v4', '四季氣候與最愛季節篇 (Book 8 U4)', '飛鼠長老 (Elder Squirrel)', 'welcome', {
      welcome: {
        en: 'Spring, summer, fall, and winter! What is your favorite season?',
        zh: '春、夏、秋、冬！你最喜歡哪一個季節呢？',
        options: [
          { text_en: 'My favorite season is fall! It is cool and dry.', text_zh: '我最喜歡秋天！天氣涼爽又乾燥。', target_id: 'season_badge' },
          { text_en: 'I love winter! Sometimes the peaks look foggy or snowy.', text_zh: '我喜歡冬天！有時山頂會起霧或下雪。', target_id: 'winter_tips' }
        ]
      },
      season_badge: {
        en: 'Fall leaves look magical in Wutai! Collect our Four Seasons Emblem to celebrate!',
        zh: '霧臺秋天的落葉美極了！收藏一枚大武山四季紀念徽章吧！',
        options: [
          { text_en: 'Collect the Four Seasons Emblem!', text_zh: '收藏四季紀念徽章！', action: 'OPEN_SHOP' },
          { text_en: 'Fall breezes feel amazing!', text_zh: '秋風吹起來真舒服！', target_id: 'END' }
        ]
      },
      winter_tips: {
        en: 'When it is foggy and cold in winter, wear a warm coat from the Gathering Hall!',
        zh: '冬天起霧又寒冷時，記得去集會所穿上一件保暖毛呢外套喔！',
        options: [
          { text_en: 'Bundle up and stay warm!', text_zh: '穿暖暖的才不會著涼！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 5. 霧臺客運站 (Station Master Eagle) ──
  station: [
    buildVariant('station_v0', '八大交通工具大集合篇 (Book 7 U2)', '雄鷹站長 (Station Master Eagle)', 'welcome', {
      welcome: {
        en: 'All aboard! How do you travel around Taiwan—by bus, by train, or by metro?',
        zh: '準備發車！你在台灣各地旅行都搭公車、火車還是捷運呢？',
        options: [
          { text_en: 'I go by bus in Wutai, and by metro in the city!', text_zh: '在霧臺我搭公車，進城市我搭捷運！', target_id: 'transit_pass' },
          { text_en: 'My uncle goes by scooter, and my mom drives a car.', text_zh: '我叔叔騎機車，媽媽開汽車。', target_id: 'road_safety' }
        ]
      },
      transit_pass: {
        en: 'Smart traveler! We sell Bus Tickets, Metro Easy Cards, and Express Train Tickets right here.',
        zh: '聰明的旅人！這裡有客運票、捷運悠遊卡和快線火車聯票喔。',
        options: [
          { text_en: 'Open the Ticket Counter!', text_zh: '開啟車站售票櫃檯！', action: 'OPEN_SHOP' },
          { text_en: 'Ready for my next city adventure!', text_zh: '準備好下一趟城市之旅！', target_id: 'END' }
        ]
      },
      road_safety: {
        en: 'Scooters, taxis, cars, and bikes all share the road! Stay alert and ring your bike bell.',
        zh: '機車、計程車、汽車和腳踏車共用道路！隨時注意路況並按單車鈴提醒。',
        options: [
          { text_en: 'Check out bells and tickets!', text_zh: '去看看單車鈴與車票！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('station_v1', '世界各國明信片交換篇 (Book 7 U1)', '雄鷹站長 (Station Master Eagle)', 'welcome', {
      welcome: {
        en: 'Look at our international mailbag! Where are your pen pals from?',
        zh: '看看我們的國際郵袋！你的筆友們都來自哪個國家呢？',
        options: [
          { text_en: 'One is from Japan, and one is from the UK!', text_zh: '一位來自日本，一位來自英國！', target_id: 'country_cards' },
          { text_en: 'I am from Taiwan! My friend is from the USA or India.', text_zh: '我來自台灣！我的朋友來自美國或印度。', target_id: 'australia_spain' }
        ]
      },
      country_cards: {
        en: 'Japan and the UK are wonderful! Collect postcards from around the world at our counter.',
        zh: '日本和英國都很棒！來我們櫃檯收集世界各地的風景明信片吧。',
        options: [
          { text_en: 'Browse world postcards!', text_zh: '瀏覽各國明信片！', action: 'OPEN_SHOP' },
          { text_en: 'I love learning country names!', text_zh: '我最喜歡學各國的英文名稱！', target_id: 'END' }
        ]
      },
      australia_spain: {
        en: 'From Taiwan to India, Singapore, Australia, Spain, and the USA—English connects us all!',
        zh: '從台灣到印度、新加坡、澳洲、西班牙與美國——英語把全世界都連在一起了！',
        options: [
          { text_en: 'Collect a travel postcard!', text_zh: '收藏一張旅遊明信片！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('station_v2', '火車時刻與準時出發篇 (Book 4 U1)', '雄鷹站長 (Station Master Eagle)', 'welcome', {
      welcome: {
        en: 'Check your watch! What time is the next bus down the mountain?',
        zh: '看看手錶！下一班下山的客運是幾點呢？',
        options: [
          { text_en: "It's eight thirty-five! Hurry up, don't be late!", text_zh: '是八點三十五分！快一點，別遲到了！', target_id: 'on_time' },
          { text_en: "It's twelve fifty-five. We still have ten minutes!", text_zh: '是十二點五十五分，我們還有十分鐘！', target_id: 'relax_wait' }
        ]
      },
      on_time: {
        en: 'Right on time! Grab your ticket before the bus doors close.',
        zh: '時間剛剛好！趁車門還沒關上快去買票吧。',
        options: [
          { text_en: 'Buy a ticket at the counter!', text_zh: '去櫃檯買車票！', action: 'OPEN_SHOP' }
        ]
      },
      relax_wait: {
        en: 'Plenty of time! Enjoy the valley breeze while waiting on the bench.',
        zh: '時間很充裕呢！坐在長椅上吹吹山谷微風吧。',
        options: [
          { text_en: 'Have a smooth trip, Station Master!', text_zh: '祝行車平安，站長！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('station_v3', '家人團聚與職業認識篇 (Book 2 U3/U4)', '雄鷹站長 (Station Master Eagle)', 'welcome', {
      welcome: {
        en: 'Look at the family greeting each other on the platform! Who is he?',
        zh: '看看月台上團聚的家人！請問那位高個子先生是誰？',
        options: [
          { text_en: 'He is my grandfather! Is that man a bus driver?', text_zh: '他是我阿公！那位先生是公車司機嗎？', target_id: 'driver_chat' },
          { text_en: 'She is my grandmother, and my uncle is a cook!', text_zh: '那是我阿嬤，我叔叔是一位廚師！', target_id: 'family_warmth' }
        ]
      },
      driver_chat: {
        en: 'Yes, he is! Our bus drivers safely carry students, teachers, and nurses every day.',
        zh: '沒錯，他是司機！我們的客運司機每天平安接送學生、老師與護理師呢。',
        options: [
          { text_en: 'Pick up a ticket for a family trip!', text_zh: '買張全家出遊的車票！', action: 'OPEN_SHOP' },
          { text_en: 'Thank you to every helpful driver!', text_zh: '謝謝每一位辛苦的司機！', target_id: 'END' }
        ]
      },
      family_warmth: {
        en: 'How sweet! Visiting grandfather and grandmother on weekends is the best.',
        zh: '真溫馨！週末搭車去探望阿公阿嬤最幸福了。',
        options: [
          { text_en: 'Family visits are my favorite!', text_zh: '拜訪家人是我最喜歡的事！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('station_v4', '昨日旅程與週末地點回憶篇 (Book 8 U1/U2)', '雄鷹站長 (Station Master Eagle)', 'welcome', {
      welcome: {
        en: 'Welcome back, traveler! Where were you yesterday afternoon?',
        zh: '歡迎回來，小旅人！昨天下午你去哪裡玩了呢？',
        options: [
          { text_en: 'I was at the zoo! I rode the metro there.', text_zh: '我昨天在動物園！我搭捷運去的。', target_id: 'zoo_trip' },
          { text_en: 'I was at the mall and a restaurant with my family.', text_zh: '我和家人在購物中心和餐廳！', target_id: 'mall_trip' }
        ]
      },
      zoo_trip: {
        en: 'How exciting! Did you see elephants, giraffes, and horses at the zoo?',
        zh: '好精彩！你在動物園看到大象、長頸鹿和馬了嗎？',
        options: [
          { text_en: 'Grab a postcard souvenir here!', text_zh: '在車站買張旅遊明信片作紀念！', action: 'OPEN_SHOP' }
        ]
      },
      mall_trip: {
        en: 'Sounds like a relaxing weekend! Take a bus ticket home anytime.',
        zh: '聽起來是個輕鬆的週末！隨時可以來買客運票回家喔。',
        options: [
          { text_en: 'Catch the next bus home!', text_zh: '搭下一班公車回家！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 6. 貓頭鷹診所 (Dr. Owl) ──
  clinic: [
    buildVariant('clinic_v0', '感冒看診與症狀英語篇 (Book 6 U2)', '貓頭鷹醫師 (Dr. Owl)', 'welcome', {
      welcome: {
        en: 'Hoo-hoo, step inside! What is wrong? Do you have a fever or a sore throat?',
        zh: '呼呼，請進！身體哪裡不舒服呢？有發燒還是喉嚨痛嗎？',
        options: [
          { text_en: 'I have a sore throat and a runny nose.', text_zh: '我喉嚨痛而且有點流鼻水。', target_id: 'throat_care' },
          { text_en: 'My friend has a headache and a fever.', text_zh: '我朋友頭痛又發燒。', target_id: 'fever_care' }
        ]
      },
      throat_care: {
        en: 'Drink warm herbal tea and try a mint throat lozenge. You will feel better soon!',
        zh: '喝點暖暖的草本茶，再含一顆薄荷潤喉糖，很快就會好起來喔！',
        options: [
          { text_en: 'Visit the clinic health counter!', text_zh: '前往診所保健櫃檯！', action: 'OPEN_SHOP' },
          { text_en: 'I will rest and drink warm water!', text_zh: '我會好好休息並多喝溫水！', target_id: 'END' }
        ]
      },
      fever_care: {
        en: 'Check the temperature with a digital thermometer and put on a cooling patch!',
        zh: '用體溫計量一下體溫，再貼上退熱冰冰貼降溫吧！',
        options: [
          { text_en: 'Pick up a thermometer & patch!', text_zh: '去拿體溫計和退熱貼！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('clinic_v1', '身體部位疼痛表達篇 (Book 6 U1)', '貓頭鷹醫師 (Dr. Owl)', 'welcome', {
      welcome: {
        en: 'Careful! Did you trip while playing soccer? Which part hurts?',
        zh: '小心！踢足球跌倒了嗎？哪個部位會痛呢？',
        options: [
          { text_en: 'My foot and my legs hurt a little.', text_zh: '我的腳和雙腿有一點痛。', target_id: 'foot_bandage' },
          { text_en: 'My hands hurt! Can you give me a hand?', text_zh: '我的手擦傷痛痛的！能幫個忙嗎？', target_id: 'hand_bandage' }
        ]
      },
      foot_bandage: {
        en: 'Let us clean it gently and rest your feet. No running until tomorrow!',
        zh: '我們輕輕消毒包紮，讓雙腳休息一下，明天前先別跑步喔！',
        options: [
          { text_en: 'Grab a cute Animal Band-Aid!', text_zh: '去拿可愛的小動物 OK 繃！', action: 'OPEN_SHOP' }
        ]
      },
      hand_bandage: {
        en: 'Of course! Wash your hands with clean water first, then put on a soft band-aid.',
        zh: '當然！先用清水把手洗乾淨，再貼上柔軟的 OK 繃。',
        options: [
          { text_en: 'Pick up Band-Aids at the clinic!', text_zh: '到診所櫃檯領取 OK 繃！', action: 'OPEN_SHOP' },
          { text_en: 'Hands feel much better already!', text_zh: '手舒服多囉！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('clinic_v2', '早睡早起與淋浴刷牙篇 (Book 7 U4)', '貓頭鷹醫師 (Dr. Owl)', 'welcome', {
      welcome: {
        en: 'Healthy routines keep doctors away! What time do you get up and go to bed?',
        zh: '健康作息讓生病遠離你！你都幾點起床、幾點睡覺呢？',
        options: [
          { text_en: 'I get up at six thirty and go to bed at nine thirty!', text_zh: '我六點半起床，九點半就上床睡覺！', target_id: 'sleep_star' },
          { text_en: 'I take a shower at eight and brush my teeth!', text_zh: '我八點淋浴洗澡並刷牙！', target_id: 'tooth_star' }
        ]
      },
      sleep_star: {
        en: 'Nine hours of sleep makes your eyes bright and your brain ready for school!',
        zh: '睡飽九小時會讓你眼睛亮晶晶、上課充滿活力！',
        options: [
          { text_en: 'Check out clinic wellness gear!', text_zh: '看看診所保健小物！', action: 'OPEN_SHOP' },
          { text_en: 'Early to bed tonight!', text_zh: '今晚也要早點睡！', target_id: 'END' }
        ]
      },
      tooth_star: {
        en: 'Brushing every night stops toothaches before they ever start!',
        zh: '每天睡前刷牙能有效預防牙痛喔！',
        options: [
          { text_en: 'Grab a Clean Toothbrush Set!', text_zh: '買組潔牙保健旅行組！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('clinic_v3', '醫生護理師職業問答篇 (Book 2 U4)', '貓頭鷹醫師 (Dr. Owl)', 'welcome', {
      welcome: {
        en: 'Welcome to our clinic team! Look at that chart—am I a doctor or a cook?',
        zh: '歡迎來到診所團隊！看這張圖表——我是醫生還是廚師呢？',
        options: [
          { text_en: 'You are a wise doctor! And is she a nurse?', text_zh: '你是聰明的醫生！那位小姐是護理師嗎？', target_id: 'team_intro' },
          { text_en: 'Do doctors and nurses work at the hospital too?', text_zh: '醫生和護理師也在大醫院工作嗎？', target_id: 'hospital_info' }
        ]
      },
      team_intro: {
        en: 'Yes, she is! Together we care for every student, teacher, and elder in Wutai.',
        zh: '沒錯，她是護理師！我們一起守護霧臺的每位學生、老師和長輩。',
        options: [
          { text_en: 'Browse health items at the clinic!', text_zh: '看看診所健康道具！', action: 'OPEN_SHOP' }
        ]
      },
      hospital_info: {
        en: 'That is right! Clinics and hospitals keep communities strong and safe.',
        zh: '正是如此！診所與醫院讓整個社區都強壯又安心。',
        options: [
          { text_en: 'Maybe I can be a doctor someday!', text_zh: '說不定我以後也想當醫生！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('clinic_v4', '情緒疲勞與補充水分篇 (Books 3 & 6)', '貓頭鷹醫師 (Dr. Owl)', 'welcome', {
      welcome: {
        en: 'How do you feel right now? Are you tired, sick, or full of energy?',
        zh: '你現在感覺如何？是累了、不舒服，還是活力滿滿呢？',
        options: [
          { text_en: 'A little tired, and my stomach feels hungry.', text_zh: '有一點累，而且肚子有點餓。', target_id: 'eat_rest' },
          { text_en: 'I have a stomachache from eating too fast!', text_zh: '我吃太快有點胃痛！', target_id: 'slow_eat' }
        ]
      },
      eat_rest: {
        en: 'Carry a Healthy Water Bottle, eat warm meals slowly, and stretch your arms!',
        zh: '帶個健康大水壺、慢慢吃溫熱的食物，再伸伸懶腰吧！',
        options: [
          { text_en: 'Get a water bottle or herbal tea!', text_zh: '挑選大水壺或暖喉茶！', action: 'OPEN_SHOP' }
        ]
      },
      slow_eat: {
        en: 'Chew slowly and sip warm water. Rest in your living room for ten minutes!',
        zh: '細嚼慢嚥並喝點溫水，回客廳休息十分鐘就好多了！',
        options: [
          { text_en: 'Slow and steady from now on!', text_zh: '以後我會慢慢吃的！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 7. 百步蛇集會所 (Stylist Lily) ──
  plaza: [
    buildVariant('plaza_v0', '服飾單複數與價錢詢問篇 (Book 8 U3)', '百合設計師 (Stylist Lily)', 'welcome', {
      welcome: {
        en: 'Welcome to my studio! Look at these tribal clothes. How much is the jacket?',
        zh: '歡迎來到我的服飾工坊！看看這些部落服裝，這件夾克多少錢呢？',
        options: [
          { text_en: "It's eighty-five dollars! How much are the skirts?", text_zh: '這件八十五元！那裙子多少錢呢？', target_id: 'price_list' },
          { text_en: 'I like that warm coat and T-shirt!', text_zh: '我喜歡那件保暖外套和 T 恤！', target_id: 'try_on' }
        ]
      },
      price_list: {
        en: 'Our woven skirts are seventy-five coins, and winter coats are ninety! Very fair prices.',
        zh: '我們的織紋百摺裙七十五金幣、冬日大衣九十金幣，非常實惠喔！',
        options: [
          { text_en: 'Try on outfits in the studio shop!', text_zh: '進工坊商店試穿挑選！', action: 'OPEN_SHOP' },
          { text_en: 'The geometric embroidery is gorgeous!', text_zh: '幾何刺繡花紋太美了！', target_id: 'END' }
        ]
      },
      try_on: {
        en: 'That T-shirt and coat look super sharp on you! Come pick your favorite style.',
        zh: '那件 T 恤和外套穿在你身上一定超帥氣！來選你最愛的款式吧。',
        options: [
          { text_en: 'Open the Plaza Boutique!', text_zh: '開啟集會所服飾精品店！', action: 'OPEN_SHOP' }
        ]
      }
    }),
    buildVariant('plaza_v1', '身高特徵與百合色彩美學篇 (Books 1 & 2)', '百合設計師 (Stylist Lily)', 'welcome', {
      welcome: {
        en: 'Sabau! Look at the white lily badge and seven-color beads. What colors do you see?',
        zh: 'Sabau！看看純潔百合徽章和七彩琉璃珠，你看到了什麼顏色？',
        options: [
          { text_en: 'I see white, red, yellow, blue, and green!', text_zh: '我看到白、紅、黃、藍和綠色！', target_id: 'color_craft' },
          { text_en: 'Is my tall brother able to wear the hunter cap?', text_zh: '我高個子的哥哥可以戴獵人帥氣帽嗎？', target_id: 'cap_fit' }
        ]
      },
      color_craft: {
        en: 'Each bead color carries a Rukai story of courage, wisdom, and peace!',
        zh: '每一顆琉璃珠的顏色都承載著魯凱族勇氣、智慧與平安的故事！',
        options: [
          { text_en: 'Collect traditional beads and badges!', text_zh: '收藏琉璃珠與百合徽章！', action: 'OPEN_SHOP' }
        ]
      },
      cap_fit: {
        en: 'Whether tall or short, everyone looks proud in a traditional cap or lily crown!',
        zh: '不管是高是矮，戴上傳統獵人帽或百合花冠都英氣十足呢！',
        options: [
          { text_en: 'Browse hats and headdresses!', text_zh: '逛逛帽飾專區！', action: 'OPEN_SHOP' },
          { text_en: 'Rukai culture is truly inspiring!', text_zh: '魯凱族文化真是令人感動！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('plaza_v2', '物主代名詞與穿搭配件篇 (Book 6 U4)', '百合設計師 (Stylist Lily)', 'welcome', {
      welcome: {
        en: 'Look at the display stand! Whose eagle feather headdress is that?',
        zh: '看看展示架！那頂熊鷹羽毛頭飾是誰的呀？',
        options: [
          { text_en: "It's the brave warrior's headdress! And whose cap is this?", text_zh: '是勇敢獵人的頭飾！那這頂帽子是誰的？', target_id: 'whose_items' },
          { text_en: 'Are those glass beads yours, Stylist Lily?', text_zh: '那些琉璃珠項鍊是百合設計師妳的嗎？', target_id: 'lily_beads' }
        ]
      },
      whose_items: {
        en: 'That hunter cap can be yours today! Every piece tells a proud mountain story.',
        zh: '這頂獵人帽今天就能成為你的收藏！每件作品都訴說著山林的故事。',
        options: [
          { text_en: 'View all cultural treasures!', text_zh: '查看全部部落珍寶！', action: 'OPEN_SHOP' }
        ]
      },
      lily_beads: {
        en: 'They belong to our whole community—crafted to pass down honor to young explorers.',
        zh: '它們屬於整個部落——用來將榮譽傳承給年輕探險家們。',
        options: [
          { text_en: 'Thank you for preserving our heritage!', text_zh: '謝謝守護並傳承部落文化！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('plaza_v3', '週末慶典與歌唱舞蹈篇 (Books 2 & 5)', '百合設計師 (Stylist Lily)', 'welcome', {
      welcome: {
        en: 'Saturday night is our big celebration at the Gathering Hall! Can you dance and sing?',
        zh: '星期六晚上集會所有盛大慶典喔！你會跳舞和唱歌嗎？',
        options: [
          { text_en: 'Yes, I can! Let us dance in traditional clothes.', text_zh: '我會！我們穿傳統服飾一起跳舞吧。', target_id: 'festival_ready' },
          { text_en: 'I prefer drawing totems and admiring sacred urns.', text_zh: '我比較喜歡畫百步蛇圖騰和欣賞陶甕。', target_id: 'art_appreciation' }
        ]
      },
      festival_ready: {
        en: 'Put on a totem T-shirt or woven skirt and join the joyful circle dance!',
        zh: '換上圖騰 T 恤或織紋裙，加入歡樂的圍舞行列吧！',
        options: [
          { text_en: 'Pick an outfit for Saturday night!', text_zh: '挑選星期六慶典服裝！', action: 'OPEN_SHOP' }
        ]
      },
      art_appreciation: {
        en: 'Notice the diamond triangles on the pottery urn—art and heritage live together here.',
        zh: '仔細看陶甕上的菱形百步蛇紋——藝術與傳承在這裡合而為一。',
        options: [
          { text_en: 'See cultural relics in the shop!', text_zh: '進店欣賞文化文物！', action: 'OPEN_SHOP' },
          { text_en: 'I will sketch those diamond patterns!', text_zh: '我要把菱形圖騰畫下來！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('plaza_v4', '文物陳列方位對話篇 (Book 4 U4)', '百合設計師 (Stylist Lily)', 'welcome', {
      welcome: {
        en: 'Welcome inside! Can you find where the sacred pottery urn is placed?',
        zh: '歡迎進來！你能找到神聖排灣陶甕擺在哪裡嗎？',
        options: [
          { text_en: 'It is on the shelf, by the carved ceremonial knife!', text_zh: '它在架子上，就在雕花禮刀旁邊！', target_id: 'spot_on' },
          { text_en: 'Look! The lily badges are inside the wooden box.', text_zh: '你看！百合紀念章放在木盒子裡面。', target_id: 'box_badges' }
        ]
      },
      spot_on: {
        en: 'Sharp eyes! Every treasure has its special spot in our Gathering Hall.',
        zh: '好眼力！集會所裡的每件寶物都有自己專屬的位置呢。',
        options: [
          { text_en: 'Inspect the hall collection!', text_zh: '逛逛集會所典藏！', action: 'OPEN_SHOP' }
        ]
      },
      box_badges: {
        en: 'Yes, safely kept inside the box! Feel free to collect one for your backpack.',
        zh: '沒錯，妥善收藏在木盒裡！歡迎挑選一枚放進背包喔。',
        options: [
          { text_en: 'Collect a badge or treasure!', text_zh: '收藏紀念章或寶物！', action: 'OPEN_SHOP' },
          { text_en: 'I love learning prepositions in real life!', text_zh: '在生活場景練習方位詞真好玩！', target_id: 'END' }
        ]
      }
    })
  ],

  // ── 8. 黑熊巨幕影城 (Bear & Boar Ticket Clerk) ──
  cinema: [
    buildVariant('cinema_v0', '昨日看電影與過去式篇 (Book 8 U1/U2)', '黑熊與野豬售票員', 'welcome', {
      welcome: {
        en: 'Welcome to Bear Cinema! Were you at the movie theater yesterday?',
        zh: '歡迎來到黑熊巨幕影城！你昨天有來電影院嗎？',
        options: [
          { text_en: 'No, I wasn’t. I watched videos at home last night!', text_zh: '沒有耶，我昨晚在家看影片！', target_id: 'tonight_show' },
          { text_en: 'Yes, I was! What did you do last night?', text_zh: '有喔！那你昨晚做什麼呢？', target_id: 'boar_night' }
        ]
      },
      tonight_show: {
        en: 'Today we are showing awesome 3D adventure films and English song clips!',
        zh: '今天我們正熱映精彩 3D 冒險電影和英語歌謠微電影喔！',
        options: [
          { text_en: 'Check today’s movie showtimes!', text_zh: '查看影城熱映時刻表！', action: 'OPEN_THEATER' },
          { text_en: 'Grab popcorn & movie tickets!', text_zh: '買爆米花和電影票！', action: 'OPEN_SHOP' }
        ]
      },
      boar_night: {
        en: 'Last night I popped buttery popcorn and cleaned every seat for today’s show!',
        zh: '昨晚我烤了香濃奶油爆米花，還把影廳每個座位都打掃乾淨喔！',
        options: [
          { text_en: 'Watch a clip in the theater!', text_zh: '進影廳看一段精彩短片！', action: 'OPEN_THEATER' },
          { text_en: 'What a hardworking team!', text_zh: '真是認真的影城團隊！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('cinema_v1', '週末片單與科目興趣篇 (Books 5 & 7)', '黑熊與野豬售票員', 'welcome', {
      welcome: {
        en: 'Happy weekend! Do you enjoy music films, animal documentaries, or English stories?',
        zh: '週末快樂！你喜歡音樂片、動物紀錄片還是英語故事電影呢？',
        options: [
          { text_en: 'I love animal movies with lions and elephants!', text_zh: '我喜歡有獅子和大象的動物電影！', target_id: 'animal_film' },
          { text_en: 'I want to watch an English song video!', text_zh: '我想看英語歌謠影片！', target_id: 'song_film' }
        ]
      },
      animal_film: {
        en: 'We have a brand-new Animal Hero Poster and Weekend Family Pass ready!',
        zh: '我們剛好有全新的動物英雄電影海報和週末親子觀影套票！',
        options: [
          { text_en: 'Open the Cinema Snack & Ticket Shop!', text_zh: '前往影城票務與點心舖！', action: 'OPEN_SHOP' }
        ]
      },
      song_film: {
        en: 'Step right into our 16:9 Mini Theater and sing along in English!',
        zh: '馬上走進我們的 16:9 迷你影廳，一起大聲唱英語歌謠吧！',
        options: [
          { text_en: 'Enter the Theater Screen!', text_zh: '進入大銀幕影廳！', action: 'OPEN_THEATER' }
        ]
      }
    }),
    buildVariant('cinema_v2', '爆米花與冰汽水點餐篇 (Books 3 & 7)', '黑熊與野豬售票員', 'welcome', {
      welcome: {
        en: 'Smells delicious, right? Would you like some butter popcorn or cold soda?',
        zh: '聞起來好香對吧？你想來點奶油爆米花還是冰涼汽水呢？',
        options: [
          { text_en: "I'd like popcorn and a cold soda, please!", text_zh: '我想要爆米花和一杯冰汽水！', target_id: 'combo_ready' },
          { text_en: 'No, thank you! Just show me the movies.', text_zh: '不用了謝謝！直接帶我看電影介紹吧。', target_id: 'movie_preview' }
        ]
      },
      combo_ready: {
        en: 'Coming right up! Sweet, salty, and super crunchy for the big screen!',
        zh: '馬上為您準備！又香又脆最適合配大銀幕了！',
        options: [
          { text_en: 'Order at the Cinema Counter!', text_zh: '到影城櫃檯點餐！', action: 'OPEN_SHOP' }
        ]
      },
      movie_preview: {
        en: 'No problem! Check out the movie hall lineup anytime you are ready.',
        zh: '沒問題！隨時都可以打開時刻表選片觀賞喔。',
        options: [
          { text_en: 'Browse the Theater Showtimes!', text_zh: '瀏覽影廳時刻表！', action: 'OPEN_THEATER' },
          { text_en: 'Maybe after dinner!', text_zh: '吃飽飯再來看！', target_id: 'END' }
        ]
      }
    }),
    buildVariant('cinema_v3', '3D 眼鏡認領與禮儀篇 (Book 6 U4)', '黑熊與野豬售票員', 'welcome', {
      welcome: {
        en: 'Hold on! Whose 3D glasses are these on the counter?',
        zh: '等一下！櫃檯上這副 3D 眼鏡是誰的呢？',
        options: [
          { text_en: 'They might be yours! Can I buy my own pair?', text_zh: '可能是店員的！我可以買一副自己的嗎？', target_id: 'glasses_shop' },
          { text_en: 'I will put mine in my backpack after the movie.', text_zh: '看完電影我會把眼鏡收進後背包。', target_id: 'etiquette_win' }
        ]
      },
      glasses_shop: {
        en: 'Yes! Our 3D Adventure Glasses make the Cloud Leopard leap right off the screen!',
        zh: '可以喔！戴上 3D 冒險立體眼鏡，雲豹就像要跳出銀幕一樣呢！',
        options: [
          { text_en: 'Get 3D glasses & snacks!', text_zh: '購買 3D 眼鏡與點心！', action: 'OPEN_SHOP' }
        ]
      },
      etiquette_win: {
        en: 'What a polite moviegoer! Keep phones quiet and enjoy the magic.',
        zh: '真是有禮貌的小觀眾！保持安靜、一起享受電影魔法吧。',
        options: [
          { text_en: 'Lights down, movie on!', text_zh: '熄燈，好戲開演！', action: 'OPEN_THEATER' }
        ]
      }
    }),
    buildVariant('cinema_v4', '開演時刻與進行式預告篇 (Book 4 U1/U2)', '黑熊與野豬售票員', 'welcome', {
      welcome: {
        en: 'What time does the next 3D show start? Look at the lobby clock!',
        zh: '下一場 3D 電影幾點開演呢？看看大廳時鐘！',
        options: [
          { text_en: "It's seven thirty! Everyone is waiting in line.", text_zh: '七點半！大家正在排隊呢。', target_id: 'showtime_now' },
          { text_en: 'What are the bear and boar doing inside?', text_zh: '黑熊和野豬在裡面做什麼呢？', target_id: 'crew_work' }
        ]
      },
      showtime_now: {
        en: 'Doors are open! Pick your seat or grab a weekend pass first.',
        zh: '開放進場囉！先買套票或直接進入影廳選片吧！',
        options: [
          { text_en: 'Open Movie Showtimes!', text_zh: '開啟熱映時刻表！', action: 'OPEN_THEATER' },
          { text_en: 'Buy Movie Tickets!', text_zh: '購買電影票！', action: 'OPEN_SHOP' }
        ]
      },
      crew_work: {
        en: 'They are testing the projector and making fresh butter popcorn!',
        zh: '他們正在測試放映機，還一邊爆香噴噴的奶油爆米花喔！',
        options: [
          { text_en: 'Save me a front-row seat!', text_zh: '幫我留個好座位！', target_id: 'END' }
        ]
      }
    })
  ]
};

// ── 9 & 10. 兩位客座外師 Mario 與 Ibu (各 5 套覆蓋 Books 1–8，零重複結尾) ──
export const VISITING_TEACHER_VARIANTS = {
  mario: [
    buildVariant('mario_v0', '星期課表與運動活力篇 (Books 5 & 7)', '客座外師 Mario (Teacher Mario)', 'welcome', {
      welcome: {
        en: "Hey superstar! I'm Teacher Mario! What day is today, and what sport do you play?",
        zh: '嘿，大明星！我是 Mario 老師！今天星期幾，你常玩什麼運動呢？',
        options: [
          { text_en: 'Today is Friday! I play basketball after school.', text_zh: '今天星期五！放學後我會打籃球。', target_id: 'bball' },
          { text_en: 'I go jogging and play baseball on weekends!', text_zh: '我週末會去慢跑和打棒球！', target_id: 'baseball' }
        ]
      },
      bball: {
        en: 'Slam dunk! Moving your body makes learning English words twice as fast!',
        zh: '漂亮灌籃！多運動能讓你記英語單字快兩倍喔！',
        options: [
          { text_en: 'High five for sports and English!', text_zh: '運動與英語雙贏擊掌！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      baseball: {
        en: 'Home run energy! Keep practicing loud and proud out here in Wutai.',
        zh: '全壘打級的活力！繼續在霧臺大聲自信地說英語吧！',
        options: [
          { text_en: 'Catch you on the field, Teacher Mario!', text_zh: '球場見，Mario 老師！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('mario_v1', '昨日活動與居家空間篇 (Books 4 & 8)', '客座外師 Mario (Teacher Mario)', 'welcome', {
      welcome: {
        en: 'Surprise! I am strolling Wutai Town! What did you do at home last night?',
        zh: '驚喜吧！我正在霧臺逛街呢！你昨晚在家裡做了什麼？',
        options: [
          { text_en: 'I cleaned my bedroom and read on the sofa!', text_zh: '我打掃了臥室，還在客廳沙發看書！', target_id: 'tidy_win' },
          { text_en: 'I walked the dog in the yard and ate noodles in the kitchen.', text_zh: '我在庭院遛狗，還在廚房吃了湯麵。', target_id: 'yard_fun' }
        ]
      },
      tidy_win: {
        en: 'A clean room and a good book—what a champion evening!',
        zh: '乾淨的房間配上一本好書——真是冠軍級的夜晚！',
        options: [
          { text_en: 'Claim my daily English explorer bonus!', text_zh: '領取今日外師探索積分！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      yard_fun: {
        en: 'Walking your dog under the mountain stars sounds unforgettable!',
        zh: '在山林星空下遛狗聽起來太棒了！',
        options: [
          { text_en: 'My dog says woof-thank-you, Mario!', text_zh: '我家小狗也跟老師說汪汪謝謝！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('mario_v2', '環遊世界與交通工具篇 (Book 7)', '客座外師 Mario (Teacher Mario)', 'welcome', {
      welcome: {
        en: 'Check out my travel map! If you could ride a train anywhere, where would you visit?',
        zh: '看看我的旅遊地圖！如果能搭火車去任何地方，你想去哪裡呢？',
        options: [
          { text_en: 'I want to visit Japan or Australia by plane and train!', text_zh: '我想搭飛機和火車去日本或澳洲！', target_id: 'world_go' },
          { text_en: 'I love riding by bike right here in Taiwan!', text_zh: '我最愛騎腳踏車探索台灣！', target_id: 'taiwan_bike' }
        ]
      },
      world_go: {
        en: 'With English in your pocket, Japan, Australia, Spain, and the UK are all open to you!',
        zh: '把英語裝進口袋裡，日本、澳洲、西班牙和英國的大門都為你敞開！',
        options: [
          { text_en: 'Pack my English passport and go!', text_zh: '收好英語通行證出發囉！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      taiwan_bike: {
        en: 'Taiwan’s mountain valleys are world-class! Pedal safely and keep smiling.',
        zh: '台灣的高山峽谷可是世界級美景！注意安全並保持笑容喔。',
        options: [
          { text_en: 'Ring my bike bell for Teacher Mario!', text_zh: '為 Mario 老師按響單車鈴！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('mario_v3', '三餐美食與價格挑戰篇 (Books 3, 6 & 8)', '客座外師 Mario (Teacher Mario)', 'welcome', {
      welcome: {
        en: "I'm starving! What would you order for lunch—bread, salad, noodles, or pizza?",
        zh: '我好餓呀！午餐你會點麵包、沙拉、湯麵還是披薩呢？',
        options: [
          { text_en: 'A cheese pizza slice! It is forty-five dollars.', text_zh: '一片起司披薩！只要四十五元喔。', target_id: 'pizza_fan' },
          { text_en: 'Healthy garden salad and warm soup!', text_zh: '健康的蔬果沙拉和熱湯！', target_id: 'soup_fan' }
        ]
      },
      pizza_fan: {
        en: 'You spotted my secret favorite! Pizza power fuels another hour of English!',
        zh: '你猜中我的秘密最愛了！披薩能量能再撐一小時說英語！',
        options: [
          { text_en: 'Pizza high five, Teacher Mario!', text_zh: '披薩擊掌，Mario 老師！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      soup_fan: {
        en: 'Smart healthy pick! Fresh veggies keep your mind razor sharp.',
        zh: '聰明的健康選擇！新鮮蔬菜讓你的腦袋轉得飛快。',
        options: [
          { text_en: 'Bon appétit and happy learning!', text_zh: '祝胃口大開、學習愉快！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('mario_v4', '時間管理與黃金學習法則篇 (Books 4 & 7)', '客座外師 Mario (Teacher Mario)', 'welcome', {
      welcome: {
        en: 'What time do you do your homework and go to sleep on school nights?',
        zh: '平常上學日的晚上，你幾點做功課、幾點睡覺呢？',
        options: [
          { text_en: 'I do homework at five and go to bed at nine thirty.', text_zh: '我五點寫功課，九點半睡覺。', target_id: 'routine_win' },
          { text_en: 'I practice five English sentences every afternoon!', text_zh: '我每天下午都會練習五句英文！', target_id: 'habit_win' }
        ]
      },
      routine_win: {
        en: 'Discipline is the bridge to mastery! Keep that steady rhythm going.',
        zh: '規律的作息是精通英語的橋樑！繼續維持這個好節奏喔。',
        options: [
          { text_en: 'Collect today’s Mario bonus points!', text_zh: '領取今日 Mario 老師獎勵！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      habit_win: {
        en: 'Five sentences a day equals over one thousand sentences a year! Unstoppable!',
        zh: '一天五句，一年就超過一千句了！真是無人能擋！',
        options: [
          { text_en: 'Five sentences a day—challenge accepted!', text_zh: '每天五句——挑戰接受！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    })
  ],

  ibu: [
    buildVariant('ibu_v0', '魯凱問候與大自然色彩篇 (Books 1 & 8)', '客座外師 Ibu (Teacher Ibu)', 'welcome', {
      welcome: {
        en: 'Sabau! I am Teacher Ibu! Look at the mountains—what colors and seasons inspire you?',
        zh: 'Sabau！我是 Ibu 老師！看看大武山——哪種顏色和季節最吸引你呢？',
        options: [
          { text_en: 'Green trees in spring and white lilies in summer!', text_zh: '春天的綠樹和夏天的白百合！', target_id: 'lily_warmth' },
          { text_en: 'Cool foggy fall mornings in yellow and orange!', text_zh: '秋天涼爽起霧、金黃橘紅的早晨！', target_id: 'fall_magic' }
        ]
      },
      lily_warmth: {
        en: 'Combining Rukai beauty with English words makes every season shine brightly!',
        zh: '把魯凱族的美好與英語結合，讓每個季節都閃閃發光！',
        options: [
          { text_en: 'Sabau and thank you, Teacher Ibu!', text_zh: 'Sabau！謝謝 Ibu 老師！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      fall_magic: {
        en: 'Mountain mist in autumn looks like a painting! Keep wearing a cozy jacket.',
        zh: '秋天的山嵐就像一幅畫！記得穿上暖呼呼的夾克喔。',
        options: [
          { text_en: 'Autumn blessings from Wutai!', text_zh: '送上霧臺的秋日祝福！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('ibu_v1', '居家五大房間方位對話篇 (Book 4)', '客座外師 Ibu (Teacher Ibu)', 'welcome', {
      welcome: {
        en: 'Hi there! Where are your family members right now at home?',
        zh: '哈囉！猜猜你的家人現在都在家裡的哪一間房間呢？',
        options: [
          { text_en: 'Mom is in the kitchen, and grandma is in the living room!', text_zh: '媽媽在廚房，阿嬤在客廳！', target_id: 'warm_home' },
          { text_en: 'My computer is on the desk in the study room!', text_zh: '我的電腦在書房的書桌上！', target_id: 'study_focus' }
        ]
      },
      warm_home: {
        en: 'What a warm family! Next time visit all five rooms at home and speak English there.',
        zh: '好溫暖的家庭！記得去「學生溫馨的家」五間房間點選家具說英文喔。',
        options: [
          { text_en: 'I will explore all five home rooms!', text_zh: '我會去探索全部五間房間！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      study_focus: {
        en: 'In, on, under, and by—you use prepositions like a natural speaker!',
        zh: 'in、on、under 還有 by——你用方位介系詞用得像母語人士一樣自然！',
        options: [
          { text_en: 'Prepositions are crystal clear now!', text_zh: '方位介系詞現在超清楚了！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('ibu_v2', '健康關懷與身體部位守護篇 (Book 6)', '客座外師 Ibu (Teacher Ibu)', 'welcome', {
      welcome: {
        en: 'Smile check! Are your eyes, ears, and feet feeling strong today?',
        zh: '微笑健康檢查！你的眼睛、耳朵和雙腳今天都很有精神嗎？',
        options: [
          { text_en: 'Yes! I drank warm water and had a good breakfast.', text_zh: '是的！我喝了溫水也吃了營養早餐。', target_id: 'health_star' },
          { text_en: 'My throat was sore yesterday, so I rested well.', text_zh: '我昨天喉嚨有點痛，所以好好休息了。', target_id: 'rest_praise' }
        ]
      },
      health_star: {
        en: 'Taking care of yourself is the best gift to your family and teachers!',
        zh: '照顧好自己的身體，就是送給家人和老師最棒的禮物！',
        options: [
          { text_en: 'Stay healthy and keep smiling!', text_zh: '保持健康、天天微笑！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      rest_praise: {
        en: 'Smart choice! Whenever you have a cold or fever, rest and visit Dr. Owl.',
        zh: '聰明的決定！感冒或發燒時記得多休息並找貓頭鷹醫師看看喔。',
        options: [
          { text_en: 'Feeling bright and healthy today!', text_zh: '今天精神百倍又健康！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('ibu_v3', '寵物動物與能力問答篇 (Book 2)', '客座外師 Ibu (Teacher Ibu)', 'welcome', {
      welcome: {
        en: 'Listen closely! What animal can swim, and what animal can fly or jump?',
        zh: '仔細聽喔！什麼動物會游泳，什麼動物會飛或跳躍呢？',
        options: [
          { text_en: 'A fish can swim, and a rabbit or frog can jump!', text_zh: '魚會游泳，兔子或青蛙會跳！', target_id: 'animal_genius' },
          { text_en: 'I can draw a big elephant and a small bird!', text_zh: '我會畫一隻大象和一隻小鳥！', target_id: 'art_genius' }
        ]
      },
      animal_genius: {
        en: 'Brilliant answer! Even tiny ants and ducks have special abilities.',
        zh: '絕妙的回答！連小螞蟻和小鴨子都有獨特的能力呢。',
        options: [
          { text_en: 'Animal superpowers unlocked!', text_zh: '解鎖動物超能力！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      art_genius: {
        en: 'Big and small, tall and short—your drawings bring English words to life!',
        zh: '大與小、高與矮——你的畫筆讓英語單字都活了起來！',
        options: [
          { text_en: 'Draw and speak English every day!', text_zh: '每天畫畫並大聲說英語！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    }),
    buildVariant('ibu_v4', '服飾穿搭與夢想職業篇 (Books 2 & 8)', '客座外師 Ibu (Teacher Ibu)', 'welcome', {
      welcome: {
        en: 'Look at our colorful town outfits! What jacket or coat suits a future explorer?',
        zh: '看看小鎮繽紛的服飾！哪件夾克或大衣最適合未來的探險家呢？',
        options: [
          { text_en: 'A totem jacket! And someday I want to be a teacher or doctor.', text_zh: '圖騰夾克！而且我以後想當老師或醫生。', target_id: 'dream_big' },
          { text_en: 'A hunter cap and backpack for traveling the world!', text_zh: '戴上獵人帽背起背包去環遊世界！', target_id: 'world_dream' }
        ]
      },
      dream_big: {
        en: 'Teacher, doctor, nurse, or designer—with courage and kindness, you can achieve anything!',
        zh: '老師、醫生、護理師或設計師——只要有勇氣與善良，你一定做得到！',
        options: [
          { text_en: 'Shine bright toward my dreams!', text_zh: '朝著夢想閃閃發亮前進！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      },
      world_dream: {
        en: 'Wear your cap with pride and greet friends in every country with Sabau and Hello!',
        zh: '自信戴上帽子，用 Sabau 和 Hello 向世界各國的朋友問好吧！',
        options: [
          { text_en: 'Ready to shine everywhere I go!', text_zh: '準備好到哪裡都發光發熱！', action: 'CLAIM_TEACHER_BONUS' }
        ]
      }
    })
  ]
};
