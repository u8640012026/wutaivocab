/**
 * Classroom-safe Quick English Chat Phrases for 3D Wutai Town & 3D Town Tag.
 * - Zero free-text keyboard popup on iPad, zero private P2P messaging
 * - Separate curated sets for Town exploration vs Tag gameplay
 */

export const TOWN_QUICK_CHAT_PHRASES = [
  { id: 'town_hello', en: 'Hello! 👋', zh: '哈囉！' },
  { id: 'town_follow', en: 'Follow me! 🏃', zh: '跟我來！' },
  { id: 'town_wait', en: 'Wait for me! ✋', zh: '等等我！' },
  { id: 'town_where', en: 'Where are you? 🔍', zh: '你在哪裡？' },
  { id: 'town_classroom', en: 'Come to the classroom! 🏫', zh: '來教室！' },
  { id: 'town_play_tag', en: "Let's play Tag! 👻", zh: '來玩鬼抓人！' },
  { id: 'town_good_job', en: 'Good job! ⭐', zh: '做得好！' },
  { id: 'town_thanks', en: 'Thank you! 😊', zh: '謝謝你！' }
];

export const TAG_QUICK_CHAT_PHRASES = [
  { id: 'tag_run', en: 'Run! 🏃', zh: '快跑！' },
  { id: 'tag_help', en: 'Help! 😱', zh: '救命！' },
  { id: 'tag_catch', en: 'Catch me! 😜', zh: '來抓我呀！' },
  { id: 'tag_hiding', en: "I'm hiding! 🌳", zh: '我躲起來了！' },
  { id: 'tag_watch_out', en: 'Watch out! ⚠️', zh: '小心！' },
  { id: 'tag_behind', en: 'Behind you! 👀', zh: '在你後面！' },
  { id: 'tag_oh_no', en: 'Oh no! 😅', zh: '糟了！' },
  { id: 'tag_nice', en: 'Haha, nice! 🎉', zh: '哈哈，厲害！' }
];

export const ALL_QUICK_CHAT_PHRASES = [
  ...TOWN_QUICK_CHAT_PHRASES,
  ...TAG_QUICK_CHAT_PHRASES
];

export const QUICK_CHAT_BY_ID = ALL_QUICK_CHAT_PHRASES.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

export function getQuickChatPhrase(phraseId) {
  return QUICK_CHAT_BY_ID[phraseId] || null;
}
