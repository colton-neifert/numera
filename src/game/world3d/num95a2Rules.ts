/**
 * Run 555 (NUM-95 part 2, Kal): pure rules (no three, no DOM) for
 *  - the chicken held overhead (frantic flaps, squawks, feathers),
 *  - the chicken slow-glide (sinks a little faster than the kite, a bit slower across, no stamina),
 *  - village kids chasing hens,
 *  - wild horse taming out on the open plains (sneak / spook, bucking, soothe, tame or get thrown).
 */

/* ---------------- held chicken + chicken glide ---------------- */

/** The chicken glide sinks this much faster than the kite's slowest sink (kite 2.6 m/s -> ~3.5 m/s). */
export const HEN_GLIDE_SINK_MUL = 1.35;
/** Across the ground it goes this fraction of the kite's glide speed. */
export const HEN_GLIDE_SPEED_RATIO = 0.8;
/** Slowest sink (m/s) while gliding on a chicken, given the kite's sink cap. */
export function henGlideSink(kiteSink: number): number {
  return kiteSink * HEN_GLIDE_SINK_MUL;
}
/** Wing flap 0..1 of the held chicken: always flapping, wildest while it glides. */
export function heldHenFlap(t: number, gliding: boolean): number {
  const f = Math.abs(Math.sin(t * (gliding ? 30 : 22)));
  return Math.min(1, (gliding ? 0.75 : 0.55) + f * (gliding ? 0.25 : 0.45));
}
/** Seconds to the next squawk while held (more often while gliding). rnd 0..1. */
export function heldHenSquawkGap(gliding: boolean, rnd: number): number {
  const r = Math.max(0, Math.min(1, rnd));
  return gliding ? 0.8 + r * 0.6 : 1.6 + r * 1.4;
}
/** Seconds to the next feather (lots while gliding). */
export function heldHenFeatherGap(gliding: boolean): number {
  return gliding ? 0.16 : 0.55;
}
/** Height (m) of the held chicken above the hero's feet. */
export const HELD_HEN_Y = 2.25;

/* ---------------- kids chasing hens ---------------- */

export type KidChaser = { x: number; z: number; yaw: number; st: "run" | "pause"; t: number; tx: number; tz: number; homeX: number; homeZ: number; speed: number; seed: number; target: number };
export const KID_CHASE = { runSpeed: 3.4, catchR: 0.9, leash: 9, pauseMin: 1.0, pauseSpan: 1.4, retargetT: 4.5 };
export function makeKidChaser(x: number, z: number, seed: number): KidChaser {
  return { x, z, yaw: 0, st: "pause", t: 0.6, tx: x, tz: z, homeX: x, homeZ: z, speed: 0, seed: seed | 0 || 1, target: -1 };
}
function krand(k: KidChaser) {
  let s = k.seed | 0 || 1;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  k.seed = s;
  return ((s >>> 0) % 10000) / 10000;
}
/**
 * One step of a playful kid chasing the yard hens. Runs at the hen it picked, giggles (pauses) when it gets close,
 * then picks another. Stays within KID_CHASE.leash of its yard. Yaw: forward = (-sin yaw, -cos yaw) like the people rigs.
 */
export function stepKidChaser(k: KidChaser, dt: number, hens: { x: number; z: number }[]): void {
  k.t -= dt;
  if (k.st === "pause") {
    k.speed = 0;
    if (k.t <= 0 && hens.length) {
      let pick = Math.floor(krand(k) * hens.length) % hens.length;
      if (pick === k.target && hens.length > 1) pick = (pick + 1) % hens.length;
      k.target = pick;
      k.st = "run";
      k.t = KID_CHASE.retargetT;
    }
    return;
  }
  const h = hens[k.target] ?? hens[0];
  if (!h) {
    k.st = "pause";
    k.t = 1;
    return;
  }
  k.tx = h.x;
  k.tz = h.z;
  const dx = k.tx - k.x;
  const dz = k.tz - k.z;
  const d = Math.hypot(dx, dz);
  if (d < KID_CHASE.catchR || k.t <= 0) {
    k.st = "pause";
    k.t = KID_CHASE.pauseMin + krand(k) * KID_CHASE.pauseSpan;
    k.speed = 0;
    return;
  }
  k.yaw = Math.atan2(-dx, -dz);
  const step = Math.min(d, KID_CHASE.runSpeed * dt);
  let x = k.x + (dx / d) * step;
  let z = k.z + (dz / d) * step;
  const hx = x - k.homeX;
  const hz = z - k.homeZ;
  const hd = Math.hypot(hx, hz);
  if (hd > KID_CHASE.leash) {
    x = k.homeX + (hx / hd) * KID_CHASE.leash;
    z = k.homeZ + (hz / hd) * KID_CHASE.leash;
  }
  k.speed = Math.hypot(x - k.x, z - k.z) / Math.max(dt, 1e-4);
  k.x = x;
  k.z = z;
}

