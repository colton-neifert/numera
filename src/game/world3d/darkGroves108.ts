/**
 * NUM-108 DARK WOODS & FIREFLIES (Kal, Dec 21):
 *  - more woods: five new groves of tall, tall dark-green trees on open ground (Oakstead meadow edge, south of
 *    z = -540, east around x 400-600, west pinewood around x -700..-900), clear of towns, roads, shrines/sites,
 *    waystones, Odo's Ranch (84, -276) and Farmer Barnaby's Corn Maze (148, -226);
 *  - all woods feel shady: woodsShadeAt(x, z) 0..1 covers the existing woods + the new groves, and
 *    woodsShadeGrade() darkens / cools the local light, fog and ambient while the hero is inside;
 *  - fireflies in the woods: ambient glowing ones plus ~30% special golden collectible ones (capped per grove,
 *    respawn timer). They flee upward when the hero runs close; catch one before it gets too high;
 *  - distinct region moods: REGION_MOODS + regionMoodAt(x, z) blend lighting tint, fog/sky hue and feel.
 * Pure data + rules (no React / three), so tests can load it.
 */
import { heightAt, pathU, standingInWater, VX, VZ, VR, KEEP_Z, TREE_HOME } from "./field";
import { WOODS_AT, WOODS_R } from "./darkWoodsData";
import { HUSH, FORGOT, VEIL } from "./hidden";
import { climateAt } from "./island/climate";
import { coastQ } from "./island/islandShape";
import { WAYSTONES } from "./island/waystoneRules";
import { SITES } from "./greatSites";
import { RANCH } from "./ranchRules";
import { CORN_MAZE_AREA_RADIUS } from "./cornMazeRules";

/** Old farm clearing where Farmer Barnaby's maze used to stand. The groves and farm mood stay tied to this spot. */
const OLD_MAZE_FARM = { x: 148, z: -226 } as const;

const sm = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const disc = (x: number, z: number, cx: number, cz: number, rIn: number, rOut: number) => 1 - sm(rIn, rOut, Math.hypot(x - cx, z - cz));

export function hash108(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------- new tall dark-green groves

export type Grove108 = { id: string; name: string; x: number; z: number; r: number };

export const TALL_GROVES: readonly Grove108[] = [
  { id: "oakEdge", name: "Oakstead East Wood", x: 262, z: -262, r: 28 },
  { id: "southVale", name: "South Vale Wood", x: -200, z: -720, r: 36 },
  { id: "southEast", name: "South-East Wood", x: 250, z: -820, r: 34 },
  { id: "eastReach", name: "East Reach Wood", x: 470, z: -460, r: 34 },
  { id: "westPine", name: "West Tall Pinewood", x: -800, z: -420, r: 38 },
];

/** Landmarks the new groves must keep clear of (clearance kept from each centre, beyond the grove radius). */
export const GROVE_KEEPOUTS: { id: string; x: number; z: number; r: number }[] = [
  { id: "oakstead", x: VX, z: VZ, r: VR + 20 },
  { id: "castle", x: 0, z: KEEP_Z, r: 120 },
  { id: "ranch", x: RANCH.x, z: RANCH.z, r: 60 },
  { id: "cornMaze", x: OLD_MAZE_FARM.x, z: OLD_MAZE_FARM.z, r: CORN_MAZE_AREA_RADIUS + 12 },
  { id: "darkWoods", x: WOODS_AT.x, z: WOODS_AT.z, r: WOODS_R + 10 },
  { id: "hush", x: HUSH.x, z: HUSH.z, r: 50 },
  { id: "forgot", x: FORGOT.x, z: FORGOT.z, r: 50 },
  ...WAYSTONES.map((w) => ({ id: "waystone:" + w.id, x: w.x, z: w.z, r: 45 })),
  ...SITES.map((s) => ({ id: "site:" + s.id, x: s.x, z: s.z, r: 50 })),
];

/** Keep-out hits for one grove (empty = clear). */
export function groveKeepoutHits(g: Grove108): string[] {
  return GROVE_KEEPOUTS.filter((k) => Math.hypot(k.x - g.x, k.z - g.z) < k.r + g.r).map((k) => k.id);
}

export type TallTree108 = { grove: string; x: number; y: number; z: number; s: number; sy: number; ry: number; tint: string; r: number };

/** Regular meadow pines are ~7-9 m; these are ~15-21 m tall. */
export const TALL_TREE_MIN_H = 14.5;
const TALL_TINTS = ["#3f7a4c", "#376e45", "#4a8450", "#33663f"];

function plantOk(x: number, z: number) {
  if (pathU(x, z) > 0.14) return false;
  if (standingInWater(x, z)) return false;
  const y = heightAt(x, z);
  if (y < 0.6) return false;
  const sl = Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2));
  return sl < 3.4;
}

