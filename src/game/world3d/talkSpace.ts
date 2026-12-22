/**
 * NUM-142 (Kal: you shouldn't be able to talk to people through doors).
 *
 * Talking needs the hero and the person to be in the same space: both inside the same house, or both outside.
 * The old rule only looked for a house wall between them (solidWallBetween), which failed when
 *  - the hero was inside a house (the wall check was skipped),
 *  - the hero was using a door (house collision is off while live.doorUse is set),
 *  - the house was a rotated town-kit house (collideHouses skips those),
 *  - a villager went inside at night, hid, and stayed at its spot ~2.1 m inside the door.
 * This module is PURE (no three.js / React) so node tests can load it.
 */

export type SpaceHouse = {
  id: string;
  world?: string;
  x: number;
  z: number;
  kind?: string;
  w?: number;
  d?: number;
  yaw?: number;
};

export type DoorUseLike = { id: string; dir: "in" | "out" } | null | undefined;

/** Footprint half-sizes of a house's outside walls (house.tsx houseSize / SHRINE_BODY). */
export function footprintHalf(h: SpaceHouse): { hx: number; hz: number } {
  if (h.kind === "shrine") return { hx: 8.45, hz: 18.1 };
  if (h.kind === "mill") return { hx: 2.4, hz: 2.2 };
  return { hx: (h.w ?? 10.8) * 0.5, hz: (h.d ?? 9.6) * 0.5 };
}

/** True when (x, z) is within the house's outside walls, rotated town-kit houses included. */
export function insideFootprint(h: SpaceHouse, x: number, z: number, pad = 0): boolean {
  const yaw = h.yaw ?? 0;
  const dx = x - h.x;
  const dz = z - h.z;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  // Inverse of faceDir: local +z (the door side) maps to (sin yaw, cos yaw).
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const { hx, hz } = footprintHalf(h);
  return Math.abs(lx) <= hx + pad && Math.abs(lz) <= hz + pad;
}

export type SpaceOpts = {
  houses: readonly SpaceHouse[];
  worldId: string;
  isLive?: (h: SpaceHouse) => boolean;
};

/** The house whose walls hold (x, z), or null outside. The tree house ("yours") stands on a trunk, so the ground under it is outside. */
export function houseContaining(x: number, z: number, o: SpaceOpts): string | null {
  for (const h of o.houses) {
    if ((h.world ?? "meadow") !== o.worldId) continue;
    if (h.id === "yours" || h.kind === "keep") continue;
    if (o.isLive && !o.isLive(h)) continue;
    if (insideFootprint(h, x, z)) return h.id;
  }
  return null;
}

/**
 * Where the hero is. Inside a house, live.house names it, except while walking out through its door
 * (live.house stays set until the exit ends). Outside, live.house is null, except while walking in
 * through a door (house collision is off then, so the hero can be inside the walls).
 */
export function heroSpace(
  hero: { x: number; z: number; house: string | null; doorUse: DoorUseLike },
  o: SpaceOpts,
): string | null {
  if (hero.house) {
    if (hero.doorUse && hero.doorUse.dir === "out") {
      const h = o.houses.find((q) => q.id === hero.house);
      if (h && h.id !== "yours" && h.kind !== "keep" && !insideFootprint(h, hero.x, hero.z)) return null;
    }
    return hero.house;
  }
  if (hero.doorUse) return houseContaining(hero.x, hero.z, o);
  return null;
}

/** Where a person is: an indoor person belongs to their house; anyone else is wherever their spot is. */
export function personSpace(p: { x: number; z: number }, indoor: string | null | undefined, o: SpaceOpts): string | null {
  if (indoor) return indoor;
  return houseContaining(p.x, p.z, o);
}

/** Same space: both outside, or both inside the same house. */
export function sameTalkSpace(a: string | null, b: string | null): boolean {
  return a === b;
}
