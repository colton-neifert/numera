/**
 * NUM-207 BUSH_MAZE: Farmer Barnaby's maze is ONE giant squared leafy bush with the paths cut through it.
 * The solid mass is generated from the maze grid: straight clipped sides exactly on the collision cell edges,
 * a flat top with slightly rounded edges and gentle unevenness, and no internal faces between touching wall cells,
 * so there are no seams or repeated blocks. Leaf clusters (the same small-leaf atlas region and LEAF colours as the
 * game's bushes, see lush/treeKit.ts shrubGeo) cover the top and the sides over the solid dark inside.
 * Height and cut amount are simple parameters for the later farmer planting / growing / cutting days.
 */
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import { LEAF, leafAtlas } from "./lush/treeKit";
import {
  BUSH_MAZE_CUT, BUSH_MAZE_HEIGHT,
  CORN_MAZE_CELL, CORN_MAZE_CENTER, CORN_MAZE_COLS, CORN_MAZE_HALF_D, CORN_MAZE_HALF_W,
  CORN_MAZE_ROW_COUNT, isWallCell, mazeLocalToWorld,
} from "./cornMazeRules";

type P = [number, number, number];

/** Radius of the rounded top edge (m). */
export const BUSH_EDGE_ROUND = 0.26;
/** How far the solid mass sinks into the ground, so slopes never open a gap under it. */
const SINK = 1.0;
const X0 = CORN_MAZE_CENTER.x - CORN_MAZE_HALF_W;
const Z0 = CORN_MAZE_CENTER.z - CORN_MAZE_HALF_D;
const CELL = CORN_MAZE_CELL;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class Builder {
  trimmed: THREE.BufferGeometry | null = null;
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  tris = 0;

  vert(p: P, n: P, c: THREE.Color, uv: [number, number] = [0, 0]) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(uv[0], uv[1]);
  }

  /** Triangle with explicit normals; flipped so its face points along hint. */
  tri(a: P, b: P, c: P, na: P, nb: P, nc: P, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, hint: P,
    ua: [number, number] = [0, 0], ub: [number, number] = ua, uc: [number, number] = ua) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb]; [cb, cc] = [cc, cb]; [ub, uc] = [uc, ub];
    }
    this.vert(a, na, ca, ua); this.vert(b, nb, cb, ub); this.vert(c, nc, cc, uc);
    this.tris++;
  }

  quad(a: P, b: P, c: P, d: P, n: [P, P, P, P], col: [THREE.Color, THREE.Color, THREE.Color, THREE.Color], hint: P) {
    this.tri(a, b, c, n[0], n[1], n[2], col[0], col[1], col[2], hint);
    this.tri(a, c, d, n[0], n[2], n[3], col[0], col[2], col[3], hint);
  }

  build(withUv: boolean) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    if (withUv) g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const wall = (c: number, r: number) => isWallCell(c, r);

/** Gentle unevenness of the clipped top, in metres (world-continuous, so no seams between cells). */
function uneven(x: number, z: number) {
  return 0.07 * Math.sin(x * 0.83 + Math.sin(z * 0.61) * 1.4) + 0.045 * Math.sin(z * 1.37 - x * 0.52) + 0.025 * Math.sin((x + z) * 2.9);
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type EdgeInfo = { d: number; ix: number; iz: number };

/**
 * Distance from (x, z) to the nearest cut face, and the inward direction away from it.
 * Cut faces are the sides of wall cells that touch an open cell (or the outside of the maze).
 */
function edgeInfo(x: number, z: number): EdgeInfo {
  const lx = x - X0, lz = z - Z0;
  const c = Math.min(CORN_MAZE_COLS - 1, Math.max(0, Math.floor(lx / CELL)));
  const r = Math.min(CORN_MAZE_ROW_COUNT - 1, Math.max(0, Math.floor(lz / CELL)));
  let d = Infinity, ix = 0, iz = 0;
  const consider = (dist: number, dx: number, dz: number) => {
    if (dist < d - 1e-9) { d = dist; ix = dx; iz = dz; }
    else if (Math.abs(dist - d) <= 1e-9) { ix += dx; iz += dz; }
  };
  for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) {
    if (wall(cc, rr)) continue;
    const bx0 = X0 + cc * CELL, bx1 = bx0 + CELL, bz0 = Z0 + rr * CELL, bz1 = bz0 + CELL;
    const dx = Math.max(bx0 - x, 0, x - bx1);
    const dz = Math.max(bz0 - z, 0, z - bz1);
    const dist = Math.hypot(dx, dz);
    // Inward = from the closest point of the open cell toward (x, z).
    const px = Math.min(bx1, Math.max(bx0, x)), pz = Math.min(bz1, Math.max(bz0, z));
    let vx = x - px, vz = z - pz;
    const l = Math.hypot(vx, vz);
    if (l > 1e-9) { vx /= l; vz /= l; }
    else {
      // On the open cell's edge (distance 0): point away from that open cell's centre, into the wall.
      vx = x - (bx0 + bx1) / 2; vz = z - (bz0 + bz1) / 2;
      const ll = Math.hypot(vx, vz) || 1;
      vx /= ll; vz /= ll;
    }
    consider(dist, vx, vz);
  }
  const l = Math.hypot(ix, iz);
  if (l > 1e-9) { ix /= l; iz /= l; }
  return { d, ix, iz };
}

