import * as THREE from "three";

/**
 * Run 501 MEM_SHARE (iPad memory). Two renderer-side savings that leave the game code's view of the scene untouched:
 *
 * 1. Shared materials. JSX materials are one object per mesh (~16k of them, ~2.4k distinct looks), and three keeps a
 *    full uniform set per material it has drawn. A periodic pass groups meshes whose materials have exactly the same
 *    parameters and draws all of them with one shared clone. The swap only lasts for the length of renderer.render:
 *    outside it every mesh.material is still its own material, so useFrame code, refs and traversals read and write
 *    exactly what they did before. Writing to a mesh's own material (any parameter, colour or texture) at once hands
 *    the mesh back to drawing that material, and it is never shared again. Meshes with their own onBeforeRender and
 *    shader-patched materials are left alone.
 *
 * 2. GPU-only vertex data. After a static normal/uv/colour/tangent attribute is on the GPU its CPU copy is dropped.
 *    Positions, indices and skin weights stay (collision, raycasts, bounds). If anything reads a dropped array again
 *    (a raycast hit asking for its uv, a merge, a re-upload after dispose) it is read back from the GPU buffer first,
 *    so nothing ever sees missing data. Buffers three deletes on dispose are kept until the attribute is garbage or
 *    read back. Before the renderer goes away every dropped array is read back; on a real context loss the page reloads.
 */

/* ------------------------------------------------------------------ material signature */
const PROTO = THREE.Material.prototype as unknown as Record<string, unknown>;
const SKIP_KEYS = new Set(["uuid", "version", "_listeners"]);

/** Exact parameter signature of a material, or null when it must not be shared. */
export function matSig(m: THREE.Material): string | null {
  const a = m as unknown as Record<string, any>;
  if (a.isShaderMaterial || a.isRawShaderMaterial || a.isPointsMaterial || a.isSpriteMaterial || a.isLineBasicMaterial) return null;
  if (a.onBeforeCompile !== PROTO.onBeforeCompile || a.customProgramCacheKey !== PROTO.customProgramCacheKey) return null;
  if (a.onBeforeRender !== PROTO.onBeforeRender) return null;
  const out: string[] = [m.type];
  for (const k of Object.keys(a)) {
    if (SKIP_KEYS.has(k) || k.startsWith("__")) continue;
    const v = a[k];
    if (v === null || v === undefined || typeof v === "number" || typeof v === "boolean" || typeof v === "string") {
      out.push(k + "=" + String(v));
      continue;
    }
    if (typeof v === "function") return null;
    if (v.isColor) out.push(k + "=c" + v.r + "," + v.g + "," + v.b);
    else if (v.isVector2) out.push(k + "=v" + v.x + "," + v.y);
    else if (v.isVector3) out.push(k + "=v" + v.x + "," + v.y + "," + v.z);
    else if (v.isVector4) out.push(k + "=v" + v.x + "," + v.y + "," + v.z + "," + v.w);
    else if (v.isEuler) out.push(k + "=e" + v.x + "," + v.y + "," + v.z + v.order);
    else if (v.isTexture) out.push(k + "=t" + v.id);
    else if (k === "userData") {
      // Plain tags only (e.g. the night-light pass writes nightBase on every emissive material).
      let j: string;
      try { j = JSON.stringify(v); } catch { return null; }
      if (j.length > 200) return null;
      out.push(k + "=" + j);
    } else if (k === "defines") out.push(k + "=" + JSON.stringify(v));
    else if (Array.isArray(v) && v.every((x) => typeof x === "number")) out.push(k + "=[" + v.join(",") + "]");
    else return null;
  }
  return out.join("|");
}

/* ------------------------------------------------------------------ material sharing state */
type Entry = { mesh: THREE.Mesh; own: THREE.Material; shared: THREE.Material; sig: string; on: boolean; dead: boolean };
type Canon = { mat: THREE.Material; refs: number };
const entries: Entry[] = [];
const entryOf = new WeakMap<THREE.Object3D, Entry>();
const byOwn = new Map<THREE.Material, Set<Entry>>();
const canon = new Map<string, Canon>();
const sigCache = new WeakMap<THREE.Material, string | null>();
const why = { meshes: 0, noSig: 0, volatile: 0, single: 0 };
const volatile = new WeakSet<THREE.Material>();
const trapped = new Map<THREE.Material, () => void>();
let selfDispose = false;

