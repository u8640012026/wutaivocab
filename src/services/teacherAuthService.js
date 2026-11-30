/**
 * Teacher Backend Authentication & Server-Signed Token Manager.
 * Zero hardcoded passcodes or hashes in frontend JS:
 * - Verifies passcodes against Cloudflare Worker (/api/teacher-auth) and/or Supabase RPC
 *   (wutai_teacher_auth_login / priori_teacher_login) so the exact same PRIORI teacher password works everywhere.
 * - Tracks verified tier ('basic' | 'advanced' | 'superuser') strictly in sessionStorage.
 */

import { supabase } from './supabase';
import {
  loginPrioriTeacherServer,
  savePrioriTeacherSession,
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
      if (myEpoch !== authEpoch) {
        return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
      }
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

  // Try unified Supabase teacher RPC first (supports 3-arg hardened signature and backward-compatible 2-arg fallback prior to SQL migration)
  try {
    let { data, error } = await supabase.rpc('wutai_teacher_auth_login', {
      p_password: cleanPw,
      p_account_id: accountId || null,
      p_gate: cleanGate
    });
    let schemaUpgradeNeeded = false;

    if (error && (error.code === 'PGRST202' || error.code === '42883' || String(error.message || '').toLowerCase().includes('wutai_teacher_auth_login'))) {
      const legacyAttempt = await supabase.rpc('wutai_teacher_auth_login', {
        p_password: cleanPw,
        p_account_id: accountId || null
      });
      if (!legacyAttempt.error) {
        data = legacyAttempt.data;
        error = null;
        schemaUpgradeNeeded = true;
      } else {
        error = legacyAttempt.error;
      }
    }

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

        let finalWorkerToken = workerResult?.token || '';
        // If personal account (980002+) didn't match Worker's static hash, exchange Supabase rpcToken for a Worker WS token
        if (workerBaseUrl && !finalWorkerToken && !schemaUpgradeNeeded) {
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
          schemaPending: schemaUpgradeNeeded
        });
        return {
          success: true,
          tier: resolvedTier,
          role: resolvedTier,
          accountId: data.accountId || accountId || '980001',
          displayName: data.displayName || '',
          hasPin: Boolean(data.hasPin),
          schemaPending: schemaUpgradeNeeded,
          token: finalWorkerToken,
          rpcToken: data.token,
          mode: 'server'
        };
      }
      return { success: false, error: data?.error || '密碼錯誤，請重新輸入' };
    } else {
      // If wutai_teacher_auth_login does not exist yet (PGRST202/42883), delegate general teacher gate cleanly to PRIORI RPC
      const msg = String(error.message || '').toLowerCase();
      if (cleanGate !== 'superuser' && (error.code === 'PGRST202' || error.code === '42883' || msg.includes('wutai_teacher_auth_login'))) {
        const prioriRes = await loginPrioriTeacherServer(cleanPw, { autoSaveSession: false, skipUnifiedCheck: true });
        if (myEpoch !== authEpoch) {
          return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
        }
        if (prioriRes.ok && prioriRes.session) {
          savePrioriTeacherSession(prioriRes.session);
          const resolvedTier = workerResult?.tier === 'superuser' ? 'superuser' : 'basic';
          persistAuthSession({
            tier: resolvedTier,
            accountId: prioriRes.session.teacherId || '980001',
            workerToken: workerResult?.token || '',
            rpcToken: prioriRes.session.token || '',
            schemaPending: true
          });
          return {
            success: true,
            tier: resolvedTier,
            role: resolvedTier,
            accountId: prioriRes.session.teacherId || '980001',
            displayName: prioriRes.session.displayName || '授權教師',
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
    if (cleanGate !== 'superuser' && !workerResult) {
      const prioriRes = await loginPrioriTeacherServer(cleanPw, { autoSaveSession: false, skipUnifiedCheck: true });
      if (myEpoch !== authEpoch) {
        return { success: false, cancelled: true, error: '登入身分已切換，請重新驗證' };
      }
      if (prioriRes.ok && prioriRes.session) {
        savePrioriTeacherSession(prioriRes.session);
        persistAuthSession({
          tier: 'basic',
          accountId: prioriRes.session.teacherId || '980001',
          workerToken: '',
          rpcToken: prioriRes.session.token || '',
          schemaPending: true
        });
        return {
          success: true,
          tier: 'basic',
          role: 'basic',
          accountId: prioriRes.session.teacherId || '980001',
          displayName: prioriRes.session.displayName || '授權教師',
          schemaPending: true,
          token: '',
          mode: 'priori_rpc'
        };
      }
    }
  }

  if (workerResult && myEpoch === authEpoch) {
    if (cleanGate === 'superuser' && workerResult.tier !== 'superuser') {
      return { success: false, error: '此為 980000 專屬通道，請輸入最高管理密碼' };
    }
    persistAuthSession({
      tier: workerResult.tier,
      accountId: workerResult.tier === 'superuser' ? '980000' : '980001',
      workerToken: workerResult.token,
      rpcToken: ''
    });
    return {
      success: true,
      tier: workerResult.tier,
      role: workerResult.tier,
      accountId: workerResult.tier === 'superuser' ? '980000' : '980001',
      token: workerResult.token,
      mode: 'worker'
    };
  }

  return { success: false, error: '密碼錯誤，請重新輸入' };
}
