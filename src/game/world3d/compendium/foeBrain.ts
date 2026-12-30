/**
 * Run 177 COMPENDIUM: pure state machines for the compendium foes (no three.js; tested in
 * scripts/compendium-foes.test.mjs). One step per frame per foe; the component turns the returned events into
 * hearts, sounds, poofs and drops.
 *
 * Every foe walks the same states so each species has idle / move / attack / hit / defeat animation:
 *   idle -> move (noticed you) -> windup -> attack -> recover -> move ...      hit (flinch), stun (dizzy), defeat
 * OoT-like weaknesses (per ai):
 *   charger (Tuskrump)  front hits glance off its tusks unless it is dizzy / recovering; a shield block or
 *                       running into you stops the charge; blocked = dizzy for 1.8 s (double damage).
 *   flyer (wings)       one hit anywhere; only reachable while it swoops low.
 *   brute (Grubgob)     shield its club swing and it wobbles (stun, double damage); open while it recovers.
 *   biter (Snapvine)    the head is guarded while coiled; cut it while it is stretched out after a bite (x2).
 *   hopper (Hopplegs)   can't be hit in the air; strike while it is landed.
 *   archer              keeps range and looses a shieldable shot; close the gap between volleys.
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
import { SPECIES, type Species, type SpeciesId } from "./foeDefs";

export type FoeSt = "idle" | "move" | "windup" | "attack" | "recover" | "hit" | "stun" | "defeat" | "gone";

export type Foe = {
  id: string;
  sp: SpeciesId;
  x: number;
  z: number;
  /** height above ground (flyers, hoppers). */
  y: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  hp: number;
  st: FoeSt;
  /** time left in the current timed state */
  t: number;
  /** time spent in the current state */
  age: number;
  clock: number;
  /** attack direction (unit) */
  ax: number;
  az: number;
  /** hop start/end (hoppers) */
  sx: number;
  sz: number;
  ex: number;
  ez: number;
  /** seconds before this foe can be struck again (one hit per swing) */
  hitCool: number;
  /** seconds before it can hurt the hero again */
  hurtCool: number;
  /** wander target */
  wx: number;
  wz: number;
  seed: number;
  /** 0..1 head/neck reach (biter), squash (hopper), club raise (brute) — read by the model */
  pose: number;
  noticed: boolean;
  /** NUM-111: wizards (Hexrobe / Duskmage) hop: seconds left in the current hop, its length, height and direction */
  hopT?: number;
  hopS?: number;
  hopH?: number;
  hopDx?: number;
  hopDz?: number;
  /** NUM-111: seconds until the next lively hop while moving */
  hopCd?: number;
};

export type HeroIn = {
  x: number;
  z: number;
  /** hero feet height above the local ground */
  y: number;
  /** a raised shield facing this foe */
  shieldBlocks: boolean;
  /** the sword's live slash circle this frame, if any */
  slash: { x: number; z: number; r: number } | null;
  /** a slingshot seed / arrow hit this foe this frame */
  shot: boolean;
  /** extra sword damage (spin, charged) */
  power: number;
  /** NUM-233: id of the current hero melee attack. */
  meleeId?: number;
};

export type FoeEvent =
  | { k: "hurtHero"; n: number; fromX: number; fromZ: number; chill?: boolean }
  | { k: "blocked" }
  | { k: "struck"; dmg: number; glance: boolean; armorFront?: boolean }
  | { k: "defeated" }
  | { k: "noticed" }
  | { k: "attack" }
  /** NUM-111: a wizard hopped (CompendiumFoes plays a soft boing) */
  | { k: "hop" };

export type Solid = (x: number, z: number) => { x: number; z: number } | null;

function rnd(f: Foe) {
  let s = f.seed | 0 || 1;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  f.seed = s;
  return ((s >>> 0) % 10000) / 10000;
}

/** NUM-111 (Kal, Dec 21): the wizards are jumpy. */
export const isWizard = (sp: SpeciesId) => sp === "hexrobe" || sp === "duskmage";
export const WIZARD_HOP_S = 0.42;

