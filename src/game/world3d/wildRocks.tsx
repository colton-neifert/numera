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
 * NUM-210: loose chipped stones in clusters over all wild land. Seven rock shapes, each with its own
 * snow lump in the same mesh, and one snow drift: at most eight draw calls.
 */
const SNAP = 30;
const SHAPES = CHIPPED_STONES.map((_, i) => i);
const CAP = 420;

function stoneGeometry(shape: number) {
  const s = CHIPPED_STONES[shape]!;
  const g = new THREE.BufferGeometry();
  // The snow lump shares the rock mesh, so it costs no additional draw call.
  const positions = s.positions.concat(s.snow.positions);
  const normals = s.normals.concat(s.snow.normals);
  const caps = new Array<number>(s.positions.length / 3).fill(0)
    .concat(new Array<number>(s.snow.positions.length / 3).fill(1));
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("aSnowCap", new THREE.Float32BufferAttribute(caps, 1));
  g.setAttribute("aSnow", new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** A low mound banked against the rock (local -x), with its outer edge running below the ground. */
function driftGeometry() {
  const rings = 8, seg = 24;
  const peakX = -0.38;
  const pos: number[] = [peakX, 1, 0];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const wobble = 1 + 0.08 * Math.sin(a * 3 + 0.7) + 0.04 * Math.cos(a * 5);
      const ex = Math.cos(a) * wobble, ez = Math.sin(a) * wobble;
      const y = t === 1 ? -0.75 : Math.pow(1 - t * t, 1.45);
      pos.push(peakX * (1 - t) + ex * t, y, ez * t);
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
  "    if (vWildSnow < 0.5) discard;",
  "    diffuseColor.rgb = vec3(0.57, 0.69, 0.86);",
  "  }",
  "}",
].join("\n");

const HIDE_BARE_SNOW = [
  "#include <begin_vertex>",
  "#ifdef USE_INSTANCING",
  "if (aSnowCap > 0.5 && aSnow < 0.5) transformed = vec3(0.0);",
  "#endif",
].join("\n");

function snowAttributes(sh: { vertexShader: string }) {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aSnow;\nattribute float aSnowCap;\nvarying float vWildSnow;\nvarying vec3 vWildW;\nvarying float vSnowCap;")
    .replace("#include <begin_vertex>", HIDE_BARE_SNOW)
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvWildSnow = aSnow;\nvSnowCap = aSnowCap;\nvec4 wildP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwildP = instanceMatrix * wildP;\n#endif\nvWildW = (modelMatrix * wildP).xyz;",
    );
}

function stoneMaterial() {
  // Rock vertices carry face normals; snow vertices carry smooth normals.
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: false });
  const fill = shadeFillPatch(0.16);
  m.customProgramCacheKey = () => "wild-chipped-rocks-210-lumps";
  m.onBeforeCompile = (sh) => {
    fill(sh);
    snowAttributes(sh);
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
  const driftMat = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(0.57, 0.69, 0.86) });
  const dfill = shadeFillPatch(0.16);
  driftMat.onBeforeCompile = (sh) => dfill(sh);
  driftMat.customProgramCacheKey = () => "wild-rock-drift-210";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => "wild-chipped-rocks-210-depth";
  depth.onBeforeCompile = (sh) => snowAttributes(sh);
  const distance = new THREE.MeshDistanceMaterial();
  distance.customProgramCacheKey = () => "wild-chipped-rocks-210-distance";
  distance.onBeforeCompile = (sh) => snowAttributes(sh);
  const rocks = SHAPES.map((s) => {
    const m = new THREE.InstancedMesh(stoneGeometry(s), mat, CAP);
    m.customDepthMaterial = depth;
    m.customDistanceMaterial = distance;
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
  const counts = SHAPES.map(() => 0);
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
