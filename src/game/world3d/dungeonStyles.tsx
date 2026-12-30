import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { HALL_HALF, Z_MAX, dungeonRoomCount, splitZ, roomZ, jewelHalfW, type Wall } from "./dungeonLayout";
import { HEART_CHEST, HEART_FALL, HEART_LEDGE, HOOK_CHEST, HOOK_FALL, POOL_HOLES, SWIRL_POOL_ON } from "./swirlPool";

/**
 * Run 39 / Run 42: every temple gets its own architecture, room shapes and ceiling (Colton: "they all look like
 * the same cave"; then "bolder!").
 *
 * Gameplay safety: all puzzles, chests, keys, foes and doors in these temples sit within |x| <= 22.4 and the
 * room doors are at x = 0, so every new solid piece lives in the side bands |x| >= 24.6. Those pieces are
 * real walls (added to dungeonWalls, so hero, foes and shots collide with them) and change each room's
 * outline: long halls, round chambers, tiered rooms, open atria with pillar rings, cross-shaped halls.
 * Everything over the walkway is either flat (floor inlays) or high overhead (arches, vaults, gears, canopy).
 *
 * Run 42 adds what the gameplay camera actually sees: a themed facade on every door wall, a ceiling of the
 * temple's own (open sky, a clock-tower shaft, a growth-ring dome, a barrel vault, a water surface...), floor
 * inlays that spell out the room shape under your feet, smooth curved walls in round rooms, and themes for
 * grove, lake, waste and ridge. Rendering stays instanced/merged: ~20-40 draw calls a temple, Lambert only,
 * no extra lights. Cavern is left as the one natural cave.
 */

type Shape = "long" | "round" | "tiered" | "atrium" | "cross";
export const STYLED: WorldId[] = ["marsh", "fen", "echo", "grave", "spire", "vault", "crater", "hollow", "grove", "lake", "waste", "ridge", "tower"];
const SHAPES: Partial<Record<WorldId, Shape[]>> = {
  // Run 177 DUNGEON_GRAPH: jewel temples get longer, more distinct shape sequences (one per room).
  marsh: ["round", "atrium", "long", "round", "atrium", "long", "cross", "long", "atrium", "tiered", "cross", "round"],
  fen: ["tiered", "round", "atrium", "tiered", "cross"],
  echo: ["long", "long", "round", "atrium"],
  // Run 252: Far Tower floors - round tower rooms, an atrium for the fights, round again for the top.
  tower: ["round", "round", "round", "round", "atrium", "atrium", "round", "round"],
  grave: ["long", "cross", "atrium", "long", "tiered"],
  spire: ["round", "round", "atrium", "round"],
  vault: ["cross", "long", "cross", "atrium"],
  crater: ["round", "long", "atrium", "tiered", "cross", "long", "cross", "long", "round", "atrium"],
  hollow: ["round", "round", "tiered", "atrium"],
  grove: ["atrium", "round", "long", "atrium", "cross"],
  lake: ["round", "long", "round", "tiered"],
  waste: ["cross", "tiered", "long", "atrium"],
  ridge: ["long", "atrium", "tiered", "round"],
};
const IN = 24.6; // nothing solid nearer the middle than this

/** Ceiling kind and wall heights per temple. side = side/shape walls, cross = door walls, outer = x=±48 walls. */
type Ceil = "sky" | "shaft" | "dome" | "barrel" | "coffer" | "broken" | "rock" | "canopy" | "water" | "crystal";
const CFG: Record<string, { ceil: Ceil; side: number; cross: number; outer: number; top: number }> = {
  marsh: { ceil: "sky", side: 0, cross: 6, outer: 0, top: 0 },
  fen: { ceil: "broken", side: 7, cross: 9, outer: 7, top: 12 },
  echo: { ceil: "crystal", side: 30, cross: 30, outer: 30, top: 30 },
  tower: { ceil: "crystal", side: 30, cross: 30, outer: 30, top: 30 },
  grave: { ceil: "barrel", side: 8, cross: 15, outer: 8, top: 15 },
  spire: { ceil: "shaft", side: 46, cross: 46, outer: 46, top: 46 },
  vault: { ceil: "coffer", side: 12, cross: 12, outer: 12, top: 12 },
  crater: { ceil: "rock", side: 18, cross: 18, outer: 18, top: 18 },
  hollow: { ceil: "dome", side: 9, cross: 13, outer: 9, top: 23 },
  grove: { ceil: "canopy", side: 6, cross: 7, outer: 6, top: 0 },
  lake: { ceil: "water", side: 14, cross: 14, outer: 14, top: 14 },
  waste: { ceil: "sky", side: 7, cross: 9, outer: 7, top: 0 },
  ridge: { ceil: "sky", side: 3.2, cross: 7, outer: 3.2, top: 0 },
  cavern: { ceil: "canopy", side: 8, cross: 9, outer: 8, top: 0 },
};
/** DungeonShell skips its flat ceiling and plain wall boxes for these (they draw their own). */
export function styledShell(world: WorldId) {
  return STYLED.includes(world);
}

/** Per-temple atmosphere (WorldCanvas): open-sky temples get daylight and a far, sky-coloured haze. */
export type Atmos = { key: string; sky: string; gnd: string; fog: string; bg: string; hemi: number; sun: number; amb: number; near: number; far: number };
export const STYLE_ATMOS: Partial<Record<WorldId, Atmos>> = {
  marsh: { key: "#ffd89c", sky: "#9cd0c0", gnd: "#2a4a2a", fog: "#7eaa98", bg: "#86b4a4", hemi: 0.9, sun: 0.82, amb: 0.32, near: 30, far: 150 },
  fen: { key: "#fff0c8", sky: "#a8dcc4", gnd: "#2e4a2a", fog: "#94c4ae", bg: "#a4d2bc", hemi: 0.88, sun: 0.78, amb: 0.3, near: 30, far: 150 },
  echo: { key: "#c8a8ff", sky: "#9a80d8", gnd: "#241a3a", fog: "#160e26", bg: "#160e26", hemi: 0.68, sun: 0.32, amb: 0.3, near: 20, far: 90 },
  tower: { key: "#d0b8ff", sky: "#8a78c0", gnd: "#221a30", fog: "#140c22", bg: "#120a1e", hemi: 0.72, sun: 0.34, amb: 0.32, near: 20, far: 90 },
  grave: { key: "#b4a8e4", sky: "#6a6aa8", gnd: "#1c1a28", fog: "#16142a", bg: "#0e0c1c", hemi: 0.62, sun: 0.3, amb: 0.3, near: 16, far: 76 },
  spire: { key: "#ffc890", sky: "#c8a882", gnd: "#3a2a1a", fog: "#24180e", bg: "#120c06", hemi: 0.7, sun: 0.34, amb: 0.3, near: 20, far: 95 },
  vault: { key: "#ffd890", sky: "#e8d0a0", gnd: "#4a3a24", fog: "#2a2014", bg: "#2a2014", hemi: 0.78, sun: 0.34, amb: 0.32, near: 18, far: 84 },
  crater: { key: "#ff9a50", sky: "#b08870", gnd: "#2e1c16", fog: "#3a140a", bg: "#1a0604", hemi: 0.56, sun: 0.32, amb: 0.26, near: 16, far: 80 },
  hollow: { key: "#ffd8a0", sky: "#c09060", gnd: "#3a2814", fog: "#24180c", bg: "#1e140a", hemi: 0.68, sun: 0.32, amb: 0.3, near: 18, far: 84 },
  grove: { key: "#f0f0b0", sky: "#b8e0a0", gnd: "#1c2a14", fog: "#7aa080", bg: "#9cc8d8", hemi: 0.9, sun: 0.7, amb: 0.34, near: 26, far: 130 },
  lake: { key: "#a8e0f4", sky: "#70bcd8", gnd: "#12304a", fog: "#0e3a50", bg: "#1a5a78", hemi: 0.72, sun: 0.4, amb: 0.3, near: 18, far: 90 },
  waste: { key: "#ffe2a8", sky: "#f2c88c", gnd: "#6a4020", fog: "#e8b47a", bg: "#eab47c", hemi: 0.95, sun: 0.85, amb: 0.38, near: 34, far: 170 },
  ridge: { key: "#ffdcaa", sky: "#7cb2ec", gnd: "#4a3e2c", fog: "#7eaadc", bg: "#6aa0e0", hemi: 0.7, sun: 1.0, amb: 0.24, near: 34, far: 180 },
  // Brief 20 phase 11: Sun Hollow re-dressed as a sunlit jungle under giant roots.
  cavern: { key: "#e8f0a0", sky: "#8cbc68", gnd: "#1c2a14", fog: "#6a9058", bg: "#7aa868", hemi: 0.88, sun: 0.72, amb: 0.36, near: 22, far: 110 },
};
/** Open-sky temples get a gradient sky dome with far scenery. [zenith, horizon] */
const SKY: Partial<Record<WorldId, [string, string]>> = {
  marsh: ["#5a8a9a", "#c8dcd0"],
  fen: ["#8cc4dc", "#e4f2e8"],
  grove: ["#4a90c8", "#c8e4e8"],
  waste: ["#5aa0d8", "#f4e0b8"],
  ridge: ["#3a7ad0", "#e0ecf8"],
  cavern: ["#5a9048", "#d8e8a8"], // Brief 20 phase 11: dappled jungle canopy light
};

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
const ROUND_SLICES = 32; // Run 42: was 8 (blocky); collision now hugs the curve within ~1.9 m at the steep ends

