/**
 * Run 553 NUM-90: Ironclad endless-fall rescue floor for both Player 1 and Player 2.
 * Pure (no three.js / React) so node tests can exercise it directly.
 */
export const FALL_RESCUE_DROP = 6;
export const FALL_RESCUE_FLOOR = -30;

export type SafeSpot = { x: number; y: number; z: number; set: boolean };

export function makeSafeSpot(x = 0, y = 0, z = 0): SafeSpot {
  return { x, y, z, set: false };
}

/** Update lastSafeGround whenever the player stands on solid ground above water/void. */
export function recordSafeGround(
  safe: SafeSpot,
  x: number,
  y: number,
  z: number,
  groundY: number,
  solidOk: boolean,
): boolean {
  if (!solidOk) return false;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(groundY)) return false;
  if (groundY < FALL_RESCUE_FLOOR + 2 || y < groundY - 0.5) return false;
  safe.x = x;
  safe.y = Math.max(y, groundY);
  safe.z = z;
  safe.set = true;
  return true;
}

/** Returns a rescue destination if the player has fallen below terrainH - 6, below world floor, or gone non-finite. */
export function checkFallRescue(
  pos: { x: number; y: number; z: number },
  groundY: number,
  safe: SafeSpot,
  groundAt?: (x: number, z: number) => number,
): { x: number; y: number; z: number } | null {
  const nonFinite = !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z);
  const belowTerrain = Number.isFinite(groundY) && pos.y < groundY - FALL_RESCUE_DROP;
  const belowFloor = pos.y < FALL_RESCUE_FLOOR;
  if (!nonFinite && !belowTerrain && !belowFloor) return null;
  const rx = safe.set && Number.isFinite(safe.x) ? safe.x : 0;
  const rz = safe.set && Number.isFinite(safe.z) ? safe.z : 0;
  const gSafe = groundAt ? groundAt(rx, rz) : safe.y;
  const ry = Math.max(Number.isFinite(safe.y) ? safe.y : 0, Number.isFinite(gSafe) ? gSafe : 0);
  return { x: rx, y: ry, z: rz };
}
