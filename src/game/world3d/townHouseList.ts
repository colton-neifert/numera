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

/** market / plazaR default to Market square (marketShape.ts). Pass them explicitly at call sites. */
export function marketHousePlacements(market = { x: 5400, z: 5300 }, plazaR = 17.4) {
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

/**
 * Run 330 BIG_CITY: two more rings of houses (r 36 and r 54) inside the big round wall, doors facing the middle.
 * Avenues stay clear: N-S (the real gates) and E-W (the barred gates). Same shape as marketHousePlacements.
 */
export function marketCityPlacements(market = { x: 5400, z: 5300 }) {
  const out: ReturnType<typeof marketHousePlacements> = [];
  const rings: { r: number; n: number; off: number }[] = [
    { r: 36, n: 20, off: 0.5 },
    { r: 54, n: 30, off: 0.5 },
  ];
  let k = 12;
  for (const ring of rings) {
    for (let j = 0; j < ring.n; j++) {
      const a = ((j + ring.off) / ring.n) * Math.PI * 2;
      const sx = Math.sin(a) * ring.r;
      const sz = Math.cos(a) * ring.r;
      // keep the four avenues (and the barred gates' forecourts) open
      if (Math.abs(sx) < 8.6 || Math.abs(sz) < 8.6) continue;
      const w = [8.0, 7.0, 7.6, 8.4][(j + k) % 4]!;
      const d = 6;
      const h = (j + k) % 3 === 1 ? 4.8 : 6.4;
      out.push({
        i: k,
        a,
        w,
        d,
        h,
        yaw: a + Math.PI,
        lx: sx,
        lz: sz,
        x: market.x + sx,
        z: market.z + sz,
      });
      k++;
    }
  }
  return out;
}

/** Run 330: street lamps on two ring streets (r 28 between the square ring and ring 2, r 45 between rings 2 and 3), clear of the avenues. Local to the Market centre. */
export function marketLampSpots(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (const [r, n] of [[28, 20], [45, 30]] as const) {
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5 * (r === 28 ? 1 : 0)) / n) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (Math.abs(x) < 5.5 || Math.abs(z) < 5.5) continue;
      out.push({ x, z });
    }
  }
  return out;
}

export function marketTownHouses(market = { x: 5400, z: 5300 }, plazaR = 17.4) {
  return [...marketHousePlacements(market, plazaR), ...marketCityPlacements(market)].map((h) => ({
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
