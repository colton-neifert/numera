/**
 * NUM-8 FORAGE (Kal 2026-12-09): the wild forageables drawn round the hero and picked with the action button.
 * Placement and picking rules live in forageRules.ts. Art: one merged, vertex-coloured mesh per kind, instanced
 * (one draw call per kind that is in view, ~17 at most, none when nothing of that kind is near), rebuilt only when the
 * hero has moved a few metres or something was picked / grew back. No shadows, no textures (iPad-safe).
 * Bushes and banana plants stay when picked; only their fruit goes. Everything else is gone until it grows back.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { palmTrunkGeo, palmFrondsGeo, bananaBunchGeo } from "./bananaPalm";
import { sfx } from "../audio";
import { useGame } from "../store";
import { offerPickup } from "../groundPickup";
import { live } from "./live";
import { GRAB_T } from "./grabPose";
import { sparkleListers } from "./sparkSpotsRegistry";
import { treeSolids } from "./field";
import { gfxLevel } from "./lush/atmo";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./lush/palette";
import { FORAGE, forageNear, forageRipe, forageState, nearestForage, stepForageTimers, takeForage, type ForageKind, type ForageSpot } from "./forageRules";

type Part = { geo: THREE.BufferGeometry; color: string; at?: [number, number, number]; rot?: [number, number, number]; sc?: [number, number, number] };

/** NUM-88: non-indexed copy that keeps a sculpted part's own vertex colours (white if it has none), optionally moved. */
function tinted(src: THREE.BufferGeometry, at: [number, number, number] = [0, 0, 0]): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.translate(at[0], at[1], at[2]);
  g.computeVertexNormals();
  if (!g.getAttribute("color")) {
    const n = g.getAttribute("position").count;
    const col = new Float32Array(n * 3).fill(1);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  return g;
}
function mergeParts(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  for (const src of gs) {
    const g = src.index ? src.toNonIndexed() : src;
    const a = g.getAttribute("position"), c = g.getAttribute("color");
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      col.push(c.getX(i), c.getY(i), c.getZ(i));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

/** Bake primitives into one non-indexed geometry with a vertex colour per part. */
function bake(parts: Part[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    q.setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0])));
    m.compose(new THREE.Vector3(...(p.at ?? [0, 0, 0])), q, new THREE.Vector3(...(p.sc ?? [1, 1, 1])));
    g.applyMatrix4(m);
    g.computeVertexNormals();
    c.set(p.color);
    const a = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      // Degenerate triangles (e.g. capsule pole caps) get a zero normal from computeVertexNormals; use "up" instead.
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (nx * nx + ny * ny + nz * nz < 0.25) nor.push(0, 1, 0);
      else nor.push(nx, ny, nz);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
    p.geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const cyl = (rt: number, rb: number, h: number, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
const dome = (r: number) => new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const ball = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);

type MeshKey =
  | "heartShroom" | "morel" | "glowshroom" | "puffball" | "bush" | "berryRed" | "frostBush" | "berryBlue"
  | "honeycomb" | "sunblossom" | "skybell" | "mint" | "acorn" | "pinecone" | "apple" | "bananaPlant" | "bananaBunch"
  | "chanterelle" | "sunberry" | "swiftMint" | "honeyroot" | "emberPepper" | "meadowTruffle" | "frostPlum" | "riverTrout" | "cloudberry" | "sweetAcorn" | "hearthPumpkin" | "wildSage";
const MESH_KEYS: MeshKey[] = ["heartShroom", "morel", "glowshroom", "puffball", "bush", "berryRed", "frostBush", "berryBlue", "honeycomb", "sunblossom", "skybell", "mint", "acorn", "pinecone", "apple", "bananaPlant", "bananaBunch", "chanterelle", "sunberry", "swiftMint", "honeyroot", "emberPepper", "meadowTruffle", "frostPlum", "riverTrout", "cloudberry", "sweetAcorn", "hearthPumpkin", "wildSage"];
const GLOW = new Set<MeshKey>(["glowshroom", "berryBlue"]);