function startWizardHop(f: Foe, dx: number, dz: number, h: number, ev: FoeEvent[]) {
  const l = Math.hypot(dx, dz) || 1;
  f.hopS = WIZARD_HOP_S;
  f.hopT = WIZARD_HOP_S;
  f.hopH = h;
  f.hopDx = dx / l;
  f.hopDz = dz / l;
  ev.push({ k: "hop" });
}

/** Advance a wizard's hop arc; returns true while airborne. */
function stepWizardHop(f: Foe, dt: number, solid: Solid | null): boolean {
  if ((f.hopT ?? 0) <= 0) return false;
  f.hopT = Math.max(0, (f.hopT ?? 0) - dt);
  const u = 1 - (f.hopT ?? 0) / (f.hopS || WIZARD_HOP_S);
  f.y = Math.sin(Math.min(1, u) * Math.PI) * (f.hopH ?? 0.8);
  moveBy(f, (f.hopDx ?? 0) * 4.2 * dt, (f.hopDz ?? 0) * 4.2 * dt, solid);
  if ((f.hopT ?? 0) <= 0) f.y = 0;
  return true;
}

export function makeFoe(id: string, sp: SpeciesId, x: number, z: number, seed = 1): Foe {
  const def = SPECIES[sp];
  return {
    id, sp, x, z, y: def.ai === "flyer" ? 2.4 : 0, yaw: seed * 1.7, homeX: x, homeZ: z, hp: def.hp, st: "idle",
    t: 1 + (seed % 3), age: 0, clock: seed, ax: 0, az: 1, sx: x, sz: z, ex: x, ez: z, hitCool: 0, hurtCool: 0,
    wx: x, wz: z, seed: Math.floor(seed * 7919) || 1, pose: 0, noticed: false,
  };
}

function set(f: Foe, st: FoeSt, t: number) {
  f.st = st;
  f.t = t;
  f.age = 0;
}

function turnTo(f: Foe, want: number, k: number, dt: number) {
  let d = want - f.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  f.yaw += d * Math.min(1, dt * k);
}

function moveBy(f: Foe, dx: number, dz: number, solid: Solid | null): boolean {
  let x = f.x + dx;
  let z = f.z + dz;
  const p = solid ? solid(x, z) : null;
  if (p) {
    x = p.x;
    z = p.z;
  }
  const pushed = Math.hypot(x - (f.x + dx), z - (f.z + dz)) > 0.02;
  f.x = x;
  f.z = z;
  return pushed;
}

/** Leash: foes never stray more than this from home (they give up and walk back). */
export const LEASH = 26;

/** Is the hero in front of the foe (within ~70 deg of its facing)? forward = (sin yaw, cos yaw). */
export function inFront(f: Foe, hx: number, hz: number, cos = 0.34) {
  const dx = hx - f.x;
  const dz = hz - f.z;
  const d = Math.hypot(dx, dz) || 1;
  return (Math.sin(f.yaw) * dx + Math.cos(f.yaw) * dz) / d > cos;
}

/** Can a hit land right now, and for how much? (OoT weakness rules, see the header.) */
export function hitRule(f: Foe, def: Species, hero: HeroIn): { ok: boolean; mult: number } {
  const open = f.st === "stun" || f.st === "recover";
  // Gloomknight: front armour until half HP is chipped off; always open from behind
  if (f.sp === "gloomknight" || f.sp === "ironhulk") {
    const plates = f.hp > def.hp * 0.5;
    if (plates && !open && inFront(f, hero.x, hero.z, 0.35)) return { ok: false, mult: 1 };
    return { ok: true, mult: open || !inFront(f, hero.x, hero.z, 0.2) ? 2 : 1 };
  }
  if (f.sp === "whirlgust" && !hero.shot && f.st !== "recover" && f.st !== "stun" && f.st !== "hit") return { ok: false, mult: 1 }; // sword only when the funnel thins
  if (def.guard && !open && inFront(f, hero.x, hero.z, 0.5)) return { ok: false, mult: 1 };
  switch (def.ai) {
    case "charger":
      if (open) return { ok: true, mult: f.st === "stun" ? 2 : 1 };
      return { ok: !inFront(f, hero.x, hero.z, 0.5), mult: 1 };
    case "flyer":
      return { ok: f.y < 2.1, mult: 1 };
    case "brute":
      return { ok: true, mult: f.st === "stun" ? 2 : 1 };
    case "biter":
      if (f.st === "recover" || f.st === "stun") return { ok: true, mult: 2 };
      return { ok: f.st !== "windup", mult: 1 };
    case "hopper":
      return { ok: f.y < 0.6, mult: open ? 2 : 1 };
    case "archer":
      return { ok: true, mult: f.st === "stun" || f.st === "recover" ? 2 : 1 };
  }
}

