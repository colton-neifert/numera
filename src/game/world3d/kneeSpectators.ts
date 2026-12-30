/**
 * NUM-220: sideline spectator benches (both sidelines), fan reactions (cheer / aww),
 * and hero sit-and-wait on a bench while a match is running.
 * Pure module (no THREE / React) so node tests can load it directly.
 */
import { toWorld, type KneeField } from "./kneeBallRules";
import type { KneeMatch } from "./kneeBallSim";

export type SpectatorMood = "watch" | "cheer" | "aww";

export type BenchSpec = {
  id: string;
  side: 1 | -1;
  u: number;
  v: number;
  x: number;
  z: number;
  yaw: number;
};

export type FanSeat = {
  id: number;
  benchId: string;
  side: 1 | -1;
  x: number;
  z: number;
  yaw: number;
};

export type HeroSeat = {
  benchId: string;
  side: 1 | -1;
  x: number;
  z: number;
  yaw: number;
  standX: number;
  standZ: number;
};

const BENCH_US = [-18, 0, 18] as const;
const BENCH_OFFSET_V = 2.2;

/** Seat planks shared by the bench meshes and the villagers sitting on them. */
export const SOUTH_BENCH_SEAT = { y: 0.5, thickness: 0.16 };
export const NORTH_BENCH_SEAT = { y: 0.48, thickness: 0.1 };

/** Six benches total: 3 along +v sideline and 3 along -v sideline, clear of bales and doors. */
export function sidelineBenches(f: KneeField): BenchSpec[] {
  const out: BenchSpec[] = [];
  for (const side of [1, -1] as const) {
    const v = side * (f.d / 2 + BENCH_OFFSET_V);
    for (let i = 0; i < BENCH_US.length; i++) {
      const u = BENCH_US[i]!;
      const w = toWorld(f, u, v);
      const yaw = Math.atan2(-(f.x - w.x), -(f.z - w.z));
      out.push({ id: `bench-${side > 0 ? "s" : "n"}-${i}`, side, u, v, x: w.x, z: w.z, yaw });
    }
  }
  return out;
}

/** 10 spectator villagers seated across both sidelines (leaving open seats for the hero). */
export function spectatorSeats(f: KneeField): FanSeat[] {
  const benches = sidelineBenches(f);
  const out: FanSeat[] = [];
  let id = 0;
  const offsets: Record<number, number[]> = {
    0: [-0.95, 0.95],
    1: [-1.05],
    2: [-0.95, 0.95],
  };
  for (const b of benches) {
    const idx = Number(b.id.slice(-1));
    const duList = offsets[idx] ?? [0];
    for (const du of duList) {
      const w = toWorld(f, b.u + du, b.v);
      out.push({ id: id++, benchId: b.id, side: b.side, x: w.x, z: w.z, yaw: b.yaw });
    }
  }
  return out;
}

/** Open seats where the hero can sit and watch a match. */
export function heroBenchSeats(f: KneeField): HeroSeat[] {
  const benches = sidelineBenches(f);
  return benches.map((b) => {
    const du = b.id.endsWith("-1") ? 0.65 : 0;
    const w = toWorld(f, b.u + du, b.v);
    const stand = toWorld(f, b.u + du, b.v + b.side * 1.15);
    return {
      benchId: b.id,
      side: b.side,
      x: w.x,
      z: w.z,
      yaw: b.yaw,
      standX: stand.x,
      standZ: stand.z,
    };
  });
}

export function nearestHeroSeat(f: KneeField, x: number, z: number, maxDist = 3.2): HeroSeat | null {
  let best: HeroSeat | null = null;
  let bd = maxDist;
  for (const s of heroBenchSeats(f)) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export const spectatorState = {
  mood: "watch" as SpectatorMood,
  moodT: 0,
  heroSitting: false,
  heroSeat: null as HeroSeat | null,
};

/** React to match events: goals & big tackles trigger cheering; misses/own-stack bounces trigger "aww". */
export function reactSpectators(events: readonly string[]) {
  for (const e of events) {
    if (e === "goal") {
      spectatorState.mood = "cheer";
      spectatorState.moodT = 2.8;
    } else if (e === "tackle") {
      if (spectatorState.moodT < 1.2) {
        spectatorState.mood = "cheer";
        spectatorState.moodT = 1.4;
      }
    } else if (e === "hay") {
      spectatorState.mood = "aww";
      spectatorState.moodT = 1.8;
    }
  }
}

export function stepSpectators(dt: number, m: KneeMatch | null) {
  if (spectatorState.moodT > 0) {
    spectatorState.moodT = Math.max(0, spectatorState.moodT - dt);
    if (spectatorState.moodT <= 0) spectatorState.mood = "watch";
  }
  if (m && m.ball.mode === "loose" && m.ball.bounces >= 1 && m.shotTeam != null && spectatorState.mood === "watch") {
    spectatorState.mood = "aww";
    spectatorState.moodT = 1.4;
  }
}

export function resetSpectatorsForTest() {
  spectatorState.mood = "watch";
  spectatorState.moodT = 0;
  spectatorState.heroSitting = false;
  spectatorState.heroSeat = null;
}
