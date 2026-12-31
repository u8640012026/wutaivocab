/**
 * Teacher Backend Authentication & Server-Signed Token Manager.
 * Zero hardcoded passcodes or hashes in frontend JS:
 * - Verifies passcodes against Cloudflare Worker (/api/teacher-auth) and/or Supabase RPC
 *   (wutai_teacher_auth_login / priori_teacher_login) so the exact same PRIORI teacher password works everywhere.
 * - Tracks verified tier ('basic' | 'advanced' | 'superuser') strictly in sessionStorage.
 */

import { supabase } from './supabase';
import {
  clearPrioriTeacherSession
} from '../features/priori/prioriSecurity';

const TEACHER_AUTH_FLAG_KEY = 'wutai_teacher_authed';
const TEACHER_TOKEN_KEY = 'wutai_teacher_token';
const TEACHER_RPC_TOKEN_KEY = 'wutai_teacher_rpc_token';
const TEACHER_ROLE_KEY = 'wutai_teacher_role';
const TEACHER_ACCOUNT_KEY = 'wutai_teacher_account_id';
const SUPERUSER_NEEDS_INIT_KEY = 'wutai_superuser_needs_init';
const TEACHER_SCHEMA_PENDING_KEY = 'wutai_teacher_schema_pending';
let authEpoch = 0;

export function invalidatePendingAuth() {
  authEpoch += 1;
}

const DEFAULT_TOWN_WORKER_HTTP_URL = 'https://wutai-town-do.u8640012026.workers.dev';
const DEFAULT_TOWN_WORKER_WS_URL = 'wss://wutai-town-do.u8640012026.workers.dev/ws/town';

export function resolveTownWorkerHttpUrl() {
  if (import.meta.env.DEV) {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramUrl = params.get('townHttp') || params.get('townWs');
      if (paramUrl) {
        return paramUrl.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:').replace(/\/ws\/town.*$/, '');
      }
    } catch (e) {}
  }

  const envHttp = import.meta.env.VITE_TOWN_3D_HTTP_URL;
  if (envHttp) return envHttp.replace(/\/+$/, '');

  const envWs = import.meta.env.VITE_TOWN_3D_WS_URL;
  if (envWs) {
    return envWs.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:').replace(/\/ws\/town.*$/, '');
  }
  return DEFAULT_TOWN_WORKER_HTTP_URL;
}

export function resolveTownWorkerWsUrl() {
  if (import.meta.env.DEV) {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramWs = params.get('townWs');
      if (paramWs) return paramWs;
    } catch (e) {}
  }
  return import.meta.env.VITE_TOWN_3D_WS_URL || DEFAULT_TOWN_WORKER_WS_URL;
}

export async function computeSha256(str) {
  try {
    const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return '';
  }
}

export function getTeacherToken() {
  try {
    return sessionStorage.getItem(TEACHER_TOKEN_KEY) || '';
  } catch (e) {
    return '';
  }
}

export function getTeacherRpcToken() {
  try {
    return sessionStorage.getItem(TEACHER_RPC_TOKEN_KEY) || '';
  } catch (e) {
    return '';
  }
}

export function hasServerTeacherToken() {
  return Boolean(getTeacherToken());
}

