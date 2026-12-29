import { EDGE_WALL_M, edgeSD } from "../worldEdgeRules";
import { COAST_KEEP, COAST_KEEP_PATHS, COAST_KEEP_FERRIES } from "./coastProtect";
/**
 * Island Plan Phase 1 (Run 275): the seamless island prototype. PURE MATH ONLY — no three.js, no React, no imports
 * from field.ts (field imports this), so node tests can load it on its own.
 *
 * Everything here is behind ISLAND_ON. In the browser the island is on by default (Run 290). In node / tests
 * there is no window, so the flag stays off and nothing calls islandHeight (the old Field, byte-for-byte).
 *
 * Turn it off:  ?island=0  (remembered in localStorage "numera.island" as "0"; ?island=1 turns it on again).
 * Jump to a spot for a look: ?isle=beach | canyon | windcliff | peak | pines | dry | tallgrass | lookout
 *   (add &island=0 if you have previously turned the island off).
 *
 * Layout (+Z is north). The heartland (Oakstead, the castle, the Far Tower) is never touched: inside CORE_IN the
 * old ground is returned unchanged, and it blends to the island shape by CORE_OUT.
 *   north        : a mountain spine, peaks 150-205 m, rocky, snow on the very tops, two lookout shelves
 *   north-east   : a high mesa cut by a stepped grand canyon that runs out to the east coast
 *   NE, near home: the Wind Cliff, a sheer 58 m butte reserved for the Skybelt workshop quest
 *   west / NW    : pine forests and pine highlands
 *   east / SE    : dry badlands with flat-topped mesas
 *   south-west   : tall-grass plains with soft wind hills
 *   all round    : a wide sand beach sloping into a calm shallow sea
 */

/**
 * Resolve the island flag. No window (node / tests / SSR) is always off.
 * In the browser the island is on unless this visit or a remembered preference is "0".
 */
export function islandFlagFrom(search: string | null, stored: string | null, hasWindow: boolean): boolean {
  if (!hasWindow) return false;
  if (search === "1") return true;
  if (search === "0") return false;
  return stored !== "0";
}

function readFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const v = new URLSearchParams(window.location.search).get("island");
    if (v === "1") {
      window.localStorage.setItem("numera.island", "1");
      return true;
    }
    if (v === "0") {
      window.localStorage.setItem("numera.island", "0");
      return false;
    }
    return islandFlagFrom(null, window.localStorage.getItem("numera.island"), true);
  } catch {
    return true;
  }
}

/** Read once at load. On by default in the browser; off in node / tests. */
export const ISLAND_ON: boolean = readFlag();

/** Sea level for the island ocean. Well under the heartland floor (the village sits at 5.4). */
export const SEA_Y = -2.2;

/** Island centre and half-size (m). About 3.2 km east-west, 3 km north-south. */
export const ISLE = { x: 0, z: -20, rx: 1620, rz: 1500 };

/** The heartland keep-out: untouched inside CORE_IN, fully island by CORE_OUT (distance from the Field centre). */
export const CORE = { x: 0, z: -8 };
export const CORE_IN = 560;
export const CORE_OUT = 700;

/**
 * Reserved for Phase 4: the Workshop on the Wind Cliff (Skybelt quest). A tall prow at the south end of the
 * north-east mesa: flat top (the workshop goes here), a sheer ~65 m south face toward Oakstead (the climb), and it
 * joins the mesa behind it. Nothing is built on it yet.
 */
export const WIND_CLIFF = { x: 520, z: 540, top: 74, rIn: 30, rOut: 41 };
/** The "kind way" up onto the mesa: a long ramp from the dry land in the east (no climbing needed). */
export const MESA_RAMP = { ax: 1060, az: 110, bx: 905, bz: 335, half: 7 };

const MOUNT_SPINE: [number, number][] = [
  [-940, 800],
  [-440, 1000],
  [40, 1080],
  [460, 1000],
  [840, 800],
];
const PEAKS: [number, number, number, number][] = [
  // x, z, height, radius
  [-440, 1010, 188, 300],
  [40, 1090, 205, 320],
  [470, 1010, 176, 290],
  [-880, 830, 146, 260],
  [830, 810, 150, 250],
];
/** Lookout shelves: flat stone ledges with a view back to the Far Tower. y is solved lazily. */
export const LOOKOUTS: { id: string; x: number; z: number; r: number }[] = [
  { id: "spine", x: -170, z: 905, r: 11 },
  { id: "rim", x: 820, z: 640, r: 10 },
  { id: "pinehigh", x: -980, z: 420, r: 10 },
];
export const CANYON_RUN: [number, number][] = [
  [380, 840],
  [700, 600],
  [1000, 440],
  [1300, 330],
  [1700, 270],
];
const MESAS: [number, number, number, number, number][] = [
  // x, z, rIn, rOut, h  (dry badlands)
  [900, -300, 62, 76, 32],
  [1180, -560, 82, 98, 42],
  [990, -790, 50, 61, 26],
  [1320, -230, 44, 54, 24],
];

function sstep(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

function hash2(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise, 0..1. */
export function vnoise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number) {
  return vnoise(x, z) * 0.55 + vnoise(x * 2.03 + 17, z * 2.03 - 9) * 0.3 + vnoise(x * 4.1 - 31, z * 4.1 + 5) * 0.15;
}

/** Distance to a polyline, plus how far along it (0..1) the nearest point is. */
function polyDist(x: number, z: number, pts: [number, number][]) {
  let best = Infinity;
  let along = 0;
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
    lens.push(l);
    total += l;
  }
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
    const d = Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t));
    if (d < best) {
      best = d;
      along = (acc + t * lens[i]!) / total;
    }
    acc += lens[i]!;
  }
  return { d: best, along };
}

/**
 * Run 336 ISLAND_SIZE (Payton: a HUGE island, too big to cross on foot; waystones are the checkpoints). Three new
 * lands joined onto the old island, which stays exactly where it was (every old place keeps its coordinates):
 *   west     : the Greenwold — rolling green hills, oak and birch groves, a big lake (Mirrormere), pine on the north
 *   sunreach : Sunreach — wide golden savanna to the south-east, lone trees, a few low mesas
 *   north    : Frostreach — snowy tundra and white hills beyond the mountain spine
 * The coast is a smooth union of the old island and the lobes; land now runs about 8.6 km east-west, 6.4 km north-south.
 */
export type IsleLobe = { id: string; x: number; z: number; rx: number; rz: number; ph: number };
/**
 * NUM-162 NEW WORLD MAP (Kal Dec 28):
 * - Land on the left: Westland (west lobe + neck-west) joined to the untouched Heartland (ISLE) and northern snowland (north + neck-north).
 * - Water through the middle: The Middle Sound (open navigable sea strait between x ~ 1580 and x ~ 2120, replacing the old neck-sun land bridge).
 * - More land on the right: Eastreach (eastwood + sunreach joined by neck-east), with Alderhaven village, Silverleaf Woods, and Stonetooth Ridge.
 */
export const ISLE_LOBES: IsleLobe[] = [
  { id: "west", x: -3000, z: -350, rx: 1550, rz: 1750, ph: 1.7 },
  { id: "sunreach", x: 3040, z: -1380, rx: 1080, rz: 1060, ph: 4.1 },
  { id: "eastwood", x: 3260, z: 420, rx: 980, rz: 1140, ph: 2.3 },
  { id: "north", x: -220, z: 2420, rx: 1520, rz: 1220, ph: 2.9 },
  // Forested peninsula jutting south into the sea at the bottom-middle
  { id: "south-peninsula", x: 860, z: -1520, rx: 260, rz: 360, ph: 2.6 },
  // Broad land necks joining the Western/Central Mainland and the Eastern Mainland separately (keeping The Middle Sound wide & open between them).
  { id: "neck-west", x: -1550, z: -250, rx: 700, rz: 1100, ph: 0.6 },
  { id: "neck-north", x: -200, z: 1450, rx: 1320, rz: 550, ph: 5.2 },
  { id: "neck-east", x: 3120, z: -520, rx: 780, rz: 620, ph: 1.1 },
];

/** NUM-162 Pass 2: Small coastal island chains (Froststep Skerries in the north sea, Glimmer Keys off the center-right coast). */
export const ISLAND_CHAINS: readonly { id: string; group: string; x: number; z: number; rx: number; rz: number; ph: number }[] = [
  // Froststep Skerries (northern sea chain)
  { id: "skerry-1", group: "Froststep Skerries", x: 1320, z: 2420, rx: 115, rz: 82, ph: 0.9 },
  { id: "skerry-2", group: "Froststep Skerries", x: 1680, z: 2150, rx: 145, rz: 96, ph: 2.4 },
  { id: "skerry-3", group: "Froststep Skerries", x: 2080, z: 2460, rx: 105, rz: 88, ph: 4.1 },
  // Glimmer Keys (center-right outer coast chain)
  { id: "key-1", group: "Glimmer Keys", x: 4220, z: -180, rx: 95, rz: 74, ph: 1.3 },
  { id: "key-2", group: "Glimmer Keys", x: 4160, z: -680, rx: 120, rz: 85, ph: 3.7 },
  { id: "key-3", group: "Glimmer Keys", x: 3980, z: -1180, rx: 88, rz: 68, ph: 5.1 },
];

/** Carved coastal bays & fjords (push coastQ outward to break up blobby silhouettes). */
const COAST_BAYS: readonly { x: number; z: number; r: number; depth: number }[] = [
  // Widens the upper Middle Sound into a grand northern sea
  { x: 1960, z: 760, r: 520, depth: 0.34 },
  // Silverfjord cutting into the east side of Frostreach
  { x: 1080, z: 1860, r: 420, depth: 0.32 },
  // Westmere Bay cutting into the southwest coast of Westland
  { x: -4180, z: -1180, r: 460, depth: 0.32 },
  // North-west fjord on Westland
  { x: -2880, z: 1420, r: 420, depth: 0.30 },
  { x: -1520, z: 1520, r: 360, depth: 0.22 },
  // Alder Bay curving gently into Eastreach's western harbor
  { x: 2260, z: -780, r: 320, depth: 0.24 },
];

/** NUM-162: Original named islands in The Middle Sound and outer waters (each surrounded by real sea). */
export type NamedIsland = { id: string; name: string; x: number; z: number; rx: number; rz: number; ph: number; kind: "castle" | "tropical" | "wooded" | "rocky" };
export const NAMED_ISLANDS: readonly NamedIsland[] = [
  // Duskspire Isle: small temperate island (NOT snow) in The Middle Sound, almost entirely covered by Duskspire Keep (the trapdoor castle).
  { id: "duskspire", name: "Duskspire Isle", x: 1930, z: -220, rx: 114, rz: 102, ph: 0.7, kind: "castle" },
  { id: "lantern", name: "Lantern Cay", x: 1480, z: -1560, rx: 155, rz: 128, ph: 1.9, kind: "tropical" },
  { id: "ferncrest", name: "Ferncrest Isle", x: 1860, z: 920, rx: 190, rz: 155, ph: 3.1, kind: "wooded" },
  { id: "cinderwake", name: "Cinderwake Atoll", x: -2150, z: -2050, rx: 215, rz: 165, ph: 4.6, kind: "rocky" },
  { id: "driftwood", name: "Driftwood Isle", x: 3760, z: 1680, rx: 180, rz: 145, ph: 5.4, kind: "wooded" },
];

/** NUM-162: Flat plateaus reserved for Duskspire Keep (on Duskspire Isle) and Alderhaven (the Big Village on Eastreach). */
export const DUSKSPIRE_SITE = { x: 1930, z: -220, y: 6.2, rIn: 70, rOut: 92 } as const;
export const ALDERHAVEN_SITE = { x: 2680, z: -420, y: 6.4, rIn: 88, rOut: 122 } as const;

