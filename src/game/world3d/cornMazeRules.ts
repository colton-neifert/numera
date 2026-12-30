/**
 * NUM-97 CORN_MAZE: pure rules for Farmer Barnaby's 30-second Golden Corn Maze & Giant Glowing Sword reward.
 * No Three.js / React imports so Node tests can verify grid connectivity, shortest-path solve time, solid wall
 * collision, and timer/reward state transitions directly.
 */

/** NUM-217: the bush maze stands east of New Town. */
export const CORN_MAZE_CENTER = { x: 424, z: 450 } as const;
export const CORN_MAZE_CELL = 3.2;
export const CORN_MAZE_LIMIT_S = 30;
/** Hero standard full-stick run speed in WorldCanvas.tsx (m/s). */
export const CORN_MAZE_HERO_RUN_SPEED = 10.0;
/** Max distance from maze center before an active run cancels cleanly as "left farm area". */
export const CORN_MAZE_AREA_RADIUS = 52;
/** Solid cornstalk wall height (m) — tall enough that you must navigate the lanes. */
/** NUM-207: full-grown bush height (m). Later the farmer's bush grows up to this over several days. */
export const BUSH_MAZE_HEIGHT = 3.1;
/** NUM-207: how much of the paths is cut, 0 = solid uncut bush, 1 = fully cut maze (later: the farmer's cutting day). */
export const BUSH_MAZE_CUT = 1;
/** Solid bush wall height (m) — tall enough that you must navigate the lanes. */
export const CORN_MAZE_WALL_H = BUSH_MAZE_HEIGHT;

/**
 * 13 x 13 corn maze grid (row 0 = south edge / Start Arch, row 12 = north edge / Finish Arch).
 * '#' = tall dense golden cornstalk wall (solid collider), '.' = navigable dirt/grass lane.
 * Hand-crafted winding path with multiple turns and tempting dead ends; shortest path is verified by BFS
 * to take ~18-26 seconds at hero run speed (10 m/s), making the 30-second timer exciting and fair.
 */
export const CORN_MAZE_ROWS: readonly string[] = [
  "#.###########", // row 0  (South border; Start Arch at col=1, row=0)
  "#.........#.#", // row 1  long east run + tempting northeast dead-end branch
  "#.#######.#.#", // row 2  west dead-end branch (col 1, rows 2-5)
  "#.#.......#.#", // row 3  westward switchback
  "#.#.#######.#", // row 4
  "#.#.........#", // row 5  eastward sprint to col 11
  "###########.#", // row 6
  "#...........#", // row 7  full-width dash west to col 1
  "#.###########", // row 8
  "#.#...#.....#", // row 9  winding north chamber with pockets
  "#.#.#.#.###.#", // row 10
  "#...#...#...#", // row 11 final zig-zag to the Finish Arch
  "###########.#", // row 12 (North border; Finish Arch at col=11, row=12)
] as const;

export const CORN_MAZE_COLS = CORN_MAZE_ROWS[0]!.length;
export const CORN_MAZE_ROW_COUNT = CORN_MAZE_ROWS.length;
export const CORN_MAZE_HALF_W = (CORN_MAZE_COLS * CORN_MAZE_CELL) / 2;
export const CORN_MAZE_HALF_D = (CORN_MAZE_ROW_COUNT * CORN_MAZE_CELL) / 2;

export const START_CELL = { col: 1, row: 0 } as const;
export const FINISH_CELL = { col: 11, row: 12 } as const;

export function isWallCell(col: number, row: number): boolean {
  if (row < 0 || row >= CORN_MAZE_ROW_COUNT || col < 0 || col >= CORN_MAZE_COLS) return false;
  return CORN_MAZE_ROWS[row]![col] === "#";
}

/**
 * NUM-217: the maze is turned a quarter turn clockwise so the Start Arch faces west, toward New Town.
 * Local offsets are the old layout (row 0 / Start toward -Z). Clockwise: (lx, lz) -> (lz, -lx).
 */
export function mazeLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: CORN_MAZE_CENTER.x + lz, z: CORN_MAZE_CENTER.z - lx };
}

