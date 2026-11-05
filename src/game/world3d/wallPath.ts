// Run 158 b29 WALL_PATHS (Payton: region exits through the boundary wall). Each Oakstead Field gate is no longer a
// straight cut you can see through: it is a short open-top canyon path through the one thick cliff, bending in an S
// so the far side never shows. Partway in, the game takes over: the hero walks on by himself, the screen fades slowly
// to black, he comes back in walking out of the far end of the same path, and control returns past the mouth.
// The cliff walls are tall and the camera stays low inside the path, so its open top never shows.
// Local frame per gate: s along the wall (tangent), r out from the field edge (0 = edge, the inner face is at 1.9,
// the outer at 12.4). Shapes are control points in (s, r), smoothed.
import { CASTLE_FIELD, castleDent, fieldEdgePoint, heightAt } from "./field";
import { live } from "./live";

export type PathGate = { id: string; a: number };
/** The four field gates (same angles as castleField FIELD_GATES; not imported, to keep this module cycle-free). */
const GATES: PathGate[] = [
  { id: "village", a: -Math.PI / 2 },
  { id: "meadow", a: 0 },
  { id: "high", a: 0.654 },
  { id: "north", a: Math.PI / 2 },
];
/** Walkable half-width of the path floor (m): the horse fits. */
export const PATH_W = 2.35; // Run 177 CLIFF_SOLID: wider path floor — less wedge in gate cuts
/** How far along the wall the path's rock block reaches either side of the gate line (m). */
export const PATH_CUT = 8.2;
/** Radial span of the rock block (m from the field edge): a buttress 3 m into the field, out to the outer foot. */
export const PATH_R0 = -3.4;
export const PATH_R1 = 13.0;
const SHAPE: [number, number][] = [
  [0, -9],
  [0, -1.8],
  [-5.0, 2.6],
  [-5.0, 6.2],
  [0, 10.4],
  [0, 18],
];
// North: the two tall cliff towers stand either side at r ~2 (meadowArt CLIFF_TOWERS), so its bend sits further out.
const SHAPE_NORTH: [number, number][] = [
  [0, -9],
  [0, 2.4],
  [-4.4, 6.0],
  [-4.4, 8.0],
  [0, 11.2],
  [0, 18],
];

export type Frame = {
  g: PathGate;
  ox: number;
  oz: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  /** Sampled centre line (local s, r) and arc length. */
  pts: { s: number; r: number; u: number }[];
  len: number;
  /** Trigger arc lengths (in from the field side / in from the outside) and the walk-out ends. */
  uIn: number;
  uOut: number;
  uMidA: number;
  uMidB: number;
  uEndIn: number;
  uEndOut: number;
  hTop: number;
};

function cr(a: number, b: number, c: number, d: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}
function uAtR(pts: Frame["pts"], r: number, fromEnd: boolean) {
  if (!fromEnd) {
    for (const p of pts) if (p.r >= r) return p.u;
  } else {
    for (let i = pts.length - 1; i >= 0; i--) if (pts[i]!.r <= r) return pts[i]!.u;
  }
  return 0;
}

