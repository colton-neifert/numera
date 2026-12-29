import { HERO_OUTFITS, type HeroOutfitId } from "../heroOutfits";
import { emptyBottles } from "../world3d/ranchRules";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PANTRY, PANTRY_IDS, heartsLabel, pantryKeysOf, type PantryId } from "../pantry";
import { dishInfo, isDishId } from "../kitchen106";
import { PART_IDS, PARTS, type PartId } from "../loot";
import { PACK_COLS, PACK_SORTS, PACK_TABS, layoutGrid, moveInGrid, nextSort, padSlots, sortPackItems, stepTab, type PackDir, type PackSort, type PackTabId } from "../packTabs";
import { packPad } from "../packPad";
import type { PadAction } from "../padMap";
import { isGamepadActive } from "../padState";
import { XboxGlyph } from "./XboxGlyph";
import { sfx, setSfxMix, getSfxMix, setTalkMix, getTalkMix, setAmbMix, getAmbMix, setMuted } from "../audio";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { splitCoop, setSplitBackpack } from "../world3d/splitCoop";
import { halfViewportBox, type SplitPlayerId } from "../world3d/partnerTagRules";
import { toggleBigDaddy } from "../world3d/bigDaddy";
import { writeActive } from "../saves";
import { SONGS, completeSong } from "../songs";
import { HeartGain } from "./Hud";
import { MixBox } from "./MixBox";
import { spawnOnField } from "../world3d/field";
import { isPad, moveAxes } from "../input";
import { CLOSE_SETTINGS_EVENT, SettingsPanel } from "./SettingsPanel";
import { ControlsPage } from "./ControlsPage";
import { blowWhistle, ownsWhistle } from "../whistle";
import { ItemArt } from "./ItemArt";
import { packArtId } from "./itemIcons76";
import { PackHero } from "./PackHero";
import { playerMaxHp } from "../content";
import { NIGHTFALL_DMG, hasSecretMap } from "../world3d/lakeTreasure";
import { FRIEND_NAME, RESCUE_STEPS, foundSteps, rescueDone } from "../rescue";
import { FISH_MAX, PANTRY_MAX } from "../collectPopup";
import { equipBladeCheck, equipShieldCheck, heroShield, equipGear, putAwayGear } from "../weaponWear";
import { GEAR, RARITY_COLOR, RARITY_NAME, attackText, equippedGear, gearCount, gearUsesLeft, ownedGear, type Gear } from "../heroGear";
import { usesLeft, type BladeId } from "../durability";
import { inLastHits, shownAttack } from "../lastHits";
import { shieldUsesLeft, SHIELD_USES } from "../shieldDurability";

/**
 * Run 450 BACKPACK_PAD / Run 467 BACKPACK_BOTW (Payton: "fix the back pack to be JUST like BotW"). A full-screen dimmed pause menu:
 * category tabs across the top (Weapons, Bows & Arrows, Shields, Outfits, Materials, Food, Key Items, Gear, System), a grid of
 * square slots (5 wide, empty slots filled in dim so it looks full), the hero in the middle-left in what he has on, an info
 * panel (name, words, stats) along the bottom, hearts and rupees in the corner. A / tap on a picked square opens a little
 * action list (Equip, Hold, Eat, Drop...), Y sorts the tab, LB / RB / Q / E switch tabs, B / Esc closes. Our own art and words.
 */
const EMPTY_CLEARED: string[] = [];
const EMPTY_QUESTS: Record<string, number> = {};
const WEAPON_IDS = new Set<string>(["sword", "fire", "ice", "shiny", "nightfall", "knife", "axe", "boom", "bomb"]);
const BOW_IDS = new Set<string>(["bow", "arrows"]);
const MATERIAL_IDS = new Set<string>(["wood", "rock", "seeds", ...PART_IDS]); // NUM-126: seeds are a material now that the slingshot is gone
const KEY_IDS = new Set<string>(["key", "map", "compass", "whistle", "flute", "secretMap", "staff", "emerald", "ruby", "sapphire"]);
const OUTFIT_IDS = new Set<string>(["tunic", "waterSuit", "heatSuit", "crown", "secretSkull"]);
const FOOD_IDS = new Set<string>(["apple", "mushroom", "fish", "cooked", "bottle", "mixer", ...(PANTRY_IDS as string[])]);
/** NUM-106: new dishes ("dish:...") are foods too. */
const isFoodId = (id: string) => FOOD_IDS.has(id) || isDishId(id);
const isPantryId = (id: string) => (PANTRY_IDS as string[]).includes(id) || isDishId(id);
/** Which tab an item lives on. Rupees show in the corner instead of a square. */
function tabOf(id: string): PackTabId | "hidden" {
  if (id === "rupee") return "hidden";
  if (id.startsWith("gear-")) return GEAR[id.slice(5)]?.kind === "bow" ? "bows" : "weapons"; // Run 503 HERO_GEAR
  if (WEAPON_IDS.has(id)) return "weapons";
  if (id === "shield") return "shields";
  if (BOW_IDS.has(id)) return "bows";
  if (OUTFIT_IDS.has(id) || id.startsWith("outfit-")) return "outfits";
  if (MATERIAL_IDS.has(id)) return "materials";
  if (KEY_IDS.has(id)) return "key";
  if (isFoodId(id)) return "food";
  return "gear";
}
const TAB_ICON: Record<PackTabId, string> = {
  weapons: "sword",
  bows: "bow",
  shields: "shield",
  outfits: "tunic",
  materials: "horn",
  food: "apple",
  key: "key",
  gear: "lantern",
  system: "",
};
const EMPTY_TEXT: Record<PackTabId, string> = {
  weapons: "No weapons yet. Swords, axes, knives, boomerangs and bombs go here.",
  shields: "No shield yet. Shields go here.",
  bows: "No bow yet. Bows and arrows go here.",
  outfits: "No outfits yet. Clothes, suits and masks go here.",
  materials: "No materials yet. Fangs, horns, wood, rocks, wildflowers, herbs, acorns, pinecones and seeds go here.",
  food: "No food yet. Apples, bananas, berries, honeycomb, flowers, fish, meat, mushrooms and cooked dishes go here.",
  key: "No key items yet. Keys, maps, jewels and keepsakes go here.",
  gear: "Nothing here yet. Tools go here.",
  system: "",
};
/** Items you can throw away one at a time (never story things). */
const isDroppable = (id: string) => isFoodId(id) && id !== "mixer" && id !== "stew" && id !== "bottle" || id === "wood" || id === "rock" || (PART_IDS as readonly string[]).includes(id);
const SPARKS = [
  { x: 58, y: 26, s: 20, d: 0, c: "#fff2a8" },
  { x: 74, y: 18, s: 14, d: 90, c: "#ffd1e0" },
  { x: 84, y: 34, s: 22, d: 160, c: "#fff2a8" },
  { x: 66, y: 44, s: 12, d: 240, c: "#cfeeff" },
  { x: 80, y: 56, s: 18, d: 60, c: "#ffd1e0" },
  { x: 60, y: 62, s: 14, d: 200, c: "#fff2a8" },
  { x: 90, y: 46, s: 12, d: 320, c: "#cfeeff" },
  { x: 70, y: 70, s: 20, d: 130, c: "#fff2a8" },
];
/** Hearts each food fills (shown on its tile). */
const HEARTS: Record<string, string> = {
  apple: "+1",
  mushroom: "+1",
  fish: "+1",
  cooked: "+2",
  bottle: "All",
  ...Object.fromEntries(PANTRY_IDS.map((id) => [id, heartsLabel(PANTRY[id].hp)])),
  stew: "All",
};

export type PackId =
  | "sword"
  | "fire"
  | "ice"
  | "knife"
  | "shiny"
  | "nightfall"
  | "staff"
  | "crown"
  | "secretSkull"
  | "secretMap"
  | "mixer"
  | "shield"
  | "axe"
  | "bow"
  | "arrows"
  | "seeds"
  | "boom"
  | "bomb"
  | "pole"
  | "flute"
  | "whistle"
  | "compass"
  | "map"
  | "key"
  | "emerald"
  | "ruby"
  | "sapphire"
  | "apple"
  | "mushroom"
  | "fish"
  | "cooked"
  | "wood"
  | "rock"
  | "rupee"
  | "lantern"
  | "flippers"
  | "goggles"
  | "freeze"
  | "waterSuit"
  | "heatSuit"
  | "bottle"
  | "drinkBottle"
  | "tunic"
  | `outfit-${HeroOutfitId}`
  | `gear-${string}`
  | PantryId
  | PartId;

