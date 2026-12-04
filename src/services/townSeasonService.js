import { useState, useEffect, useCallback } from 'react';
import {
  resolveTownWorkerHttpUrl,
  isSuperuserSession,
  getTeacherToken,
  getTeacherRpcToken
} from './teacherAuthService';

export const VALID_SEASON_OVERRIDES = ['auto', 'spring', 'summer', 'autumn', 'winter'];
export const CONCRETE_SEASONS = ['spring', 'summer', 'autumn', 'winter'];

const SUPERUSER_LOCAL_PREVIEW_KEY = 'wutaivocab_superuser_season_preview';
let cachedGlobalSeasonOverride = 'auto';
let hasFetchedGlobalSeason = false;

export function getAutoTaiwanSeason(now = new Date()) {
  let month = now.getMonth() + 1;
  try {
    const mStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei',
      month: 'numeric'
    }).format(now);
    const parsed = Number(mStr);
    if (parsed >= 1 && parsed <= 12) month = parsed;
  } catch {}
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function resolveEffectiveSeason(overrideMode = 'auto') {
  const clean = VALID_SEASON_OVERRIDES.includes(overrideMode) ? overrideMode : 'auto';
  if (clean === 'auto') return getAutoTaiwanSeason();
  return clean;
}

export const SEASON_META = {
  auto: {
    id: 'auto',
    icon: '🗓️',
    zh: '自動依台灣季節',
    en: 'Auto (Date)',
    shortZh: '自動',
    shortEn: 'Auto'
  },
  spring: {
    id: 'spring',
    icon: '🌸',
    zh: '春・霧臺櫻花季',
    en: 'Spring Sakura',
    shortZh: '春櫻',
    shortEn: 'Spring',
    panoramaDay: '/assets/town/town_map_panorama_spring.webp',
    panoramaNight: '/assets/town/town_map_panorama_spring_night.webp',
    particleSprites: Array.from({ length: 8 }, (_, i) => `/assets/town/particles/spring_${i + 1}.png`)
  },
  summer: {
    id: 'summer',
    icon: '☀️',
    zh: '夏・青翠山林',
    en: 'Summer Lush',
    shortZh: '夏綠',
    shortEn: 'Summer',
    panoramaDay: '/assets/town/town_map_panorama.webp',
    panoramaNight: '/assets/town/town_map_panorama_night.webp',
    particleSprites: []
  },
  autumn: {
    id: 'autumn',
    icon: '🍁',
    zh: '秋・金楓落葉',
    en: 'Autumn Foliage',
    shortZh: '秋楓',
    shortEn: 'Autumn',
    panoramaDay: '/assets/town/town_map_panorama_autumn.webp',
    panoramaNight: '/assets/town/town_map_panorama_autumn_night.webp',
    particleSprites: Array.from({ length: 8 }, (_, i) => `/assets/town/particles/autumn_${i + 1}.png`)
  },
  winter: {
    id: 'winter',
    icon: '❄️',
    zh: '冬・白雪小鎮',
    en: 'Winter Snow',
    shortZh: '冬雪',
    shortEn: 'Winter',
    panoramaDay: '/assets/town/town_map_panorama_winter.webp',
    panoramaNight: '/assets/town/town_map_panorama_winter_night.webp',
    particleSprites: Array.from({ length: 8 }, (_, i) => `/assets/town/particles/winter_${i + 1}.png`)
  }
};

export function getSuperuserLocalSeasonPreview() {
  if (!isSuperuserSession()) return null;
  try {
    const val = sessionStorage.getItem(SUPERUSER_LOCAL_PREVIEW_KEY);
    if (val && CONCRETE_SEASONS.includes(val)) return val;
  } catch {}
  return null;
}

