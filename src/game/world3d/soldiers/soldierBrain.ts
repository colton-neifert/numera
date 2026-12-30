/**
 * Run 470 RUSTBACKS: the soldier brain, shared by all six of Payton's soldier kinds. Pure state machine (no three.js),
 * one step per frame per soldier; Soldiers.tsx turns the events into hearts, sounds, sparks, drops and dust.
 *
 *   sit / sleep (round the campfire) --meter full--> rise -> chase <-> windup -> swing -> recover -> chase ...
 *   any time: block (shield catches a front cut), stagger (hit), home (led too far: give up, walk back, heal, sit)
 *   defeat: fall (topples over) -> char (turns black, same shape) -> crumble (dust blows away) -> gone
 *
 * Awareness (Payton t1338u-t1341u): awake soldiers see about 20 ft straight ahead and notice you much faster from the
 * front than from behind; sleepers only hear, and much less (a bit more from the front, where their ears face).
 * Crouched behind one = not noticed; in front while loud = noticed. The meter fills 0 -> 1 (the "?"), full = "!".
 */
/** Run 557 (kept local so tests that transpile this file alone still load): sneak strike multiplier, and which kinds may roll. */
const SNEAK_MULT = 3;
const canRollKind = (kind: string) => kind === "rustback" || kind === "frostmaw";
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
import { kindOf, TIER_MUL, VARIANT_MUL, LEASH_R, CALL_R, SEAT_R, type Camp, type Tier, type Variant, type SoldierKindId } from "./soldierDefs";
import type { FoeWeaponId } from "./foeWeapons";

import { isArcherId, ARCHER_WINDUP_S, ARCHER_MIN_R, ARCHER_MAX_R } from "./archerRules";

export type SoldierSt =
  | "sit" | "sleep" | "rise" | "fetch" | "dig" | "hurl" | "chase" | "windup" | "swing" | "recover" | "block" | "stagger" | "home"
  /** Run 515 (Kal t1438u): confused "?" search, step back / jump back after a swing, a dodge roll, the taunt when the hero falls */
  | "search" | "backoff" | "hop" | "roll" | "taunt"
  | "fall" | "char" | "crumble" | "gone";

export type Soldier = {
  id: string;
  kind: SoldierKindId;
  tier: Tier;
  /** Run 477: rare variant, or null. */
  variant: Variant | null;
  camp: string;
  campX: number;
  campZ: number;
  seatX: number;
  seatZ: number;
  seatYaw: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  st: SoldierSt;
  /** time left in a timed state */
  t: number;
  /** time spent in the current state */
  age: number;
  /** awareness 0..1 (the "?" fill); 1 = alerted */
  meter: number;
  alerted: boolean;
  /** seconds since the "!" (shown for a moment) */
  alertAge: number;
  sleeper: boolean;
  /** hit at least once this fight (shows the health bar) */
  engaged: boolean;
  /** NUM-165 stage 2: a village visitor hurt by a villager; it does not heal while the villagers' scare lasts. */
  villagerHold?: boolean;
  atkCd: number;
  blockStreak: number;
  hitCool: number;
  /** seconds the hero has been far out of reach while chasing */
  lostT: number;
  /** a campmate's call arriving in this many seconds (-1 = none) */
  callT: number;
  /** after giving up: no noticing for a moment */
  calm: number;
  weapon: FoeWeaponId;
  seed: number;
  /** Run 483 LAID_WEAPONS (Kal t1408u): some sitters lay their weapon on the ground beside them.
   * laid = it is lying there now; armed = the soldier holds a weapon (false once the hero grabbed the laid one). */
  lays: boolean;
  laid: boolean;
  armed: boolean;
  laidX: number;
  laidZ: number;
  /** Run 483 ROCK_THROW: where the rock being dug up is aimed (the hero's spot when the throw starts) */
  aimX: number;
  /** NUM-165: this soldier is an archer (bow, stands still and shoots). */
  archer: boolean;
  aimY: number;
  aimZ: number;
  /** walk cycle distance (m) and current ground speed (m/s), read by the pose */
  stride: number;
  spd: number;
  /** knockback velocity (horizontal + NUM-96 vertical air-pop arc) */
  kx: number;
  kz: number;
  ky: number;
  knockY: number;
  /** NUM-96 Slow-Mo V2: big-hit knockdown cycle 0 none, 1 airborne, 2 ground tumble/roll, 3 getting back up */
  kbPhase: number;
  /** seconds spent in the current knockdown phase */
  kbT: number;
  /** visible tumble spin angle (radians, pitch) and side roll */
  kbSpin: number;
  kbSide: number;
  /** per-hit varied tumble / get-up durations (s) and spin rate (rad/s) */
  kbTumbleS: number;
  kbGetupS: number;
  kbSpinRate: number;
  /** horizontal tumble direction */
  kbDx: number;
  kbDz: number;
  /** which way it topples (+1 / -1) */
  fallSide: number;
  /** did this swing already test its hit */
  swung: boolean;
  /** Run 515: where it last saw / heard the hero (the "?" walk and the chase after losing sight) */
  lastX: number;
  lastZ: number;
  /** stood up off its log to look around (the search starts with a short stand-up) */
  wasSeated: boolean;
  /** where it is looking while searching, and when it picks a new look */
  lookYaw: number;
  lookT: number;
  /** Run 515 personality (from the seed) so a camp never moves in lockstep: speed, approach arc, attack rhythm, boredom */
  pace: number;
  flank: number;
  aggro: number;
  bored: number;
  /** circling side (+1 / -1) while waiting its turn, and when it next may switch */
  circle: number;
  circleT: number;
  /** roll cooldown, seconds since the last roll, and the roll direction */
  rollCd: number;
  rollAge: number;
  rollX: number;
  rollZ: number;
  /** NUM-96: combat hop cooldown and direction (Cinderjaw lizards hop & pounce springily in combat) */
  hopCd: number;
  hopX: number;
  hopZ: number;
  /** -1 = none; 0 = the lean-in taunt, 1 = weapon pump, 2 = jeering hop, 3 = shrug and walk off */
  taunt: number;
  tauntDelay: number;
  /** the taunt / cheer event already fired */
  acted: boolean;
};

export type SoldierHero = {
  x: number;
  z: number;
  /** feet above the local ground */
  y: number;
  /** 0 still .. 1 sprinting / fighting */
  noise: number;
  crouch: boolean;
  /** a raised shield facing this soldier */
  shieldBlocks: boolean;
  slash: { x: number; z: number; r: number } | null;
  /** arrow damage landing this frame (0 = none) */
  shot: number;
  /** Run 483: false when something solid or a hill stands between this soldier and the hero (no instant "!"). Undefined = clear. */
  los?: boolean;
  /** NUM-129: hero is high overhead (gliding / falling / balloon / zip / flying), so ground soldiers should not notice him. */
  aloft?: boolean;
  /** extra sword damage (spin, jump slam) */
  power: number;
  /** Run 502: sword damage multiplier (last 10 hits, breaking hit). Undefined = 1. */
  dmgMult?: number;
  spin: boolean;
  alive: boolean;
  /** Run 515: the hero is swinging his sword right now (a nearby soldier may dodge-roll) */
  swinging?: boolean;
  /** Run 557 SNEAK_STRIKE: this slash is a sneak strike on an unaware / sleeping soldier (about 3x damage, heavy knockback). */
  sneak?: boolean;
  /** Run 557: this slash is a jump slam (strong knockback). */
  slam?: boolean;
  /** NUM-233: id of the current hero melee attack; each attack hits a soldier at most once. */
  meleeId?: number;
};

