/**
 * Wutai Haven (霧臺微縮家園) — 2.5D Isometric Self-Built World Core Engine
 *
 * Pure deterministic logic (zero DOM / React dependencies):
 *  - Grid: 14×14 mountain island with ±1 unified slope elevation (-1 stream/water, 0 meadow, +1 terrace)
 *  - Strict terrain rule: occupied tiles (floor/wall/fence/crop/prop/roof) cannot change height until cleared
 *  - Building rules:
 *      • Students place floor, slate wall (auto-connects + corners + auto timber posts & beams),
 *        door, window, and one-click whole-building roof (flood-fill enclosed rooms + partitions)
 *      • Roofs can be lifted/toggled translucent for easy interior editing
 *  - Farm rules:
 *      • Enclosing land with low wooden fences automatically turns enclosed tiles into fertile farmland
 *      • Crops (taro / quinoa / millet) can ONLY be planted on enclosed farmland tiles
 */

export const GRID_SIZE = 14;
export const GUEST_GRID_SIZE = 10;
export const MIN_HEIGHT = -1;
export const MAX_HEIGHT = 1;

export const LOCAL_STORAGE_KEY = 'wutai_haven_lab_world_v1';

export const CLAY_MODEL_KEYS = [
  'taro',
  'quinoa',
  'millet',
  'lily',
  'cherry_tree',
  'mountain_tree',
  'hearth',
  'lantern',
  'totem',
  'swing',
  'granary',
  'slate_table',
  'totem_stele',
  'aiyu_trellis',
  'coffee_bush',
  'millet_rack',
  'fern_rock',
  'bridge',
  'bamboo_spout',
];

export const WATERCOLOR_SPRITE_KEYS = CLAY_MODEL_KEYS;

export const CROP_TYPES = new Set(['taro', 'quinoa', 'millet']);
export const PROP_TYPES = new Set([
  'lily',
  'cherry_tree',
  'mountain_tree',
  'hearth',
  'lantern',
  'totem',
  'swing',
  'granary',
  'slate_table',
  'totem_stele',
  'aiyu_trellis',
  'coffee_bush',
  'millet_rack',
  'fern_rock',
  'bamboo_spout',
]);

export function createEmptyTile(h = 0) {
  return {
    h,
    floor: false,
    wall: null, // null | 'wall' | 'door' | 'window'
    fence: false,
    crop: null, // null | 'taro' | 'quinoa' | 'millet'
    prop: null, // null | any key in PROP_TYPES
    roofId: null, // string | null
    roofRidge: 'x', // 'x' | 'y'
    bridge: false, // wooden arch bridge spanning -1 stream tile
    path: false, // organic clay stepping-stone footpath on meadow
  };
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function inBounds(x, y, size = GRID_SIZE) {
  return x >= 0 && y >= 0 && x < size && y < size;
}

export function isWaterTile(tile) {
  return Boolean(tile && tile.h <= -1);
}

/**
 * Any building element, fence, crop, prop, or roof locks terrain elevation
 * until explicitly demolished with the clear tool.
 */
export function isTileOccupied(tile) {
  if (!tile) return false;
  return Boolean(
    tile.floor ||
    tile.wall ||
    tile.fence ||
    tile.crop ||
    tile.prop ||
    tile.roofId ||
    tile.bridge ||
    tile.path
  );
}

/**
 * Create a clean 14×14 mountain island with a gentle +1 northwest terrace
 * and a clear meandering mountain stream (h = -1) flowing across the east/south side.
 */
export function createStarterWorld(size = GRID_SIZE) {
  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => createEmptyTile(0))
  );

  if (size <= 10) {
    // Cozy 10×10 guest island: gentle +1 northwest corner & narrow curved stream
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if ((x <= 3 && y <= 3) || (x <= 4 && y <= 1)) {
          grid[y][x].h = 1;
        }
      }
    }
    const guestStream = [
      [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [7, 6], [7, 7], [7, 8], [7, 9],
    ];
    for (const [sx, sy] of guestStream) {
      if (inBounds(sx, sy, size)) grid[sy][sx].h = -1;
    }
    return grid;
  }

  // Gentle +1 mountain terrace on the back-left (north-west)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x <= 4 && y <= 4) || (x <= 5 && y <= 2) || (x <= 2 && y <= 5)) {
        grid[y][x].h = 1;
      }
    }
  }

  // Natural mountain stream flowing diagonally from north-east toward south-center
  const streamPath = [
    [9, 0], [10, 0],
    [9, 1], [10, 1],
    [9, 2],
    [9, 3], [8, 3],
    [8, 4], [9, 4],
    [8, 5],
    [8, 6], [9, 6],
    [9, 7],
    [9, 8], [10, 8],
    [10, 9],
    [10, 10], [11, 10],
    [10, 11], [11, 11],
    [10, 12],
    [10, 13], [11, 13],
  ];
  for (const [sx, sy] of streamPath) {
    if (inBounds(sx, sy, size)) {
      grid[sy][sx].h = -1;
    }
  }

  return grid;
}

/**
 * Create a rich Wutai showcase village demonstrating:
 * - ±1 sloped terrace & stream
 * - Slate house with 2 partitioned rooms, floor, auto-connected walls & corners,
 *   door, windows, auto timber posts & beams, and one-click whole-house roof
 * - Wooden-fenced farm automatically converted to fertile farmland planted with taro, quinoa, millet
 * - Scenic mountain trees, cherry blossoms, lilies, hearth, lantern & totem
 */
