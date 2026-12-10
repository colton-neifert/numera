import { live } from "./live";
import { sampleH } from "./lush/grid";
import { heroStam, tickHeroStamina } from "./staminaPlay";
import { spend } from "../stamina";
import { sfx } from "../audio";
import { CLIFF_UP, cliffCost, cliffLean, cliffPose, leapCost, startCliff, stepCliff, type Cliff } from "./cliffClimb";
import { ledgeInReach, ledgeLocal } from "./restLedgeRules";

/**
 * Run 419 CLIMB_ANYTHING glue: the hero controller calls maybeStartCliff when the Field ground ahead is too steep to
 * walk (WorldCanvas `steep`) and tickCliff every frame while live.climbing === "cliff". Rules in cliffClimb.ts.
 */
let cliff: Cliff | null = null;
/** Rain: a face is too wet to hold for long. He climbs this far (min..max metres), then slips off the face. */
const WET_MIN = 0.9;
const WET_VAR = 0.8;
let wetRise = 0;
let wetLimit = WET_MIN + WET_VAR * 0.5;
let push = 0;
let startY = 0;
const H = (x: number, z: number) => sampleH(x, z);

export function cliffNow() {
  return cliff;
}

function stamLeft() {
  return heroStam.cur + heroStam.bonus;
}

function place() {
  if (!cliff) return;
  const p = cliffPose(H, cliff);
  live.x = p.x;
  live.z = p.z;
  live.y = p.y;
  live.yaw = p.yaw;
  live.cliffLean = cliffLean(cliff);
}

function end() {
  cliff = null;
  live.climbing = null;
  live.climbCool = 0.45;
  live.climbV = 0;
  live.cliffLean = 0;
  live.cliffLeap = 0;
  live.speed = 0;
  live.vx = 0;
}

/** Pushing into a too-steep face for a moment grabs on (if there is stamina to climb with). */
export function maybeStartCliff(dt: number, steep: boolean, throttle: number): boolean {
  if (!steep || throttle < 0.3 || live.climbCool > 0 || heroStam.winded || stamLeft() < 0.05 || live.climbing) {
    push = 0;
    return false;
  }
  push += dt;
  if (push < 0.16) return false;
  push = 0;
  const c = startCliff(H, live.x, live.z, live.y, live.yaw);
  if (!c) return false;
  cliff = c;
  startY = live.y;
  live.climbing = "cliff";
  live.climbH = 0;
  live.climbV = 0;
  live.climbPhase = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  live.cliffClimbs = (live.cliffClimbs ?? 0) + 1;
  place();
  sfx.thud();
  return true;
}

/** One frame on the face. Returns "climb" (still on), "off" (stood up at the top / bottom / on a ledge) or "fall". */
export function tickCliff(dt: number, throttle: number, steer: number, jump: boolean): "climb" | "off" | "fall" {
  if (!cliff || live.climbing !== "cliff") {
    if (live.climbing === "cliff") end();
    cliff = null;
    return "off";
  }
  let leap = false;
  if (jump && !cliff.leap) {
    const cost = leapCost(throttle, steer);
    if (stamLeft() > cost * 0.35) {
      spend(heroStam, cost);
      leap = true;
      live.cliffLeaps = (live.cliffLeaps ?? 0) + 1;
      sfx.jump();
    }
  }
  const r = stepCliff(H, cliff, dt, throttle, steer, leap);
  spend(heroStam, cliffCost(r.moved, dt));
  tickHeroStamina(dt, false, false);
  // Run 437 RAIN_SLIP: in the rain the rock is wet: a little climbing, then his hands slip off the face.
  if (live.raining && !cliff.leap && r.kind !== "top" && r.kind !== "bottom") {
    wetRise += Math.max(0, r.moved);
    if (wetRise > wetLimit) {
      wetRise = 0;
      wetLimit = WET_MIN + WET_VAR * Math.random();
      const ux = cliff.ux;
      const uz = cliff.uz;
      end();
      live.x -= ux * 0.35;
      live.z -= uz * 0.35;
      live.grounded = false;
      live.hint = "Too slippery in the rain!";
      sfx.thud();
      return "fall";
    }
  } else if (!live.raining) wetRise = 0;
  live.climbV = cliff?.leap ? 2.4 : throttle * CLIFF_UP;
  live.climbPhase = cliff.phase;
  live.cliffLeap = cliff.leap ? Math.min(1, cliff.leap.t / 0.38) : 0;
  if (r.kind === "top" || r.kind === "bottom") {
    live.x = r.x!;
    live.z = r.z!;
    live.y = H(r.x!, r.z!);
    end();
    live.grounded = true;
    if (r.kind === "top") live.crestT = 0.45;
    return "off";
  }
  place();
  // A rest ledge just above: pull up onto it (only shelves above where this climb started).
  if (throttle > 0.2 || cliff.leap) {
    const got = ledgeInReach(live.x, live.z, live.y);
    if (got && got.top > startY + 0.4) {
      const { L, top } = got;
      const { along } = ledgeLocal(L, live.x, live.z);
      const ux = -Math.sin(L.yaw);
      const uz = -Math.cos(L.yaw);
      const a = Math.max(-1, Math.min(1, along));
      live.x = L.x - ux * 0.7 + uz * a;
      live.z = L.z - uz * 0.7 - ux * a;
      live.y = top;
      end();
      live.grounded = true;
      live.crestT = 0.45;
      live.restLedges = (live.restLedges ?? 0) + 1;
      sfx.thud();
      return "off";
    }
  }
  if (stamLeft() <= 0.001 && !cliff.leap) {
    // Out of stamina: he slides off the face.
    const ux = cliff.ux;
    const uz = cliff.uz;
    end();
    live.x -= ux * 0.35;
    live.z -= uz * 0.35;
    live.grounded = false;
    live.cliffFalls = (live.cliffFalls ?? 0) + 1;
    live.hint = "Out of stamina!";
    return "fall";
  }
  return "climb";
}

/** Jump-off / forced release (a cutscene, a hit). */
export function dropCliff() {
  if (live.climbing === "cliff") end();
  cliff = null;
}
