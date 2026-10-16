import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { HALL_HALF, Z_MAX, dungeonRoomCount, splitZ, type Wall } from "./dungeonLayout";

/**
 * Run 39: every temple gets its own architecture and room shapes (Colton: "they all look like the same cave").
 *
 * Gameplay safety: all puzzles, chests, keys, foes and doors in these temples sit within |x| <= 22.4 and the
 * room doors are at x = 0, so every new solid piece lives in the side bands |x| >= 24.5. Those pieces are
 * real walls (added to dungeonWalls, so hero, foes and shots collide with them) and change each room's
 * outline: long halls, round chambers, tiered rooms, open atria with pillar rings, cross-shaped halls.
 * Everything over the walkway is either flat (floor inlays) or high overhead (arches, beams, gears).
 *
 * Rendering is instanced: one InstancedMesh per (shape, material) for the whole temple, so a temple is ~10-20
 * draw calls, unlit-cheap Lambert, no extra lights. Cavern is left as the one natural cave.
 */

type Shape = "long" | "round" | "tiered" | "atrium" | "cross";
export const STYLED: WorldId[] = ["marsh", "fen", "echo", "grave", "spire", "vault", "crater", "hollow"];
const SHAPES: Partial<Record<WorldId, Shape[]>> = {
  marsh: ["long", "atrium", "long", "round", "long", "atrium"],
  fen: ["tiered", "round", "atrium", "tiered", "cross"],
  echo: ["long", "long", "round", "atrium"],
  grave: ["long", "cross", "atrium", "long", "tiered"],
  spire: ["round", "round", "atrium", "round"],
  vault: ["cross", "long", "cross", "atrium"],
  crater: ["tiered", "long", "atrium", "round"],
  hollow: ["round", "round", "tiered", "atrium"],
};
const IN = 24.6; // nothing solid nearer the middle than this

function roomSpan(i: number): [number, number] {
  return [splitZ(i), i === 0 ? Z_MAX : splitZ(i - 1)];
}
export function roomShape(world: WorldId, i: number): Shape | null {
  const s = SHAPES[world];
  return s ? s[i % s.length]! : null;
}

/** Inner edge of the side wall at fraction t (0..1) along a room, per shape (null = open). */
function innerX(shape: Shape, t: number): number | null {
  if (shape === "long") return IN + 0.6;
  if (shape === "round") return IN + 19 * Math.sin(Math.PI * t);
  if (shape === "tiered") return 30;
  if (shape === "cross") return t < 0.22 || t > 0.78 ? IN + 0.4 : 40;
  return null;
}

const STYLE_WALLS = new Map<string, Wall[]>();
export function styleWalls(world: WorldId): Wall[] {
  const hit = STYLE_WALLS.get(world);
  if (hit) return hit;
  const out: Wall[] = [];
  if (SHAPES[world]) {
    const n = dungeonRoomCount(world);
    for (let i = 0; i < n; i++) {
      const [a, b] = roomSpan(i);
      const shape = roomShape(world, i)!;
      const L = b - a;
      if (shape === "atrium") {
        for (let z = a + 4.5; z < b - 3; z += 9) for (const s of [-1, 1]) out.push({ x: s * 26.2, z, w: 1.6, d: 1.6 });
        continue;
      }
      const slices = shape === "round" ? 8 : shape === "cross" ? 3 : 1;
      const cuts = shape === "cross" ? [0, 0.22, 0.78, 1] : Array.from({ length: slices + 1 }, (_, k) => k / slices);
      for (let k = 0; k < cuts.length - 1; k++) {
        const t0 = cuts[k]!;
        const t1 = cuts[k + 1]!;
        // Round: the narrower end of each slice, so no corner pokes inward past the curve.
        const x0 = shape === "round" ? Math.min(innerX(shape, t0)!, innerX(shape, t1)!) : innerX(shape, (t0 + t1) / 2)!;
        const xi = Math.max(IN, x0);
        const w = HALL_HALF - xi;
        if (w < 0.5) continue;
        const z0 = a + t0 * L;
        const z1 = a + t1 * L;
        for (const s of [-1, 1]) out.push({ x: s * (xi + w / 2), z: (z0 + z1) / 2, w, d: z1 - z0 });
      }
    }
  }
  // Solid set pieces out in the wide parts of rooms (so you can't walk through them).
  if (SHAPES[world]) {
    const n = dungeonRoomCount(world);
    for (let i = 0; i < n; i++) {
      const [a, b] = roomSpan(i);
      const mid = (a + b) / 2;
      const shape = roomShape(world, i)!;
      if (world === "spire" && shape === "round") out.push({ x: (i % 2 ? 1 : -1) * 38, z: mid, w: 7.4, d: 7.4 });
      if (world === "marsh" && shape !== "long")
        for (const s of [-1, 1]) out.push({ x: s * 38, z: mid + (hash(i * 13 + 7 + s) - 0.5) * (b - a) * 0.4, w: 5.4, d: 5.4 });
    }
  }
  STYLE_WALLS.set(world, out);
  return out;
}

