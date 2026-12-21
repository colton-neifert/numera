// Run 157 PANTRY (Payton: bananas, flowers, cooked foods and heart mushrooms in the backpack, each showing the
// hearts it fills). New foods live in one save map (`pantry`) so old saves just start with an empty one.
// Apples, mushrooms, fish and cooked fish keep their own old fields. HP is 4 per heart.

import { MIX_DEFS, mixHp, type MixId } from "./mixes";
import { ING, NEW_FORAGE_FOODS, dishArt, dishBlurb, dishInfo, isDishId, type DishIng } from "./kitchen106";
export type { DishIng };

/** NUM-106: new forage foods (appended, so old saved pantries keep working) and new dishes ("dish:..."). */
export type NewFoodId = (typeof NEW_FORAGE_FOODS)[number];
export type DishKey = `dish:${string}`;

export type PantryId = MixId | "banana" | "flower" | "heartfruit" | "bakedApple" | "roastBanana" | "skewer" | "flowerTea" | "meat" | "roastMeat" | "stew" | "egg" | "friedEgg" | "milk" | "bottleTea" | "morel" | "glowshroom" | "puffball" | "wildberry" | "frostberry" | "honeycomb" | NewFoodId | DishKey;
export type RawFood = "fish" | "apple" | "mushroom" | "banana" | "flower" | "meat" | "egg";
/** NUM-106: anything that can be cooked on its own at a fire. */
export type CookRaw = RawFood | "morel" | "glowshroom" | "puffball" | "wildberry" | "frostberry" | "honeycomb" | NewFoodId;

const NEW_BLURB: Record<NewFoodId, string> = {
  chanterelle: "A golden trumpet mushroom from shady forest floors. Cook it for more.",
  sunberry: "A sunny orange berry from warm meadow bushes. Sweet and juicy.",
  swiftMint: "Cool, zippy mint from lakesides and meadows. Speedy feet for 5 minutes!",
  honeyroot: "A sweet golden root dug up in meadows and fields.",
  emberPepper: "A fiery little pepper from warm, dry ground.",
  meadowTruffle: "A rare dark truffle from under meadow trees. Very hearty.",
  frostPlum: "A frosty purple plum from the cold hills.",
  riverTrout: "A speckled trout left on the riverbank. Cook it for more.",
  cloudberry: "A soft golden berry from high, cool hills.",
  sweetAcorn: "A plump sweet acorn from under oak trees.",
  hearthPumpkin: "A little orange pumpkin from sunny fields. Great in soup.",
  wildSage: "Fragrant grey-green leaves from dry hillsides. Speedy feet for 5 minutes!",
};

const NEW_ENTRIES = Object.fromEntries(
  NEW_FORAGE_FOODS.map((id) => [id, { name: ING[id].name, hp: ING[id].raw, blurb: NEW_BLURB[id] }]),
) as Record<NewFoodId, { name: string; hp: number; blurb: string }>;
const PANTRY_BASE: Record<Exclude<PantryId, DishKey>, { name: string; hp: number; blurb: string }> = {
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
  ...NEW_ENTRIES,
  ...(Object.fromEntries(
    MIX_DEFS.map((d) => [d.id, { name: d.name, hp: mixHp(d.id), blurb: d.cooked ? "A cooked mix. Fills extra hearts." : "A mix of foods. Fills a bit more than each on its own." }]),
  ) as Record<MixId, { name: string; hp: number; blurb: string }>),
};

export type PantryInfo = { name: string; hp: number; blurb: string };
const dishCache = new Map<string, PantryInfo>();
/** Pantry foods by id. NUM-106 new dishes ("dish:...") are worked out from their id. */
export const PANTRY: Record<string, PantryInfo> = new Proxy(PANTRY_BASE as Record<string, PantryInfo>, {
  get(t, k) {
    if (typeof k === "string" && !(k in t) && isDishId(k)) {
      let d = dishCache.get(k);
      if (!d) {
        const p = dishInfo(k)!;
        d = { name: p.name, hp: p.hp, blurb: dishBlurb(p) };
        dishCache.set(k, d);
      }
      return d;
    }
    return Reflect.get(t, k);
  },
});
export const PANTRY_IDS = Object.keys(PANTRY_BASE) as PantryId[];
/** Every pantry id in a saved pantry, including NUM-106 dishes. */
export function pantryKeysOf(p: Partial<Record<string, number>> | undefined): PantryId[] {
  const extra = Object.keys(p ?? {}).filter((k) => isDishId(k) && (p?.[k] ?? 0) > 0) as PantryId[];
  return [...PANTRY_IDS, ...extra];
}
export const pantryArt = (id: string) => {
  const d = dishInfo(id);
  return d ? dishArt(d) : null;
};