/** Which meshes a spot draws: [always, only while ripe]. */
const DRAW: Record<ForageKind, [MeshKey | null, MeshKey]> = {
  heartShroom: [null, "heartShroom"],
  morel: [null, "morel"],
  glowshroom: [null, "glowshroom"],
  puffball: [null, "puffball"],
  wildberry: ["bush", "berryRed"],
  frostberry: ["frostBush", "berryBlue"],
  honeycomb: [null, "honeycomb"],
  apple: [null, "apple"],
  banana: ["bananaPlant", "bananaBunch"],
  sunblossom: [null, "sunblossom"],
  skybell: [null, "skybell"],
  mint: [null, "mint"],
  acorn: [null, "acorn"],
  pinecone: [null, "pinecone"],
  chanterelle: [null, "chanterelle"], sunberry: [null, "sunberry"], swiftMint: [null, "swiftMint"], honeyroot: [null, "honeyroot"],
  emberPepper: [null, "emberPepper"], meadowTruffle: [null, "meadowTruffle"], frostPlum: [null, "frostPlum"], riverTrout: [null, "riverTrout"],
  cloudberry: [null, "cloudberry"], sweetAcorn: [null, "sweetAcorn"], hearthPumpkin: [null, "hearthPumpkin"], wildSage: [null, "wildSage"],
};

function berriesOn(r: number, n: number, br: number, color: string, y: number, seed: number): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + seed;
    const v = 0.15 + ((i * 0.618) % 1) * 0.7;
    const phi = Math.acos(1 - v * 1.2);
    out.push({ geo: ball(br, 1), color: i % 3 === 0 ? "#ff5a6a" : color, at: [Math.sin(phi) * Math.cos(a) * r, y + Math.cos(phi) * r * 0.75, Math.sin(phi) * Math.sin(a) * r] });
  }
  return out;
}

