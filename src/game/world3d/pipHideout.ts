/**
 * Run 221: Pip's hideout in the ancient tree (pure helpers, no live/three).
 * Knock-knock, pause, knock. New quest keys only; old saves stay safe.
 */
// Kept here (not imported from darkWoodsData) so unit tests can load this file without the woods module graph.
export const TREE_AT = { x: -90, z: -145 };

export const HIDE_QUEST = "pipHideoutOpen";
export const HIDE_PAY = "pip-hideout";
export const HIDE_JOURNAL = "pip-journal";
export const HIDE_LOOK = "pip-lookout";
export const HIDE_LOOK_PAY = "pip-lookout";

export const TREE_YAW = -0.5;
export const TRUNK_R = 2.72;
export const TRUNK_H = 11.4;
export const DOOR_Y = 1.38;
export const DOOR_Z = 3.22;
export const DOOR_R = 0.72;
export const LOOKOUT_H = 9.7;
export const LOOKOUT_OUT = 6.15;
export const FOOTPRINT_R = 5.0;
export const FLOOR_R = 3.02;
export const FLOOR_Y = 0.12;
export const FAR_TOWER_AT = { x: -40, z: -24 };

export const HIDE_TIMING = {
  skipAfter: 0.4,
  door: 0.55,
  doorDone: 1.55,
  bubble: 1.4,
  end: 3.35,
};

export const DOOR_HINT = "A round door in the old tree. The carving says ••  •  (knock twice, wait, knock once).";
export const OPEN_HINT = "Step inside Pip's hideout.";
export const KNOCK_NOTE = "If you ever forget the door: knock twice, wait a breath, then knock once. — Pip";
export const HATCH_HINT = "The tunnel isn't open yet. It looks like it goes down toward a crystal cave.";
export const HIDE_LINE = "Pip's hideout!";

export const JOURNAL_FROM = "Pip's Journal";
export const JOURNAL_LINES = [
  "Day 1 — Played by the pond. I found a shiny pebble and watched a fox hide in the bushes.",
  "Day 2 — Wandered the dark woods. The old tree still feels like home. I left snacks by my bed.",
  "Day 3 — The forgotten library has books that float and glow! I hid a map I found inside one.",
  "Day 4 — I saw a strange light at the top of the Far Tower. I'm going to see it. Back soon. — Pip",
];

/** Unit vector from the tree toward the Far Tower, plus the yaw that faces it. */
export function treeToTower() {
  const dx = FAR_TOWER_AT.x - TREE_AT.x;
  const dz = FAR_TOWER_AT.z - TREE_AT.z;
  const L = Math.hypot(dx, dz);
  return { dx, dz, L, ux: dx / L, uz: dz / L, yaw: Math.atan2(dx, dz) };
}

/** Local tree (x, z) to world xz. Tree group yaw is TREE_YAW. */
export function treeLocal(x: number, z: number) {
  const c = Math.cos(TREE_YAW);
  const s = Math.sin(TREE_YAW);
  return { x: TREE_AT.x + x * c + z * s, z: TREE_AT.z - x * s + z * c };
}

