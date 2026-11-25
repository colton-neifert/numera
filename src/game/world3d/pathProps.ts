// Run 158 BRIEF19 sweep: shared geometry for small path props that were primitives.
// - flowerHeadGeo: five soft cupped petals round a flat seed disc (was one faceted icosahedron per bloom, which read
//   as a loose gem on the verge). Tinted per instance.
// - flowerStemGeo: a thin stem with two leaf blades and the seed disc, vertex-coloured (one colour for all).
// - lanternFrameGeo / lanternGlassGeo: a four-post iron lantern with a hipped cap, finial and base plate around a
//   glowing pane (was a pale box under a black four-sided cone).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { wildflowerHeadGeo, wildflowerStemGeo } from "./wildflowers";

let head: THREE.BufferGeometry | null = null;
export function flowerHeadGeo() {
  if (head) return head;
  // Look pass run303: shaped teardrop petals and a raised floret centre, not a disc pinwheel.
  head = wildflowerHeadGeo("daisy");
  return head;
}

let stem: THREE.BufferGeometry | null = null;
export function flowerStemGeo() {
  if (stem) return stem;
  stem = wildflowerStemGeo();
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