function makeGeos(): Record<MeshKey, THREE.BufferGeometry> {
  const leaf = (len: number, w: number) => new THREE.BoxGeometry(w, 0.012, len);
  const shroomCap = (r: number, h: number, y: number, color: string): Part => ({ geo: dome(r), color, at: [0, y, 0], sc: [1, h, 1] });
  const bloom = (x: number, z: number, h: number, petal: string, mid: string, tilt: number): Part[] => [
    { geo: cyl(0.011, 0.015, h, 4), color: "#3d7a32", at: [x, h / 2, z] },
    { geo: cyl(0.12, 0.1, 0.025, 12), color: petal, at: [x, h, z], rot: [tilt, 0, tilt * 0.5] },
    { geo: cyl(0.045, 0.045, 0.04, 8), color: mid, at: [x, h + 0.018, z], rot: [tilt, 0, tilt * 0.5] },
  ];
  const bell = (x: number, y: number, z: number): Part[] => [
    { geo: new THREE.ConeGeometry(0.055, 0.09, 7, 1, true), color: "#4a64e0", at: [x, y, z] },
    { geo: ball(0.018), color: "#e8f0ff", at: [x, y - 0.05, z] },
  ];
  const acornAt = (x: number, z: number, ry: number): Part[] => [
    { geo: ball(1, 1), color: "#b8682a", at: [x, 0.05, z], sc: [0.04, 0.052, 0.04], rot: [0.4, ry, 0] },
    { geo: dome(0.046), color: "#6e4c26", at: [x, 0.075, z], rot: [0.4, ry, 0] },
  ];
  const cone = (x: number, z: number, ry: number): Part[] => [
    { geo: new THREE.ConeGeometry(0.075, 0.2, 7), color: "#8a5a2a", at: [x, 0.07, z], rot: [Math.PI / 2, ry, 0] },
    { geo: new THREE.DodecahedronGeometry(0.07, 0), color: "#a8703a", at: [x, 0.07, z], rot: [0, ry, 0], sc: [1, 1, 1.25] },
  ];
  return {
    heartShroom: bake([
      { geo: cyl(0.05, 0.07, 0.22), color: "#f4ecd8", at: [0, 0.11, 0] },
      shroomCap(0.17, 0.75, 0.2, "#d8283a"),
      { geo: ball(0.032), color: "#fff6ea", at: [0.08, 0.3, 0.05] },
      { geo: ball(0.028), color: "#fff6ea", at: [-0.07, 0.29, 0.07] },
      { geo: ball(0.03), color: "#fff6ea", at: [0, 0.32, -0.08] },
      { geo: ball(0.024), color: "#fff6ea", at: [-0.05, 0.27, -0.12] },
    ]),
    morel: bake([
      { geo: cyl(0.04, 0.055, 0.14), color: "#efe0c0", at: [0, 0.07, 0] },
      { geo: new THREE.DodecahedronGeometry(1, 1), color: "#c8902e", at: [0, 0.25, 0], sc: [0.085, 0.15, 0.085] },
      { geo: new THREE.ConeGeometry(0.05, 0.08, 6), color: "#a8701e", at: [0, 0.39, 0] },
    ]),
    glowshroom: bake([
      { geo: cyl(0.022, 0.034, 0.2), color: "#d8f4f8", at: [0, 0.1, 0] },
      shroomCap(0.11, 0.6, 0.19, "#3cc8f0"),
      { geo: cyl(0.016, 0.022, 0.12), color: "#d8f4f8", at: [0.12, 0.06, 0.05] },
      shroomCap(0.065, 0.6, 0.115, "#5ad8ff"),
    ]).translate(0, 0, 0),
    puffball: bake([
      { geo: ball(0.13, 1), color: "#f4efe2", at: [0, 0.1, 0], sc: [1, 0.8, 1] },
      { geo: ball(0.07, 1), color: "#ece4d2", at: [0.15, 0.05, 0.04], sc: [1, 0.8, 1] },
    ]),
    bush: bake([
      { geo: ball(0.5, 1), color: "#3f7a34", at: [0, 0.36, 0], sc: [1, 0.78, 1] },
      { geo: ball(0.34, 1), color: "#4f8a3c", at: [0.32, 0.3, 0.12] },
      { geo: ball(0.3, 1), color: "#356a2c", at: [-0.3, 0.26, -0.1] },
    ]),
    berryRed: bake(berriesOn(0.5, 14, 0.05, "#c8182e", 0.36, 0)),
    frostBush: bake([
      { geo: ball(0.48, 1), color: "#5e8f84", at: [0, 0.34, 0], sc: [1, 0.78, 1] },
      { geo: ball(0.32, 1), color: "#86b0a6", at: [0.3, 0.28, 0.12] },
      { geo: ball(0.28, 1), color: "#4e7c72", at: [-0.28, 0.24, -0.1] },
      { geo: ball(0.12, 0), color: "#eef8ff", at: [0.05, 0.66, 0.05] },
    ]),
    berryBlue: bake(berriesOn(0.48, 14, 0.05, "#4aa8f0", 0.34, 1)),
    honeycomb: bake([
      { geo: cyl(0.28, 0.33, 0.36, 9), color: "#6a4a2a", at: [0, 0.18, 0] },
      { geo: cyl(0.27, 0.27, 0.02, 9), color: "#c8a070", at: [0, 0.365, 0] },
      { geo: cyl(0.2, 0.2, 0.13, 6), color: "#f0a81c", at: [0.02, 0.43, 0] },
      { geo: cyl(0.08, 0.08, 0.1, 6), color: "#ffc83a", at: [-0.14, 0.42, 0.1] },
      { geo: ball(0.03), color: "#f4b028", at: [0.2, 0.3, 0.02] },
    ]),
    sunblossom: bake([
      ...bloom(0, 0, 0.52, "#ffc21c", "#7a3a10", 0.25),
      ...bloom(0.16, 0.08, 0.38, "#ffd23a", "#6a300c", -0.3),
      ...bloom(-0.12, 0.12, 0.3, "#ffb21c", "#7a3a10", 0.4),
      { geo: leaf(0.22, 0.08), color: "#4f9a38", at: [0.06, 0.12, 0], rot: [0.5, 0.6, 0] },
      { geo: leaf(0.2, 0.07), color: "#5fb040", at: [-0.05, 0.1, 0.02], rot: [-0.5, -0.8, 0] },
    ]),
    skybell: bake([
      { geo: cyl(0.01, 0.014, 0.42, 4), color: "#3d7a32", at: [0, 0.21, 0], rot: [0, 0, 0.12] },
      { geo: cyl(0.008, 0.01, 0.16, 4), color: "#3d7a32", at: [0.06, 0.44, 0], rot: [0, 0, -1.1] },
      ...bell(0.13, 0.43, 0),
      ...bell(0.03, 0.34, 0.05),
      { geo: cyl(0.01, 0.014, 0.3, 4), color: "#3d7a32", at: [-0.1, 0.15, 0.06], rot: [0.1, 0, -0.15] },
      ...bell(-0.13, 0.28, 0.08),
      { geo: leaf(0.16, 0.05), color: "#5fb040", at: [0.02, 0.06, 0], rot: [0.6, 1.2, 0] },
    ]),
    mint: bake(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => ({
        geo: new THREE.SphereGeometry(0.07, 6, 3),
        color: i % 2 ? "#4cc04a" : "#6ad85a",
        at: [Math.cos(i * 0.785) * (i < 4 ? 0.09 : 0.05), i < 4 ? 0.07 : 0.15, Math.sin(i * 0.785) * (i < 4 ? 0.09 : 0.05)],
        rot: [0, -i * 0.785, i < 4 ? 0.7 : 0.4],
        sc: [1.4, 0.25, 0.8],
      })).concat([{ geo: cyl(0.01, 0.012, 0.18, 4), color: "#3f8a3a", at: [0, 0.09, 0] }]),
    ),
    acorn: bake([...acornAt(0, 0, 0), ...acornAt(0.12, 0.05, 1.3), ...acornAt(-0.05, 0.11, 2.4)]),
    pinecone: bake([...cone(0, 0, 0.3), ...cone(0.18, 0.1, 1.9)]),
    apple: bake([
      { geo: ball(0.085, 1), color: "#d8283a", at: [0, 0.075, 0], sc: [1, 0.92, 1] },
      { geo: cyl(0.008, 0.01, 0.05, 4), color: "#5a3a1e", at: [0, 0.17, 0] },
      { geo: leaf(0.07, 0.035), color: "#5fb040", at: [0.03, 0.17, 0], rot: [0.3, 0.6, 0.4] },
    ]),
    // NUM-106: 12 new wild foods, each with its own little shape.
    chanterelle: bake([
      { geo: cyl(0.05, 0.03, 0.16, 6), color: "#f6d98a", at: [0, 0.08, 0] },
      { geo: new THREE.ConeGeometry(0.15, 0.1, 8, 1, true), color: "#f2b632", at: [0, 0.19, 0], rot: [Math.PI, 0, 0] },
      { geo: cyl(0.15, 0.14, 0.015, 8), color: "#ffd870", at: [0, 0.24, 0] },
      { geo: cyl(0.03, 0.02, 0.1, 5), color: "#f6d98a", at: [0.13, 0.05, 0.04] },
      { geo: new THREE.ConeGeometry(0.09, 0.06, 7, 1, true), color: "#f0a828", at: [0.13, 0.12, 0.04], rot: [Math.PI, 0, 0] },
    ]),
    sunberry: bake([
      { geo: ball(0.3, 1), color: "#4f8a34", at: [0, 0.26, 0], sc: [1, 0.8, 1] },
      { geo: ball(0.2, 1), color: "#5f9a3c", at: [0.2, 0.2, 0.08] },
      ...[[0.12, 0.42, 0.1], [-0.14, 0.38, 0.12], [0.02, 0.46, -0.12], [0.2, 0.34, -0.08], [-0.2, 0.3, -0.06], [-0.02, 0.32, 0.26]].map(([x, y, z]): Part => ({ geo: ball(0.055, 1), color: "#ffb02a", at: [x!, y!, z!] })),
    ]),
    swiftMint: bake(
      [0, 1, 2, 3, 4, 5].map((i): Part => ({
        geo: new THREE.SphereGeometry(0.08, 6, 3), color: i % 2 ? "#7cf0b0" : "#4fd898",
        at: [Math.cos(i * 1.047) * 0.08, i < 3 ? 0.08 : 0.2, Math.sin(i * 1.047) * 0.08],
        rot: [0, -i * 1.047, 0.75], sc: [1.6, 0.2, 0.7],
      })).concat([
        { geo: cyl(0.008, 0.012, 0.3, 4), color: "#3fa878", at: [0, 0.15, 0] },
        { geo: ball(0.03, 0), color: "#d8fff0", at: [0, 0.31, 0] },
      ]),
    ),
    honeyroot: bake([
      { geo: new THREE.ConeGeometry(0.06, 0.26, 6), color: "#e0a050", at: [0.02, 0.08, 0], rot: [Math.PI, 0, 0.25] },
      { geo: new THREE.ConeGeometry(0.045, 0.2, 6), color: "#d08c3a", at: [-0.08, 0.06, 0.04], rot: [Math.PI, 0, -0.35] },
      { geo: leaf(0.2, 0.05), color: "#5fa83a", at: [0.02, 0.26, 0], rot: [-1.2, 0.3, 0.2] },
      { geo: leaf(0.18, 0.05), color: "#6fba44", at: [-0.04, 0.25, 0.02], rot: [-1.1, -0.8, -0.2] },
    ]),
    emberPepper: bake([
      { geo: cyl(0.012, 0.012, 0.1, 4), color: "#3f7a2a", at: [0, 0.05, 0] },
      { geo: leaf(0.16, 0.05), color: "#4f9a34", at: [0.05, 0.08, 0], rot: [0.2, 0.4, 0] },
      { geo: new THREE.ConeGeometry(0.05, 0.24, 7), color: "#f0401c", at: [0.03, 0.2, 0.06], rot: [Math.PI, 0, -0.2] },
      { geo: new THREE.ConeGeometry(0.042, 0.2, 7), color: "#ff6a2a", at: [-0.07, 0.18, -0.02], rot: [Math.PI, 0, 0.25] },
    ]),
    meadowTruffle: bake([
      { geo: new THREE.DodecahedronGeometry(0.1, 0), color: "#5a3a26", at: [0, 0.07, 0], sc: [1.1, 0.8, 1] },
      { geo: new THREE.DodecahedronGeometry(0.06, 0), color: "#6e4a30", at: [0.12, 0.04, 0.05] },
      { geo: ball(0.16, 0), color: "#6a4a2a", at: [0, 0.01, 0], sc: [1.3, 0.15, 1.2] },
    ]),
    frostPlum: bake([
      { geo: ball(0.085, 1), color: "#8a6ad8", at: [0, 0.08, 0], sc: [1, 1.1, 1] },
      { geo: ball(0.07, 1), color: "#9a7ae4", at: [0.13, 0.065, 0.05] },
      { geo: cyl(0.007, 0.009, 0.05, 4), color: "#4a3a2a", at: [0, 0.18, 0] },
      { geo: leaf(0.08, 0.03), color: "#b8d8e8", at: [0.04, 0.19, 0], rot: [0.3, 0.5, 0.3] },
      { geo: ball(0.02, 0), color: "#f0f8ff", at: [-0.03, 0.14, 0.05] },
    ]),
    riverTrout: bake([
      { geo: leaf(0.34, 0.3), color: "#7a8a5a", at: [0, 0.005, 0] },
      { geo: ball(1, 1), color: "#8aa0a8", at: [0, 0.05, 0], sc: [0.05, 0.045, 0.17], rot: [0, 0.5, 0] },
      { geo: new THREE.ConeGeometry(0.045, 0.07, 4), color: "#d88a9a", at: [Math.sin(0.5) * 0.19, 0.05, Math.cos(0.5) * 0.19], rot: [-Math.PI / 2 + 0.0, 0.5, 0] },
      { geo: ball(0.012, 0), color: "#1a1a1a", at: [Math.sin(0.5) * -0.14 + 0.02, 0.07, Math.cos(0.5) * -0.14] },
    ]),
    cloudberry: bake([
      { geo: ball(0.22, 1), color: "#6a9a5a", at: [0, 0.12, 0], sc: [1.2, 0.5, 1.1] },
      ...[[0, 0.2, 0], [0.12, 0.17, 0.06], [-0.11, 0.17, -0.05], [0.03, 0.17, -0.13]].map(([x, y, z]): Part => ({ geo: new THREE.DodecahedronGeometry(0.06, 0), color: "#ffc46a", at: [x!, y!, z!] })),
    ]),
    sweetAcorn: bake([
      { geo: ball(1, 1), color: "#c8884a", at: [0, 0.05, 0], sc: [0.05, 0.06, 0.05] },
      { geo: dome(0.055), color: "#7a5428", at: [0, 0.08, 0] },
      { geo: ball(1, 1), color: "#d89a58", at: [0.11, 0.045, 0.03], sc: [0.045, 0.055, 0.045], rot: [0.3, 1, 0] },
      { geo: dome(0.05), color: "#7a5428", at: [0.12, 0.075, 0.04], rot: [0.3, 1, 0] },
      { geo: leaf(0.14, 0.06), color: "#c8a040", at: [-0.08, 0.01, 0.06], rot: [0, 0.8, 0] },
    ]),
    hearthPumpkin: bake([
      { geo: ball(0.17, 1), color: "#f08a1c", at: [0, 0.12, 0], sc: [1, 0.72, 1] },
      { geo: ball(0.15, 1), color: "#f59a2c", at: [0, 0.12, 0], sc: [0.6, 0.75, 1.05] },
      { geo: ball(0.15, 1), color: "#e87a14", at: [0, 0.12, 0], sc: [1.05, 0.74, 0.6] },
      { geo: cyl(0.02, 0.028, 0.08, 5), color: "#5a7a2a", at: [0, 0.26, 0] },
      { geo: ball(0.1, 1), color: "#f08a1c", at: [0.26, 0.07, 0.06], sc: [1, 0.72, 1] },
    ]),
    wildSage: bake(
      [0, 1, 2, 3, 4, 5, 6].map((i): Part => ({
        geo: new THREE.SphereGeometry(0.075, 6, 3), color: i % 2 ? "#9ab88a" : "#b0c8a0",
        at: [Math.cos(i * 0.9) * 0.06, 0.06 + i * 0.035, Math.sin(i * 0.9) * 0.06],
        rot: [0, -i * 0.9, 0.9], sc: [1.1, 0.22, 0.55],
      })).concat([{ geo: cyl(0.008, 0.012, 0.26, 4), color: "#8a9a78", at: [0, 0.13, 0] }]),
    ),
    // NUM-88 BANANA_PALM (Kal): sculpted curved trunk + arched fronds, and a curved banana bunch (bananaPalm.ts).
    bananaPlant: tinted(mergeParts([palmTrunkGeo(), palmFrondsGeo()])),
    bananaBunch: tinted(bananaBunchGeo(), [0, -0.55, 0]),
  };
}

