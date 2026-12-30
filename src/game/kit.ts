import { playerMaxHp, WORLD_ORDER, DEFAULT_OUTFIT, WEAPONS, OUTFITS } from "./content";
import type { OutfitId, WeaponId } from "./types";
import { SONGS } from "./songs";
import { WAYSTONES, wayKey } from "./world3d/island/waystoneRules";

/** Run 149 FRESH_START: the test kit was on for everyone, so every new file started finished (Payton's iPad opened
 * at the end of the game). It is now opt-in per device only: localStorage `numera.kit` = "1" (the Wand's "Test kit"
 * toggle). Off by default, so a new adventure is a true fresh start. */
function kitOn(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem("numera.kit") === "1";
  } catch {
    return false;
  }
}
/** Test loadout: every tool in hand (opt-in, see kitOn). */
export const TEST_ALL_GEAR = kitOn();
/** Treat the file as a finished quest so every tool, song, and jewel is already earned (opt-in, see kitOn). */
export const COMPLETE_SAVE = kitOn();

export function testGearPatch() {
  if (!TEST_ALL_GEAR) return {};
  return {
    hasSword: true,
    hasAxe: true,
    hasBow: true,
    hasShield: true,
    hasSling: false, // NUM-126: no slingshot
    hasBoom: true,
    hasBombs: false, // NUM-245: bombs are gone
    hasPole: true,
    // Run 154 KIT_AUDIT: every other has* switch in the save (types/store) too.
    hasGlider: true,
    hasHorse: true,
    hasOcarina: true,
    hasCompass: true,
    hasWaterSuit: true,
    hasHeatSuit: true,
    hasLantern: true,
    holding: "sword" as const,
    arrows: 30,
    arrowsMax: 30,
    seeds: 30,
    seedsMax: 30,
  };
}

export function completeGamePatch() {
  const xp = 4200;
  const heartsExtra = 10;
  return {
    ...testGearPatch(),
    xp,
    hp: playerMaxHp(xp, DEFAULT_OUTFIT, heartsExtra),
    coins: 680,
    coinsMax: 999,
    hasHorse: true,
    horseName: "Star",
    horseFeed: 6,
    hasOcarina: true,
    hasCompass: true,
    hasPole: true,
    wood: 24,
    houseWood: 12,
    mushrooms: 8,
    apples: 8,
    rocks: 6,
    fish: 4,
    cooked: 4,
    pantry: { banana: 4, flower: 4, bakedApple: 2, roastBanana: 2, skewer: 2, flowerTea: 2 },
    innRoom: 3,
    innBed: "plush" as const,
    songs: SONGS.map((s) => s.id),
    gems: { emerald: true, ruby: true, sapphire: true },
    gemsPlaced: ["emerald", "ruby", "sapphire"] as ("emerald" | "ruby" | "sapphire")[],
    worldsCleared: [...WORLD_ORDER],
    heartsExtra,
    heartsFrom: ["emerald", "ruby", "sapphire", "keep", "grove", "lake", "crater", "grave", "waste", "echo"],
    quests: { templePlan8: 1, ash: 5, rook: 3, mira: 2, horse: 2, mill: 2 },
    metNpcs: [
      "mira",
      "tallow",
      "nora",
      "pip",
      "nana",
      "pell",
      "cobb",
      "holt",
      "oak0",
      "oak1",
      "oak2",
      "oak3",
      "oak4",
      "oak5",
      "oak6",
      "ash",
      "dusk",
      "rook",
      "mill-man",
      "shopkeep",
      "pax",
      "tuck",
      "lila",
      "gil",
      "mae",
      "lark",
      "hal",
      "ink",
    ],
    seenItems: ["sword", "axe", "bow", "shield", "boom", "bombs", "ocarina", "compass", "pole", "horse"],
    openedChests: ["lc", "mc", "kc", "gc", "cc", "hc"],
  };
}

/** Map pins the Hud charts once found (quests.map_*). */
const MAP_PINS = ["map_balloon", "map_echo", "map_elder", "map_field", "map_gorge", "map_green", "map_horn", "map_look", "map_oldroot", "map_pale", "map_valley", "map_watch", "map_wild"];

/**
 * Run 154 KIT_AUDIT (Payton: the test kit must give EVERYTHING): items kept outside the has* switches. Applied on every
 * entry while the kit is on, and only ever raises things (never lowers caps, never wipes quest progress), so files
 * that already had the old kit catch up too: the grapple hook, a bottle holding a heart, the knives and the fire/ice
 * blades, all wands/swords and tunics, every song, every map pin, big quiver/bags/wallet, max hearts.
 */
export function kitExtrasPatch(g: {
  quests?: Record<string, number>;
  arrowsMax?: number;
  bombsMax?: number;
  seedsMax?: number;
  coinsMax?: number;
  heartsExtra?: number;
  songs?: string[];
  ownedWeapons?: string[];
  ownedOutfits?: string[];
  seenItems?: string[];
}) {
  if (!TEST_ALL_GEAR) return null;
  const q = { ...(g.quests ?? {}) };
  const atLeast = (k: string, n: number) => {
    if ((q[k] ?? 0) < n) q[k] = n;
  };
  atLeast("hook", 1);
  atLeast("tonic", 1);
  if (!q.bottleIn) q.bottleIn = 3; // filled: a heart in the bottle
  atLeast("knives", 1);
  atLeast("fireblade", 1);
  atLeast("iceblade", 1);
  // Run 155 MAGIC: the meter and the Fire Ring in the kit.
  atLeast("magic", 1);
  atLeast("skill_fire", 1);
  atLeast("skill_grow", 1);
  atLeast("skill_light", 1);
  atLeast("skill_dash", 1);
  atLeast("skill_spark", 1);
  for (const m of MAP_PINS) atLeast(m, 1);
  // NUM-204: silently wake every teleport station, including ones in previously saved kit files.
  for (const w of WAYSTONES) atLeast(wayKey(w.id), 1);
  const uniq = (a: string[] | undefined, b: string[]) => Array.from(new Set([...(a ?? []), ...b]));
  return {
    quests: q,
    arrowsMax: Math.max(g.arrowsMax ?? 0, 80),
    seedsMax: Math.max(g.seedsMax ?? 0, 50),
    coinsMax: Math.max(g.coinsMax ?? 0, 999),
    heartsExtra: Math.max(g.heartsExtra ?? 0, 10),
    songs: uniq(g.songs, SONGS.map((s) => s.id)),
    ownedWeapons: uniq(g.ownedWeapons, WEAPONS.map((w) => w.id)) as WeaponId[],
    ownedOutfits: uniq(g.ownedOutfits, OUTFITS.map((o) => o.id)) as OutfitId[],
    seenItems: uniq(g.seenItems, ["sword", "axe", "bow", "shield", "boom", "bombs", "ocarina", "compass", "pole", "horse", "hook", "bottle", "glider", "lantern", "watersuit", "heatsuit"]),
  };
}
