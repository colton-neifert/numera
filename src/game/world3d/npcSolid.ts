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
  if (!solid) return null;
  const r = solid(x, z);
  if (!r || (Math.abs(r.x - x) < 0.02 && Math.abs(r.z - z) < 0.02)) return null;
  return r;
}

if (typeof window !== "undefined") (window as unknown as { __npcSolid?: unknown }).__npcSolid = npcSolidAt;
