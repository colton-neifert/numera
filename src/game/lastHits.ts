/**
 * Run 502 LAST_HITS (NUM-73, Kal): when a sword has 10 or fewer uses left, its hits are a bit stronger (about +25%),
 * and the hit that breaks it does double damage (on top of the last-10 boost). Pure rules.
 */
import { usesLeft, type BladeId } from "./durability";

export const LAST_HITS = 10;
export const LAST_HITS_BOOST = 1.25;
export const BREAK_HIT_MULT = 2;

/** True when the sword still has uses but 10 or fewer. */
export function inLastHits(left: number): boolean {
  return left > 0 && left <= LAST_HITS;
}

/** Multiplier for the next sword hit with `left` uses left (before that hit wears it). */
export function lastHitsMult(left: number): number {
  if (!inLastHits(left)) return 1;
  return LAST_HITS_BOOST * (left === 1 ? BREAK_HIT_MULT : 1);
}

/**
 * Attack number shown in the Backpack: raised by about 25% in the last 10 hits, rounded to one decimal
 * (most swords show Attack 1, and whole-number rounding would hide the boost: 1 -> 1.3, Nightfall 2 -> 2.5).
 */
export function shownAttack(base: number, left: number): number {
  return inLastHits(left) ? Math.round(base * LAST_HITS_BOOST * 10) / 10 : base;
}

export function bladeLastHitsMult(q: Record<string, number> | undefined, b: BladeId): number {
  return lastHitsMult(usesLeft(q, b));
}
