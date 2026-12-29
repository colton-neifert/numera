/**
 * Lightweight per-villager pose override store read by FolkRig (people/folkRig.tsx).
 * Lets villagers perform rich smooth poses (mounting/riding/unmounting horses, swimming,
 * lying by a fire with legs crossed, cooking at a pizza oven, playing tag, reaching for doors)
 * without touching actors.tsx (zero conflict with NUM-125).
 */

export type LifePoseKind =
  | "mount"
  | "ride"
  | "dismount"
  | "swim"
  | "lieCrossed"
  | "cook"
  | "tag"
  | "doorReach"
  | "stretch"
  | "carryWood"
  | "crouchPlace"
  | "rubSticks"
  | "placeFlame"
  | "swing";

export type LifePose = {
  kind: LifePoseKind;
  /** 0..1 transition progress (e.g. mount u, lie u, swim blend, door reach). */
  u: number;
  /** Sub-stage for multi-part activities like cooking ("knead" | "loadPeel" | "slideIn" | "tendFire" | "pullOut" | "serve"). */
  stage?: string;
  /** Optional speed / intensity (e.g. horse speed, swim speed). */
  speed?: number;
};

const poses = new Map<string, LifePose>();

export function setLifePose(id: string, pose: LifePose | null) {
  if (!pose) poses.delete(id);
  else poses.set(id, pose);
}

export function getLifePose(id?: string): LifePose | undefined {
  return id ? poses.get(id) : undefined;
}

export function clearLifePose(id: string) {
  poses.delete(id);
}
