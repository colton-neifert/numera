/**
 * NUM-54 D-PAD QUICK-SELECT (Kal's Xbox list): hold a D-pad direction in the field (up = melee, right = shields,
 * down = arrows, left = bows) to pause, dim and blur the world, with a row of squares from the screen centre going
 * right. Scroll with the left / right stick (or the other D-pad axis), let go of the D-pad to equip the highlighted one.
 * A short D-pad tap keeps its old job (left / right cycle items, down sits, up taps are the Xbox escape).
 */
import { live } from "./world3d/live";
import { useGame } from "./store";
import { GEAR, ownedGear, RARITY_COLOR, equippedGear } from "./heroGear";
import { selectWeapon, equipBladeCheck, equipShieldCheck, meleeGear, bowGear, putAwayGear } from "./weaponWear";
import { bladeBroken, bladeOwned } from "./weaponWear";
import type { BladeId } from "./durability";
import { carriedShield, shieldOwned } from "./shieldDurability";
import { arrowsAreFire } from "./world3d/grassFire";
import { bladeArtId, gearIconId } from "./components/itemIcons76";
import { setQuickSelectQuiet } from "./music";
import { playSlot } from "./sfxSlots";
import { sfx } from "./audio";

export type QuickCat = "melee" | "shield" | "arrow" | "bow";
export type QuickEntry = {
  key: string;
  name: string;
  icon: string;
  tint?: string;
  count?: number;
  equipped: boolean;
  blade?: BladeId;
  gear?: string | null;
  shield?: boolean;
};

export const quickSel: { open: boolean; cat: QuickCat | null; list: QuickEntry[]; hover: number } = {
  open: false,
  cat: null,
  list: [],
  hover: 0,
};
const listeners = new Set<() => void>();
export function subscribeQuick(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  for (const fn of listeners) fn();
}

const BLADE_NAME: Record<string, string> = {
  steel: "Hero’s Sword",
  fire: "Fire Sword",
  ice: "Ice Sword",
  shiny: "Shiny Magic Sword",
  nightfall: "Nightfall",
  knife: "Throwing Knives",
};

export function quickEntries(cat: QuickCat): QuickEntry[] {
  const g = useGame.getState();
  const q = g.quests ?? {};
  const out: QuickEntry[] = [];
  const holding = live.holding;
  if (cat === "melee") {
    const mg = meleeGear();
    const blades: [BladeId, boolean][] = [
      ["steel", Boolean(g.hasSword)],
      ["fire", (q.fireblade ?? 0) > 0],
      ["ice", (q.iceblade ?? 0) > 0],
      ["shiny", (q.treasureShiny ?? 0) > 0 && Boolean(g.hasSword)],
      ["nightfall", (q.treasureNightfall ?? 0) > 0 && Boolean(g.hasSword)],
      ["knife", (q.knives ?? 0) > 0],
    ];
    for (const [b, own] of blades) {
      if (!own || !bladeOwned(b) || bladeBroken(b)) continue;
      out.push({
        key: "blade-" + b,
        name: BLADE_NAME[b]!,
        icon: bladeArtId(b),
        blade: b,
        equipped: holding === "sword" && !mg && (b === "steel" ? !live.blade || live.blade === "steel" : live.blade === b),
      });
    }
    for (const m of ownedGear(q, "melee")) {
      out.push({ key: "gear-" + m.id, name: m.name, icon: gearIconId(m.id), tint: RARITY_COLOR[m.rarity], gear: m.id, equipped: holding === "sword" && mg === m.id });
    }
    if (g.hasAxe) out.push({ key: "axe", name: "Forest Axe", icon: "axe", blade: undefined, equipped: holding === "axe" });
  } else if (cat === "shield") {
    if (g.hasShield) {
      const sh = carriedShield(g) ?? (shieldOwned(g, "metal") ? "metal" : "wood");
      out.push({ key: "shield", name: sh === "metal" ? "Steel Shield" : "Hero’s Shield", icon: sh === "metal" ? "shieldSteel" : "shield", shield: true, equipped: holding === "shield" || live.shieldUp });
    }
  } else if (cat === "arrow") {
    if (g.hasBow) {
      const fire = arrowsAreFire();
      out.push({ key: "arrows", name: fire ? "Fire Arrows" : "Arrows", icon: fire ? "fireArrows" : "arrows", count: g.arrows ?? 0, equipped: true });
    }
  } else if (cat === "bow") {
    const bg = bowGear();
    if (g.hasBow) out.push({ key: "bow", name: "Hero’s Bow", icon: "bow", gear: null, equipped: holding === "bow" && !bg });
    for (const b of ownedGear(q, "bow")) {
      out.push({ key: "gear-" + b.id, name: b.name, icon: gearIconId(b.id), tint: RARITY_COLOR[b.rarity], gear: b.id, equipped: holding === "bow" && bg === b.id });
    }
    if (g.hasSling) out.push({ key: "sling", name: "Slingshot", icon: "sling", equipped: holding === "sling" });
  }
  return out;
}

