/**
 * NUM-45 SPLIT_COOP (Run 545), Step 1: local 2-player split-screen co-op rules. Pure functions only (no three, no DOM),
 * so the Node tests can check them: which gamepad drives which player, Player 2's keyboard fallback, Player 2's
 * movement / jump / sword / ground clamp, the spawn-beside and follow-into-the-same-room rules, the leash that keeps
 * Player 2 near Player 1, the two viewports, and how much detail the game trims while two views are drawn.
 *
 * Split screen is OFF by default: with it off nothing here runs and 1-player mode is unchanged.
 */

export type PadLite = { index: number; connected: boolean; mapping?: string } | null | undefined;

/**
 * Player slots from the browser's gamepad list. Player 1 keeps the first connected standard pad (exactly what the
 * 1-player poll uses), Player 2 gets the next connected standard pad. With no standard pads, any connected pad counts.
 */
export function padSlots(pads: readonly PadLite[]): { p1: number | null; p2: number | null } {
  const live = pads.filter((p): p is NonNullable<PadLite> => Boolean(p && p.connected));
  const list = live.slice().sort((a, b) => {
    const as = a.mapping === "standard" ? 0 : 1;
    const bs = b.mapping === "standard" ? 0 : 1;
    return as - bs || a.index - b.index;
  });
  return { p1: list[0]?.index ?? null, p2: list[1]?.index ?? null };
}

/** One player's controls for one frame. moveY > 0 is forward (away from that player's camera), moveX > 0 is right. */
export type CoopInput = {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  jump: boolean;
  swing: boolean;
  guard: boolean;
  dash: boolean;
  /** NUM-114: rechargeable bomb (spawn -> throw -> detonate), bow arrow shot, dodge roll. */
  bomb?: boolean;
  bow?: boolean;
  roll?: boolean;
};

export const NO_INPUT: Readonly<CoopInput> = Object.freeze({
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  jump: false,
  swing: false,
  guard: false,
  dash: false,
  bomb: false,
  bow: false,
  roll: false,
});

/** Standard (Xbox) layout indices. */
export const COOP_PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, LS: 10, RS: 11 } as const;
export const STICK_DEAD = 0.18;

function dead(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y);
  if (m < STICK_DEAD) return [0, 0];
  const k = Math.min(1, (m - STICK_DEAD) / (1 - STICK_DEAD)) / m;
  return [x * k, y * k];
}

/** Player 2's Xbox pad: left stick moves, right stick turns the camera, A jumps, X or B swings, LB guards, RB dashes. */
export function padToInput(sample: { buttons: readonly boolean[]; axes: readonly number[] } | null): CoopInput {
  if (!sample) return { ...NO_INPUT };
  const b = sample.buttons;
  const [mx, my] = dead(sample.axes[0] ?? 0, sample.axes[1] ?? 0);
  const [lx, ly] = dead(sample.axes[2] ?? 0, sample.axes[3] ?? 0);
  return {
    moveX: mx,
    moveY: -my,
    lookX: lx,
    lookY: ly,
    jump: Boolean(b[COOP_PAD.A]),
    swing: Boolean(b[COOP_PAD.X] || b[COOP_PAD.B]),
    guard: Boolean(b[COOP_PAD.LB] || b[COOP_PAD.RS]),
    dash: Boolean(b[COOP_PAD.RB] || b[COOP_PAD.LS]),
    bomb: Boolean(b[COOP_PAD.Y]),
    roll: Boolean(b[COOP_PAD.LT]),
    bow: Boolean(b[COOP_PAD.RT]),
  };
}

/**
 * Player 2 on the keyboard (so two players can test or play with one controller, or none): Arrow keys / numpad
 * 8-4-5-6 move, Right Shift, / or Numpad 0 jump, . or Numpad . swing, comma guards, ' dashes, [ and ] turn the camera.
 * While split screen is on, the Arrow keys and Right Shift belong to Player 2 (Player 1 keeps WASD / Left Shift).
 */
export const P2_KEYS = {
  up: ["ArrowUp", "Numpad8"],
  down: ["ArrowDown", "Numpad5", "Numpad2"],
  left: ["ArrowLeft", "Numpad4"],
  right: ["ArrowRight", "Numpad6"],
  jump: ["ShiftRight", "Slash", "Numpad0"],
  swing: ["Period", "NumpadDecimal"],
  guard: ["Comma"],
  dash: ["Quote", "ControlRight", "NumpadAdd"],
  bomb: ["Semicolon", "Numpad1"],
  bow: ["Equal", "Numpad3"],
  roll: ["Minus", "Numpad7"],
  lookLeft: ["BracketLeft"],
  lookRight: ["BracketRight"],
} as const;

/** Keys Player 1 gives up while split screen is on. */
export const P1_YIELDS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftRight"] as const;

