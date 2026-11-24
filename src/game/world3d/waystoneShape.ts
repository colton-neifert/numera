// Brief 20 phase 4: Waystone Hollow (realm "waystone"), a small round clearing walled in by tall tan cliffs.
// Flag off: far off the map at WAY_HOME. Flag on (Run 288): a real place just outside the NE ridge cut.
// Local +z points away from the way in (the entrance is at the south, -z).
import { ISLAND_ON } from "./island/islandShape";

export const WAY_HOME = { x: 6800, z: 6800 };
/** Centre of the island hollow: south gap faces the NE cut, about 16 m past the lip. */
export const ISLE_WAY = { x: 132.6, z: 192.9 };
export const WAY = ISLAND_ON ? ISLE_WAY : WAY_HOME;
export const WAY_FLOOR = ISLAND_ON ? 5.35 : 30; // island floor matches the ground just past the NE cut; far-realm stays 30
/** Walkable clearing radius; the cliff foot starts just past it. */
export const WAY_R = 15.5;
export function inWayZone(x: number, z: number) {
  if (ISLAND_ON) return Math.hypot(x - WAY.x, z - WAY.z) < WAY_R + 4;
  return Math.abs(x - WAY.x) < 60 && Math.abs(z - WAY.z) < 60;
}
/** Run 288 (flag): packed dirt from the NE cut to the south gap. */
export const ISLE_WAY_PATH: readonly (readonly [number, number])[] = [
  [125.6, 167.7],
  [132.6, 177.4],
];
export const ISLE_WAY_PATH_HALF = 2.3;
/** Brief 20 phase 5: the round plug over the shaft (where Garrow's walk-in stops you), and whether it has fallen. */
export const PLUG_R = 2.6;
export const SHAFT_DEPTH = 14;
/** Ground height in the Hollow: the floor, or (once the plug has fallen, `open`) far down the open shaft. */
export function wayHeight(x: number, z: number, open: boolean) {
  return open && Math.hypot(x - WAY_MARK.x, z - WAY_MARK.z) < PLUG_R ? WAY_FLOOR - 40 : WAY_FLOOR;
}
/** Local -> world. */
export const wayAt = (lx: number, lz: number) => ({ x: WAY.x + lx, z: WAY.z + lz });
/** The way in from Oakstead: a narrow rock gap in the south wall (local angle PI = -z). */
export const WAY_GAP_HALF = 1.25;
export const WAY_STONE = wayAt(0, 4.2);
export const WAY_WOLVES = [wayAt(-2.9, 3.2), wayAt(2.9, 3.2)];
export const WAY_FIRE = wayAt(6.2, -1.6);
export const WAY_LOG = wayAt(8.0, -2.6);
export const WAY_BEDROLL = wayAt(7.4, 1.4);
/** Garrow stands by his fire, facing the way in. */
export const GARROW_AT = wayAt(5.0, -3.4);
/** Brief 20 phase 5: MARK, where the walk-in stops you (about 2.4 m from Garrow), is the middle of the plug. */
export const WAY_MARK = wayAt(1.2, -3.4);
/** Coming back out of the Cinder Pit: beside the shaft, on the gap side, facing the stone. */
export const WAY_OUT = wayAt(-1.2, -7.6);
/** Where you come in from Oakstead (in the way-in slot, facing +z). */
export const WAY_SPAWN = wayAt(0, -WAY_R - 0.2); // in the slot; the walk-through carries him ~3.4 m in
/** Brief 20 phase 8: the far gap (north wall, local +z) that opens onto Oakstead Field after Garrow's second talk. */
export const WAY_FAR_SPAWN = wayAt(0, WAY_R + 0.2); // in the far slot, facing -z (into the Hollow)
/** Brief 20 phase 8: coming up the shaft on the Fire Jewel's stone: the middle of the shaft. */
export const WAY_RISE_FROM = 7.5; // metres below the floor where the ride-up starts
