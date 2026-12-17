/**
 * NUM-8 VOLCANO_CORNER (Run 537): polish for the Ember Peak corner of the island. Pure placement, deck and safety
 * rules (no three.js) so node tests can check them; the art is volcanoPolish.tsx.
 *
 *  - Basalt Columns: clusters of dark six-sided columns, and charred volcanic boulders, on the ash slopes (instanced).
 *  - Magma cracks: glowing fissures in the ash beside the lava rivers, pulsing gently.
 *  - Two basalt stepping bridges over lava rivers on the south-east flank (the side you climb from the Ember Peak
 *    waystone): flat basalt slabs on a deck you can walk over without burning. The deck is a heightAt overlay
 *    (like the stream bridges), so the terrain itself is unchanged.
 *  - Basalt Arch on the south-east foot of the mountain, on the way up from the waystone.
 *  - Cinder Cairn on the south foot, with a hidden rupee stash tucked behind it (paid once per save).
 *  - Lava-edge bounce-back: walking into shallow lava at its edge pops you back onto the bank you came from.
 */

import { LAVA_FLOWS, VOLCANO, islandMacro, lavaAt, lavaFlowAngle, volcanoCrags } from "./islandShape";

export type V3 = [number, number, number];

function hash(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const VX = VOLCANO.x;
const VZ = VOLCANO.z;
const polar = (d: number, a: number) => ({ x: VX + Math.cos(a) * d, z: VZ + Math.sin(a) * d });
const slopeAt = (x: number, z: number) => Math.hypot(islandMacro(x + 1.5, z) - islandMacro(x - 1.5, z), islandMacro(x, z + 1.5) - islandMacro(x, z - 1.5)) / 3;

/** Distance from (x, z) to the nearest lava (sampled rings), capped at max. */
export function lavaDistance(x: number, z: number, max = 30) {
  if (lavaAt(x, z)) return 0;
  for (let d = 1; d <= max; d += 1) {
    const n = Math.max(8, Math.round(d * 3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (lavaAt(x + Math.cos(a) * d, z + Math.sin(a) * d)) return d;
    }
  }
  return max + 1;
}

/* ---------------------------------- bridges ---------------------------------- */

export type BasaltBridge = {
  id: string;
  flow: number;
  d: number;
  /** centre on the river */
  x: number;
  z: number;
  /** unit direction across the river (local +x) */
  nx: number;
  nz: number;
  /** river edges along local x (lava between lo and hi) */
  lo: number;
  hi: number;
  /** deck runs from local x = lo - ramp to hi + ramp */
  ramp: number;
  /** deck half width along the river */
  halfW: number;
  deckY: number;
  endLo: number;
  endHi: number;
};

function makeBridge(id: string, flow: number, d: number): BasaltBridge {
  const f = LAVA_FLOWS[flow]!;
  const a = lavaFlowAngle(f, d);
  const c = polar(d, a);
  const nx = -Math.sin(a);
  const nz = Math.cos(a);
  let hi = 0;
  let lo = 0;
  for (let s = 0; s < 40; s += 0.25) if (lavaAt(c.x + nx * s, c.z + nz * s)) hi = s;
  for (let s = 0; s > -40; s -= 0.25) if (lavaAt(c.x + nx * s, c.z + nz * s)) lo = s;
  const ramp = 7.5;
  const endLo = islandMacro(c.x + nx * (lo - ramp), c.z + nz * (lo - ramp));
  const endHi = islandMacro(c.x + nx * (hi + ramp), c.z + nz * (hi + ramp));
  let top = -Infinity;
  for (let s = lo - 0.5; s <= hi + 0.5; s += 0.5) top = Math.max(top, islandMacro(c.x + nx * s, c.z + nz * s));
  // The lava ribbon's top is about ground + 0.9 at its middle; the deck sits well above it.
  const deckY = Math.max(Math.min(endLo, endHi) + 0.3, top + 1.45) + 0.1;
  return { id, flow, d, x: c.x, z: c.z, nx, nz, lo, hi, ramp, halfW: 1.7, deckY, endLo, endHi };
}

export const BASALT_BRIDGES: readonly BasaltBridge[] = [makeBridge("basalt-bridge-south", 10, 218), makeBridge("basalt-bridge-branch", 5, 186)];

/** Local (u across, v along the river) of a world point on bridge b. */
export function bridgeLocal(b: BasaltBridge, x: number, z: number) {
  const dx = x - b.x;
  const dz = z - b.z;
  return { u: dx * b.nx + dz * b.nz, v: -dx * b.nz + dz * b.nx };
}

const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

/** Deck height at local u: bank level at the ends, easing up to the flat deck over the lava. */
export function bridgeDeckAt(b: BasaltBridge, u: number) {
  const a0 = b.lo - b.ramp;
  const a1 = b.hi + b.ramp;
  if (u <= b.lo - 0.6 && u >= a0) return b.endLo + (b.deckY - b.endLo) * smooth((u - a0) / (b.lo - 0.6 - a0));
  if (u >= b.hi + 0.6 && u <= a1) return b.endHi + (b.deckY - b.endHi) * smooth((a1 - u) / (a1 - (b.hi + 0.6)));
  if (u < a0 || u > a1) return -Infinity;
  return b.deckY;
}

/** The basalt deck under (x, z), or null. Used by heightAt as a walk-on overlay. */
export function basaltBridgeDeck(x: number, z: number): number | null {
  if (Math.hypot(x - VX, z - VZ) > VOLCANO.r) return null;
  for (const b of BASALT_BRIDGES) {
    const p = bridgeLocal(b, x, z);
    if (Math.abs(p.v) > b.halfW) continue;
    if (p.u < b.lo - b.ramp || p.u > b.hi + b.ramp) continue;
    return bridgeDeckAt(b, p.u);
  }
  return null;
}

/** On a bridge deck (with a small margin), where lava must not hurt or bounce the hero. */
export function onBasaltBridge(x: number, z: number, pad = 0.3) {
  for (const b of BASALT_BRIDGES) {
    const p = bridgeLocal(b, x, z);
    if (Math.abs(p.v) <= b.halfW + pad && p.u >= b.lo - b.ramp - pad && p.u <= b.hi + b.ramp + pad) return true;
  }
  return false;
}

/* --------------------------------- landmarks --------------------------------- */

export type VolcanoMarkId = "arch" | "cairn";
export type VolcanoMark = { id: VolcanoMarkId; name: string; x: number; z: number; yaw: number; r: number };
export const VOLCANO_MARKS: readonly VolcanoMark[] = [
  // The arch opening faces the Ember Peak waystone (-680, 820) and the mountain.
  { id: "arch", name: "Basalt Arch", x: -600, z: 720, yaw: Math.atan2(720 - 820, -600 - -680) + Math.PI / 2, r: 6 },
  { id: "cairn", name: "Cinder Cairn", x: -730, z: 640, yaw: 0.6, r: 5 },
];
export const VOLCANO_DRAW_R = 420;
export const ARCH_HALF = 2.6;
/** Hidden stash tucked behind the Cinder Cairn (local -z side). */
export const CAIRN_STASH = { key: "volcano-cinder-cairn", coins: 40, lx: 0.3, lz: -1.6, reach: 1.2 };

export function volcanoMark(id: VolcanoMarkId) {
  return VOLCANO_MARKS.find((m) => m.id === id)!;
}
export function markWorld(m: { x: number; z: number; yaw: number }, lx: number, lz: number) {
  const c = Math.cos(m.yaw);
  const s = Math.sin(m.yaw);
  return { x: m.x + lx * c + lz * s, z: m.z - lx * s + lz * c };
}
export function cairnStashSpot() {
  return markWorld(volcanoMark("cairn"), CAIRN_STASH.lx, CAIRN_STASH.lz);
}

/* --------------------------- columns, boulders, cracks --------------------------- */

export type VolcProp = { x: number; y: number; z: number; s: number; yaw: number; v: number };

function clearSpot(x: number, z: number, r: number, lavaPad: number) {
  if (lavaDistance(x, z, lavaPad + 2) < lavaPad) return false;
  if (onBasaltBridge(x, z, r + 3)) return false;
  for (const m of VOLCANO_MARKS) if (Math.hypot(x - m.x, z - m.z) < m.r + r + 2) return false;
  if (Math.hypot(x - -680, z - 820) < 9 + r) return false; // Ember Peak waystone
  for (const c of volcanoCrags()) if (Math.hypot(x - c.x, z - c.z) < c.r + r + 2) return false;
  if (nearTrail(x, z, r + 1.2)) return false;
  return true;
}

let columns: VolcProp[] | null = null;
/** Clusters of basalt columns on the mid and lower slopes, on the landward sides. */
export function basaltColumnSpots(): VolcProp[] {
  if (columns) return columns;
  const out: VolcProp[] = [];
  let k = 0;
  for (let i = 0; i < 26; i++) {
    const a = -2.6 + (i / 25) * 4.6 + (hash(i, 3) - 0.5) * 0.12;
    const d = 120 + hash(i, 7) * 190;
    const c = polar(d, a);
    if (slopeAt(c.x, c.z) > 0.75) continue;
    if (!clearSpot(c.x, c.z, 5, 7)) continue;
    const n = 3 + Math.floor(hash(i, 11) * 3);
    for (let j = 0; j < n; j++) {
      const ja = hash(i * 7 + j, 13) * Math.PI * 2;
      const jd = j === 0 ? 0 : 2.2 + hash(i * 5 + j, 17) * 2.6;
      const x = c.x + Math.cos(ja) * jd;
      const z = c.z + Math.sin(ja) * jd;
      if (!clearSpot(x, z, 2.5, 5)) continue;
      let lo = Infinity;
      for (let q = 0; q < 6; q++) lo = Math.min(lo, islandMacro(x + Math.cos(q) * 1.4, z + Math.sin(q) * 1.4));
      const s = (j === 0 ? 1.5 : 0.9) + hash(k, 19) * 0.7;
      out.push({ x, y: lo - 0.8, z, s, yaw: hash(k, 23) * Math.PI * 2, v: k % 2 });
      k++;
    }
  }
  columns = out;
  return out;
}

let boulders: VolcProp[] | null = null;
/** Charred volcanic boulders scattered over the ash slopes and foot. */
export function charredBoulders(): VolcProp[] {
  if (boulders) return boulders;
  const out: VolcProp[] = [];
  for (let i = 0; i < 90; i++) {
    const a = -2.9 + hash(i, 31) * 5.2;
    const d = 110 + Math.sqrt(hash(i, 37)) * 250;
    const c = polar(d, a);
    if (slopeAt(c.x, c.z) > 0.9) continue;
    if (!clearSpot(c.x, c.z, 2.5, 3.5)) continue;
    if (basaltColumnSpots().some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 4)) continue;
    if (out.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 7)) continue;
    const s = 0.7 + hash(i, 41) * 1.1;
    out.push({ x: c.x, y: islandMacro(c.x, c.z) - s * 0.35, z: c.z, s, yaw: hash(i, 43) * Math.PI * 2, v: i % 3 });
  }
  boulders = out;
  return out;
}