/** NUM-162: Blocking little mountain ridges with passes that shape exploration across Eastreach and Westland. */
export const BLOCK_RIDGES: readonly { id: string; name: string; pts: [number, number][]; h: number; halfW: number }[] = [
  { id: "stonetooth-south", name: "Stonetooth Ridge", pts: [[3180, -920], [3220, -610], [3190, -290]], h: 86, halfW: 125 },
  { id: "stonetooth-north", name: "Stonetooth Ridge", pts: [[3160, 70], [3210, 410], [3150, 760]], h: 92, halfW: 130 },
  { id: "ironbark-crags", name: "Ironbark Crags", pts: [[-2580, 160], [-2520, 480], [-2620, 820]], h: 82, halfW: 122 },
];
/** Run 336: the inland lake in the Greenwold (its bed dips under sea level, so the sea plane is the water). */
export const LAKES: { id: string; x: number; z: number; r: number }[] = [{ id: "mirrormere", x: -3050, z: -250, r: 300 }];

function ellQ(x: number, z: number, cx: number, cz: number, rx: number, rz: number, ph: number) {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  const a = Math.atan2(dz, dx);
  // Central ISLE (ph === 0) keeps its original coast math for canyon mouth & south beach; outer landmasses & islands get ragged coasts.
  const rough = ph === 0 ? 0 : 1;
  const n = rough ? (fbm(x * 0.0015 + ph * 1.7, z * 0.0015 - ph * 1.3) - 0.5) * 0.16 : 0;
  const wob =
    1 +
    0.07 * Math.sin(3 * a + 0.4 + ph) +
    (0.05 + 0.038 * rough) * Math.cos(5 * a + 1.3 + ph * 2) +
    (0.03 + 0.028 * rough) * Math.sin(9 * a + 2.1 + ph) +
    (0.016 + 0.016 * rough) * Math.sin(17 * a + 0.7 + ph) +
    n;
  return Math.hypot(dx, dz) / Math.max(0.68, wob);
}
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
/** 0 at the island centre, 1 on the (wavy) coastline, > 1 out at sea. The smooth base outline, before NUM-170 roughening. */
let coastScaleR = 1500;
let coastOwner = "";
export function coastQBase(x: number, z: number) {
  let q = ellQ(x, z, ISLE.x, ISLE.z, ISLE.rx, ISLE.rz, 0);
  coastScaleR = 1500;
  coastOwner = "";
  for (const L of ISLE_LOBES) {
    // Cheap reject: far outside this lobe's box it cannot change the answer.
    if (Math.abs(x - L.x) > L.rx * 1.6 || Math.abs(z - L.z) > L.rz * 1.6) continue;
    const lq = ellQ(x, z, L.x, L.z, L.rx, L.rz, L.ph);
    if (lq < q) {
      coastScaleR = Math.min(L.rx, L.rz);
      coastOwner = L.id;
    }
    q = smin(q, lq, 0.14);
  }
  for (const B of COAST_BAYS) {
    const d = Math.hypot(x - B.x, z - B.z);
    if (d < B.r) q += B.depth * (1 - sstep(0, B.r, d));
  }
  for (const I of NAMED_ISLANDS) {
    if (Math.abs(x - I.x) > I.rx * 1.8 || Math.abs(z - I.z) > I.rz * 1.8) continue;
    const iq = ellQ(x, z, I.x, I.z, I.rx, I.rz, I.ph);
    if (iq < q + 0.03) {
      coastScaleR = Math.min(I.rx, I.rz);
      coastOwner = I.id;
    }
    q = smin(q, iq, 0.03);
  }
  for (const C of ISLAND_CHAINS) {
    if (Math.abs(x - C.x) > C.rx * 1.8 || Math.abs(z - C.z) > C.rz * 1.8) continue;
    const cq = ellQ(x, z, C.x, C.z, C.rx, C.rz, C.ph);
    if (cq < q + 0.02) {
      coastScaleR = Math.min(C.rx, C.rz);
      coastOwner = C.id;
    }
    q = smin(q, cq, 0.02);
  }
  return q;
}

/**
 * NUM-170 ROUGH COASTS (Kal Dec 29: "Look at this land, it's all rough, on ours it's just perfectly round").
 * The smooth base outline gets, in metres of shore movement (positive = land grows out to sea):
 *   large  uneven headlands and bays from low-frequency noise,
 *   medium coves and points, small ragged edges,
 *   shaped big bays, headlands and peninsulas, long winding inlets, and islets and rocks off the points.
 * The shift fades out well inland, and protected places (coastProtect.ts) never lose land.
 */
const coastClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const SMALL_ISLAND_IDS = new Set<string>([
  ...NAMED_ISLANDS.map((i) => i.id),
  ...ISLAND_CHAINS.map((c) => c.id),
]);

function ownerSeed(owner: string) {
  let s = 0;
  for (let i = 0; i < owner.length; i++) s += owner.charCodeAt(i) * (i + 1) * 0.37;
  return s;
}

/** Signed shore shift in metres from noise. */
function coastRoughM(x: number, z: number, R: number, owner: string, smallIsle: boolean) {
  let px = x;
  let pz = z;
  if (smallIsle) {
    const s = ownerSeed(owner);
    px += s * 90;
    pz -= s * 60;
  }
  if (smallIsle) {
    // Each small island: its own lumpy, lopsided outline (noise wavelength about the island size), plus ragged bits.
    const L = Math.max(60, R * 0.9);
    const lump = (vnoise(px / L + 2.3, pz / L - 1.1) - 0.5) * 2;
    const lump2 = (vnoise(px / (L * 0.5) - 6.2, pz / (L * 0.5) + 3.7) - 0.5) * 2;
    const rag = (vnoise(px / 34 + 5, pz / 34 - 9) - 0.5) * 2;
    // NUM-170: stronger lumps and a stretched, lopsided outline so small islands stop looking round.
    const lop = (vnoise(px / (L * 1.6) + 9.1, pz / (L * 1.6) + 4.4) - 0.5) * 2;
    return lump * R * 0.5 + lump2 * R * 0.24 + lop * R * 0.3 + rag * R * 0.08;
  }
  // Domain warp so bays and headlands bend.
  const wx = px + (vnoise(px / 1300 + 3.1, pz / 1300 - 1.7) - 0.5) * 520;
  const wz = pz + (vnoise(px / 1300 - 5.3, pz / 1300 + 8.9) - 0.5) * 520;
  const large = (vnoise(wx / 820 + 11, wz / 820 - 4) - 0.5) * 2;
  const med = (vnoise(px / 230 - 21, pz / 230 + 13) - 0.5) * 2;
  const small = (vnoise(px / 70 + 5, pz / 70 - 9) - 0.5) * 2 + (vnoise(px / 36 - 13, pz / 36 + 3) - 0.5);
  return large * 330 + med * 95 + small * 22;
}

type CoastBlob = { x: number; z: number; rx: number; rz: number; a: number; amt: number };
/** Big bays (cut in) and headlands / peninsulas (grow out), as soft ellipses laid over the shore. */
const COAST_BLOBS: readonly CoastBlob[] = [
  // Westland: big bay on the west coast, headland on the north-west, peninsula to the south-west.
  { x: -4560, z: 120, rx: 520, rz: 700, a: 0.2, amt: -330 },
  { x: -4150, z: 1250, rx: 520, rz: 420, a: 0.6, amt: 300 },
  { x: -3700, z: -2050, rx: 420, rz: 560, a: -0.4, amt: 330 },
  { x: -2500, z: -2150, rx: 620, rz: 420, a: 0.1, amt: -280 },
  // Heartland south and east.
  { x: -900, z: -1700, rx: 520, rz: 380, a: 0.3, amt: -260 },
  { x: 1500, z: -1250, rx: 380, rz: 520, a: -0.5, amt: 280 },
  // North snow land.
  { x: 1250, z: 2900, rx: 420, rz: 560, a: 0.4, amt: -320 },
  { x: -1500, z: 3050, rx: 520, rz: 420, a: -0.3, amt: 300 },
  { x: -1700, z: 1900, rx: 420, rz: 380, a: 0.2, amt: -240 },
  // Eastreach.
  { x: 4250, z: 300, rx: 380, rz: 560, a: 0.1, amt: -300 },
  { x: 3900, z: -2300, rx: 460, rz: 420, a: 0.5, amt: 300 },
  { x: 2300, z: 900, rx: 360, rz: 460, a: -0.2, amt: -260 },
];

function blobW(x: number, z: number, b: CoastBlob) {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  const dx = x - b.x;
  const dz = z - b.z;
  const u = (dx * c + dz * s) / b.rx;
  const v = (-dx * s + dz * c) / b.rz;
  const t = u * u + v * v;
  if (t >= 1) return 0;
  const w = 1 - t;
  return w * w;
}

type CoastInlet = { pts: readonly (readonly [number, number])[]; half: number; depth: number };
/** Long winding inlets: the mouth is the first point (out at sea), the head the last (inland). */
const COAST_INLETS: readonly CoastInlet[] = [
  // Into the south coast of the heartland, winding north-west.
  { pts: [[-1250, -2150], [-1180, -1900], [-1320, -1700], [-1240, -1500], [-1380, -1360]], half: 120, depth: 1 },
  // Into the west coast of Westland.
  { pts: [[-4700, -900], [-4400, -820], [-4150, -960], [-3900, -860], [-3700, -980]], half: 110, depth: 1 },
  // Into the east coast of Eastreach, winding west.
  { pts: [[4400, -900], [4100, -820], [3900, -960], [3680, -860], [3480, -800], [3320, -900]], half: 150, depth: 1 },
];

const INLET_LENS = new Map<CoastInlet, number[]>();
for (const I of COAST_INLETS) {
  const lens: number[] = [];
  for (let i = 0; i < I.pts.length - 1; i++) lens.push(Math.hypot(I.pts[i + 1]![0] - I.pts[i]![0], I.pts[i + 1]![1] - I.pts[i]![1]));
  INLET_LENS.set(I, lens);
}
const INLET_BOX = COAST_INLETS.map((I) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of I.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  return { x0: x0 - I.half, x1: x1 + I.half, z0: z0 - I.half, z1: z1 + I.half };
});

function inletCut(x: number, z: number, I: CoastInlet) {
  const P = I.pts;
  let best = Infinity;
  let bestAlong = 0;
  const lens = INLET_LENS.get(I) ?? [];
  let total = 0;
  for (const l of lens) total += l;
  let acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i]![0];
    const az = P[i]![1];
    const vx = P[i + 1]![0] - ax;
    const vz = P[i + 1]![1] - az;
    const l2 = vx * vx + vz * vz;
    let t = ((x - ax) * vx + (z - az) * vz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < best) {
      best = d;
      bestAlong = (acc + lens[i]! * t) / total;
    }
    acc += lens[i]!;
  }
  // Narrower toward the head.
  const half = I.half * (1 - 0.55 * bestAlong);
  if (best >= half) return 0;
  const w = 1 - best / half;
  return w * w * (3 - 2 * w);
}

type CoastIslet = { x: number; z: number; rx: number; rz: number; ph: number };
/** Islets and rocks off the points. Kept apart from the mainland so islands stay separate. */
const COAST_ISLETS: readonly CoastIslet[] = [
  { x: -4350, z: 1650, rx: 70, rz: 48, ph: 0.4 },
  { x: -4050, z: -2350, rx: 56, rz: 40, ph: 1.9 },
  { x: 1750, z: -1700, rx: 60, rz: 42, ph: 2.7 },
  { x: -1850, z: 3450, rx: 66, rz: 46, ph: 3.3 },
  { x: 4450, z: -1900, rx: 52, rz: 38, ph: 4.2 },
  { x: 1500, z: 3300, rx: 58, rz: 44, ph: 5.0 },
];

function isletQ(x: number, z: number, s: CoastIslet) {
  const dx = (x - s.x) / s.rx;
  const dz = (z - s.z) / s.rz;
  if (Math.abs(dx) > 1.8 || Math.abs(dz) > 1.8) return 9;
  const a = Math.atan2(dz, dx);
  const wob = 1 + 0.16 * Math.sin(2 * a + s.ph) + 0.1 * Math.sin(3 * a - s.ph * 2) + 0.06 * Math.sin(5 * a + s.ph);
  return Math.hypot(dx, dz) / wob;
}

