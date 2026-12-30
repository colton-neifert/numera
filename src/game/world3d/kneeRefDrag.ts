/**
 * NUM-220: referee drag-off.
 * If the hero stands on the knee ball field during a match he isn't in, the flag man / referee
 * runs over, grabs him by the back of the collar, marches him to the sideline with angry stomps,
 * and says "Off the field! You're not playing!"
 * Controls are locked briefly, with a hard safety timeout so the hero can NEVER get stuck.
 * Pure module (no THREE / React) so node tests can load it directly.
 */
import { insideField, toLocal, toWorld, type KneeField } from "./kneeBallRules";
import type { KneeMatch } from "./kneeBallSim";

export type RefDragStage = "idle" | "run" | "march" | "return";

export const REF_DRAG_LINE = "Off the field! You're not playing!";
export const REF_TRESPASS_TRIGGER_S = 0.85;
export const REF_RUN_SPEED = 6.2;
export const REF_MARCH_SPEED = 3.8;
export const REF_RETURN_SPEED = 4.4;
export const REF_MAX_LOCK_S = 5.5;
export const REF_COOLDOWN_S = 2.5;

export const kneeRefDrag = {
  stage: "idle" as RefDragStage,
  trespassT: 0,
  lockT: 0,
  cooldownT: 0,
  refX: 0,
  refZ: 0,
  refYaw: 0,
  gait: 0,
  heroX: 0,
  heroZ: 0,
  heroYaw: 0,
  targetX: 0,
  targetZ: 0,
  homeX: 0,
  homeZ: 0,
  homeYaw: 0,
  shoutT: 0,
  justWhistled: false,
};

export function refDragLocked(): boolean {
  return kneeRefDrag.stage === "march";
}

export function refDragActive(): boolean {
  return kneeRefDrag.stage !== "idle";
}

export function resetRefDrag() {
  kneeRefDrag.stage = "idle";
  kneeRefDrag.trespassT = 0;
  kneeRefDrag.lockT = 0;
  kneeRefDrag.cooldownT = 0;
  kneeRefDrag.shoutT = 0;
  kneeRefDrag.justWhistled = false;
}

function yawToPt(x: number, z: number, tx: number, tz: number) {
  return Math.atan2(-(tx - x), -(tz - z));
}

function flagHome(f: KneeField) {
  const w = toWorld(f, 26, f.d / 2 + 3.2);
  return { x: w.x, z: w.z, yaw: yawToPt(w.x, w.z, f.x, f.z) };
}

/** Nearest sideline drop-off spot safely outside the chalk lines. */
export function sidelineDropSpot(f: KneeField, x: number, z: number) {
  const L = toLocal(f, x, z);
  const side = L.v >= 0 ? 1 : -1;
  const clampedU = Math.max(-f.w / 2 + 3, Math.min(f.w / 2 - 3, L.u));
  const w = toWorld(f, clampedU, side * (f.d / 2 + 3.0));
  return { x: w.x, z: w.z, side };
}

export type RefDragInput = {
  match: KneeMatch;
  dt: number;
  heroX: number;
  heroZ: number;
  heroYaw: number;
  heroPlaying: boolean;
  practiceActive: boolean;
  pickupActive: boolean;
  heroSitting: boolean;
  blocked: boolean;
};