const MESH_PROTO = THREE.Mesh.prototype as unknown as Record<string, unknown>;
const OBJ_PROTO = THREE.Object3D.prototype as unknown as Record<string, unknown>;
function meshOk(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh;
  if (!m.isMesh || Array.isArray(m.material) || !m.material) return false;
  const a = m as unknown as Record<string, unknown>;
  if (a.onBeforeRender !== OBJ_PROTO.onBeforeRender && a.onBeforeRender !== MESH_PROTO.onBeforeRender) return false;
  if (a.onAfterRender !== OBJ_PROTO.onAfterRender && a.onAfterRender !== MESH_PROTO.onAfterRender) return false;
  return !m.userData.noShare;
}

const COLOR_MUT = ["set", "setScalar", "setHex", "setRGB", "setHSL", "setStyle", "setColorName", "copy", "copySRGBToLinear", "copyLinearToSRGB", "convertSRGBToLinear", "convertLinearToSRGB", "offsetHSL", "add", "addColors", "addScalar", "sub", "multiply", "multiplyScalar", "lerp", "lerpColors", "lerpHSL", "setFromVector3", "applyMatrix3", "fromArray", "fromBufferAttribute"];
const VEC_MUT = ["set", "setX", "setY", "setZ", "setW", "setScalar", "setComponent", "copy", "add", "addScalar", "addVectors", "addScaledVector", "sub", "subScalar", "subVectors", "multiply", "multiplyScalar", "divide", "divideScalar", "lerp", "lerpVectors", "negate", "normalize", "setLength", "round", "floor", "ceil", "clamp", "min", "max", "rotateAround", "applyMatrix3", "applyMatrix4", "fromArray", "setFromEuler", "setFromQuaternion", "setFromVector3", "setFromRotationMatrix", "reorder"];

/*
 * Change traps. Memory matters here (thousands of materials), so nothing is allocated per key: each watched material
 * moves its own fields into one bag and gets a shared trap prototype for its class; its colours and vectors get a
 * shared trap prototype too. The first change puts everything back and un-shares the material's meshes for good.
 */
type Bag = Record<string, unknown>;
const BAG = Symbol("memShareBag");
const ownerOf = new WeakMap<object, THREE.Material>();
const trapProtos = new WeakMap<object, object>();
const realProto = new WeakMap<object, object>();

function fire(m: THREE.Material) {
  if (!trapped.has(m)) return;
  release(m);
  volatile.add(m);
  for (const e of [...(byOwn.get(m) ?? [])]) unmanage(e);
}
function release(m: THREE.Material) {
  if (!trapped.has(m)) return;
  trapped.delete(m);
  const a = m as unknown as Record<string | symbol, unknown>;
  const bag = a[BAG] as Bag | undefined;
  const proto = realProto.get(m);
  if (proto) Object.setPrototypeOf(m, proto);
  delete a[BAG];
  if (bag) for (const k of Object.keys(bag)) {
    const v = bag[k] as { isColor?: boolean } | null;
    if (v && typeof v === "object") {
      const vp = realProto.get(v);
      if (vp) Object.setPrototypeOf(v, vp);
    }
    Object.defineProperty(a, k, { value: v, writable: true, enumerable: true, configurable: true });
  }
  m.removeEventListener("dispose", onOwnDispose);
}
function onOwnDispose(ev: { target?: unknown }) {
  if (selfDispose) return;
  fire(ev.target as THREE.Material);
}
function trapProtoFor(base: object, kind: "mat" | "color" | "vec", keys?: string[]) {
  const id = kind === "mat" ? base : base;
  let tp = trapProtos.get(id) as Record<string, unknown> | undefined;
  if (tp && kind === "mat") {
    // Add any keys this material has that the shared prototype does not trap yet.
    for (const k of keys ?? []) if (!Object.prototype.hasOwnProperty.call(tp, k)) defineMatKey(tp, k);
    return tp;
  }
  if (tp) return tp;
  tp = Object.create(base) as Record<string, unknown>;
  if (kind === "mat") {
    for (const k of keys ?? []) defineMatKey(tp, k);
    Object.defineProperty(tp, "needsUpdate", {
      configurable: true,
      set(this: THREE.Material, x: boolean) {
        fire(this);
        if (x) (this as unknown as { version: number }).version++;
      },
    });
  } else {
    const names = kind === "color" ? COLOR_MUT : VEC_MUT;
    const bp = base as Record<string, unknown>;
    for (const n of names) {
      const f = bp[n];
      if (typeof f !== "function") continue;
      tp[n] = function (this: object, ...args: unknown[]) {
        const o = ownerOf.get(this);
        if (o) fire(o);
        return (f as (...a: unknown[]) => unknown).apply(this, args);
      };
    }
    for (const c of kind === "color" ? ["r", "g", "b"] : ["x", "y", "z", "w"]) void c; // direct field writes are not watched
  }
  trapProtos.set(id, tp);
  return tp;
}
function defineMatKey(tp: Record<string, unknown>, k: string) {
  Object.defineProperty(tp, k, {
    configurable: true,
    enumerable: true,
    get(this: Record<string | symbol, unknown>) {
      const bag = this[BAG] as Bag | undefined;
      return bag ? bag[k] : undefined;
    },
    set(this: Record<string | symbol, unknown>, v: unknown) {
      const bag = this[BAG] as Bag | undefined;
      if (!bag) {
        Object.defineProperty(this, k, { value: v, writable: true, enumerable: true, configurable: true });
        return;
      }
      if (bag[k] === v) return;
      bag[k] = v;
      fire(this as unknown as THREE.Material);
    },
  });
}