export function keysToInput(held: (code: string) => boolean): CoopInput {
  const any = (ks: readonly string[]) => ks.some((k) => held(k));
  return {
    moveX: (any(P2_KEYS.right) ? 1 : 0) - (any(P2_KEYS.left) ? 1 : 0),
    moveY: (any(P2_KEYS.up) ? 1 : 0) - (any(P2_KEYS.down) ? 1 : 0),
    lookX: (any(P2_KEYS.lookRight) ? 1 : 0) - (any(P2_KEYS.lookLeft) ? 1 : 0),
    lookY: 0,
    jump: any(P2_KEYS.jump),
    swing: any(P2_KEYS.swing),
    guard: any(P2_KEYS.guard),
    dash: any(P2_KEYS.dash),
    bomb: any(P2_KEYS.bomb),
    bow: any(P2_KEYS.bow),
    roll: any(P2_KEYS.roll),
  };
}

const c1 = (v: number) => Math.max(-1, Math.min(1, v));

/** Pad + keyboard (+ test input) for Player 2: sticks add (clamped), buttons OR. */
export function mergeInput(...parts: readonly (CoopInput | null | undefined)[]): CoopInput {
  const o = { ...NO_INPUT };
  for (const p of parts) {
    if (!p) continue;
    o.moveX += p.moveX;
    o.moveY += p.moveY;
    o.lookX += p.lookX;
    o.lookY += p.lookY;
    o.jump ||= p.jump;
    o.swing ||= p.swing;
    o.guard ||= p.guard;
    o.dash ||= p.dash;
    o.bomb ||= Boolean(p.bomb);
    o.bow ||= Boolean(p.bow);
    o.roll ||= Boolean(p.roll);
  }
  const m = Math.hypot(o.moveX, o.moveY);
  if (m > 1) {
    o.moveX /= m;
    o.moveY /= m;
  }
  o.lookX = c1(o.lookX);
  o.lookY = c1(o.lookY);
  return o;
}

// ---------------------------------------------------------------------------------------------------------------------
// Player 2 movement

/**
 * NUM-114: Full P1-parity on-foot tuning matching WorldCanvas.tsx + stamina.ts:
 * - gentle stick (<0.45) walks up to HERO_WALK_CAP (3.8 m/s)
 * - full stick / keyboard runs at P1's runCap (10.0 m/s)
 * - sprint/dash hits P1's runCap * SPRINT_SPEED_MUL (13.8 m/s)
 * - snappy 3-hit sword combo (0.24 s swing), crisp dodge roll, jump buffer & coyote time!
 */
export const P2_TUNE = {
  walkCap: 3.12, // NUM-132: matches HERO_WALK_CAP
  walk: 8.2, // NUM-132: matches P1 runCap
  dash: 11.32, // NUM-132: 8.2 * 1.38
  guardWalk: 4.5,
  accel: 22,
  stopAccel: 30,
  airAccel: 15,
  turn: 26,
  jump: 12.4, // NUM-132: matches P1 JUMP
  grav: 48,
  fallGravMul: 1.38,
  coyoteS: 0.12,
  jumpBufS: 0.16,
  /** Highest ledge Player 2 walks up without jumping (m); higher ground blocks the step. */
  stepUp: 0.75,
  swingS: 0.24,
  swingSlow: 0.65,
  comboWindowS: 0.75,
  rollS: 0.34,
  rollSpeed: 12.5,
  rollCoolS: 0.45,
  /** Run 546: swimming speed is this fraction of running (Player 1 swims at 0.42 of his run). */
  swimMul: 0.42,
  /** Run 546: wading through shallow water slows the walk this much. */
  wadeMul: 0.7,
  /** Run 546: how fast Player 2 rises from the bed to the surface after wading in (per second, exponential). */
  swimRise: 5,
} as const;

export type P2State = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vy: number;
  speed: number;
  grounded: boolean;
  swingT: number;
  swings: number;
  jumps: number;
  guard: boolean;
  walkPhase: number;
  jumpWas: boolean;
  swingWas: boolean;
  /** Run 546: floating at the water surface (lake / pond / sea). */
  swim: boolean;
  /** Run 546: in shallow water (slower walk). */
  wade: boolean;
  /** NUM-114: 3-hit sword combo step (0, 1, 2) & time since last swing ended. */
  combo: number;
  swingEndT: number;
  /** NUM-114: dodge roll timer & cooldown. */
  rollT: number;
  rollCool: number;
  rollWas: boolean;
  /** NUM-114: coyote time & jump buffer for responsive jumping like P1. */
  coyoteT: number;
  jumpBufT: number;
  /** NUM-114: edge-triggered bomb / bow states. */
  bombWas: boolean;
  bowWas: boolean;
  bowCool: number;
  /** NUM-120: active sprint flag & landing knee-bend squash timer for full P1-parity locomotion. */
  sprinting: boolean;
  landSquash: number;
};

export function freshP2(x: number, y: number, z: number, yaw = 0): P2State {
  return {
    x, y, z, yaw, vy: 0, speed: 0, grounded: true, swingT: 0, swings: 0, jumps: 0,
    guard: false, walkPhase: 0, jumpWas: false, swingWas: false, swim: false, wade: false,
    combo: 0, swingEndT: 9, rollT: 0, rollCool: 0, rollWas: false, coyoteT: 0, jumpBufT: 0,
    bombWas: false, bowWas: false, bowCool: 0, sprinting: false, landSquash: 0,
  };
}

