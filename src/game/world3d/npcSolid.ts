import { TREE_HOME, FOREST_GATE } from "./field";
/**
 * Run 150 (Payton: "people are going through things"): villagers only checked houses, the village props and sheep,
 * so they walked through trees, fences, stalls, carts, the fountain... The scene registers the hero's full outdoor
 * collision here (WorldCanvas collideWorld) so actors.tsx can test villager steps against the same solids.
 */
type Solid = (x: number, z: number) => { x: number; z: number } | null;
let solid: Solid | null = null;

export function setNpcSolid(f: Solid | null) {
  solid = f;
}

/** Where the world pushes a body standing at (x, z), or null when the spot is free (or nothing is registered). */
export function npcSolidAt(x: number, z: number): { x: number; z: number } | null {
  const f = forestRing(x, z);
  if (f) return f;
  if (!solid) return null;
  const r = solid(x, z);
  if (!r || (Math.abs(r.x - x) < 0.02 && Math.abs(r.z - z) < 0.02)) return null;
  return r;
}

if (typeof window !== "undefined") (window as unknown as { __npcSolid?: unknown }).__npcSolid = npcSolidAt;

/** Run 149 FOREST_CLEAN: the home-wood tree wall (forestPocket FOREST, radius 19 around TREE_HOME) is a band no
 * villager may stand in, so nobody's walk crosses it. Same centre as forestPocket.tsx (kept import-free here). */
const FW = { x: TREE_HOME.x - 2, z: TREE_HOME.z + 5, r: 19 };
function forestRing(x: number, z: number): { x: number; z: number } | null {
  const dx = x - FW.x;
  const dz = z - FW.z;
  const d = Math.hypot(dx, dz);
  // Run 149 FOREST_APART: and the field-side log outcrop.
  const gx = x - FOREST_GATE.x;
  const gz = z - FOREST_GATE.z;
  const gd = Math.hypot(gx, gz);
  if (gd < 5 && gd > 1e-4) return { x: FOREST_GATE.x + (gx / gd) * 5, z: FOREST_GATE.z + (gz / gd) * 5 };
  if (d < FW.r - 1 || d > FW.r + 6.4 || d < 1e-4) return null;
  const to = d < FW.r + 2.5 ? FW.r - 1 : FW.r + 6.4;
  return { x: FW.x + (dx / d) * to, z: FW.z + (dz / d) * to };
}