// Protected discs, with path samples expanded once.
type KeepDisc = { x: number; z: number; r: number; dry: boolean };
const KEEP_DISCS: KeepDisc[] = (() => {
  const out: KeepDisc[] = COAST_KEEP.map((k) => ({ x: k.x, z: k.z, r: k.r, dry: !!k.dry }));
  for (const p of [...COAST_KEEP_PATHS, ...COAST_KEEP_FERRIES]) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i]!;
      const b = p.pts[i + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.ceil(len / (p.r * 1.2)));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        out.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, r: p.r, dry: false });
      }
    }
  }
  return out;
})();

/**
 * 0 where a protected place must keep its old land, 1 where the coast is free to change.
 * Also reports whether a "dry" spot is near (chest that must not sit in wet sand).
 */
let keepDry = 0;
const KEEP_CELL = 200;
const keepKey = (i: number, j: number) => (i + 2048) * 4096 + (j + 2048);
const KEEP_GRID = (() => {
  const g = new Map<number, KeepDisc[]>();
  for (const K of KEEP_DISCS) {
    const R = K.r * (K.r > 200 ? 1.2 : 2.2);
    for (let i = Math.floor((K.x - R) / KEEP_CELL); i <= Math.floor((K.x + R) / KEEP_CELL); i++) {
      for (let j = Math.floor((K.z - R) / KEEP_CELL); j <= Math.floor((K.z + R) / KEEP_CELL); j++) {
        const key = keepKey(i, j);
        let arr = g.get(key);
        if (!arr) g.set(key, (arr = []));
        arr.push(K);
      }
    }
  }
  return g;
})();
function keepFree(x: number, z: number) {
  let free = 1;
  keepDry = 0;
  const arr = KEEP_GRID.get(keepKey(Math.floor(x / KEEP_CELL), Math.floor(z / KEEP_CELL)));
  if (!arr) return free;
  for (let i = 0; i < arr.length; i++) {
    const K = arr[i]!;
    const dx = x - K.x;
    const dz = z - K.z;
    const R = K.r * (K.r > 200 ? 1.2 : 2.2);
    if (dx > R || dx < -R || dz > R || dz < -R) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    const f = sstep(K.r, R, d);
    if (f < free) free = f;
    if (K.dry) {
      const g = 1 - sstep(K.r * 0.35, K.r, d);
      if (g > keepDry) keepDry = g;
    }
  }
  return free;
}

/** -1 headland .. +1 bay, from the last coastQ call (used to vary beach width). */
let coastBayness = 0;
let coastBaseLast = 0;
let coastFreeLast = 1;
let coastDryLast = 0;

/** 0 at the island centre, 1 on the coastline, > 1 out at sea (NUM-170: rough, natural shores). */
export function coastQ(x: number, z: number) {
  const q0 = coastQBase(x, z);
  coastBayness = 0;
  coastBaseLast = q0;
  coastFreeLast = 1;
  coastDryLast = 0;
  // Early reject: well inland or far out at sea the outline is unchanged.
  if (q0 < 0.5 || q0 > 1.6) return q0;
  const owner = coastOwner;
  const smallIsle = SMALL_ISLAND_IDS.has(owner);
  // Metres per unit of q. Interior connector lobes must not shrink this (they flattened inland peaks before).
  const R = smallIsle ? coastScaleR : 1400;
  // Fade: full near the shore, gone well inland and out at the far sea.
  const wIn = 1 - sstep(0.56, 0.5, q0) ;
  const wOut = 1 - sstep(1.3, 1.6, q0);
  const w = Math.min(q0 < 0.56 ? sstep(0.5, 0.56, q0) : 1, wOut);
  void wIn;
  let d = 0;
  if (w > 0) {
    d = coastRoughM(x, z, R, owner, smallIsle);
    if (!smallIsle) {
      for (let i = 0; i < COAST_BLOBS.length; i++) {
        const b = COAST_BLOBS[i]!;
        if (Math.abs(x - b.x) > b.rx + b.rz || Math.abs(z - b.z) > b.rx + b.rz) continue;
        d += b.amt * blobW(x, z, b);
      }
      for (let i = 0; i < COAST_INLETS.length; i++) {
        const I = COAST_INLETS[i]!;
        const bx = INLET_BOX[i]!;
        if (x < bx.x0 || x > bx.x1 || z < bx.z0 || z > bx.z1) continue;
        d -= 900 * I.depth * inletCut(x, z, I);
      }
    } else if (owner === "duskspire") {
      // The castle covers almost the whole island: only a little raggedness, never a big bite.
      d *= 0.25;
    }
    d *= w;
  }
  // Protect both land and water: outward growth buried docks and filled ferry crossings.
  const free = keepFree(x, z);
  const dry = keepDry;
  d *= free;
  let q = q0 - d / R;
  // Islets: small lumps of land in the sea.
  for (let i = 0; i < COAST_ISLETS.length; i++) {
    const s = COAST_ISLETS[i]!;
    if (Math.abs(x - s.x) > s.rx * 1.8 || Math.abs(z - s.z) > s.rz * 1.8) continue;
    const island = smin(q, isletQ(x, z, s), 0.03);
    q = free >= 1 ? island : q + (island - q) * free;
  }
  if (free <= 0) q = q0;
  coastFreeLast = free;
  coastDryLast = dry;
  coastBayness = coastClamp((q - q0) * 6, -1, 1);
  return q;
}

/**
 * Original inland ground stays untouched. Only the strip leading to a new shore, and land newly
 * grown over the former beach or sea, takes the reshaped coastal profile.
 */
function coastChangeW(q0: number, q: number) {
  if (q0 < 0.5 || q0 > 1.6) return 0;
  const nearNewShore = sstep(0.84, 0.98, q);
  const formerBeachOrSea = sstep(0.86, 0.96, q0);
  return Math.max(nearNewShore, formerBeachOrSea);
}

/** Coast value used by inland hills and ground relief. */
export function coastReliefQ(x: number, z: number) {
  const q = coastQ(x, z);
  const q0 = coastBaseLast;
  if (q === q0 || coastFreeLast <= 0) return q0;
  let w = coastChangeW(q0, q);
  // Relief settles back to the water's edge before the original beach begins.
  if (q > q0) w = Math.max(w, sstep(0.78, 0.9, q) * sstep(0, 0.04, q - q0));
  w *= coastFreeLast;
  if (w > 0) w *= inlandRestoreFactor(x, z, q0, q);
  return w <= 0 ? q0 : w >= 1 ? q : q0 + (q - q0) * w;
}

// Some low-frequency coast noise raises q far inland without reaching the sea.
// Restore those inland areas; retain the new profile beside actual shores and inlets.
const SHORE_X0 = -5400;
const SHORE_Z0 = -3800;
const SHORE_STEP = 32;
const SHORE_NX = 339;
const SHORE_NZ = 258;
let shoreNear: Float32Array | null = null;

function shoreDistanceNear(x: number, z: number): number {
  if (!shoreNear) {
    const nx = SHORE_NX, nz = SHORE_NZ;
    const d = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        d[j * nx + i] = coastQ(SHORE_X0 + i * SHORE_STEP, SHORE_Z0 + j * SHORE_STEP) >= 0.985 ? 0 : 1e6;
      }
    }
    const a = SHORE_STEP, b = SHORE_STEP * Math.SQRT2;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        let v = d[k]!;
        if (i > 0) v = Math.min(v, d[k - 1]! + a);
        if (j > 0) {
          v = Math.min(v, d[k - nx]! + a);
          if (i > 0) v = Math.min(v, d[k - nx - 1]! + b);
          if (i + 1 < nx) v = Math.min(v, d[k - nx + 1]! + b);
        }
        d[k] = v;
      }
    }
    for (let j = nz - 1; j >= 0; j--) {
      for (let i = nx - 1; i >= 0; i--) {
        const k = j * nx + i;
        let v = d[k]!;
        if (i + 1 < nx) v = Math.min(v, d[k + 1]! + a);
        if (j + 1 < nz) {
          v = Math.min(v, d[k + nx]! + a);
          if (i + 1 < nx) v = Math.min(v, d[k + nx + 1]! + b);
          if (i > 0) v = Math.min(v, d[k + nx - 1]! + b);
        }
        d[k] = v;
      }
    }
    for (let k = 0; k < d.length; k++) d[k] = 1 - sstep(96, 224, d[k]!);
    shoreNear = d;
  }
  const gx = (x - SHORE_X0) / SHORE_STEP;
  const gz = (z - SHORE_Z0) / SHORE_STEP;
  const i = Math.floor(gx), j = Math.floor(gz);
  if (i < 0 || j < 0 || i >= SHORE_NX - 1 || j >= SHORE_NZ - 1) return 1;
  const u = gx - i, v = gz - j;
  const k = j * SHORE_NX + i;
  const top = shoreNear[k]! + (shoreNear[k + 1]! - shoreNear[k]!) * u;
  const bot = shoreNear[k + SHORE_NX]! + (shoreNear[k + SHORE_NX + 1]! - shoreNear[k + SHORE_NX]!) * u;
  return top + (bot - top) * v;
}

/** 1 where the new coast may change ground; 0 on original inland ground away from actual new water. */
function inlandRestoreFactor(x: number, z: number, q0: number, q: number): number {
  if (q0 >= 0.9 || q >= 1) return 1;
  const near = shoreDistanceNear(x, z);
  if (near >= 1) return 1;
  const outer = sstep(0.8, 0.9, q0);
  return near + (1 - near) * outer;
}

function coastalProfile(y: number, q: number, bStart: number, bEdge: number) {
  const beachTop = SEA_Y + 2.1;
  if (q > bStart) {
    const t = sstep(bStart, bEdge, q);
    y += (beachTop - y) * t;
  }
  if (q > bEdge) {
    const t = Math.min(1, (q - bEdge) / (1 - bEdge));
    y = beachTop + (SEA_Y - 0.35 - beachTop) * t;
  }
  if (q > 1) {
    y = SEA_Y - 0.35 - (q - 1) * 1500 * 0.045;
    y = Math.max(y, SEA_Y - 36);
  }
  return y;
}

/** Run 336: 0..1 how much (x, z) is inside new lobe `id` (1 well inside, 0 on the old island or the sea). */
export function lobeW(x: number, z: number, id: string) {
  const L = ISLE_LOBES.find((l) => l.id === id)!;
  return 1 - sstep(0.55, 0.85, ellQ(x, z, L.x, L.z, L.rx, L.rz, L.ph)) * 1;
}

/** 1 deep in the heartland (old ground kept), 0 out on the new island. */
export function coreKeep(x: number, z: number) {
  const d = Math.hypot(x - CORE.x, z - CORE.z);
  return 1 - sstep(CORE_IN, CORE_OUT, d);
}

/**
 * Run 282 (flag only): Buried Dunes sand. The old 28 m disc at DESERT_AT (258, -120) stopped short of the
 * southeast ridge cut (~59 m away), so the walk-out was still grass. Soft sand from the pocket through the cut.
 * Pure; callers apply it only when ISLAND_ON.
 */
export const DUNE_POCKET = { x: 258, z: -120 };
const DUNE_IN = 48;
const DUNE_OUT = 76;
export function duneSand(x: number, z: number) {
  return 1 - sstep(DUNE_IN, DUNE_OUT, Math.hypot(x - DUNE_POCKET.x, z - DUNE_POCKET.z));
}

/** Biome weights, 0..1 each (they overlap softly). */
export type IsleBiome = { pine: number; dry: number; tall: number; mount: number; mesa: number; spineD: number; canyon: { d: number; along: number } };
export function islandBiome(x: number, z: number): IsleBiome {
  const w = (cx: number, cz: number, r: number) => 1 - sstep(r * 0.55, r, Math.hypot(x - cx, z - cz));
  const pine = Math.max(
    w(-1060, -120, 620),
    w(-920, 460, 520),
    w(-560, 760, 360) * 0.85,
    w(-2500, 800, 620),
    w(-3700, -1200, 520) * 0.8,
    w(-800, 2350, 520) * 0.6,
    w(700, 2700, 480) * 0.55,
    w(2950, 620, 680), // Silverleaf Woods (Eastreach)
    w(2580, 140, 420) * 0.85, // Alder Woods (north of Alderhaven)
    w(1860, 920, 220) * 0.85, // Ferncrest Isle woods
    w(3760, 1680, 200) * 0.8, // Driftwood Isle woods
    w(820, -1580, 380) * 0.9, // South-middle forested peninsula
  );
  const dry = Math.max(w(1060, -480, 640), w(640, -980, 380) * 0.8, w(3400, -800, 480) * 0.75);
  const tall = Math.max(w(-880, -860, 560), w(-300, -1080, 380) * 0.9, w(2500, -1600, 950), w(-2500, -1500, 520) * 0.8);
  const sp = polyDist(x, z, MOUNT_SPINE).d;
  const mount = 1 - sstep(220, 420, sp);
  const canyon = polyDist(x, z, CANYON_RUN);
  const cd = canyon.d + (vnoise(x * 0.02, z * 0.02) - 0.5) * 34;
  const mesa = 1 - sstep(180, 196, cd);
  return { pine, dry, tall, mount, mesa, spineD: sp, canyon };
}