let treeCache: TallTree108[] | null = null;
/** All tall dark-green trees of the new groves (deterministic). */
export function tallGroveTrees(): TallTree108[] {
  if (treeCache) return treeCache;
  const out: TallTree108[] = [];
  TALL_GROVES.forEach((g, gi) => {
    const step = 5.2;
    let n = 0;
    for (let dx = -g.r; dx <= g.r; dx += step) {
      for (let dz = -g.r; dz <= g.r; dz += step) {
        n++;
        const seed = gi * 10007 + n * 13;
        const x = g.x + dx + (hash108(seed) - 0.5) * step * 0.8;
        const z = g.z + dz + (hash108(seed + 1) - 0.5) * step * 0.8;
        const d = Math.hypot(x - g.x, z - g.z);
        if (d > g.r) continue;
        if (d > g.r * 0.72 && hash108(seed + 2) > 0.55) continue;
        if (!plantOk(x, z)) continue;
        const s = 1.15 + hash108(seed + 3) * 0.35;
        const sy = 1.95 + hash108(seed + 4) * 0.75;
        out.push({ grove: g.id, x, y: heightAt(x, z) - 0.1, z, s, sy, ry: hash108(seed + 5) * 6.28, tint: TALL_TINTS[n % TALL_TINTS.length]!, r: 0.55 * s });
      }
    }
  });
  treeCache = out;
  return out;
}

// ---------------------------------------------------------------- woods shade

export type WoodDisc = { id: string; x: number; z: number; r: number };

/** Existing woods (dark woods by the pond, Hush Wood, Forgotten Wood, Veil, the home-wood pocket) + the new groves. */
export const WOOD_DISCS: readonly WoodDisc[] = [
  { id: "darkWoods", x: WOODS_AT.x, z: WOODS_AT.z, r: WOODS_R },
  { id: "hush", x: HUSH.x, z: HUSH.z, r: 40 },
  { id: "forgot", x: FORGOT.x, z: FORGOT.z, r: 38 },
  { id: "veil", x: VEIL.x, z: VEIL.z, r: VEIL.r },
  { id: "homeWood", x: TREE_HOME.x - 2, z: TREE_HOME.z + 5, r: 22 },
  ...TALL_GROVES.map((g) => ({ id: g.id, x: g.x, z: g.z, r: g.r })),
];

/** 0 in the open, 1 deep inside any woods. Soft edges over the outer part of each wood. */
export function woodsShadeAt(x: number, z: number): number {
  let w = 0;
  for (const d of WOOD_DISCS) w = Math.max(w, disc(x, z, d.x, d.z, d.r * 0.62, d.r + 8));
  w = Math.max(w, climateAt(x, z).forest * 0.9);
  return Math.max(0, Math.min(1, w));
}

type Col = { lerp(c: never, t: number): unknown; set(s: string): unknown };
export type ShadeGrade108 = { sun: number; amb: number; hemi: number; fogNear: number; fogFar: number };

let shadeCur = 0;
let shadeLast = 0;
/** Eased shade that follows the hero (~1.2 s), so walking under the trees fades in, never pops. */
export function woodsShadeEase(x: number, z: number, snap = false): number {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const dt = Math.min(0.5, Math.max(0, (now - shadeLast) / 1000));
  shadeLast = now;
  const target = woodsShadeAt(x, z);
  if (snap) shadeCur = target;
  else shadeCur += (target - shadeCur) * (1 - Math.exp(-dt / 0.45));
  return shadeCur;
}

/** Darken & cool the local lighting inside woods. Colours are THREE.Color-like. */
export function woodsShadeGrade(w: number, dayK: number, fog: Col, sun: Col, sky: Col, gnd: Col, bg: Col, tmp: Col): ShadeGrade108 {
  if (w <= 0.002) return { sun: 1, amb: 0, hemi: 1, fogNear: 1, fogFar: 1 };
  tmp.set(dayK > 0.5 ? "#6f8f7c" : "#1d2c2e");
  fog.lerp(tmp as never, 0.5 * w);
  tmp.set("#bcd8c4");
  sun.lerp(tmp as never, 0.35 * w);
  tmp.set("#7fa08c");
  sky.lerp(tmp as never, 0.45 * w);
  tmp.set("#1f3a28");
  gnd.lerp(tmp as never, 0.5 * w);
  tmp.set(dayK > 0.5 ? "#7d9a88" : "#1a282a");
  bg.lerp(tmp as never, 0.4 * w);
  return { sun: 1 - 0.42 * w, amb: -0.1 * w, hemi: 1 - 0.3 * w, fogNear: 1 - 0.35 * w, fogFar: 1 - 0.38 * w };
}

