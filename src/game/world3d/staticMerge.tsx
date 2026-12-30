import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 66 (iPad perf): bakes a small static sub-assembly (an ear pair, a hand) into one draw call per look.
 * Children render as usual; after each commit, meshes under the wrapper that share a material setup (same type,
 * shading, flags, shadow casting) are merged into one mesh in the wrapper's own space and the originals are hidden.
 * Plain opaque parts that differ only in colour share one mesh too: each part's colour is baked into a vertex colour
 * on a white copy of the material (diffuse x vertex colour is the same colour, rim light included, since the rim
 * reads diffuseColor). Parts with glow, a texture or transparency only merge with identical colours. Nothing changes
 * on screen. Only wrap subtrees whose parts never move or toggle on their own;
 * the wrapper itself may move freely, since everything is baked relative to it. Tag a moving part (door, glowing
 * window, smoke) with userData={{ live: true }} and it is skipped.
 */
export function StaticMerge({ children }: { children: ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const state = useRef<St>({ key: "", merged: [], hidden: [] });
  useLayoutEffect(() => {
    const g = root.current;
    if (g) rebuild(g, state.current);
  });
  useLayoutEffect(() => {
    const st = state.current;
    ALL.add(st);
    return () => {
      ALL.delete(st);
      for (const m of st.merged) dropMerged(m);
    };
  }, []);
  return <group ref={root}>{children}</group>;
}

type Mat = THREE.Material & Partial<THREE.MeshPhongMaterial>;
/** Opaque, untextured, no glow, no vertex colours of its own: its colour can move into a vertex colour. */
function tintable(a: Mat) {
  return Boolean(a.color) && !a.map && !a.transparent && !a.vertexColors && (!a.emissive || a.emissiveIntensity === 0 || a.emissive.getHex() === 0);
}
function matKey(m: THREE.Mesh) {
  const a = m.material as Mat;
  const tint = tintable(a);
  return [
    a.type,
    tint ? "tint" : a.color?.getHexString(),
    tint ? "" : a.emissive?.getHexString(),
    tint ? "" : a.emissiveIntensity,
    a.map?.uuid ?? "",
    a.flatShading ? 1 : 0,
    a.transparent ? 1 : 0,
    a.opacity,
    a.side,
    a.vertexColors ? 1 : 0,
    a.depthWrite ? 1 : 0,
    a.specular?.getHexString() ?? "",
    (a as unknown as Partial<THREE.MeshStandardMaterial>).roughness ?? "",
    (a as unknown as Partial<THREE.MeshStandardMaterial>).metalness ?? "",
    (a as unknown as Partial<THREE.MeshStandardMaterial>).envMapIntensity ?? "",
    a.shininess ?? "",
    a.customProgramCacheKey?.() ?? "",
    m.castShadow ? 1 : 0,
    m.receiveShadow ? 1 : 0,
    m.renderOrder,
  ].join("|");
}

type St = { key: string; merged: THREE.Mesh[]; hidden: THREE.Mesh[] };
/** DEV: every live wrapper, so a probe can switch baking off and on in one frame for a same-view before/after. */
const ALL = new Set<St>();
let enabled = true;
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __staticMerge?: (on: boolean) => number }).__staticMerge = (on: boolean) => {
    enabled = on;
    for (const st of ALL) {
      for (const m of st.merged) m.visible = on;
      for (const m of st.hidden) m.visible = !on;
    }
    return ALL.size;
  };
}
const _m = new THREE.Matrix4();
// Run 501 MEM_SHARE: identical bakes (every villager's legs, matching ears and hands) share one geometry.
const SHARED = new Map<string, { geo: THREE.BufferGeometry; refs: number }>();
const keyOfGeo = new WeakMap<THREE.BufferGeometry, string>();
function hashGeo(g: THREE.BufferGeometry) {
  let h1 = 0x811c9dc5 | 0, h2 = 0x1234567 | 0, n = 0;
  const names = Object.keys(g.attributes).sort();
  for (const name of names) {
    const arr = (g.getAttribute(name) as THREE.BufferAttribute).array as ArrayLike<number> & { buffer: ArrayBufferLike; byteOffset: number; byteLength: number };
    const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2);
    for (let i = 0; i < u.length; i++) {
      const x = u[i]!;
      h1 = Math.imul(h1 ^ x, 0x01000193);
      h2 = (Math.imul(h2, 31) + x) | 0;
    }
    n += u.length;
  }
  return names.join(",") + ":" + n + ":" + (h1 >>> 0).toString(36) + ":" + (h2 >>> 0).toString(36);
}
function shareGeo(g: THREE.BufferGeometry) {
  const k = hashGeo(g);
  const hit = SHARED.get(k);
  if (hit) {
    hit.refs++;
    g.dispose();
    return hit.geo;
  }
  SHARED.set(k, { geo: g, refs: 1 });
  keyOfGeo.set(g, k);
  return g;
}
function releaseGeo(g: THREE.BufferGeometry) {
  const k = keyOfGeo.get(g);
  const e = k ? SHARED.get(k) : undefined;
  if (!e) return g.dispose();
  if (--e.refs > 0) return;
  SHARED.delete(k!);
  g.dispose();
}
function dropMerged(m: THREE.Mesh) {
  releaseGeo(m.geometry);
  if (m.userData.ownMat) (m.material as THREE.Material).dispose();
}