export function mazeWorldToLocal(x: number, z: number): { lx: number; lz: number } {
  return { lx: CORN_MAZE_CENTER.z - z, lz: x - CORN_MAZE_CENTER.x };
}

function localCell(col: number, row: number): { lx: number; lz: number } {
  return {
    lx: -CORN_MAZE_HALF_W + (col + 0.5) * CORN_MAZE_CELL,
    lz: -CORN_MAZE_HALF_D + (row + 0.5) * CORN_MAZE_CELL,
  };
}

/** World-space center (x, z) of grid cell (col, row). Row 0 is the entrance side, facing New Town. */
export function cellCenter(col: number, row: number): { x: number; z: number } {
  const c = localCell(col, row);
  return mazeLocalToWorld(c.lx, c.lz);
}

/** World-space bounding box of grid cell (col, row). A quarter turn keeps each cell axis-aligned. */
export function cellBox(col: number, row: number): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const c = localCell(col, row);
  const h = CORN_MAZE_CELL * 0.5;
  const a = mazeLocalToWorld(c.lx - h, c.lz - h);
  const b = mazeLocalToWorld(c.lx + h, c.lz + h);
  return {
    minX: Math.min(a.x, b.x),
    maxX: Math.max(a.x, b.x),
    minZ: Math.min(a.z, b.z),
    maxZ: Math.max(a.z, b.z),
  };
}

export const START_ARCH_AT = (() => {
  const c = localCell(START_CELL.col, START_CELL.row);
  return mazeLocalToWorld(c.lx, c.lz - CORN_MAZE_CELL * 0.5);
})();

export const FINISH_ARCH_AT = (() => {
  const c = localCell(FINISH_CELL.col, FINISH_CELL.row);
  return mazeLocalToWorld(c.lx, c.lz + CORN_MAZE_CELL * 0.5);
})();

/** Where the hero is placed when starting a 30-second run (right under the Start Arch, facing into the maze). */
export const MAZE_RUN_SPAWN = (() => {
  const c = localCell(START_CELL.col, START_CELL.row);
  const p = mazeLocalToWorld(c.lx, c.lz - CORN_MAZE_CELL * 0.5 + 0.6);
  return {
    x: p.x,
    z: p.z,
    yaw: -Math.PI / 2, // faces +X (east, into the maze from the west entrance)
  };
})();

/** Friendly straw-hat Farmer Barnaby stands just outside the Start Arch, greeting visitors. */
export const FARMER_AT = (() => {
  const c = localCell(START_CELL.col, START_CELL.row);
  const p = mazeLocalToWorld(c.lx - 3.2, c.lz - CORN_MAZE_CELL * 0.5 - 2.6);
  return { x: p.x, z: p.z, facing: 0.35 - Math.PI / 2 };
})();

/** Cozy farmstead fence runs flanking the entrance yard (outside the Start Arch, toward New Town). */
export const FARMSTEAD_FENCES: readonly { ax: number; az: number; bx: number; bz: number }[] = (() => {
  const c = localCell(START_CELL.col, START_CELL.row);
  const sx = c.lx;
  const sz = c.lz - CORN_MAZE_CELL * 0.5;
  const runs = [
    [sx - 8.5, sz - 5.5, sx - 8.5, sz - 0.5],
    [sx - 8.5, sz - 5.5, sx - 3.6, sz - 5.5],
    [sx + 3.2, sz - 5.5, sx + 9.5, sz - 5.5],
    [sx + 9.5, sz - 5.5, sx + 9.5, sz - 0.5],
  ] as const;
  return runs.map(([ax, az, bx, bz]) => {
    const a = mazeLocalToWorld(ax, az);
    const b = mazeLocalToWorld(bx, bz);
    return { ax: a.x, az: a.z, bx: b.x, bz: b.z };
  });
})();

