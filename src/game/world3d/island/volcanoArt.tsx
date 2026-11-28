import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../store";
import { sfx } from "../../audio";
import { gentleHurt } from "../../relics";
import { live } from "../live";
import { puffAt } from "../fx";
import { softDot } from "../softDot";
import { useDisposable } from "../useDisposable";
import { LAVA_FLOWS, LAVA_POOLS, VOLCANO, VENT_CAP_CRATER, VENT_CAP_POOL, craterLakeY, islandMacro, poolSurfY, lavaAt, lavaFlowAngle, lavaFlowHalf, ventLift, volcanoCrags } from "./islandShape";
import { rockDetailMaterial } from "../rockMat";

/**
 * Run 330 VOLCANO art + play (island only): raised glowing lava flows down Ember Peak's gullies, a crater lava lake,
 * lava pools round the foot with rising steam, drifting ash and embers, and the hot-vent lift + lava sting.
 *
 * iPad budget: all flows are ONE mesh, all pools + the lake ONE mesh (same shader), steam + embers ONE Points draw
 * (animated in the vertex shader, no per-frame CPU work). Low tier halves the steam count. Nothing runs past 900 m.
 */

const poolSurf = (x: number, z: number) => {
  const p = LAVA_POOLS.find((q) => Math.hypot(q.x - x, q.z - z) < 0.5);
  return p ? poolSurfY(p) : islandMacro(x, z) + 1.0;
};