const CAP: Record<MeshKey, number> = { heartShroom: 500, morel: 400, glowshroom: 500, puffball: 400, bush: 200, berryRed: 200, frostBush: 200, berryBlue: 200, honeycomb: 80, sunblossom: 600, skybell: 600, mint: 500, acorn: 400, pinecone: 400, apple: 400, bananaPlant: 120, bananaBunch: 120, chanterelle: 200, sunberry: 200, swiftMint: 300, honeyroot: 200, emberPepper: 200, meadowTruffle: 80, frostPlum: 200, riverTrout: 120, cloudberry: 200, sweetAcorn: 200, hearthPumpkin: 160, wildSage: 300 };

// ---- trunks: never draw or offer a plant inside a drawn tree trunk ----
let trunkN = -1;
const trunkGrid = new Map<string, { x: number; z: number; r: number }[]>();
function syncTrunks() {
  let n = 0;
  for (const l of treeSolids.values()) n += l.length;
  if (n === trunkN) return;
  trunkN = n;
  trunkGrid.clear();
  for (const l of treeSolids.values())
    for (const t of l) {
      const k = Math.floor(t.x / 4) + "," + Math.floor(t.z / 4);
      let a = trunkGrid.get(k);
      if (!a) trunkGrid.set(k, (a = []));
      a.push(t);
    }
}
export function forageInTrunk(s: ForageSpot): boolean {
  const ix = Math.floor(s.x / 4), iz = Math.floor(s.z / 4);
  const pad = s.kind === "banana" ? 0.9 : s.kind === "wildberry" || s.kind === "frostberry" || s.kind === "honeycomb" ? 0.6 : 0.25;
  for (let i = ix - 1; i <= ix + 1; i++)
    for (let j = iz - 1; j <= iz + 1; j++) {
      const a = trunkGrid.get(i + "," + j);
      if (a) for (const t of a) if (Math.hypot(s.x - t.x, s.z - t.z) < t.r + pad) return true;
    }
  return false;
}

