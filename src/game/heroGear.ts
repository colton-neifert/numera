/**
 * Run 503 HERO_GEAR (NUM-72, Kal's Dec 15 "Enemy & World Weapons" sheet): the hero's new weapons.
 * Pure rules (no three / React). Three groups:
 *  1. Enemy weapons he grabs (laid-down weapons, soldier drops) become real player weapons: the foeWeapons.ts roster
 *     (not shields, not the sling, and never the Ice Shard Bow).
 *  2. Legendary weapons with one simple power each (names from the sheet; our own models and effects).
 *  3. Bows from the sheet. Triple-shot bows fire 3 arrows: normal ones use 3 arrows, legendary ones use only 1.
 * Owned copies are counted in quests "gear_<id>" (the key Run 470 already used for pickups); the copy in use wears
 * in quests "dur_gear_<id>" (missing = full). quests.gearMelee / quests.gearBow = index+1 into GEAR_IDS of the
 * equipped one (0 = the normal swords / the normal bow). No Zelda names, symbols or art; the sheet's golden-triangle
 * "Relic Gear" is never used.
 */
import { FOE_WEAPONS, rarityOf, type FoeWeaponId, type FoeWeaponType, type Rarity } from "./world3d/soldiers/foeWeapons";
import type { WeaponModelId } from "./world3d/soldiers/soldierWeaponModels";
import { WARN_AT, type WearResult } from "./durability";

export type { Rarity };
export type GearPower =
  | "wind" // Zephyr Blade: a wind wave hits and pushes foes in front
  | "frost" // Frostheart: freezes what it hits
  | "fire" // Flameheart: sets what it hits on fire (extra burn damage)
  | "thunder" // Thunderbrand: stuns, and lightning jumps to one more foe nearby
  | "quake" // Earthshaker: a shockwave hits every foe around him
  | "life" // Lifebringer: every 3rd hit heals a heart
  | "time" // Timekeeper: slows (holds) the foe it hits and the ones near it
  | "shadow" // Shadowfang: a hit turns him unseen for a few seconds
  | "dragon" // Dragon's Bane: massive damage to dragons and big beasts
  | "star"; // Starforged Bow: magic arrows (stronger, glowing)

export type GearKind = "melee" | "bow";
export type Gear = {
  id: string;
  name: string;
  kind: GearKind;
  type: FoeWeaponType;
  rarity: Rarity;
  attack: number;
  uses: number;
  heavy: boolean;
  /** model to borrow from the soldier weapon models (foeWeapons ids + secret fallen_stick) */
  model: WeaponModelId;
  power?: GearPower;
  powerText?: string;
  /** bows: arrows per shot and arrows used per shot */
  shots?: number;
  cost?: number;
  /** glow colour for legendary models and the Backpack */
  glow?: string;
};

/** Rarity colours (Backpack border and name). */
export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#d9d9d9",
  uncommon: "#5fd35a",
  rare: "#4aa8ff",
  epic: "#b46cff",
  legendary: "#ff9a2a",
  mythical: "#ffd84a",
};
export const RARITY_NAME: Record<Rarity, string> = {
  common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythical: "Mythical",
};
/** Attack by tier (Hero's Sword = 1, Nightfall = 2), heavy weapons +0.5. */
export const RARITY_ATTACK: Record<Rarity, number> = { common: 1, uncommon: 1.5, rare: 2, epic: 2.5, legendary: 3, mythical: 3.5 };
/** Hits before it breaks, by tier (swords: 60-220). */
export const RARITY_USES: Record<Rarity, number> = { common: 40, uncommon: 55, rare: 70, epic: 90, legendary: 120, mythical: 150 };

const NOT_HERO = new Set<string>(["ice_shard_bow", "seed_sling"]);

function fromFoe(id: FoeWeaponId): Gear {
  const f = FOE_WEAPONS[id];
  const rarity = rarityOf(f.level);
  const bow = f.type === "bow";
  return {
    id, name: f.name, kind: bow ? "bow" : "melee", type: f.type, rarity,
    attack: RARITY_ATTACK[rarity] + (f.heavy ? 0.5 : 0),
    uses: RARITY_USES[rarity] + (f.heavy ? 15 : 0),
    heavy: f.heavy, model: id,
    ...(bow ? { shots: 1, cost: 1 } : {}),
  };
}

