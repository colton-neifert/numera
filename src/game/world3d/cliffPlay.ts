import { live } from "./live";
import { sampleH } from "./lush/grid";
import { heroStam, tickHeroStamina } from "./staminaPlay";
import { spend } from "../stamina";
import { sfx } from "../audio";
import { CLIMB_PUSH_MIN, CLIMB_PUSH_S, CLIMB_REGRAB_S, CLIFF_UP, cliffCost, cliffLean, cliffPose, leapCost, startCliff, stepCliff, type Cliff } from "./cliffClimb";
import { ledgeInReach, ledgeLocal } from "./restLedgeRules";
import { heightAt, ROCKS, rockGone, rockHeight, rockRadius, treeSolids, treeBranchTop, pineClimbTop, BRANCH_IN, BRANCH_OUT, WOW_CART, type SolidTree } from "./field";
import { BREAKABLES, breakableGone } from "./breakables";
import { allFenceRuns, FENCES_DRAWN } from "./village";
import { OAK_SIGN } from "./oakHill";
import { wallSolidTop } from "./wallSolids";
import { HOUSES, houseLive, houseSize, roofAt, roofLift } from "./house";
import { roofEdgeNear, roofShapeOf, roofSurfaceAt, roofUnderAt, roofUnderDepth, toLocal, type RoofHouse } from "./roofEdge";
import { createMantle, createMantlePose, dropMantle, startMantle, stepMantle, MANTLE_T } from "./roofMantle";
import { scatterById, scatterFace, scatterWallDistance } from "./oakScatter";
import { customWallDistance, customWallFace } from "./customRoofs";
import { DRAIN_HANG, DRAIN_PER_M } from "./cliffClimb";

/**
 * Run 419 CLIMB_ANYTHING glue: the hero controller calls maybeStartCliff when the Field ground ahead is too steep to
 * walk (WorldCanvas `steep`) and tickCliff every frame while live.climbing === "cliff". Rules in cliffClimb.ts.
 */
let cliff: Cliff | null = null;
/** Run 437 CLIMB_SOLIDS: a climb up a solid that is not terrain (house wall, rock, tree trunk, fence, prop). */
type Solid = {
  ux: number;
  uz: number;
  top: number;
  kind: "house" | "tree" | "rock" | "fence" | "prop" | "wall";
  baseY: number;
  /** Rain: metres climbed since the last slip, the limit before the next one, and the slide that is running. */
  wet: number;
  wetLimit: number;
  slideT: number;
  tick: number;
  /** Run 487 SOLID_LUNGE: a climb-jump in progress (seconds in), or 0. */
  leapT: number;
  /** NUM-89 TREE_CLIMB: the trunk being climbed (its real height and branch ring). */
  tree?: SolidTree | null;
  /** NUM-135 PINE_CLIMB: at the top of a pine, holding on and leaning out (costs no stamina). */
  pineTop?: boolean;
  /** NUM-206: the house whose wall he is climbing (roof pull-up). */
  house?: RoofHouse | null;
};
/** NUM-135: lean back, away from the trunk (root pitch = -(0.2 + lean*0.7)). */
const PINE_TOP_LEAN = -0.8;
let solid: Solid | null = null;
/** Run 487 SOLID_LUNGE: the climb-jump on a wall / trunk / rock lifts him this far over LUNGE_T seconds. */
const LUNGE_UP = 1.35;
const LUNGE_T = 0.38;
/** Run 487 ROOF_TOPOUT: his hands reach this far above his feet; at a house eave that is when he pulls up onto the roof. */
const EAVE_REACH = 1.35;
/** Run 487 ROCK_SIZE: a field boulder must be at least this tall (m) to climb; lower ones he steps or mantles onto. */
const ROCK_CLIMB_MIN = 1.4;
/** Run 447 SOLID_POSE: his body origin hangs this far off a house wall / trunk / rock face (his chest a hand's width off it). */
const SOLID_GAP = 0.36;
/** Run 447: a house wall is vertical, so only a slight lean in (cliffLean -> root pitch 0.2 + lean*0.7, about 0.1 rad). */
const SOLID_LEAN = -0.14;
let solidPush = 0;
// Run 514 NUM-82 (Kal: "climb every single wall"): every house wall climbs now (was: keeps, jails, shrines, eateries,
// the tree house and his own house refused). The door side still stays an entrance, not a wall.
const NO_CLIMB_HOUSE = new Set<string>();
/** Rain: a face is too wet to hold for long. He climbs this far (min..max metres), then slips back down a bit. */
const WET_MIN = 0.9;
const WET_VAR = 0.8;
const SLIDE_T = 0.5;
const SLIDE_V = 2.1;
let wetRise = 0;
let wetLimit = WET_MIN + WET_VAR * 0.5;
let push = 0;
let startY = 0;
export type ClimbFallInfo = { topY: number; ux: number; uz: number; isTerrain: boolean };
let lastFall: ClimbFallInfo | null = null;
export function consumeLastClimbFall(): ClimbFallInfo | null {
  const f = lastFall;
  lastFall = null;
  return f;
}
const H = (x: number, z: number) => sampleH(x, z);

export function cliffNow() {
  return cliff;
}

function stamLeft() {
  return heroStam.cur + heroStam.bonus;
}

