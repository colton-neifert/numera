/** Heartland mountain ring. The rock is the wall. Openings are the only ways through. */
import { live } from "./live";
import { RING_WALLS } from "./openWorld";
import { ISLAND_ON, islePassAt } from "./island/islandShape";
import { HUSH, HAMLET, FORGOT, VEIL, CRACK, DECOY_FALLS, DEER_TRAIL, CLIFF_TRAIL, SOUTH_TRAIL, caveU } from "./hidden";

export const RIDGE_C = { x: 0, z: -8 };
export const RIDGE_R = 196;
export const RIDGE_RX = 248;
export const RIDGE_RZ = 188;
export const RIDGE_THICK = 11;
export const RIDGE_CREST = 18;

export type Opening = { id: string; a: number; half: number; name: string; kind: "pass" | "brick" | "hollow" | "river" | "cave" | "climb" };

/** Run 193: Field exits widened ~20% (Payton: walk-through openings should be wider). */
const OPENING_WIDEN = 1.2;
export const OPENINGS: Opening[] = ([
  { id: "north", a: Math.PI / 2, half: 0.078, name: "The North Pass", kind: "pass" },
  { id: "east", a: 0.05, half: 0.074, name: "The Stone Road", kind: "brick" },
  { id: "south", a: -1.35, half: 0.076, name: "The Hollow", kind: "hollow" },
  { id: "west", a: Math.PI * 0.92, half: 0.07, name: "The West Gate", kind: "river" },
  { id: "secret", a: -2.35, half: 0.066, name: "Hidden Hamlet", kind: "cave" },
  // Run 116: the deer trail from the west fields to the hush wood crossed the ring with no way through.
  { id: "deer", a: -2.05, half: 0.078, name: "Hush Wood", kind: "cave" },
  // Run 177 FIELD_HUB b2: more hub cuts (fade-load areas; see fieldHub.ts).
  { id: "ne", a: 0.95, half: 0.07, name: "Waystone Hollow", kind: "pass" },
  { id: "nw", a: 2.3, half: 0.07, name: "Oldroot Cave", kind: "hollow" },
  { id: "se", a: -0.7, half: 0.07, name: "The Market", kind: "brick" },
  // Run 177 FIELD_HUB b4: 10th hub cut → Far Pond (lake leftover from field-hub-plan).
  { id: "lake", a: 1.35, half: 0.066, name: "Far Pond", kind: "river" },
  // Run 177 FIELD_HUB day: 11th hub cut → Buried Dunes (relocated DESERT_AT pocket; old 710,-450 aborted).
  { id: "dunes", a: -0.4, half: 0.066, name: "The Buried Dunes", kind: "pass" },
  // Run 177 FIELD_HUB day: 12th hub cut → Castle Road (Oakstead Field south-gate approach; land inside ring).
  { id: "castle", a: -2.72, half: 0.066, name: "Castle Road", kind: "brick" },
] as Opening[]).map((o) => ({ ...o, half: o.half * OPENING_WIDEN }));

/**
 * Run 116: the hidden west (hush wood, hamlet, the cave, the forgotten trunks, the veil pool and the trails between
 * them) lies past the ring, between it and the outer range. It was built before the ring and became unreachable:
 * the cave openings' 20 m pockets ended in rockfall. Their trails now lead on into this ground.
 */
function nearTrail(x: number, z: number, pts: [number, number][], r: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r) return true;
  }
  return false;
}
export function hiddenWest(x: number, z: number) {
  if (x > -60 || z > -100) return false;
  const h = (p: { x: number; z: number }, r: number) => Math.hypot(x - p.x, z - p.z) < r;
  return (
    h(HUSH, 64) || h(HAMLET, 28) || h(FORGOT, 42) || h(VEIL, VEIL.r + 10) || h(CRACK, 12) || h(DECOY_FALLS, 12) ||
    nearTrail(x, z, DEER_TRAIL, 9) || nearTrail(x, z, CLIFF_TRAIL, 9) || nearTrail(x, z, SOUTH_TRAIL, 9) || caveU(x, z) > 0.05
  );
}

export const OUTER_R = 470;
export const OUTER_THICK = 20;
export const OUTER_CREST = 58;
export const OUTER: Opening[] = [
  { id: "high", a: 1.15, half: 0.045, name: "The High Gate", kind: "pass" },
  { id: "old", a: -0.4, half: 0.04, name: "The Old Tunnel", kind: "brick" },
  { id: "wild", a: 2.6, half: 0.042, name: "The Wild Arch", kind: "hollow" },
];

const BANDS = [{ rx: RIDGE_RX, rz: RIDGE_RZ, thick: RIDGE_THICK, openings: OPENINGS, crest: RIDGE_CREST }];