/** Camera-relative stick to a world direction. camYaw is where the camera looks: forward (sin, cos), right (-cos, sin). */
export function camRelative(moveX: number, moveY: number, camYaw: number): { dx: number; dz: number } {
  const fx = Math.sin(camYaw);
  const fz = Math.cos(camYaw);
  const rx = -fz;
  const rz = fx;
  return { dx: fx * moveY + rx * moveX, dz: fz * moveY + rz * moveX };
}

function angDiff(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export type Collide = (x: number, z: number) => { x: number; z: number } | null;
export type Ground = (x: number, z: number) => number;
/**
 * Run 546: water under Player 2. swimY is the height Player 2's feet float at while swimming (the surface minus the
 * swim sink, null where the water is too shallow to swim or there is none); wade is true in shallow water.
 */
export type Water = (x: number, z: number) => { swimY: number | null; wade: boolean };

/** The swimmer's feet sit this far under the water surface (same as Player 1's MAIN_SWIM_SINK). */
export const P2_SWIM_SINK = 1.0;

/** Run 546: the floating height for a water surface (null = not swimmable here: no surface, or the bed is higher). */
export function p2SwimFloor(surface: number | null | undefined, bed: number, sink: number = P2_SWIM_SINK): number | null {
  if (surface == null || !Number.isFinite(surface)) return null;
  const y = surface - sink;
  return y > bed + 0.02 ? y : null;
}

/**
 * One Player 2 step: camera-relative walk (dash on RB, slow while guarding or right after a swing), smooth turn,
 * jump on a fresh A press, gravity, the same world collision as Player 1 (collide), and the ground clamp: never
 * below the ground, and a ledge higher than stepUp blocks the walk unless Player 2 is in the air above it.
 */
/** NUM-89 Run 552 SOLID_NPCS (Kal): villagers' bump radius (m), for both players, wider than the step collision's 0.46. */
export const NPC_BUMP_R = 0.62;
/**
 * Cylinder push-out of a player at (x, z) from every villager in npcs (radius r). Runs every frame, so a player standing
 * still or creeping is pushed clear too (the step collision only ran when the step itself overlapped).
 */
export function npcPushOut(x: number, z: number, npcs: Iterable<{ x: number; z: number } | null | undefined>, r = NPC_BUMP_R): { x: number; z: number; pushed: boolean } {
  let pushed = false;
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const p of npcs) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const dx = x - p.x;
      const dz = z - p.z;
      if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      const d = Math.sqrt(d2);
      const ux = d > 1e-4 ? dx / d : 1;
      const uz = d > 1e-4 ? dz / d : 0;
      x = p.x + ux * r;
      z = p.z + uz * r;
      moved = pushed = true;
    }
    if (!moved) break;
  }
  return { x, z, pushed };
}

