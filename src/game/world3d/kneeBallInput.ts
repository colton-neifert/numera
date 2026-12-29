/**
 * NUM-186: knee ball player controls. Pure maths and state machine (no DOM, no React, no THREE).
 * The browser side that reads the game's input lives in kneeBallControls.tsx.
 */
import { kneeLive, heroHasBall, type KneeAim } from "./kneeBallLive";
import {
  BALES, BALE_R, CATCH_R, THROW_MAX, THROW_MIN, clampThrowDist, planThrow, toLocal, toWorld, dirToWorld,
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
  /** Touch and mouse drag this frame, same signs. Units are radians of turn / equivalent. */
  dragX?: number;
  dragY?: number;
};

export type KneeControlState = {
  active: boolean;
  prevHeld: boolean;
  mode: "idle" | "aim" | "spent";
  aimed: KneeAim;
  manual: boolean;
  target: number;
  match: KneeMatch | null;
};

export function makeKneeControls(): KneeControlState {
  return { active: false, prevHeld: false, mode: "idle", aimed: { yaw: 0, dist: 8 }, manual: false, target: -1, match: null };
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

function segmentDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Nearest teammate in throwing range whose passing lane and surroundings are open. -1 if none. */
export function nearestOpenTeammate(m: KneeMatch): number {
  const h = heroOf(m);
  let best = -1;
  let bestD = Infinity;
  for (const p of m.players) {
    if (p.hero || p.team !== h.team || p.stun > 0) continue;
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < THROW_MIN || d > THROW_MAX || d >= bestD) continue;
    let open = true;
    for (const o of m.players) {
      if (o.team === h.team || (o.hero && !m.heroIn)) continue;
      if (Math.hypot(o.x - p.x, o.z - p.z) < 1.8 || segmentDist(o.x, o.z, h.x, h.z, p.x, p.z) < 0.9) {
        open = false;
        break;
      }
    }
    if (open) {
      for (const b of BALES) {
        const w = toWorld(m.field, b.u, b.v);
        if (segmentDist(w.x, w.z, h.x, h.z, p.x, p.z) < BALE_R && d < 8) {
          open = false;
          break;
        }
      }
    }
    if (open) {
      best = p.id;
      bestD = d;
    }
  }
  return best;
}

export type AimKind = "ground" | "mate" | "goal" | "limit";
export const AIM_COLORS: Record<AimKind, number> = {
  ground: 0xfff6d8,
  mate: 0x62e6ff,
  goal: 0x8dff7a,
  limit: 0xff6a5c,
};

export function aimKind(m: KneeMatch, a: ThrowArc): AimKind {
  const h = heroOf(m);
  const L = toLocal(m.field, a.land.x, a.land.z);
  const along = (h.team === 0 ? 1 : -1) * L.u;
  if (a.goalShot && along >= m.field.w / 2 - 0.2) return "goal";
  for (const p of m.players) {
    if (p.hero || p.team !== h.team) continue;
    if (Math.hypot(p.x - a.land.x, p.z - a.land.z) <= CATCH_R) return "mate";
  }
  return a.dist >= THROW_MAX - 0.001 ? "limit" : "ground";
}

function startAim(s: KneeControlState, m: KneeMatch, view: number) {
  const h = heroOf(m);
  s.target = nearestOpenTeammate(m);
  s.manual = false;
  if (s.target >= 0) {
    const p = m.players[s.target];
    s.aimed.yaw = Math.atan2(-(p.x - h.x), -(p.z - h.z));
    s.aimed.dist = clampThrowDist(Math.hypot(p.x - h.x, p.z - h.z));
  } else {
    const g = toWorld(m.field, (h.team === 0 ? 1 : -1) * (m.field.w / 2 + 0.6), 0);
    const gd = Math.hypot(g.x - h.x, g.z - h.z);
    if (gd <= THROW_MAX) {
      s.aimed.yaw = Math.atan2(-(g.x - h.x), -(g.z - h.z));
      s.aimed.dist = clampThrowDist(gd);
    } else {
      const f = dirToWorld(m.field, h.team === 0 ? 1 : -1, 0);
      s.aimed.yaw = Number.isFinite(f.x) ? Math.atan2(-f.x, -f.z) : view;
      s.aimed.dist = 8;
    }
  }
  s.mode = "aim";
  kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist };
}