function legend(id: string, name: string, type: FoeWeaponType, model: FoeWeaponId, power: GearPower, powerText: string, glow: string, heavy = false, rarity: Rarity = "legendary"): Gear {
  return { id, name, kind: type === "bow" ? "bow" : "melee", type, rarity, attack: RARITY_ATTACK[rarity] + (heavy ? 0.5 : 0), uses: RARITY_USES[rarity] + (heavy ? 15 : 0), heavy, model, power, powerText, glow };
}
function bow(id: string, name: string, rarity: Rarity, shots: number, cost: number, model: FoeWeaponId, extra: Partial<Gear> = {}): Gear {
  return { id, name, kind: "bow", type: "bow", rarity, attack: RARITY_ATTACK[rarity], uses: RARITY_USES[rarity], heavy: false, model, shots, cost, ...extra };
}

export const LEGENDARY: Gear[] = [
  legend("zephyr_blade", "Zephyr Blade", "sword", "holy_blade", "wind", "Each swing sends a wind wave that hits and pushes enemies in front.", "#7fe0ff"),
  legend("frostheart", "Frostheart", "sword", "tusk_blade", "frost", "Freezes enemies it hits for a moment.", "#9fdcff"),
  legend("flameheart", "Flameheart", "sword", "ember_blade", "fire", "Sets enemies on fire for extra burn damage.", "#ff7a2a"),
  legend("thunderbrand", "Thunderbrand", "sword", "knight_sword", "thunder", "Stuns enemies, and lightning jumps to one more nearby.", "#ffe45a"),
  legend("earthshaker", "Earthshaker", "hammer", "glacier_hammer", "quake", "A shockwave hits every enemy close around you.", "#d8a05a", true),
  legend("lifebringer", "Lifebringer", "club", "living_branch", "life", "Every third hit heals you one heart.", "#7dff7a"),
  legend("timekeeper", "Timekeeper", "mace", "soul_mace", "time", "Slows the enemy it hits and the ones near it.", "#ffd27a"),
  legend("shadowfang", "Shadowfang", "dagger", "bandit_dagger", "shadow", "A hit makes you vanish from enemy eyes for a few seconds.", "#b47aff"),
  legend("dragons_bane", "Dragon’s Bane", "sword", "sand_scimitar", "dragon", "Massive damage to dragons and big beasts.", "#ff4a3a", false, "mythical"),
];

/** Bows from the sheet. Triple bows fire 3: normal ones use 3 arrows, legendary ones only 1. */
export const BOWS: Gear[] = [
  bow("hunter_bow", "Hunter Bow", "common", 1, 1, "desert_bow"),
  bow("ranger_bow", "Ranger Bow", "uncommon", 1, 1, "desert_bow"),
  bow("eagle_bow", "Eagle Bow", "rare", 3, 3, "desert_bow"),
  bow("swift_bow", "Swift Bow", "epic", 3, 3, "desert_bow"),
  bow("longbow", "Longbow", "legendary", 1, 1, "desert_bow"),
  bow("sky_bow", "Sky Bow", "legendary", 3, 1, "desert_bow", { glow: "#8fd8ff" }),
  bow("starforged_bow", "Starforged Bow", "legendary", 3, 1, "inferno_bow", { power: "star", powerText: "Shoots three glowing magic arrows for the cost of one.", glow: "#c8a0ff" }),
];

export const FOE_GEAR: Gear[] = (Object.keys(FOE_WEAPONS) as FoeWeaponId[])
  .filter((id) => FOE_WEAPONS[id].type !== "shield" && FOE_WEAPONS[id].type !== "sling" && !NOT_HERO.has(id))
  .map(fromFoe)
  // the sheet's legendary enemy bows are triple bows too (fire 3, use 1)
  .map((g) => (g.kind === "bow" && (g.rarity === "legendary" || g.rarity === "mythical") ? { ...g, shots: 3, cost: 1 } : g));