/** The canyon: 1 on the river floor, 0 up on the rims. Also gives the floor's height. */
export function canyonCut(x: number, z: number, pd?: { d: number; along: number }) {
  const { d, along } = pd ?? polyDist(x, z, CANYON_RUN);
  const wob = Math.sin(along * 37) * 5 + Math.sin(along * 91 + 1.2) * 2.5;
  const dd = Math.max(0, d + wob);
  const floor = 22 - along * (22 - (SEA_Y - 0.6));
  // Stepped walls: three tall risers with narrow shelves between, so it reads as a real canyon, not a V.
  const f = sstep(22, 84, dd);
  const k = f * 3;
  const step = Math.floor(Math.min(2.999, k));
  const frac = k - step;
  const terr = (step + sstep(0.35, 0.95, frac)) / 3;
  return { open: 1 - terr, floor, d: dd };
}

let lookY: number[] | null = null;
function lookoutY(i: number) {
  if (!lookY) {
    lookY = LOOKOUTS.map((l) => islandMacroRaw(l.x, l.z));
  }
  return lookY[i]!;
}

/** The island's own ground (before blending into the heartland). */
function islandMacroRaw(x: number, z: number): number {
  const q = coastQ(x, z);
  const b = islandBiome(x, z);
  // Rolling base.
  let y =
    7.6 +
    Math.sin(x * 0.0041 + 1.1) * Math.cos(z * 0.0037 - 0.4) * 3.4 +
    Math.sin(x * 0.011 - z * 0.009) * 1.9 +
    Math.sin(x * 0.027 + z * 0.021 + 0.8) * 0.9;
  // Tall-grass plains: soft long wind hills.
  y += b.tall * (Math.sin(x * 0.012 + z * 0.004) * 3.2 + 2.0);
  // Pine forests and highlands: hillier.
  y += b.pine * (fbm(x * 0.006, z * 0.006) * 26 + Math.max(0, z - 100) * 0.035);
  // Dry badlands: flat, cracked, a little low, with steep mesas.
  y -= b.dry * 0.6;
  for (const [mx, mz, rIn, rOut, h] of MESAS) {
    const d = Math.hypot(x - mx, z - mz) * (1 + 0.08 * Math.sin(Math.atan2(z - mz, x - mx) * 5 + mx));
    if (d < rOut) y += h * (d <= rIn ? 1 : sstep(0, 1, 1 - (d - rIn) / (rOut - rIn)));
  }
  // Mountains: a ridged spine and sharp peaks, rough rock.
  if (b.mount > 0) {
    const sp = b.spineD;
    const spine = Math.pow(Math.max(0, 1 - sp / 420), 1.6) * 84;
    let peak = 0;
    for (const [px, pz, h, r] of PEAKS) {
      const d = Math.hypot(x - px, z - pz);
      if (d < r) peak = Math.max(peak, Math.pow(1 - d / r, 1.45) * h);
    }
    const rough = (1 - Math.abs(fbm(x * 0.012, z * 0.012) * 2 - 1)) * 18;
    y += Math.max(spine, peak) + rough * sstep(0, 0.4, b.mount);
  }
  // North-east mesa and the grand canyon cut into it.
  if (b.mesa > 0) {
    const c = canyonCut(x, z, b.canyon);
    const mesaTop = 62 + fbm(x * 0.01, z * 0.01) * 6;
    // Two tall risers with a shelf between: a real cliff wall, not a smooth hill.
    const t = b.mesa;
    const stepT = t < 0.5 ? sstep(0, 0.5, t) * 0.45 : 0.45 + sstep(0.5, 1, t) * 0.55;
    const top = Math.max(y, y + (mesaTop - y) * stepT);
    y = top + (c.floor - top) * c.open;
  }
  // The Wind Cliff: a sheer butte, flat on top, close enough to see from the north Field.
  {
    const W = WIND_CLIFF;
    const a = Math.atan2(z - W.z, x - W.x);
    const d = Math.hypot(x - W.x, z - W.z) * (1 + 0.06 * Math.sin(a * 4 + 0.9) + 0.03 * Math.sin(a * 9));
    // Sheer all round (the south face toward Oakstead is the climbing wall); the north side meets the mesa.
    if (d < W.rOut) {
      const u = d <= W.rIn ? 1 : 1 - (d - W.rIn) / (W.rOut - W.rIn);
      y = Math.max(y, y + (W.top - y) * Math.pow(Math.max(0, u), 0.3));
    }
  }
  // The ramp up onto the mesa from the east (an embankment with a walkable top).
  {
    const R = MESA_RAMP;
    const vx = R.bx - R.ax;
    const vz = R.bz - R.az;
    const l2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - R.ax) * vx + (z - R.az) * vz) / l2));
    const d = Math.hypot(x - (R.ax + vx * t), z - (R.az + vz * t));
    if (d < R.half + 40) {
      const deck = 7 + t * 58;
      // Fill below the deck (an embankment with 1:1 sides), and cut a notch where the mesa edge stands higher.
      const side = d <= R.half ? 1 : 1 - (d - R.half) / 40;
      const want = deck - (1 - side) * 40 * 0.9;
      if (want > y) y = want;
      const cut = 1 - sstep(R.half, R.half + 5, d);
      if (cut > 0 && y > deck) y += (deck - y) * cut;
    }
  }
  // Lookout shelves: flatten a little ledge at its own height.
  for (let i = 0; i < LOOKOUTS.length; i++) {
    const L = LOOKOUTS[i]!;
    const d = Math.hypot(x - L.x, z - L.z);
    if (d < L.r * 1.8 && lookY) {
      const t = 1 - sstep(L.r, L.r * 1.8, d);
      y += (lookY[i]! - y) * t;
    }
  }
  // Run 336 ISLAND_SIZE: the new lands' own relief (only well inside a lobe, so the old island is unchanged).
  {
    const wW = lobeW(x, z, "west");
    if (wW > 0) y += wW * (fbm(x * 0.0035 + 3, z * 0.0035 - 7) * 46 - 10 + fbm(x * 0.012, z * 0.012) * 8);
    const wN = lobeW(x, z, "north");
    if (wN > 0) y += wN * (fbm(x * 0.003 - 11, z * 0.003 + 2) * 70 + 6 + (1 - Math.abs(fbm(x * 0.009, z * 0.009) * 2 - 1)) * 14);
    const wS = lobeW(x, z, "sunreach");
    if (wS > 0) y += wS * (Math.sin(x * 0.0021 + 0.7) * Math.cos(z * 0.0026) * 9 + fbm(x * 0.006, z * 0.006) * 8);
    const wE = lobeW(x, z, "eastwood");
    if (wE > 0) y += wE * (fbm(x * 0.0038 - 5, z * 0.0038 + 4) * 34 - 4 + fbm(x * 0.011, z * 0.011) * 7);
    // NUM-162: Blocking little mountain ridges (steep rocky crags with passes between them).
    for (const R of BLOCK_RIDGES) {
      const pd = polyDist(x, z, R.pts);
      if (pd.d < R.halfW) {
        const u = 1 - pd.d / R.halfW;
        const crest = Math.pow(u, 1.35) * R.h * (0.82 + 0.28 * Math.sin(pd.along * 17 + R.h));
        const crag = (1 - Math.abs(fbm(x * 0.016, z * 0.016) * 2 - 1)) * 12 * u;
        y += crest + crag;
      }
    }
    for (const L of LAKES) {
      const d = Math.hypot(x - L.x, z - L.z) * (1 + 0.1 * Math.sin(Math.atan2(z - L.z, x - L.x) * 3 + 1.2));
      if (d < L.r * 1.6) {
        // A shelving shore into a bowl whose middle sits ~7 m under the sea plane (that is the lake water).
        const bed = SEA_Y - 7 * (1 - sstep(0, L.r, d)) - 0.6;
        const t = 1 - sstep(L.r * 0.85, L.r * 1.6, d);
        y += (Math.min(y, bed + sstep(L.r * 0.7, L.r * 1.1, d) * 4) - y) * t;
      }
    }
  }
  // Run 330: Ember Peak volcano (NW corner), before the coast so the beach still rings it.
  y = volcanoLift(x, z, y);
  // NUM-162: Flat plateaus for Duskspire Keep (castle island) and Alderhaven (big village on Eastreach).
  {
    const D = DUSKSPIRE_SITE;
    const dd = Math.hypot(x - D.x, z - D.z);
    if (dd < D.rOut) {
      const t = 1 - sstep(D.rIn, D.rOut, dd);
      y += (D.y - y) * t;
    }
    const A = ALDERHAVEN_SITE;
    const ad = Math.hypot(x - A.x, z - A.z);
    if (ad < A.rOut) {
      const t = 1 - sstep(A.rIn, A.rOut, ad);
      y += (A.y - y) * t;
    }
  }
  // Coast: inland ground eases down to a wide gentle beach, then a shallow shelf into the sea.
  const q0 = coastBaseLast;
  const free = coastFreeLast;
  const dry = coastDryLast;
  const original = () => coastalProfile(y, q0, 0.86, 0.955);
  let result: number;
  if (free <= 0 || q0 < 0.5 || q0 > 1.6) {
    result = original();
  } else {
    // NUM-170: sand is wide in bays and narrow on points.
    const bay = coastBayness;
    const head = Math.max(0, -bay);
    const bStart = 0.885 - 0.075 * Math.max(0, bay) + 0.075 * head;
    const bEdge = 0.962 - 0.018 * Math.max(0, bay) + 0.03 * head;
    let change = coastChangeW(q0, q);
    // An inward bay must begin descending before its water, with a gentle bank.
    if (q > q0) {
      const bank = sstep(Math.min(bStart, 0.84), 0.975, q) * sstep(0, 0.02, q - q0);
      change = Math.max(change, bank);
    }
    change *= free;
    if (change > 0) change *= inlandRestoreFactor(x, z, q0, q);
    if (change <= 0) result = original();
    else {
      const rough = coastalProfile(y, q, bStart, bEdge);
      result = change >= 1 ? rough : original() + (rough - original()) * change;
    }
  }
  // The desert chest sat in wet sand: lift only its small footprint onto a dry sandy patch.
  if (dry > 0 && result < SEA_Y + 0.9) result += (SEA_Y + 0.9 - result) * dry;
  return result;
}

/** Island ground at (x, z), with lookout ledges. */
export function islandMacro(x: number, z: number) {
  if (!lookY) for (let i = 0; i < LOOKOUTS.length; i++) lookoutY(i);
  return islandMacroRaw(x, z);
}

/**
 * The hook field.ts calls (only when ISLAND_ON). `y` is the old ground; inside the heartland it is returned
 * unchanged, outside it becomes the island.
 */
export function islandHeight(x: number, z: number, y: number) {
  const keep = coreKeep(x, z);
  if (keep >= 1) return y;
  const m = islandMacro(x, z);
  return m + (y - m) * keep;
}

/** Where a lookout shelf stands (for markers / the camera). */
export function lookoutAt(id: string) {
  const i = LOOKOUTS.findIndex((l) => l.id === id);
  if (i < 0) return null;
  return { ...LOOKOUTS[i]!, y: lookoutY(i) };
}

/**
 * NUM-8 COAST (Run 535): the outer sea ring. Swimming and sailing are allowed out to coastQ SEA_EDGE_Q (about 60 m off
 * the south beach); past it the water is a soft wall that pushes him (and the coastal raft) back toward the island.
 */
