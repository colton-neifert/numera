/**
 * Run 470 RUSTBACKS: data for Payton's six soldier kinds (concept sheet: Rustbacks, Thornkin, Cinderjaws, Dune Jackals,
 * Frostmaws, Hollow Knights). Phase 1 builds the Rustbacks; the brain (soldierBrain.ts), the camp component
 * (Soldiers.tsx), the awareness meter, the swipe trail and the crumble-to-dust death are kind-agnostic, so a new kind
 * is one SOLDIER_KINDS entry + a model builder + its camps.
 * Pure data, no three.js (tested in scripts/rustbacks-470.test.mjs).
 */
import type { FoeWeaponId, SoldierKindId } from "./foeWeapons";

export type { SoldierKindId } from "./foeWeapons";

/** 1 ft in metres; Payton thinks in feet ("see you from about 20 ft"). */
export const FT = 0.3048;

export type SoldierKind = {
  id: SoldierKindId;
  name: string;
  /** First-meeting tip (teaches how to fight it). */
  tip: string;
  /** Sword hits to defeat at tier 0. */
  hp: number;
  /** Hero damage per landed swing, in quarter hearts, at tier 0 (Payton: about 5-6 hearts). */
  dmg: number;
  /** Awake sight range in metres (Payton: about 20 ft), straight ahead. */
  sight: number;
  walk: number;
  run: number;
  /** Swing reach (m). */
  reach: number;
  /** Body radius (m). */
  r: number;
  /** Chance (0..1) to catch a sword cut from the front on its shield, tier 0. */
  block: number;
  /** Weapons carried by tier (one is picked per soldier). */
  weapons: FoeWeaponId[][];
  /** Shield carried by tier (the common enemy shields). */
  shields: FoeWeaponId[];
  /** Chance a defeated soldier leaves its weapon behind. */
  weaponDrop: number;
  /** Armour tint per tier (easy -> tough). */
  tiers: { armor: string; trim: string; cloth: string }[];
};

export type Tier = 0 | 1 | 2;
/** Run 477 VARIANTS: rare golden (gold-trimmed, tougher, better drops) and giant (about 1.6x, slower, harder hits, more HP). */
export type Variant = "golden" | "giant";
export const VARIANT_MUL: Record<Variant, { scale: number; hp: number; dmg: number; speed: number; reach: number; windup: number }> = {
  golden: { scale: 1.06, hp: 1.6, dmg: 3, speed: 1.05, reach: 1.0, windup: 0.95 },
  giant: { scale: 1.6, hp: 3, dmg: 8, speed: 0.72, reach: 1.45, windup: 1.3 },
};
/** Tougher tiers: more hits to defeat, a little more damage, quicker windups, better blocks. */
export const TIER_MUL: { hp: number; dmg: number; windup: number; block: number }[] = [
  { hp: 1, dmg: 0, windup: 1, block: 0 },
  { hp: 1.85, dmg: 2, windup: 0.88, block: 0.14 },
  { hp: 2.8, dmg: 4, windup: 0.78, block: 0.24 },
];

