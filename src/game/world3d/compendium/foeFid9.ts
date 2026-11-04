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
  const pale = "#c8d6ff", blue = "#7c94ff", deep = "#4a58d8";
  const body = sculpt([
    ell([0, 0.3, 0], [0.33, 0.35, 0.3], pale),
    cone([0, 0.18, 0], [0.04, -0.32, -0.04], 0.32, 0.2, pale, { k: 0.16 }),
    cone([0.04, -0.32, -0.04], [0.2, -0.62, -0.14], 0.2, 0.1, blue, { k: 0.1 }),
    cone([0.2, -0.62, -0.14], [0.1, -0.88, -0.3], 0.1, 0.02, deep, { k: 0.06 }),
    ell([0, -0.3, 0], [0.32, 0.25, 0.3], blue, { paint: true, k: 0.2 }),
    // brow furrow over the eyes (a wailing, angry look)
    ...both([ell([0.12, 0.47, 0.27], [0.1, 0.025, 0.05], "#c4cef0", { k: 0.03, rot: [0, 0, 0.45] })]),
    // hollow eyes + a wavy wailing mouth, carved deep
    ...both([ell([0.125, 0.33, 0.31], [0.08, 0.11, 0.1], "#04050c", { sub: true, k: 0.02, rot: [0, 0, 0.22] })]),
    ...[0, 1, 2, 3, 4, 5, 6].map((i): Prim => {
      const u = i / 6 - 0.5;
      return ell([u * 0.22, 0.16 + Math.sin(i * 1.6) * 0.018 - Math.abs(u) * 0.05, 0.31], [0.035, 0.04 + (i % 2) * 0.012, 0.08], "#04050c", { sub: true, k: 0.015 });
    }),
  ], 0.012);
  surf(body, GHOST_PBR);
  const eyes = [-1, 1].map((s) => T(surf(paint(blob(0.02, 0.02, 0.012, 5 + s, 0, 6, 4), "#c8f0ff", 0.02, 5), "glow"), s * 0.12, 0.36, 0.25));
  const mouth: G[] = [];
  // drifting will-o'-wisp sparks around the tail
  const sparks = [0, 1, 2, 3].map((i) => T(surf(paint(blob(0.035 - i * 0.005, 0.035 - i * 0.005, 0.035 - i * 0.005, 20 + i, 0, 6, 4), "#b8d4ff", 0.03, 20), "glow"), Math.cos(i * 2.3) * 0.42, -0.4 - i * 0.12, Math.sin(i * 2.3) * 0.3));
  const bodyG = merge([body, ...eyes, ...mouth, ...sparks]);
  // stubby arms with three wispy claws (the pose sways them)
  const arm = (s: number) => {
    const g = sculpt([
      cone([0, 0, 0], [s * 0.28, -0.12, 0.06], 0.1, 0.05, pale, { k: 0.04 }),
      ...[-1, 0, 1].map((i): Prim => cone([s * 0.28, -0.12, 0.06], [s * 0.36, -0.18 + i * 0.03, 0.08 + i * 0.05], 0.03, 0.006, pale, { k: 0.02 })),
    ], 0.01);
    return surf(g, GHOST_PBR);
  };
  return {
    height: 1.4,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingL", geo: arm(-1), at: [-0.26, 0.1, 0.02], parent: "body" },
      { name: "wingR", geo: arm(1), at: [0.26, 0.1, 0.02], parent: "body" },
    ],
  };
}

// ---------------------------------------------------------------- Stonesentry (sheet: Armos)
export function stonesentryFid(): ModelDef {
  const stone = "#8e826c", stoneD = "#5e5646", mortar = "#3a342a", moss = "#5a7a32";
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
    // moss creeping over the top and down the corners
    ell([0.1, 1.74, 0.1], [0.5, 0.06, 0.4], moss, { paint: true, k: 0.06 }),
    ell([-0.7, 0.92, 0.2], [0.24, 0.06, 0.3], moss, { paint: true, k: 0.05 }),
    ell([0.66, 0.4, 0.3], [0.06, 0.3, 0.12], moss, { paint: true, k: 0.05 }),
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
  const eyes = [-1, 1].map((s) => T(R(surf(paint(blob(0.05, 0.022, 0.02, 30 + s, 0, 8, 6), "#ff6a1a", 0.02, 30), "glow"), 0, 0, s * 0.3), 0.1 + s * 0.11, 1.07, 0.33));
  const teeth = [-2, -1, 0, 1, 2].map((i) => T(surf(paint(new THREE.BoxGeometry(0.045, 0.05, 0.03, 1, 1, 1), "#b8ac90", 0.04, 40 + i), "stone"), 0.1 + i * 0.058, 0.8, 0.35));
  return { height: 2.2, parts: [{ name: "body", geo: merge([block, face, ...eyes, ...teeth]), at: [0, 0, 0] }] };
}
