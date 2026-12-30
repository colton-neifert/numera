/** Pure pacing rules (no game imports) so node can simulate them. */
export type CheckpointKind =
  | "door"
  | "map"
  | "pack"
  | "sit"
  | "cook"
  | "sleep"
  | "chest"
  | "mail"
  | "leave"
  | "temple"
  | "mount"
  | "menu"
  | "pause";

export const CHECK_QUIET_MS = 150_000; // 2.5 min: never a problem this soon after the last one
export const CHECK_SURE_MS = 330_000; // 5.5 min: the next checkpoint always asks
export const CHECK_P0 = 0.04;
export const CHECK_TIME_GAIN = 0.6;
export const CHECK_PASS_GAIN = 0.02;

/** Per-checkpoint flavour: how readily each kind asks (multiplies the chance; never stops the sure time). */
export const CHECK_WEIGHT: Record<CheckpointKind, number> = {
  door: 1,
  map: 1,
  pack: 0.9,
  sit: 0.8,
  cook: 1,
  sleep: 1,
  chest: 1,
  mail: 1,
  leave: 0.8,
  temple: 1,
  mount: 0.7,
  menu: 1,
  pause: 0.6,
};


/** Chance that this checkpoint asks, given time since the last problem and checkpoints passed since the quiet time. */
export function checkpointChance(kind: CheckpointKind, sinceMs: number, passedSinceQuiet: number): number {
  if (sinceMs < CHECK_QUIET_MS) return 0;
  if (sinceMs >= CHECK_SURE_MS) return 1;
  const t = (sinceMs - CHECK_QUIET_MS) / (CHECK_SURE_MS - CHECK_QUIET_MS);
  const p = CHECK_P0 + CHECK_TIME_GAIN * t + CHECK_PASS_GAIN * Math.max(0, passedSinceQuiet);
  return Math.max(0, Math.min(1, p * (CHECK_WEIGHT[kind] ?? 1)));
}