// ---------- pieces ----------
type G = "box" | "cyl" | "cone" | "ico" | "torus" | "arch";
type Piece = { g: G; m: string; p: [number, number, number]; s: [number, number, number]; r?: [number, number, number] };
type Pal = Record<string, { c: string; e?: string; ei?: number }>;

const PAL: Partial<Record<WorldId, Pal>> = {
  marsh: { wood: { c: "#7a5634" }, dark: { c: "#4a3420" }, water: { c: "#1e4a48", e: "#0e3a3a", ei: 0.5 }, reed: { c: "#5a7a3a" }, rope: { c: "#b8a070" }, lamp: { c: "#ffd27a", e: "#ffb040", ei: 1.4 } },
  fen: { stone: { c: "#6a7064" }, moss: { c: "#4e6e3a" }, root: { c: "#5a4030" }, slab: { c: "#7c8274" }, glow: { c: "#9ad8a0", e: "#6ac08a", ei: 0.9 } },
  echo: { crystal: { c: "#b89ae8", e: "#8a60e0", ei: 0.75 }, crystal2: { c: "#8ad0f0", e: "#40a0e0", ei: 0.7 }, rock: { c: "#3a344c" }, floor: { c: "#4a4260", e: "#2a2040", ei: 0.4 } },
  grave: { stone: { c: "#7a7e8c" }, dark: { c: "#4c505c" }, tomb: { c: "#8a8c94" }, candle: { c: "#f4e0b0", e: "#ffcf70", ei: 1.3 }, iron: { c: "#2c2c32" } },
  spire: { brass: { c: "#c8a050", e: "#5a4010", ei: 0.25 }, wood: { c: "#7a5636" }, stone: { c: "#8a8478" }, face: { c: "#efe6cc", e: "#5a5440", ei: 0.3 }, iron: { c: "#3a3a40" } },
  vault: { stone: { c: "#c8bca4" }, gold: { c: "#e0b040", e: "#7a5410", ei: 0.45 }, dark: { c: "#5a4e40" }, floor: { c: "#d8ccb4" }, red: { c: "#8a2a2a" } },
  crater: { iron: { c: "#3a3634" }, grate: { c: "#56504a" }, lava: { c: "#ff7a20", e: "#ff5a10", ei: 1.6 }, brick: { c: "#5a3428" }, glow: { c: "#ffb050", e: "#ff8020", ei: 1.2 } },
  hollow: { bark: { c: "#6a4628" }, bark2: { c: "#83582f" }, ring: { c: "#b08458" }, leaf: { c: "#5a8a34" }, shroom: { c: "#f0d090", e: "#e0a040", ei: 0.9 }, vine: { c: "#3e6a2a" } },
};

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function buildPieces(world: WorldId): Piece[] {
  const P: Piece[] = [];
  const box = (m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, r?: [number, number, number]) => P.push({ g: "box", m, p: [x, y, z], s: [sx, sy, sz], r });
  const cyl = (m: string, x: number, y: number, z: number, rad: number, h: number, r?: [number, number, number]) => P.push({ g: "cyl", m, p: [x, y, z], s: [rad * 2, h, rad * 2], r });
  const cone = (m: string, x: number, y: number, z: number, rad: number, h: number, r?: [number, number, number]) => P.push({ g: "cone", m, p: [x, y, z], s: [rad * 2, h, rad * 2], r });
  const ico = (m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number) => P.push({ g: "ico", m, p: [x, y, z], s: [sx, sy, sz] });
  const torus = (m: string, x: number, y: number, z: number, rad: number, r?: [number, number, number]) => P.push({ g: "torus", m, p: [x, y, z], s: [rad, rad, rad], r });

  const walls = styleWalls(world);
  const n = dungeonRoomCount(world);
  // Wall bodies, themed.
  for (const w of walls) {
    const tall = w.w > 3 ? 1 : 0;
    const h = world === "marsh" ? 0 : world === "spire" || world === "echo" ? 10 : tall ? 9 : 8;
    if (world === "marsh") {
      // Water beyond a railing: posts + rails on the inner edge, reeds out on the water.
      const xi = w.x - Math.sign(w.x) * (w.w / 2);
      if (w.w < 3) {
        cyl("wood", w.x, 1.4, w.z, 0.45, 2.8);
        continue;
      }
      for (let z = w.z - w.d / 2 + 0.6; z < w.z + w.d / 2; z += 3) cyl("dark", xi, 0.6, z, 0.12, 1.4);
      box("wood", xi, 1.15, w.z, 0.14, 0.12, w.d);
      box("wood", xi, 0.6, w.z, 0.1, 0.08, w.d);
      for (let k = 0; k < w.d / 4; k++) {
        const z = w.z - w.d / 2 + hash(w.z + k) * w.d;
        const x = xi + Math.sign(w.x) * (2 + hash(k * 3.1 + w.z) * (w.w - 3));
        cyl("reed", x, 1.1, z, 0.06, 2.2 + hash(k) * 1.2, [0.08, 0, 0.1]);
      }
      continue;
    }
    if (world === "crater") {
      box("brick", w.x, h / 2, w.z, w.w, h, w.d);
      const xi = w.x - Math.sign(w.x) * (w.w / 2);
      box("lava", xi + Math.sign(w.x) * 1.4, 0.06, w.z, 1.8, 0.1, w.d - 0.4); // lava channel at the wall foot
      box("iron", xi - Math.sign(w.x) * 0.15, 0.25, w.z, 0.3, 0.5, w.d);
      continue;
    }
    if (world === "hollow") {
      box("bark", w.x, h / 2, w.z, w.w, h, w.d);
      const xi = w.x - Math.sign(w.x) * (w.w / 2);
      for (let z = w.z - w.d / 2 + 1; z < w.z + w.d / 2; z += 2.4) box("bark2", xi, h / 2, z, 0.5, h, 0.9, [0, 0, (hash(z) - 0.5) * 0.12]);
      continue;
    }
    const mat = world === "fen" ? "stone" : world === "echo" ? "rock" : world === "grave" ? "dark" : world === "spire" ? "stone" : world === "vault" ? "stone" : "stone";
    if (w.w < 3) {
      // Free-standing pillar (atrium ring).
      if (world === "grave" || world === "fen") {
        cyl(mat, w.x, 4, w.z, 0.75, 8);
        cyl("stone", w.x, 0.25, w.z, 1.0, 0.5);
        cyl("stone", w.x, 7.8, w.z, 0.95, 0.4);
      } else if (world === "vault") {
        box(mat, w.x, 4, w.z, 1.5, 8, 1.5);
        box("gold", w.x, 7.9, w.z, 1.8, 0.3, 1.8);
        box("gold", w.x, 0.2, w.z, 1.8, 0.3, 1.8);
      } else if (world === "echo") {
        cone("crystal", w.x, 3.5, w.z, 0.9, 7);
      } else if (world === "spire") {
        cyl("brass", w.x, 4.5, w.z, 0.55, 9);
      } else cyl(mat, w.x, 4, w.z, 0.8, 8);
      continue;
    }
    box(mat, w.x, h / 2, w.z, w.w, h, w.d);
  }

  for (let i = 0; i < n; i++) {
    const [a, b] = roomSpan(i);
    const L = b - a;
    const mid = (a + b) / 2;
    const shape = roomShape(world, i)!;
    const edge = (t: number) => innerX(shape, t) ?? 26.2;
    const seed = i * 13 + 7;

    if (world === "marsh") {
      // Boardwalk deck over dark water: planks across the walkway, stilts poking out of the water at the sides.
      for (let z = a + 0.7; z < b - 0.3; z += 1.4) box("wood", 0, 0.03, z, 2 * edge((z - a) / L), 0.06, 1.2);
      box("water", 0, 0.015, mid, HALL_HALF * 2, 0.02, L);
      for (let k = 0; k < 6; k++) {
        const z = a + ((k + 0.5) / 6) * L;
        for (const s of [-1, 1]) {
          cyl("lamp", s * (edge((z - a) / L) - 0.4), 2.1, z, 0.16, 0.36);
          cyl("dark", s * (edge((z - a) / L) - 0.4), 1.0, z, 0.08, 2);
        }
      }
      // Stilt huts out on the water in wide rooms.
      if (shape !== "long") for (const s of [-1, 1]) {
        const z = mid + (hash(seed + s) - 0.5) * L * 0.4;
        const x = s * 38;
        for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) cyl("dark", x + dx, 1.2, z + dz, 0.18, 2.4);
        box("wood", x, 2.5, z, 5, 0.3, 5);
        box("wood", x, 3.9, z, 4.2, 2.6, 4.2);
        cone("reed", x, 6.0, z, 3.8, 1.8);
      }
    } else if (world === "fen") {
      // Sunken ruin: broken slabs tilted in the floor at the edges, roots curling over the walls, mossy lintels.
      for (let k = 0; k < 8; k++) {
        const t = (k + 0.5) / 8;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) + 0.2);
          box("moss", x, 8.2, z, 1.4, 0.4, 3.2);
          cyl("root", x - s * 0.4, 4.5, z + 1.2, 0.28, 9, [0.25, 0, s * 0.3]);
          box("slab", s * (edge(t) - 2.5), 0.05, z, 3, 0.1, 2.2, [0, hash(seed + k) * 0.6, 0]);
        }
      }
      if (shape === "tiered") for (const s of [-1, 1]) {
        box("stone", s * 39, 0.55, mid, 18, 1.1, L - 2);
        box("moss", s * 43, 1.65, mid, 10, 1.1, L - 2);
        for (let k = 0; k < 5; k++) cyl("stone", s * 33, 1.8 + hash(seed + k) * 1.2, a + (k + 0.5) * (L / 5), 0.7, 2.4 + hash(k + seed) * 2.4);
      }
      for (let k = 0; k < 4; k++) cyl("glow", (hash(seed + k) - 0.5) * 40, 0.12, a + hash(seed * 2 + k) * L, 0.18, 0.24);
    } else if (world === "echo") {
      // Tall crystal halls: clusters of crystal spires along the walls, a crystal vein down the floor, shards overhead.
      for (let k = 0; k < 10; k++) {
        const t = (k + 0.5) / 10;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) + 0.6);
          const h = 6 + hash(seed + k + s) * 6;
          cone(k % 2 ? "crystal" : "crystal2", x, h / 2, z, 1.1, h, [0, 0, -s * 0.12]);
          cone("crystal", x + s * 1.2, 1.6, z + 1.1, 0.5, 3.2, [0, 0, -s * 0.3]);
        }
        cone("crystal2", (hash(seed + k) - 0.5) * 30, 10.6, z, 0.6, 1.6, [Math.PI, 0, 0]);
      }
      box("floor", 0, 0.02, mid, 2.4, 0.04, L - 1);
    } else if (world === "grave") {
      // Crypt: arches spanning the nave on columns, sarcophagi in alcoves, candles.
      for (let z = a + 6; z < b - 4; z += 12) {
        const x = edge((z - a) / L) - 0.6;
        for (const s of [-1, 1]) {
          cyl("stone", s * x, 4, z, 0.7, 8);
          cyl("tomb", s * x, 0.25, z, 0.95, 0.5);
        }
        // A real arch: a half-ring springing from the two column tops.
        P.push({ g: "arch", m: "stone", p: [0, 8, z], s: [x, 3.2, 14] });
        box("dark", 0, 8.1, z, x * 2 + 1.6, 0.35, 1.2);
      }
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) + 1.6);
          const z = a + t * L;
          box("tomb", x, 0.45, z, 1.4, 0.9, 2.6);
          box("stone", x, 0.95, z, 1.6, 0.14, 2.8);
          cyl("candle", x, 1.15, z + 1.6, 0.06, 0.3);
        }
      }
    } else if (world === "spire") {
      // Clock tower: brass gears on the walls, a spiral stair coiling up the room, a clock face high up.
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) + 0.15);
          const r = 1.4 + hash(seed + k + s) * 1.6;
          cyl("brass", x, 3 + hash(k + s + seed) * 4, z, r, 0.3, [0, 0, Math.PI / 2]);
          cyl("iron", x - s * 0.1, 3 + hash(k + s + seed) * 4, z, r * 0.3, 0.45, [0, 0, Math.PI / 2]);
        }
      }
      // Spiral stair in a wide part of the room, against the wall (never on the walkway).
      if (shape === "round") {
        const s = i % 2 ? 1 : -1;
        const cx = s * 38;
        for (let k = 0; k < 16; k++) {
          const ang = k * 0.55;
          box("wood", cx + Math.cos(ang) * 3, 0.5 + k * 0.6, mid + Math.sin(ang) * 3, 2.6, 0.18, 1.0, [0, -ang, 0]);
        }
        cyl("iron", cx, 5.2, mid, 0.3, 10.4);
        cyl("face", -s * 47.2, 7.5, mid, 3.2, 0.2, [0, 0, Math.PI / 2]);
        box("iron", -s * 47, 7.5, mid, 0.1, 2.8, 0.2, [0.6, 0, 0]);
      }
      // Overhead beams.
      for (let z = a + 8; z < b - 4; z += 16) box("wood", 0, 10.4, z, HALL_HALF * 2, 0.6, 0.8);
    } else if (world === "vault") {
      // Square carved halls: gold trim along wall tops and feet, square pilasters, a red runner with gold edges.
      for (let k = 0; k < 8; k++) {
        const t = (k + 0.5) / 8;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) - 0.2);
          box("stone", x, 4, z, 1.2, 8, 1.2);
          box("gold", x, 7.6, z, 1.5, 0.3, 1.5);
          box("gold", x, 0.15, z, 1.5, 0.3, 1.5);
        }
      }
      box("red", 0, 0.025, mid, 5, 0.05, L - 1);
      for (const s of [-1, 1]) box("gold", s * 2.6, 0.03, mid, 0.25, 0.06, L - 1);
      for (let z = a + 4; z < b; z += 8) box("gold", 0, 0.03, z, 22, 0.05, 0.25);
    } else if (world === "crater") {
      // Volcanic forge: iron grates over lava across the walkway (flat), chimneys and anvils at the sides.
      for (let k = 0; k < 3; k++) {
        const z = a + ((k + 0.5) / 3) * L;
        box("lava", 0, 0.012, z, 2 * edge((z - a) / L), 0.02, 2.2);
        for (let x = -edge(0.5) + 1; x < edge(0.5); x += 1.2) box("grate", x, 0.05, z, 0.18, 0.08, 2.4);
        box("grate", 0, 0.05, z - 1.1, 2 * edge(0.5), 0.08, 0.2);
        box("grate", 0, 0.05, z + 1.1, 2 * edge(0.5), 0.08, 0.2);
      }
      for (const s of [-1, 1]) {
        const x = s * (edge(0.5) + 4);
        cyl("iron", x, 5.5, mid, 1.2, 11);
        cyl("glow", x, 1.2, mid, 1.3, 0.6);
        box("iron", s * (edge(0.3) + 2), 0.8, a + L * 0.3, 1.4, 0.7, 0.8);
      }
    } else if (world === "hollow") {
      // Inside a giant tree: growth rings on the floor, roots arching overhead, glowing shelf fungus, hanging vines.
      for (let r = 4; r < 22; r += 4.5) torus("ring", 0, 0.03, mid, r, [Math.PI / 2, 0, 0]);
      for (let z = a + 7; z < b - 4; z += 14) {
        const x = edge((z - a) / L);
        for (const s of [-1, 1]) cyl("bark2", s * (x - 2), 5, z, 0.8, 11, [0, 0, s * 0.35]);
      }
      for (let k = 0; k < 10; k++) {
        const t = (k + 0.5) / 10;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) - 0.1);
          box("shroom", x, 2 + hash(seed + k + s) * 5, z, 1.4, 0.16, 1.0);
          cyl("vine", x - s * 1.2, 8.2, z + 1, 0.05, 6);
        }
      }
      for (let k = 0; k < 6; k++) ico("leaf", (hash(seed + k) - 0.5) * 60, 10.6, a + hash(seed + k * 3) * L, 3, 0.8, 3);
    }
  }
  return P;
}