/** BFS shortest path from START_CELL to FINISH_CELL (returns list of cells, or empty if disconnected). */
export function solveCornMazePath(): { col: number; row: number }[] {
  const key = (c: number, r: number) => r * CORN_MAZE_COLS + c;
  const startK = key(START_CELL.col, START_CELL.row);
  const goalK = key(FINISH_CELL.col, FINISH_CELL.row);
  const prev = new Map<number, number>();
  const q: number[] = [startK];
  prev.set(startK, -1);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur === goalK) break;
    const c = cur % CORN_MAZE_COLS;
    const r = Math.floor(cur / CORN_MAZE_COLS);
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= CORN_MAZE_COLS || nr < 0 || nr >= CORN_MAZE_ROW_COUNT) continue;
      if (isWallCell(nc, nr)) continue;
      const nk = key(nc, nr);
      if (prev.has(nk)) continue;
      prev.set(nk, cur);
      q.push(nk);
    }
  }
  if (!prev.has(goalK)) return [];
  const path: { col: number; row: number }[] = [];
  for (let k = goalK; k !== -1; k = prev.get(k)!) {
    path.push({ col: k % CORN_MAZE_COLS, row: Math.floor(k / CORN_MAZE_COLS) });
  }
  path.reverse();
  return path;
}

/** Shortest-path distance in meters and estimated solve time in seconds at hero speed. */
export function cornMazeMetrics(speedMps = CORN_MAZE_HERO_RUN_SPEED): {
  steps: number;
  distanceM: number;
  solveTimeS: number;
  turns: number;
} {
  const path = solveCornMazePath();
  if (path.length < 2) return { steps: 0, distanceM: 0, solveTimeS: Infinity, turns: 0 };
  const steps = path.length - 1;
  // Include crossing from Start Arch center into START_CELL and exiting FINISH_CELL through Finish Arch (+1 cell)
  const distanceM = (steps + 1) * CORN_MAZE_CELL;
  let turns = 0;
  for (let i = 2; i < path.length; i++) {
    const dx1 = path[i - 1]!.col - path[i - 2]!.col;
    const dz1 = path[i - 1]!.row - path[i - 2]!.row;
    const dx2 = path[i]!.col - path[i - 1]!.col;
    const dz2 = path[i]!.row - path[i - 1]!.row;
    if (dx1 !== dx2 || dz1 !== dz2) turns++;
  }
  return { steps, distanceM, solveTimeS: distanceM / speedMps, turns };
}

/** True when (x, z) is inside or immediately bordering the maze footprint. */
export function inCornMazeBounds(x: number, z: number, pad = 2.0): boolean {
  return (
    Math.abs(x - CORN_MAZE_CENTER.x) <= CORN_MAZE_HALF_W + pad &&
    Math.abs(z - CORN_MAZE_CENTER.z) <= CORN_MAZE_HALF_D + pad
  );
}

/** Keep loose decorative rocks, including their width, out of the bush maze and its exits. */
export function wildRockInBushMaze(x: number, z: number): boolean {
  return (
    Math.abs(x - CORN_MAZE_CENTER.x) <= CORN_MAZE_HALF_W + 3 &&
    Math.abs(z - CORN_MAZE_CENTER.z) <= CORN_MAZE_HALF_D + 3
  );
}

/** True when (x, z) has crossed through the Finish Arch at the north exit. */
export function reachedCornMazeFinish(x: number, z: number): boolean {
  const p = mazeWorldToLocal(x, z);
  const f = mazeWorldToLocal(FINISH_ARCH_AT.x, FINISH_ARCH_AT.z);
  return (
    Math.abs(p.lx - f.lx) <= CORN_MAZE_CELL * 0.65 &&
    p.lz >= f.lz - 0.85 &&
    p.lz <= f.lz + 2.8
  );
}

/**
 * Solid AABB-vs-circle collision against every cornstalk wall cell in the maze.
 * Returns the pushed-out { x, z } if any wall overlapped the hero circle, or null when clear.
 */

function insideWall(x: number, z: number): boolean {
  const loc = mazeWorldToLocal(x, z);
  const c = Math.floor((loc.lx + CORN_MAZE_HALF_W) / CORN_MAZE_CELL);
  const r = Math.floor((loc.lz + CORN_MAZE_HALF_D) / CORN_MAZE_CELL);
  return isWallCell(c, r);
}

