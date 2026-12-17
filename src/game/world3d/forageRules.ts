/**
 * NUM-8 FORAGE (Kal 2026-12-09: "Fill the world with forageables: many kinds of mushrooms, flowers, apples, bananas,
 * berries and more", for the Materials and Food tabs). Pure rules, no three / react, so node tests load it directly.
 *
 * The island is cut into 22 m cells. Each cell (hashed, so the same every visit) may hold a cluster of one kind picked
 * by what the ground there is like:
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
import { VX, VZ, VR, WATER_Y, heightAt, inCastleField } from "./field";
import { grassBlock, sampleH } from "./lush/grid";
import { waterSurfaceAt } from "./lush/waterRuns";
import { groundPatch, type Patch } from "./groundPatch";
import { ISLAND_ON, SEA_Y, coastQ, islandBiome, snowW, volcanoW } from "./island/islandShape";
import { inTowerClearing } from "./towerClearing";
import type { PantryId } from "../pantry";
import type { PartId } from "../loot";

export type ForageKind =
  | "heartShroom" | "morel" | "glowshroom" | "puffball"
  | "wildberry" | "frostberry" | "honeycomb" | "apple" | "banana"
  | "sunblossom" | "skybell" | "mint" | "acorn" | "pinecone";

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
    return { heartShroom: 0, morel: 0, glowshroom: 1, puffball: 0, wildberry: 0, frostberry: 4, honeycomb: 0, apple: 0, banana: 0, sunblossom: 0, skybell: 0.4, mint: 0, acorn: 0, pinecone: 2 };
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
  };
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

/** Chance a cell holds a cluster, and a second one. */
export const CLUSTER_P = 0.62;
export const SECOND_P = 0.3;

const cellCache = new Map<string, ForageSpot[]>();

/** The spots in one cell (same every call). */
export function forageCell(ci: number, cj: number): ForageSpot[] {
  const key = ci + "," + cj;
  const hit = cellCache.get(key);
  if (hit) return hit;
  if (cellCache.size > 6000) cellCache.clear();
  const out: ForageSpot[] = [];
  for (let c = 0; c < 2; c++) {
    if (hash(ci, cj, 1 + c * 7) > (c === 0 ? CLUSTER_P : SECOND_P)) continue;
    const cx = (ci + 0.18 + hash(ci, cj, 2 + c * 7) * 0.64) * FORAGE_CELL;
    const cz = (cj + 0.18 + hash(ci, cj, 3 + c * 7) * 0.64) * FORAGE_CELL;
    if (forageBlocked(cx, cz)) continue;
    const kind = pickKind(forageWeights(forageGround(cx, cz)), hash(ci, cj, 4 + c * 7));
    if (!kind) continue;
    const m = FORAGE[kind];
    const n = m.cluster[0] + Math.floor(hash(ci, cj, 5 + c * 7) * (m.cluster[1] - m.cluster[0] + 1));
    for (let k = 0; k < n; k++) {
      const a = hash(ci, cj, 20 + k + c * 40) * Math.PI * 2;
      const d = k === 0 ? 0 : m.spread * (0.55 + hash(ci, cj, 30 + k + c * 40) * 0.7);
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (k > 0 && forageBlocked(x, z)) continue;
      // Plants never stand on each other.
      const gap = kind === "banana" ? 3 : kind === "wildberry" || kind === "frostberry" ? 1.9 : 0.7;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) continue;
      out.push({ id: ci + "," + cj + "," + (c * 10 + k), kind, x, y: sampleH(x, z), z, yaw: hash(ci, cj, 60 + k + c * 40) * Math.PI * 2, s: 0.85 + hash(ci, cj, 70 + k + c * 40) * 0.35 });
    }
  }
  cellCache.set(key, out);
  return out;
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
}
