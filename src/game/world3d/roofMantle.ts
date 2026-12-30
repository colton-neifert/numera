/**
 * NUM-206 ROOF_MANTLE (Kal: "the spot where the roof is coming down is like in your way, you should grab onto it and
 * pull yourself up").
 *
 * Pure, timed pull-up over a roof edge, about 0.9 s, driven only by elapsed time (same result at 30 and 60 fps):
 *   reach  0.00-0.20  he swings out from under the overhang to just outside the edge and reaches up to grab it
 *   hang   0.20-0.38  he hangs from the edge, arms straight (the only time he can let go)
 *   pull   0.38-0.60  he pulls his chest up until it is over the edge
 *   knee   0.60-0.80  a knee comes over and he moves in onto the roof
 *   stand  0.80-0.90  he stands up on the real roof surface
 * The body origin is the feet. Nothing is allocated per frame: callers keep one Mantle and one MantlePose.
 */

export type MantlePhase = "reach" | "hang" | "pull" | "knee" | "stand" | "done" | "dropped";

export const MANTLE_T = { reach: 0.2, hang: 0.38, pull: 0.6, knee: 0.8, end: 0.9 } as const;

export type MantleInput = {
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  ez: number;
  nx: number;
  nz: number;
  over: number;
  tall: number;
  roofY: (x: number, z: number) => number;
};

export type Mantle = {
  active: boolean;
  t: number;
  phase: MantlePhase;
  sx: number; sy: number; sz: number;
  ex: number; ey: number; ez: number;
  nx: number; nz: number;
  over: number;
  tall: number;
  roofY: (x: number, z: number) => number;
  /** Signed distance of the start from the edge line along the outward normal (negative = under the overhang). */
  s0: number;
  lx: number; lz: number; ly: number;
  dx: number; dz: number;
  tx: number; tz: number;
  hangY: number;
  outHang: number;
};

export type MantlePose = {
  x: number; y: number; z: number;
  phase: MantlePhase;
  u: number;
  yaw: number;
  done: boolean;
  dropped: boolean;
  /** NUM-206: let go while already over the roof, so he stays standing on it. */
  onRoof?: boolean;
};

export function createMantle(): Mantle {
  return {
    active: false, t: 0, phase: "done",
    sx: 0, sy: 0, sz: 0, ex: 0, ey: 0, ez: 0, nx: 0, nz: 1, over: 0.5, tall: 1.6,
    roofY: () => 0, s0: 0, lx: 0, lz: 0, ly: 0, dx: 0, dz: 0, tx: 0, tz: 0, hangY: 0, outHang: 0.3,
  };
}

