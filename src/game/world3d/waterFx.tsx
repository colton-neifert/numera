/**
 * Pooled water detail: ONE instanced quad system for speckles, droplets, foam/wake streaks and bubbles, and ONE
 * instanced ring system for irregular ripples. Fixed-size typed arrays, swap-remove compaction, no per-frame
 * allocation. Emitters (wading foot plants, swim strokes, kicks, wake) live in HeroWaterFx below.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { swimHandPoint } from "./swimPose";
import { POND, POND_FULL_Y, POND_PLUNGE, pondSurfaceY, standingInWater, bigLakeSurfAt, seaSwimY } from "./field";

let ambT = 0;

const NP = 520; // particles
const NR = 72; // ripple rings
const RSEG = 28;

// Particle kinds
const SPECK = 0, DROP = 1, FOAM = 2, BUBBLE = 3;

// Particle state (structure of arrays).
const pk = new Uint8Array(NP);
const px = new Float32Array(NP), py = new Float32Array(NP), pz = new Float32Array(NP);
const vx = new Float32Array(NP), vy = new Float32Array(NP), vz = new Float32Array(NP);
const pl = new Float32Array(NP), pL = new Float32Array(NP); // age, life
const pw = new Float32Array(NP), ph = new Float32Array(NP), pa = new Float32Array(NP), pang = new Float32Array(NP);
const psurf = new Float32Array(NP);
let pn = 0;
// Ring state.
const rx = new Float32Array(NR), ry = new Float32Array(NR), rz = new Float32Array(NR);
const rt = new Float32Array(NR), rL = new Float32Array(NR), rR = new Float32Array(NR), rA = new Float32Array(NR), rS = new Float32Array(NR);
let rn = 0;

/** QA counters: totals spawned (never reset), and peak live counts. */
export const waterFxStats = { parts: 0, rings: 0, drops: 0, splashRings: 0, peakP: 0, peakR: 0, bubbles: 0, wake: 0, jumpSplash: 0 };

function spawnP(k: number, x: number, y: number, z: number, ux: number, uy: number, uz: number, life: number, w: number, h: number, a: number, ang: number, surf: number) {
  let i = pn;
  if (pn >= NP) i = (Math.random() * NP) | 0; // pool full: recycle a random slot
  else pn++;
  pk[i] = k; px[i] = x; py[i] = y; pz[i] = z; vx[i] = ux; vy[i] = uy; vz[i] = uz; pl[i] = 0; pL[i] = life;
  pw[i] = w; ph[i] = h; pa[i] = a; pang[i] = ang; psurf[i] = surf;
  waterFxStats.parts++;
  if (k === DROP) waterFxStats.drops++;
  if (k === BUBBLE) waterFxStats.bubbles++;
  if (pn > waterFxStats.peakP) waterFxStats.peakP = pn;
}

/** An irregular expanding ring: radius r0→rMax over life, alpha a, seed s shapes the wobble. */
export function ripple(x: number, y: number, z: number, rMax: number, life: number, a: number) {
  let i = rn;
  if (rn >= NR) i = (Math.random() * NR) | 0;
  else rn++;
  rx[i] = x; ry[i] = y; rz[i] = z; rt[i] = 0; rL[i] = life; rR[i] = rMax; rA[i] = a; rS[i] = Math.random() * 100;
  waterFxStats.rings++;
  if (rn > waterFxStats.peakR) waterFxStats.peakR = rn;
}