/* ---------------- wild horse taming ---------------- */

/** The open plains where the wild herd roams. */
export const PLAINS_BOX = { x0: -390, x1: -180, z0: -110, z1: 70 };
export const WILD_HERD: { x: number; z: number; tint: string }[] = [
  { x: -246, z: -14, tint: "#ffffff" },
  { x: -232, z: 10, tint: "#d9b48a" },
  { x: -262, z: 18, tint: "#9a9a9a" },
];
export const WILD = {
  /** Running (not sneaking) closer than this makes them bolt. */
  spookR: 11,
  /** Faster than this (m/s) counts as running up loudly; sneaking (crouched) is always quiet. */
  quietSpeed: 3.0,
  /** Close enough to climb on. */
  mountR: 2.3,
  boltSpeed: 12,
  boltT: 3.0,
  /** Calm drained per second while it bucks (from the start value ~3 s with no soothing). */
  calmDrain: 0.25,
  calmStart: 0.75,
  sootheCalm: 0.42,
  sootheTame: 0.2,
  sootheCool: 0.3,
  /** Tame slowly grows on its own while it stays calm. */
  tameDrift: 0.04,
  rideSpeed: 14,
  turnRate: 2.2,
  /** Quarter-hearts lost when thrown. */
  throwHurt: 2,
  throwKnock: 9,
};
export type WildSt = "graze" | "bolt" | "buck" | "tamed";
export type WildHorse = { x: number; z: number; yaw: number; st: WildSt; t: number; homeX: number; homeZ: number; calm: number; tame: number; cool: number; tamed: boolean; ph: number };
export function makeWildHorse(x: number, z: number, yaw = 0): WildHorse {
  return { x, z, yaw, st: "graze", t: 0, homeX: x, homeZ: z, calm: WILD.calmStart, tame: 0, cool: 0, tamed: false, ph: 0 };
}
/** Running up loudly (not sneaking) inside spookR makes an untamed horse bolt. */
export function wildSpooks(d: number, heroSpeed: number, sneaking: boolean, tamed = false): boolean {
  if (tamed) return false;
  return d < WILD.spookR && !sneaking && Math.abs(heroSpeed) > WILD.quietSpeed;
}
/** Close and quiet (sneaking or slow) = may climb on. A tamed horse lets you on any time you're close. */
export function wildCanMount(d: number, heroSpeed: number, sneaking: boolean, tamed = false): boolean {
  if (d >= WILD.mountR) return false;
  return tamed || sneaking || Math.abs(heroSpeed) <= WILD.quietSpeed;
}
/** Start a ride: an untamed horse starts bucking with some calm in hand. */
export function wildMount(w: WildHorse): void {
  if (w.tamed) {
    w.st = "tamed";
    return;
  }
  w.st = "buck";
  w.calm = WILD.calmStart;
  w.cool = 0;
}
/**
 * One step of the bucking ride. soothe = LB / B pressed this frame. Calm drains; each soothe adds calm and tame
 * progress (with a short cooldown so mashing is not free). Calm at 0 = thrown; tame at 1 = tamed.
 */
export function stepTame(w: WildHorse, dt: number, soothe: boolean): { soothed: boolean; thrown: boolean; tamed: boolean } {
  const out = { soothed: false, thrown: false, tamed: false };
  if (w.st !== "buck") return out;
  w.cool = Math.max(0, w.cool - dt);
  if (soothe && w.cool <= 0) {
    w.calm = Math.min(1, w.calm + WILD.sootheCalm);
    w.tame = Math.min(1, w.tame + WILD.sootheTame);
    w.cool = WILD.sootheCool;
    out.soothed = true;
  }
  w.calm -= WILD.calmDrain * dt * (1 - 0.5 * w.tame);
  w.tame = Math.min(1, w.tame + WILD.tameDrift * dt * Math.max(0, w.calm));
  if (w.tame >= 1) {
    w.tamed = true;
    w.st = "tamed";
    w.calm = 1;
    out.tamed = true;
  } else if (w.calm <= 0) {
    w.calm = 0;
    w.st = "bolt";
    w.t = WILD.boltT;
    out.thrown = true;
  }
  return out;
}
/** Buck hop height (m) of the horse (and rider) at phase ph: big while wild, fading as it tames. */
export function buckHop(ph: number, tame: number): number {
  return Math.abs(Math.sin(ph * 6.5)) * 0.5 * (1 - 0.7 * Math.max(0, Math.min(1, tame)));
}
/** Keep a horse on the plains. */
export function clampPlains(x: number, z: number): { x: number; z: number } {
  return { x: Math.max(PLAINS_BOX.x0 + 6, Math.min(PLAINS_BOX.x1 - 6, x)), z: Math.max(PLAINS_BOX.z0 + 6, Math.min(PLAINS_BOX.z1 - 6, z)) };
}
