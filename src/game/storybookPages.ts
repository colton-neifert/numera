/**
 * Run 220: the storybook opening (Payton). Pure data so tests can load it.
 * New games only; existing saves never see it on load. Replayable from the menu.
 */
export const STORYBOOK_QUEST = "storybookSeen";
export const PIP_NOTE = "Gone to see the strange light! Back soon. - Pip";

export type StoryPic = "wizards" | "crystal" | "shadow" | "tower" | "wake" | "note" | "found" | "take" | "goldOnyx" | "light" | "glider" | "party" | "end";
export type StoryPage = { pic: StoryPic; title: string; text: string };

export const STORYBOOK_PAGES: StoryPage[] = [
  { pic: "wizards", title: "Long ago…", text: "Long ago, the first wizards of Numeria worked together to make something wonderful." },
  { pic: "crystal", title: "The magic crystal", text: "They made a magic crystal. Its warm light filled Numeria, from the dark woods to the blue lake." },
  { pic: "shadow", title: "The dark magic", text: "But dark magic crept into the crystal. It touched the great dragon Onyx, and made his kind heart grow mean." },
  { pic: "tower", title: "The Far Tower", text: "Now Onyx guards the crystal at the very top of the Far Tower, and no one dares go near." },
  { pic: "wake", title: "One morning…", text: "One morning, you wake up in the village. Something feels different. Your friend Pip is not around." },
  { pic: "note", title: "A note from Pip", text: PIP_NOTE },
];

/** Run 253: the ending book (same old-paper look), opened when you take the crystal at the top of the Far Tower. */
export const ENDING_PAGES: StoryPage[] = [
  { pic: "found", title: "You found Pip!", text: "At the very top of the Far Tower, Pip ran to you and gave you a big hug. \"I knew you'd come!\" he said." },
  { pic: "take", title: "The magic crystal", text: "You lifted the magic crystal. The dark magic drifted out of it like smoke and was gone." },
  { pic: "goldOnyx", title: "Onyx is good again", text: "Onyx blinked. His purple glow turned warm gold, and his kind heart came back. He is still black as night, but he is not mean anymore." },
  { pic: "light", title: "Light for Numeria", text: "The crystal's warm light filled Numeria again, from the dark woods to the blue lake." },
  { pic: "glider", title: "A gift from Onyx", text: "Onyx gave you a big leaf glider. Jump, and you can glide anywhere!" },
  { pic: "party", title: "The party", text: "That night the whole village had a party. Onyx came, and little Sapphire too. Pip told everyone how brave you were." },
  { pic: "end", title: "The End", text: "Thank you for playing! Onyx guards the village now, and Numeria still has lots of secrets to find." },
];
export const ENDING_QUEST = "endingSeen";

/** Only a brand-new game (flagged at start) shows the book; loading a save never does. */
export function storybookShouldOpen(flag: "new" | "replay" | "ending" | null | undefined, quests: Record<string, number> | null | undefined): boolean {
  if (flag === "replay" || flag === "ending") return true;
  if (flag !== "new") return false;
  return (quests ?? {})[STORYBOOK_QUEST] !== 1;
}
