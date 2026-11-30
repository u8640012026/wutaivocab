import { DurableObject } from 'cloudflare:workers';

/**
 * Wutai Town 30/50-Player Multiplayer Worker + SQLite-backed Durable Object.
 * Fixes applied from GPT review:
 * - Short-lived 30s queue reservation (reserved_until) consumed atomically at WebSocket upgrade
 * - Unified lastActiveAt attachment serialization + exact next-event Alarm + lectureMode idle pause
 * - Authoritative server quest catalog (templateId) matching wutaiWorld.js supermarket radius (3.6)
 * - Token exp enforced on every connected admin op & strict prod secret requirement
 */

const MAX_STUDENTS = 30;
const MAX_TOTAL_USERS = 50;
const MAX_FURNITURE = 120;
const AUTH_MAX_FAILS = 5;
const AUTH_LOCKOUT_MS = 15 * 60 * 1000;
const KICK_COOLDOWN_MS = 15 * 60 * 1000;
const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
const IDLE_ALARM_INTERVAL_MS = 5 * 60 * 1000;
const QUEUE_TTL_MS = 45 * 1000;
const QUEUE_RESERVE_MS = 30 * 1000;
const QUEST_DURATION_MS = 5 * 60 * 1000;
const ALLOWED_FURNITURE = new Set(['plant', 'lantern', 'trophy', 'easel', 'bench', 'apple_crate']);
const DEFAULT_SUPABASE_URL = 'https://fqkdkmcqjswufzbvkram.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_M9phUn6LH1yeVA9NbIXesg_tVABCW5z';

// Mirrors src/games/world3d/worlds/wutaiSchoolIndoor.js Principal NPC patrol waypoints
const CLASSROOM_NPC_WAYPOINTS = [
  [1.8, -6.1],
  [0.0, -5.0],
  [0.0, 4.4],
  [-5.6, 6.6],
  [5.6, 6.6],
  [0.0, -4.8],
  [6.8, -6.2]
];

async function verifySupabaseTeacherRpcToken(env, rpcToken) {
  if (!rpcToken || typeof rpcToken !== 'string') return { valid: false };
  const sbUrl = env?.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const sbKey = env?.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  try {
    const resp = await fetch(`${sbUrl}/rest/v1/rpc/wutai_teacher_check_session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`
      },
      body: JSON.stringify({ p_token: rpcToken })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.valid && ['basic', 'advanced', 'superuser'].includes(data.tier)) {
      return { valid: true, accountId: data.accountId || '', tier: data.tier };
    }
  } catch {}
  return { valid: false };
}

// Mirrors src/games/world3d/worlds/wutaiWorld.js & classQuestsCatalog.js
const SHOP_ZONES = {
  supermarket: { coords: [11.6, -17.8], radius: 3.6 },
  bookstore: { coords: [-10.8, -18.8], radius: 3.5 },
  clinic: { coords: [11.5, 10.2], radius: 3.5 },
  station: { coords: [-20.4, 2.0], radius: 3.6 },
  plaza: { coords: [-19.4, -12.0], radius: 3.6 },
  cinema: { coords: [20.2, 14.5], radius: 3.8 }
};

const QUEST_CATALOG = {
  quest_supermarket_apple: {
    templateId: 'quest_supermarket_apple',
    targetItemId: 'apple_item',
    targetShopId: 'supermarket',
    price: 10,
    title: '去黑熊超市買 1 顆「香甜紅蘋果 (Red Apple)」回教室！',
    sentenceEn: 'I want a red apple, please.'
  },
  quest_supermarket_banana: {
    templateId: 'quest_supermarket_banana',
    targetItemId: 'banana_item',
    targetShopId: 'supermarket',
    price: 10,
    title: '去黑熊超市買 1 根「熟甜香蕉 (Banana)」回教室！',
    sentenceEn: 'May I have a yellow banana, please?'
  },
  quest_supermarket_milk: {
    templateId: 'quest_supermarket_milk',
    targetItemId: 'milk_item',
    targetShopId: 'supermarket',
    price: 20,
    title: '去黑熊超市買 1 瓶「純淨冰牛奶 (Cold Milk)」回教室！',
    sentenceEn: 'I would like some cold milk, please.'
  },
  quest_supermarket_juice: {
    templateId: 'quest_supermarket_juice',
    targetItemId: 'juice_item',
    targetShopId: 'supermarket',
    price: 25,
    title: '去黑熊超市買 1 杯「鮮榨柳橙汁 (Orange Juice)」回教室！',
    sentenceEn: 'One orange juice, please. Thank you!'
  },
  quest_supermarket_sandwich: {
    templateId: 'quest_supermarket_sandwich',
    targetItemId: 'sandwich_item',
    targetShopId: 'supermarket',
    price: 30,
    title: '去黑熊超市買 1 份「總匯三明治 (Sandwich)」回教室！',
    sentenceEn: 'I want a sandwich for lunch, please.'
  },
  quest_supermarket_pizza: {
    templateId: 'quest_supermarket_pizza',
    targetItemId: 'pizza_item',
    targetShopId: 'supermarket',
    price: 45,
    title: '去黑熊超市買 1 片「起司披薩 (Pizza Slice)」回教室！',
    sentenceEn: 'Let us share a cheese pizza slice!'
  }
};