function place() {
  if (!cliff) return;
  const p = cliffPose(H, cliff);
  live.x = p.x;
  live.z = p.z;
  live.y = p.y;
  live.yaw = p.yaw;
  live.cliffLean = cliffLean(cliff);
}

function end() {
  mantleOn = false;
  mantle.active = false;
  mantleHouse = null;
  cliff = null;
  solid = null;
  live.solidWall = null;
  live.pineTop = null;
  live.climbing = null;
  live.climbCool = CLIMB_REGRAB_S;
  live.climbV = 0;
  live.cliffLean = 0;
  live.cliffLeap = 0;
  live.speed = 0;
  live.vx = 0;
}

/** Pushing into a too-steep face for a moment grabs on (if there is stamina to climb with). */
export function maybeStartCliff(dt: number, steep: boolean, throttle: number): boolean {
  if (!steep || throttle < CLIMB_PUSH_MIN || live.climbCool > 0 || heroStam.winded || stamLeft() < 0.05 || live.climbing) {
    push = 0;
    return false;
  }
  push += dt;
  if (push < CLIMB_PUSH_S) return false;
  push = 0;
  const c = startCliff(H, live.x, live.z, live.y, live.yaw);
  if (!c) return false;
  cliff = c;
  startY = live.y;
  live.climbing = "cliff";
  live.climbH = 0;
  live.climbV = 0;
  live.climbPhase = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  live.cliffClimbs = (live.cliffClimbs ?? 0) + 1;
  place();
  sfx.thud();
  return true;
}

/** One frame on the face. Returns "climb" (still on), "off" (stood up at the top / bottom / on a ledge) or "fall". */
export function tickCliff(dt: number, throttle: number, steer: number, jump: boolean): "climb" | "off" | "fall" {
  if (solid && live.climbing === "cliff") return tickSolid(dt, throttle, jump);
  if (!cliff || live.climbing !== "cliff") {
    if (live.climbing === "cliff") end();
    cliff = null;
    return "off";
  }
  let leap = false;
  if (jump && !cliff.leap) {
    const cost = leapCost(throttle, steer);
    if (stamLeft() > cost * 0.35) {
      spend(heroStam, cost);
      leap = true;
      live.cliffLeaps = (live.cliffLeaps ?? 0) + 1;
      sfx.jump();
    }
  }
  const r = stepCliff(H, cliff, dt, throttle, steer, leap);
  spend(heroStam, cliffCost(r.moved, dt));
  tickHeroStamina(dt, false, false);
  // Run 437 RAIN_SLIP: in the rain the rock is wet: a little climbing, then his hands slip off the face.
  if (live.raining && !cliff.leap && r.kind !== "top" && r.kind !== "bottom") {
    wetRise += Math.max(0, r.moved);
    if (wetRise > wetLimit) {
      wetRise = 0;
      wetLimit = WET_MIN + WET_VAR * Math.random();
      const ux = cliff.ux;
      const uz = cliff.uz;
      end();
      live.x -= ux * 0.35;
      live.z -= uz * 0.35;
      live.grounded = false;
      live.hint = "Too slippery in the rain!";
      sfx.thud();
      return "fall";
    }
  } else if (!live.raining) wetRise = 0;
  live.climbV = cliff?.leap ? 2.4 : throttle * CLIFF_UP;
  live.climbPhase = cliff.phase;
  live.cliffLeap = cliff.leap ? Math.min(1, cliff.leap.t / 0.38) : 0;
  if (r.kind === "top" || r.kind === "bottom") {
    live.x = r.x!;
    live.z = r.z!;
    live.y = H(r.x!, r.z!);
    end();
    live.grounded = true;
    if (r.kind === "top") live.crestT = 0.45;
    return "off";
  }
  place();
  // A rest ledge just above: pull up onto it (only shelves above where this climb started).
  if (throttle > 0.2 || cliff.leap) {
    const got = ledgeInReach(live.x, live.z, live.y);
    if (got && got.top > startY + 0.4) {
      const { L, top } = got;
      const { along } = ledgeLocal(L, live.x, live.z);
      const ux = -Math.sin(L.yaw);
      const uz = -Math.cos(L.yaw);
      const a = Math.max(-1, Math.min(1, along));
      live.x = L.x - ux * 0.7 + uz * a;
      live.z = L.z - uz * 0.7 - ux * a;
      live.y = top;
      end();
      live.grounded = true;
      live.crestT = 0.45;
      live.restLedges = (live.restLedges ?? 0) + 1;
      sfx.thud();
      return "off";
    }
  }
  if (stamLeft() <= 0.001 && !cliff.leap) {
    // Out of stamina: he slides off the face.
    const ux = cliff.ux;
    const uz = cliff.uz;
    lastFall = { topY: live.y, ux, uz, isTerrain: true };
    end();
    live.x -= ux * 0.35;
    live.z -= uz * 0.35;
    live.grounded = false;
    live.cliffFalls = (live.cliffFalls ?? 0) + 1;
    live.hint = "Out of stamina!";
    return "fall";
  }
  return "climb";
}

/** Jump-off / forced release (a cutscene, a hit). */
/** NUM-206: true right after A let go of a roof pull-up while he was already over the roof (he stays on it). */
let mantleDropOnRoof = false;
export function roofMantleDropLanded(): boolean {
  const v = mantleDropOnRoof;
  mantleDropOnRoof = false;
  return v;
}

