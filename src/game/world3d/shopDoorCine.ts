/**
 * Run 445 SHOP_DOOR_CINE (Payton): going into the Oakstead stall is a short two-shot cutscene instead of a plain
 * fade. Shot 1 (outside): the hero's hand goes to the door handle, the door opens and he walks in. Shot 2 (inside):
 * a camera in front of him as he steps in, then he turns and closes the door behind him by hand. About 3.8 s, the
 * HUD is hidden (body.cine), and A or a tap skips it. The pure timeline lives here (scripts/shop-door-cine.test.mjs);
 * WorldCanvas drives it, actors.tsx poses the arms, house.tsx swings the inner door.
 */

/** Seconds: the outside shot ends and the inside shot begins; the whole thing ends. */
export const SHOP_OUT_END = 1.8;
export const SHOP_END = 3.8;
/** Outside: reach 0-0.45, door opens from 0.55, walk in 0.7-1.8. */
export const SHOP_WALK0 = 0.9;
/** Outside: his LEFT hand goes to the knob 0.05-0.5 s, grips, pulls the door 0.55-0.9 s (the leaf follows the hand to ~0.4 rad),
 *  lets go at 0.9 s; the leaf then swings on open by itself while he walks in. */
export const SHOP_REACH = [0.05, 0.5] as const;
export const SHOP_PULL = [0.55, 0.9] as const;
export const SHOP_LET_GO = [0.9, 1.15] as const;
export const SHOP_OUTER_PULLED = 0.4;
export const SHOP_OUTER_OPEN = 1.55;
/** Inside: step in 1.8-2.5, turn 2.5-2.95, push the door shut 2.95-3.5 (thud at 3.5), hold to the end. */
export const SHOP_IN_STEP = [SHOP_OUT_END, 2.5] as const;
export const SHOP_TURN = [2.5, 2.95] as const;
export const SHOP_CLOSE = [2.95, 3.5] as const;
/** The inner door's open angle (rad) when he steps in. */
export const SHOP_LEAF_OPEN = 1.45;

const sm = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
const span = (c: number, a: number, b: number) => sm((c - a) / (b - a));

/** Outer (street) door leaf angle (rad) at clock c: shut until the hand has the knob, pulled to 0.4 by the hand, then swings on open. */
export function shopOuterAngle(c: number) {
  const pulled = SHOP_OUTER_PULLED * span(c, SHOP_PULL[0], SHOP_PULL[1]);
  const swing = (SHOP_OUTER_OPEN - SHOP_OUTER_PULLED) * span(c, SHOP_LET_GO[0], SHOP_LET_GO[1] + 0.3);
  return pulled + swing;
}

/** His left hand on the knob: reach (0..1), grip (1 while holding), pull-back (0..1), and release (0..1 as the hand lets go). */
export function shopLeftHand(c: number) {
  const reach = span(c, SHOP_REACH[0], SHOP_REACH[1]);
  const pull = span(c, SHOP_PULL[0], SHOP_PULL[1]);
  const off = span(c, SHOP_LET_GO[0], SHOP_LET_GO[1]);
  return { reach: reach * (1 - off), pull: pull * (1 - off), holding: c >= SHOP_REACH[1] && c < SHOP_LET_GO[0] };
}

/** Which shot a clock value is in. */
export function shopShot(c: number): "out" | "in" {
  return c < SHOP_OUT_END ? "out" : "in";
}

/** Inner door leaf angle (rad): open when he steps in, swung shut by his hand. */
export function shopLeafAngle(c: number) {
  if (c < SHOP_OUT_END) return SHOP_LEAF_OPEN;
  return SHOP_LEAF_OPEN * (1 - span(c, SHOP_CLOSE[0] + 0.05, SHOP_CLOSE[1]));
}

/** 0 -> 1 while he walks through the outside door. */
export function shopWalkU(c: number) {
  return span(c, SHOP_WALK0, SHOP_OUT_END);
}

/** Inside hero spot (hut-relative z, x = 0): from the doorway to the stand-and-close mark. */
export function shopInsideZ(c: number) {
  return 8.15 + (7.05 - 8.15) * span(c, SHOP_IN_STEP[0], SHOP_IN_STEP[1]);
}

/** Inside hero x (hut-relative): he drifts a little left of the doorway so the swinging leaf never reaches him. */
export function shopInsideX(c: number) {
  return -0.15 * span(c, SHOP_IN_STEP[0], SHOP_IN_STEP[1]);
}

/** Inside hero yaw: walks in facing -z (yaw 0), turns (-2.14 rad) to face the door's free edge, which hangs forward-right. */
export const SHOP_TURN_YAW = -2.14;
export function shopInsideYaw(c: number) {
  return SHOP_TURN_YAW * span(c, SHOP_TURN[0], SHOP_TURN[1]);
}

/** 0..1 push of the hand on the inner door (arm reaches out, pushes, comes back). */
export function shopPush(c: number) {
  const reach = span(c, SHOP_TURN[1] - 0.15, SHOP_CLOSE[0] + 0.2);
  const back = span(c, SHOP_CLOSE[1], SHOP_END - 0.05);
  return reach * (1 - back);
}