export function stepP2(s: P2State, inp: CoopInput, camYaw: number, dt: number, ground: Ground, collide: Collide, t = P2_TUNE, water?: Water): P2State {
  const n: P2State = { ...s };
  dt = Math.max(0, Math.min(0.1, dt));
  const mag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
  n.guard = inp.guard && n.rollT <= 0;
  if (n.rollCool > 0) n.rollCool = Math.max(0, n.rollCool - dt);
  if (n.bowCool > 0) n.bowCool = Math.max(0, n.bowCool - dt);
  n.landSquash = Math.max(0, (s.landSquash ?? 0) - dt * 5.2);

  // NUM-114: Dodge roll (ground only, not swimming)
  const wantRoll = Boolean(inp.roll) && !s.rollWas;
  n.rollWas = Boolean(inp.roll);
  if (wantRoll && n.rollT <= 0 && n.rollCool <= 0 && s.grounded && !s.swim) {
    n.rollT = t.rollS;
    n.rollCool = t.rollS + t.rollCoolS;
    n.guard = false;
    if (mag > 0.05) {
      const d = camRelative(inp.moveX, inp.moveY, camYaw);
      n.yaw = Math.atan2(d.dx, d.dz);
    }
  }
  if (n.rollT > 0) n.rollT = Math.max(0, n.rollT - dt);

  // NUM-114: Snappy 3-hit sword combo (matches P1's 0.75 s combo reset window)
  if (n.swingT <= 0) {
    n.swingEndT = (s.swingEndT ?? 9) + dt;
  }
  if (inp.swing && !s.swingWas && n.swingT <= 0 && n.rollT <= 0) {
    n.combo = n.swingEndT > t.comboWindowS ? 0 : ((s.combo ?? 0) + 1) % 3;
    n.swingT = t.swingS;
    n.swingEndT = 0;
    n.swings += 1;
  }
  n.swingWas = inp.swing;
  if (n.swingT > 0) n.swingT = Math.max(0, n.swingT - dt);

  // NUM-114: P1-parity stick curve (gentle tilt walks up to 3.8 m/s; full stick/keyboard runs at 10.0 m/s; dash hits 13.8 m/s)
  let top: number = inp.dash ? t.dash : t.walk;
  if (n.guard) top = t.guardWalk;
  if (n.swingT > 0) top *= t.swingSlow;
  if (s.swim) top *= t.swimMul;
  else if (s.wade) top *= t.wadeMul;

  let target = 0;
  if (n.rollT > 0) {
    target = t.rollSpeed;
  } else if (mag > 0.1) {
    const walkCap = Math.min(t.walkCap, top);
    if (mag < 0.45) {
      target = walkCap * ((mag - 0.1) / 0.35);
    } else {
      target = walkCap + (top - walkCap) * Math.min(1, (mag - 0.45) / 0.55);
    }
  }
  const accelRate = n.rollT > 0 ? 32 : !s.grounded && !s.swim ? t.airAccel : mag < 0.04 ? t.stopAccel : t.accel;
  n.speed += (target - n.speed) * (1 - Math.exp(-accelRate * dt));
  n.sprinting = Boolean(inp.dash && mag > 0.1 && !n.guard && !s.swim && n.rollT <= 0 && n.speed > t.walk * 0.72);
  if (mag > 0.05 && n.rollT <= 0) {
    const d = camRelative(inp.moveX, inp.moveY, camYaw);
    const want = Math.atan2(d.dx, d.dz);
    n.yaw = s.yaw + angDiff(s.yaw, want) * (1 - Math.exp(-t.turn * dt));
  }
  if (n.speed > 0.01) {
    const nx = s.x + Math.sin(n.yaw) * n.speed * dt;
    const nz = s.z + Math.cos(n.yaw) * n.speed * dt;
    const hit = collide(nx, nz);
    const cx = hit ? hit.x : nx;
    const cz = hit ? hit.z : nz;
    const g = ground(cx, cz);
    const here = Math.max(ground(s.x, s.z), s.y);
    if (g - here <= t.stepUp || s.y >= g - 0.05) {
      n.x = cx;
      n.z = cz;
    } else {
      n.speed *= 0.3;
    }
    n.walkPhase = (s.walkPhase + n.speed * dt * 1.65) % (Math.PI * 2);
  }

  // NUM-114: Coyote time + jump buffer + P1's crisp falling gravity
  n.coyoteT = s.grounded && !s.swim ? t.coyoteS : Math.max(0, (s.coyoteT ?? 0) - dt);
  if (inp.jump && !s.jumpWas) {
    n.jumpBufT = t.jumpBufS;
  } else {
    n.jumpBufT = Math.max(0, (s.jumpBufT ?? 0) - dt);
  }
  n.jumpWas = inp.jump;
  if (n.jumpBufT > 0 && (s.grounded || n.coyoteT > 0) && !s.swim) {
    n.vy = t.jump;
    n.grounded = false;
    n.coyoteT = 0;
    n.jumpBufT = 0;
    n.rollT = 0;
    n.jumps += 1;
  }

  const g = ground(n.x, n.z);
  const w = water ? water(n.x, n.z) : null;
  const sy = w ? w.swimY : null;
  n.wade = Boolean(w && w.wade && sy == null);
  if (sy != null && sy > g && (s.swim || n.y <= sy + 0.05) && n.vy <= 0.5) {
    n.swim = true;
    n.vy = 0;
    n.grounded = true;
    n.rollT = 0;
    n.y = n.y < sy ? n.y + (sy - n.y) * (1 - Math.exp(-t.swimRise * dt)) : sy;
    if (sy - n.y < 0.01) n.y = sy;
    n.y = Math.max(n.y, g);
    return n;
  }
  n.swim = false;
  if (n.grounded && n.vy <= 0 && n.y - g <= 0.6) {
    n.y = g;
    n.vy = 0;
  } else {
    const fallMul = n.vy < 0 ? t.fallGravMul : 1;
    n.vy -= t.grav * fallMul * dt;
    n.y += n.vy * dt;
    n.grounded = false;
    if (n.y <= g) {
      n.y = g;
      if (!s.grounded && n.vy < -3.5) n.landSquash = Math.min(1, Math.abs(n.vy) / 14);
      n.vy = 0;
      n.grounded = true;
    }
  }
  return n;
}

// ---------------------------------------------------------------------------------------------------------------------
// Spawn, follow into the same room, leash

export const SPAWN_OFFSET = 2.5;
export const LEASH_M = 26;
export const RESYNC_M = 60;

/** Right beside Player 1 (SPAWN_OFFSET m to one side of the way P1 faces). */
export function spawnBeside(p1: { x: number; z: number; yaw: number }, offset = SPAWN_OFFSET): { x: number; z: number } {
  return { x: p1.x + Math.cos(p1.yaw) * offset, z: p1.z - Math.sin(p1.yaw) * offset };
}

/** Which "room" Player 1 is in: the world, the house he is inside, the realm (cave / crystal / grotto). */
export function roomKey(worldId: string, house: string | null | undefined, realm: string | null | undefined): string {
  return worldId + "|" + (house ?? "") + "|" + (realm && realm !== "surface" ? realm : "");
}