export function createDemoVillage(size = GRID_SIZE) {
  const grid = createStarterWorld(size);

  if (size <= 10) {
    // Rich cozy 10×10 guest demo villa (4×3 house, farm, 2-tile bridge, spaced swing & full Rukai details!)
    for (let y = 1; y <= 3; y++) {
      for (let x = 1; x <= 4; x++) {
        grid[y][x].h = 1;
        grid[y][x].floor = true;
      }
    }
    // Front courtyard slate apron
    for (let x = 1; x <= 4; x++) {
      grid[4][x].h = 1;
      if (x >= 2 && x <= 3) grid[4][x].floor = true;
    }
    for (let x = 1; x <= 4; x++) {
      grid[1][x].wall = 'wall';
      grid[3][x].wall = 'wall';
    }
    for (let y = 1; y <= 3; y++) {
      grid[y][1].wall = 'wall';
      grid[y][4].wall = 'wall';
    }
    grid[3][2].wall = 'door';
    grid[3][3].wall = 'window';
    grid[2][4].wall = 'window';
    const r = applyRoofAt(grid, 2, 2);
    const ng = r.ok ? r.grid : grid;

    // Small 4×4 fenced farm planted with all 3 signature crops
    for (let x = 1; x <= 4; x++) {
      ng[5][x].fence = true;
      ng[8][x].fence = true;
    }
    for (let y = 5; y <= 8; y++) {
      ng[y][1].fence = true;
      ng[y][4].fence = true;
    }
    ng[6][2].crop = 'taro';
    ng[7][2].crop = 'quinoa';
    ng[6][3].crop = 'millet';
    ng[7][3].crop = 'taro';

    // Arched wooden bridge cleanly spanning the 1-tile stream at [6,4] (connects flush to west & east banks!)
    ng[4][6].bridge = true;
    // Stepping-stone path linking courtyard -> bridge -> east bank (with breathing room before swing!)
    ng[4][4].path = true;
    ng[4][5].path = true;
    ng[4][7].path = true;
    ng[4][8].path = true;

    // Curated Rukai details with generous lawn breathing room (cozy & balanced, never overcrowded!)
    ng[2][8].prop = 'swing';       // Open grass space away from bridge exit
    ng[6][9].prop = 'slate_table'; // Cozy east-bank tea corner
    ng[2][5].prop = 'hearth';      // Warm fireside next to slate house
    ng[4][1].prop = 'lantern';     // Front porch lantern
    ng[1][8].prop = 'cherry_tree'; // Back-right sakura framing for eye-level postcard!
    ng[7][8].prop = 'mountain_tree';
    ng[8][6].prop = 'lily';
    ng[9][3].prop = 'fern_rock';
    return ng;
  }

  // Level a cozy 5×4 plateau on the +1 terrace for the Rukai slate house
  for (let y = 1; y <= 4; y++) {
    for (let x = 1; x <= 5; x++) {
      grid[y][x].h = 1;
      grid[y][x].floor = true;
    }
  }
  // Courtyard slate apron in front of the house (spacious flat +1 terrace)
  for (let x = 1; x <= 5; x++) {
    grid[5][x].h = 1;
    if (x >= 2 && x <= 4) grid[5][x].floor = true;
  }

  // Outer walls + interior partition wall (x = 3)
  for (let x = 1; x <= 5; x++) {
    grid[1][x].wall = 'wall';
    grid[4][x].wall = 'wall';
  }
  for (let y = 1; y <= 4; y++) {
    grid[y][1].wall = 'wall';
    grid[y][5].wall = 'wall';
  }
  // Interior partition wall with doorway
  grid[2][3].wall = 'wall';
  grid[3][3].wall = 'door';

  // Front entrance door + warm windows
  grid[4][2].wall = 'door';
  grid[4][4].wall = 'window';
  grid[2][5].wall = 'window';
  grid[3][5].wall = 'window';

  // Apply one-click roof over the entire partitioned house
  const roofResult = applyRoofAt(grid, 2, 2);
  const nextGrid = roofResult.ok ? roofResult.grid : grid;

  // Wooden-fenced terraced farm on the sunny meadow beside the stream
  for (let x = 2; x <= 7; x++) {
    nextGrid[7][x].fence = true;
    nextGrid[11][x].fence = true;
  }
  for (let y = 7; y <= 11; y++) {
    nextGrid[y][2].fence = true;
    nextGrid[y][7].fence = true;
  }

  // Plant Wutai's 3 signature crops inside the auto-formed farmland
  const farmCrops = [
    [6, 8, 'taro'], [6, 9, 'taro'], [6, 10, 'taro'],
    [5, 8, 'taro'], [5, 9, 'taro'],
    [4, 8, 'quinoa'], [4, 9, 'quinoa'], [4, 10, 'quinoa'], [5, 10, 'quinoa'],
    [3, 8, 'millet'], [3, 9, 'millet'], [3, 10, 'millet'],
  ];
  for (const [cx, cy, crop] of farmCrops) {
    nextGrid[cy][cx].crop = crop;
  }

  // Scenic props & authentic Wutai Rukai cultural details (all cleanly on flat ground!)
  nextGrid[5][1].prop = 'lantern';
  nextGrid[5][5].prop = 'totem';
  nextGrid[4][6].prop = 'hearth';
  nextGrid[1][7].prop = 'granary';
  nextGrid[2][7].prop = 'cherry_tree';
  nextGrid[6][1].prop = 'cherry_tree';
  nextGrid[8][1].prop = 'millet_rack';
  nextGrid[0][6].prop = 'mountain_tree';
  nextGrid[12][1].prop = 'mountain_tree';
  nextGrid[12][4].prop = 'aiyu_trellis';
  nextGrid[12][6].prop = 'coffee_bush';
  nextGrid[12][8].prop = 'fern_rock';
  nextGrid[7][8].prop = 'bamboo_spout';

  // Wooden arch bridge spanning straight across the curved mountain stream at (8,5)
  // + organic stepping-stone footpath linking front courtyard -> bridge -> east Rukai swing!
  nextGrid[5][8].bridge = true;
  nextGrid[5][6].path = true;
  nextGrid[5][7].path = true;
  nextGrid[5][9].path = true;
  nextGrid[5][10].path = true;
  nextGrid[6][5].path = true;
  nextGrid[6][6].path = true;

  // East bank Rukai courtyard: traditional wedding swing, slate table, stele & sakura trees!
  nextGrid[5][11].prop = 'swing';
  nextGrid[8][12].prop = 'slate_table';
  nextGrid[3][11].prop = 'cherry_tree';
  nextGrid[4][12].prop = 'totem_stele';
  nextGrid[10][12].prop = 'mountain_tree';
  nextGrid[12][12].prop = 'lily';
  nextGrid[2][11].prop = 'fern_rock';
  nextGrid[9][8].prop = 'lily';

  return nextGrid;
}

