/**
 * NUM-185 NEW TOWN: land, houses and paths of the big new town east of the long east road.
 * Kal (Dec 29): "I want another town with another name that's even bigger than Oakstead. And it should just have a
 * few scattered houses. And there can be people playing games." "all houses to be bigger and different shapes."
 *
 * Pure data + maths (no three.js / React), so the node tests and the knee ball branch can load it.
 * Site centre (300, 460): dry and flat. The long east road runs about 75 m west (x ~ 225).
 */

/** Placeholder name: Kal will pick the real name. Change it here only. */
export const TOWN_NAME = "New Town";

export const NEW_TOWN = { x: 300, z: 460, rx: 130, rz: 126 } as const;
/** Oakstead is the hill village (oakHill.ts OAK_HILL, r 112). */
export const OAKSTEAD_AREA = { rx: 112, rz: 112 } as const;

export function townArea() {
  return Math.PI * NEW_TOWN.rx * NEW_TOWN.rz;
}
export function oaksteadArea() {
  return Math.PI * OAKSTEAD_AREA.rx * OAKSTEAD_AREA.rz;
}
export function inTown(x: number, z: number, pad = 0) {
  const dx = (x - NEW_TOWN.x) / (NEW_TOWN.rx + pad);
  const dz = (z - NEW_TOWN.z) / (NEW_TOWN.rz + pad);
  return dx * dx + dz * dz <= 1;
}

export type DoorSide = "+z" | "-z" | "+x" | "-x";
export type HouseShape = "lshape" | "twostorey" | "longlow" | "tower" | "porch" | "barn" | "wide" | "cross";

/** Yaw that puts the front door on the given side (faceDir: +z at yaw 0, +x at PI/2). Never 0: see yawFor. */
export function yawFor(side: DoorSide) {
  // kit "town" houses with a truthy yaw skip house.tsx's plain box collision, so the town's own shape-aware
  // collision (collideNewTown) is the only one. 2*PI faces +z exactly like 0.
  if (side === "+z") return Math.PI * 2;
  if (side === "-z") return Math.PI;
  if (side === "+x") return Math.PI / 2;
  return -Math.PI / 2;
}
export function sideDir(side: DoorSide) {
  if (side === "+z") return { x: 0, z: 1 };
  if (side === "-z") return { x: 0, z: -1 };
  if (side === "+x") return { x: 1, z: 0 };
  return { x: -1, z: 0 };
}

export type TownHouse = {
  id: string;
  name: string;
  shape: HouseShape;
  x: number;
  z: number;
  /** Footprint of the main block (w along x, d along z), metres. */
  w: number;
  d: number;
  /** Wall height to the eaves. */
  h: number;
  door: DoorSide;
  wall: string;
  roof: string;
};

/** Door opening height (m). */
export const DOOR_H = 2.2;
export const DOOR_W = 1.5;

/**
 * Eight big scattered houses, each a different shape, about 1.5-2x Oakstead's houses
 * (Oakstead footprints are about 11-17 m by 10-15 m).
 */
export const TOWN_HOUSES: TownHouse[] = [
  { id: "nt-lshape", name: "Grandpa and Mom's House", shape: "lshape", x: 262, z: 404, w: 24, d: 15, h: 4.6, door: "+z", wall: "#efe3c8", roof: "#9a4a34" },
  { id: "nt-tall", name: "Tall house", shape: "twostorey", x: 290, z: 384, w: 18, d: 16, h: 8.2, door: "+z", wall: "#e6dcc6", roof: "#5d6b78" },
  { id: "nt-long", name: "Long low house", shape: "longlow", x: 372, z: 432, w: 30, d: 13, h: 4.0, door: "-x", wall: "#efe3c8", roof: "#8a5a36" },
  { id: "nt-tower", name: "Round tower house", shape: "tower", x: 250, z: 470, w: 16, d: 16, h: 11, door: "+x", wall: "#b9b3a6", roof: "#4f5f6e" },
  { id: "nt-porch", name: "Porch house", shape: "porch", x: 262, z: 528, w: 22, d: 16, h: 4.8, door: "-z", wall: "#f1e6cc", roof: "#7a4a32" },
  { id: "nt-barn", name: "Barn house", shape: "barn", x: 336, z: 536, w: 20, d: 26, h: 5.2, door: "-z", wall: "#9c4a34", roof: "#5a4636" },
  { id: "nt-wide", name: "Wide stone house", shape: "wide", x: 392, z: 492, w: 24, d: 18, h: 5.0, door: "-x", wall: "#c4bcaa", roof: "#6e5a48" },
  { id: "nt-cross", name: "Cross house", shape: "cross", x: 318, z: 470, w: 18, d: 18, h: 5.0, door: "-x", wall: "#eadfc4", roof: "#8c4a3a" },
  // NUM-254: five more homes for shared households around the village.
  { id: "nt-sage", name: "Sage cottage", shape: "longlow", x: 338, z: 433, w: 18, d: 12, h: 3.8, door: "+x", wall: "#91b786", roof: "#4f6b4a" },
  { id: "nt-blue", name: "Blue two-storey house", shape: "twostorey", x: 409, z: 433, w: 17, d: 15, h: 7.6, door: "-x", wall: "#83afd0", roof: "#405a7a" },
  { id: "nt-rose", name: "Rose family house", shape: "wide", x: 341, z: 482, w: 20, d: 16, h: 4.8, door: "+x", wall: "#d99580", roof: "#a64b3c" },
  { id: "nt-gold", name: "Golden south house", shape: "wide", x: 302, z: 532, w: 17, d: 19, h: 5.6, door: "-z", wall: "#dfbc68", roof: "#6d465e" },
  { id: "nt-lilac", name: "Lilac family house", shape: "lshape", x: 389, z: 530, w: 22, d: 14, h: 4.5, door: "-z", wall: "#b29fc9", roof: "#b1763d" },
];

