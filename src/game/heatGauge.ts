// Run 479 HEAT_GAUGE: a small on-screen gauge that warms up as the hero gets near hidden things (buried chests and
// secret chests). Our own little round dial with a needle, not copied from any other game. Pure data + math here (node tests
// load this file); the drawing is components/HeatGauge.tsx.

export type HeatSpot = { key: string; x: number; z: number; done: (s: { openedChests?: readonly string[]; seenItems?: readonly string[]; hasPole?: boolean }) => boolean };

const opened = (id: string) => (s: { openedChests?: readonly string[] }) => (s.openedChests ?? []).includes(id);
const seen = (id: string) => (s: { seenItems?: readonly string[] }) => (s.seenItems ?? []).includes("s:" + id);

/** Hidden things in the meadow. Buried caches use the pay: flag, secret chests their own flags. */
export const HEAT_SPOTS: HeatSpot[] = [
  { key: "field-cache-east", x: 142, z: -38, done: opened("pay:field-cache-east") },
  { key: "field-cache-west", x: -128, z: -36, done: opened("pay:field-cache-west") },
  { key: "field-cache-south", x: 28, z: -188, done: opened("pay:field-cache-south") },
  { key: "dock-pole", x: -91.56, z: -172.65, done: (s) => (s.openedChests ?? []).includes("secret:dock-pole") || Boolean(s.hasPole) },
  { key: "keep-back", x: 7.8, z: -34.6, done: opened("secret:keep-back") },
];

/** Farther than this (metres) the gauge is cold. */
export const HEAT_FAR = 45;
/** Closer than this it is burning hot. */
export const HEAT_NEAR = 2.5;

/** 0 (cold) .. 1 (burning) for a distance in metres. */
export function heatFor(d: number): number {
  if (!Number.isFinite(d) || d >= HEAT_FAR) return 0;
  if (d <= HEAT_NEAR) return 1;
  const t = (HEAT_FAR - d) / (HEAT_FAR - HEAT_NEAR);
  return t * t * (3 - 2 * t);
}

/** Heat from the nearest hidden thing that is still there. */
export function heatAt(x: number, z: number, save: { openedChests?: readonly string[]; seenItems?: readonly string[]; hasPole?: boolean }, spots: readonly HeatSpot[] = HEAT_SPOTS): number {
  let best = 0;
  for (const s of spots) {
    if (s.done(save)) continue;
    const h = heatFor(Math.hypot(x - s.x, z - s.z));
    if (h > best) best = h;
  }
  return best;
}

/** Kid-friendly word for a heat level. */
export function heatWord(h: number): string {
  if (h >= 0.92) return "Burning!";
  if (h >= 0.6) return "Hot";
  if (h >= 0.3) return "Warm";
  if (h > 0.04) return "Cool";
  return "Cold";
}
