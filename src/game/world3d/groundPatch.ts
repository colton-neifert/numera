/**
 * Run 331 GROUND_VARIETY (Payton: "places with rock coloured ground that's all bumpy and little pebbles, places with
 * brown dirt, and little piles"): which kind of ground a spot is. One shared answer for the terrain colours, the
 * grass (no blades on dirt and stone), the pebble / pile scatter and the tests. No three.js: pure maths.
 *
 *   rock   : grey-brown stony ground (patches, outcrop humps, steep ground)
 *   dirt   : brown earth (patches, mound piles, pothole floors)
 *   litter : forest floor: fallen leaves, moss, roots
 *   grass  : what is left for blades, 0..1 (1 = untouched meadow)
 */
import { groundReliefMask, wildRock } from "./field";
import { reliefFeatLook, reliefNoise as vn, ramp } from "./groundRelief";
import { ISLAND_ON, coreKeep, islandBiome, regionBare } from "./island/islandShape";
import { landW } from "./lands";
import { keepBrookU } from "./keepBrook";
import { bigLakeBank } from "./bigLakeData";

export type Patch = { rock: number; dirt: number; litter: number; moss: number; grass: number };

const OUT: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };

/** Share of open meadow that is bare earth / stone, by place (the vale keeps most of its lawn). */
export function groundPatch(x: number, z: number, slope: number, into: Patch = OUT): Patch {
  const m = groundReliefMask(x, z);
  // Paths, pads, water, the keep: left exactly as they were authored.
  const open = Math.min(1, m.roll * 1.8);
  let rock = 0;
  let dirt = 0;
  let litter = 0;
  let moss = 0;
  if (open > 0.01) {
    const dN = vn(x * 0.031 + 7.1, z * 0.031 - 3.3) * 0.62 + vn(x * 0.105 - 2.2, z * 0.105 + 8.8) * 0.38;
    const rN = vn(x * 0.026 - 13.2, z * 0.026 + 5.7) * 0.66 + vn(x * 0.092 + 1.4, z * 0.092 - 6.1) * 0.34;
    dirt = ramp(0.58, 0.7, dN) * 0.9;
    rock = ramp(0.66, 0.78, rN);
    rock = Math.max(rock, ramp(0.3, 0.75, slope) * 0.85);
    // Forest floor: the woods and the island pine country.
    let forest = landW(x, z, "forest");
    if (ISLAND_ON) {
      const keep = coreKeep(x, z);
      if (keep < 1) forest = Math.max(forest, islandBiome(x, z).pine * (1 - keep));
    }
    if (forest > 0.05) {
      const lN = vn(x * 0.045 + 3.9, z * 0.045 + 9.4) * 0.6 + vn(x * 0.16 - 4.3, z * 0.16 + 1.1) * 0.4;
      litter = ramp(0.3, 0.52, lN) * Math.min(1, forest * 1.4);
      moss = ramp(0.5, 0.66, vn(x * 0.08 - 17.7, z * 0.08 + 2.9)) * Math.min(1, forest * 1.4);
      dirt *= 1 - litter * 0.6;
    }
    // Run 471 WILD_LAND: open country is mostly rock (high ground, slopes, big patches); forests keep their grass.
    rock = Math.max(rock, wildRock(x, z, slope) * (1 - Math.min(1, forest * 1.3)));
    dirt *= open;
    rock *= open;
    litter *= open;
  }
  if (m.feat > 0.05) {
    const f = reliefFeatLook(x, z);
    dirt = Math.max(dirt, Math.max(f.mound * 0.95, f.pit * 0.85) * m.feat);
    rock = Math.max(rock, f.hump * 0.9 * m.feat);
  }
  // Brook banks: wet mud and pebbles, never grass.
  const bu = keepBrookU(x, z);
  if (bu > 0.01) {
    const bank = Math.min(1, bu * 1.5);
    dirt = Math.max(dirt, bank * 0.9);
    rock = Math.max(rock, bank * (0.45 + 0.4 * vn(x * 0.4, z * 0.4)));
  }
  // Run 531 LAKE_DITCH: the big lakes' sloping banks are bare muddy earth (no grass blades), with only a few rocks.
  const lb = bigLakeBank(x, z).u;
  if (lb > 0.01) {
    dirt = Math.max(dirt, lb * 0.96);
    rock *= 1 - lb * 0.85;
  }
  // Stone beats dirt where both want the same ground.
  dirt *= 1 - rock * 0.85;
  const bare = Math.min(1, dirt * 0.97 + rock * 1.0 + litter * 0.55);
  into.rock = rock;
  into.dirt = dirt;
  into.litter = litter;
  into.moss = moss;
  into.grass = 1 - bare;
  // Run 330: snow, desert and volcano keep their own ground — no pebbles, dirt piles or lawn.
  if (ISLAND_ON) {
    const rb = regionBare(x, z);
    if (rb > 0.02) {
      const k = 1 - rb;
      into.rock *= k;
      into.dirt *= k;
      into.litter *= k;
      into.moss *= k;
      into.grass *= k;
    }
  }
  return into;
}
