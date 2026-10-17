/** Run 50: sword swing timing, shared by every slash (not the overhead jump strike).
 *  t is the swing's 0..1 progress (live.swingU).
 *  - wind: anticipation, the arm draws back over the first 24% and lets go by 40%.
 *  - ease: the cut itself (24%..56%, smoothstep), then a small overshoot past the end of the arc
 *    (follow-through, peak +8% around 68%), then recovery: from 70% the arm comes partway back toward
 *    guard, so the swing doesn't hold the full extension and then snap to idle. */
export function swingCurve(t: number) {
  const wind = t < 0.24 ? t / 0.24 : Math.max(0, 1 - (t - 0.24) / 0.16);
  const hit = t < 0.24 ? 0 : Math.min(1, (t - 0.24) / 0.32);
  const cut = hit * hit * (3 - 2 * hit);
  const over = t > 0.56 && t < 0.8 ? Math.sin(((t - 0.56) / 0.24) * Math.PI) * 0.08 : 0;
  const r = t > 0.7 ? Math.min(1, (t - 0.7) / 0.3) : 0;
  const rec = r * r * (3 - 2 * r);
  return { wind, ease: (cut + over) * (1 - rec * 0.45) };
}