/** Top height above the ground at (x, z): full height inside, rolling down over the rounded edge. */
export function bushTopHeight(x: number, z: number, height = BUSH_MAZE_HEIGHT) {
  const R = BUSH_EDGE_ROUND;
  const { d } = edgeInfo(x, z);
  const flat = height + uneven(x, z) * smooth(R, R + 0.5, d);
  if (d >= R) return flat;
  const k = Math.max(0, (R - d) / R);
  return height - R + R * Math.sqrt(Math.max(0, 1 - k * k)) + (flat - height);
}

/** Top surface normal (points up / outward over the rounded edge). */
function topNormal(x: number, z: number): P {
  const R = BUSH_EDGE_ROUND;
  const e = edgeInfo(x, z);
  if (e.d >= R) {
    const h = 0.05;
    const gx = (uneven(x + h, z) - uneven(x - h, z)) / (2 * h) * smooth(R, R + 0.5, e.d);
    const gz = (uneven(x, z + h) - uneven(x, z - h)) / (2 * h) * smooth(R, R + 0.5, e.d);
    const l = Math.hypot(gx, 1, gz);
    return [-gx / l, 1 / l, -gz / l];
  }
  const k = Math.min(0.999, Math.max(0, (R - e.d) / R));
  const up = Math.sqrt(1 - k * k);
  // Outward is -inward.
  const n: P = [-e.ix * k, up, -e.iz * k];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** How far the solid mass sits inside the cut outline, so the leaf cards stand proud of it (m). */
export const BUSH_BODY_INSET = 0.09;
/** How far leaf cards may stick out past the cut outline (m). */
export const BUSH_LEAF_STICK = 0.11;
const SIDE_LOW = new THREE.Color(LEAF.dark).lerp(new THREE.Color(LEAF.deep), 0.45);
const SIDE_HIGH = new THREE.Color(LEAF.dark).lerp(new THREE.Color(LEAF.mid), 0.6);
const TOP_BASE = new THREE.Color(LEAF.dark).lerp(new THREE.Color(LEAF.mid), 0.7);

function topColor(x: number, z: number) {
  const t = 0.5 + 0.5 * Math.sin(x * 1.9 + z * 1.3) * Math.sin(z * 0.7 - x * 1.1);
  return TOP_BASE.clone().lerp(new THREE.Color(LEAF.mid), t * 0.5);
}

/** Lines across one cell that include the rounded band exactly. */
function cellLines(exposedLow: boolean, exposedHigh: boolean) {
  const R = BUSH_EDGE_ROUND;
  const set = new Set<number>([0, CELL]);
  for (let i = 1; i < 6; i++) set.add((CELL * i) / 6);
  if (exposedLow) { set.add(R * 0.35); set.add(R * 0.7); set.add(R); }
  if (exposedHigh) { set.add(CELL - R * 0.35); set.add(CELL - R * 0.7); set.add(CELL - R); }
  return [...set].sort((a, b) => a - b);
}

export type BushWallCell = { col: number; row: number };

export function bushWallCells(): BushWallCell[] {
  const cells: BushWallCell[] = [];
  for (let row = 0; row < CORN_MAZE_ROW_COUNT; row++) for (let col = 0; col < CORN_MAZE_COLS; col++) {
    if (wall(col, row)) cells.push({ col, row });
  }
  return cells;
}

function buildBody(height: number) {
  const b = new Builder();
  const R = BUSH_EDGE_ROUND;
  for (const { col, row } of bushWallCells()) {
    const cx0 = X0 + col * CELL, cz0 = Z0 + row * CELL;
    const openW = !wall(col - 1, row), openE = !wall(col + 1, row);
    const openS = !wall(col, row - 1), openN = !wall(col, row + 1);
    const xs = cellLines(openW, openE).map((v) => cx0 + v);
    const zs = cellLines(openS, openN).map((v) => cz0 + v);
    // Top.
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const pt = (x: number, z: number): P => [x, sampleH(x, z) + bushTopHeight(x, z, height), z];
      const a = pt(xs[i]!, zs[j]!), bb = pt(xs[i + 1]!, zs[j]!), c = pt(xs[i + 1]!, zs[j + 1]!), d = pt(xs[i]!, zs[j + 1]!);
      b.quad(a, bb, c, d,
        [topNormal(xs[i]!, zs[j]!), topNormal(xs[i + 1]!, zs[j]!), topNormal(xs[i + 1]!, zs[j + 1]!), topNormal(xs[i]!, zs[j + 1]!)],
        [topColor(xs[i]!, zs[j]!), topColor(xs[i + 1]!, zs[j]!), topColor(xs[i + 1]!, zs[j + 1]!), topColor(xs[i]!, zs[j + 1]!)],
        [0, 1, 0]);
    }
    // Straight clipped sides on exposed faces, from below ground up to where the rounded edge begins.
    const sides: { open: boolean; n: P; at: (t: number) => [number, number] }[] = [
      { open: openE, n: [1, 0, 0], at: (t) => [cx0 + CELL, cz0 + t] },
      { open: openW, n: [-1, 0, 0], at: (t) => [cx0, cz0 + t] },
      { open: openN, n: [0, 0, 1], at: (t) => [cx0 + t, cz0 + CELL] },
      { open: openS, n: [0, 0, -1], at: (t) => [cx0 + t, cz0] },
    ];
    for (const s of sides) {
      if (!s.open) continue;
      const along = cellLines(true, true);
      for (let i = 0; i < along.length - 1; i++) {
        const [ax, az] = s.at(along[i]!);
        const [bx, bz] = s.at(along[i + 1]!);
        const gA = sampleH(ax, az), gB = sampleH(bx, bz);
        const topA = gA + height - R, topB = gB + height - R;
        const lowA = gA - SINK, lowB = gB - SINK;
        const midA = (lowA + topA) / 2, midB = (lowB + topB) / 2;
        const cLow = SIDE_LOW, cMid = SIDE_LOW.clone().lerp(SIDE_HIGH, 0.5), cTop = SIDE_HIGH;
        const n = s.n;
        b.quad([ax, lowA, az], [bx, lowB, bz], [bx, midB, bz], [ax, midA, az], [n, n, n, n], [cLow, cLow, cMid, cMid], n);
        b.quad([ax, midA, az], [bx, midB, bz], [bx, topB, bz], [ax, topA, az], [n, n, n, n], [cMid, cMid, cTop, cTop], n);
      }
    }
  }
  insetBody(b);
  return b;
}

