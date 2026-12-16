/**
 * Run 475 SITE_HILLS (Kal, stage 3 of the hillside villages): the three-cottage far towns (Hearth town "village",
 * Oddwick "magic", the quiet street "haunt") get Oakstead's hillside look. PURE MATH (no three.js / React / field.ts)
 * so field.ts, house lists and node tests can load it.
 *
 * Each town sits on a small hill that rises behind it (-z, houses face +z). One dirt path runs across the foot of the
 * hill (row 0), turns up a long ramp at one end and comes back higher up (row 1). Every cottage stands on its own level
 * terrace on the uphill side of a row, with a rock wall face and a short wooden stair up from the path to its door.
 * Sizes differ per house so every cottage looks different. Layout is in metres from the site origin.
 *
 * ORIGINS must match SITES in greatSites.ts (checked by scripts/sitehill-475.test.mjs).
 */
export type { HillKind } from "./townHouseList";
import { HILL_ON, HILL_PATH_HALF, hillHouses, type HillKind } from "./townHouseList";
export { HILL_ON, hillHouses, HILL_PATH_HALF };
export type HillTerrace = { kind: HillKind; i: number; x: number; z: number; w: number; d: number; h: number; x0: number; x1: number; z0: number; z1: number; row: number };
export type HillStair = { kind: HillKind; i: number; x: number; zPath: number; zTop: number; half: number };
export type HillWall = { kind: HillKind; ti: number; x0: number; x1: number; z0: number; z1: number; front: boolean };

/** Site origins (world m), same as SITES (spot()) for these kinds. */
export const HILL_ORIGINS: Record<HillKind, { x: number; z: number }> = {
  village: { x: 66.57353272576444, z: 535.8805508137159 },
  magic: { x: -497.37293676155804, z: -210.28590484667117 },
  haunt: { x: -478.1282645862461, z: -511.2664301553004 },
};
/** Which towns are built on their hill so far (one site at a time). */

export const HILL_RISE = 2.2;
export const HILL_SKIRT = 1.2;
const ROW_Z = [6, -12] as const;
/** How tall the hill is at the back row (m). */
const HILL_H: Record<HillKind, number> = { village: 7.5, magic: 7.0, haunt: 8.0 };
/** The ramp end: +1 east, -1 west (Oddwick is mirrored). */
const SIDE: Record<HillKind, number> = { village: 1, magic: -1, haunt: 1 };

export const HILL_KINDS: HillKind[] = ["village", "magic", "haunt"];

/** Path centreline (local) for a kind. */
export function hillPath(kind: HillKind): [number, number][] {
  const s = SIDE[kind];
  const pts: [number, number][] = [
    [-28, 6],
    [20, 6],
    [29, 1.5],
    [29, -7.5],
    [20, -12],
    [-16, -12],
  ];
  return pts.map(([x, z]) => [x * s, z]);
}

function terracesOf(kind: HillKind): HillTerrace[] {
  const o = HILL_ORIGINS[kind];
  return hillHouses(kind).map((h) => {
    const x = o.x + h.lx;
    const z = o.z + h.lz;
    return { kind, i: h.i, x, z, w: h.w, d: h.d, h: h.h, x0: x - h.w / 2 - 1.6, x1: x + h.w / 2 + 1.6, z0: z - h.d / 2 - 1.4, z1: o.z + h.front, row: h.row };
  });
}

export const HILL_TERRACES: HillTerrace[] = HILL_KINDS.flatMap(terracesOf);
export const HILL_STAIRS: HillStair[] = HILL_TERRACES.map((t) => ({ kind: t.kind, i: t.i, x: t.x, zPath: HILL_ORIGINS[t.kind].z + ROW_Z[t.row as 0 | 1] - HILL_PATH_HALF + 0.2, zTop: t.z1, half: 1.05 }));

/** Rock wall blocks round each terrace front and sides (stair gap open), covering the skirt to its foot. */
export const HILL_WALLS: HillWall[] = (() => {
  const out: HillWall[] = [];
  const o0 = HILL_SKIRT + 0.15;
  HILL_TERRACES.forEach((t, ti) => {
    const st = HILL_STAIRS[ti]!;
    const gl = st.x - st.half - 0.15;
    const gr = st.x + st.half + 0.15;
    const fz0 = t.z1 - 0.05;
    const fz1 = t.z1 + o0;
    const run = (a: number, b: number) => {
      const n = Math.max(1, Math.round((b - a) / 2.4));
      for (let k = 0; k < n; k++) out.push({ kind: t.kind, ti, x0: a + ((b - a) * k) / n, x1: a + ((b - a) * (k + 1)) / n, z0: fz0, z1: fz1, front: true });
    };
    run(t.x0 - o0, gl);
    run(gr, t.x1 + o0);
    const side = (a: number, b: number) => {
      const n = Math.max(1, Math.round((fz0 - t.z0) / 2.8));
      for (let k = 0; k < n; k++) out.push({ kind: t.kind, ti, x0: a, x1: b, z0: t.z0 + ((fz0 - t.z0) * k) / n, z1: t.z0 + ((fz0 - t.z0) * (k + 1)) / n, front: false });
    };
    side(t.x0 - o0, t.x0 + 0.05);
    side(t.x1 - 0.05, t.x1 + o0);
  });
  return out;
})();