/** A part (or any group above it, up to the wrapper) tagged userData.live moves, toggles or recolours itself: leave it alone. */
function isLive(root: THREE.Object3D, o: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (p.userData.live) return true;
  return false;
}

function localTo(root: THREE.Object3D, o: THREE.Object3D, out: THREE.Matrix4) {
  out.identity();
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
    p.updateMatrix();
    out.premultiply(p.matrix);
  }
  return out;
}

function rebuild(root: THREE.Group, st: St) {
  const meshes: THREE.Mesh[] = [];
  const own = new Set<THREE.Object3D>(st.merged);
  root.traverse((o) => {
    if (own.has(o) || isLive(root, o)) return;
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(m.material) || m.morphTargetInfluences?.length) return;
    meshes.push(m);
  });
  // Skip the rebuild when nothing that feeds it changed since last time.
  const key = meshes
    .map((m) => `${m.geometry.uuid}:${matKey(m)}:${(m.material as Mat).color?.getHexString()}:${localTo(root, m, _m).elements.map((v) => v.toFixed(4)).join(",")}`)
    .join(";");
  if (key === st.key) {
    for (const m of st.hidden) m.visible = !enabled;
    return;
  }
  for (const m of st.merged) {
    root.remove(m);
    dropMerged(m);
  }
  for (const m of st.hidden) m.visible = true;
  st.merged = [];
  st.hidden = [];
  st.key = key;
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const m of meshes) {
    const k = matKey(m);
    const b = buckets.get(k);
    if (b) b.push(m);
    else buckets.set(k, [m]);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const first = list[0]!;
    const fm = first.material as Mat;
    const useUv = Boolean(fm.map);
    // Several colours in one bucket: bake them per vertex.
    const tint = tintable(fm) && list.some((m) => (m.material as Mat).color!.getHex() !== fm.color!.getHex());
    const parts: THREE.BufferGeometry[] = [];
    for (const m of list) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", src.getAttribute("position").clone());
      if (src.getAttribute("normal")) g.setAttribute("normal", src.getAttribute("normal").clone());
      if (useUv && src.getAttribute("uv")) g.setAttribute("uv", src.getAttribute("uv").clone());
      // NUM-231: keep the per-tile colours of parts that already use vertex colours (roof tiles rendered black without them).
      const own = !tint && fm.vertexColors ? src.getAttribute("color") : undefined;
      if (own) {
        const n = own.count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          col[i * 3] = own.getX(i);
          col[i * 3 + 1] = own.getY(i);
          col[i * 3 + 2] = own.getZ(i);
        }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      }
      src.dispose();
      if (tint) {
        const c = (m.material as Mat).color!;
        const n = g.getAttribute("position").count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          col[i * 3] = c.r;
          col[i * 3 + 1] = c.g;
          col[i * 3 + 2] = c.b;
        }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      }
      const mat = localTo(root, m, new THREE.Matrix4());
      g.applyMatrix4(mat);
      // A mirrored part (negative scale) is drawn with the winding flipped at render time; baked, the winding
      // has to be flipped in the data instead or it renders inside out.
      if (mat.determinant() < 0) flipWinding(g);
      parts.push(g);
    }
    const same = parts.every((p) => Object.keys(p.attributes).join() === Object.keys(parts[0]!.attributes).join());
    if (!same) {
      parts.forEach((p) => p.dispose());
      continue;
    }
    const built = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!built) continue;
    built.computeBoundingSphere();
    const merged = shareGeo(built);
    let material = first.material as THREE.Material;
    if (tint) {
      const w = fm.clone() as Mat;
      w.color!.set(0xffffff);
      w.vertexColors = true;
      // clone() does not carry the shader patch (the sun rim) over.
      w.onBeforeCompile = fm.onBeforeCompile;
      w.customProgramCacheKey = fm.customProgramCacheKey;
      material = w;
    }
    const mesh = new THREE.Mesh(merged, material);
    mesh.userData.ownMat = tint;
    mesh.userData.parts = list.length;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder;
    mesh.name = "staticMerge";
    root.add(mesh);
    st.merged.push(mesh);
    mesh.visible = enabled;
    for (const m of list) {
      m.visible = !enabled;
      st.hidden.push(m);
    }
  }
}

function flipWinding(g: THREE.BufferGeometry) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    const n = a.itemSize;
    const arr = a.array as Float32Array;
    for (let t = 0; t + 2 < a.count; t += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (t + 1) * n + k;
        const i2 = (t + 2) * n + k;
        const tmp = arr[i1]!;
        arr[i1] = arr[i2]!;
        arr[i2] = tmp;
      }
    }
    a.needsUpdate = true;
  }
}
