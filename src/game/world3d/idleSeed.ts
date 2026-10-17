/**
 * Run 70 (NPC idle variety): every villager's limb phase started at 0 and idled at the same tempo, so a square full
 * of people breathed and swayed in lockstep. Each villager now gets a stable start phase and an idle tempo of its
 * own (±15%), from its id, so they drift out of sync. Same moves, same amplitudes; only the timing differs.
 */
export function idleSeed(id: string | undefined): { phase: number; tempo: number } {
  if (!id) return { phase: 0, tempo: 1 };
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = (h >>> 0) / 4294967296;
  const v = (Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) / 4294967296;
  return { phase: u * Math.PI * 2 * 7, tempo: 0.85 + v * 0.3 };
}