let frames: Frame[] | null = null;
export function pathFrames(): Frame[] {
  if (frames) return frames;
  frames = GATES.map((g) => {
    const o = fieldEdgePoint(g.a, 0);
    const q = fieldEdgePoint(g.a, 1);
    let nx = q.x - o.x;
    let nz = q.z - o.z;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    const shape = g.id === "north" ? SHAPE_NORTH : SHAPE;
    const pts: Frame["pts"] = [];
    const ctl = [shape[0]!, ...shape, shape[shape.length - 1]!];
    for (let i = 1; i < ctl.length - 2; i++) {
      for (let k = 0; k < 12; k++) {
        const t = k / 12;
        pts.push({ s: cr(ctl[i - 1]![0], ctl[i]![0], ctl[i + 1]![0], ctl[i + 2]![0], t), r: cr(ctl[i - 1]![1], ctl[i]![1], ctl[i + 1]![1], ctl[i + 2]![1], t), u: 0 });
      }
    }
    const last = shape[shape.length - 1]!;
    pts.push({ s: last[0], r: last[1], u: 0 });
    let u = 0;
    for (let i = 1; i < pts.length; i++) {
      u += Math.hypot(pts[i]!.s - pts[i - 1]!.s, pts[i]!.r - pts[i - 1]!.r);
      pts[i]!.u = u;
    }
    const north = g.id === "north";
    const f: Frame = {
      g,
      ox: o.x,
      oz: o.z,
      nx,
      nz,
      tx: -nz,
      tz: nx,
      pts,
      len: u,
      uIn: uAtR(pts, north ? 3.4 : 0.6, false),
      uOut: uAtR(pts, north ? 10.4 : 9.6, true),
      uMidA: uAtR(pts, north ? 6.0 : 2.6, false),
      uMidB: uAtR(pts, north ? 8.0 : 6.2, true),
      uEndIn: uAtR(pts, -4.2, false),
      uEndOut: uAtR(pts, 15.2, true),
      hTop: 16 + castleDent(g.a) * 9,
    };
    return f;
  });
  return frames;
}

export function toLocal(f: Frame, x: number, z: number) {
  const dx = x - f.ox;
  const dz = z - f.oz;
  return { s: dx * f.tx + dz * f.tz, r: dx * f.nx + dz * f.nz };
}
export function toWorld(f: Frame, s: number, r: number) {
  return { x: f.ox + f.tx * s + f.nx * r, z: f.oz + f.tz * s + f.nz * r };
}
/** Nearest point on the centre line: distance, arc length and the local direction there. */
export function nearestOn(f: Frame, s: number, r: number) {
  let best = { d: Infinity, u: 0, s: 0, r: 0, ds: 0, dr: 1 };
  const P = f.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i]!;
    const b = P[i + 1]!;
    const es = b.s - a.s;
    const er = b.r - a.r;
    const L2 = es * es + er * er || 1e-6;
    const t = Math.max(0, Math.min(1, ((s - a.s) * es + (r - a.r) * er) / L2));
    const ps = a.s + es * t;
    const pr = a.r + er * t;
    const d = Math.hypot(s - ps, r - pr);
    if (d < best.d) {
      const L = Math.sqrt(L2);
      best = { d, u: a.u + (b.u - a.u) * t, s: ps, r: pr, ds: es / L, dr: er / L };
    }
  }
  return best;
}
/** Point on the centre line at arc length u (local), with its direction. */
export function pointAt(f: Frame, u: number) {
  const P = f.pts;
  const uu = Math.max(0, Math.min(f.len, u));
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i]!;
    const b = P[i + 1]!;
    if (uu <= b.u || i === P.length - 2) {
      const t = (uu - a.u) / (b.u - a.u || 1);
      const L = b.u - a.u || 1;
      return { s: a.s + (b.s - a.s) * t, r: a.r + (b.r - a.r) * t, ds: (b.s - a.s) / L, dr: (b.r - a.r) / L };
    }
  }
  return { s: 0, r: 0, ds: 0, dr: 1 };
}

/** Inside one gate's rock block (where the path, not the ring, decides what is solid)? */
export function blockLocal(f: Frame, s: number, r: number) {
  if (Math.abs(s) > PATH_CUT || r > PATH_R1) return false;
  // The buttress tapers back to the cliff face toward the block's ends.
  const k = Math.max(0, Math.min(1, (Math.abs(s) - (PATH_CUT - 3)) / 3));
  const r0 = PATH_R0 + (1.4 - PATH_R0) * k * k * (3 - 2 * k);
  return r > r0;
}
export function frameAt(x: number, z: number) {
  for (const f of pathFrames()) {
    const p = toLocal(f, x, z);
    if (Math.abs(p.s) < PATH_CUT + 2 && p.r > PATH_R0 - 2 && p.r < PATH_R1 + 2) return { f, ...p };
  }
  return null;
}

