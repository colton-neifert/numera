/**
 * NUM-8 VOLCANO_CORNER (Run 537): art + play for the Ember Peak polish (placement in volcanoPolishRules.ts).
 * iPad budget: basalt columns ONE instanced draw, charred boulders ONE instanced draw, magma cracks ONE mesh with a
 * cheap pulse shader, embers ONE Points draw animated in the vertex shader, bridges + landmarks + trail slabs ONE
 * merged vertex-coloured mesh, plus the cairn stash rupee: 6 draw calls, all hidden past VOLCANO_DRAW_R of the peak.
 * No textures, no lights, no shadows, no new sounds (0 ElevenLabs credits). Original painterly shapes.
 */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../../audio";
import { useGame } from "../../store";
import { revealItem } from "../../items";
import { payOnce } from "../discovery";
import { live } from "../live";
import { sparkAt } from "../fx";
import { softDot } from "../softDot";
import { fieldHeight } from "../field";
import { useDisposable } from "../useDisposable";
import { bakeParts } from "./windWorkshop";
import { VOLCANO, islandMacro, lavaAt, poolSurfY, LAVA_POOLS, craterLakeY } from "./islandShape";
import {
  ARCH_HALF,
  BASALT_BRIDGES,
  CAIRN_STASH,
  VOLCANO_DRAW_R,
  VOLCANO_MARKS,
  basaltColumnSpots,
  bridgeDeckAt,
  cairnStashSpot,
  charredBoulders,
  magmaCracks,
  markWorld,
  volcanoMark,
  volcanoTrails,
} from "./volcanoPolishRules";

type Part = Parameters<typeof bakeParts>[0][number];

function hash(n: number, b = 0) {
  const s = Math.sin(n * 127.1 + b * 74.7 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const BASALT = new THREE.Color("#2b2624");
const BASALT_WARM = new THREE.Color("#453229");
const CHAR = new THREE.Color("#1d1a19");
const CHAR_WARM = new THREE.Color("#3a2a24");

/** A clump of dark six-sided basalt columns (unit scale, base y 0), flat faceted. */
function columnGeo(variant: number) {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b);
  };
  const n = 5 + variant * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + variant;
    const rr = k === 0 ? 0 : 0.62 + hash(k + variant) * 0.2;
    const cx = Math.cos(a) * rr;
    const cz = Math.sin(a) * rr;
    const h = (k === 0 ? 3.4 : 1.6 + hash(k * 3 + variant, 2) * 1.8) * (variant ? 0.9 : 1);
    const r = 0.34 + hash(k, variant + 4) * 0.08;
    const rot = hash(k, 9) * 0.6;
    const tilt = (hash(k, 5) - 0.5) * 0.5;
    c.copy(BASALT).lerp(BASALT_WARM, hash(k * 2, variant) * 0.9);
    const bot: THREE.Vector3[] = [];
    const top: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const t = rot + (i / 6) * Math.PI * 2;
      const x = cx + Math.cos(t) * r;
      const z = cz + Math.sin(t) * r;
      bot.push(new THREE.Vector3(x, -0.5, z));
      top.push(new THREE.Vector3(x, h + (x - cx) * tilt, z));
    }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tri(bot[i]!, top[j]!, bot[j]!);
      tri(bot[i]!, top[i]!, top[j]!);
    }
    const ctr = new THREE.Vector3(cx, h, cz);
    const tc = c.clone().multiplyScalar(1.35);
    const keep = c.clone();
    c.copy(tc);
    for (let i = 0; i < 6; i++) tri(ctr, top[(i + 1) % 6]!, top[i]!);
    c.copy(keep);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A charred, angular volcanic boulder (unit radius). */
function boulderGeo(variant: number) {
  const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
  const p = g.getAttribute("position");
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.78 + 0.36 * hash(Math.round(x * 91) * 3.3 + Math.round(y * 87) * 5.1 + Math.round(z * 79) * 1.7 + variant * 11);
    p.setXYZ(i, x * k * 1.15, y * k * 0.78, z * k);
  }
  for (let i = 0; i < p.count; i += 3) {
    c.copy(CHAR).lerp(CHAR_WARM, hash(i + variant * 7) * 0.8);
    for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function rockMat(key: string) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.customProgramCacheKey = () => "volcano-537-" + key;
  return m;
}