export const SEA_EDGE_Q = 1.036;
/** Deep water at (x, z) is open: inside the sea ring, or no farther out than where he already is (heading home). */
/** True inside The Middle Sound strait between Westland/Heartland and Eastreach (navigable by swim & raft). */
export function inInnerSea(x: number, z: number) {
  return x >= 1220 && x <= 2520 && z >= -1720 && z <= 1420;
}
export function seaOpen(x: number, z: number, fromQ = Infinity) {
  if (inInnerSea(x, z)) return true;
  const q = coastQ(x, z);
  return q <= SEA_EDGE_Q || q <= fromQ - 1e-6;
}

/** Debug spawn spots for ?isle= (looking at the island). yaw 0 faces -Z (south). */
export const ISLE_SPOTS: Record<string, { x: number; z: number; yaw: number }> = {
  beach: { x: -40, z: -1335, yaw: Math.PI },
  canyon: { x: 1000, z: 520, yaw: -2.3 },
  windcliff: { x: 470, z: 520, yaw: Math.PI * 0.95 },
  peak: { x: 40, z: 1090, yaw: 0 },
  lookout: { x: -170, z: 905, yaw: 0.2 },
  pines: { x: -1000, z: -100, yaw: 0.6 },
  dry: { x: 900, z: -420, yaw: -2.6 },
  tallgrass: { x: -820, z: -820, yaw: 2.4 },
  rim: { x: 820, z: 640, yaw: -2.0 },
  volcano: { x: -640, z: 700, yaw: -0.9 },
  // Run 336 new lands
  greenwold: { x: -2600, z: -250, yaw: Math.PI / 2 },
  sunreach: { x: 2400, z: -1250, yaw: 0 },
  frostreach: { x: -150, z: 2450, yaw: Math.PI },
  // NUM-162 new world locations
  alderhaven: { x: 2680, z: -485, yaw: Math.PI },
  duskspire: { x: 1846, z: -220, yaw: -Math.PI / 2 },
  lantern: { x: 1480, z: -1560, yaw: 0 },
  ferncrest: { x: 1860, z: 920, yaw: 0 },
  sound: { x: 1510, z: -220, yaw: -Math.PI / 2 },
};

/**
 * Island walking rules (prototype): no walking straight up a cliff face, and no walking out into deep sea.
 * Returns a replacement target, or null if the step is fine. Only outside the heartland.
 */
export function islandStep(fx: number, fz: number, tx: number, tz: number, ground: (x: number, z: number) => number, airborne: boolean) {
  if (coreKeep(tx, tz) > 0.5) return null;
  const q0 = coastQ(fx, fz);
  const ok = (x: number, z: number) => {
    const h = ground(x, z);
    // NUM-8 COAST (Run 535): the sea is swimmable now, out to the SEA_EDGE_Q ring (a soft wall in the water);
    // a step that heads back toward land is always allowed, so nobody gets stuck past the ring.
    // NUM-163: the old coast ring is open now; the sea runs out to the world rim, and only the wall 30 ft past the
    // rim stops a swimmer (heading back in is always allowed).
    if (h < SEA_Y - 1.05 && edgeSD(x, z) > EDGE_WALL_M && edgeSD(x, z) > edgeSD(fx, fz) + 1e-6) return false;
    if (airborne) return true;
    const s = Math.hypot(x - fx, z - fz);
    const rise = h - ground(fx, fz);
    // About 58 degrees: steep hills are fine, cliff faces are not.
    return rise <= s * 1.6 + 0.03;
  };
  if (ok(tx, tz)) return null;
  if (ok(tx, fz)) return { x: tx, z: fz };
  if (ok(fx, tz)) return { x: fx, z: tz };
  return { x: fx, z: fz };
}

/** Pine spots for the island forests: a jittered grid, thinned by biome, slope, beach and core. */
export function islandPines(ground: (x: number, z: number) => number, lite: boolean) {
  const out: { x: number; z: number; s: number; seed: number }[] = [];
  const step = lite ? 17 : 13;
  // Run 336: the grid now spans the new lands too (coarser there so the tree count stays iPad-safe).
  for (let gz = -2900; gz <= 3750; gz += step) {
    for (let gx = -4650; gx <= 4200; gx += step) {
      const oldIsle = gx >= -1650 && gx <= 1650 && gz >= -1400 && gz <= 1300;
      if (!oldIsle && ((Math.round(gx / step) & 1) || (Math.round(gz / step) & 1))) continue;
      const ix = Math.round(gx / step);
      const iz = Math.round(gz / step);
      const x = gx + (hash2(ix, iz) - 0.5) * step * 0.9;
      const z = gz + (hash2(iz + 7, ix - 3) - 0.5) * step * 0.9;
      if (coreKeep(x, z) > 0.02) continue;
      const q = coastQ(x, z);
      if (q > 0.9) continue;
      const b = islandBiome(x, z);
      // Pines in the forests, a scatter up the mountain flanks, none on the dry land or in the canyon.
      let want = b.pine * (0.35 + 0.65 * sstep(0.35, 0.62, vnoise(x * 0.012, z * 0.012)));
      want = Math.max(want, b.mount * 0.28 * sstep(0.5, 0.7, vnoise(x * 0.02 + 4, z * 0.02)));
      want *= 1 - b.dry;
      want *= 1 - b.mesa * 0.85;
      want *= 1 - volcanoW(x, z);
      if (hash2(ix * 3 + 1, iz * 5 - 2) > want) continue;
      const h = ground(x, z);
      if (h < SEA_Y + 2.6 || h > 150) continue;
      const sl = Math.abs(ground(x + 2, z) - ground(x - 2, z)) + Math.abs(ground(x, z + 2) - ground(x, z - 2));
      if (sl > 3.2) continue;
      if (Math.hypot(x - WIND_CLIFF.x, z - WIND_CLIFF.z) < WIND_CLIFF.rOut + 8) continue;
      if (Math.hypot(x - ALDERHAVEN_SITE.x, z - ALDERHAVEN_SITE.z) < ALDERHAVEN_SITE.rOut) continue;
      if (Math.hypot(x - DUSKSPIRE_SITE.x, z - DUSKSPIRE_SITE.z) < DUSKSPIRE_SITE.rOut) continue;
      out.push({ x, z, s: 1.05 + hash2(ix - 9, iz + 4) * 0.75, seed: ix * 131 + iz * 17 });
    }
  }
  return out;
}

/**
 * Ground paint for the island (terrain vertex colours). Returns how much of each look to lay over the grass:
 * sand on the beach, dry earth on the badlands, rock on steep faces and high peaks, snow on the very tops,
 * dark needle-floor under the pines, gold-green in the tall-grass plains.
 */
export function islandPaint(x: number, z: number, y: number, slope: number) {
  const keep = coreKeep(x, z);
  if (keep >= 1) return null;
  const k = 1 - keep;
  const b = islandBiome(x, z);
  const n = vnoise(x * 0.05, z * 0.05);
  const sand = (1 - sstep(SEA_Y + 2.4, SEA_Y + 3.6 + n * 0.8, y)) * sstep(0.8, 0.9, coastQ(x, z));
  const wet = 1 - sstep(SEA_Y - 0.2, SEA_Y + 0.5, y);
  const canyon = canyonCut(x, z, b.canyon);
  // Layered beds only on the steep canyon / mesa faces, never the grassy rim top.
  const wall = b.mesa * (1 - canyon.open) * sstep(0.55, 1.05, slope);
  const rock = Math.max(
    sstep(0.7, 1.3, slope),
    b.mount * sstep(70, 120, y + n * 14),
    b.mesa * sstep(0.45, 0.9, slope),
    wall * 0.9,
  );
  const snow = sstep(160, 180, y + n * 10) * (slope < 1.1 ? 1 : 0.3);
  const floor = b.mesa * canyon.open * (1 - sand);
  const vw = volcanoW(x, z);
  return {
    ash: vw * (1 - sand) * k,
    k,
    sand: sand * k,
    wet: wet * k,
    rock: rock * (1 - vw * 0.7) * k,
    wall: wall * k,
    snow: snow * (1 - vw) * snowAllowed(x, z) * k,
    dry: Math.max(b.dry, floor * 0.7, b.mesa * 0.4) * k,
    pine: b.pine * k,
    tall: b.tall * k,
  };
}

/** Run 330 CLIMATE: where each island place's weather is centred (climate.ts re-exports it). */
export const CLIMATE_SPOTS = {
  snow: { x: 120, z: 1060, rIn: 220, rOut: 470 },
  rain: { x: -860, z: -860, rIn: 230, rOut: 480 },
  desert: { x: 1080, z: -520, rIn: 260, rOut: 520 },
  forest: { x: -1080, z: -80, rIn: 200, rOut: 430 },
  /** Run 336: Frostreach, the snowy north land beyond the spine. */
  snow2: { x: -220, z: 2450, rIn: 1050, rOut: 1560 },
  /** NUM-162 Pass 2: Snowy northeast highlands of Eastreach. */
  snow3: { x: 3320, z: 1220, rIn: 300, rOut: 620 },
};
const climDisc = (x: number, z: number, s: { x: number; z: number; rIn: number; rOut: number }) => 1 - sstep(s.rIn, s.rOut, Math.hypot(x - s.x, z - s.z));

/**
 * NUM-170: snow areas used to be perfect circles. Their edge now wanders in and out with noise (lobes, bays and
 * small ragged bits), scaled to each area, and still fades softly into the grass. Deep inside, the snow is unchanged.
 */
function snowDisc(x: number, z: number, s: { x: number; z: number; rIn: number; rOut: number }, seed: number) {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = Math.hypot(dx, dz);
  const band = s.rOut - s.rIn;
  // Only the rim can change: skip the noise deep inside and far outside.
  if (d < s.rIn - band * 0.75 || d > s.rOut + band * 0.75) return 1 - sstep(s.rIn, s.rOut, d);
  const mid = (s.rIn + s.rOut) * 0.5;
  const lobe = (vnoise(x / (mid * 0.62) + seed, z / (mid * 0.62) - seed * 0.7) - 0.5) * 2;
  const cove = (vnoise(x / (mid * 0.27) - seed * 1.3, z / (mid * 0.27) + seed) - 0.5) * 2;
  const rag = (vnoise(x / (mid * 0.11) + seed * 2.1, z / (mid * 0.11) - seed * 1.9) - 0.5) * 2;
  const shift = (lobe * 0.5 + cove * 0.26 + rag * 0.1) * band;
  return 1 - sstep(s.rIn, s.rOut, d - shift);
}

/**
 * Run 340 NO_SNOW_NEAR_VOLCANO (Payton): 0..1 how much snow is allowed here. Zero within ~1.6 volcano radii (about
 * 540 m of Ember Peak), easing back in by ~2.8 radii (about 950 m), so snow never shows near the lava.
 */
export function snowAllowed(x: number, z: number) {
  return sstep(VOLCANO.r * 1.6, VOLCANO.r * 2.8, Math.hypot(x - VOLCANO.x, z - VOLCANO.z));
}

/** Run 336: snow weight from both snowy places (the north peaks and Frostreach). */
export function snowW(x: number, z: number) {
  const S = CLIMATE_SPOTS;
  return Math.max(snowDisc(x, z, S.snow, 3.1), snowDisc(x, z, S.snow2, 7.7), snowDisc(x, z, S.snow3, 12.3)) * snowAllowed(x, z);
}

/** 0..1: snow, desert and the volcano stay bare of grass, pebbles and dirt scatter. */
export function regionBare(x: number, z: number) {
  const S = CLIMATE_SPOTS;
  return Math.min(1, volcanoW(x, z) + snowW(x, z) + climDisc(x, z, S.desert));
}

