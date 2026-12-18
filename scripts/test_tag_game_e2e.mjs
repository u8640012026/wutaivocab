import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';

const PORT = 8791;
const WORKER_DIR = path.join(process.cwd(), 'workers', 'wutai-town-do');
const PASSCODE = 'testpass123';
const PASSCODE_HASH = crypto.createHash('sha256').update(PASSCODE).digest('hex');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHealth(url, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const resp = await fetch(`${url}/health`);
      if (resp.ok) return true;
    } catch {}
    await sleep(300);
  }
  throw new Error('wrangler dev health check timed out');
}

function connectWs(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const messages = [];
    const waiters = [];

    ws.addEventListener('message', (evt) => {
      let data;
      try {
        data = JSON.parse(evt.data);
      } catch {
        return;
      }
      messages.push(data);
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        const w = waiters[i];
        if (w.pred(data)) {
          clearTimeout(w.timer);
          waiters.splice(i, 1);
          w.resolve(data);
        }
      }
    });

    ws.addEventListener('open', () => {
      resolve({
        ws,
        messages,
        waitFor(pred, timeoutMs = 7000, label = 'message') {
          const hit = messages.find(pred);
          if (hit) return Promise.resolve(hit);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              const idx = waiters.findIndex((x) => x.resolve === res);
              if (idx >= 0) waiters.splice(idx, 1);
              rej(new Error(`Timed out waiting for ${label}`));
            }, timeoutMs);
            waiters.push({ pred, resolve: res, timer });
          });
        },
        waitForNew(pred, timeoutMs = 7000, label = 'new message') {
          const startLen = messages.length;
          return new Promise((res, rej) => {
            const check = () => {
              const found = messages.slice(startLen).find(pred);
              if (found) return found;
              return null;
            };
            const existing = check();
            if (existing) return res(existing);
            const timer = setTimeout(() => {
              const idx = waiters.findIndex((x) => x.resolve === res);
              if (idx >= 0) waiters.splice(idx, 1);
              rej(new Error(`Timed out waiting for ${label}`));
            }, timeoutMs);
            waiters.push({
              pred: (m) => messages.indexOf(m) >= startLen && pred(m),
              resolve: res,
              timer
            });
          });
        },
        send(obj) {
          ws.send(JSON.stringify(obj));
        },
        close() {
          try {
            ws.close();
          } catch {}
        }
      });
    });

    ws.addEventListener('error', (err) => reject(err));
  });
}

const localWranglerState = path.join(WORKER_DIR, '.wrangler', 'state');
if (fs.existsSync(localWranglerState)) {
  fs.rmSync(localWranglerState, { recursive: true, force: true });
}

const wranglerBin = path.join(
  WORKER_DIR,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler'
);
const child = spawn(
  fs.existsSync(wranglerBin) ? wranglerBin : (process.platform === 'win32' ? 'npx.cmd' : 'npx'),
  [
    ...(fs.existsSync(wranglerBin) ? [] : ['--no-install', 'wrangler']),
    'dev',
    '--port', String(PORT),
    '--var', 'DEV_ALLOW_DEFAULT_AUTH:true',
    '--var', `DEV_PASSCODE_HASH:${PASSCODE_HASH}`,
    '--local'
  ],
  {
    cwd: WORKER_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32'
  }
);

let logs = '';
child.stdout.on('data', (d) => { logs += d.toString(); });
child.stderr.on('data', (d) => { logs += d.toString(); });

const clients = [];
let hasError = false;

