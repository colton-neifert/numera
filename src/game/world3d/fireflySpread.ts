/**
 * Run 398 FIREFLY_SPREAD: the woods fireflies used to circle 0.7-1.6 m from the hero in a tight knot. Now each one has its
 * own home ring (1.4-7.5 m out), height (0.4-3 m) and slow drift, so they scatter through the trees and he sees them
 * around him instead of a swarm on top of him. Pure maths (no three) so it can be tested.
 */
export const FIREFLY_N = 24;
export const FIREFLY_MIN_R = 1.4;
export const FIREFLY_MAX_R = 7.5;

const fract = (v: number) => v - Math.floor(v);

/** Offset from the hero (metres) for firefly `i` at time `t` (seconds). */
export function fireflyOffset(i: number, t: number): { x: number; y: number; z: number } {
  const u = fract(Math.sin(i * 12.9898) * 43758.5453);
  const w = fract(Math.sin(i * 78.233 + 1.7) * 24634.6345);
  const r = FIREFLY_MIN_R + u * (FIREFLY_MAX_R - FIREFLY_MIN_R);
  const dir = i % 2 ? 1 : -1;
  const a = (i / FIREFLY_N) * Math.PI * 2 + w * 3 + dir * t * (0.05 + 0.06 * u);
  const wob = Math.sin(t * (0.6 + w) + i * 2.1) * 0.7;
  return {
    x: Math.cos(a) * (r + wob),
    y: 0.4 + w * 2.6 + Math.sin(t * 1.7 + i) * 0.3,
    z: Math.sin(a) * (r + wob),
  };
}