const sink = {
  addPantry: (id: Parameters<ReturnType<typeof useGame.getState>["addPantry"]>[0], n?: number) => useGame.getState().addPantry(id, n),
  addPart: (id: Parameters<ReturnType<typeof useGame.getState>["addPart"]>[0], n?: number) => useGame.getState().addPart(id, n),
  addApple: () => useGame.getState().addApple(),
  addMushroom: () => useGame.getState().addMushroom(),
};

/** Play loop (meadow world): regrow timers, and offer the nearest ripe plant to the action button. */
export function stepForage(dt: number) {
  stepForageTimers(dt);
  const free = !live.house && !live.mounted && !live.swim && live.realm === "surface" && !live.realmWarp && !live.nearNpc;
  if (!free) return;
  syncTrunks();
  const s = nearestForage(live.x, live.z, forageInTrunk);
  if (!s) return;
  const m = FORAGE[s.kind];
  offerPickup({
    key: "forage-" + s.id,
    x: s.x,
    z: s.z,
    r: m.r,
    verb: "Pick",
    name: m.name,
    take: () => {
      if (!takeForage(s, sink)) return;
      // NUM-123 (Kal 2026-12-22): no sword-style spark burst when you pick something up.
      sfx.pick();
      live.grabT = GRAB_T;
      live.banner = m.say;
      live.bannerMs = 2000;
    },
  });
}