/** Spire: two spiral-stair towers per room, beside the far door, rising out of sight. */
function spireTowers(i: number): [number, number][] {
  const [a] = roomSpan(i);
  return [-1, 1].map((s) => [s * 29, a + 9] as [number, number]);
}

const STYLE_WALLS = new Map<string, Wall[]>();
import { cutWingDoors } from "./sealWings";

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
        // Run 176 CLIMB_PILLAR: room 2's west climb balcony (climbRoom.tsx, x -31..-25, z roomZ(2)+2..+8)
        // sits on top of an atrium pillar at x=-26.2. Skip that one so it doesn't poke through the deck.
        const climbZ0 = roomZ(2) + 1.5, climbZ1 = roomZ(2) + 8.5;
        const jwA = jewelHalfW(world, i);
        for (let z = a + 4.5; z < b - 3; z += 9) for (const s of [-1, 1]) {
          if (i === 2 && s < 0 && z > climbZ0 && z < climbZ1) continue;
          if (jwA != null && 26.2 + 0.8 > jwA) continue;
          out.push({ x: s * 26.2, z, w: 1.6, d: 1.6 });
        }
        continue;
      }
      const slices = shape === "round" ? ROUND_SLICES : shape === "cross" ? 3 : 1;
      const cuts = shape === "cross" ? [0, 0.22, 0.78, 1] : Array.from({ length: slices + 1 }, (_, k) => k / slices);
      for (let k = 0; k < cuts.length - 1; k++) {
        const t0 = cuts[k]!;
        const t1 = cuts[k + 1]!;
        // Round: the narrower end of each slice, so no corner pokes inward past the curve.
        const x0 = shape === "round" ? Math.min(innerX(shape, t0)!, innerX(shape, t1)!) : innerX(shape, (t0 + t1) / 2)!;
        const xi = Math.max(IN, x0);
        // Run 177 DUNGEON_GRAPH: skip side-band slices that sit past a jewel room's outer halfW (e.g. Fire Bridge).
        const jw = jewelHalfW(world, i);
        if (jw != null && xi >= jw - 0.4) continue;
        const outer = jw != null ? Math.min(HALL_HALF, jw) : HALL_HALF;
        const w = outer - xi;
        if (w < 0.5) continue;
        const z0 = a + t0 * L;
        const z1 = a + t1 * L;
        for (const s of [-1, 1]) out.push({ x: s * (xi + w / 2), z: (z0 + z1) / 2, w, d: z1 - z0 });
      }
    }
    // Solid set pieces out in the wide parts of rooms (so you can't walk through them).
    for (let i = 0; i < n; i++) {
      const [a, b] = roomSpan(i);
      const mid = (a + b) / 2;
      const shape = roomShape(world, i)!;
      if (world === "spire" && i < n - 1) for (const [x, z] of spireTowers(i)) out.push({ x, z, w: 7.4, d: 7.4 });
      if (world === "marsh" && shape !== "long")
        for (const s of [-1, 1]) out.push({ x: s * 38, z: mid + (hash(i * 13 + 7 + s) - 0.5) * (b - a) * 0.4, w: 5.4, d: 5.4 });
      if (world === "grove") for (const s of [-1, 1]) out.push({ x: s * 30, z: a + 6, w: 3.6, d: 3.6 });
    }
    // Brief 20 phase 9d: the hookshot nook's stone wings and back face (hookRoom.tsx), so it's entered through the fall.
    if (world === "marsh" && SWIRL_POOL_ON) {
      for (const s of [-1, 1]) out.push({ x: HOOK_CHEST.x + 0.75, z: HOOK_CHEST.z + s * (HOOK_FALL.w / 2 + 0.3), w: 3.2, d: 0.5 });
      out.push({ x: HOOK_CHEST.x + 2.3, z: HOOK_CHEST.z, w: 1.2, d: HOOK_FALL.w + 1.6 });
      // 9e: the stone face behind the Hook Crossing's heart chest
      out.push({ x: HEART_LEDGE.x1 - 0.5, z: HEART_CHEST.z, w: 1.0, d: HEART_FALL.w + 1.4 });
    }
  }
  const cut = cutWingDoors(world, out); // NUM-146: Seal Wing side doors through the style side bands
  STYLE_WALLS.set(world, cut);
  return cut;
}

// ---------- pieces ----------
type G = "box" | "cyl" | "cone" | "ico" | "torus" | "arch" | "barrel" | "dome" | "gearG" | "plane" | "pyr";
type Piece = { g: G; m: string; p: [number, number, number]; s: [number, number, number]; r?: [number, number, number] };
type Pal = Record<string, { c: string; e?: string; ei?: number; o?: number; ds?: boolean; tex?: "rings" | "fall" | "ripple" | "tiles" | "plank" }>;

const PAL: Partial<Record<WorldId, Pal>> = {
  marsh: { wood: { c: "#8a6238", tex: "plank" }, dark: { c: "#4a3420" }, water: { c: "#1e6a5e", e: "#0e4a40", ei: 0.5 }, reed: { c: "#5e9a36" }, rope: { c: "#b8a070" }, lamp: { c: "#ffd27a", e: "#ffb040", ei: 1.4 }, inlay: { c: "#5a3e22" }, far: { c: "#3a5a4e" } },
  fen: { stone: { c: "#a8946c" }, moss: { c: "#4c9e34" }, root: { c: "#4a3a28" }, slab: { c: "#b89e70" }, glow: { c: "#c8f8d0", e: "#8ae0a8", ei: 1.0 }, inlay: { c: "#e6d2a0" }, far: { c: "#4e7a4a" }, frame: { c: "#d8c49a" }, glass: { c: "#bfe8d4", e: "#9ad8c0", ei: 0.25, o: 0.3, ds: true }, pot: { c: "#b06a40" }, lily: { c: "#4a9a48" } },
  echo: { crystal: { c: "#c8a8f8", e: "#8a60e0", ei: 0.85 }, crystal2: { c: "#8ad0f0", e: "#40a0e0", ei: 0.8 }, rock: { c: "#3e3852", ds: true }, floor: { c: "#5a4a80", e: "#3a2860", ei: 0.5 }, inlay: { c: "#8a70d0", e: "#5a3aa0", ei: 0.5 } },
  // Run 252: Far Tower - slate stone, purple dark-magic crystals, a few gold ones (the light at the top).
  tower: { crystal: { c: "#a070e0", e: "#6a30c0", ei: 0.9 }, crystal2: { c: "#f0d070", e: "#c09030", ei: 0.7 }, rock: { c: "#3a3646", ds: true }, floor: { c: "#4a4258", e: "#2a2040", ei: 0.35 }, inlay: { c: "#7a5ab0", e: "#4a2a90", ei: 0.5 } },
  grave: { stone: { c: "#7e7a96", ds: true }, dark: { c: "#46425a" }, tomb: { c: "#9890a8" }, candle: { c: "#f4e0b0", e: "#ffcf70", ei: 1.3 }, iron: { c: "#2c2c32" }, glass: { c: "#8070c0", e: "#6a50c0", ei: 0.9 }, inlay: { c: "#3a3e4a" } },
  spire: { brass: { c: "#d8b060", e: "#5a4010", ei: 0.3 }, wood: { c: "#8a6040" }, stone: { c: "#8a8478", ds: true }, face: { c: "#f4ecd4", e: "#6a6450", ei: 0.4 }, iron: { c: "#3a3a40" }, inlay: { c: "#c8a050", e: "#4a3008", ei: 0.25 } },
  vault: { stone: { c: "#d0c4ac" }, gold: { c: "#e8b840", e: "#7a5410", ei: 0.5 }, dark: { c: "#6a5a48" }, panel: { c: "#8a2a2a", ds: true }, red: { c: "#9a2a2a" }, inlay: { c: "#e0b040", e: "#6a4808", ei: 0.35 } },
  crater: { iron: { c: "#3a3634" }, grate: { c: "#56504a" }, lava: { c: "#ff7a20", e: "#ff5a10", ei: 1.6 }, brick: { c: "#6a3a2a" }, glow: { c: "#ffb050", e: "#ff8020", ei: 1.2 }, rock: { c: "#2a1a14", ds: true }, fall: { c: "#ff8a30", e: "#ff6010", ei: 1.8, tex: "fall" }, inlay: { c: "#ff7a20", e: "#ff4a00", ei: 0.9 } },
  hollow: { bark: { c: "#6a4628" }, bark2: { c: "#83582f" }, ring: { c: "#c09060" }, leaf: { c: "#5a8a34" }, shroom: { c: "#f0d090", e: "#e0a040", ei: 0.9 }, vine: { c: "#3e6a2a" }, domeM: { c: "#ffffff", ds: true, tex: "rings" }, inlay: { c: "#c89a68" } },
  grove: { trunk: { c: "#5a4028" }, hedge: { c: "#3e6a2e" }, leaf: { c: "#5a9a3a" }, leaf2: { c: "#78b048" }, flower: { c: "#f0a0c0", e: "#a04060", ei: 0.3 }, stone: { c: "#9a9a84" }, inlay: { c: "#6a7a4a" }, far: { c: "#3a6a40" } },
  lake: { tile: { c: "#5aa0c0", tex: "tiles" }, deep: { c: "#2a6080" }, shell: { c: "#f0e0d0", e: "#806050", ei: 0.25 }, fall: { c: "#bfefff", e: "#60c0f0", ei: 0.9, o: 0.75, tex: "fall" }, surf: { c: "#9ad8f0", e: "#3a90c0", ei: 0.6, o: 0.55, ds: true, tex: "ripple" }, foam: { c: "#e8f8ff", e: "#a0d8f0", ei: 0.5 }, inlay: { c: "#f0e0b0" } },
  waste: { sand: { c: "#dca464" }, sand2: { c: "#c4804a" }, gold: { c: "#f0c040", e: "#a06810", ei: 0.6 }, blue: { c: "#2a5aa0" }, inlay: { c: "#8a5a2a" }, far: { c: "#d8b07a" } },
  ridge: { stone: { c: "#a8875a" }, dark: { c: "#6a5440" }, roof: { c: "#2c4a96" }, banner: { c: "#d42c2c" }, snow: { c: "#f4f8ff", e: "#8090a0", ei: 0.25 }, inlay: { c: "#8a6440" }, far: { c: "#7e98c4" } },
  // Brief 20 phase 11: jungle dressing for Sun Hollow (same walls; trunks, vines, ferns, shafts).
  cavern: { trunk: { c: "#5a4028" }, bark: { c: "#6a4628" }, leaf: { c: "#4a8a34" }, leaf2: { c: "#6aa848" }, vine: { c: "#3e6a2a" }, fern: { c: "#5a9a3a" }, moss: { c: "#3a6a28" }, shaft: { c: "#fff4c0", e: "#ffe080", ei: 0.9, o: 0.14, ds: true }, firefly: { c: "#e8ff9a", e: "#c8e060", ei: 1.4 }, inlay: { c: "#5a7a3a" }, far: { c: "#2a4a20" } },
};

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

