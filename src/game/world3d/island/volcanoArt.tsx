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
import { LAVA_FLOWS, LAVA_POOLS, VOLCANO, VENT_CAP_CRATER, VENT_CAP_POOL, craterLakeY, islandMacro, poolSurfY, lavaAt, lavaFlowAngle, lavaFlowHalf, lavaFlowStart, lavaDripLips, ventLift, volcanoCrags } from "./islandShape";
import { rockDetailMaterial } from "../rockMat";
import { LAVA_BURN_EVERY, SINK_TOTAL, lavaBurnStep, sinkFeetBelow } from "../glideRules";
import { lavaBounceTarget, onBasaltBridge } from "./volcanoPolishRules";

/**
 * Run 330 VOLCANO art + play (island only): raised glowing lava flows down Ember Peak's gullies, a crater lava lake,
 * lava pools round the foot with rising steam, drifting ash and embers, and the hot-vent lift + lava sting.
 * Run 337 VOLCANO_DRIP: lava pours and drips off banded ledges (and the crater lip); pools and flows bubble.
 *
 * iPad budget: all flows are ONE mesh, all pools + the lake ONE mesh (same shader), steam + embers ONE Points draw
 * (animated in the vertex shader, no per-frame CPU work). Drips and falling drops are two more merged meshes, also
 * vertex-animated. Low tier halves the steam and falling-drop count. Nothing runs past 900 m.
 * Run 349 DRIP_NARROW: no distance thickening (that ballooned the pour aprons into zigzag cliff sheets).
 * Pours are a short narrow lip fold plus thin hanging strands; falling drops scale around their own origin.
 */

const poolSurf = (x: number, z: number) => {
  const p = LAVA_POOLS.find((q) => Math.hypot(q.x - x, q.z - z) < 0.5);
  return p ? poolSurfY(p) : islandMacro(x, z) + 1.0;
};

