import * as THREE from "three";

/**
 * NUM-88 BANANA_PALM (Kal's screenshot: a blocky brown square post, flat diamond slab leaves and rectangular stick
 * bananas). Shared sculpted parts for the banana palms (pantryPlay.tsx BananaPlant and the forage banana plant):
 *  - a curved, tapered trunk of stacked rings, slightly leaning, with soft leaf-scar bands;
 *  - long arched fronds: a drooping midrib with a lens-shaped blade that splits into soft finger lobes;
 *  - curved banana "fingers" in a hanging bunch.
 * Pure geometry (vertex colours), so each palm stays a couple of draw calls.
 */

type Buf = { pos: number[]; col: number[]; idx: number[] };
const C = new THREE.Color();

function push(b: Buf, x: number, y: number, z: number, hex: string, k = 1) {
  C.set(hex);
  b.pos.push(x, y, z);
  b.col.push(C.r * k, C.g * k, C.b * k);
  return b.pos.length / 3 - 1;
}

function finish(b: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  return g;
}

export const PALM_H = 2.7;
/** Trunk centre line: gentle lean toward +x, base at y 0. */
export function trunkAt(t: number): [number, number, number] {
  return [0.34 * t * t, PALM_H * t, 0.08 * Math.sin(t * 2.2)];
}

export function palmTrunkGeo() {
  const b: Buf = { pos: [], col: [], idx: [] };
  const SEG = 12, SIDES = 9;
  const rings: number[][] = [];
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG;
    const [cx, cy, cz] = trunkAt(t);
    const r = 0.2 - 0.09 * t + 0.1 * Math.max(0, 1 - t * 5);
    const ring: number[] = [];
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      const band = s % 2 === 0 ? 1 : 0.88;
      ring.push(push(b, cx + Math.cos(a) * r, cy - 0.08, cz + Math.sin(a) * r, s % 2 ? "#6f5a30" : "#8a7240", band * (0.85 + 0.2 * t)));
    }
    rings.push(ring);
  }
  for (let s = 0; s < SEG; s++)
    for (let k = 0; k < SIDES; k++) {
      const a = rings[s]![k]!, c = rings[s]![(k + 1) % SIDES]!, d = rings[s + 1]![k]!, e = rings[s + 1]![(k + 1) % SIDES]!;
      b.idx.push(a, c, d, c, e, d);
    }
  return finish(b);
}

/** One arched frond growing from the crown toward azimuth az. */
function frond(b: Buf, az: number, len: number, rise: number, droop: number, wide: number, tint: number) {
  const top = trunkAt(1);
  const dx = Math.cos(az), dz = Math.sin(az);
  const sx = -dz, sz = dx;
  const ROWS = 12;
  const L: number[] = [], M: number[] = [], R: number[] = [];
  for (let i = 0; i <= ROWS; i++) {
    const s = i / ROWS;
    const horiz = len * s * (1 - 0.08 * s);
    const y = rise * Math.sin(s * 1.25) - droop * s * s * len;
    const px = top[0] + dx * horiz, py = top[1] + y - 0.05, pz = top[2] + dz * horiz;
    // lens-shaped blade; odd rows pinch in to suggest the feathered splits of a banana leaf
    let w = wide * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, s * 1.02), 0.75)), 0.8);
    if (i % 2 === 1 && i > 2) w *= 0.8;
    if (i === 0) w = wide * 0.12;
    const shade = 0.78 + 0.3 * s;
    const mid = tint ? "#3c7a30" : "#4a8a36";
    const edge = tint ? "#5ea03e" : "#79b84a";
    M.push(push(b, px, py + 0.025, pz, mid, shade * 0.9));
    L.push(push(b, px + sx * w, py - 0.05 * s - w * 0.18, pz + sz * w, edge, shade));
    R.push(push(b, px - sx * w, py - 0.05 * s - w * 0.18, pz - sz * w, edge, shade));
  }
  for (let i = 0; i < ROWS; i++) {
    b.idx.push(M[i]!, L[i]!, M[i + 1]!, L[i]!, L[i + 1]!, M[i + 1]!);
    b.idx.push(M[i]!, M[i + 1]!, R[i]!, R[i]!, M[i + 1]!, R[i + 1]!);
  }
}

