/**
 * 霧臺小鎮 RPG - 「學生溫馨的家」5 間互動房間資料庫
 * 對齊 翰林 Here We Go Book 4 Unit 1–4 核心課綱：
 * - U1 時間: What time is it? It's four o'clock / seven thirty.
 * - U2 現在進行式: What are you doing? I'm reading / writing / eating / drinking / sleeping / running.
 * - U3 屋內空間: living room, bedroom, dining room / kitchen, bathroom, yard.
 * - U4 家庭物品與方位: in, on, under, by, desk, chair, table, box, bag, computer.
 */

export const HOME_ROOMS = [
  {
    id: 'living_room',
    nameZh: '客廳',
    nameEn: 'Living Room',
    shortZh: '客廳',
    shortEn: 'Living',
    icon: '🛋️',
    bookTag: 'Book 4 U1/U3/U4',
    accentGradient: 'from-amber-600/30 via-orange-700/25 to-stone-900/40',
    floorColor: 0xd9a066,
    rugColor: 0xf59e0b,
    center3D: [0, 4.9],
    patternEn: "Where are you? — I'm in the living room.",
    patternZh: '你在哪裡？— 我在客廳裡。',
    actionEn: "What are you doing? — I'm sitting on the sofa.",
    actionZh: '你在做什麼？— 我正坐在沙發上。',
    objects: [
      {
        id: 'living_clock',
        nameZh: '客廳掛鐘',
        nameEn: 'Wall Clock',
        icon: '🕰️',
        pos2d: { left: 16, top: 18, width: 15, height: 22 },
        prepositionEn: 'on the wall',
        prepositionZh: '在牆上',
        sentenceEn: "What time is it? It's four o'clock! The clock is on the wall.",
        sentenceZh: '現在幾點了？現在四點鐘！時鐘掛在牆上。',
        actionType: 'speak'
      },
      {
        id: 'living_sofa',
        nameZh: '暖暖沙發',
        nameEn: 'Cozy Sofa',
        icon: '🛋️',
        pos2d: { left: 26, top: 48, width: 28, height: 28 },
        prepositionEn: 'in the living room',
        prepositionZh: '在客廳裡',
        sentenceEn: 'Grandma is resting on the sofa in the living room.',
        sentenceZh: '阿嬤正在客廳的沙發上休息。',
        actionType: 'speak'
      },
      {
        id: 'living_table_book',
        nameZh: '茶几故事書',
        nameEn: 'Table & Book',
        icon: '📕',
        pos2d: { left: 56, top: 56, width: 18, height: 22 },
        prepositionEn: 'on the table',
        prepositionZh: '在桌子上',
        sentenceEn: 'Where is the storybook? It is on the table!',
        sentenceZh: '故事書在哪裡？它在茶几桌面上！',
        actionType: 'speak'
      },
      {
        id: 'living_tv',
        nameZh: '週末電視機',
        nameEn: 'Living Room TV',
        icon: '📺',
        pos2d: { left: 68, top: 24, width: 22, height: 26 },
        prepositionEn: 'by the window',
        prepositionZh: '在窗戶旁',
        sentenceEn: 'He watches TV by the window on weekends.',
        sentenceZh: '他週末會在窗戶旁看電視。',
        actionType: 'speak'
      },
      {
        id: 'living_backpack',
        nameZh: '沙發旁書包',
        nameEn: 'Explorer Bag',
        icon: '🎒',
        pos2d: { left: 10, top: 54, width: 13, height: 24 },
        prepositionEn: 'by the sofa',
        prepositionZh: '在沙發旁邊',
        sentenceEn: 'My backpack is by the sofa. Let us check our items!',
        sentenceZh: '我的書包在沙發旁邊，一起來整理道具吧！',
        actionType: 'backpack'
      }
    ],
    challenges: [
      {
        id: 'ch_living_1',
        promptEn: 'Find the object ON the table!',
        promptZh: '找出「在桌子上 (on the table)」的物品！',
        targetObjectId: 'living_table_book',
        answerEn: 'Great! The storybook is on the table.',
        answerZh: '答對了！故事書就在桌子上！'
      },
      {
        id: 'ch_living_2',
        promptEn: 'What time is it? Tap the clock ON the wall!',
        promptZh: '現在幾點？點點看「牆上的時鐘」！',
        targetObjectId: 'living_clock',
        answerEn: "Nice! It's four o'clock on the wall clock!",
        answerZh: '太棒了！時鐘現在是四點整！'
      }
    ]
  },
  {
    id: 'bedroom',
    nameZh: '臥室',
    nameEn: 'Bedroom',
    shortZh: '臥室',
    shortEn: 'Bedroom',
    icon: '🛏️',
    bookTag: 'Book 4 U2/U3/U4',
    accentGradient: 'from-indigo-700/30 via-amber-700/20 to-slate-900/40',
    floorColor: 0xc28e5a,
    rugColor: 0x38bdf8,
    center3D: [-5.3, -4.6],
    patternEn: "Where are you? — I'm in the bedroom.",
    patternZh: '你在哪裡？— 我在臥室裡。',
    actionEn: "What's she doing? — She is sleeping or reading.",
    actionZh: '她在做什麼？— 她正在睡覺或讀書。',
    objects: [
      {
        id: 'bedroom_wisdom',
        nameZh: '書桌魔法卡',
        nameEn: 'Wisdom Book',
        icon: '📖',
        pos2d: { left: 21.5, top: 44, width: 15, height: 26 },
        prepositionEn: 'on the desk',
        prepositionZh: '在書桌上',
        sentenceEn: 'The magic book is on the desk. I am reading English!',
        sentenceZh: '魔法書在書桌上，我正在讀英文！',
        actionType: 'wisdom'
      },
      {
        id: 'bedroom_backpack',
        nameZh: '椅子上書包',
        nameEn: 'Chair Backpack',
        icon: '🎒',
        pos2d: { left: 39.5, top: 44, width: 10.5, height: 28 },
        prepositionEn: 'on the chair',
        prepositionZh: '在椅子上',
        sentenceEn: 'My backpack is on the chair. Open my Student Passport!',
        sentenceZh: '我的書包在椅子上，打開學生通行證吧！',
        actionType: 'backpack'
      },
      {
        id: 'bedroom_notice',
        nameZh: '榮譽告示板',
        nameEn: 'Notice Board',
        icon: '📜',
        pos2d: { left: 66.5, top: 5.5, width: 25, height: 34 },
        prepositionEn: 'on the wall',
        prepositionZh: '在牆上',
        sentenceEn: 'Look at the Honor Board on the wall!',
        sentenceZh: '看看牆上的學習榮譽告示板！',
        actionType: 'notice'
      },
      {
        id: 'bedroom_bed',
        nameZh: '陽光溫暖大床',
        nameEn: 'Cozy Bed',
        icon: '🛌',
        pos2d: { left: 74, top: 44, width: 23, height: 35 },
        prepositionEn: 'in the bedroom',
        prepositionZh: '在臥室裡',
        sentenceEn: 'I go to bed at nine thirty. Good night!',
        sentenceZh: '我九點半上床睡覺。晚安！',
        actionType: 'sleep'
      },
      {
        id: 'bedroom_box',
        nameZh: '床底玩具箱',
        nameEn: 'Toy Box',
        icon: '🧰',
        pos2d: { left: 53, top: 68, width: 15, height: 18 },
        prepositionEn: 'under the bed',
        prepositionZh: '在床底下',
        sentenceEn: 'Where is the red pen? It is in the box under the bed!',
        sentenceZh: '紅筆在哪裡？它在床底下的盒子裡！',
        actionType: 'speak'
      },
      {
        id: 'bedroom_wardrobe',
        nameZh: '魔法更衣鏡',
        nameEn: 'Magic Wardrobe',
        icon: '🪞',
        pos2d: { left: 47, top: 12, width: 16, height: 28 },
        prepositionEn: 'by the wall',
        prepositionZh: '在牆邊',
        sentenceEn: 'Look in the mirror! Let us try on our outfits in the wardrobe.',
        sentenceZh: '照照更衣鏡！一起試穿並確定今日穿搭吧！',
        actionType: 'wardrobe'
      }
    ],
    challenges: [
      {
        id: 'ch_bedroom_1',
        promptEn: 'Find the box UNDER the bed!',
        promptZh: '找出「在床底下 (under the bed)」的盒子！',
        targetObjectId: 'bedroom_box',
        answerEn: 'Awesome! The box is under the bed.',
        answerZh: '答對了！玩具箱在床底下！'
      },
      {
        id: 'ch_bedroom_2',
        promptEn: 'Tap the backpack ON the chair!',
        promptZh: '點點看「在椅子上 (on the chair)」的書包！',
        targetObjectId: 'bedroom_backpack',
        answerEn: 'Great! The backpack is on the chair.',
        answerZh: '答對了！書包就在椅子上！'
      }
    ]
  },
  {
    id: 'kitchen',
    nameZh: '廚房飯廳',
    nameEn: 'Kitchen & Dining',
    shortZh: '廚房',
    shortEn: 'Kitchen',
    icon: '🍽️',
    bookTag: 'Book 4 U3 / Book 6 U3',
    accentGradient: 'from-emerald-700/25 via-amber-700/20 to-stone-900/40',
    floorColor: 0xe2c799,
    rugColor: 0x10b981,
    center3D: [4.6, -4.3],
    patternEn: 'My mom is in the kitchen and dining room.',
    patternZh: '媽媽在廚房與飯廳裡。',
    actionEn: "What are you doing? — I'm eating and drinking!",
    actionZh: '你在做什麼？— 我正在吃東西與喝果汁！',
    objects: [
      {
        id: 'kitchen_fridge',
        nameZh: '冰涼鮮乳冰箱',
        nameEn: 'Refrigerator',
        icon: '🧊',
        pos2d: { left: 12, top: 22, width: 18, height: 50 },
        prepositionEn: 'in the kitchen',
        prepositionZh: '在廚房裡',
        sentenceEn: 'The cold milk and apples are in the refrigerator!',
        sentenceZh: '冰牛奶和蘋果都在廚房的冰箱裡面！',
        actionType: 'eat_snack'
      },
      {
        id: 'kitchen_stove',
        nameZh: '暖心湯鍋爐台',
        nameEn: 'Cooking Stove',
        icon: '🍲',
        pos2d: { left: 36, top: 34, width: 22, height: 28 },
        prepositionEn: 'by the sink',
        prepositionZh: '在水槽旁',
        sentenceEn: 'We would like some warm noodles and soup for dinner!',
        sentenceZh: '我們晚餐想要吃暖暖的湯麵和熱湯！',
        actionType: 'speak'
      },
      {
        id: 'kitchen_dining_table',
        nameZh: '原木餐桌果盤',
        nameEn: 'Dining Table',
        icon: '🍎',
        pos2d: { left: 62, top: 48, width: 26, height: 30 },
        prepositionEn: 'on the dining table',
        prepositionZh: '在餐桌上',
        sentenceEn: 'I am eating bread and drinking orange juice at the dining table!',
        sentenceZh: '我正在餐桌前吃麵包、喝柳橙汁！',
        actionType: 'eat_snack'
      },
      {
        id: 'kitchen_chair_cat',
        nameZh: '餐椅下小花貓',
        nameEn: 'Cat Under Chair',
        icon: '🐱',
        pos2d: { left: 46, top: 68, width: 15, height: 20 },
        prepositionEn: 'under the chair',
        prepositionZh: '在椅子底下',
        sentenceEn: 'Look! The small cat is sleeping under the chair!',
        sentenceZh: '你看！小花貓正睡在餐椅底下呢！',
        actionType: 'speak'
      }
    ],
    challenges: [
      {
        id: 'ch_kitchen_1',
        promptEn: 'Find the cute cat UNDER the chair!',
        promptZh: '找出「在椅子底下 (under the chair)」的小貓！',
        targetObjectId: 'kitchen_chair_cat',
        answerEn: 'Purrfect! The small cat is under the chair.',
        answerZh: '太厲害了！小貓就在椅子底下！'
      },
      {
        id: 'ch_kitchen_2',
        promptEn: 'Where is the food? Tap the dining table!',
        promptZh: '早餐與水果在哪裡？點選餐桌吧！',
        targetObjectId: 'kitchen_dining_table',
        answerEn: "Yum! I'm eating breakfast on the dining table.",
        answerZh: '真好吃！我正在餐桌享用早餐！'
      }
    ]
  },
  {
    id: 'bathroom',
    nameZh: '浴室',
    nameEn: 'Bathroom',
    shortZh: '浴室',
    shortEn: 'Bath',
    icon: '🛁',
    bookTag: 'Book 4 U3 / Book 7 U4',
    accentGradient: 'from-cyan-700/30 via-sky-700/25 to-slate-900/40',
    floorColor: 0xbae6fd,
    rugColor: 0x06b6d4,
    center3D: [6.2, 3.4],
    patternEn: "He's in the bathroom.",
    patternZh: '他在浴室裡。',
    actionEn: 'He takes a shower at eight every night.',
    actionZh: '他每天晚上八點在浴室淋浴。',
    objects: [
      {
        id: 'bath_tub',
        nameZh: '泡泡浴缸蓮蓬頭',
        nameEn: 'Bathtub & Shower',
        icon: '🛁',
        pos2d: { left: 14, top: 44, width: 32, height: 34 },
        prepositionEn: 'in the bathroom',
        prepositionZh: '在浴室裡',
        sentenceEn: 'I take a warm shower at eight in the bathroom!',
        sentenceZh: '我八點在浴室洗個溫暖的澡！',
        actionType: 'speak'
      },
      {
        id: 'bath_sink',
        nameZh: '洗手台與明鏡',
        nameEn: 'Sink & Mirror',
        icon: '🪞',
        pos2d: { left: 52, top: 24, width: 22, height: 38 },
        prepositionEn: 'by the mirror',
        prepositionZh: '在鏡子旁',
        sentenceEn: 'Wash your hands and brush your teeth by the sink!',
        sentenceZh: '在洗手台旁邊洗手並把牙齒刷乾淨！',
        actionType: 'speak'
      },
      {
        id: 'bath_towel',
        nameZh: '蓬鬆藍毛巾',
        nameEn: 'Blue Towel',
        icon: '🧴',
        pos2d: { left: 78, top: 30, width: 14, height: 28 },
        prepositionEn: 'by the bathtub',
        prepositionZh: '在浴缸旁邊',
        sentenceEn: 'The blue towel is by the bathtub. What color is it? Blue!',
        sentenceZh: '藍色毛巾在浴缸旁邊。它是什麼顏色？藍色！',
        actionType: 'speak'
      },
      {
        id: 'bath_duck',
        nameZh: '黃色小鴨玩具',
        nameEn: 'Yellow Duck',
        icon: '🦆',
        pos2d: { left: 26, top: 34, width: 12, height: 15 },
        prepositionEn: 'in the bathtub',
        prepositionZh: '在浴缸裡面',
        sentenceEn: 'Look! A yellow duck is swimming in the bathtub!',
        sentenceZh: '你看！一隻黃色小鴨正在浴缸裡游泳！',
        actionType: 'speak'
      }
    ],
    challenges: [
      {
        id: 'ch_bath_1',
        promptEn: 'Find the yellow duck IN the bathtub!',
        promptZh: '找出「在浴缸裡 (in the bathtub)」的黃色小鴨！',
        targetObjectId: 'bath_duck',
        answerEn: 'Quack! The yellow duck is in the bathtub!',
        answerZh: '呱呱！黃色小鴨就在浴缸裡游泳！'
      },
      {
        id: 'ch_bath_2',
        promptEn: 'Where do you wash your hands? Tap the sink!',
        promptZh: '在哪裡洗手與刷牙？點點看洗手台！',
        targetObjectId: 'bath_sink',
        answerEn: 'Clean! We wash our hands by the sink and mirror.',
        answerZh: '真乾淨！我們在鏡子與洗手台旁洗手刷牙。'
      }
    ]
  },
  {
    id: 'study_yard',
    nameZh: '書房庭院',
    nameEn: 'Study & Yard',
    shortZh: '書房/院',
    shortEn: 'Yard',
    icon: '💻',
    bookTag: 'Book 4 U2/U4 / Book 8 U2',
    accentGradient: 'from-lime-700/25 via-teal-700/20 to-slate-900/40',
    floorColor: 0x86efac,
    rugColor: 0x16a34a,
    center3D: [-5.5, 4.4],
    patternEn: 'The computer is on the desk. The dog is in the yard.',
    patternZh: '電腦在書桌上。小狗在庭院裡。',
    actionEn: "I'm writing my homework, and walking the dog in the yard!",
    actionZh: '我正在寫功課，等一下要在庭院裡遛狗！',
    objects: [
      {
        id: 'study_computer',
        nameZh: '學習電腦桌',
        nameEn: 'Study Computer',
        icon: '💻',
        pos2d: { left: 12, top: 34, width: 24, height: 32 },
        prepositionEn: 'on the desk',
        prepositionZh: '在書桌上',
        sentenceEn: 'The computer is on the desk. I am studying English!',
        sentenceZh: '電腦在書桌上，我正在努力讀英文！',
        actionType: 'speak'
      },
      {
        id: 'study_bookshelf',
        nameZh: '百科書架筆記',
        nameEn: 'Wisdom Shelf',
        icon: '📚',
        pos2d: { left: 38, top: 18, width: 18, height: 40 },
        prepositionEn: 'in the study',
        prepositionZh: '在書房裡',
        sentenceEn: 'Open the Magic Wisdom Card from the study shelf!',
        sentenceZh: '從書房書架打開今天的英語靈感魔法卡！',
        actionType: 'wisdom'
      },
      {
        id: 'yard_tree_dog',
        nameZh: '樹下快樂小狗',
        nameEn: 'Dog Under Tree',
        icon: '🐶',
        pos2d: { left: 64, top: 48, width: 22, height: 32 },
        prepositionEn: 'under the tree',
        prepositionZh: '在大樹底下',
        sentenceEn: 'The dog is running under the tree in the yard!',
        sentenceZh: '小狗正在庭院的大樹底下快樂地奔跑！',
        actionType: 'speak'
      },
      {
        id: 'yard_ball',
        nameZh: '草地足球',
        nameEn: 'Yard Soccer Ball',
        icon: '⚽',
        pos2d: { left: 82, top: 68, width: 12, height: 16 },
        prepositionEn: 'by the tree',
        prepositionZh: '在樹旁邊',
        sentenceEn: 'Soccer is my favorite sport! The ball is by the tree.',
        sentenceZh: '足球是我最喜歡的運動！球在樹旁邊。',
        actionType: 'speak'
      }
    ],
    challenges: [
      {
        id: 'ch_yard_1',
        promptEn: 'Find the computer ON the desk!',
        promptZh: '找出「在書桌上 (on the desk)」的電腦！',
        targetObjectId: 'study_computer',
        answerEn: 'Yes! The computer is on the desk.',
        answerZh: '答對了！電腦就在書桌上！'
      },
      {
        id: 'ch_yard_2',
        promptEn: 'Where is the dog? Tap the dog UNDER the tree!',
        promptZh: '小狗在哪裡？點選「在大樹底下 (under the tree)」的小狗！',
        targetObjectId: 'yard_tree_dog',
        answerEn: 'Woof! The dog is under the tree in the yard!',
        answerZh: '汪汪！小狗就在庭院的大樹底下！'
      }
    ]
  }
];

export function getHomeRoomById(roomId) {
  return HOME_ROOMS.find((r) => r.id === roomId) || HOME_ROOMS[1];
}
