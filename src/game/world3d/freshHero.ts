import { createContext, useContext } from "react";

/**
 * NUM-88: wrap a hero in <FreshHero> to show him in the clean starting outfit (title screen), whatever the open save
 * is wearing. The hero's outfit / suit / mask / age selectors read this (rules in ../freshStart.ts heroWearShown).
 */
export const FreshHeroContext = createContext(false);
export const FreshHero = FreshHeroContext.Provider;
export function useFreshHero(): boolean {
  return useContext(FreshHeroContext);
}
