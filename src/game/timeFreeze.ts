/**
 * Run 254: Clock Tower's tool (Payton's temple plan): the Time Freezer, a little brass clock. Found in a big chest in
 * the Clock Tower (room 2, east). It sits on a C button; press it and time stops around you for a few seconds:
 * monsters near you freeze (bosses for a shorter moment), and a running Far Tower timed lever stops counting.
 * Then it winds up again before the next use.
 * Saved as quests.timeFreezer = 1 (new key: old saves and new games simply do not have it yet).
 * Pure helpers (no store import) so node tests can run them.
 */
export const TF_QUEST = "timeFreezer";
export const TF_WORLD = "spire";
export const TF_CHEST = "spt";

/** How long time stays stopped (s); bosses only this long. */
export const TF_SECONDS = 4;
export const TF_BOSS_SECONDS = 2;
/** Wind-up before the next use (s, from the press). */
export const TF_COOLDOWN = 10;
/** Monsters this close (m) are frozen. */
export const TF_RADIUS = 18;

export function hasTimeFreezer(quests: Record<string, number> | null | undefined): boolean {
  return (quests?.[TF_QUEST] ?? 0) >= 1;
}

export function isBossId(id: string): boolean {
  return /warden|boss/.test(id);
}

/** Which monsters freeze and until when (game clock). Keeps a longer freeze a monster already has. */
export function freezeUntil(
  foes: Record<string, { x: number; z: number }>,
  px: number,
  pz: number,
  now: number,
  current: Record<string, number> = {},
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, p] of Object.entries(foes)) {
    if (Math.hypot(p.x - px, p.z - pz) > TF_RADIUS) continue;
    const until = now + (isBossId(id) ? TF_BOSS_SECONDS : TF_SECONDS);
    out[id] = Math.max(until, current[id] ?? -Infinity);
  }
  return out;
}

/** Seconds left before it can be used again (0 = ready). */
export function windUpLeft(readyAt: number, now: number): number {
  return Math.max(0, readyAt - now);
}

/** A running timed lever only counts down while time is not stopped. */
export function timedStep(timedT: number, dt: number, stopped: boolean): number {
  return stopped ? timedT : timedT - dt;
}
