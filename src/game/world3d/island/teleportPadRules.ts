/**
 * NUM-148 TELEPORT LAUNCH PADS (Kal, Dec 22: "every time you teleport, it should show you land on a little circle on
 * the ground with fence guard around it, and then it shoots you up really, really high, so you can fly with your kite"
 * and "whenever you get on one and you haven't teleported, it shouldn't do it ... it should show the spring under it
 * once it shoots up, and it should like bounce back and forth ... And have a boing sound effect").
 * Pure numbers so node tests can load it.
 */
import { WAYSTONES, arriveAt } from "./waystoneRules";

/** Radius of the little landing circle (m). */
export const PAD_R = 1.35;
/** Radius of the fence ring round it (m). */
export const FENCE_R = 1.8;
/** Fence posts round the ring, with a gap on the side facing away from the waystone. */
export const FENCE_POSTS = 12;
/** Upward speed of the launch (m/s). With the hero's rise gravity (48) that peaks about 60 m above the pad. */
export const LAUNCH_VY = 76;
/** Seconds the hero stands on the pad after landing before it shoots him up. */
export const PAD_WAIT_S = 0.9;
/** Seconds the launch cutscene keeps the camera after the shot before handing control back (he is still high up). */
export const LAUNCH_SHOW_S = 1.25;
/** Seconds the spring stays out and wobbles after the launch. */
export const SPRING_S = 3.2;

export type PadSpot = { id: string; x: number; z: number; yaw: number };

/** One pad per waystone, centred on the spot teleports arrive at. */
export const TELEPORT_PADS: readonly PadSpot[] = WAYSTONES.map((w) => {
  const a = arriveAt(w);
  return { id: w.id, x: a.x, z: a.z, yaw: w.yaw };
});

/** The pad a teleport to (x, z) lands on, or null if that spot is not a waystone arrival (dev warps, loads...). */
export function padAtArrival(x: number, z: number): PadSpot | null {
  for (const p of TELEPORT_PADS) if (Math.hypot(p.x - x, p.z - z) < 0.6) return p;
  return null;
}

/**
 * Spring stretch after the launch, in metres of coil height above its squashed rest (0 = hidden / squashed).
 * It pops out fast, then wobbles up and down with a dying bounce.
 */
export function springStretch(t: number): number {
  if (!(t >= 0) || t > SPRING_S) return 0;
  const pop = Math.min(1, t / 0.18);
  const wob = Math.exp(-t * 1.15) * Math.cos(t * 11.5);
  return Math.max(0.04, pop * (0.95 + 0.55 * wob));
}

/** How far the spring has sunk back out of sight at the end (1 = fully shown, 0 = gone). */
export function springFade(t: number): number {
  if (!(t >= 0) || t > SPRING_S) return 0;
  return Math.min(1, t / 0.12) * Math.min(1, (SPRING_S - t) / 0.6);
}

/** The pad whose circle is within r of (x, z), or null. */
export function nearestPad(x: number, z: number, r: number): PadSpot | null {
  let best: PadSpot | null = null;
  for (const p of TELEPORT_PADS) if (Math.hypot(p.x - x, p.z - z) < r) { best = p; r = Math.hypot(p.x - x, p.z - z); }
  return best;
}
