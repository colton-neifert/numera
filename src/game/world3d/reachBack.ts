/** Run 488 REACH_BACK: length (s) of the empty-handed confused reach-back on Y. */
export const REACH_BACK_S = 1.7;

const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};

/**
 * Pose weights at t seconds into the reach-back.
 * reach: right arm goes back over the shoulder and pats where the sword would be (with a small wiggle).
 * look: head turns back over the shoulder, holds, then comes back.
 * shrug: small confused shoulder lift near the end.
 */
export function reachBackPose(t: number): { reach: number; look: number; shrug: number } {
  if (!(t >= 0) || t >= REACH_BACK_S) return { reach: 0, look: 0, shrug: 0 };
  const reach = smooth(t / 0.35) * (1 - smooth((t - 1.25) / 0.4));
  const look = smooth((t - 0.3) / 0.35) * (1 - smooth((t - 1.3) / 0.38));
  const shrug = smooth((t - 0.75) / 0.2) * (1 - smooth((t - 1.2) / 0.3));
  return { reach, look, shrug };
}
