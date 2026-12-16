import { live } from "./world3d/live";
import { useGame } from "./store";
import {
  BLADES, type BladeId, heroSwordReturns, isBroken, isLow, nextUsableBlade, restore, usesLeft, warnText, wearOnce,
} from "./durability";

/** Run 488 DURABILITY: game-side glue for durability.ts (wear on hits, breaking, the warning bar, the Hero's Sword coming back). */
export const wearState = {
  /** warning bar text and when it hides (performance.now ms) */
  bar: "",
  barUntil: 0,
  barSeq: 0,
  /** set when a sword breaks; the shard effect (next step) reads and clears it */
  brokeAt: null as null | { blade: BladeId; t: number },
  lastHouse: null as string | null,
};
if (typeof window !== "undefined") (window as unknown as { __wear?: unknown }).__wear = { wearState, api: { wearHit, showBreakBar, bladeBroken } };

export function showBreakBar(text: string, ms: number) {
  wearState.bar = text;
  wearState.barUntil = performance.now() + ms;
  wearState.barSeq++;
}

export function bladeOwned(b: BladeId): boolean {
  const g = useGame.getState();
  const q = g.quests ?? {};
  if (b === "steel") return Boolean(g.hasSword);
  if (b === "fire") return (q.fireblade ?? 0) > 0;
  if (b === "ice") return (q.iceblade ?? 0) > 0;
  if (b === "knife") return (q.knives ?? 0) > 0;
  if (b === "shiny") return (q.treasureShiny ?? 0) > 0 && Boolean(g.hasSword);
  if (b === "nightfall") return (q.treasureNightfall ?? 0) > 0 && Boolean(g.hasSword);
  return false;
}

function quests(): Record<string, number> {
  const g = useGame.getState();
  if (!g.quests) useGame.setState({ quests: {} });
  return useGame.getState().quests!;
}

export function bladeBroken(b: BladeId) {
  return isBroken(useGame.getState().quests, b);
}

/** A sword connected with an enemy: one use. Only while he holds a sword. */
export function wearHit() {
  if (live.holding !== "sword" || !useGame.getState().hasSword) return;
  const b = (live.blade || "steel") as BladeId;
  if (!BLADES.includes(b)) return;
  const q = quests();
  const r = wearOnce(q, b);
  useGame.setState({ quests: { ...q } });
  if (r.warn) showBreakBar(warnText(b), 3200);
  if (r.broke) breakBlade(b);
}

function breakBlade(b: BladeId) {
  wearState.brokeAt = { blade: b, t: live.playT };
  const next = nextUsableBlade(useGame.getState().quests, bladeOwned, b);
  if (next) {
    live.blade = next;
  } else {
    live.holding = "none";
    useGame.setState({ holding: "none" });
  }
  live.swinging = false;
  live.slash = null;
  live.hint = b === "steel" && !next ? "Your Hero’s Sword broke! It will be back when you go into a house." : "Your sword broke!";
}

/** Equipping a sword from the backpack: broken ones can't be equipped; low ones show the warning briefly. Returns false if broken. */
export function equipBladeCheck(b: BladeId): boolean {
  const q = useGame.getState().quests;
  if (isBroken(q, b)) {
    live.hint = b === "steel" ? "Your Hero’s Sword is broken. It comes back when you go into a house." : "That sword is broken.";
    return false;
  }
  if (isLow(q, b)) showBreakBar(warnText(b), 2200);
  return true;
}

/** Call often: when he goes into a house, a broken Hero's Sword comes back fresh. */
export function wearTick() {
  const h = live.house ?? null;
  if (h && !wearState.lastHouse) {
    const q = quests();
    if (heroSwordReturns(q)) {
      useGame.setState({ quests: { ...q } });
      live.hint = "Your Hero’s Sword is back!";
      if (live.holding === "none" && useGame.getState().hasSword) {
        live.blade = "steel";
        live.holding = "sword";
        useGame.getState().holdTool("sword");
      }
    }
  }
  wearState.lastHouse = h;
  // a save loaded with the held sword broken: put it away (switch to another sword, or empty hands)
  if (live.holding === "sword" && isBroken(useGame.getState().quests, (live.blade || "steel") as BladeId)) {
    const next = nextUsableBlade(useGame.getState().quests, bladeOwned, (live.blade || "steel") as BladeId);
    if (next) live.blade = next;
    else {
      live.holding = "none";
      useGame.setState({ holding: "none" });
    }
  }
}

export { usesLeft, restore };
