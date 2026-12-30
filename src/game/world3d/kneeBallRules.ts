import { KNEEBALL_FIELD } from "./newTownRules";
/**
 * NUM-186 KNEE BALL: rules, field maths and ball flight. Pure (no React, no three), so it is unit-testable and does
 * not care where the field is. The game takes a field {x, z, w, d, rotation}: centre, length along its own x (goals
 * at each end), width along its own z, and a turn about y.
 *
 * Kal (Dec 29): "it's like soccer and there's hay bales, and everyone has to be on their knees ... when you have the
 * ball, you can run on your knees, or you can throw it to your teammate ... You can tackle them ... if a teammate
 * throws it to you, you just have to be able to stand in front of it and go to where it's gonna land and catch it.
 * But if it lands on the ground and you don't catch it, you just have to walk to it, and then you're holding it ...
 * you can pass by holding a button, and you can aim with the stick that doesn't make you ... the walking stick, and
 * it should show a little line of where it's gonna go, like a curve ... And then a little circle where it's gonna
 * land ... you shouldn't be able to throw really, really far. You should have a throwing limit."
 */

/** Working name, kept in one place so it can be renamed later. */
export const KNEEBALL_NAME = "Knee ball";

export type KneeField = { x: number; z: number; w: number; d: number; rotation: number };

/**
 * TEMPORARY home field until the new town (branch num185-town, src/game/world3d/newTownRules.ts) exports
 * KNEEBALL_FIELD. A flat patch of meadow far to the east (about 0.7 m high, level within a few cm). Replace
 * kneeBallHome() with the town's field once that branch lands.
 */
export const TEMP_KNEEBALL_FIELD: KneeField = { x: 500, z: 40, w: 60, d: 36, rotation: 0 };

/** The new town landed (num185-town): its KNEEBALL_FIELD is the real home field. */
export function kneeBallHome(): KneeField {
  return KNEEBALL_FIELD;
}

/** Field-local (u along the length, v across) -> world x/z. */
export function toWorld(f: KneeField, u: number, v: number) {
  const c = Math.cos(f.rotation);
  const s = Math.sin(f.rotation);
  return { x: f.x + u * c + v * s, z: f.z - u * s + v * c };
}