const LAVA_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aFlow;
varying vec2 vUv;
varying vec3 vW;
varying float vFlow;
void main() {
  vUv = uv;
  vFlow = aFlow;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const LAVA_FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
varying vec2 vUv;
varying vec3 vW;
varying float vFlow;
float lh(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float ln(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(lh(i), lh(i+vec2(1,0)), u.x), mix(lh(i+vec2(0,1)), lh(i+vec2(1,1)), u.x), u.y); }
void main() {
  // Flows scroll downhill along uv.y (metres); pools churn slowly in world xz.
  vec2 p = mix(vW.xz * 0.22 + vec2(uTime * 0.05, -uTime * 0.04), vec2(vUv.x * 1.6, vUv.y * 0.18 - uTime * 0.55), vFlow);
  float n = ln(p * 2.0) * 0.55 + ln(p * 4.3 + 7.0) * 0.3 + ln(p * 9.1 - 3.0) * 0.15;
  // Dark cooling crust plates with bright cracks between them; edges of a flow crust over more.
  float edge = vFlow > 0.5 ? abs(vUv.x - 0.5) * 2.0 : 0.0;
  // Run 334: crust only on the cooler edges, so the middle runs bright; drip pulses slide downhill.
  float crust = smoothstep(0.46, 0.6, n + edge * edge * 0.62);
  vec3 hot = mix(vec3(1.0, 0.86, 0.32), vec3(1.0, 0.34, 0.03), smoothstep(0.2, 0.52, n));
  hot = mix(hot, vec3(0.86, 0.12, 0.02), smoothstep(0.55, 0.8, n) * 0.6);
  vec3 cool = mix(vec3(0.07, 0.05, 0.045), vec3(0.22, 0.07, 0.03), ln(p * 6.0));
  float drip = vFlow * smoothstep(0.75, 1.0, sin(vUv.y * 0.32 - uTime * 2.4 + vUv.x * 1.2) * 0.5 + 0.5);
  float pulse = 0.92 + 0.08 * sin(uTime * 2.0 + n * 6.0) + drip * 0.35;
  vec3 col = mix(hot * 1.25 * pulse, cool, crust * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function useLavaMat() {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
        vertexShader: LAVA_VS,
        fragmentShader: LAVA_FS,
        fog: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  );
}

/** One raised half-round ribbon per flow, from the crater lip down to its pool. */
function flowGeo() {
  const pos: number[] = [];
  const uv: number[] = [];
  const flow: number[] = [];
  const idx: number[] = [];
  const ACROSS = 7;
  for (const f of LAVA_FLOWS) {
    const d0 = VOLCANO.crater - 4;
    const d1 = f.end - 12;
    const steps = Math.ceil((d1 - d0) / 2);
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const d = d0 + (d1 - d0) * t;
      const a = lavaFlowAngle(f, d);
      const cx = VOLCANO.x + Math.cos(a) * d;
      const cz = VOLCANO.z + Math.sin(a) * d;
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      // Run 334: hug the real ground (a thin drip at the top, a wide tongue at the bottom) so it drapes over every
      // ledge like lava dripping down the mountain, instead of a flat band standing off the slope.
      const w = lavaFlowHalf(d, f);
      for (let j = 0; j < ACROSS; j++) {
        const u = j / (ACROSS - 1);
        const s = (u - 0.5) * 2;
        const x = cx + nx * s * w;
        const z = cz + nz * s * w;
        const g = islandMacro(x, z);
        const bulge = Math.sqrt(Math.max(0, 1 - s * s)) * (0.25 + t * 0.3);
        pos.push(x, g + 0.35 + bulge, z);
        uv.push(u, d);
        flow.push(1);
      }
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < ACROSS - 1; j++) {
        const a = base + i * ACROSS + j;
        const b = a + ACROSS;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Pools and the crater lake: flat discs (ragged edge) in one geometry. */
function poolGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const disc = (x: number, y: number, z: number, r: number) => {
    const c = new THREE.CircleGeometry(r, 20);
    const p = c.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const k = 1 + 0.09 * Math.sin(a * 5 + x) + 0.05 * Math.sin(a * 9 + z);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    c.rotateX(-Math.PI / 2);
    c.translate(x, y, z);
    c.deleteAttribute("normal");
    const n = p.count;
    c.setAttribute("aFlow", new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    parts.push(c);
  };
  disc(VOLCANO.x, craterLakeY(), VOLCANO.z, VOLCANO.crater * 0.7);
  for (const p of LAVA_POOLS) disc(p.x, poolSurf(p.x, p.z), p.z, p.r * 0.85);
  // Merge by hand (keeps the bundle free of BufferGeometryUtils).
  let total = 0;
  let totalIdx = 0;
  for (const g of parts) {
    total += g.getAttribute("position").count;
    totalIdx += g.getIndex()!.count;
  }
  const pos = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const fl = new Float32Array(total);
  const idx: number[] = [];
  let o = 0;
  for (const g of parts) {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    const u = g.getAttribute("uv") as THREE.BufferAttribute;
    pos.set(p.array as Float32Array, o * 3);
    uv.set(u.array as Float32Array, o * 2);
    const gi = g.getIndex()!;
    for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + o);
    o += p.count;
    g.dispose();
  }
  void totalIdx;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aFlow", new THREE.BufferAttribute(fl, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const STEAM_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
uniform float uScale;
attribute vec4 aSeed; // x: phase, y: rise height, z: drift, w: kind (0 steam, 1 ember)
varying float vA;
varying float vK;
void main() {
  float t = fract(uTime * (aSeed.w > 0.5 ? 0.11 : 0.07) + aSeed.x);
  vec3 p = position;
  float a = aSeed.x * 40.0 + uTime * 0.3;
  p.x += sin(a) * aSeed.z * t + t * 3.0;
  p.z += cos(a * 1.3) * aSeed.z * t;
  p.y += t * aSeed.y;
  vK = aSeed.w;
  vA = aSeed.w > 0.5 ? (1.0 - t) * smoothstep(0.0, 0.1, t) : smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.45, 1.0, t));
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float sz = aSeed.w > 0.5 ? 0.4 : (2.2 + t * 7.0);
  gl_PointSize = sz * uScale / max(1.0, -mvPosition.z);
  #include <fog_vertex>
}`;
const STEAM_FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
varying float vA;
varying float vK;
void main() {
  float m = texture2D(uMap, gl_PointCoord).a;
  vec3 col = vK > 0.5 ? vec3(1.0, 0.6, 0.2) * 1.6 : vec3(0.86, 0.84, 0.82);
  float a = m * vA * (vK > 0.5 ? 1.0 : 0.34);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function steamGeo(lite: boolean) {
  const pos: number[] = [];
  const seed: number[] = [];
  let r = 1;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const per = lite ? 18 : 36;
  const vents = [{ x: VOLCANO.x, z: VOLCANO.z, r: VOLCANO.crater * 0.6, y: craterLakeY(), n: per * 3 }, ...LAVA_POOLS.map((p) => ({ x: p.x, z: p.z, r: p.r * 0.7, y: poolSurf(p.x, p.z), n: per }))];
  for (const v of vents) {
    for (let i = 0; i < v.n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * v.r;
      pos.push(v.x + Math.cos(a) * d, v.y, v.z + Math.sin(a) * d);
      seed.push(rnd(), 14 + rnd() * 18, 2 + rnd() * 4, 0);
    }
    // embers: small bright sparks that climb higher
    for (let i = 0; i < Math.ceil(v.n / 3); i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * v.r;
      pos.push(v.x + Math.cos(a) * d, v.y, v.z + Math.sin(a) * d);
      seed.push(rnd(), 20 + rnd() * 30, 3 + rnd() * 5, 1);
    }
  }
  // Lava-flow steam: wisps along each flow.
  for (const f of LAVA_FLOWS) {
    for (let i = 0; i < per; i++) {
      const d = VOLCANO.crater + rnd() * (f.end - VOLCANO.crater);
      const x = VOLCANO.x + Math.cos(f.a) * d;
      const z = VOLCANO.z + Math.sin(f.a) * d;
      pos.push(x, islandMacro(x, z) + 1, z);
      seed.push(rnd(), 8 + rnd() * 10, 2 + rnd() * 3, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(VOLCANO.x, 120, VOLCANO.z), VOLCANO.r + 80);
  return g;
}


/* ---------------- Run 334 VOLCANO_LOOK: glow, heat columns, basalt crags ---------------- */

const GLOW_VS = /* glsl */ `
attribute float aGlow;
varying float vG;
void main() {
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0);
  // Additive + fog would ADD the fog colour, so fade out by distance instead.
  vG = aGlow * (1.0 - smoothstep(500.0, 1000.0, -mvPosition.z));
  gl_Position = projectionMatrix * mvPosition;
}`;
const GLOW_FS = /* glsl */ `
uniform float uTime;
varying float vG;
void main() {
  float a = vG * vG * (0.5 + 0.06 * sin(uTime * 1.7));
  gl_FragColor = vec4(vec3(1.0, 0.36, 0.06) * a, 1.0);
}`;

/** A soft orange glow on the rock round every flow and pool (additive, so the lava lights its banks). */
function glowGeo() {
  const pos: number[] = [];
  const gl: number[] = [];
  const idx: number[] = [];
  const ACROSS = 9;
  for (const f of LAVA_FLOWS) {
    const d0 = VOLCANO.crater;
    const d1 = f.end - 6;
    const steps = Math.ceil((d1 - d0) / 3);
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const d = d0 + ((d1 - d0) * i) / steps;
      const a = lavaFlowAngle(f, d);
      const cx = VOLCANO.x + Math.cos(a) * d;
      const cz = VOLCANO.z + Math.sin(a) * d;
      const w = lavaFlowHalf(d, f) * 3.4;
      for (let j = 0; j < ACROSS; j++) {
        const s = ((j / (ACROSS - 1)) - 0.5) * 2;
        const x = cx - Math.sin(a) * s * w;
        const z = cz + Math.cos(a) * s * w;
        pos.push(x, islandMacro(x, z) + 0.2, z);
        gl.push(Math.max(0, 1 - Math.abs(s)) * 0.9);
      }
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < ACROSS - 1; j++) {
        const a = base + i * ACROSS + j;
        idx.push(a, a + ACROSS, a + 1, a + 1, a + ACROSS, a + ACROSS + 1);
      }
  }
  const ring = (cx: number, cz: number, r0: number, r1: number, yOf: (x: number, z: number) => number) => {
    const base = pos.length / 3;
    const SEG = 28;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      for (const [r, g] of [[r0, 1], [r1, 0]] as const) {
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        pos.push(x, yOf(x, z), z);
        gl.push(g);
      }
    }
    for (let i = 0; i < SEG; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  for (const p of LAVA_POOLS) ring(p.x, p.z, p.r * 0.8, p.r * 2.3, (x, z) => islandMacro(x, z) + 0.2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aGlow", new THREE.Float32BufferAttribute(gl, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const HEAT_VS = /* glsl */ `
varying vec2 vUv;
varying float vFace;
varying float vFar;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vec3 v = normalize(cameraPosition - wp.xyz);
  vFace = abs(dot(n, v));
  vec4 mvPosition = viewMatrix * wp;
  vFar = 1.0 - smoothstep(450.0, 950.0, -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;
}`;
const HEAT_FS = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vFace;
varying float vFar;
float hh(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float nn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hh(i), hh(i+vec2(1,0)), u.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), u.x), u.y); }
void main() {
  // Wavy streaks rising up the column: warm at the bottom, fading to nothing at the top of the lift.
  float x = vUv.x * 18.0;
  float y = vUv.y * 5.0 - uTime * 0.9;
  float wob = nn(vec2(x * 0.35, y * 0.6)) * 2.2;
  float streak = smoothstep(0.62, 0.95, nn(vec2(x + wob, y * 0.35)));
  float fadeY = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
  float a = streak * fadeY * smoothstep(0.15, 0.7, vFace) * 0.32 * vFar;
  vec3 col = mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.86, 0.66), vUv.y);
  gl_FragColor = vec4(col * a, 1.0);
}`;

/** Tall see-through heat columns over every hot vent, as high as the lift goes, so you can SEE where to glide. */
function heatGeo() {
  const parts: { x: number; z: number; y: number; r: number; h: number }[] = [
    { x: VOLCANO.x, z: VOLCANO.z, y: craterLakeY(), r: VOLCANO.crater * 0.62, h: VENT_CAP_CRATER },
    ...LAVA_POOLS.map((p) => ({ x: p.x, z: p.z, y: poolSurf(p.x, p.z), r: p.r * 0.9, h: VENT_CAP_POOL })),
  ];
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const SEG = 20;
  const ROWS = 6;
  for (const c of parts) {
    const base = pos.length / 3;
    for (let j = 0; j <= ROWS; j++) {
      const v = j / ROWS;
      const r = c.r * (1 + v * 0.45);
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        pos.push(c.x + Math.cos(a) * r, c.y + v * c.h, c.z + Math.sin(a) * r);
        nrm.push(Math.cos(a), 0, Math.sin(a));
        uv.push(i / SEG, v);
      }
    }
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < SEG; i++) {
        const a = base + j * (SEG + 1) + i;
        const b = a + SEG + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function vh(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
/**
 * A clump of basalt columns (unit scale, base at y 0): packed six-sided pillars of different heights with
 * broken slanted tops, slightly leaning, warm brown and charcoal. Flat facets (columns are crisp), never a ball.
 */
function basaltGeo(variant: number) {
  const pos: number[] = [];
  const col: number[] = [];
  const dark = new THREE.Color("#221d1b");
  const warm = new THREE.Color("#4e3a2c");
  const rust = new THREE.Color("#6a3c28");
  const c = new THREE.Color();
  const cols: { x: number; z: number; r: number; h: number }[] = [];
  const R = 0.3;
  for (let q = -3; q <= 3; q++)
    for (let r = -3; r <= 3; r++) {
      const x = (q + r * 0.5) * R * 1.75;
      const z = r * R * 1.52;
      const d = Math.hypot(x, z);
      if (d > 1.35) continue;
      const k = vh(q + variant * 9, r);
      if (d > 0.9 && k < 0.45) continue;
      const h = (3.2 - d * 1.9) * (0.55 + 0.7 * vh(r + variant * 3, q + 7)) + 0.3;
      cols.push({ x, z, r: R * (0.92 + 0.12 * vh(q, r + variant)), h: Math.max(0.5, h) });
    }
  const lean = new THREE.Vector2((vh(variant, 1) - 0.5) * 0.12, (vh(variant, 2) - 0.5) * 0.12);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, cc: THREE.Color) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    for (let i = 0; i < 3; i++) col.push(cc.r, cc.g, cc.b);
  };
  for (const k of cols) {
    const sx = (vh(k.x * 9, k.z * 7) - 0.5) * 0.7;
    const sz = (vh(k.z * 5, k.x * 3) - 0.5) * 0.7;
    const top = (x: number, z: number) => k.h + (x - k.x) * sx + (z - k.z) * sz;
    const ring: THREE.Vector3[] = [];
    const ringT: THREE.Vector3[] = [];
    const rot = vh(k.x, k.z) * 0.5;
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * Math.PI * 2;
      const rr = k.r * (0.9 + 0.18 * vh(i + k.x * 3, k.z * 5));
      const x = k.x + Math.cos(a) * rr;
      const z = k.z + Math.sin(a) * rr;
      ring.push(new THREE.Vector3(x, -0.6, z));
      const ty = top(x, z);
      ringT.push(new THREE.Vector3(x + lean.x * ty, ty, z + lean.y * ty));
    }
    const tone = vh(k.x * 2.1, k.z * 3.7);
    c.copy(dark).lerp(warm, tone * 0.8);
    if (tone > 0.8) c.lerp(rust, 0.4);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tri(ring[i]!, ringT[j]!, ring[j]!, c);
      tri(ring[i]!, ringT[i]!, ringT[j]!, c);
    }
    const ctr = new THREE.Vector3(0, 0, 0);
    for (const v of ringT) ctr.add(v);
    ctr.multiplyScalar(1 / 6);
    const tc = c.clone().multiplyScalar(1.25);
    for (let i = 0; i < 6; i++) tri(ctr, ringT[(i + 1) % 6]!, ringT[i]!, tc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function VolcanoCrags() {
  const geoA = useDisposable(() => basaltGeo(0), []);
  const geoB = useDisposable(() => basaltGeo(1), []);
  const mat = useMemo(() => rockDetailMaterial(0.12, 0.9), []);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const list = useMemo(() => volcanoCrags(), []);
  const counts = [list.filter((c) => c.v === 0).length, list.filter((c) => c.v === 1).length];
  useLayoutLay(refs, list);
  return (
    <>
      <instancedMesh ref={refs[0]} args={[geoA, mat, Math.max(1, counts[0]!)]} frustumCulled={false} />
      <instancedMesh ref={refs[1]} args={[geoB, mat, Math.max(1, counts[1]!)]} frustumCulled={false} />
    </>
  );
}
function useLayoutLay(refs: React.RefObject<THREE.InstancedMesh | null>[], list: ReturnType<typeof volcanoCrags>) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    if (!refs[0]!.current || !refs[1]!.current) return;
    done.current = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const n = [0, 0];
    for (const c of list) {
      const mesh = refs[c.v]!.current!;
      e.set(0, c.yaw, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(c.s * 1.5, c.s * 2.4, c.s * 1.5));
      mesh.setMatrixAt(n[c.v]!++, m);
    }
    for (let v = 0; v < 2; v++) {
      const mesh = refs[v]!.current!;
      mesh.count = n[v]!;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
}

function VolcanoLava() {
  const mat = useLavaMat();
  const flows = useDisposable(() => flowGeo(), []);
  const pools = useDisposable(() => poolGeo(), []);
  const lite = live.quality === "low";
  const steam = useDisposable(() => steamGeo(lite), [lite]);
  const steamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uScale: { value: 300 }, uMap: { value: null } }]),
        vertexShader: STEAM_VS,
        fragmentShader: STEAM_FS,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    [],
  );
  steamMat.uniforms.uMap!.value = softDot();
  const glow = useDisposable(() => glowGeo(), []);
  const heat = useDisposable(() => heatGeo(), []);
  const fx = useMemo(() => {
    const mk = (vs: string, fs: string, side: THREE.Side) =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: vs,
        fragmentShader: fs,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        side,
        toneMapped: false,
      });
    return { glow: mk(GLOW_VS, GLOW_FS, THREE.DoubleSide), heat: mk(HEAT_VS, HEAT_FS, THREE.DoubleSide) };
  }, []);
  const grp = useRef<THREE.Group>(null);
  useFrame(({ clock, size }) => {
    const far = Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) > 1400;
    if (grp.current) grp.current.visible = !far;
    if (far) return;
    mat.uniforms.uTime!.value = clock.elapsedTime;
    steamMat.uniforms.uTime!.value = clock.elapsedTime;
    fx.glow.uniforms.uTime!.value = clock.elapsedTime;
    fx.heat.uniforms.uTime!.value = clock.elapsedTime;
    steamMat.uniforms.uScale!.value = size.height * 0.9;
  });
  return (
    <group ref={grp}>
      <mesh geometry={flows} material={mat} />
      <mesh geometry={pools} material={mat} />
      <mesh geometry={glow} material={fx.glow} renderOrder={2} />
      <mesh geometry={heat} material={fx.heat} renderOrder={4} />
      <points geometry={steam} material={steamMat} />
      <VolcanoCrags />
    </group>
  );
}

