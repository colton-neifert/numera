
// Run 475 SITE_HILLS (Kal, stage 3): the three-cottage far towns sit on their own hillside terraces. Kept here, with
// no imports, because some tests load this file with plain node (no extensionless .ts resolving). siteHill.ts builds
// the hill, path, terraces, stairs and walls from the same tables.
/** Run 476 HILL_ROOFS: warm natural roof colours, one per hill house (slate blue-grey, moss green, thatch gold,
 *  terracotta orange, plum, dark brown), with a slightly different roof pitch each. */
export const HILL_ROOF_COLS = { slate: "#66798a", moss: "#5f7a45", thatch: "#c2a052", terra: "#c4653a", plum: "#6e4558", brown: "#4e3726" } as const;
export const HILL_ROOFS: Record<HillKind, { col: string; pitch: number }[]> = {
  village: [
    { col: HILL_ROOF_COLS.slate, pitch: 1.0 },
    { col: HILL_ROOF_COLS.thatch, pitch: 1.18 },
    { col: HILL_ROOF_COLS.moss, pitch: 0.9 },
  ],
  magic: [
    { col: HILL_ROOF_COLS.plum, pitch: 1.12 },
    { col: HILL_ROOF_COLS.terra, pitch: 0.95 },
    { col: HILL_ROOF_COLS.brown, pitch: 1.22 },
  ],
  haunt: [
    { col: HILL_ROOF_COLS.brown, pitch: 0.92 },
    { col: HILL_ROOF_COLS.slate, pitch: 1.15 },
    { col: HILL_ROOF_COLS.moss, pitch: 1.05 },
  ],
};
export type HillKind = "village" | "magic" | "haunt";
/** Which towns are built on their hill so far (one site at a time). */
export const HILL_ON: Record<HillKind, boolean> = { village: true, magic: true, haunt: true };
export const HILL_PATH_HALF = 1.8;
const HILL_STAIR_RUN = 3.6;
const HILL_ROW_Z = [6, -12] as const;
/** Every cottage a different size (doors, interiors and collision follow from these). */
export const HILL_HOUSES: Record<HillKind, { lx: number; row: 0 | 1; w: number; d: number; h: number }[]> = {
  village: [
    { lx: -9, row: 0, w: 6.0, d: 4.8, h: 5.4 },
    { lx: 6.5, row: 0, w: 5.0, d: 4.2, h: 4.6 },
    { lx: -2, row: 1, w: 6.6, d: 5.2, h: 6.0 },
  ],
  magic: [
    { lx: 9, row: 0, w: 5.2, d: 4.6, h: 5.8 },
    { lx: -6.5, row: 0, w: 5.8, d: 4.4, h: 5.0 },
    { lx: 2, row: 1, w: 6.2, d: 5.0, h: 6.4 },
  ],
  haunt: [
    { lx: -9, row: 0, w: 5.6, d: 4.6, h: 5.6 },
    { lx: 6.5, row: 0, w: 5.2, d: 4.4, h: 4.8 },
    { lx: -1, row: 1, w: 6.4, d: 5.0, h: 6.2 },
  ],
};
/** The cottages of a hill town, local to its origin (house centre, door faces +z). */
export function hillHouses(kind: HillKind) {
  return HILL_HOUSES[kind].map((h, i) => {
    const front = HILL_ROW_Z[h.row] - HILL_PATH_HALF - HILL_STAIR_RUN;
    const z = front - 2.0 - h.d / 2;
    return { i, lx: h.lx, lz: z, w: h.w, d: h.d, h: h.h, row: h.row, front };
  });
}

// Run 325 HOUSE_WALKIN: far-town and Market cottages share one layout list so exteriors, collision and
// the existing door/interior system (HOUSES + tryHouse) stay in lockstep.
export const TOWN_SITE_KINDS = ["village", "magic", "haunt"] as const;
export type TownSiteKind = (typeof TOWN_SITE_KINDS)[number];

