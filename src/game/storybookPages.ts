/**
 * Run 220: the storybook opening (Payton). Pure data so tests can load it.
 * New games only; existing saves never see it on load. Replayable from the menu.
 */
export const STORYBOOK_QUEST = "storybookSeen";
/** NUM-128: Pip and the story dragon are out of the story; kept as an old map note. */
export const PIP_NOTE = "The Three Jewels open the castle trap door. Find them first!";

export type StoryPic = "wizards" | "crystal" | "shadow" | "tower" | "wake" | "note" | "found" | "take" | "goldOnyx" | "light" | "glider" | "party" | "end";
export type StoryPage = { pic: StoryPic; title: string; text: string };

export const STORYBOOK_PAGES: StoryPage[] = [
  { pic: "wizards", title: "Long ago…", text: "Long ago, the first wizards of Numeria worked together to make something wonderful." },
  { pic: "crystal", title: "The magic crystal", text: "They made a magic crystal. Its warm light filled Numeria, from the dark woods to the blue lake." },
  { pic: "shadow", title: "The Three Jewels", text: "Long ago, three jewels were hidden away: Forest, Fire and Water. Together they are the only key to the castle floor trap door." },
  { pic: "tower", title: "The castle trap door", text: "Under that trap door waits the Book of True Names, holding the true name of every villager and creature in Numeria." },
  { pic: "wake", title: "One morning…", text: "One morning, you wake up in the village. Something feels different. A greedy king named Malverak wants the jewels." },
  { pic: "note", title: "An old map", text: PIP_NOTE },
];

/** Run 253: the ending book (same old-paper look), opened when you take the crystal at the top of the Far Tower. */
export const ENDING_PAGES: StoryPage[] = [
  { pic: "found", title: "The top of the tower!", text: "At the very top of the Far Tower, the magic crystal glowed softly on its stand. You made it!" },
  { pic: "take", title: "The magic crystal", text: "You lifted the magic crystal. The dark magic drifted out of it like smoke and was gone." },
  { pic: "goldOnyx", title: "The dark magic is gone", text: "The purple glow faded, and warm golden light filled the top of the tower." },
  { pic: "light", title: "Light for Numeria", text: "The crystal's warm light filled Numeria again, from the dark woods to the blue lake." },
  { pic: "glider", title: "A leaf glider", text: "You found a big leaf glider. Jump, and you can glide anywhere!" },
  { pic: "party", title: "The party", text: "That night the whole village had a party. Little Sapphire came too, and everyone cheered for how brave you were." },
  { pic: "end", title: "The End", text: "Thank you for playing! Numeria is safe, and it still has lots of secrets to find." },
];
export const ENDING_QUEST = "endingSeen";

/** Only a brand-new game (flagged at start) shows the book; loading a save never does. */
export function storybookShouldOpen(flag: "new" | "replay" | "ending" | null | undefined, quests: Record<string, number> | null | undefined): boolean {
  if (flag === "replay" || flag === "ending") return true;
  if (flag !== "new") return false;
  return (quests ?? {})[STORYBOOK_QUEST] !== 1;
}