/**
 * NUM-45 Run 546: a second hero's sword (Player 2 in split screen) striking this foe. The same hit rules as the hit
 * block in stepFoe (reach, flyer height, hitRule glances, damage, defeat, knockback away from the striker, flinch),
 * without stepping the foe's AI (stepFoe already did that this frame). Not used in 1-player.
 */
export function hitFoeFrom(f: Foe, hero: HeroIn, solid: Solid | null): FoeEvent[] {
  const ev: FoeEvent[] = [];
  const def = SPECIES[f.sp];
  if (f.st === "gone" || f.st === "defeat" || f.st === "hit" || f.hitCool > 0) return ev;
  const s = hero.slash;
  if (!s) return ev;
  const reach = Math.hypot(s.x - f.x, s.z - f.z) < s.r * 0.6 + def.r * def.scale && (def.ai !== "flyer" || f.y < 2.1);
  if (!reach) return ev;
  f.hitCool = 0.32;
  const rule = hitRule(f, def, hero);
  if (!rule.ok) {
    ev.push({ k: "struck", dmg: 0, glance: true });
    if (def.ai === "charger" && f.st === "idle") {
      set(f, "windup", 0.5);
      f.noticed = true;
    }
    return ev;
  }
  const dmg = Math.max(1, Math.round(rule.mult * (1 + hero.power)));
  const hpBefore = f.hp;
  f.hp -= dmg;
  // NUM-177: remember whether this hit met intact frontal metal armor (before damage).
  const before = hpBefore;
  const open = f.st === "stun" || f.st === "recover";
  const armorFront = !open && inFront(f, hero.x, hero.z, 0.35) &&
    (f.sp === "ironback" || ((f.sp === "gloomknight" || f.sp === "ironhulk") && before > def.hp * 0.5));
  ev.push(armorFront ? { k: "struck", dmg, glance: false, armorFront: true } : { k: "struck", dmg, glance: false });
  f.noticed = true;
  if (f.hp <= 0) {
    set(f, "defeat", 0.6);
    ev.push({ k: "defeated" });
    return ev;
  }
  const dx = hero.x - f.x;
  const dz = hero.z - f.z;
  const d = Math.hypot(dx, dz);
  const kb = def.ai === "biter" ? 0 : 0.9;
  if (d > 0.01 && kb) moveBy(f, (-dx / d) * kb, (-dz / d) * kb, solid);
  set(f, "hit", def.ai === "charger" ? 0.35 : 0.42);
  return ev;
}

