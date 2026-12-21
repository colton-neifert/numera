/**
 * Run 488 PICKUP_LABELS (Kal weapons wishlist 5): when he picks something up, a short label with the item name and
 * how many he now has ("Apple x3") pops up, stacks with other pickups and fades. Pure rules (no React).
 */
export type PickupLabel = { id: number; key: string; name: string; count: number; at: number };

export const PICKUP_ITEMS: readonly { key: string; name: string }[] = [
  { key: "apples", name: "Apple" },
  { key: "mushrooms", name: "Mushroom" },
  { key: "rocks", name: "Rock" },
  { key: "wood", name: "Wood" },
  { key: "arrows", name: "Arrow" },
  // NUM-109: no "Bomb x30" label; bombs are infinite with a short cooldown.
  { key: "seeds", name: "Seed" },
  { key: "fish", name: "Fish" },
  { key: "cooked", name: "Cooked Meal" },
  { key: "horseFeed", name: "Horse Feed" },
  { key: "coins", name: "Coin" },
];

export const LABEL_MS = 2600;
export const LABEL_FADE_MS = 600;
export const LABEL_MAX = 4;

type Counts = Record<string, unknown>;
export function countsOf(s: Counts): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of PICKUP_ITEMS) {
    const v = s[it.key];
    out[it.key] = typeof v === "number" ? v : 0;
  }
  return out;
}

let seq = 0;
/** Labels to add when counts go up from prev to next (same pickup again bumps its count and time). */
export function pickupChanges(prev: Record<string, number>, next: Record<string, number>, now: number, list: PickupLabel[]): PickupLabel[] {
  let out = list;
  for (const it of PICKUP_ITEMS) {
    const a = prev[it.key] ?? 0, b = next[it.key] ?? 0;
    if (b <= a) continue;
    out = out.filter((l) => l.key !== it.key);
    out = [...out, { id: ++seq, key: it.key, name: it.name, count: b, at: now }];
  }
  if (out.length > LABEL_MAX) out = out.slice(out.length - LABEL_MAX);
  return out;
}

export const labelAlive = (l: PickupLabel, now: number) => now - l.at < LABEL_MS;
export function labelAlpha(l: PickupLabel, now: number): number {
  const age = now - l.at;
  if (age >= LABEL_MS) return 0;
  if (age > LABEL_MS - LABEL_FADE_MS) return (LABEL_MS - age) / LABEL_FADE_MS;
  return 1;
}
export const labelText = (l: { name: string; count: number }) => l.name + " x" + l.count;
