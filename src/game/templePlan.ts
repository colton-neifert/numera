/**
 * Run 234: Payton's 8-temple plan (docs/temple-plan.md, 14 Nov 2026), phase A.
 * The story trail is cut from 14 temples to 8, done ONE AFTER ANOTHER in Payton's order. The six dropped temples stay
 * in the game as optional old paths (their ids, mouths and rooms are untouched, so old saves never break).
 * Pure helpers (no store import) so node tests can run them directly.
 *
 * Save shape: only new keys in `quests` (all default to 0 / missing on old saves):
 *   templePlan8   1 once the migration has run (never runs twice)
 *   tp8Unlock     highest order index an old save may enter (story credit for its old clears)
 *   tp8_open_<w>  1 = this temple was already open before the cut (an old save keeps its way in)
 *   foundPip      1 = the Pip-found ending (moved off Crown Cave; old saves that beat Crown Cave keep it)
 */

export const TEMPLE_ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] as const;
export type PlanTemple = (typeof TEMPLE_ORDER)[number];
export const TEMPLE_COUNT = TEMPLE_ORDER.length;
/** All 8 temples cleared: King Malverak's keep door opens (no old jewels needed). */
export function allTemplesClear(cleared: readonly string[] | undefined | null): boolean {
  return !!cleared && TEMPLE_ORDER.every((t) => cleared.includes(t));
}

/** Dropped from the required trail (Payton). Kept as optional old paths, never deleted. */
export const DROPPED_TEMPLES = ["waste", "keep", "fen", "hollow", "vault", "echo"] as const;

export const TEMPLE_NAME: Record<PlanTemple, string> = {
  grove: "Green Forest",
  cavern: "Sun Hollow",
  lake: "Blue Lake",
  marsh: "Reed Crypt",
  crater: "Cinder Pit",
  grave: "Night Grave",
  ridge: "High Ridge",
  spire: "Clock Tower",
};

/** Where its way in is (short, kid-readable; the map also marks the next one). */
export const TEMPLE_WHERE: Record<PlanTemple, string> = {
  grove: "A quiet crack in the rocks, far out in the Field west of Oakstead.",
  cavern: "Mossy Hollow, past your own tree. The old roots are open now.",
  lake: "A blue-lit arch in the Field, just west of Oakstead.",
  marsh: "The village pond south of Oakstead swirls now. Swim right into it.",
  crater: "Waystone Hollow, the rock gap by the castle road gate. Garrow keeps the shaft.",
  grave: "A grey arch up north in the Field, west of the castle.",
  ridge: "A high shelf in the rocks, east in the Field.",
  spire: "A tall white arch up north in the Field, east of the castle.",
};

/** Payton's tools and bosses per temple (for the later tool/boss phases; names exactly as he set them). */
export const TEMPLE_TOOLS: Record<PlanTemple, string[]> = {
  grove: ["Slingshot"],
  cavern: ["Lantern", "Bow", "Sun Mirror"],
  lake: ["Swim Flippers", "Fishing Rod", "Water Boots"],
  marsh: ["Boomerang"],
  crater: ["Bombs", "Fire Shield", "Big Hammer"],
  grave: ["Dark Goggles"],
  ridge: ["Grappling Hook"],
  spire: ["Time Freezer"],
};
export const TEMPLE_BOSS: Record<PlanTemple, string> = {
  grove: "Giant Mossy Beetle",
  cavern: "Fire Lion",
  lake: "Giant Crab",
  marsh: "Giant Frog",
  crater: "Rock Giant",
  grave: "Silly Skeleton King",
  ridge: "Mountain Yeti",
  spire: "Giant Robot Owl",
};

type Q = Record<string, number> | undefined | null;

export function isPlanTemple(w: string | null | undefined): w is PlanTemple {
  return !!w && (TEMPLE_ORDER as readonly string[]).includes(w);
}
export function isDroppedTemple(w: string | null | undefined): boolean {
  return !!w && (DROPPED_TEMPLES as readonly string[]).includes(w);
}
export function templeIndex(w: string): number {
  return (TEMPLE_ORDER as readonly string[]).indexOf(w);
}

/** How many of the 8 are cleared. */
export function templesCleared(cleared: readonly string[]): number {
  return TEMPLE_ORDER.filter((w) => cleared.includes(w)).length;
}
export function allTemplesDone(cleared: readonly string[]): boolean {
  return TEMPLE_ORDER.every((w) => cleared.includes(w));
}

