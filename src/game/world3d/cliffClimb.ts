/**
 * Run 419 CLIMB_ANYTHING (Payton 12/7: "I should be able to climb anything, but it should be slow and like I'm
 * struggling... if I'm just climbing a wall, it will use my energy"). Pure rules for climbing any steep terrain face
 * (the height field), so the hero is never stuck at the foot of a cliff.
 *
 * - Walkable: grade <= WALK_GRADE (tan 43° since Run 514; was 50°) is walked on. Steeper is climbed (see WorldCanvas `steep`).
 * - Slow climb: CLIFF_UP m/s up, CLIFF_SIDE m/s across, with a struggle pose; costs DRAIN_PER_M wheels per metre
 *   moved, plus DRAIN_HANG per second just hanging there.
 * - Leap (Jump while climbing): a quick lunge LEAP_UP / LEAP_SIDE metres in the stick direction for a flat LEAP_COST
 *   wheels, taken all at once (Run 423: much more than slow climbing, which barely drains).
 * - Empty stamina: he slides off (falls) the face.
 * - Reaching ground that is walkable again (the crest, or a rest ledge shelf) stands him up there.
 *
 * Ladders and the designed vine faces are separate (climb.ts / walls.tsx) and cost no stamina.
 * `h` is the ground height function, injectable for tests.
 */
export type HeightFn = (x: number, z: number) => number;

export const WALK_GRADE = Math.tan((43 * Math.PI) / 180); // Run 514 NUM-82 (Kal): ~43°, tan 0.93 (was tan 50°): steeper hills are climbed
// NUM-132 (Kal: "he should climb faster"): cliff climbing ~45% faster.
export const CLIFF_UP = 1.23;
export const CLIFF_SIDE = 1.38;
// Run 423 CLIMB_SPIDER (Payton 12/8: "slow uses energy slow, but if you jump it uses a bunch all at once"): a slow climb
// is about 0.05 wheel/s (~20 s of climbing per wheel); a leap is one big flat bite, LEAP_COST of a wheel (three empty it).
// NUM-89 Run 552 (Kal: climbing should be fun, not a stamina race): about 40% cheaper per metre and while hanging.
// NUM-132 (Kal: "use less stamina for all of it"): per metre ~30% cheaper; per second of faster climbing it is still cheaper than before.
export const DRAIN_PER_M = 0.014;
export const DRAIN_HANG = 0.0042;
/**
 * NUM-89 Run 552 CLIMB_HYSTERESIS (Kal: slopes flicker between walking and climbing): a face must be a little steeper
 * than WALK_GRADE to grab (CLIMB_ENTER_K), and a climb only ends where the ground is clearly walkable again
 * (CLIMB_EXIT_K of WALK_GRADE, was 0.92), so a slope near the limit never toggles frame to frame.
 */
export const CLIMB_ENTER_K = 1.0; // grab as soon as walking is refused (no stuck band between the two)
export const CLIMB_EXIT_K = 0.75;
/** Stick push (0..1) and how long (s) he must keep pushing into a face before he grabs it. */
export const CLIMB_PUSH_MIN = 0.45;
export const CLIMB_PUSH_S = 0.24;
/** Seconds after letting go (A, the top, a fall) before he can grab a face again. */
export const CLIMB_REGRAB_S = 0.7;
/** Released on (or standing on) ground steeper than this (about 52 deg), he slides / drops off instead of standing on it. */
export const SLIDE_GRADE = Math.tan((52 * Math.PI) / 180);
export const SLIDE_SPEED = 3.4;
/** How far (m) letting go of a steep face pushes him out from it, so he falls clear instead of standing on the wall. */
export const DROP_PUSH = 0.45;
/** One frame of sliding off a too-steep slope: the downhill step (ux, uz is the uphill unit). Zero on walkable ground. */
export function slopeSlide(grade: number, ux: number, uz: number, dt: number): { dx: number; dz: number } {
  if (!(grade > SLIDE_GRADE) || !(dt > 0)) return { dx: 0, dz: 0 };
  const k = Math.min(1.6, 0.6 + (grade - SLIDE_GRADE));
  return { dx: -ux * SLIDE_SPEED * k * dt, dz: -uz * SLIDE_SPEED * k * dt };
}
/**
 * NUM-129 CLIMB_FALL_SLIDE: after losing his grip on a hill (out of stamina or letting go), he slides all the way down
 * any non-walkable face (grade > WALK_GRADE * CLIMB_EXIT_K, including the 43-52 deg band where slopeSlide stops) instead
 * of standing up mid-hill. Accelerates downhill until reaching walkable ground.
 */
