/**
 * Ladder / wall / vine climb pose for the hero (-z rig: he faces the rungs / wall, which are on his -z side).
 *
 * NUM-168: the old pose pitched the root +0.18 and torso +0.22, which leans him BACK, away from the ladder, and
 * put both hands behind his back (see /workspace/num168/facing-audit.md and the before picture). Now he leans
 * toward the ladder, reaches up to the rungs in front of him with bent elbows, and steps up with bent knees,
 * feet toward the rungs. Hands and feet alternate: when the left hand reaches high the right foot steps high.
 *
 * Joint signs (-z rig): +arm/+leg rotation.x swings forward, -shin rotation.x bends the knee,
 * negative root/torso rotation.x leans forward.
 */

export type LadderClimbPose = {
  rootX: number;
  torsoX: number;
  torsoY: number;
  lArm: number;
  rArm: number;
  lFore: number;
  rFore: number;
  lLeg: number;
  rLeg: number;
  lShin: number;
  rShin: number;
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// Arm reaching high up the rungs / pulled down to chest height, both in front of the body.
const ARM_HIGH = -2.9, FORE_HIGH = -0.5;
const ARM_LOW = -3.0, FORE_LOW = -1.3;
// Foot stepped high on a rung / lower foot, knees bent, toes toward the ladder.
const LEG_HIGH = 1.7, SHIN_HIGH = -0.7;
const LEG_LOW = 1.0, SHIN_LOW = -1.2;

/** reach: -1..1, the climb cycle (sin of climbPhase while moving, 0.35 while hanging still). */
export function ladderClimbPose(reach: number, moving: boolean, e: number): LadderClimbPose {
  const lHigh = (1 + reach) / 2; // 1 = left hand high
  const rHigh = 1 - lHigh;
  return {
    rootX: -0.18,
    torsoX: -0.1,
    torsoY: 0.58 + (moving ? Math.abs(e) * 0.05 : 0),
    lArm: mix(ARM_LOW, ARM_HIGH, lHigh),
    rArm: mix(ARM_LOW, ARM_HIGH, rHigh),
    lFore: mix(FORE_LOW, FORE_HIGH, lHigh),
    rFore: mix(FORE_LOW, FORE_HIGH, rHigh),
    // Contralateral: left foot high when the right hand is high.
    lLeg: mix(LEG_LOW, LEG_HIGH, rHigh),
    rLeg: mix(LEG_LOW, LEG_HIGH, lHigh),
    lShin: mix(SHIN_LOW, SHIN_HIGH, rHigh),
    rShin: mix(SHIN_LOW, SHIN_HIGH, lHigh),
  };
}
