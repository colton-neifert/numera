// NUM-106 COOKING & BUFFS (Kal, Dec 19 t1774u): "tons of different foods", "tons more foods than just a few cooked
// things with the same name", "if you do two, it does double", 5-minute speed foods with a top-right timer, and
// yellow bonus hearts from really good dishes. Pure rules (no three / react), so node tests load it directly.
//
// New dishes are stored in the pantry under ids that spell out what went in, e.g. "dish:mushroom.mushroom:c"
// (c = cooked on a fire, r = mixed raw in the backpack). Old "mix_*" dishes keep their old ids, names and hearts.
import type { RawFood } from "./pantry";

export const HP_PER_HEART = 4;

/** Every food that can go into a mix / cooked dish (the old 7 raw foods first, unchanged). */
export type DishIng =
  | RawFood
  | "morel" | "glowshroom" | "puffball" | "wildberry" | "frostberry" | "honeycomb"
  | "chanterelle" | "sunberry" | "swiftMint" | "honeyroot" | "emberPepper" | "meadowTruffle"
  | "frostPlum" | "riverTrout" | "cloudberry" | "sweetAcorn" | "hearthPumpkin" | "wildSage";

export type IngInfo = {
  name: string;
  /** Short word used in dish names ("Sunberry Tart"). */
  word: string;
  /** Hearts (hp) eaten raw. */
  raw: number;
  /** Hearts (hp) one of these adds to a cooked dish. */
  cooked: number;
  color: string;
  /** Speed foods: a dish with one gives 5 minutes of speedy feet. */
  speedy?: true;
  /** Hearty foods: yellow bonus hearts one of these adds to a cooked dish (max 5 per dish). */
  hearty?: number;
};

export const ING: Record<DishIng, IngInfo> = {
  fish: { name: "Fish", word: "Fish", raw: 4, cooked: 8, color: "#7ab0c8" },
  apple: { name: "Apple", word: "Apple", raw: 4, cooked: 8, color: "#c8283a" },
  mushroom: { name: "Heart Mushroom", word: "Mushroom", raw: 4, cooked: 12, color: "#d8483a" },
  banana: { name: "Banana", word: "Banana", raw: 4, cooked: 8, color: "#f0cc3a" },
  flower: { name: "Sweet Flower", word: "Blossom", raw: 2, cooked: 6, color: "#ff9ccc" },
  meat: { name: "Raw Meat", word: "Meat", raw: 4, cooked: 8, color: "#b8503a" },
  egg: { name: "Egg", word: "Egg", raw: 2, cooked: 6, color: "#f4ecd8" },
  morel: { name: "Golden Morel", word: "Morel", raw: 8, cooked: 12, color: "#d9a23a" },
  glowshroom: { name: "Glowshroom", word: "Glowshroom", raw: 6, cooked: 10, color: "#3cc8f0" },
  puffball: { name: "Puffball", word: "Puffball", raw: 2, cooked: 6, color: "#f4efe2" },
  wildberry: { name: "Wildberries", word: "Berry", raw: 2, cooked: 4, color: "#c8182e" },
  frostberry: { name: "Frostberries", word: "Frostberry", raw: 4, cooked: 6, color: "#4aa8f0" },
  honeycomb: { name: "Honeycomb", word: "Honey", raw: 8, cooked: 12, color: "#f0a81c" },
  // NUM-106 new forage foods
  chanterelle: { name: "Golden Chanterelle", word: "Chanterelle", raw: 6, cooked: 10, color: "#f2b632" },
  sunberry: { name: "Sunberry", word: "Sunberry", raw: 4, cooked: 6, color: "#ffb02a" },
  swiftMint: { name: "Swift Mint", word: "Swift Mint", raw: 2, cooked: 4, color: "#7cf0b0", speedy: true },
  honeyroot: { name: "Honeyroot", word: "Honeyroot", raw: 4, cooked: 8, color: "#e0a050" },
  emberPepper: { name: "Ember Pepper", word: "Ember Pepper", raw: 2, cooked: 6, color: "#f0401c" },
  meadowTruffle: { name: "Meadow Truffle", word: "Truffle", raw: 8, cooked: 12, color: "#5a3a26", hearty: 1 },
  frostPlum: { name: "Frost Plum", word: "Frost Plum", raw: 4, cooked: 8, color: "#8a6ad8" },
  riverTrout: { name: "River Trout", word: "Trout", raw: 4, cooked: 8, color: "#d88a9a" },
  cloudberry: { name: "Cloudberry", word: "Cloudberry", raw: 4, cooked: 6, color: "#ffc46a" },
  sweetAcorn: { name: "Sweet Acorn", word: "Acorn", raw: 2, cooked: 6, color: "#a8703a" },
  hearthPumpkin: { name: "Hearth Pumpkin", word: "Pumpkin", raw: 4, cooked: 8, color: "#f08a1c" },
  wildSage: { name: "Wild Sage", word: "Sage", raw: 2, cooked: 4, color: "#9ab88a", speedy: true },
};
export const DISH_INGS = Object.keys(ING) as DishIng[];
export const NEW_FORAGE_FOODS = ["chanterelle", "sunberry", "swiftMint", "honeyroot", "emberPepper", "meadowTruffle", "frostPlum", "riverTrout", "cloudberry", "sweetAcorn", "hearthPumpkin", "wildSage"] as const;
export const isDishIng = (id: string): id is DishIng => Object.prototype.hasOwnProperty.call(ING, id);

