/**
 * NUM-146 (Kal): "each dungeon, if you know how to do it, and you're doing it perfectly ... it should still take you
 * like 45 minutes." The rooms of the three jewel temples cannot hold that much required play, so each temple gets
 * three Seal Wings: long rune galleries built outside the temple's side walls. A sealed rune gate bars the main path
 * just past each wing's side door, and it only lifts when every rune lane in that wing is solved.
 *
 * Each wing is a snake of lanes running out from the side door and back. Lane k ends in a rune gate; its rune stones
 * stand in two rows, one near each end of the lane, and the tablet's order sends the player back and forth between
 * the rows. After the last lane the player walks the snake back to the side door. Everything is fixed (never random).
 *
 * Pure data + geometry (type-only imports) so node tests, the bypass check and the timing model can read it.
 */
import type { WorldId } from "../types";
import type { Wall } from "./dungeonLayout";
import { registerTrials, type SealTrial, type TrialRune } from "./dungeonTrials";

const roomZ = (i: number) => 16 - i * 64;
const WALL_T = 1.42;

/** Inner face line of a wing (outside every room and alcove: the widest reach is 68). */
export const WING_INNER = 76;
/** Outer wall line of a wing. */
export const WING_OUTER = 190;
export const WING_PITCH = 12;
const GAP = 6; // passage between lanes at alternating ends
const DOOR_HALF = 3.6; // half width of the side door opening

export type SealWing = {
  id: string;
  world: WorldId;
  side: 1 | -1;
  room: number;
  /** Side door centre z (lane 0 middle). */
  entryZ: number;
  /** Sealed gate across the main path, just north of the side door. */
  lockZ: number;
  lanes: number;
  /** South edge of lane 0. */
  z0: number;
  halfW: number;
};

type WingDef = { world: WorldId; side: 1 | -1; room: number; lanes: number; halfW: number; tag: string };

// halfW: the room's side wall line (dungeonLayout shapes).
const DEFS: WingDef[] = [
  { world: "cavern", side: 1, room: 1, lanes: 8, halfW: 47, tag: "cvw" },
  { world: "cavern", side: -1, room: 4, lanes: 8, halfW: 24, tag: "cvw" },
  { world: "cavern", side: 1, room: 8, lanes: 8, halfW: 22, tag: "cvw" },
  { world: "marsh", side: -1, room: 1, lanes: 8, halfW: 32, tag: "rcw" },
  { world: "marsh", side: 1, room: 5, lanes: 8, halfW: 32, tag: "rcw" },
  { world: "marsh", side: -1, room: 8, lanes: 8, halfW: 34, tag: "rcw" },
  { world: "crater", side: 1, room: 1, lanes: 8, halfW: 38, tag: "cpw" },
  { world: "crater", side: -1, room: 5, lanes: 8, halfW: 30, tag: "cpw" },
  { world: "crater", side: 1, room: 8, lanes: 8, halfW: 26, tag: "cpw" },
];

export const SEAL_WINGS: SealWing[] = DEFS.map((d, i) => {
  const cz = roomZ(d.room);
  const entryZ = cz + 12;
  const k = DEFS.slice(0, i).filter((q) => q.world === d.world).length;
  return {
    id: d.tag + k,
    world: d.world,
    side: d.side,
    room: d.room,
    entryZ,
    lockZ: cz - 14,
    lanes: d.lanes,
    z0: entryZ - WING_PITCH / 2,
    halfW: d.halfW,
  };
});

export function wingsFor(world: string): SealWing[] {
  return SEAL_WINGS.filter((w) => w.world === world);
}

const laneMid = (w: SealWing, k: number) => w.z0 + WING_PITCH * (k + 0.5);
const laneSouth = (w: SealWing, k: number) => w.z0 + WING_PITCH * k;

function wall(x: number, z: number, ww: number, d: number): Wall {
  return { x, z, w: ww, d };
}

/** Wall along x from xa..xb (xa < xb) at z. */
function xRun(xa: number, xb: number, z: number): Wall {
  return wall((xa + xb) / 2, z, xb - xa + WALL_T, WALL_T);
}
/** Wall along z from za..zb at x. */
function zRun(x: number, za: number, zb: number): Wall {
  return wall(x, (za + zb) / 2, WALL_T, zb - za + WALL_T);
}

/** Cut a doorway (z centre c, half h) out of z-running walls on the line x = xLine. */
function cutDoorway(walls: Wall[], xLine: number, c: number, h: number): Wall[] {
  const out: Wall[] = [];
  for (const w of walls) {
    const onLine = Math.abs(w.x - xLine) < 1.2 && w.w < 3 && w.d > 3;
    const za = w.z - w.d / 2;
    const zb = w.z + w.d / 2;
    if (!onLine || zb < c - h || za > c + h) {
      out.push(w);
      continue;
    }
    if (c - h - za > 0.3) out.push(wall(w.x, (za + c - h) / 2, w.w, c - h - za));
    if (zb - (c + h) > 0.3) out.push(wall(w.x, (zb + c + h) / 2, w.w, zb - (c + h)));
  }
  return out;
}