try {
  const httpBase = `http://127.0.0.1:${PORT}`;
  const wsBase = `ws://127.0.0.1:${PORT}/ws/town`;
  await waitForHealth(httpBase);

  // Obtain verified teacher token
  const authResp = await fetch(`${httpBase}/api/teacher-auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcodeHash: PASSCODE_HASH })
  });
  const authData = await authResp.json();
  assert.equal(authData.ok, true, 'Teacher auth must succeed in local E2E');
  const teacherToken = authData.token;

  // Connect 4 students + 1 normal observer + 1 teacher
  const s1 = await connectWs(`${wsBase}?studentId=030101&name=${encodeURIComponent('3年1班1號 小豹')}&nickname=${encodeURIComponent('小豹')}`);
  const s2 = await connectWs(`${wsBase}?studentId=030102&name=${encodeURIComponent('3年1班2號 小熊')}&nickname=${encodeURIComponent('小熊')}`);
  const s3 = await connectWs(`${wsBase}?studentId=030103&name=${encodeURIComponent('3年1班3號 小鹿')}&nickname=${encodeURIComponent('小鹿')}`);
  const s4 = await connectWs(`${wsBase}?studentId=030104&name=${encodeURIComponent('3年1班4號 飛鼠')}&nickname=${encodeURIComponent('飛鼠')}`);
  const obs = await connectWs(`${wsBase}?studentId=030109&name=${encodeURIComponent('3年1班9號 觀察者')}&nickname=${encodeURIComponent('觀察者')}`);
  const teacher = await connectWs(`${wsBase}?studentId=980002&name=${encodeURIComponent('[教師] Mark')}&teacherToken=${encodeURIComponent(teacherToken)}`);
  clients.push(s1, s2, s3, s4, obs, teacher);

  const snapshots = await Promise.all(clients.map((c) => c.waitFor((m) => m.type === 'room_snapshot')));
  const [snap1, snap2, snap3, snap4] = snapshots;
  const s1Id = snap1.self.id;
  const s2Id = snap2.self.id;
  const s3Id = snap3.self.id;
  const s4Id = snap4.self.id;
  assert.equal(snap1.self.tagSeatId, '030101');
  assert.equal(snap2.self.tagSeatId, '030102');
  assert.equal(snap3.self.tagSeatId, '030103');
  assert.equal(snap4.self.tagSeatId, '030104');

  // Spread players out to distinct positions so they do not overlap at default spawn [0, 14]
  s2.send({ type: 'move', x: -20, z: 0, yaw: 0 });
  s3.send({ type: 'move', x: 20, z: 0, yaw: 0 });
  s4.send({ type: 'move', x: 0, z: -20, yaw: 0 });
  await sleep(100);

  // 1. Join 3 players into Tag -> triggers 3s countdown -> playing
  s1.send({ type: 'tag_join', hasSpeedBoost: false });
  await s1.waitFor((m) => m.type === 'tag_joined');
  s2.send({ type: 'tag_join', hasSpeedBoost: false });
  await s2.waitFor((m) => m.type === 'tag_joined');
  s3.send({ type: 'tag_join', hasSpeedBoost: true });
  const joined3 = await s3.waitFor((m) => m.type === 'tag_joined');
  assert.equal(joined3.tagState.phase, 'countdown', '3rd Tag player must trigger 3s countdown');

  // Verify normal observer does NOT receive Tag player move packets (bidirectional isolation)
  const obsStartIdx = obs.messages.length;
  const moveWait = s2.waitForNew((m) => m.type === 'player_moved' && m.id === s1Id, 5000, 's1 move seen by s2');
  s1.send({ type: 'move', x: 5, z: 5, yaw: 0 });
  await moveWait;
  await sleep(150);
  const leakedToNormal = obs.messages.slice(obsStartIdx).some((m) => m.type === 'player_moved' && m.id === s1Id);
  assert.equal(leakedToNormal, false, 'Tag move packets must NOT leak to normal town players');

  // Wait for 3s countdown (alarm or tag_ping) -> playing with 1 ghost
  const playingWait = s1.waitForNew((m) => m.type === 'tag_state' && m.tagState?.phase === 'playing', 6000, 'round1 playing state');
  await sleep(3150);
  s1.send({ type: 'tag_ping' });
  const playingStateMsg = await playingWait;
  const firstGhostId = playingStateMsg.tagState.ghostId;
  assert.ok([s1Id, s2Id, s3Id].includes(firstGhostId), 'Chosen ghost must be one of the 3 Tag players');

  // 2. Test 3-player ghost quit does NOT increment quit count
  const byId = { [s1Id]: s1, [s2Id]: s2, [s3Id]: s3, [s4Id]: s4 };
  const seatById = { [s1Id]: '030101', [s2Id]: '030102', [s3Id]: '030103', [s4Id]: '030104' };
  const leftWait = byId[firstGhostId].waitForNew((m) => m.type === 'tag_left', 5000, 'tag_left 3-player');
  byId[firstGhostId].send({ type: 'tag_leave' });
  const left3 = await leftWait;
  assert.equal(left3.myTagQuitCount, 0, 'Leaving as ghost when total <= 3 players must NOT count as quit');
  assert.equal(left3.tagState.phase, 'idle', 'Dropping below 3 players must reset Tag to idle');

  // 3. Rejoin + add 4th player -> countdown -> playing -> test disguise, catch, freeze, quiz unlock
  const rejoinWait = byId[firstGhostId].waitForNew((m) => m.type === 'tag_joined', 5000, 'rejoin tag_joined');
  byId[firstGhostId].send({ type: 'tag_join', hasSpeedBoost: false });
  await rejoinWait;
  const join4Wait = s4.waitForNew((m) => m.type === 'tag_joined', 5000, 's4 tag_joined');
  s4.send({ type: 'tag_join', hasSpeedBoost: false });
  await join4Wait;

  const round2Wait = s1.waitForNew((m) => m.type === 'tag_state' && m.tagState?.phase === 'playing', 6000, 'round2 playing state');
  await sleep(3200);
  s1.send({ type: 'tag_ping' });
  const round2Playing = await round2Wait;
  const ghost2Id = round2Playing.tagState.ghostId;
  const runner2Id = [s1Id, s2Id, s3Id, s4Id].find((id) => id !== ghost2Id);

  // Runner sets disguise -> moves -> disguise cleared automatically
  const disgWait = byId[ghost2Id].waitForNew(
    (m) => m.type === 'player_updated' && m.player?.id === runner2Id && m.player?.tagDisguise === 'tree',
    5000,
    'runner disguise sync'
  );
  byId[runner2Id].send({ type: 'tag_disguise', propType: 'tree' });
  const disgMsg = await disgWait;
  assert.equal(disgMsg.player.tagDisguise, 'tree', 'Runner disguise must sync to Tag group');

  // Wait for 3s join protection to expire on s4/rejoined player, then move ghost & runner together to catch!
  await sleep(3100);
  const clearedMoveWait = byId[ghost2Id].waitForNew((m) => m.type === 'player_moved' && m.id === runner2Id, 5000, 'runner cleared move');
  byId[runner2Id].send({ type: 'move', x: 10, z: 10, yaw: 0 });
  const clearedMove = await clearedMoveWait;
  assert.equal(clearedMove.tagDisguise, null, 'Moving must cancel disguise');

  const caughtWait = byId[runner2Id].waitForNew((m) => m.type === 'tag_caught', 5000, 'tag_caught');
  byId[ghost2Id].send({ type: 'move', x: 10.4, z: 10.2, yaw: 0 });
  const caughtMsg = await caughtWait;
  assert.equal(caughtMsg.newGhostId, runner2Id, 'Touching runner must transfer ghost role to runner');
  assert.equal(caughtMsg.tagState.ghostActiveSince, 0, 'New ghost must be frozen/quizzing until quiz completes');

  // New ghost finishes vocab quiz -> unlocks chase
  const unlockedWait = byId[ghost2Id].waitForNew((m) => m.type === 'tag_state' && m.tagState?.ghostActiveSince > 0, 5000, 'quiz unlock');
  byId[runner2Id].send({ type: 'tag_quiz_done' });
  const unlockedMsg = await unlockedWait;
  assert.ok(unlockedMsg.tagState.ghostActiveSince > 0, 'tag_quiz_done must unlock new ghost');

  // 4. Test 4-player ghost quits increment count, enforce 3-quit daily ban, sort board, & allow teacher reset
  byId[ghost2Id].send({ type: 'move', x: -12, z: -12, yaw: 0 });
  await sleep(100);
  let bannedPlayerId = '';
  const quitTracker = new Map();
  let lastGhostQuitId = runner2Id;
  for (let guard = 0; guard < 12; guard++) {
    const targetSeatId = seatById[lastGhostQuitId];
    const quitWait = teacher.waitForNew((m) => m.type === 'tag_quits_updated' && m.targetStudentId === targetSeatId, 5000, `quit update ${targetSeatId}`);
    byId[lastGhostQuitId].send({ type: 'tag_leave' });
    const quitUpdated = await quitWait;
    const expectedCount = (quitTracker.get(targetSeatId) || 0) + 1;
    quitTracker.set(targetSeatId, expectedCount);
    assert.equal(quitUpdated.quitCount, expectedCount, `Ghost quit count for ${targetSeatId} must increment to ${expectedCount}`);

    if (expectedCount >= 3) {
      bannedPlayerId = lastGhostQuitId;
      break;
    }

    const rWait = byId[lastGhostQuitId].waitForNew((m) => m.type === 'tag_joined', 5000, 'rejoin for next quit');
    const stWait = s1.waitForNew((m) => m.type === 'tag_state' && m.tagState?.phase === 'playing', 6000, 'next playing state');
    byId[lastGhostQuitId].send({ type: 'tag_join' });
    await rWait;
    await sleep(3200);
    s1.send({ type: 'tag_ping' });
    const stMsg = await stWait;
    lastGhostQuitId = stMsg.tagState.ghostId;
  }

  assert.ok(bannedPlayerId, 'One student must reach 3 ghost quits');
  const bannedSeatId = seatById[bannedPlayerId];
  const banWait = byId[bannedPlayerId].waitForNew((m) => m.type === 'action_rejected' && m.reason === 'tag_banned_today', 5000, 'tag_banned_today');
  byId[bannedPlayerId].send({ type: 'tag_join' });
  const banErr = await banWait;
  assert.equal(banErr.reason, 'tag_banned_today', 'Student with 3 ghost quits must be banned today');

  // Verify board sorting (quitCount DESC, studentId DESC) & Teacher reset
  const resetWait = teacher.waitForNew((m) => m.type === 'tag_quits_updated' && m.targetStudentId === bannedSeatId, 5000, 'teacher reset quit');
  teacher.send({ type: 'admin_reset_tag_quit', studentId: bannedSeatId });
  const resetBoardMsg = await resetWait;
  assert.equal(resetBoardMsg.quitCount, 0, 'Teacher reset must clear quit count to 0');
  const boardCopy = resetBoardMsg.tagQuitBoard;
  for (let i = 1; i < boardCopy.length; i++) {
    const prev = boardCopy[i - 1];
    const curr = boardCopy[i];
    const okOrder = prev.quitCount > curr.quitCount || (prev.quitCount === curr.quitCount && prev.studentId >= curr.studentId);
    assert.ok(okOrder, 'Quit board must sort by quitCount DESC, studentId DESC');
  }

  // Banned student can rejoin after teacher reset!
  const afterResetJoinWait = byId[bannedPlayerId].waitForNew((m) => m.type === 'tag_joined', 5000, 'rejoin after reset');
  byId[bannedPlayerId].send({ type: 'tag_join' });
  const rejoinedAfterReset = await afterResetJoinWait;
  assert.equal(rejoinedAfterReset.self.inTag, true, 'Student must be able to rejoin Tag after teacher reset');

  // 5. Verify +2 NPC random funny names & NPC Ghost prioritizes real player over fellow NPC
  const idleAfterLeaveWait = s1.waitForNew(
    (m) => (m.type === 'tag_state' || m.type === 'tag_left') && m.tagState?.phase === 'idle',
    5000,
    'idle after s2/s3/s4 leave'
  );
  s2.send({ type: 'tag_leave' });
  s3.send({ type: 'tag_leave' });
  s4.send({ type: 'tag_leave' });
  await idleAfterLeaveWait;
  await sleep(150);

  s1.send({ type: 'move', x: 20, z: 0, yaw: 0 });
  await sleep(100);

  const npcSpawnWait = s1.waitForNew(
    (m) => m.type === 'tag_state' && m.tagState?.npcs?.length === 2 && m.tagState?.phase === 'countdown',
    5000,
    'spawn +2 funny NPCs'
  );
  s1.send({ type: 'tag_toggle_npc', enabled: true });
  const npcSpawnMsg = await npcSpawnWait;
  const spawnedNpcs = npcSpawnMsg.tagState.npcs;
  assert.equal(spawnedNpcs.length, 2, 'Must spawn 2 Tag NPCs');
  assert.notEqual(spawnedNpcs[0].displayName, spawnedNpcs[1].displayName, 'The 2 spawned NPCs must have distinct random names');
  spawnedNpcs.forEach((n) => {
    assert.ok(n.displayName.startsWith('NPC'), `Expected funny NPC name starting with "NPC", got "${n.displayName}"`);
    assert.notEqual(n.displayName, '阿豹 NPC');
    assert.notEqual(n.displayName, '小鹿 NPC');
  });

  // Wait for 3s countdown + 3s spawn protection to end, then sync playing state
  const npcRoundPlayWait = s1.waitForNew((m) => m.type === 'tag_state' && m.tagState?.phase === 'playing', 6000, 'npc round playing');
  await sleep(3200);
  s1.send({ type: 'tag_ping' });
  const npcRoundPlay = await npcRoundPlayWait;

  let activeNpcGhostId = npcRoundPlay.tagState.ghostId;
  let ghostUnlockedAt = npcRoundPlay.tagState.ghostActiveSince;
  if (activeNpcGhostId === s1Id) {
    // Move s1 onto tag_npc_1 while keeping tag_npc_2 away so s1 tags tag_npc_1
    s1.send({
      type: 'tag_npc_sync',
      npcs: [
        { id: 'tag_npc_1', sceneId: 'wutai', x: 0, z: 5, yaw: 0 },
        { id: 'tag_npc_2', sceneId: 'wutai', x: -18, z: -18, yaw: 0 }
      ]
    });
    const npcBecomesGhostWait = s1.waitForNew(
      (m) => m.type === 'tag_caught' && m.newGhostId === 'tag_npc_1',
      5000,
      's1 transfers ghost to tag_npc_1'
    );
    s1.send({ type: 'move', x: 0.3, z: 5, yaw: 0 });
    await npcBecomesGhostWait;
    activeNpcGhostId = 'tag_npc_1';

    // Move s1 far away while tag_npc_1 finishes freeze + quiz (up to 9.5s)
    s1.send({ type: 'move', x: 25, z: 0, yaw: 0 });
    const unlockWait = s1.waitForNew(
      (m) => m.type === 'tag_state' && m.tagState?.phase === 'playing' && m.tagState?.ghostId === 'tag_npc_1' && m.tagState?.ghostActiveSince > 0,
      12000,
      'npc ghost quiz unlock'
    );
    const pinger = setInterval(() => {
      try { s1.send({ type: 'tag_ping' }); } catch {}
    }, 500);
    try {
      const unlockMsg = await unlockWait;
      ghostUnlockedAt = unlockMsg.tagState.ghostActiveSince;
    } finally {
      clearInterval(pinger);
    }
    // Wait for s1's 2s old-ghost protection to expire after quiz unlock
    await sleep(2200);
  } else {
    s1.send({ type: 'move', x: 25, z: 0, yaw: 0 });
    await sleep(100);
  }

  assert.ok(activeNpcGhostId.startsWith('tag_npc_') && ghostUnlockedAt > 0, 'Active ghost must be an unlocked NPC');
  const otherNpcId = activeNpcGhostId === 'tag_npc_1' ? 'tag_npc_2' : 'tag_npc_1';

  // Overlap the two NPCs (0.25m apart) while real player s1 is at (25, 0): must NOT trigger NPC-on-NPC catch!
  const beforeMutualCheckIdx = s1.messages.length;
  s1.send({
    type: 'tag_npc_sync',
    npcs: [
      { id: activeNpcGhostId, sceneId: 'wutai', x: 0, z: 5, yaw: 0 },
      { id: otherNpcId, sceneId: 'wutai', x: 0.25, z: 5, yaw: 0 }
    ]
  });
  await sleep(200);
  s1.send({ type: 'tag_ping' });
  await sleep(150);
  const mutualCatch = s1.messages.slice(beforeMutualCheckIdx).some((m) => m.type === 'tag_caught');
  assert.equal(mutualCatch, false, 'NPC Ghost must NOT tag fellow NPC when real player runner exists');

  // Now move NPC Ghost onto real player s1 at (25, 0): MUST catch real player s1!
  const npcCatchRealWait = s1.waitForNew(
    (m) => m.type === 'tag_caught' && m.oldGhostId === activeNpcGhostId && m.newGhostId === s1Id,
    5000,
    'NPC ghost catches real player s1'
  );
  s1.send({
    type: 'tag_npc_sync',
    npcs: [
      { id: activeNpcGhostId, sceneId: 'wutai', x: 24.7, z: 0, yaw: 0 },
      { id: otherNpcId, sceneId: 'wutai', x: 0.25, z: 5, yaw: 0 }
    ]
  });
  const npcCatchRealMsg = await npcCatchRealWait;
  assert.equal(npcCatchRealMsg.newGhostId, s1Id, 'NPC Ghost must catch real player when within catch radius');

  console.log('✓ Worker DO Tag Game 4-player + Funny NPC & Player-Priority E2E passed (bidirectional isolation, 3s countdown, disguise & move cancel, catch + 3s freeze + quiz unlock, 3-player vs 4-player ghost quit ban, teacher reset, random NPC names & anti-NPC-mutual-tag)!');
} catch (err) {
  hasError = true;
  console.error('Worker logs:\n', logs);
  console.error(err);
} finally {
  clients.forEach((c) => c.close());
  try {
    child.kill('SIGTERM');
  } catch {}
  if (process.platform === 'win32' && child.pid) {
    try {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } catch {}
  }
  await sleep(250);
  process.exit(hasError ? 1 : 0);
}