/** Watch a material for any change; the first change un-shares every mesh that owns it, for good. */
function trap(m: THREE.Material) {
  if (trapped.has(m)) return;
  const a = m as unknown as Record<string | symbol, unknown>;
  const keys = Object.keys(a).filter((k) => k !== "_listeners" && !k.startsWith("__"));
  const bag: Bag = {};
  for (const k of keys) {
    const v = a[k] as { isColor?: boolean; isVector2?: boolean; isVector3?: boolean; isVector4?: boolean; isEuler?: boolean } | null;
    if (v && typeof v === "object" && (v.isColor || v.isVector2 || v.isVector3 || v.isVector4 || v.isEuler) && !ownerOf.has(v)) {
      const vp = Object.getPrototypeOf(v) as object;
      realProto.set(v, vp);
      ownerOf.set(v, m);
      Object.setPrototypeOf(v, trapProtoFor(vp, v.isColor ? "color" : "vec"));
    }
    bag[k] = v;
    delete a[k];
  }
  const proto = Object.getPrototypeOf(m) as object;
  realProto.set(m, proto);
  Object.defineProperty(a, BAG, { value: bag, writable: true, enumerable: false, configurable: true });
  Object.setPrototypeOf(m, trapProtoFor(proto, "mat", keys));
  m.addEventListener("dispose", onOwnDispose as unknown as (e: THREE.Event) => void);
  trapped.set(m, () => release(m));
}

function manage(mesh: THREE.Mesh, own: THREE.Material, sig: string, c: Canon) {
  const e: Entry = { mesh, own, shared: c.mat, sig, on: false, dead: false };
  entries.push(e);
  entryOf.set(mesh, e);
  let set = byOwn.get(own);
  if (!set) {
    set = new Set();
    byOwn.set(own, set);
    trap(own);
    // Free the renderer's copy of this material's uniforms; it is not drawn while shared.
    selfDispose = true;
    try { own.dispose(); } finally { selfDispose = false; }
  }
  set.add(e);
  c.refs++;
}

function unmanage(e: Entry) {
  if (e.dead) return;
  e.dead = true;
  if (e.on && e.mesh.material === e.shared) e.mesh.material = e.own;
  e.on = false;
  entryOf.delete(e.mesh);
  const set = byOwn.get(e.own);
  if (set) {
    set.delete(e);
    if (!set.size) {
      byOwn.delete(e.own);
      trapped.get(e.own)?.();
    }
  }
  const c = canon.get(e.sig);
  if (c && --c.refs <= 0) {
    canon.delete(e.sig);
    c.mat.dispose();
  }
}

function cachedSig(m: THREE.Material) {
  let s = sigCache.get(m);
  if (s === undefined) {
    s = matSig(m);
    sigCache.set(m, s);
  }
  return s;
}

