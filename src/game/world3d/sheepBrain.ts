/**
 * Sheep: slow, heavy, social. Unlike the hens (twitchy, solo, quick reactions) a sheep spends most of its
 * time grazing head-down, ambles at walking pace, drifts toward the flock (cohesion + separation) and,
 * when you RUN straight at it from afar (Run 177 ANIMAL_CALM: ~1.5 s unbroken, begun 10+ m away; walking up never
 * spooks it), lifts its head and trots off with a slow turn instead of a jump.
 * Pure; unit-tested in scripts/sheep-brain.test.mjs.
 */
import { chaseStep, makeChase, type Chase } from "./animalCalm";

export type SheepState = "graze" | "lookup" | "amble" | "shy";
export type Sheep = {
  x: number; z: number; yaw: number; st: SheepState; t: number; cool: number;
  homeX: number; homeZ: number; homeR: number; head: number; speed: number; seed: number;
  chase?: Chase;
};
export type Sense = { x: number; z: number; speed: number; mounted: boolean };

function rnd(s: Sheep) {
  let v = s.seed | 0 || 1;
  v ^= v << 13;
  v ^= v >>> 17;
  v ^= v << 5;
  s.seed = v;
  return ((v >>> 0) % 10000) / 10000;
}

export const SHEEP = { shyR: 4.5, fastSpeed: 6, shySpeed: 1.9, ambleSpeed: 0.45, sep: 1.25, turnK: 1.6 };

export function makeSheep(x: number, z: number, homeX: number, homeZ: number, homeR: number, seed: number): Sheep {
  return { x, z, yaw: seed * 2.3, st: "graze", t: 2 + (seed % 5), cool: 0, homeX, homeZ, homeR, head: 1, speed: 0, seed: Math.floor(seed * 104729) || 1 };
}

function turn(s: Sheep, want: number, k: number, dt: number) {
  let d = want - s.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  s.yaw += d * Math.min(1, dt * k);
}

/** One flock step. forward = (sin yaw, cos yaw). `solid` pushes out of houses/fences. */
export function stepFlock(flock: Sheep[], dt: number, hero: Sense | null, solid: ((x: number, z: number) => { x: number; z: number } | null) | null) {
  let cx = 0;
  let cz = 0;
  for (const s of flock) {
    cx += s.x;
    cz += s.z;
  }
  cx /= flock.length || 1;
  cz /= flock.length || 1;
  for (const s of flock) {
    s.t -= dt;
    s.cool = Math.max(0, s.cool - dt);
    if (hero) {
      const d = Math.hypot(s.x - hero.x, s.z - hero.z);
      const chased = chaseStep((s.chase ??= makeChase()), dt, d, hero.speed);
      if (s.st !== "shy" && s.cool <= 0 && (chased || d < 0.8)) {
        s.st = "shy";
        s.t = 1.6 + rnd(s) * 0.8;
        s.cool = 3;
      }
    }
    let want = s.yaw;
    let target = 0;
    if (s.st === "shy" && hero) {
      want = Math.atan2(s.x - hero.x, s.z - hero.z);
      target = SHEEP.shySpeed;
    } else if (s.st === "amble") {
      // Wander mostly toward the flock, pulled home near the edge.
      const toC = Math.atan2(cx - s.x, cz - s.z);
      const out = Math.hypot(s.x - s.homeX, s.z - s.homeZ) > s.homeR * 0.75;
      want = out ? Math.atan2(s.homeX - s.x, s.homeZ - s.z) : s.yaw + (toC - s.yaw) * 0.3;
      target = SHEEP.ambleSpeed;
    }
    if (s.t <= 0) {
      const r = rnd(s);
      if (s.st === "graze") {
        s.st = r < 0.55 ? "amble" : "lookup";
        s.t = s.st === "amble" ? 2 + rnd(s) * 3 : 1.2 + rnd(s) * 1.5;
        if (s.st === "amble") s.yaw += (rnd(s) - 0.5) * 1.2;
      } else {
        s.st = "graze";
        s.t = 4 + rnd(s) * 6;
      }
    }
    turn(s, want, s.st === "shy" ? SHEEP.turnK * 1.6 : SHEEP.turnK, dt);
    // Heavy: speed eases (no instant start/stop like a hen).
    s.speed += (target - s.speed) * Math.min(1, dt * (s.st === "shy" ? 2.4 : 1.2));
    const hd = s.st === "graze" ? 1 : 0;
    s.head += (hd - s.head) * Math.min(1, dt * 1.8);
    let nx = s.x + Math.sin(s.yaw) * s.speed * dt;
    let nz = s.z + Math.cos(s.yaw) * s.speed * dt;
    // Separation from flockmates.
    for (const o of flock) {
      if (o === s) continue;
      const dx = nx - o.x;
      const dz = nz - o.z;
      const d = Math.hypot(dx, dz);
      if (d < SHEEP.sep && d > 1e-4) {
        const k = (SHEEP.sep - d) * Math.min(1, dt * 4);
        nx += (dx / d) * k;
        nz += (dz / d) * k;
      }
    }
    const lim = s.homeR;
    const hx = nx - s.homeX;
    const hz = nz - s.homeZ;
    const hl = Math.hypot(hx, hz);
    if (hl > lim) {
      nx = s.homeX + (hx / hl) * lim;
      nz = s.homeZ + (hz / hl) * lim;
    }
    const p = solid ? solid(nx, nz) : null;
    if (p) {
      nx = p.x;
      nz = p.z;
    }
    s.x = nx;
    s.z = nz;
  }
}
