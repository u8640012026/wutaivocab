import { supabase } from './supabase';

const SHARED_TEACHER_FALLBACK = [
  { accountId: '980001', displayName: '共用教師帳號', tier: 'basic' }
];

/**
 * Fetches teacher dropdown accounts (`980001` shared + `980002+` personal).
 * `980000` (superuser) is strictly excluded by the server RPC and never returned.
 */
export async function listPublicTeacherAccounts() {
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_list_public');
    if (error || !Array.isArray(data) || data.length === 0) {
      return { ok: true, accounts: SHARED_TEACHER_FALLBACK, schemaPending: Boolean(error) };
    }
    const safeList = data.filter((a) => a?.accountId && a.accountId !== '980000');
    return { ok: true, accounts: safeList.length ? safeList : SHARED_TEACHER_FALLBACK, schemaPending: false };
  } catch {
    return { ok: true, accounts: SHARED_TEACHER_FALLBACK, schemaPending: true };
  }
}

export async function registerPersonalTeacherAccount({ displayName, password, pin4 = '' }) {
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_register', {
      p_display_name: String(displayName || '').trim(),
      p_password: String(password || '').trim(),
      p_pin4: String(pin4 || '').trim()
    });
    if (error) {
      return {
        ok: false,
        schemaPending: error.code === 'PGRST202' || error.code === '42883',
        error: 'Supabase 尚未執行教師帳號腳本 (supabase_teacher_accounts.sql)，暫請使用 980001 共用教師帳號。'
      };
    }
    return data || { ok: false, error: '註冊失敗' };
  } catch (err) {
    return { ok: false, error: err?.message || '連線失敗' };
  }
}

export async function verifyPersonalTeacherLogin({ accountId, password = '', pin4 = '' }) {
  if (String(accountId) === '980000') {
    return { ok: false, error: '無效教師帳號' };
  }
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_verify_account', {
      p_account_id: String(accountId || '').trim(),
      p_password: String(password || '').trim(),
      p_pin4: String(pin4 || '').trim()
    });
    if (error) {
      return {
        ok: false,
        error: '個人帳號驗證服務尚未就緒'
      };
    }
    return data || { ok: false, error: '驗證失敗' };
  } catch (err) {
    return { ok: false, error: err?.message || '連線失敗' };
  }
}

export async function listTeacherAccountsForSuperuser(rpcToken) {
  if (!rpcToken) return { ok: false, accounts: [], error: 'Missing superuser token' };
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_admin_list', { p_token: rpcToken });
    if (error) return { ok: false, accounts: [], error: error.message };
    return data || { ok: false, accounts: [] };
  } catch (err) {
    return { ok: false, accounts: [], error: err?.message || 'Fetch error' };
  }
}

export async function setTeacherAccountTier(rpcToken, targetId, tier) {
  if (!rpcToken) return { ok: false, error: 'Missing superuser token' };
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_admin_set_tier', {
      p_token: rpcToken,
      p_target_id: targetId,
      p_tier: tier
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: false };
  } catch (err) {
    return { ok: false, error: err?.message || 'Update error' };
  }
}

export async function setupSuperuserCredentials(rpcToken, newPassword, pin4 = '') {
  if (!rpcToken) return { ok: false, error: 'Missing session token' };
  try {
    const { data, error } = await supabase.rpc('wutai_teacher_setup_superuser', {
      p_token: rpcToken,
      p_new_password: String(newPassword || '').trim(),
      p_pin4: String(pin4 || '').trim()
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: false };
  } catch (err) {
    return { ok: false, error: err?.message || 'Setup error' };
  }
}