const R = Math.random;
/** Wide field of pin speckles on the surface (flat, elongated, varied size/opacity/direction). */
export function speckles(x: number, y: number, z: number, n: number, spread: number, dirX: number, dirZ: number) {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * spread;
    const ox = Math.cos(a) * d + dirX * d * 0.5, oz = Math.sin(a) * d + dirZ * d * 0.5;
    const out = 0.25 + R() * 0.9;
    const len = 0.02 + R() * R() * 0.09;
    spawnP(SPECK, x + ox, y + 0.012, z + oz, (ox / (d + 0.01)) * out * 0.4 + dirX * 0.3, 0, (oz / (d + 0.01)) * out * 0.4 + dirZ * 0.3, 0.25 + R() * 0.55, 0.008 + R() * 0.016, len, 0.35 + R() * 0.65, R() * Math.PI, y);
  }
}
/** Arcing droplets thrown from a point with a bias direction; each lands with a mini ripple. */
export function droplets(x: number, y: number, z: number, n: number, power: number, dirX: number, dirZ: number, surf: number) {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, s = (0.3 + R()) * power;
    const ux = Math.cos(a) * s * 0.6 + dirX * s, uz = Math.sin(a) * s * 0.6 + dirZ * s;
    spawnP(DROP, x, y, z, ux, (1.2 + R() * 2.2) * power, uz, 1.6, 0.012 + R() * 0.02, 0.03 + R() * 0.05, 0.55 + R() * 0.45, 0, surf);
  }
}
export function foam(x: number, y: number, z: number, ux: number, uz: number, life: number, len: number, a: number) {
  spawnP(FOAM, x, y + 0.015, z, ux, 0, uz, life, 0.03 + R() * 0.03, len, a, Math.atan2(ux, uz), y);
}
export function bubbles(x: number, y: number, z: number, n: number, surf: number) {
  for (let i = 0; i < n; i++) spawnP(BUBBLE, x + (R() - 0.5) * 0.3, y - R() * 0.4, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.15, 0.5 + R() * 0.5, (R() - 0.5) * 0.15, 3, 0.025 + R() * 0.03, 0, 0.7, 0, surf);
}

const partVert = /* glsl */ `
attribute vec3 iPos; attribute vec4 iSzA; // w, h, alpha, angle
attribute float iFlat;
varying float vA; varying vec2 vUv;
void main(){
  vUv = uv; vA = iSzA.z;
  float c = cos(iSzA.w), s = sin(iSzA.w);
  vec2 q = vec2(position.x * iSzA.x, position.y * max(iSzA.y, iSzA.x));
  q = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
  vec4 mv;
  if (iFlat > 0.5) {
    mv = modelViewMatrix * vec4(iPos + vec3(q.x, 0.0, q.y), 1.0);
  } else {
    mv = modelViewMatrix * vec4(iPos, 1.0);
    mv.xy += q;
  }
  gl_Position = projectionMatrix * mv;
}`;
const partFrag = /* glsl */ `
varying float vA; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5; float r = length(d) * 2.0;
  float a = vA * (1.0 - smoothstep(0.55, 1.0, r));
  if (a < 0.02) discard;
  gl_FragColor = vec4(0.94, 0.98, 1.0, a);
}`;
const ringVert = /* glsl */ `
attribute vec3 iPos; attribute vec4 iRing; // radius, width, alpha, seed
varying float vA;
void main(){
  float ang = position.x; float side = position.y;
  float s = iRing.w;
  float wob = 1.0 + 0.09 * sin(ang * 3.0 + s) + 0.06 * sin(ang * 5.0 + s * 1.7) + 0.04 * sin(ang * 7.0 - s);
  float r = iRing.x * wob + side * iRing.y * (0.6 + 0.4 * sin(ang * 4.0 + s * 2.3));
  vA = iRing.z * (0.55 + 0.45 * sin(ang * 2.0 + s * 3.1));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(iPos + vec3(cos(ang) * r, 0.0, sin(ang) * r), 1.0);
}`;
const ringFrag = /* glsl */ `
varying float vA;
void main(){ if (vA < 0.02) discard; gl_FragColor = vec4(0.9, 0.97, 1.0, vA); }`;

/** Water level under/around the hero. Main pond is a real plane; elsewhere (creeks, small ponds) follow the hero. */
export function waterLevelAt(x: number, z: number) {
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.6) return pondSurfaceY();
  const lake = bigLakeSurfAt(x, z);
  if (lake != null) return lake;
  if (live.swim) {
    const sea = seaSwimY(x, z);
    if (sea != null) return sea;
  }
  // Creeks and rivers: the carved bed sits about a shin under the running surface (measured from screenshots).
  return live.y + (live.swim ? 1.25 : 0.34);
}

