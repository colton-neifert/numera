import { CASTLE_FIELD, castleFieldD, fieldEdgePoint, fieldEdgeR, heightAt } from "./field";
import { live } from "./live";
import { onSurface } from "./realms";
import { nookReach } from "./canyonWall";
import { collideWallPath } from "./wallPath";

/**
 * Run 153 OAKSTEAD_FIELD: the ways in and out of Oakstead Field. Each gate is a gap in the tree ring; walking into it
 * is open ground you walk straight through (Run 158: it used to fade and jump you across); crossing names the side you
 * step into.
 */
export const FIELD_NAME = "Oakstead Field";
export type FieldGate = { id: string; a: number; out: string };
/** `a` is the angle (atan2(z, x) about the field centre) of the gap. */
export const FIELD_GATES: FieldGate[] = [
  { id: "village", a: -Math.PI / 2, out: "Sun Meadow" }, // south, on the castle road from the village (Run 158: the ground past it is Sun Meadow; Oakstead itself is 120 m on)
  { id: "meadow", a: 0, out: "Sun Meadow" }, // east, out onto the open meadow
  // Run 154 FIELD2: the bigger field reaches the north road and the high road, so each gets a gate on its line.
  { id: "high", a: 0.654, out: "Sun Meadow" }, // north-east, where the high road leaves
  { id: "north", a: Math.PI / 2, out: "North Road" }, // north, the long road to the pass
];
export const GATE_HALF = 3.4; // half-width of the walkable gap (m)
const ARRIVE = 6.5; // arrival inside the field, past the trigger band (1.8 m)
const ARRIVE_OUT = 15.5; // arrival outside, just past the outer tree row

export function gatePoint(g: FieldGate, off = 0) {
  return fieldEdgePoint(g.a, off);
}

/** Yaw that faces along +n (the game's forward is (-sin yaw, -cos yaw)). */
function yawToward(nx: number, nz: number) {
  return Math.atan2(-nx, -nz);
}

function gateAt(x: number, z: number) {
  const dx = x - CASTLE_FIELD.x;
  const dz = z - CASTLE_FIELD.z;
  for (const g of FIELD_GATES) {
    const along = dx * Math.cos(g.a) + dz * Math.sin(g.a);
    if (along < fieldEdgeR(Math.cos(g.a), Math.sin(g.a)) * 0.5) continue; // the far side of the field is not this gate
    const side = -dx * Math.sin(g.a) + dz * Math.cos(g.a);
    if (Math.abs(side) < GATE_HALF) return g;
  }
  return null;
}

function flying() {
  return live.y - heightAt(live.x, live.z) > 3;
}

/**
 * Run 158 (Payton: walking under the Oakstead Field sign "turns black, then gets light again"): the gates used to fade
 * out and jump you 22 m across the ring, although both sides are the same open ground in plain sight. Now a gate is
 * just a gap you walk through; the region pass names the side you are on (one banner, no fade, no jump).
 */
export function watchCastleField() {
  // Naming lives in WorldCanvas's region pass (fieldGateOut below), so there is exactly one banner per crossing.
}

/** The name of the ground outside the ring at this spot: the nearest gate's `out` (Sun Meadow, North Road). */
export function fieldGateOut(x: number, z: number) {
  const a = Math.atan2(z - CASTLE_FIELD.z, x - CASTLE_FIELD.x);
  let best = FIELD_GATES[0]!;
  const off = (g: FieldGate) => Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)));
  for (const g of FIELD_GATES) if (off(g) < off(best)) best = g;
  return best.out;
}

/**
 * The tree ring is solid: the hero walks right up to the trunks (no invisible wall short of them) and can only cross it
 * through a gate's gap (walked, no fade). Ring rows stand at R+3.2, R+8.4 and R+14 (castleFieldArt).
 */
const IN_LIM = 1.9; // inner face of the inner row
const OUT_LIM = 12.4; // outer face of the outer row
const MID = 7;
export function collideCastleField(nx: number, nz: number) {
  if (!onSurface() || flying()) return null;
  // Only the hero's own step (NPC and prop probes elsewhere on the map share this collider).
  if (Math.hypot(nx - live.x, nz - live.z) > 3) return null;
  const R = CASTLE_FIELD.r;
  const d0 = castleFieldD(live.x, live.z);
  const d1 = castleFieldD(nx, nz);
  if (d1 < R - 3 && d0 < R - 3) return null;
  if (d1 > R + OUT_LIM + 1 && d0 > R + OUT_LIM + 1) return null;
  // Run 158 b29 WALL_PATHS: at a gate the cliff is one solid block with a bent path through it; only the path is open.
  const wp = collideWallPath(nx, nz);
  if (wp === "open") return null;
  if (wp) return wp;
  const gate = gateAt(nx, nz);
  if (gate) return null; // the gap is open ground; the trigger band does the rest
  const clampTo = (r: number) => {
    const dx = nx - CASTLE_FIELD.x;
    const dz = nz - CASTLE_FIELD.z;
    const s = (fieldEdgeR(dx, dz) + r - R) / (Math.hypot(dx, dz) || 1);
    return { x: CASTLE_FIELD.x + (nx - CASTLE_FIELD.x) * s, z: CASTLE_FIELD.z + (nz - CASTLE_FIELD.z) * s };
  };
  if (d0 < R + MID) {
    // Run 158 CANYON_WALL: an opened cracked doorway lets him walk into its hollow.
    if (nookReach(nx, nz) > 0) return null;
    const lim = IN_LIM;
    // Run 177 EARLY_SOFTLOCK: was freeze-in-place inside the solid ring (warp/clip softlock).
    // Push to the inner face instead; gate gaps already returned null above.
    if (d0 > R + lim + 0.05) return clampTo(R + lim);
    return d1 > R + lim ? clampTo(R + lim) : null;
  }
  // Outer half of the solid ring: push to the outer face (was freeze).
  if (d0 < R + OUT_LIM - 0.05) return clampTo(R + OUT_LIM);
  return d1 < R + OUT_LIM ? clampTo(R + OUT_LIM) : null;
}

/** A spot that sits in the solid tree ring (an old save, a warp) is moved to the nearest gate's field-side arrival. */
export function safeFromRing(x: number, z: number) {
  const d = castleFieldD(x, z);
  if (d < CASTLE_FIELD.r + IN_LIM || d > CASTLE_FIELD.r + OUT_LIM) return { x, z };
  const inside = d < CASTLE_FIELD.r + MID;
  const a = Math.atan2(z - CASTLE_FIELD.z, x - CASTLE_FIELD.x);
  let best = FIELD_GATES[0]!;
  for (const g of FIELD_GATES) if (Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a))) < Math.abs(Math.atan2(Math.sin(a - best.a), Math.cos(a - best.a)))) best = g;
  return gatePoint(best, inside ? -ARRIVE : ARRIVE_OUT);
}
