import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { rockDetailMaterial, smoothByPosition } from "../rockMat";
import { useDisposable } from "../useDisposable";
import { registerWaterRibbon } from "../lush/waterRuns";
import { CANYON_RIVER, LOOKOUTS, ROCK_CELL, SEA_Y, coastQ, islandMacro, islandRocksCell, type IsleRock } from "./islandShape";
import { campfireCenters } from "../field";
import { onCampfire } from "../num95Rules";
const FIRES = campfireCenters();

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
    // Look pass 7: a little relief back over the fracture planes, so a big cut face is never a flat card.
    t.multiplyScalar(1 + 0.07 * n3(t.x * 2.1 + s, t.y * 2.1, t.z * 2.1, 13) + 0.035 * n3(t.x * 4.7, t.y * 4.7 + s, t.z * 4.7, 17));
    if (slab) {
      t.y *= 1.15;
      t.z *= 0.82; // pass 6b: chunkier, so a slab never reads as a flat card
    } else t.y *= 0.74;
    if (t.y < -0.42) t.y = -0.42 + (t.y + 0.42) * 0.15;
    p.setXYZ(i, t.x, t.y, t.z);
  }
  smoothByPosition(g, slab ? 34 : 38);
  // Vertex colour: lighter tops, darker undersides (the rock material multiplies its texture over this).
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // Look pass 7: stronger top-to-bottom shading (dark seat, lit top) and blotchier tone so big stones have form.
    const k = 0.68 + Math.max(-0.3, Math.min(0.28, y * 0.3)) + (h3(p.getX(i) * 3, y * 3, p.getZ(i) * 3, s) - 0.5) * 0.16;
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
  // Look pass 7: greyer and a touch darker than the face, so a foot stone reads as a stone, not a pale tan card.
  cliff: [new THREE.Color("#8c857a"), new THREE.Color("#7e786e"), new THREE.Color("#968c7e")],
  boulder: [new THREE.Color("#aaa296"), new THREE.Color("#ac9e88"), new THREE.Color("#9c968e")],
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
        S.cache.set(k, islandRocksCell(ci, cj, low).filter((r) => !onCampfire(r.x, r.z, FIRES))); // Run 554A: no rock on a campfire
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
      const sep = k.indexOf(",");
      const ci = Number(k.slice(0, sep)), cj = Number(k.slice(sep + 1));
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
  // Soft sparkle, not even lane-lines: mixed wavelengths so the flow does not stripe.
  float s1 = sin(vAlong * 0.21 - uTime * 1.6 + vEdge * 1.4 + vW.x * 0.03) * 0.5 + 0.5;
  float s2 = sin(vAlong * 0.47 - uTime * 2.3 + vW.z * 0.04) * 0.5 + 0.5;
  float s3 = sin(vAlong * 0.09 + vW.x * 0.08 - uTime * 0.7) * 0.5 + 0.5;
  vec3 deep = vec3(0.13, 0.37, 0.42);
  vec3 shal = vec3(0.32, 0.6, 0.58);
  vec3 col = mix(deep, shal, smoothstep(0.2, 0.95, e) * (0.75 + 0.25 * s3));
  col += vec3(0.85, 0.92, 0.95) * pow(s1 * s2, 5.0) * 0.18 * (1.0 - e * 0.5);
  col = mix(col, vec3(0.9, 0.95, 0.96), smoothstep(0.78, 0.98, e) * 0.35);
  float a = (1.0 - smoothstep(0.72, 1.0, e)) * 0.88;
  // Fade as the ribbon sits on the sea plane so the mouth joins the ocean, not a hard canal end.
  a *= 1.0 - (1.0 - smoothstep(-2.14, -2.0, vW.y)) * 0.5;
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`;

function CanyonRiver() {
  const geo = useDisposable(() => {
    // Resample every 5 m. Slight meander, narrower mid-canyon banks you can walk, a flare on the sand, then a fade into the sea.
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
      const q = coastQ(x, z);
      if ((q > 1.08 || floor < SEA_Y - 1.6) && rows > 0) break;
      const y = floor < SEA_Y + 0.2 ? SEA_Y + 0.08 : Math.max(SEA_Y + 0.08, floor + 0.28);
      const wob = Math.sin(acc * 0.016) * 3.0 + Math.sin(acc * 0.037 + 1.1) * 1.5;
      const cx = x + nx * wob, cz = z + nz * wob;
      let half = 5.4 + Math.sin(acc * 0.011) * 1.2 + Math.sin(acc * 0.029 + 0.6) * 0.6;
      // Run 288 (flag): flare into a soft delta as the ribbon reaches the sand and the sea.
      if (q > 0.72) half += ((q - 0.72) / 0.36) * 14;
      half = Math.max(4.6, Math.min(22, half));
      const ew = Math.sin(acc * 0.07 + 0.4) * 0.7;
      for (const sd of [-1, -0.5, 0, 0.5, 1]) {
        const h = half + ew * sd;
        pos.push(cx + nx * h * sd, y, cz + nz * h * sd);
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
    // Pass 5: the grass grew straight through this river; register it so the no-grass rule (water + bank lip) sees it.
    registerWaterRibbon("isleCanyonRiver", pos, idx);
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


/** Run 287 (flag): a small pile of faceted stones at the canyon rim lookout, so the ledge reads as a place to stand. */
function RimCairn() {
  const items = useMemo(() => {
    const L = LOOKOUTS.find((l) => l.id === "rim")!;
    const dx = 700 - L.x, dz = 600 - L.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const px = -uz, pz = ux;
    const ox = L.x + ux * 2.6, oz = L.z + uz * 2.6;
    const spots: [number, number, number, number, number][] = [
      [0, 0, 1.2, 0.82, 0.3],
      [1.25, 0.15, 0.86, 0.7, 1.2],
      [-1.15, -0.1, 0.74, 0.72, 2.3],
      [0.35, 0.85, 0.55, 0.6, 0.7],
    ];
    return spots.map(([s, t, sc, sy, yaw]) => {
      const x = ox + px * s + ux * t, z = oz + pz * s + uz * t;
      return { x, y: islandMacro(x, z) - sc * 0.18, z, s: sc, sy, yaw };
    });
  }, []);
  const geo = useDisposable(() => isleRockGeo(2, 1, false), []);
  return (
    <group name="isle:rim-cairn">
      {items.map((r, i) => (
        <mesh
          key={i}
          geometry={geo}
          position={[r.x, r.y, r.z]}
          rotation={[0.06, r.yaw, 0.04]}
          scale={[r.s, r.s * r.sy, r.s]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={i === 0 ? "#7a6b5c" : "#8a7b6a"} roughness={0.88} metalness={0.03} />
        </mesh>
      ))}
    </group>
  );
}

export function IslandRockArt() {
  return (
    <>
      <IslandRocks />
      <CanyonRiver />
      <RimCairn />
    </>
  );
}

