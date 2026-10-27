import { useMemo } from "react";
import * as THREE from "three";

/**
 * Run 158 BUG01/04 (Payton): every side stump was a bare 8-sided cylinder. This is a real cut stump: an uneven
 * bark wall that flares into four root spurs, a pale cut top with growth rings and a dark heart, a splintered
 * lip on one side. Built once per radius/height and cached; vertex colours, one draw call.
 */
const cache = new Map<string, THREE.BufferGeometry>();
function stumpGeo(r: number, h: number) {
  const key = `${r.toFixed(2)}:${h.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, col: string) => {
    const geo = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(col);
    const n = geo.getAttribute("position").count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = 0.88 + ((i * 7919) % 23) / 100;
      a.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
    if (geo.getAttribute("uv")) geo.deleteAttribute("uv");
    parts.push(geo);
  };
  // Bark wall: lumpy, wider at the foot, a slanted splintered top edge.
  const wall = new THREE.CylinderGeometry(r * 0.92, r * 1.12, h, 11, 3, true);
  const p = wall.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const bump = 1 + Math.sin(a * 5 + 1.3) * 0.06 + Math.sin(a * 11) * 0.03;
    p.setXYZ(i, x * bump, y + (y > 0 ? Math.max(0, Math.cos(a - 0.6)) * h * 0.16 : 0), z * bump);
  }
  wall.translate(0, h / 2, 0);
  paint(wall, "#5a3c22");
  // Cut top: pale wood disc, rings, dark heart.
  const top = new THREE.CircleGeometry(r * 0.9, 11);
  top.rotateX(-Math.PI / 2);
  top.translate(0, h + 0.005, 0);
  paint(top, "#c7a477");
  for (const [rr, col] of [[0.66, "#a98457"], [0.42, "#b8936a"], [0.16, "#6a4a2a"]] as const) {
    const ring = new THREE.RingGeometry(r * rr - 0.018, r * rr, 14);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, h + 0.01, 0);
    paint(ring, col);
  }
  // Splinters on the high side.
  for (let k = 0; k < 3; k++) {
    const sp = new THREE.ConeGeometry(0.035, 0.14 + k * 0.04, 3);
    const a = 0.3 + k * 0.32;
    sp.translate(Math.cos(a) * r * 0.82, h + 0.08 + k * 0.02, Math.sin(a) * r * 0.82);
    paint(sp, "#8a6440");
  }
  // Root spurs.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.62 + 0.4;
    const root = new THREE.ConeGeometry(r * 0.32, r * 1.1, 5);
    root.rotateZ(Math.PI / 2 - 0.35);
    root.rotateY(-a);
    root.translate(Math.cos(a) * r * 1.0, r * 0.12, Math.sin(a) * r * 1.0);
    paint(root, "#4e3420");
  }
  const geo = mergeAll(parts);
  cache.set(key, geo);
  return geo;
}
function mergeAll(parts: THREE.BufferGeometry[]) {
  let n = 0;
  for (const g of parts) n += g.getAttribute("position").count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.getAttribute("position").array as Float32Array, o * 3);
    col.set(g.getAttribute("color").array as Float32Array, o * 3);
    o += g.getAttribute("position").count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

export function Stump({ r = 0.42, h = 0.4, position, rotation = 0 }: { r?: number; h?: number; position?: [number, number, number]; rotation?: number }) {
  const geo = useMemo(() => stumpGeo(r, h), [r, h]);
  return <mesh geometry={geo} material={MAT} position={position} rotation={[0, rotation, 0]} castShadow receiveShadow />;
}
