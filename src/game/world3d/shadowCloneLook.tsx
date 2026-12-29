/**
 * NUM-155 PURPLE SHADOW CLONES (Kal, Dec 28): every regular enemy is a different creature, but all are flat dark
 * purple shadowy silhouettes with slightly lighter purple shading, bright violet flames and smoke flickering off the
 * whole outline, and glowing pale purple / white eyes. Each keeps its own shape. No smiley faces.
 * Death: it falls over, then bursts into a purple cloud with the low cartoony bomb boom (sfx.bomb()).
 *
 * iPhone budget: one shared body program per material type (patched clones cached per source material), one shared
 * flame material + geometry drawn as ONE instanced mesh per enemy (outline flames), two shared-material smoke
 * sprites per enemy, and ONE pooled cloud renderer for every death. No per-enemy particle systems.
 */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Shared clock for every clone flame. */
export const CLONE_TIME = { value: 0 };

/** Death timing (seconds): fall over, then the purple cloud. */
export const SHADOW_FALL_S = 0.55;
export const SHADOW_CLOUD_S = 0.9;

export type ShadowDeathPhase = "alive" | "fall" | "cloud" | "gone";

/** Pure death sequence: t = seconds since the killing blow (t < 0 means alive). */
export function shadowDeathPhase(t: number): ShadowDeathPhase {
  if (t < 0) return "alive";
  if (t < SHADOW_FALL_S) return "fall";
  if (t < SHADOW_FALL_S + SHADOW_CLOUD_S) return "cloud";
  return "gone";
}

/** 0..1 progress of the fall-over. */
export function shadowFallU(t: number): number {
  return Math.max(0, Math.min(1, t / SHADOW_FALL_S));
}

/** 0..1 progress through the cloud burst. */
export function shadowCloudU(t: number): number {
  return Math.max(0, Math.min(1, (t - SHADOW_FALL_S) / SHADOW_CLOUD_S));
}

/** Bosses keep their own look and death (King Malverak, wardens, temple beasts, champions). */
export function isShadowBoss(kind: string, id?: string): boolean {
  if (id === "keep-malverak") return true;
  return kind === "warden" || kind === "remainder" || kind === "leftover" || kind === "nag";
}

// ---------------------------------------------------------------- body look

const VERT_HEAD = "\nvarying vec3 vCloneP;\nvarying vec3 vCloneN;\nvarying vec3 vCloneW;";
const FRAG_HEAD = "\nvarying vec3 vCloneP;\nvarying vec3 vCloneN;\nvarying vec3 vCloneW;\nuniform float uCloneT;";
const VERT_BODY =
  "\nvCloneP = transformed;\nvCloneN = vec3(0.0, 1.0, 0.0);\nvCloneW = (modelMatrix * vec4(transformed, 1.0)).xyz;";

/** Flat dark purple silhouette, keeping the creature's own light/dark as slightly lighter purple shading. */
const RECOLOR = `
{
  float clL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float clT = smoothstep(0.02, 0.75, clL);
  // target look (sRGB): ~#3a1466 in shadow, ~#6a2fb0 on lit parts; values here are linear
  vec3 clDark = vec3(0.060, 0.010, 0.185);
  vec3 clLit = vec3(0.200, 0.040, 0.560);
  diffuseColor.rgb = mix(clDark, clLit, clT);
}`;

/** Bright violet rim + flames licking up and outward around the outline, in world space so parts line up. */
const FLAME_BODY = `
{
  float rimC = pow(1.0 - clamp(dot(normalize(nonPerturbedNormal), normalize(vViewPosition)), 0.0, 1.0), 1.7);
  vec3 wp = vCloneW;
  float ft = uCloneT;
  float fn = sin(wp.x * 9.0 + ft * 1.9) * 0.5 + sin(wp.z * 8.0 - ft * 1.5 + wp.x * 2.3) * 0.3 + sin((wp.x + wp.z) * 13.0 + ft * 2.7) * 0.2;
  float tongue = sin(wp.y * 7.5 - ft * 5.5 + fn * 3.4) * 0.5 + 0.5;
  float lick = smoothstep(0.42, 0.95, tongue + fn * 0.25);
  vec3 flameCol = mix(vec3(0.62, 0.10, 1.0), vec3(0.95, 0.55, 1.0), smoothstep(0.5, 1.0, tongue));
  // bright violet edge ~#b45cff
  totalEmissiveRadiance += vec3(0.45, 0.11, 1.0) * smoothstep(0.25, 0.9, rimC) * 3.2 + flameCol * lick * rimC * 1.2;
}`;

const RIM_POST = `
{
  float rimP = pow(1.0 - clamp(dot(normalize(nonPerturbedNormal), normalize(vViewPosition)), 0.0, 1.0), 1.6);
  float edge = smoothstep(0.30, 0.85, rimP);
  float fl = 0.8 + 0.2 * sin(uCloneT * 6.0 + vCloneW.y * 9.0 + vCloneW.x * 4.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.706, 0.361, 1.0), edge * fl);
}`;

const patched = new WeakSet<THREE.Material>();
const cloneOf = new WeakMap<THREE.Material, THREE.Material>();

type AnyMat = THREE.Material & {
  isMeshBasicMaterial?: boolean;
  isShaderMaterial?: boolean;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
  color?: THREE.Color;
};