/** One sharing pass over the scene: groups not-yet-shared meshes by exact material parameters. */
export function shareMaterials(scene: THREE.Object3D) {
  why.meshes = why.noSig = why.volatile = why.single = 0;
  // Drop entries whose mesh left the scene.
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!;
    if (!e.dead && !e.mesh.parent) unmanage(e);
    if (e.dead) entries.splice(i, 1);
  }
  const groups = new Map<string, Map<THREE.Material, THREE.Mesh[]>>();
  scene.traverse((o) => {
    if (entryOf.has(o) || !meshOk(o)) return;
    const own = o.material as THREE.Material;
    if (volatile.has(own)) {
      why.volatile++;
      return;
    }
    const owned = byOwn.get(own);
    if (owned) {
      // Same material as meshes already shared (a cached material on a newly mounted mesh): join them.
      const e0 = owned.values().next().value as Entry;
      const c0 = canon.get(e0.sig);
      if (c0) manage(o, own, e0.sig, c0);
      return;
    }
    if (trapped.has(own)) return;
    why.meshes++;
    const s = cachedSig(own);
    if (!s) {
      why.noSig++;
      return;
    }
    let g = groups.get(s);
    if (!g) groups.set(s, (g = new Map()));
    const list = g.get(own);
    if (list) list.push(o);
    else g.set(own, [o]);
  });
  let n = 0;
  for (const [s, g] of groups) {
    if (g.size < 2 && !canon.get(s)) why.single++;
    let c = canon.get(s);
    if (!c && g.size < 2) continue;
    // Re-check: a material can change before it is watched.
    for (const own of [...g.keys()]) {
      const now = matSig(own);
      if (now !== s) {
        sigCache.set(own, now);
        g.delete(own);
      }
    }
    if (!c && g.size < 2) continue;
    if (!c) {
      const first = g.keys().next().value as THREE.Material;
      const mat = first.clone();
      if (matSig(mat) !== s) {
        mat.dispose();
        for (const own of g.keys()) sigCache.set(own, null);
        continue;
      }
      mat.name = first.name;
      c = { mat, refs: 0 };
      canon.set(s, c);
    }
    for (const [own, meshes] of g) for (const mesh of meshes) {
      manage(mesh, own, s, c);
      n++;
    }
  }
  return n;
}

function swapIn() {
  for (const e of entries) {
    if (e.dead) continue;
    if (e.mesh.material === e.own) {
      e.mesh.material = e.shared;
      e.on = true;
    } else e.on = false;
  }
}
function swapOut() {
  for (const e of entries) {
    if (e.on && e.mesh.material === e.shared) e.mesh.material = e.own;
    e.on = false;
  }
}

/* ------------------------------------------------------------------ GPU-only vertex data */
type Rec = { gl: WebGL2RenderingContext; buf: WebGLBuffer; ver: number };
type Dropped = { ctor: new (n: number) => THREE.TypedArray; len: number; gl: WebGL2RenderingContext; buf: WebGLBuffer };
const DROP = ["normal", "uv", "uv1", "uv2", "uv3", "color", "tangent"];
const uploads = new WeakMap<THREE.BufferAttribute, Rec>();
const dropped = new WeakMap<THREE.BufferAttribute, Dropped>();
const droppedRefs = new Set<WeakRef<THREE.BufferAttribute>>();
const pinned = new WeakSet<WebGLBuffer>();
const deferredDelete = new WeakSet<WebGLBuffer>();
const realDelete = new WeakMap<WebGL2RenderingContext, (b: WebGLBuffer | null) => void>();
let curGL: WebGL2RenderingContext | null = null;
let droppedBytes = 0;
const fin = typeof FinalizationRegistry !== "undefined"
  ? new FinalizationRegistry<{ gl: WebGL2RenderingContext; buf: WebGLBuffer }>(({ gl, buf }) => {
      if (deferredDelete.has(buf)) realDelete.get(gl)?.(buf);
    })
  : null;

const ATTR_PROTO = THREE.BufferAttribute.prototype as unknown as { onUploadCallback: (this: THREE.BufferAttribute) => void };
const baseUpload = ATTR_PROTO.onUploadCallback;
ATTR_PROTO.onUploadCallback = function (this: THREE.BufferAttribute) {
  baseUpload.call(this);
  const gl = curGL;
  if (!gl) return;
  const buf = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
  if (buf) uploads.set(this, { gl, buf, ver: this.version });
};