export type SoldierEvent =
  | { k: "alert" }
  | { k: "pickedUp" }
  | { k: "dig" }
  | { k: "throwRock"; tx: number; ty: number; tz: number }
  | { k: "shootArrow"; tx: number; ty: number; tz: number }
  | { k: "called" }
  | { k: "windup" }
  | { k: "swing" }
  | { k: "hurtHero"; n: number; fromX: number; fromZ: number }
  | { k: "blockedByHero" }
  | { k: "guard" }
  | { k: "struck"; dmg: number; /** Run 557: a strong knockback hit (sneak strike, spin, finisher, jump slam) */ strong?: boolean; /** split-screen: Player 2's sword did it */ byP2?: boolean; front?: boolean }
  | { k: "died" }
  /** NUM-96 Slow-Mo V2: a launched enemy landed and started tumbling (dust puff) */
  | { k: "tumbleLand" }
  | { k: "crumble" }
  | { k: "gone" }
  | { k: "gaveUp" }
  | { k: "homeAgain" }
  /** Run 515: sound / fx hooks (Soldiers.tsx plays each kind's own clip) */
  | { k: "search" }
  | { k: "hop" }
  | { k: "roll" }
  | { k: "taunt" }
  | { k: "cheer" };

/** Where the world pushes a body stepping to (x, z); null = free; x NaN = blocked (stay put). */
export type Solid = (x: number, z: number) => { x: number; z: number } | null;

export const FALL_S = 1.0;
export const CHAR_S = 1.1;
export const CRUMBLE_S = 1.6;
export const RISE_S = 0.55;
export const SWING_S = 0.3;
export const RECOVER_S = 0.75;
export const BLOCK_S = 0.38;
export const STAGGER_S = 0.42;
export const OPEN_S = 1.0; // stagger after the hero's shield stops a swing
/** Run 515 timings */
export const HOP_S = 0.45;
export const ROLL_S = 0.55;
/** NUM-96: vertical knockback air-pop physics on strong sword hits (arcs up in slow-mo and drops cleanly). */
export const KNOCK_G = 14;
export const KNOCK_POP_V = 4.2;
export const SNEAK_POP_V = 4.8;
/**
 * NUM-96 Slow-Mo V2: big hits launch enemies noticeably high, they fall, tumble/roll along the ground, then get back up
 * and run back. Each big hit varies a little (seeded from the soldier's own RNG so tests stay deterministic).
 */
export const LAUNCH_V_MIN = 6.3;
export const LAUNCH_V_MAX = 7.5;
export const SNEAK_LAUNCH_BONUS = 0.5;
export const TUMBLE_S_MIN = 0.45;
export const TUMBLE_S_MAX = 0.8;
export const GETUP_S_MIN = 0.38;
export const GETUP_S_MAX = 0.58;
export const SPIN_RATE_MIN = 8;
export const SPIN_RATE_MAX = 13;
export const ARC_JITTER = 0.28; // radians either side of straight away from the hero
export const KB_JITTER_MIN = 0.85;
export const KB_JITTER_MAX = 1.2;
/** Hard cap on the whole knockdown so nobody stays down forever. */
export const KB_MAX_S = 4;
/** the meter at which an awake soldier stands up and walks over to look ("?" search) */
export const SEARCH_M = 0.4;
/** sight reaches this far (metres) at most; the line-of-sight check covers it */
export const SIGHT_MAX = 30;

function rnd(s: Soldier) {
  let v = s.seed | 0 || 1;
  v ^= v << 13;
  v ^= v >>> 17;
  v ^= v << 5;
  s.seed = v;
  return ((v >>> 0) % 10000) / 10000;
}

export function seatOf(camp: Camp, i: number) {
  const n = camp.tiers.length;
  const a = camp.tentA + Math.PI + ((i - (n - 1) / 2) * (Math.PI * 1.55)) / Math.max(1, n - 1);
  const x = camp.x + Math.cos(a) * SEAT_R;
  const z = camp.z + Math.sin(a) * SEAT_R;
  // face the fire: forward is (sin yaw, cos yaw)
  return { x, z, yaw: Math.atan2(camp.x - x, camp.z - z) };
}

export function makeSoldier(camp: Camp, i: number, seed = 1): Soldier {
  const def = kindOf(camp.kind);
  const tier = camp.tiers[i] ?? 0;
  const seat = seatOf(camp, i);
  const pool = def.weapons[tier] ?? def.weapons[0]!;
  const s: Soldier = {
    id: camp.id + "-" + i, kind: camp.kind, tier, variant: camp.variants?.[i] ?? null, camp: camp.id, campX: camp.x, campZ: camp.z,
    seatX: seat.x, seatZ: seat.z, seatYaw: seat.yaw, x: seat.x, z: seat.z, yaw: seat.yaw,
    hp: 0, maxHp: 0, st: i === camp.sleeper ? "sleep" : "sit", t: 0, age: (seed * 3.7) % 5, meter: 0, alerted: false, alertAge: 99,
    sleeper: i === camp.sleeper, engaged: false, atkCd: 0, blockStreak: 0, hitCool: 0, lostT: 0, callT: -1, calm: 0,
    lays: i !== camp.sleeper && i % 2 === 1, laid: i !== camp.sleeper && i % 2 === 1, armed: !(i !== camp.sleeper && i % 2 === 1),
    laidX: seat.x + Math.cos(seat.yaw + 0.9) * 1.15 * (camp.variants?.[i] === "giant" ? 1.6 : 1),
    aimX: 0, aimY: 0, aimZ: 0, archer: isArcherId(camp.id + "-" + i),
    laidZ: seat.z - Math.sin(seat.yaw + 0.9) * 1.15 * (camp.variants?.[i] === "giant" ? 1.6 : 1),
    weapon: pool[0]!, seed: Math.floor(seed * 7919 + i * 131) || 1, stride: 0, spd: 0, kx: 0, kz: 0, ky: 0, knockY: 0, kbPhase: 0, kbT: 0, kbSpin: 0, kbSide: 0, kbTumbleS: 0.6, kbGetupS: 0.45, kbSpinRate: 10, kbDx: 0, kbDz: 1, fallSide: 1, swung: false,
    lastX: seat.x, lastZ: seat.z, wasSeated: false, lookYaw: seat.yaw, lookT: 0,
    pace: 1, flank: 0, aggro: 1, bored: 6, circle: 1, circleT: 0, rollCd: 0, rollAge: 99, rollX: 0, rollZ: 0, hopCd: 0.8, hopX: 0, hopZ: 0, taunt: -1, tauntDelay: 0, acted: false,
  };
  s.weapon = pool[Math.floor(rnd(s) * pool.length) % pool.length]!;
  s.maxHp = s.hp = Math.round(def.hp * TIER_MUL[tier]!.hp * (s.variant ? VARIANT_MUL[s.variant].hp : 1));
  s.fallSide = rnd(s) < 0.5 ? -1 : 1;
  // Run 515: everyone a little different (speed, approach arc, attack rhythm, how long before it gets bored)
  s.pace = 0.88 + rnd(s) * 0.24;
  s.flank = (rnd(s) - 0.5) * 1.6;
  s.aggro = 0.8 + rnd(s) * 0.5;
  s.bored = 5 + rnd(s) * 3.5;
  s.circle = rnd(s) < 0.5 ? -1 : 1;
  s.rollCd = 1 + rnd(s) * 3;
  s.hopCd = s.kind === "cinderjaw" ? 0.6 + rnd(s) * 0.9 : 2 + rnd(s) * 2;
  return s;
}

