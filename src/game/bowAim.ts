/**
 * Run 341 BOW_AIM_PLAY (Payton, age 11): the bow aiming rules. Pure numbers (no DOM, no three) so node tests can
 * load it; WorldCanvas feeds it each frame.
 *
 *  - Button: a quick TAP pulls the bow out (nocked, string drawing by itself); tapping again fires. Or HOLD to draw
 *    (the string comes back as long as it is held) and RELEASE to fire. Works the same for key, pad and touch.
 *  - Drawn = rooted. The move stick / WASD / touch stick no longer walks: it turns the aim (left/right) and tilts it
 *    (up/down). A finger drag (or the pad's look stick) turns the aim as well.
 *  - The arrow goes where the centre of the screen points: a ray from the camera finds the target point, then the
 *    arrow's launch speed is solved so its arc (gravity 4.2) passes through that point.
 *  - In the air (falling or kite-gliding) the camera slides in close beside the bow (see airBlend).
 */

/** A press shorter than this (real seconds) is a tap; longer is a hold-to-draw. */
export const BOW_TAP_S = 0.26;
/** Draw per real second (0..1) while held or nocked. */
export const BOW_DRAW_RATE = 2.4;
/** A nocked bow that nobody fires goes slack after this many seconds. */
export const BOW_NOCK_MAX_S = 14;
/** Weakest launch strength used (so an eager second tap still flies). */
export const BOW_MIN_PULL = 0.35;
export const ARROW_GRAV = 4.2;
/** Arrows die at this age (WorldCanvas), so a shot can reach at most speed * this. */
export const ARROW_LIFE = 2.4;

export type BowMode = "idle" | "press" | "nocked" | "latch";
export type BowButton = { mode: BowMode; t: number };
export type BowOut = {
  /** The string should be drawing this frame. */
  draw: boolean;
  /** Loose the arrow now. */
  fire: boolean;
  /** The nock timed out: drop the draw. */
  slack: boolean;
  /** True while a tap-nocked bow waits for the second tap. */
  nocked: boolean;
};

export function freshBowButton(): BowButton {
  return { mode: "idle", t: 0 };
}

/**
 * One frame. `held` = button down now; `press` = a press began since last frame (even a tap that already ended);
 * `dt` real seconds; `ok` = the bow may be used right now (not stowed, not blocked). Returns what to do.
 */
export function stepBowButton(s: BowButton, i: { held: boolean; press: boolean; dt: number; ok: boolean }): BowOut {
  const out: BowOut = { draw: false, fire: false, slack: false, nocked: false };
  const dt = Math.min(0.1, Math.max(0, Number.isFinite(i.dt) ? i.dt : 0));
  if (!i.ok) {
    // Blocked / stowed: forget everything; a held button must be let go before it counts again.
    s.mode = i.held ? "latch" : "idle";
    s.t = 0;
    return out;
  }
  switch (s.mode) {
    case "idle":
      if (i.held || i.press) {
        s.mode = "press";
        s.t = 0;
        out.draw = true;
      }
      break;
    case "press":
      s.t += dt;
      out.draw = true;
      if (!i.held) {
        if (s.t < BOW_TAP_S) {
          s.mode = "nocked";
          s.t = 0;
          out.nocked = true;
        } else {
          out.fire = true;
          out.draw = false;
          s.mode = "idle";
          s.t = 0;
        }
      }
      break;
    case "nocked":
      s.t += dt;
      out.draw = true;
      out.nocked = true;
      if (i.held || i.press) {
        out.fire = true;
        out.draw = false;
        out.nocked = false;
        s.mode = i.held ? "latch" : "idle";
        s.t = 0;
      } else if (s.t > BOW_NOCK_MAX_S) {
        out.slack = true;
        out.draw = false;
        out.nocked = false;
        s.mode = "idle";
        s.t = 0;
      }
      break;
    case "latch":
      if (!i.held) s.mode = "idle";
      break;
  }
  return out;
}

/** Next draw (0..1) for one frame of real time. */
export function stepDraw(pull: number, dt: number, draw: boolean): number {
  if (!draw) return 0;
  const p = Number.isFinite(pull) ? pull : 0;
  return Math.min(1, Math.max(0.001, p) + Math.min(0.1, Math.max(0, dt)) * BOW_DRAW_RATE);
}

/* ---------------- turning the aim ---------------- */

export const AIM_YAW_RATE = 2.1;
export const AIM_PITCH_RATE = 1.15;
export const AIM_PITCH_MIN = -0.8;
export const AIM_PITCH_MAX = 0.9;

/** Fine near the centre of the stick, quick at the edge. */
export function aimStickCurve(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const a = Math.min(1, Math.abs(v));
  if (a < 0.12) return 0;
  return Math.sign(v) * a * (0.3 + 0.7 * a);
}

/**
 * Turn the aim. steer: +1 = left (A / stick left); throttle: +1 = up (W / stick up); lookX / lookY are radians already
 * (finger drag, pad look stick) in the camera's own convention (+x turns left, +y looks down).
 */
export function turnAim(
  yaw: number,
  pitch: number,
  i: { steer: number; throttle: number; lookX: number; lookY: number; dt: number },
): { yaw: number; pitch: number } {
  const dt = Math.min(0.1, Math.max(0, Number.isFinite(i.dt) ? i.dt : 0));
  const lx = Number.isFinite(i.lookX) ? i.lookX : 0;
  const ly = Number.isFinite(i.lookY) ? i.lookY : 0;
  const ny = yaw + aimStickCurve(i.steer) * AIM_YAW_RATE * dt + lx * 0.7;
  const np = pitch + aimStickCurve(i.throttle) * AIM_PITCH_RATE * dt - ly * 0.7;
  return { yaw: ny, pitch: Math.min(AIM_PITCH_MAX, Math.max(AIM_PITCH_MIN, np)) };
}

