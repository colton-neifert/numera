// NUM-244: shared, real-looking stylized furniture for house interiors.
// Every static piece is ONE merged mesh with vertex colours (one draw call), built once per colour set and shared
// by every house. Pieces are tagged noCamHit so the camera never raycasts them, and interiors only mount while the
// hero is inside, so nothing here costs anything outdoors. A few small items (a mug, a couple of books) can be
// knocked over or knocked off when the hero bumps into them: real-life reactions, checked a few times a second.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { live } from "./live";

type V3 = [number, number, number];
type Part = { g: THREE.BufferGeometry; c: string; p?: V3; r?: V3; s?: V3 | number };

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _col = new THREE.Color();

/** Merge coloured primitive parts into one vertex-coloured geometry. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((pt) => {
    let g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const s = pt.s ?? 1;
    const sv = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    _e.set(...(pt.r ?? [0, 0, 0]));
    _q.setFromEuler(_e);
    _m.compose(new THREE.Vector3(...(pt.p ?? [0, 0, 0])), _q, sv);
    g.applyMatrix4(_m);
    _col.set(pt.c);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, build: () => Part[]) {
  let g = cache.get(key);
  if (!g) { g = mergeParts(build()); cache.set(key, g); }
  return g;
}
let vcMat: THREE.MeshLambertMaterial | null = null;
const VC = () => (vcMat ??= new THREE.MeshLambertMaterial({ vertexColors: true }));

export const NO_CAM = { noCamHit: true, noCamFade: true };

function Merged({ geo, position, rotation, castShadow = true }: { geo: THREE.BufferGeometry; position?: V3; rotation?: V3; castShadow?: boolean }) {
  return <mesh geometry={geo} material={VC()} position={position} rotation={rotation} castShadow={castShadow} receiveShadow userData={NO_CAM} />;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);

// ---------------------------------------------------------------- wood grain table top
let plankTex: THREE.CanvasTexture | null = null;
function woodTex() {
  if (plankTex) return plankTex;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 160);
  // three planks with seams
  for (let i = 0; i < 3; i++) {
    const y0 = i * 53.3;
    g.fillStyle = i % 2 ? "#f1e6d6" : "#ffffff";
    g.fillRect(0, y0, 256, 53);
    g.strokeStyle = "rgba(90,55,25,0.28)";
    g.lineWidth = 1.2;
    for (let k = 0; k < 7; k++) {
      const y = y0 + 6 + k * 6.5 + (i * 3) % 4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + k * 1.7 + i) * 1.8);
      g.stroke();
    }
    // a knot or two
    g.strokeStyle = "rgba(80,45,20,0.35)";
    g.beginPath(); g.ellipse(60 + i * 70, y0 + 26, 6, 3.5, 0.3, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(60,35,15,0.55)";
    g.fillRect(0, y0 + 51.5, 256, 2.2);
  }
  plankTex = new THREE.CanvasTexture(c);
  plankTex.colorSpace = THREE.SRGBColorSpace;
  plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping;
  return plankTex;
}
export const plankTex244 = woodTex;
let woodMats = new Map<string, THREE.MeshLambertMaterial>();
function plankMat(color: string) {
  let m = woodMats.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, map: woodTex() }); woodMats.set(color, m); }
  return m;
}
/** Plank-grain table top. */
export function PlankTop({ position, size, color }: { position: V3; size: V3; color: string }) {
  const geo = useMemo(() => new THREE.BoxGeometry(...size), [size[0], size[1], size[2]]);
  return <mesh geometry={geo} material={plankMat(color)} position={position} castShadow receiveShadow userData={NO_CAM} />;
}

