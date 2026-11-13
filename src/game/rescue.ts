/**
 * Numeria's rescue story (Payton, 2026-11-12): the hero's best friend Pip got lost somewhere far away (not captured, not cursed).
 * Every temple holds one clue, key or tool that gets the hero closer to Pip. Everything here is derived from
 * worldsCleared, so it needs no new save data. Keep every line short and kid-readable (Payton is 11).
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
  { world: "crater", kind: "clue", item: "Pip's Red Scarf", found: "Pip's scarf smells like smoke. The trail leads toward the castle.", why: "A red scarf is stuck on a rock. It looks like Pip's! Look deeper for more." },
  { world: "marsh", kind: "clue", item: "Pip's Soggy Map", found: "A wet map with a circle drawn on the castle. Pip was marking the way he planned to go.", why: "Pip walked through here. Something of his must be left in the reeds." },
  { world: "cavern", kind: "key", item: "Sun Key", found: "The Sun Key opens the castle gate. Pip is somewhere past it.", why: "A gold glow hides in this hollow. It may be a key to the castle." },
  { world: "keep", kind: "clue", item: "The King's Note", found: "A note in Pip's writing: \"I got lost out past the lights. Follow them!\"", why: "The castle is where the trail ends. Find out where Pip wandered off to." },
  { world: "grove", kind: "tool", item: "Leaf Compass", found: "The Leaf Compass always turns toward Pip.", why: "The first light is in the forest. Pip's trail may start there." },
  { world: "lake", kind: "key", item: "Blue Key", found: "The Blue Key fits a drop-shaped lock. It is the lock on the door Pip is stuck behind.", why: "A blue key shines under the lake. Pip is stuck behind a blue lock." },
  { world: "grave", kind: "clue", item: "Pip's Lantern", found: "Pip's lantern is still warm. He is alive, and he is close.", why: "Pip's lantern light was seen here. Look for him in the dark." },
  { world: "waste", kind: "tool", item: "Sand Goggles", found: "Sand Goggles let you see through the dust storms. Now you can follow the trail.", why: "The dust hides Pip's footprints. A pair of goggles may help." },
  { world: "echo", kind: "clue", item: "Pip's Voice", found: "An echo of Pip: \"I'm up high! Keep climbing!\"", why: "A faint voice calls out in this hall. It sounds like Pip!" },
  { world: "ridge", kind: "key", item: "Ridge Key", found: "The Ridge Key opens the door of the Clock Tower.", why: "Pip said he was up high. The ridge leads to the tower." },
  { world: "spire", kind: "tool", item: "Clock Gear", found: "The Clock Gear can wind the old bridge in Glass Swamp.", why: "The tower hides a gear that moves things. Climb to the top." },
  { world: "fen", kind: "clue", item: "Glass Feather", found: "Pip's feather pin points to Thunder Hollow. He went that way!", why: "Pip dropped something here. Look in the mirror water." },
  { world: "hollow", kind: "key", item: "Thunder Key", found: "The Thunder Key opens the door of Crown Cave. Pip is inside!", why: "A key hums with thunder here. It opens the last cave." },
  { world: "vault", kind: "clue", item: "Pip!", found: "You found Pip! He is safe. Best friends are the best.", why: "This is it. Pip is in Crown Cave. Go get your best friend!" },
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
export const OPENING_GOAL = `Your best friend ${FRIEND_NAME} got lost far away! Explore the temples. Each one hides a clue, a key or a tool to bring ${FRIEND_NAME} home.`;

export function rescueGoal(cleared: readonly string[], quests?: Record<string, number> | null): string {
  if (rescueDone(cleared)) return `You rescued ${FRIEND_NAME}! Best friends forever.`;
  const n = foundSteps(cleared, quests).length;
  if (n === 0) return OPENING_GOAL;
  const next = nextRescueStep(cleared);
  return `Find ${FRIEND_NAME}! You have ${n} of ${RESCUE_STEPS.length}.${next ? ` Next: ${next.why}` : ""}`;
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
