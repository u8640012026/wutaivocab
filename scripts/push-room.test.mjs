import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ANSWER_H,
  ANSWER_LEFT,
  ANSWER_RIGHT,
  ANSWER_W,
  ANSWER_Y,
  ARC_DURATION_MS,
  ARENA_H,
  ELEPHANT_HALF_H,
  PLAYER_R,
  RHINO_HALF_H,
  SAFE_MARGIN_X,
  SAFE_MARGIN_Y,
  SNAP_COOLDOWN_MS,
  STAGE_W,
  SUBMIT_CHARGE_MS,
  SUBMIT_ZONE,
  WIND_GRACE_MS,
  WIND_IDLE_MS,
  computeSlotLayout,
  estimateBlockSize,
  getArenaLayout,
  getSpawnPoints,
  getStampedeLaneY,
  isDirectionalLetter,
  normalizeToken,
  tokenWeightSpeed,
} from '../src/features/teaching/push/pushRules.js';
import {
  createArenaState,
  ejectBlockForPlayer,
  judgeArena,
  stepArena,
} from './push-physics.mjs';
import { PushRoom } from './push-room.mjs';

function makeSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function blocksOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5
  );
}

test('computeSlotLayout keeps 8-word sentence and extreme sentences single-row inside ANSWER_W', () => {
  const tokens = ['What', 'do', 'you', 'do', 'in', 'your', 'free', 'time?'];
  const slots = computeSlotLayout(tokens);
  assert.equal(slots.length, 8);
  assert.ok(slots.every((s) => s.cy === ANSWER_Y && s.h === ANSWER_H));
  const totalSpan = slots[slots.length - 1].x + slots[slots.length - 1].w - slots[0].x;
  assert.ok(totalSpan <= ANSWER_W + 0.1, `Expected span <= ${ANSWER_W}, got ${totalSpan}`);
  assert.ok(slots[0].x >= ANSWER_LEFT - 0.1);
  assert.ok(slots[slots.length - 1].x + slots[slots.length - 1].w <= ANSWER_RIGHT + 0.1);
  // Longer token gets wider slot than short token
  assert.ok(slots[7].w > slots[1].w);
  assert.ok(slots.every((s) => s.w >= 54));

  // Extreme 13-word sentence still compresses cleanly into single row inside ANSWER_W
  const longTokens = ['Do', 'you', 'want', 'to', 'go', 'to', 'the', 'supermarket', 'with', 'your', 'best', 'friend', 'today?'];
  const longSlots = computeSlotLayout(longTokens);
  assert.equal(longSlots.length, 13);
  assert.ok(longSlots.every((s) => s.cy === ANSWER_Y));
  assert.ok(longSlots[0].x >= ANSWER_LEFT - 0.1);
  assert.ok(longSlots[longSlots.length - 1].x + longSlots[longSlots.length - 1].w <= ANSWER_RIGHT + 0.1);

  // Basic helpers check
  assert.equal(estimateBlockSize('a').w, 48);
  assert.equal(estimateBlockSize('supermarket').w, 132);
  assert.equal(getSpawnPoints(3).length, 3);
  assert.deepEqual(getSpawnPoints(3).map((p) => p.x), [560, 640, 720]);
  assert.equal(isDirectionalLetter('b'), true);
  assert.equal(isDirectionalLetter('a'), false);
  assert.equal(normalizeToken('  Hello   World '), 'hello world');
});

test('tokenWeightSpeed slows down monotonically as token length increases', () => {
  const s1 = tokenWeightSpeed('a', 'arctic', true);
  const s2 = tokenWeightSpeed('do', 'arctic', true);
  const s4 = tokenWeightSpeed('free', 'arctic', true);
  const s11 = tokenWeightSpeed('supermarket', 'arctic', true);
  assert.ok(s1 > s2 && s2 > s4 && s4 > s11);

  const sav1 = tokenWeightSpeed('a', 'savanna', true);
  const sav11 = tokenWeightSpeed('supermarket', 'savanna', true);
  assert.ok(sav1 > sav11);
  assert.ok(s1 > sav1, 'Arctic ice blocks push faster than Savanna stones');
});