// ---------------------------------------------------------------- region moods

export type MoodId = "meadow" | "woods" | "farm" | "desert" | "snow" | "coast" | "town" | "castle";
export type RegionMood = {
  id: MoodId;
  name: string;
  fog: string;
  sky: string;
  sun: string;
  ground: string;
  light: number;
  fogFar: number;
};

export const REGION_MOODS: Record<MoodId, RegionMood> = {
  meadow: { id: "meadow", name: "Sunny open meadow", fog: "#e8f0d8", sky: "#bfe2ff", sun: "#fff1cc", ground: "#7faa48", light: 1.06, fogFar: 1.08 },
  woods: { id: "woods", name: "Dark tall woods", fog: "#6f8a78", sky: "#8fb09a", sun: "#c6dcc4", ground: "#24402c", light: 0.78, fogFar: 0.7 },
  farm: { id: "farm", name: "Golden farmland", fog: "#f2e2a8", sky: "#cfe6f4", sun: "#ffd98a", ground: "#a8903c", light: 1.05, fogFar: 1.0 },
  desert: { id: "desert", name: "Desert & canyon", fog: "#f0d2a0", sky: "#cfe0ee", sun: "#ffd49a", ground: "#b08050", light: 1.08, fogFar: 1.1 },
  snow: { id: "snow", name: "Snow & mountain", fog: "#dfeaf6", sky: "#d4e6f8", sun: "#e8f0ff", ground: "#9fb4c8", light: 1.0, fogFar: 0.92 },
  coast: { id: "coast", name: "Lakes & coast", fog: "#cfe6ee", sky: "#b8dcf4", sun: "#f4f6e8", ground: "#6a9aa0", light: 1.02, fogFar: 1.12 },
  town: { id: "town", name: "Town", fog: "#f0dcb4", sky: "#c8e2f6", sun: "#ffdca0", ground: "#8a7448", light: 1.03, fogFar: 1.0 },
  castle: { id: "castle", name: "Castle", fog: "#d6e0ee", sky: "#c2d8f0", sun: "#f6ecd8", ground: "#7a8290", light: 1.02, fogFar: 1.15 },
};

export const MOOD_IDS = Object.keys(REGION_MOODS) as MoodId[];

/** Raw mood weights at a point (sum to 1). */
export function regionMoodAt(x: number, z: number): Record<MoodId, number> {
  const c = climateAt(x, z) as ReturnType<typeof climateAt> & { mount?: number };
  const w: Record<MoodId, number> = { meadow: 0, woods: 0, farm: 0, desert: 0, snow: 0, coast: 0, town: 0, castle: 0 };
  w.woods = woodsShadeAt(x, z);
  w.farm = Math.max(disc(x, z, RANCH.x, RANCH.z, 55, 120), disc(x, z, OLD_MAZE_FARM.x, OLD_MAZE_FARM.z, 60, 125)) * (1 - w.woods);
  w.desert = Math.max(c.desert, disc(x, z, 978, 477, 120, 260)) * (1 - w.woods);
  w.snow = c.snow * (1 - w.woods);
  const q = coastQ(x, z);
  w.coast = Math.max(sm(0.8, 0.96, q) * (1 - sm(1.04, 1.12, q)), disc(x, z, 268, -448, 24, 70), disc(x, z, -104, -176, 16, 50)) * (1 - w.woods);
  w.town = disc(x, z, VX, VZ, VR * 0.8, VR + 40) * (1 - w.woods);
  w.castle = disc(x, z, 0, KEEP_Z, 70, 150) * (1 - w.woods);
  const taken = Math.min(1, w.woods + w.farm + w.desert + w.snow + w.coast + w.town + w.castle);
  w.meadow = 1 - taken;
  const sum = MOOD_IDS.reduce((a, k) => a + w[k], 0) || 1;
  for (const k of MOOD_IDS) w[k] /= sum;
  return w;
}