/**
 * Determine whether the strolling house cat can walk onto tile (x, y)
 * WITHOUT EVER clipping through solid walls, windows, fences, unbridged water, or solid props!
 * Doors (wall === 'door') and wooden bridges (bridge === true) ARE walkable!
 */
export function isCatWalkableTile(grid, x, y) {
  const size = grid.length;
  if (!inBounds(x, y, size)) return false;
  const c = grid[y][x];
  if (isWaterTile(c)) return Boolean(c.bridge);
  if (c.wall === 'wall' || c.wall === 'window') return false;
  if (c.fence) return false;
  if (c.crop) return false;
  if (c.prop && c.prop !== 'lily') return false;
  return true;
}

/**
 * Shortest orthogonal BFS path between start {x, y} and goal {x, y} across walkable tiles.
 * Returns array of {x, y} tiles including start & goal, or null if unreachable (never clips walls!).
 */
export function findWalkablePath(grid, start, goal) {
  const size = grid.length;
  if (!start || !goal) return null;
  if (!isCatWalkableTile(grid, start.x, start.y) || !isCatWalkableTile(grid, goal.x, goal.y)) {
    return null;
  }
  if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];

  const visited = Array.from({ length: size }, () => new Uint8Array(size));
  const parent = new Map();
  const keyOf = (x, y) => `${x},${y}`;
  const queue = [start];
  visited[start.y][start.x] = 1;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny, size) || visited[ny][nx]) continue;
      if (!isCatWalkableTile(grid, nx, ny)) continue;
      // Prevent jumping across steep elevation gaps (>1)
      if (Math.abs(grid[ny][nx].h - grid[cur.y][cur.x].h) > 1 && !grid[ny][nx].bridge && !grid[cur.y][cur.x].bridge) {
        continue;
      }
      visited[ny][nx] = 1;
      parent.set(keyOf(nx, ny), cur);
      if (nx === goal.x && ny === goal.y) {
        const path = [{ x: nx, y: ny }];
        let step = cur;
        while (step) {
          path.push({ x: step.x, y: step.y });
          step = parent.get(keyOf(step.x, step.y));
        }
        path.reverse();
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/**
 * 4-bit orthogonal neighbor mask:
 *   N (y-1) = 1
 *   E (x+1) = 2
 *   S (y+1) = 4
 *   W (x-1) = 8
 */
export function getNeighborMask(grid, x, y, predicate) {
  const size = grid.length;
  let mask = 0;
  if (y > 0 && predicate(grid[y - 1][x], x, y - 1)) mask |= 1;
  if (x < size - 1 && predicate(grid[y][x + 1], x + 1, y)) mask |= 2;
  if (y < size - 1 && predicate(grid[y + 1][x], x, y + 1)) mask |= 4;
  if (x > 0 && predicate(grid[y][x - 1], x - 1, y)) mask |= 8;
  return mask;
}

/**
 * Compute smooth vertex heights for (size+1)×(size+1) grid corners.
 * Average of up to 4 adjacent tiles gives clean continuous slopes for ±1 elevation.
 * Flat plateaus keep crisp level corners; transitions slope gently between levels.
 */
export function computeVertexHeights(grid) {
  const size = grid.length;
  const verts = Array.from({ length: size + 1 }, () => new Float32Array(size + 1));

  for (let vy = 0; vy <= size; vy++) {
    for (let vx = 0; vx <= size; vx++) {
      let sum = 0;
      let count = 0;
      let hasFlatPad = false;
      let padHeight = 0;

      // Check the 4 tiles sharing vertex (vx, vy)
      const coords = [
        [vx - 1, vy - 1],
        [vx, vy - 1],
        [vx - 1, vy],
        [vx, vy],
      ];
      for (const [tx, ty] of coords) {
        if (inBounds(tx, ty, size)) {
          const cell = grid[ty][tx];
          sum += cell.h;
          count += 1;
          // If an adjacent tile has a building floor or wall, bias vertex cleanly to its pad height
          // so structures sit flat without tilting into a nearby slope
          if (cell.floor || cell.wall) {
            if (!hasFlatPad || cell.h > padHeight) {
              hasFlatPad = true;
              padHeight = cell.h;
            }
          }
        }
      }
      verts[vy][vx] = hasFlatPad ? padHeight : (count > 0 ? sum / count : 0);
    }
  }
  return verts;
}

/**
 * Compute the Set of "x,y" tile keys that are enclosed by wooden fences
 * (optionally abutting stone walls) and therefore AUTOMATICALLY become fertile farmland.
 *
 * Pure stone-wall rooms (0 touching fences) do NOT become farmland.
 */
export function computeFarmlandSet(grid) {
  const size = grid.length;
  const keyOf = (x, y) => `${x},${y}`;

  const isBarrier = (tile) => Boolean(tile.fence || tile.wall || isWaterTile(tile));

  // 1. Mark all non-barrier tiles reachable from the outside border of the map
  const outside = Array.from({ length: size }, () => new Uint8Array(size));
  const queue = [];

  for (let i = 0; i < size; i++) {
    const borderCells = [
      [i, 0],
      [i, size - 1],
      [0, i],
      [size - 1, i],
    ];
    for (const [bx, by] of borderCells) {
      if (!outside[by][bx] && !isBarrier(grid[by][bx])) {
        outside[by][bx] = 1;
        queue.push([bx, by]);
      }
    }
  }

  let head = 0;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (inBounds(nx, ny, size) && !outside[ny][nx] && !isBarrier(grid[ny][nx])) {
        outside[ny][nx] = 1;
        queue.push([nx, ny]);
      }
    }
  }

  // 2. Group remaining enclosed non-barrier tiles into connected components.
  //    A component becomes farmland iff its perimeter includes at least 2 wooden fence tiles
  //    and it is not covered by slate floor / roof.
  const visited = Array.from({ length: size }, () => new Uint8Array(size));
  const farmland = new Set();

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (outside[y][x] || visited[y][x] || isBarrier(grid[y][x])) continue;

      const comp = [];
      const compQueue = [[x, y]];
      visited[y][x] = 1;
      let fenceTouchCount = 0;
      let hasRoof = false;
      const touchedFences = new Set();

      let cHead = 0;
      while (cHead < compQueue.length) {
        const [cx, cy] = compQueue[cHead++];
        const cell = grid[cy][cx];
        comp.push([cx, cy]);
        if (cell.roofId) hasRoof = true;

        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (!inBounds(nx, ny, size)) continue;
          const nb = grid[ny][nx];
          if (nb.fence) {
            const fk = keyOf(nx, ny);
            if (!touchedFences.has(fk)) {
              touchedFences.add(fk);
              fenceTouchCount += 1;
            }
          } else if (!outside[ny][nx] && !visited[ny][nx] && !isBarrier(nb)) {
            visited[ny][nx] = 1;
            compQueue.push([nx, ny]);
          }
        }
      }

      if (fenceTouchCount >= 2 && !hasRoof) {
        for (const [fx, fy] of comp) {
          if (!grid[fy][fx].floor && !grid[fy][fx].prop) {
            farmland.add(keyOf(fx, fy));
          }
        }
      }
    }
  }

  return farmland;
}

