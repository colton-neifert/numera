/**
 * Run 470 RUSTBACKS (Payton's newer "Enemy Weapons" sheet, t1381u attachment): the enemy weapon roster, one entry per
 * weapon on the sheet for all six soldier kinds plus the common enemy shields. Pure data (no three.js), shared by the
 * soldier brains (who carries what), the models (soldierWeaponModels.ts) and later the hero's gear work
 * (GEAR_BOTW_420): every entry already carries a rarity, a hero damage and a durability so a dropped weapon can become
 * real gear. The sheet has no level numbers, so bands follow its left-to-right order inside each kind's box.
 * Names are Payton's; models are our own. The sheet's golden triangle "Relic Gear" is NOT used (Nintendo mark).
 */
export type SoldierKindId = "rustback" | "thornkin" | "cinderjaw" | "dunejackal" | "frostmaw" | "hollowknight";
export type WeaponOwner = SoldierKindId | "common";

export type FoeWeaponType = "club" | "cleaver" | "mace" | "maul" | "hammer" | "axe" | "sword" | "dagger" | "spear" | "halberd" | "whip" | "bow" | "sling" | "shield";

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythical";

export type FoeWeaponId =
  | "rusty_cleaver"
  | "scrap_hammer"
  | "tusk_club"
  | "iron_spiked_ram"
  | "gear_axe"
  | "bone_harpoon"
  | "living_branch"
  | "thorn_spear"
  | "seed_sling"
  | "root_hammer"
  | "vine_whip"
  | "leafblade"
  | "ember_blade"
  | "fire_spear"
  | "charred_axe"
  | "flame_whip"
  | "blazing_hammer"
  | "inferno_bow"
  | "sand_scimitar"
  | "hook_blade"
  | "raider_spear"
  | "scorpion_whip"
  | "desert_bow"
  | "bandit_dagger"
  | "ice_fang"
  | "glacier_hammer"
  | "frost_spear"
  | "frozen_club"
  | "tusk_blade"
  | "ice_shard_bow"
  | "knight_sword"
  | "lance"
  | "royal_halberd"
  | "tower_shield"
  | "holy_blade"
  | "soul_mace"
  | "iron_shield"
  | "wooden_shield"
  | "spiked_shield"
  | "relic_shield";

export type FoeWeapon = {
  id: FoeWeaponId;
  name: string;
  owner: WeaponOwner;
  type: FoeWeaponType;
  /** Level band (Payton's rarity scale: Common 1-20 ... Mythical 100). */
  level: [number, number];
  /** Held with two hands, slow heavy swings (Payton 12/7: hammers, mauls, axes). */
  heavy: boolean;
  /** Damage when the HERO swings it (gear work); foes use their own kind/tier damage. */
  dmg: number;
  /** Hits before it breaks (gear work). */
  durability: number;
};

/** Payton's rarity tiers: Common 1-20, Uncommon 21-40, Rare 41-60, Epic 61-80, Legendary 81-99, Mythical 100. */
export function rarityOf(level: [number, number]): Rarity {
  const lo = level[0];
  if (lo >= 100) return "mythical";
  if (lo >= 81) return "legendary";
  if (lo >= 61) return "epic";
  if (lo >= 41) return "rare";
  if (lo >= 21) return "uncommon";
  return "common";
}

function w(id: FoeWeaponId, name: string, owner: WeaponOwner, type: FoeWeaponType, lo: number, hi: number, heavy = false): FoeWeapon {
  const mid = (lo + hi) / 2;
  return { id, name, owner, type, level: [lo, hi], heavy, dmg: Math.max(1, Math.round(1 + mid / 25 + (heavy ? 1 : 0))), durability: Math.round(14 + mid * 0.3 + (heavy ? 6 : 0)) };
}