export function setSuperuserLocalSeasonPreview(seasonOrNull) {
  try {
    if (!isSuperuserSession() || !seasonOrNull || !CONCRETE_SEASONS.includes(seasonOrNull)) {
      sessionStorage.removeItem(SUPERUSER_LOCAL_PREVIEW_KEY);
    } else {
      sessionStorage.setItem(SUPERUSER_LOCAL_PREVIEW_KEY, seasonOrNull);
    }
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wutai-season-changed'));
  }
}

export async function fetchGlobalTownSeason() {
  const httpUrl = resolveTownWorkerHttpUrl();
  if (!httpUrl) return cachedGlobalSeasonOverride;
  try {
    const resp = await fetch(`${httpUrl}/api/town-season`, { cache: 'no-store' });
    if (!resp.ok) return cachedGlobalSeasonOverride;
    const data = await resp.json();
    const s = String(data?.seasonOverride || 'auto');
    if (VALID_SEASON_OVERRIDES.includes(s)) {
      hasFetchedGlobalSeason = true;
      if (cachedGlobalSeasonOverride !== s) {
        cachedGlobalSeasonOverride = s;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wutai-season-changed'));
        }
      }
    }
  } catch {}
  return cachedGlobalSeasonOverride;
}

export async function saveGlobalTownSeason(nextSeason) {
  const clean = VALID_SEASON_OVERRIDES.includes(nextSeason) ? nextSeason : 'auto';
  const httpUrl = resolveTownWorkerHttpUrl();
  if (!httpUrl) return { ok: false, error: 'Worker URL not configured' };
  try {
    const resp = await fetch(`${httpUrl}/api/town-season`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seasonOverride: clean,
        teacherToken: getTeacherToken(),
        rpcToken: getTeacherRpcToken()
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.ok) {
      cachedGlobalSeasonOverride = data.seasonOverride || clean;
      hasFetchedGlobalSeason = true;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wutai-season-changed'));
      }
      return { ok: true, seasonOverride: cachedGlobalSeasonOverride };
    }
    return { ok: false, error: data?.error || 'Request failed' };
  } catch {
    return { ok: false, error: 'Network error' };
  }
}

export function useTownSeason(wsGlobalOverride = null) {
  const [globalOverride, setGlobalOverride] = useState(() =>
    wsGlobalOverride && VALID_SEASON_OVERRIDES.includes(wsGlobalOverride)
      ? wsGlobalOverride
      : cachedGlobalSeasonOverride
  );
  const [localPreview, setLocalPreviewState] = useState(() => getSuperuserLocalSeasonPreview());

  useEffect(() => {
    if (wsGlobalOverride && VALID_SEASON_OVERRIDES.includes(wsGlobalOverride)) {
      cachedGlobalSeasonOverride = wsGlobalOverride;
      hasFetchedGlobalSeason = true;
      setGlobalOverride(wsGlobalOverride);
    }
  }, [wsGlobalOverride]);

  useEffect(() => {
    const sync = () => {
      setGlobalOverride(
        wsGlobalOverride && VALID_SEASON_OVERRIDES.includes(wsGlobalOverride)
          ? wsGlobalOverride
          : cachedGlobalSeasonOverride
      );
      setLocalPreviewState(getSuperuserLocalSeasonPreview());
    };
    window.addEventListener('wutai-season-changed', sync);
    if (!wsGlobalOverride && !hasFetchedGlobalSeason) {
      fetchGlobalTownSeason();
    } else if (!wsGlobalOverride) {
      fetchGlobalTownSeason();
    }
    return () => window.removeEventListener('wutai-season-changed', sync);
  }, [wsGlobalOverride]);

  const setLocalPreview = useCallback((seasonOrNull) => {
    setSuperuserLocalSeasonPreview(seasonOrNull);
  }, []);

  const effectiveSeason = localPreview
    ? resolveEffectiveSeason(localPreview)
    : resolveEffectiveSeason(globalOverride);

  return {
    globalOverride,
    localPreview,
    effectiveSeason,
    setLocalPreview,
    saveGlobalSeason: saveGlobalTownSeason
  };
}
