/** NUM-237: indoor music chosen from the existing live.house interior detection. */
export type IndoorMusic = "shop" | "house" | "ash" | "special";

const SHOPS = new Set(["shop", "smith", "eatery"]);
const SPECIAL = new Set(["inn", "amber-lantern-inn", "keep-hall", "jail", "sum-shrine", "manor", "loft"]);

export function indoorMusicFor(house: string | null | undefined, world?: string | null): IndoorMusic | null {
  if (!house) return world === "keep" ? "special" : null;
  if (house === "ash") return "ash";
  if (SHOPS.has(house) || house.startsWith("shop-")) return "shop";
  if (SPECIAL.has(house) || /^(magic|haunt)\d+$/.test(house)) return "special";
  return "house";
}