/** Speed foods last 5 minutes of play (same as the home-cooked stew). */
export const SPEED_FOOD_S = 300;
/** Yellow bonus hearts never go past this many. */
export const YELLOW_MAX_HEARTS = 5;

export type DishPlan = {
  id: string;
  name: string;
  hp: number;
  cooked: boolean;
  ings: DishIng[];
  /** Seconds of speedy feet eating it gives. */
  speedS: number;
  /** Yellow bonus hearts eating it gives. */
  yellow: number;
  colors: string[];
  /** True when this is one of the old named mixes (old id kept). */
  legacy: boolean;
};

const OLD_RAW: RawFood[] = ["fish", "apple", "mushroom", "banana", "flower", "meat", "egg"];
const isOldRaw = (x: string) => (OLD_RAW as string[]).includes(x);

/** Old named pair mixes (mixes.ts), kept exactly as they were. */
const LEGACY_PAIRS: Record<string, { raw: string; cooked: string }> = {
  "apple+banana": { raw: "Fruit Salad", cooked: "Fruit Crumble" },
  "fish+mushroom": { raw: "Forest Sushi", cooked: "Fish Stew" },
  "banana+flower": { raw: "Blossom Smoothie", cooked: "Honey Banana Bake" },
  "apple+flower": { raw: "Blossom Salad", cooked: "Apple Blossom Pie" },
  "apple+mushroom": { raw: "Woodland Plate", cooked: "Forest Pie" },
};

/** Signature dishes (sorted kinds joined by "+"). */
const SPECIAL: Record<string, { raw: string; cooked: string }> = {
  "sunberry+sunberry": { raw: "Sunberry Bowl", cooked: "Sunberry Tart" },
  "swiftMint+swiftMint": { raw: "Swift Mint Salad", cooked: "Swift Mint Stew" },
  "hearthPumpkin+hearthPumpkin": { raw: "Pumpkin Slices", cooked: "Hearth Pumpkin Soup" },
  "honeyroot+honeyroot": { raw: "Honeyroot Sticks", cooked: "Honeyroot Glaze" },
  "emberPepper+emberPepper": { raw: "Pepper Salad", cooked: "Ember Pepper Stir-Fry" },
  "meadowTruffle+meadowTruffle": { raw: "Truffle Plate", cooked: "Truffle Feast" },
  "chanterelle+chanterelle": { raw: "Chanterelle Plate", cooked: "Golden Chanterelle Saute" },
  "apple+honeyroot+sunberry": { raw: "Harvest Bowl", cooked: "Golden Harvest Platter" },
  "cloudberry+sunberry+wildberry": { raw: "Forest Berry Bowl", cooked: "Forest Berry Medley" },
  "apple+sunberry+swiftMint": { raw: "Zephyr Salad", cooked: "Zephyr Salad" },
  "riverTrout+swiftMint": { raw: "Mint Trout Plate", cooked: "Fleetfoot Broth" },
  "hearthPumpkin+meadowTruffle": { raw: "Truffle Pumpkin Plate", cooked: "Golden Harvest Feast" },
  "meadowTruffle+meadowTruffle+meadowTruffle": { raw: "Royal Truffle Plate", cooked: "Royal Hearty Stew" },
  "chanterelle+meadowTruffle": { raw: "Woodland Truffle Plate", cooked: "Hearty Truffle Chowder" },
  "frostPlum+swiftMint": { raw: "Frost Mint Cup", cooked: "Frostwind Tea" },
  "honeyroot+swiftMint": { raw: "Sweet Mint Salad", cooked: "Honey Mint Soup" },
  "emberPepper+riverTrout": { raw: "Pepper Trout Plate", cooked: "Spicy Trout Grill" },
  "cloudberry+frostPlum": { raw: "Cloud Plum Cup", cooked: "Cloudberry Jam Tart" },
  "hearthPumpkin+wildSage": { raw: "Sage Pumpkin Bowl", cooked: "Sage Pumpkin Soup" },
  "sweetAcorn+sweetAcorn": { raw: "Acorn Bowl", cooked: "Toasted Acorn Crunch" },
  "honeycomb+sunberry": { raw: "Honey Sunberry Cup", cooked: "Honey Sunberry Bake" },
};