function corsHeaders(origin) {
  const allowed =
    !origin ||
    origin === 'https://wutaivocab.pages.dev' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('http://localhost:');

  return {
    'Access-Control-Allow-Origin': allowed ? (origin || '*') : 'https://wutaivocab.pages.dev',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function base64UrlEncode(bytes) {
  let str = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) str += String.fromCharCode(arr[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(b64) {
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function resolveAuthSecrets(env) {
  const allowDevDefault = env.DEV_ALLOW_DEFAULT_AUTH === 'true';
  const teacherHash = env.TEACHER_PASSCODE_HASH || (allowDevDefault ? (env.DEV_PASSCODE_HASH || '') : '');
  const jwtSecret = env.TEACHER_JWT_SECRET || (allowDevDefault ? teacherHash : '');
  const superHash = env.SUPERUSER_PASSCODE_HASH || '';
  return { teacherHash, superHash, jwtSecret };
}

export async function signTeacherToken(
  secret,
  role = 'verified_teacher',
  ttlMs = 4 * 60 * 60 * 1000,
  meta = {}
) {
  const payload = {
    role,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    ...(meta?.accountId ? { accountId: String(meta.accountId) } : {}),
    ...(meta?.rpcToken ? { rpcToken: String(meta.rpcToken) } : {})
  };
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

export async function verifyTeacherToken(token, secret) {
  const invalid = {
    valid: false,
    role: 'student',
    isVerifiedTeacher: false,
    isSuperuser: false,
    exp: 0,
    accountId: '',
    rpcToken: ''
  };
  if (!secret || !token || typeof token !== 'string' || !token.includes('.')) return invalid;
  try {
    const [payloadB64, sigB64] = token.split('.');
    const key = await getHmacKey(secret);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(sigB64),
      new TextEncoder().encode(payloadB64)
    );
    if (!ok) return invalid;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64)));
    const exp = Number(payload?.exp) || 0;
    if (exp <= Date.now()) return invalid;
    const accountId = String(payload?.accountId || '');
    const rpcToken = String(payload?.rpcToken || '');
    if (payload?.role === 'superuser') {
      return { valid: true, role: 'superuser', isVerifiedTeacher: true, isSuperuser: true, exp, accountId, rpcToken };
    }
    if (payload?.role === 'verified_teacher' || payload?.role === 'basic' || payload?.role === 'advanced') {
      return { valid: true, role: payload.role, isVerifiedTeacher: true, isSuperuser: false, exp, accountId, rpcToken };
    }
    return invalid;
  } catch {
    return invalid;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'wutai-town-do' }, { headers: corsHeaders(origin) });
    }

    if (url.pathname === '/ws/town' || url.pathname === '/api/town-queue' || url.pathname === '/api/teacher-auth') {
      const id = env.WUTAI_TOWN_ROOM.idFromName('wutai-main-town');
      const stub = env.WUTAI_TOWN_ROOM.get(id);
      const resp = await stub.fetch(request);
      if (url.pathname !== '/ws/town') {
        const cloned = new Response(resp.body, resp);
        Object.entries(corsHeaders(origin)).forEach(([k, v]) => cloned.headers.set(k, v));
        return cloned;
      }
      return resp;
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders(origin) });
  }
};