export function dropCliff() {
  mantleDropOnRoof = false;
  if (mantleOn && mantle.active) {
    // NUM-206: A during the pull-up lets go. Below the overhang he drops outside it; already over the roof he stays on it.
    const h = mantleHouse;
    dropMantle(mantle);
    stepMantle(mantle, 0, false, mantlePose);
    live.x = mantlePose.x;
    live.z = mantlePose.z;
    live.y = mantlePose.y;
    if (mantlePose.onRoof) {
      const surf = h ? roofSurfaceAt(h, live.x, live.z) : 0;
      if (surf > 0) live.y = surf;
      mantleDropOnRoof = true;
    }
  }
  mantleOn = false;
  mantle.active = false;
  mantleHouse = null;
  preSettle = null;
  if (live.climbing === "cliff") end();
  cliff = null;
  solid = null;
  live.solidWall = null;
  live.pineTop = null;
}

/**
 * What he is pushing into: how high it goes and what he does at the top. Only things we can positively name are climbable:
 * a house wall (not its door side, and not keeps, jails, shrines, eateries or the tree house), a drawn tree trunk, a Field rock.
 * Anything else (gates, doors, puzzle blocks, world-boundary colliders, props) is NOT climbed: null.
 */
/** Distance along (ux, uz) from (hx, hz) to a house's wall box (local axes from its yaw), or null when the ray misses. */
function houseFace(h: (typeof HOUSES)[number], hx: number, hz: number, ux: number, uz: number): number | null {
  const yaw = (h as { yaw?: number }).yaw ?? 0;
  const { w, d } = houseSize(h);
  // Local +z is faceDir(yaw) = (sin, cos); local +x is (cos, -sin).
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const px = (hx - h.x) * c - (hz - h.z) * sn;
  const pz = (hx - h.x) * sn + (hz - h.z) * c;
  const dx = ux * c - uz * sn;
  const dz = ux * sn + uz * c;
  let t0 = -1e9;
  let t1 = 1e9;
  for (const [p0, dd, half] of [[px, dx, w / 2], [pz, dz, d / 2]] as const) {
    if (Math.abs(dd) < 1e-6) {
      if (Math.abs(p0) > half) return null;
      continue;
    }
    let a = (-half - p0) / dd;
    let b = (half - p0) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  if (t0 > t1 || t1 < 0) return null;
  return Math.max(0, t0);
}

/** Run 489 CLIMB_PROPS: drawn tall props and their tops (m above the ground). r is the reach of the prop body. */
const CLIMB_PROPS: { x: number; z: number; r: number; h: number; stand: number; brk?: string; soft?: boolean }[] = [
  ...BREAKABLES.filter((b) => b.kind === "crate").map((b) => ({ x: b.x, z: b.z, r: 0.5, h: 0.88, stand: 0.36, brk: b.id })),
  { x: WOW_CART.x, z: WOW_CART.z, r: 0.95, h: 1.0, stand: 0.6 },
  // the hay stack in the castle field: two bales with a third on top (top about 2.35 m). Walk-through.
  { x: -63.2, z: 61.5, r: 1.3, h: 2.35, stand: 0.9, soft: true },
];
/** Run 489: is he pushing into a walk-through prop (the hay stack)? Those never block, so they start the climb themselves. */
let softPropAhead = false;

/** Run 490 PROP_TOPOUT: the prop tops are floors while he is up on them (used by the ground height in WorldCanvas). */
export function propPerch(x: number, z: number) {
  let y = 0;
  for (const p of CLIMB_PROPS) {
    if (Math.hypot(p.x - x, p.z - z) < p.stand) {
      if (p.brk && breakableGone(p.brk)) continue;
      y = Math.max(y, heightAt(p.x, p.z) + p.h);
    }
  }
  return y;
}


/** Run 447: how far ahead the wall face is (metres along his push), so the climb hangs him a fixed gap off the real face. */
let lastFace: number | null = null;

/** NUM-206: the house classifySolid last named. */
let lastHouse: RoofHouse | null = null;
/** NUM-206 ROOF_MANTLE: the pull-up over a roof edge that replaces the one-frame roof top-out. */
const mantle = createMantle();
const mantlePose = createMantlePose();
let mantleOn = false;
let mantleHouse: RoofHouse | null = null;
const HERO_TALL = 1.6;
const ROOF_UNDER = 0.1;
/** NUM-206: hero body radius (m) for roof clearance. */
const BODY_R = 0.3;

/** NUM-206: how high the wall climb goes on this house: the drawn roof edge above the climber, or the old roof line. */
function houseClimbTop(h: RoofHouse, x: number, z: number): number {
  const old = heightAt(h.x, h.z) + roofLift(h);
  if (!roofShapeOf(h)) return old;
  const e = roofEdgeNear(h, x, z);
  return e ? Math.max(old, e.y) : old;
}

/** NUM-89: the trunk classifySolid last named (read right after a "tree" answer). */
let lastTree: SolidTree | null = null;
function classifySolid(x: number, z: number, hx = x, hz = z, ux = 0, uz = 0): { top: number; kind: Solid["kind"] } | null {
  lastTree = null;
  lastHouse = null;
  lastFace = null;
  softPropAhead = false;
  let best: (typeof HOUSES)[number] | null = null;
  let bestD = 1e9;
  for (const h of HOUSES) {
    if (h.world !== "meadow" || !houseLive(h)) continue;
    const { w, d } = houseSize(h);
    let dd = Math.hypot(x - h.x, z - h.z) - Math.max(w, d) * 0.5;
    if (h.id.startsWith("os-")) {
      const s = scatterById(h.id);
      if (s) {
        if (Math.abs(x - h.x) > 22 || Math.abs(z - h.z) > 22) continue;
        const near = scatterWallDistance(s, x, z);
        if (near >= 1.8) continue;
        dd = near;
      }
    }
    if (h.id.startsWith("nt-")) {
      if (Math.abs(x - h.x) > 40 || Math.abs(z - h.z) > 40) continue;
      const near = customWallDistance(h, x, z);
      if (near >= 1.8) continue;
      dd = near;
    }
    if (dd < 1.8 && dd < bestD) {
      bestD = dd;
      best = h;
    }
  }
  if (best) {
    if (NO_CLIMB_HOUSE.has(String(best.kind)) || (best as { noClimb?: boolean }).noClimb) return null;
    // NUM-206 (Kal: climb beside and above the door; doors): a closed door is climbed too, also from door height.
    // Going into the house uses the interact button, so walking up to the door and pushing up starts the climb.
    if (ux || uz) {
      const s = best.id.startsWith("os-") ? scatterById(best.id) : undefined;
      lastFace = s ? scatterFace(s, hx, hz, ux, uz) : best.id.startsWith("nt-") ? customWallFace(best, hx, hz, ux, uz) : houseFace(best, hx, hz, ux, uz);
    }
    lastHouse = best;
    // NUM-206: a house wall is climbed up to the real roof edge at this spot (the gable edge on a side wall is far
    // above the old roofLift eave line), so the pull-up can start there.
    return { top: houseClimbTop(best, hx, hz), kind: "house" };
  }
  for (const list of treeSolids.values()) {
    for (const t of list) {
      if (Math.hypot(x - t.x, z - t.z) < t.r + 0.9) {
        if (ux || uz) {
          // Ray to the trunk circle.
          const ox = hx - t.x;
          const oz = hz - t.z;
          const b = ox * ux + oz * uz;
          const cc = ox * ox + oz * oz - t.r * t.r;
          const disc = b * b - cc;
          if (disc >= 0) lastFace = Math.max(0, -b - Math.sqrt(disc));
        }
        // NUM-89 Run 552 TREE_CLIMB (Kal): the trunk's own height (to its branch ring), not a fixed 4.2 m.
        lastTree = t;
        // NUM-135: a pine is climbed up its trunk to the top.
        if (t.pine && t.h && t.h > 0) return { top: pineClimbTop(t), kind: "tree" };
        return { top: treeBranchTop(t), kind: "tree" };
      }
    }
  }
  // Run 487 ROCK_SIZE: use the drawn boulder size (rockRadius / rockHeight). The old 2.6 * s guess made a knee-high
  // stone a 2 m wall he climbed in thin air beside it. Only a boulder taller than he can step or mantle onto counts;
  // the big rock faces and crags are terrain, which the cliff climb already handles.
  for (const r of ROCKS) {
    if (Math.abs(r.x - x) > 4 || Math.abs(r.z - z) > 4) continue;
    if (rockGone(r.x, r.z) || rockHeight(r.s) < ROCK_CLIMB_MIN) continue;
    if (Math.hypot(r.x - x, r.z - z) < rockRadius(r.s) + 0.55) return { top: heightAt(r.x, r.z) + rockHeight(r.s), kind: "rock" };
  }
  // Run 488 CLIMB_FENCES (Kal: climb EVERYTHING): the sheep-pen and farmyard rail fences (about 1.08 m). He climbs up
  // and over, landing on the far side. Gates are openings, not fences.
  for (const f of FENCES_DRAWN ? allFenceRuns() : []) {
    const dx = f.bx - f.ax;
    const dz = f.bz - f.az;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    let t = (x - f.ax) * tx + (z - f.az) * tz;
    t = Math.max(0, Math.min(len, t));
    if (f.gate && Math.abs(t - f.gate.t * len) < f.gate.w * 0.5) continue;
    const cx = f.ax + tx * t;
    const cz = f.az + tz * t;
    if (Math.hypot(x - cx, z - cz) < 1.0) {
      if (ux || uz) lastFace = Math.max(0, Math.hypot(hx - cx, hz - cz) - 0.1);
      return { top: heightAt(cx, cz) + 1.08, kind: "fence" };
    }
  }
  // Run 488 CLIMB_PROPS: the Oakstead signpost (solid, about 1.4 m). Like a trunk, he climbs it and clings at the top.
  if (Math.hypot(OAK_SIGN.x - x, OAK_SIGN.z - z) < 0.95) return { top: heightAt(OAK_SIGN.x, OAK_SIGN.z) + 1.4, kind: "tree" };
  // Run 489 CLIMB_PROPS (Kal: climb EVERYTHING): crates, the hide barrel and the carts. At the top he stands up on it.
  for (const p of CLIMB_PROPS) {
    if (Math.hypot(p.x - x, p.z - z) < p.r + 0.6) {
      if (p.brk && breakableGone(p.brk)) continue;
      softPropAhead = !!p.soft;
      if (ux || uz) lastFace = Math.max(0, Math.hypot(hx - p.x, hz - p.z) - p.r);
      return { top: heightAt(p.x, p.z) + p.h, kind: "prop" };
    }
  }
  const wt = wallSolidTop(x, z);
  if (wt != null) return { top: wt, kind: "wall" };
  return null;
}

/**
 * Run 437 CLIMB_SOLIDS (Payton: "you should be able to climb every single thing in the world"). Called every frame the hero
 * walks; `blocked` is true while a solid (house, rock, trunk, fence, prop; not a person) stops the step he wants. Pushing into
 * it for a moment grabs on, with the same stamina and pose as the cliff climb. (dx, dz) is the way he is pushing.
 */
export function maybeStartSolid(dt: number, blocked: boolean, throttle: number, dx: number, dz: number): boolean {
  if (!blocked && throttle >= 0.3 && !live.climbing && !live.climbCool) {
    const l0 = Math.hypot(dx, dz);
    if (l0 > 1e-4) {
      const c0 = classifySolid(live.x + (dx / l0) * 0.6, live.z + (dz / l0) * 0.6, live.x, live.z, dx / l0, dz / l0);
      if (c0 && softPropAhead) blocked = true;
    }
  }
  if (!blocked || throttle < 0.3 || live.climbCool > 0 || heroStam.winded || stamLeft() < 0.05 || live.climbing) {
    solidPush = 0;
    return false;
  }
  solidPush += dt;
  if (solidPush < 0.3) return false;
  solidPush = 0;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return false;
  const ux = dx / len;
  const uz = dz / len;
  const c = classifySolid(live.x + ux * 0.6, live.z + uz * 0.6, live.x, live.z, ux, uz);
  if (!c) return false; // not something we can name as climbable (gate, door, boundary, prop): never climbed
  if (c.top < live.y + 0.5) return false; // low enough to be a curb: nothing to climb
  solid = { ux, uz, top: c.top, kind: c.kind, baseY: live.y, wet: 0, wetLimit: WET_MIN + WET_VAR * Math.random(), slideT: 0, tick: 0, leapT: 0, tree: c.kind === "tree" ? lastTree : null, house: c.kind === "house" ? lastHouse : null };
  hangOffFace(ux, uz);
  cliff = null;
  live.climbing = "cliff";
  live.climbH = 0;
  live.climbV = 0;
  live.climbPhase = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  live.yaw = Math.atan2(-ux, -uz);
  live.cliffLean = SOLID_LEAN;
  live.cliffLeap = 0;
  live.cliffClimbs = (live.cliffClimbs ?? 0) + 1;
  sfx.thud();
  return true;
}

/** Run 447: put him SOLID_GAP off the real wall face (lastFace from classifySolid) and record the face point for the limb holds. */
function hangOffFace(ux: number, uz: number) {
  let face = SOLID_GAP;
  if (lastFace != null && lastFace < 1.6) {
    const shift = lastFace - SOLID_GAP;
    live.x += ux * shift;
    live.z += uz * shift;
  } else face = SOLID_GAP;
  live.solidWall = { ux, uz, fx: live.x + ux * face, fz: live.z + uz * face };
}


/** NUM-206: the drawn roof edge is in the way once his head reaches its underside (or his hands reach the eave). */
function roofBlocks(S: Solid): boolean {
  const h = S.house;
  if (!h || !roofShapeOf(h)) return false;
  const e = roofEdgeNear(h, live.x, live.z);
  if (!e) return false;
  // NUM-206: the real drawn underside (story roofs 0.26-0.34 m under the tiles, barge boards more), not 0.1.
  let under = e.y - Math.max(ROOF_UNDER, roofUnderDepth(h, e.x - e.nx * 0.05, e.z - e.nz * 0.05));
  // On a gable side the roof slopes down along the edge, so the sides of his head / shoulders (body width) meet a
  // lower part of the roof than the centre line. Use the lowest underside within a body radius around him.
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const u = roofUnderAt(h, live.x + Math.cos(a) * BODY_R, live.z + Math.sin(a) * BODY_R);
    if (u > 0) under = Math.min(under, u);
  }
  const uc = roofUnderAt(h, live.x, live.z);
  if (uc > 0) under = Math.min(under, uc);
  return live.y + HERO_TALL >= under - 0.08 || live.y >= e.y - EAVE_REACH;
}

