/**
 * NUM-8 FORAGE (Kal 2026-12-09: "Fill the world with forageables: many kinds of mushrooms, flowers, apples, bananas,
 * berries and more", for the Materials and Food tabs). Pure rules, no three / react, so node tests load it directly.
 *
 * The island is cut into 220 m areas. Each area (hashed, so the same every visit) holds at most one single wild pickup,
 * preferring forest edges and river banks, of a kind picked by what the ground there is like:
 *   forest floor / pines   -> Heart Mushrooms, Puffballs, Golden Morels, Pinecones, Acorns, Wildberry bushes
 *   rocky ground, hills     -> Glowshrooms, Golden Morels, Skybells
 *   open meadow            -> Sunblossoms, Skybells, Meadow Mint, Wildberry bushes, fallen Apples, Acorns, Honeycomb
 *   by lakes and rivers     -> Meadow Mint, Skybells
 *   warm dry land / coast   -> wild Bananas, Sunblossoms, Honeycomb
 *   snow                    -> Frostberry bushes, Pinecones, Glowshrooms
 * Spots never sit in water, on a path or road, on a rock, in the village, the castle field or the tower clearing,
 * or on steep ground, and each rests exactly on the drawn ground (sampleH). Picked spots grow back after a while
 * (not saved: everything is ripe on a fresh load, like the old banana plants).
 */
import { VX, VZ, VR, WATER_Y, TREES, heightAt, inCastleField } from "./field";
import { grassBlock, sampleH } from "./lush/grid";
import { WATER_RUNS, runNear, waterSurfaceAt } from "./lush/waterRuns";
import { groundPatch, type Patch } from "./groundPatch";
import { ISLAND_ON, SEA_Y, coastQ, islandBiome, snowW, volcanoW } from "./island/islandShape";
import { inTowerClearing } from "./towerClearing";
import type { PantryId } from "../pantry";

/** NUM-106 new wild foods. */
export const NEW106_KINDS = ["chanterelle", "sunberry", "swiftMint", "honeyroot", "emberPepper", "meadowTruffle", "frostPlum", "riverTrout", "cloudberry", "sweetAcorn", "hearthPumpkin", "wildSage"] as const;
import type { PartId } from "../loot";

export type ForageKind =
  | "heartShroom" | "morel" | "glowshroom" | "puffball"
  | "wildberry" | "frostberry" | "honeycomb" | "apple" | "banana"
  | "sunblossom" | "skybell" | "mint" | "acorn" | "pinecone"
  // NUM-106: 12 new wild foods
  | (typeof NEW106_KINDS)[number];

export type ForageGive = { pantry?: PantryId; part?: PartId; apple?: true; mushroom?: true };
export type ForageMeta = {
  name: string;
  tab: "food" | "materials";
  give: ForageGive;
  /** How many one pick gives. */
  n: number;
  /** Seconds until it is ripe again. */
  regrow: number;
  /** Pick radius (m). */
  r: number;
  /** Plants in one cluster [min, max]. */
  cluster: [number, number];
  /** How far apart cluster plants sit (m). */
  spread: number;
  say: string;
};