/** How much grass grows here, 0..1 (the beach, rock, snow and dry land stay bare). */
export function islandLush(x: number, z: number, y: number) {
  const keep = coreKeep(x, z);
  if (keep >= 1) return 1;
  const b = islandBiome(x, z);
  let m = 1;
  m -= (1 - sstep(SEA_Y + 2.6, SEA_Y + 4, y)) * 0.98;
  // Pass 4: badlands are bare earth with scrubby grass only in soft washes, not an even thin lawn.
  m -= b.dry * (0.9 - 0.55 * sstep(0.55, 0.78, vnoise(x * 0.045 + 13, z * 0.045 - 6)));
  m -= sstep(90, 130, y) * 0.8;
  // Run 287 (flag): steep canyon / mesa faces stay rock, not grass.
  const hx = islandMacro(x + 3, z) - islandMacro(x - 3, z);
  const hz = islandMacro(x, z + 3) - islandMacro(x, z - 3);
  const slope = Math.hypot(hx, hz) / 6;
  m -= sstep(0.65, 1.15, slope) * 0.95;
  // Run 330: the volcano is bare ash and dark rock.
  m -= volcanoW(x, z);
  // Run 330: snow, desert and the volcano have no lawn; pine and marsh only thin theirs.
  const S = CLIMATE_SPOTS;
  m *= 1 - regionBare(x, z);
  m -= climDisc(x, z, S.forest) * 0.35 + climDisc(x, z, S.rain) * 0.15;
  return keep + (1 - keep) * Math.max(0, m);
}

/** Tall grass: 0..1 how thick the knee-high grass stands here (the tall-grass plains, in soft patches). */
export function islandTallU(x: number, z: number, y: number) {
  if (coreKeep(x, z) > 0.05) return 0;
  const b = islandBiome(x, z);
  if (b.tall < 0.05) return 0;
  if (y < SEA_Y + 3.2) return 0;
  const patch = sstep(0.3, 0.55, vnoise(x * 0.03 + 11, z * 0.03 - 4));
  return b.tall * patch * (1 - b.dry);
}

/**
 * Run 278 rocks: where the island's rocks sit, one ROCK_CELL square at a time (cached by the art; pure here).
 * - kind 0 "cliff": layered faceted stones bedded into steep faces (canyon walls, mesa risers, the Wind Cliff, peak
 *   flanks), turned to face downhill, kept under the rim so nothing stands up as a boxy slab in the grass.
 * - kind 1 "boulder": loose rocks on the mountains, the mesa and the dry badlands, and a few on the beaches.
 * Nothing inside the heartland (coreKeep > 0) and nothing in the sea.
 */
/**
 * Run 540 IPAD_PERF: island cliff rocks / boulders that landed inside a waystone's standing-stone circle are nudged
 * straight out from the stone until their edge clears the ring (Wind Cliff had a slab 3.4 m from its stone). Pure data,
 * mirrored from waystoneRules WAYSTONES (islandShape stays import-free); the test checks the two lists match.
 */
export const ROCK_WAYSTONE_SPOTS: readonly (readonly [number, number])[] = [
  [26, -293.5], [500, -60], [470, 520], [-164, 899], [-680, 820], [-1000, -100], [-820, -820], [900, -420], [-40, -1335],
  [-1900, -250], [-2700, -450], [-4000, -300], [2400, -1250], [3400, -1900], [-150, 2450], [-700, 3100], [-295, -220], [978, 477],
  [2680, -512], [1858, -220], [1480, -1560], [1860, 920], [-2150, -2050], [3760, 1680], [2950, 620],
];
/** Clear distance from a waystone centre for a rock of size s: ring outer edge (~3.6 m) + the rock's reach + a gap. */
export const rockWayClear = (s: number) => 4.0 + s * 1.35;
function keepRocksOffWaystones(out: IsleRock[]) {
  for (const r of out) {
    for (const [wx, wz] of ROCK_WAYSTONE_SPOTS) {
      const dx = r.x - wx, dz = r.z - wz;
      const d = Math.hypot(dx, dz);
      const need = rockWayClear(r.s);
      if (d >= need || d > 20) continue;
      const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0;
      const nx = wx + ux * need, nz = wz + uz * need;
      r.y += islandMacro(nx, nz) - islandMacro(r.x, r.z);
      r.x = nx;
      r.z = nz;
    }
  }
}

export const ROCK_CELL = 160;
export type IsleRock = { x: number; y: number; z: number; s: number; sy: number; yaw: number; tilt: number; kind: 0 | 1; tone: number };
export function islandRocksCell(ci: number, cj: number, lite: boolean): IsleRock[] {
  const out: IsleRock[] = [];
  const step = lite ? 10 : 8;
  const x0 = ci * ROCK_CELL;
  const z0 = cj * ROCK_CELL;
  for (let gz = z0; gz < z0 + ROCK_CELL; gz += step) {
    for (let gx = x0; gx < x0 + ROCK_CELL; gx += step) {
      const ix = Math.round(gx / step);
      const iz = Math.round(gz / step);
      const r1 = hash2(ix * 3 + 11, iz * 5 - 7);
      const r2 = hash2(ix * 7 - 3, iz * 3 + 19);
      const x = gx + (r1 - 0.5) * step * 0.9;
      const z = gz + (r2 - 0.5) * step * 0.9;
      if (coreKeep(x, z) > 0) continue;
      // Run 334: no pale stones on Ember Peak (it has its own dark basalt crags).
      if (volcanoW(x, z) > 0.25) continue;
      const q = coastQ(x, z);
      if (q > 0.965) continue;
      const y = islandMacro(x, z);
      if (y < SEA_Y + 0.4) continue;
      const e = 3;
      const hx = islandMacro(x + e, z) - islandMacro(x - e, z);
      const hz = islandMacro(x, z + e) - islandMacro(x, z - e);
      const slope = Math.hypot(hx, hz) / (2 * e);
      const r3 = hash2(ix * 13 + 5, iz * 11 - 2);
      const r4 = hash2(ix * 17 - 9, iz * 19 + 4);
      if (slope > 0.95) {
        // Steep face: layered faceted stones (fewer on lite). Never a proud box at the rim.
        if (r3 > (lite ? 0.4 : 0.52)) continue;
        const dl = Math.hypot(hx, hz) || 1;
        const dx = -hx / dl;
        const dz = -hz / dl;
        const sheer = Math.min(1, Math.max(0, (slope - 1.4) / 1.6));
        const up = islandMacro(x - dx * 8, z - dz * 8);
        const upNear = islandMacro(x - dx * 3, z - dz * 3);
        // A rim lip: uphill ground is already the mesa top (almost flat). Skip standing stones here.
        const rimLip = up - y < 4 && up - upNear < 1.6;
        if (rimLip) continue;
        const s = 2.6 + r4 * 3.5;
        const sy = 1.05 + r1 * 0.55;
        if (sheer > 0.55) {
          // Look pass 7: a slab half-sunk into a sheer wall showed as a dark ghost panel on the face. On sheer walls
          // a few fall to the foot instead: walk downhill to where the ground flattens and bed a fallen block there.
          if (r3 > (lite ? 0.22 : 0.26)) continue;
          let fx = x, fz = z, ok = false;
          for (let k = 0; k < 16; k++) {
            fx += dx * 2.5;
            fz += dz * 2.5;
            const gx = islandMacro(fx + 1.5, fz) - islandMacro(fx - 1.5, fz);
            const gz = islandMacro(fx, fz + 1.5) - islandMacro(fx, fz - 1.5);
            if (Math.hypot(gx, gz) / 3 < 0.35) { ok = true; break; }
          }
          if (!ok) continue;
          const fs = s * 0.55;
          fx += dx * fs * 0.6;
          fz += dz * fs * 0.6;
          if (coreKeep(fx, fz) > 0 || coastQ(fx, fz) > 0.965 || islandMacro(fx, fz) < SEA_Y + 0.4) continue;
          out.push({ x: fx, y: islandMacro(fx, fz) - fs * 0.3, z: fz, s: fs, sy: 0.75 + r1 * 0.3, yaw: r2 * Math.PI * 2, tilt: (r1 - 0.5) * 0.35, kind: 0, tone: r4 });
          continue;
        }
        const inD = s * (0.32 + sheer * 0.4);
        // Seat low enough that the scaled top (about s*sy*1.2) stays under the uphill rim.
        const yy = Math.min(y - s * (0.45 + sheer * 0.3), up - s * sy * 1.4);
        if (yy + s * sy * 1.2 > up + 0.2) continue;
        out.push({ x: x - dx * inD, y: yy, z: z - dz * inD, s, sy, yaw: Math.atan2(dx, dz), tilt: (r2 - 0.5) * 0.22 * (1 - sheer), kind: 0, tone: r4 });
        continue;
      }
      const b = islandBiome(x, z);
      const beach = q > 0.88 ? 0.035 : 0;
      const p = Math.max(b.mount * 0.08, b.mesa * 0.07, b.dry * 0.06, beach, slope > 0.5 ? 0.12 : 0);
      if (r3 > p) continue;
      const s = 0.6 + r4 * r4 * 2.6;
      out.push({ x, y: y - s * 0.15, z, s, sy: 0.7 + r1 * 0.5, yaw: r2 * Math.PI * 2, tilt: (r1 - 0.5) * 0.25, kind: 1, tone: r4 });
    }
  }
  keepRocksOffWaystones(out);
  // Run 541 IPAD_PERF: drop cliff rocks that hang off a near-vertical face. On a steep footprint (4 cardinal samples
  // at 0.7 s differ by more than 0.8 s) whose underside sits more than 1 m above the ground 1.25 s downhill, the rock
  // sticks out of the rendered face and reads as floating (e.g. the low-tier Wind Cliff boulder at 487.4, 695.9).
  // Kept inline so this file stays import-free (some tests copy it alone into /tmp). Same rule as perfCullRules.ts.
  {
    let w = 0;
    for (let i = 0; i < out.length; i++) {
      const r = out[i]!;
      let drop = false;
      if (r.kind === 0) {
        const e = r.s * 0.7;
        const a = islandMacro(r.x + e, r.z), b = islandMacro(r.x - e, r.z), c = islandMacro(r.x, r.z + e), d = islandMacro(r.x, r.z - e);
        if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > r.s * 0.8) {
          const gx = islandMacro(r.x + 3, r.z) - islandMacro(r.x - 3, r.z);
          const gz = islandMacro(r.x, r.z + 3) - islandMacro(r.x, r.z - 3);
          const gl = Math.hypot(gx, gz);
          if (gl > 1e-6) {
            const R = r.s * 1.25;
            const edge = islandMacro(r.x - (gx / gl) * R, r.z - (gz / gl) * R);
            drop = r.y - 0.42 * r.s * r.sy - edge > 1.0;
          }
        }
      }
      if (!drop) out[w++] = r;
    }
    out.length = w;
  }
  return out;
}

/** The canyon river's centre line. Same as the floor run until the shore, then a short join into the sea
 *  so the water visibly meets the beach. (CANYON_RUN keeps going farther out for the height cut.) */
export const CANYON_RIVER: [number, number][] = [
  [380, 840],
  [700, 600],
  [1000, 440],
  [1300, 330],
  [1560, 291],
  [1640, 280],
];

/**
 * Island Plan Phase 2 (Run 279, flag only): open-sky passes cut through the heartland ridge, so you walk straight
 * out of the Field onto the island with no fade. Angles are on the ridge ellipse round (0, -8), clear of every
 * existing hub opening (those still fade into their areas). Half-widths in radians.
 * Run 426 WIDE_PASSES (Payton): widened to roughly 60 m (the Pinewood Cut can only grow a little: a hub opening sits close).
 */