/** NUM-206: sliding down the wall to the clear hang height before a pull-up that would start with his head in the roof. */
let preSettle: { t: number; dur: number; y0: number; y1: number } | null = null;
let preSettleDone = false;

function tickPreSettle(S: Solid, dt: number, throttle: number): "climb" | "off" | "fall" {
  const P = preSettle!;
  if (throttle < MANTLE_BACK) {
    // Pulling away lets go, like during the pull-up: drop from where he is, outside the wall.
    preSettle = null;
    const ux = S.ux, uz = S.uz;
    end();
    live.x -= ux * 0.4;
    live.z -= uz * 0.4;
    live.grounded = false;
    live.climbCool = 0.6;
    lastFall = { topY: live.y, ux, uz, isTerrain: false };
    return "fall";
  }
  P.t = Math.min(P.dur, P.t + Math.max(0, dt));
  const k = P.t / P.dur;
  const e = k * k * (3 - 2 * k);
  live.y = P.y0 + (P.y1 - P.y0) * e;
  live.climbV = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  tickHeroStamina(dt, false, false);
  if (P.t >= P.dur) {
    preSettle = null;
    live.y = P.y1;
    preSettleDone = true;
    if (beginRoofMantle(S)) {
      solid = S;
      live.climbing = "cliff";
      return "climb";
    }
    preSettleDone = false;
  }
  return "climb";
}