/** Walls for one wing, plus the side-wall doorway cut into the temple walls passed in. */
function wingWalls(w: SealWing, temple: Wall[]): { temple: Wall[]; walls: Wall[] } {
  const s = w.side;
  const inner = s * WING_INNER;
  const outer = s * WING_OUTER;
  const zS = w.z0;
  const zN = w.z0 + WING_PITCH * w.lanes;
  const xa = Math.min(inner, outer);
  const xb = Math.max(inner, outer);
  const walls: Wall[] = [];
  // Outer shell.
  walls.push(zRun(outer + s * WALL_T * 0.5, zS, zN));
  walls.push(xRun(xa, xb, zS - WALL_T * 0.5));
  walls.push(xRun(xa, xb, zN + WALL_T * 0.5));
  // Inner wall with the side door gap at lane 0.
  const inX = inner - s * WALL_T * 0.5;
  walls.push(zRun(inX, zS, w.entryZ - DOOR_HALF));
  walls.push(zRun(inX, w.entryZ + DOOR_HALF, zN));
  // Lane dividers, passages alternating outer / inner ends.
  for (let k = 0; k < w.lanes - 1; k++) {
    const z = laneSouth(w, k + 1);
    if (k % 2 === 0) {
      // passage at the outer end
      const a = Math.min(inner, outer - s * GAP);
      const b = Math.max(inner, outer - s * GAP);
      walls.push(xRun(a, b, z));
    } else {
      const a = Math.min(inner + s * GAP, outer);
      const b = Math.max(inner + s * GAP, outer);
      walls.push(xRun(a, b, z));
    }
  }
  // Side door corridor from the room's side wall out to the wing.
  const roomX = s * w.halfW;
  const c0 = Math.min(roomX, inner);
  const c1 = Math.max(roomX, inner);
  walls.push(xRun(c0, c1, w.entryZ - DOOR_HALF - WALL_T * 0.5));
  walls.push(xRun(c0, c1, w.entryZ + DOOR_HALF + WALL_T * 0.5));
  const cut = cutDoorway(temple, s * (w.halfW + WALL_T * 0.5), w.entryZ, DOOR_HALF - 0.2);
  return { temple: cut, walls };
}

const wingWallCache = new Map<string, Wall[]>();

/** Temple walls (already built) with the wing doorways cut, plus every wing's walls. */
export function withWingWalls(world: string, temple: Wall[]): Wall[] {
  const wings = wingsFor(world);
  if (!wings.length) return temple;
  const hit = wingWallCache.get(world);
  if (hit) return hit;
  let t = temple;
  const extra: Wall[] = [];
  for (const w of wings) {
    const r = wingWalls(w, t);
    t = r.temple;
    extra.push(...r.walls);
  }
  const all = [...t, ...extra];
  wingWallCache.set(world, all);
  return all;
}

type Rule = { caption: string; seq: (len: number) => number[] };

