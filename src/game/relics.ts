/**
 * Temple relics, granted alongside (never instead of) each temple's jewel:
 *  marsh (water temple) -> Water Suit, crater (fire temple) -> Heat Suit, cavern (dark mouth) -> Lantern.
 * Pure helpers so save migration and award rules are unit-tested (scripts/relics.test.mjs).
 */
export type RelicId = "waterSuit" | "heatSuit" | "lantern";
export type SuitWear = "" | "water" | "heat";

export const RELIC_TEMPLE: Record<RelicId, string> = { waterSuit: "marsh", heatSuit: "crater", lantern: "cavern" };
export const RELIC_GEM: Record<RelicId, "sapphire" | "ruby" | "emerald"> = { waterSuit: "sapphire", heatSuit: "ruby", lantern: "emerald" };
export const RELIC_FLAG = { waterSuit: "hasWaterSuit", heatSuit: "hasHeatSuit", lantern: "hasLantern" } as const;

export function relicForWorld(world: string): RelicId | null {
  for (const [id, w] of Object.entries(RELIC_TEMPLE)) if (w === world) return id as RelicId;
  return null;
}

type RelicSave = { hasWaterSuit: boolean; hasHeatSuit: boolean; hasLantern: boolean; wearSuit: SuitWear };

/**
 * Old saves have no relic fields: default to none, but a save that already holds a temple's jewel earned
 * that temple's relic too (the reward came with the jewel), so grant it on load.
 */
export function migrateRelics(p: Record<string, unknown> | null | undefined): RelicSave {
  const q = p ?? {};
  const gems = (q.gems ?? {}) as Record<string, boolean>;
  const has = (k: string, gem: string) => (typeof q[k] === "boolean" ? (q[k] as boolean) : Boolean(gems[gem]));
  const out: RelicSave = {
    hasWaterSuit: has("hasWaterSuit", "sapphire"),
    hasHeatSuit: has("hasHeatSuit", "ruby"),
    hasLantern: has("hasLantern", "emerald"),
    wearSuit: q.wearSuit === "water" || q.wearSuit === "heat" ? q.wearSuit : "",
  };
  if (out.wearSuit === "water" && !out.hasWaterSuit) out.wearSuit = "";
  if (out.wearSuit === "heat" && !out.hasHeatSuit) out.wearSuit = "";
  return out;
}

/**
 * Items that are a temple's own chest prize. An overworld secret may only hand one out once that temple is
 * cleared (a safety net if its chest was missed); before that it pays coins, so no temple's prize arrives early.
 */
export const TEMPLE_ITEM: Record<string, string> = { bow: "cavern", sling: "grove", bombs: "crater", hook: "marsh" }; // Brief 20 phase 11: bow in Sun Hollow, sling in Green Forest

export function outsideMayGrant(item: string, cleared: readonly string[] | null | undefined) {
  const w = TEMPLE_ITEM[item];
  return !w || (cleared ?? []).includes(w);
}

/**
 * Brief 20 phase 13 / old saves: a temple chest whose item you already own never grants it again.
 * Opening it pays rupees instead (Bomb Bag already did this; bow / sling / hook follow the same rule).
 */
export const OWNED_CHEST_RUPEES = 20;
export type ChestOwnerFlags = {
  hasBow?: boolean;
  hasSling?: boolean;
  hasBoom?: boolean;
  hasBombs?: boolean;
  hasHook?: boolean;
};
export function chestItemAlreadyOwned(item: string | undefined, f: ChestOwnerFlags): boolean {
  if (!item) return false;
  if (item === "bow") return Boolean(f.hasBow);
  if (item === "sling") return Boolean(f.hasSling);
  if (item === "boom") return Boolean(f.hasBoom);
  if (item === "bombs") return Boolean(f.hasBombs);
  if (item === "hook") return Boolean(f.hasHook);
  return false;
}

/** Breath (seconds of air) for deep swimming. Gentle: refills fast, empty only costs a little health. */
export const BREATH = { max: 20, refill: 4, hurtEvery: 2.5, hurt: 1 };

export function stepBreath(air: number, dt: number, under: boolean, suit: boolean, max = BREATH.max) {
  if (suit || !under) return { air: Math.min(max, air + dt * BREATH.refill), hurt: false };
  const next = Math.max(0, air - dt);
  return { air: next, hurt: false };
}

/** Heat: a sting every `every` s while in a heat zone without the suit, never more than one per interval. */
export const HEAT = { every: 2.2, hurt: 1 };

/** Lava pools of the fire temples, matching dungeon.tsx RoomDress (per room: big pool + small pool). */
export function lavaPools(rooms: number, roomZ: (i: number) => number) {
  const out: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < rooms; i++) {
    const side = i % 2 ? 1 : -1;
    const px = side * 22;
    const z = roomZ(i);
    out.push({ x: px * 0.45, z, r: 1.55 }, { x: -px * 0.4, z: z + 5, r: 0.85 });
  }
  return out;
}

/** Heat reaches this far past a pool's rim. */
export const HEAT_REACH = 1.8;

export function inHeat(x: number, z: number, pools: { x: number; z: number; r: number }[]) {
  for (const p of pools) if (Math.hypot(x - p.x, z - p.z) < p.r + HEAT_REACH) return true;
  return false;
}

/** Gentle hazard damage: never takes the last heart. */
export function gentleHurt(hp: number, n: number) {
  return hp <= 1 ? hp : Math.max(1, hp - n);
}
