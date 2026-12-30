import { oakArchBlock } from "../oakHill";
import { oakScatterBare } from "../oakScatterPaths";
import { JAIL_Z, KEEP_Z, TERRAIN_REV, VX, VZ, VR, fieldHeight, housePads, onStreamBridge, pathU, pondU, ROCKS, rockRadius, rockGone, treeSolids } from "../field";
import { ISLAND_ON, coreKeep, duneSand, islandLush } from "../island/islandShape";
import { isleSledCover } from "../sledShape";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, ellipseR } from "../ridgeData";
import { LANDS, landW, riverU } from "../lands";
import { cityGroundCut } from "../cityShape";
import { waterU, creekU, waterSurfaceAt } from "./waterRuns";
import { groundPatch, type Patch } from "../groundPatch";
import { bank105, grassFill105, keepBare105 } from "../grassFill105";
import { keepBrookU } from "../keepBrook";
import { bigLakeBank } from "../bigLakeData";
import { hideoutFootprint } from "../pipHideout";
import { inDashPit } from "../dashRules";
import { bushMazeMown } from "../bushMazeFloor";

/** World metres per height-grid cell. Terrain, grass and flowers all sample this one grid so they agree. */
export const CELL = 1.5;

const OFF = 32768;
const hCache = new Map<number, number>();
const gCache = new Map<number, number>();
let cacheRev = -1;

function flushIfStale() {
  if (cacheRev === TERRAIN_REV) return;
  hCache.clear();
  gCache.clear();
  cacheRev = TERRAIN_REV;
}

function key(ix: number, iz: number) {
  return (ix + OFF) * 65536 + (iz + OFF);
}

export function gridH(ix: number, iz: number) {
  flushIfStale();
  const k = key(ix, iz);
  let v = hCache.get(k);
  if (v === undefined) {
    v = fieldHeight(ix * CELL, iz * CELL);
    if (hCache.size > 900000) hCache.clear();
    hCache.set(k, v);
  }
  return v;
}

/** Ground height off the shared grid — matches the rendered terrain triangles exactly. */
export function sampleH(x: number, z: number) {
  const fx = x / CELL;
  const fz = z / CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const a = gridH(ix, iz);
  const b = gridH(ix + 1, iz);
  const c = gridH(ix, iz + 1);
  const d = gridH(ix + 1, iz + 1);
  if (ux + uz <= 1) return a + (b - a) * ux + (c - a) * uz;
  return d + (c - d) * (1 - ux) + (b - d) * (1 - uz);
}

function smooth(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** Packed-earth amount for the keep road, which is not part of PATH_RUNS. */
export function keepRoadU(x: number, z: number) {
  if (z < VZ + 10 || z > KEEP_Z - 8) return 0;
  const d = Math.abs(x + Math.sin(z * 0.045) * 1.6);
  return d < 3.2 ? 1 - d / 3.2 : 0;
}

/** How green a land is: scales blade density so desert and snow stay bare. */
export function lushness(x: number, z: number) {
  let m = 1;
  m -= landW(x, z, "desert") * 0.94;
  m -= landW(x, z, "snow") * 0.9;
  m -= landW(x, z, "mount") * 0.55;
  m -= landW(x, z, "ruins") * 0.35;
  m -= landW(x, z, "swamp") * 0.25;
  return Math.max(0, m);
}

const VALE = LANDS.vale.grass;

/** RGB multiplier that carries each land's grass tint onto the key-art palette. */
export function landMul(x: number, z: number, out: [number, number, number]) {
  let r = VALE[0];
  let g = VALE[1];
  let b = VALE[2];
  let w = 1;
  for (const id of ["forest", "river", "mount", "desert", "swamp", "snow", "ruins"] as const) {
    const k = landW(x, z, id);
    if (k <= 0.01) continue;
    const c = LANDS[id].grass;
    r += c[0] * k * 3;
    g += c[1] * k * 3;
    b += c[2] * k * 3;
    w += k * 3;
  }
  out[0] = Math.min(2.2, r / w / VALE[0]);
  out[1] = Math.min(2.0, g / w / VALE[1]);
  out[2] = Math.min(3.4, b / w / VALE[2]);
  return out;
}

let bare: { x: number; z: number; hx: number; hz: number }[] | null = null;
/** Footprints registered by the scene (houses etc.) where nothing grows. */
/**
 * Look pass 3g: 1 m cells where a cliff / boulder surface runs within a few cm..0.8 m of the ground (filled by the
 * grass field from the rock meshes in the scene). Blades there poked out through the rock as a pale green fringe.
 */
export const rockOcc = new Set<string>();
const BANK: [number, number][] = [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]];
/** Look pass 3f: small round no-grass spots (little ponds drawn by their own scene files). */
const bareDiscs: { x: number; z: number; r: number }[] = [];
export function addBareDisc(x: number, z: number, r: number) {
  bareDiscs.push({ x, z, r });
}
export function setBareBoxes(list: { x: number; z: number; hx: number; hz: number }[]) {
  bare = list;
  gCache.clear();
}

