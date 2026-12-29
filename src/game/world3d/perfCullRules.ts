/**
 * NUM-8 IPAD_PERF (Run 541): distance culling rules for far heartland detail, and the steep-cliff rock check.
 * Pure TS (no three.js), so tests can check the thresholds directly.
 *
 * Detail = small props, villagers / NPCs / folk, settlement clutter, onyx, the far door and the tower clearing.
 * Macro silhouettes (terrain, mountains, lakes, sea, sky, trees seen from far away) are never detail.
 */

/** Heartland middle (the island core). */
export const HEART_X = 0;
export const HEART_Z = -8;
/** A hero farther than this from the heartland middle counts as "out on the island" (South Beach is ~1330 m). */
export const OUTSIDE_HEART_R = 560;
/** Out on the island: heartland detail hides past this distance from the hero. */
export const CULL_R_OUTSIDE = 600;
/** Inside the heartland (Oakstead Village): off-town detail hides past this distance from the hero. */
export const CULL_R_HEART = 420;
/** Show again this much closer than the hide distance (no flicker at the edge). */
export const CULL_HYST = 36;

/** Horizontal span (m) a group may have and still count as one local detail cluster. */
export const DETAIL_SPAN = 140;
/** Taller than this (m) is a silhouette (big trees, towers, cliffs) and stays. */
export const DETAIL_TALL = 24;
/** A lone mesh / skinned mesh smaller than this radius (m) and far away is detail too. */
export const DETAIL_MESH_R = 14;

export function heroOutsideHeartland(hx: number, hz: number) {
  const dx = hx - HEART_X, dz = hz - HEART_Z;
  return dx * dx + dz * dz > OUTSIDE_HEART_R * OUTSIDE_HEART_R;
}

/** Hide distance (m) for detail groups, from where the hero stands. */
export function detailCullRadius(hx: number, hz: number) {
  return heroOutsideHeartland(hx, hz) ? CULL_R_OUTSIDE : CULL_R_HEART;
}

/** Should a detail group centred at (cx, cz) be hidden for a hero at (hx, hz)? wasHidden adds hysteresis. */
export function detailHidden(hx: number, hz: number, cx: number, cz: number, wasHidden: boolean) {
  const R = detailCullRadius(hx, hz) - (wasHidden ? CULL_HYST : 0);
  const dx = cx - hx, dz = cz - hz;
  return dx * dx + dz * dz > R * R;
}

const KEEP_NAME = /tree|pine|oak|birch|palm|terrain|mountain|ridge|lake|water|sea|sky|cloud|isle:|nhRoot|farTower|waystone|raft|balloon|heroFootprints/i;
const DETAIL_NAME = /^(npc-|folk|camp-|onyx$|farDoor$|towerClearing$|forage|moss-patches|fieldFlowers|fieldCaches|soldier-camps|henFeathers|glowMushrooms|ground-scatter|sheep|staticMerge)/i;

/** Names that mark macro silhouettes or the hero: never culled. */
export function isKeptName(name: string) {
  return KEEP_NAME.test(name);
}

/** Names that mark detail even when the group is a bit tall. */
export function isDetailName(name: string) {
  return DETAIL_NAME.test(name);
}

/** Is a group a local detail cluster by its size? span = max horizontal extent, height = vertical extent (m). */
export function isDetailCluster(span: number, height: number) {
  return span <= DETAIL_SPAN && height <= DETAIL_TALL;
}

// ---- steep-cliff rocks -------------------------------------------------------------------------------

/** Footprint sample radius as a fraction of the rock size. */
export const CLIFF_FOOT_K = 0.7;
/** Footprint height range (max - min) above this many rock sizes = near-vertical cliff. */
export const CLIFF_STEEP_K = 0.8;
/** How far downhill (in rock sizes) the ground under the rock's downhill edge is checked. */
export const CLIFF_EDGE_K = 1.25;
/** Underside clearance above the downhill ground (m) that reads as floating off the face. */
export const CLIFF_GAP = 1.0;

export type CliffRock = { x: number; y: number; z: number; s: number; sy: number; kind: number };

/**
 * True when a cliff rock (kind 0) hangs off a near-vertical face: the ground across its footprint rises steeply,
 * and its underside sits more than CLIFF_GAP above the ground just downhill of it (so it sticks out into the air).
 * ground is the terrain height (islandMacro).
 */
export function cliffRockFloats(r: CliffRock, ground: (x: number, z: number) => number) {
  if (r.kind !== 0) return false;
  const e = r.s * CLIFF_FOOT_K;
  const h1 = ground(r.x + e, r.z), h2 = ground(r.x - e, r.z), h3 = ground(r.x, r.z + e), h4 = ground(r.x, r.z - e);
  const range = Math.max(h1, h2, h3, h4) - Math.min(h1, h2, h3, h4);
  if (range <= r.s * CLIFF_STEEP_K) return false;
  const g = 3;
  const gx = ground(r.x + g, r.z) - ground(r.x - g, r.z);
  const gz = ground(r.x, r.z + g) - ground(r.x, r.z - g);
  const gl = Math.hypot(gx, gz);
  if (gl < 1e-6) return false;
  const R = r.s * CLIFF_EDGE_K;
  const edge = ground(r.x - (gx / gl) * R, r.z - (gz / gl) * R);
  const bottom = r.y - 0.42 * r.s * r.sy;
  return bottom - edge > CLIFF_GAP;
}

/** Drop cliff rocks that would float off a steep face. Mutates and returns out. */
export function dropFloatingCliffRocks<T extends CliffRock>(out: T[], ground: (x: number, z: number) => number) {
  let w = 0;
  for (let i = 0; i < out.length; i++) {
    const r = out[i]!;
    if (cliffRockFloats(r, ground)) continue;
    out[w++] = r;
  }
  out.length = w;
  return out;
}
