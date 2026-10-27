// Run 155 SLED_HILL: the snowy sledding run is its own area (a loading zone from Oakstead Field), far off the map.
// Its ground lives here so fieldHeight (terrain, grid, physics) and the sled all read one shape.
export const SLED = { x: 4400, z: 4400 };
/** Along the run (+z downhill): top pad, slope, run-out with the pins, exit tunnel. */
export const SLED_TOP = SLED.z - 90;
export const SLED_SLOPE0 = SLED_TOP + 10;
export const SLED_SLOPE1 = SLED_TOP + 120;
export const SLED_END = SLED_TOP + 168;
export const SLED_PINS = { x: SLED.x, z: SLED_TOP + 132 };
export const SLED_HALF = 15;
const TOP_H = 44;
const LOW_H = 4;

export function inSledZone(x: number, z: number) {
  return Math.abs(x - SLED.x) < 70 && z > SLED_TOP - 40 && z < SLED_END + 40;
}

export function sledFloor(z: number) {
  if (z <= SLED_SLOPE0) return TOP_H;
  if (z >= SLED_SLOPE1) return LOW_H;
  const u = (z - SLED_SLOPE0) / (SLED_SLOPE1 - SLED_SLOPE0);
  // Steep in the middle, easing in at the top and out at the bottom, with a few rolling bumps.
  const s = u * u * (3 - 2 * u);
  return TOP_H + (LOW_H - TOP_H) * s + Math.sin(u * Math.PI * 5) * 0.6 * Math.sin(u * Math.PI);
}

export function sledHeight(x: number, z: number) {
  const dx = Math.abs(x - SLED.x);
  const bank = dx > SLED_HALF - 4 ? Math.pow(dx - (SLED_HALF - 4), 1.6) * 0.55 : 0;
  return sledFloor(Math.min(Math.max(z, SLED_TOP - 30), SLED_END + 30)) + bank + Math.sin(x * 0.21 + z * 0.13) * 0.12;
}
