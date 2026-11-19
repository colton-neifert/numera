/**
 * Run 254: Night Grave's tool (Payton's temple plan): the Dark Goggles. Found in a big chest in Night Grave
 * (room 2, east side), before the unseen-path room. They go on by themselves in dark places (Night Grave, Clock
 * Tower, the Far Tower, the old dark temples): the dark gets lighter and the unseen path shows much further out.
 * Saved as quests.goggles = 1 (new key: old saves and new games simply do not have them yet).
 * Pure helpers (no store import) so node tests can run them.
 */
export const GOGGLES_QUEST = "goggles";
export const GOGGLES_WORLD = "grave";
export const GOGGLES_CHEST = "ngg";

/** How far (m) the unseen-path stones show around you: plain, with the Lantern, with the Dark Goggles. */
export const REVEAL_PLAIN = 4.4;
export const REVEAL_LANTERN = 6.5;
export const REVEAL_GOGGLES = 9.5;

/** Dark-place view with goggles on: fog pushed back by these factors, fill light lifted by these amounts. */
export const GOGGLE_FOG_NEAR = 1.6;
export const GOGGLE_FOG_FAR = 1.7;
export const GOGGLE_HEMI_ADD = 0.22;
export const GOGGLE_AMB_ADD = 0.16;

export function hasGoggles(quests: Record<string, number> | null | undefined): boolean {
  return (quests?.[GOGGLES_QUEST] ?? 0) >= 1;
}

/** Unseen-path stone reveal radius. */
export function revealRadius(lantern: boolean, goggles: boolean): number {
  return goggles ? REVEAL_GOGGLES : lantern ? REVEAL_LANTERN : REVEAL_PLAIN;
}

/** Fog and fill with the goggles on (only call in a dark place). */
export function goggleView(v: { near: number; far: number; hemi: number; amb: number }) {
  return { near: v.near * GOGGLE_FOG_NEAR, far: v.far * GOGGLE_FOG_FAR, hemi: v.hemi + GOGGLE_HEMI_ADD, amb: v.amb + GOGGLE_AMB_ADD };
}
