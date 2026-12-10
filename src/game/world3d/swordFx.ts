import { ROCKS, treeSolids } from "./field";
import { HOUSES, houseLive, houseSize } from "./house";

/**
 * Run 437 SWORD_SPARKS: what the blade tip (x, z) bit into, for the contact frame of a swing. "stone" (rocks, stone houses)
 * throws sparks; "wood" (trunks, wooden houses, fences, crates, anything else) throws chips and a wood thunk.
 * Cheap: a short list scan near the tip, once per swing.
 */
const STONE_HOUSES = new Set(["keep", "shrine", "smith", "manor", "jail"]);

export function swordMaterial(x: number, z: number): "stone" | "wood" {
  for (const list of treeSolids.values()) {
    for (const t of list) if (Math.hypot(x - t.x, z - t.z) < t.r + 0.7) return "wood";
  }
  for (const r of ROCKS) {
    if (Math.abs(r.x - x) > 3.2 || Math.abs(r.z - z) > 3.2) continue;
    if (Math.hypot(r.x - x, r.z - z) < 2.6 * r.s + 0.5) return "stone";
  }
  let best: (typeof HOUSES)[number] | null = null;
  let bestD = 1.6;
  for (const h of HOUSES) {
    if (h.world !== "meadow" || !houseLive(h)) continue;
    const { w, d } = houseSize(h);
    const dd = Math.hypot(x - h.x, z - h.z) - Math.max(w, d) * 0.5;
    if (dd < bestD) {
      bestD = dd;
      best = h;
    }
  }
  if (best && STONE_HOUSES.has(String(best.kind))) return "stone";
  return "wood";
}
