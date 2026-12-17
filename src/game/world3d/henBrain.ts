/**
 * Chicken behaviour: a small state machine shared by the village hens (meadowArt) and the farm hens (townLife).
 * Pure (no three.js), so it is unit-tested in scripts/hen-brain.test.mjs.
 *
 * Calm loop: idle -> peck | look | step | wander (target inside the home circle), each with its own timer.
 * Reactions (each behind a cooldown, so nothing retriggers per frame):
 *  - walking up never spooks a hen (Run 177 ANIMAL_CALM): you can stand beside it and pick it up; actually
 *    bumping into it (< 0.6 m) only makes it shuffle a step aside;
 *  - only an unbroken RUN straight at it (~1.5 s, begun 10+ m away; animalCalm.chaseStep) makes it flee, at a
 *    natural hen pace, with wing flaps and a few feathers (`burst` is set once per flee for the feather pool);
 *  - a caller can force a scare (a sword slash) by passing speed >= 50.
 * Movement goes through the caller's `solid` push-out (houses, fences, props); a push turns the hen away.
 */
import { chaseStep, makeChase, type Chase } from "./animalCalm";

export type HenState = "idle" | "peck" | "look" | "step" | "wander" | "sidestep" | "flee";

export type Hen = {
  x: number;
  z: number;
  yaw: number;
  st: HenState;
  t: number;
  cool: number;
  tx: number;
  tz: number;
  homeX: number;
  homeZ: number;
  homeR: number;
  /** 0..1 head-down amount (peck). */
  peck: number;
  /** head yaw offset (look around). */
  look: number;
  /** 0..1 wing flap strength. */
  flap: number;
  /** body hop height (m). */
  hop: number;
  /** feathers to emit this frame (set once per flee). */
  burst: number;
  seed: number;
  clock: number;
  moving: number;
  /** Run 177 ANIMAL_CALM: sustained run-at tracker. */
  chase: Chase;
};

export type HeroSense = { x: number; z: number; speed: number; mounted: boolean };
/** Run 555: village kids chasing hens (henKids.tsx writes them). A hen flees a running kid that gets close. */
export type Chaser = { x: number; z: number; speed: number };
export const henChasers: Chaser[] = [];
/** A kid closer than this, running faster than kidRun m/s, sends a hen running. */
export const KID_FLEE = { r: 2.6, run: 1.5 };
export type Solid = (x: number, z: number) => { x: number; z: number } | null;

function rand(h: Hen) {
  // xorshift on the seed: deterministic per hen, no Math.random in tests.
  let s = h.seed | 0 || 1;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  h.seed = s;
  return ((s >>> 0) % 10000) / 10000;
}

export function makeHen(x: number, z: number, homeR: number, seed: number, yaw = 0): Hen {
  return {
    x, z, yaw, st: "idle", t: 0.5 + (seed % 7) * 0.2, cool: 0, tx: x, tz: z,
    homeX: x, homeZ: z, homeR, peck: 0, look: 0, flap: 0, hop: 0, burst: 0,
    seed: Math.floor(seed * 7919) || 1, clock: seed, moving: 0, chase: makeChase(),
  };
}

export const HEN = {
  sideR: 1.7,
  fleeR: 3.4,
  bumpR: 0.6,
  fastSpeed: 7,
  fleeSpeed: 2.6,
  sideSpeed: 0.8,
  walkSpeed: 0.85,
  stepSpeed: 0.55,
  fleeCool: 2.4,
  sideCool: 1.4,
};

function setState(h: Hen, st: HenState, t: number) {
  h.st = st;
  h.t = t;
}

function pickCalm(h: Hen) {
  const r = rand(h);
  const out = Math.hypot(h.x - h.homeX, h.z - h.homeZ) > h.homeR * 0.8;
  if (out || r < 0.28) {
    const a = rand(h) * Math.PI * 2;
    const rr = Math.sqrt(rand(h)) * h.homeR * 0.75;
    h.tx = h.homeX + Math.cos(a) * rr;
    h.tz = h.homeZ + Math.sin(a) * rr;
    setState(h, "wander", 3.2);
  } else if (r < 0.55) setState(h, "peck", 0.7 + rand(h) * 0.9);
  else if (r < 0.72) setState(h, "look", 0.8 + rand(h) * 0.9);
  else if (r < 0.86) {
    h.yaw += (rand(h) - 0.5) * 1.6;
    setState(h, "step", 0.35 + rand(h) * 0.25);
  } else setState(h, "idle", 0.8 + rand(h) * 1.6);
}

function turnTo(h: Hen, want: number, k: number, dt: number) {
  let d = want - h.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  h.yaw += d * Math.min(1, dt * k);
}