test('side-by-side (併推) and chain (串推) pushing accelerate faster than solo, opposing pushes cancel', () => {
  const question = { zh: '超市', en: 'supermarket', tokens: ['supermarket'] };

  // Solo push
  const soloArena = createArenaState(question, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(1) });
  const soloBlock = soloArena.blocks[0];
  soloBlock.x = 500;
  soloBlock.y = 92;
  soloArena.players[0].x = soloBlock.x - soloBlock.w / 2 - PLAYER_R;
  soloArena.players[0].y = soloBlock.y;
  soloArena.players[0].axisX = 1;
  soloArena.players[0].axisY = 0;
  stepArena(soloArena, 300, 300);
  const soloDelta = soloBlock.x - 500;
  assert.ok(soloDelta > 10, `Solo push should move block, got ${soloDelta}`);

  // Side-by-side (併推) 2 players pushing UP against bottom edge of wide block
  const sideArena = createArenaState(question, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
    { id: 'p2', name: 'P2', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(1) });
  const sideBlock = sideArena.blocks[0];
  sideBlock.x = 600;
  sideBlock.y = 260;
  sideArena.players[0].x = sideBlock.x - 35;
  sideArena.players[0].y = sideBlock.y + sideBlock.h / 2 + PLAYER_R;
  sideArena.players[0].axisX = 0;
  sideArena.players[0].axisY = -1;
  sideArena.players[1].x = sideBlock.x + 35;
  sideArena.players[1].y = sideBlock.y + sideBlock.h / 2 + PLAYER_R;
  sideArena.players[1].axisX = 0;
  sideArena.players[1].axisY = -1;
  // Also measure solo UP push
  const soloUpArena = createArenaState(question, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(1) });
  const soloUpBlock = soloUpArena.blocks[0];
  soloUpBlock.x = 600;
  soloUpBlock.y = 260;
  soloUpArena.players[0].x = soloUpBlock.x;
  soloUpArena.players[0].y = soloUpBlock.y + soloUpBlock.h / 2 + PLAYER_R;
  soloUpArena.players[0].axisX = 0;
  soloUpArena.players[0].axisY = -1;

  stepArena(soloUpArena, 200, 200);
  stepArena(sideArena, 200, 200);
  const soloUpDist = 260 - soloUpBlock.y;
  const sideUpDist = 260 - sideBlock.y;
  assert.ok(sideUpDist > soloUpDist * 1.4, `Side-by-side (${sideUpDist}) should be much faster than solo (${soloUpDist})`);
  assert.equal(sideBlock.pushedBy, 2);

  // Chain push (串推): P2 stands directly behind P1 pushing right
  const chainArena = createArenaState(question, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
    { id: 'p2', name: 'P2', team: 'red', online: true },
    { id: 'p3', name: 'P3', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(1) });
  const chainBlock = chainArena.blocks[0];
  chainBlock.x = 500;
  chainBlock.y = 92;
  chainArena.players[0].x = chainBlock.x - chainBlock.w / 2 - PLAYER_R;
  chainArena.players[0].y = chainBlock.y;
  chainArena.players[0].axisX = 1;
  chainArena.players[1].x = chainArena.players[0].x - PLAYER_R * 2 - 2;
  chainArena.players[1].y = chainBlock.y;
  chainArena.players[1].axisX = 1;
  chainArena.players[2].x = chainArena.players[1].x - PLAYER_R * 2 - 2;
  chainArena.players[2].y = chainBlock.y;
  chainArena.players[2].axisX = 1;

  stepArena(chainArena, 300, 300);
  const chainDelta = chainBlock.x - 500;
  assert.ok(chainDelta > soloDelta * 1.9, `3-player chain (${chainDelta}) should be much faster than solo (${soloDelta})`);
  assert.equal(chainBlock.pushedBy, 3);

  // Opposing pushes cancel
  const oppArena = createArenaState(question, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
    { id: 'p2', name: 'P2', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(1) });
  const oppBlock = oppArena.blocks[0];
  oppBlock.x = 600;
  oppBlock.y = 92;
  oppArena.players[0].x = oppBlock.x - oppBlock.w / 2 - PLAYER_R;
  oppArena.players[0].y = oppBlock.y;
  oppArena.players[0].axisX = 1;
  oppArena.players[1].x = oppBlock.x + oppBlock.w / 2 + PLAYER_R;
  oppArena.players[1].y = oppBlock.y;
  oppArena.players[1].axisX = -1;
  stepArena(oppArena, 200, 200);
  assert.ok(Math.abs(oppBlock.x - 600) < 2, `Opposing pushes should cancel, got x=${oppBlock.x}`);
});

test('Arctic glide on release + continuous right-to-left wind stops cleanly at SAFE_MARGIN_X without overlap', () => {
  const question = { zh: '你好嗎', en: 'How are you?', tokens: ['How', 'are', 'you?'] };
  const arena = createArenaState(question, 'arctic', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(7) });

  const [b0, b1, b2] = arena.blocks;
  b0.x = 520; b0.y = 196;
  b1.x = 760; b1.y = 196;
  b2.x = 960; b2.y = 196;

  // Push b0 right, then release and verify glide
  arena.players[0].x = b0.x - b0.w / 2 - PLAYER_R;
  arena.players[0].y = b0.y;
  arena.players[0].axisX = 1;
  let now = 0;
  for (let i = 0; i < 10; i++) { now += 20; stepArena(arena, 20, now); }
  const releaseX = b0.x;
  assert.ok(releaseX > 520);
  // Release joystick
  arena.players[0].axisX = 0;
  arena.players[0].x = 200; // move out of the way
  for (let i = 0; i < 60; i++) { now += 20; stepArena(arena, 20, now); }
  const glideDist = b0.x - releaseX;
  assert.ok(glideDist > 45 && glideDist < 150, `Expected ~90px arctic glide, got ${glideDist}`);

  // Advance past WIND_GRACE_MS + WIND_IDLE_MS so continuous wind pushes all 3 blocks leftward
  const preWindX = b2.x;
  for (let i = 0; i < 350; i++) { now += 20; stepArena(arena, 20, now); }
  assert.ok(b2.x < preWindX - 100, 'Wind should drift blocks leftward');
  assert.ok(arena.blocks.some((b) => b.windActive), 'Wind should be active on idle unsnapped blocks');

  // Verify ALL blocks clamp cleanly inside SAFE_MARGIN_X and open field Y bounds, and NEVER overlap each other
  const redLayout = getArenaLayout('red');
  for (const b of arena.blocks) {
    assert.ok(b.x >= SAFE_MARGIN_X + b.w / 2 - 0.1, `Block ${b.id} crossed left safe margin: x=${b.x}`);
    assert.ok(b.x <= STAGE_W - SAFE_MARGIN_X - b.w / 2 + 0.1);
    assert.ok(b.y >= redLayout.fieldMinY + b.h / 2 - 0.1);
    assert.ok(b.y <= redLayout.fieldMaxY - b.h / 2 + 0.1);
  }
  for (let i = 0; i < arena.blocks.length; i++) {
    for (let j = i + 1; j < arena.blocks.length; j++) {
      assert.equal(blocksOverlap(arena.blocks[i], arena.blocks[j]), false, 'Wind-stacked blocks must never overlap');
    }
  }
});