const LAVA_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
attribute float aFlow;
varying vec2 vUv;
varying vec3 vW;
varying float vFlow;
varying float vBub;
varying float vPop;
float lh(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
void main() {
  vUv = uv;
  vFlow = aFlow;
  vec3 p = position;
  float bub = 0.0;
  float pop = 0.0;
  if (aFlow < 0.5) {
    // Pools and the crater lake: rising bubbles that swell and pop, plus a low simmer.
    vec2 w = p.xz;
    for (int k = 0; k < 2; k++) {
      float cell = k == 0 ? 3.2 : 1.65;
      vec2 id = floor(w / cell);
      vec2 f = fract(w / cell) - 0.5;
      vec2 jv = vec2(lh(id + 3.1 + float(k)), lh(id + 8.7 + float(k))) - 0.5;
      f -= jv * 0.35;
      float h = lh(id + float(k) * 13.0);
      float life = fract(uTime * (0.22 + h * 0.2) + h);
      float grow = smoothstep(0.0, 0.62, life) * (1.0 - smoothstep(0.72, 0.9, life));
      float rad = 0.22 + 0.2 * h;
      float d2 = dot(f * cell, f * cell);
      bub += exp(-d2 / (rad * rad * 2.8 + 0.05)) * (0.16 + 0.16 * h) * grow;
      float popping = smoothstep(0.7, 0.82, life) * (1.0 - smoothstep(0.86, 0.98, life));
      pop += popping * exp(-d2 * 2.4);
    }
    bub += 0.035 * sin(uTime * 1.7 + w.x * 1.3) * sin(uTime * 1.3 + w.y * 1.1);
    p.y += bub;
  } else if (aFlow < 1.5) {
    // Flows: rolling lumps traveling downhill, quieter at the crusty edges.
    float edge = max(0.0, 1.0 - abs(vUv.x - 0.5) * 1.7);
    float n = max(0.0, sin(vUv.y * 0.55 - uTime * 1.7 + vUv.x * 6.0));
    float n2 = max(0.0, sin(vUv.y * 1.15 - uTime * 2.4 + 1.7));
    bub = (n * 0.13 + n2 * 0.07) * edge;
    p.y += bub;
  } else {
    // Hanging drips: the tip stretches as a new blob forms, then lets go.
    float pulse = 0.5 + 0.5 * sin(uTime * 2.2 + position.x * 0.35 + position.z * 0.3);
    p.y -= pulse * 0.16 * vUv.y * vUv.y;
  }
  vBub = bub;
  vPop = pop;
  vec4 wp = modelMatrix * vec4(p, 1.0);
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
varying float vBub;
varying float vPop;
float lh(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float ln(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(lh(i), lh(i+vec2(1,0)), u.x), mix(lh(i+vec2(0,1)), lh(i+vec2(1,1)), u.x), u.y); }
void main() {
  // Flows scroll downhill along uv.y (metres); pools churn slowly in world xz. Hanging drips stay molten.
  float flowK = step(0.5, vFlow) * (1.0 - step(1.5, vFlow));
  vec2 p = mix(vW.xz * 0.22 + vec2(uTime * 0.05, -uTime * 0.04), vec2(vUv.x * 1.6, vUv.y * 0.18 - uTime * 0.55), flowK);
  float n = ln(p * 2.0) * 0.55 + ln(p * 4.3 + 7.0) * 0.3 + ln(p * 9.1 - 3.0) * 0.15;
  float edge = flowK > 0.5 ? abs(vUv.x - 0.5) * 2.0 : 0.0;
  float crust = smoothstep(0.46, 0.6, n + edge * edge * 0.62);
  vec3 hot = mix(vec3(1.0, 0.86, 0.32), vec3(1.0, 0.34, 0.03), smoothstep(0.2, 0.52, n));
  hot = mix(hot, vec3(0.86, 0.12, 0.02), smoothstep(0.55, 0.8, n) * 0.6);
  vec3 cool = mix(vec3(0.07, 0.05, 0.045), vec3(0.22, 0.07, 0.03), ln(p * 6.0));
  float drip = flowK * smoothstep(0.75, 1.0, sin(vUv.y * 0.32 - uTime * 2.4 + vUv.x * 1.2) * 0.5 + 0.5);
  float pulse = 0.92 + 0.08 * sin(uTime * 2.0 + n * 6.0) + drip * 0.35;
  vec3 col = mix(hot * 1.25 * pulse, cool, crust * 0.9);
  // Bubbles glow hotter on top; a pop leaves a brief bright ring.
  col = mix(col, vec3(1.0, 0.95, 0.5), smoothstep(0.07, 0.24, vBub) * 0.6);
  col += vec3(1.0, 0.75, 0.3) * vPop * 0.85;
  if (vFlow > 1.5) {
    // Mid-range read: hotter, brighter core so hanging strands stay visible past a few dozen metres.
    float dp = 1.05 + 0.22 * sin(uTime * 2.6 + vW.x + vW.z);
    vec3 rim = vec3(1.0, 0.4, 0.05);
    vec3 core = vec3(1.25, 1.02, 0.48);
    col = mix(rim, core, 0.4 + 0.55 * vUv.y) * dp;
  }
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
  const ACROSS = 9; // Run 341: wider ribbons, a couple more columns so they still hug the ground
  for (const f of LAVA_FLOWS) {
    const d0 = f.parent === undefined ? VOLCANO.crater - 4 : lavaFlowStart(f) - 3;
    // Run 340: runs right into its pool (or into the river it joins), so every flow is connected.
    const d1 = f.join ? f.end + 1 : f.end - f.r * 0.5;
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

/** Pools and the crater lake: tessellated discs (ragged edge) so the surface can bubble. */
function poolGeo() {
  const pos: number[] = [];
  const uv: number[] = [];
  const fl: number[] = [];
  const idx: number[] = [];
  const disc = (cx: number, y: number, cz: number, r: number, rings = 10, segs = 32) => {
    const base = pos.length / 3;
    pos.push(cx, y, cz);
    uv.push(0.5, 0.5);
    fl.push(0);
    for (let i = 1; i <= rings; i++) {
      const rr = Math.pow(i / rings, 0.72) * r;
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        const k = i === rings ? 1 + 0.09 * Math.sin(a * 5 + cx) + 0.05 * Math.sin(a * 9 + cz) : 1;
        const x = cx + Math.cos(a) * rr * k;
        const z = cz + Math.sin(a) * rr * k;
        pos.push(x, y, z);
        uv.push(0.5 + Math.cos(a) * 0.5 * (i / rings), 0.5 + Math.sin(a) * 0.5 * (i / rings));
        fl.push(0);
      }
    }
    for (let j = 0; j < segs; j++) idx.push(base, base + 1 + j, base + 1 + ((j + 1) % segs));
    for (let i = 0; i < rings - 1; i++) {
      const a0 = base + 1 + i * segs;
      const a1 = base + 1 + (i + 1) * segs;
      for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % segs;
        idx.push(a0 + j, a1 + j, a0 + j2, a0 + j2, a1 + j, a1 + j2);
      }
    }
  };
  disc(VOLCANO.x, craterLakeY(), VOLCANO.z, VOLCANO.crater * 0.7, 12, 36);
  for (const q of LAVA_POOLS) disc(q.x, poolSurf(q.x, q.z), q.z, q.r * 0.85, 8, 28);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(fl, 1));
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
      const d = lavaFlowStart(f) + rnd() * (f.end - lavaFlowStart(f));
      const fa = lavaFlowAngle(f, d);
      const x = VOLCANO.x + Math.cos(fa) * d;
      const z = VOLCANO.z + Math.sin(fa) * d;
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
    const d0 = f.parent === undefined ? VOLCANO.crater : lavaFlowStart(f);
    const d1 = f.end - 6;
    const steps = Math.ceil((d1 - d0) / 3);
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const d = d0 + ((d1 - d0) * i) / steps;
      const a = lavaFlowAngle(f, d);
      const cx = VOLCANO.x + Math.cos(a) * d;
      const cz = VOLCANO.z + Math.sin(a) * d;
      const w = lavaFlowHalf(d, f) * 2.2; // Run 341: the rivers are wider, so the glow fringe is a smaller multiple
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
uniform float uTime;
varying vec2 vUv;
varying float vFace;
varying float vFar;
void main() {
  vUv = uv;
  // Soft rising wobble so the column feels like moving air, not a solid shaft.
  vec3 p = position;
  float w = uv.y * 1.2;
  p.x += sin(uTime * 1.15 + position.y * 0.07 + position.z * 0.15) * w;
  p.z += cos(uTime * 0.95 + position.y * 0.06 + position.x * 0.15) * w;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vec3 v = normalize(cameraPosition - wp.xyz);
  vFace = abs(dot(n, v));
  vec4 mvPosition = viewMatrix * wp;
  // Fade earlier than before so a hillside view doesn't bloom into a far sky beam.
  vFar = 1.0 - smoothstep(160.0, 640.0, -mvPosition.z);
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
  // Run 348 HEAT_SHIMMER: warm orange rising haze, never a pale white beam.
  float x = vUv.x * 9.0;
  float y = vUv.y * 7.0 - uTime * 0.85;
  float wob = nn(vec2(x * 0.4, y * 0.5)) * 1.6;
  float rip = nn(vec2(x + wob, y * 0.45));
  float rip2 = nn(vec2(x * 1.8 - uTime * 0.2, y * 1.15));
  float shimmer = smoothstep(0.42, 0.82, rip) * (0.35 + 0.65 * rip2);
  float veil = 0.18 * (0.45 + 0.55 * nn(vec2(x * 0.22, y * 0.25)));
  float heat = veil + shimmer * 0.7;
  // Brightest near the vent, mostly gone by mid-height, only a faint hint toward the cap.
  float fadeY = smoothstep(0.0, 0.07, vUv.y) * (1.0 - smoothstep(0.18, 0.72, vUv.y));
  float a = heat * fadeY * smoothstep(0.22, 0.8, vFace) * 0.16 * vFar;
  vec3 col = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.5, 0.1), 0.25 + vUv.y * 0.35);
  gl_FragColor = vec4(col * a, a);
}`;

/** Tall see-through heat columns over every hot vent, as high as the lift goes, so you can SEE where to glide.
 *  Run 348: warm orange shimmer (not pale white beams). Mesh height is unchanged. */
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

/**
 * Run 337 VOLCANO_DRIP: hanging pours and strands at every lava-flow ledge, plus falling teardrops.
 * Run 349: the lip fold is narrow; readable drips are the thin hanging strands, not a wide cliff sheet.
 * One merged mesh for the pours (same lava material, aFlow = 2) and one for the falling drops (vertex-animated).
 */
function dripGeo() {
  const pos: number[] = [];
  const uv: number[] = [];
  const fl: number[] = [];
  const idx: number[] = [];
  const addVert = (x: number, y: number, z: number, u: number, v: number) => {
    pos.push(x, y, z);
    uv.push(u, v);
    fl.push(2);
  };
  const lips = lavaDripLips();
  for (const lip of lips) {
    const ox = Math.cos(lip.yaw);
    const oz = Math.sin(lip.yaw);
    const sx = -oz;
    const sz = ox;
    // Pour apron: a short curtain that folds over the lip and hangs down.
    const AC = 7, DOWN = 8;
    const base = pos.length / 3;
    for (let i = 0; i <= DOWN; i++) {
      const v = i / DOWN;
      const along = v < 0.22 ? -0.4 + v * 1.8 : 0.0 + (v - 0.22) * 0.7;
      const down = v < 0.22 ? v * 0.15 : 0.15 + ((v - 0.22) / 0.78) * (lip.h * 0.78);
      // Narrow lip fold only — never a river-width sheet over the cliff face.
      const half = Math.min(1.05, lip.w * 0.22) * (1.0 - v * 0.28);
      for (let j = 0; j <= AC; j++) {
        const u = j / AC;
        const s = (u - 0.5) * 2;
        const ragged = 1 + 0.08 * Math.sin(s * 5 + lip.x);
        const x = lip.x + sx * s * half * ragged + ox * along;
        const z = lip.z + sz * s * half * ragged + oz * along;
        addVert(x, lip.y - down, z, u, v);
      }
    }
    for (let i = 0; i < DOWN; i++)
      for (let j = 0; j < AC; j++) {
        const a = base + i * (AC + 1) + j;
        const b = a + AC + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    // Hanging strands: a few tapered drools across the lip, each with a swollen tip.
    const nStr = 3 + Math.round(vh(lip.x, lip.z) * 2);
    for (let s = 0; s < nStr; s++) {
      const across = ((s + 0.5) / nStr - 0.5) * 2 * lip.w * 0.9;
      const len = lip.h * (0.72 + 0.28 * vh(lip.z + s, lip.x));
      const SEGS = 7;
      const RAD = 6;
      const b2 = pos.length / 3;
      for (let i = 0; i <= SEGS; i++) {
        const t = i / SEGS;
        const along = 0.12 + t * 0.35;
        const y = lip.y - t * len;
        const rad = t < 0.82 ? 0.3 * (1 - t * 0.38) : 0.2 * Math.sin(((t - 0.82) / 0.18) * Math.PI);
        const cx = lip.x + sx * across + ox * along;
        const cz = lip.z + sz * across + oz * along;
        for (let j = 0; j <= RAD; j++) {
          const a = (j / RAD) * Math.PI * 2;
          addVert(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad, j / RAD, t);
        }
      }
      for (let i = 0; i < SEGS; i++)
        for (let j = 0; j < RAD; j++) {
          const a = b2 + i * (RAD + 1) + j;
          const b = a + RAD + 1;
          idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(fl, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const DROP_VS = /* glsl */ `