/**
 * Find the complete building footprint (all enclosed interior rooms + partition walls +
 * enclosing perimeter walls) associated with tile (startX, startY).
 *
 * Works whether the user clicks inside a room OR directly on any wall/door/window of the house!
 */
export function findBuildingFootprint(grid, startX, startY) {
  const size = grid.length;
  if (!inBounds(startX, startY, size)) return null;

  const isWallCell = (tile) => Boolean(tile && tile.wall);
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // Step 1: BFS from map border treating ONLY stone walls (wall/door/window) as solid barriers.
  // Anything not reachable from outside is enclosed by stone walls!
  const outside = Array.from({ length: size }, () => new Uint8Array(size));
  const queue = [];
  for (let i = 0; i < size; i++) {
    const borderCells = [
      [i, 0],
      [i, size - 1],
      [0, i],
      [size - 1, i],
    ];
    for (const [bx, by] of borderCells) {
      if (!outside[by][bx] && !isWallCell(grid[by][bx])) {
        outside[by][bx] = 1;
        queue.push([bx, by]);
      }
    }
  }
  let head = 0;
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (inBounds(nx, ny, size) && !outside[ny][nx] && !isWallCell(grid[ny][nx])) {
        outside[ny][nx] = 1;
        queue.push([nx, ny]);
      }
    }
  }

  // Step 2: Check if (startX, startY) is inside an enclosed room or on a wall touching an enclosed room
  const isInside = (x, y) => inBounds(x, y, size) && !outside[y][x] && !isWallCell(grid[y][x]);

  let seed = null;
  if (isInside(startX, startY)) {
    seed = [startX, startY];
  } else if (isWallCell(grid[startY][startX])) {
    for (const [dx, dy] of dirs) {
      if (isInside(startX + dx, startY + dy)) {
        seed = [startX + dx, startY + dy];
        break;
      }
    }
  }

  if (!seed) return null;

  // Step 3: Flood-fill across ALL connected interior rooms AND shared partition walls,
  // gathering every interior tile + every bordering stone wall (including outer corner walls!).
  const visited = Array.from({ length: size }, () => new Uint8Array(size));
  const footprint = [];
  const wallSet = new Set();
  const interiorCells = [];
  const q = [seed];
  visited[seed[1]][seed[0]] = 1;

  let qHead = 0;
  while (qHead < q.length) {
    const [cx, cy] = q[qHead++];
    const cell = grid[cy][cx];
    if (!isWallCell(cell)) {
      interiorCells.push([cx, cy]);
    }
    footprint.push([cx, cy]);

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(nx, ny, size) || visited[ny][nx]) continue;

      if (isInside(nx, ny)) {
        visited[ny][nx] = 1;
        q.push([nx, ny]);
      } else if (isWallCell(grid[ny][nx])) {
        // Include wall tile, and if it's an interior partition wall (touches another inside room),
        // continue traversing through it to capture the whole multi-room building!
        visited[ny][nx] = 1;
        wallSet.add(`${nx},${ny}`);
        footprint.push([nx, ny]);
        for (const [wx, wy] of dirs) {
          const rx = nx + wx;
          const ry = ny + wy;
          if (inBounds(rx, ry, size) && !visited[ry][rx] && isInside(rx, ry)) {
            visited[ry][rx] = 1;
            q.push([rx, ry]);
          }
        }
      }
    }
  }

  // Step 4: Include outer corner wall tiles (diagonally adjacent to interior, orthogonally adjacent to 2 captured walls)
  const diagDirs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [ix, iy] of interiorCells) {
    for (const [dx, dy] of diagDirs) {
      const cx = ix + dx;
      const cy = iy + dy;
      if (inBounds(cx, cy, size) && !visited[cy][cx] && isWallCell(grid[cy][cx])) {
        if (wallSet.has(`${ix + dx},${iy}`) && wallSet.has(`${ix},${iy + dy}`)) {
          visited[cy][cx] = 1;
          wallSet.add(`${cx},${cy}`);
          footprint.push([cx, cy]);
        }
      }
    }
  }

  if (interiorCells.length === 0) return null;

  let minX = size, maxX = -1, minY = size, maxY = -1;
  let baseHeight = grid[seed[1]][seed[0]].h;
  for (const [fx, fy] of footprint) {
    if (fx < minX) minX = fx;
    if (fx > maxX) maxX = fx;
    if (fy < minY) minY = fy;
    if (fy > maxY) maxY = fy;
    if (grid[fy][fx].h > baseHeight) baseHeight = grid[fy][fx].h;
  }

  const width = maxX - minX + 1;
  const depth = maxY - minY + 1;
  const ridge = width >= depth ? 'x' : 'y';

  return {
    tiles: footprint,
    interiorCount: interiorCells.length,
    bounds: { minX, maxX, minY, maxY, width, depth },
    baseHeight,
    ridge,
  };
}

