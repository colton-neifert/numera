/**
 * Run 274 Phase A: quiet HUD collect popups.
 * Pure queue/stack helpers so pickups can share one stylish card, merge rapid
 * grabs of the same item, and wait in line when several kinds arrive at once.
 */
import { PANTRY, PANTRY_IDS, type PantryId } from "./pantry";

export const HP_PER_HEART = 4;
export const FISH_MAX = 12;
export const PANTRY_MAX = 99;
export const HOLD_MS = 1800;
export const FADE_MS = 320;
export const MAX_VISIBLE = 3;

export const STACK_IDS = [
  "coins",
  "arrows",
  "bombs",
  "seeds",
  "apples",
  "mushrooms",
  "rocks",
  "wood",
  "fish",
  "cooked",
] as const;

export type StackId = (typeof STACK_IDS)[number];
export type CollectId = StackId | "keys" | "heart" | "container" | `pantry:${PantryId}`;

export type CollectKind = "stack" | "heart" | "container";

export type CollectState = {
  screen?: string;
  coins?: number;
  coinsMax?: number;
  arrows?: number;
  arrowsMax?: number;
  bombs?: number;
  bombsMax?: number;
  seeds?: number;
  seedsMax?: number;
  apples?: number;
  mushrooms?: number;
  rocks?: number;
  wood?: number;
  fish?: number;
  cooked?: number;
  pantry?: Partial<Record<string, number>>;
  hp?: number;
  heartsExtra?: number;
  xp?: number;
  maxHp?: number;
};

export type CollectSnap = Record<string, number>;

export type CollectEvent = {
  id: CollectId;
  name: string;
  art: string;
  have: number;
  max: number | null;
  gained: number;
  full: boolean;
  kind: CollectKind;
};

export type CollectCard = CollectEvent & {
  key: number;
  born: number;
  until: number;
  fading: boolean;
};

const STACK_META: Record<StackId, { name: string; art: string }> = {
  coins: { name: "Rupees", art: "rupee" },
  arrows: { name: "Arrows", art: "arrows" },
  bombs: { name: "Bombs", art: "bomb" },
  seeds: { name: "Seeds", art: "seed" },
  apples: { name: "Apples", art: "apple" },
  mushrooms: { name: "Heart Mushrooms", art: "mushroom" },
  rocks: { name: "Rocks", art: "rock" },
  wood: { name: "Wood", art: "wood" },
  fish: { name: "Fish", art: "fish" },
  cooked: { name: "Cooked Fish", art: "cooked" },
};

const FOOD_KEYS = new Set<string>(["apples", "mushrooms", "fish", "cooked", ...PANTRY_IDS.map((id) => `pantry:${id}`)]);

export function stackMax(id: StackId, s: CollectState): number | null {
  if (id === "coins") return s.coinsMax ?? 100;
  if (id === "arrows") return s.arrowsMax ?? 20;
  if (id === "bombs") return s.bombsMax ?? 20;
  if (id === "seeds") return s.seedsMax ?? 20;
  if (id === "fish") return FISH_MAX;
  return null;
}

export function collectSnapshot(s: CollectState, keys = 0): CollectSnap {
  const snap: CollectSnap = {
    coins: s.coins ?? 0,
    arrows: s.arrows ?? 0,
    bombs: s.bombs ?? 0,
    seeds: s.seeds ?? 0,
    apples: s.apples ?? 0,
    mushrooms: s.mushrooms ?? 0,
    rocks: s.rocks ?? 0,
    wood: s.wood ?? 0,
    fish: s.fish ?? 0,
    cooked: s.cooked ?? 0,
    keys,
    hp: s.hp ?? 0,
    heartsExtra: s.heartsExtra ?? 0,
  };
  for (const id of PANTRY_IDS) snap[`pantry:${id}`] = s.pantry?.[id] ?? 0;
  return snap;
}

export function formatHearts(hp: number): string {
  const h = Math.max(0, hp) / HP_PER_HEART;
  const whole = Math.floor(h + 1e-6);
  const half = h - whole >= 0.4;
  if (!whole && !half) return "0";
  return `${whole || ""}${half ? "½" : ""}` || "0";
}

export function formatCollectCount(have: number, max: number | null, full = false): string {
  const left = String(have);
  if (max == null) return full ? `${left}  Full` : left;
  return full ? `${left}  /  ${max}  Full` : `${left}  /  ${max}`;
}

export function collectAria(ev: Pick<CollectEvent, "name" | "have" | "max" | "full" | "kind">): string {
  if (ev.kind === "heart" || ev.kind === "container") {
    const label = ev.kind === "container" ? "Heart Container" : "Heart";
    const have = formatHearts(ev.have * HP_PER_HEART);
    const max = ev.max != null ? formatHearts(ev.max * HP_PER_HEART) : null;
    return max != null ? `${label}, ${have} of ${max} hearts${ev.full ? ", full" : ""}` : `${label}`;
  }
  if (ev.max == null) return `${ev.name}, ${ev.have}`;
  return `${ev.name}, ${ev.have} of ${ev.max}${ev.full ? ", full" : ""}`;
}

function stackEvent(id: StackId, have: number, gained: number, s: CollectState): CollectEvent {
  const max = stackMax(id, s);
  const meta = STACK_META[id];
  return {
    id,
    name: meta.name,
    art: meta.art,
    have,
    max,
    gained,
    full: max != null && have >= max,
    kind: "stack",
  };
}