test('Savanna symmetrical stampede: rhino bounces & prevents snap, elephant clear of answer/submit zones, immunity works', () => {
  // Check A2 open-field geometric lane safety for both Rhino & Elephant on Red and Blue
  for (const team of ['red', 'blue']) {
    const layout = getArenaLayout(team);
    assert.ok(layout.fieldMaxY - layout.fieldMinY >= 250, `${team} open field must be >= 250px`);
    for (const lane of ['top', 'mid', 'bottom']) {
      const rY = getStampedeLaneY('rhino', lane, team);
      const eY = getStampedeLaneY('elephant', lane, team);
      assert.ok(rY - RHINO_HALF_H >= layout.fieldMinY && rY + RHINO_HALF_H <= layout.fieldMaxY);
      assert.ok(eY - ELEPHANT_HALF_H >= layout.fieldMinY && eY + ELEPHANT_HALF_H <= layout.fieldMaxY);
    }
  }

  // Symmetrical stampede in PushRoom reaches BOTH arenas identically
  const deck = [{ zh: '我喜歡貓', en: 'I like cats', tokens: ['I', 'like', 'cats'] }];
  const room = PushRoom.create({ deck, biomeMode: 'savanna', effectsEnabled: true, rng: makeSeededRng(3) });
  const teacher = room.identify(room.teacher);
  const r1 = room.identify(room.join(room.invites.red, 'R1'));
  const b1 = room.identify(room.join(room.invites.blue, 'B1'));
  room.markOnline(r1.player, true);
  room.markOnline(b1.player, true);
  let now = room.last;
  room.input(teacher, { type: 'start', serial: room.serial }, now);
  // Advance past 8s first stampede warning
  now += 8200;
  room.tick(now);
  assert.ok(room.arenas.red.stampede && room.arenas.blue.stampede, 'Both arenas should receive stampede warning');
  // Red (top-strip) and Blue (bottom-strip) share identical stampede id/animal/side/lane/phase/progress with mirrored Y
  assert.equal(room.arenas.red.stampede.id, room.arenas.blue.stampede.id);
  assert.equal(room.arenas.red.stampede.animal, room.arenas.blue.stampede.animal);
  assert.equal(room.arenas.red.stampede.side, room.arenas.blue.stampede.side);
  assert.equal(room.arenas.red.stampede.lane, room.arenas.blue.stampede.lane);
  assert.equal(room.arenas.red.stampede.yRatio, room.arenas.blue.stampede.yRatio);
  assert.equal(room.arenas.red.stampede.phase, 'warning');
  assert.equal(room.arenas.blue.stampede.phase, 'warning');
  assert.equal(room.arenas.red.stampede.y, getStampedeLaneY(room.arenas.red.stampede.animal, room.arenas.red.stampede.yRatio, 'red'));
  assert.equal(room.arenas.blue.stampede.y, getStampedeLaneY(room.arenas.blue.stampede.animal, room.arenas.blue.stampede.yRatio, 'blue'));

  // Direct physics test: rhino launches block & bounces off boundary; launched block does NOT snap;
  // player in SUBMIT_ZONE and snapped block are immune!
  const q = { zh: '我喜歡貓', en: 'I like cats', tokens: ['I', 'like', 'cats'] };
  const arena = createArenaState(q, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
    { id: 'p2', name: 'P2', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(5) });

  const laneY = getStampedeLaneY('rhino', 'top');
  const [b0, b1Block] = arena.blocks;
  // Place b0 directly in top rhino lane near right edge so it launches & bounces
  b0.x = 1100;
  b0.y = laneY;
  // Snap b1Block in slot 0
  b1Block.x = arena.slots[0].cx;
  b1Block.y = arena.slots[0].cy;
  b1Block.snappedSlot = 0;
  arena.slots[0].blockId = b1Block.id;
  // Place p1 in rhino lane, p2 inside SUBMIT_ZONE
  arena.players[0].x = 400;
  arena.players[0].y = laneY;
  arena.players[1].x = SUBMIT_ZONE.x + SUBMIT_ZONE.w / 2;
  arena.players[1].y = SUBMIT_ZONE.y + SUBMIT_ZONE.h / 2;

  const stampedeEvent = {
    id: 99,
    animal: 'rhino',
    side: 'left',
    lane: 'top',
    warningStart: 0,
    chargeStart: 1500,
    durationMs: 4200,
  };

  let t = 0;
  let sawBounce = false;
  let prevVx = 0;
  for (let i = 0; i < 180; i++) {
    t += 20;
    stepArena(arena, 20, t, { stampedeEvent });
    if (prevVx > 100 && b0.vx < -50) sawBounce = true;
    prevVx = b0.vx;
  }

  assert.ok(arena.players[0].stunUntil > 1500, 'Player in rhino lane should be stunned');
  assert.equal(arena.players[1].stunUntil, 0, 'Player inside SUBMIT_ZONE must be immune');
  assert.equal(b1Block.snappedSlot, 0, 'Snapped block must stay immune');
  assert.ok(b0.launchedUntil > 1500, 'Block hit by rhino must be launched');
  assert.equal(sawBounce, true, 'Rhino-launched block should bounce off safe boundary');

  // Verify a stampede-launched block crossing an empty answer slot DOES immediately snap
  // (and players can pop it back out with ejectBlockForPlayer if it landed in the wrong spot!)
  b0.x = arena.slots[1].cx;
  b0.y = arena.slots[1].cy;
  b0.launchedUntil = t + 500;
  b0.snapCooldownUntil = 0;
  b0.arc = null;
  stepArena(arena, 20, t + 20);
  assert.equal(b0.snappedSlot, 1, 'Stampede-launched block entering empty slot must immediately snap');
  assert.equal(arena.slots[1].blockId, b0.id);
  assert.equal(b0.launchedUntil, 0);

  arena.players[0].x = arena.slots[1].cx;
  arena.players[0].y = arena.slots[1].cy + 40;
  const poppedBack = ejectBlockForPlayer(arena, arena.players[0], t + 40);
  assert.equal(poppedBack?.id, b0.id, 'Player must be able to pop out a stampede-snapped block');
  assert.equal(b0.snappedSlot, null);
});