export function worldToTree(wx: number, wz: number) {
  const dx = wx - TREE_AT.x;
  const dz = wz - TREE_AT.z;
  const c = Math.cos(TREE_YAW);
  const s = Math.sin(TREE_YAW);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function lookDirLocal() {
  const { ux, uz } = treeToTower();
  const p = worldToTree(TREE_AT.x + ux, TREE_AT.z + uz);
  const L = Math.hypot(p.x, p.z) || 1;
  return { x: p.x / L, z: p.z / L };
}

export function lookoutWorld() {
  const { ux, uz } = treeToTower();
  return { x: TREE_AT.x + ux * LOOKOUT_OUT, z: TREE_AT.z + uz * LOOKOUT_OUT };
}

export function ladderWorld() {
  const { ux, uz } = treeToTower();
  // Just inside the trunk wall, facing out toward the lookout.
  const d = TRUNK_R - 0.72;
  return { x: TREE_AT.x + ux * d, z: TREE_AT.z + uz * d };
}

/** Ladder yaw so hop-off steps onto the lookout (face along the tree-to-tower vector). */
export function ladderYaw() {
  const { ux, uz } = treeToTower();
  return Math.atan2(-ux, -uz);
}

export function doorWorld() {
  return treeLocal(0, DOOR_Z);
}

/** Stand in front of the door, looking at it. */
export function hidePark() {
  // Stand to the side of the door so the cine can see the opening, not the hero's head.
  const d = treeLocal(1.85, DOOR_Z + 2.9);
  const door = doorWorld();
  return { x: d.x, z: d.z, yaw: Math.atan2(-(door.x - d.x), -(door.z - d.z)) };
}

/** True under the hideout trunk and a little past the roots — no meadow grass or flowers. */
export function hideoutFootprint(x: number, z: number, r = FOOTPRINT_R) {
  return Math.hypot(x - TREE_AT.x, z - TREE_AT.z) < r;
}

export function hideCam(ground: number, t: number) {
  const u = Math.max(0, Math.min(1, t / 2.4));
  const ease = u * u * (3 - 2 * u);
  // Stand on-axis in front of the door, then ease closer so the lit room is in frame.
  const cam = treeLocal(0.08, DOOR_Z + 4.7 - 1.15 * ease);
  const look = treeLocal(0.15, DOOR_Z - 0.35 - 2.15 * ease);
  return {
    x: cam.x,
    y: ground + 1.46 + 0.06 * ease,
    z: cam.z,
    lx: look.x,
    ly: ground + 1.08,
    lz: look.z,
  };
}

export function canSkipHide(t: number) {
  return t > HIDE_TIMING.skipAfter;
}

export function doorSwing(t: number) {
  if (t <= HIDE_TIMING.door) return 0;
  const u = Math.max(0, Math.min(1, (t - HIDE_TIMING.door) / (HIDE_TIMING.doorDone - HIDE_TIMING.door)));
  const ease = u * u * (3 - 2 * u);
  return ease * 2.05;
}

/** Forgiving knock-knock, pause, knock. Times are seconds (same clock). */
export function knockPairOk(dt: number) {
  return dt >= 0.12 && dt <= 0.75;
}
export function knockPauseOk(dt: number) {
  return dt >= 0.4 && dt <= 1.85;
}

export function pushKnock(times: number[], now: number): { times: number[]; opened: boolean } {
  const kept = times.filter((t) => now - t < 2.8);
  kept.push(now);
  if (kept.length >= 3) {
    const a = kept[kept.length - 3]!;
    const b = kept[kept.length - 2]!;
    const c = kept[kept.length - 1]!;
    if (knockPairOk(b - a) && knockPauseOk(c - b)) return { times: [], opened: true };
  }
  return { times: kept, opened: false };
}

/** Ring of trunk solids with a doorway gap on the door sector (local +Z). */
export function openTrunkSolids(innerR = 3.05, count = 9, gap = 0.55) {
  const list: { x: number; z: number; r: number }[] = [];
  const r = 0.62;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    // Local +Z is the door. Skip solids whose angle is near 0 (local +Z).
    const da = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(da) < gap) continue;
    const lx = Math.sin(a) * innerR;
    const lz = Math.cos(a) * innerR;
    const w = treeLocal(lx, lz);
    list.push({ x: w.x, z: w.z, r });
  }
  return list;
}

export function closedTrunkSolid() {
  return [{ x: TREE_AT.x, z: TREE_AT.z, r: 3.55 }];
}

export function lookoutRect(ground: number) {
  const p = lookoutWorld();
  const halfX = 1.85;
  const halfZ = 1.7;
  return {
    id: "pipHide:look",
    x0: p.x - halfX,
    x1: p.x + halfX,
    z0: p.z - halfZ,
    z1: p.z + halfZ,
    top: ground + LOOKOUT_H,
  };
}

export function onLookout(x: number, z: number, y: number, ground: number) {
  const p = lookoutWorld();
  return Math.hypot(x - p.x, z - p.z) < 2.4 && y > ground + LOOKOUT_H - 1.4;
}