function beginRoofMantle(S: Solid): boolean {
  const h = S.house;
  if (!h || !roofShapeOf(h)) return false;
  const e = roofEdgeNear(h, live.x, live.z);
  if (!e) return false;
  startMantle(mantle, {
    sx: live.x, sy: live.y, sz: live.z,
    ex: e.x, ey: e.y, ez: e.z, nx: e.nx, nz: e.nz, over: e.over, tall: HERO_TALL,
    roofY: (x, z) => roofSurfaceAt(h, x, z),
    underY: (x, z) => roofUnderAt(h, x, z),
    align: roofShapeOf(h)?.kind === "custom",
    limitSpeed: roofShapeOf(h)?.kind === "custom",
  });
  if (mantle.settleT > 0 && !preSettleDone) {
    // NUM-206: his head is already in the roof (grabbed from door height). Slide down the wall to the clear hang
    // height over 0.1-0.15 s first; the pull-up itself starts only once he is clear.
    preSettle = { t: 0, dur: mantle.settleT, y0: live.y, y1: mantle.sy };
    mantle.active = false;
    mantleOn = false;
    mantleHouse = h;
    live.climbV = 0;
    live.grounded = false;
    return true;
  }
  preSettleDone = false;
  mantleOn = true;
  mantleHouse = h;
  live.climbV = 0;
  live.grounded = false;
  live.yaw = Math.atan2(-e.nx, -e.nz);
  sfx.thud();
  return true;
}

