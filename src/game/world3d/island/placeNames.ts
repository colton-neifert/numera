import { WAYSTONES } from "./waystoneRules";

/**
 * Run 384 PLACE_NAMES: rare, first-visit name reveals for the big named regions of the world (the same names the
 * waystones carry: plain place names, no story). Pure helpers; the overlay (components/PlaceReveal.tsx) polls them.
 */
export const PLACE_R = 170;
/** Real seconds that must pass after one reveal before another may start (so crossing a border never spams). */
export const PLACE_COOLDOWN_S = 100;
/** Real seconds after the world opens before the first reveal may play. */
export const PLACE_SETTLE_S = 12;
/** Oakstead is home: it already has its own banner and the opening, so it never gets a reveal. */
const SKIP = new Set(["oakstead"]);

export const placeKey = (id: string) => `place:${id}`;

export type Place = { id: string; name: string; x: number; z: number };

export const PLACES: readonly Place[] = WAYSTONES.filter((w) => !SKIP.has(w.id)).map((w) => ({ id: w.id, name: w.name, x: w.x, z: w.z }));

/** The named region you are standing in (nearest within PLACE_R), or null. */
export function placeAt(x: number, z: number): Place | null {
  let best: Place | null = null;
  let bd = PLACE_R;
  for (const p of PLACES) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** True when this place may be revealed right now: never seen, cooldown over, world settled. */
export function mayReveal(p: Place | null, quests: Record<string, number> | undefined, sinceLastS: number, sinceOpenS: number): p is Place {
  if (!p) return false;
  if ((quests ?? {})[placeKey(p.id)]) return false;
  return sinceLastS >= PLACE_COOLDOWN_S && sinceOpenS >= PLACE_SETTLE_S;
}