/**
 * Toggle a complete whole-building roof at (x, y).
 * - If the target house already has a roof, clicking removes the entire roof cleanly.
 * - If it is an enclosed wall structure without a roof, covers the entire house in one click!
 */
export function applyRoofAt(grid, x, y) {
  if (!inBounds(x, y, grid.length)) return { ok: false, reason: 'OUT_OF_BOUNDS', grid };

  const target = grid[y][x];
  // If tile already has a roof, remove the entire roof group
  if (target.roofId) {
    const removeId = target.roofId;
    const next = cloneGrid(grid);
    for (let row = 0; row < next.length; row++) {
      for (let col = 0; col < next.length; col++) {
        if (next[row][col].roofId === removeId) {
          next[row][col].roofId = null;
        }
      }
    }
    return { ok: true, action: 'removed', grid: next };
  }

  const fp = findBuildingFootprint(grid, x, y);
  if (!fp) {
    return { ok: false, reason: 'NEED_ENCLOSED_WALLS', grid };
  }

  const next = cloneGrid(grid);
  // Check if any tile in this footprint already carries a roofId; if so, remove it instead of doubling
  const existingId = fp.tiles.map(([fx, fy]) => next[fy][fx].roofId).find(Boolean);
  if (existingId) {
    for (let row = 0; row < next.length; row++) {
      for (let col = 0; col < next.length; col++) {
        if (next[row][col].roofId === existingId) {
          next[row][col].roofId = null;
        }
      }
    }
    return { ok: true, action: 'removed', grid: next };
  }

  const newRoofId = `r_${fp.bounds.minX}_${fp.bounds.minY}_${Date.now().toString(36).slice(-4)}`;
  for (const [fx, fy] of fp.tiles) {
    next[fy][fx].roofId = newRoofId;
    next[fy][fx].roofRidge = fp.ridge;
    // Ensure house base has cozy slate floor inside
    if (!next[fy][fx].wall && !next[fy][fx].crop && !next[fy][fx].prop) {
      next[fy][fx].floor = true;
    }
  }

  return { ok: true, action: 'placed', tileCount: fp.tiles.length, grid: next };
}

/**
 * Group tiles by roofId to render each whole-building roof cleanly as a unified pitched structure.
 */