/**
 * Pull the solid mass a little inside the cut outline on every exposed side (and down a touch on the top), so the
 * leafy cards sit outside it instead of being buried in it. Collision is unchanged: it follows the cut outline,
 * which is where the outer leaves are.
 */
function insetBody(b: Builder) {
  const I = BUSH_BODY_INSET;
  for (let i = 0; i < b.pos.length; i += 3) {
    const x = b.pos[i]!, z = b.pos[i + 2]!;
    const e = edgeInfo(x, z);
    if (e.d < I + 0.3) {
      const k = 1 - smooth(I, I + 0.3, e.d);
      b.pos[i] = x + e.ix * I * k;
      b.pos[i + 2] = z + e.iz * I * k;
    }
    if (b.nor[i + 1]! > 0.5 && e.d > 0.02) b.pos[i + 1] = b.pos[i + 1]! - 0.07 * smooth(0.02, 0.2, e.d);
  }
}

// ---- Leaves: the bushes' small-leaf atlas region -------------------------------------------------------------
const AW = 1024, AH = 256, STRIP = 8;
function leafUV(su: number, sv: number): [number, number] {
  const inset = 0.01;
  return [(3 + inset + su * (1 - 2 * inset)) / 4, (3 + sv * (AH - STRIP - 7)) / AH];
}

