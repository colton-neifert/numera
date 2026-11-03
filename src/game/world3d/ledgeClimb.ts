/**
 * Run 175 LEDGE_CLIMB (Payton): three automatic climbs, like Zelda.
 *  - hop:    a knee-high ledge (0.3-0.75 m) - run into it and he hops up by himself.
 *  - mantle: a chest-high ledge (0.75-1.45 m) - a small jump, hands on top, pull up (a knee comes up onto it).
 *  - grab:   taller than him but in reach (1.45-2.4 m) - a jump with both arms up, he hangs by the hands, then pulls
 *            himself up and climbs over.
 * Climbs only start on surfaces registered here (ledges, the tops of push blocks), so stairs and other floors
 * keep their old step-up / wall behaviour and no existing puzzle wall becomes climbable.
 * Pure helpers (no three.js) so scripts/ledge.test.mjs can check them.
 */
export type LedgeKind = "hop" | "mantle" | "grab";
export type ClimbRect = { id: string; x0: number; x1: number; z0: number; z1: number; top: number };
export type LedgeClimb = {
  kind: LedgeKind;
  t: number;
  dur: number;
  x0: number; y0: number; z0: number; // where he started (outside the ledge)
  wx: number; wz: number; // at the wall face (hands on the edge)
  x1: number; z1: number; // standing on top, a step in
  top: number;
};

// Kept on globalThis so a hot-reloaded copy of this module (and QA scripts that import it) share one registry.
const G = globalThis as typeof globalThis & { __climbRects?: Map<string, ClimbRect & { show?: boolean; base?: number }>; __climbVersion?: { n: number } };
const rects = (G.__climbRects ??= new Map());
/** Bumped on every change so the stone meshes (ledgeStones.tsx) rebuild. */
export const climbVersion = (G.__climbVersion ??= { n: 0 });
export function setClimbRect(r: ClimbRect & { show?: boolean; base?: number }) {
  const o = rects.get(r.id);
  if (o && o.x0 === r.x0 && o.x1 === r.x1 && o.z0 === r.z0 && o.z1 === r.z1 && o.top === r.top && o.show === r.show) return;
  rects.set(r.id, r);
  climbVersion.n++;
}
export function clearClimbRects(prefix = "") {
  for (const k of [...rects.keys()])
    if (k.startsWith(prefix)) {
      rects.delete(k);
      climbVersion.n++;
    }
}
export function climbRects() {
  return [...rects.values()];
}
/** The top of the highest registered climbable surface under (x, z), or 0. */
export function climbTopAt(x: number, z: number) {
  let y = 0;
  for (const r of rects.values()) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y = Math.max(y, r.top);
  return y;
}
export function ledgeKind(rise: number): LedgeKind | null {
  if (rise < 0.3) return null;
  if (rise < 0.75) return "hop";
  if (rise < 1.45) return "mantle";
  if (rise <= 2.4) return "grab";
  return null;
}
/** Run 177 LEDGE_SNAP: snappier OoT auto-ledge (was hop 0.42 / mantle 0.92 / grab 1.35). */
export const LEDGE_DUR: Record<LedgeKind, number> = { hop: 0.34, mantle: 0.78, grab: 1.15 };

const sstep = (u: number) => u * u * (3 - 2 * u);
const seg = (u: number, a: number, b: number) => Math.max(0, Math.min(1, (u - a) / (b - a)));

/**
 * Start a climb: the hero was at (px, pz, py) and tried to step into (nx, nz) whose floor is `top`. Walks the line
 * in 5 cm steps to find the edge; returns null when it isn't a climb.
 */
export function startLedge(px: number, py: number, pz: number, nx: number, nz: number, yaw: number, floorAt: (x: number, z: number) => number): LedgeClimb | null {
  const top = floorAt(nx, nz);
  const kind = ledgeKind(top - py);
  if (!kind) return null;
  let dx = nx - px, dz = nz - pz;
  let L = Math.hypot(dx, dz);
  if (L < 1e-4) {
    dx = -Math.sin(yaw);
    dz = -Math.cos(yaw);
    L = 1;
  }
  const ux = dx / L, uz = dz / L;
  // the edge: the first point along his line that is on the ledge
  let ex = nx, ez = nz;
  for (let s = -0.6; s <= L + 0.05; s += 0.05) {
    const x = px + ux * s, z = pz + uz * s;
    if (floorAt(x, z) >= top - 0.02) {
      ex = x;
      ez = z;
      break;
    }
  }
  // standing spot on top must be on the ledge too (a thin wall top is not a ledge).
  // Run 177 LEDGE_PLANT: step farther in (0.5 → 0.72) so feet clear the lip instead of hanging off the edge.
  const sx = ex + ux * 0.72, sz = ez + uz * 0.72;
  if (floorAt(sx, sz) < top - 0.05) return null;
  const back = kind === "hop" ? 0.45 : 0.34;
  return { kind, t: 0, dur: LEDGE_DUR[kind], x0: px, y0: py, z0: pz, wx: ex - ux * back, wz: ez - uz * back, x1: sx, z1: sz, top };
}

/** Where his feet are at time t of the climb. */
export function ledgeAt(c: LedgeClimb): { x: number; y: number; z: number; u: number; done: boolean } {
  const u = Math.min(1, c.t / c.dur);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  let x: number, y: number, z: number;
  if (c.kind === "hop") {
    // OoT knee-hop: quick crouch-rise arc, feet clear the lip early, soft land on top.
    const s = sstep(seg(u, 0, 0.88));
    x = lerp(c.x0, c.x1, s);
    z = lerp(c.z0, c.z1, s);
    const rise = sstep(seg(u, 0.05, 0.62));
    y = lerp(c.y0, c.top, rise) + 0.38 * Math.sin(Math.PI * Math.min(1, u / 0.78));
  } else if (c.kind === "mantle") {
    // 0-0.22 jump to the wall, hands on top; 0.22-0.68 press + knee up; 0.68-1 step in
    const a = sstep(seg(u, 0, 0.22)), b = sstep(seg(u, 0.22, 0.68)), d = sstep(seg(u, 0.68, 1));
    const yHands = Math.max(c.y0, c.top - 0.95);
    // linger at the hands-on-lip beat, then commit over the edge
    const inK = Math.max(d, 0.38 * b * b);
    x = lerp(lerp(c.x0, c.wx, a), c.x1, inK);
    z = lerp(lerp(c.z0, c.wz, a), c.z1, inK);
    y = u < 0.22 ? lerp(c.y0, yHands, a) + 0.16 * Math.sin(Math.PI * a) : u < 0.68 ? lerp(yHands, c.top, b) : c.top;
  } else {
    // 0-0.2 jump arms up; 0.2-0.4 hang; 0.4-0.78 pull; 0.78-1 climb over
    const a = sstep(seg(u, 0, 0.2)), b = sstep(seg(u, 0.4, 0.78)), d = sstep(seg(u, 0.78, 1));
    const yHang = Math.max(c.y0 + 0.12, c.top - 2.0);
    const inK = Math.max(d, 0.4 * b * b);
    x = lerp(lerp(c.x0, c.wx, a), c.x1, inK);
    z = lerp(lerp(c.z0, c.wz, a), c.z1, inK);
    const sway = u > 0.2 && u < 0.42 ? Math.sin((u - 0.2) * 26) * 0.02 : 0;
    y = u < 0.2 ? lerp(c.y0, yHang, a) + 0.14 * Math.sin(Math.PI * a) : u < 0.4 ? yHang + sway : u < 0.78 ? lerp(yHang, c.top, b) : c.top;
  }
  return { x, y, z, u, done: u >= 1 };
}
