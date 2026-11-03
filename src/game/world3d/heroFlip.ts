/**
 * Run 177 BACKFLIP_REAL (Payton: "your left one lands, and then your right one"): the hero's locked-on backflip as
 * one pure pose curve, so the game, the QA freeze hook and the unit test all read the same numbers.
 *
 * One clock `s` (seconds since back + jump was pressed):
 *   [0, FLIP_PRE)                       crouch: knees bend, body drops, arms swing back
 *   [FLIP_PRE, FLIP_PRE + FLIP_AIR)     air: push off (legs snap straight, arms up), then rotate backward with the
 *                                       legs apart and the LEFT knee tucked up higher than the right; late in the
 *                                       arc the left leg reaches down first while the right stays bent
 *   [.. + 0, .. + FLIP_RFOOT)           left boot is on the ground; the right one comes down
 *   [.. + FLIP_RFOOT, .. + FLIP_LAND)   both down: a small knee-bend give, then stand
 *
 * Rig conventions (actors.tsx Humanoid): thigh +x swings the boot forward, shin -x bends the knee, leg z: left -,
 * right + splays outward; arm +x swings forward (up past +1.57 to overhead near +2.8), arm z: left -, right + out;
 * forearm +x bends the elbow; torso +x tips the shoulders back. Body spin is about the hero group's x (+ = backward).
 */
export const FLIP_PRE = 0.09;
/** Launch speed and gravity of the back hop (WorldCanvas); the flat-ground air time follows from them. */
export const FLIP_VY = 7.26;
export const FLIP_G = 26.4;
export const FLIP_AIR = (2 * FLIP_VY) / FLIP_G; // 0.55 s
/** The right boot touches down this long after the left. */
export const FLIP_RFOOT = 0.085;
/** Whole landing (right foot down + knee-bend give + stand), seconds after the left boot lands. */
export const FLIP_LAND = 0.36;
/** The spin completes at this fraction of the air time, so the last stretch falls feet-first, upright. */
const SPIN_DONE = 0.84;
/** Hero thigh / shin (+3 cm hero shin) lengths, times the hero's 1.1 body scale. */
const TH = 0.32 * 1.1;
const SH = 0.33 * 1.1;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Backward body spin (rad, 0..2pi) at air time `ta` (s): a slow start off the ground, fast through the top. */
export function flipSpin(ta: number) {
  const a = clamp01(ta / FLIP_AIR / SPIN_DONE);
  // smoothstep with a slightly late start: the push-off reads as "up" before he goes over
  const e = a * a * (3 - 2 * a);
  return e * Math.PI * 2;
}

/** How far a leg's boot is above where a straight leg's would be (m, >= 0) for thigh `t` and shin `k`. */
export function footRise(t: number, k: number) {
  return TH * (1 - Math.cos(t)) + SH * (1 - Math.cos(t + k));
}

export type FlipPose = {
  phase: "crouch" | "air" | "landL" | "landR" | "done";
  lThigh: [number, number, number];
  rThigh: [number, number, number];
  lShin: number;
  rShin: number;
  lArm: [number, number, number];
  rArm: [number, number, number];
  lFore: number;
  rFore: number;
  torsoX: number;
  /** Body drop (m, hero frame) that keeps the planted boot(s) on the ground. */
  drop: number;
  /** Body spin about the hips (rad, + = backward). */
  spin: number;
  /** Boot heights above the ground at this instant if the body sat at the given ground contact (QA). */
  lFoot: number;
  rFoot: number;
  /** 0..1: how far each boot is levelled against the knee bend (1 = sole flat to the ground, 0 = toes pointed). */
  lFlat: number;
  rFlat: number;
};

type Legs = { lt: number; lk: number; rt: number; rk: number; lz: number; rz: number };

/** The flip pose at clock `s` (crouch/air). `landT` >= 0 = seconds since the left boot touched down (the game passes
 *  its real touchdown clock so a slope that lands early or late still gets the full left-then-right landing). */
