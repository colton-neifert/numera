/** Night Grave (and other dark dungeon) room props: one layout shared by the renderer and collision. */
import { STYLED } from "./dungeonStyles";
import type { WorldId } from "../types";
import { DUNGEON_ROOM, dungeonRoomCount, roomZ } from "./dungeonLayout";

export function darkWorld(worldId: WorldId) {
  return worldId === "grave" || worldId === "spire" || worldId === "echo" || worldId === "vault" || worldId === "tower";
}

export function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export type DarkCol = { x: number; z: number; h: number; broken: boolean; fall: number; seed: number };
export type DarkLayout = {
  cols: DarkCol[];
  graves: { x: number; z: number; seed: number }[];
  roots: { x: number; z: number; dir: number; seed: number }[];
  fungus: { x: number; z: number; seed: number }[];
};

/** Columns stand in two rows at |x| = COL_X, so the 96 m hall reads as a ~50 m nave with dark aisles. */
export const COL_X = 25;
export const COL_R = 0.9;
export const GRAVE_R = 0.42;
export const DRUM_R = 0.5;

const cache = new Map<string, DarkLayout>();

export function darkRoomLayout(worldId: WorldId, i: number): DarkLayout {
  const key = `${worldId}:${i}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const z = roomZ(i);
  const graves = worldId === "grave";
  const out: DarkLayout = { cols: [], graves: [], roots: [], fungus: [] };
  if (i === 0) {
    // Entry room is short (z 8.4..28.4).
    if (graves) {
      out.graves.push({ x: 13.5, z: 24, seed: 5 }, { x: 16.2, z: 23.2, seed: 6 }, { x: 14.8, z: 20.6, seed: 7 });
    }
    out.roots.push({ x: -10, z: 26.8, dir: -1, seed: 3 });
    out.fungus.push({ x: 12.4, z: 21.5, seed: 4 }, { x: -11.5, z: 25.5, seed: 2 });
    cache.set(key, out);
    return out;
  }
  // roomZ sits near the far wall; the room runs from z-7.6 back to z+56.4.
  const m = z + 24;
  const side = i % 2 ? 1 : -1;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const seed = i * 13 + k * 3 + (s > 0 ? 1 : 0);
      const broken = hash(seed) < 0.45;
      out.cols.push({ x: s * COL_X, z: m - 20 + k * 10, h: broken ? 1.3 + hash(seed + 7) * 2.4 : 7.2, broken, fall: broken ? s : 0, seed });
    }
  }
  if (graves) {
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 3; c++) {
        const seed = i * 17 + r * 3 + c;
        out.graves.push({ x: -side * (19.5 + c * 1.9 + (hash(seed) - 0.5) * 0.4), z: m + 6 + r * 2.7 + (hash(seed + 3) - 0.5) * 0.5, seed });
      }
  }
  out.roots.push({ x: side * (COL_X - 0.7), z: m + 4.6, dir: -side, seed: i * 3 + 1 }, { x: -side * (COL_X - 0.7), z: m - 15.4, dir: side, seed: i * 3 + 2 });
  out.fungus.push(
    { x: side * (COL_X - 1.4), z: m - 9.2, seed: i * 7 + 1 },
    { x: -side * (COL_X - 1.4), z: m + 10.8, seed: i * 7 + 2 },
    { x: -side * 21.5, z: m + 4.4, seed: i * 7 + 3 },
  );
  cache.set(key, out);
  return out;
}

function pushCircle(x: number, z: number, cx: number, cz: number, r: number) {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r) return null;
  if (d < 1e-4) return { x: cx + r, z };
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}

/** Solid columns, fallen drums and gravestones. Fungus and roots stay walk-through. */
export function collideDarkProps(worldId: WorldId, x: number, z: number, rad = 0.42): { x: number; z: number } | null {
  // Run 39: styled temples draw their own architecture (their walls collide via dungeonWalls), not these props.
  if (!darkWorld(worldId) || STYLED.includes(worldId)) return null;
  const n = dungeonRoomCount(worldId);
  if (!n) return null;
  // Only the room you are in (and its neighbours) can touch you.
  const i0 = Math.max(0, Math.min(n - 1, Math.round((16 + 24 - z) / DUNGEON_ROOM)));
  let nx = x;
  let nz = z;
  let hit = false;
  for (let i = Math.max(0, i0 - 1); i <= Math.min(n - 1, i0 + 1); i++) {
    const L = darkRoomLayout(worldId, i);
    const test = (cx: number, cz: number, r: number) => {
      const p = pushCircle(nx, nz, cx, cz, r + rad);
      if (p) {
        nx = p.x;
        nz = p.z;
        hit = true;
      }
    };
    for (const c of L.cols) {
      test(c.x, c.z, COL_R);
      if (c.fall) {
        test(c.x + c.fall * 1.8, c.z - 0.4, DRUM_R);
        test(c.x + c.fall * 1.8, c.z + 0.4, DRUM_R);
      }
    }
    for (const g of L.graves) test(g.x, g.z, GRAVE_R);
  }
  return hit ? { x: nx, z: nz } : null;
}