function pantryEvent(id: PantryId, have: number, gained: number): CollectEvent {
  const max = PANTRY_MAX;
  return {
    id: `pantry:${id}`,
    name: PANTRY[id]?.name ?? "Item",
    art: id,
    have,
    max,
    gained,
    full: have >= max,
    kind: "stack",
  };
}

export function heartEvent(hp: number, maxHp: number, kind: "heart" | "container" = "heart"): CollectEvent {
  const have = Math.round((hp / HP_PER_HEART) * 2) / 2;
  const max = Math.round((maxHp / HP_PER_HEART) * 2) / 2;
  return {
    id: kind,
    name: kind === "container" ? "Heart Container" : "Heart",
    art: "heart",
    have,
    max,
    gained: kind === "container" ? 1 : have,
    full: hp >= maxHp - 1e-6,
    kind,
  };
}

export function keyEvent(have: number, gained: number): CollectEvent {
  return {
    id: "keys",
    name: "Small Key",
    art: "key",
    have,
    max: null,
    gained,
    full: false,
    kind: "stack",
  };
}

function foodSpent(prev: CollectSnap, next: CollectSnap): boolean {
  for (const k of FOOD_KEYS) if ((next[k] ?? 0) < (prev[k] ?? 0)) return true;
  return false;
}

/** Diff two snapshots. Heart gains from eating food are ignored (the food itself is the pickup). */
export function diffCollects(prev: CollectSnap, next: CollectSnap, s: CollectState): CollectEvent[] {
  const evs: CollectEvent[] = [];
  const ate = foodSpent(prev, next);
  const maxHp = s.maxHp ?? 0;
  if ((next.heartsExtra ?? 0) > (prev.heartsExtra ?? 0)) {
    evs.push(heartEvent(next.hp ?? 0, maxHp, "container"));
  } else if ((next.hp ?? 0) > (prev.hp ?? 0) && !ate && maxHp > 0) {
    evs.push(heartEvent(next.hp ?? 0, maxHp, "heart"));
  }
  for (const id of STACK_IDS) {
    const a = prev[id] ?? 0;
    const b = next[id] ?? 0;
    if (b > a) evs.push(stackEvent(id, b, b - a, s));
  }
  for (const id of PANTRY_IDS) {
    const k = `pantry:${id}`;
    const a = prev[k] ?? 0;
    const b = next[k] ?? 0;
    if (b > a) evs.push(pantryEvent(id, b, b - a));
  }
  if ((next.keys ?? 0) > (prev.keys ?? 0)) evs.push(keyEvent(next.keys ?? 0, (next.keys ?? 0) - (prev.keys ?? 0)));
  return evs;
}

/** When entering the overworld or loading a save, keep the new counts but do not pop. */
export function shouldPrimeCollects(prevScreen: string | undefined, screen: string | undefined): boolean {
  return prevScreen !== "overworld" || screen !== "overworld";
}

let nextKey = 1;

export function resetCollectKeys(): void {
  nextKey = 1;
}

function mergeEvent(into: CollectEvent, ev: CollectEvent): void {
  into.have = ev.have;
  into.max = ev.max;
  into.gained += ev.gained;
  into.full = ev.full;
  into.name = ev.name;
  into.art = ev.art;
  into.kind = ev.kind;
}

export function applyCollectEvents(
  cards: CollectCard[],
  queue: CollectEvent[],
  events: CollectEvent[],
  now: number,
): { cards: CollectCard[]; queue: CollectEvent[] } {
  const nextCards = cards.map((c) => ({ ...c }));
  const nextQueue = queue.map((e) => ({ ...e }));
  for (const ev of events) {
    const live = nextCards.find((c) => c.id === ev.id && !c.fading);
    if (live) {
      mergeEvent(live, ev);
      live.until = now + HOLD_MS;
      continue;
    }
    const waiting = nextQueue.find((c) => c.id === ev.id);
    if (waiting) {
      mergeEvent(waiting, ev);
      continue;
    }
    const visible = nextCards.filter((c) => !c.fading).length;
    if (visible < MAX_VISIBLE) {
      nextCards.push({ ...ev, key: nextKey++, born: now, until: now + HOLD_MS, fading: false });
    } else {
      nextQueue.push({ ...ev });
    }
  }
  return { cards: nextCards, queue: nextQueue };
}

export function tickCollectCards(
  cards: CollectCard[],
  queue: CollectEvent[],
  now: number,
): { cards: CollectCard[]; queue: CollectEvent[] } {
  let nextCards: CollectCard[] = cards.map((c) => {
    if (!c.fading && now >= c.until) return { ...c, fading: true, until: now + FADE_MS };
    return c;
  });
  nextCards = nextCards.filter((c) => !(c.fading && now >= c.until));
  const nextQueue = queue.map((e) => ({ ...e }));
  while (nextQueue.length && nextCards.filter((c) => !c.fading).length < MAX_VISIBLE) {
    const ev = nextQueue.shift()!;
    nextCards.push({ ...ev, key: nextKey++, born: now, until: now + HOLD_MS, fading: false });
  }
  return { cards: nextCards, queue: nextQueue };
}