export function soldierDmg(s: Soldier) {
  return kindOf(s.kind).dmg + TIER_MUL[s.tier]!.dmg + (s.variant ? VARIANT_MUL[s.variant].dmg : 0);
}

/** Run 477: body scale of a soldier (giants about 1.6x). */
export const soldierScale = (s: Soldier) => (s.variant ? VARIANT_MUL[s.variant].scale : 1);
const vSpeed = (s: Soldier) => (s.variant ? VARIANT_MUL[s.variant].speed : 1);
const vReach = (s: Soldier, reach: number) => reach * (s.variant ? VARIANT_MUL[s.variant].reach : 1);

/** Run 483 ROCK_THROW timings and ranges. */
export const DIG_S = 0.9;
export const HURL_S = 0.7;
export const ROCK_RANGE = 15;
/** hero feet this far above the ground under him = up high (ledge, rock, roof), out of melee reach */
export const HIGH_Y = 1.6;
export const ROCK_DMG = 1;

export const isDead = (s: Soldier) => s.st === "fall" || s.st === "char" || s.st === "crumble" || s.st === "gone";
const sleeping = (s: Soldier) => s.st === "sleep";

function set(s: Soldier, st: SoldierSt, t = 0) {
  s.st = st;
  s.t = t;
  s.age = 0;
  if (st === "swing" || st === "hurl") s.swung = false;
}

function turnTo(s: Soldier, want: number, k: number, dt: number) {
  let d = want - s.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  s.yaw += d * Math.min(1, dt * k);
}

function moveBy(s: Soldier, dx: number, dz: number, solid: Solid | null) {
  let x = s.x + dx;
  let z = s.z + dz;
  if (solid) {
    const p = solid(x, z);
    if (p && Number.isNaN(p.x)) return 0; // blocked (water)
    if (p) {
      x = p.x;
      z = p.z;
    }
  }
  const m = Math.hypot(x - s.x, z - s.z);
  s.stride += m;
  s.x = x;
  s.z = z;
  return m;
}

/** Dot of the soldier's facing with the direction to (x, z): 1 = dead ahead, -1 = right behind. */
export function facingDot(s: Soldier, x: number, z: number) {
  const dx = x - s.x, dz = z - s.z;
  const d = Math.hypot(dx, dz) || 1e-6;
  return (Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz) / d;
}

/** Run 515: how far it sees straight ahead (metres): about 2.4x the old 20 ft, like a person scanning a field. */
export const sightOf = (s: Soldier) => Math.min(SIGHT_MAX, kindOf(s.kind).sight * 2.4 * (s.variant === "giant" ? 1.2 : 1));

/**
 * How fast the awareness meter fills this frame (per second).
 * Run 515 HUMAN_EYES (Kal t1438u): sight is much faster and wider, like a normal person: a wide front cone out to
 * sightOf (about 15-19 m; near = a blink, far edge = about a second), a slow creep a bit past that, side vision
 * closer in, nothing behind. A hill or something solid in the way (hero.los === false) blocks sight completely,
 * so you can sneak behind hills; crouching shrinks how far it sees. Hearing: radius grows with the hero's noise,
 * crouching shrinks it; behind = slower; blocked = muffled. Sleepers only hear, and only a little.
 */
export function senseRate(s: Soldier, hero: SoldierHero): number {
  if (!hero.alive || hero.aloft) return 0;
  const dx = hero.x - s.x, dz = hero.z - s.z;
  const d = Math.hypot(dx, dz);
  const dot = facingDot(s, hero.x, hero.z);
  const front = dot > 0.17;
  const side = !front && dot > -0.3;
  const asleep = sleeping(s);
  const blocked = hero.los === false;
  let rate = 0;
  if (!asleep && !blocked) {
    const sight = sightOf(s) * (hero.crouch ? 0.55 : 1);
    const keen = s.st === "search" ? 1.3 : 1; // already looking for you
    if (front && d < sight) rate += 3.2 * keen * (1.1 - (0.75 * d) / sight);
    else if (front && d < sight * 1.5) rate += 0.5 * keen * (1 - (d - sight) / (0.5 * sight));
    else if (side && d < sight * 0.5) rate += 1.1 * keen * (1 - d / (sight * 0.5)) + 0.25;
  }
  const hearR = (hero.crouch ? 0.3 : 1) * (1.2 + hero.noise * 7);
  if (d < hearR) {
    let h = 1.1 * (1 - d / hearR) * (0.35 + hero.noise);
    h *= front ? 1 : side ? 0.6 : 0.4;
    if (blocked) h *= 0.5;
    if (asleep) h *= front ? 0.3 : side ? 0.18 : 0.1;
    rate += h;
  }
  // crouched and not in front of it: it does not notice you (unless you bump right into it)
  if (hero.crouch && !front && d > 0.9) rate = 0;
  return rate;
}

/**
 * Run 483 INSTANT_ALERT (Kal t1407u): when the hero runs right up to an enemy in plain view, the "!" shows at once
 * instead of the "?" filling over about a second. Plain view = close (within about 4.5 m, a bit more for giants),
 * in front of it, standing (not crouched / sneaking), awake, and nothing solid or a hill in the way.
 * Far away, to the side or behind, crouched, asleep or blocked: the gradual "?" build-up stays.
 */
export const INSTANT_R = 4.5;
export function seesClearly(s: Soldier, hero: SoldierHero): boolean {
  if (!hero.alive || hero.aloft || hero.crouch || hero.los === false || s.calm > 0) return false;
  if (s.st === "sleep" || s.st === "rise") return false;
  const d = Math.hypot(hero.x - s.x, hero.z - s.z);
  if (d > INSTANT_R * (s.variant === "giant" ? 1.3 : 1)) return false;
  return facingDot(s, hero.x, hero.z) > 0.5;
}

function alert(s: Soldier, ev: SoldierEvent[], called = false) {
  if (s.alerted) return;
  s.alerted = true;
  s.meter = 1;
  s.alertAge = 0;
  s.callT = -1;
  s.lostT = 0;
  ev.push(called ? { k: "called" } : { k: "alert" });
  // Run 515: nobody charges in on the same beat (own first-swing delay, own stand-up speed)
  s.atkCd = Math.max(s.atkCd, 0.2 + rnd(s) * 1.1 * s.aggro);
  if (s.st === "sit" || s.st === "sleep") set(s, "rise", RISE_S * (s.st === "sleep" ? 1.5 : 1) * (0.85 + rnd(s) * 0.5));
  else if (s.st === "search") set(s, s.laid ? "fetch" : "chase");
  else if (s.st === "home") set(s, "chase");
  // NUM-111 (Kal): jumpy forest goblins do a quick startled hop when they first spot the hero
  if (s.kind === "thornkin" && !called && s.st === "chase") {
    s.hopX = 0; s.hopZ = 0;
    set(s, "hop", HOP_S * 0.9);
    ev.push({ k: "hop" });
  }
}

/** Run 483: the hero grabbed this soldier's laid weapon; it has to fight unarmed. */
export function takeLaidWeapon(s: Soldier) {
  if (!s.laid) return false;
  s.laid = false;
  s.armed = false;
  return true;
}

function giveUp(s: Soldier, ev: SoldierEvent[]) {
  s.alerted = false;
  s.taunt = -1;
  s.acted = false;
  s.meter = 0;
  s.calm = 4;
  s.lostT = 0;
  s.engaged = false;
  ev.push({ k: "gaveUp" });
  set(s, "home");
}

