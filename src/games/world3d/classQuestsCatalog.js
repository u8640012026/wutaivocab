/**
 * Textbook-aligned 5-minute Classroom Quest Catalog for Wutai Town 3D.
 * Organized by building so teachers can dispatch quests from the exact same
 * catalog and expand building-by-building (Supermarket -> Bookstore -> Clinic -> Station).
 */

export const CLASS_QUEST_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const SUPERMARKET_SHOP_COORDS = [11.6, -17.8];

export const CLASS_QUEST_TEMPLATES = [
  {
    id: 'quest_supermarket_apple',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'apple_item',
    icon: '🍎',
    title: '去黑熊超市買 1 顆「香甜紅蘋果 (Red Apple)」回教室！',
    wordEn: 'Red Apple',
    sentenceEn: 'I want a red apple, please.',
    price: 10,
    shopCoords: SUPERMARKET_SHOP_COORDS
  },
  {
    id: 'quest_supermarket_banana',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'banana_item',
    icon: '🍌',
    title: '去黑熊超市買 1 根「熟甜香蕉 (Banana)」回教室！',
    wordEn: 'Banana',
    sentenceEn: 'May I have a yellow banana, please?',
    price: 10,
    shopCoords: SUPERMARKET_SHOP_COORDS
  },
  {
    id: 'quest_supermarket_milk',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'milk_item',
    icon: '🥛',
    title: '去黑熊超市買 1 瓶「純淨冰牛奶 (Cold Milk)」回教室！',
    wordEn: 'Cold Milk',
    sentenceEn: 'I would like some cold milk, please.',
    price: 20,
    shopCoords: SUPERMARKET_SHOP_COORDS
  },
  {
    id: 'quest_supermarket_juice',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'juice_item',
    icon: '🧃',
    title: '去黑熊超市買 1 杯「鮮榨柳橙汁 (Orange Juice)」回教室！',
    wordEn: 'Orange Juice',
    sentenceEn: 'One orange juice, please. Thank you!',
    price: 25,
    shopCoords: SUPERMARKET_SHOP_COORDS
  },
  {
    id: 'quest_supermarket_sandwich',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'sandwich_item',
    icon: '🥪',
    title: '去黑熊超市買 1 份「總匯三明治 (Sandwich)」回教室！',
    wordEn: 'Sandwich',
    sentenceEn: 'I want a sandwich for lunch, please.',
    price: 30,
    shopCoords: SUPERMARKET_SHOP_COORDS
  },
  {
    id: 'quest_supermarket_pizza',
    shopId: 'supermarket',
    shopNameZh: '黑熊超市',
    targetItemId: 'pizza_item',
    icon: '🍕',
    title: '去黑熊超市買 1 片「起司披薩 (Pizza Slice)」回教室！',
    wordEn: 'Pizza Slice',
    sentenceEn: 'Let us share a cheese pizza slice!',
    price: 45,
    shopCoords: SUPERMARKET_SHOP_COORDS
  }
];
