// Run 290: when the island is on by default, old saves that were taken in a far-off realm
// (Waystone, Sled Hill, Mossy Hollow) would land in the sea. Map those spots to the real
// island places. Market, the Stockade, and the Oldroot interior stay at their far coords
// and keep their realm so the floor short-circuits still hold.
import { ISLAND_ON } from "./island/islandShape";
import { WAY_HOME, ISLE_WAY, WAY_R } from "./waystoneShape";
import { SLED_HOME, ISLE_SLED } from "./sledShape";
import { DEEP_HOME_GLADES, ISLE_GLADES } from "./deepShape";
import { CAVE_AT } from "./realms";
import { MARKET } from "./marketShape";
import { JAIL } from "./jailShape";

export type IslePlaceFix = { x: number; z: number; realm: string; realmName: string };

/** Always-on lookup: if (x,z) is an old far-realm pocket, the island-safe landing. */
export function farRealmLanding(x: number, z: number): IslePlaceFix | null {
  if (Math.hypot(x - WAY_HOME.x, z - WAY_HOME.z) < 80) {
    // Always the island hollow, not WAY/WAY_SPAWN (those follow the flag, and tests run with it off).
    return { x: ISLE_WAY.x, z: ISLE_WAY.z - WAY_R + 3.4, realm: "surface", realmName: "" };
  }
  if (Math.abs(x - SLED_HOME.x) < 110 && Math.abs(z - SLED_HOME.z) < 200) {
    return { x: ISLE_SLED.x, z: ISLE_SLED.z - 90 + 8, realm: "surface", realmName: "" };
  }
  for (const g of DEEP_HOME_GLADES) {
    const isle = ISLE_GLADES.find((i) => i.id === g.id);
    if (isle && Math.hypot(x - g.x, z - g.z) < g.r + 12) {
      return { x: isle.x, z: isle.z, realm: "surface", realmName: "" };
    }
  }
  if (Math.abs(x - CAVE_AT.x) < 16 && Math.abs(z - CAVE_AT.z) < 20) {
    return { x, z, realm: "oldroot", realmName: "Oldroot Cave" };
  }
  if (Math.abs(x - MARKET.x) < 70 && Math.abs(z - MARKET.z) < 70) {
    return { x, z, realm: "market", realmName: "The Market" };
  }
  if (Math.abs(x - JAIL.x) < 60 && Math.abs(z - (JAIL.z + 38)) < 70) {
    return { x, z, realm: "jail", realmName: "The Stockade" };
  }
  return null;
}

/** Apply the landing only when the island is on (or `on` is passed, for tests). */
export function remapIsleSave(x: number, z: number, on = ISLAND_ON): IslePlaceFix | null {
  if (!on) return null;
  return farRealmLanding(x, z);
}
