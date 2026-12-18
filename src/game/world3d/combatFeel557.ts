/**
 * Run 557 COMBAT_FEEL (Kal ~t1627): press the attack button (gamepad X / keyboard V) next to an unaware or sleeping
 * enemy for a Sneak Strike, a two-handed overhead slam for about 3x damage; a brief dramatic slow-mo on strong
 * knockback hits; only the big heavy furry beasts (Rustback badgers, Frostmaw walruses) dodge-roll.
 * Pure rules + small shared registries, no three / DOM, so the tests can run them.
 */
import { live } from "./live";

export const SNEAK_MULT = 3;
/** How close (m, hero to enemy centre) the Sneak Strike reaches. */
export const SNEAK_RANGE = 3.3;
/** The enemy must be roughly in front of the hero (dot of facing). */
export const SNEAK_FRONT = 0.25;

export type SneakFoe = { id: string; x: number; z: number; unaware: boolean; dead: boolean };

/** Every live soldier, refreshed by Soldiers.tsx each frame (id, position, whether it has noticed the hero). */
export const sneakFoes = new Map<string, SneakFoe>();

/** Nearest unaware / sleeping enemy within reach and in front of the hero, or null. */
export function sneakTarget(hx: number, hz: number, yaw: number, foes: Iterable<SneakFoe> = sneakFoes.values()): SneakFoe | null {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let best: SneakFoe | null = null;
  let bestD = Infinity;
  for (const f of foes) {
    if (!f.unaware || f.dead) continue;
    const dx = f.x - hx, dz = f.z - hz;
    const d = Math.hypot(dx, dz);
    if (d > SNEAK_RANGE || d >= bestD) continue;
    if (d > 0.6 && (dx * fx + dz * fz) / d < SNEAK_FRONT) continue;
    best = f;
    bestD = d;
  }
  return best;
}

/** A soldier is unaware while it has not been alerted (sitting by the fire, sleeping, walking home...). */
export const soldierUnaware = (s: { alerted: boolean }) => !s.alerted;

/** Run 557: only the big heavy furry beasts may dodge-roll (Kal). The others hop aside instead. */
export const canRollKind = (kind: string) => kind === "rustback" || kind === "frostmaw";

// ---- dramatic slow-mo on strong knockback hits ----
/** Real seconds the dramatic slow-mo lasts. */
export const DRAMA_S = 0.42;
/** Time scale at the bottom of the dramatic slow-mo. */
export const DRAMA_SCALE = 0.3;
/** Real seconds before another dramatic slow-mo may start (no strobing in a combo). */
export const DRAMA_GAP_S = 1.6;

const drama = { t: 0, gap: 0 };

/** Start a brief dramatic slow-mo (ignored while one is running or cooling down, or while paused / in a cutscene). */
export function dramaSlowmo(): boolean {
  if (drama.t > 0 || drama.gap > 0) return false;
  if (live.paused || live.cine || live.talking) return false;
  drama.t = DRAMA_S;
  drama.gap = DRAMA_S + DRAMA_GAP_S;
  return true;
}

/** Advance by real seconds and return the time-scale multiplier for this frame (1 = no dramatic slow-mo). */
export function stepDrama(realDt: number): number {
  drama.gap = Math.max(0, drama.gap - realDt);
  if (drama.t <= 0) return 1;
  drama.t = Math.max(0, drama.t - realDt);
  const u = 1 - drama.t / DRAMA_S; // 0 at the start .. 1 at the end
  // snap down, hold, ease back out
  const k = u < 0.12 ? u / 0.12 : u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
  return 1 - (1 - DRAMA_SCALE) * Math.max(0, Math.min(1, k));
}

export const dramaActive = () => drama.t > 0;
export function resetDrama() {
  drama.t = 0;
  drama.gap = 0;
}