export type MagmaCrack = { pts: { x: number; z: number }[]; w: number };
let cracks: MagmaCrack[] | null = null;
/** Glowing fissures in the ash, running beside the lava rivers on the lower slopes. */
export function magmaCracks(): MagmaCrack[] {
  if (cracks) return cracks;
  const out: MagmaCrack[] = [];
  for (let fi = 0; fi < 10; fi++) {
    const f = LAVA_FLOWS[fi]!;
    for (let j = 0; j < 3; j++) {
      const d0 = Math.max(f.d0 ?? VOLCANO.crater, 120) + 10 + j * 42 + hash(fi, j) * 14;
      if (d0 > f.end - 12) continue;
      const side = (fi + j) % 2 === 0 ? 1 : -1;
      const pts: { x: number; z: number }[] = [];
      let ok = true;
      for (let t = 0; t <= 6; t++) {
        const d = d0 + t * 3.2;
        const a = lavaFlowAngle(f, d);
        const off = side * (15 + 4 * Math.sin(t * 0.9 + fi) + hash(fi * 3 + j, t) * 3);
        const aa = a + off / d;
        const p = polar(d, aa);
        const ld = lavaDistance(p.x, p.z, 8);
        if (ld < 3 || slopeAt(p.x, p.z) > 0.8 || onBasaltBridge(p.x, p.z, 4)) ok = false;
        for (const m of VOLCANO_MARKS) if (Math.hypot(p.x - m.x, p.z - m.z) < m.r + 2) ok = false;
        pts.push(p);
      }
      if (ok) out.push({ pts, w: 0.45 + hash(fi, j + 5) * 0.3 });
    }
  }
  cracks = out;
  return out;
}

