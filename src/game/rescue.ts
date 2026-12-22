/**
 * Numeria's rescue story (Payton, 2026-11-14): the hero's best friend is named Pip.
 * Pip (red hair, freckles, a red scarf) went exploring alone and did not come back. He is stuck at the top of a big
 * tower far out in the West woods (the Far Tower), guarded by a huge shadow dragon (final boss; bloodless,
 * kid-friendly, no gore). Every temple holds one clue, key or tool that gets the
 * hero closer: Pip's notes, his drawings, and his lost stuff (hat, scarf, and more).
 * Everything here is derived from worldsCleared (plus quests.foundPip for the ending, run 234).
 * Keep every line short and kid-readable (Payton is 11).
 */

import { TEMPLE_NAME, TEMPLE_WHERE, type PlanTemple } from "./templePlan";

/** NUM-128 (Kal, Dec 22): Pip is out of the story. The quest is the Three Jewels, the castle trap door and the Book. */
export const FRIEND_NAME = "the Three Jewels";

export type RescueKind = "clue" | "key" | "tool";

export type RescueStep = {
  world: string;
  kind: RescueKind;
  item: string;
  /** What the hero learns or gains when the place is cleared. */
  found: string;
  /** Why go in: said when you step into the place. */
  why: string;
};

/**
 * In the order the game walks them. Run 234: Payton's 8 temples, one after another (docs/temple-plan.md).
 * Pip is NOT found in any temple any more: he is at the top of the Far Tower (see FAR_TOWER_STEP / foundPip).
 */
export const RESCUE_STEPS: RescueStep[] = [
  { world: "grove", kind: "tool", item: "Leaf Compass", found: "The Leaf Compass always turns toward the next temple.", why: "The first light is in the forest. The jewel trail starts here." },
  { world: "cavern", kind: "key", item: "Sun Key", found: "The Sun Key glows warm and bright. The jewel trail goes on.", why: "A gold glow hides in this hollow. The Forest Jewel may be near." },
  { world: "lake", kind: "key", item: "Blue Key", found: "The Blue Key opens a water gate on the path to the Far Tower.", why: "A blue key shines under the lake. It may open a gate on the jewel trail." },
  { world: "marsh", kind: "clue", item: "Mud Drawing", found: "A drawing in the mud: three jewels shining around a castle door.", why: "Someone left a drawing in the reeds. Look for it." },
  { world: "crater", kind: "clue", item: "Fire Map Scrap", found: "A scrap of an old map, warm to the touch. It shows where the Fire Jewel sleeps.", why: "A scrap of paper is stuck on a rock. Look deeper for more." },
  { world: "grave", kind: "clue", item: "Moon Lantern", found: "A little lantern that glows in the dark. The jewel trail goes on.", why: "A faint glow hides in the dark. Look for more clues." },
  { world: "ridge", kind: "key", item: "Ridge Key", found: "The Ridge Key opens the high path. From up there you can see the Far Tower's high door.", why: "The ridge climbs up high. Look for the high path." },
  { world: "spire", kind: "tool", item: "Clock Gear", found: "The Clock Gear can wind the old bridge toward the Far Tower.", why: "The clock tower hides a gear that moves a bridge. Climb to the top." },
];

/**
 * Run 234: the six dropped temples (Payton cut them). They stay as optional old paths, so their pickups still give a
 * small extra clue, but they do not count toward the 8 and none of them finds Pip.
 */
export const EXTRA_STEPS: RescueStep[] = [
  { world: "keep", kind: "clue", item: "Old Note", found: "An old note: \"Three jewels. One trap door. Keep the Book safe.\"", why: "Someone may have left a note in the castle. An extra clue, if you want it." },
  { world: "waste", kind: "tool", item: "Sand Goggles", found: "Sand Goggles let you see through the dust. A tall tower stands far out in the West woods!", why: "An old dusty path. A pair of goggles is hiding here." },
  { world: "echo", kind: "clue", item: "Old Last Note", found: "An old note: \"The Book of True Names sleeps under the castle.\"", why: "A faint scrap of paper flutters in this hall. It may be a clue!" },
  { world: "fen", kind: "clue", item: "Swamp Drawing", found: "An old drawing of three jewels and a castle door.", why: "Someone dropped a drawing here. Look in the mirror water." },
  { world: "hollow", kind: "key", item: "Thunder Key", found: "The Thunder Key hums. It opens an old cave nobody needs any more.", why: "A key hums with thunder here. An old path, just for explorers." },
  { world: "vault", kind: "clue", item: "Crown Cave Map", found: "An old map of the Field. Numeria Castle stands in the middle, with its trap door.", why: "An old cave, just for explorers." },
];

