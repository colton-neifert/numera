/**
 * NUM-156 MOLD CUTSCENE (Kal): Malverak pours glowing purple stuff into an open coffin-shaped mold with a
 * creature-shaped hollow, shuts the lid, it shakes harder and harder with purple light and smoke leaking from the
 * seams, then it opens and a dark-purple soldier steps out. Pure timing + trigger rules (no three / React) so the
 * unit tests read them directly.
 *
 * Plays ONCE: the quest flag `moldCine` is set in the save the moment it starts (like the story cutscenes' `sc_`
 * flags), so skipping or quitting halfway never replays it. Skippable after 0.4 s like the other cutscenes.
 */

export const MOLD_QUEST = "moldCine";
/** Old saves that are already well past the first purple enemies get marked seen instead of shown the scene. */
export const MOLD_MIGRATED = "moldCineChecked";

export const MOLD_T = {
  fadeIn: 1.0,
  pourStart: 5.0,
  pourEnd: 10.5,
  lidStart: 11.2,
  lidShut: 12.4,
  shakeStart: 13.0,
  shakeEnd: 18.6,
  openStart: 18.8,
  openEnd: 20.6,
  stepStart: 20.4,
  stepEnd: 23.2,
  eyesStart: 23.0,
  fadeOut: 25.2,
  end: 26.4,
  skipAfter: 0.4,
} as const;

export type MoldPhase = "open" | "pour" | "shut" | "shake" | "reveal" | "eyes" | "done";

export function moldPhaseAt(t: number): MoldPhase {
  if (t < MOLD_T.pourStart) return "open";
  if (t < MOLD_T.lidStart) return "pour";
  if (t < MOLD_T.shakeStart) return "shut";
  if (t < MOLD_T.openStart) return "shake";
  if (t < MOLD_T.eyesStart) return "reveal";
  if (t < MOLD_T.end) return "eyes";
  return "done";
}

export const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
export function moldU(t: number, a: number, b: number): number {
  if (b <= a) return t >= b ? 1 : 0;
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}

/** Lid angle: 0 = lying open flat beside the mold, 1 = shut on top. Slams over the last part of the close. */
export function lidShutU(t: number): number {
  if (t < MOLD_T.lidStart) return 0;
  if (t >= MOLD_T.lidShut) {
    if (t < MOLD_T.openStart) return 1;
    return 1 - moldU(t, MOLD_T.openStart, MOLD_T.openEnd);
  }
  const u = clamp01((t - MOLD_T.lidStart) / (MOLD_T.lidShut - MOLD_T.lidStart));
  return u * u; // slow lift, fast slam
}

/** Shake strength 0..1: starts small and grows until the lid bursts open. */
export function shakeAmp(t: number): number {
  if (t < MOLD_T.shakeStart || t >= MOLD_T.openStart + 0.2) return 0;
  const u = clamp01((t - MOLD_T.shakeStart) / (MOLD_T.shakeEnd - MOLD_T.shakeStart));
  return 0.15 + 0.85 * u * u;
}

/** How full the hollow is with purple stuff, 0..1. */
export function fillU(t: number): number {
  return moldU(t, MOLD_T.pourStart + 0.4, MOLD_T.pourEnd);
}

/** Black fade over the scene, 0..1. */
export function moldFade(t: number): number {
  if (t < MOLD_T.fadeIn) return 1 - t / MOLD_T.fadeIn;
  if (t > MOLD_T.fadeOut) return clamp01((t - MOLD_T.fadeOut) / (MOLD_T.end - MOLD_T.fadeOut));
  return 0;
}

export type MoldSave = {
  quests: Record<string, number>;
  cleared: readonly string[];
  met: readonly string[];
  defeated: number;
  /** Has the hero met or beaten a purple enemy (soldier camp, wolf, hopper, lizard...)? */
  metPurple: boolean;
  introSeen: boolean;
  /** In a fight right now: never interrupt it. */
  fighting?: boolean;
};

const seen = (q: Record<string, number>, k: string) => (q[k] ?? 0) >= 1;

/** A save that is well past "soon after the first purple enemies": temples cleared, jewels, castle, Malverak beaten. */
export function moldFarPast(s: MoldSave): boolean {
  const q = s.quests;
  return (
    s.cleared.length > 0 ||
    (q.malverakBeaten ?? 0) >= 1 ||
    (q.sc_castle ?? 0) >= 1 ||
    ["emerald", "ruby", "sapphire"].some((j) => (q["jewel_" + j] ?? 0) >= 1) ||
    (q.jewels ?? 0) >= 1
  );
}

/**
 * Old saves: on first load after this update, a save already far past the first purple enemies is marked seen.
 * Returns quest keys to set (empty once checked).
 */
export function moldMigrate(s: MoldSave): string[] {
  if (seen(s.quests, MOLD_MIGRATED)) return [];
  const keys = [MOLD_MIGRATED];
  if (!seen(s.quests, MOLD_QUEST) && moldFarPast(s)) keys.push(MOLD_QUEST);
  return keys;
}

/** Should the mold cutscene start now? The caller also checks the hero is free (no fight, talk, other cutscene). */
export function moldShouldStart(s: MoldSave): boolean {
  if (seen(s.quests, MOLD_QUEST)) return false;
  if (!s.introSeen) return false;
  if (s.fighting) return false;
  if (moldFarPast(s)) return false;
  return s.metPurple;
}

/** Quest flags after the scene starts or is skipped. */
export function moldMarkSeen(q: Record<string, number>): Record<string, number> {
  return { ...q, [MOLD_QUEST]: 1 };
}

/** Registered cutscene sound effects: public/game/sfx/<name>.mp3. */
export const MOLD_SFX = {
  pour: "mold-pour",
  lid: "mold-lid",
  rattle: "mold-rattle",
  creak: "mold-creak",
} as const;
