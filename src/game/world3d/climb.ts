import type { WorldId } from "../types";
import { isDungeon, LOOK_AT, ORCHARD_LADDER, ORCHARD_LADDER_YAW, LOOK_LADDER, LOOK_LADDER_YAW, SPIRE_LADDER, SPIRE_LADDER_YAW, TREE_LADDER, TREE_LADDER_YAW, TREE_HOUSE_H, TREE_HOME, TREE_HD, TREE_DECK_D, heightAt } from "./field";
import { growWallSite, onGrowWallDeck } from "./growRules";
import { HUSH_LADDER, HUSH_TOWER } from "./hidden";
import { live } from "./live";

export type Ladder = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  h: number;
  /** Half-width of the grab box. */
  half: number;
  /** Run 175 CLIMB_ROOMS: the top steps off onto a ledge (climb rect) instead of back down. */
  deck?: boolean;
};

/** Run 175 CLIMB_ROOMS: ladders that rooms add at run time (temple climb rooms). On globalThis so a Vite HMR second
 * module instance shares one list (same as the ledge registry). */
const G = globalThis as unknown as { __extraLadders?: Ladder[] };
const extraLadders: Ladder[] = (G.__extraLadders ??= []);
export function setExtraLadders(prefix: string, list: Ladder[]) {
  for (let i = extraLadders.length - 1; i >= 0; i--) if (extraLadders[i]!.id.startsWith(prefix)) extraLadders.splice(i, 1);
  extraLadders.push(...list);
}

/** Real ladders only — not walls, not the sky.
 * LADDER_WORLD_412: the built-in ladders (orchard, lookout, the giant fork, tree house, hush tower) stand in the Field
 * (and the other open-air maps, never inside a temple / the Far Tower). Temples share the same x/z numbers, so without this the fork's invisible 46 m ladder grabbed the hero on the
 * Sun Hollow Root Weave moss path (x 5, z -168) and carried him up into the dark. Room ladders (extraLadders) stay. */
export function fieldLadders(world: string): Ladder[] {
  return !isDungeon(world as WorldId) ? baseLadders().concat(extraLadders) : extraLadders.slice();
}
function baseLadders(): Ladder[] {
  return [
    {
      id: "orchard",
      x: ORCHARD_LADDER.x,
      z: ORCHARD_LADDER.z,
      yaw: ORCHARD_LADDER_YAW,
      h: 3.35,
      half: 0.55,
    },
    {
      id: "lookout",
      x: LOOK_LADDER.x,
      z: LOOK_LADDER.z,
      yaw: LOOK_LADDER_YAW,
      h: 10.2,
      half: 0.72,
    },
    {
      id: "spire",
      x: SPIRE_LADDER.x,
      z: SPIRE_LADDER.z,
      yaw: SPIRE_LADDER_YAW,
      h: 46,
      half: 0.8,
    },
    {
      id: "treehome",
      x: TREE_LADDER.x,
      z: TREE_LADDER.z,
      yaw: TREE_LADDER_YAW,
      h: TREE_HOUSE_H + 0.55,
      half: 0.95,
    },
    {
      id: "hushtower",
      x: HUSH_LADDER.x,
      z: HUSH_LADDER.z,
      yaw: HUSH_LADDER.yaw,
      h: HUSH_LADDER.h,
      half: 0.72,
    },
  ];
}

export function nearLadder(world: string, x: number, z: number, extra?: Ladder[]): Ladder | null {
  const list = extra ? fieldLadders(world).concat(extra) : fieldLadders(world);
  let best: Ladder | null = null;
  let bestD = 99;
  for (const L of list) {
    const d = Math.hypot(x - L.x, z - L.z);
    if (d < L.half && d < bestD) {
      best = L;
      bestD = d;
    }
  }
  return best;
}

export function orchardTopY() {
  return 3.35;
}

/** Face the rungs (character forward is −Z). Ladder yaw is the mesh facing. */
export function ladderFaceYaw(L: Ladder) {
  return L.yaw;
}

function rungCenter(L: Ladder) {
  const along = L.id === "bunk" ? 0 : 0.21;
  return {
    x: L.x + Math.cos(L.yaw) * along,
    z: L.z - Math.sin(L.yaw) * along,
  };
}

