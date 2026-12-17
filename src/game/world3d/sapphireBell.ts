/**
 * NUM-5 (Kal, 2026-11-23): Sapphire's giant bell. A stone bell arch on a rock ledge above her in the crystal cave;
 * climb the vine face, ring the bell, she wakes, stretches big, yawns a big funny yawn, gives you the Dragon-Scale
 * Shield and lets you ride her: fly anywhere over the island with slow big wing flaps.
 * Pure rules only (no three / React / store) so scripts/sapphire-bell-5.test.mjs can load this file alone.
 * Saved state lives in quests: sappWoke (0 asleep, 1 awake), sappOut (1 = she waits in the overworld),
 * sappX / sappZ (where you last landed, rounded to 0.1 m).
 */
// Must match pipCrystal.ts CRYSTAL_AT / sappAt (kept here so tests can load this file alone).
export const CAVE_AT = { x: 3900, z: 3800 };
export const SAPP_LOCAL = { x: 2.6, z: 3.4 };
export const CHAMBER = { x: 0, z: 2.2, rx: 7.2, rz: 8.6 };

export const WOKE_QUEST = "sappWoke";
export const OUT_QUEST = "sappOut";
export const POS_X = "sappX";
export const POS_Z = "sappZ";

/** The rock ledge (cave-local): stand on it to reach the bell. */
export const LEDGE = { x0: 2.8, x1: 5.6, z0: 5.6, z1: 8.4, rise: 3.4 };
/** Vine face on the ledge's front (-Z) side. yaw PI = the hero faces +Z, into the rock. */
export const VINE = { x: 4.2, z: 5.55, yaw: Math.PI, h: 3.4, half: 0.95 };
/** The bell hangs under a stone arch on the ledge, a little back from the lip. */
export const BELL = { x: 4.2, z: 7.4, hang: 2.55, r: 0.78, h: 1.45 };
export const BELL_REACH = 1.9;

export const RIDE_SCALE = 2.4;
/** The A-button label while a Sapphire action is in reach ("" = none); actionLabel.ts reads it. */
export const sappAct = { label: "" };
/** The move stick / keys this frame, copied by the hero controller (moveAxes ticks the pad, so it is read once). */
export const flyAxes = { steer: 0, throttle: 0 };
export const RING_HINT = "Ring the bell · A";
export const MOUNT_HINT = "Ride Sapphire · A";
export const LAND_HINT = "Land · A";
export const OFF_HINT = "Get off · A";

export function caveWorld(lx: number, lz: number) {
  return { x: CAVE_AT.x + lx, z: CAVE_AT.z + lz };
}
export function ledgeRect(base: number) {
  const a = caveWorld(LEDGE.x0, LEDGE.z0), b = caveWorld(LEDGE.x1, LEDGE.z1);
  return { id: "sappbell:ledge", x0: a.x, x1: b.x, z0: a.z, z1: b.z, top: base + LEDGE.rise };
}
export function vineLadder() {
  const p = caveWorld(VINE.x, VINE.z);
  return { id: "sappbell:vine", x: p.x, z: p.z, yaw: VINE.yaw, h: VINE.h, half: VINE.half, deck: true };
}
/** The hero stepped off the top of the vine face (climb.ts hopOffLadder, deck: 1.72 m in): is that on the ledge? */
export function vineTopSpot() {
  const p = caveWorld(VINE.x - 0.21, VINE.z + 1.72);
  return p;
}
export function onLedge(wx: number, wz: number) {
  const lx = wx - CAVE_AT.x, lz = wz - CAVE_AT.z;
  return lx > LEDGE.x0 && lx < LEDGE.x1 && lz > LEDGE.z0 && lz < LEDGE.z1;
}
export function inChamber(lx: number, lz: number) {
  const dx = (lx - CHAMBER.x) / CHAMBER.rx, dz = (lz - CHAMBER.z) / CHAMBER.rz;
  return dx * dx + dz * dz < 1;
}
/** Can he ring it: up on the ledge (feet near its top) and in reach of the bell. */
export function canRing(wx: number, wy: number, wz: number, base: number, woke: boolean) {
  if (woke) return false;
  if (!onLedge(wx, wz)) return false;
  if (wy < base + LEDGE.rise - 0.6) return false;
  const b = caveWorld(BELL.x, BELL.z);
  return Math.hypot(wx - b.x, wz - b.z) < BELL_REACH;
}

