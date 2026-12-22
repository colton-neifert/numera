/**
 * Run 339 TRAVELING_TRADERS (Payton: people walking around with a big backpack who buy parts/meat and sell stuff).
 * Pure data + trade math, no React, so tests can load it. Talking to one opens a buy/sell board with the line
 * "Got anything to trade, traveler?" Selling uses the existing coins / pantry / parts bags (old saves just have
 * empty parts and still work). No new required save fields.
 */
import { PART_IDS, type PartId } from "../loot";

export const TRADER_GREET = "Got anything to trade, traveler?";

export type Spot = { x: number; z: number };
export type TraderId = (typeof TRADERS)[number]["id"];

export type SellId = "meat" | "roastMeat" | PartId;
export type BuyId = "arrows" | "bombs" | "red" | "blue" | "green";

export type TradeBag = {
  coins: number;
  coinsMax: number;
  hp: number;
  hpMax: number;
  parts: Partial<Record<PartId, number>>;
  pantry: Partial<Record<string, number>>;
  arrows: number;
  arrowsMax: number;
  bombs: number;
  bombsMax: number;
  hasBow: boolean;
  hasBombs: boolean;
};

export type TradeFail = { ok: false; reason: string };
export type TradeOk = { ok: true; bag: TradeBag; note: string; effect?: { potion?: "blue" | "green" } };
export type TradeResult = TradeOk | TradeFail;

/** Stops sit a few metres off each region's waystone / town gate, so traders walk the paths, not the stones. */
export const STOPS: Record<string, Spot> = {
  oak: { x: 8, z: -80 },
  oakEast: { x: 200, z: -72 },
  ring: { x: 500, z: -80 },
  ringEast: { x: 700, z: -200 },
  dunes: { x: 880, z: -400 },
  oakWest: { x: -200, z: -80 },
  pines: { x: -980, z: -80 },
  pinesSouth: { x: -920, z: -400 },
  marsh: { x: -800, z: -800 },
  oakSouth: { x: 0, z: -400 },
  midBeach: { x: -20, z: -800 },
  beach: { x: -40, z: -1280 },
  oakNorth: { x: 200, z: 120 },
  wind: { x: 450, z: 500 },
  frostPath: { x: 200, z: 700 },
  frost: { x: -140, z: 880 },
};

const loop = (...ids: string[]): Spot[] => ids.map((id) => STOPS[id]!);

export const TRADERS = [
  {
    id: "pack-calder",
    name: "Calder",
    pack: "#8a5a32",
    frame: "#6a4424",
    roll: "#5a6a3a",
    route: loop("oak", "oakEast", "ring", "ringEast", "dunes", "ringEast", "ring", "oakEast"),
  },
  {
    id: "pack-rue",
    name: "Rue",
    pack: "#3d6a48",
    frame: "#5a3a22",
    roll: "#6a5340",
    route: loop("oak", "oakWest", "pines", "pinesSouth", "marsh", "pinesSouth", "pines", "oakWest"),
  },
  {
    id: "pack-osmond",
    name: "Osmond",
    pack: "#7a3a32",
    frame: "#4a3220",
    roll: "#3a4a58",
    route: loop("oak", "oakEast", "ring", "oakNorth", "wind", "frostPath", "frost", "frostPath", "wind", "oakNorth", "ring", "oakEast"),
  },
  {
    id: "pack-tavia",
    name: "Tavia",
    pack: "#2a7a78",
    frame: "#6a4a2a",
    roll: "#c47858",
    route: loop("oak", "oakSouth", "midBeach", "beach", "midBeach", "oakSouth"),
  },
] as const;

export const SELL_PRICES: Record<SellId, number> = {
  meat: 5,
  roastMeat: 10,
  bone: 6,
  horn: 8,
  tooth: 7,
  scale: 12,
  // NUM-124: new creature parts
  guts: 9,
  claw: 8,
  feather: 5,
  shell: 10,
  stinger: 8,
  jelly: 7,
  tusk: 11,
  silk: 6,
  sunblossom: 3,
  skybell: 4,
  mint: 3,
  acorn: 2,
  pinecone: 2,
  firefly: 6,
};

export const SELL_LABELS: Record<SellId, string> = {
  meat: "Raw Meat",
  roastMeat: "Roast Meat",
  bone: "Old Bone",
  horn: "Curved Horn",
  tooth: "Sharp Tooth",
  scale: "Bog Scale",
  guts: "Gooey Guts",
  claw: "Curved Claw",
  feather: "Soft Feather",
  shell: "Shiny Shell",
  stinger: "Pointy Stinger",
  jelly: "Wobbly Jelly",
  tusk: "Big Tusk",
  silk: "Sticky Silk",
  sunblossom: "Sunblossom",
  skybell: "Skybell Flower",
  mint: "Meadow Mint",
  acorn: "Acorn",
  pinecone: "Pinecone",
  firefly: "Firefly",
};

export const BUY_WARES: { id: BuyId; name: string; blurb: string; price: number; count?: number }[] = [
  { id: "arrows", name: "5 Arrows", blurb: "A small bundle of arrows.", price: 10, count: 5 },
  // NUM-109: traders no longer sell bomb ammo; square bombs are infinite with a short cooldown.
  { id: "red", name: "Red Potion", blurb: "Warms you. Fills two hearts.", price: 16 },
  { id: "blue", name: "Blue Potion", blurb: "Swift feet for a little while.", price: 20 },
  { id: "green", name: "Green Potion", blurb: "High jumps for a little while.", price: 20 },
];