function useInstances(list: { x: number; y: number; z: number; s: number; yaw: number; v: number }[], variant: number, sy: (s: number) => number, sxz = 1) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => list.filter((p) => variant < 0 || p.v % 2 === variant), [list, variant]);
  const done = useRef(false);
  useFrame(() => {
    if (done.current || !ref.current) return;
    done.current = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((p, i) => {
      e.set(0, p.yaw, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s * sxz, sy(p.s), p.s * sxz));
      ref.current!.setMatrixAt(i, m);
    });
    ref.current.count = items.length;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  });
  return { ref, count: Math.max(1, items.length) };
}

/* ------------------------------- magma cracks ------------------------------- */

const CRACK_VS = /* glsl */ [
  "uniform float uTime;",
  "attribute float aT;",
  "varying float vT;",
  "varying float vSide;",
  "varying float vPh;",
  "void main() {",
  "  vT = aT;",
  "  vSide = uv.x;",
  "  vPh = uv.y;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");
const CRACK_FS = /* glsl */ [
  "uniform float uTime;",
  "varying float vT;",
  "varying float vSide;",
  "varying float vPh;",
  "void main() {",
  "  float edge = 1.0 - abs(vSide - 0.5) * 2.0;",
  "  float core = smoothstep(0.25, 0.95, edge);",
  "  float ends = smoothstep(0.0, 0.12, vT) * (1.0 - smoothstep(0.88, 1.0, vT));",
  "  float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vPh * 6.28 - vT * 7.0);",
  "  vec3 hot = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.78, 0.32), core);",
  "  float a = ends * (0.35 + 0.65 * core) * pulse;",
  "  gl_FragColor = vec4(hot * (0.9 + 0.5 * core * pulse), a);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

function crackGeo() {
  const pos: number[] = [];
  const uv: number[] = [];
  const aT: number[] = [];
  const idx: number[] = [];
  magmaCracks().forEach((cr, ci) => {
    const base = pos.length / 3;
    const n = cr.pts.length;
    for (let i = 0; i < n; i++) {
      const p = cr.pts[i]!;
      const q0 = cr.pts[Math.max(0, i - 1)]!;
      const q1 = cr.pts[Math.min(n - 1, i + 1)]!;
      let tx = q1.x - q0.x, tz = q1.z - q0.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      const w = cr.w * (0.6 + 0.4 * Math.sin((i / (n - 1)) * Math.PI));
      for (const s of [-1, 1]) {
        const x = p.x - tz * s * w * 1.6;
        const z = p.z + tx * s * w * 1.6;
        pos.push(x, fieldHeight(x, z) + 0.07, z);
        uv.push(s < 0 ? 0 : 1, hash(ci + 1));
        aT.push(i / (n - 1));
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/* ---------------------------------- embers ---------------------------------- */

const EMBER_VS = /* glsl */ [
  "uniform float uTime;",
  "uniform float uScale;",
  "attribute vec4 aSeed;",
  "varying float vA;",
  "varying float vH;",
  "void main() {",
  "  float t = fract(uTime * (0.09 + aSeed.x * 0.05) + aSeed.x);",
  "  vec3 p = position;",
  "  float sw = uTime * (0.8 + aSeed.y) + aSeed.z * 20.0;",
  "  p.x += sin(sw) * (0.4 + aSeed.y * 0.8) + t * 1.5;",
  "  p.z += cos(sw * 0.8) * (0.4 + aSeed.z * 0.8);",
  "  p.y += t * aSeed.w;",
  "  vH = t;",
  "  vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.55, 1.0, t));",
  "  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);",
  "  gl_Position = projectionMatrix * mv;",
  "  gl_PointSize = (0.22 + 0.18 * aSeed.y) * (1.0 - t * 0.5) * uScale / max(1.0, -mv.z);",
  "}",
].join("\n");
const EMBER_FS = /* glsl */ [
  "uniform sampler2D uMap;",
  "varying float vA;",
  "varying float vH;",
  "void main() {",
  "  float m = texture2D(uMap, gl_PointCoord).a;",
  "  vec3 col = mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.3, 0.06), vH) * 1.7;",
  "  float a = m * vA;",
  "  if (a < 0.01) discard;",
  "  gl_FragColor = vec4(col, a);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

function emberGeo(lite: boolean) {
  const pos: number[] = [];
  const seed: number[] = [];
  let r = 7;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const src: { x: number; z: number; y: number; r: number; n: number }[] = [
    { x: VOLCANO.x, z: VOLCANO.z, y: craterLakeY(), r: VOLCANO.crater * 0.6, n: lite ? 30 : 60 },
    ...LAVA_POOLS.map((p) => ({ x: p.x, z: p.z, y: poolSurfY(p), r: p.r, n: lite ? 8 : 16 })),
  ];
  for (const b of BASALT_BRIDGES) src.push({ x: b.x, z: b.z, y: islandMacro(b.x, b.z) + 0.6, r: 7, n: lite ? 10 : 20 });
  for (const c of magmaCracks()) src.push({ x: c.pts[3]!.x, z: c.pts[3]!.z, y: fieldHeight(c.pts[3]!.x, c.pts[3]!.z), r: 3, n: lite ? 4 : 8 });
  for (const s of src) {
    for (let i = 0; i < s.n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * s.r;
      pos.push(s.x + Math.cos(a) * d, s.y + 0.2, s.z + Math.sin(a) * d);
      seed.push(rnd(), rnd(), rnd(), 5 + rnd() * 9);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(VOLCANO.x, 120, VOLCANO.z), VOLCANO.r + 80);
  return g;
}

/* ------------------------ bridges, landmarks, trail slabs ------------------------ */

const SLAB = "#3a3331";
const SLAB_LT = "#4c413c";
const SLAB_DK = "#262120";
const WARM = "#55382c";
const GLOW = "#c4501c";

function bridgeParts(P: Part[]) {
  for (const b of BASALT_BRIDGES) {
    const yaw = Math.atan2(-b.nz, b.nx);
    const a0 = b.lo - b.ramp;
    const a1 = b.hi + b.ramp;
    let i = 0;
    for (let u = a0 + 0.7; u <= a1 - 0.5; u += 1.35, i++) {
      const deck = bridgeDeckAt(b, u);
      for (const v of [-0.78, 0.78]) {
        const x = b.x + b.nx * u - b.nz * v;
        const z = b.z + b.nz * u + b.nx * v;
        const g = Math.min(fieldHeight(x, z), deck);
        const top = deck + 0.02;
        const h = Math.max(0.35, top - g + 0.3);
        P.push({ geo: new THREE.CylinderGeometry(0.86, 0.92, h, 6), color: (i + (v > 0 ? 1 : 0)) % 3 === 0 ? SLAB_LT : i % 3 === 1 ? SLAB : SLAB_DK, at: [x, top - h / 2, z], rot: [0, hash(i * 3 + v) * 1.0 + yaw, 0], sc: [1, 1, 0.92] });
      }
    }
  }
}

function columnStack(P: Part[], x: number, z: number, h: number, r: number, seed: number) {
  const base = fieldHeight(x, z) - 0.4;
  const n = Math.max(1, Math.round(h / 1.1));
  for (let k = 0; k < n; k++) {
    const y0 = base + (k * (h + 0.4)) / n;
    const hh = (h + 0.4) / n + 0.02;
    P.push({ geo: new THREE.CylinderGeometry(r * 0.97, r, hh, 6), color: k % 2 ? SLAB : k % 3 ? SLAB_LT : SLAB_DK, at: [x, y0 + hh / 2, z], rot: [0, hash(seed + k) * 0.5, 0] });
  }
}

function archParts(P: Part[]) {
  const m = volcanoMark("arch");
  const W = (lx: number, lz: number) => markWorld(m, lx, lz);
  const legH = 4.6;
  for (const sd of [-1, 1]) {
    const p = W(sd * ARCH_HALF, 0);
    columnStack(P, p.x, p.z, legH, 0.75, sd * 3 + 5);
    const q = W(sd * (ARCH_HALF + 1.9), sd * 1.2);
    columnStack(P, q.x, q.z, 1.4 + (sd > 0 ? 0.6 : 0), 0.55, sd + 9);
  }
  const lp = W(-ARCH_HALF, 0), rp = W(ARCH_HALF, 0);
  const top = Math.max(fieldHeight(lp.x, lp.z), fieldHeight(rp.x, rp.z)) - 0.4 + legH;
  for (let k = 0; k < 3; k++) {
    const p = W((k - 1) * 1.9, 0);
    // beams lying along local x (the line between the legs): cylinder axis y -> rotate z by 90deg, then yaw
    P.push({ geo: new THREE.CylinderGeometry(0.55, 0.55, 2.3, 6), color: k === 1 ? SLAB_LT : SLAB, at: [p.x, top + 0.5 + (k === 1 ? 0.08 : 0), p.z], rot: [0, m.yaw, Math.PI / 2] });
  }
  for (let k = 0; k < 3; k++) {
    const p = W(-4.6 + k * 1.3, 3.4 + hash(k) * 0.8);
    P.push({ geo: new THREE.CylinderGeometry(0.5, 0.5, 1.2 + hash(k + 2) * 0.6, 6), color: SLAB_DK, at: [p.x, fieldHeight(p.x, p.z) + 0.42, p.z], rot: [Math.PI / 2, m.yaw + 0.4 + k * 0.3, 0] });
  }
}

function cairnParts(P: Part[]) {
  const m = volcanoMark("cairn");
  let y = fieldHeight(m.x, m.z) - 0.15;
  const sizes = [1.0, 0.85, 0.72, 0.58, 0.44, 0.3];
  sizes.forEach((sz, i) => {
    const h = 0.5 - i * 0.03;
    P.push({ geo: new THREE.CylinderGeometry(sz * 0.9, sz, h, 6), color: i % 2 ? SLAB_LT : i % 3 ? SLAB : SLAB_DK, at: [m.x + (hash(i) - 0.5) * 0.12, y + h / 2, m.z + (hash(i + 4) - 0.5) * 0.12], rot: [0, hash(i + 2) * 1.2, 0] });
    y += h * 0.95;
  });
  P.push({ geo: new THREE.OctahedronGeometry(0.24, 0), color: GLOW, at: [m.x, y + 0.2, m.z] });
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + 0.3;
    const p = markWorld(m, Math.sin(a) * 2.4, Math.cos(a) * 2.4);
    if (k === 5) continue;
    P.push({ geo: boulderGeo(k % 3), color: k % 2 ? "#221e1d" : "#2e2623", at: [p.x, fieldHeight(p.x, p.z) + 0.05, p.z], rot: [0, a, 0], sc: [0.45, 0.3, 0.4] });
  }
  const st = cairnStashSpot();
  P.push({ geo: new THREE.CylinderGeometry(0.55, 0.6, 0.12, 6), color: SLAB_LT, at: [st.x, fieldHeight(st.x, st.z) + 0.02, st.z] });
}

/** Basalt trail slabs on the ash, leading from the Ember Peak waystone side toward the bridges and landmarks. */
function trailParts(P: Part[]) {
  const lines = volcanoTrails().map((ln) => ln.map((p) => [p.x, p.z] as [number, number]));
  for (const ln of lines) {
    for (let s = 0; s < ln.length - 1; s++) {
      const [ax, az] = ln[s]!;
      const [bx, bz] = ln[s + 1]!;
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.floor(L / 2.3);
      for (let i = 0; i <= n; i++) {
        const t = i / Math.max(1, n);
        const x = ax + (bx - ax) * t + (hash(i + s * 9) - 0.5) * 0.5;
        const z = az + (bz - az) * t + (hash(i * 3 + s) - 0.5) * 0.5;
        if (lavaAt(x, z)) continue;
        P.push({ geo: new THREE.CylinderGeometry(0.62, 0.68, 0.16, 6), color: i % 2 ? SLAB : SLAB_LT, at: [x, fieldHeight(x, z) + 0.03, z], rot: [0, hash(i) * 1.0, 0] });
      }
    }
  }
}

function solidGeo() {
  const P: Part[] = [];
  bridgeParts(P);
  archParts(P);
  cairnParts(P);
  trailParts(P);
  return bakeParts(P);
}

// NUM-129: the hidden stash gem is a four-point amber sparkle star (a glimmer), not a green stretched gem.
function rupeeGeo() {
  return (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 0.24 : 0.08;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 1 });
  g.center();
  return g;
})();
}

const told = new Set<string>();

export function VolcanoPolish() {
  const lite = live.quality === "low";
  const cols = useMemo(() => basaltColumnSpots(), []);
  const boul = useMemo(() => charredBoulders(), []);
  const colA = useDisposable(() => columnGeo(0), []);
  const colB = useDisposable(() => columnGeo(1), []);
  const bGeo = useDisposable(() => boulderGeo(0), []);
  const mats = useMemo(() => ({ rock: rockMat("rock"), solid: rockMat("solid") }), []);
  const crackMat = useMemo(() => {
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: CRACK_VS, fragmentShader: CRACK_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.customProgramCacheKey = () => "volcano-537-crack";
    return m;
  }, []);
  const emberMat = useMemo(() => {
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uMap: { value: softDot() } }, vertexShader: EMBER_VS, fragmentShader: EMBER_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    m.customProgramCacheKey = () => "volcano-537-ember";
    return m;
  }, []);
  const cracks = useDisposable(() => crackGeo(), []);
  const embers = useDisposable(() => emberGeo(lite), [lite]);
  const solid = useDisposable(() => solidGeo(), []);
  const rupee = useDisposable(() => rupeeGeo(), []);
  const rupeeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f2a33c", toneMapped: false }), []);
  const ia = useInstances(cols, 0, (s) => s * 2.2, 1.6);
  const ib = useInstances(cols, 1, (s) => s * 2.2, 1.6);
  const ic = useInstances(boul, -1, (s) => s);
  const grp = useRef<THREE.Group>(null);
  const rup = useRef<THREE.Mesh>(null);
  const stash = useMemo(() => cairnStashSpot(), []);
  const got = useRef<boolean>((useGame.getState().openedChests ?? []).includes("pay:" + CAIRN_STASH.key));

  useFrame(({ clock, size }) => {
    const t = clock.elapsedTime;
    const show = live.realm === "surface" && !live.house && !live.dungeon && Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) < VOLCANO_DRAW_R + VOLCANO.r;
    if (grp.current) grp.current.visible = show;
    if (!show) return;
    crackMat.uniforms.uTime!.value = t;
    emberMat.uniforms.uTime!.value = t;
    emberMat.uniforms.uScale!.value = size.height * 0.9;
    for (const m of VOLCANO_MARKS) {
      const d = Math.hypot(live.x - m.x, live.z - m.z);
      if (d < m.r + 5 && !told.has(m.id) && !live.hint) {
        told.add(m.id);
        live.hint = m.id === "arch" ? "The Basalt Arch. Giant stone columns, stacked by the mountain's old fires." : "The Cinder Cairn. Dark stones stacked high, with a glowing ember on top.";
      }
    }
    if (rup.current) {
      rup.current.visible = !got.current;
      rup.current.rotation.y = t * 1.4;
    }
    if (got.current) return;
    if (Math.hypot(live.x - stash.x, live.z - stash.z) > CAIRN_STASH.reach) return;
    got.current = true;
    const n = payOnce(CAIRN_STASH.key, CAIRN_STASH.coins);
    if (n > 0) revealItem("coin");
    sfx.ok();
    sparkAt(stash.x, fieldHeight(stash.x, stash.z) + 0.4, stash.z);
    live.hint = "Hidden behind the Cinder Cairn: a stash of " + CAIRN_STASH.coins + " glimmers!";
  });

  return (
    <group ref={grp} visible={false}>
      <instancedMesh ref={ia.ref} args={[colA, mats.rock, ia.count]} frustumCulled={false} />
      <instancedMesh ref={ib.ref} args={[colB, mats.rock, ib.count]} frustumCulled={false} />
      <instancedMesh ref={ic.ref} args={[bGeo, mats.rock, ic.count]} frustumCulled={false} />
      <mesh geometry={cracks} material={crackMat} renderOrder={1} />
      <points geometry={embers} material={emberMat} />
      <mesh geometry={solid} material={mats.solid} />
      <mesh ref={rup} geometry={rupee} material={rupeeMat} position={[stash.x, fieldHeight(stash.x, stash.z) + 0.36, stash.z]} />
    </group>
  );
}
void WARM;