const SAME_COOKED: Partial<Record<DishIng, string>> = {
  mushroom: "Mushroom Skewer", apple: "Baked Apple", fish: "Fish Grill", banana: "Roast Banana", flower: "Flower Tea",
  meat: "Meat Roast", egg: "Egg Bake", morel: "Morel Skewer", glowshroom: "Glowshroom Soup", puffball: "Puffball Puffs",
  wildberry: "Berry Jam", frostberry: "Frostberry Sorbet", honeycomb: "Honey Drops", chanterelle: "Chanterelle Skewer",
  honeyroot: "Honeyroot Mash", frostPlum: "Frost Plum Compote", riverTrout: "Trout Grill", cloudberry: "Cloudberry Jam",
  wildSage: "Sage Tea", sunberry: "Sunberry Jam",
};
const SAME_RAW: Partial<Record<DishIng, string>> = {
  mushroom: "Mushroom Plate", apple: "Apple Slices", fish: "Fish Plate", banana: "Banana Slices", flower: "Flower Petals",
  meat: "Meat Bites", egg: "Egg Bowl", honeycomb: "Honey Bites",
};
const COUNT_WORD = ["", "", "Double ", "Triple ", "Quad "];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function count(ings: DishIng[]): Map<DishIng, number> {
  const m = new Map<DishIng, number>();
  for (const i of ings) m.set(i, (m.get(i) ?? 0) + 1);
  return m;
}

/** Dish name from what went in. Always the same for the same foods. */
export function dishName(ings: DishIng[], cooked: boolean): string {
  const sorted = [...ings].sort();
  const kinds = [...new Set(sorted)];
  const key = sorted.join("+");
  const kindKey = kinds.join("+");
  const sp = SPECIAL[key] ?? (kinds.length === sorted.length ? SPECIAL[kindKey] : undefined);
  if (sp) return cooked ? sp.cooked : sp.raw;
  const words = kinds.map((k) => ING[k].word);
  if (kinds.length === 1) {
    const k = kinds[0]!;
    const n = sorted.length;
    const base = cooked ? SAME_COOKED[k] ?? `${ING[k].word} Roast` : SAME_RAW[k] ?? `${ING[k].word} Bowl`;
    if (n >= 4) return cooked ? `Grand ${base}` : `Big ${base}`;
    return (COUNT_WORD[n] ?? "") + base;
  }
  const hearty = kinds.some((k) => ING[k].hearty);
  const speedy = kinds.some((k) => ING[k].speedy);
  if (kinds.length === 2) {
    const [a, b] = words as [string, string];
    if (!cooked) return `${a} ${b} Mix`;
    if (hearty) return `Hearty ${a} ${b} Stew`;
    if (speedy) return `${a} ${b} Broth`;
    const style = kinds.includes("fish") || kinds.includes("riverTrout") ? "Chowder" : kinds.some((k) => ["sunberry", "cloudberry", "wildberry", "frostberry", "apple", "frostPlum", "banana"].includes(k)) ? "Tart" : "Skillet";
    return `${a} ${b} ${style}`;
  }
  if (kinds.length === 3) {
    if (!cooked) return `${words[0]} ${words[1]} ${words[2]} Bowl`;
    if (hearty) return `Hearty ${words[0]} ${words[2]} Stew`;
    return `${words[0]}, ${words[1]} & ${words[2]} Hotpot`;
  }
  const lead = hearty ? "Royal Hearty" : speedy ? "Fleetfoot" : "Hero's";
  return cooked ? `${lead} ${words[0]} Feast` : `${cap(words[0])} Picnic Platter`;
}

