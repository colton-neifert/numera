// Run 158 b36 (Payton's outfit picks, concepts in numera-outfits-out): ten outfits worn on the real hero model.
// Each recolours the hero's tunic, sash, trousers and boots (his face, hair and body stay his own) and protects
// against one kind of place (used by the hazard rule: half a heart every 3 s there without the right outfit).
export type HeroOutfitId = "iron" | "fire" | "jungle" | "skull" | "heavy" | "cliff" | "snow" | "royal" | "sky" | "desert";
export type HeroOutfit = { id: HeroOutfitId; name: string; tunic: string; sash: string; pants: string; boots: string; guards: string; blurb: string };

export const HERO_OUTFITS: HeroOutfit[] = [
  { id: "iron", name: "Iron Boots", tunic: "#2c5a78", sash: "#c9a227", pants: "#1e3348", boots: "#5a5f68", guards: "deep water", blurb: "Heavy iron boots. Walk the bottom of deep water." },
  { id: "fire", name: "Fire Suit", tunic: "#c0381e", sash: "#f0a040", pants: "#7a1a12", boots: "#3a2a22", guards: "lava heat", blurb: "Flame-proof cloth. Lava heat cannot hurt you." },
  { id: "jungle", name: "Jungle Ranger", tunic: "#3e7a2e", sash: "#8a6a3a", pants: "#4a3a22", boots: "#5a3a22", guards: "the deep woods", blurb: "Leafy hood and wraps. Safe in the thick woods." },
  { id: "skull", name: "Skull Mask", tunic: "#2a2036", sash: "#7a5aa8", pants: "#1a1420", boots: "#141018", guards: "dark places", blurb: "A spooky dark cloak. Shadows leave you alone." },
  { id: "heavy", name: "Heavy Armor", tunic: "#8a929c", sash: "#2f8a84", pants: "#5a6068", boots: "#6a7078", guards: "temples", blurb: "Thick steel plates. Temple traps bounce off." },
  { id: "cliff", name: "Cliff Climber", tunic: "#a0522a", sash: "#6a4a2a", pants: "#5a4a32", boots: "#4a3020", guards: "high cliffs", blurb: "Rope, gloves and knee pads for high places." },
  { id: "snow", name: "Snow Sledder", tunic: "#e8eef6", sash: "#c83a2e", pants: "#3a5a8a", boots: "#f2f2f2", guards: "the cold", blurb: "Fluffy and warm. The snow's cold cannot hurt you." },
  { id: "royal", name: "Royal Knight", tunic: "#1f3e8a", sash: "#c9a227", pants: "#b8c0c8", boots: "#5a3a22", guards: "nothing (just looks grand)", blurb: "Blue and gold, fit for the castle." },
  { id: "sky", name: "Sky Glider", tunic: "#eef2f6", sash: "#5aa8d8", pants: "#2a3e58", boots: "#e8e0d0", guards: "strong wind", blurb: "Flight cap and scarf. Strong wind cannot push you." },
  { id: "desert", name: "Desert Wanderer", tunic: "#2f8a84", sash: "#c8a070", pants: "#d8c39a", boots: "#8a5a32", guards: "desert sun", blurb: "Light, cool cloth for hot sun and sand." },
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
