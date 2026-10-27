// Run 155 STOCKADE: the jail is its own area (realm "jail") far off the map; its floor is flat here.
export const JAIL = { x: 5200, z: 5200 };
export const JAIL_FLOOR = 5;
export function inJailZone(x: number, z: number) {
  return Math.abs(x - JAIL.x) < 60 && Math.abs(z - (JAIL.z + 38)) < 70;
}