/** NUM-206: back input (pull away from the roof) during the pull-up lets go, like A. */
const MANTLE_BACK = -0.25;

function tickMantle(dt: number, throttle = 0): "climb" | "off" | "fall" {
  const letGo = throttle < MANTLE_BACK;
  stepMantle(mantle, dt, letGo, mantlePose);
  if (mantlePose.phase === "dropped") {
    const h = mantleHouse;
    live.x = mantlePose.x;
    live.z = mantlePose.z;
    live.y = mantlePose.y;
    if (mantlePose.onRoof) {
      end();
      const surf = h ? roofSurfaceAt(h, live.x, live.z) : 0;
      if (surf > 0) live.y = surf;
      live.grounded = true;
      return "off";
    }
    const nx = mantle.nx, nz = mantle.nz;
    end();
    live.grounded = false;
    live.climbCool = 0.6;
    lastFall = { topY: live.y, ux: -nx, uz: -nz, isTerrain: false };
    return "fall";
  }
  live.x = mantlePose.x;
  live.z = mantlePose.z;
  live.y = mantlePose.y;
  live.yaw = mantlePose.yaw;
  live.climbV = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  tickHeroStamina(dt, false, false);
  if (mantlePose.done) {
    const h = mantleHouse;
    end();
    const surf = h ? roofSurfaceAt(h, live.x, live.z) : 0;
    if (surf > 0) live.y = surf;
    live.grounded = true;
    live.crestT = 0.45;
    return "off";
  }
  return "climb";
}

/** NUM-206: the roof pull-up in progress, for the hero pose (climbLimbs). */
export function roofMantleNow(): { phase: string; t: number; u: number; ex: number; ey: number; ez: number; nx: number; nz: number } | null {
  if (!mantleOn) return null;
  return { phase: mantle.phase, t: mantle.t, u: mantlePose.u, ex: mantle.ex, ey: mantle.ey, ez: mantle.ez, nx: mantle.nx, nz: mantle.nz };
}