/** NUM-96: rare secret world weapons (only 2 fallen wooden sticks tucked beneath trees in the entire world). */
export const SECRET_GEAR: Gear[] = [
  {
    id: "fallen_stick",
    name: "Fallen Stick",
    kind: "melee",
    type: "spear",
    rarity: "common",
    attack: 0.5,
    uses: 6,
    heavy: false,
    model: "fallen_stick",
    powerText: "A rare fallen twig from under a tree. Half sword damage; snaps after 6 hits.",
  },
];

/** NUM-104 MALVERAK_AMBUSH (Kal t1762u): the disguised traveler's bow. Fires 3 arrows in a fan for the cost of 1. */
export const AMBUSH_GEAR: Gear[] = [
  bow("crimson_tri_bow", "Crimson Tri-Bow", "rare", 3, 1, "desert_bow", {
    powerText: "The ambush traveler's crimson bow. Shoots 3 arrows at once for the cost of 1.",
    glow: "#ff3a3a",
  }),
];

/** NUM-97 CORN_MAZE: Farmer Barnaby's 30-second Golden Corn Maze prize. */
export const CORN_MAZE_GEAR: Gear[] = [
  {
    id: "giant_glowing_sword",
    name: "Giant Glowing Sword",
    kind: "melee",
    type: "sword",
    rarity: "mythical",
    attack: 4,
    uses: 220,
    heavy: true,
    model: "giant_glowing_sword",
    glow: "#ffe45a",
    powerText: "Won from Farmer Barnaby's Golden Corn Maze. A huge radiant golden greatsword with wider swing reach.",
  },
];

// NUM-104 / NUM-97: new gear is ALWAYS appended at the END so saved gearMelee / gearBow indices never shift.
export const ALL_GEAR: Gear[] = [...FOE_GEAR, ...LEGENDARY, ...BOWS, ...SECRET_GEAR, ...AMBUSH_GEAR, ...CORN_MAZE_GEAR];
export const GEAR: Record<string, Gear> = Object.fromEntries(ALL_GEAR.map((g) => [g.id, g]));
export const GEAR_IDS: string[] = ALL_GEAR.map((g) => g.id);

export const isGear = (id: string | null | undefined): id is string => Boolean(id && GEAR[id]);
export const gearCountKey = (id: string) => "gear_" + id;
export const gearDurKey = (id: string) => "dur_gear_" + id;
export const gearWarnKey = (id: string) => "durwarn_gear_" + id;
export const isLegendary = (g: Gear) => Boolean(g.power) || g.rarity === "legendary" || g.rarity === "mythical";

type Q = Record<string, number> | undefined;
export const gearCount = (q: Q, id: string) => Math.max(0, q?.[gearCountKey(id)] ?? 0);
export const ownsGear = (q: Q, id: string) => isGear(id) && gearCount(q, id) > 0;

export function gearUsesLeft(q: Q, id: string): number {
  const g = GEAR[id];
  if (!g) return 0;
  const v = q?.[gearDurKey(id)];
  return v == null ? g.uses : Math.max(0, Math.min(g.uses, v));
}

/** One use of the copy in hand. On break, one copy is gone and the next copy (if any) starts fresh. */
export function wearGearOnce(q: Record<string, number>, id: string): WearResult & { copiesLeft: number } {
  const g = GEAR[id];
  const n = gearCount(q, id);
  if (!g || n <= 0) return { left: 0, warn: false, broke: false, copiesLeft: 0 };
  const left = gearUsesLeft(q, id) - 1;
  let warn = false;
  if (left <= 0) {
    q[gearCountKey(id)] = n - 1;
    q[gearDurKey(id)] = g.uses;
    q[gearWarnKey(id)] = 0;
    return { left: 0, warn: false, broke: true, copiesLeft: n - 1 };
  }
  q[gearDurKey(id)] = left;
  if (left / g.uses <= WARN_AT + 1e-9 && !(q[gearWarnKey(id)] ?? 0)) {
    q[gearWarnKey(id)] = 1;
    warn = true;
  }
  return { left, warn, broke: false, copiesLeft: n };
}

