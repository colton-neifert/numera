/**
 * Run 432 SECRET_GUEST (Payton): a secret easter egg for Payton's friends. If the hero's name contains the letters
 * "evie" or "heidi" in order (any capitals), the game shows a special-guest message. For those names only, triple
 * tapping the minimap, or pressing RB five times really quick, gives a Secret Skull Mask that can't be got any other
 * way. Saved as quest flags: secretSkull = 1 (owned), secretSkullOn = 1 (worn).
 */

/** Payton wrote "the jewels of anneira"; kept in one place so he can change the word. */
export const NUMERIA_WORD = "Numeria";

export const SECRET_SKULL_QUEST = "secretSkull";
export const SECRET_SKULL_ON_QUEST = "secretSkullOn";

/**
 * NUM-86 (Kal): the special-guest message waits until the main story is finished (the ending cutscene after the king
 * is beaten; `malverakBeaten` also counts so it still unlocks when story cutscenes are switched off for QA), and it
 * shows only ONCE per save: `secretGuestSeen` is saved the moment it appears.
 */
export const GUEST_SEEN_QUEST = "secretGuestSeen";
export const STORY_ENDING_SEEN_QUEST = "sc_ending";
export const STORY_KING_BEATEN_QUEST = "malverakBeaten";

/** True once the main story / ending is finished. */
export function mainStoryFinished(quests: Record<string, number> | null | undefined): boolean {
  const q = quests ?? {};
  return (q[STORY_ENDING_SEEN_QUEST] ?? 0) >= 1 || (q[STORY_KING_BEATEN_QUEST] ?? 0) >= 1;
}

/** Should the special-guest message appear now? Only for guest names, only after the main story, only once per save. */
export function guestMessageDue(
  heroName: string | null | undefined,
  quests: Record<string, number> | null | undefined,
): boolean {
  if (!isSpecialGuest(heroName)) return false;
  const q = quests ?? {};
  if ((q[GUEST_SEEN_QUEST] ?? 0) > 0) return false;
  if ((q[SECRET_SKULL_QUEST] ?? 0) > 0) return false;
  return mainStoryFinished(q);
}

export const GUEST_SPEAKER = "From Payton";
export function guestLines(): string[] {
  return [
    `You're a special guest! May the jewels of ${NUMERIA_WORD} be with you. If you triple tap the map, you'll get a free suit. -Payton`,
    "Using an Xbox controller? Hit RB five times really quick!",
  ];
}

export const GOT_TITLE = "Got: Skull Mask!";
export const GOT_BLURB = "A secret gift from Payton. Wear it or take it off from your backpack (clothes).";

/** Name contains "evie" or "heidi" in that letter order, capitals ignored. */
export function isSpecialGuest(name: string | null | undefined): boolean {
  if (!name) return false;
  const n = name.toLowerCase();
  return n.includes("evie") || n.includes("heidi");
}

export const TRIPLE_TAP_COUNT = 3;
export const TRIPLE_TAP_MS = 900;
export const RB_COUNT = 5;
export const RB_WINDOW_MS = 1500;

/** Keeps only the presses inside the window ending at `now`, adds this press, and says whether `need` landed. */
export function countPress(times: number[], now: number, windowMs: number, need: number): { times: number[]; hit: boolean } {
  const next = times.filter((t) => now - t <= windowMs);
  next.push(now);
  if (next.length >= need) return { times: [], hit: true };
  return { times: next, hit: false };
}

/** True when (x, y) in client pixels is inside the minimap (the round map in the bottom-right corner). */
export function inRect(x: number, y: number, r: { left: number; top: number; right: number; bottom: number } | null): boolean {
  if (!r) return false;
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}