/** Unit view direction for the aim: yaw 0 looks down -z, positive yaw turns left; positive pitch looks up. */
export function aimDirection(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

/* ---------------- the ray ---------------- */

export type RayEnv = {
  ground: (x: number, z: number) => number;
  /** A foe stands at this spot. */
  foe: (x: number, y: number, z: number) => boolean;
  /** A wall / house blocks arrows here. */
  solid: (x: number, z: number) => boolean;
};
export type RayHit = { x: number; y: number; z: number; d: number; kind: "ground" | "foe" | "wall" | "none" };

/** March from the camera along `dir` (unit); the first ground, foe or wall is the target. Skips the first `skip` m. */
export function castAimRay(
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  env: RayEnv,
  maxD = 70,
  skip = 1.2,
): RayHit {
  let prev = skip;
  for (let d = skip; d <= maxD + 1e-6; d += d < 10 ? 0.4 : 0.9) {
    const x = o.x + dir.x * d, y = o.y + dir.y * d, z = o.z + dir.z * d;
    let kind: RayHit["kind"] | null = null;
    if (y < env.ground(x, z) + 0.05) kind = "ground";
    else if (env.foe(x, y, z)) kind = "foe";
    else if (env.solid(x, z)) kind = "wall";
    if (kind) {
      // Bisect between the last clear sample and this one so the mark sits on the surface.
      let lo = prev, hi = d;
      if (kind === "ground") {
        for (let k = 0; k < 6; k++) {
          const m = (lo + hi) / 2;
          if (o.y + dir.y * m < env.ground(o.x + dir.x * m, o.z + dir.z * m) + 0.05) hi = m;
          else lo = m;
        }
      }
      return { x: o.x + dir.x * hi, y: o.y + dir.y * hi, z: o.z + dir.z * hi, d: hi, kind };
    }
    prev = d;
  }
  return { x: o.x + dir.x * maxD, y: o.y + dir.y * maxD, z: o.z + dir.z * maxD, d: maxD, kind: "none" };
}

/** Launch strength (m/s) for a draw 0..1 (same numbers the bow always used). */
export function arrowSpeed(pull: number): number {
  return 14 + Math.min(1, Math.max(BOW_MIN_PULL, Number.isFinite(pull) ? pull : BOW_MIN_PULL)) * 16;
}

/**
 * Launch velocity from `from` so a body under gravity `g` passes through `to`, taking about dist/speed seconds.
 * A target too far for the arrow's life is pulled in along the line (the arc still passes through the new point).
 */
export function launchVelocity(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  speed: number,
  g = ARROW_GRAV,
): { vx: number; vy: number; vz: number; reach: number } {
  let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  let dist = Math.hypot(dx, dy, dz);
  if (!(dist > 1e-4)) return { vx: 0, vy: 0, vz: 0, reach: 0 };
  const maxReach = speed * (ARROW_LIFE - 0.3);
  if (dist > maxReach) {
    const k = maxReach / dist;
    dx *= k; dy *= k; dz *= k;
    dist = maxReach;
  }
  const T = Math.max(0.04, dist / speed);
  return { vx: dx / T, vy: (dy + 0.5 * g * T * T) / T, vz: dz / T, reach: dist };
}

/** Ease the air-view blend (0 = ground shoulder camera, 1 = close beside the bow) toward its goal. */
export function airBlend(u: number, air: boolean, dt: number): number {
  const goal = air ? 1 : 0;
  const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, dt)) * (air ? 7 : 5));
  const n = u + (goal - u) * k;
  return Math.abs(n - goal) < 0.002 ? goal : n;
}

/** Camera offsets from the hero's feet (metres) for the ground and the air view. back = behind, right, up.
 * Run 341b: the first air view (0.6 back / 0.4 right) put the hero's head over the left quarter and made the bow huge.
 * The air camera now sits further right and a little further back and up, so the head is only a sliver at the left
 * edge (or out of frame), and the bow, arrow tip and sight line stay in view without filling the screen.
 */
export const AIM_CAM_GROUND = { back: 0.78, right: 0.52, up: 1.62 };
export const AIM_CAM_AIR = { back: 0.98, right: 1.08, up: 1.8 };

export function aimCamOffset(u: number): { back: number; right: number; up: number } {
  const k = Math.min(1, Math.max(0, u));
  return {
    back: AIM_CAM_GROUND.back + (AIM_CAM_AIR.back - AIM_CAM_GROUND.back) * k,
    right: AIM_CAM_GROUND.right + (AIM_CAM_AIR.right - AIM_CAM_GROUND.right) * k,
    up: AIM_CAM_GROUND.up + (AIM_CAM_AIR.up - AIM_CAM_GROUND.up) * k,
  };
}


/* ---------------- crosshair gap (Run 342, Payton) ---------------- */

/** Pixel gap from the screen centre to the inner end of each line, when the bow is out but the string is not drawn. */
export const CROSSHAIR_GAP_LOOSE = 18;
/** Pixel gap at a full draw: tighter, but the four lines never touch. */
export const CROSSHAIR_GAP_TIGHT = 7;

/** Inner gap (px) for a draw 0..1. Eases in as the string comes back, so the lines close smoothly. */
export function crosshairGap(pull: number): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(pull) ? pull : 0));
  const e = p * p * (3 - 2 * p);
  return CROSSHAIR_GAP_LOOSE + (CROSSHAIR_GAP_TIGHT - CROSSHAIR_GAP_LOOSE) * e;
}
