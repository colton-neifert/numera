/**
 * Run 515 VILLAGE_FADE + ENEMY_MUSIC (NUM-77, Kal t1437u): pure rules for the recorded music beds.
 * No imports and no audio nodes, so node tests can load it (scripts/village-music-77.test.mjs).
 *
 *   village: a warm village tune fades in as the hero walks toward a village and reaches full volume inside it,
 *            then fades out again as he walks away. The level follows distance (smoothstep), so it never jumps.
 *   beds:    one main bed at a time, by priority: boss > battle (enemy) > shop.
 *            Enemy music stays a few seconds after the last enemy stops chasing, so it does not flicker.
 *   mix:     the village tune and the main bed only overlap while one crossfades into the other; while a main bed
 *            plays (or is held) the village tune is silent.
 */

export type VillageSpot = { id: string; x: number; z: number; /** full volume within this distance (m) */ full: number; /** silent beyond this distance (m) */ fade: number };

/**
 * The villages on the meadow. Oakstead (the hillside town, Run 471) also covers the ranch at its foot.
 * Hearth town and Oddwick are the three-cottage hillside towns. The quiet street ("nobody lives here now") is left out,
 * and so is the old green, which is empty since Oakstead moved. The Market (castle town) is its own realm: full there.
 */
export const VILLAGE_SPOTS: VillageSpot[] = [
  { id: "oakstead", x: 140, z: -352, full: 85, fade: 175 },
  { id: "hearth", x: 66.57353272576444, z: 535.8805508137159, full: 28, fade: 90 },
  { id: "oddwick", x: -497.37293676155804, z: -210.28590484667117, full: 28, fade: 90 },
];

function smooth01(u: number) {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
}

/** 0..1 village nearness for one spot: 1 inside `full`, 0 beyond `fade`, smoothstep in between. */
export function spotLevel(d: number, full: number, fade: number) {
  if (!Number.isFinite(d)) return 0;
  if (d <= full) return 1;
  if (d >= fade) return 0;
  return smooth01((fade - d) / (fade - full));
}

export type VillageWhere = {
  x: number;
  z: number;
  /** meadow = the overworld surface; market = the castle town; other = temples, caves, other realms */
  place: "meadow" | "market" | "other";
  /** inside a house / shop interior */
  house: boolean;
};

/** 0..1: how much village music belongs here (the nearest / strongest village). */
export function villageAmount(w: VillageWhere) {
  if (w.house) return 0;
  if (w.place === "market") return 1;
  if (w.place !== "meadow") return 0;
  if (!Number.isFinite(w.x) || !Number.isFinite(w.z)) return 0;
  let best = 0;
  for (const s of VILLAGE_SPOTS) best = Math.max(best, spotLevel(Math.hypot(w.x - s.x, w.z - s.z), s.full, s.fade));
  return best;
}

/**
 * Run 551 QUIET_NIGHT (NUM-92, Kal t1520u: "there should be no music for villages when it's night time"): the village tune
 * fades out between 7:30 and 8:30 PM game time and back in between 5:30 and 6:30 AM, so night villages are peaceful.
 * Hours are the game clock (0..24). 1 = full village music, 0 = silent.
 */
export const VILLAGE_NIGHT = { outA: 19.5, outB: 20.5, inA: 5.5, inB: 6.5 };
export function villageNightLevel(hour: number) {
  if (!Number.isFinite(hour)) return 1;
  const h = ((hour % 24) + 24) % 24;
  const N = VILLAGE_NIGHT;
  if (h >= N.inB && h <= N.outA) return 1;
  if (h > N.outA && h < N.outB) return 1 - smooth01((h - N.outA) / (N.outB - N.outA));
  if (h > N.inA && h < N.inB) return smooth01((h - N.inA) / (N.inB - N.inA));
  return 0;
}

export type Bed = "boss" | "battle" | "shop" | "house" | "knee";
export type BedInput = { boss: boolean; combat: boolean; shop: boolean; house?: boolean };
export type BedState = { bed: Bed | null; lastCombatAt: number };

export const BATTLE_HOLD_MS = 3500;

export function newBedState(): BedState {
  return { bed: null, lastCombatAt: -1e9 };
}

/** Pick the main bed. Priority boss > battle > shop; battle is held BATTLE_HOLD_MS after the fight ends. */
export function stepBed(st: BedState, s: BedInput, now: number): BedState {
  if (s.combat) st.lastCombatAt = now;
  if (s.boss) st.bed = "boss";
  else if (s.combat) st.bed = "battle";
  else if (st.bed === "battle" && now - st.lastCombatAt < BATTLE_HOLD_MS) {
    /* keep the battle bed a moment after the fight, no flicker */
  } else if (s.shop) st.bed = "shop";
  else if (s.house) st.bed = "house";
  else st.bed = null;
  return st;
}

export type MixInput = {
  /** village nearness 0..1 */
  village: number;
  bed: Bed | null;
  muted: boolean;
  /** left the world (title, story reel, game over) */
  stopped: boolean;
};
export type MixTargets = {
  /** main bed that should be sounding (null = none) */
  bed: Bed | null;
  /** village tune level 0..1 (fraction of its full volume) */
  village: number;
  /** true while any recorded music plays (the wind ducks and the piano moments wait) */
  music: boolean;
};

/** Below this the village tune is treated as silent (its source is stopped). */
export const VILLAGE_EPS = 0.004;

export function mixTargets(s: MixInput): MixTargets {
  if (s.muted || s.stopped) return { bed: null, village: 0, music: false };
  const v = Number.isFinite(s.village) ? Math.max(0, Math.min(1, s.village)) : 0;
  if (s.bed) return { bed: s.bed, village: 0, music: true };
  const village = v < VILLAGE_EPS ? 0 : v;
  return { bed: null, village, music: village > 0 };
}
