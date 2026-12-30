/**
 * NUM-104 MALVERAK_AMBUSH (Kal, Dec 19 t1760u-t1763u): rare disguised backpack travelers who wander the roadsides.
 * Talk to one and he is friendly for a line or two, then shouts "For King Malverak!", flashes red with glowing red
 * eyes and turns into a floating bow ambusher: he floats up (~2.5 m), hangs in a crouched triangle-leg mid-air pose
 * while he aims and shoots, lands, waits a short moment on the ground (your chance to slash!), then floats up again.
 * 5 sword hits to beat. He drops coins + arrows, and his crimson multi-shot bow (Crimson Tri-Bow) lies on the ground.
 * Pure rules (no three / React) so the tests can run them directly.
 */

// NUM-233: per-attack hit tracking. Kept local so tests that load this enemy file alone still work.
const lastMeleeHits = new WeakMap<object, number>();
function sameMeleeHit(target: object, id: number | undefined): boolean {
  return id !== undefined && lastMeleeHits.get(target) === id;
}
function newMeleeHit(target: object, id: number | undefined): boolean {
  const prev = lastMeleeHits.get(target);
  return id !== undefined && prev !== undefined && prev !== id;
}
function markMeleeHit(target: object, id: number | undefined): void {
  if (id === undefined) lastMeleeHits.delete(target);
  else lastMeleeHits.set(target, id);
}
import { kneeMatchBusy } from "./kneeMatchBusy";

export const AMBUSH_PREFIX = "malv-trav-";
export const CRIMSON_TRI_BOW_ID = "crimson_tri_bow";
export const REVEAL_LINE = "For King Malverak!";
/** 5 standard sword hits (1 damage each). */
export const AMBUSH_MAX_HP = 5;
/** At most this many disguised / fighting travelers at once. */
export const AMBUSH_MAX_ACTIVE = 2;
/** Seconds after a defeat before a new traveler may appear (keeps encounters rare). */
export const AMBUSH_RESPAWN_S = 120;
/** A new traveler only appears this far (m) from the hero, so he walks into view like a normal traveler. */
export const AMBUSH_SPAWN_MIN_D = 28;
export const AMBUSH_HOVER_H = 2.5;

/** Verified flat roadside spots (flat, dry, no tree on top). */
export const AMBUSH_SPOTS: readonly { x: number; z: number }[] = [
  { x: 120, z: -90 },
  { x: 170, z: -60 },
  { x: -120, z: -70 },
  { x: -170, z: -90 },
  { x: -60, z: -500 },
  { x: 230, z: -80 },
  { x: -260, z: -80 },
  { x: 330, z: -100 },
  { x: 520, z: -120 },
  { x: 150, z: 60 },
  { x: -150, z: 60 },
];

export type AmbushPhase = "disguised" | "transforming" | "rising" | "hover_aim" | "landing" | "grounded_brief" | "defeated" | "gone";

export const PHASE_S: Record<string, number> = {
  transforming: 0.9,
  rising: 0.75,
  hover_aim: 2.3,
  landing: 0.6,
  grounded_brief: 1.25,
  defeated: 1.2,
};

export type AmbushArrow = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; dead: boolean };

export type Ambusher = {
  id: string;
  spot: number;
  x: number;
  z: number;
  yaw: number;
  phase: AmbushPhase;
  /** seconds in the current phase */
  t: number;
  /** height above the terrain (m) */
  h: number;
  hp: number;
  /** hit flash seconds left */
  flash: number;
  /** knockback velocity */
  kx: number;
  kz: number;
  /** seconds until this one can be hit again */
  hitCool: number;
  /** arrows fired this hover */
  fired: number;
  shots: number;
  /** how many talk reveals he has done (0 = still friendly) */
  talked: boolean;
  /** NUM-216: the reveal was triggered during knee ball; it happens once knee ball is over. */
  deferred?: boolean;
  arrows: AmbushArrow[];
  seed: number;
};

export type BowDrop = { id: string; x: number; z: number; taken: boolean };

export type AmbushWorld = {
  list: Ambusher[];
  bows: BowDrop[];
  /** seconds until the next spawn is allowed */
  cool: number;
  /** spawns so far (used for ids and the deterministic pick) */
  spawned: number;
  /** loot produced by defeats, drained by the renderer into live.drops */
  loot: { x: number; z: number; coins: number; arrows: number }[];
  /** events for sounds / effects */
  events: { k: "reveal" | "shoot" | "hit" | "defeat" | "heroHit"; id: string }[];
  started: boolean;
};

