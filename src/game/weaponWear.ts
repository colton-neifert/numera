import { live } from "./world3d/live";
import { useGame } from "./store";
import {
  BLADES, type BladeId, heroSwordReturns, isBroken, isLow, nextUsableBlade, restore, usesLeft, warnText, wearOnce,
} from "./durability";
import {
  type ShieldId, carriedShield, otherShield, restoreShield, shieldBroken, shieldLow, shieldOwned, shieldWarnText, wearShieldOnce,
} from "./shieldDurability";
import { bladeLastHitsMult } from "./lastHits";

/** Run 502 SHARDS_ALL: what broke, so the shard burst can pick its material colour and break sound. */
export type BreakKind = "glass" | "wood" | "metal";

/** Run 488 DURABILITY: game-side glue for durability.ts (wear on hits, breaking, the warning bar, the Hero's Sword coming back). */
export const wearState = {
  /** warning bar text and when it hides (performance.now ms) */
  bar: "",
  barUntil: 0,
  barSeq: 0,
  /** set when a sword breaks; the shard effect (next step) reads and clears it */
  brokeAt: null as null | { blade: BladeId | ShieldId; kind: BreakKind; t: number },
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
  wearState.brokeAt = { blade: b, kind: "glass", t: live.playT }; // swords shatter like glass (Run 488)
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

// ---- Run 502 SHIELD_WEAR (NUM-73): shields wear with blocks and break ----

function game() {
  return useGame.getState();
}

/** The shield he carries right now (steel while it lasts, else wood), or null. */
export function heroShield(): ShieldId | null {
  return carriedShield(game());
}
export const heroShieldIsMetal = () => heroShield() === "metal";

let lastBlockT = -9;
/** The hero's shield blocked a hit: one use. Hooked into sfx.block() (every real shield block plays it). */
export function shieldBlocked() {
  const s = heroShield();
  if (!s) return;
  // one block can play the sound twice in a frame; count it once
  if (live.playT - lastBlockT < 0.15 && live.playT >= lastBlockT) return;
  lastBlockT = live.playT;
  const q = quests();
  // remember the wooden shield once he carries it, so a broken steel one can fall back to it
  if (s === "wood" && !((q.shieldWood ?? 0) > 0)) q.shieldWood = 1;
  const r = wearShieldOnce(q, s);
  useGame.setState({ quests: { ...q } });
  if (r.warn) showBreakBar(shieldWarnText(s), 3200);
  if (r.broke) breakShield(s);
}

function putShieldAway() {
  live.shieldUp = false;
  live.hasShield = false;
  useGame.setState({ hasShield: false });
}

function breakShield(s: ShieldId) {
  wearState.brokeAt = { blade: s, kind: s, t: live.playT };
  const next = otherShield(game(), s);
  if (next) {
    live.hint = next === "wood" ? "Your steel shield broke! You take out your Hero’s Shield." : "Your Hero’s Shield broke! You take out your steel shield.";
  } else {
    putShieldAway();
    live.hint = "Your shield broke! The Market sells another.";
  }
}

/** Equipping the shield from the backpack: a worn one shows its warning briefly. */
export function equipShieldCheck() {
  const s = heroShield();
  if (s && shieldLow(game().quests, s)) showBreakBar(shieldWarnText(s), 2200);
}

/** Call often (BreakBar). If every shield he owns is broken, he has no shield (a save loaded that way too). */
export function shieldTick() {
  const g = game();
  const q = g.quests ?? {};
  // a wooden shield he carries (and the steel one isn't bought) is remembered as owned
  if (g.hasShield && !((q.metalShield ?? 0) > 0) && !((q.shieldWood ?? 0) > 0)) {
    const qq = quests();
    qq.shieldWood = 1;
    useGame.setState({ quests: { ...qq } });
  }
  const q2 = game().quests ?? {};
  const anyLeft =
    (shieldOwned(game(), "metal") && !shieldBroken(q2, "metal")) || (shieldOwned(game(), "wood") && !shieldBroken(q2, "wood"));
  if (game().hasShield && !anyLeft) putShieldAway();
}

/** Run 502: he bought a shield of this kind again (Market): a broken one comes back fresh. */
export function shieldRebought(kind: ShieldId) {
  const q = quests();
  if (kind === "wood") q.shieldWood = 1;
  if (shieldBroken(q, kind)) restoreShield(q, kind);
  useGame.setState({ quests: { ...q } });
}

/** Run 502: the wooden shield burned up. It is gone like a broken one; a steel one he owns takes over. */
export function shieldBurnedUp() {
  const q = quests();
  q.shieldWood = 1;
  q["dur_shield_wood"] = 0;
  useGame.setState({ quests: { ...q } });
  wearState.brokeAt = { blade: "wood", kind: "wood", t: live.playT };
  const next = otherShield(game(), "wood");
  if (next) {
    live.shieldFire = 0;
    live.shieldChar = 0;
    live.hint = "Your wooden shield burned up! You take out your steel shield.";
  } else {
    putShieldAway();
    live.banner = "Your wooden shield burned up! The Market sells another, and a steel one that fire can't touch.";
  }
}

export { restoreShield };

/** Run 502 LAST_HITS: damage multiplier for the sword hit landing now (before it wears the sword). */
export function swordHitMult(): number {
  if (live.holding !== "sword" || !useGame.getState().hasSword) return 1;
  const b = (live.blade || "steel") as BladeId;
  if (!BLADES.includes(b)) return 1;
  return bladeLastHitsMult(useGame.getState().quests, b);
}

/** Wire the hooks the store calls (fight blocks, buying the wooden shield again). */
export function registerShieldHooks() {
  live.shieldBlockHook = shieldBlocked;
  live.shieldReboughtHook = shieldRebought;
}
registerShieldHooks();