/** canRoll (Run 515): no campmate is rolling or just rolled, so two never roll together. Undefined = allowed. */
export type StepCtx = { canAttack: boolean; solid: Solid | null; canRoll?: boolean };

/** Run 515: chance this frame of an event with `perSec` rate */
const chance = (s: Soldier, perSec: number, dt: number) => rnd(s) < 1 - Math.exp(-perSec * dt);

/** Run 515 TAUNT (Kal t1438u): when the hero falls, the fighters stop and react (role 0 = lean in and yell). */
export function startTaunt(s: Soldier, role: number, delay: number) {
  if (isDead(s) || s.taunt >= 0) return;
  s.taunt = role;
  s.tauntDelay = delay;
  s.acted = false;
  set(s, "taunt", role === 0 ? 5.2 : 2.6 + delay);
}
const FIGHT_STATES: ReadonlySet<SoldierSt> = new Set<SoldierSt>(["chase", "windup", "swing", "dig", "hurl", "fetch", "recover", "block", "stagger", "backoff", "hop", "roll"]);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Clear the big-hit knockdown cycle (keeps vertical arc physics alone). */
export function clearKnockCycle(s: Soldier) {
  s.kbPhase = 0;
  s.kbT = 0;
  s.kbSpin = 0;
  s.kbSide = 0;
}

/** Launch a surviving enemy from a big hit, with small per-hit variation. (dx, dz) points away from the hero. */
export function launchBig(s: Soldier, dx: number, dz: number, kb: number, sneak: boolean) {
  const vUp = lerp(LAUNCH_V_MIN, LAUNCH_V_MAX, rnd(s)) + (sneak ? SNEAK_LAUNCH_BONUS : 0);
  const kbMul = lerp(KB_JITTER_MIN, KB_JITTER_MAX, rnd(s));
  const ang = (rnd(s) * 2 - 1) * ARC_JITTER;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let ax = dx * ca - dz * sa, az = dx * sa + dz * ca;
  const al = Math.hypot(ax, az);
  if (!(al > 1e-6) || !Number.isFinite(al)) { ax = 0; az = 1; } else { ax /= al; az /= al; }
  s.ky = Math.max(s.ky, vUp);
  s.kx = ax * kb * kbMul;
  s.kz = az * kb * kbMul;
  s.kbPhase = 1;
  s.kbT = 0;
  s.kbSpin = 0;
  s.kbSide = rnd(s) < 0.5 ? -1 : 1;
  s.kbDx = ax;
  s.kbDz = az;
  s.kbTumbleS = lerp(TUMBLE_S_MIN, TUMBLE_S_MAX, rnd(s));
  s.kbGetupS = lerp(GETUP_S_MIN, GETUP_S_MAX, rnd(s));
  s.kbSpinRate = lerp(SPIN_RATE_MIN, SPIN_RATE_MAX, rnd(s));
  // stay down (no attacking) through the air, the tumble and the get-up
  const airS = (2 * s.ky) / KNOCK_G;
  set(s, "stagger", Math.min(KB_MAX_S, airS + s.kbTumbleS + s.kbGetupS + 0.1));
}

/** Airborne -> land & tumble -> get up -> chase. Runs every frame; safe against death, NaN and stuck states. */
function stepKnockCycle(s: Soldier, dt: number, ev: SoldierEvent[]) {
  if (!s.kbPhase) return;
  if (isDead(s)) { clearKnockCycle(s); return; }
  // knocked into another reaction (blocked, opened...)? the knockdown owns the body until it gets up
  if (s.st !== "stagger") set(s, "stagger", 0.2);
  s.kbT += dt;
  if (s.kbPhase === 1) {
    s.kbSpin += s.kbSpinRate * 0.35 * dt; // slow tumble in the air
    if (s.knockY <= 0 && s.ky <= 0) {
      s.kbPhase = 2;
      s.kbT = 0;
      // keep rolling along the ground in the launch direction
      const sp = Math.hypot(s.kx, s.kz);
      if (sp < 2.2) { s.kx = s.kbDx * 2.6; s.kz = s.kbDz * 2.6; }
      ev.push({ k: "tumbleLand" });
    } else if (s.kbT > 2.5) { s.knockY = 0; s.ky = 0; }
    return;
  }
  if (s.kbPhase === 2) {
    s.kbSpin += s.kbSpinRate * dt;
    if (s.kbT >= s.kbTumbleS) {
      s.kbPhase = 3;
      s.kbT = 0;
      s.kx = 0;
      s.kz = 0;
      // settle the spin onto a whole turn so the get-up starts from lying flat
      s.kbSpin = Math.round(s.kbSpin / (Math.PI * 2)) * Math.PI * 2 || Math.PI * 2;
    }
    return;
  }
  // get up
  if (s.kbT >= s.kbGetupS || s.kbT > KB_MAX_S) {
    clearKnockCycle(s);
    if (s.st === "stagger") set(s, "chase");
  }
}

