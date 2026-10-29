// Brief 20 phase 4: Waystone Hollow (realm "waystone"), a small round clearing walled in by tall tan cliffs, far off
// the map. Local +z points away from the way in (the Oakstead gap is at the south, -z). Pure shape data, no imports,
// so field.ts can use it for the floor.
export const WAY = { x: 6800, z: 6800 };
export const WAY_FLOOR = 4;
/** Walkable clearing radius; the cliff foot starts just past it. */
export const WAY_R = 15.5;
export function inWayZone(x: number, z: number) {
  return Math.abs(x - WAY.x) < 60 && Math.abs(z - WAY.z) < 60;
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
/** Where you come in from Oakstead (in the way-in slot, facing +z). */
export const WAY_SPAWN = wayAt(0, -WAY_R - 0.2); // in the slot; the walk-through carries him ~3.4 m in
