import { live } from "./live";
import { sfx } from "../audio";
import { heightAt } from "./field";

/**
 * One reward for every secret: a rising chime, a gold sparkle burst at the hero and a "Secret found!" toast.
 * Callers already guard with live.smashed[key]; this keeps its own per-key set too, so a key can only
 * ever fire once per session even if a caller forgets the guard.
 */
const fired = new Set<string>();
export const secretToast = { t: -1, n: 0 };

export function secretFound(key: string) {
  if (!key || fired.has(key)) return;
  fired.add(key);
  secretToast.t = typeof performance !== "undefined" ? performance.now() : 0;
  secretToast.n++;
  sfx.secretFound();
  const y = heightAt(live.x, live.z) + 1.1;
  if (live.hitSparks.length > 30) live.hitSparks.splice(0, live.hitSparks.length - 18);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    live.hitSparks.push({ x: live.x, y, z: live.z, t: 0, vx: Math.cos(a) * 2.2, vy: 3.2 + (i % 3) * 0.9, vz: Math.sin(a) * 2.2 });
  }
  if (typeof window !== "undefined") {
    const w = window as unknown as { __secretFound?: string[] };
    (w.__secretFound ??= []).push(key);
  }
}
