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
import { kindOf, TIER_MUL, VARIANT_MUL, LEASH_R, CALL_R, SEAT_R, type Camp, type Tier, type Variant, type SoldierKindId } from "./soldierDefs";
import type { FoeWeaponId } from "./foeWeapons";

export type SoldierSt =
  | "sit" | "sleep" | "rise" | "fetch" | "dig" | "hurl" | "chase" | "windup" | "swing" | "recover" | "block" | "stagger" | "home"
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
  aimY: number;
  aimZ: number;
  /** walk cycle distance (m) and current ground speed (m/s), read by the pose */
  stride: number;
  spd: number;
  /** knockback velocity */
  kx: number;
  kz: number;
  /** which way it topples (+1 / -1) */
  fallSide: number;
  /** did this swing already test its hit */
  swung: boolean;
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
  /** extra sword damage (spin, jump slam) */
  power: number;
  /** Run 502: sword damage multiplier (last 10 hits, breaking hit). Undefined = 1. */
  dmgMult?: number;
  spin: boolean;
  alive: boolean;
};

export type SoldierEvent =
  | { k: "alert" }
  | { k: "pickedUp" }
  | { k: "dig" }
  | { k: "throwRock"; tx: number; ty: number; tz: number }
  | { k: "called" }
  | { k: "windup" }
  | { k: "swing" }
  | { k: "hurtHero"; n: number; fromX: number; fromZ: number }
  | { k: "blockedByHero" }
  | { k: "guard" }
  | { k: "struck"; dmg: number }
  | { k: "died" }
  | { k: "crumble" }
  | { k: "gone" }
  | { k: "gaveUp" }
  | { k: "homeAgain" };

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
    aimX: 0, aimY: 0, aimZ: 0,
    laidZ: seat.z - Math.sin(seat.yaw + 0.9) * 1.15 * (camp.variants?.[i] === "giant" ? 1.6 : 1),
    weapon: pool[0]!, seed: Math.floor(seed * 7919 + i * 131) || 1, stride: 0, spd: 0, kx: 0, kz: 0, fallSide: 1, swung: false,
  };
  s.weapon = pool[Math.floor(rnd(s) * pool.length) % pool.length]!;
  s.maxHp = s.hp = Math.round(def.hp * TIER_MUL[tier]!.hp * (s.variant ? VARIANT_MUL[s.variant].hp : 1));
  s.fallSide = rnd(s) < 0.5 ? -1 : 1;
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

/**
 * How fast the awareness meter fills this frame (per second). Sight: straight ahead out to the kind's range
 * (about 20 ft), a slow creep a little past it, a little to the sides, nothing behind. Hearing: radius grows with
 * the hero's noise, crouching shrinks it; behind = slower. Sleepers only hear, and only a little.
 */