export function WaterFxPools() {
  const parts = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index;
    g.setAttribute("position", base.getAttribute("position"));
    g.setAttribute("uv", base.getAttribute("uv"));
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const sza = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const flat = new THREE.InstancedBufferAttribute(new Float32Array(NP), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iPos", pos);
    g.setAttribute("iSzA", sza);
    g.setAttribute("iFlat", flat);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ vertexShader: partVert, fragmentShader: partFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    return { g, m, pos, sza, flat };
  }, []);
  const rings = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const verts = new Float32Array((RSEG + 1) * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i <= RSEG; i++) {
      const a = (i / RSEG) * Math.PI * 2;
      verts.set([a, 0, 0, a, 1, 0], i * 6);
      if (i < RSEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(NR * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const ring = new THREE.InstancedBufferAttribute(new Float32Array(NR * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iPos", pos);
    g.setAttribute("iRing", ring);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ vertexShader: ringVert, fragmentShader: ringFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    return { g, m, pos, ring };
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    // Run 318 WATER_SHIMMER (Payton 2026-11-26): the woods pond is never still. While the hero is within ~55 m, gentle
    // ambient rings (fish, breeze) and pin glints appear on the surface and under the waterfall (pooled, no new draws).
    if (!live.house && !live.dungeon && pondSurfaceY() > POND_FULL_Y - 1.2 && Math.hypot(live.x - POND.x, live.z - POND.z) < 55) {
      ambT -= dt;
      if (ambT <= 0) {
        ambT = 0.35 + Math.random() * 0.6;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * POND.r * 0.85;
        const sy = pondSurfaceY() + 0.012;
        const fx = POND.x + Math.cos(a) * d, fz = POND.z + Math.sin(a) * d;
        ripple(fx, sy, fz, 0.35 + Math.random() * 0.5, 1.6 + Math.random() * 0.9, 0.22);
        if (Math.random() < 0.5) speckles(fx, sy, fz, 5, 0.9, 0, 0);
        if (Math.random() < 0.4) ripple(POND_PLUNGE.x + (Math.random() - 0.5) * 2, sy, POND_PLUNGE.z + (Math.random() - 0.5) * 1.5, 0.5 + Math.random() * 0.5, 1.2, 0.3);
      }
    }
    live.wfx = waterFxStats; // QA: probes read the app's own instance (an in-page import can be a stale HMR copy)
    // Particles: integrate, retire (swap-remove), write attributes.
    const P = parts.pos.array as Float32Array, S = parts.sza.array as Float32Array, F = parts.flat.array as Float32Array;
    let i = 0;
    while (i < pn) {
      pl[i] += dt;
      let dead = pl[i] >= pL[i];
      const k = pk[i];
      if (k === DROP) {
        vy[i] -= 9.8 * dt;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        if (vy[i] < 0 && py[i] <= psurf[i]) {
          dead = true;
          // Secondary mini-ripple where it lands (pooled; every other drop to keep the ring pool for the big ones).
          if (Math.random() < 0.5) { ripple(px[i], psurf[i] + 0.012, pz[i], 0.12 + Math.random() * 0.14, 0.45, 0.4); waterFxStats.splashRings++; }
        }
      } else if (k === BUBBLE) {
        px[i] += (vx[i] + Math.sin(pl[i] * 9 + i) * 0.1) * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        if (py[i] >= psurf[i]) { dead = true; if (Math.random() < 0.35) ripple(px[i], psurf[i] + 0.012, pz[i], 0.08, 0.35, 0.35); }
      } else {
        const damp = Math.exp(-dt * (k === FOAM ? 1.2 : 3.5));
        vx[i] *= damp; vz[i] *= damp;
        px[i] += vx[i] * dt; pz[i] += vz[i] * dt;
      }
      if (dead) {
        const j = --pn;
        if (i !== j) {
          pk[i] = pk[j]; px[i] = px[j]; py[i] = py[j]; pz[i] = pz[j]; vx[i] = vx[j]; vy[i] = vy[j]; vz[i] = vz[j];
          pl[i] = pl[j]; pL[i] = pL[j]; pw[i] = pw[j]; ph[i] = ph[j]; pa[i] = pa[j]; pang[i] = pang[j]; psurf[i] = psurf[j];
        }
        continue;
      }
      const u = pl[i] / pL[i];
      const fade = k === SPECK ? Math.sin(Math.min(1, u * 1.15) * Math.PI) : k === FOAM ? (1 - u) * Math.min(1, u * 6) : 1 - u * 0.4;
      P[i * 3] = px[i]; P[i * 3 + 1] = py[i]; P[i * 3 + 2] = pz[i];
      // Drops stretch along their speed (screen-up approximation); flat kinds keep their own heading.
      const sp = k === DROP ? Math.min(0.12, Math.hypot(vx[i], vy[i], vz[i]) * 0.012) : 0;
      S[i * 4] = pw[i]; S[i * 4 + 1] = k === BUBBLE ? pw[i] : ph[i] + sp; S[i * 4 + 2] = pa[i] * fade;
      S[i * 4 + 3] = k === DROP ? Math.atan2(-vx[i] * 0.3, Math.abs(vy[i]) + 0.01) : pang[i];
      F[i] = k === SPECK || k === FOAM ? 1 : 0;
      i++;
    }
    parts.g.instanceCount = pn;
    parts.pos.needsUpdate = true; parts.sza.needsUpdate = true; parts.flat.needsUpdate = true;
    parts.pos.clearUpdateRanges?.(); parts.pos.addUpdateRange?.(0, pn * 3);
    parts.sza.clearUpdateRanges?.(); parts.sza.addUpdateRange?.(0, pn * 4);
    parts.flat.clearUpdateRanges?.(); parts.flat.addUpdateRange?.(0, pn);
    // Rings.
    const RP = rings.pos.array as Float32Array, RG = rings.ring.array as Float32Array;
    i = 0;
    while (i < rn) {
      rt[i] += dt;
      if (rt[i] >= rL[i]) {
        const j = --rn;
        if (i !== j) { rx[i] = rx[j]; ry[i] = ry[j]; rz[i] = rz[j]; rt[i] = rt[j]; rL[i] = rL[j]; rR[i] = rR[j]; rA[i] = rA[j]; rS[i] = rS[j]; }
        continue;
      }
      const u = rt[i] / rL[i];
      const e = 1 - (1 - u) * (1 - u); // fast start, slow settle
      RP[i * 3] = rx[i]; RP[i * 3 + 1] = ry[i]; RP[i * 3 + 2] = rz[i];
      RG[i * 4] = 0.05 + e * rR[i]; RG[i * 4 + 1] = 0.04 + 0.08 * (1 - u) * Math.min(1, rR[i]); RG[i * 4 + 2] = Math.min(1, rA[i] * 1.5) * (1 - u) * (1 - u * 0.5); RG[i * 4 + 3] = rS[i];
      i++;
    }
    rings.g.instanceCount = rn;
    rings.pos.needsUpdate = true; rings.ring.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={parts.g} material={parts.m} frustumCulled={false} renderOrder={3} />
      <mesh geometry={rings.g} material={rings.m} frustumCulled={false} renderOrder={2} />
    </group>
  );
}

const swimHand = { x: 0, y: 0, z: 0 };
/** Stride- and stroke-synced emitters for the hero. Reads live; no allocation. */
export function HeroWaterFx() {
  const st = useRef({ lastStep: 0, lastStroke: 0, lastKick: 0, wakeT: 0, stir: 0, bubT: 0, px: 0, pz: 0, yaw: 0, wasSwim: false, air: 0, wasGround: true });
  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    const s = st.current;
    if (live.house || live.dungeon || live.mounted) { s.stir = 0; return; }
    const sp = Math.abs(live.speed);
    const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
    const back = live.speed < -0.2 ? -1 : 1; // backpedalling flips heel/toe
    const rx_ = Math.cos(live.yaw), rz_ = -Math.sin(live.yaw);
    const wadeHere = !live.swim && live.grounded && standingInWater(live.x, live.z);
    const W = waterLevelAt(live.x, live.z);
    const run = Math.min(1, Math.max(0, (sp - 4) / 8));
    // Disturbance builds with motion and settles gradually when you stop.
    const target = live.swim ? Math.min(1, sp / 5) : wadeHere ? Math.min(1, sp / 9) : 0;
    s.stir += (target - s.stir) * (1 - Math.exp(-dt * (target > s.stir ? 3 : 0.7)));
    live.waterStir = s.stir;

    // Run 51: a jump reads differently from a walk. Landing in shallow water throws a crown (tall ring of drops,
    // two wide fast rings, a burst of speckles); leaving the water on a jump throws a smaller lift-off spray.
    if (!live.grounded) s.air += dt;
    if (!live.swim && standingInWater(live.x, live.z)) {
      if (live.grounded && !s.wasGround && s.air > 0.12) {
        const big = Math.min(1, (s.air - 0.12) / 0.5);
        for (let q = 0; q < 10; q++) {
          const a = (q / 10) * Math.PI * 2 + R() * 0.3;
          droplets(live.x + Math.cos(a) * 0.3, W + 0.03, live.z + Math.sin(a) * 0.3, 2, 0.9 + big * 0.7, Math.cos(a) * 0.9, Math.sin(a) * 0.9, W);
        }
        speckles(live.x, W, live.z, 30 + Math.round(big * 20), 1.0 + big * 0.5, 0, 0);
        // Run 112: the outer ring reached 3.8 m radius (7.6 m across, wider than the stream) and read as a decal.
        ripple(live.x, W + 0.01, live.z, 1.0 + big * 0.4, 1.1, 0.6);
        ripple(live.x, W + 0.011, live.z, 1.5 + big * 0.6, 1.6, 0.38);
        ripple(live.x, W + 0.012, live.z, 0.8, 0.8, 0.5);
        waterFxStats.jumpSplash++;
      } else if (!live.grounded && s.wasGround) {
        droplets(live.x, W + 0.02, live.z, 7, 0.7, fx * 0.3, fz * 0.3, W);
        ripple(live.x, W + 0.01, live.z, 0.9, 0.9, 0.42);
      }
    }
    if (live.grounded) s.air = 0;
    s.wasGround = live.grounded;

    if (wadeHere) {
      // Foot plants: heel strikes at π/2 + kπ of live.footPhase (the same ones that drive footstep sounds).
      const k = Math.floor((live.footPhase - Math.PI / 2) / Math.PI);
      if (k !== s.lastStep && sp > 0.6) {
        const side = k & 1 ? 1 : -1;
        const footX = live.x + rx_ * 0.13 * side, footZ = live.z + rz_ * 0.13 * side;
        const n = 14 + Math.round(run * 22);
        speckles(footX, W, footZ, n, 0.55 + run * 0.6, fx * back * 0.6, fz * back * 0.6);
        // Toe flick ahead in the travel direction, heel kick behind (backpedal swaps them).
        droplets(footX + fx * 0.12 * back, W + 0.02, footZ + fz * 0.12 * back, 4 + Math.round(run * 8), 0.55 + run * 0.7, fx * back * 0.7, fz * back * 0.7, W);
        droplets(footX - fx * 0.1 * back, W + 0.02, footZ - fz * 0.1 * back, 2 + Math.round(run * 5), 0.4 + run * 0.5, -fx * back * 0.35, -fz * back * 0.35, W);
        ripple(footX, W + 0.01, footZ, 0.7 + run * 0.6 + R() * 0.2, 1.3 + run * 0.4, 0.5);
        ripple(footX + (R() - 0.5) * 0.12, W + 0.011, footZ + (R() - 0.5) * 0.12, 0.45 + R() * 0.3, 1.0, 0.4);
        if (run > 0.3 || R() < 0.5) ripple(footX, W + 0.012, footZ, 0.8 + run * 0.5, 1.5, 0.28); // was up to 2.2 m radius per step
        live.waterPlantN = (live.waterPlantN ?? 0) + 1;
      }
      s.lastStep = k;
      // Running leaves a churned wake behind.
      s.wakeT -= dt;
      if (run > 0.15 && s.wakeT <= 0) {
        s.wakeT = 0.05;
        for (let q = -1; q <= 1; q += 2) foam(live.x - fx * 0.3 + rx_ * q * 0.2, W, live.z - fz * 0.3 + rz_ * q * 0.2, -fx * 0.3 + rx_ * q * 0.5, -fz * 0.3 + rz_ * q * 0.5, 1.4, 0.12 + run * 0.12, 0.35 * run + 0.15);
        waterFxStats.wake++;
      }
    } else s.lastStep = Math.floor((live.footPhase - Math.PI / 2) / Math.PI);

    if (live.swim && !live.under) {
      const sw = live.swimPhase ?? 0;
      const stroke = Math.floor(sw / Math.PI); // a hand enters every π
      const moving = sp > 0.5;
      if (stroke !== s.lastStroke && moving) {
        // The left hand enters on odd multiples of π, the right hand on even ones.
        const left = Boolean(stroke & 1);
        const side = left ? -1 : 1;
        const hasHand = swimHandPoint(left ? 0 : 1, swimHand);
        const hx = hasHand ? swimHand.x : live.x + fx * 1.02 + rx_ * 0.44 * side;
        const hz = hasHand ? swimHand.z : live.z + fz * 1.02 + rz_ * 0.44 * side;
        droplets(hx, W + 0.03, hz, 6 + Math.round(s.stir * 6), 0.5 + s.stir * 0.4, fx * 0.25, fz * 0.25, W);
        speckles(hx, W, hz, 10, 0.35, fx * 0.3, fz * 0.3);
        ripple(hx, W + 0.01, hz, 0.5 + R() * 0.25, 1.1, 0.45);
        bubbles(hx, W - 0.15, hz, 3, W);
        live.swimStrokeN = (live.swimStrokeN ?? 0) + 1;
      }
      s.lastStroke = stroke;
      // Flutter kicks: small, frequent white water at the feet.
      const kick = Math.floor((sw * 3) / Math.PI);
      if (kick !== s.lastKick && moving) {
        const kx = live.x - fx * 0.95, kz = live.z - fz * 0.95;
        droplets(kx + (R() - 0.5) * 0.25, W + 0.02, kz, 2, 0.35, -fx * 0.2, -fz * 0.2, W);
        speckles(kx, W, kz, 4, 0.25, -fx * 0.3, -fz * 0.3);
        if (R() < 0.4) bubbles(kx, W - 0.2, kz, 1, W);
      }
      s.lastKick = kick;
      // V wake: two arms of foam spawned behind the shoulders, drifting out and back. Spawned along the actual
      // path, so the V curves with turns; density and spread grow with speed; stops when you stop.
      s.wakeT -= dt;
      if (sp > 0.4 && s.wakeT <= 0) {
        s.wakeT = 0.07 - s.stir * 0.035;
        const spread = 0.35 + s.stir * 0.6;
        for (let q = -1; q <= 1; q += 2) foam(live.x + rx_ * q * 0.3, W, live.z + rz_ * q * 0.3, rx_ * q * spread - fx * 0.25, rz_ * q * spread - fz * 0.25, 1.6 + s.stir, 0.1 + s.stir * 0.14, 0.25 + s.stir * 0.35);
        waterFxStats.wake++;
      }
      // Idle: a slow ring now and then from treading water.
      s.bubT -= dt;
      if (s.bubT <= 0) { s.bubT = moving ? 0.6 : 1.4; ripple(live.x, W + 0.01, live.z, 0.6 + s.stir * 0.5, 1.6, 0.22 + s.stir * 0.2); }
    } else if (live.swim && live.under) {
      s.bubT -= dt;
      if (s.bubT <= 0) { s.bubT = 0.35; bubbles(live.x + fx * 0.3, live.y + 1.0, live.z + fz * 0.3, 2, W); }
    }
    s.wasSwim = live.swim;
  });
  return null;
}
