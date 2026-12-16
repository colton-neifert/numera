import { live } from "./live";
import { caveMouths, mouthLocal, mouthWorld, MOUTH_HOME, type CaveMouth } from "./oldrootShape";
import { ISLAND_ON } from "./island/islandShape";

/** Optional leave redirect (field hub round-trip). Set by fieldHub; avoids a circular import. */
export type LeaveRedirect = (
  x: number,
  z: number,
  yaw: number,
  name: string,
) => { x: number; z: number; yaw: number; name: string } | null;
let leaveRedirect: LeaveRedirect | null = null;
export function setRealmLeaveRedirect(fn: LeaveRedirect | null) {
  leaveRedirect = fn;
}

/** A cave is not "Oakstead, but lower." It is another world that you walk into. */
export const MOUTH = MOUTH_HOME;
export const CAVE_AT = { x: 2400, z: 2400 };
/** Stable floor under the far interior, so island sea height cannot sink the cave when the island is on. */
export const CAVE_FLOOR = 0;

/** Remember which mouth you walked into so leaving the cave puts you back there. */
let lastMouth: CaveMouth = MOUTH_HOME;

export function onSurface() {
  return !live.realm || live.realm === "surface";
}

export function beginRealm(realm: string, name: string, x: number, z: number, yaw: number, walk = false) {
  if (live.realmWarp || live.roomWarp) return;
  if (realm === "surface" && leaveRedirect) {
    const r = leaveRedirect(x, z, yaw, name);
    if (r) {
      x = r.x;
      z = r.z;
      yaw = r.yaw;
      name = r.name || name;
      walk = true;
    }
  }
  live.realmWarp = { t: 0, phase: "out", x, z, yaw, realm, name, walk };
}

export function watchRealm() {
  if (live.realmWarp || live.roomWarp || live.house) return;
  if (onSurface()) {
    for (const m of caveMouths()) {
      const loc = mouthLocal(m, live.x, live.z);
      // Run 482 FADES: on the island the old Field mouth is a sealed leftover; the cave is entered at the island mouth.
      if (ISLAND_ON && m === MOUTH_HOME) continue;
      const inside = Math.abs(loc.x) < 1.7 && loc.z < -9.2 && loc.z > -13;
      if (inside) {
        lastMouth = m;
        beginRealm("oldroot", "Oldroot Cave", CAVE_AT.x, CAVE_AT.z + 4, 0);
        return;
      }
    }
    return;
  }
  if (live.realm === "oldroot") {
    const leaving = Math.abs(live.x - CAVE_AT.x) < 1.8 && live.z < CAVE_AT.z - 9.4;
    if (leaving) {
      const p = mouthWorld(lastMouth, 0, 3.5);
      beginRealm("surface", "", p.x, p.z, lastMouth.yaw + Math.PI);
    }
  }
}

export function collideMouth(nx: number, nz: number) {
  if (!onSurface()) return null;
  for (const m of caveMouths()) {
    const loc = mouthLocal(m, nx, nz);
    const dx = loc.x;
    // Run 482 FADES: the sealed Field mouth is solid rock on the island.
    if (ISLAND_ON && m === MOUTH_HOME && Math.abs(dx) < 2.0 && loc.z < 0.4 && loc.z > -12.5) return mouthWorld(m, dx, 0.5);
    const dz = loc.z;
    if (dz > 2 || dz < -12.5 || Math.abs(dx) > 6) continue;
    // Run 123: the open slot reaches the front face (0.6); a 0.4 cut left a 0.2 m band that shoved a hero walking
    // straight in to dx +1.7, just outside the realm trigger (|dx| < 1.7), so the walk-in never opened the cave.
    if (Math.abs(dx) < 1.7 && dz < 0.6) continue;
    if (dz < 0.6 && Math.abs(dx) < 5.2) return mouthWorld(m, Math.sign(dx || 1) * 1.7, dz);
    if (Math.abs(dx) < 5 && dz < -11.6) return mouthWorld(m, dx, -11.4);
  }
  return null;
}

export function collideCave(nx: number, nz: number) {
  if (live.realm !== "oldroot") return null;
  const x0 = CAVE_AT.x - 8;
  const x1 = CAVE_AT.x + 8;
  const z0 = CAVE_AT.z - 11;
  const z1 = CAVE_AT.z + 14;
  let x = nx;
  let z = nz;
  if (x < x0) x = x0;
  if (x > x1) x = x1;
  if (z > z1) z = z1;
  if (z < z0 + 1.2 && Math.abs(x - CAVE_AT.x) > 1.8) z = z0 + 1.2;
  if (z < z0 - 0.4) z = z0 - 0.2;
  const pocket = Math.hypot(x - (CAVE_AT.x + 5.2), z - CAVE_AT.z) < 2.4;
  if (!pocket && x > CAVE_AT.x + 3.2 && z > CAVE_AT.z - 2 && z < CAVE_AT.z + 2) x = CAVE_AT.x + 3.2;
  if (x === nx && z === nz) return null;
  return { x, z };
}