export const FORAGE: Record<ForageKind, ForageMeta> = {
  heartShroom: { name: "Heart Mushroom", tab: "food", give: { mushroom: true }, n: 1, regrow: 240, r: 1.25, cluster: [2, 4], spread: 1.6, say: "A Heart Mushroom! One heart." },
  morel: { name: "Golden Morel", tab: "food", give: { pantry: "morel" }, n: 1, regrow: 300, r: 1.25, cluster: [1, 3], spread: 1.4, say: "A Golden Morel! Two hearts." },
  glowshroom: { name: "Glowshroom", tab: "food", give: { pantry: "glowshroom" }, n: 1, regrow: 260, r: 1.25, cluster: [2, 5], spread: 1.3, say: "A Glowshroom! It glows a little." },
  puffball: { name: "Puffball", tab: "food", give: { pantry: "puffball" }, n: 1, regrow: 200, r: 1.25, cluster: [2, 4], spread: 1.8, say: "A Puffball mushroom!" },
  wildberry: { name: "Wildberries", tab: "food", give: { pantry: "wildberry" }, n: 3, regrow: 200, r: 1.7, cluster: [1, 3], spread: 2.6, say: "3 Wildberries! Sweet." },
  frostberry: { name: "Frostberries", tab: "food", give: { pantry: "frostberry" }, n: 3, regrow: 220, r: 1.7, cluster: [1, 3], spread: 2.6, say: "3 Frostberries! So cold." },
  honeycomb: { name: "Honeycomb", tab: "food", give: { pantry: "honeycomb" }, n: 1, regrow: 600, r: 1.5, cluster: [1, 1], spread: 0, say: "Wild Honeycomb! Two hearts of sweet." },
  apple: { name: "Apples", tab: "food", give: { apple: true }, n: 1, regrow: 240, r: 1.25, cluster: [2, 4], spread: 1.7, say: "An Apple! One heart." },
  banana: { name: "Bananas", tab: "food", give: { pantry: "banana" }, n: 2, regrow: 300, r: 1.9, cluster: [1, 2], spread: 4, say: "2 Bananas! Cook them for more." },
  sunblossom: { name: "Sunblossom", tab: "materials", give: { part: "sunblossom" }, n: 1, regrow: 180, r: 1.2, cluster: [3, 6], spread: 2.2, say: "A Sunblossom! It went in Materials." },
  skybell: { name: "Skybell Flower", tab: "materials", give: { part: "skybell" }, n: 1, regrow: 180, r: 1.2, cluster: [3, 6], spread: 2.0, say: "A Skybell Flower! It went in Materials." },
  mint: { name: "Meadow Mint", tab: "materials", give: { part: "mint" }, n: 1, regrow: 160, r: 1.2, cluster: [3, 5], spread: 1.8, say: "Meadow Mint! It smells cool." },
  acorn: { name: "Acorns", tab: "materials", give: { part: "acorn" }, n: 2, regrow: 200, r: 1.2, cluster: [2, 4], spread: 1.6, say: "2 Acorns! They went in Materials." },
  pinecone: { name: "Pinecone", tab: "materials", give: { part: "pinecone" }, n: 1, regrow: 200, r: 1.2, cluster: [2, 4], spread: 1.8, say: "A Pinecone! It went in Materials." },
  // NUM-106 COOKING: 12 new wild foods (Kal t1774u: "tons of different foods").
  chanterelle: { name: "Golden Chanterelle", tab: "food", give: { pantry: "chanterelle" }, n: 1, regrow: 280, r: 1.25, cluster: [1, 3], spread: 1.3, say: "A Golden Chanterelle! Cook it for more." },
  sunberry: { name: "Sunberries", tab: "food", give: { pantry: "sunberry" }, n: 2, regrow: 210, r: 1.6, cluster: [1, 3], spread: 2.4, say: "2 Sunberries! Sweet and sunny." },
  swiftMint: { name: "Swift Mint", tab: "food", give: { pantry: "swiftMint" }, n: 1, regrow: 180, r: 1.2, cluster: [2, 4], spread: 1.6, say: "Swift Mint! Speedy feet for 5 minutes." },
  honeyroot: { name: "Honeyroot", tab: "food", give: { pantry: "honeyroot" }, n: 1, regrow: 260, r: 1.25, cluster: [1, 3], spread: 1.4, say: "A Honeyroot! Sweet and golden." },
  emberPepper: { name: "Ember Pepper", tab: "food", give: { pantry: "emberPepper" }, n: 1, regrow: 240, r: 1.25, cluster: [1, 3], spread: 1.5, say: "An Ember Pepper! Hot, hot!" },
  meadowTruffle: { name: "Meadow Truffle", tab: "food", give: { pantry: "meadowTruffle" }, n: 1, regrow: 600, r: 1.25, cluster: [1, 1], spread: 0, say: "A Meadow Truffle! Very hearty." },
  frostPlum: { name: "Frost Plum", tab: "food", give: { pantry: "frostPlum" }, n: 1, regrow: 260, r: 1.3, cluster: [1, 3], spread: 1.6, say: "A Frost Plum! Chilly and sweet." },
  riverTrout: { name: "River Trout", tab: "food", give: { pantry: "riverTrout" }, n: 1, regrow: 300, r: 1.3, cluster: [1, 2], spread: 1.2, say: "A River Trout! Cook it for more." },
  cloudberry: { name: "Cloudberries", tab: "food", give: { pantry: "cloudberry" }, n: 2, regrow: 220, r: 1.5, cluster: [1, 3], spread: 2.0, say: "2 Cloudberries! Soft and golden." },
  sweetAcorn: { name: "Sweet Acorn", tab: "food", give: { pantry: "sweetAcorn" }, n: 1, regrow: 220, r: 1.25, cluster: [2, 3], spread: 1.4, say: "A Sweet Acorn! Tasty." },
  hearthPumpkin: { name: "Hearth Pumpkin", tab: "food", give: { pantry: "hearthPumpkin" }, n: 1, regrow: 320, r: 1.4, cluster: [1, 3], spread: 1.8, say: "A Hearth Pumpkin! Great in soup." },
  wildSage: { name: "Wild Sage", tab: "food", give: { pantry: "wildSage" }, n: 1, regrow: 190, r: 1.2, cluster: [2, 4], spread: 1.6, say: "Wild Sage! Speedy feet for 5 minutes." },
};
export const FORAGE_KINDS = Object.keys(FORAGE) as ForageKind[];