function setData(a: THREE.BufferAttribute, arr: THREE.TypedArray) {
  Object.defineProperty(a, "array", { value: arr, writable: true, enumerable: true, configurable: true });
}

function restore(a: THREE.BufferAttribute): THREE.TypedArray {
  const d = dropped.get(a);
  if (!d) return (a as unknown as { array: THREE.TypedArray }).array;
  dropped.delete(a);
  droppedBytes -= d.len * (d.ctor as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT;
  const arr = new d.ctor(d.len);
  if (!d.gl.isContextLost()) {
    d.gl.bindBuffer(d.gl.COPY_READ_BUFFER, d.buf);
    d.gl.getBufferSubData(d.gl.COPY_READ_BUFFER, 0, arr);
    d.gl.bindBuffer(d.gl.COPY_READ_BUFFER, null);
  } else console.warn("memShare: context lost, vertex data could not be read back");
  setData(a, arr);
  pinned.delete(d.buf);
  if (deferredDelete.has(d.buf)) {
    deferredDelete.delete(d.buf);
    realDelete.get(d.gl)?.(d.buf);
  }
  return arr;
}

function drop(a: THREE.BufferAttribute, r: Rec) {
  const arr = a.array as THREE.TypedArray;
  const d: Dropped = { ctor: arr.constructor as Dropped["ctor"], len: arr.length, gl: r.gl, buf: r.buf };
  dropped.set(a, d);
  droppedBytes += arr.byteLength;
  pinned.add(r.buf);
  droppedRefs.add(new WeakRef(a));
  fin?.register(a, { gl: r.gl, buf: r.buf });
  Object.defineProperty(a, "array", {
    configurable: true,
    enumerable: true,
    get: () => restore(a),
    set: (v: THREE.TypedArray) => {
      restore(a);
      setData(a, v);
    },
  });
}

/** Drop the CPU copies of static, already-uploaded normal/uv/colour data in the scene. */
export function dropUploaded(scene: THREE.Object3D, gl: WebGL2RenderingContext) {
  let n = 0;
  const seen = new Set<THREE.BufferGeometry>();
  scene.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g || !g.isBufferGeometry || seen.has(g) || o.userData.keepCpu) return;
    seen.add(g);
    for (const name of DROP) {
      const a = g.attributes[name] as THREE.BufferAttribute | undefined;
      if (!a || !a.isBufferAttribute || (a as unknown as { isInstancedBufferAttribute?: boolean }).isInstancedBufferAttribute) continue;
      if (dropped.has(a) || a.usage !== THREE.StaticDrawUsage || a.updateRanges.length) continue;
      const r = uploads.get(a);
      if (!r || r.gl !== gl || r.ver !== a.version) continue;
      const arr = (a as unknown as { array: THREE.TypedArray | null }).array;
      if (!arr || arr.byteLength < 1024) continue;
      drop(a, r);
      n++;
    }
  });
  return n;
}

