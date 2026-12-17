import { createContext, useContext } from "react";
import type { HeroLookPick } from "../looks";

/**
 * NUM-45 Run 547 CUSTOMIZER: the look the new hero (heroProposal rig) wears. N64Hero provides Player 1's saved look
 * (or the previewed look); null means "no custom look" and the rig keeps its official colours.
 */
export type HeroLookCtxValue = { look: HeroLookPick; gender: "boy" | "girl" } | null;
export const HeroLookCtx = createContext<HeroLookCtxValue>(null);
export function useHeroLookCtx() {
  return useContext(HeroLookCtx);
}
