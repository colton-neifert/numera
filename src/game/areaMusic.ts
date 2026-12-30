/** NUM-237: outdoor exploration music by biome and nearby enemy camps. */
import { live } from "./world3d/live";
import { climateAt } from "./world3d/island/climate";
import { coreKeep, duneSand, islandBiome } from "./world3d/island/islandShape";
import { CAMPS } from "./world3d/soldiers/soldierDefs";
import { clearedSoldierCamps } from "./world3d/soldiers/soldierAlert";
import { PASS, pathDist, RANGE_X0, RANGE_X1, RANGE_Z } from "./world3d/rangeData";
import { landW } from "./world3d/lands";
import { HUSH, FORGOT } from "./world3d/hidden";
import type { AreaBed } from "./clipMusic";

const d = (x: number, z: number, cx: number, cz: number) => Math.hypot(x - cx, z - cz);

export function areaMusicAt(x: number, z: number): AreaBed | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const cleared = clearedSoldierCamps();
  for (const c of CAMPS) {
    if (cleared.has(c.id)) continue;
    if (d(x, z, c.x, c.z) <= (current === "enemy-camp-sneaking" ? 42 : 34)) return "enemy-camp-sneaking";
  }

  if (pathDist(x, z, PASS) < 26 || d(x, z, 36, 348) < 26) return "mountain-pass-adventure";

  const c = climateAt(x, z);
  if (c.snow >= 0.4 || d(x, z, -70, 680) < 78) return "snowy-lands";
  const b = islandBiome(x, z);
  const outer = 1 - coreKeep(x, z);
  if (c.desert >= 0.4 || duneSand(x, z) >= 0.4 || d(x, z, 258, -120) < 48 || (outer > 0.4 && Math.max(b.dry, b.mesa) >= 0.5))
    return "desert-hot-lands";
  if (c.volcano >= 0.5) return "desert-hot-lands";
  if (x >= RANGE_X0 && x <= RANGE_X1 && Math.abs(z - RANGE_Z) < 36) return "mountain-pass-adventure";
  if (outer > 0.3 && b.mount >= 0.5) return "mountain-pass-adventure";
  if (
    c.forest >= 0.35 ||
    b.pine * outer >= 0.35 ||
    landW(x, z, "forest") > 0.1 ||
    d(x, z, HUSH.x, HUSH.z) < 65 ||
    d(x, z, FORGOT.x, FORGOT.z) < 45 ||
    d(x, z, -68, -158) < 32 ||
    d(x, z, -108, -152) < 42 ||
    (x < -95 && x > -255 && z < 5 && z > -140)
  )
    return "forest-exploring";
  return null;
}

let current: AreaBed | null = null;
let candidate: AreaBed | null = null;
let candidateSince = 0;
let lastAt = -1e9;
let lastWhere = "";

/** Checked by the existing music tick; ordinary biome boundaries settle for 1.2 s before changing songs. */
export function areaMusicHere(world: string, villageCore: boolean): AreaBed | null {
  const realm = live.realm || "surface";
  const where = world + ":" + realm;
  let want: AreaBed | null = null;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const changed = where !== lastWhere;
  if (!changed && now - lastAt < 500 && now >= lastAt && lastVillageCore === villageCore) return settled(now);
  lastAt = now;
  lastWhere = where;
  lastVillageCore = villageCore;

  if ((!world || world === "meadow") && !live.cave && !live.dungeon) {
    if (realm === "surface") want = areaMusicAt(live.x, live.z);
    else if (realm === "deepwood") want = "forest-exploring";
    else if (realm === "sled") want = "snowy-lands";
  }
  if (villageCore && want === "enemy-camp-sneaking") {
    // Villages keep their own song unless the hero is right beside an enemy camp.
    const cleared = clearedSoldierCamps();
    if (!CAMPS.some((c) => !cleared.has(c.id) && d(live.x, live.z, c.x, c.z) < 16)) want = null;
  }
  if (changed) {
    current = candidate = want;
    candidateSince = now;
    return current;
  }
  if (want !== candidate) {
    candidate = want;
    candidateSince = now;
  }
  return settled(now);
}
let lastVillageCore = false;
function settled(now: number): AreaBed | null {
  if (candidate !== current && now - candidateSince >= 1200) current = candidate;
  return current;
}

/** Dusk in the game runs from late afternoon; the lullaby takes over at 8 PM. */
export function villageTimeMusic(hour: number): "sunset-village-evening" | "night-village-lullaby" | null {
  if (!Number.isFinite(hour)) return null;
  const h = ((hour % 24) + 24) % 24;
  if (h >= 17 && h < 20) return "sunset-village-evening";
  if (h >= 20 || h < 6) return "night-village-lullaby";
  return null;
}
