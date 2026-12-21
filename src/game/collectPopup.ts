/**
 * Run 275: quiet HUD collect popups by the hero's head.
 * Pure helpers: stack/queue, rolling counters, spend vs gain, and head projection.
 */
import { PANTRY, PANTRY_IDS, type PantryId } from "./pantry";
import { isDishId } from "./kitchen106";

export const HP_PER_HEART = 4;
export const FISH_MAX = 12;
export const PANTRY_MAX = 99;
export const HOLD_MS = 1100;
export const FADE_MS = 300;
export const TICK_MS = 70;
export const MAX_CLINKS = 16;
export const MAX_VISIBLE = 3;
export const HEAD_Y = 1.36;
export const HEAD_UP = 0.02;
export const HEAD_RIGHT = 0.14;
export const CAM_FOV = 50;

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
export type CollectDir = "up" | "down";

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
  dir: CollectDir;
};

export type CollectCard = CollectEvent & {
  key: number;
  born: number;
  until: number;
  fading: boolean;
  shown: number;
  from: number;
  lastTick: number;
};

export type Vec3 = { x: number; y: number; z: number };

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
  if (id === "arrows") return s.arrowsMax ?? 30;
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
  // NUM-106: new dishes ("dish:...") pop up with their own dish name too.
  for (const id of Object.keys(s.pantry ?? {})) if (isDishId(id)) snap[`pantry:${id}`] = s.pantry?.[id] ?? 0;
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

