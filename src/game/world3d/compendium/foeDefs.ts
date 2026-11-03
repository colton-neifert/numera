/**
 * Run 177 COMPENDIUM: Payton's "Numeria Enemy Compendium" foes (docs/enemy-compendium.md). Original names only.
 * Pure data, shared by the brain (foeBrain.ts), the models (foeModels.tsx) and the tests.
 */
export type FoeAi = "charger" | "flyer" | "brute" | "biter" | "hopper";
export type SpeciesId = "tuskrump" | "flitwing" | "frostwing" | "cinderwing" | "grubgob" | "snapvine" | "hopplegs" | "emberhop";
export type DropKind = "coin" | "heart" | "seed" | "arrow";

export type Species = {
  id: SpeciesId;
  name: string;
  /** Sheet card (concept-sheet label) this foe comes from; for the compendium only, never shown in game. */
  card: string;
  ai: FoeAi;
  hp: number;
  /** Hero damage per hit (quarter hearts). */
  dmg: number;
  /** Notice range (m). */
  sight: number;
  /** Move speed (m/s). */
  speed: number;
  /** Body radius (m) for hits and pushes. */
  r: number;
  /** Visual scale. */
  scale: number;
  /** In-game hint shown the first time you meet one (teaches the weakness). */
  tip: string;
  /** [kind, n, weight] drop table; one roll on defeat. */
  drops: [DropKind | "none", number, number][];
  /** What the defeat poof looks like. */
  poof: "dust" | "leaf" | "ash" | "frost" | "spark";
};

export const SPECIES: Record<SpeciesId, Species> = {
  tuskrump: {
    id: "tuskrump", name: "Tuskrump", card: "Wild Boar", ai: "charger", hp: 4, dmg: 4, sight: 15, speed: 10.5, r: 0.95, scale: 1,
    tip: "Tuskrump! It charges straight. Step aside or raise your shield, then cut it while it's dizzy.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["coin", 1, 2]], poof: "dust",
  },
  flitwing: {
    id: "flitwing", name: "Flitwing", card: "Keese", ai: "flyer", hp: 1, dmg: 2, sight: 12, speed: 4.6, r: 0.55, scale: 1,
    tip: "Flitwing! One cut, or a slingshot seed, knocks it out of the air.",
    drops: [["none", 0, 3], ["coin", 1, 3], ["heart", 1, 1]], poof: "dust",
  },
  frostwing: {
    id: "frostwing", name: "Frostwing", card: "Blue Keese", ai: "flyer", hp: 1, dmg: 2, sight: 12, speed: 4.2, r: 0.55, scale: 1.05,
    tip: "Frostwing! Its touch is icy and slows you. Cut it before it swoops.",
    drops: [["none", 0, 2], ["coin", 1, 3], ["heart", 1, 1]], poof: "frost",
  },
  cinderwing: {
    id: "cinderwing", name: "Cinderwing", card: "Red Keese", ai: "flyer", hp: 1, dmg: 3, sight: 13, speed: 5.4, r: 0.55, scale: 1.05,
    tip: "Cinderwing! Fast and hot. Raise your shield as it dives, then cut.",
    drops: [["none", 0, 2], ["coin", 5, 1], ["coin", 1, 2]], poof: "ash",
  },
  grubgob: {
    id: "grubgob", name: "Grubgob", card: "Bokoblin", ai: "brute", hp: 4, dmg: 4, sight: 13, speed: 2.7, r: 0.75, scale: 1,
    tip: "Grubgob! Watch its club go up. Shield the swing, then hit it while it wobbles.",
    drops: [["coin", 5, 3], ["coin", 1, 3], ["heart", 1, 2], ["seed", 5, 1]], poof: "dust",
  },
  snapvine: {
    id: "snapvine", name: "Snapvine", card: "Deku Baba", ai: "biter", hp: 2, dmg: 3, sight: 4.6, speed: 0, r: 0.8, scale: 1,
    tip: "Snapvine! It lunges to bite. Back off, then cut the stem while it's stretched out.",
    drops: [["seed", 5, 3], ["coin", 1, 2], ["heart", 1, 1]], poof: "leaf",
  },
  hopplegs: {
    id: "hopplegs", name: "Hopplegs", card: "Tektite", ai: "hopper", hp: 2, dmg: 3, sight: 15, speed: 6, r: 0.75, scale: 1,
    tip: "Hopplegs! You can't hit it in the air. Cut it right after it lands.",
    drops: [["coin", 1, 3], ["coin", 5, 1], ["heart", 1, 2]], poof: "spark",
  },
  emberhop: {
    id: "emberhop", name: "Ember Hopplegs", card: "Tektite (Red)", ai: "hopper", hp: 3, dmg: 4, sight: 17, speed: 8, r: 0.8, scale: 1.1,
    tip: "Ember Hopplegs! It jumps farther. Wait for the landing, then strike.",
    drops: [["coin", 5, 2], ["coin", 1, 2], ["heart", 1, 2]], poof: "ash",
  },
};

export type Spawn = { id: string; sp: SpeciesId; x: number; z: number; region: string };

/**
 * Where they live, in the reachable meadow overworld (inside the border ridge, centre (0,-8), 248 x 188 m).
 * Kept off the village (0,-108, r 64), the castle keep (0, 96) and the main road so Oakstead stays peaceful.
 */
export const SPAWNS: Spawn[] = [
  // Green Vale meadows, south-east and south-west of town: boars in open grass, goblin camp, biting plants at a copse.
  { id: "tusk-0", sp: "tuskrump", x: 112, z: -150, region: "Green Vale" },
  { id: "tusk-1", sp: "tuskrump", x: -128, z: -96, region: "Green Vale" },
  { id: "tusk-2", sp: "tuskrump", x: 150, z: 30, region: "Oakstead Field" },
  { id: "gob-0", sp: "grubgob", x: -150, z: 40, region: "Abandoned camp" },
  { id: "gob-1", sp: "grubgob", x: -142, z: 50, region: "Abandoned camp" },
  { id: "gob-2", sp: "grubgob", x: 170, z: -60, region: "East meadow" },
  { id: "snap-0", sp: "snapvine", x: -70, z: -168, region: "Pond copse" },
  { id: "snap-1", sp: "snapvine", x: -63, z: -172, region: "Pond copse" },
  { id: "snap-2", sp: "snapvine", x: 60, z: -176, region: "South copse" },
  { id: "snap-3", sp: "snapvine", x: -200, z: -20, region: "West woods edge" },
  // Bats: the dark west woods edge and the north cliffs (blue = cold north, red = by the hot springs / east crags).
  { id: "bat-0", sp: "flitwing", x: -190, z: -40, region: "West woods edge" },
  { id: "bat-1", sp: "flitwing", x: -186, z: -30, region: "West woods edge" },
  { id: "bat-2", sp: "frostwing", x: -40, z: 150, region: "North cliffs" },
  { id: "bat-3", sp: "frostwing", x: -30, z: 156, region: "North cliffs" },
  { id: "bat-4", sp: "cinderwing", x: 196, z: 90, region: "East crags" },
  { id: "bat-5", sp: "cinderwing", x: 204, z: 82, region: "East crags" },
  // Hopplegs on the rocky rises: blue on the north-west rise, red on the east crags.
  { id: "hop-0", sp: "hopplegs", x: -112, z: 104, region: "Rocky rise" },
  { id: "hop-1", sp: "hopplegs", x: -96, z: 112, region: "Rocky rise" },
  { id: "hop-2", sp: "emberhop", x: 184, z: 104, region: "East crags" },
];