/* ---------------------------------- trails ---------------------------------- */

/** Where a bridge's approach ends, `pad` m past the end of its ramp (side +1 = the hi bank, -1 = the lo bank). */
export function bridgeApproach(b: BasaltBridge, side: 1 | -1, pad = 2.5): { x: number; z: number } {
  const u = side > 0 ? b.hi + b.ramp + pad : b.lo - b.ramp - pad;
  return { x: b.x + b.nx * u, z: b.z + b.nz * u };
}

export type TrailLine = { x: number; z: number }[];
let trails: TrailLine[] | null = null;
/**
 * Walkable basalt-slab trails (each point checked clear of lava, cliffs and props):
 *  waystone side -> south bridge (north-east end); south bridge south-west end -> Cinder Cairn;
 *  south bridge north-east end -> branch bridge north-east end (both on the north bank); arch -> waystone side.
 * The branch bridge's far (south-west) bank is reached by crossing it.
 */
export function volcanoTrails(): TrailLine[] {
  if (trails) return trails;
  const bA = BASALT_BRIDGES[0]!;
  const bB = BASALT_BRIDGES[1]!;
  const pt = (p: { x: number; z: number }) => ({ x: p.x, z: p.z });
  trails = [
    [{ x: -676, z: 812 }, { x: -690, z: 790 }, { x: -706, z: 770 }, { x: -690, z: 761 }, { x: -672, z: 746 }, { x: -656, z: 732 }, { x: -658, z: 724 }, { x: -662, z: 720 }, { x: -700, z: 719 }, { x: -724, z: 720 }, { x: -729, z: 720 }, { x: -731, z: 719 }, { x: -737, z: 716 }, { x: -742, z: 713 }, { x: -742, z: 710 }, { x: -746, z: 707 }, { x: -750, z: 704 }, { x: -755, z: 701 }, { x: -760, z: 699 }, pt(bridgeApproach(bA, -1, 3))],
    [pt(bridgeApproach(bA, -1)), { x: -750, z: 670 }, { x: -728, z: 642 }],
    [pt(bridgeApproach(bA, 1)), pt(bridgeApproach(bB, 1))],
    [{ x: -604, z: 722 }, { x: -640, z: 760 }, { x: -676, z: 812 }],
  ];
  return trails;
}
function nearTrail(x: number, z: number, r: number) {
  for (const ln of volcanoTrails())
    for (let s = 0; s < ln.length - 1; s++) {
      const a = ln[s]!;
      const b = ln[s + 1]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
      if (Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) < r) return true;
    }
  // bridge approaches and crossings
  for (const b of BASALT_BRIDGES) {
    const p = bridgeLocal(b, x, z);
    if (Math.abs(p.v) < b.halfW + r && p.u > b.lo - b.ramp - 4 - r && p.u < b.hi + b.ramp + 4 + r) return true;
  }
  return false;
}