export const FORAGE_CELL = 22;

export type ForageSpot = { id: string; kind: ForageKind; x: number; y: number; z: number; yaw: number; s: number };

function hash(ix: number, iz: number, k: number) {
  let h = (ix * 374761393 + iz * 668265263 + k * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const sstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** True when nothing should grow here (water, path, rock, village, castle, tower clearing, steep, lava, sea edge). */
export function forageBlocked(x: number, z: number): boolean {
  const y = sampleH(x, z);
  if (!Number.isFinite(y)) return true;
  if (y < WATER_Y + 0.3 || y < SEA_Y + 1.6) return true;
  if (Math.hypot(x - VX, z - VZ) < VR + 8) return true;
  if (inCastleField(x, z, 24)) return true;
  if (inTowerClearing(x, z, 8)) return true;
  if (ISLAND_ON && (volcanoW(x, z) > 0.2 || coastQ(x, z) > 0.94)) return true;
  // Caves, dungeons and lifted pads where the drawn grid and the real ground disagree.
  if (Math.abs(heightAt(x, z) - y) > 0.35) return true;
  const sx = sampleH(x + 1, z) - sampleH(x - 1, z);
  const sz = sampleH(x, z + 1) - sampleH(x, z - 1);
  if (Math.hypot(sx, sz) / 2 > 0.42) return true;
  const ws = waterSurfaceAt(x, z);
  if (ws != null && ws > y - 0.6) return true;
  if (grassBlock(x, z) === 0) return true;
  return false;
}

export type ForageGround = { forest: number; pine: number; rocky: number; meadow: number; dry: number; snow: number; lake: number; coast: number };

/** What the ground is like round a cluster (0..1 each). */
export function forageGround(x: number, z: number): ForageGround {
  const P: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };
  groundPatch(x, z, 0.1, P);
  const b = islandBiome(x, z);
  const snow = ISLAND_ON ? snowW(x, z) : 0;
  const pine = ISLAND_ON ? b.pine : 0;
  const forest = Math.min(1, Math.max(pine, P.litter * 1.3, P.moss));
  const rocky = Math.min(1, Math.max(P.rock * 1.4, ISLAND_ON ? b.mount * 0.7 + b.mesa * 0.4 : 0));
  const dry = ISLAND_ON ? Math.max(b.dry, P.dirt * 0.5) : P.dirt * 0.4;
  let lake = 0;
  for (const [dx, dz] of [[9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, -6]] as const) {
    const w = waterSurfaceAt(x + dx, z + dz);
    if (w != null && w > sampleH(x + dx, z + dz) - 0.6) lake = 1;
  }
  const coast = ISLAND_ON ? sstep(0.62, 0.86, coastQ(x, z)) : 0;
  const meadow = Math.max(0, 1 - Math.max(forest, rocky, dry, snow));
  return { forest, pine, rocky, meadow, dry, snow, lake, coast };
}

/** Kind weights for a cluster on that ground. */
export function forageWeights(gr: ForageGround): Record<ForageKind, number> {
  const { forest, pine, rocky, meadow, dry, snow, lake, coast } = gr;
  if (snow > 0.35)
    return { heartShroom: 0, morel: 0, glowshroom: 1, puffball: 0, wildberry: 0, frostberry: 4, honeycomb: 0, apple: 0, banana: 0, sunblossom: 0, skybell: 0.4, mint: 0, acorn: 0, pinecone: 2, chanterelle: 0, sunberry: 0, swiftMint: 0, honeyroot: 0, emberPepper: 0, meadowTruffle: 0, frostPlum: 0, riverTrout: 0, cloudberry: 0, sweetAcorn: 0, hearthPumpkin: 0, wildSage: 0 };
  const broad = Math.max(0, forest - pine);
  return {
    heartShroom: forest * 2.6 + meadow * 0.35,
    puffball: forest * 1.6 + meadow * 0.45,
    morel: forest * 1.1 + rocky * 1.4,
    glowshroom: rocky * 1.9 + forest * 0.5,
    pinecone: pine * 2.6,
    acorn: broad * 1.6 + meadow * 0.7,
    wildberry: meadow * 1.8 + forest * 0.9,
    frostberry: 0,
    sunblossom: meadow * 2.6 + dry * 0.9,
    skybell: meadow * 1.3 + rocky * 1.1 + lake * 2,
    mint: meadow * 0.9 + lake * 3,
    apple: meadow * 1.1 + broad * 0.7,
    banana: dry * 2.4 + coast * 2.2,
    honeycomb: meadow * 0.35 + dry * 0.25,
    chanterelle: 0, sunberry: 0, swiftMint: 0, honeyroot: 0, emberPepper: 0, meadowTruffle: 0, frostPlum: 0, riverTrout: 0, cloudberry: 0, sweetAcorn: 0, hearthPumpkin: 0, wildSage: 0 };
}

function pickKind(w: Record<ForageKind, number>, u: number): ForageKind | null {
  let sum = 0;
  for (const k of FORAGE_KINDS) sum += Math.max(0, w[k]);
  if (sum <= 0.01) return null;
  let t = u * sum;
  for (const k of FORAGE_KINDS) {
    t -= Math.max(0, w[k]);
    if (t <= 0) return k;
  }
  return FORAGE_KINDS[FORAGE_KINDS.length - 1]!;
}

/**
 * NUM-246 (Kal 2026-12-30): wild food should be a find, about one every two minutes of exploring.
 * The island is split into large areas, each holding at most one single wild pickup. Every area with usable ground
 * gets one, so finds stay spread out, and each prefers a forest edge or a river bank.
 */
export const FORAGE_AREA_CELLS = 10;
export const FORAGE_AREA = FORAGE_CELL * FORAGE_AREA_CELLS;

type AreaSpot = { ci: number; cj: number; spot: ForageSpot };
const areaCache = new Map<string, AreaSpot | null>();
const cellCache = new Map<string, ForageSpot[]>();
const NONE: ForageSpot[] = [];

function groundAt(x: number, z: number): ForageGround {
  const g = forageGround(x, z);
  if (g.lake < 1 && runNear(x, z, 26).u > 0) g.lake = 1;
  return g;
}

function isForest(x: number, z: number): boolean {
  if (ISLAND_ON && islandBiome(x, z).pine >= 0.5) return true;
  const P: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };
  groundPatch(x, z, 0.1, P);
  return Math.max(P.litter * 1.3, P.moss) >= 0.5;
}