/** Ellipse so the valley is wide east-west and the cliffs stay clear of the canyon and the range. */
export function ellipseR(a: number, rx: number, rz: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const base = (rx * rz) / Math.hypot(rz * c, rx * s);
  const bend = 1 + 0.07 * Math.sin(a * 2.0) + 0.045 * Math.sin(a * 3.0 + 0.8) - 0.035 * Math.cos(a * 5.0);
  return base * bend + (rx === RIDGE_RX && rz === RIDGE_RZ ? eastBay(a) : 0);
}
/**
 * Run 158 b26 FIELD_EAST: the valley wall bows out (up to `add` m, a smooth cos² bay of +-`half` rad round `a`) east of
 * Oakstead Field so the field's bigger east end still leaves open ground past its Sun Meadow gate. Kept north of the
 * giant tree's brook (ridge angle ~0.21) and clear of the Stone Road (0.05) and the North Pass.
 */
export const EAST_BAY = { a: 0.47, add: 36, half: 0.2 };
function eastBay(a: number) {
  const d = Math.abs(Math.atan2(Math.sin(a - EAST_BAY.a), Math.cos(a - EAST_BAY.a)));
  if (d >= EAST_BAY.half) return 0;
  const k = Math.cos((d / EAST_BAY.half) * (Math.PI / 2));
  return EAST_BAY.add * k * k;
}

/**
 * Ground rises gently toward the cliffs, so the middle of the valley stays the low open field.
 *
 * `oakEase` (0-1, Run 78): Oakstead's clear circle (r 88 round (0,-108)) also cut the rise off hard, leaving grassy
 * steps of 0.5-2.4 m out in the open fields east and south-west of the village. Where the ground is open (over ~30 m
 * from the cliff wall) the rise now fades in from r 88 to r 106 like the keep's. Nearer the wall the cut stays: there it
 * reads as the lower cliff tier (3-7 m). field.ts passes 0 at house pads and a few props so nothing moves.
 */