export function stepRefDrag(inp: RefDragInput): {
  locked: boolean;
  heroX: number;
  heroZ: number;
  heroYaw: number;
  whistled: boolean;
  message: string | null;
} {
  const d = kneeRefDrag;
  const dt = Math.max(0, Math.min(0.05, inp.dt));
  const f = inp.match.field;
  const home = flagHome(f);
  d.homeX = home.x;
  d.homeZ = home.z;
  d.homeYaw = home.yaw;
  d.justWhistled = false;

  if (d.shoutT > 0) d.shoutT = Math.max(0, d.shoutT - dt);
  if (d.cooldownT > 0) d.cooldownT = Math.max(0, d.cooldownT - dt);

  const matchLiveWithoutHero =
    !inp.heroPlaying &&
    !inp.match.heroIn &&
    !inp.match.resting &&
    !inp.practiceActive &&
    !inp.pickupActive &&
    inp.match.phase !== "over";

  // Hard safety: immediately release if player joins, pauses, teleports, sits, or match stops.
  if (inp.blocked || inp.heroPlaying || inp.match.heroIn || inp.heroSitting || !matchLiveWithoutHero) {
    if (d.stage === "march" || d.stage === "run") {
      d.stage = "return";
      d.lockT = 0;
      d.trespassT = 0;
      d.cooldownT = REF_COOLDOWN_S;
    } else if (d.stage === "idle") {
      d.trespassT = 0;
    }
  }

  let message: string | null = null;

  if (d.stage === "idle") {
    d.refX = home.x;
    d.refZ = home.z;
    d.refYaw = home.yaw;
    d.gait = 0;
    if (matchLiveWithoutHero && !inp.blocked && d.cooldownT <= 0 && insideField(f, inp.heroX, inp.heroZ, -0.5)) {
      d.trespassT += dt;
      if (d.trespassT >= REF_TRESPASS_TRIGGER_S) {
        d.trespassT = 0;
        d.stage = "run";
        d.lockT = 0;
        d.shoutT = 2.4;
        d.justWhistled = true;
        message = REF_DRAG_LINE;
      }
    } else {
      d.trespassT = Math.max(0, d.trespassT - dt * 2);
    }
    return { locked: false, heroX: inp.heroX, heroZ: inp.heroZ, heroYaw: inp.heroYaw, whistled: d.justWhistled, message };
  }

  if (d.stage === "run") {
    if (!insideField(f, inp.heroX, inp.heroZ, 0.2)) {
      d.stage = "return";
      d.cooldownT = REF_COOLDOWN_S;
      return { locked: false, heroX: inp.heroX, heroZ: inp.heroZ, heroYaw: inp.heroYaw, whistled: false, message: null };
    }
    const dx = inp.heroX - d.refX;
    const dz = inp.heroZ - d.refZ;
    const dist = Math.hypot(dx, dz);
    d.refYaw = yawToPt(d.refX, d.refZ, inp.heroX, inp.heroZ);
    d.gait += REF_RUN_SPEED * dt * 6.5;
    if (dist <= 1.05) {
      const drop = sidelineDropSpot(f, inp.heroX, inp.heroZ);
      d.stage = "march";
      d.lockT = 0;
      d.heroX = inp.heroX;
      d.heroZ = inp.heroZ;
      d.targetX = drop.x;
      d.targetZ = drop.z;
      d.heroYaw = yawToPt(d.heroX, d.heroZ, d.targetX, d.targetZ);
      d.refYaw = d.heroYaw;
      d.shoutT = 2.8;
      message = REF_DRAG_LINE;
    } else {
      const step = Math.min(dist, REF_RUN_SPEED * dt);
      d.refX += (dx / dist) * step;
      d.refZ += (dz / dist) * step;
    }
    return { locked: d.stage === "march", heroX: d.heroX, heroZ: d.heroZ, heroYaw: d.heroYaw, whistled: false, message };
  }

  if (d.stage === "march") {
    d.lockT += dt;
    const dx = d.targetX - d.heroX;
    const dz = d.targetZ - d.heroZ;
    const dist = Math.hypot(dx, dz);
    const step = Math.min(dist, REF_MARCH_SPEED * dt);
    if (dist > 1e-4) {
      d.heroX += (dx / dist) * step;
      d.heroZ += (dz / dist) * step;
      d.heroYaw = yawToPt(d.heroX, d.heroZ, d.targetX, d.targetZ);
    }
    const fx = -Math.sin(d.heroYaw);
    const fz = -Math.cos(d.heroYaw);
    d.refX = d.heroX - fx * 0.72;
    d.refZ = d.heroZ - fz * 0.72;
    d.refYaw = d.heroYaw;
    d.gait += REF_MARCH_SPEED * dt * 7.5;

    if (dist <= 0.25 || d.lockT >= REF_MAX_LOCK_S) {
      d.stage = "return";
      d.lockT = 0;
      d.cooldownT = REF_COOLDOWN_S;
      return { locked: false, heroX: d.heroX, heroZ: d.heroZ, heroYaw: d.heroYaw, whistled: false, message: null };
    }
    return { locked: true, heroX: d.heroX, heroZ: d.heroZ, heroYaw: d.heroYaw, whistled: false, message: null };
  }

  // stage === "return"
  const dx = home.x - d.refX;
  const dz = home.z - d.refZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= 0.2) {
    d.refX = home.x;
    d.refZ = home.z;
    d.refYaw = home.yaw;
    d.stage = "idle";
    d.gait = 0;
  } else {
    const step = Math.min(dist, REF_RETURN_SPEED * dt);
    d.refYaw = yawToPt(d.refX, d.refZ, home.x, home.z);
    d.refX += (dx / dist) * step;
    d.refZ += (dz / dist) * step;
    d.gait += REF_RETURN_SPEED * dt * 5.2;
  }
  return { locked: false, heroX: inp.heroX, heroZ: inp.heroZ, heroYaw: inp.heroYaw, whistled: false, message: null };
}