export class WutaiTownRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this._initSchema();
  }

  _initSchema() {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS town_furniture (
        id TEXT PRIMARY KEY,
        scene_id TEXT NOT NULL,
        type TEXT NOT NULL,
        x REAL NOT NULL,
        z REAL NOT NULL,
        rot_y REAL NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS town_quest (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        target_item_id TEXT NOT NULL,
        target_shop_id TEXT NOT NULL DEFAULT 'supermarket',
        sentence_en TEXT NOT NULL DEFAULT '',
        allowance_coins INTEGER NOT NULL DEFAULT 0,
        issued_by TEXT NOT NULL,
        issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS quest_receipts (
        quest_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        status TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'coins',
        allowance_spent INTEGER NOT NULL DEFAULT 0,
        buy_op_id TEXT NOT NULL DEFAULT '',
        target_item_id TEXT NOT NULL DEFAULT '',
        settled_to_cloud INTEGER NOT NULL DEFAULT 0,
        ack_delivered INTEGER NOT NULL DEFAULT 0,
        settlement_json TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (quest_id, student_id)
      );
      CREATE TABLE IF NOT EXISTS kicked_users (
        student_id TEXT PRIMARY KEY,
        banned_until INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS room_config (
        key TEXT PRIMARY KEY,
        value TEXT
      );
      CREATE TABLE IF NOT EXISTS waiting_queue (
        ticket TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        is_teacher INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        reserved_until INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS auth_rate_limit (
        client_key TEXT PRIMARY KEY,
        fail_count INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
    `);
    // Ensure newer columns exist if upgrading an existing SQLite DO
    try {
      this.ctx.storage.sql.exec('ALTER TABLE waiting_queue ADD COLUMN is_teacher INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE waiting_queue ADD COLUMN reserved_until INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE town_quest ADD COLUMN template_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE town_quest ADD COLUMN allowance_coins INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'coins'");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN allowance_spent INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN buy_op_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN target_item_id TEXT NOT NULL DEFAULT ''");
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN settled_to_cloud INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec('ALTER TABLE quest_receipts ADD COLUMN ack_delivered INTEGER NOT NULL DEFAULT 0');
    } catch {}
    try {
      this.ctx.storage.sql.exec("ALTER TABLE quest_receipts ADD COLUMN settlement_json TEXT NOT NULL DEFAULT ''");
    } catch {}
  }

  async _callSupabaseServiceRpc(fnName, params) {
    const sbUrl = this.env?.SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const serviceKey = this.env?.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!serviceKey) {
      return { ok: false, reason: 'settlement_service_unconfigured' };
    }
    try {
      const resp = await fetch(`${sbUrl}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`
        },
        body: JSON.stringify(params || {})
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, reason: data?.message || data?.error || `http_${resp.status}` };
      }
      return (data && typeof data === 'object') ? data : { ok: false, reason: 'empty_response' };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  _isCloudStudentId(studentId) {
    const sid = String(studentId || '').trim();
    return /^\d{6}$/.test(sid) && sid !== '980000' && sid !== '980001';
  }

  _getFurniture() {
    return this.ctx.storage.sql.exec(
      'SELECT id, scene_id AS sceneId, type, x, z, rot_y AS rotY FROM town_furniture ORDER BY created_at ASC'
    ).toArray();
  }

  _getActiveQuest() {
    const now = Date.now();
    const row = this.ctx.storage.sql.exec(
      'SELECT id, template_id AS templateId, title, target_item_id AS targetItemId, target_shop_id AS targetShopId, sentence_en AS sentenceEn, allowance_coins AS allowanceCoins, issued_by AS issuedBy, issued_at AS issuedAt, expires_at AS expiresAt FROM town_quest WHERE active = 1 AND expires_at > ? ORDER BY issued_at DESC LIMIT 1',
      now
    ).toArray()[0];
    return row || null;
  }

  _getConfig(key) {
    const row = this.ctx.storage.sql.exec('SELECT value FROM room_config WHERE key = ?', key).toArray()[0];
    return row?.value || null;
  }

  _getQuestReceiptForStudent(questId, studentId) {
    if (!questId || !studentId) return { status: 'none', paymentMethod: 'coins', buyOpId: '', targetItemId: '', settledToCloud: 0, settlementJson: '' };
    const row = this.ctx.storage.sql.exec(
      'SELECT status, payment_method AS paymentMethod, buy_op_id AS buyOpId, target_item_id AS targetItemId, settled_to_cloud AS settledToCloud, settlement_json AS settlementJson FROM quest_receipts WHERE quest_id = ? AND student_id = ?',
      questId,
      studentId
    ).toArray()[0];
    return row || { status: 'accepted', paymentMethod: 'coins', buyOpId: '', targetItemId: '', settledToCloud: 0, settlementJson: '' };
  }

  _getQuestStatusForStudent(questId, studentId) {
    return this._getQuestReceiptForStudent(questId, studentId).status;
  }

  _toPublicPlayer(att) {
    if (!att) return null;
    return {
      id: att.id,
      studentId: att.studentId,
      displayName: att.displayName,
      isVerifiedTeacher: Boolean(att.isVerifiedTeacher),
      isSuperuser: Boolean(att.isSuperuser),
      sceneId: att.sceneId,
      x: att.x,
      z: att.z,
      yaw: att.yaw,
      seatId: att.seatId || null,
      questStatus: att.questStatus || 'none',
      hasApple: Boolean(att.hasApple)
    };
  }

  _getPlayersSnapshot() {
    const players = [];
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (att && att.id && !att.evicted) {
        players.push(this._toPublicPlayer(att));
      }
    }
    return players;
  }

  _isAdminActive(att) {
    return Boolean(att && att.isVerifiedTeacher && Number(att.teacherExp) > Date.now());
  }

  async _assertLiveAdmin(ws, att, { requireSuperuser = false } = {}) {
    if (!this._isAdminActive(att) || (requireSuperuser && !att.isSuperuser)) {
      return false;
    }
    if (att.rpcToken) {
      const check = await verifySupabaseTeacherRpcToken(this.env, att.rpcToken);
      const fresh = ws.deserializeAttachment();
      if (!fresh || fresh.evicted || fresh.connVer !== att.connVer) {
        return false;
      }
      if (!this._isAdminActive(fresh) || fresh.rpcToken !== att.rpcToken || (requireSuperuser && !fresh.isSuperuser)) {
        return false;
      }
      if (!check.valid || (requireSuperuser && check.tier !== 'superuser')) {
        fresh.isVerifiedTeacher = false;
        fresh.isSuperuser = false;
        fresh.teacherExp = 0;
        fresh.rpcToken = '';
        ws.serializeAttachment(fresh);
        try {
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'teacher_session_revoked' }));
        } catch {}
        return false;
      }
      fresh.isSuperuser = check.tier === 'superuser';
      ws.serializeAttachment(fresh);
      Object.assign(att, fresh);
    }
    return true;
  }

  _pruneAndReadQueue(now = Date.now()) {
    this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE last_seen_at < ?', now - QUEUE_TTL_MS);
    this.ctx.storage.sql.exec('UPDATE waiting_queue SET reserved_until = 0 WHERE reserved_until > 0 AND reserved_until <= ?', now);
    return this.ctx.storage.sql.exec(
      'SELECT ticket, student_id AS studentId, is_teacher AS isTeacher, created_at AS createdAt, reserved_until AS reservedUntil FROM waiting_queue ORDER BY created_at ASC'
    ).toArray();
  }

  _countReservedSlots(queue, now = Date.now()) {
    let reservedStudents = 0;
    let reservedTotal = 0;
    for (const q of queue) {
      if (q.reservedUntil > now) {
        reservedTotal += 1;
        if (!q.isTeacher) reservedStudents += 1;
      }
    }
    return { reservedStudents, reservedTotal };
  }

  /**
   * Reserves freed slots for top FIFO waiting tickets (30s TTL) so concurrent
   * pollers or newcomers cannot steal the exact same freed slot.
   */
  _enqueueOrPoll(ticket, studentId, isVerifiedTeacher) {
    const now = Date.now();
    let queue = this._pruneAndReadQueue(now);
    const activePlayers = this._getPlayersSnapshot();
    const activeStudents = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
    const activeTotal = activePlayers.length;

    const myTicket = ticket || crypto.randomUUID();
    const existing = queue.find((q) => q.ticket === myTicket);
    if (existing) {
      this.ctx.storage.sql.exec('UPDATE waiting_queue SET last_seen_at = ? WHERE ticket = ?', now, myTicket);
    } else {
      this.ctx.storage.sql.exec(
        'INSERT INTO waiting_queue (ticket, student_id, is_teacher, created_at, last_seen_at, reserved_until) VALUES (?, ?, ?, ?, ?, 0)',
        myTicket,
        studentId,
        isVerifiedTeacher ? 1 : 0,
        now,
        now
      );
      queue = this._pruneAndReadQueue(now);
    }

    const { reservedStudents, reservedTotal } = this._countReservedSlots(queue, now);
    let freeStudents = Math.max(0, MAX_STUDENTS - (activeStudents + reservedStudents));
    let freeTotal = Math.max(0, MAX_TOTAL_USERS - (activeTotal + reservedTotal));

    for (const q of queue) {
      if (q.reservedUntil > now) continue;
      if (freeTotal <= 0) break;
      if (!q.isTeacher && freeStudents <= 0) continue;

      const reserveUntil = now + QUEUE_RESERVE_MS;
      this.ctx.storage.sql.exec('UPDATE waiting_queue SET reserved_until = ? WHERE ticket = ?', reserveUntil, q.ticket);
      q.reservedUntil = reserveUntil;
      freeTotal -= 1;
      if (!q.isTeacher) freeStudents -= 1;
    }

    const myEntry = queue.find((q) => q.ticket === myTicket);
    const position = queue.findIndex((q) => q.ticket === myTicket) + 1;
    const canEnter = Boolean(myEntry && myEntry.reservedUntil > now);

    return {
      ticket: myTicket,
      canEnter,
      position: Math.max(1, position),
      queueLength: queue.length,
      studentCount: activeStudents,
      totalCount: activeTotal,
      maxStudents: MAX_STUDENTS,
      maxTotal: MAX_TOTAL_USERS
    };
  }

  async _scheduleNextAlarm() {
    const sockets = this.ctx.getWebSockets();
    const activeQuest = this._getActiveQuest();
    const now = Date.now();

    if (sockets.length === 0 && !activeQuest) {
      await this.ctx.storage.deleteAlarm();
      return;
    }

    let nextAt = now + IDLE_ALARM_INTERVAL_MS;
    if (activeQuest && activeQuest.expiresAt > now) {
      nextAt = Math.min(nextAt, activeQuest.expiresAt + 200);
    }
    await this.ctx.storage.setAlarm(nextAt);
  }

  async alarm() {
    const now = Date.now();
    this._pruneAndReadQueue(now);
    this.ctx.storage.sql.exec('DELETE FROM kicked_users WHERE banned_until <= ?', now);

    // Expire timed 5-minute quests & clear player quest badges immediately
    const expiredQuests = this.ctx.storage.sql.exec(
      'SELECT id FROM town_quest WHERE active = 1 AND expires_at <= ?',
      now
    ).toArray();
    if (expiredQuests.length > 0) {
      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1 AND expires_at <= ?', now);
      // Prune old historical quests & receipts (> 24h) to prevent unbounded SQLite growth
      const cutoff = now - 24 * 60 * 60 * 1000;
      this.ctx.storage.sql.exec('DELETE FROM quest_receipts WHERE updated_at < ?', cutoff);
      this.ctx.storage.sql.exec('DELETE FROM town_quest WHERE active = 0 AND expires_at < ?', cutoff);

      for (const sock of this.ctx.getWebSockets()) {
        const sa = sock.deserializeAttachment();
        if (sa && !sa.evicted) {
          sa.questStatus = 'none';
          sa.hasApple = false;
          sock.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_ended', expired: true, players: this._getPlayersSnapshot() });
    }

    // Skip idle eviction while teacher Lecture Mode is enabled (prevents kicking quiet seated students)
    const lectureMode = this._getConfig('lecture_mode') === '1';
    if (!lectureMode) {
      for (const sock of this.ctx.getWebSockets()) {
        const att = sock.deserializeAttachment();
        if (!att || att.evicted || att.isSuperuser) continue;
        const lastActive = att.lastActiveAt || att.connVer || now;
        if (now - lastActive >= IDLE_TIMEOUT_MS) {
          att.evicted = true;
          sock.serializeAttachment(att);
          try {
            sock.send(JSON.stringify({ type: 'idle_kicked', reason: 'idle_timeout' }));
            sock.close(4008, 'Idle timeout');
          } catch {}
          this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
        }
      }
    }

    await this._scheduleNextAlarm();
  }

  _broadcast(payload, { excludeConnId = null, sceneId = null } = {}) {
    const raw = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (!att || att.evicted) continue;
      if (excludeConnId && att.connId === excludeConnId) continue;
      if (sceneId && att.sceneId !== sceneId) continue;
      try {
        sock.send(raw);
      } catch {}
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const { teacherHash, superHash, jwtSecret } = resolveAuthSecrets(this.env);

    if (url.pathname === '/api/teacher-auth' && request.method === 'POST') {
      const clientKey = String(request.headers.get('CF-Connecting-IP') || 'local').slice(0, 64);
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, error: 'Bad request' }, { status: 400 });
      }

      if (!jwtSecret) {
        return Response.json({ ok: false, error: 'Server auth secrets not configured' }, { status: 503 });
      }

      // Path 1: Exchange a verified Supabase rpcToken (re-checks lock inside commit transactionSync)
      if (body?.rpcToken && typeof body.rpcToken === 'string') {
        const preCheck = this.ctx.storage.transactionSync(() => {
          const now = Date.now();
          const row = this.ctx.storage.sql.exec(
            'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
            clientKey
          ).toArray()[0];
          if (row && row.lockedUntil > now) {
            return { locked: true, retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
          }
          return { locked: false };
        });
        if (preCheck.locked) {
          return Response.json(
            { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(preCheck.retrySec / 60)} 分鐘後再試` },
            { status: 429 }
          );
        }

        const sbCheck = await verifySupabaseTeacherRpcToken(this.env, body.rpcToken);

        const commitRes = this.ctx.storage.transactionSync(() => {
          const now = Date.now();
          const row = this.ctx.storage.sql.exec(
            'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
            clientKey
          ).toArray()[0];
          if (row && row.lockedUntil > now) {
            return { status: 'locked', retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
          }
          if (sbCheck.valid) {
            this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
            return { status: 'ok', role: sbCheck.tier, accountId: sbCheck.accountId };
          }
          const nextFail = (row?.failCount || 0) + 1;
          const lockedUntil = nextFail >= AUTH_MAX_FAILS ? now + AUTH_LOCKOUT_MS : 0;
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO auth_rate_limit (client_key, fail_count, locked_until, updated_at) VALUES (?, ?, ?, ?)',
            clientKey,
            nextFail >= AUTH_MAX_FAILS ? 0 : nextFail,
            lockedUntil,
            now
          );
          return { status: 'fail', remainingAttempts: Math.max(0, AUTH_MAX_FAILS - nextFail), lockedUntil };
        });

        if (commitRes.status === 'locked') {
          return Response.json(
            { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(commitRes.retrySec / 60)} 分鐘後再試` },
            { status: 429 }
          );
        }
        if (commitRes.status === 'ok') {
          const token = await signTeacherToken(jwtSecret, commitRes.role, 4 * 60 * 60 * 1000, {
            accountId: commitRes.accountId,
            rpcToken: body.rpcToken
          });
          return Response.json({ ok: true, role: commitRes.role, token });
        }
        return Response.json(
          { ok: false, error: '教師憑證無效或已過期', remainingAttempts: commitRes.remainingAttempts },
          { status: commitRes.lockedUntil ? 429 : 401 }
        );
      }

      if (!teacherHash) {
        return Response.json({ ok: false, error: 'Server auth secrets not configured' }, { status: 503 });
      }

      // Path 2: Atomic SQLite transaction check + counter increment with zero awaits between read and write
      const check = this.ctx.storage.transactionSync(() => {
        const now = Date.now();
        const row = this.ctx.storage.sql.exec(
          'SELECT fail_count AS failCount, locked_until AS lockedUntil FROM auth_rate_limit WHERE client_key = ?',
          clientKey
        ).toArray()[0];

        if (row && row.lockedUntil > now) {
          return { status: 'locked', retrySec: Math.ceil((row.lockedUntil - now) / 1000) };
        }
        if (superHash && body?.passcodeHash === superHash) {
          this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
          return { status: 'ok', role: 'superuser' };
        }
        if (body?.passcodeHash && body.passcodeHash === teacherHash) {
          this.ctx.storage.sql.exec('DELETE FROM auth_rate_limit WHERE client_key = ?', clientKey);
          return { status: 'ok', role: 'verified_teacher' };
        }

        const nextFail = (row?.failCount || 0) + 1;
        const lockedUntil = nextFail >= AUTH_MAX_FAILS ? now + AUTH_LOCKOUT_MS : 0;
        this.ctx.storage.sql.exec(
          'INSERT OR REPLACE INTO auth_rate_limit (client_key, fail_count, locked_until, updated_at) VALUES (?, ?, ?, ?)',
          clientKey,
          nextFail >= AUTH_MAX_FAILS ? 0 : nextFail,
          lockedUntil,
          now
        );
        return {
          status: 'fail',
          remainingAttempts: Math.max(0, AUTH_MAX_FAILS - nextFail),
          lockedUntil
        };
      });

      if (check.status === 'locked') {
        return Response.json(
          { ok: false, locked: true, error: `嘗試次數過多，請於 ${Math.ceil(check.retrySec / 60)} 分鐘後再試` },
          { status: 429 }
        );
      }
      if (check.status === 'ok') {
        const token = await signTeacherToken(jwtSecret, check.role);
        return Response.json({ ok: true, role: check.role, token });
      }
      return Response.json(
        { ok: false, error: '密碼錯誤，請重新輸入', remainingAttempts: check.remainingAttempts },
        { status: check.lockedUntil ? 429 : 401 }
      );
    }

    const rawQueryStudentId = String(url.searchParams.get('studentId') || '999999').slice(0, 12);
    const teacherToken = url.searchParams.get('teacherToken') || '';
    const townTicket = url.searchParams.get('townTicket') || '';
    const auth = await verifyTeacherToken(teacherToken, jwtSecret);

    if (url.pathname === '/api/town-queue') {
      const ticket = url.searchParams.get('ticket') || '';
      const status = this._enqueueOrPoll(ticket, rawQueryStudentId, auth.isVerifiedTeacher);
      return Response.json(status);
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }

    let verifiedStudentId = '';
    let townWallet = null;
    if (!auth.isVerifiedTeacher && townTicket && townTicket.length >= 24) {
      const ticketRes = await this._callSupabaseServiceRpc('wutai_verify_town_entry_ticket', {
        p_ticket: townTicket,
        p_room_id: 'wutai-main-town'
      });
      if (ticketRes?.valid && this._isCloudStudentId(ticketRes.studentId)) {
        verifiedStudentId = String(ticketRes.studentId);
        townWallet = ticketRes.wallet || null;
      }
    }

    const studentId = auth.isVerifiedTeacher
      ? rawQueryStudentId
      : (verifiedStudentId || '999999');

    const displayName = String(url.searchParams.get('name') || '探索者').slice(0, 24);
    const queueTicket = url.searchParams.get('queueTicket') || '';
    const now = Date.now();

    if (!auth.isSuperuser) {
      if (!auth.isVerifiedTeacher) {
        const kickRow = this.ctx.storage.sql.exec('SELECT banned_until FROM kicked_users WHERE student_id = ?', studentId).toArray()[0];
        if (kickRow && kickRow.banned_until > now) {
          const pair = new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].send(JSON.stringify({ type: 'rejected', reason: 'kicked', retryAfterMs: kickRow.banned_until - now }));
          pair[1].close(4003, 'Kicked from class');
          return new Response(null, { status: 101, webSocket: pair[0] });
        }

        const lockClass = this._getConfig('lock_class');
        if (lockClass && !studentId.startsWith(lockClass)) {
          const pair = new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].send(JSON.stringify({ type: 'rejected', reason: 'class_locked', lockClass }));
          pair[1].close(4004, 'Class locked');
          return new Response(null, { status: 101, webSocket: pair[0] });
        }
      }

      const activePlayers = this._getPlayersSnapshot();
      const existingSameStudent = (studentId !== '999999' && studentId !== '980001')
        ? activePlayers.find((p) => p.studentId === studentId)
        : null;

      // Recalculate effective post-replacement counts if same studentId switches role
      const deltaStudent = existingSameStudent
        ? (auth.isVerifiedTeacher ? 0 : 1) - (existingSameStudent.isVerifiedTeacher ? 0 : 1)
        : (auth.isVerifiedTeacher ? 0 : 1);
      const deltaTotal = existingSameStudent ? 0 : 1;

      const currentStudents = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
      const currentTotal = activePlayers.length;

      const queue = this._pruneAndReadQueue(now);
      const validReservation = queueTicket
        ? queue.find((q) => q.ticket === queueTicket && (q.studentId === studentId || q.studentId === rawQueryStudentId) && q.reservedUntil > now)
        : null;

      let rejectedReason = null;
      if (validReservation) {
        // Consume reservation atomically at WebSocket upgrade
        this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE ticket = ?', queueTicket);
      } else if (!existingSameStudent) {
        const { reservedStudents, reservedTotal } = this._countReservedSlots(queue, now);
        const hasWaitingAhead = queue.some((q) => q.ticket !== queueTicket);
        if (currentTotal + reservedTotal + deltaTotal > MAX_TOTAL_USERS) {
          rejectedReason = 'total_full';
        } else if (deltaStudent > 0 && (currentStudents + reservedStudents + deltaStudent > MAX_STUDENTS || hasWaitingAhead)) {
          rejectedReason = 'room_full';
        }
      }

      if (rejectedReason) {
        const qInfo = this._enqueueOrPoll(queueTicket, studentId, auth.isVerifiedTeacher);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].send(JSON.stringify({
          type: 'rejected',
          reason: rejectedReason,
          maxStudents: MAX_STUDENTS,
          maxTotal: MAX_TOTAL_USERS,
          queue: qInfo
        }));
        pair[1].close(4009, 'Town is full');
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
    }

    if (queueTicket) {
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE ticket = ?', queueTicket);
    }

    const connId = crypto.randomUUID();
    const connVer = now;
    const isSharedPoolAccount = studentId === '999999' || studentId === '980001';
    if (!isSharedPoolAccount) {
      for (const oldSock of this.ctx.getWebSockets()) {
        const oldAtt = oldSock.deserializeAttachment();
        if (oldAtt && oldAtt.studentId === studentId) {
          oldAtt.evicted = true;
          oldSock.serializeAttachment(oldAtt);
          try {
            oldSock.send(JSON.stringify({ type: 'evicted_duplicate' }));
            oldSock.close(4001, 'Logged in on another device');
          } catch {}
        }
      }
    }

    const activeQuest = this._getActiveQuest();
    const playerId = isSharedPoolAccount ? `${studentId}_${connId.slice(0, 6)}` : studentId;
    const questReceipt = activeQuest ? this._getQuestReceiptForStudent(activeQuest.id, playerId) : { status: 'none', paymentMethod: 'coins' };
    const questStatus = questReceipt.status;

    const playerAtt = {
      id: playerId,
      studentId,
      verifiedStudentId,
      connId,
      connVer,
      lastActiveAt: now,
      displayName,
      isVerifiedTeacher: auth.isVerifiedTeacher,
      isSuperuser: auth.isSuperuser,
      teacherExp: auth.exp || 0,
      accountId: auth.accountId || '',
      rpcToken: auth.rpcToken || '',
      sceneId: 'wutai',
      x: 0,
      z: 14,
      yaw: 0,
      seatId: null,
      questStatus,
      hasApple: questStatus === 'bought_item' || questStatus === 'bought_apple'
    };

    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(playerAtt);

    pair[1].send(JSON.stringify({
      type: 'room_snapshot',
      self: this._toPublicPlayer(playerAtt),
      verifiedStudentId,
      townWallet,
      players: this._getPlayersSnapshot(),
      furniture: this._getFurniture(),
      activeQuest,
      completedQuest: (activeQuest && questStatus === 'completed')
        ? {
            questId: activeQuest.id,
            targetItemId: activeQuest.targetItemId,
            paymentMethod: questReceipt.paymentMethod || 'coins',
            bonusPoints: 5
          }
        : null,
      lockClass: this._getConfig('lock_class'),
      lectureMode: this._getConfig('lecture_mode') === '1'
    }));

    this._broadcast({ type: 'player_joined', player: this._toPublicPlayer(playerAtt) }, { excludeConnId: connId });
    await this._scheduleNextAlarm();

    // Recover any stale pending_spend if its quest ended/expired
    if (verifiedStudentId) {
      const pendingSpends = this.ctx.storage.sql.exec(
        "SELECT quest_id AS questId, buy_op_id AS buyOpId FROM quest_receipts WHERE student_id = ? AND status = 'pending_spend'",
        playerId
      ).toArray();
      for (const ps of pendingSpends) {
        if (!activeQuest || String(activeQuest.id) !== String(ps.questId)) {
          await this._callSupabaseServiceRpc('wutai_refund_quest_coins', {
            p_student_id: verifiedStudentId,
            p_quest_id: ps.questId,
            p_op_id: ps.buyOpId
          });
          this.ctx.storage.sql.exec(
            "UPDATE quest_receipts SET status = 'refunded', updated_at = ? WHERE quest_id = ? AND student_id = ? AND status = 'pending_spend'",
            Date.now(),
            ps.questId,
            playerId
          );
        }
      }
    }

    // Replay any completed quest receipt whose cloud settlement or browser ACK was missed (even after 5-min quest ended)
    const pendingReceipts = this.ctx.storage.sql.exec(
      `SELECT quest_id AS questId, payment_method AS paymentMethod, target_item_id AS targetItemId, settled_to_cloud AS settledToCloud, ack_delivered AS ackDelivered, settlement_json AS settlementJson
       FROM quest_receipts
       WHERE student_id = ? AND status = 'completed' AND (settled_to_cloud = 0 OR ack_delivered = 0)
       ORDER BY updated_at DESC
       LIMIT 5`,
      playerId
    ).toArray();
    for (const rec of pendingReceipts) {
      await this._settleAndSendQuestSubmitAck(pair[1], playerAtt, rec, { alreadyCompleted: true });
    }

    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async _settleAndSendQuestSubmitAck(ws, att, rec, { alreadyCompleted = false } = {}) {
    const questId = String(rec.questId || '');
    const targetItemId = String(rec.targetItemId || '');
    const paymentMethod = rec.paymentMethod === 'allowance' ? 'allowance' : 'coins';
    const verifiedSid = String(att.verifiedStudentId || '');
    let settlement = null;

    if (rec.settledToCloud && rec.settlementJson) {
      try {
        settlement = JSON.parse(rec.settlementJson);
      } catch {}
    }

    if (!settlement) {
      if (verifiedSid && this._isCloudStudentId(verifiedSid)) {
        const res = await this._callSupabaseServiceRpc('wutai_claim_town_quest_reward', {
          p_student_id: verifiedSid,
          p_quest_id: questId,
          p_bonus_points: 5,
          p_payment_method: paymentMethod
        });
        if (res?.ok) {
          const snap = {
            ok: true,
            awarded: Boolean(res.awarded),
            alreadyClaimed: Boolean(res.alreadyClaimed),
            questPoints: res.questPoints ?? null,
            coins: res.wallet?.town_coins ?? null,
            inventory: res.wallet?.town_inventory ?? null
          };
          this.ctx.storage.sql.exec(
            'UPDATE quest_receipts SET settled_to_cloud = 1, settlement_json = ? WHERE quest_id = ? AND student_id = ?',
            JSON.stringify(snap),
            questId,
            att.id
          );
          settlement = snap;
        } else {
          settlement = res;
        }
      } else {
        settlement = { ok: true, awarded: true, localOnly: true };
        this.ctx.storage.sql.exec(
          'UPDATE quest_receipts SET settled_to_cloud = 1 WHERE quest_id = ? AND student_id = ?',
          questId,
          att.id
        );
      }
    }

    const fresh = ws.deserializeAttachment();
    if (!fresh || fresh.evicted || fresh.connVer !== att.connVer) {
      return;
    }

    const payload = {
      type: 'quest_submit_ack',
      alreadyCompleted,
      targetStudentId: verifiedSid || att.studentId,
      bonusPoints: 5,
      questId,
      targetItemId,
      paymentMethod,
      settled: Boolean(settlement?.ok && (settlement.awarded || settlement.alreadyClaimed || settlement.localOnly)),
      awarded: Boolean(settlement?.awarded),
      alreadyClaimed: Boolean(settlement?.alreadyClaimed),
      localOnly: Boolean(settlement?.localOnly),
      questPoints: settlement?.questPoints ?? null,
      coins: settlement?.coins ?? null,
      inventory: settlement?.inventory ?? null,
      error: settlement?.ok ? null : (settlement?.reason || settlement?.error || 'settlement_failed')
    };

    try {
      ws.send(JSON.stringify(payload));
    } catch {}
  }

  _findActiveSocketByPlayerId(playerId) {
    for (const s of this.ctx.getWebSockets()) {
      const sa = s.deserializeAttachment();
      if (sa && !sa.evicted && sa.id === playerId) {
        return { sock: s, att: sa };
      }
    }
    return null;
  }

  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;

    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    // Always persist lastActiveAt across every valid message type
    att.lastActiveAt = Date.now();

    if (msg.type === 'move') {
      const x = Number(msg.x);
      const z = Number(msg.z);
      const yaw = Number(msg.yaw) || 0;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      att.x = Math.max(-46, Math.min(46, x));
      att.z = Math.max(-46, Math.min(46, z));
      att.yaw = yaw;
      if (att.seatId) att.seatId = null;
      ws.serializeAttachment(att);

      this._broadcast(
        { type: 'player_moved', id: att.id, x: att.x, z: att.z, yaw: att.yaw, sceneId: att.sceneId },
        { excludeConnId: att.connId, sceneId: att.sceneId }
      );
      return;
    }

    if (msg.type === 'scene_change') {
      const nextScene = msg.sceneId === 'wutai_school_indoor' ? 'wutai_school_indoor' : 'wutai';
      att.sceneId = nextScene;
      att.seatId = null;
      att.x = Number(msg.x) || 0;
      att.z = Number(msg.z) || 0;
      att.yaw = Number(msg.yaw) || 0;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'seat_claim') {
      const seatId = String(msg.seatId || '');
      if (!seatId || att.sceneId !== 'wutai_school_indoor') {
        ws.serializeAttachment(att);
        return;
      }

      for (const other of this.ctx.getWebSockets()) {
        const oAtt = other.deserializeAttachment();
        if (oAtt && !oAtt.evicted && oAtt.connId !== att.connId && oAtt.sceneId === 'wutai_school_indoor' && oAtt.seatId === seatId) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({ type: 'seat_denied', seatId }));
          return;
        }
      }

      att.seatId = seatId;
      att.x = Number(msg.x) || att.x;
      att.z = Number(msg.z) || att.z;
      att.yaw = Number(msg.yaw) || Math.PI;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'seat_release') {
      att.seatId = null;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      return;
    }

    if (msg.type === 'quest_issue' && (await this._assertLiveAdmin(ws, att))) {
      const tpl = QUEST_CATALOG[msg.templateId] || QUEST_CATALOG.quest_supermarket_apple;
      const now = Date.now();
      const questId = `quest_${now}`;
      const expiresAt = now + QUEST_DURATION_MS;
      const allowanceCoins = msg.withAllowance === false ? 0 : (Number(tpl.price) || 0);

      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1');
      this.ctx.storage.sql.exec(
        'INSERT INTO town_quest (id, template_id, title, target_item_id, target_shop_id, sentence_en, allowance_coins, issued_by, issued_at, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
        questId,
        tpl.templateId,
        tpl.title,
        tpl.targetItemId,
        tpl.targetShopId,
        tpl.sentenceEn,
        allowanceCoins,
        att.displayName,
        now,
        expiresAt
      );
      ws.serializeAttachment(att);

      const quest = this._getActiveQuest();
      for (const s of this.ctx.getWebSockets()) {
        const sa = s.deserializeAttachment();
        if (sa && !sa.evicted) {
          sa.questStatus = 'accepted';
          sa.hasApple = false;
          s.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_issued', quest, players: this._getPlayersSnapshot() });
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'quest_end' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1');
      for (const s of this.ctx.getWebSockets()) {
        const sa = s.deserializeAttachment();
        if (sa && !sa.evicted) {
          sa.questStatus = 'none';
          sa.hasApple = false;
          s.serializeAttachment(sa);
        }
      }
      this._broadcast({ type: 'quest_ended', players: this._getPlayersSnapshot() });
      await this._scheduleNextAlarm();
      return;
    }

    if (msg.type === 'quest_bought_apple' || msg.type === 'quest_bought_item') {
      const reqQuestId = String(msg.questId || '').trim();
      const opId = String(msg.opId || '').trim();

      // Replay stored receipt cleanly before checking activeQuest expiry or shop distance
      if (reqQuestId && opId) {
        const stored = this._getQuestReceiptForStudent(reqQuestId, att.id);
        if (
          (stored.status === 'bought_item' || stored.status === 'bought_apple' || stored.status === 'completed') &&
          stored.buyOpId &&
          stored.buyOpId === opId
        ) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({
            type: 'quest_bought_ack',
            questId: reqQuestId,
            itemId: String(stored.targetItemId || msg.itemId || ''),
            paymentMethod: stored.paymentMethod || 'coins',
            opId: stored.buyOpId,
            replayed: true
          }));
          return;
        }
      }

      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      if (!reqQuestId || reqQuestId !== String(activeQuest.id) || !opId) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_mismatch' }));
        return;
      }
      const itemId = String(msg.itemId || '');
      if (itemId !== activeQuest.targetItemId) {
        ws.serializeAttachment(att);
        return;
      }

      const paymentMethod = msg.paymentMethod === 'allowance' ? 'allowance' : 'coins';
      const zone = SHOP_ZONES[activeQuest.targetShopId] || SHOP_ZONES.supermarket;
      const distToShop = Math.hypot(att.x - zone.coords[0], att.z - zone.coords[1]);
      if (att.sceneId !== 'wutai' || distToShop > zone.radius + 2.2) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_be_at_shop' }));
        return;
      }

      const existing = this._getQuestReceiptForStudent(activeQuest.id, att.id);
      if (existing.status === 'pending_spend') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'purchase_in_progress' }));
        return;
      }
      if (existing.status === 'completed' || existing.status === 'bought_item' || existing.status === 'bought_apple') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'allowance_already_used' }));
        return;
      }
      if (paymentMethod === 'allowance' && (Number(activeQuest.allowanceCoins) || 0) <= 0) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'allowance_already_used' }));
        return;
      }

      const allowanceSpent = paymentMethod === 'allowance' ? (Number(activeQuest.allowanceCoins) || 0) : 0;
      let coinSpendMeta = { serverCoinsDeducted: false, coins: null, inventory: null };
      if (paymentMethod === 'coins') {
        const verifiedSid = String(att.verifiedStudentId || '');
        if (!verifiedSid || !this._isCloudStudentId(verifiedSid)) {
          ws.serializeAttachment(att);
          ws.send(JSON.stringify({ type: 'action_rejected', reason: 'student_verification_required' }));
          return;
        }
        const itemCost = QUEST_CATALOG[activeQuest.templateId]?.price || 10;
        // Persist purchase intent BEFORE external deduction so mid-flight quest end or reconnect can recover or refund
        this.ctx.storage.sql.exec(
          'INSERT OR REPLACE INTO quest_receipts (quest_id, student_id, status, payment_method, allowance_spent, buy_op_id, target_item_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          activeQuest.id,
          att.id,
          'pending_spend',
          'coins',
          0,
          opId,
          itemId,
          Date.now()
        );
        const spendRes = await this._callSupabaseServiceRpc('wutai_spend_quest_coins', {
          p_student_id: verifiedSid,
          p_quest_id: activeQuest.id,
          p_op_id: opId,
          p_item_id: itemId,
          p_cost: itemCost
        });

        const liveTarget = this._findActiveSocketByPlayerId(att.id);
        const liveQuest = this._getActiveQuest();
        if (!spendRes?.ok) {
          this.ctx.storage.sql.exec(
            "DELETE FROM quest_receipts WHERE quest_id = ? AND student_id = ? AND status = 'pending_spend' AND buy_op_id = ?",
            activeQuest.id,
            att.id,
            opId
          );
          if (liveTarget) {
            try {
              liveTarget.sock.send(JSON.stringify({
                type: 'action_rejected',
                reason: spendRes?.error === 'insufficient_coins' ? 'insufficient_coins' : (spendRes?.reason || spendRes?.error || 'coin_spend_failed')
              }));
            } catch {}
          }
          return;
        }

        // If quest expired or ended while coins were being deducted, atomically refund instead of leaving lost coins
        if (!liveQuest || String(liveQuest.id) !== String(activeQuest.id)) {
          const refundRes = await this._callSupabaseServiceRpc('wutai_refund_quest_coins', {
            p_student_id: verifiedSid,
            p_quest_id: activeQuest.id,
            p_op_id: opId
          });
          this.ctx.storage.sql.exec(
            "UPDATE quest_receipts SET status = 'refunded', updated_at = ? WHERE quest_id = ? AND student_id = ? AND buy_op_id = ?",
            Date.now(),
            activeQuest.id,
            att.id,
            opId
          );
          if (liveTarget) {
            try {
              liveTarget.sock.send(JSON.stringify({
                type: 'action_rejected',
                reason: 'quest_expired_refunded',
                coins: refundRes?.coins ?? null,
                inventory: refundRes?.wallet?.town_inventory ?? null
              }));
            } catch {}
          }
          return;
        }

        coinSpendMeta = {
          serverCoinsDeducted: true,
          coins: spendRes.coins ?? null,
          inventory: spendRes.wallet?.town_inventory ?? null
        };
      }

      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO quest_receipts (quest_id, student_id, status, payment_method, allowance_spent, buy_op_id, target_item_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        activeQuest.id,
        att.id,
        'bought_item',
        paymentMethod,
        allowanceSpent,
        opId,
        itemId,
        Date.now()
      );
      const notifyTarget = this._findActiveSocketByPlayerId(att.id);
      if (notifyTarget) {
        notifyTarget.att.questStatus = 'bought_item';
        notifyTarget.att.hasApple = true;
        notifyTarget.sock.serializeAttachment(notifyTarget.att);
        try {
          notifyTarget.sock.send(JSON.stringify({
            type: 'quest_bought_ack',
            questId: activeQuest.id,
            itemId,
            paymentMethod,
            opId,
            ...coinSpendMeta
          }));
        } catch {}
        this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(notifyTarget.att) });
      }
      return;
    }

    if (msg.type === 'quest_ack_received') {
      const ackQId = String(msg.questId || '').trim();
      if (ackQId) {
        this.ctx.storage.sql.exec(
          "UPDATE quest_receipts SET ack_delivered = 1 WHERE quest_id = ? AND student_id = ? AND status = 'completed'",
          ackQId,
          att.id
        );
      }
      return;
    }

    if (msg.type === 'quest_submit') {
      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      const reqQuestId = String(msg.questId || '');
      if (!reqQuestId || reqQuestId !== String(activeQuest.id)) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_mismatch' }));
        return;
      }
      if (att.sceneId !== 'wutai_school_indoor') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_return_to_classroom' }));
        return;
      }
      const minDistToNpc = Math.min(...CLASSROOM_NPC_WAYPOINTS.map(([wx, wz]) => Math.hypot(att.x - wx, att.z - wz)));
      if (minDistToNpc > 4.2) {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_approach_teacher_npc' }));
        return;
      }

      const receiptRow = this._getQuestReceiptForStudent(activeQuest.id, att.id);
      const status = receiptRow?.status || 'none';
      const paymentMethod = receiptRow?.paymentMethod || 'coins';

      if (status === 'completed') {
        ws.serializeAttachment(att);
        await this._settleAndSendQuestSubmitAck(
          ws,
          att,
          {
            questId: activeQuest.id,
            targetItemId: activeQuest.targetItemId,
            paymentMethod,
            settledToCloud: receiptRow?.settledToCloud || 0,
            settlementJson: receiptRow?.settlementJson || ''
          },
          { alreadyCompleted: true }
        );
        return;
      }
      if (status !== 'bought_item' && status !== 'bought_apple') {
        ws.serializeAttachment(att);
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_buy_item_first' }));
        return;
      }

      this.ctx.storage.sql.exec(
        'UPDATE quest_receipts SET status = ?, updated_at = ? WHERE quest_id = ? AND student_id = ?',
        'completed',
        Date.now(),
        activeQuest.id,
        att.id
      );
      att.questStatus = 'completed';
      att.hasApple = false;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: this._toPublicPlayer(att) });
      await this._settleAndSendQuestSubmitAck(
        ws,
        att,
        {
          questId: activeQuest.id,
          targetItemId: activeQuest.targetItemId,
          paymentMethod,
          settledToCloud: 0,
          settlementJson: ''
        },
        { alreadyCompleted: false }
      );
      return;
    }

    if (msg.type === 'furniture_place' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const itemType = String(msg.propType || '');
      if (!ALLOWED_FURNITURE.has(itemType)) return;
      const current = this._getFurniture();
      if (current.length >= MAX_FURNITURE) {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'furniture_limit_reached' }));
        return;
      }
      const x = Math.round((Number(msg.x) || 0) * 2) / 2;
      const z = Math.round((Number(msg.z) || 0) * 2) / 2;
      if (att.sceneId === 'wutai_school_indoor' && Math.hypot(x, z - 8.45) < 2.2) return;

      const fId = `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.ctx.storage.sql.exec(
        'INSERT INTO town_furniture (id, scene_id, type, x, z, rot_y, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        fId,
        att.sceneId,
        itemType,
        x,
        z,
        Number(msg.rotY) || 0,
        Date.now()
      );
      this._broadcast({ type: 'furniture_updated', furniture: this._getFurniture() });
      return;
    }

    if (msg.type === 'furniture_remove' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const fId = String(msg.id || '');
      if (!fId) return;
      this.ctx.storage.sql.exec('DELETE FROM town_furniture WHERE id = ?', fId);
      this._broadcast({ type: 'furniture_updated', furniture: this._getFurniture() });
      return;
    }

    if (msg.type === 'admin_kick' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const targetId = String(msg.targetId || '');
      if (!targetId) return;
      for (const sock of this.ctx.getWebSockets()) {
        const sa = sock.deserializeAttachment();
        if (sa && sa.id === targetId && !sa.isSuperuser && (att.isSuperuser || !sa.isVerifiedTeacher)) {
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO kicked_users (student_id, banned_until) VALUES (?, ?)',
            sa.studentId,
            Date.now() + KICK_COOLDOWN_MS
          );
          sa.evicted = true;
          sock.serializeAttachment(sa);
          try {
            sock.send(JSON.stringify({ type: 'kicked', reason: 'teacher_removed' }));
            sock.close(4003, 'Removed by teacher');
          } catch {}
          this._broadcast({ type: 'player_left', id: sa.id }, { excludeConnId: sa.connId });
        }
      }
      return;
    }

    if (msg.type === 'admin_set_lock' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const lockVal = msg.lockClass ? String(msg.lockClass).slice(0, 6) : '';
      if (lockVal) {
        this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('lock_class', ?)", lockVal);
      } else {
        this.ctx.storage.sql.exec("DELETE FROM room_config WHERE key = 'lock_class'");
      }
      this._broadcast({ type: 'lock_updated', lockClass: this._getConfig('lock_class') });
      return;
    }

    if (msg.type === 'admin_set_lecture_mode' && (await this._assertLiveAdmin(ws, att))) {
      ws.serializeAttachment(att);
      const enabled = msg.enabled ? '1' : '0';
      this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('lecture_mode', ?)", enabled);
      this._broadcast({ type: 'lecture_mode_updated', lectureMode: enabled === '1' });
      return;
    }

    if (msg.type === 'admin_clear_queue' && (await this._assertLiveAdmin(ws, att, { requireSuperuser: true }))) {
      ws.serializeAttachment(att);
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue');
      return;
    }

    ws.serializeAttachment(att);
  }

  webSocketClose(ws, code, reason) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;
    att.evicted = true;
    ws.serializeAttachment(att);
    try {
      ws.close(code || 1000, reason || 'Closed');
    } catch {}
    this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
  }

  webSocketError(ws) {
    this.webSocketClose(ws, 1011, 'Socket error');
  }
}