/** World x/z -> field-local u/v. */
export function toLocal(f: KneeField, x: number, z: number) {
  const dx = x - f.x;
  const dz = z - f.z;
  const c = Math.cos(f.rotation);
  const s = Math.sin(f.rotation);
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

/** Local direction (du, dv) -> world direction. */
export function dirToWorld(f: KneeField, du: number, dv: number) {
  const c = Math.cos(f.rotation);
  const s = Math.sin(f.rotation);
  return { x: du * c + dv * s, z: -du * s + dv * c };
}

export const KNEE_SPEED = 1.75; // m/s on knees, slower than the 3.12 m/s walk
export const HERO_KNEE_SPEED = 1.95;
export const BALL_R = 0.24;
export const HOLD_Y = 0.92; // ball held in the hands of a kneeling player
export const GRAVITY = 11;
export const THROW_MIN = 3;
export const THROW_MAX = 17; // hard throwing limit (m)
export const THROW_SPEED = 11; // horizontal m/s
export const CATCH_R = 1.35;
/** The hero's throw lands within this distance of the aim point. */
export const AIM_SPREAD_R = CATCH_R * 0.85 * 1.5;
/** Kal (Dec 30): the displayed aiming circle is 3.5 times larger (~6 m); throw accuracy stays the same. */
export const AIM_CIRCLE_R = AIM_SPREAD_R * 3.5;
export const PICKUP_R = 0.85;
export const TACKLE_R = 1.15;
export const PLAYER_R = 0.38;
/** Kal (Dec 29): "3 stacked hay bales are the goal there, not all over the field!" About 1.2 m per round bale. */
export const BALE_SIZE = 1.2;
/** Solid radius of a goal stack (two bales side by side across the pitch). */
export const STACK_R = 1.3;
/** Top of a 3-bale stack: 0.6 + 1.2 * sin(60°) + 0.6. */
export const STACK_H = BALE_SIZE * (1 + 0.866);
/** Goal box chalk half width across the pitch, around the stack. */
export const GOAL_BOX_HALF = 3.4;
export const MATCH_S = 90;
export const WIN_PRIZE = 8;
export const DRAW_PRIZE = 3;
export const TEAM_COLORS = ["#2f6fd6", "#d8452f"] as const;
export const TEAM_NAMES = ["Blue", "Red"] as const;

/**
 * Goal stacks in local coords, one at each end where the old net goals stood. team = the team that defends it
 * (team 0 defends the -u end, team 1 the +u end). Solid; the rest of the field is clear.
 */
export function goalStacks(f: KneeField): { u: number; v: number; team: 0 | 1 }[] {
  const u = f.w / 2 - 1.1;
  return [
    { u: -u, v: 0, team: 0 },
    { u, v: 0, team: 1 },
  ];
}

export type ThrowArc = {
  from: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  land: { x: number; z: number };
  flight: number;
  dist: number;
  /** True when the throw is aimed at the other team's hay stack. */
  goalShot: boolean;
};

export function clampThrowDist(d: number) {
  if (!Number.isFinite(d)) return THROW_MIN;
  return Math.max(THROW_MIN, Math.min(THROW_MAX, d));
}

/** Which defending team's stack a local point touches (within pad), or -1. */
export function stackAt(f: KneeField, u: number, v: number, pad = 0): -1 | 0 | 1 {
  for (const st of goalStacks(f)) if (Math.hypot(u - st.u, v - st.v) <= STACK_R + pad) return st.team;
  return -1;
}

/** Ballistic throw from (x, z) at height y0 toward yaw (world, forward = (-sin yaw, -cos yaw)), landing dist away. */
export function planThrow(f: KneeField, x: number, y0: number, z: number, yaw: number, dist: number): ThrowArc {
  const d = clampThrowDist(dist);
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  const lx = x + dx * d;
  const lz = z + dz * d;
  const L = toLocal(f, lx, lz);
  const goalShot = Math.abs(L.u) > f.w / 2 - 5 && Math.abs(L.v) <= STACK_R + 1.2;
  const flight = Math.max(0.35, d / THROW_SPEED);
  const landY = BALL_R;
  const vy = (landY - y0) / flight + 0.5 * GRAVITY * flight;
  return {
    from: { x, y: y0, z },
    vel: { x: (dx * d) / flight, y: vy, z: (dz * d) / flight },
    land: { x: lx, z: lz },
    flight,
    dist: d,
    goalShot,
  };
}

/** A hero throw toward a uniformly distributed point (by area) inside the aiming circle. */
export function planSpreadThrow(f: KneeField, x: number, y0: number, z: number, yaw: number, dist: number, random: () => number): ThrowArc {
  const aim = planThrow(f, x, y0, z, yaw, dist);
  const r = AIM_SPREAD_R * Math.sqrt(random());
  const angle = Math.PI * 2 * random();
  const lx = aim.land.x + Math.cos(angle) * r;
  const lz = aim.land.z + Math.sin(angle) * r;
  const d = Math.hypot(lx - x, lz - z);
  const L = toLocal(f, lx, lz);
  const flight = Math.max(0.35, d / THROW_SPEED);
  // The aim itself stays within 3–17 m; the whole displayed circle remains a possible landing area.
  return {
    from: aim.from,
    vel: { x: (lx - x) / flight, y: (BALL_R - y0) / flight + 0.5 * GRAVITY * flight, z: (lz - z) / flight },
    land: { x: lx, z: lz },
    flight,
    dist: d,
    goalShot: Math.abs(L.u) > f.w / 2 - 5 && Math.abs(L.v) <= STACK_R + 1.2,
  };
}

/** Points along the arc for the aim line (n segments). */
export function arcPoints(a: ThrowArc, n = 18): { x: number; y: number; z: number }[] {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = (a.flight * i) / n;
    out.push({ x: a.from.x + a.vel.x * t, y: a.from.y + a.vel.y * t - 0.5 * GRAVITY * t * t, z: a.from.z + a.vel.z * t });
  }
  return out;
}

export function stepFlight(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, dt: number) {
  b.vy -= GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
}

/** Push a point out of the two solid hay stacks and keep players inside the field. */
export function resolveSolids(f: KneeField, x: number, z: number, r: number, keepInside = true) {
  let p = { x, z };
  for (const b of goalStacks(f)) {
    const w = toWorld(f, b.u, b.v);
    const dx = p.x - w.x;
    const dz = p.z - w.z;
    const dd = Math.hypot(dx, dz);
    const min = STACK_R + r;
    if (dd < min) {
      const nx = dd > 1e-4 ? dx / dd : 1;
      const nz = dd > 1e-4 ? dz / dd : 0;
      p = { x: w.x + nx * min, z: w.z + nz * min };
    }
  }
  if (keepInside) {
    const L = toLocal(f, p.x, p.z);
    const hu = f.w / 2 - r;
    const hv = f.d / 2 - r;
    const u = Math.max(-hu, Math.min(hu, L.u));
    const v = Math.max(-hv, Math.min(hv, L.v));
    if (u !== L.u || v !== L.v) p = toWorld(f, u, v);
  }
  return p;
}

export function insideField(f: KneeField, x: number, z: number, margin = 0) {
  const L = toLocal(f, x, z);
  return Math.abs(L.u) <= f.w / 2 + margin && Math.abs(L.v) <= f.d / 2 + margin;
}

export function fmtClock(s: number) {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** Coins for the hero's team result. */
export function prizeFor(mine: number, theirs: number) {
  if (mine > theirs) return WIN_PRIZE;
  if (mine === theirs) return DRAW_PRIZE;
  return 0;
}