export function makeAmbushWorld(): AmbushWorld {
  return { list: [], bows: [], cool: 0, spawned: 0, loot: [], events: [], started: false };
}

export const isAmbushId = (id: string | null | undefined) => Boolean(id && id.startsWith(AMBUSH_PREFIX));

/** Small deterministic hash -> 0..1. */
export function hash01(n: number): number {
  let x = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function spawnOne(w: AmbushWorld, hero: { x: number; z: number }): Ambusher | null {
  const used = new Set(w.list.filter((a) => a.phase !== "gone").map((a) => a.spot));
  const free: number[] = [];
  for (let i = 0; i < AMBUSH_SPOTS.length; i++) {
    const s = AMBUSH_SPOTS[i]!;
    if (used.has(i)) continue;
    if (Math.hypot(s.x - hero.x, s.z - hero.z) < AMBUSH_SPAWN_MIN_D) continue;
    free.push(i);
  }
  if (!free.length) return null;
  const spot = free[Math.floor(hash01(w.spawned * 7 + 3) * free.length) % free.length]!;
  const s = AMBUSH_SPOTS[spot]!;
  w.spawned++;
  const a: Ambusher = {
    id: AMBUSH_PREFIX + w.spawned,
    spot,
    x: s.x,
    z: s.z,
    yaw: hash01(w.spawned * 13) * Math.PI * 2,
    phase: "disguised",
    t: 0,
    h: 0,
    hp: AMBUSH_MAX_HP,
    flash: 0,
    kx: 0,
    kz: 0,
    hitCool: 0,
    fired: 0,
    shots: 0,
    talked: false,
    arrows: [],
    seed: w.spawned,
  };
  w.list.push(a);
  return a;
}

export const activeCount = (w: AmbushWorld) => w.list.filter((a) => a.phase !== "gone" && a.phase !== "defeated").length;

/** Keep 1-2 rare travelers around; after a defeat wait AMBUSH_RESPAWN_S before a new one appears. */
export function spawnTick(w: AmbushWorld, dt: number, hero: { x: number; z: number }) {
  if (!w.started) {
    w.started = true;
    // start with one traveler somewhere far from the hero; a second one shows up after the cooldown
    spawnOne(w, hero);
    w.cool = AMBUSH_RESPAWN_S * (0.5 + hash01(w.spawned));
    return;
  }
  w.cool = Math.max(0, w.cool - dt);
  if (w.cool > 0) return;
  const n = activeCount(w);
  if (n >= AMBUSH_MAX_ACTIVE) return;
  if (spawnOne(w, hero)) w.cool = AMBUSH_RESPAWN_S * (0.75 + hash01(w.spawned * 31) * 0.75);
  else w.cool = 5;
}

export function ambusherById(w: AmbushWorld, id: string | null | undefined): Ambusher | undefined {
  return id ? w.list.find((a) => a.id === id) : undefined;
}

/** Friendly traveler talk that ends with the reveal. */
export function ambushLines(id: string, hero: string): { speaker: string; text: string }[] {
  const a = hash01(id.length * 17 + id.charCodeAt(id.length - 1));
  const friendly =
    a < 0.5
      ? [
          { speaker: "Traveler", text: "Well met, " + hero + "! Long road today. My pack is heavy, but the view is worth it." },
          { speaker: "Traveler", text: "You look like a brave one. Here, have a smile for the road... heh heh." },
        ]
      : [
          { speaker: "Traveler", text: "Hello there, young " + hero + "! Lovely day for a walk, isn't it?" },
          { speaker: "Traveler", text: "Say, you wouldn't happen to be the hero everyone talks about... would you?" },
        ];
  return [...friendly, { speaker: "???", text: REVEAL_LINE }];
}

export const isRevealLine = (text: string | null | undefined) => Boolean(text && text.includes(REVEAL_LINE));

/** Flip a disguised traveler into the crimson ambush. Returns true if it happened now. */
export function revealAmbusher(w: AmbushWorld, id: string): boolean {
  const a = ambusherById(w, id);
  if (!a || a.phase !== "disguised") return false;
  // NUM-216: an ambush waits during a knee ball match or its join window.
  if (kneeMatchBusy()) {
    a.deferred = true;
    return false;
  }
  delete a.deferred;
  a.phase = "transforming";
  a.t = 0;
  a.talked = true;
  w.events.push({ k: "reveal", id });
  return true;
}

/** Start ambushes that knee ball postponed. */
export function releaseDeferredAmbushes(w: AmbushWorld): void {
  if (kneeMatchBusy()) return;
  for (const a of w.list) {
    if (!a.deferred) continue;
    if (a.phase === "disguised") revealAmbusher(w, a.id);
    else delete a.deferred;
  }
}

export const isHostile = (a: Ambusher) => a.phase !== "disguised" && a.phase !== "gone" && a.phase !== "defeated";

function go(a: Ambusher, p: AmbushPhase) {
  a.phase = p;
  a.t = 0;
  if (p === "hover_aim") a.fired = 0;
}

function fireArrow(w: AmbushWorld, a: Ambusher, hero: { x: number; y: number; z: number }, groundY: number) {
  const sx = a.x, sy = groundY + a.h + 0.9, sz = a.z;
  const tx = hero.x, ty = hero.y + 0.7, tz = hero.z;
  const d = Math.hypot(tx - sx, tz - sz);
  const T = Math.max(0.35, Math.min(1.6, d / 16));
  const g = 6;
  // small deterministic spread so not every arrow is perfect
  const miss = (hash01(a.seed * 101 + a.shots * 7) - 0.5) * 0.9;
  a.shots++;
  const px = -(tz - sz) / (d || 1), pz = (tx - sx) / (d || 1);
  a.arrows.push({
    x: sx, y: sy, z: sz,
    vx: (tx + px * miss - sx) / T,
    vy: (ty - sy) / T + 0.5 * g * T,
    vz: (tz + pz * miss - sz) / T,
    age: 0,
    dead: false,
  });
  a.fired++;
  w.events.push({ k: "shoot", id: a.id });
}

export type StepCtx = {
  hero: { x: number; y: number; z: number };
  groundY: (x: number, z: number) => number;
  /** true if the hero's raised shield faces this point */
  shieldBlocks?: (fromX: number, fromZ: number) => boolean;
  paused?: boolean;
};

/** Advance one ambusher's combat cycle and its arrows. Returns hero hits from arrows this step. */
export function stepAmbusher(w: AmbushWorld, a: Ambusher, dt: number, ctx: StepCtx): number {
  a.t += dt;
  a.flash = Math.max(0, a.flash - dt);
  a.hitCool = Math.max(0, a.hitCool - dt);
  if (a.kx || a.kz) {
    a.x += a.kx * dt;
    a.z += a.kz * dt;
    const k = Math.exp(-dt * 6);
    a.kx *= k;
    a.kz *= k;
    if (Math.abs(a.kx) + Math.abs(a.kz) < 0.02) a.kx = a.kz = 0;
  }
  const hero = ctx.hero;
  if (isHostile(a)) a.yaw = Math.atan2(hero.x - a.x, hero.z - a.z);

  switch (a.phase) {
    case "disguised": {
      // gentle idle look-around
      a.h = 0;
      break;
    }
    case "transforming": {
      if (a.t >= PHASE_S.transforming!) go(a, "rising");
      break;
    }
    case "rising": {
      const u = Math.min(1, a.t / PHASE_S.rising!);
      a.h = AMBUSH_HOVER_H * (u * u * (3 - 2 * u));
      if (u >= 1) go(a, "hover_aim");
      break;
    }
    case "hover_aim": {
      a.h = AMBUSH_HOVER_H + Math.sin(a.t * 3.2) * 0.12;
      // two arrows per hover: one early, one later
      if (a.fired === 0 && a.t >= 0.55) fireArrow(w, a, hero, ctx.groundY(a.x, a.z));
      else if (a.fired === 1 && a.t >= 1.55) fireArrow(w, a, hero, ctx.groundY(a.x, a.z));
      if (a.t >= PHASE_S.hover_aim!) go(a, "landing");
      break;
    }
    case "landing": {
      const u = Math.min(1, a.t / PHASE_S.landing!);
      a.h = AMBUSH_HOVER_H * (1 - u * u * (3 - 2 * u));
      if (u >= 1) {
        a.h = 0;
        go(a, "grounded_brief");
      }
      break;
    }
    case "grounded_brief": {
      a.h = 0;
      if (a.t >= PHASE_S.grounded_brief!) go(a, "rising");
      break;
    }
    case "defeated": {
      a.h = Math.max(0, a.h - dt * 6);
      if (a.t >= PHASE_S.defeated!) a.phase = "gone";
      break;
    }
    default:
      break;
  }

  // arrows
  let hits = 0;
  const gy0 = ctx.groundY;
  for (const r of a.arrows) {
    if (r.dead) continue;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.z += r.vz * dt;
    r.vy -= 6 * dt;
    r.age += dt;
    const dh = Math.hypot(r.x - hero.x, r.z - hero.z);
    if (dh < 0.55 && r.y > hero.y - 0.1 && r.y < hero.y + 1.5) {
      r.dead = true;
      if (!ctx.shieldBlocks?.(a.x, a.z)) hits++;
      w.events.push({ k: "heroHit", id: a.id });
      continue;
    }
    if (r.y < gy0(r.x, r.z) + 0.05 || r.age > 4) r.dead = true;
  }
  if (a.arrows.length) a.arrows = a.arrows.filter((r) => !r.dead);
  return hits;
}

export type HitResult = { hit: boolean; defeated: boolean };

/** A sword / arrow hit on an ambusher. Disguised travelers struck by the hero reveal themselves too. */
export function hitAmbusher(w: AmbushWorld, a: Ambusher, dmg: number, fromX: number, fromZ: number, meleeId?: number): HitResult {
  if (a.phase === "defeated" || a.phase === "gone") return { hit: false, defeated: false };
  if (a.phase === "disguised") {
    revealAmbusher(w, a.id);
    return { hit: true, defeated: false };
  }
  if (sameMeleeHit(a, meleeId)) return { hit: false, defeated: false };
  if (a.hitCool > 0 && !newMeleeHit(a, meleeId)) return { hit: false, defeated: false };
  a.hitCool = 0.3;
  markMeleeHit(a, meleeId);
  a.hp -= Math.max(0.25, dmg);
  a.flash = 0.16;
  const dx = a.x - fromX, dz = a.z - fromZ, d = Math.hypot(dx, dz) || 1;
  a.kx = (dx / d) * 3.2;
  a.kz = (dz / d) * 3.2;
  w.events.push({ k: "hit", id: a.id });
  if (a.hp <= 1e-6) {
    a.hp = 0;
    a.phase = "defeated";
    a.t = 0;
    a.arrows = [];
    w.loot.push({ x: a.x, z: a.z, coins: 8 + Math.floor(hash01(a.seed * 5) * 5), arrows: 5 });
    w.bows.push({ id: "malv-bow-" + a.id, x: a.x + 0.6, z: a.z + 0.4, taken: false });
    w.events.push({ k: "defeat", id: a.id });
    w.cool = Math.max(w.cool, AMBUSH_RESPAWN_S);
    return { hit: true, defeated: true };
  }
  return { hit: true, defeated: false };
}

/** The crouched triangle-leg mid-air bow pose (Spider-Man-style crouch) as hidden-joint rotations. */
export type PoseJoints = {
  torsoX: number; headX: number;
  lArmX: number; lArmZ: number; rArmX: number; rArmZ: number;
  lForeX: number; rForeX: number;
  lLegX: number; lLegZ: number; rLegX: number; rLegZ: number;
  lShinX: number; rShinX: number;
};

/** u = 0 standing .. 1 full crouch hover pose. */
export function hoverPose(u: number): PoseJoints {
  const k = Math.max(0, Math.min(1, u));
  return {
    torsoX: 0.25 * k,
    headX: -0.2 * k,
    // left arm holds the bow straight out toward the hero, right arm draws the string back to the cheek
    lArmX: -1.5 * k,
    lArmZ: -0.1 * k,
    rArmX: -1.25 * k,
    rArmZ: -0.95 * k,
    lForeX: -0.05 * k,
    rForeX: -1.9 * k,
    // knees pulled up and out to the sides, shins folded back in: a triangle between the legs
    lLegX: -1.35 * k,
    lLegZ: -0.75 * k,
    rLegX: -1.35 * k,
    rLegZ: 0.75 * k,
    lShinX: 2.2 * k,
    rShinX: 2.2 * k,
  };
}

/** 0..1 how crouched the pose is for a phase. */
export function poseAmount(a: Ambusher): number {
  switch (a.phase) {
    case "rising":
      return Math.min(1, a.t / PHASE_S.rising!);
    case "hover_aim":
      return 1;
    case "landing":
      return 1 - Math.min(1, a.t / PHASE_S.landing!);
    case "defeated":
      return 0;
    default:
      return 0;
  }
}