export const CLIMB_FALL_MIN_SPEED = 4.2;
export const CLIMB_FALL_MAX_SPEED = 8.8;
export function climbFallSlide(
  grade: number,
  ux: number,
  uz: number,
  dt: number,
  speed: number,
): { dx: number; dz: number; speed: number; sliding: boolean } {
  if (!(grade > WALK_GRADE * CLIMB_EXIT_K) || !(dt > 0)) return { dx: 0, dz: 0, speed: 0, sliding: false };
  const nextSpeed = Math.min(CLIMB_FALL_MAX_SPEED, Math.max(CLIMB_FALL_MIN_SPEED, speed) + 10.5 * dt);
  return { dx: -ux * nextSpeed * dt, dz: -uz * nextSpeed * dt, speed: nextSpeed, sliding: true };
}
export const LEAP_UP = 1.7;
export const LEAP_SIDE = 1.6;
export const LEAP_MUL = 1.3;
/** Wheels one leap costs, all at once (any direction). */
export const LEAP_COST = 0.21; // NUM-132: climb leap ~30% cheaper (was 0.3)
export const LEAP_TIME = 0.38;
/** How far out from the rock face the hero's feet stand while climbing (m, horizontal). */
export const CLIFF_OFF = 0.32;

export type Cliff = {
  /** Contact point on the face (the hero hangs CLIFF_OFF outward from it). */
  sx: number;
  sz: number;
  /** Uphill (into the face) unit direction, horizontal. */
  ux: number;
  uz: number;
  grade: number;
  /** Struggle cycle (rad); drives the pose. */
  phase: number;
  /** Leap in progress: from/to contact points and clock. */
  leap: { t: number; ax: number; az: number; bx: number; bz: number } | null;
};

export function gradeAt(h: HeightFn, x: number, z: number, e = 0.35) {
  const gx = (h(x + e, z) - h(x - e, z)) / (2 * e);
  const gz = (h(x, z + e) - h(x, z - e)) / (2 * e);
  const g = Math.hypot(gx, gz);
  return { gx, gz, g, ux: g > 1e-6 ? gx / g : 0, uz: g > 1e-6 ? gz / g : 0 };
}

/** Find the face point at height y going uphill from (x, z). Returns null when the rock there is walkable. */
export function startCliff(h: HeightFn, x: number, z: number, y: number, yaw: number): Cliff | null {
  // Uphill direction: the steepest rise near the feet, or straight ahead if the grade there is flat.
  let d = gradeAt(h, x, z);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  if (d.g < WALK_GRADE) {
    // Up to 1.8 m ahead: the movement step that trips `steep` can be a few frames of running long.
    for (const k of [0.6, 1.2, 1.8]) {
      const ahead = gradeAt(h, x + fx * k, z + fz * k);
      if (ahead.g > d.g) d = ahead;
      if (d.g > WALK_GRADE) break;
    }
  }
  if (d.g < 1e-3) return null;
  // He must be pushing into it (stick within ~80° of uphill).
  if (fx * d.ux + fz * d.uz < 0.17) return null;
  // NUM-129: scan past the rounded foot of a steep hill so he never gets stuck where steepAhead blocks walking
  // while the first h(px, pz) >= y + 0.1 sample is still below WALK_GRADE.
  let sx = x;
  let sz = z;
  let bestAt = gradeAt(h, x, z);
  let found = false;
  for (let s = 0; s <= 2.4; s += 0.1) {
    const px = x + d.ux * s;
    const pz = z + d.uz * s;
    const g = gradeAt(h, px, pz);
    if (g.g > bestAt.g) {
      bestAt = g;
      if (!found) {
        sx = px;
        sz = pz;
      }
    }
    if (h(px, pz) >= y + 0.1 && g.g > WALK_GRADE * CLIMB_ENTER_K) {
      sx = px;
      sz = pz;
      bestAt = g;
      found = true;
      break;
    }
  }
  const at = found ? bestAt : gradeAt(h, sx, sz);
  if (at.g <= WALK_GRADE * CLIMB_ENTER_K) return null;
  return { sx, sz, ux: at.ux, uz: at.uz, grade: at.g, phase: 0, leap: null };
}

