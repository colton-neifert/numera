/**
 * Ladder / wall / vine climb pose for the hero (-z rig: he faces the rungs / wall, which are on his -z side).
 *
 * NUM-168: the old pose pitched the root +0.18 and torso +0.22, which leans him BACK, away from the ladder, and
 * put both hands behind his back. Now he leans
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

// Forward-raised arms with bent elbows: one fist at head height, the other at chest height.
const ARM_HIGH = 1.62, FORE_HIGH = 1.08;
const ARM_LOW = 0.4, FORE_LOW = 1.6;
// Upper foot on a higher rung with a moderate knee bend; lower leg almost straight.
const LEG_HIGH = 1.18, SHIN_HIGH = -1.19;
const LEG_LOW = 0.55, SHIN_LOW = -0.28;

/** reach: -1..1, the climb cycle (sin of climbPhase while moving, 0.35 while hanging still). */
export function ladderClimbPose(reach: number, moving: boolean, e: number): LadderClimbPose {
  const lHigh = (1 + reach) / 2; // 1 = left hand high
  // Keep the hands from swinging past the ladder while they move between rungs.
  const between = Math.sqrt(Math.max(0, 1 - reach * reach));
  const rHigh = 1 - lHigh;
  return {
    rootX: -0.03,
    torsoX: -0.04,
    torsoY: 0.58 + (moving ? Math.abs(e) * 0.05 : 0),
    lArm: mix(ARM_LOW, ARM_HIGH, lHigh) - 0.15 * between,
    rArm: mix(ARM_LOW, ARM_HIGH, rHigh) - 0.15 * between,
    lFore: mix(FORE_LOW, FORE_HIGH, lHigh) + 0.25 * between,
    rFore: mix(FORE_LOW, FORE_HIGH, rHigh) + 0.25 * between,
    // Contralateral: left foot high when the right hand is high.
    lLeg: mix(LEG_LOW, LEG_HIGH, rHigh),
    rLeg: mix(LEG_LOW, LEG_HIGH, lHigh),
    lShin: mix(SHIN_LOW, SHIN_HIGH, rHigh),
    rShin: mix(SHIN_LOW, SHIN_HIGH, lHigh),
  };
}
