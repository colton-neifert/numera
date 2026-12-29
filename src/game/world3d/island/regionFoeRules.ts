/**
 * Run 330 REGION_FOES (Payton: "work on enemies" for the new island places). Pure data + rules, no imports.
 * One small hopping critter family in the shared Numeria look; each place only changes its colours and one prop.
 * Run 335: they are squat horned-toad / frog creatures now (smooth body + head, clear face, folded legs, toes):
 *   ember  : Cinder Hopper (volcano) — charcoal crust, glowing orange cracks, two little horns
 *   frost  : Frost Hopper (snow peaks) — pale ice-blue, a crest of ice shards
 *   marsh  : Bog Hopper (rainy marsh) — mossy green, a leaf hat
 *   dunes  : Dune Hopper (sunny dunes) — sandy tan, a frilled collar
 *   pine   : Bark Hopper (pinewood) — bark brown, a pinecone-scale back
 * Bloodless: a defeated hopper pops in a purple burst of dark smoke and drops meat (animals) or a creature part
 * (gross / bog critters). They respawn once you are far away. They flick a long tongue as their attack.
 * Their own switch (REGION_FOES_ON), separate from the old monsters' enemiesOn(); ?enemies=0 still turns them off.
 */
export type FoeKind = "ember" | "frost" | "marsh" | "dunes" | "pine";
export type FoeSpot = { kind: FoeKind; x: number; z: number };

export const REGION_FOES_ON = true;

/** Homes, a short walk from each region's waystone (not on it: the stones stay a safe spot). */
export const REGION_FOES: readonly FoeSpot[] = [
  // Run 398 PACKS (Payton, Dec 1: "small packs of the same kind, not crowded"): one pack of two per place, standing
  // about 7 m apart at one home, instead of two lone hoppers 120 m apart. Same total (10), same kind in each place.
  { kind: "ember", x: -700, z: 700 },
  { kind: "ember", x: -694, z: 704 },
  { kind: "frost", x: -140, z: 925 },
  { kind: "frost", x: -134, z: 929 },
  { kind: "marsh", x: -790, z: -840 },
  { kind: "marsh", x: -784, z: -836 },
  { kind: "dunes", x: 925, z: -440 },
  { kind: "dunes", x: 931, z: -436 },
  { kind: "pine", x: -975, z: -120 },
  { kind: "pine", x: -969, z: -116 },
];
/** A pack: foes of the same kind within this many metres of each other. */
export const FOE_PACK_R = 12;

export const FOE_WANDER_R = 8;
export const FOE_SEE_R = 13;
export const FOE_LEASH_R = 22;
export const FOE_HIT_R = 1.9;
export const FOE_TOUCH_R = 0.9;
export const FOE_RESPAWN_FAR = 140;
export const FOE_SPEED = 3.2;
export const FOE_COINS = 2;

export type FoeState = { x: number; z: number; yaw: number; alive: boolean; dieT?: number; clouded?: boolean; hop: number; tx: number; tz: number; wait: number; tongue: number; tongueCool: number };

export function foeStart(s: FoeSpot): FoeState {
  return { x: s.x, z: s.z, yaw: 0, alive: true, hop: 0, tx: s.x, tz: s.z, wait: 0, tongue: 0, tongueCool: 0 };
}

/**
 * One step: chase the hero when near (never past the leash from home), otherwise wander between random points
 * near home. `rnd` is injected so tests are deterministic.
 */
export function foeStep(f: FoeState, home: FoeSpot, hx: number, hz: number, dt: number, rnd: () => number) {
  const dHero = Math.hypot(hx - f.x, hz - f.z);
  const heroHome = Math.hypot(hx - home.x, hz - home.z);
  if (dHero < FOE_SEE_R && heroHome < FOE_LEASH_R) {
    f.tx = hx;
    f.tz = hz;
    f.wait = 0;
  } else if (f.wait > 0) {
    f.wait -= dt;
  } else if (Math.hypot(f.tx - f.x, f.tz - f.z) < 0.4 || Math.hypot(f.tx - home.x, f.tz - home.z) > FOE_WANDER_R + 0.5) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * FOE_WANDER_R;
    f.tx = home.x + Math.cos(a) * r;
    f.tz = home.z + Math.sin(a) * r;
    f.wait = 0.6 + rnd() * 1.4;
  }
  const dx = f.tx - f.x;
  const dz = f.tz - f.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.3 && f.wait <= 0) {
    const step = Math.min(d, FOE_SPEED * dt);
    f.x += (dx / d) * step;
    f.z += (dz / d) * step;
    f.yaw = Math.atan2(dx, dz);
    f.hop += dt * 7;
  }
  // Never leave the leash ring around home.
  const hd = Math.hypot(f.x - home.x, f.z - home.z);
  if (hd > FOE_LEASH_R) {
    f.x = home.x + ((f.x - home.x) / hd) * FOE_LEASH_R;
    f.z = home.z + ((f.z - home.z) / hd) * FOE_LEASH_R;
  }
}

/** Hop height (m) for the bounce phase: a quick arc, then a rest on the ground. */
export function hopY(hop: number) {
  const u = hop % Math.PI;
  return u < Math.PI * 0.8 ? Math.sin(u / 0.8) * 0.45 : 0;
}

/** How far the tongue sticks out (m) during a flick lasting TONGUE_FLICK seconds. 0 at start and end. */
export const TONGUE_MAX = 1.35;
export const TONGUE_FLICK = 0.48;
export const TONGUE_COOL = 1.35;
export function tongueReach(t: number) {
  const u = t / TONGUE_FLICK;
  if (u <= 0 || u >= 1) return 0;
  return (u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6) * TONGUE_MAX;
}
