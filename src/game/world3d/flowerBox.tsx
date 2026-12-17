import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 551 FLOWER_BOXES (NUM-92): a sculpted miniature wooden window box (front / back planks, end caps, bottom, two
 * brackets, dark soil) planted with real little flowers: a stem, two leaves and a bloom of five petals round a seed
 * centre each, after the yard flowers' look. Replaces the green ball in a pot and the flat coloured block.
 * One merged, vertex-coloured mesh per size / colours (cached), so it is a single draw and sits happily in StaticMerge.
 * Local frame: long side along x (length w), front faces +z, bottom of the box at y 0.
 */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BALL = new THREE.SphereGeometry(1, 7, 5);
const STEM = new THREE.CylinderGeometry(1, 1, 1, 5);
const CACHE = new Map<string, THREE.BufferGeometry>();
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });

function rnd(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Pieces of one box: [geometry, position, scale, euler, colour]. Exported for the node test (count / bounds). */
export type FlowerPiece = { g: "box" | "ball" | "stem"; p: [number, number, number]; s: [number, number, number]; r: [number, number, number]; c: string };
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
    out.push({ g: "stem", p: [x + Math.sin(lean) * h * 0.5, base + h / 2, zz], s: [0.01, h, 0.01], r: [0, 0, -lean], c: leaf2 });
    for (const sd of [-1, 1]) out.push({ g: "ball", p: [x + sd * 0.035 + Math.sin(lean) * h * 0.25, base + h * (sd < 0 ? 0.3 : 0.5), zz], s: [0.045, 0.012, 0.022], r: [0, sd * 0.6, sd * 0.5], c: sd < 0 ? leaf : leaf2 });
    const bx = x + Math.sin(lean) * h, by = base + h;
    const col = blooms[i % blooms.length]!;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rnd(seed + i, 5);
      out.push({ g: "ball", p: [bx + Math.cos(a) * 0.028, by, zz + Math.sin(a) * 0.028 + 0.004], s: [0.03, 0.011, 0.018], r: [0, -a, 0.35], c: col });
    }
    out.push({ g: "ball", p: [bx, by + 0.008, zz + 0.004], s: [0.016, 0.014, 0.016], r: [0, 0, 0], c: "#f2c84a" });
  }
  return out;
}

function buildGeo(w: number, blooms: string[], wood: string, seed: number) {
  const key = [w.toFixed(2), blooms.join(","), wood, seed].join("|");
  const hit = CACHE.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  for (const pc of flowerBoxPieces(w, blooms, wood, seed)) {
    const g = (pc.g === "box" ? BOX : pc.g === "ball" ? BALL : STEM).clone();
    q.setFromEuler(new THREE.Euler(pc.r[0], pc.r[1], pc.r[2]));
    m.compose(new THREE.Vector3(...pc.p), q, new THREE.Vector3(...pc.s));
    g.applyMatrix4(m);
    c.set(pc.c);
    const n = g.getAttribute("position").count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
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
  const geo = useMemo(() => buildGeo(w, blooms, wood, seed), [w, blooms, wood, seed]);
  return <mesh geometry={geo} material={MAT} position={position} rotation={rotation} castShadow />;
}