const _gp: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };

/** 0 … 1 — how much grass may grow at a point. */
export function grassAt(x: number, z: number) {
  if (bushMazeMown(x, z) > 0.35) return 0;
  let m = lushness(x, z);
  // Island Plan Phase 1 (flag): bare beach, dry badlands and high rock.
  if (ISLAND_ON && coreKeep(x, z) < 1) m *= islandLush(x, z, fieldHeight(x, z));
  // Run 282 (flag): Buried Dunes sand through the cut — the pocket is inside the kept core, so islandLush misses it.
  if (ISLAND_ON) m *= 1 - duneSand(x, z);
  // Run 284 (flag): no blades or flowers through the Sled Hill snow.
  if (ISLAND_ON) m *= 1 - isleSledCover(x, z);
  // Run 329 ROUND_CITY: Ringhold is paved wall to wall: no blades or flowers inside.
  if (cityGroundCut(x, z)) return 0;
  // Run 391c: no grass in the Dash ravine.
  if (inDashPit(x, z)) return 0;
  if (m <= 0.02) return 0;
  // Run 331 GROUND_VARIETY: bare earth, stony ground and the forest floor keep their blades thin or off entirely.
  {
    // NUM-105 follow-up (Kal t1784u): dirt patches on non-rocky ground grow grass again.
    const gp = groundPatch(x, z, 0, _gp);
    // Gentle slopes (slope < 0.8) tagged "rock" by the old noise layer grow lush grass again, except snow, desert,
    // mountains, high rock, beaches and water banks; steep slopes / cliffs stay bare.
    const slope = Math.hypot(fieldHeight(x + 1.5, z) - fieldHeight(x - 1.5, z), fieldHeight(x, z + 1.5) - fieldHeight(x, z - 1.5)) / 3;
    const bank = bank105(keepBrookU(x, z), bigLakeBank(x, z).u, pondU(x, z), riverU(x, z), waterU(x, z, 1.2), creekU(x, z));
    m *= grassFill105(gp.grass, gp.rock, bank, slope, keepBare105(x, z, fieldHeight(x, z)));
  }
  if (m <= 0.02) return 0;
  const p = pathU(x, z);
  if (p > 0) m *= 1 - smooth(0.02, 0.4, p);
  const kr = keepRoadU(x, z);
  if (kr > 0) m *= 1 - smooth(0.05, 0.5, kr);
  if (m <= 0) return 0;
  const pu = pondU(x, z);
  if (pu > 0.12) return 0;
  const ru = riverU(x, z);
  if (ru > 0.28) return 0;
  const wu = waterU(x, z, 1.2);
  if (wu > 0.28) return 0;
  const cu = creekU(x, z);
  if (cu > 0.16) return 0;
  if (m <= 0) return 0;
  if (Math.hypot(x, z - KEEP_Z) < 17) return 0;
  if (Math.hypot(x, z - JAIL_Z) < 12.5) return 0;
  if (bare) {
    for (const b of bare) {
      if (Math.abs(x - b.x) < b.hx && Math.abs(z - b.z) < b.hz) return 0;
    }
  }
  return m;
}

void housePads;

// Rocks in 8 m buckets for the per-blade test below.
let rockBuckets: Map<string, { x: number; z: number; r: number }[]> | null = null;
function rocksNear(x: number, z: number) {
  if (!rockBuckets) {
    rockBuckets = new Map();
    for (const r of ROCKS) {
      const k = `${Math.floor(r.x / 8)},${Math.floor(r.z / 8)}`;
      let b = rockBuckets.get(k);
      if (!b) rockBuckets.set(k, (b = []));
      b.push({ x: r.x, z: r.z, r: rockRadius(r.s) * 0.85 });
    }
  }
  return rockBuckets;
}


/**
 * Run 177 GRASS_BASE (Payton): 3D blades only hug bases — houses, trees, rocks, ridge/cliff feet, village tree-belt.
 * Open meadow stays the green ground texture alone (cheaper on iPad).
 */
