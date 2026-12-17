/**
 * NUM-87 SUN_PATH (Kal t1457u: "shadows on people and houses ... always pointing close to the same way, and the right
 * way compared to where the sun is. You should also be able to look at the sun and know around what time it is").
 * Pure rules, no runtime imports, so node tests read them directly.
 *
 * World compass (Minimap / Hud): north = -Z, east = +X, south = +Z, west = -X.
 * The sun rises in the east at SUNRISE, climbs through the southern sky to its highest at noon (NOON_ELEV), and sets
 * in the west at SUNSET, like a real sun north of the equator. DayNight puts the shadow-casting key light exactly
 * along sunDirAt(hour) and the sky shader draws the sun disc from the same vector (atmo.sunDir), so the disc you see
 * and the shadows on the ground always agree: every shadow points straight away from the sun.
 */
export const SUNRISE = 6;
export const SUNSET = 19;
/** Highest sun at noon (radians above the horizon), ~64 deg. */
export const NOON_ELEV = 1.12;
/** The key light never drops below this (~6 deg) while the sun is up, so shadows stay long but finite. */
export const MIN_LIGHT_ELEV = 0.1;

export type Dir3 = { x: number; y: number; z: number };

/** 0 at sunrise .. 1 at sunset (clamped). */
export function sunProgress(hour: number) {
  const u = (hour - SUNRISE) / (SUNSET - SUNRISE);
  return u < 0 ? 0 : u > 1 ? 1 : u;
}

/**
 * Unit vector from the ground toward the sun at this hour (0..24). Azimuth swings east -> south -> west; elevation is a
 * smooth arc, highest at solar noon (12:30, the middle of the day), never below MIN_LIGHT_ELEV.
 */
export function sunDirAt(hour: number): Dir3 {
  const u = sunProgress(hour);
  const th = u * Math.PI; // 0 = east, PI/2 = south, PI = west
  const elev = Math.max(MIN_LIGHT_ELEV, Math.sin(th) * NOON_ELEV);
  const ce = Math.cos(elev);
  // Azimuth across the southern half of the sky: east (+X) -> south (+Z) -> west (-X).
  return { x: Math.cos(th) * ce, y: Math.sin(elev), z: Math.sin(th) * ce };
}

/** Elevation (radians) of a sun direction above the horizon. */
export function sunElev(d: Dir3) {
  return Math.asin(Math.max(-1, Math.min(1, d.y)));
}

/** Compass heading of a sun direction: "east" / "south-east" / "south" / ... (for tests and the QA hook). */
export function sunCompass(d: Dir3) {
  const deg = ((Math.atan2(d.x, -d.z) * 180) / Math.PI + 360) % 360; // 0 = north (-Z), 90 = east (+X)
  const names = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  return names[Math.round(deg / 45) % 8]!;
}

/** Ground direction (unit xz) a shadow falls in: straight away from the sun. */
export function shadowDirAt(hour: number) {
  const s = sunDirAt(hour);
  const l = Math.hypot(s.x, s.z) || 1;
  return { x: -s.x / l, z: -s.z / l };
}

/** Shadow length per metre of height on flat ground at this hour. */
export function shadowLenAt(hour: number) {
  return 1 / Math.tan(sunElev(sunDirAt(hour)));
}