/** What each raw food turns into on a cook fire (fish keeps its old "cooked" field). */
export const COOKS: Record<CookRaw, { to: PantryId | "cooked"; name: string; hp: number }> = {
  fish: { to: "cooked", name: "Cooked Fish", hp: 8 },
  apple: { to: "bakedApple", name: "Baked Apple", hp: 8 },
  mushroom: { to: "skewer", name: "Mushroom Skewer", hp: 12 },
  banana: { to: "roastBanana", name: "Roast Banana", hp: 8 },
  flower: { to: "flowerTea", name: "Flower Tea", hp: 6 },
  meat: { to: "roastMeat", name: "Roast Meat", hp: 8 },
  egg: { to: "friedEgg", name: "Fried Egg", hp: 6 },
  // NUM-106: wild foods can be cooked on their own too (their cooked hearts scale when cooked together in a mix).
  morel: { to: "dish:morel:c", name: dishInfo("dish:morel:c")!.name, hp: dishInfo("dish:morel:c")!.hp },
  glowshroom: { to: "dish:glowshroom:c", name: dishInfo("dish:glowshroom:c")!.name, hp: dishInfo("dish:glowshroom:c")!.hp },
  puffball: { to: "dish:puffball:c", name: dishInfo("dish:puffball:c")!.name, hp: dishInfo("dish:puffball:c")!.hp },
  wildberry: { to: "dish:wildberry:c", name: dishInfo("dish:wildberry:c")!.name, hp: dishInfo("dish:wildberry:c")!.hp },
  frostberry: { to: "dish:frostberry:c", name: dishInfo("dish:frostberry:c")!.name, hp: dishInfo("dish:frostberry:c")!.hp },
  honeycomb: { to: "dish:honeycomb:c", name: dishInfo("dish:honeycomb:c")!.name, hp: dishInfo("dish:honeycomb:c")!.hp },
  chanterelle: { to: "dish:chanterelle:c", name: dishInfo("dish:chanterelle:c")!.name, hp: dishInfo("dish:chanterelle:c")!.hp },
  sunberry: { to: "dish:sunberry:c", name: dishInfo("dish:sunberry:c")!.name, hp: dishInfo("dish:sunberry:c")!.hp },
  swiftMint: { to: "dish:swiftMint:c", name: dishInfo("dish:swiftMint:c")!.name, hp: dishInfo("dish:swiftMint:c")!.hp },
  honeyroot: { to: "dish:honeyroot:c", name: dishInfo("dish:honeyroot:c")!.name, hp: dishInfo("dish:honeyroot:c")!.hp },
  emberPepper: { to: "dish:emberPepper:c", name: dishInfo("dish:emberPepper:c")!.name, hp: dishInfo("dish:emberPepper:c")!.hp },
  meadowTruffle: { to: "dish:meadowTruffle:c", name: dishInfo("dish:meadowTruffle:c")!.name, hp: dishInfo("dish:meadowTruffle:c")!.hp },
  frostPlum: { to: "dish:frostPlum:c", name: dishInfo("dish:frostPlum:c")!.name, hp: dishInfo("dish:frostPlum:c")!.hp },
  riverTrout: { to: "dish:riverTrout:c", name: dishInfo("dish:riverTrout:c")!.name, hp: dishInfo("dish:riverTrout:c")!.hp },
  cloudberry: { to: "dish:cloudberry:c", name: dishInfo("dish:cloudberry:c")!.name, hp: dishInfo("dish:cloudberry:c")!.hp },
  sweetAcorn: { to: "dish:sweetAcorn:c", name: dishInfo("dish:sweetAcorn:c")!.name, hp: dishInfo("dish:sweetAcorn:c")!.hp },
  hearthPumpkin: { to: "dish:hearthPumpkin:c", name: dishInfo("dish:hearthPumpkin:c")!.name, hp: dishInfo("dish:hearthPumpkin:c")!.hp },
  wildSage: { to: "dish:wildSage:c", name: dishInfo("dish:wildSage:c")!.name, hp: dishInfo("dish:wildSage:c")!.hp },
};
export const RAW_ORDER: RawFood[] = ["fish", "apple", "mushroom", "banana", "flower", "meat", "egg"];
/** NUM-106: every food the cook fire can cook on its own, and every food that can go in a mix. */
export const COOK_ORDER: CookRaw[] = [...RAW_ORDER, "morel", "glowshroom", "puffball", "wildberry", "frostberry", "honeycomb", ...NEW_FORAGE_FOODS];
export const MIX_ORDER: DishIng[] = [...COOK_ORDER];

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
  for (const id of [...PANTRY_IDS, ...(Object.keys(p).filter(isDishId) as PantryId[])]) {
    const v = (p as Record<string, unknown>)[id];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) out[id] = Math.min(99, Math.floor(v));
  }
  return out;
}
