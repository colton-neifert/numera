/**
 * NUM-130 HUNT (Kal, Dec 22): "There should be animals like rabbits in there, and all kinds of stuff and you should be
 * able to kill it and get meat and eat it." / "There shouldn't be any animals you can't kill unless you're at, like,
 * a village and there's a dog."
 * Rules for huntable wild animals: which animals are wild (huntable) and which are village pets / farm animals
 * (never hurt), how many hits each wild kind takes, meat dropped, respawn, and where the extra wild animals live.
 * Pure (no three / React) so it is unit-tested in scripts/num130-wild-animals.test.mjs.
 */
export type WildKind = "rabbit" | "deer" | "fox" | "squirrel" | "boar";

/** Village pets and farmyard animals: never huntable (Kal: "unless you're at, like, a village and there's a dog"). */
export const PET_KINDS = ["dog", "cat", "chicken", "hen", "cucco", "sheep", "cow", "pig", "goat", "horse", "pony"] as const;

export const WILD: Record<WildKind, { name: string; hp: number; meat: number; hitR: number; respawnS: number }> = {
  rabbit: { name: "Rabbit", hp: 1, meat: 1, hitR: 0.45, respawnS: 90 },
  squirrel: { name: "Squirrel", hp: 1, meat: 1, hitR: 0.4, respawnS: 90 },
  fox: { name: "Fox", hp: 2, meat: 1, hitR: 0.55, respawnS: 120 },
  boar: { name: "Wild Boar", hp: 3, meat: 2, hitR: 0.8, respawnS: 150 },
  deer: { name: "Deer", hp: 2, meat: 2, hitR: 0.8, respawnS: 150 },
};

export function isWildKind(kind: string): kind is WildKind {
  return Object.prototype.hasOwnProperty.call(WILD, kind);
}

/** A wild animal can be hunted; village pets and farm animals cannot. Unknown kinds are not huntable. */
export function isHuntable(kind: string): boolean {
  if ((PET_KINDS as readonly string[]).includes(kind)) return false;
  return isWildKind(kind);
}

/** Scene object names that belong to the existing wild animals (fieldLife / oakField / giant tree valley / hidden lands). */
export const EXISTING_WILD_NAMES: Record<string, WildKind> = {
  fieldRabbit: "rabbit",
  fieldDeer: "deer",
  wildValleyDeer: "deer",
  wildHiddenDeer: "deer",
  wildHiddenRabbit: "rabbit",
  wildWoodsFox: "fox",
  wildWoodsSquirrel: "squirrel",
};

/**
 * Existing animals keep their own animation, which may switch them back on. While a hunted one is gone the hunt marks
 * it here, and anything its own code shows again is hidden on the next frame.
 */
export const HUNT_GONE = "huntGone";

export type HuntAnimal = {
  id: string;
  kind: WildKind;
  hp: number;
  /** seconds until it comes back (only while gone) */
  goneT: number;
  alive: boolean;
  /** last swing number that already hit it (one hit per sword swing) */
  lastSwing: number;
  /** hit flash / knock timer */
  hurtT: number;
  /** flee timer after a non-lethal hit */
  fleeT: number;
};

export function makeHuntAnimal(id: string, kind: WildKind): HuntAnimal {
  return { id, kind, hp: WILD[kind].hp, goneT: 0, alive: true, lastSwing: -1, hurtT: 0, fleeT: 0 };
}

/** Apply one hit. Returns "hurt" if it survives, "defeated" if it is beaten, "none" if it was already gone. */
export function hitAnimal(a: HuntAnimal, dmg = 1): "hurt" | "defeated" | "none" {
  if (!a.alive || !isHuntable(a.kind)) return "none";
  a.hp -= dmg;
  a.hurtT = 0.25;
  if (a.hp <= 0) {
    a.alive = false;
    a.goneT = WILD[a.kind].respawnS;
    return "defeated";
  }
  a.fleeT = 3;
  return "hurt";
}

/** Tick the respawn timer; comes back only once the hero is far away so it never pops in beside you. */
export function respawnStep(a: HuntAnimal, dt: number, heroDist: number): boolean {
  if (a.alive) return false;
  a.goneT -= dt;
  if (a.goneT <= 0 && heroDist > 60) {
    a.alive = true;
    a.hp = WILD[a.kind].hp;
    a.fleeT = 0;
    return true;
  }
  return false;
}

/** Sword reach: the slash point is in front of the hero; also allow a cut right beside the hero. */
export function swordReaches(slash: { x: number; z: number; r?: number } | null, heroX: number, heroZ: number, ax: number, az: number, hitR: number) {
  if (!slash) return false;
  if (Math.hypot(slash.x - ax, slash.z - az) < (slash.r ?? 1.2) + hitR) return true;
  return Math.hypot(heroX - ax, heroZ - az) < 1.7 + hitR;
}

export type ExtraWild = { id: string; kind: WildKind; x: number; z: number };

/**
 * New wild animals in the open grassy places: rabbits, foxes, squirrels and boars spread over the Field, the
 * meadows by the big lakes and the woods edges. Placement is checked against water / village / paths at load.
 */
export const EXTRA_WILD_SEEDS: ExtraWild[] = [
  { id: "w-rabbit-1", kind: "rabbit", x: 60, z: 30 },
  { id: "w-rabbit-2", kind: "rabbit", x: -60, z: 20 },
  { id: "w-rabbit-3", kind: "rabbit", x: 30, z: -40 },
  { id: "w-rabbit-4", kind: "rabbit", x: 140, z: 30 },
  { id: "w-rabbit-5", kind: "rabbit", x: -30, z: -10 },
  { id: "w-rabbit-6", kind: "rabbit", x: 80, z: -60 },
  { id: "w-rabbit-7", kind: "rabbit", x: -70, z: -60 },
  { id: "w-rabbit-8", kind: "rabbit", x: 20, z: 60 },
  { id: "w-squirrel-1", kind: "squirrel", x: 100, z: -40 },
  { id: "w-squirrel-2", kind: "squirrel", x: -100, z: -10 },
  { id: "w-squirrel-3", kind: "squirrel", x: -150, z: -60 },
  { id: "w-squirrel-4", kind: "squirrel", x: 40, z: 50 },
  { id: "w-squirrel-5", kind: "squirrel", x: -40, z: 50 },
  { id: "w-squirrel-6", kind: "squirrel", x: 130, z: -70 },
  { id: "w-fox-1", kind: "fox", x: 70, z: 0 },
  { id: "w-fox-2", kind: "fox", x: -80, z: 40 },
  { id: "w-fox-3", kind: "fox", x: -140, z: -100 },
  { id: "w-fox-4", kind: "fox", x: 120, z: 60 },
  { id: "w-boar-1", kind: "boar", x: 150, z: -10 },
  { id: "w-boar-2", kind: "boar", x: -110, z: 60 },
  { id: "w-boar-3", kind: "boar", x: 50, z: -90 },
];