/** Player 2 jumps to Player 1's side when P1 changes world / house / realm or warps far away. */
export function needsResync(prevKey: string | null, key: string, p1: { x: number; z: number }, p2: { x: number; z: number }, far = RESYNC_M): boolean {
  if (prevKey !== key) return true;
  return Math.hypot(p1.x - p2.x, p1.z - p2.z) > far;
}

/** Keep Player 2 within max metres of Player 1 (both views stay in the same loaded part of the world). */
export function leash(p1: { x: number; z: number }, p2: { x: number; z: number }, max = LEASH_M): { x: number; z: number; pulled: boolean } {
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const d = Math.hypot(dx, dz);
  if (d <= max || d === 0) return { x: p2.x, z: p2.z, pulled: false };
  return { x: p1.x + (dx / d) * max, z: p1.z + (dz / d) * max, pulled: true };
}

// ---------------------------------------------------------------------------------------------------------------------
// NUM-114: Smooth Co-op Distance Pull Tether (Kal t1804u)

export const COOP_TETHER = {
  /** Free exploration radius (m): zero pull inside this distance. */
  softRadius: 45,
  /** Hard safety catch-up radius (m): smoothly warps/glides P2 onto safe ground near P1 beyond this distance. */
  hardRadius: 85,
  /** Generous radii during Tag Mode so chases feel great without letting either player cross the whole map. */
  tagSoftRadius: 56,
  tagHardRadius: 95,
  /** Pull speed (m/s) scales smoothly from minPullSpeed at softRadius to maxPullSpeed near hardRadius. */
  minPullSpeed: 6,
  maxPullSpeed: 24,
  /** Distance from P1 where a hard-leash catch-up places P2 on safe ground. */
  warpDropDist: 4.5,
} as const;

export type CoopTetherSample = {
  dist: number;
  active: boolean;
  /** 0 inside softRadius, ramping smoothly 0..1 toward hardRadius. */
  strength: number;
  pullSpeed: number;
  /** Unit vector pointing from P2 toward P1. */
  dirX: number;
  dirZ: number;
  /** True when beyond hardRadius and P2 should safely catch up near P1. */
  needsWarp: boolean;
};

export function computeCoopTether(
  p1: { x: number; z: number },
  p2: { x: number; z: number },
  opts?: { tagActive?: boolean },
  cfg = COOP_TETHER,
): CoopTetherSample {
  const dx = p1.x - p2.x;
  const dz = p1.z - p2.z;
  const dist = Math.hypot(dx, dz);
  const soft = opts?.tagActive ? cfg.tagSoftRadius : cfg.softRadius;
  const hard = opts?.tagActive ? cfg.tagHardRadius : cfg.hardRadius;
  if (!Number.isFinite(dist) || dist <= soft || dist < 1e-4) {
    return { dist: Number.isFinite(dist) ? dist : 0, active: false, strength: 0, pullSpeed: 0, dirX: 0, dirZ: 0, needsWarp: false };
  }
  const dirX = dx / dist;
  const dirZ = dz / dist;
  const span = Math.max(1, hard - soft);
  const strength = Math.min(1, (dist - soft) / span);
  const pullSpeed = cfg.minPullSpeed + strength * (cfg.maxPullSpeed - cfg.minPullSpeed);
  return {
    dist,
    active: true,
    strength,
    pullSpeed,
    dirX,
    dirZ,
    needsWarp: dist >= hard,
  };
}

/**
 * Apply one frame of the smooth co-op distance pull tether to P2:
 * - Inside softRadius: untouched.
 * - Between softRadius & hardRadius: smoothly drags P2 toward P1 along the terrain, gliding past obstacles when pull is strong.
 * - Beyond hardRadius: safely places P2 on dry ground beside P1 so P2 can never get stranded out of range.
 */
