/** Run 445 SHOP_DOOR_CINE: starting a door use (kept apart from the pure timeline in shopDoorCine.ts so that stays testable). */
import { live } from "./live";

/** Start a door use. The stall gets the cutscene; every other door keeps the plain push-and-fade. */
export function beginDoorUse(id: string) {
  live.doorUse = { id, t: 0, dir: "in", opened: false };
  live.doorReach = true;
  if (id === "shop") live.shopDoor = { id, c: 0, sx: live.x, sz: live.z, skip: false };
}