const moodCur = Object.fromEntries(MOOD_IDS.map((k) => [k, k === "meadow" ? 1 : 0])) as Record<MoodId, number>;
let moodLast = 0;
/** Eased mood weights (~2 s) so regions blend smoothly as the hero travels. */
export function regionMoodEase(x: number, z: number, snap = false): Record<MoodId, number> {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const dt = Math.min(0.5, Math.max(0, (now - moodLast) / 1000));
  moodLast = now;
  const t = regionMoodAt(x, z);
  const k = snap ? 1 : 1 - Math.exp(-dt / 0.8);
  for (const id of MOOD_IDS) moodCur[id] += (t[id] - moodCur[id]) * k;
  return moodCur;
}

const hexRGB = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** Weighted blend of the mood table: the tint the region mood nudges the air toward. */
export function moodBlend(w: Record<MoodId, number>): { fog: string; sky: string; sun: string; ground: string; light: number; fogFar: number } {
  const acc = { fog: [0, 0, 0], sky: [0, 0, 0], sun: [0, 0, 0], ground: [0, 0, 0] };
  let light = 0, fogFar = 0;
  for (const id of MOOD_IDS) {
    const m = REGION_MOODS[id];
    for (const key of ["fog", "sky", "sun", "ground"] as const) {
      const c = hexRGB(m[key]);
      for (let i = 0; i < 3; i++) acc[key][i]! += c[i]! * w[id];
    }
    light += m.light * w[id];
    fogFar += m.fogFar * w[id];
  }
  return {
    fog: toHex(acc.fog[0]!, acc.fog[1]!, acc.fog[2]!),
    sky: toHex(acc.sky[0]!, acc.sky[1]!, acc.sky[2]!),
    sun: toHex(acc.sun[0]!, acc.sun[1]!, acc.sun[2]!),
    ground: toHex(acc.ground[0]!, acc.ground[1]!, acc.ground[2]!),
    light,
    fogFar,
  };
}

/** Nudge fog / sky / sun / ground toward the blended region mood (gentle, day-weighted). */
export function regionMoodGrade(w: Record<MoodId, number>, dayK: number, fog: Col, sun: Col, sky: Col, gnd: Col, bg: Col, tmp: Col) {
  const m = moodBlend(w);
  const k = 0.22 * (0.35 + 0.65 * dayK);
  tmp.set(m.fog);
  fog.lerp(tmp as never, k);
  tmp.set(m.sky);
  bg.lerp(tmp as never, k * 0.8);
  sky.lerp(tmp as never, k * 0.6);
  tmp.set(m.sun);
  sun.lerp(tmp as never, k);
  tmp.set(m.ground);
  gnd.lerp(tmp as never, k);
  const light = 1 + (m.light - 1) * (0.4 + 0.6 * dayK);
  return { sun: light, amb: (m.light - 1) * 0.3, fogFar: 1 + (m.fogFar - 1) * 0.6 };
}

// ---------------------------------------------------------------- fireflies

export const FIREFLY_COLLECTIBLE_SHARE = 0.3;
export const FIREFLIES_PER_GROVE = 10;
/** Collectible fireflies a grove will give before its respawn timer refills them. */
export const FIREFLY_GROVE_CAP = 3;
export const FIREFLY_RESPAWN_S = 150;
/** Hero distance (m) at which a firefly notices and flees upward. */
export const FIREFLY_FLEE_R = 4.2;
/** Above this height over the ground a fleeing firefly is too high to catch. */
export const FIREFLY_TOO_HIGH = 3.3;
export const FIREFLY_CATCH_R = 2.3;
export const FIREFLY_RISE_SPEED = 1.35;

export type Firefly108 = {
  id: number;
  grove: string;
  hx: number;
  hz: number;
  x: number;
  y: number;
  z: number;
  phase: number;
  collectible: boolean;
  state: "hover" | "flee" | "gone" | "caught";
  back: number;
  glow: number;
};

export type GroveFireflies108 = { grove: string; flies: Firefly108[]; taken: number; refill: number; active: number; clock: number };

/** Which fireflies of a grove are the special collectible ones (~30%). */
export function groveCollectibleFlags(groveIdx: number, n = FIREFLIES_PER_GROVE): boolean[] {
  const want = Math.round(n * FIREFLY_COLLECTIBLE_SHARE);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash108(groveIdx * 97 + a * 7 + 3) - hash108(groveIdx * 97 + b * 7 + 3));
  const set = new Set(order.slice(0, want));
  return Array.from({ length: n }, (_, i) => set.has(i));
}