export function isTeacherSessionVerified() {
  try {
    return sessionStorage.getItem(TEACHER_AUTH_FLAG_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function getTeacherTier() {
  try {
    if (!isTeacherSessionVerified()) return 'none';
    const raw = sessionStorage.getItem(TEACHER_ROLE_KEY);
    if (raw === 'superuser' || raw === 'advanced' || raw === 'basic') return raw;
    if (raw === 'verified_teacher') return 'basic';
    return 'basic';
  } catch (e) {
    return 'none';
  }
}

export function hasTeacherTier(requiredTier = 'basic') {
  const rank = { none: 0, basic: 1, advanced: 2, superuser: 3 };
  return (rank[getTeacherTier()] || 0) >= (rank[requiredTier] || 1);
}

export function isSuperuserSession() {
  return getTeacherTier() === 'superuser';
}

export function getVerifiedTeacherAccountId() {
  try {
    return sessionStorage.getItem(TEACHER_ACCOUNT_KEY) || '';
  } catch (e) {
    return '';
  }
}

export function doesSuperuserNeedInit() {
  try {
    return sessionStorage.getItem(SUPERUSER_NEEDS_INIT_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function clearSuperuserNeedInit() {
  try {
    sessionStorage.removeItem(SUPERUSER_NEEDS_INIT_KEY);
    sessionStorage.removeItem(TEACHER_SCHEMA_PENDING_KEY);
  } catch (e) {}
}

export function doesTeacherSchemaNeedSql() {
  try {
    return sessionStorage.getItem(TEACHER_SCHEMA_PENDING_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function clearTeacherVerification() {
  authEpoch += 1;
  try {
    sessionStorage.removeItem(TEACHER_AUTH_FLAG_KEY);
    sessionStorage.removeItem(TEACHER_TOKEN_KEY);
    sessionStorage.removeItem(TEACHER_RPC_TOKEN_KEY);
    sessionStorage.removeItem(TEACHER_ROLE_KEY);
    sessionStorage.removeItem(TEACHER_ACCOUNT_KEY);
    sessionStorage.removeItem(SUPERUSER_NEEDS_INIT_KEY);
    sessionStorage.removeItem(TEACHER_SCHEMA_PENDING_KEY);
    clearPrioriTeacherSession();
  } catch (e) {}
}

function persistAuthSession({
  tier = 'basic',
  accountId = '',
  workerToken = '',
  rpcToken = '',
  schemaPending = false
}) {
  try {
    sessionStorage.setItem(TEACHER_AUTH_FLAG_KEY, 'true');
    sessionStorage.setItem(TEACHER_ROLE_KEY, tier);
    if (accountId) sessionStorage.setItem(TEACHER_ACCOUNT_KEY, String(accountId));
    else sessionStorage.removeItem(TEACHER_ACCOUNT_KEY);
    if (workerToken) sessionStorage.setItem(TEACHER_TOKEN_KEY, workerToken);
    else sessionStorage.removeItem(TEACHER_TOKEN_KEY);
    if (rpcToken) sessionStorage.setItem(TEACHER_RPC_TOKEN_KEY, rpcToken);
    else sessionStorage.removeItem(TEACHER_RPC_TOKEN_KEY);
    sessionStorage.removeItem(SUPERUSER_NEEDS_INIT_KEY);
    if (schemaPending) sessionStorage.setItem(TEACHER_SCHEMA_PENDING_KEY, 'true');
    else sessionStorage.removeItem(TEACHER_SCHEMA_PENDING_KEY);
  } catch (e) {}
}

/**
 * Verifies teacher / superuser passcode strictly server-side (zero passcodes in frontend bundle):
 * - Single identity authority via Supabase `wutai_teacher_auth_login` (with strict p_gate separation)
 * - Exchanges verified rpcToken with Cloudflare Worker DO (`/api/teacher-auth`) for 3D WS token even on 980002+
 * - Checks `authEpoch` after every async boundary so student login invalidates any in-flight teacher verification.
 */
export async function verifyTeacherPasscode(password, { accountId = null, gate = 'teacher' } = {}) {
  const cleanPw = typeof password === 'string' ? password.trim() : '';
  const cleanGate = gate === 'superuser' ? 'superuser' : 'teacher';
  if (!cleanPw) {
    return { success: false, error: '請輸入通行密碼' };
  }

  const myEpoch = authEpoch;
  const workerBaseUrl = resolveTownWorkerHttpUrl();

  // Primary authority: unified Supabase wutai_teacher_auth_login RPC -> mints revocable rpcToken, then exchanges for Worker WS token
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_auth_login', {
      p_password: cleanPw,
      p_account_id: accountId || null,
      p_gate: cleanGate
    });

    if (myEpoch !== authEpoch) {
      return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
    }

    if (!error) {
      if (data?.locked) {
        return { success: false, locked: true, error: data.error || '嘗試次數過多，請 15 分鐘後再試' };
      }
      if (data?.authorized && data?.token) {
        const resolvedTier = data.tier || 'basic';
        if (cleanGate === 'superuser' && resolvedTier !== 'superuser') {
          return { success: false, error: '此為 980000 專屬通道，請輸入最高管理密碼' };
        }
        if (cleanGate !== 'superuser' && resolvedTier === 'superuser') {
          return { success: false, error: '請改由首頁最下方開發團隊文字或 Ctrl+Shift+A 進入 980000' };
        }

        let finalWorkerToken = '';
        if (workerBaseUrl) {
          try {
            const exResp = await fetch(`${workerBaseUrl}/api/teacher-auth`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ rpcToken: data.token })
            });
            if (myEpoch !== authEpoch) {
              return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
            }
            const exData = await exResp.json().catch(() => ({}));
            if (exResp.status === 429 || exData?.locked) {
              return { success: false, locked: true, error: exData?.error || '嘗試次數過多，請稍後再試' };
            }
            if (exResp.ok && exData?.ok && exData?.token) {
              finalWorkerToken = exData.token;
            }
          } catch {}
        }
        if (myEpoch !== authEpoch) {
          return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
        }
        persistAuthSession({
          tier: resolvedTier,
          accountId: data.accountId || accountId || '980001',
          workerToken: finalWorkerToken,
          rpcToken: data.token,
          schemaPending: false
        });
        return {
          success: true,
          tier: resolvedTier,
          role: resolvedTier,
          accountId: data.accountId || accountId || '980001',
          displayName: data.displayName || '',
          hasPin: Boolean(data.hasPin),
          schemaPending: false,
          token: finalWorkerToken,
          rpcToken: data.token,
          mode: 'server'
        };
      }
      return { success: false, error: data?.error || '密碼錯誤，請重新輸入' };
    }
    return { success: false, error: error.message || '教師認證服務尚未就緒，請通知管理員確認 SQL 設定' };
  } catch (err) {
    // Offline/network outage fallback ONLY when Supabase RPC is unreachable and optional local Worker is present
    if (workerBaseUrl) {
      try {
        const hashed = await computeSha256(cleanPw);
        const resp = await fetch(`${workerBaseUrl}/api/teacher-auth`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcodeHash: hashed })
        });
        if (myEpoch !== authEpoch) {
          return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
        }
        const data = await resp.json().catch(() => ({}));
        if (resp.status === 429 || data?.locked) {
          return { success: false, locked: true, error: data?.error || '嘗試次數過多，請稍後再試' };
        }
        if (resp.ok && data?.ok && data?.token) {
          const wTier = data.role === 'superuser' ? 'superuser' : 'basic';
          if (cleanGate === 'superuser' && wTier !== 'superuser') {
            return { success: false, error: '此為 980000 專屬通道，請輸入最高管理密碼' };
          }
          if (cleanGate !== 'superuser' && wTier === 'superuser') {
            return { success: false, error: '請改由首頁最下方開發團隊文字或 Ctrl+Shift+A 進入 980000' };
          }
          persistAuthSession({
            tier: wTier,
            accountId: wTier === 'superuser' ? '980000' : '980001',
            workerToken: data.token,
            rpcToken: ''
          });
          return {
            success: true,
            tier: wTier,
            role: wTier,
            accountId: wTier === 'superuser' ? '980000' : '980001',
            token: data.token,
            mode: 'worker'
          };
        }
      } catch {}
    }
  }

  return { success: false, error: '密碼錯誤，請重新輸入' };
}

/**
 * Classroom games (Dual Claw / Word Push) accept BOTH standard teacher passcodes (980001+)
 * AND the 980000 superuser passcode, matching workers/wutai-claw-do's tier check.
 */
export async function verifyClassroomTeacherPasscode(password) {
  const clean = String(password || '').trim();
  if (!clean) return { success: false, error: '請輸入教師密碼' };
  const first = await verifyTeacherPasscode(clean, { gate: 'teacher' });
  if (first?.success || first?.locked || first?.cancelled) return first;
  const second = await verifyTeacherPasscode(clean, { gate: 'superuser' });
  if (second?.success || second?.locked || second?.cancelled) return second;
  return first;
}