// ---------------------------------------------------------------- mug / cup with a handle
function mugParts(col: string, band: string, s = 1): Part[] {
  return [
    { g: cyl(0.062 * s, 0.056 * s, 0.13 * s, 12), c: col, p: [0, 0.065 * s, 0] },
    { g: cyl(0.066 * s, 0.066 * s, 0.025 * s, 12), c: band, p: [0, 0.112 * s, 0] },
    { g: cyl(0.05 * s, 0.05 * s, 0.006 * s, 12), c: "#6a4a30", p: [0, 0.126 * s, 0] },
    { g: new THREE.TorusGeometry(0.04 * s, 0.011 * s, 5, 10, Math.PI * 1.15), c: col, p: [0.066 * s, 0.068 * s, 0], r: [0, 0, -Math.PI * 0.58] },
  ];
}
export function Mug({ position, rotation = 0, color = "#e8dcc0", band = "#b8503a", scale = 1 }: { position: V3; rotation?: number; color?: string; band?: string; scale?: number }) {
  const geo = cached(`mug|${color}|${band}|${scale}`, () => mugParts(color, band, scale));
  return <Merged geo={geo} position={position} rotation={[0, rotation, 0]} />;
}

// ---------------------------------------------------------------- oil lamp
function lampParts(): Part[] {
  const brass = "#b8903a", brassD = "#8a6a28";
  return [
    { g: cyl(0.075, 0.09, 0.025, 12), c: brassD, p: [0, 0.012, 0] },
    { g: new THREE.SphereGeometry(0.07, 10, 7), c: brass, p: [0, 0.075, 0], s: [1, 0.8, 1] },
    { g: cyl(0.03, 0.036, 0.04, 10), c: brassD, p: [0, 0.13, 0] },
    { g: cyl(0.04, 0.03, 0.17, 10), c: "#f6e2b0", p: [0, 0.235, 0] },
    { g: cyl(0.03, 0.04, 0.03, 10), c: "#f6e2b0", p: [0, 0.33, 0] },
    { g: box(0.012, 0.05, 0.012), c: "#3a2410", p: [0, 0.165, 0] },
    { g: new THREE.SphereGeometry(0.018, 6, 5), c: "#ffd070", p: [0, 0.2, 0], s: [1, 1.8, 1] },
    { g: new THREE.TorusGeometry(0.035, 0.006, 4, 10), c: brassD, p: [0.085, 0.08, 0], r: [0, Math.PI / 2, 0] },
    { g: box(0.025, 0.018, 0.03), c: brassD, p: [-0.075, 0.12, 0] },
  ];
}
export function OilLamp({ position, rotation = 0 }: { position: V3; rotation?: number }) {
  const geo = cached("oilLamp", lampParts);
  return (
    <group position={position} rotation={[0, rotation, 0]} userData={NO_CAM}>
      <Merged geo={geo} />
      <mesh position={[0, 0.24, 0]} userData={NO_CAM}>
        <sphereGeometry args={[0.16, 8, 6]} />
        <meshBasicMaterial color="#ffb050" transparent opacity={0.1} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- dried herb bundles (were plain cones)
function herbParts(leaf: string, tie: string): Part[] {
  const parts: Part[] = [
    { g: box(0.035, 0.1, 0.035), c: "#3e2816", p: [0, 0.36, 0] },
    { g: cyl(0.03, 0.022, 0.05, 6), c: tie, p: [0, 0.28, 0] },
  ];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const lean = 0.16 + (i % 3) * 0.05;
    const len = 0.34 + (i % 2) * 0.06;
    const dx = Math.sin(a), dz = Math.cos(a);
    parts.push({ g: cyl(0.006, 0.009, len, 4), c: "#8a7a48", p: [dx * 0.035, 0.27 - len / 2, dz * 0.035], r: [dz * lean, 0, -dx * lean] });
    // leafy tips: flattened little clumps near the bottom of each stem
    const tipY = 0.27 - len * 0.82;
    parts.push({ g: new THREE.SphereGeometry(0.045, 6, 4), c: i % 2 ? leaf : shade(leaf, 0.85), p: [dx * (0.035 + len * 0.13), tipY, dz * (0.035 + len * 0.13)], s: [1, 1.9, 0.55], r: [0, -a, 0] });
    parts.push({ g: new THREE.SphereGeometry(0.035, 6, 4), c: shade(leaf, 1.12), p: [dx * (0.03 + len * 0.08), tipY + 0.09, dz * (0.03 + len * 0.08)], s: [1, 1.7, 0.5], r: [0, -a, 0] });
  }
  // a few tiny dried flowers for colour
  parts.push({ g: new THREE.SphereGeometry(0.022, 5, 4), c: tie, p: [0.02, -0.06, 0.03] });
  return parts;
}
function shade(hex: string, k: number) {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return "#" + c.getHexString();
}
export function HerbBundle({ position, leaf, tie }: { position: V3; leaf: string; tie: string }) {
  const geo = cached(`herb|${leaf}|${tie}`, () => herbParts(leaf, tie));
  return <Merged geo={geo} position={position} castShadow={false} />;
}

// ---------------------------------------------------------------- wall candle bracket (holds the candle, fixed to the wall)
function bracketParts(): Part[] {
  const wood = "#5a3a20", woodD = "#3e2816", iron = "#2c2a2c";
  return [
    { g: box(0.12, 0.46, 0.30), c: wood, p: [0, -0.04, -0.115] },
    { g: box(0.12, 0.04, 0.05), c: woodD, p: [0, 0.15, 0.02] },
    { g: box(0.16, 0.035, 0.26), c: wood, p: [0, -0.035, 0.14] },
    { g: box(0.03, 0.2, 0.03), c: woodD, p: [0, -0.13, 0.12], r: [-0.75, 0, 0] },
    { g: cyl(0.05, 0.045, 0.035, 10), c: iron, p: [0, -0.0, 0.2] },
    { g: cyl(0.062, 0.058, 0.012, 12), c: iron, p: [0, -0.012, 0.2] },
    { g: cyl(0.033, 0.037, 0.16, 10), c: "#f1e6c8", p: [0, 0.095, 0.2] },
    { g: new THREE.SphereGeometry(0.012, 6, 5), c: "#f1e6c8", p: [0.03, 0.07, 0.212], s: [1, 2.2, 1] },
  ];
}
let flameMat: THREE.MeshBasicMaterial | null = null;
/** Wooden wall bracket with a little shelf and an iron candle cup. position is on the wall face, arm reaches +z. */
export function CandleBracket({ position, rotation = 0 }: { position: V3; rotation?: number }) {
  const geo = cached("candleBracket", bracketParts);
  flameMat ??= new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false });
  return (
    <group position={position} rotation={[0, rotation, 0]} userData={NO_CAM}>
      <Merged geo={geo} castShadow={false} />
      <mesh position={[0, 0.2, 0.2]} scale={[0.55, 0.75, 0.55]} userData={NO_CAM}>
        <coneGeometry args={[0.035, 0.12, 6]} />
        <primitive object={flameMat} attach="material" />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- jar
function jarParts(glass: string, lid: string): Part[] {
  return [
    { g: cyl(0.06, 0.065, 0.15, 10), c: glass, p: [0, 0.075, 0] },
    { g: cyl(0.045, 0.055, 0.03, 10), c: glass, p: [0, 0.165, 0] },
    { g: cyl(0.05, 0.05, 0.025, 10), c: lid, p: [0, 0.19, 0] },
    { g: cyl(0.05, 0.052, 0.06, 10), c: shade(glass, 0.8), p: [0, 0.035, 0] },
  ];
}
export function Jar({ position, glass = "#c8a860", lid = "#8a5a30" }: { position: V3; glass?: string; lid?: string }) {
  const geo = cached(`jar|${glass}|${lid}`, () => jarParts(glass, lid));
  return <Merged geo={geo} position={position} castShadow={false} />;
}

// ---------------------------------------------------------------- wall decorations: framed picture + woven hanging
function pictureParts(frame: string, sky: string, hill: string): Part[] {
  return [
    { g: box(0.62, 0.46, 0.035), c: frame, p: [0, 0, 0.018] },
    { g: box(0.54, 0.38, 0.01), c: sky, p: [0, 0, 0.038] },
    { g: box(0.54, 0.14, 0.012), c: hill, p: [0, -0.12, 0.04] },
    { g: new THREE.CircleGeometry(0.05, 10), c: "#f4d878", p: [0.15, 0.09, 0.045] },
    { g: new THREE.SphereGeometry(0.07, 7, 5), c: "#2f5a3a", p: [-0.12, -0.01, 0.046], s: [1, 1.4, 0.08] },
    { g: box(0.02, 0.12, 0.02), c: "#4a3018", p: [-0.12, -0.1, 0.044] },
  ];
}
function hangingParts(a: string, b: string): Part[] {
  const parts: Part[] = [
    { g: cyl(0.012, 0.012, 0.56, 6), c: "#4a3018", p: [0, 0.02, 0.02], r: [0, 0, Math.PI / 2] },
    { g: box(0.46, 0.62, 0.015), c: a, p: [0, -0.32, 0.02] },
    { g: box(0.46, 0.07, 0.018), c: b, p: [0, -0.2, 0.022] },
    { g: box(0.46, 0.05, 0.018), c: b, p: [0, -0.44, 0.022] },
    { g: new THREE.CircleGeometry(0.07, 4), c: b, p: [0, -0.32, 0.024], r: [0, 0, Math.PI / 4] },
  ];
  for (let i = 0; i < 7; i++) parts.push({ g: box(0.012, 0.07, 0.012), c: a, p: [-0.21 + i * 0.07, -0.665, 0.02] });
  return parts;
}
/** Framed landscape picture; position on the wall face, facing +z. */
export function WallPicture({ position, rotation = 0, frame = "#5a3a20", sky = "#9cc4dc", hill = "#6a9a4a" }: { position: V3; rotation?: number; frame?: string; sky?: string; hill?: string }) {
  const geo = cached(`pic|${frame}|${sky}|${hill}`, () => pictureParts(frame, sky, hill));
  return <Merged geo={geo} position={position} rotation={[0, rotation, 0]} castShadow={false} />;
}
/** Woven wall hanging with fringe. */
export function WallHanging({ position, rotation = 0, a = "#a8402e", b = "#e0b860" }: { position: V3; rotation?: number; a?: string; b?: string }) {
  const geo = cached(`hang|${a}|${b}`, () => hangingParts(a, b));
  return <Merged geo={geo} position={position} rotation={[0, rotation, 0]} castShadow={false} />;
}

// ---------------------------------------------------------------- washstand (was a gray slab on a block)
function washParts(): Part[] {
  const wood = "#7a5230", woodD = "#4e3420", bowl = "#e6e0d2", bowlIn = "#b8c8cc";
  const parts: Part[] = [
    { g: box(0.86, 0.06, 0.56), c: wood, p: [0, 0.74, 0] },
    { g: box(0.8, 0.08, 0.03), c: woodD, p: [0, 0.67, 0.25] },
    { g: box(0.74, 0.05, 0.44), c: woodD, p: [0, 0.2, 0] },
    { g: box(0.86, 0.34, 0.03), c: woodD, p: [0, 0.93, -0.265] },
    // basin bowl
    { g: cyl(0.19, 0.13, 0.13, 14), c: bowl, p: [-0.12, 0.835, 0.02] },
    { g: cyl(0.165, 0.165, 0.012, 14), c: bowlIn, p: [-0.12, 0.9, 0.02] },
    { g: new THREE.TorusGeometry(0.185, 0.014, 5, 14), c: "#5a7a9a", p: [-0.12, 0.9, 0.02], r: [Math.PI / 2, 0, 0] },
    // folded towel on the rail side
    { g: box(0.2, 0.035, 0.26), c: "#d8d0b8", p: [0.27, 0.79, 0.02] },
    { g: box(0.2, 0.03, 0.12), c: "#b8503a", p: [0.27, 0.815, 0.02] },
    // soap
    { g: box(0.08, 0.03, 0.05), c: "#efe2b8", p: [0.1, 0.785, -0.16], r: [0, 0.4, 0] },
  ];
  for (const [x, z] of [[-0.37, -0.22], [0.37, -0.22], [-0.37, 0.22], [0.37, 0.22]]) {
    parts.push({ g: box(0.06, 0.72, 0.06), c: woodD, p: [x!, 0.36, z!] });
  }
  return parts;
}
export function WashStand({ position }: { position: V3 }) {
  const geo = cached("wash", washParts);
  return (
    <group position={position} userData={NO_CAM}>
      <Merged geo={geo} />
      <BumpMug position={[0.25, 0.77, -0.08]} rotation={-0.6} color="#dfe6ea" band="#4a6a8a" />
    </group>
  );
}

// ---------------------------------------------------------------- bookshelf with varied books, some leaning
const SPINES = ["#8a3a2a", "#3a5a8a", "#5a7a3a", "#a08040", "#6a3a6a", "#3a6a6a", "#b8603a", "#c8b070", "#4a3a6a", "#7a2a3a"];
type BookSpec = { x: number; y: number; w: number; h: number; d: number; c: string; lean?: number };
function shelfCaseParts(): Part[] {
  const wood = "#6a4526", dark = "#3e2816";
  return [
    { g: box(0.06, 1.84, 0.42), c: wood, p: [-0.75, 0.92, 0] },
    { g: box(0.06, 1.84, 0.42), c: wood, p: [0.75, 0.92, 0] },
    { g: box(1.56, 0.07, 0.44), c: dark, p: [0, 1.83, 0] },
    { g: box(1.56, 1.8, 0.03), c: "#4a3018", p: [0, 0.92, -0.19] },
    { g: box(1.44, 0.05, 0.4), c: wood, p: [0, 0.12, 0] },
    { g: box(1.44, 0.05, 0.4), c: wood, p: [0, 0.72, 0] },
    { g: box(1.44, 0.05, 0.4), c: wood, p: [0, 1.3, 0] },
    { g: box(1.56, 0.1, 0.44), c: dark, p: [0, 0.05, 0] },
    { g: box(1.62, 0.05, 0.48), c: dark, p: [0, 1.885, 0] },
  ];
}
function bookParts(list: BookSpec[]): Part[] {
  const parts: Part[] = [];
  for (const b of list) {
    const lean = b.lean ?? 0;
    const sn = Math.sin(lean), cs = Math.cos(lean);
    const cx = b.x - sn * b.h * 0.5;
    const cy = b.y + cs * b.h * 0.5;
    parts.push({ g: box(b.w, b.h, b.d), c: b.c, p: [cx, cy, 0.02], r: [0, 0, lean] });
    parts.push({ g: box(b.w * 0.72, 0.004, b.d * 0.82), c: "#efe4c8", p: [cx - sn * b.h * 0.5, cy + cs * b.h * 0.5, 0.015], r: [0, 0, lean] });
    for (const k of [-0.3, 0.3]) {
      parts.push({ g: box(b.w * 0.78, 0.012, 0.008), c: "#e0c890", p: [cx - sn * b.h * k, cy + cs * b.h * k, 0.02 + b.d / 2 + 0.004], r: [0, 0, lean] });
    }
  }
  return parts;
}
function rowBooks(y: number, seed: number, x0: number, x1: number): BookSpec[] {
  const out: BookSpec[] = [];
  let x = x0;
  let i = seed;
  while (x < x1 - 0.08) {
    const w = 0.06 + ((i * 7) % 5) * 0.018;
    const h = 0.26 + ((i * 3) % 6) * 0.035;
    const d = 0.24 + ((i * 5) % 3) * 0.03;
    out.push({ x: x + w / 2, y, w, h, d, c: SPINES[i % SPINES.length]! });
    x += w + 0.008;
    i++;
  }
  return out;
}
/** Bookshelf: framed case, three shelves, varied books with some leaning, a jar on top. Loose books can be knocked off. */
export function BookShelfReal({ position }: { position?: V3 }) {
  const caseGeo = cached("shelfCase", shelfCaseParts);
  const booksGeo = useMemo(() => cached("shelfBooks", () => {
    const top = rowBooks(1.325, 2, -0.68, 0.3);
    // a leaning stack at the right end of the top shelf
    top.push({ x: 0.36, y: 1.325, w: 0.05, h: 0.34, d: 0.26, c: "#7a2a3a", lean: -0.32 });
    top.push({ x: 0.47, y: 1.325, w: 0.05, h: 0.32, d: 0.26, c: "#3a5a8a", lean: -0.36 });
    const mid = rowBooks(0.745, 5, -0.3, 0.68);
    mid.unshift({ x: -0.62, y: 0.745, w: 0.05, h: 0.3, d: 0.26, c: "#a08040", lean: 0.3 });
    mid.unshift({ x: -0.52, y: 0.745, w: 0.06, h: 0.33, d: 0.27, c: "#5a7a3a", lean: 0.28 });
    const low = rowBooks(0.145, 8, -0.68, 0.2);
    // a flat pile of books lying down
    low.push({ x: 0.45, y: 0.145, w: 0.34, h: 0.05, d: 0.26, c: "#6a3a6a" });
    low.push({ x: 0.43, y: 0.195, w: 0.32, h: 0.045, d: 0.25, c: "#b8603a", lean: 0.04 });
    low.push({ x: 0.46, y: 0.24, w: 0.3, h: 0.05, d: 0.24, c: "#3a6a6a", lean: -0.03 });
    return bookParts([...top, ...mid, ...low]);
  }), []);
  return (
    <group position={position} userData={NO_CAM}>
      <Merged geo={caseGeo} />
      <Merged geo={booksGeo} />
      <Jar position={[-0.45, 1.91, 0]} glass="#9ab0a0" lid="#6a4a28" />
      <Jar position={[-0.22, 1.91, 0.02]} glass="#c8a860" lid="#8a3a2a" />
      <FallingBook position={[0.2, 1.91, 0.02]} color="#3a5a8a" />
      <FallingBook position={[0.42, 1.91, 0]} color="#8a3a2a" delay={0.18} />
    </group>
  );
}

// ---------------------------------------------------------------- wall shelf (Shelf in cottages): framed, books, jars, oil lamp
function wallShelfParts(): Part[] {
  const wood = "#5a3d24", dark = "#3e2816";
  return [
    { g: box(1.7, 0.07, 0.4), c: wood, p: [0, 0, 0] },
    { g: box(1.7, 0.07, 0.4), c: wood, p: [0, 0.5, 0] },
    { g: box(0.06, 0.62, 0.38), c: dark, p: [-0.82, 0.24, -0.01] },
    { g: box(0.06, 0.62, 0.38), c: dark, p: [0.82, 0.24, -0.01] },
    { g: box(1.7, 0.6, 0.025), c: "#4a3018", p: [0, 0.25, -0.19] },
    { g: box(0.05, 0.16, 0.05), c: dark, p: [-0.6, -0.1, -0.12], r: [0.6, 0, 0] },
    { g: box(0.05, 0.16, 0.05), c: dark, p: [0.6, -0.1, -0.12], r: [0.6, 0, 0] },
  ];
}
export function WallShelfReal() {
  const geo = cached("wallShelf", wallShelfParts);
  const books = useMemo(() => cached("wallShelfBooks", () => {
    const list = rowBooks(0.035, 1, -0.74, -0.05);
    list.push({ x: 0.0, y: 0.035, w: 0.05, h: 0.27, d: 0.24, c: "#7a2a3a", lean: -0.34 });
    list.push({ x: 0.1, y: 0.035, w: 0.05, h: 0.25, d: 0.24, c: "#c8b070", lean: -0.38 });
    return bookParts(list);
  }), []);
  return (
    <group userData={NO_CAM}>
      <Merged geo={geo} />
      <Merged geo={books} />
      <Jar position={[0.3, 0.035, 0]} glass="#b8c8a0" lid="#7a4a28" />
      <Jar position={[0.5, 0.035, 0.02]} glass="#c89060" lid="#5a3a20" />
      <Jar position={[-0.55, 0.535, 0]} glass="#c8a860" lid="#8a3a2a" />
      <Jar position={[-0.32, 0.535, 0.02]} glass="#9ab0c0" lid="#6a4a28" />
      <OilLamp position={[0.5, 0.535, 0]} />
    </group>
  );
}

// ---------------------------------------------------------------- reactions
const _wp = new THREE.Vector3();
/** A mug that tips over when the hero bumps into its table/stand. Stays tipped until the hero leaves the house. */
export function BumpMug({ position, rotation = 0, color = "#e8dcc0", band = "#b8503a" }: { position: V3; rotation?: number; color?: string; band?: string }) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({ tipped: 0, cool: 0, house: null as string | null, tick: 0 });
  const geo = cached(`mug|${color}|${band}|1`, () => mugParts(color, band, 1));
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return;
    const s = st.current;
    if (s.house !== live.house) { s.house = live.house; s.tipped = 0; }
    s.tick += dt;
    if (s.tick > 0.12 && s.tipped < 1) {
      s.tick = 0;
      (g.parent ?? g).getWorldPosition(_wp);
      if (live.house && s.tipped === 0 && Math.abs(live.x - _wp.x) < 1.35 && Math.abs(live.z - _wp.z) < 0.95 && Math.abs(live.y - _wp.y) < 1.6) s.tipped = 0.001;
    }
    if (s.tipped > 0 && s.tipped < 1) s.tipped = Math.min(1, s.tipped + dt * 3.2);
    const k = s.tipped <= 0 ? 0 : 1 - Math.pow(1 - s.tipped, 2);
    // tip onto its side, pivoting on the base edge
    g.rotation.z = -k * Math.PI * 0.5;
    g.position.y = position[1] + k * 0.062;
    g.position.x = position[0] + k * 0.02;
  });
  return (
    <group ref={ref} position={position} rotation={[0, rotation, 0]} userData={NO_CAM}>
      <Merged geo={geo} />
    </group>
  );
}

