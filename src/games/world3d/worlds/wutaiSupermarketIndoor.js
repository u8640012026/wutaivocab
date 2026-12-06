/**
 * Data-driven 3D Indoor Manifest for Black Bear Supermarket (黑熊超市).
 * Layout (22m x 18m, height 5.2m):
 * - South-Right [4.8, 8.6]: Customer Entrance (Sensor Sliding Door) + Cart Bay [7.2, 6.8]
 * - South-Left [-4.8, 8.6]: Checkout Exit (Sensor Sliding Door) + Checkout Counters [-5.5, 4.8] (Manager Bear)
 * - South-East [8.4, 4.8]: Customer Service Center (顧客服務中心)
 * - Center-South [2.6, 3.6]: 12-Month Seasonal Promo Island (自動隨月份換季佈置)
 * - Center Aisles [-1.8, -0.5] & [2.4, -0.5]: Snacks/Beverages & Pantry/Daily Goods Gondolas
 * - East Wall [9.6, -5.5..1.5]: Fresh Produce & Fruit Slanted Racks
 * - North Wall [-7..7, -8.1]: Open Dairy/Drink Chillers & Glass-Door Ice Cream Freezers
 * - West Wall [-9.6, -5.0..1.0]: Warm Bakery & Deli Display
 */

export const SUPERMARKET_SEASONAL_THEMES = {
  1: {
    id: 'new_year',
    icon: '🧧',
    nameZh: '一月・新年春節特惠區',
    nameEn: 'Jan: New Year Fair',
    bannerZh: '新年快樂！柑橘與新春禮盒特賣中',
    bannerEn: 'Happy New Year! Lucky Oranges & Gift Boxes',
    archColor: 0xdc2626,
    accentColor: 0xfacc15,
    sentenceEn: 'Happy New Year! Come buy sweet oranges and red gift boxes.',
    sentenceZh: '新年快樂！歡迎來選購大吉大利的橘子與新春禮盒。'
  },
  2: {
    id: 'lantern_valentine',
    icon: '🏮',
    nameZh: '二月・元宵情人甜蜜區',
    nameEn: 'Feb: Lantern & Valentine',
    bannerZh: '元宵燈籠 × 情人節愛心巧克力特展',
    bannerEn: 'Lanterns & Sweet Valentine Chocolates',
    archColor: 0xec4899,
    accentColor: 0xfef08a,
    sentenceEn: 'Happy Valentine’s Day! Would you like sweet chocolates or a glowing lantern?',
    sentenceZh: '元宵與情人節快樂！想帶盒甜蜜巧克力還是提個小燈籠呢？'
  },
  3: {
    id: 'st_patrick',
    icon: '☘️',
    nameZh: '三月・聖派翠克幸運草區',
    nameEn: 'Mar: St. Patrick’s Day',
    bannerZh: '幸運綠三葉草糖果與春日野餐特賣',
    bannerEn: 'Lucky Shamrock Candies & Spring Picnic',
    archColor: 0x16a34a,
    accentColor: 0x4ade80,
    sentenceEn: 'Happy St. Patrick’s Day! Find the lucky green shamrock treats here.',
    sentenceZh: '聖派翠克節快樂！快來尋找帶來好運的綠色三葉草糖果。'
  },
  4: {
    id: 'easter',
    icon: '🥚',
    nameZh: '四月・復活節彩蛋派對區',
    nameEn: 'Apr: Easter Egg Hunt',
    bannerZh: '繽紛彩蛋籃與萌兔巧克力特惠',
    bannerEn: 'Colorful Easter Eggs & Chocolate Bunnies',
    archColor: 0x14b8a6,
    accentColor: 0xf9a8d4,
    sentenceEn: 'Happy Easter! Look at the colorful eggs and chocolate bunnies.',
    sentenceZh: '復活節快樂！這裡有繽紛彩蛋籃和可愛的兔子巧克力喔。'
  },
  5: {
    id: 'mothers_day',
    icon: '💐',
    nameZh: '五月・母親節溫馨花禮區',
    nameEn: 'May: Mother’s Day',
    bannerZh: '康乃馨花束與草莓鮮奶油蛋糕預購',
    bannerEn: 'Carnations & Strawberry Cakes for Mom',
    archColor: 0xf43f5e,
    accentColor: 0xfda4af,
    sentenceEn: 'Happy Mother’s Day! Let us pick flowers and a strawberry cake for Mom.',
    sentenceZh: '母親節快樂！一起挑選漂亮的康乃馨和草莓蛋糕送給媽媽吧。'
  },
  6: {
    id: 'dragon_boat',
    icon: '🐉',
    nameZh: '六月・端午龍舟飄香區',
    nameEn: 'Jun: Dragon Boat Festival',
    bannerZh: '龍舟特展：傳統肉粽與香包限時特賣',
    bannerEn: 'Dragon Boat Rice Dumplings & Scented Pouches',
    archColor: 0xb91c1c,
    accentColor: 0x22c55e,
    sentenceEn: 'Happy Dragon Boat Festival! Do you like delicious rice dumplings?',
    sentenceZh: '端午節快樂！你喜歡吃香噴噴的粽子嗎？'
  },
  7: {
    id: 'summer_fruit',
    icon: '🍉',
    nameZh: '七月・盛夏消暑冰果祭',
    nameEn: 'Jul: Summer Chill Fest',
    bannerZh: '大西瓜、金鑽鳳梨與消暑冰飲特賣',
    bannerEn: 'Juicy Watermelons, Pineapples & Cold Drinks',
    archColor: 0x0ea5e9,
    accentColor: 0xfbbf24,
    sentenceEn: 'It is hot in summer! Let us buy a big watermelon and cold juice.',
    sentenceZh: '夏天好熱啊！一起買顆大西瓜和冰涼果汁消暑吧。'
  },
  8: {
    id: 'harvest_fathers',
    icon: '🌾',
    nameZh: '八月・豐年祭＆父親節特區',
    nameEn: 'Aug: Harvest & Father’s Day',
    bannerZh: '部落小米糕禮盒與父親節感恩茶禮',
    bannerEn: 'Millet Cakes & Special Gifts for Dad',
    archColor: 0xd97706,
    accentColor: 0x991b1b,
    sentenceEn: 'Happy Harvest Festival and Father’s Day! Try our fresh millet cakes.',
    sentenceZh: '豐年祭與父親節快樂！歡迎品嚐部落傳統小米糕與感恩茶禮。'
  },
  9: {
    id: 'mid_autumn',
    icon: '🌕',
    nameZh: '九月・中秋團圓月餅區',
    nameEn: 'Sep: Mid-Autumn Festival',
    bannerZh: '玉兔賞月：蛋黃酥、月餅與文旦特賣',
    bannerEn: 'Mooncakes, Pomelos & Full Moon Joy',
    archColor: 0x4338ca,
    accentColor: 0xfde047,
    sentenceEn: 'Happy Mid-Autumn Festival! Let us eat mooncakes and pomelos under the moon.',
    sentenceZh: '中秋節快樂！今晚一起在月光下吃月餅和柚子吧。'
  },
  10: {
    id: 'halloween',
    icon: '🎃',
    nameZh: '十月・萬聖節搗蛋糖果屋',
    nameEn: 'Oct: Halloween Treats',
    bannerZh: '不給糖就搗蛋！南瓜燈與派對糖果桶',
    bannerEn: 'Trick or Treat! Pumpkins & Party Candies',
    archColor: 0xea580c,
    accentColor: 0x7e22ce,
    sentenceEn: 'Happy Halloween! Trick or treat! Grab a bucket of sweet candies.',
    sentenceZh: '萬聖節快樂！不給糖就搗蛋，快來拿一桶派對糖果！'
  },
  11: {
    id: 'thanksgiving',
    icon: '🦃',
    nameZh: '十一月・感恩節秋收美食區',
    nameEn: 'Nov: Thanksgiving Harvest',
    bannerZh: '秋楓感恩祭：烤火雞與南瓜派食材專區',
    bannerEn: 'Roast Turkey & Pumpkin Pie Ingredients',
    archColor: 0xb45309,
    accentColor: 0xf59e0b,
    sentenceEn: 'Happy Thanksgiving! We are thankful for delicious food and good friends.',
    sentenceZh: '感恩節快樂！感謝豐盛的美食與陪伴我們的好朋友。'
  },
  12: {
    id: 'christmas',
    icon: '🎄',
    nameZh: '十二月・聖誕奇蹟禮物市集',
    nameEn: 'Dec: Christmas Market',
    bannerZh: '聖誕樹下拐杖糖、薑餅人與驚喜禮物盒',
    bannerEn: 'Christmas Tree, Candy Canes & Gift Boxes',
    archColor: 0x15803d,
    accentColor: 0xef4444,
    sentenceEn: 'Merry Christmas! Look at the shining Christmas tree and gift boxes.',
    sentenceZh: '聖誕快樂！看看閃亮的聖誕樹和樹下的驚喜禮物盒。'
  }
};

