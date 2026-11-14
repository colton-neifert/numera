/**
 * Numeria's rescue story (Payton, 2026-11-14): the hero's best friend is named Pip.
 * Pip (red hair, freckles, a red scarf) went exploring alone and did not come back. He is stuck at the top of a big
 * tower in the middle of Numera Field (the Far Tower), guarded by a huge shadow dragon (final boss; bloodless,
 * kid-friendly, no gore). Every temple holds one clue, key or tool that gets the
 * hero closer: Pip's notes, his drawings, and his lost stuff (hat, scarf, and more).
 * Everything here is derived from worldsCleared, so it needs no new save data.
 * Keep every line short and kid-readable (Payton is 11).
 */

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

/** In the order the game walks them. */
export const RESCUE_STEPS: RescueStep[] = [
  { world: "crater", kind: "clue", item: "Pip's Red Scarf", found: "Pip's red scarf is caught on a rock. He went exploring this way.", why: "A red scarf is stuck on a rock. It looks like Pip's! Look deeper for more." },
  { world: "marsh", kind: "clue", item: "Pip's Drawing", found: "A drawing in the mud: a big tower in the middle of the Field. Pip was heading there.", why: "Pip walked through here. He may have left a drawing in the reeds." },
  { world: "cavern", kind: "key", item: "Sun Key", found: "The Sun Key opens the castle gate. The trail to the Far Tower goes past it.", why: "A gold glow hides in this hollow. It may be a key to the castle." },
  { world: "keep", kind: "clue", item: "Pip's Note", found: "Pip's note: \"I went exploring alone. I see a big tower in the middle of the Field! Follow me.\"", why: "Pip may have left a note in the castle. Find out where he wandered next." },
  { world: "grove", kind: "tool", item: "Leaf Compass", found: "The Leaf Compass always turns toward Pip, and toward the Far Tower.", why: "The first light is in the forest. Pip's trail may start there." },
  { world: "lake", kind: "key", item: "Blue Key", found: "The Blue Key opens a water gate on the path to the Far Tower.", why: "A blue key shines under the lake. It may open a gate on Pip's trail." },
  { world: "grave", kind: "clue", item: "Pip's Hat", found: "Pip's hat is here, still warm from the sun. He is alive, and he is close.", why: "Someone saw Pip's hat in the dark. Look for more of his things." },
  { world: "waste", kind: "tool", item: "Sand Goggles", found: "Sand Goggles let you see through the dust. A tall tower stands in the middle of the Field!", why: "The dust hides Pip's footprints. A pair of goggles may help." },
  { world: "echo", kind: "clue", item: "Pip's Last Note", found: "Pip's note: \"A huge shadow sits on the tower. I climbed up. Help!\"", why: "A faint scrap of paper flutters in this hall. It may be from Pip!" },
  { world: "ridge", kind: "key", item: "Ridge Key", found: "The Ridge Key opens the high path. From there you can see the Far Tower.", why: "Pip said he climbed up high. The ridge leads toward the tower." },
  { world: "spire", kind: "tool", item: "Clock Gear", found: "The Clock Gear can wind the old bridge toward the Far Tower.", why: "The clock tower hides a gear that moves a bridge. Climb to the top." },
  { world: "fen", kind: "clue", item: "Pip's Last Drawing", found: "Pip's last drawing points past Thunder Hollow, straight at the Far Tower.", why: "Pip dropped a drawing here. Look in the mirror water." },
  { world: "hollow", kind: "key", item: "Thunder Key", found: "The Thunder Key opens Crown Cave, the last cave before the Far Tower.", why: "A key hums with thunder here. It opens the last cave on the way to the tower." },
  { world: "vault", kind: "clue", item: "Pip!", found: "You found Pip at the top of the Far Tower! He is safe. Best friends are the best.", why: "This path leads to the Far Tower. Pip is at the top. A huge shadow dragon guards him." },
];

export const KIND_LABEL: Record<RescueKind, string> = { clue: "Clue", key: "Key", tool: "Tool" };

export function stepFor(world: string | null | undefined): RescueStep | null {
  return RESCUE_STEPS.find((s) => s.world === world) ?? null;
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

export function rescueDone(cleared: readonly string[]): boolean {
  return cleared.includes("vault");
}

/** Opening goal, shown at the start and on the hub. */
export const OPENING_GOAL = `Your best friend ${FRIEND_NAME} went exploring alone and did not come back. ${FRIEND_NAME} has red hair, freckles and a red scarf. He is stuck at the top of a big tower in the middle of Numera Field, guarded by a huge shadow dragon. Explore the temples. Each one hides a clue, a key or a tool to bring ${FRIEND_NAME} home.`;

export function rescueGoal(cleared: readonly string[], quests?: Record<string, number> | null): string {
  if (rescueDone(cleared)) return `You rescued ${FRIEND_NAME} from the Far Tower! Best friends forever.`;
  const n = foundSteps(cleared, quests).length;
  if (n === 0) return OPENING_GOAL;
  const next = nextRescueStep(cleared);
  return `Find ${FRIEND_NAME} at the Far Tower! You have ${n} of ${RESCUE_STEPS.length}.${next ? ` Next: ${next.why}` : ""}`;
}

/** What the hero reads on clearing a place. */
export function foundLine(world: string): string {
  const s = stepFor(world);
  if (!s) return "You did it! This place is safe now.";
  return `You found: ${s.item} (${KIND_LABEL[s.kind]}). ${s.found}`;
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
  return `Inside: ${KIND_LABEL[s.kind].toLowerCase()} for ${FRIEND_NAME}`;
}