function patchClone(src: THREE.Material): THREE.Material {
  const m = src.clone() as AnyMat;
  patched.add(m);
  if (m.isShaderMaterial) return m;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey;
  const basic = Boolean(m.isMeshBasicMaterial);
  // soldiers use a metal PBR material: metal kills the diffuse purple and leaves them black. Make the clone matte.
  const pm = m as AnyMat & { metalness?: number; roughness?: number; envMapIntensity?: number };
  if (typeof pm.metalness === "number") pm.metalness = 0;
  if (typeof pm.roughness === "number") pm.roughness = 1;
  if (typeof pm.envMapIntensity === "number") pm.envMapIntensity = 0.25;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uCloneT = CLONE_TIME;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>" + VERT_HEAD)
      .replace("#include <begin_vertex>", "#include <begin_vertex>" + VERT_BODY);
    let fs = sh.fragmentShader.replace("#include <common>", "#include <common>" + FRAG_HEAD);
    fs = fs.replace("#include <color_fragment>", "#include <color_fragment>\n" + RECOLOR);
    if (!basic && fs.includes("#include <tonemapping_fragment>") && fs.includes("#include <normal_fragment_begin>")) {
      // after tone mapping so the violet edge stays bright (#b45cff) instead of being compressed
      fs = fs.replace("#include <tonemapping_fragment>", "#include <tonemapping_fragment>\n" + RIM_POST);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : "") + "|num155-shadow-clone";
  m.needsUpdate = true;
  return m;
}

function cloneFor(src: THREE.Material): THREE.Material {
  if (patched.has(src)) return src;
  let c = cloneOf.get(src);
  if (!c) {
    c = patchClone(src);
    cloneOf.set(src, c);
  }
  return c;
}

let eyeMat: THREE.MeshBasicMaterial | null = null;
export function shadowEyeMaterial(): THREE.MeshBasicMaterial {
  if (!eyeMat) eyeMat = new THREE.MeshBasicMaterial({ color: "#f3e6ff", toneMapped: false, fog: true });
  return eyeMat;
}

function isUiOrShadow(o: THREE.Object3D, m: THREE.Material): boolean {
  if ((o as THREE.Sprite).isSprite) return true;
  if ((o as THREE.Line).isLine || (o as THREE.Points).isPoints) return true;
  if (m.depthTest === false) return true;
  const mesh = o as THREE.Mesh;
  if (mesh.geometry && mesh.geometry.type === "CircleGeometry" && m.transparent) return true;
  if (o.userData.num155Fx) return true;
  return false;
}

/** A small glowing eye: an emissive material on a small mesh. */
function isEyeMesh(mesh: THREE.Mesh, m: AnyMat): boolean {
  if (mesh.userData.num155Eye) return true;
  if (!m.emissive || !(m.emissiveIntensity && m.emissiveIntensity >= 0.5)) return false;
  if (m.emissive.getHex() === 0) return false;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const r = (mesh.geometry.boundingSphere?.radius ?? 1) * Math.max(Math.abs(mesh.scale.x), Math.abs(mesh.scale.y), Math.abs(mesh.scale.z));
  return r < 0.09;
}

/**
 * Give every mesh under root the shared purple shadow look (cached clones, so shared materials never change).
 * Eyes turn glowing pale. hideSmile: names of meshes to hide (smiley mouths).
 */
export function applyShadowClone(root: THREE.Object3D, hideSmile = false) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material) return;
    if (o.userData.num155Skip || (hideSmile && o.userData.num155Smile)) {
      if (hideSmile && o.userData.num155Smile) o.visible = false;
      return;
    }
    if (o.userData.num155Fx) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => isUiOrShadow(o, m))) return;
    if (mats.length === 1 && mats[0] === FLASH_SKIP) return;
    if (isEyeMesh(mesh, mats[0] as AnyMat)) {
      mesh.material = shadowEyeMaterial();
      mesh.userData.num155Eye = true;
      return;
    }
    const out = mats.map((m) => cloneFor(m));
    mesh.material = Array.isArray(mesh.material) ? out : out[0]!;
  });
}

/** The hit-flash material is swapped in for ~70 ms; never recolour it. Set by WorldCanvas. */
export let FLASH_SKIP: THREE.Material | null = null;
export function setShadowFlashSkip(m: THREE.Material) {
  FLASH_SKIP = m;
}

const _box = new THREE.Box3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _rel = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** Measure the enemy body in the wrapper's local space (skip fx, ui, ground blobs). */
function measureBody(wrap: THREE.Object3D, body: THREE.Object3D): THREE.Box3 | null {
  _box.makeEmpty();
  wrap.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(wrap.matrixWorld).invert();
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || o.userData.num155Fx) return;
    const m = mesh.material as THREE.Material;
    if (!m || Array.isArray(m) || m.depthTest === false) return;
    if (mesh.geometry.type === "CircleGeometry" && m.transparent) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox!;
    const mm = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    for (let i = 0; i < 8; i++) {
      _v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(mm);
      _box.expandByPoint(_v);
    }
  });
  return _box.isEmpty() ? null : _box;
}

// ---------------------------------------------------------------- outline flame shell (one merged shell per enemy, one shared shader)