type Ribbon = { m: string; pos: number[] };
type Gear = { m: string; p: [number, number, number]; s: number; yaw: number; speed: number };

function build(world: WorldId, base: Wall[]) {
  const P: Piece[] = [];
  const R = new Map<string, number[]>();
  const gears: Gear[] = [];
  const cfg = CFG[world]!;
  const box = (m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, r?: [number, number, number]) => P.push({ g: "box", m, p: [x, y, z], s: [sx, sy, sz], r });
  const cyl = (m: string, x: number, y: number, z: number, rad: number, h: number, r?: [number, number, number]) => P.push({ g: "cyl", m, p: [x, y, z], s: [rad * 2, h, rad * 2], r });
  const cone = (m: string, x: number, y: number, z: number, rad: number, h: number, r?: [number, number, number]) => P.push({ g: "cone", m, p: [x, y, z], s: [rad * 2, h, rad * 2], r });
  const pyr = (m: string, x: number, y: number, z: number, rad: number, h: number) => P.push({ g: "pyr", m, p: [x, y, z], s: [rad * 2, h, rad * 2] });
  const ico = (m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number) => P.push({ g: "ico", m, p: [x, y, z], s: [sx, sy, sz] });
  const torus = (m: string, x: number, y: number, z: number, rad: number, r?: [number, number, number]) => P.push({ g: "torus", m, p: [x, y, z], s: [rad, rad, rad], r });
  const arch = (m: string, x: number, y: number, z: number, rx: number, ry: number, deep: number) => P.push({ g: "arch", m, p: [x, y, z], s: [rx, ry, deep] });
  const plane = (m: string, x: number, y: number, z: number, w: number, h: number, r?: [number, number, number]) => P.push({ g: "plane", m, p: [x, y, z], s: [w, h, 1], r });
  const gear = (m: string, x: number, y: number, z: number, s: number, yaw = 0, speed = 0.3) => gears.push({ m, p: [x, y, z], s, yaw, speed });
  const rib = (m: string, q: number[]) => {
    let a = R.get(m);
    if (!a) R.set(m, (a = []));
    a.push(...q);
  };
  /** Vertical curved wall face through points (x,z) from y0 to y1. */
  const wallRibbon = (m: string, pts: [number, number][], y0: number, y1: number) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k]!;
      const [bx, bz] = pts[k + 1]!;
      rib(m, [ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az]);
    }
  };
  /** Flat strip on the floor along points, width w. */
  const pitWorld = world === "marsh" || world === "lake" || world === "fen";
  const floorStrip = (m: string, pts: [number, number][], w: number, y = 0.028) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k]!;
      const [bx, bz] = pts[k + 1]!;
      if (pitWorld && y < 0.05 && Math.abs((az + bz) / 2 + 18) < 8.9) continue;
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 1;
      const nx = (-dz / d) * (w / 2), nz = (dx / d) * (w / 2);
      rib(m, [ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz, ax + nx, y, az + nz]);
    }
  };

  // Brief 20 phase 11: jungle dressing only for Sun Hollow (same cavernWalls collision; no style walls).
  if (world === "cavern") {
    const n = dungeonRoomCount(world);
    for (let i = 0; i < n; i++) {
      const [a, b] = roomSpan(i);
      const L = b - a;
      const seed = i * 17 + 3;
      for (let k = 0; k < 3; k++) {
        const z = a + (k + 0.5) * (L / 3);
        for (const s of [-1, 1] as const) {
          const x = s * (28 + hash(seed + k + (s > 0 ? 1 : 0)) * 8);
          cyl("trunk", x, 7, z, 1.5 + hash(seed + k) * 0.5, 14);
          ico("leaf", x - s * 3, 15, z, 12, 5, 10);
          ico("leaf2", x - s * 7, 17, z + 2, 9, 4, 8);
          cyl("vine", x - s * 2.2, 9, z + 1.2, 0.06, 10);
          cyl("vine", x - s * 4.5, 8, z - 1.5, 0.05, 8);
        }
      }
      for (let k = 0; k < 8; k++) {
        const z = a + hash(seed + k * 5) * L;
        const s = k % 2 ? 1 : -1;
        cone("fern", s * (22.5 + hash(seed + k) * 2), 0.4, z, 0.45, 0.8);
        cone("moss", s * (23.2 + hash(seed + k * 2) * 1.5), 0.2, z + 0.6, 0.5, 0.35);
      }
      for (let k = 0; k < 3; k++) {
        const x = (hash(seed + k * 9) - 0.5) * 18;
        const z = a + hash(seed + k * 11) * L;
        plane("shaft", x, 6, z, 1.4, 12, [0.35, hash(seed + k) * 0.4, 0]);
      }
      for (let k = 0; k < 6; k++) {
        ico("firefly", (hash(seed + k * 13) - 0.5) * 20, 1.2 + hash(seed + k) * 3, a + hash(seed + k * 17) * L, 0.12, 0.12, 0.12);
      }
      // Run 177 DUNGEON_SIG: giant root arches that SPAN the walkway overhead (OoT Forest Temple feel).
      for (let k = 0; k < 2; k++) {
        const z = a + (0.28 + k * 0.44) * L;
        cyl("trunk", 0, 4.4, z, 0.75, 20, [0, 0, Math.PI / 2]); // thicker horizontal trunk across hall
        cyl("bark", 0, 3.6, z + 0.8, 0.35, 14, [0.4, 0, Math.PI / 2]); // secondary root
        cyl("vine", -6, 3.5, z + 0.6, 0.06, 5);
        cyl("vine", 5, 3.2, z - 0.5, 0.06, 4.5);
        ico("moss", -1 + k, 3.9, z, 1.6, 0.55, 1.1);
        ico("leaf", 0, 5.6, z, 5.5, 2.0, 4.0);
        ico("leaf2", 3, 5.2, z - 1, 4.0, 1.5, 3.0);
      }
      floorStrip("inlay", [[-8, a + 2], [-8, b - 2]], 0.5);
      floorStrip("inlay", [[8, a + 2], [8, b - 2]], 0.5);
      if (i < n - 1) {
        const fz = a + 0.7;
        for (const s of [-1, 1] as const) {
          cyl("bark", s * 5.8, 3.5, fz, 0.7, 7);
          for (let x = 10; x < 40; x += 4) ico(hash(x + i) > 0.5 ? "leaf" : "leaf2", s * x, 8.5, a, 2.8, 1.8, 2.4);
        }
        ico("leaf2", 0, 10, fz + 0.6, 10, 3, 4);
      }
    }
    {
      const z = roomZ(2);
      cyl("trunk", 0, 9, z - 10, 2.2, 18);
      ico("leaf", 0, 19, z - 10, 16, 7, 14);
      ico("leaf2", 4, 18, z - 6, 10, 4, 10);
      ico("leaf2", -5, 17, z - 14, 9, 4, 9);
    }
    const ribbons: { m: string; geo: THREE.BufferGeometry }[] = [];
    for (const [m, pos] of R) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      ribbons.push({ m, geo: g });
    }
    return { P, ribbons, gears };
  }

  const walls = styleWalls(world);
  const n = dungeonRoomCount(world);
  const wallMat: Record<string, string> = { fen: "glass", echo: "rock", tower: "rock", grave: "stone", spire: "stone", vault: "stone", crater: "brick", hollow: "bark", grove: "hedge", lake: "tile", waste: "sand", ridge: "stone", marsh: "wood" };
  const wm = wallMat[world]!;

  // ---- Base walls (outer x=±48, end walls, door walls), at this temple's own height. ----
  for (const w of base) {
    const isSide = w.d > w.w;
    const h = isSide ? cfg.outer : cfg.cross;
    if (h <= 0) continue;
    if (world === "marsh") continue; // the marsh draws palisades on its door walls below
    box(wm, w.x, h / 2, w.z, w.w, h, w.d);
    if (world === "ridge" && h < 6) for (let z = w.z - w.d / 2 + 1; z < w.z + w.d / 2; z += 2.4) box("stone", w.x, h + 0.55, z, w.w, 1.1, 1.2);
  }

  // ---- Shape walls in the side bands. Round rooms: smooth curved faces (collision boxes sit behind them). ----
  for (const w of walls) {
    const h = cfg.side;
    if (w.w < 3 || w.d < 3) continue; // pillars & set pieces handled below
    const xi = w.x - Math.sign(w.x) * (w.w / 2);
    if (world === "marsh") {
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
    // Round rooms draw a ribbon per room (below), so skip their slice boxes here.
    if (w.d < 64 / ROUND_SLICES + 0.5) continue;
    if (world === "crater") {
      box("brick", w.x, h / 2, w.z, w.w, h, w.d);
      box("lava", xi + Math.sign(w.x) * 1.4, 0.06, w.z, 1.8, 0.1, w.d - 0.4);
      box("iron", xi - Math.sign(w.x) * 0.15, 0.25, w.z, 0.3, 0.5, w.d);
      continue;
    }
    if (world === "hollow") {
      box("bark", w.x, h / 2, w.z, w.w, h, w.d);
      for (let z = w.z - w.d / 2 + 1; z < w.z + w.d / 2; z += 2.4) box("bark2", xi, h / 2, z, 0.5, h, 0.9, [0, 0, (hash(z) - 0.5) * 0.12]);
      continue;
    }
    // Tiered: the wall steps back in terraces (an amphitheatre), not one flat face.
    if (Math.abs(xi) > 29.5 && Math.abs(xi) < 30.5) {
      const s = Math.sign(w.x);
      for (let k = 0; k < 4; k++) {
        const x0 = 30 + k * 4.2;
        box(wm, s * (x0 + (HALL_HALF - x0) / 2), (1.6 * (k + 1)) / 2, w.z, HALL_HALF - x0, 1.6 * (k + 1), w.d);
        box("inlay" in (PAL[world] ?? {}) ? "inlay" : wm, s * (x0 + 0.15), 1.6 * (k + 1) + 0.08, w.z, 0.3, 0.16, w.d);
      }
      box(wm, s * (x0Last() + (HALL_HALF - x0Last()) / 2), h / 2, w.z, HALL_HALF - x0Last(), h, w.d);
      continue;
    }
    box(wm, w.x, h / 2, w.z, w.w, h, w.d);
  }
  function x0Last() {
    return 30 + 4 * 4.2;
  }

  // ---- Atrium pillars. ----
  for (const w of walls) {
    if (!(w.w < 3 && w.d < 3)) continue;
    if (Math.abs(Math.abs(w.x) - 26.2) > 0.01) continue;
    const ph = Math.min(cfg.side || 6, 12);
    if (world === "marsh") cyl("wood", w.x, 1.4, w.z, 0.45, 2.8);
    else if (world === "grave" || world === "fen" || world === "waste" || world === "ridge") {
      cyl(wm === "sand" ? "sand" : "stone", w.x, ph / 2, w.z, 0.75, ph);
      cyl(wm === "sand" ? "sand2" : "stone", w.x, 0.25, w.z, 1.0, 0.5);
      cyl(wm === "sand" ? "gold" : "stone", w.x, ph - 0.2, w.z, 0.95, 0.4);
    } else if (world === "vault") {
      box("stone", w.x, 6, w.z, 1.5, 12, 1.5);
      box("gold", w.x, 11.8, w.z, 1.8, 0.3, 1.8);
      box("gold", w.x, 0.2, w.z, 1.8, 0.3, 1.8);
    } else if (world === "echo" || world === "tower") cone(hash(w.z) > 0.5 ? "crystal" : "crystal2", w.x, 5, w.z, 1.0, 10);
    else if (world === "spire") cyl("brass", w.x, 8, w.z, 0.55, 16);
    else if (world === "grove") {
      cyl("trunk", w.x, 5, w.z, 0.8, 10);
      ico("leaf", w.x, 10, w.z, 5, 3, 5);
    } else if (world === "lake") {
      cyl("tile", w.x, 7, w.z, 0.8, 14);
      cyl("shell", w.x, 0.3, w.z, 1.1, 0.6);
    } else cyl(wm, w.x, 4, w.z, 0.8, 8);
  }

  // ---- Per room. ----
  for (let i = 0; i < n; i++) {
    const [a, b] = roomSpan(i);
    const L = b - a;
    const mid = (a + b) / 2;
    const shape = roomShape(world, i)!;
    const edge = (t: number) => innerX(shape, t) ?? 26.2;
    const seed = i * 13 + 7;
    const door = i < n - 1; // a real door wall at z = a
    const fz = a + 0.62; // front face of that wall (the side you walk up to)

    // Smooth round walls.
    if (shape === "round" && world !== "marsh") {
      for (const s of [-1, 1]) {
        const pts: [number, number][] = [];
        for (let k = 0; k <= 48; k++) {
          const t = k / 48;
          pts.push([s * innerX("round", t)!, a + t * L]);
        }
        wallRibbon(wm === "rock" || wm === "stone" || wm === "tile" ? wm : wm, pts, 0, cfg.side || 6);
        // A top rail & a foot band so the curve reads.
        floorStrip("inlay" in (PAL[world] ?? {}) ? "inlay" : wm, pts.map(([x, z]) => [x - s * 0.9, z] as [number, number]), 1.2, 0.03);
      }
    }

    // Floor inlays that spell the room shape under your feet.
    const im = "inlay";
    if (world !== "marsh") {
      if (shape === "round") {
        for (const r of [5, 11, 17]) {
          const pts: [number, number][] = [];
          for (let k = 0; k <= 64; k++) pts.push([Math.cos((k / 64) * Math.PI * 2) * r, mid + Math.sin((k / 64) * Math.PI * 2) * r * Math.min(1, (L / 2 - 2) / 18)]);
          floorStrip(im, pts, r === 17 ? 1.1 : 0.6);
        }
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          floorStrip(im, [[Math.cos(ang) * 5, mid + Math.sin(ang) * 5], [Math.cos(ang) * 17, mid + Math.sin(ang) * 17 * Math.min(1, (L / 2 - 2) / 18)]], 0.35);
        }
      } else if (shape === "long") {
        for (const s of [-1, 1]) floorStrip(im, [[s * 7, a + 1], [s * 7, b - 1]], 0.8);
        for (let z = a + 4; z < b - 2; z += 6) floorStrip(im, [[-7, z], [7, z]], 0.3);
      } else if (shape === "cross") {
        floorStrip(im, [[0, a + 1], [0, b - 1]], 6);
        floorStrip(im, [[-37, a + L * 0.5], [37, a + L * 0.5]], 6);
        floorStrip(im, [[-37, a + L * 0.22], [-37, a + L * 0.78]], 0.6);
        floorStrip(im, [[37, a + L * 0.22], [37, a + L * 0.78]], 0.6);
      } else if (shape === "tiered") {
        for (let k = 0; k < 4; k++) {
          const z0 = a + 2 + k * 1.6, z1 = b - 2 - k * 1.6;
          floorStrip(im, [[-28 + k * 2, z0], [28 - k * 2, z0]], 0.7);
          floorStrip(im, [[-28 + k * 2, z1], [28 - k * 2, z1]], 0.7);
        }
      } else if (shape === "atrium") {
        for (let x = -24; x <= 24.1; x += 8) floorStrip(im, [[x, a + 2], [x, b - 2]], 0.3);
        for (let z = a + 2; z <= b - 1.9; z += 8) floorStrip(im, [[-24, z], [24, z]], 0.3);
      }
    }

    if (world === "marsh") {
      // Boardwalk deck over dark water: planks across the walkway, stilts poking out of the water at the sides.
      // Run 43: no deck over the water pit (dungeonTraps PIT: z -18 ± 8.2): planks under its water read as a blue deck.
      // Brief 20 phase 9: rooms with a pool have it cut out of the deck and the dark water sheet (POOL_HOLES).
      const holes = POOL_HOLES.filter((h) => h.room === i);
      for (let z = a + 0.7; z < b - 0.3; z += 1.4) {
        if (Math.abs(z + 18) <= 8.9) continue;
        const half = edge((z - a) / L);
        // plank runs either side of any hole this row crosses
        const cuts = holes.filter((h) => Math.abs(z - h.z) < h.hz + 0.6).sort((p, q) => p.x - q.x);
        let x0 = -half;
        for (const h of cuts) {
          const x1 = Math.min(half, h.x - h.hx);
          if (x1 - x0 > 0.3) box("wood", (x0 + x1) / 2, 0.03, z, x1 - x0, 0.06, 1.2);
          x0 = Math.max(x0, h.x + h.hx);
        }
        if (half - x0 > 0.3) box("wood", (x0 + half) / 2, 0.03, z, half - x0, 0.06, 1.2);
      }
      {
        const W = HALL_HALF * 2 + 300;
        const hs = [...holes].sort((p, q) => q.z - p.z); // b (north) to a (south)
        let zTop = b;
        for (const h of hs) {
          const zN = h.z + h.hz, zS = h.z - h.hz;
          if (zTop - zN > 0.01) box("water", 0, 0.015, (zTop + zN) / 2, W, 0.02, zTop - zN);
          const lw = W / 2 + (h.x - h.hx), rw = W / 2 - (h.x + h.hx);
          box("water", -W / 2 + lw / 2, 0.015, h.z, lw, 0.02, 2 * h.hz);
          box("water", W / 2 - rw / 2, 0.015, h.z, rw, 0.02, 2 * h.hz);
          zTop = zS;
        }
        if (zTop - a > 0.01) box("water", 0, 0.015, (zTop + a) / 2, W, 0.02, zTop - a);
      }
      for (let k = 0; k < 6; k++) {
        const z = a + ((k + 0.5) / 6) * L;
        for (const s of [-1, 1]) {
          cyl("lamp", s * (edge((z - a) / L) - 0.4), 2.1, z, 0.16, 0.36);
          cyl("dark", s * (edge((z - a) / L) - 0.4), 1.0, z, 0.08, 2);
        }
      }
      // Run 177 DUNGEON_SIG: rope of hanging lanterns across the walkway + a beached canoe (OoT Water Temple feel).
      {
        const z = mid;
        box("rope", 0, 3.6, z, Math.min(edge(0.5), 22) * 2, 0.06, 0.06);
        for (let k = -3; k <= 3; k++) {
          cyl("rope", k * 2.4, 3.1, z, 0.03, 1.0);
          cyl("lamp", k * 2.4, 2.55, z, 0.18, 0.32);
        }
        // canoe beached in the side water (visual only; no collision)
        box("wood", 28, 0.35, z + L * 0.12, 1.4, 0.35, 4.2, [0, 0.2, 0.15]);
        box("wood", 28, 0.55, z + L * 0.12, 1.1, 0.2, 3.6);
        cone("reed", 28, 1.4, z + L * 0.12 + 1.5, 0.8, 1.2);
        box("wood", -29, 0.3, z - L * 0.1, 1.3, 0.3, 3.8, [0, -0.15, -0.1]);
      }
      // Round marsh rooms: a ring of stilts marks the deck's curve.
      if (shape === "round") for (let k = 0; k <= 24; k++) for (const s of [-1, 1]) cyl("dark", s * (innerX("round", k / 24)! - 0.3), 0.9, a + (k / 24) * L, 0.16, 1.8);
      if (shape !== "long") for (const s of [-1, 1]) {
        const z = mid + (hash(seed + s) - 0.5) * L * 0.4;
        const x = s * 38;
        for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) cyl("dark", x + dx, 1.2, z + dz, 0.18, 2.4);
        box("wood", x, 2.5, z, 5, 0.3, 5);
        box("wood", x, 3.9, z, 4.2, 2.6, 4.2);
        cone("reed", x, 6.0, z, 3.8, 1.8);
      }
      // Palisade door wall: sharpened logs, a timber gate frame with lanterns.
      if (door) {
        for (let x = -47.6; x <= 47.6; x += 0.95) {
          if (Math.abs(x) < 4.7) continue;
          const h = 5 + hash(x * 7 + i) * 1.4;
          cyl(hash(x + i) > 0.5 ? "wood" : "dark", x, h / 2, a, 0.44, h);
          cone("dark", x, h + 0.45, a, 0.44, 0.9);
        }
        for (const s of [-1, 1]) {
          cyl("wood", s * 4.9, 4.2, a, 0.55, 8.4);
          cyl("lamp", s * 3.6, 6.4, a + 0.6, 0.22, 0.5);
        }
        box("wood", 0, 8, a, 11.4, 0.7, 0.9);
        box("dark", 0, 9.1, a, 4, 1.2, 0.3);
      }
      // Far shore: tree silhouettes beyond the water.
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
        const x = s * (70 + hash(seed + k * 5 + s) * 50);
        const z = a + hash(seed * 3 + k + s) * L;
        cyl("far", x, 5, z, 0.8, 10);
        ico("far", x, 12, z, 9, 8, 9);
      }
    } else if (world === "fen") {
      // Run 126: Glass Swamp is a drowned glasshouse, not a second ruined swamp temple (it read like the Reed Crypt):
      // white-painted iron frames, pale glass walls over a low stone plinth, a pitched glass roof on iron ribs,
      // hanging planters and glowing lilies on the water. Airy daylight (STYLE_ATMOS / SKY fen).
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(Math.min(0.999, Math.max(0.001, t))) + 0.25);
          box("frame", x, cfg.side / 2, z, 0.28, cfg.side, 0.28);
          if (k < 8) {
            const zc = a + (t + 0.5 / 8) * L;
            const xc = s * (edge((k + 0.5) / 8) + 0.3);
            box("stone", xc, 0.6, zc, 0.6, 1.2, L / 8);
            box("glass", xc, 1.2 + (cfg.side - 1.2) / 2, zc, 0.1, cfg.side - 1.2, L / 8 - 0.3);
            box("frame", xc, 1.25, zc, 0.22, 0.14, L / 8);
            box("frame", xc, cfg.side * 0.62, zc, 0.16, 0.12, L / 8);
            if (k % 2 === 0) {
              // hanging planter off the frame
              cyl("root", xc - s * 0.9, cfg.side - 1.4, zc, 0.03, 2.2);
              cyl("pot", xc - s * 0.9, cfg.side - 2.7, zc, 0.42, 0.5);
              ico("moss", xc - s * 0.9, cfg.side - 2.3, zc, 0.9, 0.6, 0.9);
            }
          }
        }
      }
      for (let k = 0; k < 6; k++) {
        const x = (hash(seed + k) - 0.5) * 40, z = a + hash(seed * 2 + k) * L;
        cyl("lily", x, 0.07, z, 0.9 + hash(k) * 0.5, 0.06);
        cyl("glow", x + 0.3, 0.18, z - 0.2, 0.16, 0.22);
      }
      // Pitched glass roof on iron ribs: eaves on the outer walls, ridge over the walkway.
      const eave = cfg.side, ridge = cfg.top + 4, run = HALL_HALF, ang = Math.atan2(ridge - eave, run), slope = Math.hypot(run, ridge - eave);
      for (const s of [-1, 1]) {
        box("glass", (s * run) / 2, (eave + ridge) / 2, mid, slope, 0.12, L, [0, 0, -s * ang]);
        for (let z = a + 2; z < b; z += 4) box("frame", (s * run) / 2, (eave + ridge) / 2 - 0.15, z, slope, 0.22, 0.22, [0, 0, -s * ang]);
      }
      box("frame", 0, ridge + 0.05, mid, 0.5, 0.4, L);
      if (door) {
        // Door wall: glass bays between white mullions on a stone plinth, and an iron arch frame over the door.
        for (let x = -46.5; x <= 46.5; x += 3.1) {
          if (Math.abs(x) < 5) continue;
          box("stone", x, 0.7, a, 3.1, 1.4, 1.2);
          box("glass", x, 1.4 + (cfg.cross - 1.4) / 2, a, 3.0, cfg.cross - 1.4, 0.12);
          box("frame", x + 1.55, cfg.cross / 2, a, 0.24, cfg.cross, 0.3);
        }
        box("frame", 0, cfg.cross + 0.1, a, 96, 0.3, 0.34);
        for (const s of [-1, 1]) box("frame", s * 5.2, 4.5, fz, 0.6, 9, 0.6);
        arch("frame", 0, 9, fz, 5.4, 4, 26);
        box("glass", 0, 11, a, 9.6, 3.6, 0.12);
      }
    } else if (world === "echo" || world === "tower") {
      for (let k = 0; k < 10; k++) {
        const t = (k + 0.5) / 10;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) + 0.6);
          const h = 8 + hash(seed + k + s) * 12;
          cone(k % 2 ? "crystal" : "crystal2", x, h / 2, z, 1.4, h, [0, 0, -s * 0.12]);
          cone("crystal", x + s * 1.2, 1.6, z + 1.1, 0.5, 3.2, [0, 0, -s * 0.3]);
        }
      }
      box("floor", 0, 0.02, mid, 2.4, 0.04, L - 1);
      // High crystal ceiling: great shards hanging out of the dark.
      box("rock", 0, cfg.top, mid, HALL_HALF * 2, 0.6, L);
      for (let k = 0; k < 9; k++) cone(k % 2 ? "crystal" : "crystal2", (hash(seed + k) - 0.5) * 70, cfg.top - 4, a + hash(seed * 5 + k) * L, 1.5 + hash(k) * 1.5, 8 + hash(k + 3) * 6, [Math.PI, 0, 0]);
      if (door) {
        for (const s of [-1, 1]) {
          // Leaning back against the wall so nothing juts over the floor near the door.
          cone("crystal", s * 7.6, 8, fz + 0.5, 1.6, 16, [-0.06, 0, -s * 0.16]);
          cone("crystal2", s * 11, 6.5, fz + 0.5, 1.2, 13, [-0.06, 0, -s * 0.28]);
          cone("crystal", s * 14.5, 5, fz + 0.4, 0.9, 10, [-0.06, 0, -s * 0.36]);
          for (const x of [22, 31, 40]) cone(x === 31 ? "crystal" : "crystal2", s * x, 9, fz + 0.5, 1.4, 18, [-0.05, 0, s * 0.06]);
        }
        for (let k = 0; k <= 8; k++) {
          const ang = (k / 8) * Math.PI;
          cone(k % 2 ? "crystal2" : "crystal", Math.cos(ang) * 6, 6 + Math.sin(ang) * 6, fz + 0.6, 0.6, 3, [0, 0, ang - Math.PI / 2]);
        }
      }
    } else if (world === "grave") {
      for (let z = a + 6; z < b - 4; z += 12) {
        const x = Math.min(edge((z - a) / L), 30) - 0.6;
        for (const s of [-1, 1]) {
          cyl("stone", s * x, 4, z, 0.7, 8);
          cyl("tomb", s * x, 0.25, z, 0.95, 0.5);
        }
        arch("stone", 0, 8, z, x, 6.4, 14);
      }
      // Barrel vault over the nave.
      P.push({ g: "barrel", m: "stone", p: [0, 8, mid], s: [Math.min(edge(0.5), 30) + 0.2, L, 6.6], r: [Math.PI / 2, 0, 0] });
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4;
        for (const s of [-1, 1]) {
          const x = s * (Math.min(edge(t), 40) + 1.6);
          const z = a + t * L;
          box("tomb", x, 0.45, z, 1.4, 0.9, 2.6);
          box("stone", x, 0.95, z, 1.6, 0.14, 2.8);
          cyl("candle", x, 1.15, z + 1.6, 0.06, 0.3);
        }
      }
      if (door) {
        // Gothic portal and a rose window.
        for (const s of [-1, 1]) cyl("stone", s * 5.2, 3.8, fz + 0.3, 0.55, 7.6);
        arch("dark", 0, 7.6, fz + 0.3, 5.2, 3.4, 20);
        torus("stone", 0, 12, fz + 0.2, 2.6);
        P.push({ g: "cyl", m: "glass", p: [0, 12, fz + 0.1], s: [5.0, 0.1, 5.0], r: [Math.PI / 2, 0, 0] });
        for (let k = 0; k < 8; k++) box("iron", 0, 12, fz + 0.25, 0.14, 5, 0.1, [0, 0, (k * Math.PI) / 8]);
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
          const x = s * (14 + k * 10);
          box("glass", x, 6, fz + 0.1, 2.2, 6, 0.1);
          arch("stone", x, 9, fz + 0.15, 1.1, 1.2, 4);
        }
      }
    } else if (world === "spire") {
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) - 0.3);
          gear("brass", x, 4 + hash(k + s + seed) * 10, z, 1.6 + hash(seed + k + s) * 2.2, s * Math.PI / 2, (k % 2 ? 1 : -1) * 0.35);
        }
      }
      // A tall shaft: beams across at every level, fading up into the dark.
      for (const y of [14, 22, 30, 38]) for (let z = a + 8; z < b - 4; z += 16) box("wood", 0, y, z, HALL_HALF * 2, 0.7, 0.9);
      box("iron", 0, cfg.top, mid, HALL_HALF * 2, 0.5, L);
      if (door) {
        // Spiral stair towers either side of the far door, climbing out of sight.
        for (const [cx, cz] of spireTowers(i)) {
          cyl("iron", cx, cfg.top / 2, cz, 0.45, cfg.top);
          for (let k = 0; k < 80; k++) {
            const ang = k * 0.5 + (cx > 0 ? Math.PI : 0);
            box("wood", cx + Math.cos(ang) * 1.9, 0.4 + k * 0.5, cz + Math.sin(ang) * 1.9, 3.2, 0.2, 1.1, [0, -ang, 0]);
            if (k % 2 === 0) cyl("iron", cx + Math.cos(ang) * 3.4, 1.0 + k * 0.5, cz + Math.sin(ang) * 3.4, 0.05, 1.2);
          }
        }
        // Giant clock face over the door, with big turning gears.
        P.push({ g: "cyl", m: "face", p: [0, 15, fz + 0.15], s: [12, 0.3, 12], r: [Math.PI / 2, 0, 0] });
        torus("brass", 0, 15, fz + 0.35, 6.1);
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          box("iron", Math.cos(ang) * 5.1, 15 + Math.sin(ang) * 5.1, fz + 0.35, 0.3, 1.0, 0.1, [0, 0, ang + Math.PI / 2]);
        }
        box("iron", 0, 16.6, fz + 0.45, 0.35, 3.4, 0.1, [0, 0, -0.3 * i]);
        box("iron", 0, 15, fz + 0.5, 0.25, 4.8, 0.1, [0, 0, 1.1 + 0.9 * i]);
        gear("brass", -11, 9, fz + 0.4, 4.6, 0, 0.22);
        gear("brass", -17.4, 15.5, fz + 0.5, 2.8, 0, -0.36);
        gear("brass", 11, 22, fz + 0.4, 4.0, 0, -0.25);
        gear("iron", 18, 10, fz + 0.5, 3.2, 0, 0.3);
        gear("brass", 6, 30, fz + 0.4, 3.0, 0, 0.4);
        gear("iron", -8, 34, fz + 0.4, 5.0, 0, -0.18);
      }
    } else if (world === "vault") {
      for (let k = 0; k < 8; k++) {
        const t = (k + 0.5) / 8;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (edge(t) - 0.2);
          box("stone", x, 6, z, 1.2, 12, 1.2);
          box("gold", x, 11.6, z, 1.5, 0.3, 1.5);
          box("gold", x, 0.15, z, 1.5, 0.3, 1.5);
        }
      }
      box("red", 0, 0.025, mid, 5, 0.05, L - 1);
      for (const s of [-1, 1]) box("gold", s * 2.6, 0.03, mid, 0.25, 0.06, L - 1);
      // Coffered ceiling: deep red panels in a gold grid.
      box("panel", 0, cfg.top + 0.4, mid, HALL_HALF * 2, 0.2, L);
      for (let x = -46; x <= 46; x += 6) box("gold", x, cfg.top - 0.1, mid, 0.5, 0.8, L);
      for (let z = a + 3; z < b; z += 6) box("gold", 0, cfg.top - 0.1, z, HALL_HALF * 2, 0.8, 0.5);
      if (door) {
        for (const s of [-1, 1]) {
          box("gold", s * 5, 4, fz + 0.2, 0.9, 8, 0.6);
          for (const x of [10, 18, 30, 40]) {
            box("red", s * x, 7.5, fz + 0.1, 2.4, 6, 0.08);
            box("gold", s * x, 10.6, fz + 0.15, 2.8, 0.3, 0.2);
            pyr("gold", s * x, 4.2, fz + 0.15, 0.5, 0.8);
          }
        }
        box("gold", 0, 8.2, fz + 0.2, 11, 0.9, 0.6);
        pyr("gold", 0, 9.6, fz + 0.3, 1.4, 1.8);
      }
    } else if (world === "crater") {
      for (let k = 0; k < 3; k++) {
        const z = a + ((k + 0.5) / 3) * L;
        box("lava", 0, 0.012, z, 2 * Math.min(edge((z - a) / L), 40), 0.02, 2.2);
        for (let x = -Math.min(edge(0.5), 40) + 1; x < Math.min(edge(0.5), 40); x += 1.2) box("grate", x, 0.05, z, 0.18, 0.08, 2.4);
        box("grate", 0, 0.05, z - 1.1, 2 * Math.min(edge(0.5), 40), 0.08, 0.2);
        box("grate", 0, 0.05, z + 1.1, 2 * Math.min(edge(0.5), 40), 0.08, 0.2);
      }
      for (const s of [-1, 1]) {
        const x = s * (Math.min(edge(0.5), 40) + 4);
        cyl("iron", x, cfg.top / 2, mid, 1.2, cfg.top);
        cyl("glow", x, 1.2, mid, 1.3, 0.6);
        box("iron", s * (Math.min(edge(0.3), 40) + 2), 0.8, a + L * 0.3, 1.4, 0.7, 0.8);
      }
      // Run 177 DUNGEON_SIG: side-band forge anvil + hanging chain curtain overhead (OoT Fire Temple feel).
      {
        const z = mid;
        for (const s of [-1, 1] as const) {
          const x = s * 27.5; // side band — gameplay walkway stays clear
          box("iron", x, 0.55, z, 2.2, 1.1, 1.8); // anvil base
          box("iron", x, 1.25, z, 3.0, 0.35, 1.3); // anvil top
          box("lava", x, 0.08, z, 3.4, 0.12, 2.4); // molten pool
          cyl("glow", x - s * 1.6, 1.55, z, 0.4, 0.55);
          box("iron", x - s * 2.4, 1.8, z + 1.2, 0.7, 2.2, 0.7); // bellows post
        }
        // hanging chains across the vault (clearance ~2.0 m under the weights) — two rows so they read from the door
        for (const dz of [-L * 0.18, L * 0.12] as const) {
          for (let k = -6; k <= 6; k++) {
            if (Math.abs(k) <= 1) continue;
            cyl("iron", k * 1.25, 4.0, z + dz, 0.055, 3.6);
            cyl("iron", k * 1.25, 2.15, z + dz, 0.11, 0.3);
          }
        }
        // glowing forge basin in the walkway midline (flat, no collision) so Fire Temple reads instantly
        box("lava", 0, 0.04, z, 4.5, 0.08, 3.2);
        box("grate", 0, 0.1, z, 5.0, 0.06, 3.6);
      }
      // Rock vault with hanging spikes.
      box("rock", 0, cfg.top, mid, HALL_HALF * 2, 0.8, L);
      for (let k = 0; k < 14; k++) cone("rock", (hash(seed + k) - 0.5) * 90, cfg.top - 2, a + hash(seed * 7 + k) * L, 1 + hash(k) * 1.6, 3 + hash(k + 2) * 4, [Math.PI, 0, 0]);
      if (door) {
        // Forge gate: iron frame, lava falls pouring down the wall.
        for (const s of [-1, 1]) {
          box("iron", s * 5, 4.5, fz + 0.3, 1, 9, 0.8);
          for (const x of [8, 17, 32]) {
            plane("fall", s * x, cfg.cross / 2, fz + 0.1, 2.2, cfg.cross);
            box("lava", s * x, 0.05, fz + 0.75, 2.8, 0.1, 1.3);
          }
        }
        box("iron", 0, 9.2, fz + 0.3, 11, 1, 0.8);
        for (let k = -2; k <= 2; k++) cone("iron", k * 2, 10.4, fz + 0.3, 0.3, 1.2);
      }
    } else if (world === "hollow") {
      for (let r = 4; r < 22; r += 4.5) torus("ring", 0, 0.03, mid, r, [Math.PI / 2, 0, 0]);
      for (let z = a + 7; z < b - 4; z += 14) {
        const x = Math.min(edge((z - a) / L), 30);
        for (const s of [-1, 1]) cyl("bark2", s * (x - 2), 5, z, 0.8, 11, [0, 0, s * 0.35]);
      }
      for (let k = 0; k < 10; k++) {
        const t = (k + 0.5) / 10;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (Math.min(edge(t), 40) - 0.1);
          box("shroom", x, 2 + hash(seed + k + s) * 5, z, 1.4, 0.16, 1.0);
          cyl("vine", x - s * 1.2, 12, z + 1, 0.05, 8);
        }
      }
      // Growth-ring dome.
      P.push({ g: "dome", m: "domeM", p: [0, cfg.side - 0.5, mid], s: [HALL_HALF + 2, cfg.top - cfg.side, L / 2 + 6] });
      if (door) {
        for (let k = 0; k < 3; k++) arch(k % 2 ? "bark2" : "bark", 0, 6.5, fz + 0.4 + k * 0.3, 5.2 + k * 1.3, 4 + k * 1.2, 22 + k * 6);
        for (const s of [-1, 1]) {
          cyl("bark2", s * 5.6, 3.3, fz + 0.4, 0.7, 6.6, [0, 0, s * 0.08]);
          for (let k = 0; k < 4; k++) box("shroom", s * (10 + k * 7), 3 + hash(k + i) * 6, fz + 0.5, 2.2, 0.2, 1.2);
        }
      }
    } else if (world === "grove") {
      // Forest temple: huge trunks, a leafy canopy with sky between, hedge walls with flowers.
      for (let k = 0; k < 4; k++) {
        const z = a + (k + 0.5) * (L / 4);
        for (const s of [-1, 1]) {
          const x = s * (Math.min(edge((z - a) / L), 40) + 2.2);
          cyl("trunk", x, 9, z, 1.4, 18);
          ico("leaf", x - s * 4, 18, z, 16, 6, 12);
          ico("leaf2", x - s * 9, 20, z + 4, 12, 4, 10);
        }
      }
      for (let k = 0; k < 7; k++) ico(k % 2 ? "leaf" : "leaf2", (hash(seed + k) - 0.5) * 30, 19 + hash(k) * 3, a + hash(seed * 3 + k) * L, 9, 3, 9);
      for (let k = 0; k < 10; k++) ico("flower", (k % 2 ? 1 : -1) * (23.5 + hash(seed + k * 2) * 6), 0.3, a + hash(seed + k * 7) * L, 0.6, 0.4, 0.6);
      for (const w of walls) if (w.w > 3 && w.d > 3 && Math.abs(w.z - mid) < L / 2) for (let z = w.z - w.d / 2 + 1.5; z < w.z + w.d / 2; z += 3) ico(hash(z) > 0.5 ? "leaf" : "leaf2", w.x - Math.sign(w.x) * (w.w / 2), cfg.side + 0.4, z, 2.6, 1.8, 2.6);
      for (const s of [-1, 1]) {
        cyl("trunk", s * 30, 10, a + 6, 1.7, 20);
        ico("leaf", s * 30, 20, a + 6, 14, 6, 14);
      }
      if (door) {
        for (const s of [-1, 1]) {
          cyl("trunk", s * 6.3, 7, fz + 0.5, 1.2, 14, [0, 0, -s * 0.08]);
          for (let x = 9; x < 47; x += 3) ico(hash(x + i) > 0.5 ? "leaf" : "leaf2", s * x, cfg.cross + 0.6, a, 3.4, 2.2, 3);
        }
        ico("leaf2", 0, 14, fz + 1, 16, 4, 6);
        box("stone", 0, 7.4, fz + 0.4, 10, 0.8, 0.8);
      }
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
        const x = s * (60 + hash(seed + k * 3 + s) * 60);
        ico("far", x, 14, a + hash(seed + k + s * 2) * L, 18, 14, 18);
      }
    } else if (world === "lake") {
      // Sunken water temple: tiled walls, waterfalls, shell arches, the lake surface overhead.
      plane("surf", 0, cfg.top, mid, HALL_HALF * 2, L, [Math.PI / 2, 0, 0]);
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4;
        const z = a + t * L;
        for (const s of [-1, 1]) {
          const x = s * (Math.min(edge(t), 40) - 0.15);
          plane("fall", x, cfg.side / 2, z, 2.4, cfg.side, [0, -s * Math.PI / 2, 0]);
          box("foam", x - s * 1, 0.12, z, 2, 0.24, 3);
        }
      }
      if (door) {
        for (const s of [-1, 1]) for (const x of [9, 20, 34]) {
          plane("fall", s * x, cfg.cross / 2, fz + 0.12, 3, cfg.cross);
          box("foam", s * x, 0.06, fz + 0.8, 3.6, 0.12, 1.2);
        }
        for (let k = 0; k < 2; k++) arch("shell", 0, 7, fz + 0.3 + k * 0.3, 5.2 + k * 1.2, 4 + k, 24);
        for (const s of [-1, 1]) cyl("shell", s * 5.4, 3.5, fz + 0.4, 0.6, 7);
        ico("shell", 0, 12, fz + 0.4, 2.6, 2, 0.6);
      }
    } else if (world === "waste") {
      // Sun temple: sandstone, stepped pyramid tops, obelisks, a sun disc; open sky over dunes.
      for (const w of walls) if (w.w > 3 && w.d > 3 && Math.abs(w.z - mid) < L / 2) {
        const xi = w.x - Math.sign(w.x) * (w.w / 2);
        box("blue", xi - Math.sign(w.x) * 0.05, cfg.side - 1.2, w.z, 0.1, 0.6, w.d);
        box("sand2", xi + Math.sign(w.x) * 0.5, cfg.side + 0.3, w.z, 1.4, 0.6, w.d);
      }
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
        const z = a + (k + 0.5) * (L / 3);
        const x = s * (Math.min(edge((z - a) / L), 40) + 3);
        box("sand2", x, 5, z, 1.6, 10, 1.6);
        pyr("gold", x, 10.6, z, 1.15, 1.4);
      }
      if (door) {
        for (let k = 0; k < 5; k++) box(k % 2 ? "sand2" : "sand", 0, cfg.cross + 0.9 + k * 1.8, a, 34 - k * 6.4, 1.8, 1.4);
        P.push({ g: "cyl", m: "gold", p: [0, 13.4, fz + 0.5], s: [5.2, 0.3, 5.2], r: [Math.PI / 2, 0, 0] });
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          box("gold", Math.cos(ang) * 3.7, 13.4 + Math.sin(ang) * 3.7, fz + 0.4, 0.3, 1.5, 0.15, [0, 0, ang + Math.PI / 2]);
        }
        for (const s of [-1, 1]) {
          box("sand2", s * 5.2, 4, fz + 0.3, 1.2, 8, 0.8);
          box("sand", s * 11, 6, fz + 0.8, 1.4, 12, 1.4);
          pyr("gold", s * 11, 12.7, fz + 0.8, 1.0, 1.4);
          for (const x of [18, 28, 38]) box("blue", s * x, 4.4, fz + 0.05, 3, 0.5, 0.08);
        }
        box("sand2", 0, 8.4, fz + 0.3, 11.6, 0.8, 0.8);
      }
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
        const x = s * (70 + hash(seed + k * 3 + s) * 70);
        ico("far", x, 0, a + hash(seed + k + s * 2) * L, 60, 14, 30);
      }
    } else if (world === "ridge") {
      // Wind temple on a peak: low battlements with sky beyond, gate towers, banners, snowy peaks far off.
      if (door) {
        for (const s of [-1, 1]) {
          cyl("stone", s * 7.4, 6.5, a, 2.4, 13);
          cone("roof", s * 7.4, 14.6, a, 3.0, 3.4);
          for (let x = 11; x < 47; x += 2.4) box("stone", s * x, cfg.cross + 0.55, a, 1.2, 1.1, 1.4);
          for (const x of [16, 28, 40]) {
            cyl("dark", s * x, 6, fz + 0.6, 0.1, 12);
            box("banner", s * x + s * 1.1, 9.6, fz + 0.6, 2.2, 4.4, 0.06);
          }
        }
        box("stone", 0, 8.2, a, 12, 2, 1.4);
      }
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
        const x = s * (90 + hash(seed + k * 3 + s) * 80);
        const z = a + hash(seed + k + s * 2) * L;
        const h = 40 + hash(seed + k) * 40;
        cone("far", x, h / 2 - 20, z, 26 + hash(k) * 10, h);
        cone("snow", x, h - 20 - h * 0.12, z, (26 + hash(k) * 10) * 0.3, h * 0.3);
      }
    }
  }

  // Merge ribbons by material.
  const ribbons: { m: string; geo: THREE.BufferGeometry }[] = [];
  for (const [m, pos] of R) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    ribbons.push({ m, geo: g });
  }
  return { P, ribbons, gears };
}