function setPaused(on: boolean) {
  live.paused = on;
}

export function openQuick(cat: QuickCat) {
  if (quickSel.open) return;
  if (live.talking || live.paused || live.cine || live.doorMath || live.bazaar) return;
  const list = quickEntries(cat);
  quickSel.open = true;
  quickSel.cat = cat;
  quickSel.list = list;
  const eq = list.findIndex((e) => e.equipped);
  quickSel.hover = eq >= 0 ? eq : 0;
  setPaused(true);
  setQuickSelectQuiet(true);
  playSlot("quickOpen");
  notify();
}

export function scrollQuick(dir: 1 | -1) {
  if (!quickSel.open || quickSel.list.length < 2) return;
  const n = quickSel.list.length;
  quickSel.hover = (quickSel.hover + dir + n) % n;
  playSlot("quickTick");
  notify();
}

function equipEntry(e: QuickEntry) {
  const g = useGame.getState();
  const cat = quickSel.cat;
  if (cat === "melee") {
    if (e.key === "axe") {
      putAwayGear("melee"); // NUM-78: the axe takes the melee slot from any gear weapon
      g.holdTool("axe");
      live.holding = "axe";
      live.shieldUp = false;
    } else if (e.gear) {
      selectWeapon("melee", e.gear);
      return;
    } else if (e.blade) {
      if (!equipBladeCheck(e.blade)) return;
      equipGearMeleeNone();
      live.blade = e.blade;
      g.holdTool("sword");
      live.holding = "sword";
      live.shieldUp = false;
    }
    live.hint = e.name;
  } else if (cat === "shield") {
    equipShieldCheck();
    g.holdTool("shield");
    live.holding = "shield";
    live.shieldUp = true;
    live.hint = e.name;
  } else if (cat === "bow") {
    if (e.key === "sling") {
      putAwayGear("bow"); // NUM-78: the slingshot takes the bow slot from any gear bow
      g.holdTool("sling");
      live.holding = "sling";
      live.shieldUp = false;
    } else selectWeapon("bow", e.gear ?? null);
    if (e.key === "sling") live.hint = e.name;
  }
  // arrows: nothing to swap, the arrows just come with the bow.
}

function equipGearMeleeNone() {
  // a normal sword: put any gear weapon away
  const q = useGame.getState().quests;
  if (equippedGear(q, "melee")) selectWeapon("melee", null);
}

export function closeQuick(pick: boolean) {
  if (!quickSel.open) return;
  const e = quickSel.list[quickSel.hover];
  quickSel.open = false;
  setPaused(false);
  setQuickSelectQuiet(false);
  if (pick && e) {
    try {
      equipEntry(e);
    } catch {
      /* ignore */
    }
    try {
      sfx.select();
    } catch {
      /* ignore */
    }
  }
  playSlot("quickClose");
  quickSel.cat = null;
  notify();
}