/** One frame for one soldier. */
export function stepSoldier(s: Soldier, dt: number, hero: SoldierHero, ctx: StepCtx): SoldierEvent[] {
  const ev: SoldierEvent[] = [];
  if (s.st === "gone") return ev;
  const def = kindOf(s.kind);
  const mul = TIER_MUL[s.tier]!;
  s.age += dt;
  s.t -= dt;
  s.alertAge += dt;
  s.hitCool = Math.max(0, s.hitCool - dt);
  s.atkCd = Math.max(0, s.atkCd - dt);
  s.calm = Math.max(0, s.calm - dt);
  s.rollCd = Math.max(0, s.rollCd - dt);
  s.hopCd = Math.max(0, s.hopCd - dt);
  s.rollAge += dt;
  if (!Number.isFinite(s.knockY) || !Number.isFinite(s.ky)) { s.knockY = 0; s.ky = 0; }
  if (!Number.isFinite(s.kx)) s.kx = 0;
  if (!Number.isFinite(s.kz)) s.kz = 0;
  if (s.knockY > 0 || s.ky !== 0) {
    s.knockY += s.ky * dt;
    s.ky -= KNOCK_G * dt;
    if (s.knockY <= 0) { s.knockY = 0; s.ky = 0; }
  }
  stepKnockCycle(s, dt, ev);
  s.spd = 0;

  // ---- defeat sequence ----
  if (s.st === "fall") {
    if (Math.abs(s.kx) + Math.abs(s.kz) > 0.01) {
      moveBy(s, s.kx * dt, s.kz * dt, ctx.solid);
      const k = Math.max(0, 1 - dt * 5.5);
      s.kx *= k; s.kz *= k;
    }
    if (s.t <= 0) set(s, "char", CHAR_S);
    return ev;
  }
  if (s.st === "char") {
    if (s.t <= 0) {
      set(s, "crumble", CRUMBLE_S);
      ev.push({ k: "crumble" });
    }
    return ev;
  }
  if (s.st === "crumble") {
    if (s.t <= 0) {
      set(s, "gone");
      ev.push({ k: "gone" });
    }
    return ev;
  }

  const dx = hero.x - s.x, dz = hero.z - s.z;
  const d = Math.hypot(dx, dz);
  const toHero = Math.atan2(dx, dz);

  // ---- taking hits ----
  const struck = (dmg: number, fromFront: boolean, arrow: boolean) => {
    if (s.st === "roll" && s.age < ROLL_S * 0.75) return; // Run 515: a dodge roll slips under the cut
    const canBlock =
      (s.st === "chase" || s.st === "block" || s.st === "backoff" || (s.st === "recover" && s.age > 0.35)) && fromFront && s.blockStreak < 2 && !hero.spin;
    if (canBlock && rnd(s) < Math.min(0.8, (def.block + mul.block) * (arrow ? 1.4 : 1))) {
      s.blockStreak++;
      s.hitCool = 0.4;
      markMeleeHit(s, arrow ? undefined : hero.meleeId);
      set(s, "block", BLOCK_S);
      ev.push({ k: "guard" });
      alert(s, ev);
      return;
    }
    s.blockStreak = 0;
    // Run 557 SNEAK_STRIKE (Kal ~t1627): about 3x damage on an unaware / sleeping soldier
    // (the target is locked when the swing starts, so a campmate's shout during the wind-up does not spoil it)
    const sneak = Boolean(hero.sneak) && !arrow;
    if (sneak) dmg *= SNEAK_MULT;
    s.hp -= dmg;
    s.hitCool = 0.38;
    markMeleeHit(s, arrow ? undefined : hero.meleeId);
    s.engaged = true;
    const strong = sneak || Boolean(hero.spin) || Boolean(hero.slam) || (!arrow && hero.power >= 0.5);
    ev.push({ k: "struck", dmg, ...(strong ? { strong: true } : {}), front: fromFront });
    const was = s.st;
    alert(s, ev);
    const kd = Math.max(0.3, d);
    const kb = sneak ? 5.4 : strong ? 3.9 : 2.6; // Run 557 + NUM-96: strong hits knock back harder & pop airborne
    if (strong) {
      launchBig(s, -dx / kd, -dz / kd, kb, sneak);
    }
    if (s.hp <= 0) {
      s.hp = 0;
      set(s, "fall", FALL_S);
      ev.push({ k: "died" });
      return;
    }
    if (was !== "swing" && !strong) {
      s.kx = (-dx / kd) * kb;
      s.kz = (-dz / kd) * kb;
      set(s, "stagger", STAGGER_S);
    }
  };
  const meleeReady = sameMeleeHit(s, hero.meleeId) ? false : s.hitCool <= 0 || (s.hitCool > 0 && newMeleeHit(s, hero.meleeId));
  if (meleeReady && hero.slash && Math.hypot(hero.slash.x - s.x, hero.slash.z - s.z) < hero.slash.r + def.r * soldierScale(s)) {
    struck((1 + hero.power) * (hero.dmgMult ?? 1), facingDot(s, hero.x, hero.z) > 0.35, false);
    if (isDead(s)) return ev;
  } else if (s.hitCool <= 0 && hero.shot > 0) {
    struck(hero.shot, facingDot(s, hero.x, hero.z) > 0.35, true);
    if (isDead(s)) return ev;
  }

  // ---- awareness ----
  if (!s.alerted) {
    if (s.callT >= 0) {
      s.callT -= dt;
      if (s.callT <= 0) alert(s, ev, true);
    }
    if (!s.alerted) {
      if (seesClearly(s, hero)) alert(s, ev);
      else {
        const r = s.calm > 0 ? 0 : senseRate(s, hero);
        if (r > 0) {
          s.meter = Math.min(1, s.meter + r * dt);
          s.lastX = hero.x;
          s.lastZ = hero.z;
        } else s.meter = Math.max(0, s.meter - (s.st === "search" ? 0.12 : 0.3) * dt);
        if (s.meter >= 1) alert(s, ev);
        else if (s.calm <= 0 && (s.st === "sit" || s.st === "home" || (s.st === "sleep" && s.meter >= 0.6)) && s.meter >= SEARCH_M) {
          // Run 515 CONFUSED_SEARCH (Kal t1438u): the "?" makes it stand up, walk toward the spot and look around
          s.wasSeated = s.st !== "home";
          s.lookYaw = Math.atan2(s.lastX - s.x, s.lastZ - s.z);
          s.lookT = 0.6 + rnd(s) * 0.6;
          set(s, "search");
          ev.push({ k: "search" });
        }
      }
    }
  }

  // ---- leash: led too far from camp, or lost the hero ----
  const fromCamp = Math.hypot(s.x - s.campX, s.z - s.campZ);
  const heroFromCamp = Math.hypot(hero.x - s.campX, hero.z - s.campZ);
  const fighting = FIGHT_STATES.has(s.st);
  if (s.alerted && fighting) {
    // Run 515 LONG_CHASE (Kal t1438u): it keeps after you a long way from camp; it only gives up far out (LEASH_R),
    // or once it has lost sight of you (outran it, or hid behind a hill) for a while and gets bored.
    const sees = hero.alive && d < SIGHT_MAX && hero.los !== false;
    if (sees) {
      s.lostT = 0;
      s.lastX = hero.x;
      s.lastZ = hero.z;
    } else s.lostT += dt;
    if (!hero.alive) startTaunt(s, 1 + (Math.abs(s.seed) % 3), 0.2 + rnd(s) * 0.8);
    else if (fromCamp > LEASH_R || heroFromCamp > LEASH_R + 25 || s.lostT > s.bored) giveUp(s, ev);
  }
  if (s.st === "taunt" && hero.alive && s.age > 0.5) giveUp(s, ev); // he got back up: off home

  // knockback
  if (Math.abs(s.kx) + Math.abs(s.kz) > 0.01) {
    moveBy(s, s.kx * dt, s.kz * dt, ctx.solid);
    const k = Math.max(0, 1 - dt * 7);
    s.kx *= k;
    s.kz *= k;
  }

  switch (s.st) {
    case "sit":
    case "sleep": {
      turnTo(s, s.seatYaw, 3, dt);
      // a sitter who hears something turns its head a little toward it (the pose reads the meter)
      break;
    }
    case "rise": {
      turnTo(s, toHero, 4 * s.pace, dt);
      if (s.t <= 0) {
        if (s.kind === "thornkin" && !s.laid && s.alerted) {
          // NUM-111: a seated Thornkin pops up with a startled hop
          s.hopX = 0; s.hopZ = 0;
          set(s, "hop", HOP_S * 0.9);
          ev.push({ k: "hop" });
        } else set(s, s.laid ? "fetch" : "chase");
      }
      break;
    }
    case "fetch": {
      // Run 483: walk over to the laid weapon and pick it up before fighting (unless the hero grabbed it first)
      if (!s.laid) {
        set(s, "chase");
        break;
      }
      const fx = s.laidX - s.x, fz = s.laidZ - s.z;
      const fd = Math.hypot(fx, fz);
      if (fd < 0.55) {
        s.laid = false;
        s.armed = true;
        ev.push({ k: "pickedUp" });
        set(s, "chase");
        break;
      }
      turnTo(s, Math.atan2(fx, fz), 6, dt);
      const m = Math.min(def.run * vSpeed(s) * 0.8 * dt, fd);
      s.spd = moveBy(s, (fx / fd) * m, (fz / fd) * m, ctx.solid) / Math.max(dt, 1e-4);
      if (s.age > 6) { s.laid = false; s.armed = true; set(s, "chase"); } // stuck: just take it
      break;
    }
    case "dig": {
      // Run 483 ROCK_THROW (Kal t1408u): crouch and dig a rock out of the ground
      turnTo(s, toHero, 3, dt);
      if (s.t <= 0) {
        s.aimX = hero.x; s.aimY = hero.y; s.aimZ = hero.z;
        set(s, "hurl", HURL_S);
      }
      break;
    }
    case "hurl": {
      // short wind-up with the rock raised, then the throw (aimed where the hero was when the wind-up began)
      turnTo(s, Math.atan2(s.aimX - s.x, s.aimZ - s.z), s.age < 0.3 ? 4 : 0.8, dt);
      if (!s.swung && s.age >= HURL_S * 0.6) {
        s.swung = true;
        if (hero.alive) ev.push({ k: "throwRock", tx: s.aimX, ty: s.aimY, tz: s.aimZ });
      }
      if (s.t <= 0) {
        set(s, "chase");
        s.atkCd = 1.6 + rnd(s) * 1.2;
      }
      break;
    }
    case "chase": {
      // NUM-165 ARCHERS: stand still in the shooting lane, draw, aim, shoot at where the hero is at release.
      if (s.archer && s.armed && hero.alive) {
        turnTo(s, toHero, 5, dt);
        if (d < ARCHER_MIN_R - 0.5) {
          const back = def.walk * 0.9 * dt;
          s.spd = moveBy(s, (-dx / d) * back, (-dz / d) * back, ctx.solid) / Math.max(dt, 1e-4);
        } else if (d > ARCHER_MAX_R) {
          const m = Math.min(def.walk * dt, d - ARCHER_MAX_R + 1);
          s.spd = moveBy(s, (dx / d) * m, (dz / d) * m, ctx.solid) / Math.max(dt, 1e-4);
        } else if (s.atkCd <= 0 && ctx.canAttack !== false) {
          set(s, "windup", ARCHER_WINDUP_S);
          ev.push({ k: "windup" });
        }
        break;
      }
      // Run 483 ROCK_THROW: unarmed, or the hero is up high out of melee reach -> dig up a rock and throw it
      const needsRock = !s.armed || hero.y > HIGH_Y;
      if (needsRock && hero.alive && s.atkCd <= 0 && d > 2.2 && d < ROCK_RANGE && (ctx.canAttack || !s.armed)) {
        set(s, "dig", DIG_S);
        ev.push({ k: "dig" });
        break;
      }
      const reach = vReach(s, def.reach);
      const sp0 = vSpeed(s) * s.pace;
      // Run 515: lost sight of him (outran it / behind a hill): jog to where he was last seen and look around
      if (s.lostT > 0.6) {
        const lx = s.lastX - s.x, lz = s.lastZ - s.z;
        const ld = Math.hypot(lx, lz);
        if (ld > 1) {
          turnTo(s, Math.atan2(lx, lz), 5, dt);
          const m = Math.min(def.run * 0.7 * sp0 * dt, ld);
          s.spd = moveBy(s, (lx / ld) * m, (lz / ld) * m, ctx.solid) / Math.max(dt, 1e-4);
        } else {
          s.lookT -= dt;
          if (s.lookT <= 0) { s.lookYaw = s.yaw + (rnd(s) - 0.5) * 3; s.lookT = 0.7 + rnd(s) * 0.8; }
          turnTo(s, s.lookYaw, 3, dt);
        }
        break;
      }
      // Run 515 DODGE_ROLL (Kal t1438u): now and then (more often while the hero swings close by) roll aside;
      // a per-soldier cooldown and the camp gate (ctx.canRoll) keep it rare and never two at once
      // Run 557 (Kal ~t1627): only the big heavy furry beasts dodge-roll; the others hop back aside instead.
      if (hero.alive && s.rollCd <= 0 && ctx.canRoll !== false && d < 4.5 && d > 0.6) {
        const rate = hero.swinging && d < reach + 2 ? 1.6 : 0.12;
        if (chance(s, rate, dt)) {
          const side = rnd(s) < 0.5 ? -1 : 1;
          const ux = dx / d, uz = dz / d;
          let rx = uz * side * 0.85 - ux * 0.5, rz = -ux * side * 0.85 - uz * 0.5;
          const rl = Math.hypot(rx, rz) || 1;
          rx /= rl; rz /= rl;
          s.rollCd = 4.5 + rnd(s) * 4;
          s.rollAge = 0;
          if (!canRollKind(s.kind)) {
            if (s.kind === "hollowknight") break; // Hollow Knights hold ground behind their tower shield
            s.hopX = rx; s.hopZ = rz;
            set(s, "hop", HOP_S);
            ev.push({ k: "hop" });
            break;
          }
          s.rollX = rx; s.rollZ = rz;
          s.yaw = Math.atan2(rx, rz);
          set(s, "roll", ROLL_S);
          ev.push({ k: "roll" });
          break;
        }
      }
      // NUM-111: Thornkin forest goblins are jumpy too: excited hops in combat (springy side / forward hops)
      if (s.kind === "thornkin" && hero.alive && s.hopCd <= 0 && d > 1.2 && d < 9) {
        const ux = dx / d, uz = dz / d;
        const side = rnd(s) < 0.5 ? -1 : 1;
        const fwd = d > reach + 0.8 ? 0.7 : 0.1;
        let hx = ux * fwd + uz * side * 0.8, hz = uz * fwd - ux * side * 0.8;
        const hl = Math.hypot(hx, hz) || 1;
        s.hopX = hx / hl; s.hopZ = hz / hl;
        s.hopCd = 1.3 + rnd(s) * 1.3;
        set(s, "hop", HOP_S * 0.95);
        ev.push({ k: "hop" });
        break;
      }
      // NUM-96: Cinderjaw lizards are noticeably jumpy & springy in combat — frequent agile hops & pouncing leaps
      if (s.kind === "cinderjaw" && hero.alive && s.hopCd <= 0 && d > 1.3 && d < 9.5) {
        const ux = dx / d, uz = dz / d;
        const side = rnd(s) < 0.5 ? -1 : 1;
        // leap forward-diagonal (pounce) when closing in, or springy side-hop when close
        const fwd = d > reach + 0.8 ? 0.82 : 0.2;
        let hx = ux * fwd + uz * side * 0.72, hz = uz * fwd - ux * side * 0.72;
        const hl = Math.hypot(hx, hz) || 1;
        s.hopX = hx / hl; s.hopZ = hz / hl;
        s.hopCd = 1.15 + rnd(s) * 1.15;
        set(s, "hop", HOP_S * 0.95);
        ev.push({ k: "hop" });
        break;
      }
      // two attackers at a time; the rest hang back with shields up and circle (each its own side and speed)
      const want = ctx.canAttack ? reach * 0.78 : reach + 1.4 + (s.flank + 0.8) * 0.6;
      turnTo(s, toHero, 6, dt);
      if (d > want + 0.15) {
        // far off it comes in on its own arc (flank), straightening out as it closes in
        const bend = s.flank * Math.max(0, Math.min(1, (d - want) / 7));
        const c = Math.cos(bend), sn = Math.sin(bend);
        const ux = dx / d, uz = dz / d;
        const mx = ux * c + uz * sn, mz = -ux * sn + uz * c;
        const dashMul = s.kind === "dunejackal" && d > want + 1.5 ? 1.22 : s.kind === "hollowknight" ? 0.88 : 1;
        const sp = (d > want + 3 ? def.run : def.run * 0.55) * sp0 * dashMul;
        const m = Math.min(sp * dt, d - want);
        s.spd = moveBy(s, mx * m, mz * m, ctx.solid) / Math.max(dt, 1e-4);
      } else if (!ctx.canAttack) {
        s.circleT -= dt;
        if (s.circleT <= 0) {
          s.circleT = s.kind === "thornkin" ? 0.65 + rnd(s) * 0.9 : 1.4 + rnd(s) * 2.4;
          if (rnd(s) < (s.kind === "thornkin" ? 0.75 : 0.45)) s.circle = -s.circle;
        }
        const ux = dx / d, uz = dz / d;
        const strafe = s.kind === "thornkin" ? 1.05 : 0.7;
        let mx = uz * s.circle * strafe, mz = -ux * s.circle * strafe;
        if (d < want - 0.5) { mx -= ux * 0.7; mz -= uz * 0.7; }
        if (s.circleT > 0.35) s.spd = moveBy(s, mx * def.walk * sp0 * dt, mz * def.walk * sp0 * dt, ctx.solid) / Math.max(dt, 1e-4);
      }
      if (ctx.canAttack && d < reach + 0.3 && s.atkCd <= 0 && hero.alive) {
        set(s, "windup", 0.62 * mul.windup * (s.variant ? VARIANT_MUL[s.variant].windup : 1) * (0.88 + rnd(s) * 0.26));
        ev.push({ k: "windup" });
      }
      break;
    }
    case "windup": {
      if (s.archer) {
        // NUM-165: keep aiming at the hero until release, then shoot at where he is right now (no leading)
        turnTo(s, toHero, 6, dt);
        if (s.t <= 0) {
          if (hero.alive) ev.push({ k: "shootArrow", tx: hero.x, ty: hero.y, tz: hero.z });
          set(s, "recover", 0.9);
          s.atkCd = 1.4;
        }
        break;
      }
      // tracks you early, commits late (so a side step can make it miss)
      turnTo(s, toHero, s.age < s.t * 0.9 ? 5 : 1.2, dt);
      if (s.t <= 0) {
        set(s, "swing", SWING_S);
        ev.push({ k: "swing" });
      }
      break;
    }
    case "swing": {
      if (s.age < 0.16) {
        const lunge = def.run * vSpeed(s) * 0.55 * dt;
        if (d > 1.2) s.spd = moveBy(s, Math.sin(s.yaw) * lunge, Math.cos(s.yaw) * lunge, ctx.solid) / Math.max(dt, 1e-4);
      }
      if (!s.swung && s.age >= 0.11) {
        s.swung = true;
        if (hero.alive && d < vReach(s, def.reach) && facingDot(s, hero.x, hero.z) > 0.25 && hero.y < 1.5) {
          if (hero.shieldBlocks) {
            ev.push({ k: "blockedByHero" });
            set(s, "stagger", OPEN_S);
            s.atkCd = 1.2;
            break;
          }
          ev.push({ k: "hurtHero", n: soldierDmg(s), fromX: s.x, fromZ: s.z });
        }
      }
      if (s.t <= 0) {
        // Run 515: after a swing some step back, some jump back, some hold their ground
        const r = rnd(s);
        const hopP = s.kind === "cinderjaw" ? 0.72 : s.kind === "thornkin" ? 0.62 : s.kind === "hollowknight" ? 0.0 : 0.3;
        if (r < hopP) {
          s.hopX = 0; s.hopZ = 0;
          set(s, "hop", HOP_S);
          ev.push({ k: "hop" });
        } else if (r < 0.68) set(s, "backoff", 0.7 + rnd(s) * 0.8);
        else set(s, "recover", RECOVER_S);
        s.atkCd = (1.0 + rnd(s) * 1.3) * s.aggro;
      }
      break;
    }
    case "backoff": {
      // walk backwards, facing him, shield up
      turnTo(s, toHero, 4, dt);
      if (d > 0.1 && d < 4.5) {
        const sp = def.walk * vSpeed(s) * s.pace * 1.1 * dt;
        s.spd = moveBy(s, (-dx / d) * sp, (-dz / d) * sp, ctx.solid) / Math.max(dt, 1e-4);
      }
      if (s.t <= 0) set(s, "chase");
      break;
    }
    case "hop": {
      // a quick jump / springy leap (Soldiers.tsx lifts the body along an arc; Cinderjaw lizards hop higher & springier)
      turnTo(s, toHero, s.kind === "cinderjaw" ? 7 : 4, dt);
      if (d > 0.1) {
        const k = Math.max(0, 1 - s.age / HOP_S);
        const burst = s.kind === "cinderjaw" ? 5.6 : s.kind === "thornkin" ? 5.2 : 4.6;
        const sp = burst * vSpeed(s) * (0.4 + 0.6 * k) * dt;
        const mx = s.hopX || s.hopZ ? s.hopX : -dx / d;
        const mz = s.hopX || s.hopZ ? s.hopZ : -dz / d;
        s.spd = moveBy(s, mx * sp, mz * sp, ctx.solid) / Math.max(dt, 1e-4);
      }
      if (s.t <= 0) { s.hopX = 0; s.hopZ = 0; set(s, "chase"); }
      break;
    }
    case "roll": {
      const k = Math.min(1, s.age / ROLL_S);
      const sp = 5.4 * vSpeed(s) * (1 - k * 0.65) * dt;
      s.spd = moveBy(s, s.rollX * sp, s.rollZ * sp, ctx.solid) / Math.max(dt, 1e-4);
      if (s.t <= 0) set(s, "chase");
      break;
    }
    case "search": {
      // Run 515 CONFUSED_SEARCH: stand up, walk over to where it noticed something, then look this way and that
      if (s.wasSeated && s.age < RISE_S * 1.1) {
        turnTo(s, Math.atan2(s.lastX - s.x, s.lastZ - s.z), 2.5, dt);
        break;
      }
      const lx = s.lastX - s.x, lz = s.lastZ - s.z;
      const ld = Math.hypot(lx, lz);
      if (ld > 1.4 && s.age < 8) {
        const wob = Math.sin(s.age * 1.7 + s.flank * 3) * 0.35; // wanders a bit, not a straight line
        turnTo(s, Math.atan2(lx, lz) + wob, 3, dt);
        const m = Math.min(def.walk * vSpeed(s) * s.pace * 0.8 * dt, ld);
        s.spd = moveBy(s, Math.sin(s.yaw) * m, Math.cos(s.yaw) * m, ctx.solid) / Math.max(dt, 1e-4);
      } else {
        s.lookT -= dt;
        if (s.lookT <= 0) { s.lookYaw = s.yaw + (rnd(s) < 0.5 ? -1 : 1) * (0.8 + rnd(s) * 1.4); s.lookT = 0.8 + rnd(s) * 0.9; }
        turnTo(s, s.lookYaw, 2.6, dt);
      }
      if (s.meter <= 0.02 && s.age > 2.5) {
        // nothing there: shrug and wander back to the fire
        s.meter = 0;
        s.calm = 1.5;
        set(s, "home");
      }
      break;
    }
    case "taunt": {
      // Run 515 TAUNT (Kal t1438u): role 0 walks up, leans in with its hands behind its back and yells at him;
      // the others pump their weapon, hop and jeer, or shrug, each on its own beat; then they all wander home
      turnTo(s, toHero, 3, dt);
      if (s.age < s.tauntDelay) break;
      if (s.taunt === 0 && !s.acted) {
        if (d > 2.1 && s.age < s.tauntDelay + 1.4) {
          const m = Math.min(def.walk * vSpeed(s) * 1.2 * dt, d - 2.1);
          s.spd = moveBy(s, (dx / d) * m, (dz / d) * m, ctx.solid) / Math.max(dt, 1e-4);
          break;
        }
        s.acted = true;
        s.t = 2.1;
        s.age = s.tauntDelay; // the lean pose times from here
        ev.push({ k: "taunt" });
        break;
      }
      if (!s.acted) {
        s.acted = true;
        ev.push({ k: "cheer" });
      }
      if (s.t <= 0) giveUp(s, ev);
      break;
    }
    case "recover":
    case "block":
    case "stagger": {
      if (s.st !== "stagger") turnTo(s, toHero, 3, dt);
      if (s.st === "stagger" && s.kbPhase) {
        // NUM-96 Slow-Mo V2: stay down until the tumble + get-up finish (the cycle ends it)
        if (s.t <= 0) s.t = 0.05;
      } else if (s.t <= 0) set(s, "chase");
      break;
    }
    case "home": {
      const hx = s.seatX - s.x, hz = s.seatZ - s.z;
      const hd = Math.hypot(hx, hz);
      if (hd < 0.25) {
        s.x = s.seatX;
        s.z = s.seatZ;
        if (!s.villagerHold) s.hp = s.maxHp;
        s.meter = 0;
        set(s, s.sleeper ? "sleep" : "sit");
        if (s.lays && s.armed) s.laid = true; // lays it down again beside its seat
        ev.push({ k: "homeAgain" });
        break;
      }
      turnTo(s, Math.atan2(hx, hz), 4, dt);
      const m = Math.min(def.walk * vSpeed(s) * 1.3 * dt, hd);
      s.spd = moveBy(s, (hx / hd) * m, (hz / hd) * m, null) / Math.max(dt, 1e-4);
      if (!s.villagerHold) s.hp = Math.min(s.maxHp, s.hp + dt * 0.5);
      break;
    }
  }
  return ev;
}