function gearGeometry() {
  const sh = new THREE.Shape();
  const T = 14;
  for (let k = 0; k < T * 4; k++) {
    const ang = (k / (T * 4)) * Math.PI * 2;
    const r = k % 4 === 0 || k % 4 === 1 ? 1 : 0.84;
    if (k === 0) sh.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else sh.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  sh.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.22, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  for (let k = 0; k < 5; k++) {
    const h = new THREE.Path();
    const c = (k / 5) * Math.PI * 2;
    h.absarc(Math.cos(c) * 0.55, Math.sin(c) * 0.55, 0.16, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -0.11);
  return g;
}

function domeGeometry() {
  const g = new THREE.SphereGeometry(1, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  // Planar UVs from above, so a radial ring texture reads as tree rings.
  const p = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) * 0.5 + 0.5, p.getZ(k) * 0.5 + 0.5);
  uv.needsUpdate = true;
  return g;
}

const GEO: Record<G, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  pyr: new THREE.ConeGeometry(0.5, 1, 4),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(1, 0.06, 4, 32),
  arch: new THREE.TorusGeometry(1, 0.05, 5, 24, Math.PI),
  barrel: new THREE.CylinderGeometry(1, 1, 1, 28, 1, true, Math.PI / 2, Math.PI),
  dome: domeGeometry(),
  gearG: gearGeometry(),
  plane: new THREE.PlaneGeometry(1, 1),
};

