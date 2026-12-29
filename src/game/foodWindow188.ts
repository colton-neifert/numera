// NUM-188 FOOD WINDOWS (Kal, Dec 29 t2063u): "houses that have ... a big open area, and there's a person standing
// behind it in their house, and they sell stuff, and you can talk to them and pick what you wanna buy, and then it'll
// show them walk away and do a bunch of cooking and then come back with it. Steaming hot. Make sure to have a timer."
// Plus "people be able to teach you recipes if you ask".
//
// Pure rules (no three / react) so node tests load it directly. Orders and learned recipes live in the saved
// `quests` map (keys "fw188:..." and "recipe188:..."), so they ride along with every save slot and old saves
// simply start with none. Every dish sold or taught is a real dish from the existing cooking system (kitchen106).
import { ING, planDish, type DishIng } from "./kitchen106";
import { PANTRY } from "./pantry";
import { ALDERHAVEN_NPCS } from "./world3d/alderhavenRules";

const ALDER_TAMSIN = ALDERHAVEN_NPCS.find((n) => n.id === "alder-tamsin")!;
const ALDER_ROWAN = ALDERHAVEN_NPCS.find((n) => n.id === "alder-rowan")!;

export type Quests = Record<string, number>;

export type FoodItem = {
  /** Pantry id of the dish (a kitchen106 dish or an old cooked food). */
  dish: string;
  price: number;
  /** Seconds the cook takes (about 10-20). */
  cookS: number;
};

export type FoodWindow = {
  id: string;
  /** House this window belongs to (Oakstead lot id or Alderhaven building id). */
  house: string;
  town: "Oakstead" | "Alderhaven";
  shopName: string;
  cookName: string;
  greet: string;
  menu: FoodItem[];
  /** Recipe this cook teaches when asked. */
  recipe: string;
  look: { tunic: string; hair: string; skin: string; apron: string; longHair?: boolean };
};

export const FOOD_WINDOWS: readonly FoodWindow[] = [
  {
    id: "oak-hearth",
    house: "oak0",
    town: "Oakstead",
    shopName: "Hearth Kitchen",
    cookName: "Cook Marigold",
    greet: "Welcome to the Hearth Kitchen! Everything is cooked fresh, right here.",
    menu: [
      { dish: "dish:hearthPumpkin.hearthPumpkin:c", price: 12, cookS: 14 },
      { dish: "dish:mushroom.mushroom:c", price: 10, cookS: 12 },
      { dish: "dish:apple:c", price: 6, cookS: 10 },
    ],
    recipe: "pumpkin-soup",
    look: { tunic: "#b5563a", hair: "#6a3a1c", skin: "#e8b890", apron: "#f0e6d0", longHair: true },
  },
  {
    id: "alder-berry",
    house: "alder-cot-1",
    town: "Alderhaven",
    shopName: "Berry Oven",
    cookName: "Cook Pippin",
    greet: "Hello there! The Berry Oven has warm tarts and sweet bakes today.",
    menu: [
      { dish: "dish:sunberry.sunberry:c", price: 9, cookS: 12 },
      { dish: "dish:honeycomb.sunberry:c", price: 14, cookS: 15 },
      { dish: "dish:apple.sunberry.swiftMint:c", price: 16, cookS: 16 },
    ],
    recipe: "sunberry-tart",
    look: { tunic: "#3f6fa8", hair: "#2e2018", skin: "#c8906a", apron: "#e8dcc0" },
  },
  {
    id: "alder-river",
    house: "alder-cot-4",
    town: "Alderhaven",
    shopName: "Riverside Pot",
    cookName: "Cook Odell",
    greet: "Come on up! The Riverside Pot makes hearty fish dishes and warm soup.",
    menu: [
      { dish: "dish:fish.mushroom:c", price: 15, cookS: 16 },
      { dish: "dish:riverTrout.swiftMint:c", price: 18, cookS: 18 },
      { dish: "dish:chanterelle.meadowTruffle:c", price: 24, cookS: 20 },
    ],
    recipe: "fish-stew",
    look: { tunic: "#4f7a48", hair: "#8a8a86", skin: "#d8a880", apron: "#d8ccb0" },
  },
];

export const foodWindowById = (id: string) => FOOD_WINDOWS.find((w) => w.id === id);

export function dishName(id: string): string {
  return PANTRY[id]?.name ?? id;
}
export function dishHearts(id: string): number {
  return (PANTRY[id]?.hp ?? 0) / 4;
}

/* ------------------------------------------------------------------ orders */

export type OrderPhase = "none" | "cooking" | "ready";
export type OrderView = {
  phase: OrderPhase;
  dish: string;
  /** Seconds left on the cooking timer (0 when ready). */
  left: number;
  total: number;
  /** 0..1 cooking progress. */
  progress: number;
};

const K = (id: string, k: string) => `fw188:${id}:${k}`;
/** Wall-clock seconds. */
export const wallNow = () => Date.now() / 1000;

function itemOf(w: FoodWindow, idx: number): FoodItem | null {
  return idx >= 1 && idx <= w.menu.length ? w.menu[idx - 1]! : null;
}

