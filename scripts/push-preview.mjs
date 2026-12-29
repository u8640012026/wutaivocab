import { randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { preview } from 'vite';
import { WebSocketServer } from 'ws';
import { PushRoom } from './push-room.mjs';

const outDir = existsSync('tmp/push-preview-dist') ? 'tmp/push-preview-dist' : 'dist';
const port = Number(process.env.WUTAI_PUSH_PREVIEW_PORT) || 4188;
const pin = String(randomInt(10000000, 100000000));
const addresses = Object.values(networkInterfaces()).flat().filter((entry) => entry.family === 'IPv4' && !entry.internal);
const lan = addresses.find((entry) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address));
const lanOrigin = lan ? `http://${lan.address}:${port}` : '';
const rooms = new Map();
const attempts = new Map();
const sockets = new WebSocketServer({ noServer: true, maxPayload: 98304 });

function respond(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

function sameOrigin(req) {
  return req.headers.origin === `http://${req.headers.host}`;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 98304) throw new Error('payload');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function limit(req, path, allowed, milliseconds) {
  const key = `${req.socket.remoteAddress}:${path}`;
  const now = Date.now();
  const existing = attempts.get(key);
  const entry = existing && existing.expires > now ? existing : { count: 0, expires: now + milliseconds };
  entry.count++;
  attempts.set(key, entry);
  return entry.count <= allowed;
}

async function api(req, res, next) {
  const path = new URL(req.url, 'http://preview.local').pathname;
  if (!path.startsWith('/push-api/')) return next();
  if (path === '/push-api/info' && req.method === 'GET') {
    return respond(res, 200, { mode: 'lan', activeRooms: rooms.size, maxRooms: 2, lanOrigin });
  }
  if (req.method !== 'POST' || !sameOrigin(req) || !req.headers['content-type']?.startsWith('application/json')) {
    return respond(res, 403, { error: 'request' });
  }
  let body;
  try { body = await readJson(req); } catch { return respond(res, 400, { error: 'request' }); }

  if (path === '/push-api/create' || path === '/push-api/claim') {
    if (!limit(req, path, 15, 60000)) return respond(res, 429, { error: 'rate' });
    const candidate = Buffer.from(String(body.pin ?? ''));
    if (candidate.length !== pin.length || !timingSafeEqual(candidate, Buffer.from(pin))) {
      return respond(res, 403, { error: 'pin' });
    }
    if (path === '/push-api/claim') {
      const room = rooms.get(body.code);
      const key = room?.transfer(body.proof, Date.now());
      if (!key) return respond(res, 403, { error: 'join' });
      for (const ws of sockets.clients) {
        if (ws.room === room && ws.identity.role === 'teacher') {
          ws.identity = room.identify(room.viewer);
          ws.key = room.viewer;
          ws.remote = false;
          if (ws.readyState === 1) publish(ws, true);
        }
      }
      return respond(res, 200, { code: room.code, key, viewer: room.viewer, course: room.course, lanOrigin });
    }
    if (rooms.size >= 2) return respond(res, 429, { error: 'full' });
    const room = PushRoom.create(body);
    if (!room) return respond(res, 400, { error: 'deck' });
    room.course = { book: Number(body.course?.book) || 1, unit: String(body.course?.unit ?? 'all').slice(0, 28) };
    rooms.set(room.code, room);
    return respond(res, 201, { code: room.code, key: room.teacher, viewer: room.viewer, lanOrigin });
  }

  if (path === '/push-api/join') {
    if (!limit(req, path, 50, 60000)) return respond(res, 429, { error: 'rate' });
    const room = rooms.get(body.code);
    const key = room?.join(body.invite, body.name);
    return key ? respond(res, 201, { code: room.code, key }) : respond(res, 403, { error: 'join' });
  }

  return respond(res, 404, { error: 'request' });
}

function publish(ws, force = false) {
  const room = ws.room;
  const needDeck = ws.revision !== room.revision || force;
  const snapshot = room.view(ws.identity, { includeDeck: needDeck });
  if (!snapshot) return;
  if (snapshot.control) {
    if (ws.remote) delete snapshot.arenas;
    if (needDeck) {
      snapshot.deck = room.deck;
      snapshot.history = room.history;
      ws.revision = room.revision;
    }
  }
  const data = JSON.stringify(snapshot);
  if (!force && data === ws.lastSent) return;
  ws.send(data);
  ws.lastSent = data;
}

function connect(req, socket, head) {
  const url = new URL(req.url, 'http://preview.local');
  if (url.pathname !== '/push-api/socket') return;
  const room = rooms.get(url.searchParams.get('room'));
  const key = url.searchParams.get('key');
  const identity = sameOrigin(req) && room && room.expires > Date.now() && room.identify(key);
  if (!identity) {
    sockets.handleUpgrade(req, socket, head, (ws) => ws.close(4004, 'room or session expired'));
    return;
  }
  sockets.handleUpgrade(req, socket, head, (ws) => {
    ws.room = room;
    ws.remote = url.searchParams.get('remote') === '1';
    ws.key = key;
    ws.identity = identity;
    ws.until = 0;
    ws.messages = 0;
    ws.alive = true;
    ws.revision = -1;
    ws.on('pong', () => { ws.alive = true; });
    if (identity.player || identity.role === 'teacher') {
      for (const previous of sockets.clients) {
        if (previous !== ws && previous.key === key && previous.room === room) {
          previous.replaced = true;
          previous.close(4001, 'controller replaced');
        }
      }
      if (identity.player) room.markOnline(identity.player, true);
    }
    ws.on('close', () => { if (identity.player && !ws.replaced) room.markOnline(identity.player, false); });
    ws.on('error', () => ws.terminate());
    ws.on('message', (data) => {
      const now = Date.now();
      if (now >= ws.until) { ws.until = now + 1000; ws.messages = 0; }
      if (
        ++ws.messages > 65 ||
        ws.replaced ||
        now >= room.expires ||
        ws.identity.role === 'viewer' ||
        (ws.identity.player && data.length > 2048)
      ) return;
      let message;
      try { message = JSON.parse(data.toString()); } catch { return; }
      if (!message || typeof message !== 'object') return;
      const player = ws.identity.player;
      if (player) {
        const isWaitingSubmit = message.type === 'wait_submit' && room.waitingAssistEnabled &&
          !room.paused && room.phase === 'play' && !room.isActivePlayer(player);
        const isActivePush = room.isActivePlayer(player) && !room.paused && room.phase === 'play';
        if (!isWaitingSubmit && !isActivePush) return;
      }
      room.input(ws.identity, message, now);
    });
    publish(ws, true);
  });
}

const server = await preview({
  configFile: false,
  mode: 'push-preview',
  build: { outDir },
  preview: { host: '0.0.0.0', port, strictPort: true },
  plugins: [{
    name: 'wutai-push-lan',
    configurePreviewServer(app) {
      app.middlewares.use((req, res, next) => api(req, res, next).catch(() => respond(res, 500, { error: 'request' })));
      app.httpServer.on('upgrade', connect);
    },
  }],
});

let frame = 0;
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (now >= room.expires) rooms.delete(room.code);
    else room.tick(now);
  }
  frame++;
  for (const ws of sockets.clients) {
    if (ws.readyState === 1 && now >= ws.room.expires) {
      ws.close(4004, 'room expired');
      continue;
    }
    if (ws.readyState !== 1 || ws.bufferedAmount > 100000 || (ws.identity.player && frame % 2)) continue;
    const isWaitingPlayer = ws.identity.player && !ws.room.isActivePlayer(ws.identity.player);
    if ((ws.remote || isWaitingPlayer) && frame % 6) continue;
    publish(ws);
  }
}, 60);

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) if (now > entry.expires) attempts.delete(key);
  for (const ws of sockets.clients) {
    if (!ws.alive || now > ws.room.expires) ws.terminate();
    else { ws.alive = false; ws.ping(); }
  }
}, 10000);

server.printUrls();
console.log(`Push teacher: ${lanOrigin || `http://127.0.0.1:${port}`}/?view=push`);
console.log(`Push preview teacher PIN: ${pin}`);