export type Box = { x0: number; x1: number; z0: number; z1: number };

/** Solid wall boxes of a house in world space (axis-aligned). Extra wings make the shapes. */
export function houseBoxes(h: TownHouse): Box[] {
  const hw = h.w / 2;
  const hd = h.d / 2;
  const main = { x0: h.x - hw, x1: h.x + hw, z0: h.z - hd, z1: h.z + hd };
  if (h.shape === "lshape") {
    // wing off the back-right corner
    return [main, { x0: h.x + hw - 9, x1: h.x + hw, z0: h.z - hd - 11, z1: h.z - hd }];
  }
  if (h.shape === "cross") {
    return [main, { x0: h.x - 5, x1: h.x + 5, z0: h.z - hd - 6, z1: h.z + hd + 6 }];
  }
  return [main];
}

/** Bounding box of the whole house including wings. */
export function houseBounds(h: TownHouse): Box {
  const bs = houseBoxes(h);
  return {
    x0: Math.min(...bs.map((b) => b.x0)),
    x1: Math.max(...bs.map((b) => b.x1)),
    z0: Math.min(...bs.map((b) => b.z0)),
    z1: Math.max(...bs.map((b) => b.z1)),
  };
}

/** Where the front door is, on the outside of the main block. */
export function doorSpot(h: TownHouse) {
  const f = sideDir(h.door);
  const half = f.x !== 0 ? h.w / 2 : h.d / 2;
  return { x: h.x + f.x * half, z: h.z + f.z * half };
}

/** NUM-236: the hero's family home in New Town. New games and home respawns start outside its front door. */
export const HERO_HOME_HOUSE = TOWN_HOUSES.find((h) => h.id === "nt-lshape")!;
export const HERO_HOME_SPAWN = (() => {
  const d = doorSpot(HERO_HOME_HOUSE);
  const f = sideDir(HERO_HOME_HOUSE.door);
  const x = d.x + f.x * 3.5;
  const z = d.z + f.z * 3.5;
  return { x, z, yaw: Math.atan2(-(NEW_TOWN.x - x), -(NEW_TOWN.z - z)) };
})();

/** Distance from the centre to a new town door. The town's w and d are world axes, not rotated dimensions. */
export function newTownDoorDistance(h: { id?: string }): number | undefined {
  if (!h.id?.startsWith("nt-")) return undefined;
  const town = TOWN_HOUSES.find((t) => t.id === h.id);
  if (!town) return undefined;
  return sideDir(town.door).x !== 0 ? town.w / 2 : town.d / 2;
}

/** Knee ball field (branch num186-kneeball reads this shape). Length w along its own x. Empty apart from benches. */
export const KNEEBALL_FIELD = { x: 352, z: 392, w: 60, d: 36, rotation: 0 };

export function fieldCorners(f = KNEEBALL_FIELD) {
  const c = Math.cos(f.rotation);
  const s = Math.sin(f.rotation);
  const out: { x: number; z: number }[] = [];
  for (const u of [-f.w / 2, f.w / 2]) for (const v of [-f.d / 2, f.d / 2]) out.push({ x: f.x + u * c + v * s, z: f.z - u * s + v * c });
  return out;
}

/** Benches along the south touchline, just outside the field. */
export const KNEEBALL_BENCHES = [-18, 0, 18].map((u) => ({ x: KNEEBALL_FIELD.x + u, z: KNEEBALL_FIELD.z + KNEEBALL_FIELD.d / 2 + 2.2 }));