/**
 * One frame for a whole camp: steps each soldier, allows two attackers at once, passes an alert on to campmates
 * (a short delay each, sleepers slower) and keeps bodies from overlapping.
 */
export function stepCamp(list: Soldier[], dt: number, hero: SoldierHero, solid: Solid | null, views?: Map<Soldier, SoldierHero>): SoldierEvent[][] {
  let busy = 0;
  for (const s of list) if (s.st === "windup" || s.st === "swing") busy++;
  // Run 515 TAUNT: the hero just fell -> the nearest fighter leans in and yells, the rest react on their own beats
  if (!hero.alive) {
    const fighters = list.filter((s) => s.alerted && !isDead(s) && s.taunt < 0 && FIGHT_STATES.has(s.st));
    if (fighters.length) {
      const hasLead = list.some((s) => s.taunt === 0);
      fighters.sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z));
      fighters.forEach((s, n) => {
        if (n === 0 && !hasLead) startTaunt(s, 0, 0.35);
        else startTaunt(s, 1 + ((Math.abs(s.seed) + n) % 3), 0.25 + n * 0.4 + rnd(s) * 0.3);
      });
    }
  }
  // Run 515: one roll at a time per camp, and a breather after each
  let canRoll = !list.some((s) => !isDead(s) && s.rollAge < 1.8);
  const out: SoldierEvent[][] = [];
  for (const s of list) {
    const ev = stepSoldier(s, dt, views?.get(s) ?? hero, { canAttack: busy < 2 || s.st === "windup" || s.st === "swing", solid, canRoll });
    if (ev.some((e) => e.k === "windup")) busy++;
    if (ev.some((e) => e.k === "roll")) canRoll = false;
    if (ev.some((e) => e.k === "alert" || e.k === "struck")) {
      let n = 0;
      for (const m of list) {
        if (m === s || m.alerted || isDead(m) || m.callT >= 0) continue;
        if (Math.hypot(m.x - s.x, m.z - s.z) > CALL_R) continue;
        m.callT = 0.35 + n * 0.22 + (m.st === "sleep" ? 0.7 : 0);
        n++;
      }
    }
    out.push(ev);
  }
  // keep bodies apart (fighters only; sitters stay on their logs)
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    if (isDead(a) || a.st === "sit" || a.st === "sleep") continue;
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const b = list[j]!;
      if (isDead(b)) continue;
      const ddx = a.x - b.x, ddz = a.z - b.z;
      const dd = Math.hypot(ddx, ddz);
      const min = 1.25;
      if (dd > 1e-4 && dd < min) {
        const push = (min - dd) * 0.5;
        a.x += (ddx / dd) * push;
        a.z += (ddz / dd) * push;
      }
    }
  }
  return out;
}

