// NUM-211: solid porches and stone steps used both to draw the extra Oakstead houses and to walk on them.
import { heightAt } from "./field";
import { sampleH } from "./lush/grid";
import {
  OAK_SCATTER,
  localToWorld,
  worldToLocal,
  scatterGround,
  scatterLocalBoxes,
  wingOf,
  type LocalBox,
  type ScatterHouse,
} from "./oakScatter";

/** Porch deck top, relative to the house floor. */
export const PORCH_TOP = 0;

export function scatterTerrain(x: number, z: number) {
  return sampleH(x, z);
}

export type EntryBlock = LocalBox & { top: number; bottom: number; kind: "porch" | "step" | "landing" };
export type Entry = {
  blocks: EntryBlock[];
  posts: { lx: number; lz: number }[];
  porch: LocalBox | null;
  doorRise: number;
  entryRise: number;
  needsSteps: boolean;
  /** Local z where the outer end of the porch or steps meets the ground. */
  end: number;
};

function localMin(h: ScatterHouse, b: LocalBox) {
  let lo = Infinity;
  const nx = Math.max(1, Math.ceil((b.lx1 - b.lx0) / 0.5));
  const nz = Math.max(1, Math.ceil((b.lz1 - b.lz0) / 0.5));
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const p = localToWorld(h, b.lx0 + ((b.lx1 - b.lx0) * i) / nx, b.lz0 + ((b.lz1 - b.lz0) * j) / nz);
      lo = Math.min(lo, heightAt(p.x, p.z), sampleH(p.x, p.z));
    }
  return lo;
}

const footCache = new Map<string, { bottom: number; top: number }>();
/** Stone footing, in world Y. Buried 0.7 m under the lowest ground; its top is level with the floor. */
export function scatterFooting(h: ScatterHouse) {
  const hit = footCache.get(h.id);
  if (hit) return hit;
  const g = scatterGround(h);
  let lo = g.low;
  for (const b of scatterLocalBoxes(h)) {
    const m = h.shape === "tower" ? 0.65 : 0.25;
    lo = Math.min(lo, localMin(h, { lx0: b.lx0 - m, lx1: b.lx1 + m, lz0: b.lz0 - m, lz1: b.lz1 + m }));
  }
  const r = { bottom: lo - 0.7, top: g.floor };
  footCache.set(h.id, r);
  return r;
}

const entryCache = new Map<string, Entry>();
export function scatterEntry(h: ScatterHouse): Entry {
  const hit = entryCache.get(h.id);
  if (hit) return hit;
  const floor = scatterGround(h).floor;
  const at = (lx: number, lz: number) => {
    const p = localToWorld(h, lx, lz);
    return sampleH(p.x, p.z);
  };
  const wg = wingOf(h);
  const porch: LocalBox | null =
    h.shape === "porch" && wg ? { lx0: -wg.pw! / 2, lx1: wg.pw! / 2, lz0: h.d / 2, lz1: h.d / 2 + wg.pd! } : null;
  const front = porch ? porch.lz1 : h.d / 2;
  const top = porch ? floor + PORCH_TOP : floor;
  const doorRise = floor - at(0, h.d / 2);
  const half = 1.2;
  const lowAt = (z: number) => Math.min(at(-half, z), at(-half / 2, z), at(0, z), at(half / 2, z), at(half, z));
  const entryRise = top - at(0, front);
  // The footing and porch deck must be climbable across the whole width of the entrance.
  const needsSteps = doorRise > 0.3 && (!porch || entryRise > 0.3) || entryRise > 0.3 || (top - lowAt(front + 0.1) > 0.3);
  const blocks: EntryBlock[] = [];
  const posts: { lx: number; lz: number }[] = [];
  const add = (b: LocalBox, t: number, kind: EntryBlock["kind"]) => {
    // Top extends back into the previous block visually only; collision boxes do not overlap.
    blocks.push({ ...b, top: t, bottom: localMin(h, b) - 0.6, kind });
  };
  if (porch) {
    add(porch, top, "porch");
    for (const lx of [porch.lx0 + 0.4, porch.lx1 - 0.4]) {
      posts.push({ lx, lz: porch.lz1 - 0.3 });
    }
  }
  let end = front;
  if (needsSteps) {
    // A landing lets the hero stand level at a door that has no porch.
    let start = front;
    if (!porch) {
      add({ lx0: -half, lx1: half, lz0: front, lz1: front + 0.85 }, top, "landing");
      start = front + 0.85;
      end = start;
    }
    const tread = 0.5;
    let risers = 1;
    let rise = 0;
    for (risers = 1; risers <= 24; risers++) {
      const e = start + (risers - 1) * tread;
      rise = (top - lowAt(e + 0.05)) / risers;
      if (rise <= 0.24) break;
    }
    risers = Math.min(risers, 24);
    for (let i = 1; i < risers; i++) {
      const z0 = start + (i - 1) * tread;
      add({ lx0: -half, lx1: half, lz0: z0, lz1: z0 + tread }, top - i * rise, "step");
      end = z0 + tread;
    }
  }
  const r = { blocks, posts, porch, doorRise, entryRise, needsSteps, end };
  entryCache.set(h.id, r);
  return r;
}

