// NUM-165 stage 2: villagers react to enemies near the village. Pure decision rules, unit tested.
// Kal: sometimes villagers fight the enemies; near a village, people without a bow or weapon run away.

export type VillagerAct = "normal" | "flee" | "fight" | "return";

export type VillagerInfo = {
  id: string;
  /** Children never fight (they flee like unarmed people). */
  kid: boolean;
  /** Carries a weapon (or a guard's spear). */
  armed: boolean;
  /** Story / quest people who must stay where the quest needs them. */
  exempt: boolean;
};

/** An enemy this close to a villager scares or provokes them. */
export const THREAT_R = 22;
/** Unarmed villagers flee to this far from the enemy. */
export const SAFE_R = 30;
/** Armed villagers stop and swing within this distance of the enemy. */
export const SWING_R = 2.0;
/** Share of armed, grown-up villagers who choose to fight in a given scare (the rest run). */
export const FIGHT_SHARE = 0.5;
/** At most this many villagers fight one scare, so the village never swarms an enemy. */
export const MAX_FIGHTERS = 2;

/** Stable 0..1 hash so the same villager makes the same choice for the same scare, but varies between scares. */
export function scareRoll(id: string, scare: number): number {
  let h = 2166136261 ^ Math.imul(scare + 1, 16777619);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * What one villager does now.
 * - exempt people always carry on (stay): they never leave their spot.
 * - with no enemy near: anyone who ran or fought walks back (return) until they are home, then normal.
 * - unarmed people and all children run away (flee).
 * - armed grown-ups sometimes fight (fight), otherwise run (flee); only MAX_FIGHTERS fight at once.
 */
export function chooseVillagerAct(v: VillagerInfo, threatDist: number, scare: number, fightersSoFar: number, wasReacting: boolean, homeDist: number): VillagerAct {
  if (v.exempt) return "normal";
  if (!(threatDist < THREAT_R)) {
    if (wasReacting && homeDist > 1.2) return "return";
    return "normal";
  }
  if (v.kid || !v.armed) return "flee";
  if (fightersSoFar >= MAX_FIGHTERS) return "flee";
  return scareRoll(v.id, scare) < FIGHT_SHARE ? "fight" : "flee";
}

/** Villagers are never hurt or removed by this system. */
export const VILLAGERS_CAN_DIE = false;

/** Villagers who carry a weapon: the smith, the farm hands, the guard captain and the gate guard. */
export const ARMED_VILLAGERS: ReadonlySet<string> = new Set(["flint", "holt", "bramble", "rook", "hal"]);

/**
 * Story and quest people who stay put: quest givers and companions whose spot matters for a quest or the story.
 */
export const EXEMPT_VILLAGERS: ReadonlySet<string> = new Set([
  "nora", "ash", "nim", "bram", "sela", "pax", "finn", "mira", "gale", "fern", "pell", "tuck", "wisp", "orin", "nell", "gran",
]);

export const isArmedVillager = (id: string) => ARMED_VILLAGERS.has(id);
export const isExemptVillager = (id: string) => EXEMPT_VILLAGERS.has(id);

/** Live orders written by the villager director (VillagerReact.tsx) and read by npcErrand. Not saved. */
export type VillagerOrder = { act: "flee" | "fight" | "return"; x: number; z: number; foe?: string };
export const villagerOrders: Record<string, VillagerOrder> = {};
/** Where each reacting villager was when the scare began, so they can walk back there. */
export const villagerHome: Record<string, { x: number; z: number }> = {};
/** Soldiers a villager finished off: they drop nothing and give no quest credit. */
export const villagerKills = new Set<string>();
/** Debug readings for QA probes. */
export const villagerDebug = { scare: 0, danger: false, foes: [] as { id: string; x: number; z: number; hp: number }[], acts: {} as Record<string, VillagerAct> };