test('ejectBlockForPlayer launches parabolic arc over players + Arctic ice landing glide + 0.6s cooldown', () => {
  const q = { zh: '貓', en: 'cat', tokens: ['c', 'a', 't'] };
  const arena = createArenaState(q, 'arctic', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
  ], { team: 'red', effectsEnabled: true, rng: makeSeededRng(2) });

  const b = arena.blocks[0];
  const slot = arena.slots[0];
  b.x = slot.cx;
  b.y = slot.cy;
  b.snappedSlot = 0;
  slot.blockId = b.id;

  arena.players[0].x = slot.cx;
  arena.players[0].y = slot.cy + 44;

  const now = 2000;
  const ejected = ejectBlockForPlayer(arena, arena.players[0], now);
  assert.equal(ejected.id, b.id);
  assert.equal(b.snappedSlot, null);
  assert.equal(slot.blockId, null);
  assert.ok(b.arc && b.arc.endAt === now + ARC_DURATION_MS, 'Ejected block should launch on parabolic arc');
  assert.ok(b.snapCooldownUntil >= now + SNAP_COOLDOWN_MS);

  // Mid-flight: airborne block moves toward landing spot cleanly without snapping
  stepArena(arena, Math.floor(ARC_DURATION_MS / 2), now + Math.floor(ARC_DURATION_MS / 2));
  assert.ok(b.arc !== null, 'Block should still be airborne mid-arc');
  assert.equal(b.snappedSlot, null);

  // Landing moment: arc clears and Arctic ice block receives landing glide velocity!
  const landAt = now + ARC_DURATION_MS;
  stepArena(arena, ARC_DURATION_MS - Math.floor(ARC_DURATION_MS / 2), landAt);
  assert.equal(b.arc, null, 'Arc should clear upon landing');
  const landY = b.y;
  assert.ok(Math.hypot(b.vx, b.vy) > 60, 'Arctic block should keep gliding on ice after landing');

  // Continue stepping: ice block glides further downward into the open field!
  stepArena(arena, 400, landAt + 400);
  assert.ok(b.y > landY + 20, `Expected Arctic block to glide further after landing (landY=${landY}, afterY=${b.y})`);

  // Cooldown guard: even if placed back on slot during cooldown, must NOT snap
  b.x = slot.cx;
  b.y = slot.cy;
  b.vx = 0;
  b.vy = 0;
  stepArena(arena, 20, now + 350);
  assert.equal(b.snappedSlot, null, 'Should not snap during cooldown');
  // Place directly back into slot after cooldown expires -> snaps cleanly
  b.x = slot.cx;
  b.y = slot.cy;
  b.vx = 0;
  b.vy = 0;
  stepArena(arena, 20, b.snapCooldownUntil + 40);
  assert.equal(b.snappedSlot, 0, 'Should snap again after cooldown expires');
});