/** Defeat drop: always a material, sometimes coins / a heart, and (weaponDrop chance) the weapon it carried. */
export function rollSoldierDrop(s: Soldier, u1: number, u2: number): { weapon: FoeWeaponId | null; extra: "heart" | "coin" | null; coins: number } {
  const def = kindOf(s.kind);
  const bonus = s.variant === "golden" ? 0.3 : s.variant === "giant" ? 0.2 : 0;
  const weapon = u1 < def.weaponDrop + s.tier * 0.1 + bonus ? s.weapon : null;
  const extra = u2 < 0.3 ? "heart" : u2 < 0.75 + bonus * 0.5 ? "coin" : null;
  const mulCoins = s.variant === "golden" ? 3 : s.variant === "giant" ? 2 : 1;
  return { weapon, extra, coins: extra === "coin" ? (5 + s.tier * 5) * mulCoins : 0 };
}

/** Run 503 HERO_GEAR: a legendary power (frost, time, thunder, wind, quake) holds a living soldier for a moment. */
export function stunSoldier(s: Soldier, t: number) {
  if (isDead(s) || s.hp <= 0 || s.st === "sit" || s.st === "sleep") return;
  set(s, "stagger", t);
}

/**
 * NUM-45 split-screen: Player 2's sword lands on a camp soldier. Same rules as Player 1's slash in stepSoldier
 * (dodge roll slips under it, a shield in front may block, damage, hit cooldown, knockback + stagger away from the
 * attacker, defeat), but measured from Player 2 (px, pz) and without Player 1's sword wear / sneak / spin.
 * The caller decides reach and once-per-swing (p2SlashHits). Returns the events like stepSoldier.
 */