export function collectRoofGroups(grid) {
  const size = grid.length;
  const groups = new Map();

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cell = grid[y][x];
      if (!cell.roofId) continue;
      let g = groups.get(cell.roofId);
      if (!g) {
        g = {
          id: cell.roofId,
          ridge: cell.roofRidge || 'x',
          tiles: [],
          tileSet: new Set(),
          minX: x,
          maxX: x,
          minY: y,
          maxY: y,
          maxH: cell.h,
        };
        groups.set(cell.roofId, g);
      }
      g.tiles.push([x, y]);
      g.tileSet.add(`${x},${y}`);
      if (x < g.minX) g.minX = x;
      if (x > g.maxX) g.maxX = x;
      if (y < g.minY) g.minY = y;
      if (y > g.maxY) g.maxY = y;
      if (cell.h > g.maxH) g.maxH = cell.h;
    }
  }
  return Array.from(groups.values());
}

/**
 * Apply any user tool action cleanly on tile (x, y).
 * Returns { ok, grid, reason?, action? }
 */
export function applyToolAt(grid, x, y, toolId, farmlandSet) {
  if (!inBounds(x, y, grid.length)) return { ok: false, reason: 'OUT_OF_BOUNDS', grid };

  const current = grid[y][x];

  // ── 1. Terrain Shovel Tools (±1 only, STRICTLY blocked if occupied!) ──
  if (toolId === 'raise' || toolId === 'lower' || toolId === 'level') {
    if (isTileOccupied(current)) {
      return { ok: false, reason: 'TERRAIN_OCCUPIED', grid };
    }
    const targetH =
      toolId === 'raise'
        ? Math.min(MAX_HEIGHT, current.h + 1)
        : toolId === 'lower'
          ? Math.max(MIN_HEIGHT, current.h - 1)
          : 0;
    if (targetH === current.h) {
      return { ok: false, reason: targetH >= MAX_HEIGHT ? 'MAX_HEIGHT' : targetH <= MIN_HEIGHT ? 'MIN_HEIGHT' : 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].h = targetH;
    return { ok: true, action: toolId, grid: next };
  }

  // ── 2. Demolish / Clear Tool (layers gracefully: roof → prop/crop/wall/fence → floor) ──
  if (toolId === 'erase') {
    if (!isTileOccupied(current)) {
      return { ok: false, reason: 'ALREADY_EMPTY', grid };
    }
    const next = cloneGrid(grid);
    const cell = next[y][x];
    if (cell.roofId) {
      // Remove entire roof of that building so no orphan 1-tile roof floats
      const rid = cell.roofId;
      for (let r = 0; r < next.length; r++) {
        for (let c = 0; c < next.length; c++) {
          if (next[r][c].roofId === rid) next[r][c].roofId = null;
        }
      }
      return { ok: true, action: 'removed_roof', grid: next };
    }
    if (cell.wall) {
      cell.wall = null;
      return { ok: true, action: 'removed_wall', grid: next };
    }
    if (cell.fence) {
      cell.fence = null;
      return { ok: true, action: 'removed_fence', grid: next };
    }
    if (cell.crop) {
      cell.crop = null;
      return { ok: true, action: 'removed_crop', grid: next };
    }
    if (cell.prop) {
      cell.prop = null;
      return { ok: true, action: 'removed_prop', grid: next };
    }
    if (cell.bridge) {
      cell.bridge = false;
      return { ok: true, action: 'removed_bridge', grid: next };
    }
    if (cell.path) {
      cell.path = false;
      return { ok: true, action: 'removed_path', grid: next };
    }
    if (cell.floor) {
      cell.floor = false;
      return { ok: true, action: 'removed_floor', grid: next };
    }
    return { ok: false, reason: 'ALREADY_EMPTY', grid };
  }

  // ── 3. Whole-Building Roof Tool ──
  if (toolId === 'roof') {
    return applyRoofAt(grid, x, y);
  }

  // ── 3b. Wooden Arch Bridge (ONLY placeable on -1 water tiles!) ──
  if (toolId === 'bridge') {
    if (!isWaterTile(current)) {
      return { ok: false, reason: 'BRIDGE_NEEDS_WATER', grid };
    }
    if (current.bridge) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].bridge = true;
    return { ok: true, action: 'placed_bridge', grid: next };
  }

  // Water check for land-only placements
  if (isWaterTile(current)) {
    return { ok: false, reason: 'ON_WATER', grid };
  }

  // ── 4. Building & Path Tools (Floor, Stepping Stones, Wall, Door, Window) ──
  if (toolId === 'stepping_stone') {
    if (current.wall || current.fence || current.crop || current.prop) {
      return { ok: false, reason: 'BLOCKED_BY_STRUCTURE', grid };
    }
    if (current.path) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].path = true;
    next[y][x].floor = false;
    return { ok: true, action: 'placed_path', grid: next };
  }

  if (toolId === 'floor') {
    if (current.floor && !current.crop && !current.fence && !current.path) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].floor = true;
    next[y][x].path = false;
    next[y][x].crop = null;
    next[y][x].fence = false;
    return { ok: true, action: 'placed_floor', grid: next };
  }

  if (toolId === 'wall' || toolId === 'door' || toolId === 'window') {
    if (current.wall === toolId) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].wall = toolId;
    next[y][x].floor = true; // Walls rest on sturdy slate foundation
    next[y][x].fence = false;
    next[y][x].crop = null;
    next[y][x].prop = null;
    return { ok: true, action: `placed_${toolId}`, grid: next };
  }

  // ── 5. Farm Tools (Wooden Fence + Crops) ──
  if (toolId === 'fence') {
    if (current.wall || current.roofId) {
      return { ok: false, reason: 'BLOCKED_BY_BUILDING', grid };
    }
    if (current.fence) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].fence = true;
    next[y][x].floor = false;
    next[y][x].crop = null;
    next[y][x].prop = null;
    return { ok: true, action: 'placed_fence', grid: next };
  }

  if (CROP_TYPES.has(toolId)) {
    const key = `${x},${y}`;
    if (!farmlandSet || !farmlandSet.has(key)) {
      return { ok: false, reason: 'NEED_FENCED_FARMLAND', grid };
    }
    if (current.crop === toolId) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].crop = toolId;
    next[y][x].prop = null;
    return { ok: true, action: `planted_${toolId}`, grid: next };
  }

  // ── 6. Nature & Courtyard Watercolor Props ──
  if (PROP_TYPES.has(toolId)) {
    if (current.wall || current.fence) {
      return { ok: false, reason: 'BLOCKED_BY_STRUCTURE', grid };
    }
    if (current.prop === toolId) {
      return { ok: false, reason: 'UNCHANGED', grid };
    }
    const next = cloneGrid(grid);
    next[y][x].prop = toolId;
    next[y][x].crop = null;
    return { ok: true, action: `placed_${toolId}`, grid: next };
  }

  return { ok: false, reason: 'UNKNOWN_TOOL', grid };
}