test('0.4s all-in submit charge: wrong locks correct slots green and pops wrong blocks; right solves', () => {
  const q = {
    zh: '我喜歡狗',
    en: 'I like dogs',
    tokens: ['I', 'like', 'dogs'],
    acceptedVariants: [['I', 'like', 'dogs']],
  };
  const arena = createArenaState(q, 'savanna', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
    { id: 'p2', name: 'P2', team: 'red', online: true },
  ], { effectsEnabled: true, rng: makeSeededRng(11) });

  const bI = arena.blocks.find((b) => b.text === 'I');
  const bLike = arena.blocks.find((b) => b.text === 'like');
  const bDogs = arena.blocks.find((b) => b.text === 'dogs');

  // Place I (correct), dogs (wrong), like (wrong)
  const assign = (slotIdx, blk) => {
    const s = arena.slots[slotIdx];
    s.blockId = blk.id;
    blk.snappedSlot = slotIdx;
    blk.x = s.cx;
    blk.y = s.cy;
  };
  assign(0, bI);
  assign(1, bDogs);
  assign(2, bLike);

  // Move BOTH players onto exact same point inside SUBMIT_ZONE -> verify no separation blocks them
  arena.players[0].x = SUBMIT_ZONE.x + SUBMIT_ZONE.w / 2;
  arena.players[0].y = SUBMIT_ZONE.y + SUBMIT_ZONE.h / 2;
  arena.players[1].x = SUBMIT_ZONE.x + SUBMIT_ZONE.w / 2;
  arena.players[1].y = SUBMIT_ZONE.y + SUBMIT_ZONE.h / 2;

  let now = 0;
  // Step 300ms -> charging, not yet judged
  now += 300;
  stepArena(arena, 300, now, { question: q });
  assert.equal(arena.lastJudged, null);
  assert.equal(arena.submitChargeMs, 300);
  // Both players remain co-located inside SUBMIT_ZONE (collision disabled)
  assert.equal(arena.players[0].x, arena.players[1].x);

  // Step remaining 120ms -> hits 0.4s charge and judges wrong!
  now += 120;
  stepArena(arena, 120, now, { question: q });
  assert.equal(arena.solved, false);
  assert.equal(arena.lastJudged.ok, false);
  assert.equal(arena.lastJudged.wrongCount, 2);
  // Slot 0 ('I') locked green
  assert.equal(arena.slots[0].locked, true);
  assert.equal(bI.locked, true);
  assert.equal(bI.snappedSlot, 0);
  // Wrong blocks launched via parabolic arc -> after landing, verify outward, non-overlapping, safe bounds
  assert.equal(bDogs.snappedSlot, null);
  assert.equal(bLike.snappedSlot, null);
  assert.ok(bDogs.arc && bLike.arc, 'Wrong blocks should launch via parabolic arc');
  now += ARC_DURATION_MS + 40;
  stepArena(arena, ARC_DURATION_MS + 40, now, { question: q });
  assert.equal(bDogs.arc, null);
  assert.equal(bLike.arc, null);
  assert.ok(Math.abs(bDogs.y - ANSWER_Y) >= 70);
  assert.ok(Math.abs(bLike.y - ANSWER_Y) >= 70);
  assert.equal(blocksOverlap(bDogs, bLike), false);

  // Locked block cannot be ejected
  arena.players[0].x = bI.x;
  arena.players[0].y = bI.y + 40;
  assert.equal(ejectBlockForPlayer(arena, arena.players[0], now), null);

  // Now fix slots 1 & 2 and re-submit
  assign(1, bLike);
  assign(2, bDogs);
  arena.players[0].x = SUBMIT_ZONE.x + SUBMIT_ZONE.w / 2;
  arena.players[0].y = SUBMIT_ZONE.y + SUBMIT_ZONE.h / 2;
  now += SUBMIT_CHARGE_MS + 20;
  stepArena(arena, SUBMIT_CHARGE_MS + 20, now, { question: q });
  assert.equal(arena.solved, true);
  assert.equal(arena.lastJudged.ok, true);
  assert.ok(arena.slots.every((s) => s.locked));
});

