/** Run 323 BIKE_HILLS: Big Daddy slope rules and wheel-on-ground pose.
 *  Wheel stations stay in sync with bikeGeo.ts (FRONT_Z / REAR_Z) so tests can import this
 *  file without pulling Three.js. */
export const BIKE_FRONT_Z = -0.82;
export const BIKE_REAR_Z = 0.72;
export const BIKE_WHEELBASE = BIKE_REAR_Z - BIKE_FRONT_Z;

/** Max climb grade (rise/run). ~55°, steeper than the horse's flat 0.8 m halt and the
 *  on-foot meadow wall (~50° / 1.2), but still under the island cliff cutoff (~58° / 1.6). */
export const BIKE_MAX_GRADE = 1.45;

/** Same look-ahead stations the horse uses, so the bike still eases off before a cliff. */
export const BIKE_LOOK_AHEAD = [1.15, 2.3, 3.45, 4.6, 6, 7.5, 9.5, 12];

/** Horse rule kept here so tests can contrast it: a fixed 0.8 m rise over any look-ahead
 *  span (up to 2.5 m) refuses even a gentle ~18° hill. */
export function horseHillBlocked(rise: number) {
  return rise > 0.8;
}

/** True when this span is a wall or cliff, not a hill the sportbike should climb. */
export function bikeHillBlocked(rise: number, run: number) {
  if (rise <= 0.4) return false;
  const span = Math.max(run, 1e-4);
  return rise / span > BIKE_MAX_GRADE;
}

export function lookAheadHill(
  blocked: (rise: number, run: number) => boolean,
  heightAt: (x: number, z: number) => number,
  x: number,
  z: number,
  fx: number,
  fz: number,
  distances: readonly number[] = BIKE_LOOK_AHEAD,
): { dist: number; rise: number; run: number } | null {
  let prevX = x;
  let prevZ = z;
  for (const d of distances) {
    const px = x + fx * d;
    const pz = z + fz * d;
    const rise = heightAt(px, pz) - heightAt(prevX, prevZ);
    const run = Math.hypot(px - prevX, pz - prevZ);
    if (blocked(rise, run)) return { dist: d, rise, run };
    prevX = px;
    prevZ = pz;
  }
  return null;
}

export function bikeWheelPoints(x: number, z: number, yaw: number) {
  const sx = Math.sin(yaw);
  const cz = Math.cos(yaw);
  return {
    front: { x: x + sx * BIKE_FRONT_Z, z: z + cz * BIKE_FRONT_Z },
    rear: { x: x + sx * BIKE_REAR_Z, z: z + cz * BIKE_REAR_Z },
  };
}

/** Pitch (nose-up positive, same sign as a wheelie) and origin height so both tyres sit
 *  on the ground chord. A cliff-sized break between the wheels is not hugged. */
export function bikeGroundPose(heightAt: (x: number, z: number) => number, x: number, z: number, yaw: number) {
  const p = bikeWheelPoints(x, z, yaw);
  const hf = heightAt(p.front.x, p.front.z);
  const hb = heightAt(p.rear.x, p.rear.z);
  const mid = heightAt(x, z);
  const fallback = Number.isFinite(mid) ? mid : 0;
  if (![hf, hb, mid].every(Number.isFinite)) return { pitch: 0, y: fallback, frontY: fallback, rearY: fallback };
  if (Math.abs(hf - hb) > 2.4) return { pitch: 0, y: mid, frontY: hf, rearY: hb };
  const pitch = Math.max(-0.9, Math.min(0.9, Math.atan2(hf - hb, BIKE_WHEELBASE)));
  const y = hb + (hf - hb) * (BIKE_REAR_Z / BIKE_WHEELBASE);
  return { pitch, y, frontY: hf, rearY: hb };
}

/** Terrain follow plus wheelie (both nose-up positive). */
export function combineBikePitch(terrain: number, wheelie: number) {
  return Math.max(-0.95, Math.min(1.15, terrain + wheelie));
}

/** Run 364 BIKE_DUST: dust puffs per second off Big Daddy's back tyre. A wheelie kicks up a thick spray, a speed
 *  burst (over the cruise cap) a lighter trail; slow, airborne or parked kicks up nothing. */
export const BIKE_DUST_MAX = 16;
export function bikeDustRate(wheelieLeft: number, speed: number, grounded: boolean, cruise = 30) {
  if (!grounded || speed < 4) return 0;
  if (wheelieLeft > 0) return 22;
  if (speed > cruise + 1) return 9;
  return 0;
}
/** Puff size over its life (0..1): swells fast, then thins out to nothing. */
export function bikeDustScale(u: number) {
  if (u <= 0 || u >= 1) return 0;
  return u < 0.25 ? 0.3 + (u / 0.25) * 0.6 : 0.9 * (1 - (u - 0.25) / 0.75) + 0.12 * (1 - u);
}
