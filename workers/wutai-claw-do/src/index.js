import { DurableObject } from 'cloudflare:workers';
import { timingSafeEqual } from 'node:crypto';
import { ClawRoom } from '../../../scripts/claw-room.mjs';
import { PushRoom } from '../../../scripts/push-room.mjs';

const MAX_ROOMS = 2;
const MAX_PAYLOAD_BYTES = 98304;
const TICK_MS = 60;
const DEFAULT_SUPABASE_URL = 'https://fqkdkmcqjswufzbvkram.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_M9phUn6LH1yeVA9NbIXesg_tVABCW5z';

function parseAllowedOrigins(env) {
  return String(env?.ALLOWED_ORIGINS || 'https://wutaivocab.pages.dev')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveCorsOrigin(request, env) {
  const origin = request.headers.get('origin') || '';
  if (!origin) return '';
  const allowed = parseAllowedOrigins(env);
  if (allowed.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  return '';
}

function corsHeaders(request, env) {
  const origin = resolveCorsOrigin(request, env);
  const headers = {
    'cache-control': 'no-store',
    vary: 'Origin',
  };
  if (origin) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'GET,POST,OPTIONS';
    headers['access-control-allow-headers'] = 'Content-Type,Authorization';
  }
  return headers;
}

function jsonResponse(request, env, status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env),
    },
  });
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (!left.length || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

async function verifyTeacherAccess(body, request, env) {
  // 1) Optional Cloudflare Worker secret PIN (for quick verification / fallback).
  const secretPin = String(env?.CLAW_TEACHER_PIN || '').trim();
  const candidatePin = String(body?.pin || '').trim();
  if (secretPin && candidatePin && safeEqual(candidatePin, secretPin)) {
    return true;
  }

  // 2) Verify teacher RPC session token directly with Supabase (same mechanism as wutai-town-do).
  const authHeader = request.headers.get('authorization') || '';
  const rpcToken = String(body?.rpcToken || body?.teacherToken || authHeader.replace(/^Bearer\s+/i, '')).trim();
  const sbUrl = String(env?.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const sbKey = String(env?.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY).trim();
  if (rpcToken && sbUrl && sbKey) {
    try {
      const resp = await fetch(`${sbUrl}/rest/v1/rpc/wutai_teacher_check_session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        },
        body: JSON.stringify({ p_token: rpcToken }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.valid && ['basic', 'advanced', 'superuser'].includes(data.tier)) {
        return true;
      }
    } catch {
      // Fall through to reject when verification service is unreachable.
    }
  }
  return false;
}

function isPushRoom(room) {
  return room?.kind === 'push';
}

function publishSocket(session, force = false) {
  const room = session.room;
  if (!room || session.ws.readyState !== 1) return;
  const needDeck = session.revision !== room.revision || force;
  const snapshot = isPushRoom(room)
    ? room.view(session.identity, { includeDeck: needDeck })
    : room.view(session.identity);
  if (!snapshot) return;
  if (snapshot.control) {
    if (session.remote) {
      delete snapshot.scene;
      delete snapshot.arenas;
    }
    if (needDeck) {
      snapshot.deck = room.deck;
      snapshot.history = room.history;
      session.revision = room.revision;
    }
  }
  const data = JSON.stringify(snapshot);
  if (!force && data === session.lastSent) return;
  try {
    session.ws.send(data);
    session.lastSent = data;
  } catch {
    session.closed = true;
  }
}

export class ClawHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = new Map();
    this.sessions = new Set();
    this.tickTimer = null;
    this.frame = 0;
  }

  ensureTicking() {
    if (this.tickTimer !== null || this.rooms.size === 0) return;
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  stopTickingIfIdle() {
    if (this.rooms.size === 0 && this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
      this.frame = 0;
    }
  }

  tick() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (now >= room.expires) this.rooms.delete(code);
      else room.tick(now);
    }
    this.frame += 1;
    for (const session of Array.from(this.sessions)) {
      if (session.closed || session.ws.readyState !== 1) {
        this.sessions.delete(session);
        continue;
      }
      if (!this.rooms.has(session.room.code) || now >= session.room.expires) {
        try { session.ws.close(4004, 'room expired'); } catch {}
        this.sessions.delete(session);
        continue;
      }
      if (session.identity.player && this.frame % 2) continue;
      const isWaitingPlayer = session.identity.player && (
        isPushRoom(session.room)
          ? !session.room.isActivePlayer(session.identity.player)
          : session.room.chosen[session.identity.player.team] !== session.identity.player
      );
      if ((session.remote || isWaitingPlayer) && this.frame % 6) continue;
      publishSocket(session);
    }
    this.stopTickingIfIdle();
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, this.env) });
    }

    const apiKind = path.startsWith('/push-api/') ? 'push' : path.startsWith('/claw-api/') ? 'claw' : null;
    if (!apiKind) {
      return jsonResponse(request, this.env, 404, { error: 'not_found' });
    }
    const subpath = path.slice(apiKind === 'push' ? '/push-api'.length : '/claw-api'.length);
    const matchesKind = (room) => room && (apiKind === 'push' ? isPushRoom(room) : !isPushRoom(room));

    if (subpath === '/info' && request.method === 'GET') {
      return jsonResponse(request, this.env, 200, {
        mode: 'cloud',
        activeRooms: this.rooms.size,
        maxRooms: MAX_ROOMS,
        lanOrigin: '',
      });
    }

    if (subpath === '/socket') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return jsonResponse(request, this.env, 426, { error: 'upgrade_required' });
      }
      const candidateRoom = this.rooms.get(url.searchParams.get('room'));
      const room = matchesKind(candidateRoom) ? candidateRoom : null;
      const key = url.searchParams.get('key');
      const now = Date.now();
      const identity = room && room.expires > now && room.identify(key);

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      if (!identity) {
        server.close(4004, 'room or session expired');
        return new Response(null, { status: 101, webSocket: client });
      }

      const session = {
        ws: server,
        room,
        key,
        remote: url.searchParams.get('remote') === '1',
        identity,
        until: 0,
        messages: 0,
        replaced: false,
        closed: false,
        revision: -1,
        lastSent: '',
      };

      if (identity.player || identity.role === 'teacher') {
        for (const previous of this.sessions) {
          if (previous.key === key && previous.room === room) {
            previous.replaced = true;
            previous.closed = true;
            try { previous.ws.close(4001, 'controller replaced'); } catch {}
            this.sessions.delete(previous);
          }
        }
        if (identity.player) room.markOnline(identity.player, true);
      }

      this.sessions.add(session);

      server.addEventListener('message', (event) => {
        const ts = Date.now();
        if (ts >= session.until) {
          session.until = ts + 1000;
          session.messages = 0;
        }
        const raw = typeof event.data === 'string' ? event.data : '';
        if (
          ++session.messages > 65 ||
          session.replaced ||
          ts >= session.room.expires ||
          session.identity.role === 'viewer' ||
          (session.identity.player && raw.length > 2048)
        ) return;

        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        if (!msg || typeof msg !== 'object') return;
        const player = session.identity.player;
        if (player) {
          if (isPushRoom(session.room)) {
            const isWaitingSubmit = msg.type === 'wait_submit' && session.room.waitingAssistEnabled &&
              !session.room.paused && session.room.phase === 'play' && !session.room.isActivePlayer(player);
            const isActivePush = session.room.isActivePlayer(player) && !session.room.paused && session.room.phase === 'play';
            if (!isWaitingSubmit && !isActivePush) return;
          } else {
            const isWaitingCheer = msg.type === 'cheer' && !session.room.paused &&
              (session.room.phase === 'reading' || session.room.phase === 'play');
            const isActivePlayer = session.room.chosen[player.team] === player && !session.room.paused &&
              (session.room.phase === 'play' || (session.room.phase === 'reading' && session.room.buzz));
            if (!isWaitingCheer && !isActivePlayer) return;
          }
        }
        session.room.input(session.identity, msg, ts);
      });

      const handleClose = () => {
        session.closed = true;
        this.sessions.delete(session);
        if (session.identity.player && !session.replaced) {
          session.room.markOnline(session.identity.player, false);
        }
        this.stopTickingIfIdle();
      };
      server.addEventListener('close', handleClose);
      server.addEventListener('error', handleClose);

      publishSocket(session, true);
      this.ensureTicking();
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method !== 'POST') {
      return jsonResponse(request, this.env, 405, { error: 'method' });
    }

    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_PAYLOAD_BYTES) {
      return jsonResponse(request, this.env, 413, { error: 'payload' });
    }

    let body;
    try {
      const text = await request.text();
      if (text.length > MAX_PAYLOAD_BYTES) return jsonResponse(request, this.env, 413, { error: 'payload' });
      body = JSON.parse(text);
    } catch {
      return jsonResponse(request, this.env, 400, { error: 'request' });
    }

    if (subpath === '/create' || subpath === '/claim') {
      const authorized = await verifyTeacherAccess(body, request, this.env);
      if (!authorized) {
        return jsonResponse(request, this.env, 403, { error: 'pin' });
      }
      if (subpath === '/claim') {
        const candidateRoom = this.rooms.get(body.code);
        const room = matchesKind(candidateRoom) ? candidateRoom : null;
        const key = room?.transfer(body.proof, Date.now());
        if (!key) return jsonResponse(request, this.env, 403, { error: 'join' });
        for (const session of this.sessions) {
          if (session.room === room && session.identity.role === 'teacher') {
            session.identity = room.identify(room.viewer);
            session.key = room.viewer;
            session.remote = false;
            publishSocket(session, true);
          }
        }
        return jsonResponse(request, this.env, 200, {
          code: room.code,
          key,
          viewer: room.viewer,
          course: room.course,
          lanOrigin: '',
        });
      }
      if (this.rooms.size >= MAX_ROOMS) {
        return jsonResponse(request, this.env, 429, { error: 'full' });
      }
      const room = apiKind === 'push' ? PushRoom.create(body) : ClawRoom.create(body);
      if (!room) return jsonResponse(request, this.env, 400, { error: 'deck' });
      room.course = {
        book: Number(body.course?.book) || 1,
        unit: String(body.course?.unit ?? 'all').slice(0, 28),
      };
      this.rooms.set(room.code, room);
      this.ensureTicking();
      return jsonResponse(request, this.env, 201, {
        code: room.code,
        key: room.teacher,
        viewer: room.viewer,
        lanOrigin: '',
      });
    }

    if (subpath === '/join') {
      const candidateRoom = this.rooms.get(body.code);
      const room = matchesKind(candidateRoom) ? candidateRoom : null;
      const key = room?.join(body.invite, body.name);
      return key
        ? jsonResponse(request, this.env, 201, { code: room.code, key })
        : jsonResponse(request, this.env, 403, { error: 'join' });
    }

    return jsonResponse(request, this.env, 404, { error: 'not_found' });
  }
}

export default {
  async fetch(request, env) {
    const id = env.CLAW_HUB.idFromName('global-claw-hub');
    const stub = env.CLAW_HUB.get(id);
    return stub.fetch(request);
  },
};
