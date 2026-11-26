/**
 * Run 309 BIG_DADDY_POSE (Payton): the Big Daddy float is a tight criss-cross sit, Kung Fu Panda "inner peace":
 * knees out a little, shins crossed and tucked in close under him (not an upside-down V), back straight, the backs
 * of both hands resting on the knees, palms up, thumb and index tip touching in a circle.
 *
 * Joint rotations (Euler XYZ) for the live hero anchors. The new hero copies each anchor's local rotation onto his
 * own joints, so these were solved on HIS rig (in-page FK: scripts/_run309-solve.mjs) for knee / ankle / toe and
 * wrist / elbow / palm targets. Left = the -x side. Front is -z.
 */
type E3 = readonly [number, number, number];
export const DADDY_POSE = {
  torsoY: 0.58,
  torso: [-0.2, 0, 0] as E3,
  head: [0.12, 0, 0] as E3,
  lLeg: [2.498, 0.986, -1.421] as E3,
  rLeg: [1.942, -0.894, 1.008] as E3,
  lShin: -2.133,
  rShin: -2.308,
  lBoot: [-0.853, 0.033, -0.014] as E3,
  rBoot: [-0.874, 0.123, -0.046] as E3,
  lArm: [0.393, -0.244, -0.518] as E3,
  rArm: [0.393, 0.244, 0.518] as E3,
  lFore: [0.866, -0.757, 0.318] as E3,
  rFore: [0.866, 0.757, -0.318] as E3,
  lHand: [-0.804, 3.329, 0.352] as E3,
  rHand: [-0.804, -3.329, -0.352] as E3,
} as const;