export type IslePass = { id: string; a: number; half: number; name: string };
export const ISLE_PASSES: IslePass[] = [
  { id: "windroad", a: 0.63, half: 0.13, name: "The Wind Road" },
  { id: "shore", a: -1.02, half: 0.13, name: "The Shore Gap" },
  { id: "pinewood", a: Math.PI, half: 0.068, name: "The Pinewood Cut" },
  { id: "highland", a: 1.92, half: 0.14, name: "The Highland Cut" },
];
/** The island pass at ridge angle `a` (flag must be on), or null. `pad` trims the edges (rad). */
export function islePassAt(a: number, pad = 0): IslePass | null {
  return ISLAND_ON ? islePassOf(a, pad) : null;
}
/** 0 inside a pass, easing to 1 over `ramp` rad past its edge (the ridge crest's notch factor). Flag-free. */
export function islePassNotch(a: number, ramp = 0.075): number {
  let n = 1;
  for (const p of ISLE_PASSES) {
    let d = a - p.a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const t = Math.max(0, Math.min(1, (Math.abs(d) - p.half) / ramp));
    n = Math.min(n, t * t * (3 - 2 * t));
  }
  return n;
}
/** Same test without the flag (tests / tools). */
export function islePassOf(a: number, pad = 0): IslePass | null {
  for (const p of ISLE_PASSES) {
    let d = a - p.a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < p.half - pad) return p;
  }
  return null;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Run 330 VOLCANO: the Ember Peak volcano in the island's north-west corner. PURE MATH ONLY (no three.js / React),
 * inlined here so node tests can load it.
 *
 * A tall dark cone (on top of the old NW spine peak) with a crater lava lake, raised glowing lava flows running
 * down its gullies to lava pools round the foot, and hot vents (the pools + the crater) that lift a gliding hero
 * up to a capped height.
 */

export const VOLCANO = { x: -900, z: 870, r: 340, h: 232, crater: 44, craterDepth: 30 };

/**
 * Run 334 VOLCANO_LOOK: a stratovolcano profile (long gentle apron, steep upper cone), not a plain cone. 0..1 of h.
 */
function coneProfile(u: number) {
  const w = 1 - u;
  return 0.62 * Math.pow(w, 2.2) + 0.38 * w;
}
/** The crater rim height above the base (before the jagged rim spikes). */
function rimBase() {
  return VOLCANO.h * coneProfile(VOLCANO.crater / VOLCANO.r);
}
/** 0..1: how strongly the cone is stepped into rock bands at this angle (some sides stay smooth, walkable ramps). */
export function volcanoBandK(ang: number) {
  return sstep(-0.25, 0.35, Math.sin(ang * 2 + 0.4) + 0.35 * Math.sin(ang * 5 - 1.1));
}

/** Cone profile (m above the base) at distance d, crater bowl inside the rim. */
function coneAt(d: number, ang: number) {
  const V = VOLCANO;
  const dd = d * (1 + 0.05 * Math.sin(ang * 5 + 0.7) + 0.03 * Math.sin(ang * 11 + 2.1));
  if (dd >= V.r) return 0;
  const rim = rimBase();
  // Jagged rim: broken crags standing up round the crater lip (only ever adds, so the lake level is unchanged).
  const jag = Math.max(0, Math.sin(ang * 3 + 0.5) * 0.6 + Math.sin(ang * 7 + 2.0) * 0.5 + Math.sin(ang * 17) * 0.2) * 11;
  const lip = (1 - sstep(V.crater + 4, V.crater + 46, dd)) * sstep(V.crater - 6, V.crater + 2, dd);
  if (dd <= V.crater) {
    const u = dd / V.crater;
    return rim - V.craterDepth * (1 - u * u * u) + jag * lip;
  }
  let y = V.h * coneProfile(dd / V.r);
  // Lava-cut gullies: sharp radial ridges with deep troughs between (ridged noise, warped so they wander).
  const zone = sstep(V.crater + 6, V.crater + 60, dd) * (1 - sstep(V.r * 0.62, V.r * 0.98, dd));
  const warp = Math.sin(dd * 0.017 + ang * 2) * 0.9 + Math.sin(dd * 0.041) * 0.3;
  const ridge = 1 - Math.abs(Math.sin(ang * 9 + warp));
  y += (ridge * ridge * 11 - 4) * zone;
  // Rock bands: the slope breaks into ledges with short steep risers, so the cone reads as tall layered rock
  // (the cliff shader paints the risers) instead of a smooth ash pile.
  const band = 15 + 3 * Math.sin(ang * 4 + 1.3);
  const t = y / band;
  const fr = t - Math.floor(t);
  const stepped = (Math.floor(t) + sstep(0.5, 1.0, fr)) * band;
  const bk = volcanoBandK(ang) * sstep(V.crater + 14, V.crater + 40, dd) * (1 - sstep(V.r * 0.55, V.r * 0.8, dd));
  y += (stepped - y) * bk * 0.8;
  return y + jag * lip;
}

/** 0..1 how much of the volcano's look (ash ground, no grass) applies here. */
export function volcanoW(x: number, z: number) {
  return 1 - sstep(VOLCANO.r * 0.92, VOLCANO.r * 1.3, Math.hypot(x - VOLCANO.x, z - VOLCANO.z));
}

/**
 * Lava flow network (Run 340 LAVA_RIVERS). Five main rivers run from the crater lip down their gullies into deep
 * pools. Branches split off a parent river part-way down (`parent`, `d0`) and run on to their own small pool, and
 * two cross-links (`join`) split off one river and flow back into the next one, so the flows are one connected
 * network with no loose ribbon. `a` is the angle (rad, atan2(dz, dx)) out of the crater; `end` is the distance
 * where the flow reaches its pool (or, for a join, the parent river); `r` is the pool radius.
 */
export type LavaFlow = { a: number; end: number; r: number; parent?: number; d0?: number; join?: boolean };
export const LAVA_FLOWS: LavaFlow[] = [
  // main rivers (0-4)
  { a: -0.55, end: 270, r: 11 },
  { a: -1.35, end: 300, r: 11 },
  { a: -2.25, end: 250, r: 11 },
  { a: 0.35, end: 230, r: 11 },
  { a: 2.75, end: 165, r: 11 },
  // branches that run to their own small pool (5-9)
  { a: -0.95, end: 205, r: 6, parent: 0, d0: 110 },
  { a: -1.8, end: 235, r: 7, parent: 1, d0: 140 },
  { a: -2.7, end: 190, r: 5.5, parent: 2, d0: 115 },
  { a: 0.9, end: 200, r: 6, parent: 3, d0: 100 },
  { a: -0.1, end: 160, r: 5, parent: 3, d0: 75 },
  // cross-links: a river that splits off and flows into the next one (10-11)
  { a: 0, end: 245, r: 0, parent: 1, d0: 170, join: true },
  { a: 0, end: 262, r: 0, parent: 2, d0: 175, join: true },
];
// Cross-link index -> the river it flows into (link 10 leaves river 1 and joins river 0; link 11 leaves 2, joins 1).
const LINK_TARGET: Record<number, number> = { 10: 0, 11: 1 };

/** Where along its length a flow starts: the crater lip for a main river, the split point for a branch. */
export function lavaFlowStart(f: LavaFlow) {
  return f.d0 ?? VOLCANO.crater - 4;
}
const flowWiggle = (f: { a: number }, d: number) => Math.sin(d * 0.021 + f.a * 3) * 0.05;
function mainAngle(f: LavaFlow, d: number) {
  // The wander dies away near the pool so the river lands exactly on it.
  return f.a + flowWiggle(f, d) * (1 - sstep(f.end - 70, f.end - 10, d));
}
/** A flow's centre-line angle at distance d (it wanders a little down the slope; branches blend off their parent). */
export function lavaFlowAngle(f: LavaFlow, d: number): number {
  if (f.parent === undefined) return mainAngle(f, d);
  const par = LAVA_FLOWS[f.parent]!;
  const d0 = f.d0!;
  const dd = Math.max(d, d0);
  const a0 = lavaFlowAngle(par, d0);
  const aT = f.join ? lavaFlowAngle(LAVA_FLOWS[LINK_TARGET[LAVA_FLOWS.indexOf(f)]!]!, f.end) : f.a;
  const span = (f.end - d0) * (f.join ? 1 : 0.7);
  const u = Math.min(1, (dd - d0) / span);
  const e = u * u * (3 - 2 * u);
  return a0 + (aT - a0) * e + 0.03 * Math.sin(dd * 0.05 + f.a * 5) * Math.sin(Math.PI * e);
}
/**
 * A flow's half width at distance d. Run 341 WIDE_LAVA (Payton): the Run 340 rivers (half width 1.2 -> 3.8 m) read as
 * thin glowing threads from high up, so they are about 2.5x wider now: a main river runs 2.6 -> ~9.8 m either side
 * (a ~20 m tongue where it reaches its pool), a branch (3.4 m) widens toward its own pool, a cross-link runs 5.0 -> 8.2 m. The
 * mouth never grows wider than the pool it feeds, so every flow still ends inside lava.
 */
export function lavaFlowHalf(d: number, f: LavaFlow) {
  const s = lavaFlowStart(f);
  const t = Math.max(0, Math.min(1, (d - s) / Math.max(1, f.end - s)));
  const wob = Math.sin(d * 0.07);
  // Run 341b: branches and cross-links were still thin threads from high up; widened again (mouth still fits the pool).
  // Run 342: cross-links were still slim from high up; 5.0 -> 8.2 m half-width, still joining the parent river.
  if (f.join) return 5.0 + t * 3.2 + wob * 0.4;
  if (f.parent !== undefined) return 3.4 + t * Math.max(1.2, f.r * 0.95 - 3.4) + wob * 0.4;
  return 2.6 + t * Math.max(1, f.r * 0.9 - 2.6) + wob * 0.6;
}
/** Where a flow reaches its pool, or null for a cross-link (it ends in another river). */
export function lavaFlowPoolAt(f: LavaFlow): { x: number; z: number } | null {
  if (f.join) return null;
  return { x: VOLCANO.x + Math.cos(f.a) * f.end, z: VOLCANO.z + Math.sin(f.a) * f.end };
}

/** Lava pools: one at the foot of every river and branch (the main ones are deep). */
export type LavaPool = { x: number; z: number; r: number };
export const LAVA_POOLS: LavaPool[] = (() => {
  const out: LavaPool[] = [];
  for (const f of LAVA_FLOWS) {
    const c = lavaFlowPoolAt(f);
    if (c) out.push({ x: c.x, z: c.z, r: f.r });
  }
  return out;
})();

/**
 * Volcano ground on top of the island ground `y`. Pools are shallow bowls (the lava surface sits 0.6 m under the
 * rim) so you can see them and walk round them.
 */
let poolLv: number[] | null = null;
let poolBusy = false;
/** Each pool's terrace level (the ground before the pool bowl is cut), solved once. */
function poolLevels() {
  if (!poolLv) {
    poolBusy = true;
    poolLv = LAVA_POOLS.map((p) => islandMacroRaw(p.x, p.z));
    poolBusy = false;
  }
  return poolLv;
}
/** The lava surface of pool `p` (0.6 m under its terrace). */
export function poolSurfY(p: LavaPool) {
  const i = LAVA_POOLS.indexOf(p);
  return i < 0 ? 0 : poolLevels()[i]! - 0.6;
}

export function volcanoLift(x: number, z: number, y: number) {
  const dx = x - VOLCANO.x;
  const dz = z - VOLCANO.z;
  const d = Math.hypot(dx, dz);
  if (d > VOLCANO.r * 1.12) return y;
  const cone = 9 + coneAt(d, Math.atan2(dz, dx));
  // Out on the flanks the old spine can stand higher (max); the upper cone and crater are the volcano's own shape.
  const core = 1 - sstep(VOLCANO.r * 0.35, VOLCANO.r * 0.7, d);
  let out = Math.max(y, cone) + (cone - Math.max(y, cone)) * core;
  if (!poolBusy) {
    const L = poolLevels();
    for (let i = 0; i < LAVA_POOLS.length; i++) {
      const p = LAVA_POOLS[i]!;
      const pd = Math.hypot(x - p.x, z - p.z);
      if (pd > p.r * 1.8) continue;
      // A level terrace with a shallow bowl in it, so the lava sits flat even on the slope.
      out += (L[i]! - out) * (1 - sstep(p.r, p.r * 1.8, pd));
      out -= 1.6 * (1 - sstep(p.r * 0.5, p.r * 0.95, pd));
    }
  }
  return out;
}

/** The crater lava lake's surface height. */
export function craterLakeY() {
  return 9 + rimBase() - VOLCANO.craterDepth + 5;
}