export function createMantlePose(): MantlePose {
  return { x: 0, y: 0, z: 0, phase: "done", u: 1, yaw: 0, done: true, dropped: false, onRoof: false };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export function startMantle(m: Mantle, i: MantleInput): Mantle {
  m.active = true;
  m.t = 0;
  m.phase = "reach";
  m.sx = i.sx; m.sy = i.sy; m.sz = i.sz;
  m.ex = i.ex; m.ey = i.ey; m.ez = i.ez;
  const nl = Math.hypot(i.nx, i.nz) || 1;
  m.nx = i.nx / nl; m.nz = i.nz / nl;
  m.over = Math.max(0, i.over);
  m.tall = i.tall > 0.3 ? i.tall : 1.6;
  m.roofY = i.roofY;
  m.s0 = (i.sx - i.ex) * m.nx + (i.sz - i.ez) * m.nz;
  // Sideways offset from the edge point: kept for the whole pull-up so he never slides along the edge.
  m.tx = i.sx - i.ex - m.nx * m.s0;
  m.tz = i.sz - i.ez - m.nz * m.s0;
  const inDist = 0.55 + 0.15 * m.tall;
  m.lx = i.ex - m.nx * inDist;
  m.lz = i.ez - m.nz * inDist;
  const ry = i.roofY(m.lx + m.tx, m.lz + m.tz);
  m.ly = ry > 0 ? ry : i.ey;
  // Where he drops to if he lets go while hanging: outside the edge, at the height he started.
  m.dx = i.ex + m.nx * Math.max(m.s0, OUT_MIN) + m.tx;
  m.dz = i.ez + m.nz * Math.max(m.s0, OUT_MIN) + m.tz;
  // Hang at the height he climbed to (never lower than his start: no dip), feet a bit under the edge.
  m.hangY = m.sy;
  m.outHang = Math.max(m.s0, OUT_MIN + 0.06 * m.tall);
  buildPath(m);
  return m;
}

const OUT_MIN = 0.24;
/** Let-go spot: centre this far outside the outer roof edge, so his whole body is clear of the overhang. */
const DROP_OUT = 0.5;
/** Feet this far above the edge when they cross the lip. */
const LIP_CLEAR = 0.1;
/** Feet this far above the tiles while he brings a knee over and stands. */
const TILE_CLEAR = 0.04;

export function mantlePhaseAt(t: number): MantlePhase {
  if (t < MANTLE_T.reach) return "reach";
  if (t < MANTLE_T.hang) return "hang";
  if (t < MANTLE_T.pull) return "pull";
  if (t < MANTLE_T.knee) return "knee";
  if (t < MANTLE_T.end) return "stand";
  return "done";
}

export function mantleCanDrop(m: Mantle): boolean {
  // NUM-206: back input or A lets go at any point of the pull-up, not only while hanging.
  return m.active && m.phase !== "done" && m.phase !== "dropped";
}

export function dropMantle(m: Mantle): boolean {
  if (!mantleCanDrop(m)) return false;
  m.phase = "dropped";
  m.active = false;
  return true;
}

export function stepMantle(m: Mantle, dt: number, letGo: boolean, out: MantlePose): MantlePose {
  out.yaw = Math.atan2(-m.nx, -m.nz);
  if (m.phase === "dropped") {
    droppedPose(m, out);
    return out;
  }
  if (m.active) {
    m.t = Math.min(MANTLE_T.end, m.t + Math.max(0, dt));
    m.phase = mantlePhaseAt(m.t);
    if (letGo && mantleCanDrop(m)) {
      dropMantle(m);
      droppedPose(m, out);
      return out;
    }
    if (m.t >= MANTLE_T.end) m.active = false;
  }
  sampleMantle(m, m.t, out);
  return out;
}

/** Where he is right now along the pull-up (feet), for deciding the drop spot. */
const dropNow = { x: 0, y: 0, z: 0 };

function droppedPose(m: Mantle, out: MantlePose) {
  // NUM-206: already over the roof (past the lip, feet at the tiles): he lets go onto the roof where he is.
  // Still below the overhang: he drops outside the roof edge, clear of the overhang, from the height he reached.
  sampleMantle(m, m.t, out);
  dropNow.x = out.x; dropNow.y = out.y; dropNow.z = out.z;
  const s = (dropNow.x - m.ex) * m.nx + (dropNow.z - m.ez) * m.nz;
  const surf = m.roofY(dropNow.x, dropNow.z);
  if (s < -0.02 && surf > 0 && dropNow.y >= surf - 0.15) {
    out.x = dropNow.x;
    out.z = dropNow.z;
    out.y = surf;
    out.dropped = false;
    out.phase = "dropped";
    out.u = m.t / MANTLE_T.end;
    out.done = true;
    (out as MantlePose & { onRoof?: boolean }).onRoof = true;
    out.yaw = Math.atan2(-m.nx, -m.nz);
    return;
  }
  (out as MantlePose & { onRoof?: boolean }).onRoof = false;
  const outS = Math.max(s, m.outHang, DROP_OUT);
  out.x = m.ex + m.nx * outS + m.tx;
  out.z = m.ez + m.nz * outS + m.tz;
  out.y = dropNow.y;
  out.phase = "dropped"; out.u = m.t / MANTLE_T.end; out.done = true; out.dropped = true;
  out.yaw = Math.atan2(-m.nx, -m.nz);
}

function roofOr(m: Mantle, inward: number): number {
  const r = m.roofY(m.ex - m.nx * inward + m.tx, m.ez - m.nz * inward + m.tz);
  return r > 0 ? r : m.ey;
}

/** Highest tiles under his body (about 0.3 m around his feet) when he is `inward` metres inside the edge. */
function roofMaxNear(m: Mantle, inward: number): number {
  const cx = m.ex - m.nx * inward + m.tx;
  const cz = m.ez - m.nz * inward + m.tz;
  let best = roofOr(m, inward);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const r = m.roofY(cx + Math.cos(a) * 0.3, cz + Math.sin(a) * 0.3);
    if (r > best) best = r;
  }
  return best;
}

/**
 * The pull-up is a polyline of (s, y) points in the edge frame (s = metres outside the edge along its outward normal),
 * timed so each phase owns its piece. Built once at start; sampling only reads it.
 *   reach: start -> straight out (same height) until clear of the lip -> outside hang spot
 *   pull:  up, still outside the lip, until the feet are above the edge
 *   knee:  over the lip and in onto the roof, feet above the tiles the whole way
 *   stand: further in, down onto the real roof surface
 */
const MAXP = 48;

type PathHolder = Mantle & { n: number; ps: Float64Array; py: Float64Array; pt: Float64Array };