const LEAF_TOP = new THREE.Color(LEAF.top!);
const LEAF_LIT = new THREE.Color(LEAF.lit);
const LEAF_MID = new THREE.Color(LEAF.mid);
const LEAF_DARK = new THREE.Color(LEAF.dark);

/** One leaf-cluster card: a quad centred at c, spanned by ax and ay (half sizes already applied). */
function card(b: Builder, c: P, ax: P, ay: P, n: P, base: THREE.Color, tip: THREE.Color, flip: boolean) {
  const corner = (su: number, sv: number): P => [
    c[0] + ax[0] * (su - 0.5) * 2 + ay[0] * (sv - 0.5) * 2,
    c[1] + ax[1] * (su - 0.5) * 2 + ay[1] * (sv - 0.5) * 2,
    c[2] + ax[2] * (su - 0.5) * 2 + ay[2] * (sv - 0.5) * 2,
  ];
  const uv = (su: number, sv: number) => leafUV(flip ? 1 - su : su, sv);
  const p00 = corner(0, 0), p10 = corner(1, 0), p11 = corner(1, 1), p01 = corner(0, 1);
  // Two-sided cards: hint along the card normal so the winding is stable.
  b.tri(p00, p10, p11, n, n, n, base, base, tip, n, uv(0, 0), uv(1, 0), uv(1, 1));
  b.tri(p00, p11, p01, n, n, n, base, tip, tip, n, uv(0, 0), uv(1, 1), uv(0, 1));
}

