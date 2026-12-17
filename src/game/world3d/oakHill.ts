/**
 * Run 471 OAK_HILL (Payton t1383u, Dec 15): Oakstead is rebuilt on a hillside south of the old green, away from where
 * the game starts. PURE MATH (no three.js / React / field.ts imports) so field.ts and the node tests can load it.
 *
 *  - The hill rises to the south (+z is north). One dirt path climbs it in four long switchbacks (A lowest, D top),
 *    joining the south road at its west end. The path is level across and only gently sloped along.
 *  - Every house stands on its own level terrace on the uphill (south) side of the path, its door facing north to the
 *    path. Each terrace is raised above the path (rock face in front, cut into the hill behind) and a short flight of
 *    wooden stairs climbs from the path to the door.
 *  - The old Oakstead houses keep their ids (doors, interiors, shops and saves), they only move here (OAK_HOUSE_AT).
 */
/** The old green's fire, wells, fountain, wagon, hay and paddock rails: gone with the town (Run 471). */
export const OLD_GREEN_DRESS = false;

export type Terrace = { id: string; x: number; z: number; w: number; d: number; x0: number; x1: number; z0: number; z1: number; seg: number };
export type Stair = { id: string; x: number; zPath: number; zTop: number; half: number };

/** Path half width (m). */
export const OAK_PATH_HALF = 2.0;
/** How far each terrace top stands above the path at its stairs (m). */
export const OAK_RISE = 3.0;
/** Stair run from the path edge to the terrace front (m). */
const STAIR_RUN = 5.6;
/** Rock skirt round each terrace: the face drops to the ground around it over this many metres. */
export const OAK_SKIRT = 1.5;

/** Village centre (for banners, the waystone, NPC moves) and the hill's footprint. */
export const OAK_HILL = { x: 140, z: -352, r: 112 };
export const OAK_HILL_TOP = 30;

const SEG_Z = [-300, -334, -368, -402];
/** The path, west end on the south road (x 8), up the hill in switchbacks. */
export const OAK_PATH: [number, number][] = [
  [10, -300],
  [200, -300],
  [222, -310],
  [222, -326],
  [200, -334],
  [70, -334],
  [48, -344],
  [48, -360],
  [70, -368],
  [200, -368],
  [222, -378],
  [222, -394],
  [200, -402],
  [92, -402],
];

/**
 * House sizes must match houseSize() in house.tsx for these ids (house.tsx reads OAK_HOUSE_SIZE).
 * Run 551 OAK_VILLAGE (NUM-92, Kal): roomier, varied houses (wide farmhouse, deep tall cottage, long cabin...). Each
 * terrace is sized to its house and stays well clear of the next path up (deepest back edge ~23 m behind its path,
 * the next path is 32 m away).
 */
const LOTS: { id: string; seg: number; x: number; w: number; d: number; ext?: number }[] = [
  { id: "farm", seg: 0, x: 74, w: 13.2, d: 11.2, ext: 11 },
  { id: "shop", seg: 0, x: 150, w: 17.0, d: 14.4 },
  { id: "oak0", seg: 1, x: 100, w: 11.6, d: 10.2 },
  { id: "ash", seg: 1, x: 164, w: 17.2, d: 15.2 },
  { id: "home", seg: 2, x: 98, w: 12.8, d: 11.0 },
  { id: "cabin", seg: 2, x: 160, w: 13.6, d: 10.0 },
  { id: "oak1", seg: 3, x: 146, w: 10.6, d: 11.4 },
];
/** Oakstead house footprints by id (w along x, d along z), for house.tsx's list and the grass veto. */
export const OAK_HOUSE_SIZE: Record<string, { w: number; d: number }> = Object.fromEntries(LOTS.map((l) => [l.id, { w: l.w, d: l.d }]));
/** Level dooryard between a house's front wall and its terrace edge (porch, flower boxes, the top of the stairs). */
export const OAK_DOORYARD = 2.2;

export const OAK_TERRACES: Terrace[] = LOTS.map((l) => {
  const front = SEG_Z[l.seg]! - OAK_PATH_HALF - STAIR_RUN;
  const z = front - OAK_DOORYARD - l.d / 2;
  const x0 = l.x - l.w / 2 - 2.4;
  const x1 = l.x + l.w / 2 + 2.4 + (l.ext ?? 0);
  const z0 = z - l.d / 2 - 2.0;
  return { id: l.id, x: l.x, z, w: l.w, d: l.d, x0, x1, z0, z1: front, seg: l.seg };
});