export const SOLDIER_KINDS: Partial<Record<SoldierKindId, SoldierKind>> = {
  rustback: {
    id: "rustback",
    name: "Rustback",
    tip: "Rustbacks! They hit really hard. Raise your shield when the club goes up, then strike while they wobble.",
    hp: 7,
    dmg: 20,
    sight: 20 * FT,
    walk: 1.5,
    run: 3.9,
    reach: 2.35,
    r: 0.62,
    block: 0.34,
    weapons: [["rusty_cleaver", "scrap_hammer"], ["tusk_club", "gear_axe"], ["iron_spiked_ram", "bone_harpoon"]],
    shields: ["wooden_shield", "iron_shield", "spiked_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#7a5434", trim: "#4a301c", cloth: "#a8342a" },
      { armor: "#4c5c6c", trim: "#2c3440", cloth: "#2f5f9a" },
      { armor: "#2f2523", trim: "#1a1312", cloth: "#b82e24" }, // NUM-96: dark charcoal & crimson (non-gold)
    ],
  },
  /** Run 472 THORNKIN: small quick twig goblins of the Ancient Forest. Lighter hits than Rustbacks (3-4 hearts) but faster,
   * with sharper eyes; bark shields. Tiers: spring green, autumn orange, crimson thorn. armor = bark, trim = moss, cloth = leaves. */
  thornkin: {
    id: "thornkin",
    name: "Thornkin",
    tip: "Thornkin! Small and quick. Back away when the branch goes up, then strike - they break easily.",
    hp: 5,
    dmg: 12,
    sight: 24 * FT,
    walk: 1.8,
    run: 4.4,
    reach: 2.0,
    r: 0.48,
    block: 0.22,
    weapons: [["living_branch"], ["thorn_spear", "living_branch"], ["root_hammer", "leafblade"]],
    shields: ["wooden_shield", "wooden_shield", "wooden_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#7a5a36", trim: "#4f7a2c", cloth: "#5ea83c" },
      { armor: "#5e432c", trim: "#5c6a2c", cloth: "#c45a28" },
      { armor: "#3b2826", trim: "#2f4028", cloth: "#9e2438" },
    ],
  },
  /** Run 473 CINDERJAWS: red lizard warriors of the Ember Mountains with glowing hot weapons. Heavier hitters than Thornkin
   * (4-5 hearts), sturdier, slower to spot you than Thornkin. Bow and whip (Inferno Bow, Flame Whip) wait for ranged/whip attacks.
   * Tiers: scarlet, ember orange, obsidian. armor = scales, trim = iron plates, cloth = the glow. */
  cinderjaw: {
    id: "cinderjaw",
    name: "Cinderjaw",
    tip: "Cinderjaws! Their weapons burn hot. Step away when the axe goes up, then hit them while it cools.",
    hp: 6,
    dmg: 16,
    sight: 22 * FT,
    walk: 1.6,
    run: 4.1,
    reach: 2.3,
    r: 0.55,
    block: 0.3,
    weapons: [["ember_blade", "fire_spear"], ["charred_axe", "fire_spear"], ["blazing_hammer", "charred_axe"]],
    shields: ["iron_shield", "iron_shield", "spiked_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#b8321e", trim: "#3a2a28", cloth: "#e85d22" },
      { armor: "#8f3b1e", trim: "#3b2620", cloth: "#e05828" }, // NUM-96: burnt rust (no gold/yellow)
      { armor: "#2e2630", trim: "#7a241a", cloth: "#ff3c18" },
    ],
  },
  /** Run 474 DUNE JACKALS: fast, sharp-eyed jackal raiders of the Golden Sands with curved blades and blue scarves. Light hitters
   * (3-4 hearts) that close the gap quickly. Desert Bow and Scorpion Whip wait for ranged/whip attacks.
   * Tiers: sand gold, silver-grey, midnight black. armor = fur, trim = leather vest, cloth = the blue scarf. */
  dunejackal: {
    id: "dunejackal",
    name: "Dune Jackal",
    tip: "Dune Jackals! They are fast and sneaky. Block the slash, step aside from the dash, then strike back.",
    hp: 5,
    dmg: 14,
    sight: 26 * FT,
    walk: 2.0,
    run: 4.9,
    reach: 2.1,
    r: 0.5,
    block: 0.24,
    weapons: [["sand_scimitar", "hook_blade"], ["hook_blade", "raider_spear"], ["raider_spear", "bandit_dagger"]],
    shields: ["wooden_shield", "wooden_shield", "iron_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#9c6b3b", trim: "#5c361e", cloth: "#2f6fe0" }, // NUM-96: warm desert umber (non-gold)
      { armor: "#7a7e88", trim: "#473b32", cloth: "#1d86c4" },
      { armor: "#2b2833", trim: "#5c3424", cloth: "#6a3ad8" },
    ],
  },
  /** Run 475 FROSTMAWS: walrus-men of the Frostlands in shaggy fur with ice crystals, tusks, and ice hammers. Slow but hit very hard
   * (5-6 hearts) with tusk or snowflake shields. Ice Shard Bow waits for ranged attacks.
   * Tiers: brown walrus, pale grey, deep blue. armor = fur, trim = harness / boots, cloth = ice glow. */
  frostmaw: {
    id: "frostmaw",
    name: "Frostmaw",
    tip: "Frostmaws! Big, slow and they hit hard. Raise your shield when the hammer lifts, then slip in behind it.",
    hp: 7,
    dmg: 18,
    sight: 20 * FT,
    walk: 1.4,
    run: 3.6,
    reach: 2.3,
    r: 0.62,
    block: 0.3,
    weapons: [["ice_fang", "frozen_club"], ["tusk_blade", "frost_spear"], ["glacier_hammer", "frost_spear"]],
    shields: ["wooden_shield", "iron_shield", "spiked_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#6e6258", trim: "#3e3128", cloth: "#7fd0f0" },
      { armor: "#747c84", trim: "#36404c", cloth: "#a8ecff" },
      { armor: "#39485e", trim: "#1c2636", cloth: "#4cd8ff" },
    ],
  },
  /** Run 475 HOLLOW KNIGHTS: empty living armour with a ghost-lit visor, sword and a tower shield with a cross. Steady and
   * careful: they block a lot, so strike when the sword goes up. On defeat the plates fly apart before the dust.
   * Tiers: steel, gilded, black soul. armor = plate, trim = dark edges / tabard, cloth = ghost glow. */
  hollowknight: {
    id: "hollowknight",
    name: "Hollow Knight",
    tip: "Hollow Knights! Empty armor that fights alone. They block a lot, so wait until they swing, then hit them.",
    hp: 8,
    dmg: 16,
    sight: 22 * FT,
    walk: 1.5,
    run: 3.3,
    reach: 2.4,
    r: 0.52,
    block: 0.45,
    weapons: [["knight_sword", "lance"], ["royal_halberd", "knight_sword"], ["holy_blade", "soul_mace"]],
    shields: ["tower_shield", "tower_shield", "tower_shield"],
    weaponDrop: 0.45,
    tiers: [
      { armor: "#8a96a6", trim: "#464e5c", cloth: "#58e0ff" },
      { armor: "#8a3630", trim: "#462020", cloth: "#ff6e4a" }, // NUM-96: crimson iron (non-gold)
      { armor: "#343040", trim: "#201b2c", cloth: "#b868ff" },
    ],
  },
};

