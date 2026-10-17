/**
 * Run 60: turn and stop accents for the hero (visual only — movement and input are untouched, so no lag).
 * Plant: a sharp direction change at speed dips the hips, twists the shoulders into the turn and leans a touch.
 * Settle: stopping out of a run kicks a small damped spring — the body rocks back to brake, then settles forward.
 * Pure state stepper (tested in scripts/turnStop.test.mjs); actors.tsx adds the outputs to the locomotion pose.
 */
export type TurnStopState = { plant: number; dir: number; fast: number; s: number; v: number };
export const turnStopInit = (): TurnStopState => ({ plant: 0, dir: 0, fast: 0, s: 0, v: 0 });

/** Yaw rate (rad/s) above which a turn at speed counts as sharp. */
const SHARP = 3;

export function stepTurnStop(st: TurnStopState, dt: number, speed: number, yawRate: number) {
  const spd = Math.abs(speed);
  // Plant: fast attack (it has to land on the turn frame), quicker release than the turn itself.
  const turn = Math.abs(yawRate);
  const want = spd > 2.5 && turn > SHARP ? Math.min(1, (turn - SHARP) / 3) : 0;
  if (want > 0) st.dir = Math.sign(yawRate);
  st.plant += (want - st.plant) * (1 - Math.exp(-dt * (want > st.plant ? 30 : 9)));
  // Settle: remember the recent top speed (decays 14 m/s per s), fire once when it drops to a stop.
  st.fast = Math.max(spd, st.fast - dt * 14);
  if (spd < 1.2 && st.fast > 5) {
    st.v += 2.4 * Math.min(1, (st.fast - 4) / 4);
    st.fast = 0;
  }
  // Under-damped spring (ω ≈ 14 rad/s, ζ ≈ 0.35): one rock back, a small overshoot, gone in ~0.4 s.
  st.v += (-196 * st.s - 9.8 * st.v) * dt;
  st.s += st.v * dt;
  if (Math.abs(st.s) < 1e-4 && Math.abs(st.v) < 1e-3) st.s = st.v = 0;
  const s = Math.max(-0.14, Math.min(0.14, st.s));
  return {
    /** Root pitch offset (+ = back). */
    pitch: s,
    /** Hip dip (m). */
    dip: st.plant * 0.035 + Math.abs(s) * 0.12,
    /** Shoulder twist into the turn (rad, torso y). */
    twist: st.dir * st.plant * 0.2,
    /** Extra lean into the turn (rad, root z), on top of the group's yaw-rate lean. */
    bank: st.dir * st.plant * 0.05,
  };
}
