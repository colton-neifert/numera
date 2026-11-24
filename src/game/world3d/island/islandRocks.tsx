import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { rockDetailMaterial, smoothByPosition } from "../rockMat";
import { useDisposable } from "../useDisposable";
import { CANYON_RIVER, ROCK_CELL, SEA_Y, canyonCut, islandMacro, islandRocksCell, type IsleRock } from "./islandShape";

/**
 * Run 278 (Island Plan Phase 1, flag only): original rock cliffs and rock props, and the canyon river.
 *
 * Rocks: chiselled lumps (a low-poly icosahedron pushed by 3-D noise, then cut by a few flat fracture planes and
 * squashed; never a plain ball or box). Two shapes per kind, so 4 instanced draw calls in all. Placement comes
 * from islandRocksCell (pure, cached per 160 m cell, a couple of cells per frame); the instance buffers are re-laid
 * from the cache when the hero has moved 40 m. Big cliff slabs show out to 700 m, loose boulders to 340 m (330 /
 * 240 on the low tier). The low tier uses the coarser shapes (80 triangles) for everything.
 *
 * River: one ribbon down the canyon floor to the sea, one transparent draw with soft banks and flowing streaks.
 */

function h3(x: number, y: number, z: number, s: number) {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453;
  return v - Math.floor(v);
}
function n3(x: number, y: number, z: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (i: number, j: number, k: number) => h3(xi + i, yi + j, zi + k, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}

/** A unit rock (about 1 m radius, seat at y -0.42). slab: taller, flatter faces (cliff pieces). */
function isleRockGeo(variant: number, detail: number, slab: boolean) {
  const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed();
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const s = variant * 7.31 + (slab ? 40 : 3);
  const planes: { n: THREE.Vector3; d: number }[] = [];
  const cuts = slab ? 6 : 4;
  for (let k = 0; k < cuts; k++) {
    const a = h3(k, s, 1, 2) * Math.PI * 2;
    // Slabs get near-vertical fracture faces (a cliff's broken columns); boulders get any angle.
    const b = slab ? (h3(k, s, 2, 3) - 0.5) * 0.5 : (h3(k, s, 2, 3) - 0.3) * 1.6;
    planes.push({ n: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), d: (slab ? 0.6 : 0.72) + h3(k, s, 3, 4) * 0.18 });
  }
  const t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    t.fromBufferAttribute(p, i);
    const q = 1 + 0.22 * n3(t.x * 1.4 + s, t.y * 1.4, t.z * 1.4, 5) + 0.08 * n3(t.x * 3.3, t.y * 3.3 + s, t.z * 3.3, 9);
    t.multiplyScalar(q);
    for (const pl of planes) {
      const d = t.dot(pl.n);
      if (d > pl.d) t.addScaledVector(pl.n, pl.d - d);
    }
    if (slab) {
      t.y *= 1.15;
      t.z *= 0.62;
    } else t.y *= 0.74;
    if (t.y < -0.42) t.y = -0.42 + (t.y + 0.42) * 0.15;
    p.setXYZ(i, t.x, t.y, t.z);
  }
  smoothByPosition(g, slab ? 34 : 38);
  // Vertex colour: lighter tops, darker undersides (the rock material multiplies its texture over this).
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 0.72 + Math.max(-0.2, Math.min(0.25, y * 0.22)) + (h3(p.getX(i) * 3, y * 3, p.getZ(i) * 3, s) - 0.5) * 0.08;
    col[i * 3] = k;
    col[i * 3 + 1] = k * 0.97;
    col[i * 3 + 2] = k * 0.92;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  g.computeBoundingSphere();
  return g;
}

const TONES = {
  cliff: [new THREE.Color("#b49c80"), new THREE.Color("#a08c78"), new THREE.Color("#c4aa8a")],
  boulder: [new THREE.Color("#aaa296"), new THREE.Color("#b8a486"), new THREE.Color("#9c968e")],
};
const _c = new THREE.Color();
const _o = new THREE.Object3D();

