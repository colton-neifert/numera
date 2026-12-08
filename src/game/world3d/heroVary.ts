/**
 * Run 294 ALIVE_MOTION (Payton: "All the animations should be like in real life, and shouldn't be the same, exact
 * same every time. Always a little different"): a small variation layer for the hero's procedural animation.
 *
 * - Gait: every footfall rolls a new target for stride, arm swing, bounce and lean (a few percent), and the values
 *   glide toward it over the step, on top of a slow drift. No two strides are the same, nothing pops.
 * - Idle: after standing a few seconds he does one of several small things (glance around, shift his weight to
 *   the other hip, roll his shoulders, look down and scuff a boot, a big breath), never the same one twice in a row,
 *   at irregular gaps.
 * - Jumps and landings: each jump picks one of three air poses (balance arms, one arm reaching, a compact tuck),
 *   mirrored at random; each landing is a little deeper or lighter.
 *
 * Pure state + numbers; actors.tsx reads it. `rand` is injectable for tests.
 */

export type IdleKind = "glance" | "shift" | "shoulders" | "scuff" | "breath" | "sneeze" | "kick" | "tug" | "lookabout";
export const IDLE_KINDS: IdleKind[] = ["glance", "shift", "shoulders", "scuff", "breath", "sneeze", "kick", "tug", "lookabout"];
/** Run 419 HERO_IDLES (Payton 12/7: "sometimes he might sneeze, or kick the dust... move around in his clothes and
 * look around"): the four he asked for come up about twice as often as the quieter ones. */
export const PAYTON_IDLES: IdleKind[] = ["sneeze", "kick", "tug", "lookabout"];
export const IDLE_LEN: Record<IdleKind, number> = { glance: 2.4, shift: 3.2, shoulders: 1.6, scuff: 2.2, breath: 2.0, sneeze: 2.3, kick: 1.9, tug: 2.6, lookabout: 3.6 };
/** Kick idle: the moment the boot hits the dirt (s), when the dust puff goes up. */
export const KICK_DUST_AT = 0.62;

export type HeroVary = {
  // gait multipliers (≈1) and lean offset (rad)
  stride: number;
  arm: number;
  bob: number;
  lean: number;
  tStride: number;
  tArm: number;
  tBob: number;
  tLean: number;
  lastStep: number;
  drift: number;
  // idle gestures
  still: number;
  nextIdle: number;
  idle: IdleKind | null;
  idleT: number;
  idleSide: 1 | -1;
  lastIdle: IdleKind | null;
  /** Run 419: set the frame the kick idle's boot hits the dirt (actors.tsx raises the dust and clears it). */
  kickDust: boolean;
  // jumps / landings
  wasAir: boolean;
  jumpPose: 0 | 1 | 2;
  jumpSide: 1 | -1;
  landK: number;
  lastLand: number;
};

export function freshVary(rand: () => number = Math.random): HeroVary {
  return {
    stride: 1, arm: 1, bob: 1, lean: 0,
    tStride: 1, tArm: 1, tBob: 1, tLean: 0,
    lastStep: 0, drift: rand() * 100,
    still: 0, nextIdle: 3 + rand() * 4, idle: null, idleT: 0, idleSide: 1, lastIdle: null, kickDust: false,
    wasAir: false, jumpPose: 0, jumpSide: 1, landK: 1, lastLand: 0,
  };
}

/**
 * One frame. `phase` is the gait phase (rad, a step every π), `walking` / `grounded` / `standing` (fully still, no
 * action going on), `land` is live.landSquash.
 */
/** Run 420 CUTSCENES: a story cutscene can ask for one idle gesture (one-shot; cleared once it starts). */
export const idleCue = { kind: null as IdleKind | null };

export function stepVary(v: HeroVary, dt: number, phase: number, walking: boolean, grounded: boolean, standing: boolean, land: number, rand: () => number = Math.random): void {
  dt = Math.min(dt, 0.1);
  v.drift += dt;
  // New per-step targets at each footfall.
  const step = Math.floor(phase / Math.PI);
  if (walking && step !== v.lastStep) {
    v.lastStep = step;
    v.tStride = 1 + (rand() - 0.5) * 0.12;
    v.tArm = 1 + (rand() - 0.5) * 0.22;
    v.tBob = 1 + (rand() - 0.5) * 0.3;
    v.tLean = (rand() - 0.5) * 0.05;
  }
  const slow = Math.sin(v.drift * 0.37) * 0.5 + Math.sin(v.drift * 0.113 + 1.7) * 0.5; // -1..1, slow
  const k = 1 - Math.exp(-dt * 5);
  v.stride += (v.tStride + slow * 0.03 - v.stride) * k;
  v.arm += (v.tArm + slow * 0.05 - v.arm) * k;
  v.bob += (v.tBob - v.bob) * k;
  v.lean += (v.tLean + slow * 0.015 - v.lean) * k;

  // Idle gestures.
  if (standing) {
    v.still += dt;
    const forced = (globalThis as unknown as { __forceIdle?: IdleKind | null }).__forceIdle;
    if (idleCue.kind) {
      v.idle = idleCue.kind;
      v.idleT = 0;
      idleCue.kind = null;
    } else if (forced && v.idle !== forced) {
      v.idle = forced;
      v.idleT = 0;
    }
    if (v.idle) {
      const was = v.idleT;
      v.idleT += dt;
      if (v.idle === "kick" && was < KICK_DUST_AT && v.idleT >= KICK_DUST_AT) v.kickDust = true;
      if (v.idleT >= IDLE_LEN[v.idle]) {
        v.lastIdle = v.idle;
        v.idle = null;
        v.nextIdle = v.still + 3.5 + rand() * 6;
      }
    } else if (v.still >= v.nextIdle) {
      const pool = IDLE_KINDS.concat(PAYTON_IDLES).filter((x) => x !== v.lastIdle);
      v.idle = pool[Math.floor(rand() * pool.length) % pool.length]!;
      v.idleT = 0;
      v.idleSide = rand() < 0.5 ? -1 : 1;
    }
  } else {
    v.still = 0;
    v.idle = null;
    v.idleT = 0;
    v.nextIdle = 2.5 + rand() * 4;
  }

  // Jumps: a new air pose each take-off. Landings: a new depth each touchdown.
  if (!grounded && !v.wasAir) {
    v.jumpPose = Math.floor(rand() * 3) as 0 | 1 | 2;
    v.jumpSide = rand() < 0.5 ? -1 : 1;
  }
  v.wasAir = !grounded;
  if (land > v.lastLand + 0.2) v.landK = 0.8 + rand() * 0.4;
  v.lastLand = land;
}

/** Envelope of the current idle gesture (0..1, eased in and out), or 0. */
export function idleEnv(v: HeroVary): number {
  if (!v.idle) return 0;
  const len = IDLE_LEN[v.idle];
  const u = v.idleT / len;
  const a = Math.min(1, u / 0.25, (1 - u) / 0.3);
  const e = Math.max(0, a);
  return e * e * (3 - 2 * e);
}
