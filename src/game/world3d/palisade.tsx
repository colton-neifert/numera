import { useFrame } from "@react-three/fiber";
import { VX, VZ, vPull } from "./field";
import { live } from "./live";

/**
 * Run 372 OAKSTEAD_WALLS (Payton: remove the old visible walls around Oakstead that look like a
 * fence to keep you in). The two stake rings (oak r=12, field r=27.5) and their collision are gone.
 * Paths, saves, and math are unchanged. Sheep-pen and farmyard rails (MeadowFences) stay. If you
 * still need a bound so you can't fall off the world, that is the heartland ridge (collideRidge) —
 * rock, not a wall. Far Tower is untouched.
 */

const OAK = { ...vPull(VX + 2, VZ - 18) };

// Run 177 EARLY_SOFTLOCK: the north dirt path used to roomWarp meadow→meadow (black fade to z=-100)
// when walking out of the village toward the castle road — same class of friction Run 158 removed from
// Oakstead Field gates. Path is open ground now; keep a quiet hint only, no fade.
function watchStairs() {
  if (live.house || live.roomWarp || live.warp || live.dungeon) return;
  if (Math.abs(live.x - OAK.x) > 2.1) return;
  if (Math.abs(live.speed) < 0.3 && live.z > OAK.z + 8 && live.z < OAK.z + 16) {
    live.hint = "This path goes out to the field.";
  }
}

export function collidePalisade(_nx: number, _nz: number): { x: number; z: number } | null {
  return null;
}

export function Palisade() {
  useFrame(() => watchStairs());
  return null;
}