/** The next temple on Pip's trail (first one not yet cleared, in order), or null when all 8 are done. */
export function nextTemple(cleared: readonly string[]): PlanTemple | null {
  return TEMPLE_ORDER.find((w) => !cleared.includes(w)) ?? null;
}

/**
 * One after another: a temple's way in is open if it is cleared, it is the first, the one before it is cleared,
 * the migration unlocked that far (old saves), or it was already open before the cut (old saves).
 */
export function templeOpen(world: string, cleared: readonly string[], quests: Q): boolean {
  const i = templeIndex(world);
  if (i < 0) return false;
  if (cleared.includes(world) || i === 0) return true;
  if (cleared.includes(TEMPLE_ORDER[i - 1]!)) return true;
  if ((quests?.tp8Unlock ?? 0) >= i) return true;
  return (quests?.[`tp8_open_${world}`] ?? 0) >= 1;
}

export function foundPip(quests: Q): boolean {
  return (quests?.foundPip ?? 0) >= 1;
}

// ---------------------------------------------------------------------------------------------------------------
// Save migration (doc "Save migration", steps 1-8). Only adds quest keys; never removes clears, items or flags.

type Gems = Record<string, boolean> | undefined | null;

const OLD_SECOND = ["grove", "crater", "lake", "grave", "waste"];
const OLD_THIRD = ["ridge", "spire", "fen", "hollow"];
const OLD_JEWEL = ["crater", "marsh", "cavern"];

/** The 14-temple gate exactly as it was before run 234 (only used to keep old saves' open doors open). */
export function legacyUnlocked(world: string, cleared: readonly string[], quests: Q, gems: Gems): boolean {
  if (OLD_JEWEL.includes(world)) {
    if (cleared.includes(world)) return true;
    const i = OLD_JEWEL.indexOf(world);
    if (i === 0) return (quests?.wayMet ?? 0) >= 1;
    return cleared.includes(OLD_JEWEL[i - 1]!) || (quests?.[`heard_${world}`] ?? 0) >= 1;
  }
  if (world === "keep") return Boolean(gems?.emerald && gems?.ruby && gems?.sapphire);
  if (OLD_SECOND.includes(world)) {
    if (!cleared.includes("keep")) return false;
    const i = OLD_SECOND.indexOf(world);
    return i <= 0 || cleared.includes(OLD_SECOND[i - 1]!);
  }
  if (world === "echo") return OLD_SECOND.every((w) => cleared.includes(w));
  if (OLD_THIRD.includes(world)) {
    if (!cleared.includes("echo")) return false;
    const i = OLD_THIRD.indexOf(world);
    return i <= 0 || cleared.includes(OLD_THIRD[i - 1]!);
  }
  if (world === "vault") return OLD_THIRD.every((w) => cleared.includes(w));
  return false;
}

export function templePlanMigrated(quests: Q): boolean {
  return (quests?.templePlan8 ?? 0) >= 1;
}

/**
 * Run once per save (guarded by `templePlan8`). Returns the new quests object (same object if nothing to do).
 * - Kept clears stay cleared (worldsCleared is not touched at all).
 * - Story credit: kept clears + dropped clears (or dropped pickups) unlock the order up to min(8, n).
 * - Any kept temple that was already open the old way stays open.
 * - Crown Cave beaten (or its pickup touched) = Pip already found.
 */
export function migrateTemplePlan8(cleared: readonly string[] | null | undefined, quests: Q, gems: Gems): Record<string, number> {
  const q0 = quests ?? {};
  if (templePlanMigrated(q0)) return q0 as Record<string, number>;
  const c = Array.isArray(cleared) ? cleared : [];
  const q: Record<string, number> = { ...q0 };
  const kept = TEMPLE_ORDER.filter((w) => c.includes(w)).length;
  const dropped = DROPPED_TEMPLES.filter((w) => c.includes(w) || (q0[`rp_${w}`] ?? 0) > 0).length;
  const n = Math.min(TEMPLE_COUNT, kept + dropped);
  const unlock = Math.min(TEMPLE_COUNT - 1, n);
  if (unlock > 0) q.tp8Unlock = Math.max(q.tp8Unlock ?? 0, unlock);
  for (const w of TEMPLE_ORDER) {
    if (!c.includes(w) && legacyUnlocked(w, c, q0, gems)) q[`tp8_open_${w}`] = 1;
  }
  if (c.includes("vault") || (q0.rp_vault ?? 0) > 0) q.foundPip = 1;
  q.templePlan8 = 1;
  return q;
}