export const dishId = (ings: DishIng[], cooked: boolean) => `dish:${[...ings].sort().join(".")}:${cooked ? "c" : "r"}`;

export function parseDishId(id: string): { ings: DishIng[]; cooked: boolean } | null {
  if (typeof id !== "string" || !id.startsWith("dish:")) return null;
  const parts = id.split(":");
  if (parts.length !== 3 || (parts[2] !== "c" && parts[2] !== "r")) return null;
  const ings = parts[1]!.split(".");
  if (ings.length < 1 || ings.length > 4 || !ings.every(isDishIng)) return null;
  if (ings.length === 1 && parts[2] !== "c") return null;
  return { ings: ings as DishIng[], cooked: parts[2] === "c" };
}
export const isDishId = (id: string) => parseDishId(id) !== null;

/** Yellow bonus hearts a cooked dish gives. */
export function dishYellow(ings: DishIng[], cooked: boolean): number {
  if (!cooked) return 0;
  let y = 0;
  for (const i of ings) y += ING[i].hearty ?? 0;
  if (ings.length >= 4 && new Set(ings).size >= 3) y += 1; // a big feast of many foods is hearty too
  if (y <= 0) return 0;
  return Math.min(YELLOW_MAX_HEARTS, Math.max(2, y + 1));
}
export function dishSpeed(ings: DishIng[]): number {
  return ings.some((i) => ING[i].speedy) ? SPEED_FOOD_S : 0;
}

function makePlan(ings: DishIng[], cooked: boolean, id: string, name: string, hp: number, legacy: boolean): DishPlan {
  return { id, name, hp, cooked, ings: [...ings], speedS: dishSpeed(ings), yellow: dishYellow(ings, cooked), colors: [...ings].sort().map((i) => ING[i].color), legacy };
}

/**
 * What 2-4 foods make. Hearts scale with every ingredient: each one adds its own hearts, so 2 mushrooms cooked
 * together fill exactly twice what 1 cooked mushroom fills, 3 fill three times, and so on.
 * Old mixes of 2+ different old raw foods keep their old ids and names.
 */
export function planDish(list: readonly string[], cooked: boolean): DishPlan | null {
  const ings = list.filter(isDishIng);
  if (ings.length !== list.length || ings.length < 1 || ings.length > 4) return null;
  if (ings.length === 1 && !cooked) return null;
  const kinds = [...new Set(ings)].sort();
  const allOld = ings.every(isOldRaw);
  if (allOld && kinds.length >= 2) {
    if (ings.length >= 3) {
      const sum = ["apple", "banana", "fish"].reduce((a, r) => a + ING[r as DishIng].raw, 0);
      return makePlan(ings, cooked, `mix_any3_${cooked ? "c" : "r"}`, cooked ? "Hero's Feast" : "Picnic Platter", sum + (cooked ? 8 : 4) + 4, true);
    }
    const key = kinds.join("+");
    const lp = LEGACY_PAIRS[key];
    const sum = lp ? kinds.reduce((a, r) => a + ING[r].raw, 0) : ING.apple.raw + ING.fish.raw;
    if (lp) return makePlan(ings, cooked, `mix_${key.replace("+", "_")}_${cooked ? "c" : "r"}`, cooked ? lp.cooked : lp.raw, sum + (cooked ? 8 : 4), true);
    return makePlan(ings, cooked, `mix_any2_${cooked ? "c" : "r"}`, cooked ? "Hot Hotchpotch" : "Mixed Snack", sum + (cooked ? 8 : 4), true);
  }
  const hp = cooked
    ? ings.reduce((a, i) => a + ING[i].cooked, 0)
    : ings.reduce((a, i) => a + ING[i].raw, 0) + HP_PER_HEART; // raw mix: +1 heart, like the old mixes
  return makePlan(ings, cooked, dishId(ings, cooked), dishName(ings, cooked), hp, false);
}

/** Hearts one cooked single food fills (for the "2 mushrooms = double" rule). */
export function singleCookedHp(i: DishIng): number {
  return ING[i].cooked;
}

/** Info for a stored dish id (name, hearts, effects), or null. */
export function dishInfo(id: string): DishPlan | null {
  const p = parseDishId(id);
  return p ? planDish(p.ings, p.cooked) : null;
}

/** Dish picture: plate (raw) or pot with steam (cooked) topped with the ingredient colours, plus a mint leaf /
 *  gold heart badge when it gives speedy feet / yellow hearts. */