function buildLeaves(height: number, cut: number) {
  const b = new Builder();
  const random = rng(20797);
  const R = BUSH_EDGE_ROUND;
  const cells = bushWallCells();

  // Top: clusters lying on the clipped top, kept inside the wall outline.
  for (const { col, row } of cells) {
    const cx0 = X0 + col * CELL, cz0 = Z0 + row * CELL;
    const n = 6;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = cx0 + ((i + 0.5) / n) * CELL + (random() - 0.5) * 0.3;
      const z = cz0 + ((j + 0.5) / n) * CELL + (random() - 0.5) * 0.3;
      const e = edgeInfo(x, z);
      const size = 0.46 + random() * 0.16;
      // Keep the card inside the outline: its centre stays at least ~0.7 size from a cut face.
      const px = Math.min(cx0 + CELL - 0.05, Math.max(cx0 + 0.05, x));
      const pz = Math.min(cz0 + CELL - 0.05, Math.max(cz0 + 0.05, z));
      const y = sampleH(px, pz) + bushTopHeight(px, pz, height) + 0.02 + random() * 0.05;
      const a = random() * Math.PI * 2;
      const ux = Math.cos(a), uz = Math.sin(a);
      const tilt = 0.18 + random() * 0.2;
      const ax: P = [ux * size, 0, uz * size];
      const ay: P = [-uz * size, tilt * size, ux * size];
      const q = random();
      const base = LEAF_DARK.clone().lerp(LEAF_MID, 0.35 + q * 0.4);
      const tip = LEAF_MID.clone().lerp(q > 0.7 ? LEAF_TOP : LEAF_LIT, 0.45 + random() * 0.4);
      const nrm: P = [0, 1, 0];
      card(b, [px, y, pz], ax, ay, nrm, base, tip, random() < 0.5);
      // A second card standing a little, crossing the first, gives the leafy depth of the bushes.
      if (e.d > R * 0.6) {
        const a2 = a + Math.PI / 2 + (random() - 0.5) * 0.6;
        const vx = Math.cos(a2), vz = Math.sin(a2);
        card(b, [px, y + 0.06, pz], [vx * size * 0.9, 0.05, vz * size * 0.9], [-vz * size * 0.35, size * 0.55, vx * size * 0.35],
          [vx * 0.3, 0.9, vz * 0.3], base, tip, random() < 0.5);
      }
    }
  }

  // Sides: clusters flat against each cut face, clipped flush with it (freshly trimmed).
  const faces: { nx: number; nz: number; x: number; z: number; tx: number; tz: number }[] = [];
  for (const { col, row } of cells) {
    const cx0 = X0 + col * CELL, cz0 = Z0 + row * CELL;
    if (!wall(col + 1, row)) faces.push({ nx: 1, nz: 0, x: cx0 + CELL, z: cz0, tx: 0, tz: 1 });
    if (!wall(col - 1, row)) faces.push({ nx: -1, nz: 0, x: cx0, z: cz0, tx: 0, tz: 1 });
    if (!wall(col, row + 1)) faces.push({ nx: 0, nz: 1, x: cx0, z: cz0 + CELL, tx: 1, tz: 0 });
    if (!wall(col, row - 1)) faces.push({ nx: 0, nz: -1, x: cx0, z: cz0, tx: 1, tz: 0 });
  }
  for (const f of faces) {
    const cols = 7;
    const rows = Math.max(4, Math.round((height - 0.1) / 0.42));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const size = 0.4 + random() * 0.1;
      const margin = size * 0.45;
      const t = margin + ((i + 0.5) / cols) * (CELL - margin * 2) + (random() - 0.5) * 0.12;
      const tt = Math.min(CELL - margin, Math.max(margin, t));
      const yTop = height - R * 0.4;
      const yLow = 0.12;
      const yy = yLow + ((j + 0.5) / rows) * (yTop - yLow) + (random() - 0.5) * 0.12;
      const x = f.x + f.tx * tt + f.nx * 0.035;
      const z = f.z + f.tz * tt + f.nz * 0.035;
      const y = sampleH(f.x, z) + yy;
      const out = 0.3 + random() * 0.15;
      // Across the face, and up the face but leaning slightly out.
      const ax: P = [f.tx * size, (random() - 0.5) * 0.15, f.tz * size];
      const ay: P = [f.nx * out * size, size * 0.95, f.nz * out * size];
      const n: P = [f.nx, 0.35, f.nz];
      const l = Math.hypot(...n);
      const q = random();
      const hf = yy / Math.max(0.1, height);
      const base = LEAF_DARK.clone().lerp(LEAF_MID, 0.3 + hf * 0.35 + q * 0.25);
      const tip = LEAF_MID.clone().lerp(LEAF_LIT, 0.25 + hf * 0.45 + random() * 0.2);
      card(b, [x, y, z], ax, ay, [n[0] / l, n[1] / l, n[2] / l], base, tip, random() < 0.5);
    }
  }
  // Top rim: clusters straddling the top edge and hanging a little over the side, so the square top edge is leafy.
  for (const f of faces) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const size = 0.36 + random() * 0.1;
      const tt = ((i + 0.5) / n) * CELL + (random() - 0.5) * 0.15;
      const back = 0.12 + random() * 0.1;
      const x = f.x + f.tx * tt - f.nx * back;
      const z = f.z + f.tz * tt - f.nz * back;
      const y = sampleH(x, z) + bushTopHeight(x, z, height) + 0.05;
      const a = random() * Math.PI;
      const ux = Math.cos(a), uz = Math.sin(a);
      const q = random();
      const base = LEAF_DARK.clone().lerp(LEAF_MID, 0.4 + q * 0.3);
      const tip = LEAF_MID.clone().lerp(q > 0.6 ? LEAF_TOP : LEAF_LIT, 0.5 + random() * 0.4);
      card(b, [x, y, z], [ux * size, 0.02, uz * size], [-uz * size, 0.12, ux * size], [0, 1, 0], base, tip, random() < 0.5);
      const hy = sampleH(f.x, f.z) + height - R * 0.6;
      card(b, [f.x + f.tx * tt + f.nx * 0.04, hy, f.z + f.tz * tt + f.nz * 0.04],
        [f.tx * size, (random() - 0.5) * 0.1, f.tz * size], [f.nx * size * 0.35, -size * 0.9, f.nz * size * 0.35],
        [f.nx, 0.4, f.nz], base, tip, random() < 0.5);
    }
  }
  void cut;
  const g = b.build(true);
  trimLeavesToWalls(g);
  b.trimmed = g;
  return b;
}

