import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FLOWER_PART, wildflowerStemGeo } from "./wildflowers";

/**
 * Run 551 FLOWER_BOXES (NUM-92): a sculpted miniature wooden window box (front / back planks, end caps, bottom, two
 * brackets, dark soil) planted with real little flowers: a stem, one large rounded pointed leaf and a bloom of five petals round a seed
 * centre each, after the yard flowers' look. The rounded leaves all share one shape. Replaces the green ball in a pot and the flat coloured block.
 * One merged, vertex-coloured mesh per size / colours (cached), so it is a single draw and sits happily in StaticMerge.
 * Local frame: long side along x (length w), front faces +z, bottom of the box at y 0.
 */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 7, 5);
const CACHE = new Map<string, THREE.BufferGeometry>();
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** The shared single-leaf stem, split into stem and leaf so each keeps its own colour. */
function sharedPart(part: number) {
  const src = wildflowerStemGeo();
  const uv = src.getAttribute("uv");
  const ids: number[] = [];
  const map = new Map<number, number>();
  for (let i = 0; i < uv.count; i++) if (uv.getX(i) === part) { map.set(i, ids.length); ids.push(i); }
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const a = src.getAttribute(name);
    const arr: number[] = [];
    for (const i of ids) for (let k = 0; k < a.itemSize; k++) arr.push(a.getComponent(i, k));
    g.setAttribute(name, new THREE.Float32BufferAttribute(arr, a.itemSize));
  }
  const index = src.getIndex()!;
  const idx: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    if (map.has(a)) idx.push(map.get(a)!, map.get(index.getX(i + 1))!, map.get(index.getX(i + 2))!);
  }
  g.setIndex(idx);
  return g;
}
let shared: { stem: THREE.BufferGeometry; leaf: THREE.BufferGeometry } | null = null;