function canvasTex(kind: "rings" | "fall" | "ripple" | "tiles" | "plank"): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  if (kind === "rings") {
    x.fillStyle = "#8a5a30";
    x.fillRect(0, 0, 256, 256);
    for (let r = 128; r > 0; r -= 5 + (r % 3)) {
      x.beginPath();
      x.arc(128 + Math.sin(r) * 2, 128 + Math.cos(r * 1.3) * 2, r, 0, Math.PI * 2);
      x.strokeStyle = r % 2 ? "#5a3418" : "#b07a48";
      x.lineWidth = 2 + (r % 4);
      x.stroke();
    }
    x.fillStyle = "#4a2810";
    x.beginPath();
    x.arc(128, 128, 10, 0, Math.PI * 2);
    x.fill();
  } else if (kind === "fall") {
    for (let k = 0; k < 256; k += 2) {
      x.fillStyle = `rgba(255,255,255,${0.45 + 0.55 * Math.abs(Math.sin(k * 0.37) * Math.cos(k * 0.11))})`;
      x.fillRect(k, 0, 2, 256);
    }
    for (let k = 0; k < 60; k++) {
      x.fillStyle = "rgba(255,255,255,0.9)";
      x.fillRect((k * 53) % 256, (k * 97) % 256, 2, 24);
    }
  } else if (kind === "ripple") {
    x.fillStyle = "#808080";
    x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 40; k++) {
      x.strokeStyle = `rgba(255,255,255,${0.2 + (k % 3) * 0.15})`;
      x.lineWidth = 3;
      x.beginPath();
      x.ellipse((k * 71) % 256, (k * 113) % 256, 18 + (k % 5) * 6, 8 + (k % 4) * 3, 0, 0, Math.PI * 2);
      x.stroke();
    }
  } else if (kind === "tiles") {
    x.fillStyle = "#d8e8f0";
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      x.fillStyle = (i + j) % 3 === 0 ? "#b8d8e8" : (i * j) % 5 === 1 ? "#f0f8ff" : "#c8e0ec";
      x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
    }
  } else {
    x.fillStyle = "#c8a070";
    x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 256; k += 32) {
      x.fillStyle = "#7a5432";
      x.fillRect(0, k, 256, 3);
      for (let j = 0; j < 6; j++) {
        x.fillStyle = "rgba(90,60,30,0.25)";
        x.fillRect(0, k + 6 + j * 4, 256, 1);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (kind === "tiles") t.repeat.set(4, 4);
  if (kind === "ripple") t.repeat.set(6, 4);
  if (kind === "fall") t.repeat.set(1, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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

/** Turning gears: one InstancedMesh per material, matrices rotated each frame (only ~40-90 per temple). */
function Gears({ mat, list }: { mat: THREE.Material; list: Gear[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    list.forEach((g, i) => {
      o.position.set(...g.p);
      o.rotation.set(0, g.yaw, t * g.speed, "YXZ");
      o.scale.set(g.s, g.s, g.s * 1.6);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.gearG, mat, list.length]} frustumCulled={false} />;
}

/** Open-sky temples: a gradient dome that rides with the camera (no fog), so the roof is really gone. */
function SkyDome({ colors }: { colors: [string, string] }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(420, 24, 12);
    const top = new THREE.Color(colors[0]);
    const hor = new THREE.Color(colors[1]);
    const p = g.attributes.position!;
    const col: number[] = [];
    const c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const h = Math.max(0, p.getY(k) / 420);
      c.copy(hor).lerp(top, Math.pow(h, 0.6));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [colors]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }), []);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.position.set(camera.position.x, 0, camera.position.z);
  });
  return <mesh ref={ref} geometry={geo} material={mat} renderOrder={-10} frustumCulled={false} />;
}

