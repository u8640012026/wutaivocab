import { DurableObject } from 'cloudflare:workers';

/**
 * Wutai Town 30/50-Player Multiplayer Worker + SQLite-backed Durable Object.
 * - Student/guest cap: 30; Total users (teachers + students) cap: 50; Superuser unlimited.
 * - Waiting queue via lightweight HTTP polling (/api/town-queue) when full.
 * - 20-minute idle timeout via DO setAlarm() (0 GB-s idle cost under WebSocket Hibernation).
 * - 5-minute broadcast timed quests tied to physical 3D shop proximity & classroom return.
 */

const DEFAULT_PASSCODE_HASH = '16d704d1e4a6f3e1e6c8c1c2d8fa29c9d5e21e66a00de8aae48b04dcf752a7f4';
const MAX_STUDENTS = 30;
const MAX_TOTAL_USERS = 50;
const MAX_FURNITURE = 120;
const KICK_COOLDOWN_MS = 15 * 60 * 1000;
const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
const IDLE_ALARM_INTERVAL_MS = 5 * 60 * 1000;
const QUEUE_TTL_MS = 45 * 1000;
const QUEST_DURATION_MS = 5 * 60 * 1000;
const ALLOWED_FURNITURE = new Set(['plant', 'lantern', 'trophy', 'easel', 'bench', 'apple_crate']);
const SHOP_COORDS = {
  supermarket: [11.6, -17.8],
  bookstore: [-10.8, -18.8],
  clinic: [11.5, 10.2],
  station: [-20.4, 2.0],
  plaza: [-19.4, -12.0],
  cinema: [20.2, 14.5]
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

export async function signTeacherToken(secret, role = 'verified_teacher', ttlMs = 4 * 60 * 60 * 1000) {
  const payload = {
    role,
    iat: Date.now(),
    exp: Date.now() + ttlMs
  };
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

export async function verifyTeacherToken(token, secret) {
  const invalid = { valid: false, role: 'student', isVerifiedTeacher: false, isSuperuser: false };
  if (!token || typeof token !== 'string' || !token.includes('.')) return invalid;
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
    if (Number(payload?.exp) <= Date.now()) return invalid;
    if (payload?.role === 'superuser') {
      return { valid: true, role: 'superuser', isVerifiedTeacher: true, isSuperuser: true };
    }
    if (payload?.role === 'verified_teacher') {
      return { valid: true, role: 'verified_teacher', isVerifiedTeacher: true, isSuperuser: false };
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

    if (url.pathname === '/api/teacher-auth' && request.method === 'POST') {
      try {
        const body = await request.json();
        const teacherHash = env.TEACHER_PASSCODE_HASH || DEFAULT_PASSCODE_HASH;
        const superHash = env.SUPERUSER_PASSCODE_HASH || '';
        const secret = env.TEACHER_JWT_SECRET || teacherHash;

        if (superHash && body?.passcodeHash === superHash) {
          const token = await signTeacherToken(secret, 'superuser');
          return Response.json({ ok: true, role: 'superuser', token }, { headers: corsHeaders(origin) });
        }
        if (body?.passcodeHash && body.passcodeHash === teacherHash) {
          const token = await signTeacherToken(secret, 'verified_teacher');
          return Response.json({ ok: true, role: 'verified_teacher', token }, { headers: corsHeaders(origin) });
        }
        return Response.json({ ok: false, error: 'Invalid passcode' }, { status: 401, headers: corsHeaders(origin) });
      } catch {
        return Response.json({ ok: false, error: 'Bad request' }, { status: 400, headers: corsHeaders(origin) });
      }
    }

    if (url.pathname === '/ws/town' || url.pathname === '/api/town-queue') {
      const id = env.WUTAI_TOWN_ROOM.idFromName('wutai-main-town');
      const stub = env.WUTAI_TOWN_ROOM.get(id);
      const resp = await stub.fetch(request);
      if (url.pathname === '/api/town-queue') {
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
        title TEXT NOT NULL,
        target_item_id TEXT NOT NULL,
        target_shop_id TEXT NOT NULL DEFAULT 'supermarket',
        sentence_en TEXT NOT NULL DEFAULT '',
        issued_by TEXT NOT NULL,
        issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS quest_receipts (
        quest_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        status TEXT NOT NULL,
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
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL
      );
    `);
  }

  _getFurniture() {
    return this.ctx.storage.sql.exec(
      'SELECT id, scene_id AS sceneId, type, x, z, rot_y AS rotY FROM town_furniture ORDER BY created_at ASC'
    ).toArray();
  }

  _getActiveQuest() {
    const now = Date.now();
    const row = this.ctx.storage.sql.exec(
      'SELECT id, title, target_item_id AS targetItemId, target_shop_id AS targetShopId, sentence_en AS sentenceEn, issued_by AS issuedBy, issued_at AS issuedAt, expires_at AS expiresAt FROM town_quest WHERE active = 1 AND expires_at > ? ORDER BY issued_at DESC LIMIT 1',
      now
    ).toArray()[0];
    return row || null;
  }

  _getLockClass() {
    const row = this.ctx.storage.sql.exec("SELECT value FROM room_config WHERE key = 'lock_class'").toArray()[0];
    return row?.value || null;
  }

  _getQuestStatusForStudent(questId, studentId) {
    if (!questId || !studentId) return 'none';
    const row = this.ctx.storage.sql.exec(
      'SELECT status FROM quest_receipts WHERE quest_id = ? AND student_id = ?',
      questId,
      studentId
    ).toArray()[0];
    return row?.status || 'accepted';
  }

  _getPlayersSnapshot() {
    const players = [];
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (att && att.id && !att.evicted) {
        players.push(att);
      }
    }
    return players;
  }

  _pruneQueue(now = Date.now()) {
    this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE last_seen_at < ?', now - QUEUE_TTL_MS);
    return this.ctx.storage.sql.exec('SELECT ticket, student_id AS studentId, created_at AS createdAt FROM waiting_queue ORDER BY created_at ASC').toArray();
  }

  _enqueueOrPoll(ticket, studentId, isVerifiedTeacher) {
    const now = Date.now();
    const queue = this._pruneQueue(now);
    const activePlayers = this._getPlayersSnapshot();
    const studentCount = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
    const totalCount = activePlayers.length;

    const myTicket = ticket || crypto.randomUUID();
    const existing = queue.find((q) => q.ticket === myTicket);
    if (existing) {
      this.ctx.storage.sql.exec('UPDATE waiting_queue SET last_seen_at = ? WHERE ticket = ?', now, myTicket);
    } else {
      this.ctx.storage.sql.exec(
        'INSERT INTO waiting_queue (ticket, student_id, created_at, last_seen_at) VALUES (?, ?, ?, ?)',
        myTicket,
        studentId,
        now,
        now
      );
    }

    const updatedQueue = this._pruneQueue(now);
    const position = updatedQueue.findIndex((q) => q.ticket === myTicket) + 1;
    const studentSlotsFree = Math.max(0, MAX_STUDENTS - studentCount);
    const totalSlotsFree = Math.max(0, MAX_TOTAL_USERS - totalCount);
    const slotsAvailable = isVerifiedTeacher ? totalSlotsFree : Math.min(studentSlotsFree, totalSlotsFree);
    const canEnter = slotsAvailable > 0 && position > 0 && position <= slotsAvailable;

    if (canEnter) {
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue WHERE ticket = ?', myTicket);
    }

    return {
      ticket: myTicket,
      canEnter,
      position: Math.max(1, position),
      queueLength: updatedQueue.length,
      studentCount,
      totalCount,
      maxStudents: MAX_STUDENTS,
      maxTotal: MAX_TOTAL_USERS
    };
  }

  async _ensureIdleAlarm() {
    if (this.ctx.getWebSockets().length === 0) return;
    const currentAlarm = await this.ctx.storage.getAlarm();
    if (!currentAlarm) {
      await this.ctx.storage.setAlarm(Date.now() + IDLE_ALARM_INTERVAL_MS);
    }
  }

  async alarm() {
    const now = Date.now();
    this._pruneQueue(now);
    this.ctx.storage.sql.exec('DELETE FROM kicked_users WHERE banned_until <= ?', now);

    // Expire timed 5-minute quests cleanly
    const expiredQuests = this.ctx.storage.sql.exec(
      'SELECT id FROM town_quest WHERE active = 1 AND expires_at <= ?',
      now
    ).toArray();
    if (expiredQuests.length > 0) {
      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1 AND expires_at <= ?', now);
      this._broadcast({ type: 'quest_ended', expired: true });
    }

    // Evict users idle >= 20 minutes
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment();
      if (!att || att.evicted) continue;
      if (att.isSuperuser) continue;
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

    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + IDLE_ALARM_INTERVAL_MS);
    }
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
    const studentId = String(url.searchParams.get('studentId') || '999999').slice(0, 12);
    const teacherToken = url.searchParams.get('teacherToken') || '';
    const secret = this.env.TEACHER_JWT_SECRET || this.env.TEACHER_PASSCODE_HASH || DEFAULT_PASSCODE_HASH;
    const auth = await verifyTeacherToken(teacherToken, secret);

    if (url.pathname === '/api/town-queue') {
      const ticket = url.searchParams.get('ticket') || '';
      const status = this._enqueueOrPoll(ticket, studentId, auth.isVerifiedTeacher);
      return Response.json(status);
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }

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

        const lockClass = this._getLockClass();
        if (lockClass && !studentId.startsWith(lockClass)) {
          const pair = new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].send(JSON.stringify({ type: 'rejected', reason: 'class_locked', lockClass }));
          pair[1].close(4004, 'Class locked');
          return new Response(null, { status: 101, webSocket: pair[0] });
        }
      }

      const activePlayers = this._getPlayersSnapshot();
      const studentCount = activePlayers.filter((p) => !p.isVerifiedTeacher).length;
      const totalCount = activePlayers.length;
      const isReconnectingSameStudent = studentId !== '999999' && !studentId.startsWith('98') && activePlayers.some((p) => p.studentId === studentId);

      const hitsTotalCap = totalCount >= MAX_TOTAL_USERS && !isReconnectingSameStudent;
      const hitsStudentCap = !auth.isVerifiedTeacher && studentCount >= MAX_STUDENTS && !isReconnectingSameStudent;

      if (hitsTotalCap || hitsStudentCap) {
        const qInfo = this._enqueueOrPoll(queueTicket, studentId, auth.isVerifiedTeacher);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].send(JSON.stringify({
          type: 'rejected',
          reason: hitsTotalCap ? 'total_full' : 'room_full',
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

    // Evict duplicate session for formal 6-digit student IDs
    const connId = crypto.randomUUID();
    const connVer = now;
    if (studentId !== '999999' && !studentId.startsWith('98')) {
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
    const playerId = (studentId === '999999' || studentId.startsWith('98')) ? `${studentId}_${connId.slice(0, 6)}` : studentId;
    const questStatus = activeQuest ? this._getQuestStatusForStudent(activeQuest.id, playerId) : 'none';

    const playerAtt = {
      id: playerId,
      studentId,
      connId,
      connVer,
      lastActiveAt: now,
      displayName,
      isVerifiedTeacher: auth.isVerifiedTeacher,
      isSuperuser: auth.isSuperuser,
      sceneId: 'wutai',
      x: 0,
      z: 14,
      yaw: 0,
      seatId: null,
      questStatus,
      hasApple: questStatus === 'bought_apple'
    };

    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(playerAtt);

    pair[1].send(JSON.stringify({
      type: 'room_snapshot',
      self: playerAtt,
      players: this._getPlayersSnapshot(),
      furniture: this._getFurniture(),
      activeQuest,
      lockClass: this._getLockClass()
    }));

    this._broadcast({ type: 'player_joined', player: playerAtt }, { excludeConnId: connId });
    await this._ensureIdleAlarm();

    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;

    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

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
      this._broadcast({ type: 'player_updated', player: att });
      return;
    }

    if (msg.type === 'seat_claim') {
      const seatId = String(msg.seatId || '');
      if (!seatId || att.sceneId !== 'wutai_school_indoor') return;

      for (const other of this.ctx.getWebSockets()) {
        const oAtt = other.deserializeAttachment();
        if (oAtt && !oAtt.evicted && oAtt.connId !== att.connId && oAtt.sceneId === 'wutai_school_indoor' && oAtt.seatId === seatId) {
          ws.send(JSON.stringify({ type: 'seat_denied', seatId }));
          return;
        }
      }

      att.seatId = seatId;
      att.x = Number(msg.x) || att.x;
      att.z = Number(msg.z) || att.z;
      att.yaw = Number(msg.yaw) || Math.PI;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: att });
      return;
    }

    if (msg.type === 'seat_release') {
      if (att.seatId) {
        att.seatId = null;
        ws.serializeAttachment(att);
        this._broadcast({ type: 'player_updated', player: att });
      }
      return;
    }

    if (msg.type === 'quest_issue' && att.isVerifiedTeacher) {
      const now = Date.now();
      const questId = `quest_${now}`;
      const title = String(msg.title || '去黑熊超市買 1 顆「香甜紅蘋果 (Red Apple)」回教室！').slice(0, 100);
      const targetItemId = String(msg.targetItemId || 'apple_item').slice(0, 40);
      const targetShopId = String(msg.targetShopId || 'supermarket').slice(0, 40);
      const sentenceEn = String(msg.sentenceEn || 'I want a red apple, please.').slice(0, 120);
      const expiresAt = now + QUEST_DURATION_MS;

      this.ctx.storage.sql.exec('UPDATE town_quest SET active = 0 WHERE active = 1');
      this.ctx.storage.sql.exec(
        'INSERT INTO town_quest (id, title, target_item_id, target_shop_id, sentence_en, issued_by, issued_at, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
        questId,
        title,
        targetItemId,
        targetShopId,
        sentenceEn,
        att.displayName,
        now,
        expiresAt
      );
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
      return;
    }

    if (msg.type === 'quest_end' && att.isVerifiedTeacher) {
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
      return;
    }

    if (msg.type === 'quest_bought_apple' || msg.type === 'quest_bought_item') {
      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      const itemId = String(msg.itemId || 'apple_item');
      if (itemId !== activeQuest.targetItemId) return;

      const shopCoord = SHOP_COORDS[activeQuest.targetShopId] || SHOP_COORDS.supermarket;
      const distToShop = Math.hypot(att.x - shopCoord[0], att.z - shopCoord[1]);
      if (att.sceneId !== 'wutai' || distToShop > 8.5) {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_be_at_shop' }));
        return;
      }
      const existing = this._getQuestStatusForStudent(activeQuest.id, att.id);
      if (existing === 'completed') return;

      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO quest_receipts (quest_id, student_id, status, updated_at) VALUES (?, ?, ?, ?)',
        activeQuest.id,
        att.id,
        'bought_apple',
        Date.now()
      );
      att.questStatus = 'bought_apple';
      att.hasApple = true;
      ws.serializeAttachment(att);
      this._broadcast({ type: 'player_updated', player: att });
      return;
    }

    if (msg.type === 'quest_submit') {
      const activeQuest = this._getActiveQuest();
      if (!activeQuest) {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'quest_expired' }));
        return;
      }
      if (att.sceneId !== 'wutai_school_indoor') {
        ws.send(JSON.stringify({ type: 'action_rejected', reason: 'must_return_to_classroom' }));
        return;
      }
      const status = this._getQuestStatusForStudent(activeQuest.id, att.id);
      if (status === 'completed') {
        ws.send(JSON.stringify({ type: 'quest_submit_ack', alreadyCompleted: true }));
        return;
      }
      if (status !== 'bought_apple') {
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
      ws.send(JSON.stringify({ type: 'quest_submit_ack', alreadyCompleted: false, bonusPoints: 5 }));
      this._broadcast({ type: 'player_updated', player: att });
      return;
    }

    if (msg.type === 'furniture_place' && att.isVerifiedTeacher) {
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

    if (msg.type === 'furniture_remove' && att.isVerifiedTeacher) {
      const fId = String(msg.id || '');
      if (!fId) return;
      this.ctx.storage.sql.exec('DELETE FROM town_furniture WHERE id = ?', fId);
      this._broadcast({ type: 'furniture_updated', furniture: this._getFurniture() });
      return;
    }

    if (msg.type === 'admin_kick' && att.isVerifiedTeacher) {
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

    if (msg.type === 'admin_set_lock' && att.isVerifiedTeacher) {
      const lockVal = msg.lockClass ? String(msg.lockClass).slice(0, 6) : '';
      if (lockVal) {
        this.ctx.storage.sql.exec("INSERT OR REPLACE INTO room_config (key, value) VALUES ('lock_class', ?)", lockVal);
      } else {
        this.ctx.storage.sql.exec("DELETE FROM room_config WHERE key = 'lock_class'");
      }
      this._broadcast({ type: 'lock_updated', lockClass: this._getLockClass() });
      return;
    }

    if (msg.type === 'admin_clear_queue' && att.isSuperuser) {
      this.ctx.storage.sql.exec('DELETE FROM waiting_queue');
    }
  }

  webSocketClose(ws) {
    const att = ws.deserializeAttachment();
    if (!att || att.evicted) return;
    this._broadcast({ type: 'player_left', id: att.id }, { excludeConnId: att.connId });
  }

  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}