export function stepFoe(f: Foe, dt: number, hero: HeroIn | null, solid: Solid | null): FoeEvent[] {
  const ev: FoeEvent[] = [];
  const def = SPECIES[f.sp];
  f.clock += dt;
  f.age += dt;
  f.t -= dt;
  f.hitCool = Math.max(0, f.hitCool - dt);
  f.hurtCool = Math.max(0, f.hurtCool - dt);
  const wizard = isWizard(f.sp);
  if (wizard) {
    f.hopCd = Math.max(0, (f.hopCd ?? 0.6 + (f.seed % 7) * 0.1) - dt);
    if (f.st !== "gone" && f.st !== "defeat" && f.st !== "hit" && f.st !== "stun") stepWizardHop(f, dt, solid);
    else if ((f.hopT ?? 0) > 0) { f.hopT = 0; f.y = 0; }
  }
  if (f.st === "gone") return ev;
  if (f.st === "defeat") {
    f.pose = Math.min(1, f.age / 0.6);
    if (def.ai === "flyer") f.y = Math.max(0.3, f.y - dt * 4);
    if (def.ai === "hopper") f.y = Math.max(0, f.y - dt * 6);
    if (f.t <= 0) set(f, "gone", 0);
    return ev;
  }
  const dx = hero ? hero.x - f.x : 0;
  const dz = hero ? hero.z - f.z : 0;
  const d = hero ? Math.hypot(dx, dz) : 1e9;
  const home = Math.hypot(f.x - f.homeX, f.z - f.homeZ);

  // --- getting hit (sword slash circle or a shot) ---
  const meleeReady = hero && sameMeleeHit(f, hero.meleeId) ? false :
    (f.hitCool <= 0 && f.st !== "hit") || Boolean(hero && f.hitCool > 0 && newMeleeHit(f, hero.meleeId));
  if (hero && meleeReady) {
    const s = hero.slash;
    const reach = s ? Math.hypot(s.x - f.x, s.z - f.z) < s.r * 0.6 + def.r * def.scale && (def.ai !== "flyer" || f.y < 2.1) : false;
    if (reach || hero.shot) {
      f.hitCool = 0.32;
      markMeleeHit(f, reach ? hero.meleeId : undefined);
      const rule = hitRule(f, def, hero);
      if (!rule.ok && !hero.shot) {
        ev.push({ k: "struck", dmg: 0, glance: true });
        if (def.ai === "charger" && f.st === "idle") {
          set(f, "windup", 0.5);
          f.noticed = true;
        }
      } else {
        const dmg = Math.max(1, Math.round(rule.mult * (1 + hero.power)));
        const hpBefore = f.hp;
        f.hp -= dmg;
        // NUM-177: remember whether this hit met intact frontal metal armor (before damage).
        const before = hpBefore;
        const open = f.st === "stun" || f.st === "recover";
        const armorFront = !open && inFront(f, hero.x, hero.z, 0.35) &&
          (f.sp === "ironback" || ((f.sp === "gloomknight" || f.sp === "ironhulk") && before > def.hp * 0.5));
        ev.push(armorFront ? { k: "struck", dmg, glance: false, armorFront: true } : { k: "struck", dmg, glance: false });
        f.noticed = true;
        if (f.hp <= 0) {
          set(f, "defeat", 0.6);
          ev.push({ k: "defeated" });
          return ev;
        }
        // knock back a little, away from the hero
        const kb = def.ai === "biter" ? 0 : 0.9;
        if (d > 0.01 && kb) moveBy(f, (-dx / d) * kb, (-dz / d) * kb, solid);
        set(f, "hit", def.ai === "charger" ? 0.35 : 0.42);
        return ev;
      }
    }
  }

  const notice = Boolean(hero) && d < def.sight;
  switch (f.st) {
    case "idle":
    case "move": {
      if (notice && !f.noticed) {
        f.noticed = true;
        ev.push({ k: "noticed" });
      }
      if (hero && f.noticed && d > def.sight * 1.8) f.noticed = false;
      if (home > LEASH) f.noticed = false;
      if (f.noticed && hero) {
        aiChase(f, def, dt, dx, dz, d, hero, solid, ev);
      } else {
        aiCalm(f, def, dt, solid);
      }
      break;
    }
    case "windup":
      aiWindup(f, def, dt, dx, dz, d, hero, ev);
      break;
    case "attack":
      aiAttack(f, def, dt, dx, dz, d, hero, solid, ev);
      break;
    case "recover":
    case "hit":
    case "stun":
      if (def.ai === "flyer") f.y = Math.min(2.4, f.y + dt * 1.6);
      if (def.ai === "hopper") f.y = Math.max(0, f.y - dt * 6);
      f.pose = Math.max(0, f.pose - dt * (f.st === "recover" && def.ai === "biter" ? 0.5 : 2.5));
      if (f.st === "recover" && def.ai === "flyer" && hero && d > 0.01) moveBy(f, (-dx / d) * def.speed * 0.6 * dt, (-dz / d) * def.speed * 0.6 * dt, solid);
      if (f.t <= 0) {
        // NUM-111: wizards dodge away between casts: an agile hop back or sideways as they recover
        if (wizard && f.st === "recover" && hero && d > 0.01) {
          const side = rnd(f) < 0.5 ? -1 : 1;
          const ux = dx / d, uz = dz / d;
          const back = rnd(f) < 0.55 ? 0.8 : 0.15;
          startWizardHop(f, -ux * back + uz * side, -uz * back - ux * side, 0.95, ev);
          f.hopCd = 0.9;
        }
        set(f, "move", 0.5);
      }
      break;
  }
  // NUM-111: lively hops while moving (wandering or keeping range)
  if (wizard && f.st === "move" && (f.hopT ?? 0) <= 0 && (f.hopCd ?? 0) <= 0) {
    const mx = Math.sin(f.yaw), mz = Math.cos(f.yaw);
    const side = rnd(f) < 0.5 ? -0.35 : 0.35;
    startWizardHop(f, mx + mz * side, mz - mx * side, 0.75, ev);
    f.hopCd = 0.75 + rnd(f) * 0.7;
  }
  return ev;
}

