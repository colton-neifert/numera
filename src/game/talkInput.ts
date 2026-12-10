/**
 * Run 452 TALK_INPUT (Payton t1300u): NPC talks have no voices, the typewriter is about 2.5x faster, and on an Xbox
 * controller A (button 0) or RB (button 5) finishes / advances the line while B (button 1) ends the talk right away.
 * Pure helpers (no DOM) so node tests can check them.
 */
export const TALK_TYPE_MS_OLD = 32;
/** 32 ms -> 13 ms per letter (about 2.5x faster). */
export const TALK_TYPE_MS = 13;
/** Run 452: people no longer speak (TTS) during talks. */
export const NPC_TALK_VOICES = false;
/** Run 452: no babble chunks either, even if babble clips get picked later. */
export const NPC_BABBLE = false;

export const TALK_PAD_A = 0;
export const TALK_PAD_B = 1;
export const TALK_PAD_RB = 5;

/** The three talk buttons, from a gamepad buttons array (true = held). */
export type TalkPadButtons = { a: boolean; b: boolean; rb: boolean };

export function talkPadButtons(buttons: readonly boolean[]): TalkPadButtons {
  return { a: Boolean(buttons[TALK_PAD_A]), b: Boolean(buttons[TALK_PAD_B]), rb: Boolean(buttons[TALK_PAD_RB]) };
}

/**
 * What a new press does (edges only, so a held button never repeats). B (end) wins if it lands with A / RB.
 * `aHandledByMenu` = the pad menu's own A already clicks a button in this talk box (answer picks, Yes / No), so A is
 * left to it and only RB advances; otherwise one press would do two things.
 */
export function talkPadPress(prev: TalkPadButtons, curr: TalkPadButtons, aHandledByMenu: boolean): "advance" | "end" | null {
  if (curr.b && !prev.b) return "end";
  if (curr.rb && !prev.rb) return "advance";
  if (curr.a && !prev.a && !aHandledByMenu) return "advance";
  return null;
}