function tickSolid(dt: number, throttle: number, jump: boolean): "climb" | "off" | "fall" {
  const S = solid!;
  if (preSettle) return tickPreSettle(S, dt, throttle);
  if (mantleOn) return tickMantle(dt, throttle);
  // NUM-135 PINE_CLIMB: holding on at the top of a pine. No stamina is used; pushing down climbs back down the trunk,
  // A (let go) still drops him through the normal drop path.
  if (S.pineTop) {
    const t = S.tree;
    if (throttle < -0.25) {
      S.pineTop = false;
      live.pineTop = null;
      live.cliffLean = SOLID_LEAN;
    } else {
      live.y = S.top;
      live.climbV = 0;
      live.grounded = false;
      live.speed = 0;
      live.vx = 0;
      live.cliffLean = PINE_TOP_LEAN;
      if (t) live.pineTop = { x: t.x, z: t.z, topY: heightAt(t.x, t.z) + (t.h ?? 0) };
      tickHeroStamina(dt, false, false);
      return "climb";
    }
  }
  // Run 487 SOLID_LUNGE (Kal: climb-jump like BotW): Y / Space lunges up the wall for a chunk of stamina; A lets go.
  if (jump && S.leapT <= 0 && S.slideT <= 0) {
    const cost = leapCost(1, 0);
    if (stamLeft() > cost * 0.35) {
      spend(heroStam, cost);
      S.leapT = 1e-4;
      live.cliffLeaps = (live.cliffLeaps ?? 0) + 1;
      sfx.jump();
    }
  }
  let v = 0;
  if (S.leapT > 0) {
    S.leapT += dt;
    v = LUNGE_UP / LUNGE_T;
    live.cliffLeap = Math.min(1, S.leapT / LUNGE_T);
    if (S.leapT >= LUNGE_T) {
      S.leapT = 0;
      live.cliffLeap = 0;
    }
  } else if (S.slideT > 0) {
    // Rain: sliding back down the wet face.
    S.slideT -= dt;
    v = -SLIDE_V;
  } else {
    v = throttle * CLIFF_UP * 1.6;
  }
  const moved = Math.abs(v) * dt;
  const y0 = live.y;
  live.y = Math.max(S.baseY, Math.min(S.top, live.y + v * dt));
  if (S.leapT > 0) spend(heroStam, DRAIN_HANG * dt);
  else if (v > 0) spend(heroStam, moved * DRAIN_PER_M * 1.4 + DRAIN_HANG * dt);
  else spend(heroStam, DRAIN_HANG * dt);
  tickHeroStamina(dt, false, false);
  live.climbV = v;
  live.climbPhase += v * dt * (Math.PI / 0.75);
  if (Math.floor(live.climbPhase / Math.PI) !== S.tick) {
    S.tick = Math.floor(live.climbPhase / Math.PI);
    sfx.climb();
  }
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  // Run 437 RAIN_SLIP: climb a little, then slip back a bit, then he can try again.
  if (live.raining && S.slideT <= 0 && v > 0) {
    S.wet += live.y - y0;
    if (S.wet > S.wetLimit) {
      S.wet = 0;
      S.wetLimit = WET_MIN + WET_VAR * Math.random();
      S.slideT = SLIDE_T;
      live.hint = "Too slippery in the rain!";
      sfx.thud();
    }
  } else if (!live.raining) S.wet = 0;
  if (live.y <= S.baseY + 0.02 && (v < 0 || throttle < -0.15)) {
    // Back on the ground.
    const ux = S.ux;
    const uz = S.uz;
    end();
    live.x -= ux * 0.45;
    live.z -= uz * 0.45;
    live.y = heightAt(live.x, live.z);
    live.grounded = true;
    return "off";
  }
  if (stamLeft() <= 0.001 && S.leapT <= 0) {
    const ux = S.ux;
    const uz = S.uz;
    lastFall = { topY: live.y, ux, uz, isTerrain: false };
    end();
    live.x -= ux * 0.4;
    live.z -= uz * 0.4;
    live.grounded = false;
    live.cliffFalls = (live.cliffFalls ?? 0) + 1;
    live.hint = "Out of stamina!";
    return "fall";
  }
  // Run 487 ROOF_TOPOUT: on a house he pulls up over the eave once his hands reach it (not when his feet do: his body
  // went through the roof overhang).
  const topAt = S.kind === "house" ? S.top - EAVE_REACH : S.top - 0.01;
  const houseReady = S.kind === "house" && S.house && roofShapeOf(S.house) ? roofBlocks(S) : live.y >= topAt;
  if ((S.kind === "house" && S.house && roofShapeOf(S.house) ? houseReady : live.y >= topAt) && (throttle > 0.2 || S.leapT > 0)) {
    // The top: onto the roof, over a fence or a low rock. NUM-89 TREE_CLIMB: a drawn tree's trunk ends at its branch
    // ring and he steps up onto the branches (a walkable perch, WorldCanvas treeBranchPerch); a signpost he clings to.
    if (S.kind === "tree") {
      const t = S.tree;
      if (!t || !t.h || t.h <= 0) return "climb";
      // NUM-135 PINE_CLIMB (Kal t1888u): at the top of a pine he stays on the trunk, automatically holding the top with
      // his hand and leaning out (climbLimbs reads live.pineTop), and uses no stamina while he holds on.
      if (t.pine) {
        S.pineTop = true;
        live.y = S.top;
        live.climbV = 0;
        live.cliffLean = PINE_TOP_LEAN;
        live.pineTop = { x: t.x, z: t.z, topY: heightAt(t.x, t.z) + t.h };
        return "climb";
      }
      const top = S.top;
      end();
      const ox = live.x - t.x;
      const oz = live.z - t.z;
      const ol = Math.hypot(ox, oz) || 1;
      const d = t.r + BRANCH_IN + Math.min(0.55, (BRANCH_OUT - BRANCH_IN) * 0.45);
      live.x = t.x + (ox / ol) * d;
      live.z = t.z + (oz / ol) * d;
      live.y = top + 0.02;
      live.grounded = true;
      live.crestT = 0.45;
      live.treePerches = (live.treePerches ?? 0) + 1;
      sfx.thud();
      return "off";
    }
    const ux = S.ux;
    const uz = S.uz;
    const kind = S.kind;
    const top = S.top;
    end();
    if (kind === "house") {
      // NUM-206 ROOF_MANTLE (Kal: "you should grab onto it and pull yourself up"): grab the roof edge and pull up
      // over about 0.9 s instead of jumping onto the roof in one frame.
      if (beginRoofMantle(S)) {
        // end() above let go of the wall; hold on through the pull-up.
        solid = S;
        live.climbing = "cliff";
        live.climbCool = 0;
        return "climb";
      }
      // Run 487 ROOF_TOPOUT: step in until the tiles are up at the roof line. The pitched tiles at the eave sit under
      // it, and below the roof line the house walls push him back out (he dropped straight back off the roof).
      let nx = live.x + ux * 1.1;
      let nz = live.z + uz * 1.1;
      let ry = roofAt(nx, nz, "meadow");
      for (let k = 1.3; k <= 4.5 && ry < top - 0.05; k += 0.2) {
        const tx = live.x + ux * k;
        const tz = live.z + uz * k;
        const ty = roofAt(tx, tz, "meadow");
        // The standable roof starts well inside the eave: keep stepping in across the gap where roofAt is 0.
        if (ty <= 0) {
          if (ry > 0) break;
          continue;
        }
        nx = tx;
        nz = tz;
        ry = ty;
      }
      live.x = nx;
      live.z = nz;
      live.y = ry > 0 ? Math.max(ry, top) + 0.02 : top;
      live.grounded = true;
      live.crestT = 0.45;
    } else if (kind === "wall") {
      // Run 514 NUM-82: pull up over the wall top. A terrace retaining wall has its terrace right behind it, so step in
      // until the ground is up at the wall top; a free-standing wall (both sides low) he stands on top of.
      let px = live.x + ux * 0.6;
      let pz = live.z + uz * 0.6;
      let found = false;
      for (let k = 0.3; k <= 3.2; k += 0.2) {
        const tx = live.x + ux * k;
        const tz = live.z + uz * k;
        if (heightAt(tx, tz) >= top - 0.45) {
          px = tx + ux * 0.3;
          pz = tz + uz * 0.3;
          found = true;
          break;
        }
      }
      live.x = px;
      live.z = pz;
      live.y = found ? Math.max(heightAt(px, pz), top - 0.45) + 0.02 : top + 0.02;
      live.grounded = true;
      live.crestT = 0.45;
    } else if (kind === "prop") {
      // Run 490 PROP_TOPOUT: pull up and stand on top of the crate, cart or hay stack.
      const p = CLIMB_PROPS.filter((q) => Math.abs(heightAt(q.x, q.z) + q.h - top) < 0.05).sort(
        (a, b) => Math.hypot(a.x - live.x, a.z - live.z) - Math.hypot(b.x - live.x, b.z - live.z),
      )[0];
      if (p) {
        live.x = p.x;
        live.z = p.z;
      } else {
        live.x += ux * 0.5;
        live.z += uz * 0.5;
      }
      live.y = top + 0.02;
      live.grounded = true;
      // Run 491 CART_TOP: ignore forward for a moment, like the roof top-out, so the pull-up's momentum does not
      // carry him straight across the cart and off the far side.
      live.crestT = 0.45;
    } else if (kind === "fence") {
      // Run 488 CLIMB_FENCES: over the rail and down on the far side.
      live.x += ux * 1.0;
      live.z += uz * 1.0;
      live.y = top;
      live.grounded = false;
    } else {
      // A rock: stand up on its top (a short step in, then gravity settles him); it never carries him across anything.
      live.x += ux * 0.5;
      live.z += uz * 0.5;
      live.y = top;
      live.grounded = false;
    }
    return "off";
  }
  live.cliffLean = SOLID_LEAN;
  return "climb";
}