/**
 * Compact JSON serialization (< 3 KB) for localStorage & shareable URL snapshots.
 */
export function serializeWorld(grid) {
  const size = grid.length;
  const heights = [];
  const items = [];
  const roofMap = new Map();
  let roofCounter = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = grid[y][x];
      heights.push(c.h);
      if (c.floor || c.wall || c.fence || c.crop || c.prop || c.roofId || c.bridge || c.path) {
        let rid = null;
        if (c.roofId) {
          if (!roofMap.has(c.roofId)) {
            roofCounter += 1;
            roofMap.set(c.roofId, `r${roofCounter}`);
          }
          rid = roofMap.get(c.roofId);
        }
        const row = [
          x,
          y,
          c.floor ? 1 : 0,
          c.wall || '',
          c.fence ? 1 : 0,
          c.crop || '',
          c.prop || '',
          rid || '',
          c.roofRidge === 'y' ? 1 : 0,
        ];
        if (c.bridge || c.path) {
          row.push(c.bridge ? 1 : 0, c.path ? 1 : 0);
        }
        items.push(row);
      }
    }
  }
  return { v: 1, s: size, h: heights, i: items };
}

export function deserializeWorld(payload) {
  if (!payload || payload.v !== 1 || !Array.isArray(payload.h)) return null;
  const size = Number(payload.s) || GRID_SIZE;
  if (size < 6 || size > 24 || payload.h.length !== size * size) return null;

  const grid = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const rawH = Number(payload.h[y * size + x]) || 0;
      const clampedH = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(rawH)));
      return createEmptyTile(clampedH);
    })
  );

  if (Array.isArray(payload.i)) {
    for (const entry of payload.i) {
      if (!Array.isArray(entry) || entry.length < 7) continue;
      const [x, y, fl, wl, fn, cr, pr, rid, ridge, br, pa] = entry;
      if (!inBounds(x, y, size)) continue;
      const cell = grid[y][x];
      cell.floor = Boolean(fl);
      cell.wall = (wl === 'wall' || wl === 'door' || wl === 'window') ? wl : null;
      cell.fence = Boolean(fn);
      cell.crop = CROP_TYPES.has(cr) ? cr : null;
      cell.prop = PROP_TYPES.has(pr) ? pr : null;
      cell.roofId = rid ? String(rid) : null;
      cell.roofRidge = ridge === 1 ? 'y' : 'x';
      cell.bridge = Boolean(br);
      cell.path = Boolean(pa);
    }
  }
  return grid;
}