export function getSupermarketSeasonTheme(monthOverride = null) {
  const m = Number(monthOverride) || (new Date().getMonth() + 1);
  const clamped = Math.max(1, Math.min(12, m));
  return { month: clamped, ...SUPERMARKET_SEASONAL_THEMES[clamped] };
}

export const WUTAI_SUPERMARKET_INDOOR = {
  worldId: 'wutai_supermarket_indoor',
  sceneType: 'indoor',
  indoorKind: 'supermarket',
  parentWorldId: 'wutai',
  locationId: 'supermarket',
  allowInTag: false,
  titleZh: '黑熊超市',
  titleEn: 'Black Bear Supermarket',
  roomSize: { width: 22, depth: 22, height: 5.2 },
  spawnPoint: [0, 9.0],
  spawnYaw: Math.PI,
  exitDoor: {
    position: [0, 10.45],
    triggerRadius: 1.85,
    labelZh: '走出超市回到小鎮',
    labelEn: 'Exit Supermarket'
  },
  sensorDoors: [
    {
      id: 'entrance_door',
      kind: 'entrance',
      position: [4.8, 5.2],
      width: 3.0,
      triggerRadius: 2.8,
      labelZh: '賣場顧客入口',
      labelEn: 'ENTRANCE'
    },
    {
      id: 'exit_door',
      kind: 'exit',
      position: [-4.8, 5.2],
      width: 3.0,
      triggerRadius: 2.8,
      labelZh: '結帳出口',
      labelEn: 'CHECKOUT EXIT'
    }
  ],
  cartStation: {
    position: [5.0, 7.9],
    triggerRadius: 2.5
  },
  counterNpc: {
    locationId: 'supermarket',
    nameZh: '黑熊店長 (Manager Bear)',
    nameEn: 'Manager Bear',
    avatar: '🐻',
    startPosition: [-5.8, 3.2],
    bodyColor: 0x1f2937,
    headColor: 0x374151,
    accentColor: 0x10b981,
    triggerRadius: 3.1
  },
  seats: [
    {
      id: 'supermarket_bench_1',
      label: '外區休息椅 1',
      labelEn: 'Lobby Chair 1',
      position: [-7.2, 7.6],
      yaw: Math.PI / 2,
      seatHeight: 0.45
    },
    {
      id: 'supermarket_bench_2',
      label: '外區休息椅 2',
      labelEn: 'Lobby Chair 2',
      position: [-5.4, 7.6],
      yaw: -Math.PI / 2,
      seatHeight: 0.45
    },
    {
      id: 'supermarket_bench_3',
      label: '外區休息椅 3',
      labelEn: 'Lobby Chair 3',
      position: [-7.2, 9.2],
      yaw: Math.PI / 2,
      seatHeight: 0.45
    }
  ],
  customers: [
    {
      id: 'supermarket_customer_1',
      position: [0.2, -2.4],
      yaw: Math.PI / 2,
      outfit: {
        skin: 'warm',
        hairStyle: 'bob',
        hairColor: '#7c2d12',
        topStyle: 'hoodie',
        topColor: '#f97316',
        bottomStyle: 'pants',
        bottomColor: '#1e293b',
        shoeColor: '#ffffff',
        hat: 'none',
        accessory: 'glasses'
      }
    },
    {
      id: 'supermarket_customer_2',
      position: [7.4, -4.2],
      yaw: -Math.PI / 2,
      outfit: {
        skin: 'light',
        hairStyle: 'short',
        hairColor: '#1e293b',
        topStyle: 'tshirt',
        topColor: '#3b82f6',
        bottomStyle: 'shorts',
        bottomColor: '#475569',
        shoeColor: '#e2e8f0',
        hat: 'cap',
        accessory: 'none'
      }
    },
    {
      id: 'supermarket_customer_3',
      position: [-4.5, -6.8],
      yaw: 0,
      outfit: {
        skin: 'tan',
        hairStyle: 'ponytail',
        hairColor: '#27272a',
        topStyle: 'vest',
        topColor: '#10b981',
        bottomStyle: 'skirt',
        bottomColor: '#334155',
        shoeColor: '#fbbf24',
        hat: 'none',
        accessory: 'none'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'supermarket_service_center',
      nameZh: '顧客服務中心',
      nameEn: 'Customer Service Center',
      icon: '🛎️',
      pos: [8.6, 1.2, 8.2],
      voiceId: 'supermarket',
      sentenceEn: 'Welcome! Ask at the customer service center if you need help.',
      sentenceZh: '歡迎光臨外區服務中心！需要協助或兌換點數請洽這裡。'
    },
    {
      id: 'supermarket_seasonal_promo',
      nameZh: '季節特惠展示區',
      nameEn: 'Seasonal Promo Island',
      icon: '🎁',
      pos: [4.2, 1.2, 1.8],
      voiceId: 'supermarket',
      isSeasonalPromo: true,
      sentenceEn: 'Welcome to the seasonal special display!',
      sentenceZh: '歡迎參觀賣場限時季節特惠展示區！'
    },
    {
      id: 'supermarket_fruits',
      nameZh: '生鮮水果展示架',
      nameEn: 'Fresh Fruit Stand',
      icon: '🍎',
      pos: [9.5, 1.1, -0.5],
      voiceId: 'supermarket',
      sentenceEn: 'I would like some fresh apples, bananas, and oranges.',
      sentenceZh: '我想買一些新鮮的蘋果、香蕉和橘子。'
    },
    {
      id: 'supermarket_veggies',
      nameZh: '有機蔬菜區',
      nameEn: 'Fresh Vegetables',
      icon: '🥦',
      pos: [9.5, 1.1, -5.2],
      voiceId: 'supermarket',
      sentenceEn: 'Green vegetables and red tomatoes are healthy for us.',
      sentenceZh: '翠綠的蔬菜和紅番茄對身體非常健康。'
    },
    {
      id: 'supermarket_dairy_fridge',
      nameZh: '乳品飲料冷藏櫃',
      nameEn: 'Cold Drinks & Milk Fridge',
      icon: '🥛',
      pos: [3.2, 1.2, -9.8],
      voiceId: 'supermarket',
      sentenceEn: 'The milk and apple juice are cold inside the fridge.',
      sentenceZh: '冷藏櫃裡的鮮奶和蘋果汁冰冰涼涼的很好喝。'
    },
    {
      id: 'supermarket_frozen_fridge',
      nameZh: '冰淇淋冷凍櫃',
      nameEn: 'Ice Cream Freezer',
      icon: '🍨',
      pos: [-3.6, 1.2, -9.8],
      voiceId: 'supermarket',
      sentenceEn: 'Do you want strawberry or chocolate ice cream from the freezer?',
      sentenceZh: '你要從冷凍櫃拿草莓還是巧克力冰淇淋呢？'
    },
    {
      id: 'supermarket_bakery',
      nameZh: '現烤烘焙麵包坊',
      nameEn: 'Fresh Bakery',
      icon: '🥐',
      pos: [-9.5, 1.1, -3.2],
      voiceId: 'supermarket',
      sentenceEn: 'The warm bread and croissants smell so good!',
      sentenceZh: '剛出爐的麵包和可頌聞起來好香喔！'
    },
    {
      id: 'supermarket_snacks_aisle',
      nameZh: '零食餅乾走道',
      nameEn: 'Snacks & Cookies Aisle',
      icon: '🍪',
      pos: [2.4, 1.1, -3.2],
      voiceId: 'supermarket',
      sentenceEn: 'There are crispy cookies and potato chips in this aisle.',
      sentenceZh: '這條走道有酥脆的餅乾和洋芋片。'
    },
    {
      id: 'supermarket_pantry_aisle',
      nameZh: '調味罐頭與日用品區',
      nameEn: 'Pantry & Daily Goods',
      icon: '🥫',
      pos: [-2.4, 1.1, -3.2],
      voiceId: 'supermarket',
      sentenceEn: 'We can find rice, noodles, and daily goods on these shelves.',
      sentenceZh: '貨架上有白米、麵條和各種生活日用品。'
    }
  ]
};