/** Winding dirt paths: polylines with a half width. */
export const TOWN_PATHS: { half: number; pts: [number, number][] }[] = [
  // from the long east road into town
  { half: 2.2, pts: [[226, 452], [240, 456], [252, 446], [276, 444], [296, 450], [306, 452]] },
  // north loop past the L house and tall house to the knee ball field
  { half: 1.8, pts: [[276, 444], [270, 426], [262, 416], [278, 415], [278.5, 403], [290, 396]] },
  { half: 1.6, pts: [[290, 396], [290, 404], [300, 414], [330, 416], [352, 412]] },
  // east to the long low house and wide stone house
  { half: 1.8, pts: [[306, 452], [330, 450], [350, 444], [354, 432], [372, 432]] },
  { half: 1.6, pts: [[350, 444], [362, 466], [366, 486], [380, 492]] },
  // south loop to the porch house and barn
  { half: 1.8, pts: [[296, 450], [290, 470], [284, 492], [276, 508], [262, 518]] },
  { half: 1.6, pts: [[284, 492], [306, 500], [326, 510], [336, 520]] },
  // tower house
  { half: 1.5, pts: [[276, 444], [262, 458], [260, 470]] },
];

export const TOWN_WELLS = [
  { x: 300, z: 444 },
  { x: 300, z: 506 },
];

export const TOWN_TREES: { x: number; z: number; s: number }[] = [
  { x: 232, z: 420, s: 1.1 }, { x: 236, z: 500, s: 1.0 }, { x: 222, z: 470, s: 1.2 },
  { x: 290, z: 372, s: 1.0 }, { x: 306, z: 360, s: 1.15 }, { x: 404, z: 372, s: 1.0 },
  { x: 410, z: 410, s: 1.1 }, { x: 414, z: 530, s: 1.0 }, { x: 380, z: 556, s: 1.2 },
  { x: 300, z: 560, s: 1.0 }, { x: 236, z: 548, s: 1.1 }, { x: 356, z: 470, s: 0.9 },
  { x: 290, z: 486, s: 0.95 }, { x: 392, z: 452, s: 1.0 },
];

/** Gardens: small fenced vegetable patches. */
export const TOWN_GARDENS: Box[] = [
  // Beside the tall house, east of its door and west of the knee ball field.
  { x0: 303, x1: 317, z0: 378, z1: 388 },
  { x0: 236, x1: 248, z0: 512, z1: 524 },
  { x0: 356, x1: 372, z0: 506, z1: 518 },
];

/** Fences: straight runs [x0, z0, x1, z1], axis-aligned or diagonal. */
export const TOWN_FENCES: [number, number, number, number][] = [
  [303, 378, 317, 378], [303, 388, 317, 388], [303, 378, 303, 388],
  [236, 512, 248, 512], [236, 524, 248, 524], [248, 512, 248, 524],
  [356, 506, 372, 506], [356, 518, 372, 518], [372, 506, 372, 518],
  // Open gateway where the entrance path comes in from the long east road.
  [228, 436, 228, 448.5], [228, 457, 228, 470], [228, 484, 228, 512],
];

/** Signpost where the town path leaves the long east road. */
export const TOWN_SIGN = { x: 232, z: 448, yaw: Math.PI / 2 };

/** Things to keep clear of: chest, trader, Wind Cliff waystone. */
export const KEEP_CLEAR = [
  { id: "chest", x: 480, z: 520 },
  { id: "trader", x: 450, z: 500 },
  { id: "windcliff", x: 470, z: 520 },
];

function pushBox(x: number, z: number, b: Box, r: number) {
  const hx = (b.x1 - b.x0) / 2 + r;
  const hz = (b.z1 - b.z0) / 2 + r;
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const dx = x - cx;
  const dz = z - cz;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  if (hx - Math.abs(dx) < hz - Math.abs(dz)) return { x: cx + Math.sign(dx || 1) * hx, z };
  return { x, z: cz + Math.sign(dz || 1) * hz };
}

/** Solid walls of the town houses, wells and signpost. Null when nothing is hit. */
export function collideNewTown(nx: number, nz: number, y?: number, baseY?: (x: number, z: number) => number) {
  if (!inTown(nx, nz, 30)) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const h of TOWN_HOUSES) {
    if (y !== undefined && baseY && y >= baseY(h.x, h.z) + h.h - 0.3) continue; // on the roof
    for (const b of houseBoxes(h)) {
      const p = pushBox(x, z, b, 0.42);
      if (p) { x = p.x; z = p.z; hit = true; }
    }
  }
  for (const w of TOWN_WELLS) {
    const dx = x - w.x;
    const dz = z - w.z;
    const dd = Math.hypot(dx, dz);
    if (dd < 1.9) { const k = 1.9 / (dd || 1); x = w.x + dx * k; z = w.z + dz * k; hit = true; }
  }
  return hit ? { x, z } : null;
}

/** HOUSES entries for house.tsx: doors, interiors and furnished rooms. */
export function newTownHouses() {
  return TOWN_HOUSES.map((h) => ({
    id: h.id,
    world: "meadow" as const,
    kind: "cottage" as const,
    always: true as const,
    kit: "town" as const,
    yaw: yawFor(h.door),
    w: h.w,
    d: h.d,
    h: h.h,
    x: h.x,
    z: h.z,
    name: h.name + ", " + TOWN_NAME,
  }));
}
