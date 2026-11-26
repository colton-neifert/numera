/** Run 308 BIG_DADDY (Payton): a menu button that toggles a cross-legged hover, then zips around very fast. */
import { live } from "./live";

/** Hover height above the terrain (m), plus a small bob. */
export const DADDY_HOVER = 1.25;
/** Run speed multiplier vs the on-foot run cap (11.5 m/s). */
export const DADDY_SPEED_MUL = 5;
export const DADDY_RUN = 11.5 * DADDY_SPEED_MUL;

export function daddyHoverY(ground: number, t: number) {
  return ground + DADDY_HOVER + Math.sin(t * 2.2) * 0.07;
}

export function toggleBigDaddy() {
  if (live.bigDaddy) {
    live.bigDaddy = false;
    live.hint = "Back on the ground.";
    return false;
  }
  if (live.house) {
    live.hint = "Go outside first.";
    return false;
  }
  live.mounted = false;
  live.mountT = 0;
  live.dismountT = 0;
  live.swim = false;
  live.climbing = null;
  live.sit = false;
  live.hop = null;
  live.cling = 0;
  live.zipping = false;
  live.crouch = false;
  live.gliding = false;
  live.bigDaddy = true;
  live.hint = "Big Daddy!";
  return true;
}