function IslandRocks() {
  const low = live.quality !== "high";
  const FAR = low ? { cliff: 330, boulder: 240 } : { cliff: 700, boulder: 340 };
  const MAX = low ? { cliff: 700, boulder: 600 } : { cliff: 1800, boulder: 1400 };
  const geos = useDisposable(() => {
    const d = low ? 1 : 2;
    return [isleRockGeo(0, d, true), isleRockGeo(1, d, true), isleRockGeo(2, 1, false), isleRockGeo(3, low ? 1 : 2, false)];
  }, [low]);
  const mat = useMemo(() => rockDetailMaterial(0.07, 1.1), []);
  const meshes = useMemo(() => {
    return geos.map((g, i) => {
      const cliff = i < 2;
      const m = new THREE.InstancedMesh(g, mat, Math.ceil((cliff ? MAX.cliff : MAX.boulder) / 2));
      m.count = 0;
      m.frustumCulled = false;
      m.name = cliff ? "isle:cliffrock" : "isle:boulder";
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
      return m;
    });
  }, [geos, mat, MAX.cliff, MAX.boulder]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  const st = useRef({ cache: new Map<string, IsleRock[]>(), laidX: 1e9, laidZ: 1e9, dirty: true });
  useFrame(() => {
    const vis = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    for (const m of meshes) m.visible = vis;
    if (!vis) return;
    const S = st.current;
    // Fill the cell cache around the hero, two cells a frame (each is ~1 ms on a laptop).
    const R = FAR.cliff + ROCK_CELL;
    const ci0 = Math.floor((live.x - R) / ROCK_CELL), ci1 = Math.floor((live.x + R) / ROCK_CELL);
    const cj0 = Math.floor((live.z - R) / ROCK_CELL), cj1 = Math.floor((live.z + R) / ROCK_CELL);
    let built = 0;
    for (let cj = cj0; cj <= cj1 && built < 2; cj++) {
      for (let ci = ci0; ci <= ci1 && built < 2; ci++) {
        const k = `${ci},${cj}`;
        if (S.cache.has(k)) continue;
        const cx = (ci + 0.5) * ROCK_CELL, cz = (cj + 0.5) * ROCK_CELL;
        if (Math.hypot(cx - live.x, cz - live.z) > R) continue;
        S.cache.set(k, islandRocksCell(ci, cj, low));
        built++;
        S.dirty = true;
      }
    }
    if (!S.dirty && Math.hypot(live.x - S.laidX, live.z - S.laidZ) < 40) return;
    S.dirty = false;
    S.laidX = live.x;
    S.laidZ = live.z;
    const n = [0, 0, 0, 0];
    for (const [k, rocks] of S.cache) {
      const [ci, cj] = k.split(",").map(Number) as [number, number];
      const cx = (ci + 0.5) * ROCK_CELL, cz = (cj + 0.5) * ROCK_CELL;
      if (Math.hypot(cx - live.x, cz - live.z) > R + ROCK_CELL) continue;
      for (let r = 0; r < rocks.length; r++) {
        const rk = rocks[r]!;
        const far = rk.kind === 0 ? FAR.cliff : FAR.boulder;
        if (Math.hypot(rk.x - live.x, rk.z - live.z) > far) continue;
        const v = rk.kind * 2 + (rk.tone > 0.5 ? 1 : 0);
        const m = meshes[v]!;
        if (n[v]! >= m.instanceMatrix.count) continue;
        _o.position.set(rk.x, rk.y, rk.z);
        _o.rotation.set(rk.tilt, rk.yaw, rk.tilt * 0.6);
        _o.scale.set(rk.s, rk.s * rk.sy, rk.s);
        _o.updateMatrix();
        m.setMatrixAt(n[v]!, _o.matrix);
        const tones = rk.kind === 0 ? TONES.cliff : TONES.boulder;
        _c.copy(tones[Math.floor(rk.tone * 2.999)]!).multiplyScalar(0.92 + rk.tone * 0.16);
        m.setColorAt(n[v]!, _c);
        n[v]!++;
      }
    }
    meshes.forEach((m, i) => {
      m.count = n[i]!;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  });
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}

const RIVER_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aEdge;
attribute float aAlong;
varying float vEdge;
varying float vAlong;
varying vec3 vW;
void main() {
  vEdge = aEdge;
  vAlong = aAlong;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const RIVER_FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
varying float vEdge;
varying float vAlong;
varying vec3 vW;
void main() {
  float e = abs(vEdge);
  // Flowing streaks run downstream; brighter riffles toward the banks.
  float s1 = sin(vAlong * 0.55 - uTime * 2.4 + vEdge * 2.0) * 0.5 + 0.5;
  float s2 = sin(vAlong * 1.3 - uTime * 3.6 + vW.x * 0.07) * 0.5 + 0.5;
  vec3 deep = vec3(0.13, 0.37, 0.42);
  vec3 shal = vec3(0.32, 0.6, 0.58);
  vec3 col = mix(deep, shal, smoothstep(0.25, 1.0, e));
  col += vec3(0.85, 0.92, 0.95) * pow(s1 * s2, 6.0) * 0.35 * (1.0 - e * 0.5);
  col = mix(col, vec3(0.9, 0.95, 0.96), smoothstep(0.82, 0.96, e) * (0.4 + 0.3 * s2));
  float a = (1.0 - smoothstep(0.9, 1.0, e)) * 0.9;
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`;

function CanyonRiver() {
  const geo = useDisposable(() => {
    // Resample the canyon line every 5 m; the water sits just over the flat floor and stops where it meets the sea.
    const pts: [number, number][] = [];
    for (let i = 0; i < CANYON_RIVER.length - 1; i++) {
      const [ax, az] = CANYON_RIVER[i]!;
      const [bx, bz] = CANYON_RIVER[i + 1]!;
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5));
      for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    pts.push(CANYON_RIVER[CANYON_RIVER.length - 1]!);
    const pos: number[] = [];
    const edge: number[] = [];
    const along: number[] = [];
    const idx: number[] = [];
    let acc = 0;
    let rows = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i]!;
      const [px, pz] = pts[Math.max(0, i - 1)]!;
      const [nx2, nz2] = pts[Math.min(pts.length - 1, i + 1)]!;
      const tx = nx2 - px, tz = nz2 - pz;
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      if (i > 0) acc += Math.hypot(x - px, z - pz);
      const floor = islandMacro(x, z);
      // Floor half-width follows the canyon's wobble (the cut is flat while d + wob < 22).
      const half = Math.max(6, Math.min(12, (22 - (canyonCut(x, z).d - 0)) * 0.5 + 4));
      const y = Math.max(SEA_Y + 0.08, floor + 0.32);
      if (floor < SEA_Y - 0.4 && rows > 0) break;
      for (const sd of [-1, -0.5, 0, 0.5, 1]) {
        const wx = x + nx * half * sd, wz = z + nz * half * sd;
        pos.push(wx, y, wz);
        edge.push(sd);
        along.push(acc);
      }
      if (rows > 0) {
        const a = (rows - 1) * 5, b = rows * 5;
        for (let k = 0; k < 4; k++) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
      }
      rows++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
    g.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
        vertexShader: RIVER_VS,
        fragmentShader: RIVER_FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: true,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    mat.uniforms.uTime!.value = clock.elapsedTime;
    if (ref.current) ref.current.visible = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
  });
  return <mesh ref={ref} geometry={geo} material={mat} name="isle:river" renderOrder={1} />;
}

export function IslandRockArt() {
  return (
    <>
      <IslandRocks />
      <CanyonRiver />
    </>
  );
}