type PackEntry = {
  id: PackId;
  name: string;
  blurb: string;
  action: "equip" | "use" | "info";
  hold?: "sword" | "axe" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole";
  count?: number;
  max?: number;
  equipped?: boolean;
  useWhy?: string;
  /** Run 503 HERO_GEAR: rarity colour (square border and name) */
  tint?: string;
};

function gearBlurb(g: Gear): string {
  if (g.powerText) return g.powerText;
  if (g.kind === "bow") return g.shots && g.shots > 1 ? (g.cost === 1 ? "A legendary triple-shot bow: fires 3 arrows and uses only 1." : "A triple-shot bow: fires 3 arrows and uses 3.") : "A sturdy bow. Equip it, then shoot like your Hero’s Bow.";
  return g.heavy ? "Heavy and strong. Taken from an enemy." : "Taken from an enemy. Equip it to fight with it.";
}

let rememberedTab: PackTabId = "weapons";
const rememberedByTab: Partial<Record<PackTabId, PackId>> = {};


function useOwned(): PackEntry[] {
  const g = useGame();
  const holding = g.holding;
  const pad = isPad();
  const list: PackEntry[] = [];
  const mg = equippedGear(g.quests, "melee"); // Run 503: a held gear weapon replaces the swords' "equipped"
  const bg = equippedGear(g.quests, "bow");
  if (g.hasSword)
    list.push({
      id: "sword",
      name: "Hero’s Sword",
      blurb: pad ? "Equip it, then tap Sword to swing." : "Equip it, then press V to swing.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "steel",
    });
  if ((g.quests?.fireblade ?? 0) > 0)
    list.push({
      id: "fire",
      name: "Fire Sword",
      blurb: "Flames along the blade. The gray fangs in the snow hate it.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "fire",
    });
  if ((g.quests?.iceblade ?? 0) > 0)
    list.push({
      id: "ice",
      name: "Ice Sword",
      blurb: "Frost grown around the steel. Grove lizards hate the cold.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "ice",
    });
  // Run 229: the giant treasure under the lake.
  if ((g.quests?.treasureShiny ?? 0) > 0 && g.hasSword)
    list.push({
      id: "shiny",
      name: "Shiny Magic Sword",
      blurb: "From the treasure under the lake. A hit freezes an enemy for a moment.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "shiny",
    });
  if ((g.quests?.treasureNightfall ?? 0) > 0 && g.hasSword)
    list.push({
      id: "nightfall",
      name: "Nightfall",
      blurb: "A big black two-handed sword. Twice the damage, but heavy and slow, like an axe.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "nightfall",
    });
  if ((g.quests?.knives ?? 0) > 0)
    list.push({
      id: "knife",
      name: "Throwing Knives",
      blurb: pad ? "Equip them, then tap Sword. One knife flies." : "Equip them, then press V. One knife flies.",
      action: "equip",
      hold: "sword",
      equipped: !mg && holding === "sword" && live.blade === "knife",
    });
  // Run 503 HERO_GEAR: grabbed enemy weapons, legendaries and bows, best first, tinted by rarity
  for (const gg of [...ownedGear(g.quests, "melee"), ...ownedGear(g.quests, "bow")]) {
    const n = gearCount(g.quests, gg.id);
    list.push({
      id: ("gear-" + gg.id) as PackId,
      name: gg.name,
      blurb: gearBlurb(gg),
      action: "equip",
      hold: gg.kind === "bow" ? "bow" : "sword",
      ...(n > 1 ? { count: n } : {}),
      equipped: gg.kind === "bow" ? holding === "bow" && bg === gg.id : holding === "sword" && mg === gg.id,
      tint: RARITY_COLOR[gg.rarity],
    });
  }
  if (g.hasShield)
    list.push({
      id: "shield",
      name: heroShield() === "dragon" ? "Dragon-Scale Shield" : heroShield() === "metal" ? "Steel Shield" : "Hero’s Shield",
      blurb: heroShield() === "dragon" ? "Sapphire's gift: shining blue dragon scales. Blocks hits, lasts a long time, and softens the hits that get past it." : "Raises to block scratches. Equip it to keep it ready.",
      action: "equip",
      hold: "shield",
      equipped: holding === "shield" || live.shieldUp,
    });
  if (g.hasAxe)
    list.push({
      id: "axe",
      name: "Forest Axe",
      blurb: "Chop a tree three times. Chop the fallen log for wood.",
      action: "equip",
      hold: "axe",
      equipped: holding === "axe",
    });
  if (g.hasBow)
    list.push({
      id: "bow",
      name: "Hero’s Bow",
      blurb: pad ? "Lock on, then Sword to shoot." : "Lock on, then V to shoot.",
      action: "equip",
      hold: "bow",
      equipped: !bg && holding === "bow",
    });
  if (g.hasBow)
    list.push({
      id: "arrows",
      name: "Arrows",
      blurb: "For the Hero’s Bow. Cut grass if you run out.",
      action: "info",
      count: g.arrows ?? 0,
      max: g.arrowsMax ?? 30,
    });
  if (g.hasBoom)
    list.push({
      id: "boom",
      name: "Boomerang",
      blurb: pad
        ? "Sword throws it. It flies a wide circle, spinning, and comes back."
        : "V throws it. It flies a wide circle, spinning, and comes back.",
      action: "equip",
      hold: "boom",
      equipped: holding === "boom",
    });
  if (g.hasBombs)
    list.push({
      id: "bomb",
      name: "Bombs",
      // NUM-109: square bombs are infinite with a short cooldown after each blast; never a counted item.
      blurb: pad
        ? "LB takes out a square bomb, RB throws it, B drops it. LB again blows it up. As many as you like; a short wait after each blast."
        : "B takes out a square bomb, V throws it, K drops it. B again blows it up. As many as you like; a short wait after each blast.",
      action: "equip",
      hold: "bomb",
      equipped: holding === "bomb",
    });
  if ((g.quests?.tonic ?? 0) >= 1)
    list.push({
      id: "bottle",
      name: (g.quests?.tonic ?? 0) >= 2 ? "Nana’s Drink" : "Empty Bottle",
      blurb: (g.quests?.tonic ?? 0) >= 2 ? "Drink it. Every heart fills. Nana refills it for ten glimmers." : "Empty. Nana fills it for ten glimmers.",
      action: "use",
      useWhy: (g.quests?.tonic ?? 0) < 2 ? "Empty. Nana fills it for ten glimmers." : g.hp >= 999 ? "Hearts are full." : undefined,
    });
  // Run 502 RANCH (NUM-58): drink bottles from the little quests, and how many are empty.
  if ((g.quests?.drinkBottles ?? 0) > 0) {
    const n = g.quests?.drinkBottles ?? 0;
    const empty = emptyBottles(g.quests, g.pantry);
    list.push({
      id: "drinkBottle",
      name: n > 1 ? "Bottles" : "Bottle",
      blurb: empty > 0 ? empty + " empty. The rancher fills it with milk, the tea seller with tea." : "All full of drinks. Drink them to make room.",
      action: "info",
      count: n,
    });
  }
  if (g.hasPole)
    list.push({
      id: "pole",
      name: "Fishing Pole",
      blurb: "Hold it. Stand still by the pond. The line goes in. Pull when it bites.",
      action: "equip",
      hold: "pole",
      equipped: holding === "pole",
    });
  if (ownsWhistle(g.quests))
    list.push({
      id: "whistle",
      name: "Firefly Whistle",
      blurb: "One short call. Fireflies gather and light the dark, and Bramble comes running.",
      action: "use",
    });
  if (g.hasOcarina)
    list.push({
      id: "flute",
      name: "Harp",
      blurb: "Play a song you have learned. People in Oakstead teach them.",
      action: "use",
      useWhy: (g.songs ?? []).length ? undefined : "No songs yet. Talk to people.",
    });
  if (g.hasCompass)
    list.push({
      id: "compass",
      name: "Hero’s Compass",
      blurb: "White arrow is the way you face. Gold mark finds Oakstead. North stays at the top.",
      action: "info",
    });
  if (g.hasWaterSuit)
    list.push({
      id: "waterSuit",
      name: "Water Suit",
      blurb: g.wearSuit === "water" ? "Worn. You never run out of air underwater. Use to take it off." : "Use to wear it. You never run out of air underwater.",
      action: "use",
      equipped: g.wearSuit === "water",
    });
  if (g.hasHeatSuit)
    list.push({
      id: "heatSuit",
      name: "Heat Suit",
      blurb: g.wearSuit === "heat" ? "Worn. Lava heat cannot hurt you. Use to take it off." : "Use to wear it. Lava heat cannot hurt you.",
      action: "use",
      equipped: g.wearSuit === "heat",
    });
  if (g.hasLantern)
    list.push({
      id: "lantern",
      name: "Lantern",
      blurb: "Hangs on your hip. It lights up by itself in dark places.",
      action: "info",
    });
  if ((g.quests?.flippers ?? 0) >= 1)
    list.push({
      id: "flippers",
      name: "Swim Flippers",
      blurb: "You put them on by yourself in the water. Swim faster. In deep water, hold the dive button to sink to the bottom.",
      action: "info",
    });
  if ((g.quests?.goggles ?? 0) >= 1)
    list.push({
      id: "goggles",
      name: "Dark Goggles",
      blurb: "They go on by themselves in dark places. The dark gets lighter, and hidden stones show from far away.",
      action: "info",
    });
  if ((g.quests?.timeFreezer ?? 0) >= 1)
    list.push({
      id: "freeze",
      name: "Time Freezer",
      blurb: "Put it on a C button (hold a C button to pick). Press it: monsters near you freeze, and a ticking lever stops. Then it winds up again.",
      action: "info",
    });
  {
    // Run 161 SHIRT_OFF (Payton): the boy hero can take the tunic off here (villagers will have something to say).
    const canStrip = g.heroGender !== "girl" && !g.wearSuit;
    list.push({
      id: "tunic",
      name: "Hero’s Tunic",
      blurb: g.heroOutfit
        ? "In your backpack. Use the outfit you have on again to take it off."
        : g.wearSuit
        ? "Under the suit you have on. Use the suit again to take it off."
        : g.shirtOff && canStrip
          ? "In your backpack. Use it to put it back on. People in town are staring!"
          : canStrip
            ? "What you have on now. Use to take it off. Swipe on yourself to spin around and look."
            : "What you have on now. Swipe on yourself to spin around and look.",
      action: canStrip ? "use" : "info",
      equipped: !g.wearSuit && !g.shirtOff && !g.heroOutfit,
    });
  }
  // Run 158 b36 (Payton): the ten outfits, worn on the hero himself. Use one to put it on, again to take it off.
  for (const o of HERO_OUTFITS) {
    const on = g.heroOutfit === o.id;
    list.push({
      id: `outfit-${o.id}`,
      name: o.name,
      blurb: `${on ? "Worn. " : ""}${o.blurb} Protects from ${o.guards}.${on ? " Use to take it off." : " Use to wear it."}`,
      action: "use",
      equipped: on,
    });
  }
  if (hasSecretMap(g.openedChests) && (g.quests?.lakeDoorOpen ?? 0) !== 1)
    list.push({ id: "secretMap", name: "Secret Map", blurb: "Found in the sunken library. It shows a round door under the lake.", action: "info" });
  if ((g.quests?.treasureStaff ?? 0) > 0)
    list.push({ id: "staff", name: "First Wizard’s Staff", blurb: "Made by the first wizards. While it is in your pack, it slowly heals you.", action: "info" });
  if ((g.quests?.treasureCrown ?? 0) > 0) {
    const on = (g.quests?.crownOn ?? 0) === 1;
    list.push({ id: "crown", name: "Golden Crown", blurb: on ? "Worn. It just looks fancy. Use to take it off." : "It just looks fancy. Use to wear it.", action: "use", equipped: on });
  }
  // Run 432 SECRET_GUEST (Payton): the Secret Skull Mask, only from the special-guest secret.
  if ((g.quests?.secretSkull ?? 0) > 0) {
    const on = (g.quests?.secretSkullOn ?? 0) === 1;
    list.push({ id: "secretSkull", name: "Secret Skull Mask", blurb: on ? "Worn. A secret gift from Payton. Use to take it off." : "A secret gift from Payton. Use to wear it.", action: "use", equipped: on });
  }
  if (live.keys > 0)
    list.push({
      id: "key",
      name: "Small Key",
      blurb: "Opens a locked door in this place.",
      action: "info",
      count: live.keys,
    });
  if (g.gems?.emerald)
    list.push({ id: "emerald", name: "Sun Jewel", blurb: "The orange jewel. Take it to the castle altar.", action: "info" });
  if (g.gems?.ruby)
    list.push({ id: "ruby", name: "Fire Jewel", blurb: "The red jewel. Take it to the castle altar.", action: "info" });
  if (g.gems?.sapphire)
    list.push({ id: "sapphire", name: "Water Jewel", blurb: "The blue jewel. Take it to the castle altar.", action: "info" });
  if ((g.apples ?? 0) > 0)
    list.push({
      id: "apple",
      name: "Apple",
      blurb: "Eat it for one heart.",
      action: "use",
      count: g.apples,
      useWhy: g.hp >= 999 ? "Hearts are full." : undefined,
    });
  if ((g.mushrooms ?? 0) > 0)
    list.push({
      id: "mushroom",
      name: "Heart Mushroom",
      blurb: "Eat it for one heart.",
      action: "use",
      count: g.mushrooms,
    });
  if ((g.fish ?? 0) > 0)
    list.push({
      id: "fish",
      name: "Fish",
      blurb: "Eat raw for one heart, or cook it on a fire for two.",
      action: "use",
      count: g.fish,
      max: FISH_MAX,
    });
  if ((g.cooked ?? 0) > 0)
    list.push({
      id: "cooked",
      name: "Cooked Fish",
      blurb: "Eat it for two hearts.",
      action: "use",
      count: g.cooked,
    });
  for (const id of pantryKeysOf(g.pantry)) {
    const c = g.pantry?.[id] ?? 0;
    if (c > 0) list.push({ id, name: PANTRY[id].name, blurb: PANTRY[id].blurb, action: "use", count: c, max: PANTRY_MAX });
  }
  if ((g.apples ?? 0) + (g.mushrooms ?? 0) + (g.fish ?? 0) + (g.pantry?.banana ?? 0) + (g.pantry?.flower ?? 0) + (g.pantry?.meat ?? 0) > 0)
    list.push({ id: "mixer", name: "Mix Foods", blurb: "Put two or more foods together to make a new dish that fills more hearts.", action: "use" });
  for (const id of PART_IDS) {
    const c = g.parts?.[id] ?? 0;
    if (c > 0) list.push({ id, name: PARTS[id].name, blurb: PARTS[id].blurb, action: "info", count: c });
  }
  if ((g.wood ?? 0) > 0)
    list.push({
      id: "wood",
      name: "Wood",
      blurb: "Add it to the village fire at night.",
      action: "use",
      count: g.wood,
    });
  if ((g.rocks ?? 0) > 0)
    list.push({
      id: "rock",
      name: "Rocks",
      blurb: "Throw them. Sometimes a heart or a glimmer is hiding inside.",
      action: "info",
      count: g.rocks,
    });
  list.push({
    id: "rupee",
    name: "Glimmers",
    blurb: "Spend them at shops in Oakstead.",
    action: "info",
    count: g.coins,
    max: g.coinsMax ?? 100,
  });
  // NUM-126: the slingshot is gone; seeds keep their own square in Materials so the seed count stays visible.
  if ((g.seeds ?? 0) > 0)
    list.push({
      id: "seeds",
      name: "Seeds",
      blurb: "Plant them in soft garden soil, or sell them to the trader.",
      action: "info",
      count: g.seeds ?? 0,
      max: g.seedsMax ?? 20,
    });
  return list;
}