test('Pure mode (effectsEnabled: false) disables arctic glide, wind, and savanna stampedes', () => {
  const q = { zh: '蘋果', en: 'apple', tokens: ['a', 'p', 'p', 'l', 'e'] };
  const arcticPure = createArenaState(q, 'arctic', [
    { id: 'p1', name: 'P1', team: 'red', online: true },
  ], { effectsEnabled: false, rng: makeSeededRng(9) });
  const blk = arcticPure.blocks[0];
  blk.x = 500;
  blk.y = 92;
  blk.vx = 140;
  let now = 0;
  // Crisp stop immediately when unpushed (no glide)
  now += 40;
  stepArena(arcticPure, 40, now);
  assert.equal(blk.x, 500);
  assert.equal(blk.vx, 0);
  // Advance past WIND_GRACE_MS + WIND_IDLE_MS -> still no wind!
  for (let i = 0; i < 320; i++) {
    now += 20;
    stepArena(arcticPure, 20, now);
  }
  assert.equal(blk.x, 500);
  assert.equal(blk.windActive, false);

  // Savanna pure mode disables stampede
  const deck = [{ zh: '蘋果', en: 'apple', tokens: ['a', 'p', 'p', 'l', 'e'] }];
  const room = PushRoom.create({ deck, biomeMode: 'savanna', effectsEnabled: false, rng: makeSeededRng(9) });
  const teacher = room.identify(room.teacher);
  const p1 = room.identify(room.join(room.invites.red, 'P1'));
  room.markOnline(p1.player, true);
  let t = room.last;
  room.input(teacher, { type: 'start', serial: room.serial }, t);
  t += 12000;
  room.tick(t);
  assert.equal(room.stampedeEvent, null);
  assert.equal(room.arenas.red.stampede, null);
});

test('PushRoom batch rotation (1,2,3 -> 4,5,6), waiting player rejection/minimal view, takeover, and disconnect submit adjustment', () => {
  const deck = [
    { zh: '第一題', en: 'I run', tokens: ['I', 'run'] },
    { zh: '第二題', en: 'We jump', tokens: ['We', 'jump'] },
    { zh: '第三題', en: 'You swim', tokens: ['You', 'swim'] },
  ];
  const room = PushRoom.create({ deck, playersPerTeam: 3, biomeMode: 'arctic', rng: makeSeededRng(10) });
  const teacher = room.identify(room.teacher);
  const viewer = room.identify(room.viewer);

  // Join 6 red players (1..6) and 1 blue player
  const reds = [];
  for (let i = 1; i <= 6; i++) {
    const id = room.identify(room.join(room.invites.red, `R${i}`));
    room.markOnline(id.player, true);
    reds.push(id);
  }
  const b1 = room.identify(room.join(room.invites.blue, 'B1'));
  room.markOnline(b1.player, true);

  let now = room.last;
  room.input(teacher, { type: 'start', serial: room.serial }, now);
  assert.equal(room.phase, 'play');
  assert.deepEqual(room.active.red.map((p) => p.name), ['R1', 'R2', 'R3']);

  // Viewer cannot see deck or prompt.en while playing; teacher can
  const tView = room.view(teacher);
  const vView = room.view(viewer);
  assert.ok(Array.isArray(tView.deck) && tView.deck.length === 3);
  assert.equal(tView.prompt.en, 'I run');
  assert.equal('deck' in vView, false);
  assert.equal('en' in vView.prompt, false);

  // Waiting player (R4) receives waitingTask (no arena coordinates) + timer, and move/eject inputs are silently rejected without touching expires
  const waitView = room.view(reds[3]);
  assert.equal(waitView.isWaiting, true);
  assert.ok(waitView.timeLeftMs > 0, 'Waiting players see round timer while Bench Hint Squad is active');
  assert.equal('arenas' in waitView, false);
  assert.equal('blocks' in waitView, false);
  assert.equal(waitView.player.queuePos, 4);
  assert.equal(waitView.player.batchSize, 3);

  const activeView = room.view(reds[0]);
  assert.equal(activeView.isWaiting, false);
  assert.equal('arenas' in activeView, false);
  assert.equal(activeView.onlineActiveCount, 3);

  const expiresBefore = room.expires;
  now += 5000;
  room.input(reds[3], { type: 'move', x: 1, y: 0, serial: room.serial }, now);
  assert.equal(room.expires, expiresBefore, 'Waiting player input must NOT refresh idle timer');
  assert.ok(room.arenas.red.players.every((p) => p.axisX === 0));

  // Disconnect R3 mid-round -> onlineActiveCount drops from 3 to 2 so R1 & R2 alone can submit!
  room.markOnline(reds[2].player, false);
  assert.equal(room.view(reds[0]).onlineActiveCount, 2);
  const arena = room.arenas.red;
  const bI = arena.blocks.find((b) => b.text === 'I');
  const bRun = arena.blocks.find((b) => b.text === 'run');
  bI.x = arena.slots[0].cx; bI.y = arena.slots[0].cy; bI.snappedSlot = 0; arena.slots[0].blockId = bI.id;
  bRun.x = arena.slots[1].cx; bRun.y = arena.slots[1].cy; bRun.snappedSlot = 1; arena.slots[1].blockId = bRun.id;
  arena.players[0].x = SUBMIT_ZONE.x + 50; arena.players[0].y = SUBMIT_ZONE.y + 40;
  arena.players[1].x = SUBMIT_ZONE.x + 60; arena.players[1].y = SUBMIT_ZONE.y + 40;
  // R3 stays at spawn (offline)
  now += SUBMIT_CHARGE_MS + 40;
  room.tick(now);
  assert.equal(room.phase, 'result');
  assert.deepEqual(room.result.winners, ['red']);
  assert.equal(room.score.red, 1);

  // Reconnect R3 before next round; batch 2 must rotate to R4, R5, R6!
  room.markOnline(reds[2].player, true);
  room.input(teacher, { type: 'next', serial: room.serial }, now);
  assert.equal(room.phase, 'ready');
  assert.deepEqual(room.active.red.map((p) => p.name), ['R4', 'R5', 'R6']);

  // Start round 2, skip, next -> batch 3 rotates back to R1, R2, R3!
  room.input(teacher, { type: 'start', serial: room.serial }, now);
  assert.deepEqual(room.active.red.map((p) => p.name), ['R4', 'R5', 'R6']);
  room.input(teacher, { type: 'skip', serial: room.serial }, now);
  room.input(teacher, { type: 'next', serial: room.serial }, now);
  assert.deepEqual(room.active.red.map((p) => p.name), ['R1', 'R2', 'R3']);

  // Teacher takeover (transfer) invalidates old teacher key and grants new control key
  const newTeacherKey = room.transfer(room.viewer, now);
  assert.ok(newTeacherKey && newTeacherKey !== teacher.key);
  assert.equal(room.identify(teacher.key), null);
  const newTeacher = room.identify(newTeacherKey);
  assert.equal(newTeacher.role, 'teacher');

  // New teacher can change settings, edit deck, pause/resume, and manage members
  room.input(newTeacher, { type: 'settings', biomeMode: 'savanna', distractorCount: 2, playersPerTeam: 2 }, now);
  assert.equal(room.biomeMode, 'savanna');
  assert.equal(room.distractorCount, 2);
  assert.equal(room.playersPerTeam, 2);
  room.input(newTeacher, { type: 'member', op: 'kick', id: reds[5].player.id }, now);
  assert.equal(room.queues.red.length, 5);
  room.input(newTeacher, { type: 'start', serial: room.serial }, now);
  room.input(newTeacher, { type: 'pause', serial: room.serial }, now);
  assert.equal(room.paused, true);
  room.input(newTeacher, { type: 'resume', serial: room.serial }, now);
  assert.equal(room.paused, false);
});