export const OAK_STAIRS: Stair[] = OAK_TERRACES.map((t) => ({ id: t.id, x: t.x, zPath: SEG_Z[t.seg]! - OAK_PATH_HALF + 0.2, zTop: t.z1, half: 1.25 }));

/**
 * Run 551 SOLID_STAIRS (NUM-92): the ground under every Oakstead flight is a real staircase, not a ramp. OAK_STAIR_STEPS
 * treads; each tread is level and its riser is a short steep rise at the downhill edge of its cell, so the drawn solid
 * steps (terraceStairGeom solid mode) sit exactly on the ground and boots stand flat on every step.
 */
export const OAK_STAIR_STEPS = 12;
/** Riser share of each step cell (the rest is the flat tread). */
export const OAK_RISER = 0.18;
/** 0..1 stepped lift along a flight (u: 0 at the foot, 1 at the top). */
export function oakStairLift(u: number, n = OAK_STAIR_STEPS) {
  const c = Math.max(0, Math.min(1, u)) * n;
  const k = Math.min(n - 1, Math.floor(c));
  const f = c - k;
  return (k + sm(0, OAK_RISER, f)) / n;
}

/**
 * Run 475 STONE_WALLS fix: solid rock wall blocks round each terrace front and sides. Each block covers the rock skirt
 * from the terrace edge out to its foot, so the face is a vertical rock wall all the way down and the grass skirt is
 * hidden inside it. The stair gap stays open. Same boxes drive the art (oakHillArt) and the hero's collision
 * (oakHillCollide), so nobody walks up or off a wall: the stairs are the way up.
 */
export type WallBox = { ti: number; x0: number; x1: number; z0: number; z1: number; front: boolean };
export const OAK_WALLS: WallBox[] = (() => {
  const out: WallBox[] = [];
  const out0 = OAK_SKIRT + 0.15;
  OAK_TERRACES.forEach((t, ti) => {
    const st = OAK_STAIRS[ti]!;
    const gl = st.x - st.half - 0.15;
    const gr = st.x + st.half + 0.15;
    const fz0 = t.z1 - 0.05;
    const fz1 = t.z1 + out0;
    // Front, in blocks about 2.6 m wide so the face is a little uneven.
    const run = (a: number, b: number) => {
      const n = Math.max(1, Math.round((b - a) / 2.6));
      for (let k = 0; k < n; k++) out.push({ ti, x0: a + ((b - a) * k) / n, x1: a + ((b - a) * (k + 1)) / n, z0: fz0, z1: fz1, front: true });
    };
    run(t.x0 - out0, gl);
    run(gr, t.x1 + out0);
    // Sides, from the back of the terrace to the front wall.
    const side = (a: number, b: number) => {
      const n = Math.max(1, Math.round((fz0 - t.z0) / 3));
      for (let k = 0; k < n; k++) out.push({ ti, x0: a, x1: b, z0: t.z0 + ((fz0 - t.z0) * k) / n, z1: t.z0 + ((fz0 - t.z0) * (k + 1)) / n, front: false });
    };
    side(t.x0 - out0, t.x0 + 0.05);
    side(t.x1 - 0.05, t.x1 + out0);
  });
  return out;
})();

/** Where each moved Oakstead house now stands (door faces +z, as before). */
export const OAK_HOUSE_AT: Record<string, { x: number; z: number }> = Object.fromEntries(OAK_TERRACES.map((t) => [t.id, { x: t.x, z: t.z }]));