export function fieldBowl(x: number, z: number, oakEase = 0) {
  const dx = x - RIDGE_C.x;
  const dz = z - RIDGE_C.z;
  const d = Math.hypot(dx, dz);
  const rad = ellipseR(Math.atan2(dz, dx), RIDGE_RX, RIDGE_RZ);
  const start = rad - 78;
  // Island Plan Phase 2 (flag): past the wall the rise eases back down over 50 m instead of stopping dead at
  // rad + 6 (a 7-9 m drop that only the wall hid; the island passes open onto it).
  const outFade = ISLAND_ON ? 50 : 6;
  if (d < start || d > rad + outFade) return 0;
  const dO = Math.hypot(x, z + 108);
  if (dO < 88) return 0;
  let oak = 1;
  if (oakEase > 0 && dO < 106) {
    const sm = (a: number, b: number, v: number) => {
      const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const open = sm(22, 32, rad - d) * oakEase;
    oak = 1 + (sm(88, 106, dO) - 1) * open;
  }
  // Run 76: the keep's clear circle used to cut the rise off at r=42, leaving a grassy cliff up to 2.1 m behind the
  // castle (the "Too steep" stop at -21.5,130.9). It now fades in from r=42 to r=60, a slope the horse can ride.
  const dk = Math.hypot(x, z - 96);
  if (dk < 42) return 0;
  const k = Math.min(1, (dk - 42) / 18);
  const u = Math.min(1, (d - start) / 78);
  let fall = 1;
  if (ISLAND_ON && d > rad) {
    const t = Math.min(1, (d - rad) / outFade);
    fall = 1 - t * t * (3 - 2 * t);
  }
  let y = u * u * 7 * k * k * (3 - 2 * k) * oak * fall;
  // Run 285 (flag): The Hollow mouth sits on Oakstead's r=88 bowl cut, which left a ~7 m grassy wall in the gap.
  // Flatten the bowl through the opening so the walk-out is a path, not a cliff. Flag-off is unchanged.
  if (ISLAND_ON && y > 0) {
    const a = Math.atan2(dz, dx);
    // Run 428 SHORE_LEDGE: the Shore Gap (a -1.02, now 0.13 rad wide) crosses Oakstead's r=88 bowl cut about 22-34 m
    // inside the ring, where the bowl's ~5 m grassy step stood across the pass. Its level walk-out reaches 42 m in.
    for (const [mid, h0, reachIn] of [[-1.35, 0.076, 22], [0.95, 0.07, 22], [-1.02, 0.108, 42]] as const) {
      const da = Math.abs(angDiff(a, mid));
      const half = h0 * OPENING_WIDEN;
      if (da < half + 0.05) {
        const alongU = d < rad ? Math.max(0, 1 - (rad - d) / reachIn) : Math.max(0, 1 - (d - rad) / 22);
        const along = alongU * alongU * (3 - 2 * alongU);
        const sideT = Math.max(0, Math.min(1, (da - half * (reachIn > 22 ? 0.95 : 0.55)) / 0.06));
        const side = 1 - sideT * sideT * (3 - 2 * sideT);
        y *= 1 - along * side;
      }
    }
  }
  return y;
}

function holeOn(a: number, openings: Opening[], thickPad: boolean) {
  for (const o of openings) {
    const span = !thickPad || o.kind === "climb" ? o.half : o.half - 0.016;
    if (Math.abs(angDiff(a, o.a)) < span) return o;
  }
  return null;
}

export function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function holeAt(a: number) {
  return holeOn(a, OPENINGS, true);
}

export function ridgeAngle(x: number, z: number) {
  return Math.atan2(z - RIDGE_C.z, x - RIDGE_C.x);
}

export function ridgeDist(x: number, z: number) {
  return Math.hypot(x - RIDGE_C.x, z - RIDGE_C.z);
}

/** The ring is a wall, not a hill. Nothing walks over it. */
export function ridgeLift(_x: number, _z: number) {
  return 0;
}


/** Run 177 FIELD_HUB: ground past the ring that fade-load exits land in (mountain pass / Veil bank). */
export function hubLand(x: number, z: number) {
  // North: Mountain Pass / range trail past the ring.
  if (z > 240 && z < 460 && x > -380 && x < 380) return true;
  // West: Veil Pool east bank + return disk (belt past the tight VEIL hiddenWest pad).
  if (x > -360 && x < -280 && z > -180 && z < -120) return true;
  // Run 177 FIELD_HUB day: Buried Dunes pocket (DESERT_AT 258,-120) + return disk — inside/near ring, not 710,-450.
  if (x > 210 && x < 320 && z > -175 && z < -70) return true;
  return false;
}

export function collideRidge(nx: number, nz: number): { x: number; z: number } | null {
  // Run 471 OPEN_WORLD: the ring is gone, nothing stops you here.
  if (!RING_WALLS) return null;
  const dx = nx - RIDGE_C.x;
  const dz = nz - RIDGE_C.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const a = Math.atan2(dz, dx);
  for (const band of BANDS) {
    const rad = ellipseR(a, band.rx, band.rz);
    if (dist < rad - band.thick || dist > rad + band.thick) continue;
    const hole = holeOn(a, band.openings, true);
    if (hole && hole.kind !== "climb") return null;
    // Island Plan Phase 2 (flag): the island passes are open rock cuts, walk straight through.
    if (islePassAt(a, 0.016)) return null;
    // Run 177 CLIFF_SOLID: stop ~1.15 m short of the rock band so crease/ledge pockets cannot wedge him.
    const target = dist < rad ? rad - band.thick - 1.15 : rad + band.thick + 1.15;
    const s = target / dist;
    return { x: RIDGE_C.x + dx * s, z: RIDGE_C.z + dz * s };
  }
  const rad0 = ellipseR(a, RIDGE_RX, RIDGE_RZ);
  const outer = rad0 + RIDGE_THICK;
  if (dist > outer + 0.2) {
    // Island Plan Phase 1 (flag): past the ring is the island now, open country all the way to the beach.
    if (ISLAND_ON) return null;
    if (hiddenWest(nx, nz) || hubLand(nx, nz)) return null;
    // Out of the hidden west / hub land onto ground past the ring that leads nowhere: stop at its edge, don't fling.
    if (hiddenWest(live.x, live.z) || hubLand(live.x, live.z)) return { x: live.x, z: live.z };
    const gate = OPENINGS.find((o) => o.kind !== "climb" && Math.abs(angDiff(a, o.a)) < o.half * 0.9);
    // Through an opening the pocket ends at the rockfall drawn by ridges.tsx (Rockfall, POCKET = 20 m).
    const limit = gate ? outer + 20 : outer + 0.45;
    if (!gate || dist > limit) {
      const s = (limit - 0.3) / dist;
      return { x: RIDGE_C.x + dx * s, z: RIDGE_C.z + dz * s };
    }
  }
  return null;
}

/** Name the passage when you walk through it. The opening itself is the way. */
export function watchRidgeGate() {
  if (!RING_WALLS) return;
  if (live.realmWarp || live.roomWarp || live.house) return;
  const dx = live.x - RIDGE_C.x;
  const dz = live.z - RIDGE_C.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const a = Math.atan2(dz, dx);
  const pass = islePassAt(a, 0.03);
  if (pass && Math.abs(dist - ellipseR(pass.a, RIDGE_RX, RIDGE_RZ)) < 2.2) {
    if (live.banner !== pass.name) {
      live.banner = pass.name;
      live.bannerMs = 1400;
    }
    return;
  }
  for (const o of OPENINGS) {
    if (o.kind === "climb") continue;
    if (Math.abs(angDiff(a, o.a)) > o.half * 0.55) continue;
    const rad = ellipseR(o.a, RIDGE_RX, RIDGE_RZ);
    if (Math.abs(dist - rad) > 2.2) continue;
    if (live.banner !== o.name) {
      live.banner = o.name;
      live.bannerMs = 1400;
    }
    return;
  }
}