export function encodeWorldToUrlParam(grid) {
  try {
    const json = JSON.stringify(serializeWorld(grid));
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeWorldFromUrlParam(encoded) {
  try {
    if (!encoded || encoded.length > 16000) return null;
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 ? '='.repeat(4 - (base64.length % 4)) : '';
    const binary = atob(base64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return deserializeWorld(JSON.parse(json));
  } catch {
    return null;
  }
}

export function computeWorldStats(grid, farmlandSet) {
  let houses = new Set();
  let walls = 0;
  let crops = 0;
  let props = 0;
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid.length; x++) {
      const c = grid[y][x];
      if (c.roofId) houses.add(c.roofId);
      if (c.wall) walls += 1;
      if (c.crop) crops += 1;
      if (c.prop) props += 1;
    }
  }
  return {
    houses: houses.size,
    walls,
    farmland: farmlandSet ? farmlandSet.size : 0,
    crops,
    props,
  };
}

/**
 * Expand a player's editable grid (e.g. 10×10 or 14×14) into a SINGLE unified
 * seamless countryside grid (e.g. 30×30 or 34×34) for View & Postcard modes.
 *
 * ZERO seam possible because the inner player village and outer valley share
 * the EXACT same terrain mesh, vertex normals, stream shader, trees & ecology!
 * Never modifies the player's saved grid or localStorage blueprint.
 */
export function buildSeamlessExpandedGrid(grid, pad = 10) {
  const innerSize = grid.length;
  const fullSize = innerSize + pad * 2;
  const expanded = Array.from({ length: fullSize }, () =>
    Array.from({ length: fullSize }, () => createEmptyTile(0))
  );

  // Deterministic lightweight hash for natural rolling scenery
  const hRand = (x, y, salt = 0) => {
    let n = Math.imul(x + 97, 374761393) + Math.imul(y + 53, 668265263) + Math.imul(salt + 17, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };

  // 1. Copy the player's real village untouched into the exact center!
  for (let y = 0; y < innerSize; y++) {
    for (let x = 0; x < innerSize; x++) {
      expanded[y + pad][x + pad] = { ...grid[y][x] };
    }
  }

  // 2. Collect border stream exits (so player rivers meander naturally into the valley!)
  const exits = [];
  for (let x = 0; x < innerSize; x++) {
    if (isWaterTile(grid[0][x])) exits.push({ x: x + pad, y: pad, dx: 0, dy: -1 });
    if (isWaterTile(grid[innerSize - 1][x])) exits.push({ x: x + pad, y: pad + innerSize - 1, dx: 0, dy: 1 });
  }
  for (let y = 0; y < innerSize; y++) {
    if (isWaterTile(grid[y][0])) exits.push({ x: pad, y: y + pad, dx: -1, dy: 0 });
    if (isWaterTile(grid[y][innerSize - 1])) exits.push({ x: pad + innerSize - 1, y: y + pad, dx: 1, dy: 0 });
  }

  // 3. Carve continuous meandering rivers extending outward from every border water tile
  const waterMask = new Set();
  for (const ex of exits) {
    let cx = ex.x + ex.dx;
    let cy = ex.y + ex.dy;
    const perpX = -ex.dy;
    const perpY = ex.dx;
    for (let step = 0; step < pad + 4; step++) {
      // Gentle S-curve drift starting smoothly after tile 1 so the seam aligns flush!
      const drift = step < 2 ? 0 : Math.round(Math.sin(step * 0.55) * 0.85);
      const rx = cx + perpX * drift;
      const ry = cy + perpY * drift;
      if (inBounds(rx, ry, fullSize)) {
        // Keep river 1–2 tiles wide naturally
        expanded[ry][rx].h = -1;
        waterMask.add(`${rx},${ry}`);
        const rx2 = rx + perpX;
        const ry2 = ry + perpY;
        if (step >= 2 && step % 2 === 0 && inBounds(rx2, ry2, fullSize)) {
          const isInside = rx2 >= pad && rx2 < pad + innerSize && ry2 >= pad && ry2 < pad + innerSize;
          if (!isInside) {
            expanded[ry2][rx2].h = -1;
            waterMask.add(`${rx2},${ry2}`);
          }
        }
      }
      cx += ex.dx;
      cy += ex.dy;
    }
  }

  // 4. Smoothly propagate player border elevations outward into gentle rolling countryside hills
  for (let y = 0; y < fullSize; y++) {
    for (let x = 0; x < fullSize; x++) {
      const isInside = x >= pad && x < pad + innerSize && y >= pad && y < pad + innerSize;
      if (isInside || waterMask.has(`${x},${y}`)) continue;

      const nx = Math.max(0, Math.min(innerSize - 1, x - pad));
      const ny = Math.max(0, Math.min(innerSize - 1, y - pad));
      const edgeH = Math.max(0, grid[ny][nx].h); // never accidentally extend dry edge as water
      const dOut = Math.hypot(
        Math.max(0, Math.abs(x - (pad + (innerSize - 1) * 0.5)) - innerSize * 0.5),
        Math.max(0, Math.abs(y - (pad + (innerSize - 1) * 0.5)) - innerSize * 0.5)
      );

      if (dOut <= 2.2) {
        expanded[y][x].h = edgeH;
      } else {
        // Gentle distant rolling hill contours (stays calm ±0/+1 matching clay style!)
        const wave = Math.sin(x * 0.34 + 0.8) * Math.cos(y * 0.31 - 0.5) + Math.sin(x * 0.19 - y * 0.22) * 0.6;
        expanded[y][x].h = wave > 0.32 ? 1 : 0;
      }

      // 5. Naturally scatter authentic clay trees, sakura, lilies & fern rocks across the surrounding valley!
      if (dOut >= 1.5 && dOut <= pad - 0.5) {
        // Avoid placing trees directly adjacent to river or player's front view edge
        const r = hRand(x, y, 711);
        const nearWater =
          (inBounds(x - 1, y, fullSize) && isWaterTile(expanded[y][x - 1])) ||
          (inBounds(x + 1, y, fullSize) && isWaterTile(expanded[y][x + 1])) ||
          (inBounds(x, y - 1, fullSize) && isWaterTile(expanded[y - 1][x])) ||
          (inBounds(x, y + 1, fullSize) && isWaterTile(expanded[y + 1][x]));

        if (!nearWater) {
          if (r > 0.90) expanded[y][x].prop = 'mountain_tree';
          else if (r > 0.865) expanded[y][x].prop = 'cherry_tree';
          else if (r > 0.845) expanded[y][x].prop = 'fern_rock';
          else if (r > 0.83) expanded[y][x].prop = 'lily';
        } else if (r > 0.82) {
          expanded[y][x].prop = r > 0.91 ? 'lily' : 'fern_rock';
        }
      }
    }
  }

  return expanded;
}