export function snapToLadder(L: Ladder) {
  const face = ladderFaceYaw(L);
  const fx = -Math.sin(face);
  const fz = -Math.cos(face);
  const c = rungCenter(L);
  // Stand 10 cm further back on ladders so the chest stays close to the rungs without passing through them.
  const vine = L.id === "vine" || L.id === "grow-wall" || L.id === "grow-wall-back";
  const back = vine ? 0.28 : 0.38;
  live.x = c.x - fx * back;
  live.z = c.z - fz * back;
  live.yaw = face;
}

export function climbingOrchard() {
  return live.climbing === "orchard";
}

export function miraInReach() {
  if (live.climbing !== "orchard") return false;
  return live.climbH > 1.6;
}

export function hopOffLadder(L: Ladder, back = 1.35) {
  const face = ladderFaceYaw(L);
  const fx = -Math.sin(face);
  const fz = -Math.cos(face);
  const c = rungCenter(L);
  const ontoDeck = (L.id === "lookout" || L.id === "treehome" || L.id === "vine" || L.id === "hushtower") && live.climbH > L.h * 0.55;
  const deck = Boolean(L.deck) && live.climbH > L.h * 0.55;
  const dist = ontoDeck || deck ? -1.72 : back;
  live.x = c.x - fx * dist;
  live.z = c.z - fz * dist;
  live.climbing = null;
  live.climbH = 0;
  live.climbV = 0;
  live.climbCool = 0.55;
  if (deck) {
    live.y = heightAt(L.x, L.z) + L.h + 0.04;
    live.grounded = true;
  }
  if (ontoDeck && L.id === "treehome") {
    live.y = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H + 0.04;
    live.z = TREE_HOME.z + TREE_HD + TREE_DECK_D * 0.55;
    live.x = TREE_HOME.x;
    live.grounded = true;
  }
  if (ontoDeck && L.id === "lookout") {
    // Run 33: the top exit used to set no height, so the hero dropped through the lookout deck to the ground.
    live.x = LOOK_AT.x;
    live.z = LOOK_AT.z - 0.35;
    live.y = lookoutDeckY();
    live.grounded = true;
  }
  if (ontoDeck && L.id === "vine") {
    live.y = heightAt(L.x, L.z) + 5.55;
    live.grounded = true;
  }
  if (ontoDeck && L.id === "hushtower") {
    live.x = HUSH_TOWER.x;
    live.z = HUSH_TOWER.z - 1.72;
    live.y = heightAt(live.x, live.z) + HUSH_LADDER.h;
    live.grounded = true;
  }
}

export function startClimb(L: Ladder, h = 0.12) {
  snapToLadder(L);
  live.climbing = L.id;
  live.climbH = h;
  live.climbV = 0;
  live.climbPhase = 0;
  live.speed = 0;
  live.vx = 0;
}

export function ladderById(world: string, id: string, extra?: Ladder[]): Ladder | null {
  const list = extra ? fieldLadders(world).concat(extra) : fieldLadders(world);
  return list.find((L) => L.id === id) ?? null;
}

export function bunkLadderAt(x: number, z: number): Ladder {
  return { id: "bunk", x, z, yaw: Math.PI / 2, h: 1.28, half: 0.48 };
}

/** Run 33: top of the lookout deck (secrets.tsx LookoutTower: 2.7 m board at +9.35, 0.16 thick). */
export function lookoutDeckY() {
  return heightAt(LOOK_AT.x, LOOK_AT.z) + 9.43;
}

/** Floor of a ladder-top deck the terrain doesn't know about (only once you're up there). */
export function ladderDeckFloor(x: number, z: number, y: number): number {
  if (Math.abs(x - LOOK_AT.x) < 1.35 && Math.abs(z - LOOK_AT.z) < 1.35) {
    const top = lookoutDeckY();
    if (y > top - 0.6) return top;
  }
  if (onGrowWallDeck(x, z)) {
    const site = growWallSite();
    const top = heightAt(site.x, site.z) + site.h;
    if (y > top - 0.7) return top;
  }
  return 0;
}

/** Ladders with nothing to step onto at the top (the giant fork): the climb stops there instead of letting go. */
export const NO_TOP_EXIT = new Set(["spire"]);
