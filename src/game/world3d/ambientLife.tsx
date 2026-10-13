/**
 * Ambient life, pooled and sparse: leaves drifting down from nearby leafy trees, dust motes glinting in daylight,
 * and mist curling over water at dawn. One instanced quad pool (96 slots), fixed typed arrays, swap-remove,
 * no per-frame allocation. Trees register themselves (VolTree) so leaves fall from real canopies.
 */
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live, duskAmt, gameClock } from "./live";
import { heightAt, standingInWater } from "./field";
import { waterLevelAt } from "./waterFx";

// Tree registry: x, y, z, scale in a flat array; slots freed on unmount.
const MAXT = 8192;
const tr = new Float32Array(MAXT * 4);
const tUsed = new Uint8Array(MAXT);
let tTop = 0;
export function registerTree(x: number, y: number, z: number, k: number) {
  let i = 0;
  while (i < tTop && tUsed[i]) i++;
  if (i >= MAXT) return undefined;
  if (i === tTop) tTop++;
  tUsed[i] = 1; tr[i * 4] = x; tr[i * 4 + 1] = y; tr[i * 4 + 2] = z; tr[i * 4 + 3] = k;
  return () => { tUsed[i] = 0; };
}

const N = 96;
const LEAF = 0, MOTE = 1, MIST = 2;
const kd = new Uint8Array(N);
const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
const age = new Float32Array(N), life = new Float32Array(N), sz = new Float32Array(N), ang = new Float32Array(N), spin = new Float32Array(N), seed = new Float32Array(N), floor = new Float32Array(N);
const cr = new Float32Array(N), cg = new Float32Array(N), cb = new Float32Array(N);
let n = 0;
const count = [0, 0, 0];
const LEAF_COLS = [[0.45, 0.6, 0.2], [0.62, 0.66, 0.24], [0.74, 0.55, 0.2], [0.55, 0.42, 0.18]];

function spawn(k: number, x: number, y: number, z: number, l: number, s: number) {
  if (n >= N) return -1;
  const i = n++;
  kd[i] = k; px[i] = x; py[i] = y; pz[i] = z; vx[i] = 0; vy[i] = 0; vz[i] = 0; age[i] = 0; life[i] = l; sz[i] = s;
  ang[i] = Math.random() * 6.28; spin[i] = (Math.random() - 0.5) * 3; seed[i] = Math.random() * 100; floor[i] = -1e9;
  count[k]++;
  return i;
}

const vert = /* glsl */ `
attribute vec3 iPos; attribute vec4 iSzA; attribute vec3 iCol;
varying float vA; varying vec2 vUv; varying vec3 vCol; varying float vSoft;
void main(){
  vUv = uv; vA = iSzA.z; vCol = iCol; vSoft = iSzA.y;
  float c = cos(iSzA.w), s = sin(iSzA.w);
  vec2 q = position.xy * iSzA.x;
  q = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
}`;
const frag = /* glsl */ `
varying float vA; varying vec2 vUv; varying vec3 vCol; varying float vSoft;
void main(){
  vec2 d = vUv - 0.5;
  // vSoft 0: a leaf (pointed oval); 1: a soft round puff (motes, mist).
  float leaf = 1.0 - smoothstep(0.42, 0.5, length(vec2(d.x * 1.9, d.y)) + abs(d.x) * 0.3);
  float puff = 1.0 - smoothstep(0.0, 0.5, length(d));
  float a = vA * mix(leaf, puff * puff, vSoft);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol, a);
}`;