export function dishArt(d: DishPlan): { bg: string; draw: string } {
  const spots = [[36, 48], [52, 44], [62, 52], [44, 56], [56, 60], [30, 56], [66, 44], [40, 42]];
  const dots = d.colors
    .map((c, i) => { const [x, y] = spots[i % spots.length]!; return `<circle cx="${x}" cy="${y! + (i >= spots.length ? 8 : 0)}" r="${d.cooked ? 6 : 8}" fill="${c}" stroke="#2a1a0c" stroke-width="1.5"/>`; })
    .join("");
  const base = d.cooked
    ? `<polygon points="14,54 82,54 74,80 22,80" fill="#3a3a44" stroke="#15151a" stroke-width="2"/><ellipse cx="48" cy="54" rx="34" ry="12" fill="#6a6a78" stroke="#15151a" stroke-width="2"/><ellipse cx="48" cy="54" rx="28" ry="9" fill="#c89050"/>`
    : `<ellipse cx="48" cy="62" rx="38" ry="16" fill="#efe6d4" stroke="#6a5a40" stroke-width="2"/><ellipse cx="48" cy="58" rx="30" ry="11" fill="#d8d0bc"/>`;
  const steam = d.cooked ? `<path d="M34 32 Q30 24 36 16" stroke="#efe6d4" stroke-width="3" fill="none" opacity="0.7" stroke-linecap="round"/><path d="M58 30 Q54 20 60 10" stroke="#efe6d4" stroke-width="3" fill="none" opacity="0.7" stroke-linecap="round"/>` : "";
  const badge = d.yellow > 0
    ? `<path d="M80 14 C78 8 70 8 70 15 C70 20 76 24 80 28 C84 24 90 20 90 15 C90 8 82 8 80 14 Z" fill="#ffd23a" stroke="#8a5a00" stroke-width="1.6"/>`
    : d.speedS > 0
      ? `<path d="M70 26 Q72 8 90 8 Q90 26 70 26 Z" fill="#7cf0b0" stroke="#1f6a44" stroke-width="1.6"/><path d="M72 24 L86 11" stroke="#1f6a44" stroke-width="1.4"/>`
      : "";
  return { bg: "#2a2218", draw: base + dots + steam + badge };
}

// ---------------------------------------------------------------- yellow bonus hearts + red-only healing

/** Regular healing: fills missing red hearts up to max, never touches yellow bonus hearts (above max). */
export function healRed(hp: number, max: number, add: number): number {
  if (hp >= max) return hp;
  return Math.min(max, hp + Math.max(0, add));
}
/** Fill every red heart but keep any yellow bonus hearts. */
export function fillRed(hp: number, max: number): number {
  return Math.max(hp, max);
}
/** A hearty dish: fills every red heart and adds its yellow hearts on top (never past YELLOW_MAX_HEARTS). */
export function addYellow(hp: number, max: number, hearts: number): number {
  const cur = Math.max(0, hp - max);
  const next = Math.min(YELLOW_MAX_HEARTS * HP_PER_HEART, cur + hearts * HP_PER_HEART);
  return max + Math.max(cur, next);
}
/** Yellow bonus hp the hero has now. */
export function yellowHp(hp: number, max: number): number {
  return Math.max(0, hp - max);
}
/** Keep yellow bonus hearts when the red maximum changes (outfit swap). */
export function keepYellow(hp: number, oldMax: number, newMax: number): number {
  const y = Math.max(0, hp - oldMax);
  return Math.min(hp, oldMax, newMax) + y;
}

/** Food effects of eating a pantry item (speed / yellow), for old and new foods. */
export function foodEffects(id: string): { speedS: number; yellow: number } {
  const d = dishInfo(id);
  if (d) return { speedS: d.speedS, yellow: d.yellow };
  if ((NEW_FORAGE_FOODS as readonly string[]).includes(id) && ING[id as DishIng].speedy) return { speedS: SPEED_FOOD_S, yellow: 0 };
  return { speedS: 0, yellow: 0 };
}

/** Pantry blurb for a new dish. */
export function dishBlurb(d: DishPlan): string {
  const h = d.hp / HP_PER_HEART;
  let s = `${d.cooked ? "Cooked" : "Mixed"} from ${d.ings.length} foods. Fills ${h} heart${h === 1 ? "" : "s"}.`;
  if (d.yellow > 0) s += ` Gives ${d.yellow} yellow bonus hearts.`;
  if (d.speedS > 0) s += " Speedy feet for 5 minutes.";
  return s;
}
