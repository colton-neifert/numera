/**
 * Run 177 FIDELITY pass, part 9: Lanternwisp (Poe card: a glowing pale sheet-ghost with hollow black eyes and a
 * wailing mouth, tapering into a curled wisp) and Stonesentry (Armos card: a mossy brick shrine-block with a carved
 * glaring stone face set in a recessed window). Same part names / pivots as the batch models.
 */
import * as THREE from "three";
import { blob, merge, paint, surf } from "./foeGeo";
import { sculpt, ell, cone, box, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- Lanternwisp (sheet: Poe)
const GHOST_PBR = [0.35, 0, 0.32] as const; // soft self-glow: still shaded, but it lights up the dark

export function lanternwispFid(): ModelDef {
  // WISP_FID4: Poe card — pale floating sheet + left S-curl. Pose zeros body.y, so float height is baked into mesh.
  const pale = "#a8c0fc", mid = "#7898f0", blue = "#5080f0", deep = "#3060e0", tip = "#80c0ff", glowC = "#d8ecff";
  const body = sculpt([
    // head floated ~1.05 so air gap under sheet (pose sets body.y≈0)
    ell([0, 1.05, 0.04], [0.34, 0.36, 0.32], pale, { k: 0.08 }),
    cone([0, 0.9, 0.04], [0.0, 0.55, 0.0], 0.32, 0.22, pale, { k: 0.14 }),
    cone([0.0, 0.55, 0.0], [-0.05, 0.35, -0.02], 0.22, 0.12, mid, { k: 0.1 }),
    ell([0.02, 0.7, 0], [0.26, 0.2, 0.24], blue, { paint: true, k: 0.18 }),
    // hollow oval eyes
    ...both([ell([0.12, 1.08, 0.3], [0.1, 0.13, 0.07], "#04050c", { sub: true, k: 0.02 })]),
    // wide wavy wail mouth
    ell([0, 0.88, 0.33], [0.15, 0.045, 0.055], "#04050c", { sub: true, k: 0.016 }),
    ell([-0.08, 0.86, 0.33], [0.07, 0.04, 0.05], "#04050c", { sub: true, k: 0.014 }),
    ell([0.08, 0.9, 0.33], [0.07, 0.038, 0.05], "#04050c", { sub: true, k: 0.014 }),
    ell([0, 0.845, 0.33], [0.06, 0.035, 0.045], "#04050c", { sub: true, k: 0.012 }),
  ], 0.011);
  surf(body, GHOST_PBR);
  const glints = [-1, 1].map((s) => T(surf(paint(blob(0.016, 0.016, 0.01, 5 + s, 0, 6, 4), glowC, 0.02, 5), "glow"), s * 0.09, 1.12, 0.28));
  const bodyG = merge([body, ...glints]);
  // Thin left S-curl (own sculpt) — tip stays above ground when body.y≈0
  const curl = sculpt([
    cone([0, 0.08, 0], [-0.22, -0.05, 0.05], 0.11, 0.07, mid, { k: 0.035 }),
    cone([-0.22, -0.05, 0.05], [-0.42, -0.16, 0.04], 0.07, 0.042, blue, { k: 0.03 }),
    cone([-0.42, -0.16, 0.04], [-0.55, -0.28, -0.02], 0.042, 0.02, deep, { k: 0.022 }),
    cone([-0.55, -0.28, -0.02], [-0.48, -0.34, -0.12], 0.02, 0.012, tip, { k: 0.018, pbr: "glow" }),
    ell([-0.48, -0.34, -0.12], [0.042, 0.042, 0.042], glowC, { k: 0.014, pbr: "glow" }),
  ], 0.007);
  surf(curl, GHOST_PBR);
  const sparks = [0, 1, 2].map((i) => T(surf(paint(blob(0.026 - i * 0.005, 0.026 - i * 0.005, 0.026 - i * 0.005, 20 + i, 0, 6, 4), glowC, 0.03, 20), "glow"), -0.4 - i * 0.07, -0.12 - i * 0.07, 0.02 - i * 0.04));
  const curlG = merge([curl, ...sparks]);
  const arm = (s: number) => {
    const g = sculpt([
      cone([0, 0, 0], [s * 0.2, -0.14, 0.05], 0.09, 0.055, pale, { k: 0.05 }),
      ell([s * 0.2, -0.14, 0.05], [0.055, 0.05, 0.05], pale, { k: 0.03 }),
    ], 0.01);
    return surf(g, GHOST_PBR);
  };
  return {
    height: 1.5,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "curl", geo: curlG, at: [-0.06, 0.38, 0.02], parent: "body" },
      { name: "wingL", geo: arm(-1), at: [-0.28, 0.85, 0.02], parent: "body" },
      { name: "wingR", geo: arm(1), at: [0.28, 0.85, 0.02], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Stonesentry (sheet: Armos)
export function stonesentryFid(): ModelDef {
  const stone = "#7a7a72", stoneD = "#4a4a44", mortar = "#2e2e28", moss = "#4a6a28"; // STONE_FID: cooler grey Armos
  const inRecess = (x: number, y: number, z: number) => Math.abs(x - 0.1) < 0.4 && y > 0.44 && y < 1.44 && z > 0.18;
  const block = sculpt([
    box([0.1, 0.85, 0], [0.56, 0.76, 0.46], stone, { rad: 0.05, pbr: "stone" }),
    box([0.1, 1.66, 0], [0.64, 0.08, 0.54], stoneD, { rad: 0.03, k: 0.02, pbr: "stone" }),
    box([0.1, 0.07, 0], [0.68, 0.08, 0.58], stoneD, { rad: 0.03, k: 0.02, pbr: "stone" }),
    box([-0.68, 0.44, 0.02], [0.24, 0.4, 0.4], stone, { rad: 0.04, k: 0.02, pbr: "stone" }), // a lower side wing
    box([-0.72, 0.88, 0.02], [0.27, 0.05, 0.43], stoneD, { rad: 0.02, k: 0.01, pbr: "stone" }),
    // window frame pillars and lintel around the recessed face
    ...[-1, 1].map((s): Prim => box([0.1 + s * 0.42, 0.94, 0.47], [0.08, 0.52, 0.07], stoneD, { rad: 0.02, k: 0.02, pbr: "stone" })),
    box([0.1, 1.48, 0.48], [0.5, 0.07, 0.08], stoneD, { rad: 0.02, k: 0.02, pbr: "stone" }),
    box([0.1, 0.4, 0.48], [0.46, 0.05, 0.07], stoneD, { rad: 0.02, k: 0.02, pbr: "stone" }),
    box([0.1, 0.95, 0.42], [0.34, 0.44, 0.16], "#2a2620", { sub: true, rad: 0.02, k: 0.02 }),
    // chipped corners
    ell([0.66, 1.6, 0.46], [0.12, 0.1, 0.1], stoneD, { sub: true, k: 0.03 }),
    ell([-0.46, 0.2, 0.5], [0.1, 0.12, 0.1], stoneD, { sub: true, k: 0.03 }),
    // STONE_FID3: denser moss creeping over the top and down the corners (Armos card)
    ell([0.1, 1.74, 0.1], [0.52, 0.07, 0.42], moss, { paint: true, k: 0.06 }),
    ell([0.1, 1.70, -0.2], [0.4, 0.05, 0.3], "#3a5a20", { paint: true, k: 0.05 }),
    ell([-0.7, 0.92, 0.2], [0.26, 0.07, 0.32], moss, { paint: true, k: 0.05 }),
    ell([0.66, 0.4, 0.3], [0.07, 0.34, 0.14], moss, { paint: true, k: 0.05 }),
    ell([0.55, 1.3, 0.4], [0.08, 0.25, 0.08], "#3a5a20", { paint: true, k: 0.04 }),
    // the weak point: a glowing rune-gem on its back
    ell([0.1, 0.95, -0.46], [0.12, 0.14, 0.05], "#40d8ff", { k: 0.01, pbr: "glow" }),
  ], 0.02, {
    fieldFn: (x, y, z) => {
      if (inRecess(x, y, z) || y > 1.57 || y < 0.16) return 0;
      const row = Math.floor(y / 0.24);
      const fy = y / 0.24 - row, dy = Math.min(fy, 1 - fy) * 0.24;
      const u = (x + z + (row % 2 ? 0.19 : 0)) / 0.38;
      const fu = u - Math.floor(u), du = Math.min(fu, 1 - fu) * 0.38;
      return Math.max(0, 0.03 - Math.min(dy, du)) * 0.8;
    },
    colorFn: (x, y, z, c) => {
      if (inRecess(x, y, z) || y > 1.57 || y < 0.16) return;
      const row = Math.floor(y / 0.24);
      const u = (x + z + (row % 2 ? 0.19 : 0)) / 0.38;
      const fy = y / 0.24 - row, fu = u - Math.floor(u);
      const dm = Math.min(Math.min(fy, 1 - fy) * 0.24, Math.min(fu, 1 - fu) * 0.38);
      if (dm < 0.022) c.lerp(new THREE.Color(mortar), 0.75);
      else c.multiplyScalar(0.85 + hash(row, Math.floor(u)) * 0.3);
    },
  });
  // the carved face in the window: a heavy brow, glaring slots, a square-toothed grimace
  const face = sculpt([
    box([0.1, 0.98, 0.3], [0.26, 0.38, 0.06], stone, { rad: 0.04, pbr: "stone" }),
    box([0.1, 1.18, 0.37], [0.24, 0.05, 0.04], stoneD, { rad: 0.015, k: 0.02, pbr: "stone" }),
    ...[-1, 1].map((s): Prim => box([0.1 + s * 0.11, 1.07, 0.36], [0.07, 0.04, 0.05], "#100c08", { sub: true, rad: 0.01, k: 0.01, rot: [0, 0, s * 0.3] })),
    box([0.1, 0.98, 0.38], [0.035, 0.08, 0.04], stone, { rad: 0.015, k: 0.02, pbr: "stone" }),
    box([0.1, 0.78, 0.36], [0.16, 0.05, 0.05], "#100c08", { sub: true, rad: 0.01, k: 0.01 }),
    ell([0.02, 1.25, 0.37], [0.012, 0.08, 0.01], mortar, { paint: true, k: 0.01, rot: [0, 0, 0.5] }),
  ], 0.01);
  // STONE_FID3: larger rounder yellow-orange glow eyes (Armos card)
  const eyes = [-1, 1].map((s) => T(R(surf(paint(blob(0.065, 0.05, 0.032, 30 + s, 0, 8, 6), "#ffb020", 0.02, 30), "glow"), 0, 0, s * 0.25), 0.1 + s * 0.11, 1.07, 0.34));
  const teeth = [-2, -1, 0, 1, 2].map((i) => T(surf(paint(new THREE.BoxGeometry(0.045, 0.05, 0.03, 1, 1, 1), "#b8ac90", 0.04, 40 + i), "stone"), 0.1 + i * 0.058, 0.8, 0.35));
  return { height: 2.2, parts: [{ name: "body", geo: merge([block, face, ...eyes, ...teeth]), at: [0, 0, 0] }] };
}