function sm(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** The hill itself: rises from z -290 to -418, a broad top, then falls away south; soft east and west flanks. */
export function oakHillLift(x: number, z: number) {
  if (x < 0 || x > 300 || z > -270 || z < -540) return 0;
  const up = sm(-288, -418, z);
  const back = 1 - sm(-446, -520, z);
  const side = sm(10, 62, x) * (1 - sm(236, 290, x));
  return OAK_HILL_TOP * up * back * side;
}

/** Nearest point on the path centreline and the distance to it. */
export function oakPathNear(x: number, z: number): { d: number; px: number; pz: number } {
  let best = { d: Infinity, px: x, pz: z };
  for (let i = 0; i < OAK_PATH.length - 1; i++) {
    const a = OAK_PATH[i]!;
    const b = OAK_PATH[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const px = a[0] + dx * t;
    const pz = a[1] + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, px, pz };
  }
  return best;
}

/** 0..1: how much this spot belongs to the village hill (calms the wild hills around it). */
export function oakHillCalm(x: number, z: number) {
  const d = Math.hypot(x - OAK_HILL.x, z - OAK_HILL.z);
  return 1 - sm(OAK_HILL.r + 20, OAK_HILL.r + 90, d);
}

/**
 * The village ground on top of the natural ground y (which must not already hold the hill). The base level is
 * the natural ground, so the hill sits on whatever is there; path, terraces and stairs are worked out from it.
 * `nat(x, z)` gives the natural ground anywhere (used for terrace levels, cached once).
 */
let terraceY: number[] | null = null;
let terraceKey = -1;
export function oakTerraceY(i: number, nat: (x: number, z: number) => number, rev: number) {
  if (!terraceY || terraceKey !== rev) {
    terraceKey = rev;
    terraceY = OAK_TERRACES.map((t) => {
      const zp = SEG_Z[t.seg]!;
      return nat(t.x, zp) + oakHillLift(t.x, zp) + OAK_RISE;
    });
  }
  return terraceY[i]!;
}

export function oakHillGround(x: number, z: number, y: number, nat: (x: number, z: number) => number, rev: number): number {
  if (x < -10 || x > 310 || z > -260 || z < -550) return y;
  let out = y + oakHillLift(x, z);
  // Path: level across, following the hill along.
  const p = oakPathNear(x, z);
  if (p.d < OAK_PATH_HALF + 2.5) {
    const py = y + oakHillLift(p.px, p.pz);
    const k = 1 - sm(OAK_PATH_HALF - 0.2, OAK_PATH_HALF + 2.5, p.d);
    out = out + (py - out) * k;
  }
  // Terraces (level tops, rock skirt) and their stairs.
  for (let i = 0; i < OAK_TERRACES.length; i++) {
    const t = OAK_TERRACES[i]!;
    if (x < t.x0 - OAK_SKIRT || x > t.x1 + OAK_SKIRT || z < t.z0 - OAK_SKIRT || z > t.z1 + OAK_SKIRT + 0.2) {
      const s = OAK_STAIRS[i]!;
      if (Math.abs(x - s.x) > s.half + 0.4 || z > s.zPath + 0.6 || z < s.zTop - 0.2) continue;
    }
    const T = oakTerraceY(i, nat, rev);
    const s = OAK_STAIRS[i]!;
    if (Math.abs(x - s.x) <= s.half + 0.4 && z <= s.zPath + 0.6 && z >= s.zTop - 0.2) {
      // Run 551: the foot level is fixed per flight (natural ground at the foot), so every tread is truly level.
      const py = nat(s.x, s.zPath + OAK_PATH_HALF - 0.2) + oakHillLift(s.x, s.zPath + OAK_PATH_HALF - 0.2);
      const u = Math.max(0, Math.min(1, (s.zPath - z) / (s.zPath - s.zTop)));
      const sy = py + (T - py) * oakStairLift(u);
      const side = 1 - sm(s.half, s.half + 0.4, Math.abs(x - s.x));
      out = out + (sy - out) * side;
      continue;
    }
    const dx = Math.max(0, t.x0 - x, x - t.x1);
    const dz = Math.max(0, t.z0 - z, z - t.z1);
    const d = Math.hypot(dx, dz);
    if (d <= 0) return T;
    const k = 1 - sm(0, OAK_SKIRT, d);
    out = out + (T - out) * k;
  }
  return out;
}

/**
 * Run 551 GRASS_VETO (NUM-92): true on Oakstead's built ground, where no grass blade may stand: every stair flight (and
 * its cheeks), each house footprint plus its porch / doorway / flower-box strip, and the dirt village path.
 */
export function oakArchBlock(x: number, z: number): boolean {
  if (x < -6 || x > 240 || z > -290 || z < -440) return false;
  for (const s of OAK_STAIRS) if (Math.abs(x - s.x) < s.half + 0.55 && z <= s.zPath + 1.0 && z >= s.zTop - 0.5) return true;
  for (const t of OAK_TERRACES) {
    const sz = OAK_HOUSE_SIZE[t.id]!;
    if (Math.abs(x - t.x) < sz.w / 2 + 0.9 && z > t.z - sz.d / 2 - 0.6 && z < t.z1 + 0.2) return true;
  }
  return oakPathNear(x, z).d < OAK_PATH_HALF + 0.35;
}

/** Where the old green's outdoor folk stand now: along the downhill edge of the path, a few metres apart. */
export const OAK_NPC_SLOTS: { x: number; z: number; facing: number }[] = (() => {
  const out: { x: number; z: number; facing: number }[] = [];
  const xs = [36, 52, 92, 118, 132, 176, 186, 64, 82, 120, 138, 182, 76, 112, 128, 174, 188, 106, 134, 168];
  SEG_Z.forEach((z, i) => {
    for (const x of xs) {
      if (i === 3 && (x < 96 || x > 196)) continue;
      // Not right in front of a stair.
      if (OAK_STAIRS.some((s) => Math.abs(s.x - x) < 3.2 && Math.abs(s.zPath + OAK_PATH_HALF - 0.2 - z) < 1)) continue;
      out.push({ x, z: z + OAK_PATH_HALF * 0.55, facing: Math.PI });
    }
  });
  // Mix the rows so neighbours in the old list do not all end up on one switchback.
  const mixed: typeof out = [];
  for (let k = 0; k < out.length; k++) mixed.push(out[(k * 7) % out.length]!);
  return mixed;
})();

/** The old green the folk used to stand round, and how far out they count as town folk. */
export const OLD_GREEN = { x: 2, z: -96, r: 62 };
/** Ids that stay where they are (home wood, the far ends of the old town, the field). */
const STAY = new Set(["gran", "bram", "sela", "lila", "gil", "mae", "lark", "hal", "maple", "well", "pell", "mill-man", "ink", "loft-note"]);

/**
 * Move one villager to the hill: indoor folk move with their house, outdoor folk from the old green get a spot on
 * the village path (stable by their order in the list). Anything else is returned unchanged.
 */
export function oakMoveNpc<T extends { id: string; x: number; z: number; world?: string; indoor?: string; facing?: number }>(
  n: T,
  moved: Record<string, { dx: number; dz: number }>,
  order: number,
): T {
  if ((n.world ?? "meadow") !== "meadow" || STAY.has(n.id)) return n;
  if (n.indoor) {
    const m = moved[n.indoor];
    return m ? { ...n, x: n.x + m.dx, z: n.z + m.dz } : n;
  }
  if (Math.hypot(n.x - OLD_GREEN.x, n.z - OLD_GREEN.z) > OLD_GREEN.r) return n;
  const s = OAK_NPC_SLOTS[order % OAK_NPC_SLOTS.length]!;
  return { ...n, x: s.x, z: s.z, facing: s.facing };
}

/**
 * A hill villager's errand: anywhere off the hill (the old green's well, fountain, stall...) becomes a spot further
 * along their own switchback, so they stroll along the path instead of cutting across terraces. Others unchanged.
 */
export function oakErrand(spot: { x: number; z: number } | null, homeX: number, homeZ: number, id: string, hour: number) {
  if (!spot) return spot;
  if (Math.hypot(homeX - OAK_HILL.x, homeZ - OAK_HILL.z) > OAK_HILL.r) return spot;
  if (Math.hypot(spot.x - OAK_HILL.x, spot.z - OAK_HILL.z) < OAK_HILL.r) return spot;
  let row = SEG_Z[0]!;
  for (const z of SEG_Z) if (Math.abs(homeZ - (z + OAK_PATH_HALF * 0.55)) < Math.abs(homeZ - (row + OAK_PATH_HALF * 0.55))) row = z;
  const n = (id.charCodeAt(0) * 31 + id.length * 17 + hour * 13) % 100;
  const lo = row === SEG_Z[3] ? 100 : 40;
  return { x: lo + ((190 - lo) * n) / 100, z: row + OAK_PATH_HALF * 0.55 };
}

/** Props moved up the hill with the town (Run 471). */
export const OAK_WELL = { x: 56, z: -352 };
export const OAK_FIRE = { x: 209, z: -317 };
export const OAK_SIGN = { x: 14, z: -296.6 };
/** The horse and sheep paddock: level natural ground at the foot of the hill, just off the south road. */
export const OAK_PADDOCK = { x: 44, z: -268 };
/** The "oakstead" teleport stone, at the foot of the hill beside the path's first corner. */
export const OAK_WAYSTONE = { x: 26, z: -293.5 };

/**
 * Run 551 SOLID_STAIRS: the drawn ground is a 1.5 m grid, so over a flight it interpolates into a smooth ramp that
 * buries the solid steps (up to ~0.3 m above them). Terrain vertices inside a flight (plus one grid cell, so every
 * triangle crossing it drops) sink well below the steps; the closed step blocks and their side boards fill the gap.
 */
export function oakStairSink(x: number, z: number): boolean {
  if (x < -6 || x > 240 || z > -295 || z < -415) return false;
  for (const s of OAK_STAIRS) if (Math.abs(x - s.x) <= s.half + 0.2 + 1.5 && z <= s.zPath + 0.4 + 1.5 && z >= s.zTop - 0.3 - 1.5) return true;
  return false;
}