uniform float uTime;
attribute float aPhase;
attribute float aFall;
attribute vec3 aOrigin;
varying float vA;
varying vec3 vC;
void main() {
  float t = fract(uTime * 0.36 + aPhase);
  float fall = t * t * (aFall + 0.4);
  float stretch = 1.0 + t * 1.5;
  vec3 o = aOrigin;
  vec3 rel = position - o;
  rel.y *= stretch;
  rel.xz *= 1.0 / sqrt(stretch);
  vec3 fallen = vec3(o.x, o.y - fall, o.z);
  // Scale around the drop's own origin (not the world origin, which is nowhere near Ember Peak).
  vec3 p = fallen + rel;
  vA = 1.0 - smoothstep(0.78, 0.98, t);
  vC = mix(vec3(1.05, 0.5, 0.08), vec3(1.3, 1.05, 0.48), 0.3 + t * 0.5);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}`;
const DROP_FS = /* glsl */ `
varying float vA;
varying vec3 vC;
void main() {
  gl_FragColor = vec4(vC * (1.15 + 0.25 * vA), 1.0);
}`;

/** A teardrop of lava (unit: tip points -Y, about 0.44 m tall). Not a sphere. */
function teardropGeo() {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, -0.03),
    new THREE.Vector2(0.11, -0.12),
    new THREE.Vector2(0.08, -0.25),
    new THREE.Vector2(0.042, -0.34),
    new THREE.Vector2(0.0, -0.44),
  ];
  return new THREE.LatheGeometry(pts, 8);
}

function dropGeo(lite: boolean) {
  const lips = lavaDripLips();
  const src = teardropGeo();
  const sp = src.getAttribute("position") as THREE.BufferAttribute;
  const si = src.getIndex();
  const pos: number[] = [];
  const phase: number[] = [];
  const fall: number[] = [];
  const origin: number[] = [];
  const idx: number[] = [];
  const per = lite ? 1 : 2;
  for (const lip of lips) {
    const ox = Math.cos(lip.yaw);
    const oz = Math.sin(lip.yaw);
    const sx = -oz;
    const sz = ox;
    for (let k = 0; k < per; k++) {
      const across = ((k + 0.5) / per - 0.5) * 2 * lip.w * 0.7;
      const x0 = lip.x + sx * across + ox * 0.25;
      const z0 = lip.z + sz * across + oz * 0.25;
      const y0 = lip.y - 0.15;
      const base = pos.length / 3;
      for (let i = 0; i < sp.count; i++) {
        pos.push(x0 + sp.getX(i), y0 + sp.getY(i), z0 + sp.getZ(i));
        phase.push(vh(lip.x + k * 9, lip.z + k) * 0.85 + k * 0.37);
        fall.push(lip.h * (0.85 + 0.2 * vh(lip.z, k + 3)));
        origin.push(x0, y0, z0);
      }
      if (si) for (let i = 0; i < si.count; i++) idx.push(si.getX(i) + base);
    }
  }
  src.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aPhase", new THREE.Float32BufferAttribute(phase, 1));
  g.setAttribute("aFall", new THREE.Float32BufferAttribute(fall, 1));
  g.setAttribute("aOrigin", new THREE.Float32BufferAttribute(origin, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  // The drops travel downward, so grow the bound so they are not culled mid-fall.
  if (g.boundingSphere) g.boundingSphere.radius += 6;
  return g;
}

function VolcanoLava() {
  const mat = useLavaMat();
  const flows = useDisposable(() => flowGeo(), []);
  const pools = useDisposable(() => poolGeo(), []);
  const drips = useDisposable(() => dripGeo(), []);
  const lite = live.quality === "low";
  const steam = useDisposable(() => steamGeo(lite), [lite]);
  const drops = useDisposable(() => dropGeo(lite), [lite]);
  const dropMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: DROP_VS,
        fragmentShader: DROP_FS,
        toneMapped: false,
      }),
    [],
  );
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
    dropMat.uniforms.uTime!.value = clock.elapsedTime;
    fx.glow.uniforms.uTime!.value = clock.elapsedTime;
    fx.heat.uniforms.uTime!.value = clock.elapsedTime;
    steamMat.uniforms.uScale!.value = size.height * 0.9;
  });
  return (
    <group ref={grp}>
      <mesh geometry={flows} material={mat} />
      <mesh geometry={pools} material={mat} />
      <mesh geometry={drips} material={mat} />
      <mesh geometry={drops} material={dropMat} />
      <mesh geometry={glow} material={fx.glow} renderOrder={2} />
      <mesh geometry={heat} material={fx.heat} renderOrder={4} />
      <points geometry={steam} material={steamMat} />
      <VolcanoCrags />
    </group>
  );
}

/**
 * Run 340 LAVA_PLAY (Payton). Shallow lava (the rivers, pool edges, the crater lake's rim) burns a little every
 * second: a hot flash and a sizzle, never the last heart, no big hit and no bounce-out. DEEP lava (the crater lake,
 * the big pools' cores) is the end: he sinks slowly, struggling, one hand reaching up last, with an orange glow and
 * bubbles, fades out and wakes at home like any faint (WorldCanvas runs that part). Bloodless. Hot vents lift a glider.
 */
function VolcanoPlay() {
  const burnT = useRef(LAVA_BURN_EVERY);
  const told = useRef(0);
  const blip = useRef(0);
  // NUM-8 VOLCANO_CORNER (Run 537): last safe footing, for the lava-edge bounce-back.
  const safe = useRef<{ x: number; z: number; ok: boolean }>({ x: 0, z: 0, ok: false });
  const bounceCd = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    live.updraft = 0;
    bounceCd.current = Math.max(0, bounceCd.current - dt);
    const sk = live.lavaSink;
    if (sk) {
      // Frozen in the lava (WorldCanvas freezes the controls while lavaSink is set).
      sk.t = Math.min(SINK_TOTAL + 0.5, sk.t + dt);
      live.speed = 0;
      live.x = sk.x;
      live.z = sk.z;
      live.y = sk.surf - sinkFeetBelow(sk.t);
      live.airVy = 0;
      live.grounded = true;
      live.heroFlash = 0.35 + 0.2 * Math.sin(sk.t * 9);
      blip.current -= dt;
      if (blip.current <= 0 && !sk.died) {
        blip.current = 0.55;
        sfx.sizzle();
      }
      if (sk.t >= SINK_TOTAL && !sk.died) {
        sk.died = true;
        const gs = useGame.getState();
        gs.hurtField(9999, true);
        if (useGame.getState().hp > 0) {
          // A bottled heart caught him (WorldCanvas plays the revive): set him back on safe rock by the lava.
          const ang = Math.atan2(sk.z - VOLCANO.z, sk.x - VOLCANO.x);
          const out = (Math.hypot(sk.x - VOLCANO.x, sk.z - VOLCANO.z) < VOLCANO.crater ? VOLCANO.crater + 4 : Math.hypot(sk.x - VOLCANO.x, sk.z - VOLCANO.z) + 14);
          live.x = VOLCANO.x + Math.cos(ang) * out;
          live.z = VOLCANO.z + Math.sin(ang) * out;
          live.y = islandMacro(live.x, live.z) + 0.5;
          live.lavaSink = null;
        }
      }
      return;
    }
    if (live.realm !== "surface" || live.house || live.dungeon) return;
    if (Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) > VOLCANO.r * 1.2) return;
    live.updraft = ventLift(live.x, live.y, live.z, poolSurf);
    if (live.updraft > 0 && told.current < 1) {
      told.current = 1;
      live.hint = useGame.getState().hasGlider ? "Hot air rising! Jump and open your kite over the lava to ride it up." : "Hot air is rising off the lava. A kite could ride it up.";
    }
    const lava = lavaAt(live.x, live.z);
    if (!lava || onBasaltBridge(live.x, live.z)) {
      if (!lava) safe.current = { x: live.x, z: live.z, ok: true };
    } else if (!lava.deep && bounceCd.current <= 0 && !live.lavaSink && live.grounded && !live.gliding && !live.cheatFly && !live.god && !live.balloonRide && !live.zipping) {
      // Shallow lava at the edge: pop him back onto the bank he came from (never into deep lava).
      const sy0 = lava.flow ? islandMacro(live.x, live.z) + 0.5 : poolSurf(lava.x, lava.z);
      if (live.y <= sy0 + 0.6) {
        const to = lavaBounceTarget(live.x, live.z, safe.current.ok ? safe.current.x : live.x, safe.current.ok ? safe.current.z : live.z);
        if (to && !lavaAt(to.x, to.z)?.deep) {
          live.x = to.x;
          live.z = to.z;
          live.y = islandMacro(to.x, to.z);
          live.speed = 0;
          bounceCd.current = 0.6;
          live.heroFlash = 0.8;
          live.trauma = Math.min(1, live.trauma + 0.1);
          sfx.sizzle();
          puffAt(live.x, live.z, live.y + 0.3, true);
          if (told.current < 2) {
            told.current = 2;
            live.hint = "Hot! The lava popped you back. Cross on the basalt stepping bridges!";
          }
          return;
        }
      }
    }
    if (!lava || live.cheatFly || live.god || live.balloonRide || live.zipping) {
      burnT.current = Math.min(burnT.current, LAVA_BURN_EVERY * 0.5);
      return;
    }
    const sy = lava.lake ? craterLakeY() : lava.flow ? islandMacro(live.x, live.z) + 0.5 : poolSurf(lava.x, lava.z);
    if (live.y > sy + 0.6) return;
    if (lava.deep) {
      live.lavaSink = { t: 0, surf: sy, x: live.x, z: live.z, died: false };
      live.mounted = false;
      live.gliding = false;
      live.hop = null;
      sfx.sizzle();
      sfx.ouch();
      puffAt(live.x, live.z, sy + 0.3, true);
      return;
    }
    const b = lavaBurnStep(burnT.current, dt, true);
    burnT.current = b.timer;
    if (b.hp <= 0) return;
    const gs = useGame.getState();
    const hp = gentleHurt(gs.hp, b.hp);
    if (hp !== gs.hp) useGame.setState({ hp });
    live.heroFlash = 0.8;
    live.trauma = Math.min(1, live.trauma + 0.12);
    sfx.sizzle();
    puffAt(live.x, live.z, sy + 0.3, true);
    if (told.current < 2) {
      told.current = 2;
      live.hint = "Hot! Lava burns. Get out of it, and never jump into the deep lava!";
    }
  });
  return null;
}

/** Orange glow ring + a few rising bubbles over the spot where the hero sinks (flat discs, additive). */
function LavaSinkFx() {
  const ring = useRef<THREE.Mesh>(null);
  const bub = useRef<THREE.Group>(null);
  const mats = useDisposable(
    () => ({
      ring: new THREE.MeshBasicMaterial({ color: "#ff7a1c", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }),
      bub: new THREE.MeshBasicMaterial({ color: "#ffd070", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }),
    }),
    [],
  );
  const geos = useDisposable(() => ({ ring: new THREE.RingGeometry(0.5, 1.5, 32), bub: new THREE.CircleGeometry(0.16, 12) }), []);
  useFrame(() => {
    const sk = live.lavaSink;
    const r = ring.current;
    const g = bub.current;
    if (!sk || !r || !g) {
      if (r) r.visible = false;
      if (g) g.visible = false;
      return;
    }
    r.visible = g.visible = true;
    r.position.set(sk.x, sk.surf + 0.06, sk.z);
    r.rotation.x = -Math.PI / 2;
    const pulse = 1 + 0.18 * Math.sin(sk.t * 7);
    r.scale.setScalar((0.9 + sk.t * 0.55) * pulse);
    mats.ring.opacity = 0.65 * Math.max(0, 1 - sk.t / (SINK_TOTAL + 0.6));
    g.position.set(sk.x, sk.surf + 0.05, sk.z);
    g.children.forEach((c, i) => {
      const life = (sk.t * 0.9 + i * 0.37) % 1;
      const a = i * 2.4;
      const rad = 0.35 + 0.9 * ((i * 0.618) % 1);
      c.position.set(Math.cos(a + sk.t) * rad, 0.1 + life * 0.7, Math.sin(a + sk.t) * rad);
      c.rotation.set(-Math.PI / 2, 0, 0);
      c.scale.setScalar(0.5 + life * 1.5 * (1 - Math.max(0, life - 0.8) * 5));
    });
  });
  return (
    <>
      <mesh ref={ring} geometry={geos.ring} material={mats.ring} visible={false} renderOrder={6} />
      <group ref={bub} visible={false}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} geometry={geos.bub} material={mats.bub} renderOrder={6} />
        ))}
      </group>
    </>
  );
}

export function VolcanoArt() {
  return (
    <>
      <VolcanoLava />
      <VolcanoPlay />
      <LavaSinkFx />
    </>
  );
}