function buildPath(m0: Mantle) {
  const m = m0 as PathHolder;
  if (!m.ps) { m.ps = new Float64Array(MAXP); m.py = new Float64Array(MAXP); m.pt = new Float64Array(MAXP); }
  const T = MANTLE_T;
  let n = 0;
  const add = (s: number, y: number) => { if (n < MAXP) { m.ps[n] = s; m.py[n] = y; n++; } };
  const outHang = m.outHang;
  // reach
  add(m.s0, m.sy);
  if (m.s0 < outHang - 1e-4) add(outHang, m.sy);
  const reachEnd = n - 1;
  // hang (stay)
  add(outHang, m.hangY);
  const hangEnd = n - 1;
  // pull: straight up outside the lip until the feet are above the edge and above the tiles just inside it
  const topY = Math.max(m.ey, roofMaxNear(m, 0.12)) + LIP_CLEAR + 0.1;
  // Pull brings him most of the way up; the knee phase finishes the lift while still outside the lip, so the
  // climb is shared over more time and no frame moves more than 0.15 m.
  const pullTop = Math.max(m.hangY + (topY - m.hangY) * 0.72, m.hangY);
  // Stay at least a body radius outside the lip until the feet are above the tiles.
  // NUM-206: stay a body radius (about 0.32 m) plus margin outside the lip until the feet are above the tiles,
  // so shoulders and head (not just the centre line) clear the thick roof edge.
  const pullS = Math.max(0.46, outHang * 0.6);
  add(pullS, pullTop);
  const pullEnd = n - 1;
  // knee: across the lip, then in, staying above the tiles
  const kneeIn = 0.32;
  add(pullS, topY);
  const steps = 8;
  for (let k = 1; k <= steps; k++) {
    const s = pullS + (-kneeIn - pullS) * (k / steps);
    let y = topY;
    if (s < 0.34) y = Math.max(roofMaxNear(m, Math.max(0, -s)) + TILE_CLEAR + 0.06, m.ey + LIP_CLEAR, Math.min(topY, 1e9));
    add(s, y);
  }
  const kneeEnd = n - 1;
  // stand: in to the landing spot, feet on the tiles
  const inDist = 0.55 + 0.15 * m.tall;
  for (let k = 1; k <= 6; k++) {
    const s = -kneeIn + (-inDist + kneeIn) * (k / 6);
    add(s, k === 6 ? roofOr(m, -s) : roofMaxNear(m, -s) + TILE_CLEAR);
  }
  const standEnd = n - 1;
  m.n = n;
  // time: spread each phase's time along its piece by arc length
  const spans: [number, number, number, number][] = [
    [0, reachEnd, 0, T.reach],
    [reachEnd, hangEnd, T.reach, T.hang],
    [hangEnd, pullEnd, T.hang, T.pull],
    [pullEnd, kneeEnd, T.pull, T.knee],
    [kneeEnd, standEnd, T.knee, T.end],
  ];
  for (const [a, b, t0, t1] of spans) {
    let len = 0;
    for (let k = a + 1; k <= b; k++) len += Math.hypot(m.ps[k] - m.ps[k - 1], m.py[k] - m.py[k - 1]);
    m.pt[a] = t0;
    let acc = 0;
    for (let k = a + 1; k <= b; k++) {
      acc += Math.hypot(m.ps[k] - m.ps[k - 1], m.py[k] - m.py[k - 1]);
      m.pt[k] = len > 1e-6 ? t0 + (t1 - t0) * (acc / len) : t1;
    }
    m.pt[b] = t1;
  }
}

/** Feet position at time t of the pull-up (no state change). */
export function sampleMantle(m0: Mantle, t: number, out: MantlePose): MantlePose {
  const m = m0 as PathHolder;
  if (!m.ps) buildPath(m);
  const tt = clamp(t, 0, MANTLE_T.end);
  let k = 0;
  while (k < m.n - 2 && m.pt[k + 1] < tt) k++;
  const ta = m.pt[k], tb = m.pt[k + 1];
  const u = tb - ta > 1e-9 ? clamp((tt - ta) / (tb - ta), 0, 1) : 1;
  // Ease within the segment only at phase starts/ends would change speed; linear along arc keeps the speed even.
  const s = m.ps[k] + (m.ps[k + 1] - m.ps[k]) * u;
  const y = m.py[k] + (m.py[k + 1] - m.py[k]) * u;
  out.x = m.ex + m.nx * s + m.tx;
  out.z = m.ez + m.nz * s + m.tz;
  out.y = y;
  out.phase = t >= MANTLE_T.end ? "done" : mantlePhaseAt(t);
  out.u = clamp(t / MANTLE_T.end, 0, 1);
  out.yaw = Math.atan2(-m.nx, -m.nz);
  out.done = t >= MANTLE_T.end;
  out.dropped = false;
  return out;
}