/** How close this spot is to the line between forest and open ground (0 = not an edge, 1 = right on it). */
export function forageForestEdge(x: number, z: number, g: ForageGround = forageGround(x, z)): number {
  const here = g.forest >= 0.5;
  let edge = 0;
  for (const d of [8, 16]) {
    for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
      if (isForest(x + dx, z + dz) !== here) edge = Math.max(edge, d === 8 ? 1 : 0.6);
    }
    if (edge === 1) break;
  }
  return edge;
}

/** Combined weights of every wild kind that suits this ground. Flattened a little so less common kinds stay findable. */
function rareWeights(g: ForageGround): Record<ForageKind, number> {
  const a = forageWeights(g), b = new106Weights(g);
  let sa = 0, sb = 0;
  for (const k of FORAGE_KINDS) { sa += Math.max(0, a[k]); sb += Math.max(0, b[k]); }
  const w = {} as Record<ForageKind, number>;
  for (const k of FORAGE_KINDS) {
    const v = (sa > 0.01 ? Math.max(0, a[k]) / sa : 0) * 0.55 + (sb > 0.01 ? Math.max(0, b[k]) / sb : 0) * 0.45;
    // Materials remain, but food is the more common find.
    w[k] = Math.sqrt(v) * (FORAGE[k].tab === "materials" ? 0.65 : 1);
    // River trout only grow beside water; keep some of those banks useful for recipes.
    if (k === "riverTrout") w[k] *= 1.6;
    if (k === "frostberry") w[k] *= 1.3;
  }
  return w;
}

