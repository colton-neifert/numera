/**
 * NUM-124 POCKET (Payton, Runs 436/443): after a BIG chest he pulls the find up in front of him, then brings his right
 * hand down to the front of his right hip and tucks the find into his pocket, and pulls the empty hand back out.
 * Small chests, gifts and the jewel ceremony keep the old hold-it-over-the-head pose.
 * Pure curves (tested in scripts/num124-pocket-tuck.test.mjs); actors.tsx turns them into joint angles.
 *
 * Arm sign: the hero faces -z, and a POSITIVE shoulder pitch swings the arm forward (see the sit pose), so the old
 * WIP's worry about "negative = back" only applies to the overhead hold (-2.9).
 */
export type PocketPose = {
  /** Shoulder pitch / yaw / roll, left and right. */
  lArm: [number, number, number];
  rArm: [number, number, number];
  lFore: number;
  rFore: number;
  /** Torso lean (x, + = forward) and head pitch (+ = chin up). */
  lean: number;
  head: number;
  /** 0..1 how far the find has gone into the pocket (1 = hidden). */
  tucked: number;
};

const sm = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// Pull-up end pose (bigChestPose at t = 3.0): both arms forward, hands up in front of the chest.
const HOLD = { arm: 2.25, fore: 1.35, lean: -0.13 };
// Right hand at the front of the right hip (pocket).
const POCKET = { arm: 0.42, fore: 0.62 };
// Relaxed: arms hang by his sides.
const REST = { arm: 0.04, fore: 0.12 };

/** Seconds of the big-chest reveal window: reveal 3.0 s -> end 5.6 s. */
export const POCKET_LEN = 2.6;

export function pocketPose(t: number): PocketPose {
  const toPocket = sm((t - 0.55) / 0.8); // 0.55-1.35 s: brings the find down to the pocket
  const press = sm((t - 1.35) / 0.3) * (1 - sm((t - 1.7) / 0.35)); // 1.35-2.05 s: pushes it in
  const out = sm((t - 1.75) / 0.6); // 1.75-2.35 s: pulls the empty hand out and lets it hang
  const look = sm(t / 0.4);
  const lookUp = sm((t - 1.9) / 0.6);

  const rArmX = mix(mix(HOLD.arm, POCKET.arm, toPocket), REST.arm, out) + press * 0.08;
  const rFore = mix(mix(HOLD.fore, POCKET.fore, toPocket), REST.fore, out) + press * 0.12;
  const lArmX = mix(HOLD.arm, REST.arm + 0.02, sm((t - 0.45) / 1.0));
  const lFore = mix(HOLD.fore, REST.fore, sm((t - 0.45) / 1.0));
  // Inward swing while the hand is at the pocket, so it lands in front of the hip, not out at the side.
  const inward = toPocket * (1 - out);
  return {
    lArm: [lArmX, -0.12 * (1 - sm((t - 0.45) / 1.0)), -0.2 * (1 - sm((t - 0.45) / 1.0)) - 0.06],
    rArm: [rArmX, 0.12 * (1 - toPocket) - 0.22 * inward, 0.2 * (1 - toPocket) + 0.04],
    lFore,
    rFore,
    lean: mix(HOLD.lean, 0.16, toPocket) * (1 - out) + 0.0 * lookUp,
    head: mix(0.12, -0.42, look * Math.max(toPocket, 0.35)) * (1 - lookUp) + 0.02 * lookUp,
    tucked: sm((t - 1.35) / 0.3),
  };
}

/** Where the find is, 0 = held up in front of the chest, 1 = down at the pocket. */
export function pocketCarry(t: number) {
  return sm((t - 0.55) / 0.8);
}