export function senseRate(s: Soldier, hero: SoldierHero): number {
  if (!hero.alive) return 0;
  const def = kindOf(s.kind);
  const dx = hero.x - s.x, dz = hero.z - s.z;
  const d = Math.hypot(dx, dz);
  const dot = facingDot(s, hero.x, hero.z);
  const front = dot > 0.34;
  const side = !front && dot > -0.34;
  const asleep = sleeping(s);
  let rate = 0;
  if (!asleep) {
    const sight = def.sight * (hero.crouch ? 0.8 : 1);
    if (front && d < sight) rate += 2.2 * (1.15 - (0.6 * d) / sight);
    else if (front && d < sight * 1.35) rate += 0.45 * (1 - (d - sight) / (0.35 * sight));
    else if (side && d < sight * 0.6) rate += 0.6;
  }
  const hearR = (hero.crouch ? 0.3 : 1) * (1.2 + hero.noise * 7);
  if (d < hearR) {
    let h = 1.1 * (1 - d / hearR) * (0.35 + hero.noise);
    h *= front ? 1 : side ? 0.6 : 0.4;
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
  if (!hero.alive || hero.crouch || hero.los === false || s.calm > 0) return false;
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
  if (s.st === "sit" || s.st === "sleep") set(s, "rise", RISE_S * (s.st === "sleep" ? 1.5 : 1));
  else if (s.st === "home") set(s, "chase");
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
  s.meter = 0;
  s.calm = 4;
  s.lostT = 0;
  s.engaged = false;
  ev.push({ k: "gaveUp" });
  set(s, "home");
}

export type StepCtx = { canAttack: boolean; solid: Solid | null };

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
  s.spd = 0;

  // ---- defeat sequence ----
  if (s.st === "fall") {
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
    const canBlock =
      (s.st === "chase" || s.st === "block" || (s.st === "recover" && s.age > 0.35)) && fromFront && s.blockStreak < 2 && !hero.spin;
    if (canBlock && rnd(s) < Math.min(0.8, (def.block + mul.block) * (arrow ? 1.4 : 1))) {
      s.blockStreak++;
      s.hitCool = 0.4;
      set(s, "block", BLOCK_S);
      ev.push({ k: "guard" });
      alert(s, ev);
      return;
    }
    s.blockStreak = 0;
    s.hp -= dmg;
    s.hitCool = 0.38;
    s.engaged = true;
    ev.push({ k: "struck", dmg });
    const was = s.st;
    alert(s, ev);
    if (s.hp <= 0) {
      s.hp = 0;
      set(s, "fall", FALL_S);
      ev.push({ k: "died" });
      return;
    }
    if (was !== "swing") {
      const kd = Math.max(0.3, d);
      s.kx = (-dx / kd) * 2.6;
      s.kz = (-dz / kd) * 2.6;
      set(s, "stagger", STAGGER_S);
    }
  };
  if (s.hitCool <= 0 && hero.slash && Math.hypot(hero.slash.x - s.x, hero.slash.z - s.z) < hero.slash.r + def.r * soldierScale(s)) {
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
        if (r > 0) s.meter = Math.min(1, s.meter + r * dt);
        else s.meter = Math.max(0, s.meter - 0.3 * dt);
        if (s.meter >= 1) alert(s, ev);
      }
    }
  }

  // ---- leash: led too far from camp, or lost the hero ----
  const fromCamp = Math.hypot(s.x - s.campX, s.z - s.campZ);
  const heroFromCamp = Math.hypot(hero.x - s.campX, hero.z - s.campZ);
  const fighting = s.st === "chase" || s.st === "windup" || s.st === "dig" || s.st === "hurl" || s.st === "fetch" || s.st === "recover" || s.st === "block" || s.st === "stagger";
  if (s.alerted && fighting) {
    if (d > 16) s.lostT += dt;
    else s.lostT = 0;
    if (!hero.alive || fromCamp > LEASH_R || heroFromCamp > LEASH_R + 8 || s.lostT > 4) {
      giveUp(s, ev);
    }
  }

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
      turnTo(s, toHero, 4, dt);
      if (s.t <= 0) set(s, s.laid ? "fetch" : "chase");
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
      // Run 483 ROCK_THROW: unarmed, or the hero is up high out of melee reach -> dig up a rock and throw it
      const needsRock = !s.armed || hero.y > HIGH_Y;
      if (needsRock && hero.alive && s.atkCd <= 0 && d > 2.2 && d < ROCK_RANGE && (ctx.canAttack || !s.armed)) {
        set(s, "dig", DIG_S);
        ev.push({ k: "dig" });
        break;
      }
      // two attackers at a time; the rest hang back with shields up
      const reach = vReach(s, def.reach);
      const want = ctx.canAttack ? reach * 0.78 : reach + 1.4;
      turnTo(s, toHero, 6, dt);
      if (d > want + 0.15) {
        const sp = (d > want + 3 ? def.run : def.run * 0.55) * vSpeed(s);
        const m = Math.min(sp * dt, d - want);
        s.spd = moveBy(s, (dx / d) * m, (dz / d) * m, ctx.solid) / Math.max(dt, 1e-4);
      } else if (d < want - 0.5 && !ctx.canAttack) {
        s.spd = moveBy(s, (-dx / d) * def.walk * vSpeed(s) * dt, (-dz / d) * def.walk * vSpeed(s) * dt, ctx.solid) / Math.max(dt, 1e-4);
      }
      if (ctx.canAttack && d < reach + 0.3 && s.atkCd <= 0 && hero.alive) {
        set(s, "windup", 0.62 * mul.windup * (s.variant ? VARIANT_MUL[s.variant].windup : 1));
        ev.push({ k: "windup" });
      }
      break;
    }
    case "windup": {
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
        set(s, "recover", RECOVER_S);
        s.atkCd = 1.0 + rnd(s) * 1.3;
      }
      break;
    }
    case "recover":
    case "block":
    case "stagger": {
      if (s.st !== "stagger") turnTo(s, toHero, 3, dt);
      if (s.t <= 0) set(s, "chase");
      break;
    }
    case "home": {
      const hx = s.seatX - s.x, hz = s.seatZ - s.z;
      const hd = Math.hypot(hx, hz);
      if (hd < 0.25) {
        s.x = s.seatX;
        s.z = s.seatZ;
        s.hp = s.maxHp;
        s.meter = 0;
        set(s, s.sleeper ? "sleep" : "sit");
        if (s.lays && s.armed) s.laid = true; // lays it down again beside its seat
        ev.push({ k: "homeAgain" });
        break;
      }
      turnTo(s, Math.atan2(hx, hz), 4, dt);
      const m = Math.min(def.walk * vSpeed(s) * 1.3 * dt, hd);
      s.spd = moveBy(s, (hx / hd) * m, (hz / hd) * m, null) / Math.max(dt, 1e-4);
      s.hp = Math.min(s.maxHp, s.hp + dt * 0.5);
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
  const out: SoldierEvent[][] = [];
  for (const s of list) {
    const ev = stepSoldier(s, dt, views?.get(s) ?? hero, { canAttack: busy < 2 || s.st === "windup" || s.st === "swing", solid });
    if (ev.some((e) => e.k === "windup")) busy++;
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
