/**
 * Numeria's rescue story (Payton, 2026-11-14): the hero's best friend is named Pip.
 * Pip (red hair, freckles, a red scarf) went exploring alone and did not come back. He is stuck at the top of a big
 * tower in the middle of Numera Field (the Far Tower), guarded by a huge shadow dragon (final boss; bloodless,
 * kid-friendly, no gore). Every temple holds one clue, key or tool that gets the
 * hero closer: Pip's notes, his drawings, and his lost stuff (hat, scarf, and more).
 * Everything here is derived from worldsCleared (plus quests.foundPip for the ending, run 234).
 * Keep every line short and kid-readable (Payton is 11).
 */

import { TEMPLE_NAME, TEMPLE_WHERE, type PlanTemple } from "./templePlan";

export const FRIEND_NAME = "Pip";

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
  { world: "grove", kind: "tool", item: "Leaf Compass", found: "The Leaf Compass always turns toward Pip, and toward the Far Tower.", why: "The first light is in the forest. Pip's trail starts here." },
  { world: "cavern", kind: "key", item: "Sun Key", found: "The Sun Key glows warm and bright. Pip's trail goes on to the Blue Lake.", why: "A gold glow hides in this hollow. Pip came this way." },
  { world: "lake", kind: "key", item: "Blue Key", found: "The Blue Key opens a water gate on the path to the Far Tower.", why: "A blue key shines under the lake. It may open a gate on Pip's trail." },
  { world: "marsh", kind: "clue", item: "Pip's Drawing", found: "A drawing in the mud: a big tower in the middle of the Field. Pip was heading there.", why: "Pip walked through here. He may have left a drawing in the reeds." },
  { world: "crater", kind: "clue", item: "Pip's Red Scarf", found: "Pip's red scarf is caught on a rock. He went this way, toward the tower.", why: "A red scarf is stuck on a rock. It looks like Pip's! Look deeper for more." },
  { world: "grave", kind: "clue", item: "Pip's Hat", found: "Pip's hat is here, still warm from the sun. He is alive, and he is close.", why: "Someone saw Pip's hat in the dark. Look for more of his things." },
  { world: "ridge", kind: "key", item: "Ridge Key", found: "The Ridge Key opens the high path. From up there you can see the Far Tower's high door.", why: "Pip said he climbed up high. The ridge leads toward the tower." },
  { world: "spire", kind: "tool", item: "Clock Gear", found: "The Clock Gear can wind the old bridge toward the Far Tower.", why: "The clock tower hides a gear that moves a bridge. Climb to the top." },
];

/**
 * Run 234: the six dropped temples (Payton cut them). They stay as optional old paths, so their pickups still give a
 * small extra clue, but they do not count toward the 8 and none of them finds Pip.
 */
export const EXTRA_STEPS: RescueStep[] = [
  { world: "keep", kind: "clue", item: "Pip's Note", found: "Pip's note: \"I went exploring alone. I see a big tower in the middle of the Field! Follow me.\"", why: "Pip may have left a note in the castle. An extra clue, if you want it." },
  { world: "waste", kind: "tool", item: "Sand Goggles", found: "Sand Goggles let you see through the dust. A tall tower stands in the middle of the Field!", why: "An old dusty path. Pip did not need it, but a pair of goggles is hiding here." },
  { world: "echo", kind: "clue", item: "Pip's Last Note", found: "Pip's note: \"A huge shadow sits on the tower. I climbed up. Help!\"", why: "A faint scrap of paper flutters in this hall. It may be from Pip!" },
  { world: "fen", kind: "clue", item: "Pip's Swamp Drawing", found: "Pip's drawing points straight at the Far Tower.", why: "Pip dropped a drawing here. Look in the mirror water." },
  { world: "hollow", kind: "key", item: "Thunder Key", found: "The Thunder Key hums. It opens an old cave nobody needs any more.", why: "A key hums with thunder here. An old path, just for explorers." },
  { world: "vault", kind: "clue", item: "Crown Cave Map", found: "An old map of the Field. The Far Tower stands in the middle. Pip is at the top.", why: "An old cave, just for explorers. Pip is not here. He is at the Far Tower." },
];

/** The ending (no world id yet): Pip at the top of the Far Tower. */
export const FAR_TOWER_STEP = { item: "Pip!", found: "You found Pip at the top of the Far Tower! He is safe. Best friends are the best." };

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
export const OPENING_GOAL = `Your best friend ${FRIEND_NAME} went exploring alone and did not come back. ${FRIEND_NAME} has red hair, freckles and a red scarf. He is stuck at the top of a big tower in the middle of Numera Field, guarded by a huge shadow dragon. Explore the temples. Each one hides a clue, a key or a tool to bring ${FRIEND_NAME} home.`;

export function rescueGoal(cleared: readonly string[], quests?: Record<string, number> | null): string {
  if (rescueDone(cleared, quests)) return `You rescued ${FRIEND_NAME} from the Far Tower! Best friends forever.`;
  const n = foundSteps(cleared, quests).length;
  if (n === 0) return OPENING_GOAL;
  const next = nextRescueStep(cleared);
  if (!next) return `All ${RESCUE_STEPS.length} temples are done! ${FRIEND_NAME} is at the top of the Far Tower. Its door is high up. Find a way to climb in.`;
  return `Find ${FRIEND_NAME} at the Far Tower! You have ${n} of ${RESCUE_STEPS.length}. Next: ${TEMPLE_NAME[next.world as PlanTemple] ?? next.world}. ${TEMPLE_WHERE[next.world as PlanTemple] ?? ""}`.trim();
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
  return `Inside: ${KIND_LABEL[s.kind].toLowerCase()} for ${FRIEND_NAME}`;
}
