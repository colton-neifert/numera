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
import { LAVA_FLOWS, LAVA_POOLS, VOLCANO, craterLakeY, islandMacro, poolSurfY, lavaAt, ventLift } from "./islandShape";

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
  float crust = smoothstep(0.40, 0.55, n + edge * edge * 0.5);
  vec3 hot = mix(vec3(1.0, 0.7, 0.2), vec3(0.92, 0.22, 0.03), smoothstep(0.22, 0.5, n));
  vec3 cool = mix(vec3(0.09, 0.06, 0.05), vec3(0.24, 0.08, 0.04), ln(p * 6.0));
  float pulse = 0.9 + 0.1 * sin(uTime * 2.0 + n * 6.0);
  vec3 col = mix(hot * 1.1 * pulse, cool, crust * 0.93);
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
    const d1 = f.end - 8;
    const steps = Math.ceil((d1 - d0) / 3);
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const d = d0 + (d1 - d0) * t;
      const a = f.a + Math.sin(d * 0.021 + f.a * 3) * 0.05;
      const cx = VOLCANO.x + Math.cos(a) * d;
      const cz = VOLCANO.z + Math.sin(a) * d;
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      const w = 1.8 + t * 2.4 + Math.sin(d * 0.07) * 0.4;
      const gc = islandMacro(cx, cz);
      for (let j = 0; j < ACROSS; j++) {
        const u = j / (ACROSS - 1);
        const s = (u - 0.5) * 2;
        const x = cx + nx * s * w;
        const z = cz + nz * s * w;
        const g = Math.max(islandMacro(x, z), gc - 0.6);
        const bulge = Math.sqrt(Math.max(0, 1 - s * s)) * (0.55 + t * 0.35);
        pos.push(x, g + 0.25 + bulge, z);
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
  float sz = aSeed.w > 0.5 ? 0.35 : (1.6 + t * 5.0);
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
  float a = m * vA * (vK > 0.5 ? 1.0 : 0.22);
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
  const per = lite ? 14 : 28;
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
  const grp = useRef<THREE.Group>(null);
  useFrame(({ clock, size }) => {
    const far = Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) > 1400;
    if (grp.current) grp.current.visible = !far;
    if (far) return;
    mat.uniforms.uTime!.value = clock.elapsedTime;
    steamMat.uniforms.uTime!.value = clock.elapsedTime;
    steamMat.uniforms.uScale!.value = size.height * 0.9;
  });
  return (
    <group ref={grp}>
      <mesh geometry={flows} material={mat} />
      <mesh geometry={pools} material={mat} />
      <points geometry={steam} material={steamMat} />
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