export function grassHug(x: number, z: number) {
  if (hideoutFootprint(x, z)) return 0;
  for (const p of housePads()) {
    const d = Math.hypot(x - p.x, z - p.z) - Math.max(p.hx, p.hz);
    if (d < 2.4) return 1;
  }
  const vd = Math.hypot(x - VX, z - VZ);
  if (vd > VR - 5 && vd < VR + 12) return 1; // Oakstead tree belt
  const a = Math.atan2(z - RIDGE_C.z, x - RIDGE_C.x);
  const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
  const dR = Math.hypot(x - RIDGE_C.x, z - RIDGE_C.z);
  if (dR > rad - 9 && dR < rad - 0.8) return 1; // cliff/ridge base inside the ring
  // Tree trunks from registered solids
  for (const list of treeSolids.values()) {
    for (const tr of list) {
      if (Math.hypot(x - tr.x, z - tr.z) < tr.r + 1.8) return 1;
    }
  }
  // Rock bases (tops get moss separately; blades hug the foot)
  const B = rocksNear(x, z);
  const ix = Math.floor(x / 8);
  const iz = Math.floor(z / 8);
  for (let i = ix - 1; i <= ix + 1; i++)
    for (let j = iz - 1; j <= iz + 1; j++) {
      const list = B.get(`${i},${j}`);
      if (!list) continue;
      for (const r of list) {
        if (rockGone(r.x, r.z)) continue;
        const d = Math.hypot(x - r.x, z - r.z);
        if (d > r.r * 0.85 && d < r.r + 1.6) return 1;
      }
    }
  // Wet pond/creek banks
  if (pondU(x, z) > 0.02 && pondU(x, z) < 0.55) return 1;
  return 0;
}

/**
 * Exact-point veto for one blade. sampleGrass is bilinear over a 1.5 m grid, so a 2-3 m road, a rock or a house
 * edge between grid points still got grass (probe: 593 road, 250 rock, 6168 house-floor leaks). 0 = no blade.
 */
export function grassBlock(x: number, z: number) {
  if (bushMazeMown(x, z) > 0.35) return 0;
  if (ISLAND_ON && isleSledCover(x, z) > 0.05) return 0;
  if (pathU(x, z) > 0.4) return 0;
  if (keepRoadU(x, z) > 0.5) return 0;
  // Run 91: 21 blades stood under the east stream bridge and poked up through its low ends.
  if (onStreamBridge(x, z)) return 0;
  // Run 93: no blade standing in a drawn river (its root would be under the surface).
  const ws = waterSurfaceAt(x, z);
  if (ws != null && ws > sampleH(x, z) - 0.02) return 0;
  // Look pass 3g: and none on the bank lip either (blades rooted just above the surface leaned out over the water).
  {
    const gh = sampleH(x, z) - 0.45;
    for (const [dx, dz] of BANK) {
      const w = waterSurfaceAt(x + dx, z + dz);
      if (w != null && w > gh) return 0;
    }
  }
  if (bare) for (const b of bare) if (Math.abs(x - b.x) < b.hx && Math.abs(z - b.z) < b.hz) return 0;
  for (const d of bareDiscs) if ((x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) return 0;
  if (rockOcc.size && rockOcc.has(`${Math.floor(x)},${Math.floor(z)}`)) return 0;
  // Run 551 GRASS_VETO: no blade through Oakstead's stairs, porches, doorways, house floors or its dirt path.
  if (oakArchBlock(x, z)) return 0;
  if (oakScatterBare(x, z)) return 0;
  // Run 222: fully exclude grass/flowers from Pip's hideout footprint.
  if (hideoutFootprint(x, z)) return 0;
  if (inDashPit(x, z)) return 0;
  const B = rocksNear(x, z);
  const ix = Math.floor(x / 8);
  const iz = Math.floor(z / 8);
  for (let i = ix - 1; i <= ix + 1; i++)
    for (let j = iz - 1; j <= iz + 1; j++) {
      const list = B.get(`${i},${j}`);
      if (!list) continue;
      for (const r of list) if (Math.hypot(x - r.x, z - r.z) < r.r && !rockGone(r.x, r.z)) return 0;
    }
  return 1;
}

export function gridGrass(ix: number, iz: number) {
  flushIfStale();
  const k = key(ix, iz);
  let v = gCache.get(k);
  if (v === undefined) {
    const x = ix * CELL;
    const z = iz * CELL;
    v = grassAt(x, z);
    if (v > 0) {
      const sx = gridH(ix + 1, iz) - gridH(ix - 1, iz);
      const sz = gridH(ix, iz + 1) - gridH(ix, iz - 1);
      const slope = Math.hypot(sx, sz) / (2 * CELL);
      v *= 1 - smooth(0.85, 1.35, slope);
    }
    if (gCache.size > 900000) gCache.clear();
    gCache.set(k, v);
  }
  return v;
}

export function sampleGrass(x: number, z: number) {
  const fx = x / CELL;
  const fz = z / CELL;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const ux = fx - ix;
  const uz = fz - iz;
  const a = gridGrass(ix, iz);
  const b = gridGrass(ix + 1, iz);
  const c = gridGrass(ix, iz + 1);
  const d = gridGrass(ix + 1, iz + 1);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}

function hash2(ix: number, iz: number) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Cheap smooth value noise, 0 … 1. */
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
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}

export function seeded(n: number) {
  let x = (Math.abs(Math.floor(n)) % 2147483646) + 1;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

// QA probes (screenshots/_grassleak.mjs) read the app's own instance: the bare boxes are set at meadowArt import.
if (typeof window !== "undefined") (window as unknown as { __grass?: object }).__grass ??= { sampleGrass, grassBlock, grassHug };
