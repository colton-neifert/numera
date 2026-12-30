import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { shadeFillPatch } from "./mats";
import { live } from "./live";
import {
  CHIPPED_STONES, WILD_ROCK_RADIUS, clearWildRockSolids, syncWildRockSolids, wildRockGroupsNear,
  type WildRockGroup,
} from "./wildRockRules";

/**
 * NUM-210: loose chipped stones in clusters over all wild land. Four rock shapes and one snow drift:
 * at most five draw calls. Placement and collision live in wildRockRules.ts.
 */
const SNAP = 30;
const SHAPES = [0, 1, 2, 3];
const CAP = 420;

function stoneGeometry(shape: number) {
  const s = CHIPPED_STONES[shape]!;
  const g = new THREE.BufferGeometry();
  // Add a thin inset cap to the same mesh: the bare rock remains visible around its edge.
  const positions = s.positions.slice(), normals = s.normals.slice();
  const caps = new Array<number>(positions.length / 3).fill(0);
  const top = s.top;
  if (top.length >= 3) {
    const c = new THREE.Vector3();
    for (const q of top) c.add(new THREE.Vector3(...q));
    c.multiplyScalar(1 / top.length);
    const n = new THREE.Vector3(...top[1]!).sub(new THREE.Vector3(...top[0]!))
      .cross(new THREE.Vector3(...top[2]!).sub(new THREE.Vector3(...top[0]!))).normalize();
    const ring = top.map((q, k) => {
      const inset = 0.73 + 0.07 * Math.sin(k * 2.4 + shape);
      return new THREE.Vector3(...q).sub(c).multiplyScalar(inset).add(c).addScaledVector(n, 0.009);
    });
    for (let k = 1; k < ring.length - 1; k++) {
      for (const q of [ring[0]!, ring[k]!, ring[k + 1]!]) {
        positions.push(q.x, q.y, q.z);
        normals.push(n.x, n.y, n.z);
        caps.push(1);
      }
    }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("aSnowCap", new THREE.Float32BufferAttribute(caps, 1));
  g.setAttribute("aSnow", new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** A low mound whose edge runs below the ground. */
function driftGeometry() {
  const rings = 5, seg = 20;
  const pos: number[] = [0, 1, 0];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const wobble = 1 + 0.08 * Math.sin(a * 3 + 0.7) + 0.05 * Math.cos(a * 5);
      const y = t === 1 ? -0.7 : Math.pow(1 - t * t, 2);
      pos.push(Math.cos(a) * t * wobble, y, Math.sin(a) * t * wobble);
    }
  }
  for (let k = 0; k < seg; k++) idx.push(0, 1 + ((k + 1) % seg), 1 + k);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * seg, b0 = 1 + r * seg;
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      idx.push(a0 + k, a0 + n, b0 + k, a0 + n, b0 + n, b0 + k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const SNOW_FRAGMENT = [
  "#include <color_fragment>",
  "{",
  "  vec3 wp = vWildW;",
  "  float grain = sin(wp.x * 5.1 + sin(wp.z * 3.7)) * sin(wp.z * 4.3 - wp.y * 6.1);",
  "  float streak = sin(wp.y * 15.0 + sin(wp.x * 1.7 + wp.z * 1.3) * 1.4);",
  "  diffuseColor.rgb *= 0.94 + 0.055 * grain + 0.035 * streak;",
  "  if (vSnowCap > 0.5) {",
  "    vec3 wn = normalize(cross(dFdx(vWildW), dFdy(vWildW)));",
  "    if (dot(wn, cameraPosition - vWildW) < 0.0) wn = -wn;",
  "    if (vWildSnow < 0.5 || wn.y < 0.88) discard;",
  "    diffuseColor.rgb = vec3(0.48, 0.57, 0.69);",
  "  }",
  "}",
].join("\n");

function stoneMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true });
  const fill = shadeFillPatch(0.16);
  m.customProgramCacheKey = () => "wild-chipped-rocks-210-inset";
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aSnow;\nattribute float aSnowCap;\nvarying float vWildSnow;\nvarying vec3 vWildW;\nvarying float vSnowCap;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvWildSnow = aSnow;\nvSnowCap = aSnowCap;\nvec4 wildP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwildP = instanceMatrix * wildP;\n#endif\nvWildW = (modelMatrix * wildP).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWildSnow;\nvarying vec3 vWildW;\nvarying float vSnowCap;")
      .replace("#include <color_fragment>", SNOW_FRAGMENT);
  };
  return m;
}