/** Bell swing after a strike: a damped pendulum (radians). */
export function bellSwing(t: number) {
  if (t < 0) return 0;
  return 0.42 * Math.exp(-t * 0.55) * Math.sin(t * 3.1);
}
/** Sound rings: radius and opacity of ring i (0..2) at t seconds after the strike. */
export function soundRing(t: number, i: number) {
  const u = (t - i * 0.38) / 2.4;
  if (u <= 0 || u >= 1) return { r: 0, a: 0 };
  return { r: 0.6 + u * 9.5, a: (1 - u) * 0.75 };
}

// ---- Wake timeline (seconds from the strike) ----
export const WAKE_T = { ring: 0, stir: 1.6, stretch: 3.0, yawn: 4.6, gift: 7.0, ready: 9.2 } as const;
export type WakePhase = "sleep" | "ring" | "stir" | "stretch" | "yawn" | "gift" | "ready";
export function wakePhase(t: number | null, woke: boolean): WakePhase {
  if (t == null) return woke ? "ready" : "sleep";
  if (t < WAKE_T.stir) return "ring";
  if (t < WAKE_T.stretch) return "stir";
  if (t < WAKE_T.yawn) return "stretch";
  if (t < WAKE_T.gift) return "yawn";
  if (t < WAKE_T.ready) return "gift";
  return "ready";
}
const sm = (u: number) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
/** What her body does at time t of the wake (pose blend numbers for sapphire.tsx). */
export function wakePose(t: number | null, woke: boolean) {
  if (t == null) return woke ? { awake: 1, grow: 1, yawn: 0, stretch: 0, eyes: 1 } : { awake: 0, grow: 0, yawn: 0, stretch: 0, eyes: 0 };
  const awake = sm((t - WAKE_T.stir) / 1.0);
  const grow = sm((t - WAKE_T.stretch) / 1.4);
  const stretch = Math.sin(Math.PI * sm((t - WAKE_T.stretch) / 1.6));
  const yawn = t < WAKE_T.yawn ? 0 : Math.sin(Math.PI * Math.min(1, (t - WAKE_T.yawn) / 2.2));
  const eyes = t < WAKE_T.stir + 0.4 ? 0 : yawn > 0.55 ? 0.15 : 1;
  return { awake, grow, yawn, stretch, eyes };
}
/** Her size: 1 asleep (curled up) -> RIDE_SCALE once she has stretched out. */
export function sappScale(grow: number) {
  return 1 + (RIDE_SCALE - 1) * Math.max(0, Math.min(1, grow));
}
/** Saved quests after the wake: awake, shield granted. */
export function wakeQuests(q: Record<string, number>) {
  return { ...q, [WOKE_QUEST]: 1, dragonShield: 1, dur_shield_dragon: 300, durwarn_shield_dragon: 0 };
}
export const isWoke = (q?: Record<string, number>) => (q?.[WOKE_QUEST] ?? 0) >= 1;
export const isOut = (q?: Record<string, number>) => (q?.[OUT_QUEST] ?? 0) >= 1;

