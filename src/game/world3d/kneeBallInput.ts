/**
 * NUM-186: knee ball player controls. Pure maths and state machine (no DOM, no React, no THREE).
 * The browser side that reads the game's input lives in kneeBallControls.tsx.
 */
import { kneeLive, heroHasBall, type KneeAim } from "./kneeBallLive";
import {
  AIM_SPREAD_R, BALL_R, GRAVITY, HOLD_Y, THROW_SPEED, STACK_R,
  goalStacks, CATCH_R, THROW_MAX, THROW_MIN, clampThrowDist, toLocal, insideField,
  type ThrowArc,
} from "./kneeBallRules";
import { heroOf, type KneeMatch } from "./kneeBallSim";

export type KneeControlInput = {
  /** Same convention as input.ts moveAxes(): +steer left, +throttle forward. */
  steer: number;
  throttle: number;
  /** Camera view angle: live.yaw + orbit.current. */
  view: number;
  actionHeld: boolean;
  /** Latched button edges since the last frame, so a tap shorter than a frame still counts. */
  pressed?: boolean;
  released?: boolean;
  cancel?: boolean;
  /** Gamepad / keyboard aim rate: +x right, +y farther. */
  aimX?: number;
  aimY?: number;
  /** Touch and mouse drag this frame, same signs. Multiplied by KNEE_AIM_DRAG to get metres. */
  dragX?: number;
  dragY?: number;
};

export type KneeControlState = {
  active: boolean;
  prevHeld: boolean;
  mode: "idle" | "aim" | "spent";
  aimed: KneeAim;
  /** Fixed spot on the ground until the player moves it. */
  spot: { x: number; z: number };
  match: KneeMatch | null;
  preview?: boolean;
  previewMoved?: boolean;
  aimDismissed?: boolean;
};

export function makeKneeControls(): KneeControlState {
  return { active: false, prevHeld: false, mode: "idle", aimed: { yaw: 0, dist: 7 }, spot: { x: 0, z: 0 }, match: null };
}

export function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const fin = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : 0);

/** Exactly the hero loop's camera-relative walking direction. */
export function kneeMove(steer: number, throttle: number, view: number, out: { dx: number; dz: number }) {
  steer = fin(steer);
  throttle = fin(throttle);
  let x = -Math.sin(view) * throttle - Math.cos(view) * steer;
  let z = -Math.cos(view) * throttle + Math.sin(view) * steer;
  const l = Math.hypot(x, z);
  if (l > 1) {
    x /= l;
    z /= l;
  }
  out.dx = x;
  out.dz = z;
  return out;
}

export type AimKind = "ground" | "mate" | "goal" | "limit" | "goalLimit" | "mateLimit" | "opponent" | "out";
export const AIM_COLORS: Record<AimKind, number> = {
  ground: 0xfff6d8,
  mate: 0x62e6ff,
  goal: 0x8dff7a,
  limit: 0xff6a5c,
  goalLimit: 0xffa36b,
  mateLimit: 0xf59ab8,
  /** An opponent is standing where it lands and would catch it. */
  opponent: 0xff4fd8,
  /** It lands outside the field. */
  out: 0x9aa3ad,
};

export function aimKind(m: KneeMatch, a: ThrowArc): AimKind {
  const h = quickHero(m);
  const along = (h.team === 0 ? 1 : -1) * localU(m, a.land.x, a.land.z);
  const limit = a.dist >= THROW_MAX - 0.001;
  if ((a.goalShot && along >= m.field.w / 2 - 3.2) || hitsGoalStack(m, a)) return limit ? "goalLimit" : "goal";
  // Whoever stands closest to the landing spot (within catching reach) is the one who catches it.
  // Any player inside the bigger circle may be able to catch the spread-out throw.
  const reach = Math.max(CATCH_R, AIM_SPREAD_R);
  let mateD = reach;
  let foeD = reach;
  for (let i = 0; i < m.players.length; i++) {
    const p = m.players[i]!;
    if (p === h || (p.hero && !m.heroIn) || p.stun > 0) continue;
    const d = Math.hypot(p.x - a.land.x, p.z - a.land.z);
    if (p.team === h.team) mateD = Math.min(mateD, d);
    else foeD = Math.min(foeD, d);
  }
  if (foeD < reach && foeD < mateD) return "opponent";
  if (mateD < reach) return limit ? "mateLimit" : "mate";
  if (!insideField(m.field, a.land.x, a.land.z)) return "out";
  return limit ? "limit" : "ground";
}

