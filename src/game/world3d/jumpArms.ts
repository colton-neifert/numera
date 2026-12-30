/** NUM-240: visual-only jump arms. The controller still launches the hero immediately. */
import * as THREE from "three";

// A normal jump reaches its apex after about 0.26 s and lands after about 0.52 s.
export const JUMP_WINDUP_S = 0.025;
export const JUMP_RISE_END_S = 0.095;
export const JUMP_HOLD_END_S = 0.16;
export const JUMP_SETTLE_END_S = 0.34;
export const JUMP_LAND_S = 0.10;

export type JumpArmPhase = "idle" | "windup" | "up" | "air" | "land" | "crouch";
export type JumpArmState = {
  phase: JumpArmPhase;
  t: number;
  wasGrounded: boolean;
  lastStretch: number;
  arm: number;
  out: number;
  elbow: number;
  weight: number;
  landArm: number;
  landOut: number;
  landElbow: number;
  landWeight: number;
};
export type JumpArmInput = {
  dt: number;
  grounded: boolean;
  airVy: number;
  jumpStretch: number;
  blocked: boolean;
  crouch?: boolean;
  paused?: boolean;
};

export const createJumpArms = (): JumpArmState => ({
  phase: "idle", t: 0, wasGrounded: true, lastStretch: 0,
  arm: 0, out: 0.08, elbow: 0, weight: 0,
  landArm: 0, landOut: 0.08, landElbow: 0, landWeight: 0,
});

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Positive arm pitch swings forward. In the wind-up the arms hang straight, only 0.08 rad (about 5 degrees) back.
const DOWN = { arm: -0.08, out: 0.08, elbow: 0 };
const UP = { arm: 2.72, out: 0.38, elbow: 0.12 };
const AIR = { arm: 0.28, out: 0.52, elbow: 0.38 };
const LAND = { arm: 0.02, out: 0.08, elbow: 0.08 };

export function stepJumpArms(s: JumpArmState, i: JumpArmInput): JumpArmState {
  // The animation only follows the physics; use the elapsed time so slow frames do not leave it behind.
  const dt = Number.isFinite(i.dt) ? Math.max(0, i.dt) : 0;
  if (i.blocked) {
    s.phase = "idle";
    s.t = 0;
    s.weight = 0;
    s.wasGrounded = i.grounded;
    s.lastStretch = i.jumpStretch;
    return s;
  }
  if (i.paused) return s;

  const leftGround = s.wasGrounded && !i.grounded;
  const relaunched = !s.wasGrounded && !i.grounded && i.jumpStretch > 0.8 && i.jumpStretch > s.lastStretch + 0.3;
  s.wasGrounded = i.grounded;
  s.lastStretch = i.jumpStretch;

  if ((leftGround || relaunched) && i.jumpStretch > 0.65 && i.airVy > 0) {
    s.phase = "windup";
    s.t = 0; // Always show the wind-up on the first frame, even at a low frame rate.
  } else if (!i.grounded) {
    if (s.phase === "windup" || s.phase === "up" || s.phase === "air") {
      s.t += dt;
      // Short hops and uphill landings: lower the arms as soon as the hero starts to fall.
      if (i.airVy < -2) s.t = Math.max(s.t, JUMP_SETTLE_END_S);
      else if (i.airVy < 0) s.t = Math.max(s.t, JUMP_HOLD_END_S + (JUMP_SETTLE_END_S - JUMP_HOLD_END_S) * (-i.airVy / 2));
    }
    else {
      s.phase = "idle";
      s.weight = 0;
    }
  } else if (s.phase === "windup" || s.phase === "up" || s.phase === "air") {
    s.phase = "land";
    s.t = 0;
    // Even an early landing releases the jump pose immediately.
    s.landArm = LAND.arm;
    s.landOut = LAND.out;
    s.landElbow = LAND.elbow;
    s.landWeight = 0;
    s.phase = "idle";
  } else if (s.phase === "land") {
    s.t += dt;
    if (s.t >= JUMP_LAND_S) s.phase = "idle";
  } else {
    s.phase = "idle";
  }

  if (i.grounded && i.crouch) {
    s.phase = "crouch";
    s.t = 0;
  }

  if (s.phase === "windup" || s.phase === "up" || s.phase === "air") {
    const t = s.t;
    if (t < JUMP_WINDUP_S) {
      s.phase = "windup";
      s.arm = DOWN.arm; s.out = DOWN.out; s.elbow = DOWN.elbow;
    } else if (t < JUMP_HOLD_END_S) {
      s.phase = "up";
      const k = smooth(JUMP_WINDUP_S, JUMP_RISE_END_S, t);
      s.arm = mix(DOWN.arm, UP.arm, k);
      s.out = mix(DOWN.out, UP.out, k);
      s.elbow = mix(DOWN.elbow, UP.elbow, k);
    } else {
      s.phase = "air";
      const k = smooth(JUMP_HOLD_END_S, JUMP_SETTLE_END_S, t);
      s.arm = mix(UP.arm, AIR.arm, k);
      s.out = mix(UP.out, AIR.out, k);
      s.elbow = mix(UP.elbow, AIR.elbow, k);
    }
    // Hand control back to the normal walking/running animation before touchdown.
    s.weight = 1 - smooth(JUMP_SETTLE_END_S, 0.42, t);
  } else if (s.phase === "crouch") {
    s.arm = DOWN.arm; s.out = DOWN.out; s.elbow = DOWN.elbow;
    s.weight = 1;
  } else if (s.phase === "land") {
    const down = smooth(0, 0.12, s.t);
    s.arm = mix(s.landArm, LAND.arm, down);
    s.out = mix(s.landOut, LAND.out, down);
    s.elbow = mix(s.landElbow, LAND.elbow, down);
    s.weight = s.landWeight * (1 - smooth(0.13, JUMP_LAND_S, s.t));
  } else {
    s.weight = 0;
  }
  return s;
}

export type JumpArmRig = {
  root: THREE.Object3D;
  torso: THREE.Object3D;
  arms: [THREE.Object3D | null, THREE.Object3D | null];
  fores: [THREE.Object3D | null, THREE.Object3D | null];
};

const rootQ = new THREE.Quaternion();
const torsoQ = new THREE.Quaternion();
const targetQ = new THREE.Quaternion();
const euler = new THREE.Euler();

/** Apply arms in the hero's root frame, countering the torso lean so the wind-up arms hang beside the hips. */
export function applyJumpArms(s: JumpArmState, rig: JumpArmRig) {
  if (s.weight <= 0) return;
  rig.root.updateWorldMatrix(true, false);
  rig.torso.updateWorldMatrix(true, false);
  rig.root.getWorldQuaternion(rootQ);
  rig.torso.getWorldQuaternion(torsoQ);
  torsoQ.invert().multiply(rootQ);
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const arm = rig.arms[i];
    const fore = rig.fores[i];
    if (arm) {
      // Spread the raised arms outward in a V, keeping both hands clear of the head.
      euler.set(s.arm, 0, side * s.out, "XYZ");
      targetQ.setFromEuler(euler).premultiply(torsoQ);
      arm.quaternion.slerp(targetQ, s.weight);
    }
    if (fore) {
      euler.set(s.elbow, 0, 0, "XYZ");
      targetQ.setFromEuler(euler);
      fore.quaternion.slerp(targetQ, s.weight);
    }
  }
}