/** Hero collision in a gate's rock block: only the path floor is open. null = not in a block (the ring decides). */
export function collideWallPath(nx: number, nz: number): { x: number; z: number } | null | "open" {
  const at = frameAt(nx, nz);
  if (!at || !blockLocal(at.f, at.s, at.r)) return null;
  const n = nearestOn(at.f, at.s, at.r);
  const lim = PATH_W - 0.4;
  if (n.d <= lim) return "open";
  // Far from the path (the buttress's outer faces): just stop, never slide him across rock onto the path.
  if (n.d > lim + 1.0) {
    const was = frameAt(live.x, live.z);
    if (!was || !blockLocal(was.f, was.s, was.r)) return { x: live.x, z: live.z };
  }
  const k = lim / (n.d || 1);
  const s = n.s + (at.s - n.s) * k;
  const r = n.r + (at.r - n.r) * k;
  return toWorld(at.f, s, r);
}

/** Rock height (m above the ground) of a gate block at a local point: tall walls, the path floor open. */
export function blockHeight(f: Frame, s: number, r: number, noise: number) {
  if (!blockLocal(f, s, r)) return 0;
  const n = nearestOn(f, s, r);
  const sm = (a: number, b: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const open = 1 - sm(PATH_W - 0.15, PATH_W + 0.75, n.d);
  const k = Math.max(0, Math.min(1, (Math.abs(s) - (PATH_CUT - 3)) / 3));
  const r0 = PATH_R0 + (1.4 - PATH_R0) * k * k * (3 - 2 * k);
  const env = sm(r0, r0 + 0.9, r) * (1 - sm(PATH_R1 - 0.9, PATH_R1, r));
  return (f.hTop + noise) * env * (1 - open);
}

// ---------------------------------------------------------------------------------------------------------------
// The walk-through.
export type PathWalk = {
  id: string;
  t: number;
  phase: "walk" | "black" | "in";
  u: number;
  dir: 1 | -1;
  /** Arc length where the fade starts its jump and where control returns. */
  jumpTo: number;
  end: number;
};
const prevU = new Map<string, number>();
let coolUntil = 0;
const WALK = 3.1;

function place(f: Frame, u: number, dir: 1 | -1) {
  const p = pointAt(f, u);
  const w = toWorld(f, p.s, p.r);
  live.x = w.x;
  live.z = w.z;
  live.y = heightAt(w.x, w.z);
  const fx = (f.tx * p.ds + f.nx * p.dr) * dir;
  const fz = (f.tz * p.ds + f.nz * p.dr) * dir;
  live.yaw = Math.atan2(-fx, -fz);
  if (live.mounted) {
    live.horseX = live.x;
    live.horseZ = live.z;
    live.horseYaw = live.yaw;
  }
}

/** Watch for the hero walking partway into a path (call each frame on the surface when free). */
export function watchWallPath(free: boolean) {
  if (live.wallPath) return;
  const at = frameAt(live.x, live.z);
  if (!at) {
    prevU.clear();
    return;
  }
  const n = nearestOn(at.f, at.s, at.r);
  const was = prevU.get(at.f.g.id);
  prevU.set(at.f.g.id, n.u);
  if (!free || n.d > PATH_W + 0.3 || was == null || live.playT < coolUntil) return;
  const f = at.f;
  if (was < f.uIn && n.u >= f.uIn) {
    live.wallPath = { id: f.g.id, t: 0, phase: "walk", u: n.u, dir: 1, jumpTo: f.uMidB, end: f.uEndOut };
  } else if (was > f.uOut && n.u <= f.uOut) {
    live.wallPath = { id: f.g.id, t: 0, phase: "walk", u: n.u, dir: -1, jumpTo: f.uMidA, end: f.uEndIn };
  }
  if (live.wallPath) live.speed = WALK;
}

/** Step the walk-through (fade out walking, black, fade in walking out). Returns true while it has control. */
export function stepWallPath(dt: number) {
  const w = live.wallPath;
  if (!w) return false;
  const f = pathFrames().find((q) => q.g.id === w.id)!;
  w.t += dt;
  live.speed = WALK;
  if (w.phase === "walk") {
    w.u += WALK * dt * w.dir;
    place(f, w.u, w.dir);
    live.sleepFade = Math.min(1, w.t / 1.15);
    if (w.t >= 1.2) {
      w.phase = "black";
      w.t = 0;
      live.sleepFade = 1;
    }
  } else if (w.phase === "black") {
    live.sleepFade = 1;
    if (w.t > 0.35) {
      w.phase = "in";
      w.t = 0;
      w.u = w.jumpTo;
      place(f, w.u, w.dir);
      wallCamSnap.on = true;
    }
  } else {
    w.u += WALK * dt * w.dir;
    place(f, w.u, w.dir);
    live.sleepFade = Math.max(0, 1 - w.t / 1.1);
    if ((w.dir > 0 ? w.u >= w.end : w.u <= w.end) && w.t > 1.1) {
      live.sleepFade = 0;
      live.wallPath = null;
      coolUntil = live.playT + 1.0;
      prevU.clear();
    }
  }
  return true;
}
export const wallCamSnap = { on: false };

/**
 * Low path camera: while the hero is on a path floor, the camera sits on the path a few metres behind him (by arc
 * length), 2.1 m up, looking just past him. The walls stand 16 m+ either side, so no view up reaches the open top.
 * Returns null outside a path.
 */
export function wallPathCam() {
  const at = frameAt(live.x, live.z);
  if (!at || !blockLocal(at.f, at.s, at.r)) {
    if (!live.wallPath) return null;
  }
  const f = at?.f ?? pathFrames().find((q) => q.g.id === live.wallPath!.id)!;
  const p = toLocal(f, live.x, live.z);
  const n = nearestOn(f, p.s, p.r);
  if (n.d > PATH_W + 0.6) return null;
  // Which way is he heading along the path: the auto-walk's direction, else his facing.
  let dir: number = live.wallPath?.dir ?? 0;
  if (!dir) {
    const fx = -Math.sin(live.yaw);
    const fz = -Math.cos(live.yaw);
    const ls = fx * f.tx + fz * f.tz;
    const lr = fx * f.nx + fz * f.nz;
    dir = ls * n.ds + lr * n.dr >= 0 ? 1 : -1;
  }
  const back = pointAt(f, n.u - dir * 3.6);
  const ahead = pointAt(f, n.u + dir * 2.4);
  const c = toWorld(f, back.s, back.r);
  const l = toWorld(f, ahead.s, ahead.r);
  const gy = heightAt(live.x, live.z);
  return { x: c.x, y: Math.max(heightAt(c.x, c.z), gy) + 2.1, z: c.z, lx: l.x, ly: gy + 1.2, lz: l.z };
}

/** A save/warp point inside a block's rock is moved onto the path's field-side end. */
export function safeFromPath(x: number, z: number) {
  const at = frameAt(x, z);
  if (!at || !blockLocal(at.f, at.s, at.r)) return { x, z };
  const n = nearestOn(at.f, at.s, at.r);
  if (n.d < PATH_W - 0.4) return { x, z };
  const p = pointAt(at.f, at.f.uEndIn);
  return toWorld(at.f, p.s, p.r);
}
void CASTLE_FIELD;

/** Is (x, z) inside a gate's rock block (props, grass and flowers keep out; only the path floor is open)? */
export function inPathBlock(x: number, z: number, pad = 0.6) {
  for (const f of pathFrames()) {
    const p = toLocal(f, x, z);
    if (Math.abs(p.s) > PATH_CUT + pad || p.r < PATH_R0 - pad || p.r > PATH_R1 + pad) continue;
    if (blockLocal(f, Math.sign(p.s) * Math.min(Math.abs(p.s), PATH_CUT - 0.01), p.r + pad)) return true;
  }
  return false;
}