export function isTraderId(id: string | null | undefined): boolean {
  return Boolean(id && TRADERS.some((t) => t.id === id));
}

export function traderById(id: string) {
  return TRADERS.find((t) => t.id === id);
}

export function pathLen(route: readonly Spot[]): number {
  let n = 0;
  if (route.length < 2) return 0;
  for (let i = 0; i < route.length; i++) {
    const a = route[i]!, b = route[(i + 1) % route.length]!;
    n += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return n;
}

/** Walk `dist` metres along a looping path (the last stop connects back to the first). */
export function alongPath(route: readonly Spot[], dist: number): { x: number; z: number; i: number; yaw: number; seg: number } {
  if (route.length === 0) return { x: 0, z: 0, i: 0, yaw: 0, seg: 0 };
  if (route.length === 1) return { x: route[0]!.x, z: route[0]!.z, i: 0, yaw: 0, seg: 0 };
  const segs: number[] = [];
  let total = 0;
  for (let i = 0; i < route.length; i++) {
    const a = route[i]!, b = route[(i + 1) % route.length]!;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    segs.push(d);
    total += d;
  }
  if (!(total > 0)) return { x: route[0]!.x, z: route[0]!.z, i: 0, yaw: 0, seg: 0 };
  let u = ((dist % total) + total) % total;
  for (let i = 0; i < route.length; i++) {
    const d = segs[i]!;
    if (u > d && i < route.length - 1) {
      u -= d;
      continue;
    }
    const a = route[i]!, b = route[(i + 1) % route.length]!;
    const t = d > 0 ? Math.min(1, u / d) : 0;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    return { x, z, i: t >= 0.999 ? (i + 1) % route.length : i, yaw, seg: i };
  }
  return { x: route[0]!.x, z: route[0]!.z, i: 0, yaw: 0, seg: 0 };
}

export function sellCount(bag: TradeBag, id: SellId): number {
  if (id === "meat" || id === "roastMeat") return Math.max(0, Math.floor(bag.pantry[id] ?? 0));
  return Math.max(0, Math.floor(bag.parts[id] ?? 0));
}

export function sellReason(bag: TradeBag, id: SellId): string {
  if (sellCount(bag, id) < 1) return `You have no ${SELL_LABELS[id]}.`;
  const price = SELL_PRICES[id];
  const room = Math.max(0, (bag.coinsMax ?? 100) - (bag.coins ?? 0));
  if (room <= 0) return "Your wallet is full.";
  if (room < price) return "Your wallet can't take that many glimmers.";
  return "";
}

export function applySell(bag: TradeBag, id: SellId): TradeResult {
  const why = sellReason(bag, id);
  if (why) return { ok: false, reason: why };
  const price = SELL_PRICES[id];
  const next: TradeBag = {
    ...bag,
    coins: bag.coins + price,
    parts: { ...bag.parts },
    pantry: { ...bag.pantry },
  };
  if (id === "meat" || id === "roastMeat") {
    const n = (next.pantry[id] ?? 0) - 1;
    if (n > 0) next.pantry[id] = n;
    else delete next.pantry[id];
  } else {
    const n = (next.parts[id] ?? 0) - 1;
    if (n > 0) next.parts[id] = n;
    else delete next.parts[id];
  }
  return { ok: true, bag: next, note: `Sold ${SELL_LABELS[id]} for ${price} glimmers.` };
}

export function buyWare(id: BuyId) {
  return BUY_WARES.find((w) => w.id === id);
}

export function buyReason(bag: TradeBag, id: BuyId): string {
  const w = buyWare(id);
  if (!w) return "They don't sell that.";
  if ((bag.coins ?? 0) < w.price) return "You need more glimmers.";
  if (id === "arrows") {
    if (!bag.hasBow) return "You'll need a bow first.";
    if ((bag.arrows ?? 0) >= (bag.arrowsMax ?? 30)) return "Your quiver is full.";
  }
  if (id === "red" && (bag.hp ?? 0) >= (bag.hpMax ?? 0)) return "Your hearts are already full.";
  return "";
}

export function applyBuy(bag: TradeBag, id: BuyId): TradeResult {
  const w = buyWare(id);
  if (!w) return { ok: false, reason: "They don't sell that." };
  const why = buyReason(bag, id);
  if (why) return { ok: false, reason: why };
  const next: TradeBag = {
    ...bag,
    coins: bag.coins - w.price,
    parts: { ...bag.parts },
    pantry: { ...bag.pantry },
  };
  if (id === "arrows") next.arrows = Math.min(bag.arrowsMax ?? 30, (bag.arrows ?? 0) + (w.count ?? 5));
  if (id === "red") next.hp = bag.hp >= bag.hpMax ? bag.hp : Math.min(bag.hpMax, bag.hp + 8); // NUM-106: never wipes yellow bonus hearts
  const note =
    id === "red" ? "The red potion warms you. Two hearts filled." :
    id === "blue" ? "The blue potion makes your feet feel light and quick!" :
    id === "green" ? "The green potion makes you feel springy!" :
    `Bought ${w.name}.`;
  return {
    ok: true,
    bag: next,
    note,
    effect: id === "blue" || id === "green" ? { potion: id } : undefined,
  };
}

export const SELL_ORDER: SellId[] = ["meat", "roastMeat", ...PART_IDS];

export function emptyBag(): TradeBag {
  return {
    coins: 0,
    coinsMax: 100,
    hp: 12,
    hpMax: 12,
    parts: {},
    pantry: {},
    arrows: 0,
    arrowsMax: 30,
    bombs: 0,
    bombsMax: 20,
    hasBow: false,
    hasBombs: false,
  };
}