export function collideCornMaze(x: number, z: number, radius = 0.52): { x: number; z: number } | null {
  if (!inCornMazeBounds(x, z, radius + 0.5)) return null;
  let px = x;
  let pz = z;
  let hit = false;
  // Determine nearby cell range to check (fast O(1) lookup, at most 3x3 cells)
  const loc = mazeWorldToLocal(px, pz);
  const localX = loc.lx + CORN_MAZE_HALF_W;
  const localZ = loc.lz + CORN_MAZE_HALF_D;
  const c0 = Math.max(0, Math.floor(localX / CORN_MAZE_CELL) - 1);
  const c1 = Math.min(CORN_MAZE_COLS - 1, Math.floor(localX / CORN_MAZE_CELL) + 1);
  const r0 = Math.max(0, Math.floor(localZ / CORN_MAZE_CELL) - 1);
  const r1 = Math.min(CORN_MAZE_ROW_COUNT - 1, Math.floor(localZ / CORN_MAZE_CELL) + 1);

  for (let pass = 0; pass < 2; pass++) {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!isWallCell(c, r)) continue;
        const b = cellBox(c, r);
        const cx = Math.max(b.minX, Math.min(b.maxX, px));
        const cz = Math.max(b.minZ, Math.min(b.maxZ, pz));
        const dx = px - cx;
        const dz = pz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          px += (dx / d) * push;
          pz += (dz / d) * push;
        } else {
          // Center is inside the wall cell: push out along nearest face
          const penL = px - b.minX;
          const penR = b.maxX - px;
          const penB = pz - b.minZ;
          const penT = b.maxZ - pz;
          const faces = [
            { pen: penL, x: b.minX - radius, z: pz },
            { pen: penR, x: b.maxX + radius, z: pz },
            { pen: penB, x: px, z: b.minZ - radius },
            { pen: penT, x: px, z: b.maxZ + radius },
          ].sort((a, b) => a.pen - b.pen);
          const openFace = faces.find((f) => !insideWall(f.x, f.z)) ?? faces[0]!;
          px = openFace.x;
          pz = openFace.z;
        }
      }
    }
  }
  return hit ? { x: px, z: pz } : null;
}

// ---- Pure timer state machine (Node-testable) ---------------------------------------------------------------
export type CornMazeState = {
  active: boolean;
  left: number;
  elapsed: number;
  outcome: "none" | "won" | "timeout" | "cancelled";
};

export function createCornMazeState(): CornMazeState {
  return { active: false, left: 0, elapsed: 0, outcome: "none" };
}

export function beginCornMazeState(st: CornMazeState): CornMazeState {
  st.active = true;
  st.left = CORN_MAZE_LIMIT_S;
  st.elapsed = 0;
  st.outcome = "none";
  return st;
}

export function cancelCornMazeState(st: CornMazeState): CornMazeState {
  if (st.active) st.outcome = "cancelled";
  st.active = false;
  st.left = 0;
  st.elapsed = 0;
  return st;
}

export function stepCornMazeState(
  st: CornMazeState,
  dt: number,
  heroX: number,
  heroZ: number,
): "running" | "won" | "timeout" | "cancelled" | "idle" {
  if (!st.active) return "idle";
  const dist = Math.hypot(heroX - CORN_MAZE_CENTER.x, heroZ - CORN_MAZE_CENTER.z);
  // Walking back out through the Start Arch ends the timed run.
  const backOut = mazeWorldToLocal(heroX, heroZ).lz < -CORN_MAZE_HALF_D - 0.6;
  if (dist > CORN_MAZE_AREA_RADIUS || backOut) {
    cancelCornMazeState(st);
    return "cancelled";
  }
  st.elapsed += dt;
  st.left = Math.max(0, CORN_MAZE_LIMIT_S - st.elapsed);
  if (reachedCornMazeFinish(heroX, heroZ) && st.elapsed <= CORN_MAZE_LIMIT_S) {
    st.active = false;
    st.outcome = "won";
    return "won";
  }
  if (st.left <= 0) {
    st.active = false;
    st.left = 0;
    st.outcome = "timeout";
    return "timeout";
  }
  return "running";
}