const KNEE_AIM_START = 7;
export const KNEE_AIM_REACH = 14.4; // m/s at full stick (1.6x faster)
export const KNEE_AIM_DRAG = 9.5; // metres per drag unit

function storeAim(s: KneeControlState, m: KneeMatch) {
  const h = heroOf(m);
  const x = s.spot.x - h.x, z = s.spot.z - h.z;
  const d = Math.hypot(x, z);
  if (d > 1e-8) s.aimed.yaw = Math.atan2(-x, -z);
  s.aimed.dist = clampThrowDist(d);
  if (Math.abs(d - s.aimed.dist) > 1e-8) {
    s.spot.x = h.x - Math.sin(s.aimed.yaw) * s.aimed.dist;
    s.spot.z = h.z - Math.cos(s.aimed.yaw) * s.aimed.dist;
  }
}

function startAim(s: KneeControlState, m: KneeMatch, view: number) {
  const h = heroOf(m);
  s.aimed.yaw = Number.isFinite(h.yaw) ? wrapAngle(h.yaw) : fin(view);
  s.spot.x = h.x - Math.sin(s.aimed.yaw) * KNEE_AIM_START;
  s.spot.z = h.z - Math.cos(s.aimed.yaw) * KNEE_AIM_START;
  storeAim(s, m);
  s.mode = "aim";
  kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist };
}

function moveAim(s: KneeControlState, m: KneeMatch, mx: number, mz: number) {
  const h = heroOf(m);
  if (mx !== 0 || mz !== 0) {
    // Small steps keep a large drag on the same side of the hero when it reaches the inner limit.
    const n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.5));
    let x = s.spot.x - h.x, z = s.spot.z - h.z;
    for (let i = 0; i < n; i++) {
      let dx = mx / n, dz = mz / n;
      const r = Math.hypot(x, z);
      if (r > 1e-8) {
        const ux = x / r, uz = z / r;
        const radial = dx * ux + dz * uz;
        if ((r >= THROW_MAX - 1e-6 && radial > 0) || (r <= THROW_MIN + 1e-6 && radial < 0)) {
          dx -= ux * radial;
          dz -= uz * radial;
        }
      }
      x += dx;
      z += dz;
      const d = Math.hypot(x, z);
      if (d > THROW_MAX || d < THROW_MIN) {
        if (d > 1e-8) {
          const c = clampThrowDist(d);
          x *= c / d;
          z *= c / d;
        } else {
          x = -Math.sin(s.aimed.yaw) * THROW_MIN;
          z = -Math.cos(s.aimed.yaw) * THROW_MIN;
        }
      }
    }
    s.spot.x = h.x + x;
    s.spot.z = h.z + z;
  }
  storeAim(s, m);
}

