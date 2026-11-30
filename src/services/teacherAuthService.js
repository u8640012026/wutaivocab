/**
 * Teacher Backend Authentication & Server-Signed Token Manager.
 * Zero hardcoded passcodes or hashes in frontend JS:
 * - Verifies passcodes against Cloudflare Worker (/api/teacher-auth) and/or Supabase RPC
 *   (wutai_teacher_auth_login / priori_teacher_login) so the exact same PRIORI teacher password works everywhere.
 * - Tracks verified tier ('basic' | 'advanced' | 'superuser') strictly in sessionStorage.
 */

import { supabase } from './supabase';
import { loginPrioriTeacherServer, clearPrioriTeacherSession } from '../features/priori/prioriSecurity';

const TEACHER_AUTH_FLAG_KEY = 'wutai_teacher_authed';
const TEACHER_TOKEN_KEY = 'wutai_teacher_token';
const TEACHER_RPC_TOKEN_KEY = 'wutai_teacher_rpc_token';
const TEACHER_ROLE_KEY = 'wutai_teacher_role';
const TEACHER_ACCOUNT_KEY = 'wutai_teacher_account_id';
const SUPERUSER_NEEDS_INIT_KEY = 'wutai_superuser_needs_init';
const TEACHER_SCHEMA_PENDING_KEY = 'wutai_teacher_schema_pending';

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
  return '';
}

export function resolveTownWorkerWsUrl() {
  if (import.meta.env.DEV) {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramWs = params.get('townWs');
      if (paramWs) return paramWs;
    } catch (e) {}
  }
  return import.meta.env.VITE_TOWN_3D_WS_URL || '';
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
  superuserNeedsInit = false,
  schemaPending = false
}) {
  try {
    sessionStorage.setItem(TEACHER_AUTH_FLAG_KEY, 'true');
    sessionStorage.setItem(TEACHER_ROLE_KEY, tier);
    if (accountId) sessionStorage.setItem(TEACHER_ACCOUNT_KEY, String(accountId));
    if (workerToken) sessionStorage.setItem(TEACHER_TOKEN_KEY, workerToken);
    if (rpcToken) sessionStorage.setItem(TEACHER_RPC_TOKEN_KEY, rpcToken);
    if (superuserNeedsInit) sessionStorage.setItem(SUPERUSER_NEEDS_INIT_KEY, 'true');
    else sessionStorage.removeItem(SUPERUSER_NEEDS_INIT_KEY);
    if (schemaPending) sessionStorage.setItem(TEACHER_SCHEMA_PENDING_KEY, 'true');
    else sessionStorage.removeItem(TEACHER_SCHEMA_PENDING_KEY);
  } catch (e) {}
}

/**
 * Verifies teacher / superuser passcode strictly server-side (zero passcodes in frontend bundle):
 * 1. If Town 3D Worker HTTP URL is configured, verifies HMAC token with rate limiting.
 * 2. Verifies against Supabase `wutai_teacher_auth_login` RPC (and falls back cleanly to
 *    existing `priori_teacher_login` RPC if the tiered SQL migration has not yet run).
 */