export function stepCoopTether(
  p1: { x: number; y: number; z: number; yaw: number },
  p2: P2State,
  dt: number,
  ground: Ground,
  collide: Collide,
  opts?: { tagActive?: boolean; water?: Water },
  cfg = COOP_TETHER,
): { state: P2State; tether: CoopTetherSample; warped: boolean } {
  const tether = computeCoopTether(p1, p2, opts, cfg);
  if (!tether.active) return { state: p2, tether, warped: false };

  if (tether.needsWarp) {
    const angles = [p1.yaw + Math.PI * 0.5, p1.yaw - Math.PI * 0.5, p1.yaw + Math.PI, p1.yaw];
    let bestX = p1.x + Math.cos(p1.yaw) * cfg.warpDropDist;
    let bestZ = p1.z - Math.sin(p1.yaw) * cfg.warpDropDist;
    for (const a of angles) {
      const tx = p1.x + Math.sin(a) * cfg.warpDropDist;
      const tz = p1.z + Math.cos(a) * cfg.warpDropDist;
      const hit = collide(tx, tz);
      const cx = hit ? hit.x : tx;
      const cz = hit ? hit.z : tz;
      const w = opts?.water ? opts.water(cx, cz) : null;
      if (!w?.swimY) {
        bestX = cx;
        bestZ = cz;
        break;
      }
    }
    const gy = ground(bestX, bestZ);
    return {
      state: { ...p2, x: bestX, y: Math.max(gy, p1.y - 1), z: bestZ, vy: 0, grounded: true, swim: false, rollT: 0 },
      tether,
      warped: true,
    };
  }

  const step = Math.min(tether.dist - (opts?.tagActive ? cfg.tagSoftRadius : cfg.softRadius) + 0.25, tether.pullSpeed * Math.max(0, Math.min(0.1, dt)));
  const rawX = p2.x + tether.dirX * step;
  const rawZ = p2.z + tether.dirZ * step;
  const hit = tether.strength > 0.35 ? null : collide(rawX, rawZ);
  const nx = hit ? hit.x : rawX;
  const nz = hit ? hit.z : rawZ;
  const g = ground(nx, nz);
  const w = opts?.water ? opts.water(nx, nz) : null;
  const sy = w?.swimY ?? null;
  const ny = sy != null && sy > g ? Math.max(p2.y, sy) : Math.max(g, p2.grounded ? g : p2.y);
  return {
    state: { ...p2, x: nx, y: ny, z: nz, swim: sy != null && sy > g },
    tether,
    warped: false,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Player 2 camera

export const CAM2 = { dist: 7.2, lift: 1.4, pitchMin: 0.08, pitchMax: 0.95, yawRate: 2.6, pitchRate: 1.6, follow: 1.4 } as const;

/** Right stick / [ ] turn Player 2's camera; while walking with no look input it eases around behind Player 2. */
export function stepCam2(c: { yaw: number; pitch: number }, inp: CoopInput, p2Yaw: number, moving: boolean, dt: number): { yaw: number; pitch: number } {
  let yaw = c.yaw - inp.lookX * CAM2.yawRate * dt;
  let pitch = c.pitch + inp.lookY * CAM2.pitchRate * dt;
  if (moving && Math.abs(inp.lookX) < 0.05 && inp.moveY > -0.3) yaw += angDiff(yaw, p2Yaw) * (1 - Math.exp(-CAM2.follow * dt)) * Math.min(1, Math.abs(inp.moveX) + 0.35);
  pitch = Math.max(CAM2.pitchMin, Math.min(CAM2.pitchMax, pitch));
  return { yaw, pitch };
}

/** Where Player 2's camera sits and looks for a target, camera yaw and pitch. */
export function cam2Pose(p: { x: number; y: number; z: number }, yaw: number, pitch: number, dist: number = CAM2.dist) {
  const h = Math.cos(pitch) * dist;
  return {
    x: p.x - Math.sin(yaw) * h,
    y: p.y + CAM2.lift + Math.sin(pitch) * dist,
    z: p.z - Math.cos(yaw) * h,
    lx: p.x,
    ly: p.y + 1.15,
    lz: p.z,
  };
}

/** Camera yaw (look direction) from a camera position and the point it looks at. */
export function yawFromLook(cx: number, cz: number, tx: number, tz: number): number {
  return Math.atan2(tx - cx, tz - cz);
}

// ---------------------------------------------------------------------------------------------------------------------
// Run 546: Player 2 camera against walls, cliffs and the ground (same idea as Player 1's camera collision + camWall)

export const CAM2_COLLIDE = { samples: 8, minKeep: 0.3, wallUp: 1.3, groundGap: 0.6, pullIn: 12, letOut: 2.2, liftAtClose: 0.6 } as const;

/**
 * How much of the Player 2 -> camera distance is free (0.3..1). March the line through the same solids the players
 * collide with (blocked) and through the terrain: a wall, building, dungeon wall or a cliff face rising more than
 * wallUp over Player 2's feet (and steep) stops the line just short of it.
 */
export function cam2Keep(p: { x: number; y: number; z: number }, cam: { x: number; z: number }, blocked: (x: number, z: number) => boolean, ground: Ground, o = CAM2_COLLIDE): number {
  const dx = cam.x - p.x;
  const dz = cam.z - p.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) return 1;
  const n = o.samples;
  const step = len / n;
  let prev = ground(p.x, p.z);
  for (let i = 1; i <= n; i++) {
    const t = 0.18 + (i / n) * 0.82;
    const x = p.x + dx * t;
    const z = p.z + dz * t;
    if (blocked(x, z)) return Math.max(o.minKeep, t - 0.14);
    const g = ground(x, z);
    if (g - p.y > o.wallUp && g - prev > step * 0.9) return Math.max(o.minKeep, t - (0.6 + step) / len);
    prev = g;
  }
  return 1;
}

/** Smooth the keep fraction: quick in (no clipping), slow out (no pumping). */
export function easeKeep(prev: number, want: number, dt: number, o = CAM2_COLLIDE): number {
  const r = want < prev ? o.pullIn : o.letOut;
  return prev + (want - prev) * (1 - Math.exp(-r * dt));
}

/**
 * Player 2's final camera spot: pulled in along the line by keep, lifted a little when pulled in hard (so it looks
 * down over Player 2 instead of sitting in their hair), and never closer than groundGap above the ground under it.
 */
export function cam2Clamp(p: { x: number; y: number; z: number }, pose: { x: number; y: number; z: number }, keep: number, ground: Ground, o = CAM2_COLLIDE): { x: number; y: number; z: number } {
  const k = Math.max(o.minKeep, Math.min(1, keep));
  const x = p.x + (pose.x - p.x) * k;
  const z = p.z + (pose.z - p.z) * k;
  let y = p.y + (pose.y - p.y) * (0.5 + 0.5 * k) + (1 - k) * o.liftAtClose;
  y = Math.max(y, ground(x, z) + o.groundGap, ground((x + p.x) / 2, (z + p.z) / 2) + o.groundGap * 0.5);
  return { x, y, z };
}

// ---------------------------------------------------------------------------------------------------------------------
// Run 546: Player 2 sword hits

/** Player 2's blade: hits during this part of the swing (0..1), in a circle this far in front, this big. */
export const P2_SLASH = { from: 0.25, to: 0.85, ahead: 1.55, r: 2.15, cooldown: 0.26, dmg: 1 } as const;

export type P2Slash = { x: number; z: number; r: number; swing: number; hit: string[] };

/** Player 2's hit circle this frame, or null outside the cutting part of the swing. */
export function p2SlashAt(s: Pick<P2State, "x" | "z" | "yaw" | "swingT" | "swings">, prev: P2Slash | null, swingS: number = P2_TUNE.swingS, o = P2_SLASH): P2Slash | null {
  if (s.swingT <= 0) return null;
  const u = 1 - s.swingT / swingS;
  if (u < o.from || u > o.to) return null;
  return {
    x: s.x + Math.sin(s.yaw) * o.ahead,
    z: s.z + Math.cos(s.yaw) * o.ahead,
    r: o.r,
    swing: s.swings,
    hit: prev && prev.swing === s.swings ? prev.hit : [],
  };
}

/**
 * Does Player 2's slash land on this foe now? Once per swing per foe (slash.hit), inside the circle plus the foe's
 * body, and not within cooldown seconds of Player 2's last hit on that foe. Records the hit when it lands.
 */
export function p2SlashHits(slash: P2Slash | null, id: string, fx: number, fz: number, bodyR: number, now: number, lastHit: Record<string, number>, o = P2_SLASH): boolean {
  if (!slash) return false;
  if (slash.hit.includes(id)) return false;
  if (now - (lastHit[id] ?? -99) < o.cooldown) return false;
  if (Math.hypot(fx - slash.x, fz - slash.z) >= slash.r + bodyR) return false;
  slash.hit.push(id);
  lastHit[id] = now;
  return true;
}

/** Knockback direction for a foe Player 2 hit: straight away from Player 2 (unit xz). */
export function awayFrom(p: { x: number; z: number }, fx: number, fz: number, yaw: number): { nx: number; nz: number } {
  const dx = fx - p.x;
  const dz = fz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.001) return { nx: Math.sin(yaw), nz: Math.cos(yaw) };
  return { nx: dx / d, nz: dz / d };
}