/** yaw convention: forward = (sin yaw, cos yaw), as the hen meshes face +z. */
export function stepHen(h: Hen, dt: number, hero: HeroSense | null, solid: Solid | null, chasers: readonly Chaser[] = []) {
  h.burst = 0;
  h.clock += dt;
  h.cool = Math.max(0, h.cool - dt);
  h.t -= dt;
  if (hero) {
    const dx = h.x - hero.x;
    const dz = h.z - hero.z;
    const d = Math.hypot(dx, dz);
    const forced = Math.abs(hero.speed) >= 50;
    const chased = chaseStep(h.chase, dt, d, hero.speed);
    const bump = d < HEN.bumpR;
    if (h.st !== "flee" && (forced || (chased && h.cool <= 0))) {
      const away = Math.atan2(dx, dz) + (rand(h) - 0.5) * 0.7;
      h.yaw = away;
      setState(h, "flee", 1.1 + rand(h) * 0.7);
      h.cool = HEN.fleeCool;
      h.burst = 3 + Math.floor(rand(h) * 3);
    } else if (h.st !== "flee" && h.st !== "sidestep" && h.cool <= 0 && bump && Math.abs(hero.speed) > 0.3) {
      const side = rand(h) < 0.5 ? 1 : -1;
      h.yaw = Math.atan2(dx, dz) + side * 1.1;
      setState(h, "sidestep", 0.55);
      h.cool = HEN.sideCool;
    }
  }
  // Run 555: hens run from chasing kids too (no chase timer: a kid running at you up close is enough).
  if (h.st !== "flee" && h.cool <= 0) {
    for (const c of chasers) {
      const dx = h.x - c.x;
      const dz = h.z - c.z;
      if (c.speed > KID_FLEE.run && dx * dx + dz * dz < KID_FLEE.r * KID_FLEE.r) {
        h.yaw = Math.atan2(dx, dz) + (rand(h) - 0.5) * 0.7;
        setState(h, "flee", 1.0 + rand(h) * 0.6);
        h.cool = HEN.fleeCool;
        h.burst = 2 + Math.floor(rand(h) * 2);
        break;
      }
    }
  }
  let sp = 0;
  switch (h.st) {
    case "flee":
      sp = HEN.fleeSpeed * Math.min(1, 0.35 + h.t);
      h.flap = Math.min(1, h.flap + dt * 10);
      break;
    case "sidestep":
      sp = HEN.sideSpeed;
      h.flap = Math.max(h.flap, 0.25);
      break;
    case "wander": {
      const dx = h.tx - h.x;
      const dz = h.tz - h.z;
      if (Math.hypot(dx, dz) < 0.25) h.t = 0;
      else {
        turnTo(h, Math.atan2(dx, dz), 5, dt);
        sp = HEN.walkSpeed;
      }
      break;
    }
    case "step":
      sp = HEN.stepSpeed;
      break;
    default:
      break;
  }
  if (h.st !== "flee") h.flap = Math.max(0, h.flap - dt * 3);
  if (h.t <= 0) pickCalm(h);
  // Head: peck bobs down/up, look swings side to side, otherwise eases back.
  const pw = h.st === "peck" ? 0.5 + 0.5 * Math.sin(h.clock * 13) : 0;
  h.peck += (pw - h.peck) * Math.min(1, dt * 18);
  const lw = h.st === "look" ? Math.sin(h.clock * 3.1) * 0.9 : 0;
  h.look += (lw - h.look) * Math.min(1, dt * 6);
  if (sp > 0) {
    const nx = h.x + Math.sin(h.yaw) * sp * dt;
    const nz = h.z + Math.cos(h.yaw) * sp * dt;
    let x = nx;
    let z = nz;
    const p = solid ? solid(x, z) : null;
    if (p) {
      x = p.x;
      z = p.z;
    }
    // Home leash: fleeing may overshoot a little, never far.
    const lim = h.homeR * (h.st === "flee" ? 1.7 : 1.15);
    const hx = x - h.homeX;
    const hz = z - h.homeZ;
    const hd = Math.hypot(hx, hz);
    if (hd > lim) {
      x = h.homeX + (hx / hd) * lim;
      z = h.homeZ + (hz / hd) * lim;
    }
    const pushed = Math.hypot(x - nx, z - nz) > 0.01;
    if (pushed) {
      // Obstacle or leash: turn away, end a calm walk (flee keeps running along it).
      h.yaw += h.st === "flee" ? 0.9 : Math.PI * 0.6;
      if (h.st === "wander" || h.st === "step") setState(h, "idle", 0.4);
    }
    h.moving = Math.hypot(x - h.x, z - h.z) / Math.max(dt, 1e-4);
    h.x = x;
    h.z = z;
  } else h.moving = 0;
  // Little hops only while running; grounded otherwise.
  h.hop = h.st === "flee" ? Math.abs(Math.sin(h.clock * 16)) * 0.12 : h.st === "sidestep" ? Math.abs(Math.sin(h.clock * 12)) * 0.05 : 0;
}