export function stepKneeControls(s: KneeControlState, input: KneeControlInput, dt: number) {
  if (!kneeLive.playing) {
    // Not playing: leave the shared contract completely untouched.
    if (s.active) {
      s.active = false;
      s.mode = "idle";
      s.match = null;
      s.preview = false;
      s.aimDismissed = false;
    }
    return;
  }
  const m = kneeLive.match;
  if (!s.active || s.match !== m) {
    s.active = true;
    s.match = m;
    s.mode = "idle";
    // A button still held from joining the match must be released before it does anything.
    s.prevHeld = input.actionHeld && !input.pressed;
    kneeLive.aim = null;
    s.preview = false;
    s.aimDismissed = false;
  }
  dt = Math.max(0, Math.min(0.1, fin(dt)));
  kneeMove(input.steer, input.throttle, fin(input.view), kneeLive.move);
  const moveDx = kneeLive.move.dx, moveDz = kneeLive.move.dz;
  // While holding the ball, the movement controls aim instead of walking.
  const holding = heroHasBall();
  if (holding) kneeLive.move.dx = kneeLive.move.dz = 0;

  const down = input.actionHeld;
  const pressed = !!input.pressed || (down && !s.prevHeld);
  const released = !!input.released || (!down && s.prevHeld);
  s.prevHeld = down;

  if (!m || m.phase !== "play" || !m.heroIn) {
    kneeLive.aim = null;
    if (s.mode === "aim" || down) s.mode = down ? "spent" : "idle";
    s.preview = false;
    return;
  }
  const has = heroHasBall();

  if (!has) {
    if (s.preview) kneeLive.aim = null;
    s.preview = false;
    s.aimDismissed = false;
  }

  if (s.mode === "aim" && !has) {
    // Lost the ball while aiming: this hold must not turn into a tackle.
    kneeLive.aim = null;
    s.mode = "spent";
  }

  if (pressed && s.mode === "idle") {
    if (has) {
      if (s.preview && s.previewMoved) {
        // Keep the circle where the movement controls already put it.
        s.preview = false;
        s.mode = "aim";
        kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist };
      } else {
        s.preview = false;
        startAim(s, m, input.view);
      }
      s.aimDismissed = false;
    }
    else {
      kneeLive.tackleRequest = true;
      s.mode = "spent";
    }
  }

  if (s.mode === "aim") {
    if (input.cancel) {
      kneeLive.aim = null;
      s.mode = "spent";
      s.aimDismissed = true;
    } else {
      applyAimInput(s, m, input, dt);
      if (kneeLive.aim) {
        kneeLive.aim.yaw = s.aimed.yaw;
        kneeLive.aim.dist = s.aimed.dist;
      } else kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist };

      if (released && !down) {
        kneeLive.passRequest = { yaw: s.aimed.yaw, dist: clampThrowDist(s.aimed.dist) };
        heroOf(m).yaw = s.aimed.yaw;
        heroOf(m).speed = 0;
        kneeLive.aim = null;
        s.mode = "idle";
        kneeLive.move.dx = 0;
        kneeLive.move.dz = 0;
      } else if (released && down && !pressed) {
        // released and pressed again between frames: throw the first one
        kneeLive.passRequest = { yaw: s.aimed.yaw, dist: clampThrowDist(s.aimed.dist) };
        heroOf(m).yaw = s.aimed.yaw;
        heroOf(m).speed = 0;
        kneeLive.aim = null;
        s.mode = "spent";
        kneeLive.move.dx = 0;
        kneeLive.move.dz = 0;
      } else if (!down) {
        kneeLive.aim = null;
        s.mode = "idle";
      }
    }
  } else if (s.mode === "spent" && !down) {
    s.mode = "idle";
  }

  // Show and move the aiming circle as soon as the hero holds the ball.
  if (has && s.mode !== "aim" && !kneeLive.passRequest) {
    const activeInput =
      Math.hypot(moveDx, moveDz) > 0.001 ||
      fin(input.aimX) !== 0 || fin(input.aimY) !== 0 ||
      fin(input.dragX) !== 0 || fin(input.dragY) !== 0;
    if (input.cancel) {
      s.preview = false;
      s.aimDismissed = true;
      kneeLive.aim = null;
    } else {
      if (s.aimDismissed && activeInput) s.aimDismissed = false;
      if (!s.aimDismissed) {
        if (!s.preview || !s.previewMoved) {
          // An untouched preview stays in front of the hero until the player moves it.
          const mode = s.mode;
          const h = heroOf(m);
          const dx = s.spot.x - (h.x - Math.sin(s.aimed.yaw) * s.aimed.dist);
          const dz = s.spot.z - (h.z - Math.cos(s.aimed.yaw) * s.aimed.dist);
          if (!s.preview || Math.hypot(dx, dz) > 1e-6 || Math.abs(wrapAngle(h.yaw - s.aimed.yaw)) > 1e-6) {
            startAim(s, m, input.view);
            s.mode = mode;
          }
          s.preview = true;
          s.previewMoved = false;
        }
        if (activeInput) s.previewMoved = true;
        applyAimInput(s, m, input, dt);
        kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist, preview: true };
      }
    }
  }
  if (has) {
    kneeLive.move.dx = 0;
    kneeLive.move.dz = 0;
    const h = heroOf(m);
    h.speed = 0;
    if (kneeLive.aim) h.yaw = kneeLive.aim.yaw;
  }
}