export function kindOf(id: SoldierKindId): SoldierKind {
  const k = SOLDIER_KINDS[id];
  if (!k) throw new Error("soldier kind not built yet: " + id);
  return k;
}

export type Camp = {
  id: string;
  kind: SoldierKindId;
  /** Campfire centre. */
  x: number;
  z: number;
  /** One tier per soldier (4 = Payton's "groups of about 4"). */
  tiers: Tier[];
  /** Index of the soldier napping by the fire (much harder to wake), or -1. */
  sleeper: number;
  /** Lean-to / gear side (radians), kept off the seats. */
  tentA: number;
  /** Run 477: variant per soldier (null = normal). */
  variants?: (Variant | null)[];
};

/** Payton: "a moderate distance" from home before a chaser gives up and walks back. Run 515 (Kal t1438u): "really, really far" (was 26 m). */
export const LEASH_R = 80;
/** Teammates within this of an alerted soldier join in. */
export const CALL_R = 18;
/** Seats sit this far from the fire. */
export const SEAT_R = 2.25;

/**
 * Sun Meadow camps (the open meadow between Oakstead and the castle field), far from the spawn and the town, off the
 * long-grass patches and landmarks. Easy camp nearest the road, toughest out east.
 */
export const CAMPS: Camp[] = [
  { id: "rb1", kind: "rustback", x: 104, z: -22, tiers: [0, 0, 0, 1], sleeper: 2, tentA: 2.4 },
  { id: "rb2", kind: "rustback", x: 114, z: -94, tiers: [0, 1, 0, 1], sleeper: 1, tentA: -0.7 },
  // NUM-165 stage 2: a small pair of Rustbacks camped just north of the Oakstead hill; sometimes one wanders up to the
  // village edge so villagers have an enemy to react to. Two weak soldiers, never a swarm.
  { id: "vp1", kind: "rustback", x: 120, z: -225, tiers: [0, 0], sleeper: -1, tentA: 0.4 },
  { id: "rb3", kind: "rustback", x: 150, z: -36, tiers: [1, 2, 1, 2], sleeper: 3, tentA: 0.9 },
  // Run 472 THORNKIN: Ancient Forest camps, west of town near the old trees (kept off the hidden woods)
  { id: "tk1", kind: "thornkin", x: -138, z: -54, tiers: [0, 0, 1, 0], sleeper: 3, tentA: 1.9 },
  { id: "tk2", kind: "thornkin", x: -180, z: -96, tiers: [1, 2, 1, 0], sleeper: 0, tentA: -1.2 },
  // Run 473 CINDERJAW: Ember Mountains (island, NW of the Ember Peak waystone), flat dry rock well off the lava pools
  { id: "cj1", kind: "cinderjaw", x: -724, z: 832, tiers: [0, 0, 1, 0], sleeper: 2, tentA: 0.5 },
  { id: "cj2", kind: "cinderjaw", x: -572, z: 808, tiers: [1, 2, 1, 2], sleeper: 0, tentA: 2.6 },
  // Run 474 DUNE JACKAL: Golden Sands (Sunny Dunes, east), the flattest dry spots 80-95 m from the waystone
  { id: "dj1", kind: "dunejackal", x: 956, z: -384, tiers: [0, 0, 1, 0], sleeper: 1, tentA: 0.4 },
  { id: "dj2", kind: "dunejackal", x: 964, z: -492, tiers: [1, 2, 1, 0], sleeper: 3, tentA: 3.5 },
  // Run 475 FROSTMAW: the snowy north peaks (snow weather centre 120,1060, flat spots at full snow); HOLLOW KNIGHT: the gloomy Rainy Marsh (no Shadowlands zone exists yet), flat dry puddle-free ground south of the Rainy Marsh waystone, far from the castle
  { id: "fm1", kind: "frostmaw", x: 240, z: 880, tiers: [0, 0, 1, 0], sleeper: 2, tentA: 0.6 },
  { id: "fm2", kind: "frostmaw", x: 222, z: 812, tiers: [1, 2, 1, 2], sleeper: 0, tentA: 2.9 },
  { id: "hk1", kind: "hollowknight", x: 40, z: -1380, tiers: [0, 0, 1, 0], sleeper: 1, tentA: 1.2 },
  { id: "hk2", kind: "hollowknight", x: 104, z: -1408, tiers: [1, 2, 1, 2], sleeper: 3, tentA: -0.8 },
  // Run 477 VARIANTS: one rare golden per kind in a small camp away from the starter meadow; giants get their own camp of three
  { id: "rbg", kind: "rustback", x: 168, z: -78, tiers: [1, 2, 1], sleeper: -1, tentA: 1.5, variants: [null, "golden", null] },
  { id: "tkg", kind: "thornkin", x: -198, z: -74, tiers: [1, 1, 2], sleeper: -1, tentA: -0.4, variants: ["golden", null, null] },
  { id: "cjg", kind: "cinderjaw", x: -674, z: 814, tiers: [1, 2, 1], sleeper: -1, tentA: 2.0, variants: [null, "golden", null] },
  { id: "djg", kind: "dunejackal", x: 1030, z: -440, tiers: [1, 1, 2], sleeper: -1, tentA: 0.9, variants: [null, null, "golden"] },
  { id: "fmg", kind: "frostmaw", x: 290, z: 850, tiers: [1, 2, 1], sleeper: -1, tentA: 2.2, variants: [null, "golden", null] },
  { id: "hkg", kind: "hollowknight", x: 70, z: -1450, tiers: [1, 2, 1], sleeper: -1, tentA: -1.6, variants: ["golden", null, null] },
  { id: "rbG", kind: "rustback", x: 196, z: -20, tiers: [2, 2, 2], sleeper: -1, tentA: 0.3, variants: ["giant", "giant", "giant"] },
  { id: "tkG", kind: "thornkin", x: -272, z: -122, tiers: [2, 2, 2], sleeper: -1, tentA: 1.1, variants: ["giant", "giant", "giant"] },
  { id: "cjG", kind: "cinderjaw", x: -742, z: 726, tiers: [2, 2, 2], sleeper: -1, tentA: 2.8, variants: ["giant", "giant", "giant"] },
  { id: "djG", kind: "dunejackal", x: 900, z: -450, tiers: [2, 2, 2], sleeper: -1, tentA: 1.7, variants: ["giant", "giant", "giant"] },
  { id: "fmG", kind: "frostmaw", x: 226, z: 1108, tiers: [2, 2, 2], sleeper: -1, tentA: 0.2, variants: ["giant", "giant", "giant"] },
  { id: "hkG", kind: "hollowknight", x: 6, z: -1440, tiers: [2, 2, 2], sleeper: -1, tentA: 2.5, variants: ["giant", "giant", "giant"] },
];