/** Current order at a window. `now` is wall seconds; `away` is seconds the game was closed (added on load). */
export function orderView(q: Quests | undefined, id: string, now = wallNow()): OrderView {
  const w = foodWindowById(id);
  const none: OrderView = { phase: "none", dish: "", left: 0, total: 0, progress: 0 };
  if (!w || !q) return none;
  const idx = q[K(id, "item")] ?? 0;
  const item = itemOf(w, idx);
  if (!item) return none;
  const st = q[K(id, "st")] ?? 0;
  if (st === 2) return { phase: "ready", dish: item.dish, left: 0, total: item.cookS, progress: 1 };
  if (st !== 1) return none;
  const start = q[K(id, "t0")] ?? now;
  const away = q[K(id, "away")] ?? 0;
  // A clock that jumped backwards never makes the wait longer than the full cook time.
  const elapsed = Math.max(0, now - start) + away;
  const left = Math.max(0, Math.min(item.cookS, item.cookS - elapsed));
  if (left <= 0) return { phase: "ready", dish: item.dish, left: 0, total: item.cookS, progress: 1 };
  return { phase: "cooking", dish: item.dish, left, total: item.cookS, progress: 1 - left / item.cookS };
}

export type OrderResult =
  | { ok: true; quests: Quests; coins: number; line: string }
  | { ok: false; reason: "busy" | "coins" | "bad"; line: string };

/** Pay once and start cooking. Refuses while an order is cooking or waiting on the counter, and when coins are short. */
export function placeOrder(q: Quests | undefined, coins: number, id: string, menuIdx: number, now = wallNow()): OrderResult {
  const w = foodWindowById(id);
  const item = w ? w.menu[menuIdx] : undefined;
  if (!w || !item) return { ok: false, reason: "bad", line: "Sorry, we don't have that today." };
  const cur = orderView(q, id, now);
  if (cur.phase === "cooking") return { ok: false, reason: "busy", line: `Your ${dishName(cur.dish)} is still cooking! It'll be ready in ${Math.ceil(cur.left)} seconds.` };
  if (cur.phase === "ready") return { ok: false, reason: "busy", line: `Your ${dishName(cur.dish)} is waiting for you on the counter!` };
  if (coins < item.price) return { ok: false, reason: "coins", line: `The ${dishName(item.dish)} costs ${item.price} coins. You have ${coins}.` };
  const next = { ...(q ?? {}) };
  next[K(id, "item")] = menuIdx + 1;
  next[K(id, "st")] = 1;
  next[K(id, "t0")] = now;
  delete next[K(id, "away")];
  return { ok: true, quests: next, coins: coins - item.price, line: `One ${dishName(item.dish)}, coming right up! It'll be ready in ${item.cookS} seconds.` };
}

/** Mark a finished cook as served (dish waiting on the counter). Returns new quests or null if nothing changed. */
export function markReady(q: Quests | undefined, id: string, now = wallNow()): Quests | null {
  if (!q || (q[K(id, "st")] ?? 0) !== 1) return null;
  if (orderView(q, id, now).phase !== "ready") return null;
  return { ...q, [K(id, "st")]: 2 };
}

export type TakeResult = { ok: true; quests: Quests; dish: string } | { ok: false; reason: "none" | "cooking" | "full" };

/** Pick up the dish on the counter. If the backpack can't hold it, it stays on the counter. */
export function takeDish(q: Quests | undefined, id: string, canHold: (dish: string) => boolean, now = wallNow()): TakeResult {
  const v = orderView(q, id, now);
  if (v.phase === "none") return { ok: false, reason: "none" };
  if (v.phase === "cooking") return { ok: false, reason: "cooking" };
  if (!canHold(v.dish)) return { ok: false, reason: "full" };
  const next = { ...(q ?? {}) };
  delete next[K(id, "item")];
  delete next[K(id, "st")];
  delete next[K(id, "t0")];
  delete next[K(id, "away")];
  return { ok: true, quests: next, dish: v.dish };
}

/**
 * On load: wall time passed while the game was closed still counts, but only the gap since the last save, and it is
 * folded into "away" so later clock changes can't undo it. Call once per load with the saved time (ms).
 */
export function catchUpOrders(q: Quests | undefined, savedAtMs: number | undefined, now = wallNow()): Quests | null {
  if (!q || !savedAtMs) return null;
  let changed = false;
  const next = { ...q };
  for (const w of FOOD_WINDOWS) {
    if ((next[K(w.id, "st")] ?? 0) !== 1) continue;
    const gap = Math.max(0, now - savedAtMs / 1000);
    next[K(w.id, "away")] = (next[K(w.id, "away")] ?? 0) + gap;
    next[K(w.id, "t0")] = now;
    changed = true;
  }
  return changed ? next : null;
}

/* ------------------------------------------------------------------ cook show */

export type CookAct = "wait" | "toKitchen" | "chop" | "stir" | "taste" | "plate" | "toCounter" | "serve" | "idle";