/** A book lying on top of a shelf that slides off and falls to the floor when the hero bumps the shelf. */
export function FallingBook({ position, color, delay = 0 }: { position: V3; color: string; delay?: number }) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({ triggered: false, t: 0, done: false, house: null as string | null, tick: 0 });
  const geo = cached("flatbook|" + color, () => [
    { g: box(0.2, 0.045, 0.27), c: color },
    { g: box(0.18, 0.028, 0.012), c: "#efe4c8", p: [0, 0, 0.136] },
    { g: box(0.008, 0.028, 0.24), c: "#efe4c8", p: [0.1, 0, 0] },
  ]);
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return;
    const s = st.current;
    if (s.house !== live.house) {
      s.house = live.house; s.triggered = false; s.t = 0; s.done = false; s.tick = 0;
      g.position.set(...position); g.rotation.set(0, 0, 0);
    }
    if (s.done) return;
    if (!s.triggered) {
      s.tick += dt;
      if (s.tick < 0.15) return;
      s.tick = 0;
      (g.parent ?? g).getWorldPosition(_wp);
      if (live.house && Math.abs(live.x - _wp.x) < 1.25 && Math.abs(live.z - _wp.z) < 1.0 && Math.abs(live.y - _wp.y) < 1.6) s.triggered = true;
      return;
    }
    s.t += Math.min(dt, 0.1);
    const t = s.t - delay;
    if (t <= 0) return;
    const slide = Math.min(1, t / 0.35);
    const fall = Math.max(0, t - 0.35);
    const fullDrop = Math.max(0, position[1] - 0.108);
    const duration = Math.sqrt(fullDrop / 4.9);
    const ft = Math.min(fall, duration);
    g.position.z = position[2] + slide * 0.27 + ft * 0.35;
    g.position.y = position[1] - Math.min(fullDrop, 4.9 * ft * ft);
    g.rotation.x = (ft / duration) * Math.PI;
    if (fall >= duration) { g.rotation.y = position[0] > 0.3 ? 0.35 : -0.3; s.done = true; }
  });
  return (
    <group ref={ref} position={position} userData={NO_CAM}>
      <Merged geo={geo} castShadow={false} />
    </group>
  );
}