function sm(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** Which hill (if any) a world point is near: quick box test. */
function hillAt(x: number, z: number): HillKind | null {
  for (const k of HILL_KINDS) {
    if (!HILL_ON[k]) continue;
    const o = HILL_ORIGINS[k];
    if (Math.abs(x - o.x) < 62 && z - o.z < 30 && z - o.z > -72) return k;
  }
  return null;
}

/** The hill itself (local): rises from the front row to the back row, a broad top, soft flanks. */
export function hillLift(kind: HillKind, lx: number, lz: number) {
  const up = sm(10, -16, lz);
  const back = 1 - sm(-36, -64, lz);
  const side = 1 - sm(30, 56, Math.abs(lx));
  return HILL_H[kind] * up * back * side;
}

/** 0..1: how much this spot belongs to a town hill (calms wild bumps there). */
export function siteHillCalm(x: number, z: number) {
  let best = 0;
  for (const k of HILL_KINDS) {
    if (!HILL_ON[k]) continue;
    const o = HILL_ORIGINS[k];
    const d = Math.hypot(x - o.x, (z - o.z + 8) * 0.9);
    best = Math.max(best, 1 - sm(46, 80, d));
  }
  return best;
}

function pathNear(kind: HillKind, lx: number, lz: number) {
  const P = hillPath(kind);
  let best = { d: Infinity, px: lx, pz: lz };
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i]!;
    const b = P[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((lx - a[0]) * dx + (lz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const px = a[0] + dx * t;
    const pz = a[1] + dz * t;
    const d = Math.hypot(lx - px, lz - pz);
    if (d < best.d) best = { d, px, pz };
  }
  return best;
}

/** Distance (m) from a world point to its town's path centreline (Infinity off the hills). */
export function siteHillPathD(x: number, z: number) {
  const k = hillAt(x, z);
  if (!k) return Infinity;
  const o = HILL_ORIGINS[k];
  return pathNear(k, x - o.x, z - o.z).d;
}

let tY: number[] | null = null;
let tKey = -1;
export function hillTerraceY(ti: number, nat: (x: number, z: number) => number, rev: number) {
  if (!tY || tKey !== rev) {
    tKey = rev;
    tY = HILL_TERRACES.map((t) => {
      const o = HILL_ORIGINS[t.kind];
      const zp = o.z + ROW_Z[t.row as 0 | 1];
      return nat(t.x, zp) + hillLift(t.kind, t.x - o.x, ROW_Z[t.row as 0 | 1]) + HILL_RISE;
    });
  }
  return tY[ti]!;
}

/** The town hill ground on top of the natural ground y. Same scheme as oakHillGround. */
export function siteHillGround(x: number, z: number, y: number, nat: (x: number, z: number) => number, rev: number): number {
  const k = hillAt(x, z);
  if (!k) return y;
  const o = HILL_ORIGINS[k];
  const lx = x - o.x;
  const lz = z - o.z;
  let out = y + hillLift(k, lx, lz);
  const p = pathNear(k, lx, lz);
  if (p.d < HILL_PATH_HALF + 2.5) {
    const py = y + hillLift(k, p.px, p.pz);
    const kk = 1 - sm(HILL_PATH_HALF - 0.2, HILL_PATH_HALF + 2.5, p.d);
    out = out + (py - out) * kk;
  }
  for (let i = 0; i < HILL_TERRACES.length; i++) {
    const t = HILL_TERRACES[i]!;
    if (t.kind !== k) continue;
    const s = HILL_STAIRS[i]!;
    const onStair = Math.abs(x - s.x) <= s.half + 0.4 && z <= s.zPath + 0.6 && z >= s.zTop - 0.2;
    if (!onStair && (x < t.x0 - HILL_SKIRT || x > t.x1 + HILL_SKIRT || z < t.z0 - HILL_SKIRT || z > t.z1 + HILL_SKIRT + 0.2)) continue;
    const T = hillTerraceY(i, nat, rev);
    if (onStair) {
      const py = y + hillLift(k, s.x - o.x, s.zPath + HILL_PATH_HALF - 0.2 - o.z);
      const u = Math.max(0, Math.min(1, (s.zPath - z) / (s.zPath - s.zTop)));
      const sy = py + (T - py) * u;
      const side = 1 - sm(s.half, s.half + 0.4, Math.abs(x - s.x));
      out = out + (sy - out) * side;
      continue;
    }
    const dx = Math.max(0, t.x0 - x, x - t.x1);
    const dz = Math.max(0, t.z0 - z, z - t.z1);
    const d = Math.hypot(dx, dz);
    if (d <= 0) return T;
    const kk = 1 - sm(0, HILL_SKIRT, d);
    out = out + (T - out) * kk;
  }
  return out;
}

/** Push out of a terrace wall block (plus the walker's radius). */
export function collideSiteHill(nx: number, nz: number, r = 0.3): { x: number; z: number } | null {
  const k = hillAt(nx, nz);
  if (!k) return null;
  for (const w of HILL_WALLS) {
    if (w.kind !== k) continue;
    const x0 = w.x0 - r, x1 = w.x1 + r, z0 = w.z0 - r, z1 = w.z1 + r;
    if (nx <= x0 || nx >= x1 || nz <= z0 || nz >= z1) continue;
    const dl = nx - x0, dr = x1 - nx, dn = nz - z0, ds = z1 - nz;
    const m = Math.min(dl, dr, dn, ds);
    if (m === dl) return { x: x0, z: nz };
    if (m === dr) return { x: x1, z: nz };
    if (m === dn) return { x: nx, z: z0 };
    return { x: nx, z: z1 };
  }
  return null;
}

/** Where a town's folk stand: on the front row of the path (local), clear of the stairs. */
export function hillFolkSpots(kind: HillKind): { lx: number; lz: number; yaw: number }[] {
  const s = SIDE[kind];
  return [
    { lx: -16 * s, lz: ROW_Z[0] + 0.7, yaw: 0.4 },
    { lx: -1.5 * s, lz: ROW_Z[0] + 0.9, yaw: -0.3 },
    { lx: 13 * s, lz: ROW_Z[0] + 0.6, yaw: 0.2 },
  ];
}