// ---------------------------------------------------------------------------------------------------------------------
// Run 546: Player 1 screen projection while split screen is on

/**
 * A point Player 1's camera projected to NDC with the FULL-canvas aspect (what the camera holds outside the split
 * render) mapped to CSS px inside Player 1's own pane (left half side by side, top half stacked), clamped margin px
 * inside it so nothing spills over the divider into Player 2's half. inside = it was in the pane before the clamp.
 */
export function projectP1Split(ndcX: number, ndcY: number, w: number, h: number, layout: SplitLayout = pickLayout(w, h), margin = 8): { x: number; y: number; inside: boolean } {
  const [v] = splitViewports(w, h, layout);
  const fullAspect = Math.max(2, Math.floor(w)) / Math.max(2, Math.floor(h));
  // Same vertical FOV, narrower (or wider) pane: horizontal NDC scales by fullAspect / paneAspect.
  const nx = ndcX * (fullAspect / v.aspect);
  const top = Math.max(2, Math.floor(h)) - (v.y + v.h);
  const rx = v.x + (nx * 0.5 + 0.5) * v.w;
  const ry = top + (-ndcY * 0.5 + 0.5) * v.h;
  const m = Math.max(0, Math.min(margin, v.w / 2 - 1, v.h / 2 - 1));
  const x = Math.min(v.x + v.w - m, Math.max(v.x + m, rx));
  const y = Math.min(top + v.h - m, Math.max(top + m, ry));
  return { x, y, inside: x === rx && y === ry };
}

// ---------------------------------------------------------------------------------------------------------------------
// Viewports

export type SplitLayout = "side" | "stack";
export type Viewport = { x: number; y: number; w: number; h: number; aspect: number };

/** Landscape screens split side by side, portrait screens stack (P1 on top). */
export function pickLayout(w: number, h: number): SplitLayout {
  // NUM-93 (Kal t1515u): always top / bottom (Player 1 on top), so both players get the wide left-to-right view.
  void w;
  void h;
  return "stack";
}

/**
 * The two viewports in renderer coordinates (CSS px, origin bottom-left like gl.setViewport / setScissor).
 * Side: P1 left, P2 right. Stack: P1 top, P2 bottom. They tile the canvas exactly, no gap and no overlap.
 */