function aiCalm(f: Foe, def: Species, dt: number, solid: Solid | null) {
  f.pose = Math.max(0, f.pose - dt * 2);
  if (def.ai === "biter" && def.speed <= 0) {
    f.st = "idle";
    return;
  }
  if (def.ai === "flyer") f.y += (2.4 + Math.sin(f.clock * 1.3) * 0.25 - f.y) * Math.min(1, dt * 2);
  if (def.ai === "hopper") f.y = Math.max(0, f.y - dt * 6);
  if (f.t <= 0) {
    if (f.st === "idle") {
      const a = rnd(f) * Math.PI * 2;
      const r = 2 + rnd(f) * 5;
      f.wx = f.homeX + Math.cos(a) * r;
      f.wz = f.homeZ + Math.sin(a) * r;
      set(f, "move", 3 + rnd(f) * 2);
    } else set(f, "idle", 1.5 + rnd(f) * 2.5);
  }
  if (f.st === "move") {
    const wx = f.wx - f.x;
    const wz = f.wz - f.z;
    const wd = Math.hypot(wx, wz);
    if (wd < 0.4) set(f, "idle", 1.5 + rnd(f) * 2);
    else {
      turnTo(f, Math.atan2(wx, wz), 4, dt);
      const sp = def.ai === "hopper" ? 0.9 : def.ai === "flyer" ? 1.6 : def.ai === "charger" ? 0.9 : 0.8;
      if (moveBy(f, Math.sin(f.yaw) * sp * dt, Math.cos(f.yaw) * sp * dt, solid)) set(f, "idle", 1);
    }
  }
}

