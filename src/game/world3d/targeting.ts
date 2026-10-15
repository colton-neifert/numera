/**
 * Z-targeting (Brief 8 G1). Pure scoring so the pick is predictable: a candidate is valid inside its kind's
 * range, with a clear line of sight, inside ~105 deg of the camera's forward. Score = distance weighted by how
 * far off-centre it sits on screen; foes beat people and signs at equal footing. Decor is never a candidate:
 * the caller only feeds foes, boss weak points, people, signs/stones and unopened chests.
 */
export type TargetKind = "foe" | "boss" | "npc" | "sign" | "chest" | "switch";
export type TargetCand = { id: string; kind: TargetKind; x: number; z: number; h?: number };

export const TARGET_RANGE: Record<TargetKind, number> = { foe: 18, boss: 26, npc: 9, sign: 7, chest: 7, switch: 9 };
/** A held lock breaks past this distance (or after ~1.2 s without line of sight). */
export const TARGET_BREAK: Record<TargetKind, number> = { foe: 22, boss: 32, npc: 12, sign: 10, chest: 10, switch: 12 };
const PREF: Record<TargetKind, number> = { boss: 0.6, foe: 0.7, switch: 0.9, npc: 1, sign: 1.1, chest: 1.1 };
const MAX_ANG = (105 * Math.PI) / 180;

function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/** Ranked valid targets, best first. viewYaw: camera yaw (forward = (-sin, -cos)). */
export function rankTargets(cands: TargetCand[], hx: number, hz: number, viewYaw: number, clear: (x: number, z: number) => boolean): TargetCand[] {
  const out: { c: TargetCand; s: number }[] = [];
  for (const c of cands) {
    const dx = c.x - hx;
    const dz = c.z - hz;
    const d = Math.hypot(dx, dz);
    if (d > TARGET_RANGE[c.kind] || d < 0.2) continue;
    const ang = angDiff(Math.atan2(-dx, -dz), viewYaw);
    // Very close targets (<2.5 m) are allowed off-axis: you're standing next to them.
    if (ang > MAX_ANG && d > 2.5) continue;
    if (!clear(c.x, c.z)) continue;
    out.push({ c, s: d * (1 + (ang / Math.PI) * 1.8) * PREF[c.kind] });
  }
  out.sort((a, b) => a.s - b.s);
  return out.map((o) => o.c);
}

/** The next target after `cur` in a stable left-to-right sweep around the hero (cycling). */
export function nextTarget(ranked: TargetCand[], cur: string | null, hx: number, hz: number, viewYaw: number): TargetCand | null {
  if (!ranked.length) return null;
  const others = ranked.filter((c) => c.id !== cur);
  if (!others.length) return null;
  const rel = (c: TargetCand) => {
    let a = Math.atan2(-(c.x - hx), -(c.z - hz)) - viewYaw;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return -a; // screen left -> right
  };
  const curC = ranked.find((c) => c.id === cur);
  const sorted = [...others].sort((a, b) => rel(a) - rel(b));
  if (!curC) return sorted[0]!;
  const ca = rel(curC);
  return sorted.find((c) => rel(c) > ca) ?? sorted[0]!;
}