export function palmFrondsGeo() {
  const b: Buf = { pos: [], col: [], idx: [] };
  const N = 7;
  for (let f = 0; f < N; f++) {
    const az = (f / N) * Math.PI * 2 + 0.35;
    frond(b, az, 1.75 + (f % 3) * 0.18, 0.75 + (f % 2) * 0.2, 0.62 + (f % 3) * 0.08, 0.36 + (f % 2) * 0.06, f % 2);
  }
  // two younger leaves standing up in the middle
  for (let f = 0; f < 2; f++) frond(b, f * 2.9 + 1.2, 1.0, 1.25, 0.25, 0.24, f);
  return finish(b);
}

/** A curved banana finger: a bent tube tapering to both ends, curving in the XY plane. */
export function bananaFingerGeo(len = 0.34, rad = 0.05, bend = 0.9) {
  const b: Buf = { pos: [], col: [], idx: [] };
  const SEG = 7, SIDES = 6;
  const rings: number[][] = [];
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG;
    const a = (t - 0.5) * bend;
    const cx = Math.sin(a) * len * 0.9, cy = (t - 0.5) * len;
    const r = rad * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.08 + t * 0.84))) ** 0.6 * (t > 0.92 || t < 0.08 ? 0.55 : 1);
    const tx = Math.cos(a), ty = 1;
    const tl = Math.hypot(tx, ty);
    const nx = ty / tl, ny = -tx / tl;
    const ring: number[] = [];
    for (let k = 0; k < SIDES; k++) {
      const p = (k / SIDES) * Math.PI * 2;
      const u = Math.cos(p) * r, v = Math.sin(p) * r * 0.9;
      ring.push(push(b, cx + nx * u, cy + ny * u, v, k % 2 ? "#f2cf3e" : "#e6bf2e", 0.9 + 0.15 * t));
    }
    rings.push(ring);
  }
  for (let s = 0; s < SEG; s++)
    for (let k = 0; k < SIDES; k++) {
      const a = rings[s]![k]!, c = rings[s]![(k + 1) % SIDES]!, d = rings[s + 1]![k]!, e = rings[s + 1]![(k + 1) % SIDES]!;
      b.idx.push(a, d, c, c, d, e);
    }
  return finish(b);
}

/** A hanging bunch: a curved stalk with two tiers of curved fingers, merged. */
export function bananaBunchGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const stalk = new THREE.CylinderGeometry(0.025, 0.035, 0.42, 6);
  stalk.translate(0, 0.2, 0);
  parts.push(stalk.index ? stalk.toNonIndexed() : stalk);
  for (let tier = 0; tier < 2; tier++) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + tier * 0.6;
      const f = bananaFingerGeo(0.3 - tier * 0.03, 0.045, 1.0).toNonIndexed();
      f.rotateZ(Math.PI); // hang downward, curve outward
      f.rotateY(-a);
      f.translate(Math.cos(a) * 0.07, -0.16 - tier * 0.12, Math.sin(a) * 0.07);
      parts.push(f);
    }
  }
  // merge manually (positions + colours)
  const b: Buf = { pos: [], col: [], idx: [] };
  const stalkCol = new THREE.Color("#5a4a22");
  for (const p of parts) {
    const base = b.pos.length / 3;
    const pos = p.getAttribute("position");
    const col = p.getAttribute("color");
    for (let i = 0; i < pos.count; i++) {
      b.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (col) b.col.push(col.getX(i), col.getY(i), col.getZ(i));
      else b.col.push(stalkCol.r, stalkCol.g, stalkCol.b);
    }
    const ix = p.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) b.idx.push(base + ix.getX(i));
    else for (let i = 0; i < pos.count; i++) b.idx.push(base + i);
  }
  return finish(b);
}
