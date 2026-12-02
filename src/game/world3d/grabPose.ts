/**
 * Run 387 FLOWER_POSE (Payton): the crouch-grab used when you pick a sweet flower (also bananas, heartfruit,
 * fallen apples, and a few other deliberate pickups). It used to last 0.5 s and snapped through the bend. It is
 * now about 1.8× as long, eases in, holds the stoop a moment, and eases out. It still does not lock input.
 */
export const GRAB_T = 0.9;

/** 0 at the start and end, 1 in the held stoop. `tLeft` is live.grabT (seconds remaining). */
export function grabBend(tLeft: number): number {
  const u = Math.min(1, Math.max(0, 1 - tLeft / GRAB_T));
  if (u <= 0 || u >= 1) return 0;
  // ease in 30%, hold 40%, ease out 30% (smootherstep so it feels calm, not a sine spike)
  const smooth = (t: number) => t * t * (3 - 2 * t);
  if (u < 0.3) return smooth(u / 0.3);
  if (u < 0.7) return 1;
  return 1 - smooth((u - 0.7) / 0.3);
}

/**
 * Run 388 FLOWER_POSE fix: peak joint pitches (radians) at full stoop. The hero mesh faces -z, so for the torso and
 * root a NEGATIVE pitch bows him FORWARD (toward the flower); arms and thighs hang down, so POSITIVE swings them
 * forward. Run 387 had the torso/root signs flipped and he leaned back in side view.
 */
export const GRAB_POSE = {
  torso: -0.7,
  root: -0.16,
  rArm: 1.25,
  lArm: 0.55,
  lThigh: 0.85,
  rThigh: 0.4,
  lShin: -1.1,
  rShin: -0.6,
} as const;
