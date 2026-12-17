// Run 157 PANTRY (Payton: bananas, flowers, cooked foods and heart mushrooms in the backpack, each showing the
// hearts it fills). New foods live in one save map (`pantry`) so old saves just start with an empty one.
// Apples, mushrooms, fish and cooked fish keep their own old fields. HP is 4 per heart.

import { MIX_DEFS, mixHp, type MixId } from "./mixes";

export type PantryId = MixId | "banana" | "flower" | "heartfruit" | "bakedApple" | "roastBanana" | "skewer" | "flowerTea" | "meat" | "roastMeat" | "stew" | "egg" | "friedEgg" | "milk" | "bottleTea" | "morel" | "glowshroom" | "puffball" | "wildberry" | "frostberry" | "honeycomb";
export type RawFood = "fish" | "apple" | "mushroom" | "banana" | "flower" | "meat" | "egg";

export const PANTRY: Record<PantryId, { name: string; hp: number; blurb: string }> = {
  banana: { name: "Banana", hp: 4, blurb: "Peel it and eat it for one heart. Cook it for more." },
  flower: { name: "Sweet Flower", hp: 2, blurb: "Sip the sweet middle for half a heart. Brew it on a fire for tea." },
  heartfruit: { name: "Heartfruit", hp: 20, blurb: "Glossy, plump and bursting with juice. Very rare. It glows a little." },
  bakedApple: { name: "Baked Apple", hp: 8, blurb: "Warm and soft. Two hearts." },
  roastBanana: { name: "Roast Banana", hp: 8, blurb: "Gooey and sweet. Two hearts." },
  skewer: { name: "Mushroom Skewer", hp: 12, blurb: "Heart mushrooms on a stick. Three hearts." },
  flowerTea: { name: "Flower Tea", hp: 6, blurb: "Hot sweet tea. One and a half hearts." },
  meat: { name: "Raw Meat", hp: 4, blurb: "A little raw meat. Eat it for one heart, or cook it at a fire for more." },
  roastMeat: { name: "Roast Meat", hp: 8, blurb: "Cooked at a fire. Two hearts." },
  // Run 450: a rescued villager's prize. It waits in the pack; eating it (only from the Backpack) fills every heart + speedy feet.
  // Run 502 RANCH (NUM-58): a hen's egg (raw or fried at a fire) and bottled drinks (milk = one drink of two).
  egg: { name: "Egg", hp: 2, blurb: "Fresh from a hen. Eat it raw for half a heart, or cook it at a fire." },
  friedEgg: { name: "Fried Egg", hp: 6, blurb: "Cooked at a fire. One and a half hearts." },
  milk: { name: "Bottle of Milk", hp: 8, blurb: "From the rancher. Each drink fills two hearts and gives speedy feet for a little while. A bottle holds two drinks." },
  bottleTea: { name: "Bottle of Tea", hp: 6, blurb: "Warm tea. Fills one and a half hearts and gives speedy feet for a little while." },
  // NUM-8 FORAGE (Kal 2026-12-09: "fill the world with forageables"): picked wild all over the island (world3d/forage.tsx).
  morel: { name: "Golden Morel", hp: 8, blurb: "A wrinkly golden mushroom from the forest edge, by rocks and logs. Two hearts." },
  glowshroom: { name: "Glowshroom", hp: 6, blurb: "A little blue mushroom that glows in shady, rocky places. One and a half hearts." },
  puffball: { name: "Puffball", hp: 2, blurb: "A round white mushroom from the forest floor. Half a heart." },
  wildberry: { name: "Wildberries", hp: 2, blurb: "A handful of sweet red berries from a wild bush. Half a heart. The bush grows more." },
  frostberry: { name: "Frostberries", hp: 4, blurb: "Icy blue berries from bushes in the cold hills. One heart." },
  honeycomb: { name: "Honeycomb", hp: 8, blurb: "A golden chunk of wild honeycomb from a hive stump in the flowers. Two hearts." },
  stew: { name: "Home-Cooked Stew", hp: 40, blurb: "A thank-you from a villager you saved. Eat it to fill all your hearts and get speedy feet for 5 minutes." },
  ...(Object.fromEntries(
    MIX_DEFS.map((d) => [d.id, { name: d.name, hp: mixHp(d.id), blurb: d.cooked ? "A cooked mix. Fills extra hearts." : "A mix of foods. Fills a bit more than each on its own." }]),
  ) as Record<MixId, { name: string; hp: number; blurb: string }>),
};
export const PANTRY_IDS = Object.keys(PANTRY) as PantryId[];

/** What each raw food turns into on a cook fire (fish keeps its old "cooked" field). */
export const COOKS: Record<RawFood, { to: PantryId | "cooked"; name: string; hp: number }> = {
  fish: { to: "cooked", name: "Cooked Fish", hp: 8 },
  apple: { to: "bakedApple", name: "Baked Apple", hp: 8 },
  mushroom: { to: "skewer", name: "Mushroom Skewer", hp: 12 },
  banana: { to: "roastBanana", name: "Roast Banana", hp: 8 },
  flower: { to: "flowerTea", name: "Flower Tea", hp: 6 },
  meat: { to: "roastMeat", name: "Roast Meat", hp: 8 },
  egg: { to: "friedEgg", name: "Fried Egg", hp: 6 },
};
export const RAW_ORDER: RawFood[] = ["fish", "apple", "mushroom", "banana", "flower", "meat", "egg"];

/** "+½", "+1", "+1½", "+2" … from hp (4 per heart). */
export function heartsLabel(hp: number) {
  const h = hp / 4;
  const whole = Math.floor(h);
  const half = h - whole >= 0.5;
  if (!whole && !half) return "+0";
  return `+${whole > 0 ? whole : ""}${half ? "½" : ""}`;
}

export function normPantry(p: unknown): Partial<Record<PantryId, number>> {
  const out: Partial<Record<PantryId, number>> = {};
  if (!p || typeof p !== "object") return out;
  for (const id of PANTRY_IDS) {
    const v = (p as Record<string, unknown>)[id];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) out[id] = Math.min(99, Math.floor(v));
  }
  return out;
}
