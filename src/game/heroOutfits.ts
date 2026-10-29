// Run 158 b36 (Payton's outfit picks, concepts in numera-outfits-out): ten outfits worn on the real hero model.
// Each recolours the hero's tunic, sash, trousers and boots (his face, hair and body stay his own); Run 163
// OUTFITS_V2: each also puts real gear on the rig (outfitGear.tsx: helmets, masks, hoods, capes, wings, armour, boots) and protects
// against one kind of place (used by the hazard rule: half a heart every 3 s there without the right outfit).
export type HeroOutfitId = "iron" | "fire" | "jungle" | "skull" | "heavy" | "cliff" | "snow" | "royal" | "sky" | "desert";
export type HeroOutfit = { id: HeroOutfitId; name: string; tunic: string; sash: string; pants: string; boots: string; guards: string; blurb: string };

export const HERO_OUTFITS: HeroOutfit[] = [
  { id: "iron", name: "Iron Boots", tunic: "#1f5a78", sash: "#5a3a22", pants: "#1e2e4a", boots: "#3a3e46", guards: "deep water", blurb: "Heavy iron boots. Walk the bottom of deep water." },
  { id: "fire", name: "Fire Suit", tunic: "#c8401e", sash: "#5a3a22", pants: "#a8281a", boots: "#3a3a40", guards: "lava heat", blurb: "Flame-proof cloth. Lava heat cannot hurt you." },
  { id: "jungle", name: "Jungle Ranger", tunic: "#4a8a34", sash: "#6a4a2a", pants: "#5a4a2e", boots: "#6a4426", guards: "the deep woods", blurb: "Leafy hood and wraps. Safe in the thick woods." },
  { id: "skull", name: "Skull Mask", tunic: "#1e1a26", sash: "#3a2a20", pants: "#16121c", boots: "#121016", guards: "dark places", blurb: "A spooky dark cloak. Shadows leave you alone." },
  { id: "heavy", name: "Heavy Armor", tunic: "#8a929c", sash: "#6a4a2a", pants: "#7a828c", boots: "#8a929c", guards: "temples", blurb: "Thick steel plates. Temple traps bounce off." },
  { id: "cliff", name: "Cliff Climber", tunic: "#e8dcc0", sash: "#5a3a22", pants: "#7a6040", boots: "#5a3a22", guards: "high cliffs", blurb: "Rope, gloves and knee pads for high places." },
  { id: "snow", name: "Snow Sledder", tunic: "#eef2f8", sash: "#5a3a22", pants: "#3a5a8a", boots: "#f2f2f2", guards: "the cold", blurb: "Fluffy and warm. The snow's cold cannot hurt you." },
  { id: "royal", name: "Royal Knight", tunic: "#1f3e8a", sash: "#5a3a22", pants: "#2a3e78", boots: "#5a3a22", guards: "nothing (just looks grand)", blurb: "Blue and gold, fit for the castle." },
  { id: "sky", name: "Sky Glider", tunic: "#f0f2f4", sash: "#6a4326", pants: "#2a3e58", boots: "#ece4d4", guards: "strong wind", blurb: "Flight cap and scarf. Strong wind cannot push you." },
  { id: "desert", name: "Desert Wanderer", tunic: "#e8dcc0", sash: "#6a4326", pants: "#d8c39a", boots: "#8a5a32", guards: "desert sun", blurb: "Light, cool cloth for hot sun and sand." },
];

export const HERO_OUTFIT_IDS = HERO_OUTFITS.map((o) => o.id);
export function heroOutfitById(id: string | null | undefined): HeroOutfit | null {
  return HERO_OUTFITS.find((o) => o.id === id) ?? null;
}
export function normHeroOutfit(v: unknown): HeroOutfitId | "" {
  return typeof v === "string" && (HERO_OUTFIT_IDS as string[]).includes(v) ? (v as HeroOutfitId) : "";
}

/**
 * Run 158 b37 (Payton): places that need an outfit. Each temple has one; Sled Hill needs the Snow Sledder. Without
 * the right outfit he loses half a heart (2 hp) every 3 s there - gently, never the last heart. The temple relics
 * count too: the Heat Suit works as a Fire Suit, the Water Suit as the Iron Boots.
 */
export const PLACE_OUTFIT: Record<string, HeroOutfitId> = {
  cavern: "skull",
  marsh: "iron",
  grove: "jungle",
  crater: "fire",
  lake: "iron",
  grave: "skull",
  waste: "desert",
  echo: "heavy",
  ridge: "cliff",
  spire: "sky",
  fen: "jungle",
  hollow: "fire",
  vault: "heavy",
};
export const OUTFIT_HAZARD = { every: 3, hurt: 2 };

export function outfitNeeded(worldId: string, realm: string | null | undefined, dungeon: boolean): HeroOutfitId | null {
  if (worldId === "meadow") return realm === "sled" ? "snow" : null;
  return dungeon ? (PLACE_OUTFIT[worldId] ?? null) : null;
}

export function outfitSafe(need: HeroOutfitId | null, outfit: string, wearSuit: string) {
  if (!need) return true;
  return outfit === need || (need === "fire" && wearSuit === "heat") || (need === "iron" && wearSuit === "water");
}
