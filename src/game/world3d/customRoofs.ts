/**
 * NUM-206: the drawn roofs of New Town (NewTown.tsx) and the scattered Oakstead houses (OakScatter.tsx).
 * New Town houses are axis-aligned in the world: their HOUSES yaw only says which side has the door.
 */
import { heightAt } from "./field";
import { GABLE_THICKNESS, townBarn } from "./newTownGables";
import { TOWN_HOUSES, houseBoxes, type HouseShape } from "./newTownRules";
import { scatterById, scatterGround, scatterLocalBoxes, scatterRoofRise } from "./oakScatter";

type Box = { x0: number; x1: number; z0: number; z1: number };
type Part = { roof: Box; wall: Box; top: (x: number, z: number) => number; under: (x: number, z: number) => number; tower?: { r: number; wall: number } };

export type CustomEdge = { nlx: number; nlz: number; ex: number; ez: number; over: number };
export type CustomRoof = {
  yaw: number;
  baseY: number;
  endX: number;
  eaveZ: number;
  wallX: number;
  wallZ: number;
  surf: (x: number, z: number) => number | null;
  under: (x: number, z: number) => number | null;
  edge: (x: number, z: number) => CustomEdge;
  parts: Part[];
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function isCustomRoof(id: string) {
  return id.startsWith("os-") ? !!scatterById(id) : id.startsWith("nt-") && TOWN_HOUSES.some((h) => h.id === id);
}

const cache = new Map<string, CustomRoof | null>();

export function customRoof(id: string): CustomRoof | null {
  if (cache.has(id)) return cache.get(id)!;
  const os = id.startsWith("os-") ? scatterById(id) : undefined;
  const nt = id.startsWith("nt-") ? TOWN_HOUSES.find((h) => h.id === id) : undefined;
  const h = os ?? nt;
  if (!h) return null;
  const { w, d } = h;
  const shape: HouseShape = h.shape;
  const over = os ? 0.6 : 0.7;
  const baseY = os ? scatterGround(os).floor : heightAt(h.x, h.z) - 0.15;
  const parts: Part[] = [];

  function gable(cx: number, cz: number, pw: number, pd: number, y: number, rise: number, alongZ = false, clip?: "barn") {
    const span = alongZ ? pw : pd;
    const half = span / 2 + over;
    const k = rise / half;
    const depth = GABLE_THICKNESS / Math.cos(Math.atan(k));
    const ah = clip === "barn" ? pw / 2 : half;
    const al = (alongZ ? pd : pw) / 2 + over;
    const hx = alongZ ? ah : al, hz = alongZ ? al : ah;
    const top = (x: number, z: number) => y + rise - k * Math.abs(alongZ ? x - cx : z - cz) + depth / 2;
    parts.push({
      roof: { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz },
      wall: { x0: cx - pw / 2, x1: cx + pw / 2, z0: cz - pd / 2, z1: cz + pd / 2 },
      top,
      under: (x, z) => top(x, z) - depth,
    });
  }

  const walls = os
    ? scatterLocalBoxes(os).map((b) => ({ x0: b.lx0, x1: b.lx1, z0: b.lz0, z1: b.lz1 }))
    : houseBoxes(nt!).map((b) => ({ x0: b.x0 - h.x, x1: b.x1 - h.x, z0: b.z0 - h.z, z1: b.z1 - h.z }));

  if (shape === "tower") {
    const r = w / 2 + (os ? 0.8 : 0.9);
    const rise = os ? scatterRoofRise(os) : 5.2;
    const wr = w / 2 + 0.25;
    parts.push({
      roof: { x0: -r, x1: r, z0: -r, z1: r },
      wall: { x0: -wr, x1: wr, z0: -wr, z1: wr },
      tower: { r, wall: wr },
      top: (x, z) => h.h + rise * (1 - Math.min(1, Math.hypot(x, z) / r)),
      under: (x, z) => Math.max(h.h, h.h + rise * (1 - Math.min(1, Math.hypot(x, z) / r)) - 0.3),
    });
  } else if (shape === "barn") {
    const b = townBarn(w);
    const upperRise = os ? 2.0 : 2.4;
    gable(0, 0, b.upperSpan, d, h.h + b.lift, upperRise, true, "barn");
    const depth = GABLE_THICKNESS / Math.cos(b.ang);
    const len = d / 2 + (os ? 0.5 : 0.6);
    for (const s of [-1, 1]) {
      const top = (x: number) => h.h + b.lowerUnderside(x) + depth;
      parts.push({
        // The two lower panels together with the clipped upper panels cover the whole barn.
        roof: { x0: s < 0 ? -b.outer - 0.6 : b.upperSpan / 2, x1: s < 0 ? -b.upperSpan / 2 : b.outer + 0.6, z0: -len, z1: len },
        wall: walls[0]!,
        top,
        under: (x) => top(x) - depth,
      });
    }
  } else {
    const rise = os ? scatterRoofRise(os) : ({ lshape: 3.4, twostorey: 3.6, longlow: 2.6, porch: 3.8, cross: 3.4, wide: 4.0 } as Record<string, number>)[shape] ?? 4;
    gable(0, 0, w, d, h.h, rise);
    if (shape === "lshape") {
      const b = walls[1]!;
      gable((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0, h.h, os ? rise * 0.85 : 2.8, true);
    } else if (shape === "cross") {
      const b = walls[1]!;
      // Oakstead cross arm runs along x; New Town cross arm runs along z.
      gable((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0, h.h + 0.4, os ? rise * 0.9 : 3.2, !os);
    }
  }

  const contains = (p: Part, x: number, z: number) =>
    p.tower ? Math.hypot(x, z) <= p.tower.r + 1e-6 : x >= p.roof.x0 - 1e-6 && x <= p.roof.x1 + 1e-6 && z >= p.roof.z0 - 1e-6 && z <= p.roof.z1 + 1e-6;

  const surf = (x: number, z: number): number | null => {
    let best: number | null = null;
    for (const p of parts) if (contains(p, x, z)) {
      const y = p.top(x, z);
      if (best === null || y > best) best = y;
    }
    return best;
  };
  const under = (x: number, z: number): number | null => {
    let best: number | null = null;
    for (const p of parts) if (contains(p, x, z)) {
      const y = p.under(x, z);
      if (best === null || y < best) best = y;
    }
    return best;
  };

  const inWall = (b: Box, x: number, z: number, eps = 0) => x > b.x0 + eps && x < b.x1 - eps && z > b.z0 + eps && z < b.z1 - eps;

  const edge = (x: number, z: number): CustomEdge => {
    const tower = parts[0]!.tower;
    if (tower) {
      const l = Math.hypot(x, z);
      const nlx = l > 1e-6 ? x / l : 0, nlz = l > 1e-6 ? z / l : 1;
      return { nlx, nlz, ex: nlx * tower.r, ez: nlz * tower.r, over: tower.r - tower.wall };
    }
    let best: { score: number; nx: number; nz: number; plane: number; t: number } | null = null;
    for (const b of walls) {
      for (const [nx, nz] of [[0, 1], [0, -1], [-1, 0], [1, 0]] as const) {
        const alongX = nx !== 0;
        const plane = alongX ? (nx > 0 ? b.x1 : b.x0) : (nz > 0 ? b.z1 : b.z0);
        const lo = alongX ? b.z0 : b.x0, hi = alongX ? b.z1 : b.x1;
        const t = alongX ? z : x;
        const ct = clamp(t, lo, hi);
        const px = alongX ? plane : ct, pz = alongX ? ct : plane;
        // Skip the parts of a wall hidden inside the neighbouring wing.
        if (walls.some((o) => o !== b && inWall(o, px + nx * 0.05, pz + nz * 0.05, 0.001))) continue;
        const outward = (alongX ? x : z) - plane;
        const signed = outward * (nx + nz);
        const score = Math.hypot(x - px, z - pz) + (signed < -0.05 ? -signed : 0);
        if (!best || score < best.score - 1e-9) best = { score, nx, nz, plane, t: ct };
      }
    }
    const f = best!;
    const axisX = f.nx !== 0;
    const sign = f.nx + f.nz;
    const at = (along: number, s: number): [number, number] => axisX ? [f.plane + sign * s, along] : [along, f.plane + sign * s];

    // Outer edge along this line: from just inside the wall, outward until the drawn roof ends.
    const boundary = (along: number): number => {
      let s = -0.1;
      for (let i = 0; i < 70; i++) {
        const n = s + 0.05;
        const [qx, qz] = at(along, n);
        if (surf(qx, qz) === null) {
          let a = s, b = n;
          for (let j = 0; j < 12; j++) {
            const m = (a + b) / 2;
            const [mx, mz] = at(along, m);
            if (surf(mx, mz) === null) b = m; else a = m;
          }
          return a;
        }
        s = n;
      }
      return 99;
    };

    // Near an inner corner, another wing's roof can stand in the way. Move along this wall to a clear line.
    let t = f.t;
    const clear = (along: number) => {
      const e = boundary(along);
      if (e > 1.3) return false;
      // Landing and the body around it must be over the roof; adjacent higher roofs shouldn't block the pull-up.
      for (const off of [-0.32, 0.32]) {
        const [qx, qz] = at(along + off, e - 0.79);
        if (surf(qx, qz) === null) return false;
      }
      const ex = boundary(along + 0.32), ey = boundary(along - 0.32);
      if (Math.abs(ex - e) > 0.35 || Math.abs(ey - e) > 0.35) return false;
      // Keep the whole body out of a neighbouring wing's roof overhang beside this line.
      for (const ss of [e + 0.1, e - 0.05, e - 0.35, e - 0.79]) {
        const [cx, cz] = at(along, ss);
        const centre = surf(cx, cz);
        for (const off of [-0.32, -0.16, 0.16, 0.32]) {
          const [qx, qz] = at(along + off, ss);
          const q = surf(qx, qz);
          if (q === null) continue;
          if (centre === null) return false;
          if (Math.abs(q - centre) > 0.3) return false;
        }
      }
      const [lx, lz] = at(along, e - 0.79);
      const land = surf(lx, lz);
      if (land === null) return false;
      const [ix, iz] = at(along, e - 0.3);
      const inner = surf(ix, iz);
      if (inner === null) return false;
      // A discontinuous roof (wing beside the main roof) is not a good landing line.
      for (let s = e - 0.05; s >= e - 0.9; s -= 0.1) {
        const [ax, az] = at(along, s), [bx, bz] = at(along, s - 0.1);
        const a = surf(ax, az), b = surf(bx, bz);
        if (a === null || b === null || Math.abs(a - b) > 0.35) return false;
      }
      return true;
    };
    if (!clear(t)) {
      search: for (let k = 1; k <= 20; k++) {
        for (const dir of [-1, 1]) {
          const c = f.t + dir * k * 0.15;
          const [wx, wz] = at(c, -0.05);
          if (!walls.some((b) => inWall(b, wx, wz))) continue;
          if (clear(c)) { t = c; break search; }
        }
      }
    }
    const e = boundary(t);
    const [ex, ez] = at(t, e);
    return { nlx: f.nx, nlz: f.nz, ex, ez, over: Math.max(0.1, e) };
  };

  const result: CustomRoof = {
    yaw: os ? os.yaw : 0,
    baseY,
    endX: Math.max(...parts.flatMap((p) => [-p.roof.x0, p.roof.x1])),
    eaveZ: Math.max(...parts.flatMap((p) => [-p.roof.z0, p.roof.z1])),
    wallX: shape === "tower" ? w / 2 + 0.25 : w / 2,
    wallZ: shape === "tower" ? w / 2 + 0.25 : d / 2,
    surf, under, edge, parts,
  };
  cache.set(id, result);
  return result;
}

/** New Town wall distance for the climb controller (the house entry is turned toward its door; the walls are not). */
export function customWallDistance(h: { id: string; x: number; z: number }, x: number, z: number): number {
  const c = customRoof(h.id)!;
  const lx = x - h.x, lz = z - h.z;
  let best = Infinity;
  for (const p of c.parts) {
    const b = p.wall;
    if (p.tower) best = Math.min(best, Math.max(0, Math.hypot(lx, lz) - p.tower.wall));
    else best = Math.min(best, Math.hypot(Math.max(b.x0 - lx, 0, lx - b.x1), Math.max(b.z0 - lz, 0, lz - b.z1)));
  }
  return best;
}

export function customWallFace(h: { id: string; x: number; z: number }, x: number, z: number, ux: number, uz: number): number | null {
  const c = customRoof(h.id)!;
  let best: number | null = null;
  for (const p of c.parts) {
    const b = p.wall;
    let t: number | null = null;
    if (p.tower) {
      const ox = x - h.x, oz = z - h.z;
      const a = ux * ux + uz * uz;
      const bb = ox * ux + oz * uz;
      const cc = ox * ox + oz * oz - p.tower.wall * p.tower.wall;
      if (cc <= 0) t = 0;
      else if (a > 1e-9 && bb * bb - a * cc >= 0) {
        const q = (-bb - Math.sqrt(bb * bb - a * cc)) / a;
        if (q >= 0) t = q;
      }
    } else {
      let t0 = -1e9, t1 = 1e9, miss = false;
      for (const [p0, dd, lo, hi] of [[x - h.x, ux, b.x0, b.x1], [z - h.z, uz, b.z0, b.z1]] as const) {
        if (Math.abs(dd) < 1e-6) {
          if (p0 < lo || p0 > hi) miss = true;
          continue;
        }
        let a = (lo - p0) / dd, e = (hi - p0) / dd;
        if (a > e) [a, e] = [e, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, e);
      }
      if (!miss && t0 <= t1 && t1 >= 0) t = Math.max(0, t0);
    }
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}