export function DungeonStyle({ worldId, base }: { worldId: WorldId; base: Wall[] }) {
  const pal = PAL[worldId];
  const built = useMemo(() => (pal ? build(worldId, base) : null), [worldId, pal, base]);
  const groups = useMemo(() => {
    if (!built) return [];
    const by = new Map<string, Piece[]>();
    for (const p of built.P) {
      const k = `${p.g}|${p.m}`;
      let a = by.get(k);
      if (!a) by.set(k, (a = []));
      a.push(p);
    }
    return [...by.entries()];
  }, [built]);
  const gearGroups = useMemo(() => {
    const by = new Map<string, Gear[]>();
    for (const g of built?.gears ?? []) {
      let a = by.get(g.m);
      if (!a) by.set(g.m, (a = []));
      a.push(g);
    }
    return [...by.entries()];
  }, [built]);
  const mats = useMemo(() => {
    const out: Record<string, THREE.MeshLambertMaterial> = {};
    if (pal)
      for (const [k, v] of Object.entries(pal)) {
        const map = v.tex ? canvasTex(v.tex) : null;
        out[k] = new THREE.MeshLambertMaterial({
          color: v.c,
          emissive: v.e ?? "#000000",
          emissiveIntensity: v.ei ?? 0,
          map,
          emissiveMap: v.tex === "fall" || v.tex === "ripple" ? map : null,
          transparent: v.o !== undefined,
          opacity: v.o ?? 1,
          depthWrite: v.o === undefined,
          side: v.ds ? THREE.DoubleSide : THREE.FrontSide,
        });
      }
    if (out.inlay) out.inlay.side = THREE.DoubleSide;
    return out;
  }, [pal]);
  // Living light: lava, crystals, lamps and fungus breathe; waterfalls and lava falls pour; the lake ripples.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (const k of ["lava", "glow", "crystal", "crystal2", "lamp", "shroom", "candle", "glass", "firefly", "shaft"]) {
      const m = mats[k];
      const base0 = pal?.[k]?.ei;
      if (m && base0) m.emissiveIntensity = base0 * (0.85 + Math.sin(t * (k === "lava" ? 1.3 : 2.1) + k.length) * 0.15);
    }
    const f = mats.fall?.map;
    if (f) f.offset.y = (t * 0.9) % 1;
    const s = mats.surf?.map;
    if (s) {
      s.offset.x = Math.sin(t * 0.2) * 0.05;
      s.offset.y = (t * 0.02) % 1;
    }
  });
  if (!pal || !built) return null;
  const sky = SKY[worldId];
  return (
    <group>
      {sky ? <SkyDome colors={sky} /> : null}
      {groups.map(([k, pieces]) => {
        const [g, m] = k.split("|") as [G, string];
        return <Batch key={k} g={g} mat={mats[m]!} pieces={pieces} />;
      })}
      {built.ribbons.map((r) => (
        <mesh key={`rib-${r.m}`} geometry={r.geo} material={mats[r.m]!} receiveShadow />
      ))}
      {gearGroups.map(([m, list]) => (
        <Gears key={`gear-${m}`} mat={mats[m]!} list={list} />
      ))}
    </group>
  );
}

/** Ambient boost for open-sky temples (DungeonShell's own ambient light). */
export function styleAmbient(world: WorldId): number | undefined {
  return STYLE_ATMOS[world]?.amb;
}