function areaSpot(ai: number, aj: number): AreaSpot | null {
  const key = ai + "," + aj;
  if (areaCache.has(key)) return areaCache.get(key)!;
  if (areaCache.size > 1000) areaCache.clear();

  const candidates: { x: number; z: number; g: ForageGround; score: number }[] = [];
  const add = (x: number, z: number) => {
    if (x < ai * FORAGE_AREA || x >= (ai + 1) * FORAGE_AREA || z < aj * FORAGE_AREA || z >= (aj + 1) * FORAGE_AREA) return;
    if (forageBlocked(x, z)) return;
    for (const t of TREES) {
      const dx = t.x - x, dz = t.z - z;
      if (Math.abs(dx) < 8 && Math.abs(dz) < 8 && Math.hypot(dx, dz) < t.r * Math.max(1, t.s) + 1.5) return;
    }
    const g = groundAt(x, z);
    if (!pickKind(rareWeights(g), 0.5)) return;
    const edge = forageForestEdge(x, z, g);
    const score = edge * 3 + (g.lake > 0 ? 2.2 : 0) + (g.forest > 0.5 ? 0.5 : 0);
    candidates.push({ x, z, g, score });
  };

  const x0 = ai * FORAGE_AREA, z0 = aj * FORAGE_AREA;
  // Keep finds toward the middle of their own area so two never crowd a shared border.
  for (let c = 0; c < 12; c++) {
    const x = x0 + (0.18 + hash(ai, aj, 200 + c * 2) * 0.64) * FORAGE_AREA;
    const z = z0 + (0.18 + hash(ai, aj, 201 + c * 2) * 0.64) * FORAGE_AREA;
    add(x, z);
  }
  // Areas by a river or brook offer bank spots (mint, trout and other waterside finds).
  let banks = 0;
  for (let r = 0; r < WATER_RUNS.length && banks < 3; r++) {
    const run = WATER_RUNS[r]!;
    for (let q = 0; q < run.pts.length - 1 && banks < 3; q++) {
      const A = run.pts[q]!, B = run.pts[q + 1]!;
      if (Math.max(A[0], B[0]) < x0 - 30 || Math.min(A[0], B[0]) > x0 + FORAGE_AREA + 30 ||
          Math.max(A[1], B[1]) < z0 - 30 || Math.min(A[1], B[1]) > z0 + FORAGE_AREA + 30) continue;
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const steps = Math.max(1, Math.ceil(len / 24));
      const t = hash(ai, aj, 300 + r * 37 + q);
      for (let u = 0; u < steps && banks < 3; u++) {
        const v = (u + t) / steps;
        const px = A[0] + (B[0] - A[0]) * v, pz = A[1] + (B[1] - A[1]) * v;
        if (px < x0 + FORAGE_AREA * 0.12 || px > x0 + FORAGE_AREA * 0.88 || pz < z0 + FORAGE_AREA * 0.12 || pz > z0 + FORAGE_AREA * 0.88) continue;
        const first = hash(ai, aj, 500 + r) < 0.5 ? -1 : 1;
        for (const side of [first, -first]) {
          const off = run.half + 7;
          const before = candidates.length;
          add(px - ((B[1] - A[1]) / len) * off * side, pz + ((B[0] - A[0]) / len) * off * side);
          if (candidates.length > before) { banks++; break; }
        }
      }
    }
  }
  // If the first tries found no forest edge, walk between forest and open candidates to their boundary.
  if (candidates.length && !candidates.some((c) => c.score >= 3)) {
    const forests = candidates.filter((c) => c.g.forest >= 0.5);
    const opens = candidates.filter((c) => c.g.forest < 0.5);
    for (const f of forests) {
      const near = [...opens].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
      if (!near) break;
      let lo = 0, hi = 1;
      for (let k = 0; k < 6; k++) {
        const mid = (lo + hi) / 2;
        if (isForest(f.x + (near.x - f.x) * mid, f.z + (near.z - f.z) * mid)) lo = mid;
        else hi = mid;
      }
      const t = (lo + hi) / 2;
      const before = candidates.length;
      add(f.x + (near.x - f.x) * t, f.z + (near.z - f.z) * t);
      if (candidates.length > before) {
        const c = candidates[before]!;
        c.score = Math.max(c.score, 3 + (c.g.lake > 0 ? 2.2 : 0));
        break;
      }
    }
  }

  // Coastal and narrow pieces of land: look across the rest of the area.
  if (!candidates.length) {
    for (let c = 0; c < 48; c++) {
      const gx = c % 7, gz = Math.floor(c / 7);
      add(
        x0 + ((gx + hash(ai, aj, 600 + c)) / 7) * FORAGE_AREA,
        z0 + ((gz + hash(ai, aj, 700 + c)) / 7) * FORAGE_AREA,
      );
      if (candidates.length >= 2) break;
    }
  }

  let result: AreaSpot | null = null;
  if (candidates.length) {
    // Prefer natural spots without always choosing the same kind of place.
    let best = candidates[0]!, bestScore = -Infinity;
    candidates.forEach((c, i) => {
      const score = c.score + hash(ai, aj, 800 + i) * 2.2;
      if (score > bestScore) { best = c; bestScore = score; }
    });

    let kind: ForageKind | null = null;
    const waterside = candidates.filter((c) => c.g.snow <= 0.35 && c.g.lake > 0);
    const turn = (((ai * 7 + aj * 11) % FORAGE_KINDS.length) + FORAGE_KINDS.length) % FORAGE_KINDS.length;
    const desired = FORAGE_KINDS[turn]!;
    const snowy = candidates.find((c) => c.g.snow > 0.35);
    if (waterside.length && hash(ai, aj, 905) < 0.45) {
      // Keep river trout findable for cooking: some river banks hold one instead of another wild food.
      best = waterside[Math.floor(hash(ai, aj, 906) * waterside.length)]!;
      kind = "riverTrout";
    } else if (snowy && (desired === "frostberry" || desired === "frostPlum" || desired === "cloudberry")) {
      best = snowy;
      kind = desired;
    } else {
      // Rotate through the kinds that suit the chosen ground, so every food and material stays findable.
      const weights = rareWeights(best.g);
      const suitable = FORAGE_KINDS.filter((k) => weights[k] > 0.08 && k !== "riverTrout");
      if (suitable.length && hash(ai, aj, 901) < 0.65) {
        kind = suitable[(turn + Math.floor(hash(ai, aj, 907) * 3)) % suitable.length]!;
      }
    }
    kind ??= pickKind(rareWeights(best.g), hash(ai, aj, 902));
    if (kind) {
      const ci = Math.floor(best.x / FORAGE_CELL), cj = Math.floor(best.z / FORAGE_CELL);
      result = {
        ci, cj,
        spot: {
          id: ci + "," + cj + ",0", kind, x: best.x, y: sampleH(best.x, best.z), z: best.z,
          yaw: hash(ai, aj, 903) * Math.PI * 2, s: 0.85 + hash(ai, aj, 904) * 0.35,
        },
      };
    }
  }
  areaCache.set(key, result);
  return result;
}