export async function verifyTeacherPasscode(password, { accountId = null } = {}) {
  const cleanPw = typeof password === 'string' ? password.trim() : '';
  if (!cleanPw) {
    return { success: false, error: '請輸入通行密碼' };
  }

  let workerResult = null;
  const workerBaseUrl = resolveTownWorkerHttpUrl();
  if (workerBaseUrl) {
    try {
      const hashed = await computeSha256(cleanPw);
      const resp = await fetch(`${workerBaseUrl}/api/teacher-auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcodeHash: hashed })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 429 || data?.locked) {
        return { success: false, locked: true, error: data?.error || '嘗試次數過多，請稍後再試' };
      }
      if (resp.ok && data?.ok && data?.token) {
        workerResult = {
          token: data.token,
          tier: data.role === 'superuser' ? 'superuser' : 'basic'
        };
      }
    } catch (e) {
      // Network error on optional 3D worker; Supabase RPC check still runs below
    }
  }

  // Try unified Supabase teacher RPC first
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_auth_login', {
      p_password: cleanPw,
      p_account_id: accountId || null
    });

    if (!error) {
      if (data?.locked) {
        return { success: false, locked: true, error: data.error || '嘗試次數過多，請 15 分鐘後再試' };
      }
      if (data?.authorized && data?.token) {
        const resolvedTier = workerResult?.tier === 'superuser' ? 'superuser' : (data.tier || 'basic');
        persistAuthSession({
          tier: resolvedTier,
          accountId: data.accountId || accountId || '',
          workerToken: workerResult?.token || '',
          rpcToken: data.token,
          superuserNeedsInit: Boolean(data.superuserNeedsInit)
        });
        return {
          success: true,
          tier: resolvedTier,
          role: resolvedTier,
          accountId: data.accountId || '',
          displayName: data.displayName || '',
          hasPin: Boolean(data.hasPin),
          superuserNeedsInit: Boolean(data.superuserNeedsInit),
          token: workerResult?.token || '',
          rpcToken: data.token,
          mode: 'server'
        };
      }
      if (!workerResult) {
        return { success: false, error: data?.error || '密碼錯誤，請重新輸入' };
      }
    } else {
      // If wutai_teacher_auth_login does not exist yet (PGRST202/42883), delegate cleanly to PRIORI teacher RPC!
      const msg = String(error.message || '').toLowerCase();
      if (error.code === 'PGRST202' || error.code === '42883' || msg.includes('wutai_teacher_auth_login')) {
        const prioriRes = await loginPrioriTeacherServer(cleanPw);
        if (prioriRes.ok && prioriRes.session) {
          const isSuper = workerResult?.tier === 'superuser' || prioriRes.session.teacherId === 'superuser';
          const resolvedTier = isSuper ? 'superuser' : 'advanced';
          persistAuthSession({
            tier: resolvedTier,
            accountId: prioriRes.session.teacherId || '980001',
            workerToken: workerResult?.token || '',
            rpcToken: prioriRes.session.token || '',
            superuserNeedsInit: true,
            schemaPending: true
          });
          return {
            success: true,
            tier: resolvedTier,
            role: resolvedTier,
            accountId: prioriRes.session.teacherId || '980001',
            displayName: prioriRes.session.displayName || '授權教師',
            superuserNeedsInit: true,
            schemaPending: true,
            token: workerResult?.token || '',
            mode: 'priori_rpc'
          };
        }
        if (!workerResult) {
          return { success: false, error: prioriRes.error || '密碼錯誤，請重新輸入' };
        }
      }
    }
  } catch (err) {
    // Fallback to PRIORI RPC on transient error if Worker wasn't sole auth
    if (!workerResult) {
      const prioriRes = await loginPrioriTeacherServer(cleanPw);
      if (prioriRes.ok && prioriRes.session) {
        const resolvedTier = prioriRes.session.teacherId === 'superuser' ? 'superuser' : 'advanced';
        persistAuthSession({
          tier: resolvedTier,
          accountId: prioriRes.session.teacherId || '980001',
          rpcToken: prioriRes.session.token || '',
          superuserNeedsInit: true,
          schemaPending: true
        });
        return {
          success: true,
          tier: resolvedTier,
          role: resolvedTier,
          accountId: prioriRes.session.teacherId || '980001',
          displayName: prioriRes.session.displayName || '授權教師',
          superuserNeedsInit: true,
          schemaPending: true,
          token: '',
          mode: 'priori_rpc'
        };
      }
    }
  }

  if (workerResult) {
    persistAuthSession({
      tier: workerResult.tier,
      accountId: workerResult.tier === 'superuser' ? '980000' : '980001',
      workerToken: workerResult.token
    });
    return {
      success: true,
      tier: workerResult.tier,
      role: workerResult.tier,
      token: workerResult.token,
      mode: 'worker'
    };
  }

  return { success: false, error: '密碼錯誤，請重新輸入' };
}