/** What the cook is doing, from the order progress. Walks back to the kitchen, chops, stirs, tastes, plates, walks back. */
export function cookActAt(v: OrderView, serveU = 1): { act: CookAct; u: number } {
  if (v.phase === "none") return { act: "idle", u: 0 };
  if (v.phase === "ready") return { act: serveU < 1 ? "serve" : "wait", u: serveU };
  const p = v.progress;
  const seg = (a: number, b: number, act: CookAct) => ({ act, u: Math.max(0, Math.min(1, (p - a) / (b - a))) });
  if (p < 0.1) return seg(0, 0.1, "toKitchen");
  if (p < 0.34) return seg(0.1, 0.34, "chop");
  if (p < 0.58) return seg(0.34, 0.58, "stir");
  if (p < 0.72) return seg(0.58, 0.72, "taste");
  if (p < 0.86) return seg(0.72, 0.86, "plate");
  return seg(0.86, 1, "toCounter");
}

/** The cook's real-word line while cooking (shown over the cook's head). */
export function cookSay(act: CookAct, dish: string): string {
  const d = dishName(dish);
  switch (act) {
    case "toKitchen":
      return `One ${d}, coming right up!`;
    case "chop":
      return "First, chop the fresh bits!";
    case "stir":
      return "Now stir it over the fire.";
    case "taste":
      return "Let me taste it... Yum!";
    case "plate":
      return "Onto a nice warm plate.";
    case "toCounter":
    case "serve":
      return `Here comes your ${d}!`;
    case "wait":
      return `Your ${d} is ready!`;
    default:
      return "";
  }
}

/** "0:12" */
export function timerLabel(left: number): string {
  const s = Math.max(0, Math.ceil(left));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Food stays steaming hot for this long after you pick it up (seconds). */
export const HOT_S = 90;

/* ------------------------------------------------------------------ recipes */

export type Recipe = {
  id: string;
  name: string;
  /** Ingredients, in simple words. */
  ings: DishIng[];
  /** Pantry id the recipe makes. */
  dish: string;
  steps: string[];
  teacher: string;
};

const cookSteps = (ings: DishIng[]) => [
  `Put ${listWords(ings.map((i) => ING[i].name))} in your backpack.`,
  "Go to a cook fire.",
  ings.length > 1 ? "Open the mix box, pick these foods, and cook them together." : "Press Cook next to it.",
  "Eat it from your backpack while it's warm!",
];
function listWords(xs: string[]): string {
  if (xs.length <= 1) return xs[0] ?? "";
  return xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
}
const mk = (id: string, ings: DishIng[], teacher: string, name?: string): Recipe => {
  const plan = planDish(ings, true)!;
  return { id, name: name ?? plan.name, ings, dish: plan.id, steps: cookSteps(ings), teacher };
};

export const RECIPES: readonly Recipe[] = [
  mk("pumpkin-soup", ["hearthPumpkin", "hearthPumpkin"], "Cook Marigold"),
  mk("sunberry-tart", ["sunberry", "sunberry"], "Cook Pippin"),
  mk("fish-stew", ["fish", "mushroom"], "Cook Odell"),
  mk("mushroom-skewer", ["mushroom", "mushroom"], "the Oakstead pizza baker"),
  mk("honeybun", ["honeycomb", "sweetAcorn"], "Baker Tamsin"),
  mk("apple-pie", ["apple", "flower"], "Vendor Rowan"),
];
export const recipeById = (id: string) => RECIPES.find((r) => r.id === id);

/** Other villagers (not cooks at a window) who teach a recipe when you ask. */
export const RECIPE_TEACHERS: readonly { id: string; name: string; x: number; z: number; recipe: string }[] = [
  { id: "oak-pizza-baker", name: "Pizza Baker", x: 58, z: -293, recipe: "mushroom-skewer" },
  { id: "alder-tamsin", name: "Baker Tamsin", x: ALDER_TAMSIN.x, z: ALDER_TAMSIN.z, recipe: "honeybun" },
  { id: "alder-rowan", name: "Vendor Rowan", x: ALDER_ROWAN.x, z: ALDER_ROWAN.z, recipe: "apple-pie" },
];

const RK = (id: string) => `recipe188:${id}`;
export const knowsRecipe = (q: Quests | undefined, id: string) => Boolean(q && (q[RK(id)] ?? 0) > 0);
export function learnRecipe(q: Quests | undefined, id: string): { quests: Quests; isNew: boolean } {
  const isNew = !knowsRecipe(q, id);
  return { quests: { ...(q ?? {}), [RK(id)]: 1 }, isNew };
}
export function knownRecipes(q: Quests | undefined): Recipe[] {
  return RECIPES.filter((r) => knowsRecipe(q, r.id));
}

export function teachLine(r: Recipe, isNew: boolean): string {
  const ing = listWords(r.ings.map((i) => ING[i].name));
  return isNew
    ? `Sure! Here's how to make ${r.name}. You need ${ing}. I wrote it in your recipe list.`
    : `You already know ${r.name}! It's in your recipe list. You need ${ing}.`;
}

export function recipeWords(r: Recipe): { ingredients: string; steps: string[] } {
  return { ingredients: listWords(r.ings.map((i) => ING[i].name)), steps: r.steps };
}