/** Probe helper: vertex-data bytes in the scene by attribute name, and why the rest is kept. */
export function memShareAudit(scene: THREE.Object3D, gl: WebGL2RenderingContext | null) {
  const by: Record<string, { mb: number; dropped: number }> = {};
  const why: Record<string, number> = {};
  const seen = new Set<THREE.BufferGeometry>();
  const noSig: Record<string, number> = {};
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material) && mesh.material && !entryOf.has(o)) {
      const m = mesh.material as THREE.Material;
      if (matSig(m) === null) {
        const a = m as unknown as Record<string, any>;
        let r = "other";
        if (a.isShaderMaterial) r = "shader";
        else if (a.onBeforeCompile !== PROTO.onBeforeCompile) r = "obc";
        else if (a.customProgramCacheKey !== PROTO.customProgramCacheKey) r = "cpck";
        else for (const k of Object.keys(a)) { const v = a[k]; if (typeof v === "function") { r = "fn:" + k; break; } if (v && typeof v === "object" && !v.isColor && !v.isVector2 && !v.isVector3 && !v.isEuler && !v.isTexture && k !== "defines" && !(Array.isArray(v) && v.every((x: unknown) => typeof x === "number")) && !k.startsWith("__")) { r = "obj:" + k; break; } }
        noSig[r] = (noSig[r] || 0) + 1;
      }
    }
    const g = mesh.geometry as THREE.BufferGeometry | undefined;
    if (!g || !g.isBufferGeometry || seen.has(g)) return;
    seen.add(g);
    for (const [name, a0] of Object.entries(g.attributes)) {
      const a = a0 as THREE.BufferAttribute;
      const e = (by[name] ||= { mb: 0, dropped: 0 });
      const d = dropped.get(a);
      if (d) { e.dropped += d.len * (d.ctor as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT / 1e6; continue; }
      const arr = (a as unknown as { array?: THREE.TypedArray }).array;
      e.mb += arr ? arr.byteLength / 1e6 : 0;
      if (!DROP.includes(name)) continue;
      const r = uploads.get(a);
      const k = !a.isBufferAttribute ? "interleaved" : a.usage !== THREE.StaticDrawUsage ? "dynamic" : !r ? "noUpload" : r.gl !== gl ? "otherGL" : r.ver !== a.version ? "version" : a.updateRanges.length ? "ranges" : (arr?.byteLength ?? 0) < 1024 ? "small" : "?";
      why[k] = (why[k] || 0) + (arr ? arr.byteLength / 1e6 : 0);
    }
  });
  const r2 = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  return { by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { mb: Math.round(v.mb), dropped: Math.round(v.dropped) }])), keptDropNamesMB: r2(why), noSig };
}

export function resetMaterialShare() {
  for (const e of entries) unmanage(e);
  entries.length = 0;
  byOwn.clear();
  for (const c of canon.values()) c.mat.dispose();
  canon.clear();
}

export function restoreAll() {
  for (const ref of droppedRefs) {
    const a = ref.deref();
    if (a && dropped.has(a)) restore(a);
  }
  droppedRefs.clear();
}

export function memShareStats() {
  let shared = 0;
  for (const e of entries) if (!e.dead) shared++;
  return { sharedMeshes: shared, owners: byOwn.size, canon: canon.size, droppedMB: Math.round(droppedBytes / 1e5) / 10, lastPass: { ...why } };
}

/* ------------------------------------------------------------------ install */
const installed = new WeakMap<THREE.WebGLRenderer, WebGL2RenderingContext | null>();
export function installMemShare(renderer: THREE.WebGLRenderer): WebGL2RenderingContext | null {
  if (installed.has(renderer)) return installed.get(renderer)!;
  const ctx = renderer.getContext();
  const gl2 = typeof WebGL2RenderingContext !== "undefined" && ctx instanceof WebGL2RenderingContext ? ctx : null;
  installed.set(renderer, gl2);
  if (gl2) {
    const del = gl2.deleteBuffer.bind(gl2);
    realDelete.set(gl2, del);
    gl2.deleteBuffer = (b: WebGLBuffer | null) => {
      if (b && pinned.has(b)) {
        deferredDelete.add(b);
        return;
      }
      del(b);
    };
  }
  let depth = 0;
  const wrap = <K extends "render" | "compile" | "compileAsync">(k: K) => {
    const orig = (renderer as any)[k] as (...a: unknown[]) => unknown;
    (renderer as any)[k] = function (this: unknown, ...args: unknown[]) {
      depth++;
      const prevGL = curGL;
      if (depth === 1) {
        swapIn();
        curGL = gl2;
      }
      try {
        return orig.apply(renderer, args);
      } finally {
        if (depth === 1) {
          swapOut();
          curGL = prevGL;
        }
        depth--;
      }
    };
  };
  wrap("render");
  wrap("compile");
  for (const k of ["dispose", "forceContextLoss"] as const) {
    const orig = renderer[k].bind(renderer);
    (renderer as any)[k] = () => {
      restoreAll();
      resetMaterialShare();
      return orig();
    };
  }
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", () => {
    // The GPU copies are gone. If any CPU copy was dropped the scene cannot be rebuilt in place.
  });
  canvas.addEventListener("webglcontextrestored", () => {
    for (const ref of droppedRefs) if (ref.deref() && dropped.has(ref.deref()!)) {
      location.reload();
      return;
    }
  });
  return gl2;
}

/** ?nomemshare turns both savings off (A/B checks). */
export const memShareOn = typeof location === "undefined" || !/[?&]nomemshare\b/.test(location.search);
