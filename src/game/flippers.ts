/**
 * Run 249: Blue Lake's tool (Payton's temple plan): the Swim Flippers. Found in a big chest in the Blue Lake temple
 * (room 6, west side). With them you swim faster and, holding the dive button, sink all the way down to the bed of
 * the Field's ponds and lakes (without them a dive is only a dip under the surface).
 * Saved as quests.flippers = 1 (new key: old saves and new games simply do not have them yet).
 * Pure helpers (no store import) so node tests can run them.
 */
export const FLIPPERS_QUEST = "flippers";
export const FLIPPERS_WORLD = "lake";
export const FLIPPERS_CHEST = "lfl";

/** Swim speed multiplier while wearing them. */
export const FLIPPER_SWIM = 1.5;
/** Deepest dive (m below the swim height); the lake bed usually stops him first. */
export const FLIPPER_MAX_DEPTH = 7.5;
/** How far a dive dips without flippers (just under the surface). */
export const PLAIN_DIP = 0;
/** Sink and rise speeds (m/s). Gentle on the way down, a quicker bob back up. */
export const SINK_SPEED = 2.6;
export const RISE_SPEED = 4.2;
/** Stay this far above the bed. */
export const BED_GAP = 0.55;

export function hasFlippers(quests: Record<string, number> | null | undefined): boolean {
  return (quests?.[FLIPPERS_QUEST] ?? 0) >= 1;
}

export function swimSpeedMul(flippers: boolean): number {
  return flippers ? FLIPPER_SWIM : 1;
}

/**
 * Step the dive depth (m below the swim height). Diving with flippers sinks toward the bed (or max depth);
 * letting go floats back up. Without flippers the depth eases back to 0.
 */
export function stepDiveDepth(depth: number, dt: number, diving: boolean, flippers: boolean, roomBelow: number): number {
  const room = Math.max(0, roomBelow - BED_GAP);
  const target = diving && flippers ? Math.min(FLIPPER_MAX_DEPTH, room) : PLAIN_DIP;
  if (depth < target) return Math.min(target, depth + SINK_SPEED * dt);
  return Math.max(target, depth - RISE_SPEED * dt);
}