/** Oddwick's three plasters: dusty rose, soft slate-blue, warm straw — same family as Payton's row, not neon sheets. */
export const ODDWICK_PLASTER = ["#d4b4b0", "#b4c4d4", "#e0d09a"] as const;

export const HOUSE_ANG = [20, 47, 74, 101, 128, 160, 200, 232, 259, 286, 313, 340];

const SITE_XS = [-5.6, 0, 5.6] as const;
/** House centre sits a little behind the site origin so the door face leaves room for villagers out front. */
export const SITE_HOUSE = { w: 5.4, d: 4.4, h: 5.0, zOff: -1.2 };

const SITE_NAMES: Record<TownSiteKind, [string, string, string]> = {
  magic: ["Rose cottage", "Sky cottage", "Honey cottage"],
  village: ["Hearth cottage", "Well cottage", "Baker's cottage"],
  haunt: ["Quiet house", "Still house", "Dust house"],
};

export function isTownSiteKind(k: string): k is TownSiteKind {
  return (TOWN_SITE_KINDS as readonly string[]).includes(k);
}

export function faceDir(yaw = 0) {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** World position of the front door (optional extra metres outward). */
export function doorPos(
  h: { x: number; z: number; d?: number; yaw?: number; kind?: string; doorHz?: number },
  extra = 0,
) {
  const { x: fx, z: fz } = faceDir(h.yaw);
  const half = h.doorHz ?? (h.d ?? 9.6) * 0.5;
  return { x: h.x + fx * (half + extra), z: h.z + fz * (half + extra) };
}

/** Stand just outside the door, facing back toward the house (yaw 0 => z + d/2 + 1.4, yaw PI). */
export function doorOutSpot(
  h: { x: number; z: number; d?: number; yaw?: number; kind?: string; doorHz?: number; outPad?: number },
) {
  const pad = h.outPad ?? (h.kind === "shrine" ? 2.5 : 1.4);
  const p = doorPos(h, pad);
  return { x: p.x, z: p.z, yaw: (h.yaw ?? 0) + Math.PI };
}

/** Walk-in target during the door cine (yaw 0 => x, z - 0.4, the old hut.z - 0.4 centre offset). */
export function doorInWalk(h: { x: number; z: number; yaw?: number }) {
  const { x: fx, z: fz } = faceDir(h.yaw);
  return { x: h.x - fx * 0.4, z: h.z - fz * 0.4 };
}

export function atFrontDoor(
  h: { x: number; z: number; d: number; yaw?: number },
  nx: number,
  nz: number,
  reach = 1.55,
  pad = 0.2,
) {
  const { x: fx, z: fz } = faceDir(h.yaw);
  const rx = nx - h.x;
  const rz = nz - h.z;
  const along = rx * fx + rz * fz;
  const side = -rx * fz + rz * fx;
  const face = h.d * 0.5;
  return along > face - 0.05 && Math.hypot(side, along - (face + pad)) < reach;
}

export function siteCottageLayout(s: { id?: string; kind: string; x: number; z: number }) {
  const kind = (isTownSiteKind(s.kind) ? s.kind : "village") as TownSiteKind;
  const names = SITE_NAMES[kind];
  if (HILL_ON[kind]) {
    // Run 475 SITE_HILLS: each cottage on its own hillside terrace, every one a different size.
    return hillHouses(kind).map((hh, i) => ({
      id: `${kind}${i}`,
      x: s.x + hh.lx,
      z: s.z + hh.lz,
      w: hh.w,
      d: hh.d,
      h: hh.h,
      yaw: 0,
      plaster: kind === "magic" ? ODDWICK_PLASTER[i] : kind === "haunt" ? (["#8a8676", "#7e8078", "#948a78"] as const)[i] : undefined,
      name: names[i]!,
      site: kind,
    }));
  }
  return SITE_XS.map((ox, i) => {
    const plaster =
      kind === "magic" ? ODDWICK_PLASTER[i] : kind === "haunt" ? "#8a8676" : undefined;
    return {
      id: `${kind}${i}`,
      x: s.x + ox,
      z: s.z + SITE_HOUSE.zOff,
      w: SITE_HOUSE.w,
      d: SITE_HOUSE.d,
      h: SITE_HOUSE.h,
      yaw: 0,
      plaster,
      name: names[i]!,
      site: kind,
    };
  });
}

export function farSiteHouses(sites: { id?: string; kind: string; x: number; z: number }[]) {
  const out: ReturnType<typeof asTownHouse>[] = [];
  for (const s of sites) {
    if (!isTownSiteKind(s.kind)) continue;
    for (const c of siteCottageLayout(s)) out.push(asTownHouse(c));
  }
  return out;
}

function asTownHouse(c: ReturnType<typeof siteCottageLayout>[number]) {
  return {
    ...c,
    world: "meadow" as const,
    kind: "cottage" as const,
    always: true as const,
    kit: "town" as const,
  };
}

export const MARKET_HILL_ON = true;
const MKT_FRONT_R = 21.0;
const MKT_SIZE: [number, number, number][] = [
  [7.6, 5.8, 5.2],
  [6.6, 5.4, 6.2],
  [8.2, 6.2, 5.6],
  [7.2, 6.0, 6.6],
  [6.4, 5.2, 4.8],
  [8.0, 6.4, 6.0],
  [7.8, 5.6, 6.4],
  [6.8, 5.6, 5.4],
  [8.4, 6.0, 5.0],
  [7.4, 6.2, 6.8],
  [6.2, 5.0, 5.8],
  [7.0, 5.4, 4.6],
];

/** market / plazaR default to Market square (marketShape.ts). Pass them explicitly at call sites. */
export function marketHousePlacements(market = { x: 5400, z: 5300 }, plazaR = 17.4) {
  if (MARKET_HILL_ON) {
    // Run 477 MARKET_HILL: each house on its own terrace, its front 1.3 m behind the terrace front.
    return HOUSE_ANG.map((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const [w, d, h] = MKT_SIZE[i]!;
      const r = MKT_FRONT_R + 1.3 + d / 2;
      return { i, a, w, d, h, yaw: a + Math.PI, lx: Math.sin(a) * r, lz: Math.cos(a) * r, x: market.x + Math.sin(a) * r, z: market.z + Math.cos(a) * r };
    });
  }
  return HOUSE_ANG.map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const w = i % 3 === 1 ? 7.0 : 8.0;
    const d = 6;
    const h = i % 2 ? 6.4 : 4.8;
    const r = plazaR + 0.6 + d / 2;
    const yaw = a + Math.PI;
    return {
      i,
      a,
      w,
      d,
      h,
      yaw,
      lx: Math.sin(a) * r,
      lz: Math.cos(a) * r,
      x: market.x + Math.sin(a) * r,
      z: market.z + Math.cos(a) * r,
    };
  });
}

export function marketTownHouses(market = { x: 5400, z: 5300 }, plazaR = 17.4) {
  return marketHousePlacements(market, plazaR).map((h) => ({
    id: `mkt${h.i}`,
    world: "meadow" as const,
    kind: "cottage" as const,
    always: true as const,
    kit: "town" as const,
    yaw: h.yaw,
    w: h.w,
    d: h.d,
    h: h.h,
    x: h.x,
    z: h.z,
    name: `Market house ${h.i + 1}`,
  }));
}

/** Near a Market door, the plaza ring opens a short alcove so you can walk up and press Enter. */
export function inMarketDoorAlcove(lx: number, lz: number, plazaR = 17.4, maxExtra = 1.35) {
  const r = Math.hypot(lx, lz);
  if (r <= plazaR || r > plazaR + maxExtra) return false;
  for (const h of marketHousePlacements({ x: 0, z: 0 }, plazaR)) {
    const door = doorPos({ x: h.lx, z: h.lz, d: h.d, yaw: h.yaw }, 0.15);
    if (Math.hypot(lx - door.x, lz - door.z) < 1.7) return true;
  }
  return false;
}
