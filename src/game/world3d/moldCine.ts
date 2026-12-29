/**
 * NUM-156 MOLD CUTSCENE (Kal): Malverak pours glowing purple stuff into an open coffin-shaped mold with a
 * creature-shaped hollow, shuts the lid, it shakes harder and harder with purple light and smoke leaking from the
 * seams, then it opens and a dark-purple soldier steps out. Pure timing + trigger rules (no three / React) so the
 * unit tests read them directly.
 *
 * NUM-196: the first showing is tracked by the `moldWatched` flag, set only when the scene really starts. The old
 * `moldCine` flag was also set by the old-save migration (and the test kit's finished save looks far past), which hid
 * the scene from late saves and test-kit saves. After the first showing it comes back as a short repeat every
 * 25-40 minutes of outdoor play, at most once per session, until Malverak is really beaten.
 * Skippable after 0.4 s like the other cutscenes.
 */

export const MOLD_QUEST = "moldCine";
/** Old saves that are already well past the first purple enemies get marked seen instead of shown the scene. */
export const MOLD_MIGRATED = "moldCineChecked";
/** NUM-196: set only when the mold scene really starts (or is watched from Settings). */
export const MOLD_WATCHED = "moldWatched";
/** NUM-196: seconds of outdoor play counted so far (saved). */
export const MOLD_PLAY = "moldPlay";
/** NUM-196: outdoor-play seconds at which the next repeat is due (saved). */
export const MOLD_DUE = "moldDue";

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
 * Old saves: on first load after the NUM-156 update this marked far-past saves as seen, which hid the scene.
 * NUM-196: it only records that the check ran and never marks the scene seen.
 * Returns quest keys to set (empty once checked).
 */
export function moldMigrate(s: MoldSave): string[] {
  if (seen(s.quests, MOLD_MIGRATED)) return [];
  return [MOLD_MIGRATED];
}

/** Malverak really beaten in the story (the test kit never sets these). */
export function moldKingBeaten(q: Record<string, number>): boolean {
  return (q.malverakBeaten ?? 0) >= 1 || (q.sc_ending ?? 0) >= 1;
}

/** Has the player really watched the mold scene? The old moldCine flag alone does not count (migration set it). */
export function moldHasWatched(q: Record<string, number>): boolean {
  return seen(q, MOLD_WATCHED);
}

/** Should the first mold cutscene start now? The caller also checks the hero is free and counts free outdoor time. */
export function moldShouldStart(s: MoldSave): boolean {
  if (moldHasWatched(s.quests)) return false;
  if (!s.introSeen) return false;
  if (s.fighting) return false;
  if (moldKingBeaten(s.quests)) return false;
  return true;
}

/** Quest flags after the scene starts or is skipped. */
export function moldMarkSeen(q: Record<string, number>): Record<string, number> {
  return { ...q, [MOLD_QUEST]: 1, [MOLD_WATCHED]: 1 };
}

/** Registered cutscene sound effects: public/game/sfx/<name>.mp3. */
export const MOLD_SFX = {
  pour: "mold-pour",
  lid: "mold-lid",
  rattle: "mold-rattle",
  creak: "mold-creak",
} as const;

// ------------------------------------------------------------------ NUM-196 mold event schedule

/** Free outdoor seconds before the first build-up begins (then ~20 s of build-up, so the scene lands inside ~2 minutes). */
export const MOLD_FIRST_FREE_S = 60;
/** Build-up length before the scene, seconds. */
export const MOLD_BUILD_S = 20;
/** Repeats come every 25-40 minutes of outdoor play. */
export const MOLD_REPEAT_MIN_S = 25 * 60;
export const MOLD_REPEAT_MAX_S = 40 * 60;
/** Repeats play a shorter cut of about this many seconds. */
export const MOLD_SHORT_S = 10;
/** Light returns over this many seconds after the scene. */
export const MOLD_RETURN_S = 3;

/** Random outdoor-play second at which the next repeat falls due, counted from the play so far. */
export function moldNextDue(play: number, rand: number): number {
  const u = clamp01(rand);
  return play + MOLD_REPEAT_MIN_S + u * (MOLD_REPEAT_MAX_S - MOLD_REPEAT_MIN_S);
}

export type MoldWhen = {
  quests: Record<string, number>;
  introSeen: boolean;
  /** This session already showed the first scene or a repeat. */
  sessionShown: boolean;
  /** Free outdoor seconds so far this session (first showing). */
  firstFree: number;
};

/** Is a mold event due (first showing or a repeat)? Busy checks are separate. */
export function moldEventDue(w: MoldWhen): "first" | "repeat" | null {
  const q = w.quests;
  if (!w.introSeen) return null;
  if (moldKingBeaten(q)) return null;
  if (!moldHasWatched(q)) return w.firstFree >= MOLD_FIRST_FREE_S ? "first" : null;
  if (w.sessionShown) return null;
  const due = q[MOLD_DUE] ?? 0;
  if (due <= 0) return null;
  return (q[MOLD_PLAY] ?? 0) >= due ? "repeat" : null;
}

/** Build-up strength 0..1 over MOLD_BUILD_S, eased. */
export function moldBuildU(t: number): number {
  return moldU(t, 0, MOLD_BUILD_S);
}

/** Scene clock speed: repeats squeeze the whole scene into about MOLD_SHORT_S seconds. */
export function moldClockRate(short: boolean): number {
  return short ? MOLD_T.end / MOLD_SHORT_S : 1;
}
