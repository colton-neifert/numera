/**
 * Brief 5 §4: villagers whose look sets no `build` all shared one body. Give each one a stable body and pace
 * from its id (hash, no randomness), so the same person always looks and walks the same way, and two
 * neighbours rarely match. A look that names its own build/stoop keeps it.
 */
export type NpcBuild = "tall" | "stocky" | "slim" | "heavy" | undefined;
const BUILDS: NpcBuild[] = ["tall", "stocky", "slim", "heavy", undefined];

export function idHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function npcBody(id: string | undefined, look: { build?: NpcBuild; stoop?: number; elder?: boolean }) {
  if (!id) return { build: look.build, stoop: look.stoop, pace: 1 };
  const h = idHash(id);
  const build = look.build ?? (look.elder ? "slim" : BUILDS[h % BUILDS.length]);
  // Posture: a few stand a touch forward (tired, busy), a few lean back (proud); most upright.
  const lean = [0, 0, 0.04, -0.03, 0.06, 0][(h >>> 3) % 6];
  const stoop = look.stoop ?? lean;
  // Walking pace 0.84..1.16; heavy builds amble, slim ones hurry.
  const base = 0.84 + ((h >>> 7) % 33) / 100;
  const pace = build === "heavy" ? base * 0.92 : build === "slim" ? base * 1.06 : base;
  return { build, stoop, pace };
}

/**
 * Brief 6 §3/§4: villager faces only differed in the eyes; every skull had the same proportions and the
 * same round nose. Give each id a stable face structure: head width/height/depth (long, broad, narrow,
 * square jaw) and a nose kind. A look that names its own nose keeps it.
 */
const NOSES = ["round", "pointy", "round", "line", "pointy", "hook", "button", "wide"];
const HEADS: [number, number, number][] = [
  [1, 1, 1],
  [1.04, 0.97, 1.01], // broad
  [0.95, 1.04, 0.99], // long
  [0.97, 1.01, 1.04], // deep, strong brow
  [1.03, 0.99, 0.97], // round, flat
];
/** Named skulls, a bit stronger than the hash table so two neighbours actually read as different people. */
const HEAD_NAMED: Record<string, [number, number, number]> = {
  broad: [1.10, 0.94, 1.04],
  long: [0.90, 1.10, 0.97],
  deep: [0.96, 1.00, 1.10],
  round: [1.08, 0.97, 0.94],
  square: [1.10, 0.93, 1.06],
  fine: [0.88, 1.04, 0.94],
};
export function npcFace(
  id: string | undefined,
  nose?: string,
  face?: string,
): { nose: string; head: [number, number, number] } {
  const named = face ? HEAD_NAMED[face] : undefined;
  if (!id) return { nose: nose ?? "round", head: named ?? [1, 1, 1] };
  const h = idHash(id + ":face");
  return { nose: nose ?? NOSES[h % NOSES.length], head: named ?? HEADS[(h >>> 5) % HEADS.length] };
}