test('continuous stampede yRatio mirrors exactly between Red and Blue and stays inside safe grass bounds', () => {
  const redLayout = getArenaLayout('red');
  const blueLayout = getArenaLayout('blue');
  for (const [animal, halfH] of [['rhino', RHINO_HALF_H], ['elephant', ELEPHANT_HALF_H]]) {
    for (const ratio of [0, 0.23, 0.67, 1]) {
      const yRed = getStampedeLaneY(animal, ratio, 'red');
      const yBlue = getStampedeLaneY(animal, ratio, 'blue');
      assert.ok(Math.abs((yRed + yBlue) - ARENA_H) < 0.2, `Expected mirror symmetry for ${animal}@${ratio}: ${yRed} + ${yBlue} != ${ARENA_H}`);
      assert.ok(yRed - halfH >= redLayout.fieldMinY + 2 - 0.1, `Red ${animal}@${ratio} top edge violated`);
      assert.ok(yRed + halfH <= redLayout.fieldMaxY - 2 + 0.1, `Red ${animal}@${ratio} bottom edge violated`);
      assert.ok(yBlue - halfH >= blueLayout.fieldMinY + 2 - 0.1, `Blue ${animal}@${ratio} top edge violated`);
      assert.ok(yBlue + halfH <= blueLayout.fieldMaxY - 2 + 0.1, `Blue ${animal}@${ratio} bottom edge violated`);
    }
  }
});