const RULES: Rule[] = [
  { caption: "Count by twos, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 2 * (i + 1)) },
  { caption: "Count by threes, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 3 * (i + 1)) },
  { caption: "Count by fours, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 4 * (i + 1)) },
  { caption: "Count by fives, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 5 * (i + 1)) },
  { caption: "Count DOWN by fives from 40.", seq: (n) => Array.from({ length: n }, (_, i) => 40 - 5 * i) },
  { caption: "Count by sixes, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 6 * (i + 1)) },
  { caption: "Count by sevens, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 7 * (i + 1)) },
  { caption: "Count by eights, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 8 * (i + 1)) },
  { caption: "Count by nines, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 9 * (i + 1)) },
  { caption: "Count DOWN by tens from 80.", seq: (n) => Array.from({ length: n }, (_, i) => 80 - 10 * i) },
  { caption: "Add four each time, starting at 3.", seq: (n) => Array.from({ length: n }, (_, i) => 3 + 4 * i) },
  { caption: "Odd numbers, smallest first.", seq: (n) => Array.from({ length: n }, (_, i) => 2 * i + 1) },
];

/** Stones per lane trial. */
export const WING_STONES = 6;

function buildWingTrials(w: SealWing, wingIndex: number): SealTrial[] {
  const s = w.side;
  const out: SealTrial[] = [];
  for (let k = 0; k < w.lanes; k++) {
    const id = w.id + "lane" + k;
    const rule = RULES[(wingIndex * 5 + k * 3 + (s > 0 ? 0 : 1)) % RULES.length]!;
    const order = rule.seq(WING_STONES);
    const even = k % 2 === 0;
    // Rows: A near the lane's entry end, B near its exit end.
    const ax = even ? WING_INNER + 16 : WING_OUTER - 18;
    const bx = even ? WING_OUTER - 18 : WING_INNER + 16;
    const mid = laneMid(w, k);
    const runes: TrialRune[] = [];
    // Visit order alternates A, B, A, B...; scatter the numbers across the two rows.
    const slots: { x: number; z: number }[] = [];
    for (let j = 0; j < WING_STONES; j++) {
      const inA = j % 2 === 0;
      const x = s * (inA ? ax : bx);
      // Keep every stone well clear of the lane dividers (lane half width 6, wall + body ~1.5).
      const z = mid + (inA ? -3.0 + (j / 2) * 2.4 : -1.8 + ((j - 1) / 2) * 2.4);
      slots.push({ x, z });
    }
    // Put numbers on slots so the painted numbers are not in walking order: rotate within each row.
    const bySlot = order.slice();
    // Rotate within row A (even j) and row B (odd j) separately so the alternation stays.
    const perm = bySlot.map((_, j) => {
      const row = bySlot.filter((_, q) => q % 2 === j % 2);
      const idx = Math.floor(j / 2);
      return row[(idx + 1) % row.length]!;
    });
    perm.forEach((n, j) => runes.push({ id: id + "r" + j, x: slots[j]!.x, z: slots[j]!.z, n }));
    // Gate near the exit end of the lane, before the passage to the next lane.
    const gx = s * (even ? WING_OUTER - 9 : WING_INNER + 8);
    const tabletX = s * (even ? WING_INNER + 7 : WING_OUTER - 8);
    out.push({
      id,
      world: w.world,
      room: w.room,
      z: mid,
      axis: "x",
      gx,
      gw: 19,
      wing: w.id,
      runes,
      order,
      tablet: {
        x: tabletX,
        z: mid + 4.6,
        caption: rule.caption,
        nums: runes.map((r) => r.n),
        yaw: even ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : s > 0 ? Math.PI / 2 : -Math.PI / 2,
      },
    });
  }
  return out;
}

export const WING_TRIALS: SealTrial[] = SEAL_WINGS.flatMap((w, i) => buildWingTrials(w, i));
registerTrials(WING_TRIALS);

export function wingTrialsFor(world: string): SealTrial[] {
  return WING_TRIALS.filter((t) => t.world === world);
}

export function wingOf(id: string): SealWing | undefined {
  return SEAL_WINGS.find((w) => w.id === id);
}

/** A wing's sealed gate lifts when every lane trial in the wing is done. */
export function wingOpen(opened: Set<string>, id: string): boolean {
  const ts = WING_TRIALS.filter((t) => t.wing === id);
  return ts.length > 0 && ts.every((t) => opened.has(t.id + "#done"));
}

/** Where the side door of a wing is (for signs / QA). */
export function wingDoorSpot(w: SealWing): { x: number; z: number } {
  return { x: w.side * (w.halfW + 1), z: w.entryZ };
}

/**
 * NUM-146: Cinder Pit and Reed Crypt keep style side bands (and Reed set pieces) inside their side walls; those block
 * the wing side doors from inside the room. Cut the doorway out of any of them on the door's side.
 */
export function cutWingDoors(world: string, walls: Wall[]): Wall[] {
  const wings = wingsFor(world);
  if (!wings.length) return walls;
  let out = walls;
  for (const w of wings) {
    const s = w.side;
    const next: Wall[] = [];
    for (const q of out) {
      const sameSide = Math.sign(q.x) === s && Math.abs(q.x) > w.halfW * 0.5;
      const za = q.z - q.d / 2;
      const zb = q.z + q.d / 2;
      const c = w.entryZ;
      const h = DOOR_HALF - 0.2;
      if (!sameSide || zb <= c - h || za >= c + h) {
        next.push(q);
        continue;
      }
      if (c - h - za > 0.3) next.push({ x: q.x, z: (za + c - h) / 2, w: q.w, d: c - h - za });
      if (zb - (c + h) > 0.3) next.push({ x: q.x, z: (zb + c + h) / 2, w: q.w, d: zb - (c + h) });
    }
    out = next;
  }
  return out;
}

/** Wing walls only (for drawing them in temples whose style does not draw the base walls). */
export function wingOnlyWalls(world: string): Wall[] {
  const wings = wingsFor(world);
  if (!wings.length) return [];
  let t: Wall[] = [];
  const extra: Wall[] = [];
  for (const w of wings) {
    const r = wingWalls(w, t);
    t = r.temple;
    extra.push(...r.walls);
  }
  return extra;
}