/** Run 334: 0..1 how close (x, z) is to a lava flow or pool (for the scorched rock beside it). Cheap. */
export function lavaHeat(x: number, z: number) {
  const dx = x - VOLCANO.x;
  const dz = z - VOLCANO.z;
  const d = Math.hypot(dx, dz);
  if (d > VOLCANO.r) return 0;
  let best = 0;
  for (const p of LAVA_POOLS) {
    const pd = Math.hypot(x - p.x, z - p.z);
    if (pd < p.r * 2.4) best = Math.max(best, 1 - sstep(p.r * 0.8, p.r * 2.4, pd));
  }
  const a = Math.atan2(dz, dx);
  for (const f of LAVA_FLOWS) {
    if (d < lavaFlowStart(f) - 2 || d > f.end) continue;
    let da = a - lavaFlowAngle(f, d);
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const off = Math.abs(da) * d;
    const w = lavaFlowHalf(d, f);
    if (off < w * 3.2) best = Math.max(best, 1 - sstep(w * 0.9, w * 3.2, off));
  }
  return best;
}
/**
 * Run 334 VOLCANO_LOOK: tall basalt-column crags round the crater lip and on the upper flanks (never on a lava
 * flow or pool). s = scale (m), r = blocking radius. Pure + deterministic so tests and collision can use it.
 */
export type VolcanoCrag = { x: number; z: number; y: number; s: number; yaw: number; v: number; r: number };
let crags: VolcanoCrag[] | null = null;
export function volcanoCrags(): VolcanoCrag[] {
  if (crags) return crags;
  const out: VolcanoCrag[] = [];
  const V = VOLCANO;
  const clearOfLava = (a: number, d: number, pad: number) => {
    for (const f of LAVA_FLOWS) {
      let da = a - lavaFlowAngle(f, d);
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) * d < lavaFlowHalf(d, f) * 3 + pad) return false;
    }
    const x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
    for (const p of LAVA_POOLS) if (Math.hypot(x - p.x, z - p.z) < p.r * 2 + pad) return false;
    return true;
  };
  const add = (a: number, d: number, s: number, k: number) => {
    if (!clearOfLava(a, d, s * 1.6)) return;
    const x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
    let lo = Infinity;
    for (let i = 0; i < 6; i++) lo = Math.min(lo, islandMacroRaw(x + Math.cos(i) * s * 1.3, z + Math.sin(i) * s * 1.3));
    out.push({ x, z, y: lo - s * 0.45, s, yaw: hash2(k, 3) * Math.PI * 2, v: k % 2, r: s * 1.1 });
  };
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (hash2(i, 41) - 0.5) * 0.3;
    add(a, V.crater + 10 + hash2(i, 42) * 16, 2.0 + hash2(i, 43) * 1.2, i);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (hash2(i, 51) - 0.5) * 0.4;
    add(a, 80 + hash2(i, 52) * 110, 1.8 + hash2(i, 53) * 1.4, i + 20);
  }
  crags = out;
  return out;
}
/** Run 334: push the hero out of a basalt crag. */
export function collideVolcanoCrags(nx: number, nz: number): { x: number; z: number } | null {
  if (Math.hypot(nx - VOLCANO.x, nz - VOLCANO.z) > VOLCANO.r) return null;
  for (const c of volcanoCrags()) {
    const d = Math.hypot(nx - c.x, nz - c.z);
    if (d < c.r) {
      const k = c.r / (d || 1);
      return { x: c.x + (nx - c.x) * k, z: c.z + (nz - c.z) * k };
    }
  }
  return null;
}

/** Run 337 VOLCANO_DRIP: a lava-flow lip where a banded rock ledge drops away, so lava can pour and drip off. */
export type LavaDripLip = { x: number; y: number; z: number; h: number; yaw: number; w: number };
export function lavaDripLips(): LavaDripLip[] {
  const out: LavaDripLip[] = [];
  const push = (x: number, y: number, z: number, h: number, yaw: number, w: number) => {
    out.push({ x, y, z, h: Math.min(3.8, Math.max(1.7, h)), yaw, w });
  };
  // Crater lip: lava spilling out over the rim at the head of every flow.
  for (const f of LAVA_FLOWS) {
    if (f.parent !== undefined) continue;
    const d = VOLCANO.crater + 2;
    const a = lavaFlowAngle(f, d);
    const x = VOLCANO.x + Math.cos(a) * d;
    const z = VOLCANO.z + Math.sin(a) * d;
    const y = islandMacro(x, z);
    push(x, y + 0.2, z, 2.4 + 0.4 * hash2(Math.round(a * 20), 9), a, lavaFlowHalf(d, f) * 0.85);
  }
  for (const f of LAVA_FLOWS) {
    const dStart = (f.d0 ?? VOLCANO.crater) + 16;
    const dEnd = f.end - Math.max(18, f.r * 1.6);
    const step = 2;
    const samp: { d: number; y: number; a: number; x: number; z: number; drop: number }[] = [];
    let prevY = NaN;
    for (let d = dStart; d <= dEnd; d += step) {
      const a = lavaFlowAngle(f, d);
      const x = VOLCANO.x + Math.cos(a) * d;
      const z = VOLCANO.z + Math.sin(a) * d;
      const y = islandMacro(x, z);
      samp.push({ d, y, a, x, z, drop: Number.isFinite(prevY) ? prevY - y : 0 });
      prevY = y;
    }
    for (let i = 1; i < samp.length; i++) {
      const slope = samp[i]!.drop / step;
      const prevSlope = samp[i - 1]!.drop / step;
      // A real ledge: the slope steepens after a flatter tread (not just the cone's steady grade).
      if (slope < 1.08 || prevSlope >= 0.88) continue;
      let j = i;
      let total = 0;
      while (j < samp.length && samp[j]!.drop / step > 1.0) {
        total += samp[j]!.drop;
        j++;
      }
      if (total < 2.0) continue;
      const lip = samp[i - 1]!;
      push(lip.x, lip.y + 0.28, lip.z, 1.3 + total * 0.32, lip.a, lavaFlowHalf(lip.d, f));
      i = j;
    }
  }
  return out;
}

/** What lava is under (x, z) (null = none). Deep = the crater lake core and the big pools' cores (the hero sinks). */
export type LavaHit = { x: number; z: number; r: number; lake: boolean; deep: boolean; flow: boolean };
/** Is (x,z) on lava? Returns the pool / lake / flow it's in, or null. */
export function lavaAt(x: number, z: number): LavaHit | null {
  const dx = x - VOLCANO.x;
  const dz = z - VOLCANO.z;
  const dV = Math.hypot(dx, dz);
  if (dV < VOLCANO.crater * 0.62) return { x: VOLCANO.x, z: VOLCANO.z, r: VOLCANO.crater * 0.62, lake: true, deep: dV < VOLCANO.crater * 0.5, flow: false };
  if (dV > VOLCANO.r * 1.1) return null;
  for (const p of LAVA_POOLS) {
    const pd = Math.hypot(x - p.x, z - p.z);
    if (pd < p.r * 0.72) return { ...p, lake: false, deep: p.r >= 10 && pd < p.r * 0.42, flow: false };
  }
  // The rivers themselves: shallow lava, a burn but never a sink.
  const a = Math.atan2(dz, dx);
  for (const f of LAVA_FLOWS) {
    if (dV < lavaFlowStart(f) || dV > f.end) continue;
    let da = a - lavaFlowAngle(f, dV);
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const w = lavaFlowHalf(dV, f);
    if (Math.abs(da) * dV < w * 0.85) return { x, z, r: w, lake: false, deep: false, flow: true };
  }
  return null;
}

/** Hot vents: the crater and every pool. Lift reaches `cap` metres above the vent surface, then fades out. */
/** Run 340 HOT_UPDRAFT (Payton): much higher columns (was 34 / 46 m): a fast climb, then a hover at the top. */
export const VENT_CAP_POOL = 95;
export const VENT_CAP_CRATER = 130;
/**
 * Upward push (m/s^2) on a gliding hero at (x, y, z), 0 if no vent is under him. `surfY(p)` gives a vent's surface.
 * Strong low down, easing to 0 at the cap, so he settles and hovers at about the cap height.
 */
export function ventLift(x: number, y: number, z: number, surf: (x: number, z: number) => number) {
  let best = 0;
  const dV = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (dV > VOLCANO.r * 1.15) return 0;
  const test = (cx: number, cz: number, r: number, cap: number, sy: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d > r) return;
    const h = y - sy;
    if (h > cap || h < -2) return;
    const k = (1 - sstep(r * 0.55, r, d)) * (1 - sstep(cap * 0.6, cap, h));
    best = Math.max(best, 46 * k);
  };
  test(VOLCANO.x, VOLCANO.z, VOLCANO.crater * 0.9, VENT_CAP_CRATER, craterLakeY());
  for (const p of LAVA_POOLS) test(p.x, p.z, p.r * 1.5, VENT_CAP_POOL, surf(p.x, p.z));
  return best;
}

/** Run 338: 0..1 still-water weight in the rainy marsh (same noise the mud tint uses). */
export function marshPuddleW(x: number, z: number) {
  return Math.min(1, Math.max(0, (vnoise(x * 0.05 + 21, z * 0.05 - 13) - 0.66) * 7));
}

export type MarshPuddle = { x: number; z: number; y: number; rx: number; rz: number; yaw: number };

let _marshPuds: MarshPuddle[] | null = null;

/**
 * Run 338: still-water puddles in the rainy marsh's flat low spots. Cached; a couple dozen at most, iPad-safe.
 * The water itself is drawn in islandArt; this is just where the puddles sit.
 */
export function marshPuddles(): MarshPuddle[] {
  if (_marshPuds) return _marshPuds;
  const S = CLIMATE_SPOTS.rain;
  const out: MarshPuddle[] = [];
  const step = 22;
  const slopeAt = (x: number, z: number) => {
    const hx = islandMacro(x + 2, z) - islandMacro(x - 2, z);
    const hz = islandMacro(x, z + 2) - islandMacro(x, z - 2);
    return Math.hypot(hx, hz) / 4;
  };
  for (let x = S.x - S.rOut; x <= S.x + S.rOut; x += step) {
    for (let z = S.z - S.rOut; z <= S.z + S.rOut; z += step) {
      const rain = climDisc(x, z, S);
      if (rain < 0.55) continue;
      if (coastQ(x, z) > 0.82) continue;
      const y = islandMacro(x, z);
      if (y < SEA_Y + 1.5) continue;
      if (slopeAt(x, z) > 0.18) continue;
      // Prefer slight hollows (the marsh floor only dips a few centimetres).
      const neigh = (islandMacro(x + 8, z) + islandMacro(x - 8, z) + islandMacro(x, z + 8) + islandMacro(x, z - 8)) / 4;
      if (y > neigh - 0.008) continue;
      const w = marshPuddleW(x, z);
      if (w < 0.8) continue;
      let peak = true;
      for (const [dx, dz] of [[-step, 0], [step, 0], [0, -step], [0, step]] as const) {
        if (marshPuddleW(x + dx, z + dz) > w + 0.02) { peak = false; break; }
      }
      if (!peak) continue;
      const reach = (ang: number) => {
        let r = 1.6;
        for (; r < 8; r += 0.8) {
          const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
          if (marshPuddleW(px, pz) < 0.42 || slopeAt(px, pz) > 0.24 || climDisc(px, pz, S) < 0.4) break;
        }
        return r;
      };
      const e = reach(0), we = reach(Math.PI), n = reach(Math.PI / 2), so = reach(-Math.PI / 2);
      const rx = Math.max(2.0, Math.min(6.4, (e + we) * 0.4));
      const rz = Math.max(1.8, Math.min(5.8, (n + so) * 0.4));
      if (rx + rz < 4.6) continue;
      let ok = true;
      for (const p of out) {
        if (Math.hypot(x - p.x, z - p.z) < Math.max(p.rx, p.rz) + Math.max(rx, rz) + 8) { ok = false; break; }
      }
      if (!ok) continue;
      const yaw = (vnoise(x * 0.02, z * 0.02) - 0.5) * 1.6;
      const yW = Math.min(y, islandMacro(x + 1, z), islandMacro(x - 1, z), islandMacro(x, z + 1), islandMacro(x, z - 1)) + 0.05;
      out.push({ x, z, y: yW, rx, rz, yaw });
    }
  }
  // A couple dozen puddles is enough to read as real water without flooding the marsh.
  if (out.length > 22) out.length = 22;
  _marshPuds = out;
  return out;
}
