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
  const std = live.filter((p) => p.mapping === "standard");
  const list = (std.length ? std : live).slice().sort((a, b) => a.index - b.index);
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
});

/** Standard (Xbox) layout indices. */
export const COOP_PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5 } as const;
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
    guard: Boolean(b[COOP_PAD.LB]),
    dash: Boolean(b[COOP_PAD.RB]),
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
  dash: ["Quote"],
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

/** Tuned to match Player 1 on foot (HERO_WALK_CAP 3.8 m/s, JUMP 11.3, GRAV 48 in WorldCanvas). */
export const P2_TUNE = {
  walk: 3.8,
  dash: 7.2,
  guardWalk: 1.6,
  accel: 10,
  turn: 12,
  jump: 11.3,
  grav: 48,
  /** Highest ledge Player 2 walks up without jumping (m); higher ground blocks the step. */
  stepUp: 0.75,
  swingS: 0.34,
  swingSlow: 0.45,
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
};

export function freshP2(x: number, y: number, z: number, yaw = 0): P2State {
  return { x, y, z, yaw, vy: 0, speed: 0, grounded: true, swingT: 0, swings: 0, jumps: 0, guard: false, walkPhase: 0, jumpWas: false, swingWas: false };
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
 * One Player 2 step: camera-relative walk (dash on RB, slow while guarding or right after a swing), smooth turn,
 * jump on a fresh A press, gravity, the same world collision as Player 1 (collide), and the ground clamp: never
 * below the ground, and a ledge higher than stepUp blocks the walk unless Player 2 is in the air above it.
 */
export function stepP2(s: P2State, inp: CoopInput, camYaw: number, dt: number, ground: Ground, collide: Collide, t = P2_TUNE): P2State {
  const n: P2State = { ...s };
  dt = Math.max(0, Math.min(0.1, dt));
  const mag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
  n.guard = inp.guard;
  // sword: fresh press starts a swing
  if (inp.swing && !s.swingWas && n.swingT <= 0) {
    n.swingT = t.swingS;
    n.swings += 1;
  }
  n.swingWas = inp.swing;
  if (n.swingT > 0) n.swingT = Math.max(0, n.swingT - dt);
  let top: number = inp.dash ? t.dash : t.walk;
  if (inp.guard) top = t.guardWalk;
  if (n.swingT > 0) top *= t.swingSlow;
  const target = mag * top;
  n.speed += (target - n.speed) * (1 - Math.exp(-t.accel * dt));
  if (mag > 0.05) {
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
    n.walkPhase = (s.walkPhase + n.speed * dt * 2.1) % (Math.PI * 2);
  }
  // jump + gravity + ground clamp
  if (inp.jump && !s.jumpWas && s.grounded) {
    n.vy = t.jump;
    n.grounded = false;
    n.jumps += 1;
  }
  n.jumpWas = inp.jump;
  const g = ground(n.x, n.z);
  if (n.grounded && n.vy <= 0 && n.y - g <= 0.6) {
    // walking: stick to the ground (down slopes too)
    n.y = g;
    n.vy = 0;
  } else {
    n.vy -= t.grav * dt;
    n.y += n.vy * dt;
    n.grounded = false;
    if (n.y <= g) {
      n.y = g;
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
// Viewports

export type SplitLayout = "side" | "stack";
export type Viewport = { x: number; y: number; w: number; h: number; aspect: number };

/** Landscape screens split side by side, portrait screens stack (P1 on top). */
export function pickLayout(w: number, h: number): SplitLayout {
  return w >= h ? "side" : "stack";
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