const SNOW = new THREE.Color("#6d8094");
const SAND = new THREE.Color("#d3a16e");
const OTHER = new THREE.Color("#8d867a");

/** Instanced meshes shared by the game renderer and lightweight preview scenes. */
export function createWildRockMeshes() {
  const group = new THREE.Group();
  group.name = "wildRocks";
  const mat = stoneMaterial();
  const driftMat = new THREE.MeshLambertMaterial({ color: "#d6dfeb" });
  const dfill = shadeFillPatch(0.16);
  driftMat.onBeforeCompile = (sh) => dfill(sh);
  driftMat.customProgramCacheKey = () => "wild-rock-drift-210";
  const rocks = SHAPES.map((s) => {
    const m = new THREE.InstancedMesh(stoneGeometry(s), mat, CAP);
    m.count = 0;
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.castShadow = true;
    m.setColorAt(0, OTHER);
    group.add(m);
    return m;
  });
  const drifts = new THREE.InstancedMesh(driftGeometry(), driftMat, CAP);
  drifts.count = 0;
  drifts.frustumCulled = false;
  drifts.receiveShadow = true;
  group.add(drifts);
  return { group, rocks, drifts, mat, driftMat };
}

export type WildRockMeshes = ReturnType<typeof createWildRockMeshes>;

export function fillWildRockMeshes(view: WildRockMeshes, groups: readonly WildRockGroup[]) {
  const counts = [0, 0, 0, 0];
  let dc = 0;
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  for (const g of groups) {
    for (const r of g.rocks) {
      const m = view.rocks[r.shape]!;
      const n = counts[r.shape]!;
      if (n >= CAP) continue;
      o.position.set(r.x, r.y, r.z);
      o.quaternion.set(...r.quaternion);
      o.scale.set(r.sx, r.sy, r.sz);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      c.copy(r.ground === "snow" ? SNOW : r.ground === "sand" ? SAND : OTHER);
      c.multiplyScalar(0.88 + r.tint * 0.22);
      m.setColorAt(n, c);
      (m.geometry.getAttribute("aSnow") as THREE.InstancedBufferAttribute).setX(n, r.ground === "snow" ? 1 : 0);
      counts[r.shape] = n + 1;
    }
    if (g.drift && dc < CAP) {
      const d = g.drift;
      o.position.set(d.x, d.y, d.z);
      o.quaternion.set(...d.quaternion);
      o.scale.set(d.sx, d.sy, d.sz);
      o.updateMatrix();
      view.drifts.setMatrixAt(dc++, o.matrix);
    }
  }
  view.rocks.forEach((m, k) => {
    m.count = counts[k]!;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    (m.geometry.getAttribute("aSnow") as THREE.InstancedBufferAttribute).needsUpdate = true;
  });
  view.drifts.count = dc;
  view.drifts.instanceMatrix.needsUpdate = true;
}

export function WildRocks() {
  const view = useMemo(() => createWildRockMeshes(), []);
  const last = useRef({ x: 1e9, z: 1e9 });

  useEffect(() => {
    return () => {
      clearWildRockSolids();
      last.current = { x: 1e9, z: 1e9 };
    };
  }, []);

  useFrame(() => {
    const g = view.group;
    g.visible = !live.house && !live.dungeon;
    if (!g.visible) {
      if (last.current.x !== 1e9) {
        clearWildRockSolids();
        last.current = { x: 1e9, z: 1e9 };
      }
      return;
    }
    const gx = Math.round(live.x / SNAP) * SNAP;
    const gz = Math.round(live.z / SNAP) * SNAP;
    if (gx === last.current.x && gz === last.current.z) return;
    last.current = { x: gx, z: gz };
    const groups = wildRockGroupsNear(gx, gz, WILD_ROCK_RADIUS);
    fillWildRockMeshes(view, groups);
    syncWildRockSolids(groups);
  });

  return <primitive object={view.group} dispose={null} />;
}