export function AmbientLife() {
  const sys = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index;
    g.setAttribute("position", base.getAttribute("position"));
    g.setAttribute("uv", base.getAttribute("uv"));
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const sza = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const col = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iPos", pos); g.setAttribute("iSzA", sza); g.setAttribute("iCol", col);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    return { g, m, pos, sza, col, leafT: 0, moteT: 0, mistT: 0 };
  }, []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    const outside = !live.house && !live.dungeon;
    const R = Math.random;
    if (outside) {
      // Leaves: every ~0.7 s, from a leafy tree within 26 m.
      sys.leafT -= dt;
      if (sys.leafT <= 0 && count[LEAF] < 22) {
        sys.leafT = 0.5 + R() * 0.5;
        const start = (R() * Math.max(1, tTop)) | 0;
        for (let j = 0; j < tTop; j++) {
          const t = (start + j) % tTop;
          if (!tUsed[t]) continue;
          const dx = tr[t * 4] - live.x, dz = tr[t * 4 + 2] - live.z;
          if (dx * dx + dz * dz > 26 * 26) continue;
          const k = tr[t * 4 + 3], a = R() * 6.28, rr = (0.6 + R() * 1.6) * k;
          const by = Number.isNaN(tr[t * 4 + 1]) ? heightAt(tr[t * 4], tr[t * 4 + 2]) : tr[t * 4 + 1];
          const i = spawn(LEAF, tr[t * 4] + Math.cos(a) * rr, by + (2.6 + R() * 1.6) * k, tr[t * 4 + 2] + Math.sin(a) * rr, 14, 0.13 + R() * 0.07);
          if (i >= 0) { const c = LEAF_COLS[(R() * 4) | 0]!; cr[i] = c[0]!; cg[i] = c[1]!; cb[i] = c[2]!; floor[i] = heightAt(px[i], pz[i]) + 0.02; }
          break;
        }
      }
      // Dust motes: daytime only, a few around the hero catching the sun.
      const day = 1 - duskAmt();
      sys.moteT -= dt;
      if (sys.moteT <= 0 && day > 0.5 && count[MOTE] < 26) {
        sys.moteT = 0.18;
        const a = R() * 6.28, d = 1 + R() * 6;
        const i = spawn(MOTE, live.x + Math.cos(a) * d, live.y + 0.4 + R() * 2.4, live.z + Math.sin(a) * d, 5 + R() * 4, 0.025 + R() * 0.025);
        if (i >= 0) { cr[i] = 1; cg[i] = 0.95; cb[i] = 0.78; vx[i] = (R() - 0.5) * 0.15; vy[i] = (R() - 0.3) * 0.08; vz[i] = (R() - 0.5) * 0.15; }
      }
      // Dawn mist over water (5:00–8:30): low soft puffs where there is water within 24 m.
      const h = gameClock().t;
      sys.mistT -= dt;
      if (sys.mistT <= 0 && h >= 5 && h < 8.5 && count[MIST] < 18) {
        sys.mistT = 0.35;
        const a = R() * 6.28, d = 2 + R() * 22;
        const x = live.x + Math.cos(a) * d, z = live.z + Math.sin(a) * d;
        if (standingInWater(x, z)) {
          const i = spawn(MIST, x, waterLevelAt(x, z) + 0.25 + R() * 0.35, z, 7 + R() * 5, 2.2 + R() * 2.4);
          if (i >= 0) { cr[i] = 0.92; cg[i] = 0.95; cb[i] = 1; vx[i] = 0.12 + R() * 0.1; vz[i] = (R() - 0.5) * 0.12; }
        }
      }
    }
    const P = sys.pos.array as Float32Array, S = sys.sza.array as Float32Array, C = sys.col.array as Float32Array;
    const duskNow = duskAmt();
    let i = 0;
    while (i < n) {
      age[i] += dt;
      const k = kd[i];
      // Motes only live in daylight: at dusk they go out early rather than drift on into the night.
      let dead = age[i] >= life[i] || !outside || (k === MOTE && duskNow > 0.6);
      if (k === LEAF) {
        if (py[i] > floor[i]) {
          // Flutter: sideways sway with the tumble, slow sink.
          const w = age[i] * 2.4 + seed[i];
          px[i] += (Math.sin(w) * 0.5 + 0.15) * dt; pz[i] += Math.cos(w * 0.7) * 0.35 * dt;
          py[i] -= (0.55 + Math.abs(Math.sin(w)) * 0.35) * dt;
          ang[i] += spin[i] * dt;
          if (py[i] <= floor[i]) { py[i] = floor[i]; life[i] = age[i] + 2.5; } // lie a moment, then fade
        }
      } else {
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        if (k === MOTE) { vx[i] += Math.sin(age[i] + seed[i]) * 0.02 * dt; }
      }
      const dx = px[i] - live.x, dz = pz[i] - live.z;
      if (dx * dx + dz * dz > 40 * 40) dead = true;
      if (dead) {
        count[k]--;
        const j = --n;
        if (i !== j) {
          kd[i] = kd[j]; px[i] = px[j]; py[i] = py[j]; pz[i] = pz[j]; vx[i] = vx[j]; vy[i] = vy[j]; vz[i] = vz[j];
          age[i] = age[j]; life[i] = life[j]; sz[i] = sz[j]; ang[i] = ang[j]; spin[i] = spin[j]; seed[i] = seed[j]; floor[i] = floor[j];
          cr[i] = cr[j]; cg[i] = cg[j]; cb[i] = cb[j];
        }
        continue;
      }
      const u = age[i] / life[i];
      const fade = Math.min(1, age[i] * 2) * Math.min(1, (life[i] - age[i]) * 0.8);
      P[i * 3] = px[i]; P[i * 3 + 1] = py[i]; P[i * 3 + 2] = pz[i];
      S[i * 4] = sz[i] * (k === LEAF ? 1 : 1);
      S[i * 4 + 1] = k === LEAF ? 0 : 1;
      S[i * 4 + 2] = k === LEAF ? fade : k === MOTE ? fade * (0.35 + 0.35 * Math.sin(age[i] * 3 + seed[i])) : fade * 0.3 * Math.sin(Math.min(1, u) * Math.PI);
      S[i * 4 + 3] = ang[i];
      C[i * 3] = cr[i]; C[i * 3 + 1] = cg[i]; C[i * 3 + 2] = cb[i];
      i++;
    }
    sys.g.instanceCount = n;
    sys.pos.needsUpdate = true; sys.sza.needsUpdate = true; sys.col.needsUpdate = true;
    live.ambLeaves = count[LEAF]; live.ambMotes = count[MOTE]; live.ambMist = count[MIST];
  });
  return <mesh geometry={sys.g} material={sys.m} frustumCulled={false} renderOrder={4} />;
}