export function splitViewports(w: number, h: number, layout: SplitLayout = pickLayout(w, h)): [Viewport, Viewport] {
  w = Math.max(2, Math.floor(w));
  h = Math.max(2, Math.floor(h));
  if (layout === "side") {
    const a = Math.floor(w / 2);
    return [
      { x: 0, y: 0, w: a, h, aspect: a / h },
      { x: a, y: 0, w: w - a, h, aspect: (w - a) / h },
    ];
  }
  const top = Math.floor(h / 2);
  const bottom = h - top;
  return [
    { x: 0, y: bottom, w, h: top, aspect: w / top },
    { x: 0, y: 0, w, h: bottom, aspect: w / bottom },
  ];
}

// ---------------------------------------------------------------------------------------------------------------------
// Performance while two views draw

export type SplitPerf = {
  /** Camera far plane multiplier for both cameras. */
  farScale: number;
  /** FogCull speck threshold multiplier (bigger = more small far props skipped). */
  cullPxMul: number;
  /** Most grass the field may draw (0..1). */
  grassCap: number;
  /** Real-time shadow maps allowed. */
  shadows: boolean;
};

/** Off: no change at all. On: low/iPad trims hardest; high trims a little. */
export function splitPerf(level: "high" | "low", on: boolean): SplitPerf {
  if (!on) return { farScale: 1, cullPxMul: 1, grassCap: 1, shadows: true };
  if (level === "low") return { farScale: 0.7, cullPxMul: 1.8, grassCap: 0.3, shadows: false };
  return { farScale: 0.8, cullPxMul: 1.4, grassCap: 0.6, shadows: false };
}

/** NUM-89 SOLID_NPCS: Player 2 bumps round villagers every frame too (standing still or walking slowly). */
export function pushP2FromNpcs<T extends { x: number; z: number }>(n: T, npcs: readonly ({ x: number; z: number } | null | undefined)[], collide?: (x: number, z: number) => { x: number; z: number } | null | undefined): T {
  if (!npcs.length) return n;
  const o = npcPushOut(n.x, n.z, npcs);
  if (!o.pushed) return n;
  const c = collide ? collide(o.x, o.z) : null;
  return { ...n, x: c ? c.x : o.x, z: c ? c.z : o.z };
}

// ---------------------------------------------------------------------------------------------------------------------
// NUM-94: Split-screen projection / viewport isolation (prevents ultra-wide edge stretch & P2 viewport leak)

export const MAX_SPLIT_HFOV_DEG = 92;

/**
 * Computes a safe vertical FOV for a split-screen pane so an ultra-wide stacked pane (aspect ~3.2-3.6)
 * never stretches edge objects into giant distorted silhouettes on the far-left / far-right edges.
 */
export function splitCameraFov(baseFovDeg: number, paneAspect: number, maxHfovDeg = MAX_SPLIT_HFOV_DEG): number {
  const base = Number.isFinite(baseFovDeg) && baseFovDeg > 10 ? baseFovDeg : 50;
  const aspect = Number.isFinite(paneAspect) && paneAspect > 0.1 ? paneAspect : 1;
  const halfBaseRad = (base * Math.PI) / 360;
  const maxHalfHRad = (maxHfovDeg * Math.PI) / 360;
  const maxHalfVRad = Math.atan(Math.tan(maxHalfHRad) / aspect);
  const clampedVRad = Math.min(halfBaseRad, maxHalfVRad);
  return Math.max(24, Math.min(base, (clampedVRad * 360) / Math.PI));
}

/** Verifies the two split viewports have strictly non-overlapping integer scissor rects inside [0..w, 0..h]. */
export function viewportsDisjoint(v1: Viewport, v2: Viewport, w: number, h: number): boolean {
  const W = Math.max(2, Math.floor(w));
  const H = Math.max(2, Math.floor(h));
  const inBounds = (v: Viewport) => v.x >= 0 && v.y >= 0 && v.w > 0 && v.h > 0 && v.x + v.w <= W && v.y + v.h <= H;
  if (!inBounds(v1) || !inBounds(v2)) return false;
  const sepX = v1.x + v1.w <= v2.x || v2.x + v2.w <= v1.x;
  const sepY = v1.y + v1.h <= v2.y || v2.y + v2.h <= v1.y;
  return sepX || sepY;
}

/** Guards Player 2's world transform against NaN / Infinity / runaway coordinates so P2 never snaps onto P1's near plane. */
export function sanitizeP2Transform(
  pos: { x: number; y: number; z: number; yaw: number },
  fallback: { x: number; y: number; z: number; yaw: number },
): { x: number; y: number; z: number; yaw: number } {
  const ok = (n: number) => Number.isFinite(n) && Math.abs(n) < 10000;
  return {
    x: ok(pos.x) ? pos.x : fallback.x,
    y: ok(pos.y) ? pos.y : fallback.y,
    z: ok(pos.z) ? pos.z : fallback.z,
    yaw: Number.isFinite(pos.yaw) ? pos.yaw : fallback.yaw,
  };
}