function aiChase(f: Foe, def: Species, dt: number, dx: number, dz: number, d: number, hero: HeroIn, solid: Solid | null, ev: FoeEvent[]) {
  const want = Math.atan2(dx, dz);
  f.st = "move";
  switch (def.ai) {
    case "charger": {
      turnTo(f, want, 5, dt);
      // keep some room, then paw the ground and charge
      if (d > 4 && d < def.sight) {
        set(f, "windup", 0.85);
        ev.push({ k: "attack" });
      } else if (d <= 4) moveBy(f, (-dx / d) * 2.2 * dt, (-dz / d) * 2.2 * dt, solid); // back off to charge room
      break;
    }
    case "flyer": {
      turnTo(f, want, 6, dt);
      f.y += (1.9 + Math.sin(f.clock * 5) * 0.2 - f.y) * Math.min(1, dt * 2.5);
      const wob = Math.sin(f.clock * 2.3) * 0.6;
      if (d > 2.6) moveBy(f, ((dx / d) * def.speed + Math.cos(want) * wob) * dt, ((dz / d) * def.speed - Math.sin(want) * wob) * dt, solid);
      else {
        set(f, "windup", 0.3);
        ev.push({ k: "attack" });
      }
      break;
    }
    case "brute": {
      turnTo(f, want, 5, dt);
      if (d > 2.1) moveBy(f, Math.sin(f.yaw) * def.speed * dt, Math.cos(f.yaw) * def.speed * dt, solid);
      else {
        set(f, "windup", 0.65);
        ev.push({ k: "attack" });
      }
      break;
    }
    case "biter": {
      turnTo(f, want, def.speed > 0 ? 5 : 3, dt);
      f.st = "idle";
      // rooted biters strike anything in reach; a slithering one (Hisslet) closes in first, then rears up
      const reach = def.speed > 0 ? 3.2 : def.sight;
      if (def.speed > 0 && d > reach) {
        f.st = "move";
        moveBy(f, (dx / d) * def.speed * dt, (dz / d) * def.speed * dt, solid);
      } else if (d < reach && f.hurtCool <= 0) {
        set(f, "windup", 0.55);
        ev.push({ k: "attack" });
      }
      break;
    }
    case "hopper": {
      turnTo(f, want, 6, dt);
      if (f.t <= 0) {
        set(f, "windup", 0.38);
        ev.push({ k: "attack" });
      }
      break;
    }
    case "archer": {
      turnTo(f, want, 6, dt);
      // keep a shooting lane: back off if the hero is too close, close in if too far
      if (d < 5.5) moveBy(f, (-dx / d) * def.speed * 1.1 * dt, (-dz / d) * def.speed * 1.1 * dt, solid);
      else if (d > 11) moveBy(f, (dx / d) * def.speed * dt, (dz / d) * def.speed * dt, solid);
      else if (f.hurtCool <= 0) {
        set(f, "windup", 0.55);
        ev.push({ k: "attack" });
      }
      break;
    }
  }
}

function aiWindup(f: Foe, def: Species, dt: number, dx: number, dz: number, d: number, hero: HeroIn | null, ev: FoeEvent[]) {
  if (hero) turnTo(f, Math.atan2(dx, dz), def.ai === "charger" ? 4 : 8, dt);
  f.pose = Math.min(1, f.age / Math.max(0.1, f.age + f.t));
  if (f.t > 0) return;
  f.ax = Math.sin(f.yaw);
  f.az = Math.cos(f.yaw);
  if (def.ai === "hopper") {
    const reach = def.speed * 0.85;
    const hd = Math.min(reach, Math.max(1.2, d));
    f.sx = f.x;
    f.sz = f.z;
    f.ex = f.x + f.ax * hd;
    f.ez = f.z + f.az * hd;
    set(f, "attack", 0.7);
  } else if (def.ai === "charger") set(f, "attack", 1.7);
  else if (def.ai === "brute") set(f, "attack", 0.28);
  else if (def.ai === "biter") set(f, "attack", 0.32);
  else if (def.ai === "archer") set(f, "attack", 0.35);
  else set(f, "attack", 0.65);
  ev.push({ k: "attack" });
}

function contact(f: Foe, def: Species, hero: HeroIn, ev: FoeEvent[], n = def.dmg) {
  if (f.hurtCool > 0) return false;
  f.hurtCool = 1.1;
  if (hero.shieldBlocks) {
    ev.push({ k: "blocked" });
    return true;
  }
  ev.push({ k: "hurtHero", n, fromX: f.x, fromZ: f.z, chill: f.sp === "frostwing" });
  return true;
}

