/**
 * Run 253: the top of the Far Tower and the ending (Payton's plan, docs/temple-plan.md). Pure data + helpers so node
 * tests can load it. New quest keys only; old saves stay safe (missing = not yet). `foundPip` is the same key the
 * 8-temple migration already uses ("Pip is safe").
 */
export const TOWER_WARDEN_ID = "tower-warden";
export const QUEST_FOUND_PIP = "foundPip";
export const QUEST_CRYSTAL = "towerCrystal";
export const QUEST_ONYX_GOOD = "onyxGood";
export const QUEST_GLIDER = "leafGlider";
export const QUEST_ENDING = "endingSeen";
export const QUEST_PIP_SAID = "pipKnewYoudCome";

export const PIP_LINE = "I knew you'd come!";
export const PIP_LINE2 = "Take the crystal! Its dark magic made Onyx mean.";
export const PIP_WAIT = "Pip waves from behind the bars. Beat Onyx to reach him!";

/** Top-floor spots, relative to the top room's centre z (lastRoomZ("tower")). */
export const TOP = { crystal: { x: 0, dz: 6 }, pip: { x: 3.4, dz: 10 } };

export function onyxBeaten(defeatedTower: readonly string[] | undefined) {
  return (defeatedTower ?? []).includes(TOWER_WARDEN_ID);
}
/** Pip says his line once Onyx is beaten and you walk up close. */
export function pipShouldGreet(onyxDown: boolean, said: boolean, distToPip: number) {
  return onyxDown && !said && distToPip < 9;
}
/** You can take the crystal only after Onyx is beaten and Pip has greeted you. */
export function crystalTakeable(onyxDown: boolean, said: boolean, taken: boolean) {
  return onyxDown && said && !taken;
}
/** Quest flags set when you take the crystal (never removes anything). */
export function endingQuests(q: Record<string, number> | undefined): Record<string, number> {
  return { ...(q ?? {}), [QUEST_FOUND_PIP]: 1, [QUEST_CRYSTAL]: 1, [QUEST_ONYX_GOOD]: 1, [QUEST_GLIDER]: 1 };
}
export function onyxIsGood(q: Record<string, number> | undefined) {
  return (q ?? {})[QUEST_ONYX_GOOD] === 1;
}
