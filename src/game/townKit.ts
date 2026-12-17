/**
 * Brief 20 phase 3 (Payton): "in Oakstead you get your sword and shield, and then you can leave". Pure rules (no
 * store import) so tests can run them. Nothing new at the top level of a save: `quests.leftTown` / `quests.shieldGift`.
 */
export const TOWN = { x: 0, z: -108 };
/** Past this distance from the green you have left Oakstead (the inn at ~90 m is still town; the field opens past it). */
export const TOWN_EXIT_R = 100;
/** Farther out than this you can only have got there by a warp or an old save, so the rule doesn't apply. */
export const TOWN_FAR_R = TOWN_EXIT_R + 25;

export type KitState = {
  hasSword: boolean;
  hasShield: boolean;
  hasHorse?: boolean;
  gems?: Record<string, boolean>;
  worldsCleared?: readonly string[];
  quests?: Record<string, number> | null;
};

/** Old saves already past the opening are never held in town (any jewel, any temple, a horse, or left before). */
export function leaveExempt(s: KitState): boolean {
  if ((s.quests?.leftTown ?? 0) >= 1) return true;
  if (s.hasHorse) return true;
  if (s.gems && Object.values(s.gems).some(Boolean)) return true;
  return (s.worldsCleared ?? []).some((w) => w !== "meadow");
}

export function mayLeaveTown(s: KitState): boolean {
  return (s.hasSword && s.hasShield) || leaveExempt(s);
}

export function townD(x: number, z: number) {
  return Math.hypot(x - TOWN.x, z - TOWN.z);
}

/**
 * NUM-88 (Kal t1465u: "this little space where Oakstead used to be and I can't move anywhere ... it makes you walk
 * back"): Oakstead moved up its hill (oakHill.ts, ~140, -352) but the edge was still a 100 m circle round the OLD
 * green, so a new player was turned back long before he could reach Ash's Hall. Town is now three capsules: the old
 * green + the home wood where a new game starts, the south road, and the whole Oakstead hill with Ash's Hall on it.
 * Literal numbers on purpose: this file stays import-free so the node tests can transpile it alone.
 */
export type TownZone = { ax: number; az: number; bx: number; bz: number; r: number };
export const TOWN_ZONES: readonly TownZone[] = [
  { ax: 2, az: -96, bx: -26, bz: -151, r: TOWN_EXIT_R }, // old green + the home wood (new-game spawn)
  { ax: 8, az: -150, bx: 10, bz: -300, r: 52 }, // the south road down to the hill path
  { ax: 140, az: -352, bx: 140, bz: -352, r: 128 }, // Oakstead's hill: every house, Ash's Hall included
];
/** Past this far outside every zone only a warp or an old save could have put him: the rule doesn't apply. */
export const TOWN_FAR_OUT = TOWN_FAR_R - TOWN_EXIT_R;
/** Where Ash's Hall's front steps are (oakHill.ts lot "ash": x 164, terrace front z -341.6). */
export const ASH_HALL = { x: 164, z: -343.2 } as const;

/**
 * How far outside town (x, z) is (<= 0: inside) and the point a few steps back inside the nearest zone that the
 * friendly blocker walks him to.
 */
export function townOut(x: number, z: number): { out: number; bx: number; bz: number } {
  let best = { out: Infinity, bx: x, bz: z };
  for (const zn of TOWN_ZONES) {
    const dx = zn.bx - zn.ax, dz = zn.bz - zn.az;
    const L2 = dx * dx + dz * dz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - zn.ax) * dx + (z - zn.az) * dz) / L2)) : 0;
    const px = zn.ax + dx * t, pz = zn.az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    const out = d - zn.r;
    if (out < best.out) {
      const k = d > 1e-6 ? (zn.r - 4.5) / d : 0;
      best = { out, bx: px + (x - px) * k, bz: pz + (z - pz) * k };
    }
  }
  return best;
}

/** NUM-88: show the way to Ash's Hall (signpost arrow, warm beacon, minimap pin) until he carries both. */
export function ashHallGuideOn(s: KitState): boolean {
  return !(s.hasSword && s.hasShield) && !leaveExempt(s);
}

/** What the friendly blocker says: the missing piece, in Ash's words. */
export function blockLine(name: string, s: Pick<KitState, "hasSword" | "hasShield">): string {
  const who = name || "friend";
  if (!s.hasSword && !s.hasShield) return `Ash: Whoa, ${who}! Not without a sword AND a shield. Come to my hall.`;
  if (!s.hasSword) return `Ash: A shield and no sword, ${who}? Come to my hall first.`;
  return `Ash: Not without a shield, ${who}! Finish your lesson in my hall and it's yours.`;
}

/** Ash hands over the wooden shield once the sword lesson (the spin) is done: `quests.ash >= 2`. */
export function shieldDue(s: Pick<KitState, "hasShield" | "quests">): boolean {
  return !s.hasShield && (s.quests?.ash ?? 0) >= 2 && (s.quests?.shieldGift ?? 0) < 1;
}