test('Waiting Bench Hint Squad: ≥50% team consensus unlocks translucent hints scoped per team & teacher toggle works', () => {
  const deck = [{ zh: '現在幾點？', en: 'What time is it?', tokens: ['What', 'time', 'is', 'it?'] }];
  const room = PushRoom.create({
    deck,
    biomeMode: 'arctic',
    playersPerTeam: 3,
    waitingAssistEnabled: true,
    rng: makeSeededRng(11),
  });
  const teacher = room.identify(room.teacher);

  const reds = [];
  for (let i = 1; i <= 6; i++) {
    const id = room.identify(room.join(room.invites.red, `R${i}`));
    room.markOnline(id.player, true);
    reds.push(id);
  }
  const blues = [];
  for (let i = 1; i <= 3; i++) {
    const id = room.identify(room.join(room.invites.blue, `B${i}`));
    room.markOnline(id.player, true);
    blues.push(id);
  }

  let now = room.last;
  room.input(teacher, { type: 'start', serial: room.serial }, now);

  // Waiting players (R4, R5, R6) receive waitingTask with biome & NO arena block coordinates
  const waitView = room.view(reds[3]);
  assert.equal(waitView.isWaiting, true);
  assert.equal(waitView.waitingAssistEnabled, true);
  assert.equal(waitView.waitingTask?.biome, 'arctic');
  assert.deepEqual(waitView.waitingTask?.answerTokens, ['What', 'time', 'is', 'it?']);
  assert.equal(waitView.arenas, undefined, 'Waiting view must not leak arena coordinates');

  // Active move/eject inputs from waiting players are STILL strictly ignored
  const expBefore = room.expires;
  room.input(reds[3], { type: 'move', x: 1, y: 0, serial: room.serial }, now + 100);
  assert.equal(room.expires, expBefore);
  assert.ok(room.arenas.red.players.every((p) => p.axisX === 0));

  // 3 online waiters on Red -> required = ceil(3 / 2) = 2
  // 1st submission (1/3 < 2) -> hints remain empty
  room.input(reds[3], { type: 'wait_submit', order: ['What', 'time', 'is', 'it?'], serial: room.serial }, now + 200);
  assert.deepEqual(room.view(teacher).arenas.red.unlockedHints, []);

  // 2nd submission (2/3 >= 2) with 2 middle words swapped -> unlocks ONLY ['What', null, null, 'it?'] for RED
  room.input(reds[4], { type: 'wait_submit', order: ['What', 'is', 'time', 'it?'], serial: room.serial }, now + 300);
  assert.deepEqual(room.view(teacher).arenas.red.unlockedHints, ['What', null, null, 'it?']);
  assert.deepEqual(room.view(teacher).arenas.blue.unlockedHints, [], 'Blue hints must remain isolated from Red');

  // R5 fixes and resubmits -> unlocks all 4 for RED and marks mySolved=true
  room.input(reds[4], { type: 'wait_submit', order: ['What', 'time', 'is', 'it?'], serial: room.serial }, now + 400);
  assert.deepEqual(room.view(teacher).arenas.red.unlockedHints, ['What', 'time', 'is', 'it?']);
  assert.equal(room.view(reds[4]).waitingTask.mySolved, true);

  // Teacher toggles waitingAssistEnabled OFF -> clears unlocked hints & hides waitingTask & ignores wait_submit
  room.input(teacher, { type: 'settings', waitingAssistEnabled: false }, now + 500);
  assert.equal(room.waitingAssistEnabled, false);
  assert.deepEqual(room.view(teacher).arenas.red.unlockedHints, []);
  assert.equal(room.view(reds[5]).waitingTask, null);
  room.input(reds[5], { type: 'wait_submit', order: ['What', 'time', 'is', 'it?'], serial: room.serial }, now + 600);
  assert.deepEqual(room.view(teacher).arenas.red.unlockedHints, []);
  // Suppress unused variable lint
  assert.equal(blues.length, 3);
});

test('PushRoom deck editing: order (no dup), insert, replace, remove, bank clamp, and active round lock', () => {
  const deck = [
    { zh: '甲', en: 'I run', tokens: ['I', 'run'] },
    { zh: '乙', en: 'You jump', tokens: ['You', 'jump'] },
    { zh: '丙', en: 'We swim', tokens: ['We', 'swim'] },
  ];
  const room = PushRoom.create({ deck, playersPerTeam: 1 });
  const teacher = room.identify(room.teacher);
  const r1 = room.identify(room.join(room.invites.red, 'R1'));
  room.markOnline(r1.player, true);
  const now = room.last;

  // Move #2 ('丙') to #0 via op:'order' -> length stays 3 (NO duplication!)
  room.input(teacher, { type: 'edit', op: 'order', index: 2, to: 0 }, now);
  assert.equal(room.deck.length, 3);
  assert.deepEqual(room.deck.map((d) => d.zh), ['丙', '甲', '乙']);

  // Insert next & append end
  room.input(teacher, { type: 'edit', op: 'insert', index: 0, card: { zh: '新頭', en: 'Go now', tokens: ['Go', 'now'] } }, now);
  room.input(teacher, { type: 'edit', op: 'insert', index: room.deck.length, card: { zh: '新尾', en: 'Be happy', tokens: ['Be', 'happy'] } }, now);
  assert.equal(room.deck.length, 5);
  assert.equal(room.deck[0].zh, '新頭');
  assert.equal(room.deck[4].zh, '新尾');

  // Replace #1
  room.input(teacher, { type: 'edit', op: 'replace', index: 1, card: { zh: '改丙', en: 'He swims', tokens: ['He', 'swims'] } }, now);
  assert.equal(room.deck[1].zh, '改丙');

  // Remove #4
  room.input(teacher, { type: 'edit', op: 'remove', index: 4 }, now);
  assert.equal(room.deck.length, 4);

  // Start round -> index 0 is locked, index >= 1 still editable, bank clamps cleanly to MAX_DECK (60)
  room.input(teacher, { type: 'start', serial: room.serial }, now);
  room.input(teacher, { type: 'edit', op: 'remove', index: 0 }, now);
  assert.equal(room.deck[0].zh, '新頭');
  room.input(teacher, { type: 'edit', op: 'order', index: 2, to: 0 }, now);
  assert.equal(room.deck[0].zh, '新頭');

  const bigBank = Array.from({ length: 65 }, (_, i) => ({ zh: `題${i}`, en: `Go ${i}`, tokens: ['Go', String(i)] }));
  room.input(teacher, { type: 'edit', op: 'bank', deck: bigBank }, now);
  assert.equal(room.deck.length, 60);
  assert.equal(room.deck[0].zh, '新頭');
});
