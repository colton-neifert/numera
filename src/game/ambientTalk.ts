/**
 * Run 430 OVERHEAD_TALK (Payton 12/9): villagers say little things out loud now and then, shown as plain thin
 * floating words over their heads (no bubble, no thick outline). They are hints of what they are up to, not their
 * full talk (talking to them gives the rest). Each snippet has a mood so its babble chunk can match it.
 * Pure data (no imports besides types) so node tests can load it.
 */
import type { Mood } from "./babble";

export type Snip = { text: string; mood: Mood };
const s = (text: string, mood: Mood = "neutral"): Snip => ({ text, mood });

export const AMBIENT: Record<string, Snip[]> = {
  // Lap scene: Uncle Fen's spooky story, Dot not buying it.
  dot: [s("Ghosts aren't real!", "happy"), s("...right?", "scared"), s("Again! Tell it again!", "happy")],
  fen: [s("...and the trees whispered back...", "neutral"), s("Ooo-OOOO!", "surprised"), s("Stay out of the woods, little bean.", "neutral")],
  // Tag scene.
  pim: [s("Tag! You're it!", "happy"), s("No tag-backs!", "happy"), s("I'm the fastest!", "happy")],
  lulu: [s("No fair!", "grumble"), s("Rawr! I'm a dragon!", "mad"), s("Hee hee hee!", "happy")],
  // Old sailor and Grandma.
  gus: [s("Arr, the pond be too small for me boat.", "grumble"), s("Me hearties, I tell ye...", "happy"), s("Aye, a dragon, says I!", "surprised")],
  hilda: [s("Gus, you don't HAVE a boat.", "grumble"), s("Oh, bless your heart.", "happy"), s("Who wants a biscuit?", "happy")],
  // Existing Oakstead folk.
  tallow: [s("La la laaa!", "happy"), s("Catch me if you can!", "happy"), s("I can whistle! Fwee!", "happy")],
  nora: [s("Fresh bread! Still warm!", "happy"), s("Now where did I put the butter?", "neutral")],
  wren: [s("Wipe. Your. Feet.", "grumble"), s("Hmph. Mud everywhere.", "grumble")],
  oak1: [s("Ahh. Nice and quiet.", "sleepy"), s("Small town, big sky.", "happy")],
  tuck: [s("Bags! Bigger bags!", "happy"), s("Who left chalk in this one?!", "mad")],
  pax: [s("Fish! I buy fish!", "happy"), s("Eight a fish, no haggling.", "grumble")],
};

/** Max words shown at once (iPad: each is one small sprite). */
export const MAX_SHOWN = 3;
/** Only folk this close to the hero talk out loud (m). */
export const TALK_NEAR = 15;
/** Seconds a snippet stays up, and the quiet gap range between a person's snippets. */
export const SHOW_S = 4;
export const GAP_S: [number, number] = [15, 40]; // Run 452 (Payton t1304u): chatter only sometimes (was 7-15 s)

/** Next snippet for someone: cycles their list from a stable start, never the same twice in a row. */
export function nextSnip(id: string, last: number): { i: number; snip: Snip } | null {
  const list = AMBIENT[id];
  if (!list?.length) return null;
  const i = last < 0 ? id.length % list.length : (last + 1) % list.length;
  return { i, snip: list[i]! };
}