/* --------------------------------- collision --------------------------------- */

export type VolcSolid = { x: number; z: number; r: number };
let solids: VolcSolid[] | null = null;
export function volcanoPolishSolids(): VolcSolid[] {
  if (solids) return solids;
  const out: VolcSolid[] = [];
  for (const p of basaltColumnSpots()) out.push({ x: p.x, z: p.z, r: p.s * 1.25 });
  for (const p of charredBoulders()) if (p.s > 1.0) out.push({ x: p.x, z: p.z, r: p.s * 0.9 });
  const arch = volcanoMark("arch");
  for (const s of [-1, 1]) out.push({ ...markWorld(arch, s * ARCH_HALF, 0), r: 0.8 });
  out.push({ ...volcanoMark("cairn"), r: 0.9 });
  solids = out;
  return out;
}

export const HERO_R = 0.35;
export function collideVolcanoPolish(x: number, z: number): { x: number; z: number } | null {
  if (Math.hypot(x - VX, z - VZ) > VOLCANO.r * 1.4) return null;
  let hit = false;
  for (const s of volcanoPolishSolids()) {
    if (Math.abs(x - s.x) > 5 || Math.abs(z - s.z) > 5) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    const d = Math.hypot(dx, dz);
    const R = s.r + HERO_R;
    if (d >= R) continue;
    hit = true;
    if (d < 1e-6) {
      x = s.x + R;
      continue;
    }
    x = s.x + (dx / d) * R;
    z = s.z + (dz / d) * R;
  }
  return hit ? { x, z } : null;
}

/* ------------------------------- lava edge bounce ------------------------------- */

/**
 * Where to pop the hero back to when he walks into shallow lava: straight back toward (sx, sz) (where he stood a
 * moment ago, on safe ground), else the nearest safe bank. Returns null if nowhere safe is within reach.
 */
export function lavaBounceTarget(x: number, z: number, sx: number, sz: number): { x: number; z: number } | null {
  const safe = (px: number, pz: number) => !lavaAt(px, pz) || onBasaltBridge(px, pz);
  const dx = sx - x;
  const dz = sz - z;
  const dl = Math.hypot(dx, dz);
  if (dl > 0.05 && dl < 14) {
    for (let t = 0.3; t <= dl + 1.2; t += 0.3) {
      const px = x + (dx / dl) * t;
      const pz = z + (dz / dl) * t;
      if (safe(px, pz)) return { x: px + (dx / dl) * 0.6, z: pz + (dz / dl) * 0.6 };
    }
  }
  let best: { x: number; z: number } | null = null;
  let bd = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (let t = 0.5; t <= 16; t += 0.5) {
      const px = x + Math.cos(a) * t;
      const pz = z + Math.sin(a) * t;
      if (safe(px, pz)) {
        if (t < bd) {
          bd = t;
          best = { x: px + Math.cos(a) * 0.6, z: pz + Math.sin(a) * 0.6 };
        }
        break;
      }
    }
  }
  return best;
}
