// Run 158 BRIEF19 sweep: shared geometry for small path props that were primitives.
// - flowerHeadGeo: five soft cupped petals round a flat seed disc (was one faceted icosahedron per bloom, which read
//   as a loose gem on the verge). Tinted per instance.
// - flowerStemGeo: a thin stem with two leaf blades and the seed disc, vertex-coloured (one colour for all).
// - lanternFrameGeo / lanternGlassGeo: a four-post iron lantern with a hipped cap, finial and base plate around a
//   glowing pane (was a pale box under a black four-sided cone).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

let head: THREE.BufferGeometry | null = null;
export function flowerHeadGeo() {
  if (head) return head;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.CircleGeometry(0.055, 12);
    p.scale(0.6, 1, 1);
    // cup the petal and stand it up in a bowl so it does not read as a flat paper pinwheel
    const a = p.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < a.count; k++) a.setZ(k, a.getZ(k) + a.getY(k) * a.getY(k) * 16);
    p.translate(0, 0.048, 0);
    p.rotateX(-Math.PI / 2 + 0.92);
    p.rotateY((i / 5) * Math.PI * 2);
    parts.push(p.toNonIndexed());
  }
  const mid = new THREE.CylinderGeometry(0.012, 0.022, 0.016, 8);
  mid.translate(0, 0.012, 0);
  parts.push(mid.toNonIndexed());
  head = mergeGeometries(parts)!;
  head.computeVertexNormals();
  parts.forEach((g) => g.dispose());
  return head;
}

let stem: THREE.BufferGeometry | null = null;
export function flowerStemGeo() {
  if (stem) return stem;
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  };
  const s = new THREE.CylinderGeometry(0.008, 0.012, 0.16, 5, 1, true).translate(0, -0.08, 0).toNonIndexed();
  const disc = new THREE.CylinderGeometry(0.022, 0.026, 0.018, 8).translate(0, 0.012, 0).toNonIndexed();
  const leaf = (yaw: number, h: number) => {
    const l = new THREE.CircleGeometry(0.045, 6);
    l.scale(0.35, 1, 1);
    l.translate(0, 0.045, 0);
    l.rotateX(-0.9);
    l.rotateY(yaw);
    l.translate(0, -h, 0);
    return l.toNonIndexed();
  };
  const parts = [paint(s, "#4f7a30"), paint(disc, "#e8b830"), paint(leaf(0.4, 0.12), "#5a8a34"), paint(leaf(3.4, 0.08), "#4f7a30")];
  stem = mergeGeometries(parts)!;
  stem.computeVertexNormals();
  parts.forEach((g) => g.dispose());
  return stem;
}

let frame: THREE.BufferGeometry | null = null;
export function lanternFrameGeo() {
  if (frame) return frame;
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) parts.push(new THREE.BoxGeometry(0.03, 0.3, 0.03).translate(x * 0.12, 0, z * 0.12));
  parts.push(new THREE.BoxGeometry(0.3, 0.035, 0.3).translate(0, -0.165, 0)); // base plate
  parts.push(new THREE.BoxGeometry(0.27, 0.025, 0.27).translate(0, 0.16, 0)); // top band
  parts.push(new THREE.ConeGeometry(0.23, 0.15, 4, 1).rotateY(Math.PI / 4).translate(0, 0.245, 0)); // hipped cap
  parts.push(new THREE.CylinderGeometry(0.012, 0.02, 0.07, 6).translate(0, 0.35, 0)); // finial
  parts.push(new THREE.TorusGeometry(0.035, 0.009, 4, 8).translate(0, 0.4, 0)); // hanging ring
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  frame = mergeGeometries(flat)!;
  frame.computeVertexNormals();
  return frame;
}

let glass: THREE.BufferGeometry | null = null;
export function lanternGlassGeo() {
  if (glass) return glass;
  glass = new THREE.CylinderGeometry(0.1, 0.09, 0.27, 8);
  return glass;
}
