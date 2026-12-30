/** NUM-207: short mown-grass paths cut through Farmer Barnaby's bush maze. Painted by the terrain itself, so it cannot float or z-fight. */
import * as THREE from "three";
import {
  CORN_MAZE_CELL, CORN_MAZE_CENTER, CORN_MAZE_COLS, CORN_MAZE_HALF_D, CORN_MAZE_HALF_W,
  CORN_MAZE_ROW_COUNT, isWallCell, mazeWorldToLocal,
} from "./cornMazeRules";

const MARGIN = 3;
const START_LOCAL = { lx: -CORN_MAZE_HALF_W + (1 + 0.5) * CORN_MAZE_CELL, lz: -CORN_MAZE_HALF_D };
const FINISH_LOCAL = { lx: -CORN_MAZE_HALF_W + (11 + 0.5) * CORN_MAZE_CELL, lz: CORN_MAZE_HALF_D };
export const BUSH_MAZE_FLOOR_RECT = {
  x0: CORN_MAZE_CENTER.x - CORN_MAZE_HALF_W - MARGIN,
  z0: CORN_MAZE_CENTER.z - CORN_MAZE_HALF_D - MARGIN,
  w: CORN_MAZE_HALF_W * 2 + MARGIN * 2,
  d: CORN_MAZE_HALF_D * 2 + MARGIN * 2,
};

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Distance-like value: positive in the open lane, negative under or beyond the walls. */
function laneDepth(x: number, z: number): number {
  const loc = mazeWorldToLocal(x, z);
  const lx = loc.lx + CORN_MAZE_HALF_W;
  const lz = loc.lz + CORN_MAZE_HALF_D;
  let best = 0;

  // Nearest open cell, checking the surrounding 3x3 cells.
  const c0 = Math.floor(lx / CORN_MAZE_CELL), r0 = Math.floor(lz / CORN_MAZE_CELL);
  let outside = Infinity;
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
    if (r < 0 || r >= CORN_MAZE_ROW_COUNT || c < 0 || c >= CORN_MAZE_COLS || isWallCell(c, r)) continue;
    const dx = Math.max(c * CORN_MAZE_CELL - lx, 0, lx - (c + 1) * CORN_MAZE_CELL);
    const dz = Math.max(r * CORN_MAZE_CELL - lz, 0, lz - (r + 1) * CORN_MAZE_CELL);
    outside = Math.min(outside, Math.hypot(dx, dz));
  }

  // Short worn approaches leading through both arches.
  for (let gate = 0; gate < 2; gate++) {
    const atW = gate === 0 ? START_LOCAL : FINISH_LOCAL;
    const along = gate === 0 ? atW.lz - loc.lz : loc.lz - atW.lz;
    if (along >= 0 && along <= 2.8) {
      const half = CORN_MAZE_CELL * 0.5;
      const cross = Math.abs(loc.lx - atW.lx);
      const depth = Math.min(half - cross, 2.8 - along);
      best = Math.max(best, depth);
      if (depth < 0) outside = Math.min(outside, Math.max(cross - half, along - 2.8));
      else outside = 0;
    }
  }

  if (c0 >= 0 && c0 < CORN_MAZE_COLS && r0 >= 0 && r0 < CORN_MAZE_ROW_COUNT && !isWallCell(c0, r0)) {
    let inner = CORN_MAZE_CELL;
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      const insideMaze = r >= 0 && r < CORN_MAZE_ROW_COUNT && c >= 0 && c < CORN_MAZE_COLS;
      if (insideMaze && !isWallCell(c, r)) continue;
      // The two gates continue into the approach paths.
      if (c === c0 && ((gateOpen(c0, r0) === 1 && r === -1) || (gateOpen(c0, r0) === 2 && r === CORN_MAZE_ROW_COUNT))) continue;
      if (!insideMaze && ((gateOpen(c0, r0) !== 0))) continue;
      const dx = Math.max(c * CORN_MAZE_CELL - lx, 0, lx - (c + 1) * CORN_MAZE_CELL);
      const dz = Math.max(r * CORN_MAZE_CELL - lz, 0, lz - (r + 1) * CORN_MAZE_CELL);
      inner = Math.min(inner, Math.hypot(dx, dz));
    }
    return Math.max(inner, best);
  }
  if (best > 0) return best;
  return Number.isFinite(outside) ? -outside : -2;
}

function gateOpen(c: number, r: number): number {
  if (r === 0 && !isWallCell(c, r)) return 1;
  if (r === CORN_MAZE_ROW_COUNT - 1 && !isWallCell(c, r)) return 2;
  return 0;
}

/** 0 = surrounding grass, 1 = short pale mown grass of the cut paths. */
export function bushMazeMown(x: number, z: number): number {
  const q = BUSH_MAZE_FLOOR_RECT;
  if (x <= q.x0 || z <= q.z0 || x >= q.x0 + q.w || z >= q.z0 + q.d) return 0;
  const depth = laneDepth(x, z);
  const wobble =
    Math.sin(x * 1.71 + Math.sin(z * 1.13) * 1.7) * 0.17 +
    Math.sin(z * 2.37 + x * 0.63) * 0.12 +
    Math.sin((x - z) * 4.1) * 0.06;
  // Fade just under the bush so the soft edge is visible beside it, and continue underneath it.
  return smooth(-0.72, 0.18, depth + wobble);
}

let texture: THREE.DataTexture | null = null;
export function bushMazeFloorTexture() {
  if (texture) return texture;
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const q = BUSH_MAZE_FLOOR_RECT;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = q.x0 + ((i + 0.5) / n) * q.w;
    const z = q.z0 + ((j + 0.5) / n) * q.d;
    const v = Math.round(bushMazeMown(x, z) * 255);
    const k = (j * n + i) * 4;
    data[k] = v; data[k + 1] = v; data[k + 2] = v; data[k + 3] = 255;
  }
  texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
