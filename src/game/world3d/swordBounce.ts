/**
 * Run 451 SWORD_BOUNCE (Payton t1289u): "when you hit wood or a wall you push your sword back, it pushes you back a
 * little because it's metal, and the sword never goes through a wall or a tree".
 *
 * The cut's pose is a pure function of live.swingU, so the bounce works on swingU alone and needs no pose edits:
 *   1. plan (first frame of a swing): march a point out along the facing; if a hard surface (trunk, rock, stone or
 *      wooden wall) is within blade reach, the hero is slid straight back (a 7 m/s skid) until the blade tip just
 *      touches it, instead of lunging in, so the blade can never be drawn inside the solid;
 *   2. the cut is held at u 0.46 until that skid is done, then pushed to the contact frame (u 0.52) for the old
 *      contact code (sparks / chips / null wood-thunk slot / hit-stop) plus the tree-chop hook;
 *   3. recoil: swingU runs backward to the wind-up pose (the blade springs off), the hero is knocked back ~0.3 m, and
 *      the swing ends.
 * The hard-surface test is injected (collideWorld's tags) so this file stays pure and unit-testable.
 */
export const BLADE_REACH = 1.5; // hero centre to blade tip in the cut
export const STAND_PAD = 0.3; // the hero's collision pad: the drawn surface is ~this far past the probe's first hit
export const HOLD_U = 0.46;
export const CONTACT_U = 0.52;
export const RECOIL_U = 0.22;

export type BounceState = {
  armed: boolean; // planned for this swing
  on: boolean; // this swing meets a hard surface
  phase: 0 | 1 | 2 | 3; // 1 skid + approach, 2 contact hold, 3 recoil
  back: number; // m still to skid back
  holdT: number;
  skidT: number;
  knock: number; // m of knockback still to apply (recoil)
  dirX: number; // unit vector the blade points (hero facing)
  dirZ: number;
  u: number; // swingU while the bounce owns it
  contacts: number; // swings that bounced (QA / stats)
};

export const bounce: BounceState = { armed: false, on: false, phase: 0, back: 0, holdT: 0, skidT: 0, knock: 0, dirX: 0, dirZ: -1, u: 0, contacts: 0 };

/** Distance from (x,z) along (fx,fz) to the first hard point, or Infinity beyond `max`. */
export function marchToHard(x: number, z: number, fx: number, fz: number, hard: (px: number, pz: number) => boolean, max = BLADE_REACH + 0.35) {
  for (let d = 0.04; d <= max; d += 0.07) if (hard(x + fx * d, z + fz * d)) return d;
  return Infinity;
}

/** How far to skid back so the tip just touches: `surf` is the estimated surface distance from the hero centre. */
export function skidFor(hitD: number) {
  if (!Number.isFinite(hitD)) return -1;
  const surf = hitD + STAND_PAD;
  return Math.max(0, Math.min(1.1, BLADE_REACH - surf));
}

export function bounceReset() {
  bounce.armed = false;
  bounce.on = false;
  bounce.phase = 0;
  bounce.back = 0;
  bounce.holdT = 0;
  bounce.skidT = 0;
  bounce.knock = 0;
}

/** Called once per frame before swingU advances; plans the swing on its first frame. Returns true if it just planned. */
export function bouncePlan(swinging: boolean, canBounce: boolean, x: number, z: number, yaw: number, hard: (px: number, pz: number) => boolean) {
  if (!swinging) {
    if (bounce.armed) bounceReset();
    return false;
  }
  if (bounce.armed) return false;
  bounce.armed = true;
  if (!canBounce) return false;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  bounce.dirX = fx;
  bounce.dirZ = fz;
  const k = skidFor(marchToHard(x, z, fx, fz, hard));
  if (k < 0) return false;
  bounce.on = true;
  bounce.phase = 1;
  bounce.back = k;
  return true;
}

export type BounceOut = {
  swingU: number; // new swingU
  moveBack: number; // m to move the hero opposite to the blade this frame
  contact: boolean; // the contact frame was just reached
  end: boolean; // the swing is over
};

/** After swingU advanced by dt: clamp / reverse it. */
export function bounceStep(dt: number, swingU: number): BounceOut {
  const out: BounceOut = { swingU, moveBack: 0, contact: false, end: false };
  if (!bounce.on) return out;
  if (bounce.phase === 1) {
    bounce.skidT += dt;
    if (bounce.back > 0.005) {
      const m = Math.min(bounce.back, 7 * dt);
      bounce.back -= m;
      out.moveBack = m;
    }
    if (swingU > HOLD_U) out.swingU = HOLD_U;
    if (out.swingU >= HOLD_U && (bounce.back <= 0.005 || bounce.skidT > 0.4)) {
      bounce.phase = 2;
      bounce.holdT = 0;
      out.swingU = CONTACT_U;
      bounce.u = CONTACT_U;
      out.contact = true;
      bounce.knock = 0.3;
      bounce.contacts++;
    }
    return out;
  }
  if (bounce.phase === 2) {
    bounce.holdT += dt;
    out.swingU = CONTACT_U;
    if (bounce.holdT > 0.07) bounce.phase = 3;
    bounce.u = CONTACT_U;
    return out;
  }
  // recoil: the blade springs back to the wind-up pose; the hero is shoved back ~0.3 m
  const back = Math.min(bounce.knock, 2.6 * dt);
  bounce.knock -= back;
  out.moveBack = back;
  bounce.u = Math.max(RECOIL_U, bounce.u - 4.2 * dt);
  out.swingU = bounce.u;
  if (bounce.u <= RECOIL_U + 0.001 && bounce.knock <= 0.01) out.end = true;
  return out;
}