/** The spots in one cell (same every call). */
export function forageCell(ci: number, cj: number): ForageSpot[] {
  const key = ci + "," + cj;
  const hit = cellCache.get(key);
  if (hit) return hit;
  if (cellCache.size > 6000) cellCache.clear();
  const a = areaSpot(Math.floor(ci / FORAGE_AREA_CELLS), Math.floor(cj / FORAGE_AREA_CELLS));
  const out = a && a.ci === ci && a.cj === cj ? [a.spot] : NONE;
  cellCache.set(key, out);
  return out;
}

/** NUM-106 kind weights by ground: forest floors, meadows, dry land, cold hills, lakesides. */
export function new106Weights(gr: ForageGround): Record<ForageKind, number> {
  const w = Object.fromEntries(FORAGE_KINDS.map((k) => [k, 0])) as Record<ForageKind, number>;
  const { forest, pine, rocky, meadow, dry, snow, lake } = gr;
  if (snow > 0.35) {
    Object.assign(w, { frostPlum: 3, cloudberry: 1.2 });
    return w;
  }
  const broad = Math.max(0, forest - pine);
  Object.assign(w, {
    chanterelle: forest * 2.4 + pine * 1.2,
    sunberry: meadow * 2.2,
    swiftMint: meadow * 0.8 + lake * 3,
    honeyroot: meadow * 1.8,
    emberPepper: dry * 2.6 + rocky * 0.4,
    meadowTruffle: meadow * 0.45 + broad * 0.5,
    frostPlum: rocky * 0.6,
    riverTrout: lake * 9,
    cloudberry: rocky * 2.2,
    sweetAcorn: broad * 2.2 + meadow * 0.3,
    hearthPumpkin: meadow * 1.4 + dry * 0.8,
    wildSage: dry * 1.6 + rocky * 1.2 + meadow * 0.3,
  });
  return w;
}