function rnd(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Pieces of one box: [geometry, position, scale, euler, colour]. Exported for the node test (count / bounds). */
export type FlowerPiece = { g: "box" | "ball" | "stem" | "leaf"; p: [number, number, number]; s: [number, number, number]; r: [number, number, number]; c: string };
export function flowerBoxPieces(w: number, blooms: string[], wood: string, seed = 1): FlowerPiece[] {
  const out: FlowerPiece[] = [];
  const D = 0.26, Hh = 0.2, t = 0.035;
  const dark = new THREE.Color(wood).multiplyScalar(0.72).getStyle();
  out.push({ g: "box", p: [0, Hh / 2, D / 2 - t / 2], s: [w, Hh, t], r: [0, 0, 0], c: wood });
  out.push({ g: "box", p: [0, Hh / 2, -D / 2 + t / 2], s: [w, Hh, t], r: [0, 0, 0], c: dark });
  for (const sx of [-1, 1]) out.push({ g: "box", p: [sx * (w / 2 - t / 2), Hh / 2, 0], s: [t, Hh + 0.02, D], r: [0, 0, 0], c: dark });
  out.push({ g: "box", p: [0, t / 2, 0], s: [w, t, D], r: [0, 0, 0], c: dark });
  // A trim rail along the front top edge and two brackets under it.
  out.push({ g: "box", p: [0, Hh - 0.01, D / 2 + 0.005], s: [w + 0.04, 0.03, 0.03], r: [0, 0, 0], c: dark });
  for (const sx of [-1, 1]) out.push({ g: "box", p: [sx * w * 0.32, -0.06, -0.02], s: [0.04, 0.12, D * 0.8], r: [0.5, 0, 0], c: dark });
  out.push({ g: "box", p: [0, Hh - 0.03, 0], s: [w - 2 * t, 0.02, D - 2 * t], r: [0, 0, 0], c: "#4a3220" });
  const n = Math.max(3, Math.round(w / 0.15));
  const leaf = "#4f8a3a", leaf2 = "#3d7430";
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + t + 0.06 + ((w - 2 * t - 0.12) * i) / Math.max(1, n - 1) + (rnd(seed + i, 1) - 0.5) * 0.03;
    const zz = (rnd(seed + i, 2) - 0.5) * 0.1;
    const h = 0.14 + rnd(seed + i, 3) * 0.1;
    const lean = (rnd(seed + i, 4) - 0.5) * 0.35;
    const base = Hh - 0.03;
    // Keep the big leaf facing out of the window, alternating left and right.
    const yaw = (i % 2 ? 0.8 : -0.8) + lean * 0.5 - 0.6;
    const k = h / 0.18;
    out.push({ g: "stem", p: [x, base, zz], s: [k, k, k], r: [0, yaw, 0], c: leaf2 });
    // Enlarge the leaf about its attachment point so it stays on the stem.
    const lw = k * 1.35;
    const t = 1 / 3;
    const bend = 0.028 * (t * t * 0.85 + Math.sin(t * Math.PI) * 0.2);
    const ax = bend * Math.cos(0.4), az = -bend * Math.sin(0.4);
    const d = k - lw;
    out.push({
      g: "leaf",
      p: [x + d * (ax * Math.cos(yaw) + az * Math.sin(yaw)), base + d * 0.06, zz + d * (-ax * Math.sin(yaw) + az * Math.cos(yaw))],
      s: [lw, lw, lw], r: [0, yaw, 0], c: i % 2 ? leaf : leaf2,
    });
    const tx = 0.028 * Math.cos(0.4) * k, tz = -0.028 * Math.sin(0.4) * k;
    const bx = x + tx * Math.cos(yaw) + tz * Math.sin(yaw), by = base + h;
    const bz = zz - tx * Math.sin(yaw) + tz * Math.cos(yaw);
    const col = blooms[i % blooms.length]!;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rnd(seed + i, 5);
      out.push({ g: "ball", p: [bx + Math.cos(a) * 0.028, by, bz + Math.sin(a) * 0.028 + 0.004], s: [0.03, 0.011, 0.018], r: [0, -a, 0.35], c: col });
    }
    out.push({ g: "ball", p: [bx, by + 0.008, bz + 0.004], s: [0.016, 0.014, 0.016], r: [0, 0, 0], c: "#f2c84a" });
  }
  return out;
}

export function flowerBoxGeo(w: number, blooms: string[], wood: string, seed: number) {
  const key = [w.toFixed(2), blooms.join(","), wood, seed].join("|");
  const hit = CACHE.get(key);
  if (hit) return hit;
  shared ??= { stem: sharedPart(FLOWER_PART.stem), leaf: sharedPart(FLOWER_PART.leaf) };
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  for (const pc of flowerBoxPieces(w, blooms, wood, seed)) {
    const g = (pc.g === "box" ? BOX : pc.g === "ball" ? BALL : shared![pc.g]).clone();
    q.setFromEuler(new THREE.Euler(pc.r[0], pc.r[1], pc.r[2]));
    m.compose(new THREE.Vector3(...pc.p), q, new THREE.Vector3(...pc.s));
    g.applyMatrix4(m);
    c.set(pc.c);
    const n = g.getAttribute("position").count;
    const col = new Float32Array(n * 3);
    const uv = g.getAttribute("uv");
    for (let i = 0; i < n; i++) {
      const shade = pc.g === "leaf" ? (0.88 + 0.3 * uv.getY(i)) * (i % 3 === 1 ? 1.1 : 1) : 1;
      col.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  CACHE.set(key, merged);
  return merged;
}

export function FlowerBox({
  position,
  rotation,
  w = 1,
  blooms = ["#e0508a", "#f6f0e8", "#f0a040"],
  wood = "#7a5432",
  seed = 1,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  w?: number;
  blooms?: string[];
  wood?: string;
  seed?: number;
}) {
  const geo = useMemo(() => flowerBoxGeo(w, blooms, wood, seed), [w, blooms, wood, seed]);
  return <mesh geometry={geo} material={MAT} position={position} rotation={rotation} castShadow />;
}