function PipTrail() {
  const cleared = useGame((s) => s.worldsCleared ?? EMPTY_CLEARED);
  const quests = useGame((s) => s.quests ?? EMPTY_QUESTS);
  const safe = rescueDone(cleared, quests);
  const n = foundSteps(cleared, quests).length;
  return (
    <p className="mt-0.5 text-xs font-semibold tracking-wide text-amber-100/90" data-testid="find-pip-pack">
      {safe ? `The Three Jewels are safe!` : `Find ${FRIEND_NAME}: ${n} / ${RESCUE_STEPS.length}`}
    </p>
  );
}

export function Backpack({ onClose, splitHalf = null }: { onClose: () => void; splitHalf?: SplitPlayerId | null }) {
  const items = useOwned();
  const holdTool = useGame((s) => s.holdTool);
  const eatApple = useGame((s) => s.eatApple);
  const eatMushroom = useGame((s) => s.eatMushroom);
  const eatFish = useGame((s) => s.eatFish);
  const eatCooked = useGame((s) => s.eatCooked);
  const songs = useGame((s) => s.songs) ?? [];
  const muted = useGame((s) => s.muted);
  const coins = useGame((s) => s.coins);
  const coinsMax = useGame((s) => s.coinsMax);
  const [mixOpen, setMixOpen] = useState(false);
  // Run 421 DECLUTTER_HUD: Controls page opened from the System tab.
  const [controlsOpen, setControlsOpen] = useState(false);
  // Run 450 BACKPACK_PAD: tab + selected square. The selection is remembered per tab (by item id, so eating the last
  // apple just moves it to the next square).
  const [tab, setTab] = useState<PackTabId>(rememberedTab);
  const [selIds, setSelIds] = useState<Partial<Record<PackTabId, PackId>>>(() => ({ ...rememberedByTab }));
  const [sorts, setSorts] = useState<Partial<Record<PackTabId, PackSort>>>({});
  const [actOpen, setActOpen] = useState(false); // the little action list (A / second tap)
  const [actIdx, setActIdx] = useState(0);
  const [note, setNote] = useState("");
  const [padOn, setPadOn] = useState(() => isGamepadActive());
  const [, bump] = useState(0);
  const [eat, setEat] = useState<{ id: PackId; gain: string; k: number } | null>(null);
  const hp = useGame((s) => s.hp);
  const maxHp = useGame((s) => playerMaxHp(s.xp, s.outfit, s.heartsExtra ?? 0));
  const eatT = useRef(0);
  const noteT = useRef(0);
  const say = (t: string) => {
    setNote(t);
    window.clearTimeout(noteT.current);
    noteT.current = window.setTimeout(() => setNote(""), 1800);
  };
  const ate = (id: PackId) => {
    try {
      sfx.munch();
    } catch {
      /* ignore */
    }
    setEat({ id, gain: HEARTS[id] ?? "", k: Date.now() });
    window.clearTimeout(eatT.current);
    eatT.current = window.setTimeout(() => setEat(null), 1800);
  };
  const [saved, setSaved] = useState(false);
  const [sfxVol, setSfxVol] = useState(getSfxMix);
  const [talkVol, setTalkVol] = useState(getTalkMix);
  const [ambVol, setAmbVol] = useState(getAmbMix);
  const onSystem = tab === "system";
  const sortMode: PackSort = sorts[tab] ?? "type";

  // The squares of the current tab, in order.
  const tabItems = useMemo(
    () => sortPackItems(items.filter((it) => tabOf(it.id) === tab), sortMode),
    [items, tab, sortMode],
  );
  const cells = useMemo(() => layoutGrid([tabItems.length], PACK_COLS), [tabItems.length]);
  const lastIdx = useRef(0);
  let selIdx = tabItems.findIndex((it) => it.id === selIds[tab]);
  if (selIdx < 0) selIdx = Math.min(lastIdx.current, Math.max(0, tabItems.length - 1));
  lastIdx.current = selIdx;
  const cur: PackEntry | undefined = onSystem ? undefined : tabItems[selIdx];

  const closePack = () => onClose();
  // NUM-196: "Watch Malverak's scene" closes the backpack so the scene can start.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const close = () => closeRef.current();
    window.addEventListener(CLOSE_SETTINGS_EVENT, close);
    return () => window.removeEventListener(CLOSE_SETTINGS_EVENT, close);
  }, []);

  useEffect(() => {
    try {
      sfx.packOpen();
    } catch {
      /* ignore */
    }
    if (splitHalf) {
      setSplitBackpack(splitHalf, true);
    } else {
      live.paused = true;
    }
    document.querySelectorAll("[data-pad-focused]").forEach((n) => n.removeAttribute("data-pad-focused"));
    return () => {
      if (splitHalf) {
        setSplitBackpack(splitHalf, false);
      } else {
        live.paused = false;
      }
      try {
        sfx.packClose();
      } catch {
        /* ignore */
      }
    };
  }, []);

  useEffect(() => {
    rememberedTab = tab;
    if (cur) rememberedByTab[tab] = cur.id;
  }, [tab, cur]);

  useEffect(() => {
    // Keep a long grid scrolled to the highlighted square.
    document.querySelector<HTMLElement>("[data-pack-sel='1']")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab, selIdx, tabItems.length]);

  useEffect(() => {
    const t = window.setInterval(() => setPadOn(isGamepadActive()), 600);
    return () => window.clearInterval(t);
  }, []);

  const tick = () => {
    try {
      sfx.menuMove();
    } catch {
      /* ignore */
    }
  };
  const select = (i: number) => {
    const it = tabItems[i];
    if (!it) return;
    setSelIds((m) => ({ ...m, [tab]: it.id }));
  };
  const move = (dir: PackDir) => {
    if (tabItems.length < 2) return;
    const to = moveInGrid(cells, selIdx, dir);
    if (to === selIdx) return;
    tick();
    select(to);
  };
  const setTabTo = (id: PackTabId) => {
    setTab(id);
    setMixOpen(false);
    setActOpen(false);
    lastIdx.current = 0;
    document.querySelectorAll("[data-pad-focused]").forEach((n) => n.removeAttribute("data-pad-focused"));
    tick();
  };
  const goTab = (dir: 1 | -1) => {
    const i = PACK_TABS.findIndex((t) => t.id === tab);
    setTabTo(PACK_TABS[stepTab(i, dir)]!.id);
  };
  const pickTab = (id: PackTabId) => {
    if (id !== tab) setTabTo(id);
  };
  // Y: sort this tab (by type, then by name, then most first); the picked item stays picked.
  const doSort = () => {
    if (onSystem || tabItems.length < 2) return;
    const nx = nextSort(sortMode);
    setSorts((m) => ({ ...m, [tab]: nx }));
    if (cur) setSelIds((m) => ({ ...m, [tab]: cur.id }));
    tick();
    say("Sorted " + (PACK_SORTS.find((s) => s.id === nx)?.label ?? ""));
  };

  const doEquip = () => {
    if (!cur?.hold) return;
    if (cur.equipped) {
      // A again takes it off (hands empty).
      if (cur.id.startsWith("gear-")) equipGear(GEAR[cur.id.slice(5)]?.kind ?? "melee", null); // Run 503
      useGame.setState({ holding: "none" });
      live.holding = "none";
      live.shieldUp = false;
      try {
        sfx.select();
      } catch {
        /* ignore */
      }
      writeActive();
      bump((n) => n + 1);
      return;
    }
    // Run 503 HERO_GEAR: equip a gear weapon / bow (it takes the sword / bow hand)
    if (cur.id.startsWith("gear-")) {
      const gg = GEAR[cur.id.slice(5)];
      if (!gg || !equipGear(gg.kind, gg.id)) {
        bump((n) => n + 1);
        return;
      }
      const hold = gg.kind === "bow" ? "bow" : "sword";
      useGame.setState({ holding: hold });
      live.holding = hold;
      live.shieldUp = false;
      try {
        sfx.equip();
      } catch {
        /* ignore */
      }
      writeActive();
      bump((n) => n + 1);
      return;
    }
    // NUM-78 EQUIP_ONE: any normal melee weapon (swords, knives, axe) puts the gear weapon away
    if (cur.hold === "sword" || cur.hold === "axe") putAwayGear("melee");
    if (cur.id === "bow") putAwayGear("bow"); // the Hero's Bow puts the gear bow away
    // Run 488 DURABILITY: a broken sword can't be equipped; a worn one shows its warning briefly.
    if (cur.hold === "shield") equipShieldCheck(); // Run 502: a worn shield shows its warning briefly
    if (cur.hold === "sword") {
      const want = cur.id === "fire" || cur.id === "ice" || cur.id === "knife" || cur.id === "shiny" || cur.id === "nightfall" ? cur.id : "steel";
      if (!equipBladeCheck(want)) {
        bump((n) => n + 1);
        return;
      }
    }
    if (cur.id === "fire") live.blade = "fire";
    else if (cur.id === "ice") live.blade = "ice";
    else if (cur.id === "knife") live.blade = "knife";
    else if (cur.id === "shiny") live.blade = "shiny";
    else if (cur.id === "nightfall") live.blade = "nightfall";
    else if (cur.hold === "sword") live.blade = "steel";
    holdTool(cur.hold);
    live.holding = cur.hold;
    live.shieldUp = cur.hold === "shield";
    try {
      sfx.equip();
    } catch {
      /* ignore */
    }
    writeActive();
    bump((n) => n + 1);
  };

  const doUse = () => {
    if (!cur) return;
    if (cur.id === "mixer") {
      setMixOpen((o) => !o);
      sfx.select();
      return;
    }
    if (cur.id === "apple") {
      eatApple();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "mushroom") {
      eatMushroom();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "fish") {
      eatFish();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "cooked") {
      eatCooked();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (isPantryId(cur.id)) {
      if (useGame.getState().eatPantry(cur.id as PantryId)) {
        ate(cur.id);
        sfx.heart();
      }
      return;
    }
    if (cur.id === "crown") {
      const st = useGame.getState();
      st.setQuest("crownOn", (st.quests?.crownOn ?? 0) === 1 ? 0 : 1);
      sfx.ok();
      return;
    }
    if (cur.id === "secretSkull") {
      const st = useGame.getState();
      st.setQuest("secretSkullOn", (st.quests?.secretSkullOn ?? 0) === 1 ? 0 : 1);
      sfx.ok();
      return;
    }
    if (cur.id === "tunic") {
      const st = useGame.getState();
      st.setShirtOff(!st.shirtOff);
      sfx.ok();
      return;
    }
    if (cur.id.startsWith("outfit-")) {
      const o = cur.id.slice(7) as HeroOutfitId;
      const st = useGame.getState();
      st.setHeroOutfit(st.heroOutfit === o ? "" : o);
      sfx.ok();
      return;
    }
    if (cur.id === "waterSuit" || cur.id === "heatSuit") {
      const w = cur.id === "waterSuit" ? "water" : "heat";
      const st = useGame.getState();
      st.setWear(st.wearSuit === w ? "" : w);
      sfx.ok();
      return;
    }
    if (cur.id === "bottle") {
      if (useGame.getState().drinkTonic()) {
        ate("bottle");
        sfx.heart();
      }
      return;
    }
    if (cur.id === "wood") {
      if ((useGame.getState().wood ?? 0) < 1) return;
      useGame.setState({ wood: useGame.getState().wood - 1 });
      live.pendingFire = true;
      sfx.fire();
      closePack();
      return;
    }
    if (cur.id === "whistle") {
      blowWhistle();
      closePack();
      return;
    }
    if (cur.id === "flute") {
      const first = SONGS.find((s) => songs.includes(s.id));
      if (!first) return;
      completeSong(first.id);
      sfx.ok();
      closePack();
    }
  };


  // Throw one away (food, wood, rocks, creature parts). Story things can never be dropped.
  const dropOne = () => {
    if (!cur || !isDroppable(cur.id)) return;
    const st = useGame.getState();
    const id = cur.id as string;
    if (id === "apple") useGame.setState({ apples: Math.max(0, (st.apples ?? 0) - 1) });
    else if (id === "mushroom") useGame.setState({ mushrooms: Math.max(0, (st.mushrooms ?? 0) - 1) });
    else if (id === "fish") useGame.setState({ fish: Math.max(0, (st.fish ?? 0) - 1) });
    else if (id === "cooked") useGame.setState({ cooked: Math.max(0, (st.cooked ?? 0) - 1) });
    else if (id === "wood") useGame.setState({ wood: Math.max(0, (st.wood ?? 0) - 1) });
    else if (id === "rock") useGame.setState({ rocks: Math.max(0, (st.rocks ?? 0) - 1) });
    else if ((PART_IDS as readonly string[]).includes(id)) {
      const p = { ...(st.parts ?? {}) };
      p[id as PartId] = Math.max(0, (p[id as PartId] ?? 0) - 1);
      useGame.setState({ parts: p });
    } else if ((PANTRY_IDS as string[]).includes(id) || isDishId(id)) {
      const p = { ...(st.pantry ?? {}) };
      p[id as PantryId] = Math.max(0, (p[id as PantryId] ?? 0) - 1);
      useGame.setState({ pantry: p });
    }
    sfx.throw();
    writeActive();
    say("Dropped " + cur.name + ".");
  };

  type PackAct = { key: string; label: string; run: () => void; off?: string };
  const useLabel = (it: PackEntry) => {
    if (it.id === "bottle" || it.id === "milk" || it.id === "bottleTea") return "Drink";
    if (it.id === "mixer") return "Mix foods";
    if (it.id === "wood") return "Light a fire";
    if (it.id === "whistle") return "Blow";
    if (it.id === "flute") return "Play";
    if (isFoodId(it.id)) return "Eat";
    if (it.equipped !== undefined) return it.equipped ? "Take off" : "Wear";
    return "Use";
  };
  const acts: PackAct[] = (() => {
    if (!cur) return [];
    const out: PackAct[] = [];
    if (cur.action === "equip") {
      out.push({ key: "equip", label: cur.equipped ? "Unequip" : "Equip", run: doEquip });
      out.push({
        key: "hold",
        label: "Hold",
        run: () => {
          if (!cur.equipped) doEquip();
          closePack();
        },
      });
    } else if (cur.action === "use") {
      if (cur.id === "flute") {
        const known = SONGS.filter((s) => songs.includes(s.id));
        if (!known.length) out.push({ key: "play", label: "Play", run: () => {}, off: cur.useWhy });
        for (const s of known)
          out.push({
            key: "song-" + s.id,
            label: "Play " + s.name,
            run: () => {
              completeSong(s.id);
              sfx.ok();
              closePack();
            },
          });
      } else out.push({ key: "use", label: useLabel(cur), run: doUse, off: cur.useWhy });
    }
    if (isDroppable(cur.id)) out.push({ key: "drop", label: "Drop", run: dropOne });
    return out;
  })();
  const openActs = () => {
    if (!cur || onSystem) return;
    if (!acts.length) {
      say("Nothing to do with this one. It just stays in your pack.");
      return;
    }
    setActIdx(0);
    setActOpen(true);
    tick();
  };
  const runAct = (a: PackAct | undefined) => {
    if (!a) return;
    if (a.off) {
      say(a.off);
      return;
    }
    setActOpen(false);
    a.run();
    bump((n) => n + 1);
  };

  // Every input (controller, keyboard) comes through here as a pad-style action. Returns true when handled.
  const handle = (a: PadAction): boolean => {
    if (a.type === "menu") return false; // Start closes the pack (the host does that)
    if (controlsOpen) {
      if (a.type === "confirm" || a.type === "back" || a.type === "alt") setControlsOpen(false);
      return true;
    }
    if (mixOpen) {
      // The mixing box is plain buttons: the generic focus ring walks them; B shuts it.
      if (a.type === "back" || a.type === "alt") {
        setMixOpen(false);
        return true;
      }
      return a.type === "tab";
    }
    if (onSystem) {
      if (a.type === "tab") {
        goTab(a.dir);
        return true;
      }
      if (a.type === "back") {
        closePack();
        return true;
      }
      return false; // nav + confirm: the generic focus ring over Controls, Save, Sound...
    }
    if (actOpen) {
      if (a.type === "nav" && (a.dir === "up" || a.dir === "down")) {
        const n = Math.max(1, acts.length);
        setActIdx((i) => (i + (a.dir === "down" ? 1 : n - 1)) % n);
        tick();
      } else if (a.type === "confirm") runAct(acts[actIdx]);
      else if (a.type === "back") setActOpen(false);
      return true;
    }
    if (a.type === "nav") {
      move(a.dir);
      return true;
    }
    if (a.type === "tab") {
      goTab(a.dir);
      return true;
    }
    if (a.type === "confirm") {
      openActs();
      return true;
    }
    if (a.type === "back") {
      closePack();
      return true;
    }
    if (a.type === "alt") {
      doSort();
      return true;
    }
    return false;
  };
  const handleRef = useRef(handle);
  handleRef.current = handle;
  useEffect(() => {
    packPad.handler = (a) => handleRef.current(a);
    return () => {
      packPad.handler = null;
    };
  }, []);

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    // NUM-152: while typing a problem report, keys belong to the text box.
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "TEXTAREA" || (e.target as HTMLElement | null)?.isContentEditable) return;
    if (e.key === "Escape" || e.key === "Backspace") {
      if (e.key === "Backspace" && (e.target as HTMLElement | null)?.tagName === "INPUT") return;
      e.preventDefault();
      if (!handle({ type: "back" })) closePack();
      return;
    }
    if (controlsOpen) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const tabKey = k === "q" || k === "[" || k === "PageUp" ? -1 : k === "e" || k === "]" || k === "PageDown" ? 1 : 0;
    if (tabKey) {
      e.preventDefault();
      handle({ type: "tab", dir: tabKey as 1 | -1 });
      return;
    }
    if (onSystem || mixOpen) return; // plain buttons: Tab / Enter work as usual
    const dirs: Record<string, PackDir> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
    const d = dirs[k];
    if (d) {
      e.preventDefault();
      handle({ type: "nav", dir: d });
    } else if (k === "Enter" || k === " " || k === "z") {
      e.preventDefault();
      handle({ type: "confirm" });
    } else if (k === "r" || k === "y") {
      e.preventDefault();
      handle({ type: "alt" });
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const stats: { k: string; v: ReactNode }[] = [];
  if (cur) {
    // Run 502 LAST_HITS (Kal): in its last 10 hits a sword's Attack shows ~25% higher, in warm gold.
    const bladeOf = (id: string): BladeId => (id === "sword" ? "steel" : (id as BladeId));
    const attackStat = (id: string, base: number) => {
      const left = usesLeft(useGame.getState().quests, bladeOf(id));
      const hot = inLastHits(left);
      stats.push({
        k: "Attack",
        v: hot ? (
          <span data-last-hits style={{ color: "#ffc23a", textShadow: "0 0 6px rgba(255,170,40,0.75)" }}>
            {shownAttack(base, left).toFixed(1)}
          </span>
        ) : (
          String(base)
        ),
      });
    };
    if (cur.id.startsWith("gear-")) {
      // Run 503 HERO_GEAR: attack (gold and raised in the last 10 hits), rarity, uses left
      const gg = GEAR[cur.id.slice(5)];
      if (gg) {
        const q = useGame.getState().quests;
        const left = gearUsesLeft(q, gg.id);
        const hot = inLastHits(left);
        stats.push({
          k: "Attack",
          v: hot ? (
            <span data-last-hits style={{ color: "#ffc23a", textShadow: "0 0 6px rgba(255,170,40,0.75)" }}>{shownAttack(gg.attack, left).toFixed(1)}</span>
          ) : (
            attackText(gg.attack)
          ),
        });
        stats.push({ k: "Rarity", v: <span data-rarity={gg.rarity} style={{ color: RARITY_COLOR[gg.rarity] }}>{RARITY_NAME[gg.rarity]}</span> });
        stats.push({ k: gg.kind === "bow" ? "Shots left" : "Hits left", v: left + " / " + gg.uses });
        if (gg.kind === "bow" && (gg.shots ?? 1) > 1) stats.push({ k: "Shot", v: gg.shots + " arrows, uses " + (gg.cost ?? 1) });
      }
    }
    if (["sword", "fire", "ice", "shiny", "knife"].includes(cur.id)) attackStat(cur.id, 1);
    if (cur.id === "nightfall") attackStat(cur.id, NIGHTFALL_DMG);
    if (cur.id === "shield") {
      const sh = heroShield();
      stats.push({ k: "Defense", v: sh === "dragon" ? "Blocks hits, softens the rest" : "Blocks hits" });
      if (sh) stats.push({ k: "Blocks left", v: shieldUsesLeft(useGame.getState().quests, sh) + " / " + SHIELD_USES[sh] });
    }
    if (cur.id.startsWith("outfit-")) {
      const o = HERO_OUTFITS.find((x) => "outfit-" + x.id === cur.id);
      if (o) stats.push({ k: "Defense", v: "Protects from " + o.guards });
    }
    if (cur.id === "waterSuit") stats.push({ k: "Defense", v: "Never run out of air underwater" });
    if (cur.id === "heatSuit") stats.push({ k: "Defense", v: "Protects from lava heat" });
    if (HEARTS[cur.id]) stats.push({ k: "Hearts", v: <HeartGain label={HEARTS[cur.id]!} size={18} /> });
    if (cur.count != null) stats.push({ k: "Have", v: "x" + cur.count + (cur.max != null ? " / " + cur.max : "") });
  }
  const tabName = PACK_TABS.find((t) => t.id === tab)?.name ?? "";
  const hintBtn = "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold";

  const renderSquare = (it: PackEntry, i: number) => {
    const on = i === selIdx && !actOpen;
    const picked = i === selIdx;
    return (
      <button
        key={it.id}
        type="button"
        aria-label={it.name}
        data-testid={"pack-sq-" + it.id}
        data-pack-sel={picked ? "1" : undefined}
        data-pad-skip="1"
        className={"relative aspect-square rounded-lg " + (on ? "pack-on" : "")}
        style={{
          background: picked ? "rgb(255 240 190 / 0.18)" : "rgb(255 255 255 / 0.07)",
          border: picked ? "3px solid #ffe08a" : it.tint ? "2px solid " + it.tint : "1px solid rgb(255 255 255 / 0.2)",
          boxShadow: on ? "0 0 14px 3px rgb(255 224 138 / 0.65)" : "none",
          transform: on ? "scale(1.06)" : "none",
          zIndex: picked ? 2 : 0,
          transition: "transform 90ms ease-out",
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (picked) {
            openActs();
            return;
          }
          tick();
          setActOpen(false);
          select(i);
        }}
      >
        <ItemArt id={packArtId(it.id, it.id === "shield" && heroShield() === "metal", it.id === "shield" && heroShield() === "dragon")} className="absolute inset-[6%] h-[88%] w-[88%]" />
        {it.tint ? <span className="pointer-events-none absolute inset-x-1 bottom-0.5 h-1 rounded-full" style={{ background: it.tint }} /> : null}
        {it.count != null ? (
          <span className="pack-count absolute right-1 bottom-0.5 rounded bg-black/55 px-1 text-[11px] leading-4 font-bold text-[#fff6dc] sm:text-xs">x{it.count}</span>
        ) : null}
        {it.equipped ? (
          <span className="absolute top-0.5 right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#ffd54a] text-[11px] leading-none font-black text-[#1a1410]" title="Equipped">E</span>
        ) : null}
      </button>
    );
  };
  const slotCount = padSlots(tabItems.length);

  return (
    <div
      className={"pack-panel pointer-events-auto absolute z-40 flex flex-col overflow-y-auto text-[#f3ecdc] " + (splitHalf ? "border-b-2 border-[#e8d48a]/70" : "inset-0")}
      style={{
        background: "rgb(5 9 14 / 0.88)",
        ...(splitHalf ? halfViewportBox(splitHalf, splitCoop.layout) : {}),
      }}
      data-testid={splitHalf ? "backpack-" + splitHalf : "backpack"}
    >
      <style>{"@keyframes packGlow { 0%,100% { opacity: .45 } 50% { opacity: 1 } } @keyframes packEat { 0% { transform: translateY(10px) scale(.6); opacity: 0 } 15% { transform: none; opacity: 1 } 70% { transform: translate(-14px, 6px) scale(.8); opacity: 1 } 100% { transform: translate(-22px, 8px) scale(.2); opacity: 0 } } @keyframes packGain { 0% { transform: translateY(8px); opacity: 0 } 20% { opacity: 1 } 100% { transform: translateY(-18px); opacity: 0 } } @keyframes packSpark { 0% { transform: scale(.2) rotate(0deg); opacity: 0 } 25% { transform: scale(1.15) rotate(40deg); opacity: 1 } 100% { transform: translateY(-22px) scale(.3) rotate(120deg); opacity: 0 } } @keyframes packRing { 0%,100% { box-shadow: 0 0 10px 2px rgb(255 224 138 / .45) } 50% { box-shadow: 0 0 18px 5px rgb(255 224 138 / .85) } } .pack-on { animation: packRing 1.4s ease-in-out infinite }"}</style>

      {/* Category tabs across the top: tap one, or LB / RB / Q / E. */}
      <div className="flex items-end justify-center gap-1 px-2 pt-2 sm:gap-2 sm:px-6 sm:pt-3" role="tablist" aria-label="Backpack tabs">
        {padOn ? <span className="mb-2 shrink-0"><XboxGlyph name="LB" size="md" /></span> : <span className="mb-2 hidden shrink-0 text-xs font-bold text-[#e8d48a]/70 sm:inline">Q</span>}
        <div className="flex min-w-0 items-end justify-center gap-1 sm:gap-2">
          {PACK_TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={t.name}
                data-testid={"pack-tab-" + t.id}
                data-pad-skip="1"
                className="relative h-11 w-11 shrink-0 rounded-lg sm:h-14 sm:w-14"
                style={{
                  background: on ? "rgb(255 240 190 / 0.2)" : "rgb(255 255 255 / 0.06)",
                  border: on ? "3px solid #ffe08a" : "1px solid rgb(255 255 255 / 0.18)",
                  opacity: on ? 1 : 0.7,
                  boxShadow: on ? "0 0 12px 2px rgb(255 224 138 / 0.5)" : "none",
                  transform: on ? "translateY(-2px) scale(1.06)" : "none",
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  pickTab(t.id);
                }}
              >
                {t.id === "system" ? (
                  <svg viewBox="0 0 48 48" className="absolute inset-[16%] h-[68%] w-[68%]" aria-hidden>
                    <circle cx="24" cy="24" r="8" fill="none" stroke="#e8d48a" strokeWidth="4" />
                    {Array.from({ length: 8 }, (_, i) => (
                      <rect key={i} x="21.5" y="2" width="5" height="9" rx="1.5" fill="#e8d48a" transform={"rotate(" + i * 45 + " 24 24)"} />
                    ))}
                    <circle cx="24" cy="24" r="14" fill="none" stroke="#e8d48a" strokeWidth="4" />
                  </svg>
                ) : (
                  <ItemArt id={TAB_ICON[t.id]} className="absolute inset-[8%] h-[84%] w-[84%]" />
                )}
              </button>
            );
          })}
        </div>
        {padOn ? <span className="mb-2 shrink-0"><XboxGlyph name="RB" size="md" /></span> : <span className="mb-2 hidden shrink-0 text-xs font-bold text-[#e8d48a]/70 sm:inline">E</span>}
      </div>

      {/* Tab name on the left, hearts and rupees in the corner. */}
      <div className="flex items-center justify-between gap-3 px-3 pt-1.5 sm:px-8">
        <p className="font-display text-2xl tracking-wide text-[#f6e9b8] sm:text-3xl" data-testid="pack-tab-title">
          {tabName}
          {!onSystem && sortMode !== "type" ? <span className="ml-3 text-sm font-normal text-[#d8c8a8]">sorted {PACK_SORTS.find((s) => s.id === sortMode)?.label}</span> : null}
        </p>
        <div className="flex shrink-0 items-center gap-3 rounded-xl bg-black/35 px-3 py-1.5" data-testid="pack-corner">
          <div className="flex max-w-[11rem] flex-wrap justify-end gap-[1px] sm:max-w-[16rem]" aria-label={"Hearts " + Math.ceil(hp / 4) + " of " + Math.round(maxHp / 4)}>
            {Array.from({ length: Math.round(maxHp / 4) }, (_, i) => {
              const f = Math.max(0, Math.min(1, (hp - i * 4) / 4));
              return (
                <span key={i} className="relative inline-block h-[15px] w-[15px] text-[14px] leading-[15px] sm:h-[18px] sm:w-[18px] sm:text-[17px] sm:leading-[18px]">
                  <span className="absolute inset-0 text-[#4a2a2a]">♥</span>
                  <span className="absolute inset-0 overflow-hidden text-[#ff4a5e]" style={{ width: f * 100 + "%", transition: "width 600ms ease" }}>♥</span>
                </span>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 text-lg font-bold text-[#ffe9a0] sm:text-xl" data-testid="pack-rupees">
            <ItemArt id="rupee" className="h-6 w-6 sm:h-7 sm:w-7" />
            {coins}
            <span className="text-xs font-normal text-[#d8c8a8]">/ {coinsMax ?? 100}</span>
          </div>
        </div>
      </div>

      {/* The hero (swipe to spin) and the grid. */}
      <div className="relative flex min-h-0 flex-1 gap-3 px-3 pt-2 sm:px-8">
        <div className="relative hidden w-[27%] max-w-[17rem] min-w-[8rem] shrink-0 overflow-hidden rounded-xl min-[560px]:block" style={{ background: "radial-gradient(ellipse at 50% 70%, rgb(70 60 40 / 0.55), rgb(12 14 18 / 0.7))", border: "1px solid rgb(255 255 255 / 0.15)" }}>
          <PackHero />
          {eat ? (
            <div key={eat.k} className="pointer-events-none absolute top-[36%] right-[14%] h-14 w-14" style={{ animation: "packEat 1.8s ease-out forwards" }}>
              <ItemArt id={eat.id} className="h-full w-full" />
            </div>
          ) : null}
          {eat ? (
            <div key={"sp" + eat.k} className="pointer-events-none absolute inset-0" data-testid="pack-sparkles">
              {SPARKS.map((s, i) => (
                <span key={i} className="absolute leading-none" style={{ left: s.x + "%", top: s.y + "%", fontSize: s.d % 3 === 0 ? s.s + 4 : s.s, color: s.c, opacity: 0, textShadow: "0 0 6px " + s.c, animation: "packSpark 1.3s ease-out " + s.d + "ms forwards" }}>✦</span>
              ))}
            </div>
          ) : null}
          {eat?.gain ? (
            <p key={"g" + eat.k} className="pointer-events-none absolute top-[14%] left-0 w-full text-center font-display text-2xl text-[#ff8a9a]" style={{ animation: "packGain 1.8s ease-out forwards", textShadow: "0 2px 4px #000" }}>
              {eat.gain === "All" ? "All hearts!" : <HeartGain label={eat.gain} size={26} />}
            </p>
          ) : null}
        </div>

        {onSystem ? (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-black/30 p-3 sm:p-4" data-testid="pack-system">
            <PipTrail />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="pack-controls"
                className="min-h-12 min-w-24 rounded-lg border-2 border-[#c9a227] bg-[#2a1e14] px-3 text-sm font-semibold text-[#e8d48a]"
                onPointerDown={() => {
                  sfx.select();
                  setControlsOpen(true);
                }}
                onClick={() => {
                  sfx.select();
                  setControlsOpen(true);
                }}
              >
                Controls
              </button>
              <button
                type="button"
                data-testid="pack-big-daddy"
                className="min-h-12 min-w-24 rounded-lg border-2 border-[#e8c547] bg-[#2a1a0a] px-3 text-sm font-semibold text-[#f6e6a8]"
                onPointerDown={() => {
                  toggleBigDaddy();
                  sfx.select();
                  closePack();
                }}
              >
                Big Daddy
              </button>
              <button
                type="button"
                className="min-h-12 min-w-20 rounded-lg border-2 border-[#c9a227] bg-[#2a1e14] px-3 text-sm font-semibold text-[#e8d48a]"
                onPointerDown={() => {
                  writeActive();
                  sfx.save();
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 1400);
                }}
              >
                {saved ? "Saved" : "Save"}
              </button>
              <button
                type="button"
                className="min-h-12 min-w-20 rounded-lg border-2 border-[#c9a227] bg-[#c9a227] px-3 text-sm font-semibold text-[#1a1410]"
                onPointerDown={closePack}
              >
                Back to the game
              </button>
            </div>
        {/* Run 57: on a short screen (1024×700) the panel scrolled with no sign of it; the carousel and sound rows tighten so it fits. */}
        <div className="mt-3 rounded-lg bg-black/25 p-3 [@media(max-height:760px)]:mt-2! [@media(max-height:760px)]:py-2!">
          <p className="text-xs tracking-[0.16em] text-[#e8d48a] uppercase">Sound</p>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Sounds
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfxVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setSfxVol(v);
                setSfxMix(v);
                useGame.getState().setVol("sfx", v);
              }}
            />
          </label>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Voices
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={talkVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setTalkVol(v);
                setTalkMix(v);
                useGame.getState().setVol("talk", v);
              }}
            />
          </label>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Ambient
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ambVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setAmbVol(v);
                setAmbMix(v);
                useGame.getState().setVol("amb", v);
              }}
            />
          </label>
          <button
            type="button"
            className="mt-2 mr-2 min-h-11 rounded-lg border border-[#8a6a38] px-4 text-sm text-[#e8d48a]"
            style={{ background: "#1a1410" }}
            onPointerDown={() => {
              useGame.getState().toggleMute();
              setMuted(useGame.getState().muted);
              sfx.select();
            }}
          >
            {muted ? "Unmute all" : "Mute all"}
          </button>
          <button
            type="button"
            className="mt-2 min-h-11 rounded-lg border border-[#8a6a38] px-4 text-sm text-[#d8c8a8]"
            style={{ background: "#1a1410" }}
            onPointerDown={() => {
              // Recovery for a stuck hero: back to this world's own entrance (dry, open ground in every world).
              const w = useGame.getState().currentWorld;
              if (!w) return;
              const p = spawnOnField(w, null);
              live.warpTo = { x: p.x, z: p.z };
              live.swim = false;
              live.climbing = null;
              live.hint = "Back at a safe spot.";
              sfx.select();
              closePack();
            }}
          >
            Stuck? Return to a safe spot
          </button>
          <div className="mt-3">
            <SettingsPanel />
          </div>
        </div>
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 justify-center overflow-y-auto" data-testid="pack-grid">
            <div className="grid h-fit content-start gap-1.5 pb-2 sm:gap-2" style={{ gridTemplateColumns: "repeat(" + PACK_COLS + ", minmax(0, 1fr))", width: "max(15rem, min(100%, calc((100dvh - 17.5rem) * 1.25)))" }}>
              {Array.from({ length: slotCount }, (_, i) => {
                const it = tabItems[i];
                return it ? (
                  renderSquare(it, i)
                ) : (
                  <div key={"empty" + i} className="aspect-square rounded-lg" style={{ background: "rgb(255 255 255 / 0.035)", border: "1px solid rgb(255 255 255 / 0.09)" }} aria-hidden />
                );
              })}
            </div>
            {actOpen && cur ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center" onPointerDown={() => setActOpen(false)}>
                <div
                  className="w-60 rounded-xl p-2 shadow-2xl"
                  style={{ background: "rgb(16 22 30 / 0.96)", border: "2px solid #ffe08a" }}
                  data-testid="pack-actions"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <p className="px-2 pb-1 text-center text-xs tracking-[0.14em] text-[#e8d48a] uppercase">{cur.name}</p>
                  {acts.map((a, i) => (
                    <button
                      key={a.key}
                      type="button"
                      data-pad-skip="1"
                      data-testid={"pack-act-" + a.key}
                      className="mt-1 flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left text-base font-semibold"
                      style={{
                        background: i === actIdx ? "rgb(255 224 138 / 0.28)" : "rgb(255 255 255 / 0.06)",
                        border: i === actIdx ? "2px solid #ffe08a" : "1px solid rgb(255 255 255 / 0.15)",
                        color: a.off ? "#9a9078" : "#fff6dc",
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setActIdx(i);
                        runAct(a);
                      }}
                    >
                      {a.label}
                      {i === actIdx && padOn ? <XboxGlyph name="A" size="md" /> : null}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
        {tab === "food" && mixOpen ? (
          <div className="absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/60 p-3" onPointerDown={() => setMixOpen(false)}>
            <div className="w-full max-w-md" onPointerDown={(e) => e.stopPropagation()}>
              <MixBox cooked={false} onMade={() => setMixOpen(false)} />
              <button type="button" className="mt-2 min-h-11 w-full rounded-lg border border-[#8a6a38] bg-[#1a1410] px-4 text-sm text-[#d8c8a8]" onPointerDown={() => setMixOpen(false)}>
                Close
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Info panel along the bottom: name, words, stats; the buttons on the right. */}
      <div className="mx-3 mt-2 mb-3 flex items-stretch gap-3 rounded-xl p-3 sm:mx-8" style={{ background: "rgb(14 20 28 / 0.88)", border: "1px solid rgb(255 255 255 / 0.18)" }} data-testid="pack-info">
        <div className="min-w-0 flex-1">
          {onSystem ? (
            <p className="text-sm text-[#d8c8a8] sm:text-base">Controls, saving and sound. Press the tabs to go back to your things.</p>
          ) : cur ? (
            <>
              <p className="font-display text-xl text-[#fff6dc] sm:text-2xl" data-testid="pack-name" style={cur.tint ? { color: cur.tint } : undefined}>{cur.name}{cur.equipped ? <span className="ml-2 align-middle text-xs font-bold tracking-wide text-[#ffd54a]">EQUIPPED</span> : null}</p>
              <p className="mt-0.5 line-clamp-3 text-sm leading-snug text-[#d8c8a8] sm:text-base">{note || cur.blurb}</p>
              {stats.length ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-[#ffe9a0]" data-testid="pack-stats">
                  {stats.map((s) => (
                    <span key={s.k} className="inline-flex items-center gap-1.5">
                      <span className="text-xs tracking-[0.12em] text-[#e8d48a]/80 uppercase">{s.k}</span>
                      <span className="font-bold">{s.v}</span>
                    </span>
                  ))}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-[#d8c8a8] sm:text-base">{note || EMPTY_TEXT[tab]}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap content-center items-center justify-end gap-2">
          {!onSystem ? (
            <>
              <button
                type="button"
                data-pad-skip="1"
                data-testid="pack-open-actions"
                disabled={!cur}
                className={hintBtn + " disabled:opacity-40"}
                style={{ background: "#c9a227", color: "#1a1410", borderColor: "#c9a227" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (actOpen) runAct(acts[actIdx]);
                  else openActs();
                }}
              >
                {padOn ? <XboxGlyph name="A" size="md" /> : null}
                {actOpen ? "Choose" : "Options"}
              </button>
              <button
                type="button"
                data-pad-skip="1"
                data-testid="pack-sort"
                className={hintBtn + " text-[#e8d48a]"}
                style={{ background: "#2a1e14", borderColor: "#c9a227" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  doSort();
                }}
              >
                {padOn ? <XboxGlyph name="Y" size="md" /> : null}
                Sort
              </button>
            </>
          ) : null}
          <button
            type="button"
            data-pad-skip="1"
            data-pad-back="1"
            data-testid="pack-close"
            className={hintBtn + " text-[#d8c8a8]"}
            style={{ background: "#1a1410", borderColor: "#8a6a38" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (actOpen) setActOpen(false);
              else closePack();
            }}
          >
            {padOn ? <XboxGlyph name="B" size="md" /> : null}
            {actOpen ? "Cancel" : "Back"}
          </button>
        </div>
      </div>
      {controlsOpen ? <ControlsPage onBack={() => setControlsOpen(false)} /> : null}
    </div>
  );
}
