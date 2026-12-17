import { live } from "./live";
import { sfx } from "../audio";
import { isSwingHeld, consumeSheathe } from "../input";

/**
 * Run 149 ITEM_STOW (Payton, OoT item handling): items are put away when not in use. The sword rides in its back
 * sheath and the shield on the back; bow, sling, boomerang, axes and bombs are out of the hands.
 * - First press of an item draws it; the next press uses it (the draw press is eaten, and a held bow pull waits
 *   for the button to be let go first: `live.itemLatch`).
 * - The sword is the exception: B draws and cuts in one press, like OoT.
 * - Put away after ~6 s with no use (not while locked on or in a fight), on H / Sheath, or when another item is
 *   picked (the new one starts put away; the C buttons draw it straight out).
 * Not saved: a load starts with everything put away.
 */
export const STOW_IDLE = 6;
const NEVER = new Set(["shield", "pole", "none"]);
let lastHold = "";

export function drawItem(quiet = false) {
  if (!live.itemsAway) return;
  live.itemsAway = false;
  live.itemIdle = 0;
  if (!quiet) {
    if (live.holding === "sword") sfx.swordDraw();
    else sfx.equip();
  }
}

export function putAway(quiet = false) {
  if (live.itemsAway) return;
  live.itemsAway = true;
  live.itemLatch = false;
  live.slingPull = 0;
  live.bowNock = false;
  live.bombWind = 0;
  live.charging = false;
  live.chargeHold = 0;
  if (!quiet && live.holding === "sword" && live.hasSword) sfx.swordSheath();
}

/** Runs each frame before the item code; returns the presses the item code may still act on. */
export function gateItems(dt: number, wantSwing: boolean, wantBomb: boolean, wantThrow: boolean) {
  const hold = live.holding ?? "none";
  if (hold !== lastHold) {
    // Another item picked: whatever was out goes away (C buttons call drawItem right after).
    if (lastHold !== "") putAway(true);
    lastHold = hold;
  }
  if (consumeSheathe()) putAway();
  if (live.itemLatch && !isSwingHeld()) live.itemLatch = false;
  if (NEVER.has(hold) || live.mounted) return { wantSwing, wantBomb, wantThrow };
  const press = wantSwing || wantBomb || (wantThrow && hold === "boom");
  if (live.itemsAway) {
    if (press) {
      drawItem();
      // Run 341 BOW_AIM_PLAY: the bow and slingshot come out AND start the tap-to-pull in the same press (tap pulls it out, tap again fires).
      // Run 543 TOUCH_BOMB_DRAW: the Bombs C button (LB) is not the held item, so a stowed sword must not eat its press;
      // the bomb is taken out on the first tap even while the sword is put away.
      if (hold === "sword" || hold === "bow" || hold === "sling") return { wantSwing, wantBomb, wantThrow };
      live.itemLatch = isSwingHeld();
      return { wantSwing: false, wantBomb, wantThrow: hold === "boom" ? false : wantThrow }; // Run 543: keep the Bombs press
    }
    return { wantSwing: false, wantBomb: false, wantThrow: hold === "boom" ? false : wantThrow };
  }
  const busy =
    press || isSwingHeld() || live.swinging || live.spinning || live.charging || live.slingPull > 0 || live.bombWind > 0 ||
    live.booms.length > 0 || Boolean(live.lock) || live.engaged || (hold === "hook" && !live.itemsAway);
  live.itemIdle = busy ? 0 : live.itemIdle + dt;
  if (live.itemIdle > STOW_IDLE) putAway();
  return { wantSwing, wantBomb, wantThrow };
}

/** Run 151 C_BUTTONS: the C button already switched and drew this item; don't stow it again on the change. */
export function noteHold(h: string) {
  lastHold = h;
}