let shellMat: THREE.ShaderMaterial | null = null;
function getShellMat(): THREE.ShaderMaterial {
  if (shellMat) return shellMat;
  shellMat = new THREE.ShaderMaterial({
    uniforms: { uCloneT: CLONE_TIME, uSeed: { value: 0 }, uOutline: { value: 0 } },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      uniform float uCloneT;
      uniform float uSeed;
      uniform float uOutline;
      varying float vH;
      varying vec3 vW;
      varying float vUp;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 wn = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
        float up = smoothstep(0.0, 0.7, wn.y);
        // scrolling noise, moving upward, makes tongues lick up
        float n = noise(vec3(wp.x * 7.0, wp.y * 4.0 - uCloneT * 2.6, wp.z * 7.0) + uSeed);
        n = n * 0.65 + 0.35 * noise(vec3(wp.x * 15.0, wp.y * 9.0 - uCloneT * 4.1, wp.z * 15.0));
        float tongue = smoothstep(0.35, 0.8, n);
        float push = mix(0.06, 0.04, uOutline);
        float stretch = (0.03 + 0.24 * tongue) * up * up * (1.0 - uOutline);
        vec3 p = wp.xyz + wn * push;
        p.y += stretch;
        vH = stretch / 0.35;
        vUp = up;
        vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uCloneT;
      uniform float uOutline;
      varying float vH;
      varying vec3 vW;
      varying float vUp;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        if (uOutline > 0.5) {
          float on = noise(vec3(vW.x * 9.0, vW.y * 5.0 - uCloneT * 2.2, vW.z * 9.0));
          gl_FragColor = vec4(mix(vec3(0.55, 0.12, 1.0), vec3(0.82, 0.38, 1.0), on), 0.62 + 0.25 * on);
          return;
        }
        // downward-facing shell never draws: kills the sheets hanging under the belly and legs
        if (vUp < 0.3) discard;
        float h = clamp(vH, 0.0, 1.0);
        if (h > 0.3 && vUp < 0.5) discard;
        float n = noise(vec3(vW.x * 11.0, vW.y * 6.0 - uCloneT * 3.0, vW.z * 11.0));
        // ragged edges: higher up, more of the shell is cut away
        float cut = 0.18 + h * 0.62;
        float a = smoothstep(cut, cut + 0.12, n + 0.25 * (1.0 - h));
        a *= 1.0 - smoothstep(0.55, 1.0, h);
        a *= smoothstep(0.3, 0.6, vUp);
        if (a < 0.03) discard;
        vec3 base = vec3(0.78, 0.28, 1.0);
        vec3 tip = vec3(0.42, 0.06, 0.85);
        vec3 col = mix(base, tip, h);
        col = mix(vec3(0.95, 0.7, 1.0), col, smoothstep(0.0, 0.25, h));
        gl_FragColor = vec4(col, a * 0.92);
      }`,
  });
  return shellMat;
}

type ShellPart = { mesh: THREE.Mesh; start: number; count: number; index: ArrayLike<number> | null; srcCount: number };

function shellEligible(mesh: THREE.Mesh): boolean {
  if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return false;
  if (mesh.userData.num155Fx || mesh.userData.num155Eye || mesh.userData.num155Skip) return false;
  const m = mesh.material as THREE.Material;
  if (!m || Array.isArray(m)) return false;
  if (m.depthTest === false) return false;
  if (mesh.geometry.type === "CircleGeometry" && m.transparent) return false;
  if (!mesh.geometry.getAttribute("position") || !mesh.geometry.getAttribute("normal")) return false;
  let vis = true;
  mesh.traverseAncestors((o) => { if (!o.visible) vis = false; });
  return vis && mesh.visible;
}

/** One merged back-face shell built from the enemy's meshes; re-posed from their transforms each frame. */
class FlameShell {
  mesh: THREE.Mesh;
  outline: THREE.Mesh;
  parts: ShellPart[] = [];
  geo = new THREE.BufferGeometry();
  srcKey = "";
  constructor(seed: number) {
    const mat = getShellMat().clone();
    mat.uniforms = THREE.UniformsUtils.clone(getShellMat().uniforms);
    mat.uniforms.uCloneT = CLONE_TIME;
    mat.uniforms.uSeed.value = seed * 3.7;
    const om = getShellMat().clone();
    om.uniforms = THREE.UniformsUtils.clone(getShellMat().uniforms);
    om.uniforms.uCloneT = CLONE_TIME;
    om.uniforms.uSeed.value = seed * 3.7;
    om.uniforms.uOutline.value = 1;
    this.outline = new THREE.Mesh(this.geo, om);
    this.outline.frustumCulled = false;
    this.outline.userData.num155Fx = true;
    this.outline.renderOrder = 1;
    this.outline.matrixAutoUpdate = false;
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.userData.num155Fx = true;
    this.mesh.renderOrder = 2;
    this.mesh.matrixAutoUpdate = false;
  }
  collect(body: THREE.Object3D): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    body.traverse((o) => { if (shellEligible(o as THREE.Mesh)) out.push(o as THREE.Mesh); });
    return out;
  }
  rebuild(meshes: THREE.Mesh[]) {
    let total = 0;
    const parts: ShellPart[] = [];
    for (const mesh of meshes) {
      const g = mesh.geometry;
      const pc = g.getAttribute("position").count;
      const idx = g.index ? g.index.array : null;
      const count = idx ? idx.length : pc;
      parts.push({ mesh, start: total, count, index: idx, srcCount: pc });
      total += count;
    }
    this.parts = parts;
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
  }
  update(wrap: THREE.Object3D, body: THREE.Object3D, frame: number) {
    if (frame % 30 === 0 || this.parts.length === 0) {
      const meshes = this.collect(body);
      const key = meshes.map((m) => m.uuid + ":" + m.geometry.uuid).join("|");
      if (key !== this.srcKey) { this.srcKey = key; this.rebuild(meshes); }
    }
    if (!this.parts.length) { this.mesh.visible = false; this.outline.visible = false; return; }
    this.mesh.visible = true;
    wrap.updateWorldMatrix(true, false);
    const inv = _m.copy(wrap.matrixWorld).invert();
    // shell sits in wrapper space
    this.mesh.matrix.identity();
    this.mesh.matrixWorld.copy(wrap.matrixWorld);
    this.outline.visible = true;
    this.outline.matrix.identity();
    this.outline.matrixWorld.copy(wrap.matrixWorld);
    const pos = this.geo.getAttribute("position") as THREE.BufferAttribute;
    const nor = this.geo.getAttribute("normal") as THREE.BufferAttribute;
    const P = pos.array as Float32Array;
    const N = nor.array as Float32Array;
    for (const part of this.parts) {
      const m = part.mesh;
      const g = m.geometry;
      const sp = g.getAttribute("position") as THREE.BufferAttribute;
      const sn = g.getAttribute("normal") as THREE.BufferAttribute;
      _rel.multiplyMatrices(inv, m.matrixWorld);
      _nm.getNormalMatrix(_rel);
      const e = _nm.elements;
      const flip = _rel.determinant() < 0;
      for (let k = 0; k < part.count; k++) {
        const kk = flip && part.index ? k - (k % 3) + (2 - (k % 3)) : k;
        const vi = part.index ? part.index[kk]! : kk;
        const o = (part.start + k) * 3;
        _v.fromBufferAttribute(sp, vi).applyMatrix4(_rel);
        P[o] = _v.x; P[o + 1] = _v.y; P[o + 2] = _v.z;
        const nx = sn.getX(vi), ny = sn.getY(vi), nz = sn.getZ(vi);
        let tx = e[0]! * nx + e[3]! * ny + e[6]! * nz;
        let ty = e[1]! * nx + e[4]! * ny + e[7]! * nz;
        let tz = e[2]! * nx + e[5]! * ny + e[8]! * nz;
        const l = Math.hypot(tx, ty, tz) || 1;
        N[o] = tx / l; N[o + 1] = ty / l; N[o + 2] = tz / l;
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

// ---------------------------------------------------------------- NUM-165 stage 3B: violet flame cards rising off the outline

let violetFlameGeo: THREE.BufferGeometry | null = null;
let violetFlameMat: THREE.ShaderMaterial | null = null;
function getVioletFlameGeo() {
  if (!violetFlameGeo) {
    violetFlameGeo = new THREE.PlaneGeometry(1, 1);
    violetFlameGeo.translate(0, 0.5, 0);
  }
  return violetFlameGeo;
}
function getVioletFlameMat() {
  if (violetFlameMat) return violetFlameMat;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: CLONE_TIME },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      void main() {
        vUv = position.xy + vec2(0.5, 0.0);
        vSeed = aSeed;
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float sx = length(instanceMatrix[0].xyz);
        float sy = length(instanceMatrix[1].xyz);
        vFade = length(instanceMatrix[2].xyz);
        float fl = 1.0 + 0.22 * sin(uTime * (6.0 + aSeed * 5.0) + aSeed * 40.0) + 0.1 * sin(uTime * 15.0 + aSeed * 91.0);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        right.y = 0.0;
        right = normalize(right + vec3(1e-5));
        float lean = sin(uTime * 2.4 + aSeed * 30.0) * 0.14 * position.y * position.y;
        vec3 world = (modelMatrix * vec4(c, 1.0)).xyz + right * (position.x * sx + lean * sx * 2.0) + vec3(0.0, 1.0, 0.0) * (position.y * sy * fl);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      void main() {
        float y = vUv.y;
        float x = vUv.x - 0.5;
        x += sin(y * 7.0 - uTime * 8.0 + vSeed * 40.0) * 0.08 * y + sin(y * 13.0 - uTime * 13.0 + vSeed * 17.0) * 0.04 * y;
        float w = (0.40 + 0.14 * vSeed) * pow(max(1.0 - y, 0.0), 0.6 + 0.25 * vSeed) * (0.85 + 0.15 * sin(uTime * 10.0 + vSeed * 20.0));
        float d = abs(x);
        float body = 1.0 - smoothstep(w * 0.1, w, d);
        float a = body * pow(max(1.0 - y, 0.0), 0.8);
        float core = (1.0 - smoothstep(0.0, w * 0.7, d)) * clamp(1.0 - y * 1.3, 0.0, 1.0);
        // NUM-165 stage 3B fix: deep violet at the base, mid purple at the tip, only a thin lighter-violet core, no white
        float vy = clamp(y + (vSeed - 0.5) * 0.15, 0.0, 1.0);
        vec3 col = mix(vec3(0.20, 0.02, 0.46), vec3(0.46, 0.12, 0.80), smoothstep(0.0, 0.85, vy));
        float thin = (1.0 - smoothstep(0.0, w * 0.28, d)) * clamp(1.0 - y * 1.8, 0.0, 1.0);
        col = mix(col, vec3(0.64, 0.34, 0.95), thin * 0.7);
        float rag = 0.86 + 0.14 * sin(y * (9.0 + vSeed * 8.0) + vSeed * 25.0 - uTime * 6.0);
        float alpha = clamp(a * 1.35, 0.0, 1.0) * rag * smoothstep(0.0, 0.06, y) * vFade;
        alpha = min(0.95, alpha);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  violetFlameMat = m;
  return m;
}

let darkVioletFlameMat: THREE.ShaderMaterial | null = null;
/** Much darker variant of the enemy violet flame shader for King Malverak: deep near-black purple core with a dim violet edge. */
function getDarkVioletFlameMat() {
  if (darkVioletFlameMat) return darkVioletFlameMat;
  const base = getVioletFlameMat();
  const m = base.clone();
  m.uniforms = { uTime: CLONE_TIME };
  m.fragmentShader = base.fragmentShader
    .replace(
      "vec3 col = mix(vec3(0.20, 0.02, 0.46), vec3(0.46, 0.12, 0.80), smoothstep(0.0, 0.85, vy));",
      "vec3 col = mix(vec3(0.04, 0.005, 0.09), vec3(0.22, 0.04, 0.42), smoothstep(0.15, 0.92, vy));"
    )
    .replace(
      "col = mix(col, vec3(0.64, 0.34, 0.95), thin * 0.7);",
      "col = mix(col, vec3(0.32, 0.07, 0.54), thin * 0.42);"
    )
    .replace("alpha = min(0.95, alpha);", "alpha = min(0.88, alpha);")
    // Malverak only: fade the flame in from its root so the card's flat bottom never shows as a cut edge.
    .replace("smoothstep(0.0, 0.06, y)", "smoothstep(0.0, 0.22, y)");
  darkVioletFlameMat = m;
  return m;
}

/** Where each flame sits on the body, as fractions of the body's half-width and height. */
const FLAME_CARDS_N = 8;
const FLAME_CARDS = FLAME_CARDS_N;
/** Rooted flame spots: fx sideways, fz front(+)/back(-) of the body's facing, h base height; w, hh scales. None in front of the face. */
const FLAME_SPOTS: { fx: number; fz: number; h: number; w: number; hh: number }[] = [
  { fx: -0.62, fz: -0.15, h: 0.66, w: 1.25, hh: 1.15 },
  { fx: 0.62, fz: -0.15, h: 0.66, w: 1.25, hh: 1.05 },
  { fx: -0.25, fz: -0.7, h: 0.58, w: 1.35, hh: 1.25 },
  { fx: 0.3, fz: -0.72, h: 0.64, w: 1.1, hh: 1.0 },
  { fx: 0.0, fz: -0.35, h: 0.86, w: 0.95, hh: 0.8 },
  { fx: -0.8, fz: 0.15, h: 0.46, w: 0.8, hh: 0.7 },
  { fx: 0.8, fz: 0.15, h: 0.44, w: 0.85, hh: 0.75 },
  { fx: 0.0, fz: 0.62, h: 0.4, w: 0.75, hh: 0.6 },
];

type FlameAnchor = { mesh: THREE.Object3D; point: THREE.Vector3 };
const _anchorInv = new THREE.Matrix4();
const _anchorRel = new THREE.Matrix4();

/** Collect authored surface anchors once; upright enemies have none and keep their existing flame placement. */
function collectFlameAnchors(host: THREE.Object3D): FlameAnchor[] | null {
  const found: FlameAnchor[] = [];
  host.traverse((o) => {
    const anchors = o.userData.flameAnchors as { index: number; point: [number, number, number] }[] | undefined;
    if (!anchors) return;
    for (const a of anchors) found[a.index] = { mesh: o, point: new THREE.Vector3(...a.point) };
  });
  if (found.length !== FLAME_CARDS) return null;
  for (let i = 0; i < FLAME_CARDS; i++) if (!found[i]) return null;
  return found;
}

/**
 * Violet flames rising off an enemy's outline: one instanced mesh of camera-facing flame cards, shared geometry and
 * material, no lights. Fewer cards far from the camera, none past 60 m.
 */
export function VioletFlames({ seed = 0, fixed, front = 1, dark = false, spots }: { seed?: number; fixed?: { cx: number; cz: number; r: number; rd?: number; y0: number; h: number }; front?: 1 | -1; dark?: boolean; spots?: readonly { x: number; y: number; z: number; w: number; h: number }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const maxCards = spots ? spots.length : FLAME_CARDS;
  const seeds = useMemo(() => {
    const a = new Float32Array(maxCards);
    for (let i = 0; i < maxCards; i++) a[i] = ((seed * 0.618 + i * 0.371) % 1 + 1) % 1;
    const at = new THREE.InstancedBufferAttribute(a, 1);
    return at;
  }, [seed, maxCards]);
  const geo = useMemo(() => {
    const g = getVioletFlameGeo().clone();
    g.setAttribute("aSeed", seeds);
    return g;
  }, [seeds]);
  const base = useRef<(typeof fixed & {}) | null>(fixed ?? null);
  const laid = useRef(0);
  const tick = useRef(0);
  const tilt = useRef<THREE.Object3D | null>(null);
  const anchors = useRef<FlameAnchor[] | null>(null);
  const anchorHost = useRef<THREE.Object3D | null>(null);
  // Run again just before drawing, after the wolf's joints have finished animating this frame.
  const followAnchors = useMemo(() => (im: THREE.InstancedMesh) => {
    const list = anchors.current;
    if (!list) return;
    im.updateWorldMatrix(true, false);
    _anchorInv.copy(im.matrixWorld).invert();
    for (let i = 0; i < im.count; i++) {
      const a = list[i]!;
      a.mesh.updateWorldMatrix(true, false);
      _anchorRel.multiplyMatrices(_anchorInv, a.mesh.matrixWorld);
      im.getMatrixAt(i, _m);
      _m.decompose(_p, _q, _s);
      _p.copy(a.point).applyMatrix4(_anchorRel);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ camera, clock }) => {
    const im = ref.current;
    if (!im) return;
    const host = im.parent;
    if (!host) return;
    const n = tick.current++;
    const lying = Boolean(tilt.current && laid.current > 0 && (Math.abs(tilt.current.rotation.x) > 0.2 || Math.abs(tilt.current.rotation.z) > 0.2));
    if (!fixed && !spots && !lying && (laid.current < 3 ? n % 15 === 0 : n % 90 === 0)) {
      const b = measureBody(host, host);
      if (b) {
        laid.current++;
        base.current = {
          cx: (b.min.x + b.max.x) / 2,
          cz: (b.min.z + b.max.z) / 2,
          r: (b.max.x - b.min.x) / 2,
          rd: (b.max.z - b.min.z) / 2,
          y0: b.min.y,
          h: b.max.y - b.min.y,
        };
      }
    }
    // NUM-165 stage 3B: soldiers topple an inner group that sits inside this wrapper; follow it so the flames
    // stay rooted on the body as it falls instead of standing upright where the body used to be.
    let inner: THREE.Object3D | null = null;
    if (!fixed) {
      inner = tilt.current;
      if (!inner || inner.parent === null) {
        inner = null;
        host.traverse((o) => {
          if (!inner && o.name === "soldier-inner") inner = o;
        });
        tilt.current = inner;
      }
    }
    const tipped = inner as THREE.Object3D | null;
    if (tipped) {
      im.quaternion.copy(tipped.quaternion);
      im.position.copy(tipped.position);
    }
    // keep the standing measurement: once the body lies down its box is flat and would drag the flames down
    const bb = base.current;
    if (!bb && !spots) {
      im.count = 0;
      return;
    }
    im.getWorldPosition(_p);
    const dist = camera.position.distanceTo(_p);
    const count = dist > 60 ? 0 : dist > 32 ? Math.min(4, maxCards) : maxCards;
    im.count = count;
    im.visible = count > 0;
    if (!count) return;
    if (!fixed) {
      const first = anchors.current?.[0]?.mesh;
      let attached = false;
      if (first && anchorHost.current === host) {
        for (let o: THREE.Object3D | null = first; o; o = o.parent) if (o === host) { attached = true; break; }
      }
      if (!attached && (anchorHost.current !== host || first || n % 15 === 0)) {
        anchors.current = collectFlameAnchors(host);
        anchorHost.current = host;
      }
    }
    const t = clock.elapsedTime;
    const fade = dist > 45 ? Math.max(0, 1 - (dist - 45) / 15) : 1;
    if (spots) {
      const nSpots = Math.min(count, spots.length);
      im.count = nSpots;
      for (let i = 0; i < nSpots; i++) {
        const sp = spots[i]!;
        _p.set(sp.x, sp.y, sp.z);
        _s.set(sp.w, sp.h, Math.max(0.001, fade));
        _m.compose(_p, _q, _s);
        im.setMatrixAt(i, _m);
      }
    } else if (bb) {
      const r = Math.max(0.18, bb.r);
      const rd = Math.max(0.15, (bb as { rd?: number }).rd ?? bb.r * 0.8);
      const h = Math.max(0.3, bb.h);
      for (let i = 0; i < count; i++) {
        const s = FLAME_SPOTS[i]!;
        // rooted on the body: the base does not drift upward; the flicker is in the shader
        _p.set(bb.cx + s.fx * r * 0.9, bb.y0 + h * s.h - h * 0.04, bb.cz + s.fz * front * rd * 0.9);
        const w = Math.min(0.8, Math.max(0.14, r * 0.7)) * s.w;
        const fh = Math.min(1.1, Math.max(0.26, h * 0.36)) * s.hh;
        _s.set(w, fh, Math.max(0.001, fade));
        _m.compose(_p, _q, _s);
        im.setMatrixAt(i, _m);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (anchors.current && !fixed) {
      im.onBeforeRender = followFlameRender;
      followAnchors(im);
    }
  });
  const followRef = useRef(followAnchors);
  const followFlameRender = useMemo(() => function (this: THREE.InstancedMesh) {
    followRef.current(this);
  }, []);
  return (
    <instancedMesh
      ref={ref}
      args={[geo, dark ? getDarkVioletFlameMat() : getVioletFlameMat(), maxCards]}
      frustumCulled={false}
      renderOrder={3}
      userData={{ num155Fx: true }}
    />
  );
}

// ---------------------------------------------------------------- smoke (2 sprites per enemy, shared texture/material)

let smokeTex: THREE.Texture | null = null;
function getSmokeTex(): THREE.Texture {
  if (smokeTex) return smokeTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.4)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  smokeTex = new THREE.CanvasTexture(c);
  return smokeTex;
}
let smokeMat: THREE.SpriteMaterial | null = null;
function getSmokeMat() {
  if (!smokeMat) smokeMat = new THREE.SpriteMaterial({ map: getSmokeTex(), color: "#8a3cff", transparent: true, opacity: 0.2, depthWrite: false, fog: true });
  return smokeMat;
}

// ---------------------------------------------------------------- wrapper

/**
 * Wrap an enemy body: purple shadow look, outline flames and smoke. The wrapper follows nothing itself; put it
 * inside the enemy's moving group. Re-applies the look now and then (hit flash restores originals).
 */
export function ShadowClone({
  children,
  enabled = true,
  seed = 0,
  hideSmile = false,
  flames = false, // shells dropped: the outline shell left slabs under the jaw; body rim glow + smoke instead
}: {
  children: ReactNode;
  enabled?: boolean;
  seed?: number;
  hideSmile?: boolean;
  flames?: boolean;
}) {
  const wrap = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shellRef = useRef<FlameShell | null>(null);
  const shellHost = useRef<THREE.Group>(null);
  const smoke = useRef<(THREE.Sprite | null)[]>([]);
  const tick = useRef(0);
  const laid = useRef(0);
  useFrame(({ clock }) => {
    CLONE_TIME.value = clock.elapsedTime;
    if (!enabled || !wrap.current || !body.current) return;
    const n = tick.current++;
    if (n % 6 === 0) applyShadowClone(body.current, hideSmile);
    if (laid.current < 3 ? n % 15 === 0 : n % 90 === 0) {
      const b = measureBody(wrap.current, body.current);
      if (b) {
        laid.current++;
        const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
        const r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
        const h = b.max.y - b.min.y;
        smoke.current.forEach((s, i) => {
          if (!s) return;
          s.userData.base = { cx, cz, r, y0: b.min.y, h, i };
        });
      }
    }
    const t = clock.elapsedTime;
    if (flames) {
      if (!shellRef.current && shellHost.current) {
        shellRef.current = new FlameShell(seed);
        shellHost.current.add(shellRef.current.mesh, shellRef.current.outline);
      }
      shellRef.current?.update(wrap.current, body.current, n);
    }
    smoke.current.forEach((s, i) => {
      const b = s?.userData.base as { cx: number; cz: number; r: number; y0: number; h: number } | undefined;
      if (!s || !b) return;
      const u = (t * 0.35 + i * 0.5 + seed * 0.3) % 1;
      const a = t * 0.7 + i * Math.PI + seed;
      s.position.set(b.cx + Math.cos(a) * b.r * 0.35, b.y0 + b.h * (0.85 + u * 0.55), b.cz + Math.sin(a) * b.r * 0.35);
      const sc = Math.max(0.2, b.r) * (0.35 + u * 0.35);
      s.scale.set(sc, sc, 1);
    });
  });
  if (!enabled) return <>{children}</>;
  return (
    <group ref={wrap}>
      <group ref={body}>{children}</group>
      {flames ? <group ref={shellHost} userData={{ num155Fx: true }} /> : null}
      {/* NUM-165 stage 3B: violet flames rising off the outline */}
      <VioletFlames seed={seed} />
      {[0, 1].map((i) => (
        <sprite
          key={i}
          ref={(o) => {
            smoke.current[i] = o;
          }}
          material={getSmokeMat()}
          userData={{ num155Fx: true }}
          renderOrder={1}
        />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- glowing eyes for merged vertex-coloured soldiers

const EYE_GEO = new THREE.SphereGeometry(1, 8, 6);
const eyeCache = new Map<THREE.BufferGeometry, [number, number, number][]>();

/**
 * Find the eyes baked into a merged vertex-coloured head: vertices painted near-black (the eye beads) in the front
 * half of the head, split left/right. Returns up to two centres in head space.
 */
export function findHeadEyes(head: THREE.BufferGeometry): [number, number, number][] {
  const hit = eyeCache.get(head);
  if (hit) return hit;
  const pos = head.getAttribute("position") as THREE.BufferAttribute | undefined;
  const col = head.getAttribute("color") as THREE.BufferAttribute | undefined;
  const out: [number, number, number][] = [];
  if (pos && col) {
    head.computeBoundingBox();
    const bb = head.boundingBox!;
    const zMid = (bb.min.z + bb.max.z) * 0.5;
    const xMid = (bb.min.x + bb.max.x) * 0.5;
    const yLo = bb.min.y + (bb.max.y - bb.min.y) * 0.25;
    const sides: { x: number; y: number; z: number; n: number }[] = [
      { x: 0, y: 0, z: 0, n: 0 },
      { x: 0, y: 0, z: 0, n: 0 },
    ];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (z < zMid || y < yLo) continue;
      const l = col.getX(i) * 0.2126 + col.getY(i) * 0.7152 + col.getZ(i) * 0.0722;
      if (l > 0.02) continue;
      const s = sides[x < xMid ? 0 : 1]!;
      s.x += x; s.y += y; s.z += z; s.n++;
    }
    for (const s of sides) if (s.n >= 3) out.push([s.x / s.n, s.y / s.n, s.z / s.n + 0.012]);
  }
  eyeCache.set(head, out);
  return out;
}

export function ShadowEyes({ head, size = 0.04 }: { head: THREE.BufferGeometry; size?: number }) {
  const eyes = useMemo(() => findHeadEyes(head), [head]);
  return (
    <>
      {eyes.map((p, i) => (
        <mesh key={i} geometry={EYE_GEO} material={shadowEyeMaterial()} position={p} scale={[size * 1.15, size, size * 0.6]} userData={{ num155Eye: true, num155Fx: true }} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- death clouds (one pooled renderer)

type Cloud = { x: number; y: number; z: number; t: number; s: number; live: boolean };
const POOL = 6;
const PUFFS = 15;
const clouds: Cloud[] = Array.from({ length: POOL }, () => ({ x: 0, y: 0, z: 0, t: 0, s: 1, live: false }));

/** Start a purple cloud burst at a world position. */
export function spawnShadowCloud(x: number, y: number, z: number, s = 1) {
  let c = clouds.find((k) => !k.live);
  if (!c) c = clouds.reduce((a, b) => (a.t > b.t ? a : b));
  c.x = x; c.y = y; c.z = z; c.t = 0; c.s = s; c.live = true;
}

export const shadowCloudStats = { spawned: 0 };

let puffGeo: THREE.PlaneGeometry | null = null;
let puffMat: THREE.ShaderMaterial | null = null;

/**
 * NUM-165 stage 3B: soft camera-facing puff cards. Each card fades smoothly to nothing at its edge, so overlapping
 * cards merge into one soft purple puff instead of a bunch of hard round balls. Instance z scale carries the fade.
 */
function getPuffMat() {
  if (puffMat) return puffMat;
  puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      varying vec3 vTint;
      void main() {
        vUv = position.xy * 2.0;
        vSeed = aSeed;
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float s = length(instanceMatrix[0].xyz);
        vFade = length(instanceMatrix[2].xyz);
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #else
          vTint = vec3(0.45, 0.16, 0.8);
        #endif
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 upv = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 world = (modelMatrix * vec4(c, 1.0)).xyz + (right * position.x + upv * position.y) * s * 2.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      varying vec3 vTint;
      void main() {
        float ang = atan(vUv.y, vUv.x);
        // gently lumpy outline, still soft
        float lump = 1.0 + 0.08 * sin(ang * 3.0 + vSeed * 6.28) + 0.05 * sin(ang * 5.0 - vSeed * 12.0);
        float r = length(vUv) / lump;
        float soft = 1.0 - smoothstep(0.0, 1.0, r);
        soft = soft * soft * (3.0 - 2.0 * soft);
        float alpha = soft * 0.62 * vFade;
        if (alpha < 0.004) discard;
        // lighter crown, deeper violet underside
        vec3 col = vTint * (0.82 + 0.3 * smoothstep(-0.8, 0.8, vUv.y));
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  return puffMat;
}

/** Mount once in the world. Draws every active death cloud with one instanced mesh. */
export function ShadowDeathClouds() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    if (!puffGeo) {
      puffGeo = new THREE.PlaneGeometry(1, 1);
      const seeds = new Float32Array(POOL * PUFFS);
      for (let i = 0; i < seeds.length; i++) seeds[i] = ((i * 0.618034) % 1);
      puffGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    }
    return puffGeo;
  }, []);
  const mat = useMemo(() => getPuffMat(), []);
  const dirs = useMemo(
    () =>
      Array.from({ length: PUFFS }, (_, k) => {
        // golden-angle burst: varied sizes, a few small puffs flung further out
        const a = k * 2.39996;
        const flung = k % 4 === 3;
        // NUM-165 stage 3B: keep the puffs close so they overlap into one cloud; flung wisps stay near the edge
        const rad = flung ? 0.62 + (k % 3) * 0.08 : 0.12 + ((k * 7) % 5) * 0.07;
        const r = flung ? 0.3 + (k % 2) * 0.05 : 0.42 + ((k * 3) % 4) * 0.07;
        return { dx: Math.cos(a) * rad, dz: Math.sin(a) * rad, dy: 0.1 + ((k * 5) % 4) * 0.22 + (flung ? 0.2 : 0), r, flung };
      }),
    [],
  );
  const col = useMemo(() => new THREE.Color(), []);
  useFrame((_, raw) => {
    const im = ref.current;
    if (!im) return;
    const dt = Math.min(raw, 0.05);
    let n = 0;
    for (const c of clouds) {
      if (!c.live) continue;
      c.t += dt;
      const u = c.t / SHADOW_CLOUD_S;
      if (u >= 1) {
        c.live = false;
        continue;
      }
      const grow = 0.35 + Math.min(1, u * 2.2) * 0.9;
      const spread = 0.45 + Math.min(1, u * 2.5) * 0.85;
      const fade = 1 - Math.max(0, (u - 0.45) / 0.55);
      const rise = Math.min(u, 0.4) * 0.15; // NUM-155: stay over the fallen body instead of floating up out of frame
      for (let k = 0; k < PUFFS; k++) {
        const d = dirs[k]!;
        const drift = u * 0.35 * c.s; // NUM-165 stage 3B: the puff drifts sideways as it swells
        _p.set(c.x + d.dx * spread * c.s + drift, c.y + (d.dy * 0.45 - 0.1 + rise + u * 0.25) * c.s, c.z + d.dz * spread * c.s + drift * 0.4);
        const r = d.r * grow * c.s * (1 + u * 0.35);
        // fade by alpha, not by shrinking, so the puff stays soft instead of breaking into little balls
        const a = fade * fade * (3 - 2 * fade);
        _s.set(r, r, Math.max(0.0005, a));
        _m.compose(_p, _q, _s);
        im.setMatrixAt(n, _m);
        const shade = 0.55 + 0.45 * fade;
        // NUM-155: deep violet smoke (#4a1a86 core) with lighter #8a3fe0 edges
        const edge = k === PUFFS - 1 ? 0.25 : 0.55 + 0.35 * (1 - fade);
        col.setRGB(0.16 + (0.40 - 0.16) * edge, 0.045 + (0.15 - 0.045) * edge, 0.36 + (0.72 - 0.36) * edge).multiplyScalar(0.9 + 0.1 * shade);
        im.setColorAt(n, col);
        n++;
      }
    }
    im.count = n;
    im.visible = n > 0;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, POOL * PUFFS]} frustumCulled={false} visible={false} renderOrder={3} userData={{ num155Fx: true, noCull: true }} />;
}
