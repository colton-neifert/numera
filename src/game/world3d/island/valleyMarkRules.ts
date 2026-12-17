/**
 * NUM-8 VALLEY_MARKS (Run 535): four small, memorable, spoiler-free landmarks tucked into open island valleys that
 * felt empty. Pure placement + collision (no three.js) so node tests can check them; the art is valleyMarks.tsx.
 *
 *  - Weathered Arch: an old mossy stone arch over a worn dirt trail in the southern tall grass.
 *  - Mossring: a ring of seven mossy standing stones on the western grass with a flat altar stone in the middle;
 *    a little rupee purse is tucked in the grass behind the altar (paid once per save).
 *  - Trail Cairn: a stacked-stone cairn and a flat sitting stone on a knoll of the beach trail, looking out south.
 *  - Wayfarer Camp: a ring-of-stones campfire, a log bench with a lantern, a canvas lean-to and a bedroll on the
 *    hill above the south beach (where the coastal raft waits).
 *
 * Local frame: a mark's parts are given in local (lx, lz) and turned by yaw like a three.js group:
 * world = (x + lx cos yaw + lz sin yaw, z - lx sin yaw + lz cos yaw).
 */

export type ValleyMarkId = "arch" | "ring" | "cairn" | "camp";
export type ValleyMark = { id: ValleyMarkId; name: string; x: number; z: number; yaw: number; /** keep-clear radius */ r: number };

export const VALLEY_MARKS: readonly ValleyMark[] = [
  // The arch's opening faces along the trail toward the beach waystone (-40, -1335).
  { id: "arch", name: "Weathered Arch", x: -420, z: -1200, yaw: Math.atan2(-420 - -40, -1200 - -1335), r: 7 },
  { id: "ring", name: "Mossring", x: -1060, z: -720, yaw: 0.4, r: 8 },
  { id: "cairn", name: "Trail Cairn", x: 68, z: -1244, yaw: Math.PI * 0.96, r: 5 },
  { id: "camp", name: "Wayfarer Camp", x: 140, z: -1400, yaw: Math.PI * 0.85, r: 6 },
];

/** Draw distance for the marks (m). */
export const VALLEY_DRAW_R = 240;

export function markById(id: ValleyMarkId): ValleyMark {
  return VALLEY_MARKS.find((m) => m.id === id)!;
}
export function toWorld(m: ValleyMark, lx: number, lz: number) {
  const c = Math.cos(m.yaw);
  const s = Math.sin(m.yaw);
  return { x: m.x + lx * c + lz * s, z: m.z - lx * s + lz * c };
}

/** Arch: two legs at lx = +-ARCH_HALF, the trail runs along local z between them. */
export const ARCH_HALF = 2.4;
/** Mossring: seven stones on a circle, with a gap (the way in) at the local +z side. */
export const RING_R = 5.2;
export const RING_STONES = 7;
export function ringStoneLocal(i: number) {
  // spread over 300 degrees, leaving a 60-degree gap centred on +z
  const a = Math.PI / 6 + (i / (RING_STONES - 1)) * ((Math.PI * 5) / 3);
  return { lx: Math.sin(a) * RING_R, lz: Math.cos(a) * RING_R };
}
/** The tucked-away purse: in the grass just behind (local -z of) the altar stone. */
export const RING_STASH = { key: "valley-mossring", coins: 30, lx: 0.2, lz: -1.35, reach: 1.1 };
export function stashSpot() {
  const m = markById("ring");
  return toWorld(m, RING_STASH.lx, RING_STASH.lz);
}

export type Solid = { x: number; z: number; r: number; mark: ValleyMarkId };
let solids: Solid[] | null = null;
/** Round solids the hero bumps into (legs, stones, cairn, fire ring, tent). */
export function valleySolids(): Solid[] {
  if (solids) return solids;
  const out: Solid[] = [];
  const add = (m: ValleyMark, lx: number, lz: number, r: number) => out.push({ ...toWorld(m, lx, lz), r, mark: m.id });
  const arch = markById("arch");
  add(arch, -ARCH_HALF, 0, 0.75);
  add(arch, ARCH_HALF, 0, 0.75);
  const ring = markById("ring");
  for (let i = 0; i < RING_STONES; i++) {
    const p = ringStoneLocal(i);
    add(ring, p.lx, p.lz, 0.6);
  }
  add(ring, 0, 0, 0.75); // the altar stone
  const cairn = markById("cairn");
  add(cairn, 0, 0, 0.85);
  const camp = markById("camp");
  add(camp, 0, 0, 0.95); // fire ring
  add(camp, -2.6, -1.8, 1.25); // lean-to
  return (solids = out);
}

/** Hero radius used for the push-out. */
export const HERO_R = 0.35;
/** Push (x, z) out of any landmark solid; null when nothing is touched. */
export function collideValleyMarks(x: number, z: number): { x: number; z: number } | null {
  let hit = false;
  for (const s of valleySolids()) {
    if (Math.abs(x - s.x) > 6 || Math.abs(z - s.z) > 6) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    const d = Math.hypot(dx, dz);
    const R = s.r + HERO_R;
    if (d >= R) continue;
    hit = true;
    if (d < 1e-6) {
      x = s.x + R;
      continue;
    }
    x = s.x + (dx / d) * R;
    z = s.z + (dz / d) * R;
  }
  return hit ? { x, z } : null;
}

/** The nearest mark within r of (x, z), if any (for the place-name line and the art's draw check). */
export function markNear(x: number, z: number, r: number): ValleyMark | null {
  let best: ValleyMark | null = null;
  let bd = r;
  for (const m of VALLEY_MARKS) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}
