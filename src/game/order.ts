/**
 * Brief 20 phase 2 (Payton): the three jewel temples go IN ORDER - Fire (Cinder Pit, `crater`), then Water (Reed Crypt,
 * `marsh`), then Forest (Sun Hollow, `cavern`). Pure helpers (no store import) so tests can run them directly.
 * World ids are kept for saves. Nothing new is saved: `heard_<world>` / `wayMet` live in `quests` and default to 0.
 */
export const JEWEL_ORDER = ["crater", "marsh", "cavern"] as const;
export type JewelWorld = (typeof JEWEL_ORDER)[number];

/**
 * Until phase 5 (the Waystone Hollow fall) lands, the Fire Temple's way in is the old red crater arch, open from the
 * start (the Song-of-Storms crag is gone), so the game stays finishable at every step. Phase 5 flips this to `true`:
 * then Fire opens only once Garrow has spoken (`quests.wayMet >= 1`).
 */
export const FIRE_NEEDS_WAYSTONE = true; // phase 5: the old red arch is gone; the Waystone Hollow shaft is the way in

/** Brief 20 phase 8: the Reed Crypt's way in is the pond whirlpool now; its old "wet mouth" arch is gone from the field. */
export const MARSH_BY_POND = true;

type Q = Record<string, number> | undefined | null;

export function isJewelWorld(w: string): w is JewelWorld {
  return (JEWEL_ORDER as readonly string[]).includes(w);
}

/** Heard of a temple: told about it, it's cleared, or the one before it is cleared (old saves). */
export function heard(world: JewelWorld, cleared: readonly string[], quests: Q): boolean {
  if ((quests?.[`heard_${world}`] ?? 0) >= 1 || cleared.includes(world)) return true;
  const i = JEWEL_ORDER.indexOf(world);
  if (i === 0) return !FIRE_NEEDS_WAYSTONE || (quests?.wayMet ?? 0) >= 1;
  return cleared.includes(JEWEL_ORDER[i - 1]!);
}

/** A jewel temple can be entered (its field entrance is drawn and walkable). */
export function jewelOpen(world: JewelWorld, cleared: readonly string[], quests: Q): boolean {
  if (cleared.includes(world)) return true;
  const i = JEWEL_ORDER.indexOf(world);
  if (i === 0) return !FIRE_NEEDS_WAYSTONE || (quests?.wayMet ?? 0) >= 1;
  return cleared.includes(JEWEL_ORDER[i - 1]!) || (quests?.[`heard_${world}`] ?? 0) >= 1;
}

/** The next jewel temple still to clear (in the new order), or null once all three are done. */
export function nextJewelTemple(cleared: readonly string[]): JewelWorld | null {
  return JEWEL_ORDER.find((w) => !cleared.includes(w)) ?? null;
}

/** Map marker: only the next open, uncleared temple is shown. */
export function mapTemple(cleared: readonly string[], quests: Q): JewelWorld | null {
  const n = nextJewelTemple(cleared);
  return n && jewelOpen(n, cleared, quests) ? n : null;
}

/**
 * Brief 20 phase 6: sealed in. In a jewel temple you haven't cleared there's no walking back out of room 0 - the
 * way out is the boss room's ride up. For now only the Cinder Pit (its way in is the Waystone shaft); the Reed
 * Crypt and Sun Hollow follow when their new entrances land (phases 8 and 11).
 */
export function sealedIn(world: string, cleared: readonly string[]): boolean {
  if (world === "crater") return FIRE_NEEDS_WAYSTONE && !cleared.includes("crater");
  // Brief 20 phase 9a: the Reed Crypt's way in is the pond swirl (no swimming back up it).
  if (world === "marsh") return MARSH_BY_POND && !cleared.includes("marsh");
  return false;
}

/**
 * Brief 20 phase 8: after the Fire Jewel, Garrow tells you about water (`heard_marsh`). Only then does the pond
 * whirlpool (the Reed Crypt's new way in) appear, the Waystone's blue beam stand over the pond, and the Hollow's far
 * gap open onto the field. Old saves that cleared the Cinder Pit the old way (never came up the shaft, so `wayMet`
 * is not 2) count as told; a save that just rode the lift up (`wayMet` 2) waits for Garrow's talk.
 */
export function marshRevealed(cleared: readonly string[], quests: Q): boolean {
  if ((quests?.heard_marsh ?? 0) >= 1 || cleared.includes("marsh")) return true;
  return cleared.includes("crater") && (quests?.wayMet ?? 0) !== 2;
}

/** Brief 20 phase 8: Garrow's "you came back up" talk is still due (holding the Fire Jewel, not yet told about water). */
export function riseTalkDue(gems: Record<string, boolean> | undefined | null, cleared: readonly string[], quests: Q): boolean {
  return Boolean(gems?.ruby) && (quests?.wayMet ?? 0) < 3 && !marshRevealed(cleared, quests);
}
