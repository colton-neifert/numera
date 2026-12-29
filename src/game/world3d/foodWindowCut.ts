// NUM-188: cut a real serving opening out of the tagged house's rendered geometry (walls, foundation, small windows,
// flower boxes and side trim). Works after StaticMerge and always makes new geometry: merged geometry is shared.
import * as THREE from "three";
import { BAY_HALF_W, type WindowSpot } from "./foodWindowSpots";

type V = { p: number[]; a: number[] };

export function cutGeometry(src: THREE.BufferGeometry, toWindow: THREE.Matrix4, spot: WindowSpot): THREE.BufferGeometry | null {
  const pos = src.getAttribute("position");
  if (!pos) return null;
  const lo = [-BAY_HALF_W, -0.35, -spot.depth - 0.12];
  const hi = [BAY_HALF_W, spot.top, 1.15];
  if (!src.boundingBox) src.computeBoundingBox();
  const bb = src.boundingBox!.clone().applyMatrix4(toWindow);
  if (bb.max.x < lo[0]! || bb.min.x > hi[0]! || bb.max.y < lo[1]! || bb.min.y > hi[1]! || bb.max.z < lo[2]! || bb.min.z > hi[2]!) return null;

  const names = Object.keys(src.attributes);
  const attrs = names.map((n) => src.getAttribute(n));
  const offsets: number[] = [];
  let stride = 0;
  for (const a of attrs) {
    offsets.push(stride);
    stride += a.itemSize;
  }
  const cache = new Map<number, V>();
  const tv = new THREE.Vector3();
  const get = (i: number): V => {
    let v = cache.get(i);
    if (v) return v;
    const a: number[] = [];
    for (const at of attrs) {
      const vals = [at.getX(i), at.itemSize > 1 ? at.getY(i) : 0, at.itemSize > 2 ? at.getZ(i) : 0, at.itemSize > 3 ? at.getW(i) : 0];
      for (let k = 0; k < at.itemSize; k++) a.push(vals[k]!);
    }
    tv.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(toWindow);
    v = { p: [tv.x, tv.y, tv.z], a };
    cache.set(i, v);
    return v;
  };
  const mix = (a: V, b: V, t: number): V => ({
    p: a.p.map((x, i) => x + (b.p[i]! - x) * t),
    a: a.a.map((x, i) => x + (b.a[i]! - x) * t),
  });
  const split = (poly: V[], axis: number, bound: number, sign: number): [V[], V[]] => {
    const inside: V[] = [], outside: V[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
      const da = (a.p[axis]! - bound) * sign;
      const db = (b.p[axis]! - bound) * sign;
      if (da >= 0) inside.push(a);
      else outside.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const m = mix(a, b, da / (da - db));
        inside.push(m);
        outside.push(m);
      }
    }
    return [inside, outside];
  };

  const index = src.getIndex();
  const count = index ? index.count : pos.count;
  const out: number[] = [];
  const groups: { start: number; count: number; materialIndex?: number }[] = [];
  let changed = false;
  let written = 0;
  const emit = (v: V) => {
    for (const x of v.a) out.push(x);
    written++;
  };
  const ranges = src.groups.length ? src.groups : [{ start: 0, count, materialIndex: 0 }];
  for (const r of ranges) {
    const start = written;
    const end = Math.min(count, r.start + r.count);
    for (let i = r.start; i + 2 < end; i += 3) {
      const tri = [0, 1, 2].map((k) => get(index ? index.getX(i + k) : i + k));
      let miss = false;
      for (let ax = 0; ax < 3 && !miss; ax++) {
        const a = tri[0]!.p[ax]!, b = tri[1]!.p[ax]!, c = tri[2]!.p[ax]!;
        if (Math.max(a, b, c) <= lo[ax]! || Math.min(a, b, c) >= hi[ax]!) miss = true;
      }
      if (miss) {
        tri.forEach(emit);
        continue;
      }
      let rest = tri;
      const kept: V[][] = [];
      for (let ax = 0; ax < 3 && rest.length; ax++) {
        for (const side of [0, 1]) {
          if (!rest.length) break;
          const [inside, outside] = split(rest, ax, side === 0 ? lo[ax]! : hi[ax]!, side === 0 ? 1 : -1);
          if (outside.length >= 3) kept.push(outside);
          rest = inside;
        }
      }
      if (rest.length >= 3) {
        changed = true;
        for (const poly of kept)
          for (let k = 1; k + 1 < poly.length; k++) {
            emit(poly[0]!);
            emit(poly[k]!);
            emit(poly[k + 1]!);
          }
      } else tri.forEach(emit);
    }
    if (src.groups.length) groups.push({ start, count: written - start, materialIndex: r.materialIndex });
  }
  if (!changed) return null;
  const g = new THREE.BufferGeometry();
  names.forEach((n, j) => {
    const size = attrs[j]!.itemSize;
    const arr = new Float32Array(written * size);
    for (let i = 0; i < written; i++) for (let k = 0; k < size; k++) arr[i * size + k] = out[i * stride + offsets[j]! + k]!;
    g.setAttribute(n, new THREE.BufferAttribute(arr, size));
  });
  for (const gr of groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

type Rec = { original: THREE.BufferGeometry; cut: THREE.BufferGeometry };

/** Scans only the tagged house groups. Re-cuts when StaticMerge or a remount replaces a mesh. */
export class HouseCutter {
  private seen = new WeakMap<THREE.Mesh, { geometry: THREE.BufferGeometry; matrix: string }>();
  private cuts = new Map<THREE.Mesh, Rec>();
  private inv = new THREE.Matrix4();
  private rel = new THREE.Matrix4();

  update(scene: THREE.Object3D, root: THREE.Object3D, spot: WindowSpot) {
    root.updateWorldMatrix(true, false);
    this.inv.copy(root.matrixWorld).invert();
    const name = "fw188-house-" + spot.house;
    const visit = (h: THREE.Object3D) => {
      h.updateWorldMatrix(true, true);
      h.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.geometry || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
        // Roofs stay whole. Hidden originals under StaticMerge are left alone: when the house is baked again the new
        // merged mesh is cut on the next pass.
        if (m.userData.grapple === "roof" || !m.visible) return;
        this.rel.multiplyMatrices(this.inv, m.matrixWorld);
        const matrix = this.rel.elements.map((e) => e.toFixed(3)).join(",");
        const prev = this.seen.get(m);
        if (prev && prev.geometry === m.geometry && prev.matrix === matrix) return;
        let original = m.geometry;
        const old = this.cuts.get(m);
        if (old) {
          if (m.geometry === old.cut) original = old.original;
          old.cut.dispose();
          this.cuts.delete(m);
        }
        const cut = cutGeometry(original, this.rel, spot);
        if (cut) {
          m.geometry = cut;
          this.cuts.set(m, { original, cut });
        } else m.geometry = original;
        this.seen.set(m, { geometry: m.geometry, matrix });
      });
    };
    const search = (o: THREE.Object3D) => {
      if (o.name === name) {
        visit(o);
        return;
      }
      for (const c of o.children) search(c);
    };
    search(scene);
    for (const [m, r] of this.cuts) {
      if (!inScene(m, scene)) {
        if (m.geometry === r.cut) m.geometry = r.original;
        r.cut.dispose();
        this.cuts.delete(m);
      }
    }
  }

  dispose() {
    for (const [m, r] of this.cuts) {
      if (m.geometry === r.cut) m.geometry = r.original;
      r.cut.dispose();
    }
    this.cuts.clear();
  }
}

function inScene(o: THREE.Object3D, scene: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === scene) return true;
  return false;
}
