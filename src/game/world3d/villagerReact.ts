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

/** An enemy this close to a villager scares or provokes them (start fleeing / fighting). */
export const THREAT_R = 16;
/** The old outer edge, kept for callers that only ask whether an enemy is anywhere near. */
export const THREAT_EDGE_R = 22;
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
export function chooseVillagerAct(v: VillagerInfo, threatDist: number, scare: number, fightersSoFar: number, wasReacting: boolean, homeDist: number, prevAct: VillagerAct = "normal"): VillagerAct {
  if (v.exempt) return "normal";
  // Hysteresis: a villager who is already fleeing or fighting keeps at it (or waits at the safe spot) until the
  // enemy is more than SAFE_R away, so nobody flips between fleeing and walking home at the edge.
  const stillScared = wasReacting && prevAct !== "return" && threatDist < SAFE_R;
  if (!stillScared && !(threatDist < THREAT_R)) {
    if (wasReacting && homeDist > 1.2) return "return";
    return "normal";
  }
  if (stillScared && prevAct === "fight" && v.armed && !v.kid) return "fight";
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
/** Changes whenever a save is loaded or a new game starts, so villagers still mounted go back to where they were. */
export const villagerReload = {
  epoch: 0,
  places: {} as Record<string, { x: number; z: number; epoch: number }>,
  hooks: new Set<(killed: Set<string>) => void>(),
};

// ---- vp1 patrol timing (pure) ----
/** Quiet time at camp before the next visit (seconds), plus a seeded extra. */
export const PATROL_GAP_S = 150;
export const PATROL_GAP_EXTRA_S = 90;
/** How long the visitor stays at the village edge. */
export const PATROL_STAY_S = 20;
/** Give up walking if a leg takes longer than this (stuck on something). */
export const PATROL_LEG_MAX_S = 60;
/** Where the visitor goes: the north edge path of the Oakstead hill. */
export const PATROL_SPOT = { x: 112, z: -292 };

export type PatrolPhase = "wait" | "out" | "stay" | "back";
export type PatrolState = { phase: PatrolPhase; t: number; gap: number; visits: number };

export function makePatrol(seed = 1): PatrolState {
  return { phase: "wait", t: 0, gap: PATROL_GAP_S + ((seed * 37) % 1) * PATROL_GAP_EXTRA_S, visits: 0 };
}

/**
 * Advance the patrol clock. blocked = cutscene, indoor, paused or talking: no new visit starts and the clock waits.
 * arrived = the visitor reached its target this tick. Returns the phase after the tick.
 */
export function stepPatrol(p: PatrolState, dt: number, blocked: boolean, arrived: boolean, visitorGone: boolean): PatrolPhase {
  if (blocked && p.phase === "wait") return p.phase;
  p.t += dt;
  if (p.phase === "wait") {
    if (!blocked && p.t >= p.gap) { p.phase = "out"; p.t = 0; p.visits++; }
  } else if (visitorGone) {
    // beaten or reset: back to a quiet gap
    p.phase = "wait"; p.t = 0;
    p.gap = PATROL_GAP_S + ((p.visits * 53) % 100) / 100 * PATROL_GAP_EXTRA_S;
  } else if (p.phase === "out") {
    if (arrived) { p.phase = "stay"; p.t = 0; }
    else if (p.t > PATROL_LEG_MAX_S) { p.phase = "back"; p.t = 0; }
  } else if (p.phase === "stay") {
    if (p.t >= PATROL_STAY_S) { p.phase = "back"; p.t = 0; }
  } else if (p.phase === "back") {
    if (arrived || p.t > PATROL_LEG_MAX_S * 2) {
      p.phase = "wait"; p.t = 0;
      p.gap = PATROL_GAP_S + ((p.visits * 53) % 100) / 100 * PATROL_GAP_EXTRA_S;
    }
  }
  return p.phase;
}

/** Start a visit at once (used by tests). */
export function patrolStartNow(p: PatrolState) {
  if (p.phase === "wait") { p.t = p.gap; }
}

/**
 * NUM-165 stage 2: flee, fight and return spots must be on dry ground. If (x, z) is wet, take the nearest dry
 * spot on rings around it (preferring, on the same ring, the one closest to the villager when given).
 */
export function drySpot(x: number, z: number, wet: (x: number, z: number) => boolean, fromX = x, fromZ = z): { x: number; z: number } {
  if (!wet(x, z)) return { x, z };
  for (let r = 0.8; r <= 16; r += 0.8) {
    let best: { x: number; z: number } | null = null;
    let bd = Infinity;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
      if (wet(nx, nz)) continue;
      const d = Math.hypot(nx - fromX, nz - fromZ);
      if (d < bd) { bd = d; best = { x: nx, z: nz }; }
    }
    if (best) return best;
  }
  return { x, z };
}

/**
 * NUM-165 stage 2: shared step for the "life" people (tag kids, fire loungers) that run their own little routines.
 * Moves (x, z) toward the director's order at a run for flee, a brisk walk otherwise, and refuses steps into water
 * or solids. Returns null when there is no order.
 */
export function stepLifeOrder(
  id: string,
  x: number,
  z: number,
  dt: number,
  wet: (x: number, z: number) => boolean,
  solid: (x: number, z: number) => unknown,
): { x: number; z: number; yaw: number; moving: boolean } | null {
  const o = villagerOrders[id];
  if (!o) return null;
  const dx = o.x - x, dz = o.z - z;
  const d = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dx, -dz);
  if (d < 0.6) return { x, z, yaw, moving: false };
  const sp = (o.act === "flee" ? 4.2 : 2.2) * dt;
  const m = Math.min(d, sp);
  const nx = x + (dx / d) * m, nz = z + (dz / d) * m;
  if (wet(nx, nz) || solid(nx, nz)) {
    // slide along: try each axis alone
    if (!wet(nx, z) && !solid(nx, z)) return { x: nx, z, yaw, moving: true };
    if (!wet(x, nz) && !solid(x, nz)) return { x, z: nz, yaw, moving: true };
    return { x, z, yaw, moving: false };
  }
  return { x: nx, z: nz, yaw, moving: true };
}