export function makeGroveFireflies(g: Grove108, groveIdx: number): GroveFireflies108 {
  const flags = groveCollectibleFlags(groveIdx);
  const flies: Firefly108[] = flags.map((c, i) => {
    const a = hash108(groveIdx * 31 + i * 5 + 1) * 6.28;
    const r = Math.sqrt(hash108(groveIdx * 17 + i * 3 + 2)) * g.r * 0.75;
    const hx = g.x + Math.cos(a) * r, hz = g.z + Math.sin(a) * r;
    return {
      id: groveIdx * 100 + i, grove: g.id, hx, hz, x: hx, z: hz,
      y: heightAt(hx, hz) + 1.1 + hash108(i + groveIdx) * 0.8,
      phase: hash108(i * 11 + groveIdx * 3) * 6.28, collectible: c, state: "hover", back: 0, glow: 1,
    };
  });
  return { grove: g.id, flies, taken: 0, refill: 0, active: 1, clock: hash108(groveIdx + 9) * 40 };
}

/** Intermittent: each grove's fireflies are out for ~55 s, then rest for ~25 s (staggered per grove). */
export function firefliesOut(clock: number): boolean {
  return clock % 80 < 55;
}

export type HeroAt = { x: number; y: number; z: number };

/**
 * Step one grove's fireflies. Returns the ids caught this step (collectible only).
 * `catchPressed` = the action / pickup button was pressed; `touch` = the hero touched / jumped into one.
 */
export function stepGroveFireflies(G: GroveFireflies108, dt: number, hero: HeroAt, catchPressed: boolean, touch = false): number[] {
  const caught: number[] = [];
  G.clock += dt;
  const out = firefliesOut(G.clock);
  G.active += ((out ? 1 : 0) - G.active) * Math.min(1, dt * 1.5);
  if (G.taken >= FIREFLY_GROVE_CAP) {
    G.refill -= dt;
    if (G.refill <= 0) {
      G.taken = 0;
      G.refill = 0;
    }
  }
  for (const f of G.flies) {
    const ground = heightAt(f.hx, f.hz);
    f.phase += dt;
    if (f.state === "gone" || f.state === "caught") {
      f.back -= dt;
      f.glow = Math.max(0, f.glow - dt * 2);
      if (f.back <= 0 && (!f.collectible || G.taken < FIREFLY_GROVE_CAP)) {
        f.state = "hover";
        f.x = f.hx;
        f.z = f.hz;
        f.y = ground + 1.2;
      }
      continue;
    }
    f.glow += (G.active - f.glow) * Math.min(1, dt * 2);
    const d = Math.hypot(hero.x - f.x, hero.z - f.z);
    if (f.state === "hover") {
      f.x = f.hx + Math.sin(f.phase * 0.7 + f.id) * 1.1;
      f.z = f.hz + Math.cos(f.phase * 0.53 + f.id * 2) * 1.1;
      const hoverY = ground + 1.15 + Math.sin(f.phase * 1.6) * 0.25;
      f.y += (hoverY - f.y) * Math.min(1, dt * 2);
      if (d < FIREFLY_FLEE_R && G.active > 0.3) f.state = "flee";
    } else if (f.state === "flee") {
      f.y += FIREFLY_RISE_SPEED * dt * (f.collectible ? 0.85 : 1.15);
      const away = Math.max(0.001, d);
      f.x += ((f.x - hero.x) / away) * 0.9 * dt;
      f.z += ((f.z - hero.z) / away) * 0.9 * dt;
      f.x += Math.sin(f.phase * 5) * 0.3 * dt;
      if (f.y - ground > 11) {
        f.state = "gone";
        f.back = 18;
      } else if (d > FIREFLY_FLEE_R * 2.6) {
        f.state = "hover";
      }
    }
    if (f.collectible && (f.state === "hover" || f.state === "flee") && G.active > 0.3 && G.taken < FIREFLY_GROVE_CAP) {
      if (fireflyCatchable(f, hero) && (catchPressed || touch)) {
        f.state = "caught";
        f.back = FIREFLY_RESPAWN_S;
        G.taken++;
        if (G.taken >= FIREFLY_GROVE_CAP) G.refill = FIREFLY_RESPAWN_S;
        caught.push(f.id);
      }
    }
  }
  return caught;
}

/** Within reach and not yet too high. */
export function fireflyCatchable(f: Firefly108, hero: HeroAt): boolean {
  if (!f.collectible || f.state === "gone" || f.state === "caught") return false;
  const ground = heightAt(f.hx, f.hz);
  if (f.y - ground > FIREFLY_TOO_HIGH) return false;
  const d = Math.hypot(hero.x - f.x, hero.z - f.z);
  if (d > FIREFLY_CATCH_R) return false;
  return f.y - hero.y < 2.7 && hero.y - f.y < 1.2;
}
