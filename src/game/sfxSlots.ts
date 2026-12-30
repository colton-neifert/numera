/**
 * Run 430 SFX_SLOTS (Payton t1246u / t1247u): named sound slots for hero and sword sounds that Payton has not picked
 * yet. A slot is null until a clip is chosen (the clip name is a file under public/game/sfx, no extension); then it
 * plays through the normal clip player. Nothing here makes a sound while a slot is null.
 */
import { playClip } from "./audio";

export const SFX_SLOTS: {
  /** Big yell as he does the jump slash. */
  jumpSlashYell: string | null;
  /** Sword lands on the enemy's head (higher). */
  hitHead: string | null;
  /** Sword lands lower, on the belly. */
  hitBelly: string | null;
  /** Sword hits that rotate so each swing sounds a little different. */
  swordHitPool: string[];
  /** Quick-select wheel opened / each move to the next item / closed (let go). */
  quickOpen: string | null;
  quickTick: string | null;
  quickClose: string | null;
  /** Run 437 TODO (Payton picks the clip): the blade bites into wood (trees, fences, wooden houses, crates). */
  woodThunk: string | null;
  /** NUM-233: catching his breath after the spear flurry. Replace the placeholder with the dedicated clip. */
  "hero-catch-breath": string | null;
} = {
  jumpSlashYell: null,
  hitHead: null,
  hitBelly: null,
  swordHitPool: [],
  quickOpen: null,
  quickTick: "quick-tick",
  quickClose: null,
  woodThunk: "tree-chop",
  "hero-catch-breath": "hero-gasp",
};

let poolAt = 0;
export function playSlot(slot: "jumpSlashYell" | "hitHead" | "hitBelly" | "quickOpen" | "quickTick" | "quickClose" | "woodThunk" | "hero-catch-breath", vol = 0.9) {
  const name = SFX_SLOTS[slot];
  if (name) playClip(name, vol);
}

/** Next sword-hit clip in the pool (round robin), or null when the pool is empty. */
export function nextSwordHit(): string | null {
  const p = SFX_SLOTS.swordHitPool;
  if (!p.length) return null;
  const n = p[poolAt % p.length]!;
  poolAt++;
  return n;
}