export function backflipPose(s: number, landT = -1): FlipPose {
  let legs: Legs;
  let arms: { lx: number; lz: number; rx: number; rz: number; el: number; er: number };
  let torsoX = 0;
  let spin = 0;
  let drop = 0;
  let phase: FlipPose["phase"];
  let lFlat = 1;
  let rFlat = 1;
  const L = landT >= 0 ? landT : s - FLIP_PRE - FLIP_AIR;
  if (landT < 0 && s < FLIP_PRE) {
    phase = "crouch";
    const c = ss(0, FLIP_PRE, s);
    const a = 0.82 * c;
    legs = { lt: 0.06 + a, lk: -0.06 - 2 * a, rt: 0.06 + a, rk: -0.06 - 2 * a, lz: -0.06, rz: 0.06 };
    arms = { lx: -0.75 * c, lz: -0.2, rx: -0.75 * c, rz: 0.2, el: 0.35, er: 0.35 };
    torsoX = -0.28 * c; // lean the chest over the knees
    drop = footRise(legs.lt, legs.lk);
  } else if (landT < 0 && L < 0) {
    phase = "air";
    const ta = s - FLIP_PRE;
    const u = clamp01(ta / FLIP_AIR);
    spin = flipSpin(ta);
    // push-off: legs snap straight and the arms throw up overhead
    const push = 1 - ss(0, 0.13, u);
    // tuck in, hold, open: the LEFT knee comes up higher and stays tucked a touch longer; the right leg is lower
    const tuckL = ss(0.1, 0.3, u) * (1 - ss(0.66, 0.84, u));
    const tuckR = ss(0.12, 0.32, u) * (1 - ss(0.62, 0.8, u));
    // late in the arc the left leg reaches down for the ground first, the right stays bent (lands a beat later)
    const reach = ss(0.7, 0.9, u);
    const lt = mix(mix(0.04, 2.2, tuckL), 0.14, reach * (1 - tuckL));
    const lk = mix(mix(-0.05, -2.45, tuckL), -0.28, reach * (1 - tuckL));
    const rt = mix(0.04, 0.62, tuckR) + reach * (1 - tuckR) * 0.95;
    const rk = mix(-0.05, -0.45, tuckR) - reach * (1 - tuckR) * 1.4;
    // legs apart: splay out from the push and through the tuck
    const apart = ss(0.05, 0.25, u) * (1 - 0.55 * reach);
    legs = { lt: lt * (1 - push) + 0.0 * push, lk: lk * (1 - push) - 0.04 * push, rt: rt * (1 - push), rk: rk * (1 - push) - 0.04 * push, lz: -0.05 - 0.34 * apart, rz: 0.05 + 0.26 * apart };
    // arms: up overhead on the push, sweep round forward and in through the tuck, then out to the sides to land
    const up = ss(0, 0.12, u) * (1 - ss(0.22, 0.45, u));
    const sweep = ss(0.22, 0.45, u) * (1 - ss(0.66, 0.86, u));
    const bal = ss(0.66, 0.86, u);
    arms = {
      lx: -0.75 * (1 - ss(0, 0.1, u)) + 2.75 * up + 1.15 * sweep + 0.85 * bal,
      lz: -0.25 - 0.15 * up - 0.1 * sweep - 0.95 * bal,
      rx: -0.75 * (1 - ss(0, 0.1, u)) + 2.6 * up + 1.25 * sweep + 0.75 * bal,
      rz: 0.25 + 0.15 * up + 0.1 * sweep + 0.95 * bal,
      el: 0.2 + 1.1 * sweep + 0.3 * bal,
      er: 0.2 + 1.2 * sweep + 0.3 * bal,
    };
    // chest arches back off the push, curls into the tuck, upright for the landing
    torsoX = 0.22 * up - 0.3 * Math.max(tuckL, tuckR) * (1 - bal);
    drop = 0;
    // toes point off the push and through the tuck; the left boot levels as it reaches for the ground
    lFlat = Math.max(1 - ss(0, 0.08, u), reach);
    rFlat = Math.max(1 - ss(0, 0.08, u), reach * 0.4);
  } else {
    // landing: the left boot is down (it reached first); the right comes down over FLIP_RFOOT, then a knee-bend give
    const rIn = ss(0, FLIP_RFOOT, L);
    const give = L < FLIP_RFOOT ? 0 : Math.sin(Math.PI * clamp01((L - FLIP_RFOOT) / (FLIP_LAND - FLIP_RFOOT))) * (1 - 0.35 * clamp01((L - FLIP_RFOOT) / (FLIP_LAND - FLIP_RFOOT)));
    const settle = ss(FLIP_RFOOT, FLIP_LAND, L);
    phase = L < FLIP_RFOOT ? "landL" : L < FLIP_LAND ? "landR" : "done";
    // the planted left knee gives a little as the weight arrives on it
    const lt = mix(0.14 + 0.14 * rIn, 0.06, settle) + 0.36 * give;
    const lk = -(2 * lt);
    // the right leg swings down from its bent hang to meet the ground on the same bend
    const ra = mix(0.99, lt, rIn);
    const rk = mix(-1.45, lk, rIn);
    const apart = (1 - settle) * 0.45 + 0.1;
    legs = { lt, lk, rt: ra, rk, lz: -0.05 - 0.16 * apart, rz: 0.05 + 0.12 * apart };
    drop = footRise(lt, lk); // the left boot stays on the ground
    rFlat = 0.4 + 0.6 * rIn;
    const relax = ss(0.06, FLIP_LAND, L);
    arms = {
      lx: mix(0.85, 0.08, relax) + 0.35 * give,
      lz: mix(-1.2, -0.18, relax),
      rx: mix(0.75, 0.08, relax) + 0.35 * give,
      rz: mix(1.2, 0.18, relax),
      el: mix(0.5, 0.36, relax),
      er: mix(0.5, 0.36, relax),
    };
    torsoX = -0.22 * give;
  }
  const lFoot = footRise(legs.lt, legs.lk) - drop;
  const rFoot = footRise(legs.rt, legs.rk) - drop;
  return {
    phase,
    lThigh: [legs.lt, 0, legs.lz],
    rThigh: [legs.rt, 0, legs.rz],
    lShin: legs.lk,
    rShin: legs.rk,
    lArm: [arms.lx, 0.05, arms.lz],
    rArm: [arms.rx, -0.05, arms.rz],
    lFore: arms.el,
    rFore: arms.er,
    torsoX,
    drop,
    spin,
    lFoot,
    rFoot,
    lFlat,
    rFlat,
  };
}

/** Height above the take-off point (m) at air time `ta` on flat ground (QA freeze only; the game uses real physics). */
export function flipArcY(ta: number) {
  const t = Math.max(0, Math.min(FLIP_AIR, ta));
  return FLIP_VY * t - 0.5 * FLIP_G * t * t;
}
