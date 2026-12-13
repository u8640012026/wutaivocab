import { containsProfanity } from '../services/profanityFilter.js';
import {
  validateGuestPrefix,
  DEFAULT_GUEST_PREFIX_ZH,
  DEFAULT_GUEST_PREFIX_EN,
  pad2
} from './studentIdHelper.js';
import { getCurrentSemesterId } from './semesterHelper.js';

const SAFE_DAILY_QUEST_KEYS = [
  '_arena_unlocked',
  '_avatar_wardrobe',
  '_daily_adventure',
  '_grimoire_epoch'
];

const toBase64Url = (str) => {
  const bytes = new TextEncoder().encode(String(str || ''));
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (b64u) => {
  const padded = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
};

const fnv1aHex = (str) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const pickSafeDailyQuest = (dq) => {
  if (!dq || typeof dq !== 'object' || Array.isArray(dq)) return {};
  const out = {};
  for (const key of SAFE_DAILY_QUEST_KEYS) {
    if (dq[key] !== undefined) {
      out[key] = dq[key];
    }
  }
  return out;
};

export const encodeGuestSaveCode = ({ profile, grimoireProgress = {}, grimoireHistory = [] }) => {
  const prefixRes = validateGuestPrefix(
    profile?.custom_prefix || profile?.daily_quest?._guest_prefix || '',
    'zh-TW'
  );
  const customPrefix = prefixRes.valid && prefixRes.cleaned ? prefixRes.cleaned : DEFAULT_GUEST_PREFIX_ZH;

  const rawLg = pad2(profile?.learning_grade || profile?.daily_quest?._learning_grade || '99');
  const learningGrade = /^0[1-6]$/.test(rawLg) ? rawLg : '99';

  const nickname = String(profile?.nickname || '探索勇士').trim().slice(0, 12) || '探索勇士';

  const payload = {
    v: 1,
    p: customPrefix,
    n: nickname,
    lg: learningGrade,
    av: String(profile?.avatar_id || 'boy_scout').slice(0, 40),
    fr: String(profile?.avatar_frame || 'frame_slate').slice(0, 40),
    c: Math.max(0, Math.min(100000, Math.round(Number(profile?.coins) || 0))),
    q: Math.max(0, Math.min(7200, Math.round(Number(profile?.quest_points) || 0))),
    s: String(profile?.semester_id || getCurrentSemesterId()).slice(0, 16),
    inv: Array.isArray(profile?.inventory) ? profile.inventory.slice(0, 200) : [],
    dq: pickSafeDailyQuest(profile?.daily_quest),
    gp: (grimoireProgress && typeof grimoireProgress === 'object' && !Array.isArray(grimoireProgress))
      ? grimoireProgress
      : {},
    gh: Array.isArray(grimoireHistory) ? grimoireHistory.slice(0, 30) : []
  };

  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const sig = fnv1aHex(body);
  return `WT1-${body}.${sig}`;
};

export const decodeGuestSaveCode = (rawCode, lang = 'zh-TW') => {
  const isZh = lang === 'zh-TW';
  const cleaned = String(rawCode || '').replace(/\s+/g, '');
  if (!cleaned) {
    return {
      ok: false,
      error: isZh ? '請貼上 WT1- 開頭的存檔繼承碼' : 'Please paste a save code starting with WT1-.'
    };
  }

  const match = cleaned.match(/^WT1-([A-Za-z0-9_-]+)\.([0-9a-fA-F]{8})$/);
  if (!match) {
    return {
      ok: false,
      error: isZh
        ? '存檔繼承碼格式無效，請確認是否完整複製（應為 WT1-...）'
        : 'Invalid save code format. Please ensure the full WT1- code is pasted.'
    };
  }

  const [, body, sig] = match;
  if (fnv1aHex(body) !== sig.toLowerCase()) {
    return {
      ok: false,
      error: isZh
        ? '存檔繼承碼校驗失敗，可能漏複製字元或內容已損毀'
        : 'Save code checksum mismatch. It may be incomplete or corrupted.'
    };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(fromBase64Url(body));
  } catch {
    return {
      ok: false,
      error: isZh ? '存檔繼承碼無法解析，請重新複製' : 'Could not decode save code payload.'
    };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
    return {
      ok: false,
      error: isZh ? '不支援的存檔繼承碼版本' : 'Unsupported save code version.'
    };
  }

  const prefixCheck = validateGuestPrefix(parsed.p, lang);
  const prefix = prefixCheck.valid && prefixCheck.cleaned
    ? prefixCheck.cleaned
    : (isZh ? DEFAULT_GUEST_PREFIX_ZH : DEFAULT_GUEST_PREFIX_EN);

  let nickname = String(parsed.n || '').trim().slice(0, 12);
  if (containsProfanity(nickname)) {
    nickname = '文明好學生';
  }
  if (!nickname) {
    nickname = isZh ? '探索勇士' : 'Explorer';
  }

  const rawLg = pad2(parsed.lg || '99');
  const learningGrade = /^0[1-6]$/.test(rawLg) ? rawLg : '99';

  const coins = Math.max(0, Math.min(100000, Math.round(Number(parsed.c) || 0)));
  const questPoints = Math.max(0, Math.min(7200, Math.round(Number(parsed.q) || 0)));
  const inventory = Array.isArray(parsed.inv)
    ? parsed.inv.filter((item) => item && (typeof item === 'string' || typeof item === 'object')).slice(0, 200)
    : [];
  const safeDq = pickSafeDailyQuest(parsed.dq);
  const grimoireProgress = (parsed.gp && typeof parsed.gp === 'object' && !Array.isArray(parsed.gp))
    ? parsed.gp
    : {};
  const grimoireHistory = Array.isArray(parsed.gh) ? parsed.gh.slice(0, 30) : [];

  const profile = {
    student_id: '999999',
    grade: '99',
    class: '99',
    seat: '99',
    custom_prefix: prefix,
    learning_grade: learningGrade,
    nickname,
    avatar_id: typeof parsed.av === 'string' && parsed.av.trim() ? parsed.av.trim().slice(0, 40) : 'boy_scout',
    avatar_frame: typeof parsed.fr === 'string' && parsed.fr.trim() ? parsed.fr.trim().slice(0, 40) : 'frame_slate',
    coins,
    quest_points: questPoints,
    semester_id: typeof parsed.s === 'string' && parsed.s.trim() ? parsed.s.trim().slice(0, 16) : getCurrentSemesterId(),
    semester_history: [],
    inventory,
    daily_quest: safeDq,
    updated_at: new Date().toISOString()
  };

  return {
    ok: true,
    profile,
    grimoireProgress,
    grimoireHistory,
    summary: {
      prefix,
      nickname,
      learningGrade,
      coins,
      questPoints,
      inventoryCount: inventory.length
    }
  };
};