export function hitSoldierFrom(s: Soldier, px: number, pz: number, dmg: number): SoldierEvent[] {
  const ev: SoldierEvent[] = [];
  if (isDead(s) || s.hitCool > 0) return ev;
  if (s.st === "roll" && s.age < ROLL_S * 0.75) return ev;
  const def = kindOf(s.kind);
  const mul = TIER_MUL[s.tier]!;
  const dx = px - s.x, dz = pz - s.z;
  const d = Math.hypot(dx, dz);
  const fromFront = facingDot(s, px, pz) > 0.35;
  const canBlock = (s.st === "chase" || s.st === "block" || s.st === "backoff" || (s.st === "recover" && s.age > 0.35)) && fromFront && s.blockStreak < 2;
  if (canBlock && rnd(s) < Math.min(0.8, def.block + mul.block)) {
    s.blockStreak++;
    s.hitCool = 0.4;
    set(s, "block", BLOCK_S);
    ev.push({ k: "guard" });
    alert(s, ev);
    return ev;
  }
  s.blockStreak = 0;
  s.hp -= dmg;
  s.hitCool = 0.38;
  s.engaged = true;
  ev.push({ k: "struck", dmg, front: fromFront });
  const was = s.st;
  alert(s, ev);
  if (s.hp <= 0) {
    s.hp = 0;
    set(s, "fall", FALL_S);
    ev.push({ k: "died" });
    return ev;
  }
  if (was !== "swing") {
    const kd = Math.max(0.3, d);
    s.kx = (-dx / kd) * 2.6;
    s.kz = (-dz / kd) * 2.6;
    set(s, "stagger", STAGGER_S);
  }
  return ev;
}
