/**
 * Teacher Backend Authentication & Server-Signed HMAC Token Manager.
 * Ensures logging in as role '98' (Teacher) carries ZERO admin powers until
 * verified with the teacher passcode against the server (or offline SHA-256 fallback).
 */

export const TEACHER_AUTH_HASH = '16d704d1e4a6f3e1e6c8c1c2d8fa29c9d5e21e66a00de8aae48b04dcf752a7f4';
const TEACHER_AUTH_FLAG_KEY = 'wutai_teacher_authed';
const TEACHER_TOKEN_KEY = 'wutai_teacher_token';
const TEACHER_ROLE_KEY = 'wutai_teacher_role';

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

export function isSuperuserSession() {
  try {
    return sessionStorage.getItem(TEACHER_ROLE_KEY) === 'superuser';
  } catch (e) {
    return false;
  }
}

export function clearTeacherVerification() {
  try {
    sessionStorage.removeItem(TEACHER_AUTH_FLAG_KEY);
    sessionStorage.removeItem(TEACHER_TOKEN_KEY);
    sessionStorage.removeItem(TEACHER_ROLE_KEY);
  } catch (e) {}
}

/**
 * Verifies teacher passcode. If Worker HTTP URL is configured, obtains a server-signed
 * HMAC-SHA256 token for authoritative 3D town controls; otherwise falls back to offline
 * SHA-256 check for TeacherHub & local simulation preview.
 */
export async function verifyTeacherPasscode(password) {
  const hashed = await computeSha256(password);
  const workerBaseUrl = resolveTownWorkerHttpUrl();

  if (workerBaseUrl) {
    try {
      const resp = await fetch(`${workerBaseUrl}/api/teacher-auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcodeHash: hashed })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.ok && data?.token) {
          sessionStorage.setItem(TEACHER_AUTH_FLAG_KEY, 'true');
          sessionStorage.setItem(TEACHER_TOKEN_KEY, data.token);
          sessionStorage.setItem(TEACHER_ROLE_KEY, data.role || 'verified_teacher');
          return { success: true, token: data.token, role: data.role || 'verified_teacher', mode: 'server' };
        }
        return { success: false, error: '密碼錯誤，請重新輸入' };
      }
    } catch (e) {
      // Fallback only if local offline hash matches (still won't pass remote Worker HMAC check)
    }
  }

  if (hashed === TEACHER_AUTH_HASH) {
    try {
      sessionStorage.setItem(TEACHER_AUTH_FLAG_KEY, 'true');
      sessionStorage.setItem(TEACHER_ROLE_KEY, 'verified_teacher');
    } catch (e) {}
    return { success: true, token: '', role: 'verified_teacher', mode: 'local' };
  }

  return { success: false, error: '密碼錯誤，請重新輸入' };
}