const near: ForageSpot[] = [];

/** NUM-123 (Kal 2026-12-22): ripe forage (glowshrooms and the rest) gets a couple of little twinkles now and then so
 *  it's easy to spot. Listed each frame for PickupSparkles in fx.tsx. */
const sparkNear: ForageSpot[] = [];
function forageSparkleY(s: ForageSpot) {
  return s.y + (s.kind === "banana" ? 1.9 : s.kind === "wildberry" || s.kind === "frostberry" ? 0.7 : s.kind === "honeycomb" ? 1.0 : 0.45);
}
sparkleListers.push((out) => {
  if (live.house || live.realm !== "surface") return;
  syncTrunks();
  for (const s of forageNear(live.x, live.z, 48, sparkNear)) {
    if (Math.hypot(s.x - live.x, s.z - live.z) > 48) continue;
    if (!forageRipe(s.id) || forageInTrunk(s)) continue;
    out.push({ x: s.x, z: s.z, y0: forageSparkleY(s) });
  }
});

export function ForageWorld() {
  const { gl } = useThree();
  const low = gfxLevel(gl) !== "high";
  const R = low ? 55 : 85;
  const geos = useMemo(makeGeos, []);
  const mats = useMemo(() => {
    const mk = (glow: boolean) => {
      const m = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, flatShading: true, emissive: glow ? "#1a86c0" : "#000000", emissiveIntensity: glow ? 0.9 : 0 });
      // Unique program key: never share a compiled program with another Lambert material whose
      // onBeforeCompile source happens to match but whose vertex-colour / flat-shading defines differ.
      m.customProgramCacheKey = () => "forage-533-" + (glow ? "glow" : "plain");
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uNightDesat = NIGHT_DESAT;
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNightDesat;").replace("#include <color_fragment>", "#include <color_fragment>\n" + NIGHT_DESAT_GLSL);
      };
      return m;
    };
    return { plain: mk(false), glow: mk(true) };
  }, []);
  useEffect(
    () => () => {
      for (const k of MESH_KEYS) geos[k].dispose();
      mats.plain.dispose();
      mats.glow.dispose();
    },
    [geos, mats],
  );
  const refs = useRef<Partial<Record<MeshKey, THREE.InstancedMesh | null>>>({});
  const last = useRef({ x: 1e9, z: 1e9, ver: -1, trunks: -1 });
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);

  useFrame(() => {
    const L = last.current;
    syncTrunks();
    if (Math.hypot(live.x - L.x, live.z - L.z) < 3 && L.ver === forageState.ver && L.trunks === trunkN) return;
    L.x = live.x;
    L.z = live.z;
    L.ver = forageState.ver;
    L.trunks = trunkN;
    const counts = {} as Record<MeshKey, number>;
    for (const k of MESH_KEYS) counts[k] = 0;
    const put = (key: MeshKey, s: ForageSpot, f: number) => {
      const mesh = refs.current[key];
      if (!mesh || counts[key] >= CAP[key]) return;
      tmp.e.set(0, s.yaw, 0);
      tmp.q.setFromEuler(tmp.e);
      const k = s.s * f;
      tmp.m.compose(tmp.p.set(s.x, s.y - 0.02, s.z), tmp.q, tmp.s.set(k, k, k));
      mesh.setMatrixAt(counts[key]++, tmp.m);
    };
    for (const s of forageNear(live.x, live.z, R, near)) {
      const d = Math.hypot(s.x - live.x, s.z - live.z);
      if (d > R) continue;
      if (forageInTrunk(s)) continue;
      const f = Math.min(1, (R - d) / (R * 0.18));
      const [always, ripe] = DRAW[s.kind];
      if (always) put(always, s, f);
      if (forageRipe(s.id)) put(ripe, s, f);
    }
    for (const k of MESH_KEYS) {
      const mesh = refs.current[k];
      if (!mesh) continue;
      mesh.count = counts[k];
      mesh.visible = counts[k] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  });

  return (
    <group name="forageables">
      {MESH_KEYS.map((k) => (
        <instancedMesh
          key={k}
          name={"forage-" + k}
          ref={(m) => {
            refs.current[k] = m;
            if (m && !m.userData.forageInit) {
              m.userData.forageInit = true;
              m.count = 0;
              m.visible = false;
              m.frustumCulled = false;
            }
          }}
          args={[geos[k], GLOW.has(k) ? mats.glow : mats.plain, CAP[k]]}
        />
      ))}
    </group>
  );
}