/** Lava stings (gentle, never the last heart) and sets you back on the safe rim; hot vents lift a glider. */
function VolcanoPlay() {
  const cool = useRef(0);
  const told = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    cool.current = Math.max(0, cool.current - dt);
    live.updraft = 0;
    if (live.realm !== "surface" || live.house || live.dungeon) return;
    if (Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) > VOLCANO.r * 1.2) return;
    live.updraft = ventLift(live.x, live.y, live.z, poolSurf);
    if (live.updraft > 0 && told.current < 1) {
      told.current = 1;
      live.hint = useGame.getState().hasGlider ? "Hot air rising! Jump and open your wings over the lava to ride it up." : "Hot air is rising off the lava. Wings could ride it up.";
    }
    const lava = lavaAt(live.x, live.z);
    if (!lava || cool.current > 0 || live.cheatFly) return;
    const sy = lava.lake ? craterLakeY() : poolSurf(lava.x, lava.z);
    if (live.y > sy + 0.9) return;
    cool.current = 1.2;
    const gs = useGame.getState();
    const hp = gentleHurt(gs.hp, 1);
    if (hp !== gs.hp) useGame.setState({ hp });
    live.heroFlash = 0.8;
    live.trauma = Math.min(1, live.trauma + 0.25);
    sfx.sizzle();
    sfx.ouch();
    puffAt(live.x, live.z, sy + 0.3, true);
    const ang = Math.atan2(live.z - lava.z, live.x - lava.x);
    const out = lava.lake ? VOLCANO.crater + 4 : lava.r * 1.7 + 1.5;
    live.x = lava.x + Math.cos(ang) * out;
    live.z = lava.z + Math.sin(ang) * out;
    live.speed = 0;
    if (told.current < 2) {
      told.current = 2;
      live.hint = "Ouch, hot! Lava stings. Keep to the dark rock.";
    }
  });
  return null;
}

export function VolcanoArt() {
  return (
    <>
      <VolcanoLava />
      <VolcanoPlay />
    </>
  );
}