export const FOE_WEAPONS: Record<FoeWeaponId, FoeWeapon> = {
  rusty_cleaver: w("rusty_cleaver", "Rusty Cleaver", "rustback", "cleaver", 1, 20),
  scrap_hammer: w("scrap_hammer", "Scrap Hammer", "rustback", "hammer", 21, 40, true),
  tusk_club: w("tusk_club", "Tusk Club", "rustback", "club", 41, 60),
  iron_spiked_ram: w("iron_spiked_ram", "Iron Spiked Ram", "rustback", "maul", 61, 80, true),
  gear_axe: w("gear_axe", "Gear Axe", "rustback", "axe", 81, 99, true),
  bone_harpoon: w("bone_harpoon", "Bone Harpoon", "rustback", "spear", 100, 100),
  living_branch: w("living_branch", "Living Branch", "thornkin", "club", 1, 20),
  thorn_spear: w("thorn_spear", "Thorn Spear", "thornkin", "spear", 21, 40),
  seed_sling: w("seed_sling", "Seed Sling", "thornkin", "sling", 41, 60),
  root_hammer: w("root_hammer", "Root Hammer", "thornkin", "hammer", 61, 80, true),
  vine_whip: w("vine_whip", "Vine Whip", "thornkin", "whip", 81, 99),
  leafblade: w("leafblade", "Leafblade", "thornkin", "sword", 100, 100),
  ember_blade: w("ember_blade", "Ember Blade", "cinderjaw", "sword", 1, 20),
  fire_spear: w("fire_spear", "Fire Spear", "cinderjaw", "spear", 21, 40),
  charred_axe: w("charred_axe", "Charred Axe", "cinderjaw", "axe", 41, 60, true),
  flame_whip: w("flame_whip", "Flame Whip", "cinderjaw", "whip", 61, 80),
  blazing_hammer: w("blazing_hammer", "Blazing Hammer", "cinderjaw", "hammer", 81, 99, true),
  inferno_bow: w("inferno_bow", "Inferno Bow", "cinderjaw", "bow", 100, 100),
  sand_scimitar: w("sand_scimitar", "Sand Scimitar", "dunejackal", "sword", 1, 20),
  hook_blade: w("hook_blade", "Hook Blade", "dunejackal", "sword", 21, 40),
  raider_spear: w("raider_spear", "Raider Spear", "dunejackal", "spear", 41, 60),
  scorpion_whip: w("scorpion_whip", "Scorpion Whip", "dunejackal", "whip", 61, 80),
  desert_bow: w("desert_bow", "Desert Bow", "dunejackal", "bow", 81, 99),
  bandit_dagger: w("bandit_dagger", "Bandit Dagger", "dunejackal", "dagger", 100, 100),
  ice_fang: w("ice_fang", "Ice Fang", "frostmaw", "dagger", 1, 20),
  glacier_hammer: w("glacier_hammer", "Glacier Hammer", "frostmaw", "hammer", 21, 40, true),
  frost_spear: w("frost_spear", "Frost Spear", "frostmaw", "spear", 41, 60),
  frozen_club: w("frozen_club", "Frozen Club", "frostmaw", "club", 61, 80, true),
  tusk_blade: w("tusk_blade", "Tusk Blade", "frostmaw", "sword", 81, 99),
  ice_shard_bow: w("ice_shard_bow", "Ice Shard Bow", "frostmaw", "bow", 100, 100),
  knight_sword: w("knight_sword", "Knight Sword", "hollowknight", "sword", 1, 20),
  lance: w("lance", "Lance", "hollowknight", "spear", 21, 40),
  royal_halberd: w("royal_halberd", "Royal Halberd", "hollowknight", "halberd", 41, 60, true),
  tower_shield: w("tower_shield", "Tower Shield", "hollowknight", "shield", 61, 80),
  holy_blade: w("holy_blade", "Holy Blade", "hollowknight", "sword", 81, 99),
  soul_mace: w("soul_mace", "Soul Mace", "hollowknight", "mace", 100, 100),
  iron_shield: w("iron_shield", "Iron Shield", "common", "shield", 1, 20),
  wooden_shield: w("wooden_shield", "Wooden Shield", "common", "shield", 21, 40),
  spiked_shield: w("spiked_shield", "Spiked Shield", "common", "shield", 41, 60),
  relic_shield: w("relic_shield", "Relic Shield", "common", "shield", 61, 80),
};

export function foeWeapon(id: FoeWeaponId): FoeWeapon {
  return FOE_WEAPONS[id];
}

/** Save key for a picked-up foe weapon (counted in the save's quests map until GEAR_BOTW_420 gives it a real slot). */
export const gearKey = (id: FoeWeaponId) => "gear_" + id;
