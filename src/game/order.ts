import { templeOpen } from "./templePlan";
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

/** Brief 20 phase 11: Sun Hollow's way in is the Mossy Hollow root arch; the old field CaveMouth is gone. */
export const FOREST_BY_ROOTS = true;

type Q = Record<string, number> | undefined | null;

// Run 234 (Payton's 8-temple plan): the three jewel temples are no longer Fire -> Water -> Forest. The order is
// Green Forest, Sun Hollow, Blue Lake, Reed Crypt, Cinder Pit, ... (templePlan.ts). The entrances are the same
// (Mossy Hollow roots, pond swirl, Waystone shaft); only WHEN they open moved to templeOpen().

export function isJewelWorld(w: string): w is JewelWorld {
  return (JEWEL_ORDER as readonly string[]).includes(w);
}

/** Heard of a temple: told about it, it's cleared, or the one before it is cleared (old saves). */
export function heard(world: JewelWorld, cleared: readonly string[], quests: Q): boolean {
  return jewelOpen(world, cleared, quests);
}

/** A jewel temple can be entered (its field entrance is drawn and walkable). */
export function jewelOpen(world: JewelWorld, cleared: readonly string[], quests: Q): boolean {
  if (cleared.includes(world)) return true;
  if (!templeOpen(world, cleared, quests)) return false;
  // The Cinder Pit's only way in is still Garrow's shaft: its turn has come AND you have met him.
  if (world === "crater") return !FIRE_NEEDS_WAYSTONE || (quests?.wayMet ?? 0) >= 1;
  return true;
}

/** Run 234: the Cinder Pit's turn has come on the 8-temple trail (Garrow may start the shaft walk-in). */
export function craterTurn(cleared: readonly string[], quests: Q): boolean {
  return templeOpen("crater", cleared, quests);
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
  // Brief 20 phase 11: Sun Hollow's way in is the Mossy Hollow root stair (no walking back out).
  if (world === "cavern") return FOREST_BY_ROOTS && !cleared.includes("cavern");
  return false;
}

/**
 * Brief 20 phase 8: after the Fire Jewel, Garrow tells you about water (`heard_marsh`). Only then does the pond
 * whirlpool (the Reed Crypt's new way in) appear, the Waystone's blue beam stand over the pond, and the Hollow's far
 * gap open onto the field. Old saves that cleared the Cinder Pit the old way (never came up the shaft, so `wayMet`
 * is not 2) count as told; a save that just rode the lift up (`wayMet` 2) waits for Garrow's talk.
 */
export function marshRevealed(cleared: readonly string[], quests: Q): boolean {
  // Run 234: the swirl opens on the Reed Crypt's turn (after Blue Lake), not after Garrow's Fire talk.
  return cleared.includes("marsh") || templeOpen("marsh", cleared, quests);
}

/** Brief 20 phase 8: Garrow's "you came back up" talk is still due (holding the Fire Jewel, not yet told about water). */
export function riseTalkDue(gems: Record<string, boolean> | undefined | null, cleared: readonly string[], quests: Q): boolean {
  return Boolean(gems?.ruby) && (quests?.wayMet ?? 0) < 3 && !marshRevealed(cleared, quests);
}

/**
 * Brief 20 phase 11: after the Water Jewel, Garrow tells you about the forest (`heard_cavern`). Only then do the
 * Mossy Hollow roots open. Old saves that already cleared the Reed Crypt count as told (roots show). A save that
 * just earned Water waits for Garrow's third talk (`forestTalkDue`) before the roots unwind.
 */
export function cavernRevealed(cleared: readonly string[], quests: Q, _gems?: Record<string, boolean> | null): boolean {
  // Run 234: the Mossy Hollow roots open on Sun Hollow's turn (right after the Green Forest).
  return cleared.includes("cavern") || templeOpen("cavern", cleared, quests);
}

/** Brief 20 phase 11: Garrow's "two rings / Mossy Hollow" talk is still due (holding Water, not Sun, not yet told). */
export function forestTalkDue(gems: Record<string, boolean> | undefined | null, cleared: readonly string[], quests: Q): boolean {
  return Boolean(gems?.sapphire) && !Boolean(gems?.emerald) && (quests?.heard_cavern ?? 0) < 1 && !cleared.includes("cavern");
}
