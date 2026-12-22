import { createContext, useContext } from "react";
import type { HeroLookPick } from "../looks";
import type { P2ProfileInfo } from "./partnerTagRules";

/**
 * NUM-45 Run 547 CUSTOMIZER: the look the new hero (heroProposal rig) wears. N64Hero provides Player 1's saved look
 * (or the previewed look); null means "no custom look" and the rig keeps its official colours.
 */
export type HeroLookCtxValue = {
  look: HeroLookPick;
  gender: "boy" | "girl";
  /** NUM-93 plainLook (Kal t1499u/t1504u): the clean starting outfit + normal sword (customizer preview, title
   *  screen): no saved outfit kit, gloves, Skull Mask or crown. */
  plainLook?: boolean;
  /** NUM-114: explicit outfit kit ID override for Player 2 (e.g. "royal", "fire", "suit-water", or "" for tunic). */
  outfitOverride?: string;
  /** NUM-120: Player 2's real save-slot quests so age/build & gear match P2's own save profile. */
  questsOverride?: Record<string, number>;
  /** NUM-131: "p2" when rendering Player 2's real Hero so face, emotes, tag glow, and gear read P2's own state. */
  playerId?: "p1" | "p2";
  /** NUM-131: Player 2's real save-slot profile (for gear, glider, crown, mask, flippers). */
  p2Profile?: P2ProfileInfo | null;
} | null;
export const HeroLookCtx = createContext<HeroLookCtxValue>(null);
export function useHeroLookCtx() {
  return useContext(HeroLookCtx);
}