function applyAimInput(s: KneeControlState, m: KneeMatch, input: KneeControlInput, dt: number) {
  const steer = fin(input.steer), throttle = fin(input.throttle);
  const ml = Math.max(1, Math.hypot(steer, throttle));
  const ax = fin(input.aimX) - steer / ml;
  const ay = fin(input.aimY) + throttle / ml;
  const dx = fin(input.dragX), dy = fin(input.dragY);
  const l = Math.max(1, Math.hypot(ax, ay));
  const right = (ax / l) * KNEE_AIM_REACH * dt + dx * KNEE_AIM_DRAG;
  const forward = (ay / l) * KNEE_AIM_REACH * dt + dy * KNEE_AIM_DRAG;
  const view = fin(input.view);
  const mx = Math.cos(view) * right - Math.sin(view) * forward;
  const mz = -Math.sin(view) * right - Math.cos(view) * forward;
  moveAim(s, m, mx, mz);
}

/** Reusable aim preview for drawing every frame without allocating. Same maths as aimArc() and arcPoints(). */
const scratchArc: ThrowArc = {
  from: { x: 0, y: 0, z: 0 },
  vel: { x: 0, y: 0, z: 0 },
  land: { x: 0, z: 0 },
  flight: 0,
  dist: 0,
  goalShot: false,
};

export function reuseAimArc(): ThrowArc | null {
  const m = kneeLive.match;
  const a = kneeLive.aim;
  if (!m || !a || !heroHasBall()) return null;
  const h = quickHero(m);
  const d = clampThrowDist(a.dist);
  const dx = -Math.sin(a.yaw);
  const dz = -Math.cos(a.yaw);
  const o = scratchArc;
  o.from.x = h.x;
  o.from.y = HOLD_Y;
  o.from.z = h.z;
  o.land.x = h.x + dx * d;
  o.land.z = h.z + dz * d;
  const lu = localU(m, o.land.x, o.land.z);
  const lv = localV(m, o.land.x, o.land.z);
  o.goalShot =
    Math.abs(lu) > m.field.w / 2 - 5 && Math.abs(lv) <= STACK_R + 1.2;
  o.flight = Math.max(0.35, d / THROW_SPEED);
  o.vel.x = (dx * d) / o.flight;
  o.vel.y = (BALL_R - HOLD_Y) / o.flight + 0.5 * GRAVITY * o.flight;
  o.vel.z = (dz * d) / o.flight;
  o.dist = d;
  return o;
}

/** Does the straight ground line of this throw cross the other team's stack within throwing reach? */
function hitsGoalStack(m: KneeMatch, a: ThrowArc) {
  const h = quickHero(m);
  const f = m.field;
  const st = goalStacks(f)[h.team === 0 ? 1 : 0]!;
  const from = toLocal(f, a.from.x, a.from.z);
  const land = toLocal(f, a.land.x, a.land.z);
  const dx = land.u - from.u, dz = land.v - from.v;
  const l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((st.u - from.u) * dx + (st.v - from.v) * dz) / l)) : 0;
  if (Math.hypot(land.u - st.u, land.v - st.v) <= STACK_R + AIM_SPREAD_R) return true;
  // Just past the stack: the flight itself crosses it.
  if (Math.hypot(land.u - st.u, land.v - st.v) > STACK_R + 2.5 + (AIM_SPREAD_R - CATCH_R * 0.85)) return false;
  return Math.hypot(from.u + dx * t - st.u, from.v + dz * t - st.v) <= STACK_R + BALL_R;
}

function quickHero(m: KneeMatch) {
  for (let i = 0; i < m.players.length; i++) if (m.players[i]!.hero) return m.players[i]!;
  return heroOf(m);
}
function localU(m: KneeMatch, x: number, z: number) {
  const f = m.field;
  return (x - f.x) * Math.cos(f.rotation) - (z - f.z) * Math.sin(f.rotation);
}
function localV(m: KneeMatch, x: number, z: number) {
  const f = m.field;
  return (x - f.x) * Math.sin(f.rotation) + (z - f.z) * Math.cos(f.rotation);
}

export type ArcPoint = { x: number; y: number; z: number };

export function makeArcBuffer(n: number): ArcPoint[] {
  return Array.from({ length: n + 1 }, () => ({ x: 0, y: 0, z: 0 }));
}

/** Fills a reusable buffer with the points arcPoints() would return. */
export function fillArcPoints(a: ThrowArc, out: ArcPoint[]): ArcPoint[] {
  const n = out.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = (a.flight * i) / n;
    const p = out[i]!;
    p.x = a.from.x + a.vel.x * t;
    p.y = a.from.y + a.vel.y * t - 0.5 * GRAVITY * t * t;
    p.z = a.from.z + a.vel.z * t;
  }
  return out;
}
