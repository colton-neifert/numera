/**
 * NUM-96 RARE FALLEN STICKS: only 2 rare wooden twigs/sticks tucked beneath landmark oak trees in the whole world.
 * Pickable and equippable strictly as a melee weapon: deals half the damage of a regular sword (0.5x) and snaps
 * after 6 hits. Pure rules/data (no three / React), so tests can verify them directly.
 */
export const FALLEN_STICK_ID = "fallen_stick";
export const FALLEN_STICK_DMG_MULT = 0.5;
export const FALLEN_STICK_USES = 6;

export type FallenStickSpot = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  treeX: number;
  treeZ: number;
  area: string;
};

/**
 * Only 2 rare fallen wooden sticks in the entire world, each tucked right under a real landmark oak tree from field.ts:
 * - (120, -40): big oak on the edge of Sun Meadow
 * - (-118, -18): big ancient oak west of Oakstead
 */
export const FALLEN_STICKS: readonly FallenStickSpot[] = [
  { id: "meadow_oak", x: 121.35, z: -39.2, yaw: 0.65, treeX: 120, treeZ: -40, area: "Sun Meadow Oak" },
  { id: "forest_oak", x: -119.3, z: -17.1, yaw: -1.1, treeX: -118, treeZ: -18, area: "Ancient Forest Oak" },
];

export const fallenStickKey = (id: string) => "fallen_stick_" + id;
export const isFallenStickTaken = (q: Record<string, number> | undefined, id: string) => (q?.[fallenStickKey(id)] ?? 0) > 0;
export function markFallenStickTaken(q: Record<string, number>, id: string) {
  q[fallenStickKey(id)] = 1;
}
