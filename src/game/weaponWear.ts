import { kneeLive } from "./world3d/kneeBallLive";
import { live } from "./world3d/live";
import { useGame } from "./store";
import {
  BLADES, type BladeId, heroSwordReturns, isBroken, isLow, nextUsableBlade, restore, usesLeft, warnText, wearOnce,
} from "./durability";
import {
  type ShieldId, SHIELD_NAME, carriedShield, otherShield, restoreShield, shieldBroken, shieldLow, shieldOwned, shieldWarnText, wearShieldOnce,
} from "./shieldDurability";
import { bladeLastHitsMult, lastHitsMult } from "./lastHits";
import { GEAR, equippedGear, gearUsesLeft, setEquipped, wearGearOnce, type GearKind } from "./heroGear";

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
  if (live.holding === "sword" && meleeGear()) {
    wearGear("melee"); // Run 503 HERO_GEAR
    return;
  }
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
  syncGearSlots(); // NUM-78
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
  wearState.brokeAt = { blade: s, kind: s === "dragon" ? "glass" : s, t: live.playT }; // NUM-5: dragon scales shatter like crystal
  const next = otherShield(game(), s);
  if (next) {
    live.hint = "Your " + SHIELD_NAME[s] + " broke! You take out your " + SHIELD_NAME[next] + ".";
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
  if (g.hasShield && !((q.metalShield ?? 0) > 0) && !((q.dragonShield ?? 0) > 0) && !((q.shieldWood ?? 0) > 0)) {
    const qq = quests();
    qq.shieldWood = 1;
    useGame.setState({ quests: { ...qq } });
  }
  const q2 = game().quests ?? {};
  const anyLeft =
    (shieldOwned(game(), "metal") && !shieldBroken(q2, "metal")) || (shieldOwned(game(), "wood") && !shieldBroken(q2, "wood")) || (shieldOwned(game(), "dragon") && !shieldBroken(q2, "dragon"));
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
  // Run 503 HERO_GEAR: a held gear weapon uses its own uses left (and its attack, see gearAttackMult)
  const mg = live.holding === "sword" ? meleeGear() : null;
  if (mg === "fallen_stick") return 1;
  if (mg) return lastHitsMult(gearUsesLeft(useGame.getState().quests, mg));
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

// ---- Run 503 HERO_GEAR (NUM-72): grabbed enemy weapons, legendaries and bows ----

/** The gear weapon in hand when holding the sword (null = the normal swords). */
export function meleeGear(): string | null {
  return equippedGear(useGame.getState().quests, "melee");
}
/** The gear bow in hand when holding the bow (null = the normal bow). */
export function bowGear(): string | null {
  return equippedGear(useGame.getState().quests, "bow");
}
/** Damage multiplier of the held gear weapon's attack (1 = the Hero's Sword). */
export function gearAttackMult(): number {
  const mg = live.holding === "sword" ? meleeGear() : null;
  return mg ? GEAR[mg]!.attack : 1;
}

/** Equip a gear weapon or bow (null = back to the normal sword / bow). Returns false if he has none left. */
export function equipGear(kind: GearKind, id: string | null): boolean {
  const q = quests();
  if (id && !equippedGearAllowed(q, kind, id)) return false;
  setEquipped(q, kind, id);
  useGame.setState({ quests: { ...q } });
  if (kind === "melee") {
    if (id && (live.blade === "knife" || !live.blade)) live.blade = "steel"; // a normal swing, not a knife throw
    const left = id ? gearUsesLeft(q, id) : 0;
    if (id && left / GEAR[id]!.uses <= 0.2) showBreakBar("Your " + GEAR[id]!.name + " is about to break!", 2200);
  }
  return true;
}
function equippedGearAllowed(q: Record<string, number>, kind: GearKind, id: string) {
  const prev = q[kind === "melee" ? "gearMelee" : "gearBow"];
  setEquipped(q, kind, id);
  const ok = equippedGear(q, kind) === id;
  q[kind === "melee" ? "gearMelee" : "gearBow"] = prev ?? 0;
  return ok;
}

/** One use of the held gear (a connecting hit, or one bow shot). Breaks with the glass shard burst. */
export function wearGear(kind: GearKind) {
  const id = kind === "melee" ? meleeGear() : bowGear();
  if (!id) return;
  const q = quests();
  const r = wearGearOnce(q, id);
  if (r.broke && r.copiesLeft <= 0) setEquipped(q, kind, null);
  useGame.setState({ quests: { ...q } });
  const name = GEAR[id]!.name;
  if (r.warn) showBreakBar("Your " + name + " is about to break!", 3200);
  if (r.broke) {
    const isStick = id === "fallen_stick";
    wearState.brokeAt = { blade: "steel", kind: isStick ? "wood" : "glass", t: live.playT };
    live.hint = isStick
      ? (r.copiesLeft > 0 ? "Your Fallen Stick snapped! You pull out another one." : "Your Fallen Stick snapped!")
      : (r.copiesLeft > 0 ? "Your " + name + " broke! You take out another one." : "Your " + name + " broke!");
    if (kind === "melee" && r.copiesLeft <= 0) {
      live.swinging = false;
      live.slash = null;
      if (!useGame.getState().hasSword) {
        live.holding = "none";
        useGame.setState({ holding: "none" });
      } else {
        const b = (live.blade || "steel") as BladeId;
        if (isBroken(useGame.getState().quests, b)) {
          const next = nextUsableBlade(useGame.getState().quests, bladeOwned, b);
          if (next) live.blade = next;
          else {
            live.holding = "none";
            useGame.setState({ holding: "none" });
          }
        }
      }
    }
  }
}


/**
 * NUM-78 EQUIP_ONE (Kal: "if you equipped a weapon, it should automatically unequip the other weapon").
 * One melee slot and one bow slot. A gear weapon is only "in hand" while he holds the sword / the bow, so when a
 * normal melee weapon takes over (a sword, the knives, the axe, an auto-equip pickup) the stored
 * gear weapon is put away, and when the slingshot is in hand the stored gear bow is put away. Otherwise the old gear
 * would come back the next time the sword / bow is drawn (key 1, RT, C buttons).
 */
export function putAwayGear(kind: GearKind) {
  const q = useGame.getState().quests;
  if (!q || !((q[kind === "melee" ? "gearMelee" : "gearBow"] ?? 0) > 0)) return;
  setEquipped(q, kind, null);
  useGame.setState({ quests: { ...q } });
}
/** Called for a normal (non-gear) melee weapon going into his hand. */
export const normalMeleeEquipped = () => putAwayGear("melee");

/** Keep the stored gear in step with what is in his hands (covers C buttons, chest / shop grants, anything missed). */
export function syncGearSlots() {
  const a = live.holding as string;
  const b = useGame.getState().holding as string;
  if (a === "axe" || b === "axe") putAwayGear("melee");
  if (a === "sling" || b === "sling") putAwayGear("bow");
}

/** Run 503: quick-select / keyboard swap to a weapon (id null = the Hero's Sword / Hero's Bow). */
export function selectWeapon(kind: GearKind, id: string | null) {
  if (kneeLive.playing) return;
  const g = useGame.getState();
  if (!equipGear(kind, id)) return;
  const hold = kind === "bow" ? "bow" : "sword";
  if (!id && (kind === "bow" ? !g.hasBow : !g.hasSword)) return;
  if (kind === "melee" && !id && live.blade === "knife") live.blade = "steel";
  useGame.setState({ holding: hold });
  live.holding = hold;
  live.shieldUp = false;
  live.hint = id ? GEAR[id]!.name : kind === "bow" ? "Hero’s Bow" : "Hero’s Sword";
}
