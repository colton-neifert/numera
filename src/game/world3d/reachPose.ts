/**
 * Run 57: hands that reach for what they open. Pure curves (tested in scripts/reachPose.test.mjs); actors.tsx
 * turns them into joint angles. Arm x: 0 hangs, POSITIVE swings forward/up (+1.45 ≈ straight ahead): the hero faces
 * -z, so a positive pitch carries the hand toward -z. Run 87: these were written with the sign reversed, so the hands
 * reached behind the back for chests and doors (and the body leaned back); now mirrored front-to-back.
 */
const smooth = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};

/** Chest: bend and reach down to the lid (0–0.3 s), then lift it with both hands (0.3–0.75 s). */
export const CHEST_REACH_END = 0.75;
export function chestReach(t: number) {
  const down = smooth(t / 0.3);
  const up = smooth((t - 0.3) / 0.45);
  return {
    /** Shoulder pitch: hang → reach low at the lid (+0.95) → lifted with it (+2.1). */
    arm: -0.15 + down * 1.1 + up * 1.15,
    /** Forearm bend: straight while reaching, a little bend as the lid comes up. */
    fore: -0.1 + up * 0.45,
    /** Torso lean forward over the chest (negative pitch tips the top toward -z), straightening as it lifts.
     *  Run 98: a deeper bend (0.26 -> 0.34) so the reach reads clearly as forward and down into the lid. */
    lean: -down * 0.34 * (1 - up * 0.8),
    /** Knee dip (0..0.4): actors lowers the body a little; legs stay planted (rotating them tipped the whole hero). */
    knee: down * 0.4 * (1 - up),
  };
}

/** Door: palms come up from the sides to the door over the first 0.25 s instead of snapping there. */
export function doorReach(t: number) {
  const k = smooth(t / 0.25);
  return { arm: -0.15 + k * 1.62, fore: 0.25 * k, lean: -0.16 * k };
}
