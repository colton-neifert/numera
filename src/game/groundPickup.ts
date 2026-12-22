import { isPartId, PARTS } from "./loot";
/**
 * NUM-80 GROUND_PICKUP (Kal, Dec 16): ground items are no longer scooped up just by walking near them. Each pickup
 * source offers its nearby items every frame; the nearest one in reach gets a small button-cluster prompt
 * ("Take Rusty Sword"), and it is only collected when the player presses the action button (Xbox A tap,
 * keyboard E / F, or a tap on the prompt). A weapon picked up with empty hands goes straight into the hands.
 * Pure rules + a tiny offer list (no React / three).
 */
import { live } from "./world3d/live";
import { GEAR, type GearKind } from "./heroGear";
import { FOE_WEAPONS, type FoeWeaponId } from "./world3d/soldiers/foeWeapons";
import { selectWeapon } from "./weaponWear";

export type GroundOffer = {
  key: string;
  x: number;
  z: number;
  /** how close (m, flat) the hero must be for the prompt */
  r: number;
  /** action word, e.g. "Take" / "Pick up" */
  verb: string;
  name: string;
  take: () => void;
  /** extra reach check (height etc.) */
  ok?: () => boolean;
};

export type PickupPrompt = { key: string; verb: string; name: string; x: number; z: number };

let offers: GroundOffer[] = [];
let prompt: PickupPrompt | null = null;
let promptOffer: GroundOffer | null = null;
let touchQueued = false;
const listeners = new Set<() => void>();

/** A pickup source calls this every frame for each item that can be taken (cheap; the list is cleared each step). */
export function offerPickup(o: GroundOffer) {
  offers.push(o);
}

/** True when a source offered something this frame (or last frame's prompt is still up). */
export function pickupOffered(): boolean {
  if (pickupBlocked()) return false;
  return Boolean(nearestOffer(offers, live.x, live.z));
}

export function pickupPrompt(): PickupPrompt | null {
  return prompt;
}
export function subscribePickupPrompt(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function setPrompt(o: GroundOffer | null) {
  const same = (prompt?.key ?? null) === (o?.key ?? null) && (!o || (prompt!.name === o.name && prompt!.verb === o.verb));
  promptOffer = o;
  if (same) return;
  prompt = o ? { key: o.key, verb: o.verb, name: o.name, x: o.x, z: o.z } : null;
  for (const fn of listeners) fn();
}

/** Touch: tapping the prompt counts as pressing the action button. */
export function tapPickupPrompt() {
  touchQueued = true;
}

/** Nearest offered item within its reach, or null. */
export function nearestOffer(list: GroundOffer[], x: number, z: number): GroundOffer | null {
  let best: GroundOffer | null = null;
  let bd = Infinity;
  for (const o of list) {
    const d = Math.hypot(o.x - x, o.z - z);
    if (d >= o.r || d >= bd) continue;
    if (o.ok && !o.ok()) continue;
    best = o;
    bd = d;
  }
  return best;
}

export function pickupBlocked(): boolean {
  return Boolean(
    live.paused || live.talking || live.mounted || live.passedOut || live.carry || live.potHeld ||
    // the action button belongs to something else here (talk, doors, chests, beds, chairs...)
    live.nearNpc || live.nearHouse || live.nearChest || live.nearBed || live.sit || (live.nearChair && live.sitAt && Math.hypot(live.x - live.sitAt.x, live.z - live.sitAt.z) < 1.2) || live.nearMail || live.nearPet || live.nearDungeonExit,
  );
}

/**
 * Once per frame, after the hero controller (which stamps live.spareTalkT when nothing of its own used the
 * action press): choose the nearest item, show the prompt, and collect it only on a fresh action press.
 */
export function stepGroundPickups(pressed?: boolean) {
  const list = offers;
  offers = [];
  const near = pickupBlocked() ? null : nearestOffer(list, live.x, live.z);
  setPrompt(near);
  const spare = live.playT - live.spareTalkT < 0.12;
  const want = pressed ?? (spare || touchQueued);
  touchQueued = false;
  if (!near || !want) return;
  if (spare) live.spareTalkT = -9;
  near.take();
  setPrompt(null);
}

/** Test hook: forget everything. */
export function resetGroundPickups() {
  offers = [];
  touchQueued = false;
  setPrompt(null);
}

// ---- empty hands: a weapon off the ground goes straight into the hands ----

export type HandsState = { holding: string };

/** True when nothing is equipped in the hands (the Backpack's "hands empty"). */
export function handsEmpty(holding: string): boolean {
  return holding === "none";
}

/** Gear kind of a ground weapon (a hero gear id, or a foe weapon id). */
export function groundWeaponKind(id: string): GearKind {
  const g = GEAR[id];
  if (g) return g.kind;
  const f = FOE_WEAPONS[id as FoeWeaponId];
  return f && f.type === "bow" ? "bow" : "melee";
}

/**
 * After a ground weapon was added to the Backpack: if the hands are empty, equip it right away.
 * Returns true when it went into the hands.
 */
export function autoEquipIfHandsEmpty(id: string, kind: GearKind = groundWeaponKind(id)): boolean {
  if (!handsEmpty(live.holding)) return false;
  if (!GEAR[id]) return false;
  selectWeapon(kind, id);
  return live.holding === (kind === "bow" ? "bow" : "sword");
}

/** Prompt words for a field drop. */
export function dropPrompt(kind: string, n: number): { verb: string; name: string } {
  if (kind === "heart") return { verb: "Pick up", name: (n || 1) >= 4 ? "Blue Heart" : "Heart" };
  if (kind === "coin") {
    const t = n >= 50 ? "Sun" : n >= 20 ? "Pink" : n >= 5 ? "Aqua" : "Amber";
    return { verb: "Pick up", name: (n || 1) === 1 ? t + " Glimmer" : (n || 1) + " " + t + " Glimmers" };
  }
  if (kind === "arrow") return { verb: "Pick up", name: "Arrows" };
  if (kind === "seed") return { verb: "Pick up", name: (n || 1) === 1 ? "Seed" : (n || 1) + " Seeds" };
  if (kind === "bomb") return { verb: "Pick up", name: "Arrows" }; // NUM-109: a stray bomb pickup turns into arrows
  if (kind === "meat") return { verb: "Pick up", name: "Raw Meat" };
  // NUM-124: every creature part's name comes from PARTS (includes the new guts, claw, feather...).
  return { verb: "Pick up", name: isPartId(kind) ? PARTS[kind].name : "Item" };
}