/** World height of the porch or step under a point, or null when there is none. Negative ground is possible. */
export function scatterEntryAt(x: number, z: number): number | null {
  if (x < 5 || x > 260 || z < -465 || z > -275) return null;
  let best: number | null = null;
  for (const h of OAK_SCATTER) {
    if (Math.abs(x - h.x) > 16 || Math.abs(z - h.z) > 16) continue;
    const L = worldToLocal(h, x, z);
    if (L.lz < h.d / 2 || L.lz > h.d / 2 + 16 || Math.abs(L.lx) > h.w / 2) continue;
    for (const b of scatterEntry(h).blocks) {
      if (L.lx >= b.lx0 && L.lx <= b.lx1 && L.lz >= b.lz0 && L.lz <= b.lz1) {
        best = best === null ? b.top : Math.max(best, b.top);
      }
    }
  }
  return best;
}

export function rectPush(h: { x: number; z: number; yaw: number }, x: number, z: number, b: LocalBox, pad: number) {
  const L = worldToLocal(h, x, z);
  const x0 = b.lx0 - pad, x1 = b.lx1 + pad, z0 = b.lz0 - pad, z1 = b.lz1 + pad;
  if (L.lx <= x0 || L.lx >= x1 || L.lz <= z0 || L.lz >= z1) return null;
  const opts = [
    { d: L.lx - x0, lx: x0, lz: L.lz },
    { d: x1 - L.lx, lx: x1, lz: L.lz },
    { d: L.lz - z0, lx: L.lx, lz: z0 },
    { d: z1 - L.lz, lx: L.lx, lz: z1 },
  ];
  opts.sort((a, b2) => a.d - b2.d);
  return localToWorld(h, opts[0]!.lx, opts[0]!.lz);
}

const inBlock = (b: LocalBox, lx: number, lz: number, pad = 0) =>
  lx > b.lx0 - pad && lx < b.lx1 + pad && lz > b.lz0 - pad && lz < b.lz1 + pad;

/** Porch posts always block; the high sides of porches and steps block anyone standing well below them. */
export function collideOakEntries(nx: number, nz: number, y?: number, pad = 0.42) {
  if (nx < 5 || nx > 260 || nz < -465 || nz > -275) return null;
  let x = nx, z = nz, hit = false;
  const here = y ?? sampleH(nx, nz);
  for (const h of OAK_SCATTER) {
    if (Math.abs(x - h.x) > 16 || Math.abs(z - h.z) > 16) continue;
    const g = scatterGround(h);
    if (here >= g.floor + h.h - 0.3) continue;
    const e = scatterEntry(h);
    for (const p of e.posts) {
      const c = localToWorld(h, p.lx, p.lz);
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), r = 0.14 + pad;
      if (d < r) {
        x = c.x + (d > 1e-6 ? dx / d : 1) * r;
        z = c.z + (d > 1e-6 ? dz / d : 0) * r;
        hit = true;
      }
    }
    // Walk the body centre against the blocks: they are stepped, so allow normal small risers.
    for (let pass = 0; pass < 2; pass++) {
      const L = worldToLocal(h, x, z);
      const blocked = e.blocks.filter((b) => b.top - here > 0.45);
      if (!blocked.some((b) => inBlock(b, L.lx, L.lz))) break;
      let best: { x: number; z: number } | null = null;
      let bd = Infinity;
      for (const b of blocked) {
        for (const [lx, lz] of [[b.lx0 - 0.001, L.lz], [b.lx1 + 0.001, L.lz], [L.lx, b.lz0 - 0.001], [L.lx, b.lz1 + 0.001]]) {
          if (blocked.some((o) => inBlock(o, lx!, lz!))) continue;
          // Do not push the hero back into the house.
          if (lz! < h.d / 2 && Math.abs(lx!) < h.w / 2) continue;
          const d = Math.hypot(lx! - L.lx, lz! - L.lz);
          if (d < bd) { bd = d; best = localToWorld(h, lx!, lz!); }
        }
      }
      if (best) { x = best.x; z = best.z; hit = true; }
    }
  }
  return hit ? { x, z } : null;
}