/**
 * Squared-off outline: leaf corners may stick out past the cut outline by up to BUSH_LEAF_STICK (a leafy, slightly
 * uneven edge), but anything further is pulled back, so the sides stay straight and square like a trimmed hedge.
 */
function trimLeavesToWalls(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const S = BUSH_LEAF_STICK;
  const inside = (x: number, z: number) => {
    const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL);
    for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) {
      if (!wall(cc, rr)) continue;
      const x0 = X0 + cc * CELL, z0 = Z0 + rr * CELL;
      const dx = Math.max(x0 - x, 0, x - (x0 + CELL));
      const dz = Math.max(z0 - z, 0, z - (z0 + CELL));
      if (Math.hypot(dx, dz) <= S + 1e-6) return true;
    }
    return false;
  };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    if (inside(x, z)) continue;
    const c = Math.min(CORN_MAZE_COLS - 1, Math.max(0, Math.floor((x - X0) / CELL)));
    const r = Math.min(CORN_MAZE_ROW_COUNT - 1, Math.max(0, Math.floor((z - Z0) / CELL)));
    let best: [number, number] | null = null, bd = Infinity;
    for (let rr = r - 2; rr <= r + 2; rr++) for (let cc = c - 2; cc <= c + 2; cc++) {
      if (!wall(cc, rr)) continue;
      const mx = X0 + (cc + 0.5) * CELL, mz = Z0 + (rr + 0.5) * CELL;
      const dd = Math.hypot(mx - x, mz - z);
      if (dd < bd) { bd = dd; best = [mx, mz]; }
    }
    if (!best) continue;
    let lo = 0, hi = 1;
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      if (inside(x + (best[0] - x) * m, z + (best[1] - z) * m)) hi = m; else lo = m;
    }
    x += (best[0] - x) * hi; z += (best[1] - z) * hi;
    p.setX(i, x); p.setZ(i, z);
  }
  p.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
}


/** NUM-217: the bush is built in the old south-entrance layout, then turned so the entrance faces New Town. */
function turnBushToTown(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const n = g.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const cx = CORN_MAZE_CENTER.x, cz = CORN_MAZE_CENTER.z;
  for (let i = 0; i < p.count; i++) {
    const w = mazeLocalToWorld(p.getX(i) - cx, p.getZ(i) - cz);
    p.setX(i, w.x);
    p.setZ(i, w.z);
    if (n) {
      const nn = mazeLocalToWorld(n.getX(i), n.getZ(i));
      n.setX(i, nn.x - cx);
      n.setZ(i, nn.z - cz);
    }
  }
  p.needsUpdate = true;
  if (n) n.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
}

export function createBushMaze(opts: { height?: number; cut?: number } = {}) {
  const height = opts.height ?? BUSH_MAZE_HEIGHT;
  const cut = opts.cut ?? BUSH_MAZE_CUT;
  const body = buildBody(height);
  const leaves = buildLeaves(height, cut);
  const bodyGeo = body.build(false);
  const leafGeo = leaves.trimmed ?? leaves.build(true);
  turnBushToTown(bodyGeo);
  turnBushToTown(leafGeo);

  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Trimmed side leaves lie flush on the solid cut faces; polygon offset keeps them drawn just in front.
  const leafMat = new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  // The leaf atlas is drawn on a canvas; Node tests build the geometry without a document.
  // Same cut-out leaf clusters the game's bushes use (Node tests have no canvas, so they check geometry only).
  const atlas = typeof document !== "undefined" && document.createElement("canvas").getContext("2d") ? bushLeafAtlas() : null;
  if (atlas) leafMat.map = atlas;

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  bodyMesh.name = "bush-maze-body";
  leafMesh.name = "bush-maze-leaves";
  for (const m of [bodyMesh, leafMesh]) {
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.userData = { noCull: true };
  }
  bodyMesh.castShadow = true;
  leafMesh.castShadow = false;

  return {
    cells: bushWallCells(),
    bodyMesh,
    leafMesh,
    triangles: body.tris + leaves.tris,
    dispose() {
      bodyGeo.dispose(); leafGeo.dispose(); bodyMat.dispose(); leafMat.dispose();
    },
  };
}

function bushLeafAtlas() {
  return leafAtlas();
}
