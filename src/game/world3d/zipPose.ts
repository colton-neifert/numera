/**
 * Zipline pose for the hero (-z rig). He hangs slightly leaning forward, chest toward his direction of travel,
 * arms raised forward and overhead to grip the handle, legs trailing behind (+z).
 * Negative root/torso x leans forward; positive arm x swings the arm forward and up; negative leg x trails back.
 */
export function zipPose(e: number) {
  return {
    rootX: -0.12,
    // Shift the visual body back so the raised hands are directly below the zipline.
    rootZ: 0.3,
    torsoX: -0.05,
    armX: 2.95,
    foreX: 0.15,
    lLegX: -0.22 + e * 0.1,
    rLegX: -0.22 - e * 0.1,
    shinX: -0.3,
  };
}
