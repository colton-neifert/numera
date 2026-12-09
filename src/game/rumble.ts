/** Run 430 RUMBLE: the central gamepad rumble helper. rumble("swordHit" | "hurt" | "block" | "land" | "bomb" |
 *  "bigImpact" | "rockFall" | "tick"). Safe to call anywhere: no-op without a gamepad vibrationActuator. */
export { rumbleKind as rumble } from "./audio";
export type { RumbleKind } from "./audio";