export const KNEE_AIM_TURN = 1.65; // rad/s at full stick
export const KNEE_AIM_REACH = 9; // m/s at full stick

export function stepKneeControls(s: KneeControlState, input: KneeControlInput, dt: number) {
  if (!kneeLive.playing) {
    // Not playing: leave the shared contract completely untouched.
    if (s.active) {
      s.active = false;
      s.mode = "idle";
      s.match = null;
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
  }
  dt = Math.max(0, Math.min(0.1, fin(dt)));
  kneeMove(input.steer, input.throttle, fin(input.view), kneeLive.move);

  const down = input.actionHeld;
  const pressed = !!input.pressed || (down && !s.prevHeld);
  const released = !!input.released || (!down && s.prevHeld);
  s.prevHeld = down;

  if (!m || m.phase !== "play" || !m.heroIn) {
    kneeLive.aim = null;
    if (s.mode === "aim" || down) s.mode = down ? "spent" : "idle";
    return;
  }
  const has = heroHasBall();

  if (s.mode === "aim" && !has) {
    // Lost the ball while aiming: this hold must not turn into a tackle.
    kneeLive.aim = null;
    s.mode = "spent";
  }

  if (pressed && s.mode === "idle") {
    if (has) startAim(s, m, input.view);
    else {
      kneeLive.tackleRequest = true;
      s.mode = "spent";
    }
  }

  if (s.mode === "aim") {
    if (input.cancel) {
      kneeLive.aim = null;
      s.mode = "spent";
    } else {
      const ax = fin(input.aimX), ay = fin(input.aimY);
      const dx = fin(input.dragX), dy = fin(input.dragY);
      if (ax !== 0 || ay !== 0 || dx !== 0 || dy !== 0) s.manual = true;
      const h = heroOf(m);
      if (!s.manual && s.target >= 0) {
        const p = m.players[s.target];
        if (p) {
          s.aimed.yaw = Math.atan2(-(p.x - h.x), -(p.z - h.z));
          s.aimed.dist = clampThrowDist(Math.hypot(p.x - h.x, p.z - h.z));
        }
      }
      // Pushing right turns the aim to the right (yaw decreases).
      s.aimed.yaw = wrapAngle(s.aimed.yaw - ax * KNEE_AIM_TURN * dt - dx);
      s.aimed.dist = clampThrowDist(s.aimed.dist + ay * KNEE_AIM_REACH * dt + dy * 7);
      if (kneeLive.aim) {
        kneeLive.aim.yaw = s.aimed.yaw;
        kneeLive.aim.dist = s.aimed.dist;
      } else kneeLive.aim = { yaw: s.aimed.yaw, dist: s.aimed.dist };

      if (released && !down) {
        kneeLive.passRequest = { yaw: s.aimed.yaw, dist: clampThrowDist(s.aimed.dist) };
        kneeLive.aim = null;
        s.mode = "idle";
      } else if (released && down && !pressed) {
        // released and pressed again between frames: throw the first one
        kneeLive.passRequest = { yaw: s.aimed.yaw, dist: clampThrowDist(s.aimed.dist) };
        kneeLive.aim = null;
        s.mode = "spent";
      } else if (!down) {
        kneeLive.aim = null;
        s.mode = "idle";
      }
    }
  } else if (s.mode === "spent" && !down) {
    s.mode = "idle";
  }
}

export function previewKneeThrow(): ThrowArc | null {
  const m = kneeLive.match;
  if (!m || !kneeLive.aim) return null;
  const h = heroOf(m);
  return planThrow(m.field, h.x, 0.92, h.z, kneeLive.aim.yaw, kneeLive.aim.dist);
}