export function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${Math.abs(delta)}`;
  return "";
}

/** Show the cap only when the bag is nearly or fully full, so everyday pickups stay clean. */
export function showCap(have: number, max: number | null, full = false): boolean {
  return max != null && (full || have >= max * 0.85);
}

/**
 * How the counter rolls and how many clinks to play. One coin = one clink; five = five;
 * a huge grab is capped so the roll does not last forever, with a bigger step.
 */
export function rollPlan(delta: number): { clinks: number; step: number; duration: number } {
  const n = Math.max(1, Math.round(Math.abs(delta)));
  const clinks = Math.min(MAX_CLINKS, n);
  const step = Math.max(1, Math.ceil(n / MAX_CLINKS));
  return { clinks, step, duration: clinks * TICK_MS };
}

export function collectAria(ev: Pick<CollectEvent, "name" | "have" | "max" | "full" | "kind" | "dir" | "gained">): string {
  const delta = ev.dir === "down" ? -ev.gained : ev.gained;
  const sign = formatDelta(delta);
  if (ev.kind === "heart" || ev.kind === "container") {
    const label = ev.kind === "container" ? "Heart Container" : "Heart";
    const have = formatHearts(ev.have * HP_PER_HEART);
    const max = ev.max != null ? formatHearts(ev.max * HP_PER_HEART) : null;
    return max != null ? `${label}, ${have} of ${max} hearts${ev.full ? ", full" : ""}` : `${label}`;
  }
  const core = ev.max == null ? `${ev.name}, ${ev.have}` : `${ev.name}, ${ev.have} of ${ev.max}`;
  return `${core}${sign ? `, ${sign}` : ""}${ev.full ? ", full" : ""}`;
}

function stackEvent(id: StackId, have: number, gained: number, s: CollectState, dir: CollectDir = "up"): CollectEvent {
  const max = stackMax(id, s);
  const meta = STACK_META[id];
  return {
    id,
    name: meta.name,
    art: meta.art,
    have,
    max,
    gained: Math.abs(gained),
    full: dir === "up" && max != null && have >= max,
    kind: "stack",
    dir,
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
    dir: "up",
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
    dir: "up",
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
    dir: "up",
  };
}

function foodSpent(prev: CollectSnap, next: CollectSnap): boolean {
  for (const k of FOOD_KEYS) if ((next[k] ?? 0) < (prev[k] ?? 0)) return true;
  return false;
}

function eventFrom(ev: CollectEvent): number {
  return ev.dir === "down" ? ev.have + ev.gained : ev.have - ev.gained;
}

/** Diff two snapshots. Heart gains from eating food are ignored (the food itself is the pickup). Coin spends (shops) pop downward. */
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
    if (b > a) evs.push(stackEvent(id, b, b - a, s, "up"));
    else if (b < a && id === "coins") evs.push(stackEvent(id, b, a - b, s, "down"));
  }
  const pantryIds = new Set<string>([...PANTRY_IDS, ...Object.keys(prev), ...Object.keys(next)].map((k) => (k.startsWith("pantry:") ? k.slice(7) : "")).filter((k) => k && ((PANTRY_IDS as string[]).includes(k) || isDishId(k))));
  for (const id of pantryIds) {
    const k = `pantry:${id}`;
    const a = prev[k] ?? 0;
    const b = next[k] ?? 0;
    if (b > a) evs.push(pantryEvent(id as PantryId, b, b - a));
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

function asCard(ev: CollectEvent, now: number): CollectCard {
  const from = eventFrom(ev);
  return {
    ...ev,
    key: nextKey++,
    born: now,
    until: now + ev.gained * TICK_MS + HOLD_MS,
    fading: false,
    shown: from,
    from,
    lastTick: now,
  };
}

function mergeIntoCard(live: CollectCard, ev: CollectEvent, now: number): void {
  live.have = ev.have;
  live.max = ev.max;
  live.full = ev.full;
  live.name = ev.name;
  live.art = ev.art;
  live.kind = ev.kind;
  live.dir = ev.have >= live.shown ? "up" : "down";
  live.gained = Math.abs(ev.have - live.from);
  live.until = now + Math.abs(ev.have - live.shown) * TICK_MS + HOLD_MS;
}

function mergeIntoEvent(into: CollectEvent, ev: CollectEvent): void {
  const from = eventFrom(into);
  into.have = ev.have;
  into.max = ev.max;
  into.full = ev.full;
  into.name = ev.name;
  into.art = ev.art;
  into.kind = ev.kind;
  into.dir = ev.have >= from ? "up" : "down";
  into.gained = Math.abs(ev.have - from);
}

export function applyCollectEvents(
  cards: CollectCard[],
  queue: CollectEvent[],
  events: CollectEvent[],
  now: number,
): { cards: CollectCard[]; queue: CollectEvent[]; snaps: number } {
  const nextCards = cards.map((c) => ({ ...c }));
  const nextQueue = queue.map((e) => ({ ...e }));
  let snaps = 0;
  for (const ev of events) {
    const live = nextCards.find((c) => c.id === ev.id && !c.fading);
    if (live) {
      mergeIntoCard(live, ev, now);
      continue;
    }
    const waiting = nextQueue.find((c) => c.id === ev.id);
    if (waiting) {
      mergeIntoEvent(waiting, ev);
      continue;
    }
    const visible = nextCards.filter((c) => !c.fading).length;
    if (visible < MAX_VISIBLE) {
      nextCards.push(asCard(ev, now));
      snaps += 1;
    } else {
      nextQueue.push({ ...ev });
    }
  }
  return { cards: nextCards, queue: nextQueue, snaps };
}

export function tickCollectCards(
  cards: CollectCard[],
  queue: CollectEvent[],
  now: number,
): { cards: CollectCard[]; queue: CollectEvent[]; clinks: number } {
  let clinks = 0;
  let nextCards: CollectCard[] = cards.map((c) => {
    if (c.fading) return c;
    let shown = c.shown;
    let lastTick = c.lastTick;
    let until = c.until;
    if (shown !== c.have) {
      const remain = c.have - shown;
      const plan = rollPlan(remain);
      const steps = Math.floor((now - lastTick) / TICK_MS);
      if (steps > 0) {
        const dir = remain >= 0 ? 1 : -1;
        const move = Math.min(Math.abs(remain), steps * plan.step);
        shown += dir * move;
        if (dir > 0 && shown > c.have) shown = c.have;
        if (dir < 0 && shown < c.have) shown = c.have;
        clinks += Math.min(steps, plan.clinks);
        lastTick += steps * TICK_MS;
        if (shown === c.have) until = lastTick + HOLD_MS;
      }
    }
    if (shown === c.have && now >= until) return { ...c, shown, lastTick, until: now + FADE_MS, fading: true };
    return { ...c, shown, lastTick, until };
  });
  nextCards = nextCards.filter((c) => !(c.fading && now >= c.until));
  const nextQueue = queue.map((e) => ({ ...e }));
  while (nextQueue.length && nextCards.filter((c) => !c.fading).length < MAX_VISIBLE) {
    const ev = nextQueue.shift()!;
    nextCards.push(asCard(ev, now));
  }
  return { cards: nextCards, queue: nextQueue, clinks };
}

/** Project a world point with a Y-up look-at camera (Three.js / OpenGL style). */
export function projectWorldToScreen(
  px: number,
  py: number,
  pz: number,
  cam: Vec3,
  look: Vec3,
  fovDeg: number,
  aspect: number,
  width: number,
  height: number,
): { x: number; y: number; depth: number } | null {
  const zx = cam.x - look.x, zy = cam.y - look.y, zz = cam.z - look.z;
  const zl = Math.hypot(zx, zy, zz) || 1;
  const bx = zx / zl, by = zy / zl, bz = zz / zl;
  let rx = by * 0 - 1 * bz, ry = bz * 0 - bx * 0, rz = bx * 1 - by * 0;
  // right = worldUp × back
  rx = 1 * bz - 0 * by;
  ry = 0 * bx - 0 * bz;
  rz = 0 * by - 1 * bx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  const ux = by * rz - bz * ry, uy = bz * rx - bx * rz, uz = bx * ry - by * rx;
  const vx = px - cam.x, vy = py - cam.y, vz = pz - cam.z;
  const vxr = vx * rx + vy * ry + vz * rz;
  const vyr = vx * ux + vy * uy + vz * uz;
  const vzr = vx * bx + vy * by + vz * bz;
  if (vzr >= -0.08) return null;
  const f = 1 / Math.tan((fovDeg * Math.PI / 180) / 2);
  const ndcX = (vxr * f / aspect) / -vzr;
  const ndcY = (vyr * f) / -vzr;
  return { x: (ndcX * 0.5 + 0.5) * width, y: (-ndcY * 0.5 + 0.5) * height, depth: -vzr };
}

/** World point a little above and to the camera-right of the hero's head. */
export function headPopupWorld(hero: Vec3, cam: Vec3, look: Vec3): Vec3 {
  const zx = cam.x - look.x, zy = cam.y - look.y, zz = cam.z - look.z;
  const zl = Math.hypot(zx, zy, zz) || 1;
  const bx = zx / zl, by = zy / zl, bz = zz / zl;
  let rx = 1 * bz, ry = 0, rz = -1 * bx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  return {
    x: hero.x + rx * HEAD_RIGHT,
    y: hero.y + HEAD_Y + HEAD_UP,
    z: hero.z + rz * HEAD_RIGHT,
  };
}
