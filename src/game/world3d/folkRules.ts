// Run 416 ALIVE_FOLK (Payton 12/7: "people should sit down on the ground, squat, dig ... when enemies are around a
// villager they get scared, run away and say Help me! ... kill the enemy, talk to them, they give you a prize like a
// meal that gives a bunch of hearts and speeds you up for five minutes"). Pure rules (no imports) so node tests can
// load this file directly. The scene lives in folkLife.tsx; the foe side is the `prey` branch in WorldCanvas FoeBody.

export type FolkAct = "idle" | "sitGround" | "squat" | "dig" | "sweep" | "tend" | "carry" | "cower" | "down";
export type FolkPhase = "calm" | "danger" | "saved" | "thanked";
export type GiftKind = "meal" | "rupees" | "roast";

/** A foe this close to a villager scares them (m). */
export const SCARE_R = 10;
/** A foe this close can knock the villager down (m). */
export const KNOCK_R = 1.25;
/** Seconds on the ground after a knock, then they scramble up and run again. */
export const DOWN_S = 1.6;
/** Flee stays inside this ring round the villager's work spot so the chasing foes stay on their leash. */
export const FLEE_RING = 7.5;

/** The home-cooked meal: 10 hearts back (4 hp a heart) and 5 minutes of quick feet. */
export const MEAL = { hp: 40, fastS: 300, mul: 1.35 } as const;

/** Which chore a calm villager is doing now: each spot cycles its own list, ~16 s a chore, 2 s stand between. */
export function choreAt(list: readonly FolkAct[], t: number, seed: number): FolkAct {
  if (!list.length) return "idle";
  const slot = 18;
  const u = t + seed * 7.3;
  const i = Math.floor(u / slot);
  const inSlot = u - i * slot;
  if (inSlot > slot - 2) return "idle";
  return list[((i % list.length) + list.length) % list.length]!;
}

/** Nearest foe inside r of (x, z), or null. */
export function nearestThreat(x: number, z: number, foes: readonly { x: number; z: number }[], r = SCARE_R): { x: number; z: number; d: number } | null {
  let best: { x: number; z: number; d: number } | null = null;
  for (const f of foes) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < r && (!best || d < best.d)) best = { x: f.x, z: f.z, d };
  }
  return best;
}

/**
 * Unit run direction: away from the threat, bent back toward home once the villager is past most of FLEE_RING
 * (so they circle round their spot instead of running off into the hills).
 */
export function fleeDir(x: number, z: number, threat: { x: number; z: number }, home: { x: number; z: number }, ring = FLEE_RING): { x: number; z: number } {
  let ax = x - threat.x;
  let az = z - threat.z;
  let al = Math.hypot(ax, az);
  if (al < 1e-4) { ax = 1; az = 0; al = 1; }
  ax /= al; az /= al;
  const hx = home.x - x;
  const hz = home.z - z;
  const hd = Math.hypot(hx, hz);
  const pull = Math.max(0, Math.min(1, (hd - ring * 0.55) / (ring * 0.45)));
  if (pull > 0 && hd > 1e-4) {
    // Turn sideways round home (tangent), not straight back into the foe.
    const tx = -hz / hd, tz = hx / hd;
    const side = tx * ax + tz * az >= 0 ? 1 : -1;
    ax = ax * (1 - pull) + (tx * side + hx / hd * 0.35) * pull;
    az = az * (1 - pull) + (tz * side + hz / hd * 0.35) * pull;
    const l = Math.hypot(ax, az) || 1;
    ax /= l; az /= l;
  }
  return { x: ax, z: az };
}

/** Rescue state for one villager. `alive` = their attackers still standing; `claimed` = prize already given (saved). */
export function rescuePhase(prev: FolkPhase, alive: number, threatened: boolean, claimed: boolean): FolkPhase {
  if (claimed) return "thanked";
  if (alive <= 0) return prev === "calm" && !threatened ? "saved" : "saved";
  if (threatened || prev === "danger") return "danger";
  return "calm";
}

/** Prize text for a gift (kid-friendly, spoiler-free). */
export function giftLine(kind: GiftKind, who: string): string {
  if (kind === "meal") return `${who} gave you a warm home-cooked stew! It's in your Backpack under Food. Eat it to fill your hearts and get speedy feet for 5 minutes!`;
  if (kind === "roast") return `${who} gave you two Roast Meats from the cook pot! They're in your Backpack.`;
  return `${who} gave you 30 glimmers from the garden jar!`;
}

/** Count down quick feet (seconds of play, so a pause does not eat it). */
export function tickFast(left: number, dt: number): number {
  return Math.max(0, left - Math.max(0, dt));
}

/** "4:59" style timer for the buff chip. */
export function fastLabel(left: number): string {
  const s = Math.ceil(Math.max(0, left));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Run 416: what a villager thinks out loud. Words that fit the chore they are doing win most of the time
 *  (r1 < 0.7); otherwise any of their place's words. r1, r2 are 0..1 randoms. */
export function pickThought(general: string[], doing: Partial<Record<FolkAct, string[]>> | undefined, act: FolkAct, r1: number, r2: number): string {
  const fit = doing?.[act];
  const pool = fit && fit.length && (r1 < 0.7 || !general.length) ? fit : general;
  if (!pool.length) return "";
  return pool[Math.min(pool.length - 1, Math.floor(r2 * pool.length))]!;
}

/**
 * Run 430 SMOOTH_FLEE (Payton 12/9: villagers "shouldn't just be glitching all around, they should be running from
 * them"): run away from ALL close foes at once (closer ones push harder), so two foes swapping "nearest" no longer
 * flips the run direction every frame; then bend toward home like fleeDir.
 */
export function fleeDirMulti(x: number, z: number, foes: readonly { x: number; z: number }[], home: { x: number; z: number }, r = SCARE_R + 3, ring = FLEE_RING): { x: number; z: number } | null {
  let ax = 0, az = 0, n = 0;
  for (const f of foes) {
    const dx = x - f.x, dz = z - f.z;
    const d = Math.hypot(dx, dz);
    if (d >= r) continue;
    const w = 1 / Math.max(0.6, d);
    if (d < 1e-4) { ax += w; continue; }
    ax += (dx / d) * w;
    az += (dz / d) * w;
    n++;
  }
  if (!n && !ax) return null;
  const l = Math.hypot(ax, az);
  if (l < 1e-4) return fleeDir(x, z, { x: x - 1, z }, home, ring);
  return fleeDir(x, z, { x: x - ax / l, z: z - az / l }, home, ring);
}

/** Ease a velocity toward a target velocity (rate per second); keeps turns smooth instead of snapping. */
export function easeVel(v: { x: number; z: number }, tx: number, tz: number, rate: number, dt: number) {
  const k = 1 - Math.exp(-rate * dt);
  v.x += (tx - v.x) * k;
  v.z += (tz - v.z) * k;
}