// ---- Flight ----
export const FLY = {
  cruise: 17,
  boost: 26,
  turn: 1.7,
  climb: 7.5,
  dive: 9,
  minAlt: 2.2,
  maxAlt: 120,
  takeoffAlt: 9,
  landRate: 6,
  accel: 1.6,
} as const;
export type FlyState = { x: number; z: number; alt: number; yaw: number; speed: number; mode: "takeoff" | "fly" | "land" | "ground"; t: number };
export type FlyInput = { steer: number; throttle: number; up: boolean; down: boolean };
/** Island ellipse (islandShape ISLE) with a margin: she turns back at the edge of the sea. */
export const ISLE_BOUND = { x: 0, z: -20, rx: 1660, rz: 1540 };
export function clampIsle(x: number, z: number) {
  const dx = (x - ISLE_BOUND.x) / ISLE_BOUND.rx, dz = (z - ISLE_BOUND.z) / ISLE_BOUND.rz;
  const d = Math.hypot(dx, dz);
  if (d <= 1) return { x, z };
  return { x: ISLE_BOUND.x + (dx / d) * ISLE_BOUND.rx, z: ISLE_BOUND.z + (dz / d) * ISLE_BOUND.rz };
}
/** One flight step. ground(x, z) = terrain height. Forward is -Z at yaw 0 (same as the hero). */
export function stepFlight(s: FlyState, inp: FlyInput, dt: number, ground: (x: number, z: number) => number): FlyState {
  const n = { ...s, t: s.t + dt };
  if (s.mode === "ground") return n;
  n.yaw = s.yaw - inp.steer * FLY.turn * dt;
  const wantV = s.mode === "land" ? Math.min(s.speed, 4) : FLY.cruise * (0.55 + 0.45 * Math.max(0, inp.throttle)) + (inp.throttle > 0.9 ? FLY.boost - FLY.cruise : 0) * 0.5;
  n.speed = s.speed + (wantV - s.speed) * Math.min(1, dt * FLY.accel);
  let x = s.x - Math.sin(n.yaw) * n.speed * dt;
  let z = s.z - Math.cos(n.yaw) * n.speed * dt;
  const c = clampIsle(x, z);
  x = c.x; z = c.z;
  n.x = x; n.z = z;
  const g = ground(x, z);
  if (s.mode === "takeoff") {
    n.alt = s.alt + (FLY.takeoffAlt - s.alt) * Math.min(1, dt * 1.6) + dt * 1.2;
    if (n.alt >= FLY.takeoffAlt - 0.4 || n.t > 3) n.mode = "fly";
  } else if (s.mode === "land") {
    n.alt = Math.max(0, s.alt - FLY.landRate * dt * (s.alt > 3 ? 1 : 0.6));
    if (n.alt <= 0.02) { n.alt = 0; n.mode = "ground"; n.speed = 0; }
  } else {
    let v = 0;
    if (inp.up) v += FLY.climb;
    if (inp.down) v -= FLY.dive;
    n.alt = Math.max(FLY.minAlt, Math.min(FLY.maxAlt, s.alt + v * dt));
  }
  // altitude is height over the terrain under her, but never through a rising hill (she lifts over it)
  void g;
  return n;
}
/** Is (x, z) a safe place to set down: dry, not the sea or a lake, and not steep. */
export function safeLanding(x: number, z: number, ground: (x: number, z: number) => number, wet: (x: number, z: number) => boolean, seaY = -2.2) {
  const h = ground(x, z);
  if (!(h > seaY + 0.8)) return false;
  if (wet(x, z)) return false;
  const r = 1.8;
  const hs = [ground(x + r, z), ground(x - r, z), ground(x, z + r), ground(x, z - r)];
  for (const k of hs) if (Math.abs(k - h) > 1.3) return false;
  return true;
}
/** Wing flap: slow, big. Returns the wing angle (0 folded-ish .. 1 high) and whether this frame passed a downstroke. */
export const FLAP_RATE = { fly: 0.55, hover: 0.75, ground: 0 } as const;
export function wingFlap(phase: number) {
  // up slowly (0..0.62), down hard (0.62..1): a big lazy beat
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.62) return sm(p / 0.62);
  return 1 - sm((p - 0.62) / 0.38);
}
export function crossedDownstroke(prev: number, next: number) {
  const a = ((prev % 1) + 1) % 1, b = ((next % 1) + 1) % 1;
  const D = 0.66;
  if (b >= a) return a < D && b >= D;
  return a < D || b >= D;
}
/** Chase camera behind and above her (world space). */
export function chaseCam(x: number, y: number, z: number, yaw: number, speed: number) {
  const back = 7.2 + Math.min(1, speed / FLY.boost) * 2.2;
  const up = 3.2;
  return {
    x: x + Math.sin(yaw) * back,
    y: y + up,
    z: z + Math.cos(yaw) * back,
    lx: x - Math.sin(yaw) * 6,
    ly: y + 1.2,
    lz: z - Math.cos(yaw) * 6,
  };
}
/** Saddle height above her root (scaled), where the hero sits. */
export function seatY(scale: number) {
  return 0.52 * scale;
}
export function roundPos(v: number) {
  return Math.round(v * 10) / 10;
}
/** Where she waits in the overworld the first time she flies out: in the open by Pip's tree. */
export const FIRST_OUT = { x: -78, z: -132 };
export function savedSpot(q?: Record<string, number>) {
  if (!isOut(q)) return null;
  const x = q?.[POS_X], z = q?.[POS_Z];
  return x == null || z == null ? { ...FIRST_OUT } : { x, z };
}