/** Add a copy (pickup, chest, drop). */
export function addGear(q: Record<string, number>, id: string, n = 1) {
  q[gearCountKey(id)] = gearCount(q, id) + n;
}

/** Equipped gear id from quests (gearMelee / gearBow), only while he still owns a copy. */
export function equippedGear(q: Q, kind: GearKind): string | null {
  const i = (q?.[kind === "melee" ? "gearMelee" : "gearBow"] ?? 0) - 1;
  const id = GEAR_IDS[i];
  return id && GEAR[id]!.kind === kind && ownsGear(q, id) ? id : null;
}
export function setEquipped(q: Record<string, number>, kind: GearKind, id: string | null) {
  q[kind === "melee" ? "gearMelee" : "gearBow"] = id ? GEAR_IDS.indexOf(id) + 1 : 0;
}

/** Owned gear of a kind, best first (rarity, then attack). */
export function ownedGear(q: Q, kind: GearKind): Gear[] {
  const order: Rarity[] = ["mythical", "legendary", "epic", "rare", "uncommon", "common"];
  return ALL_GEAR.filter((g) => g.kind === kind && ownsGear(q, g.id)).sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || b.attack - a.attack);
}

/** Quick-select: the next melee choice after cur (null = the normal swords). */
export function nextMelee(q: Q, cur: string | null): string | null {
  const list: (string | null)[] = [null, ...ownedGear(q, "melee").map((g) => g.id)];
  const i = list.indexOf(cur);
  return list[(i + 1) % list.length] ?? null;
}

/** Arrows fired and arrows used per shot for a bow (null = the normal bow). */
export function bowShot(id: string | null): { shots: number; cost: number; dmg: number } {
  const g = id ? GEAR[id] : null;
  if (!g || g.kind !== "bow") return { shots: 1, cost: 1, dmg: 1 };
  return { shots: g.shots ?? 1, cost: g.cost ?? 1, dmg: g.attack };
}
/** Spread (radians) of the side arrows of a triple shot. */
export const TRIPLE_SPREAD = 0.1;

/** Attack number shown in the Backpack ("1", "1.5"). */
export const attackText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Dragon's Bane: which foes count as dragons / big beasts. */
export const DRAGON_RE = /drag|drake|wyrm|wyvern|serpent|ashmaw|brinecoil|warden|giant|golem/i;

/** Where legendaries are found: the toughest soldier camp of each kind (lying by the fire) and chests. */
export const CAMP_LEGEND: Record<string, string> = {
  rustback: "earthshaker",
  thornkin: "lifebringer",
  cinderjaw: "flameheart",
  dunejackal: "shadowfang",
  frostmaw: "frostheart",
  hollowknight: "thunderbrand",
};
/** Rare drops: golden and giant soldiers sometimes drop one of these (one you don't have yet first). */
export const RARE_DROPS: string[] = ["zephyr_blade", "timekeeper", "dragons_bane", "sky_bow", "starforged_bow", "eagle_bow", "swift_bow", "longbow"];
export const RARE_DROP_CHANCE = { variant: 0.3, normal: 0.03 };
/** Normal bows found in chests/shops of the world (first chest rewards). */
export const STARTER_BOWS: string[] = ["hunter_bow", "ranger_bow"];

export function pickRareDrop(q: Q, u: number): string {
  const fresh = RARE_DROPS.filter((id) => !ownsGear(q, id));
  const list = fresh.length ? fresh : RARE_DROPS;
  return list[Math.min(list.length - 1, Math.floor(u * list.length))]!;
}

/** A few chests also hold a gear weapon (granted once, on top of their coins). */
export const CHEST_GEAR: Record<string, string> = {
  twc1: "hunter_bow",
  crackchest: "ranger_bow",
  twc3: "zephyr_blade",
  wg2: "sky_bow",
  fg2: "timekeeper",
  fforge: "dragons_bane",
};