const GEO: Record<G, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 6),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(1, 0.06, 4, 28),
  arch: new THREE.TorusGeometry(1, 0.05, 4, 20, Math.PI),
};

function Batch({ g, mat, pieces }: { g: G; mat: THREE.Material; pieces: Piece[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    pieces.forEach((p, i) => {
      o.position.set(...p.p);
      o.rotation.set(...(p.r ?? [0, 0, 0]));
      o.scale.set(...p.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [pieces]);
  return <instancedMesh ref={ref} args={[GEO[g], mat, pieces.length]} frustumCulled={false} receiveShadow />;
}

export function DungeonStyle({ worldId }: { worldId: WorldId }) {
  const pal = PAL[worldId];
  const groups = useMemo(() => {
    if (!pal) return [];
    const by = new Map<string, Piece[]>();
    for (const p of buildPieces(worldId)) {
      const k = `${p.g}|${p.m}`;
      let a = by.get(k);
      if (!a) by.set(k, (a = []));
      a.push(p);
    }
    return [...by.entries()];
  }, [worldId, pal]);
  const mats = useMemo(() => {
    const out: Record<string, THREE.MeshLambertMaterial> = {};
    if (pal) for (const [k, v] of Object.entries(pal)) out[k] = new THREE.MeshLambertMaterial({ color: v.c, emissive: v.e ?? "#000000", emissiveIntensity: v.ei ?? 0 });
    return out;
  }, [pal]);
  // Living light: lava, crystals, lamps and fungus breathe a little.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (const k of ["lava", "glow", "crystal", "crystal2", "lamp", "shroom", "candle"]) {
      const m = mats[k];
      const base = pal?.[k]?.ei;
      if (m && base) m.emissiveIntensity = base * (0.85 + Math.sin(t * (k === "lava" ? 1.3 : 2.1) + k.length) * 0.15);
    }
  });
  if (!pal) return null;
  return (
    <group>
      {groups.map(([k, pieces]) => {
        const [g, m] = k.split("|") as [G, string];
        return <Batch key={k} g={g} mat={mats[m]!} pieces={pieces} />;
      })}
    </group>
  );
}