/** Every spot in cells touching a disc. */
export function forageNear(x: number, z: number, r: number, out: ForageSpot[] = []): ForageSpot[] {
  out.length = 0;
  const i0 = Math.floor((x - r) / FORAGE_CELL), i1 = Math.floor((x + r) / FORAGE_CELL);
  const j0 = Math.floor((z - r) / FORAGE_CELL), j1 = Math.floor((z + r) / FORAGE_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const mx = (i + 0.5) * FORAGE_CELL - x, mz = (j + 0.5) * FORAGE_CELL - z;
      if (Math.hypot(mx, mz) > r + FORAGE_CELL * 0.75) continue;
      for (const s of forageCell(i, j)) out.push(s);
    }
  return out;
}

// ---- picking ----

/** Seconds until each picked spot is ripe again (missing = ripe). */
export const forageState = { left: new Map<string, number>(), ver: 0 };

export function forageRipe(id: string) {
  return !forageState.left.has(id);
}

export function stepForageTimers(dt: number) {
  if (!forageState.left.size) return;
  let ch = false;
  for (const [id, t] of forageState.left) {
    const n = t - dt;
    if (n <= 0) {
      forageState.left.delete(id);
      ch = true;
    } else forageState.left.set(id, n);
  }
  if (ch) forageState.ver++;
}

const near: ForageSpot[] = [];
/** The closest ripe spot the hero can reach from (x, z), or null. The blocked callback skips spots under a tree trunk. */
export function nearestForage(x: number, z: number, blocked?: (s: ForageSpot) => boolean): ForageSpot | null {
  let best: ForageSpot | null = null;
  let bd = Infinity;
  for (const s of forageNear(x, z, 3, near)) {
    if (!forageRipe(s.id)) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d > FORAGE[s.kind].r || d >= bd) continue;
    if (blocked && blocked(s)) continue;
    best = s;
    bd = d;
  }
  return best;
}

export type ForageSink = {
  addPantry: (id: PantryId, n?: number) => void;
  addPart: (id: PartId, n?: number) => void;
  addApple: () => void;
  addMushroom: () => void;
};

/** Pick one spot: gives its items to the sink, starts its regrow. Returns false if it was not ripe. */
export function takeForage(s: ForageSpot, sink: ForageSink): boolean {
  if (!forageRipe(s.id)) return false;
  const m = FORAGE[s.kind];
  if (m.give.pantry) sink.addPantry(m.give.pantry, m.n);
  if (m.give.part) sink.addPart(m.give.part, m.n);
  if (m.give.apple) for (let i = 0; i < m.n; i++) sink.addApple();
  if (m.give.mushroom) for (let i = 0; i < m.n; i++) sink.addMushroom();
  forageState.left.set(s.id, m.regrow);
  forageState.ver++;
  return true;
}

/** Test hook. */
export function resetForage() {
  forageState.left.clear();
  forageState.ver++;
  cellCache.clear();
  areaCache.clear();
}