export type CliffStep = {
  kind: "climb" | "top" | "bottom" | "fall";
  /** Metres moved along the face this step (for the stamina cost). */
  moved: number;
  /** Where to stand when kind is top / bottom. */
  x?: number;
  z?: number;
};

/** Hero position (feet) for a contact point. */
export function cliffPose(h: HeightFn, c: Cliff) {
  return { x: c.sx - c.ux * CLIFF_OFF, z: c.sz - c.uz * CLIFF_OFF, y: h(c.sx, c.sz), yaw: Math.atan2(-c.ux, -c.uz) };
}

/** Lean into the face: 0 on a sheer wall, up to ~40° on a 50° slope. */
export function cliffLean(c: Cliff) {
  return Math.PI / 2 - Math.atan(Math.max(WALK_GRADE, c.grade));
}

function settle(h: HeightFn, c: Cliff, nx: number, nz: number, up: number): CliffStep {
  const moved = 0;
  const at = gradeAt(h, nx, nz);
  if (at.g <= WALK_GRADE * CLIMB_EXIT_K) {
    // Walkable again: the crest (going up) or the foot (going down).
    const dir = up >= 0 ? 1 : -1;
    c.sx = nx;
    c.sz = nz;
    return { kind: dir > 0 ? "top" : "bottom", moved, x: nx + c.ux * 0.3 * dir, z: nz + c.uz * 0.3 * dir };
  }
  c.sx = nx;
  c.sz = nz;
  // Turn smoothly with the face.
  const k = 0.35;
  const ux = c.ux + (at.ux - c.ux) * k;
  const uz = c.uz + (at.uz - c.uz) * k;
  const n = Math.hypot(ux, uz) || 1;
  c.ux = ux / n;
  c.uz = uz / n;
  c.grade = at.g;
  return { kind: "climb", moved };
}

/**
 * One frame on a face. `up` / `side` are the stick (-1..1; side > 0 = his left, the game's steer sign).
 * `leapWant` starts a leap in the stick direction (straight up with no stick).
 */
export function stepCliff(h: HeightFn, c: Cliff, dt: number, up: number, side: number, leapWant: boolean): CliffStep {
  const lx = c.uz;
  const lz = -c.ux; // his left (forward is u: left = (fz, -fx))
  if (c.leap) {
    c.leap.t += dt;
    const u = Math.min(1, c.leap.t / LEAP_TIME);
    const e = 1 - (1 - u) * (1 - u);
    const nx = c.leap.ax + (c.leap.bx - c.leap.ax) * e;
    const nz = c.leap.az + (c.leap.bz - c.leap.az) * e;
    if (u >= 1) c.leap = null;
    c.phase += dt * 9;
    const r = settle(h, c, nx, nz, 1);
    if (r.kind === "bottom") return { ...r, kind: "climb" };
    return { ...r, moved: 0 };
  }
  if (leapWant) {
    const mag = Math.hypot(up, side);
    const du = mag < 0.3 ? 1 : up / mag;
    const ds = mag < 0.3 ? 0 : side / mag;
    const run = (du * LEAP_UP) / Math.max(WALK_GRADE, c.grade);
    const bx = c.sx + c.ux * run + lx * ds * LEAP_SIDE;
    const bz = c.sz + c.uz * run + lz * ds * LEAP_SIDE;
    c.leap = { t: 0, ax: c.sx, az: c.sz, bx, bz };
    return { kind: "climb", moved: 0 };
  }
  const vUp = up * CLIFF_UP * (up < 0 ? 1.4 : 1);
  const run = (vUp * dt) / Math.max(WALK_GRADE, c.grade);
  const nx = c.sx + c.ux * run + lx * side * CLIFF_SIDE * dt;
  const nz = c.sz + c.uz * run + lz * side * CLIFF_SIDE * dt;
  if (Math.abs(up) + Math.abs(side) > 0.12) c.phase += dt * 3.2;
  const r = settle(h, c, nx, nz, up);
  r.moved = Math.abs(vUp * dt) + Math.abs(side * CLIFF_SIDE * dt);
  return r;
}

/** Stamina cost of one frame (wheels). */
export function cliffCost(moved: number, dt: number) {
  return moved * DRAIN_PER_M + DRAIN_HANG * dt;
}

/** Stamina cost of a leap (wheels): one big bite taken the moment he lunges. */
export function leapCost(_up: number, _side: number) {
  return LEAP_COST;
}
