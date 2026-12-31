import assert from 'node:assert/strict';
import {
  GRID_SIZE,
  createStarterWorld,
  createDemoVillage,
  computeFarmlandSet,
  applyToolAt,
  findBuildingFootprint,
  serializeWorld,
  deserializeWorld,
  encodeWorldToUrlParam,
  decodeWorldFromUrlParam,
} from '../src/games/haven/havenEngine.js';

// 1. Starter world sanity
const starter = createStarterWorld();
assert.equal(starter.length, GRID_SIZE);
assert.equal(starter[0].length, GRID_SIZE);

// 2. Terrain ±1 range and strict occupied-tile protection
{
  let g = createStarterWorld();
  // Empty flat tile (5, 7) has h = 0
  assert.equal(g[7][5].h, 0);
  let r = applyToolAt(g, 5, 7, 'raise', new Set());
  assert.equal(r.ok, true);
  assert.equal(r.grid[7][5].h, 1);

  // Cannot exceed +1
  const rMax = applyToolAt(r.grid, 5, 7, 'raise', new Set());
  assert.equal(rMax.ok, false);
  assert.equal(rMax.reason, 'MAX_HEIGHT');

  // Place slate floor on (5, 7), then terrain digging MUST be blocked!
  r = applyToolAt(r.grid, 5, 7, 'floor', new Set());
  assert.equal(r.ok, true);
  const blocked = applyToolAt(r.grid, 5, 7, 'lower', new Set());
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'TERRAIN_OCCUPIED');

  // Demolish floor first, then terrain digging succeeds
  r = applyToolAt(r.grid, 5, 7, 'erase', new Set());
  assert.equal(r.ok, true);
  const okAfterClear = applyToolAt(r.grid, 5, 7, 'lower', new Set());
  assert.equal(okAfterClear.ok, true);
  assert.equal(okAfterClear.grid[7][5].h, 0);
}

// 3. Wooden fence enclosure -> automatic fertile farmland -> crops allowed ONLY inside farmland
{
  let g = createStarterWorld();
  // Trying to plant taro on open meadow (4, 8) fails
  const failCrop = applyToolAt(g, 4, 8, 'taro', computeFarmlandSet(g));
  assert.equal(failCrop.ok, false);
  assert.equal(failCrop.reason, 'NEED_FENCED_FARMLAND');

  // Enclose a 4x4 fence ring around (3..6, 7..10) -> interior 2x2 tiles (4..5, 8..9)
  for (let x = 3; x <= 6; x++) {
    g = applyToolAt(g, x, 7, 'fence', computeFarmlandSet(g)).grid;
    g = applyToolAt(g, x, 10, 'fence', computeFarmlandSet(g)).grid;
  }
  for (let y = 7; y <= 10; y++) {
    g = applyToolAt(g, 3, y, 'fence', computeFarmlandSet(g)).grid;
    g = applyToolAt(g, 6, y, 'fence', computeFarmlandSet(g)).grid;
  }
  const farm = computeFarmlandSet(g);
  assert.equal(farm.size, 4, `Expected 4 enclosed farmland tiles, got ${farm.size}`);
  assert.ok(farm.has('4,8') && farm.has('5,9'));

  // Planting taro & quinoa inside farmland succeeds
  const p1 = applyToolAt(g, 4, 8, 'taro', farm);
  assert.equal(p1.ok, true);
  assert.equal(p1.grid[8][4].crop, 'taro');
  const p2 = applyToolAt(p1.grid, 5, 9, 'quinoa', farm);
  assert.equal(p2.ok, true);
  assert.equal(p2.grid[9][5].crop, 'quinoa');
}

// 4. Whole-building roof (including multi-room partitions & outer corners)
{
  let g = createStarterWorld();
  // Build 5x4 stone walls with interior partition wall at x=4
  for (let x = 2; x <= 6; x++) {
    g = applyToolAt(g, x, 2, 'wall', new Set()).grid;
    g = applyToolAt(g, x, 5, 'wall', new Set()).grid;
  }
  for (let y = 2; y <= 5; y++) {
    g = applyToolAt(g, 2, y, 'wall', new Set()).grid;
    g = applyToolAt(g, 6, y, 'wall', new Set()).grid;
  }
  // Partition wall with door
  g = applyToolAt(g, 4, 3, 'wall', new Set()).grid;
  g = applyToolAt(g, 4, 4, 'door', new Set()).grid;
  g = applyToolAt(g, 3, 5, 'door', new Set()).grid;
  g = applyToolAt(g, 5, 5, 'window', new Set()).grid;

  // Stone wall room must NOT falsely turn into farmland
  assert.equal(computeFarmlandSet(g).size, 0);

  const fp = findBuildingFootprint(g, 3, 3);
  assert.ok(fp, 'Building footprint should be detected');
  assert.equal(fp.tiles.length, 20, `5x4 house should cover all 20 tiles, got ${fp.tiles.length}`);

  const roofed = applyToolAt(g, 3, 3, 'roof', new Set());
  assert.equal(roofed.ok, true);
  assert.equal(roofed.action, 'placed');
  assert.equal(roofed.tileCount, 20);
  // Every corner & partition tile carries the exact same roofId
  const rid = roofed.grid[2][2].roofId;
  assert.ok(rid);
  assert.equal(roofed.grid[5][6].roofId, rid);
  assert.equal(roofed.grid[3][4].roofId, rid);

  // Clicking roof again toggles whole-house roof removal
  const unroofed = applyToolAt(roofed.grid, 5, 4, 'roof', new Set());
  assert.equal(unroofed.ok, true);
  assert.equal(unroofed.action, 'removed');
  assert.equal(unroofed.grid[2][2].roofId, null);
  assert.equal(unroofed.grid[5][6].roofId, null);
}

// 5. Demo village & compact serialization / URL round-trip
{
  const demo = createDemoVillage();
  const farm = computeFarmlandSet(demo);
  assert.ok(farm.size >= 12, `Demo village should have fenced farmland, got ${farm.size}`);
  assert.ok(demo[2][2].roofId, 'Demo village house should have whole-building roof');

  const payload = serializeWorld(demo);
  const jsonBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  assert.ok(jsonBytes < 4096, `World blueprint JSON should be < 4 KB, got ${jsonBytes} bytes`);

  const restored = deserializeWorld(payload);
  assert.ok(restored);
  assert.equal(restored[8][6].crop, 'taro');
  assert.equal(restored[8][4].crop, 'quinoa');

  const encoded = encodeWorldToUrlParam(demo);
  const decoded = decodeWorldFromUrlParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded[4][2].wall, 'door');
  console.log(`All Wutai Haven engine tests passed! (Demo JSON size: ${jsonBytes} bytes)`);
}