/** TEST ONLY (QA hook, see App.tsx __gameTest.startSolidClimb): put the hero at (x, z) and start a solid-climb toward (dirX, dirZ). */
export function testStartSolidClimb(x: number, z: number, dirX: number, dirZ: number): string {
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-4) return "no dir";
  const ux = dirX / len;
  const uz = dirZ / len;
  live.x = x;
  live.z = z;
  live.y = heightAt(x, z);
  const c = classifySolid(x + ux * 0.6, z + uz * 0.6, x, z, ux, uz);
  if (!c) return "not climbable";
  solid = { ux, uz, top: c.top, kind: c.kind, baseY: live.y, wet: 0, wetLimit: 9, slideT: 0, tick: 0, leapT: 0, house: c.kind === "house" ? lastHouse : null };
  hangOffFace(ux, uz);
  cliff = null;
  live.climbing = "cliff";
  live.climbH = 0;
  live.climbV = 0;
  live.climbPhase = 0;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  live.yaw = Math.atan2(-ux, -uz);
  live.cliffLean = SOLID_LEAN;
  live.cliffLeap = 0;
  return "started " + c.kind;
}
// TEST ONLY (dev): __gameTest.startSolidClimb reaches the hook through window (a dynamic import of this module from App.tsx
// split it into its own SSR chunk and broke the server build: "Export 'ssr_exports' is not defined").
if (typeof window !== "undefined" && import.meta.env?.DEV) (window as unknown as { __solidClimbTest?: typeof testStartSolidClimb }).__solidClimbTest = testStartSolidClimb;
