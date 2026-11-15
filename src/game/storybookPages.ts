/**
 * Run 220: the storybook opening (Payton). Pure data so tests can load it.
 * New games only; existing saves never see it on load. Replayable from the menu.
 */
export const STORYBOOK_QUEST = "storybookSeen";
export const PIP_NOTE = "Gone to see the strange light! Back soon. - Pip";

export type StoryPic = "wizards" | "crystal" | "shadow" | "tower" | "wake" | "note";
export type StoryPage = { pic: StoryPic; title: string; text: string };

export const STORYBOOK_PAGES: StoryPage[] = [
  { pic: "wizards", title: "Long ago…", text: "Long ago, the first wizards of Numeria worked together to make something wonderful." },
  { pic: "crystal", title: "The magic crystal", text: "They made a magic crystal. Its warm light filled Numeria, from the dark woods to the blue lake." },
  { pic: "shadow", title: "The dark magic", text: "But dark magic crept into the crystal. It touched the great dragon Onyx, and made his kind heart grow mean." },
  { pic: "tower", title: "The Far Tower", text: "Now Onyx guards the crystal at the very top of the Far Tower, and no one dares go near." },
  { pic: "wake", title: "One morning…", text: "One morning, you wake up in the village. Something feels different. Your friend Pip is not around." },
  { pic: "note", title: "A note from Pip", text: PIP_NOTE },
];

/** Only a brand-new game (flagged at start) shows the book; loading a save never does. */
export function storybookShouldOpen(flag: "new" | "replay" | null | undefined, quests: Record<string, number> | null | undefined): boolean {
  if (flag === "replay") return true;
  if (flag !== "new") return false;
  return (quests ?? {})[STORYBOOK_QUEST] !== 1;
}