function aiAttack(f: Foe, def: Species, dt: number, dx: number, dz: number, d: number, hero: HeroIn | null, solid: Solid | null, ev: FoeEvent[]) {
  switch (def.ai) {
    case "charger": {
      const pushed = moveBy(f, f.ax * def.speed * dt, f.az * def.speed * dt, solid);
      f.pose = 1;
      if (hero && d < def.r + 0.7 && hero.y < 1.2) {
        const blocked = hero.shieldBlocks;
        contact(f, def, hero, ev);
        set(f, blocked ? "stun" : "recover", blocked ? 1.8 : 1.0);
        return;
      }
      if (pushed) {
        set(f, "stun", 1.5); // rammed a wall / rock: dizzy
        return;
      }
      if (f.t <= 0) set(f, "recover", 0.9);
      break;
    }
    case "flyer": {
      // swoop: dive down through the hero and out the other side
      const u = 1 - Math.max(0, f.t) / 0.65;
      f.y = 1.9 - Math.sin(u * Math.PI) * 1.05;
      moveBy(f, f.ax * def.speed * 1.6 * dt, f.az * def.speed * 1.6 * dt, solid);
      if (hero && d < def.r + 0.55 && f.y < 1.6) {
        contact(f, def, hero, ev);
      }
      if (f.t <= 0) set(f, "recover", 1.1);
      break;
    }
    case "brute": {
      f.pose = 1;
      if (f.age >= 0.1 && f.age - dt < 0.1 && hero && d < 2.7 && inFront(f, hero.x, hero.z, 0.2)) {
        const blocked = hero.shieldBlocks;
        contact(f, def, hero, ev);
        if (blocked) {
          set(f, "stun", 1.3);
          return;
        }
      }
      if (f.t <= 0) set(f, "recover", 0.85);
      break;
    }
    case "biter": {
      f.pose = Math.min(1, f.age / 0.12);
      if (f.age >= 0.1 && f.age - dt < 0.1 && hero && d < 3.4 && inFront(f, hero.x, hero.z, 0.5)) {
        const blocked = hero.shieldBlocks;
        contact(f, def, hero, ev);
        if (blocked) {
          set(f, "stun", 1.4);
          return;
        }
      }
      if (f.t <= 0) {
        set(f, "recover", 1.1);
        f.hurtCool = Math.max(f.hurtCool, 1.6);
      }
      break;
    }
    case "hopper": {
      const u = Math.min(1, 1 - Math.max(0, f.t) / 0.7);
      const nx = f.sx + (f.ex - f.sx) * u;
      const nz = f.sz + (f.ez - f.sz) * u;
      moveBy(f, nx - f.x, nz - f.z, solid);
      f.y = Math.sin(u * Math.PI) * (f.sp === "emberhop" ? 2.6 : 2.0);
      f.pose = 0;
      if (f.t <= 0) {
        f.y = 0;
        if (hero && d < def.r + 0.8 && hero.y < 1) contact(f, def, hero, ev);
        set(f, "recover", 0.75);
        f.pose = 1; // squash on landing
      }
      break;
    }
    case "archer": {
      f.pose = 1;
      // loosed arrow: a ranged shieldable hit if the hero is in front within bow range
      if (f.age >= 0.12 && f.age - dt < 0.12 && hero && d < 14 && inFront(f, hero.x, hero.z, 0.55) && hero.y < 2.2) {
        const blocked = hero.shieldBlocks;
        contact(f, def, hero, ev);
        if (blocked) {
          set(f, "stun", 0.9);
          return;
        }
      }
      if (f.t <= 0) set(f, "recover", 1.1);
      break;
    }
  }
}

export type DropRoll = { kind: "coin" | "heart" | "seed" | "arrow"; n: number } | null;
/** One weighted roll on the species drop table; `u` in [0,1). */
export function rollDrop(sp: SpeciesId, u: number): DropRoll {
  const tab = SPECIES[sp].drops;
  const tot = tab.reduce((s, r) => s + r[2], 0);
  let acc = 0;
  for (const [kind, n, w] of tab) {
    acc += w / tot;
    if (u < acc) return kind === "none" ? null : { kind, n };
  }
  const last = tab[tab.length - 1]!;
  return last[0] === "none" ? null : { kind: last[0], n: last[1] };
}