/** The ending (no world id yet): Pip at the top of the Far Tower. */
export const FAR_TOWER_STEP = { item: "The magic crystal!", found: "You reached the top of the Far Tower! The magic crystal shines again." };

export const KIND_LABEL: Record<RescueKind, string> = { clue: "Clue", key: "Key", tool: "Tool" };

export function stepFor(world: string | null | undefined): RescueStep | null {
  return RESCUE_STEPS.find((s) => s.world === world) ?? EXTRA_STEPS.find((s) => s.world === world) ?? null;
}

export function isExtraStep(world: string | null | undefined): boolean {
  return EXTRA_STEPS.some((s) => s.world === world);
}

/** Quest key set when the hero touches a temple's pickup (so a step counts as found before the temple is cleared). */
export const pickupKey = (world: string) => `rp_${world}`;

export function foundSteps(cleared: readonly string[], quests?: Record<string, number> | null): RescueStep[] {
  return RESCUE_STEPS.filter((s) => cleared.includes(s.world) || (quests?.[pickupKey(s.world)] ?? 0) > 0);
}

/** What the hero reads on touching the item in a temple. */
export function pickupLine(world: string): string {
  const s = stepFor(world);
  if (!s) return "";
  return `You found: ${s.item} (${KIND_LABEL[s.kind]}). ${s.found}`;
}

export function nextRescueStep(cleared: readonly string[]): RescueStep | null {
  return RESCUE_STEPS.find((s) => !cleared.includes(s.world)) ?? null;
}

/** Run 234: Pip is found at the Far Tower (quests.foundPip), not by clearing Crown Cave. */
export function rescueDone(_cleared: readonly string[], quests?: Record<string, number> | null): boolean {
  return (quests?.foundPip ?? 0) >= 1;
}

/** Opening goal, shown at the start and on the hub. */
export const OPENING_GOAL = `Find ${FRIEND_NAME}: Forest, Fire and Water. They are the only key to the floor trap door in the middle of Numeria Castle, above the Book of True Names. King Malverak wants them too. Explore the temples. Each one hides a clue, a key or a tool.`;

export function rescueGoal(cleared: readonly string[], quests?: Record<string, number> | null): string {
  if (rescueDone(cleared, quests)) return `You reached the top of the Far Tower! Now find ${FRIEND_NAME} and bring them to the castle trap door.`;
  const n = foundSteps(cleared, quests).length;
  if (n === 0) return OPENING_GOAL;
  const next = nextRescueStep(cleared);
  if (!next) return `All ${RESCUE_STEPS.length} temples are done! Bring ${FRIEND_NAME} to the stand in the middle of Numeria Castle to open the floor trap door.`;
  return `Find ${FRIEND_NAME}! You have ${n} of ${RESCUE_STEPS.length} temples. Next: ${TEMPLE_NAME[next.world as PlanTemple] ?? next.world}. ${TEMPLE_WHERE[next.world as PlanTemple] ?? ""}`.trim();
}

/** What the hero reads on clearing a place. */
export function foundLine(world: string, cleared?: readonly string[]): string {
  const s = stepFor(world);
  if (!s) return "You did it! This place is safe now.";
  const base = `You found: ${s.item} (${KIND_LABEL[s.kind]}). ${s.found}`;
  if (!cleared || isExtraStep(world)) return base;
  // Run 234: one after another - say which temple is next (the one after this, once this one counts as cleared).
  const after = [...cleared, world];
  const next = nextRescueStep(after);
  if (!next) return `${base} All ${RESCUE_STEPS.length} temples are done! Now the Far Tower.`;
  return `${base} Next: ${TEMPLE_NAME[next.world as PlanTemple] ?? next.world}.`;
}

/** What the hero reads on stepping into a place that has a rescue step (only before it is cleared). */
export function entranceLine(world: string | null | undefined, cleared: readonly string[]): string | null {
  const s = stepFor(world);
  if (!s || cleared.includes(s.world)) return null;
  return s.why;
}

/** Small line on the "Go in" prompt at a temple door: what is inside for Pip (only before it is found). */
export function gateTease(world: string | null | undefined, cleared: readonly string[], quests?: Record<string, number> | null): string | null {
  const s = stepFor(world);
  if (!s || cleared.includes(s.world) || (quests?.[pickupKey(s.world)] ?? 0) > 0) return null;
  if (isExtraStep(s.world)) return `Old path (not needed): an extra ${KIND_LABEL[s.kind].toLowerCase()}`;
  return `Inside: a ${KIND_LABEL[s.kind].toLowerCase()} on the jewel trail`;
}
