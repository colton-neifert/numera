/**
 * Run 371 LEDGES: field terraces as layered, eroded rock cliffs in the same language
 * as the heartland ring (ridges.tsx): stepped strata, chipped silhouette, rough grain.
 * Placement, collision and ramps stay in fieldLedges.ts. iPad-safe: per-ledge hi/lo
 * cliff meshes, distance + frustum cull, instanced talus, merged cap, instanced grass.
 * Close-up hi LOD keeps the run371d look. No box or sphere primitives.
 */
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { fieldRockMaterial, rockDetailMaterial, rockGeo, smoothByPosition, subdivideRock } from "./rockMat";
import { grassClumpGeo } from "./grassClump";
import { turfColor, turfTint, groundShade, GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./lush/palette";
import { gfxLevel } from "./lush/atmo";
import { heightAt } from "./field";
import { live } from "./live";
import { useDisposable } from "./useDisposable";
import { FIELD_LEDGES, fieldLedgeLift, shotLedge, type FieldLedge } from "./fieldLedges";

if (typeof window !== "undefined") (window as any).__fieldLedges = { FIELD_LEDGES, fieldLedgeLift, shotLedge, heightAt };

function hash(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Ragged, chipped rim in local XZ. Jogs in and out like ridge rock, not a clean ellipse. */
export function rimLocal(L: FieldLedge, a: number) {
  const n = hash(L.variant * 13 + Math.cos(a) * 8, L.variant * 7 + Math.sin(a) * 5);
  const lobes =
    0.11 * Math.sin(a * 2 + L.variant * 0.9) +
    0.08 * Math.sin(a * 3 + L.variant * 1.7) +
    0.05 * Math.sin(a * 5 - L.variant * 0.8) +
    0.045 * Math.sin(a * 7 + L.variant * 2.3) +
    0.07 * (n - 0.5);
  const spurA = L.variant * 1.37 + 0.4;
  const spur = Math.exp(-((angDiff(a, spurA) / 0.24) ** 2)) * 0.16;
  const spurB = Math.exp(-((angDiff(a, spurA + 2.3) / 0.2) ** 2)) * 0.11;
  const bayA = L.variant * 2.11 + 2.2;
  const bay = Math.exp(-((angDiff(a, bayA) / 0.28) ** 2)) * -0.12;
  const chipA = L.variant * 0.73 + 3.1;
  const chip = Math.exp(-((angDiff(a, chipA) / 0.16) ** 2)) * -0.14;
  const chip2 = Math.exp(-((angDiff(a, chipA + 1.7) / 0.14) ** 2)) * -0.1;
  const chip3 = Math.exp(-((angDiff(a, chipA + 3.4) / 0.12) ** 2)) * -0.08;
  const wobble = Math.min(1.18, Math.max(0.84, 1.0 + lobes + spur + spurB + bay + chip + chip2 + chip3));
  return { lx: Math.cos(a) * L.rx * wobble, lz: Math.sin(a) * L.rz * wobble, u: wobble };
}

function toWorld(L: FieldLedge, lx: number, lz: number) {
  const c = Math.cos(L.yaw);
  const s = Math.sin(L.yaw);
  return { x: L.x + c * lx + s * lz, z: L.z - s * lx + c * lz };
}

function isRampSide(L: FieldLedge, lx: number, lz: number) {
  const hw = L.rx * 0.5;
  return lx > -hw && lx < hw && lz > L.rz * 0.35;
}

const C_TAN = new THREE.Color("#c4a678");
const C_ROCK = new THREE.Color("#a8875c");
const C_ROCK2 = new THREE.Color("#8f6f48");
const C_EARTH = new THREE.Color("#a67a4e");
const C_DARK = new THREE.Color("#6a5238");
const C_RUST = new THREE.Color("#a0583a");
const C_GREY = new THREE.Color("#8a8478");

type CliffLod = "hi" | "lo";

function ledgeSides(L: FieldLedge, lite: boolean, lod: CliffLod = "hi") {
  const peri = Math.PI * (L.rx + L.rz);
  if (lod === "lo") {
    // Far stand-in only. Coarse on purpose; hi LOD keeps the close-up look.
    return Math.max(16, Math.min(28, Math.round(peri / 1.15)));
  }
  // Close-up official face is ~8 m away; 0.25–0.4 m colour facets read as huge
  // triangles. Target ~0.20 m columns on low, tighter on high, then 2x subdiv.
  const spacing = lite ? 0.2 : 0.13;
  const cap = lite ? 140 : 180;
  const floor = lite ? 96 : 120;
  return Math.max(floor, Math.min(cap, Math.round(peri / spacing)));
}

function smooth01(x: number) {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
}

/**
 * Smooth batter + per-column jitter + local chips. Jitter is constant in t
 * (ridge-style), never quantized by height — that wrap-around crease was the
 * cake-layer groove. Shelves are blobs in (angle, height), not a global band.
 */
function radAt(L: FieldLedge, i: number, sides: number, t: number) {
  const a = (i / sides) * Math.PI * 2;
  const v = L.variant;
  const span = Math.max(L.rx, L.rz);
  const m2d = (m: number) => m / span;
  const jr = m2d((hash(i, v * 3) - 0.5) * 0.9) * smooth01(t / 0.15);
  const crevice = hash(i, v + 50) > 0.86 ? m2d(-0.32) * smooth01((t + 0.05) / 0.25) : 0;
  let d = 1.14 - 0.16 * Math.max(0, t) + jr + crevice;
  const lipChip = hash(i, v + 8) > 0.5 ? 0.1 + hash(i, v + 9) * 0.22 : hash(i, v + 8) * 0.05;
  d -= m2d(0.2) * lipChip * smooth01((t - 0.76) / 0.24);
  for (let k = 0; k < 4; k++) {
    const t0 = 0.2 + hash(v + k * 17, 80) * 0.55;
    const a0 = (hash(v, 90 + k) + k * 0.37) * Math.PI * 2;
    const tw = 0.09 + hash(v, 100 + k) * 0.07;
    const aw = 0.2 + hash(v, 110 + k) * 0.16;
    const da = Math.abs(angDiff(a, a0));
    const dt = Math.abs(t - t0);
    if (da >= aw || dt >= tw) continue;
    const ba = Math.cos((da / aw) * Math.PI * 0.5) ** 2;
    const bt = Math.cos((dt / tw) * Math.PI * 0.5) ** 2;
    d -= m2d(0.18 + hash(v, 120 + k) * 0.14) * ba * bt;
    if (hash(v, 130 + k) > 0.45 && t > t0 && t < t0 + tw * 1.4) {
      d += m2d(0.1) * ba * (1 - smooth01((t - t0) / (tw * 1.4)));
    }
  }
  return Math.min(1.26, Math.max(0.88, d));
}

/** Lip drop from angle so the grass cap can sit on the same chipped rim. */
function lipFrac(L: FieldLedge, a: number) {
  const k = Math.round((((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 40);
  const lipChip = hash(k, L.variant + 8) > 0.5 ? 0.08 + hash(k, L.variant + 9) * 0.14 : hash(k, L.variant + 8) * 0.04;
  return Math.max(0.9, 1 - lipChip);
}

function wallY(L: FieldLedge, gy: number, h: number, t: number, ang: number) {
  const und =
    t > 0
      ? h *
        (0.07 * Math.sin(ang * 2 + L.variant * 1.1) +
          0.045 * Math.sin(ang * 5 + L.variant * 0.6) +
          0.03 * (hash(Math.round(ang * 40), L.variant + 31) - 0.5)) *
        Math.min(1, t)
      : 0;
  return gy + h * t + und;
}

/**
 * Field terraces as SOLID ridge-rock mesas. Same pipeline as ridgeGeo():
 * dense ring of wall/shelf pairs, ridge vertex colours, subdivideRock,
 * smoothByPosition, rockDetailMaterial(0.07, 1.25). Filled top and bottom.
 */
export function cliffMesh(ledges: FieldLedge[], lite: boolean, lod: CliffLod = "hi") {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();

  // Same paint language as ridgeGeo(), with rel thresholds scaled to a 2–3 m face.
  const paint = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, gy: number) => {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const n = e1.cross(e2);
    const ny = Math.abs(n.y) / (n.length() || 1);
    const cy = (a.y + b.y + c.y) / 3;
    const rel = cy - gy;
    const rnd = hash(Math.round(a.x * 2.1 + c.z), Math.round(b.z * 1.7 - c.x));
    if (rel < 0.4) tmp.copy(C_EARTH).lerp(C_ROCK2, rnd);
    else tmp.copy(C_ROCK).lerp(rnd > 0.55 ? C_DARK : C_ROCK2, rnd * 0.55);
    if (rel >= 0.35) {
      const by = rel + Math.sin(a.x * 0.04 + a.z * 0.03) * 0.15;
      const u = Math.min(1, Math.max(0, by / 2.8));
      tmp.lerp(C_TAN, 0.12 + u * 0.18);
      if (rnd > 0.72) tmp.lerp(C_RUST, 0.12);
      if (rnd < 0.18) tmp.lerp(C_DARK, 0.15);
    }
    if (n.y < -0.35 && rel > 0.3) tmp.lerp(C_DARK, 0.45);
    if (ny > 0.7 && rel > 0.8) tmp.lerp(C_TAN, 0.08);
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };

  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, gy: number) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    paint(a, b, c, gy);
  };

  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const sides = ledgeSides(L, lite, lod);
    const rowsN = lod === "lo" ? (lite ? 6 : 7) : lite ? 14 : 18;
    const rings: THREE.Vector3[][] = [];
    for (let r = 0; r < rowsN; r++) {
      const ring: THREE.Vector3[] = [];
      const tRow = -0.12 + (1.12 * r) / (rowsN - 1);
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const t = tRow < 0.97 ? tRow : lipFrac(L, ang);
        const rim = rimLocal(L, ang);
        const kRad = radAt(L, i, sides, t);
        let h = L.h;
        if (isRampSide(L, rim.lx, rim.lz)) {
          const o = toWorld(L, rim.lx * 1.04, rim.lz * 1.04);
          const lift = fieldLedgeLift(o.x, o.z);
          if (lift > 0.04) h = Math.max(0.18, Math.min(L.h, lift + 0.06));
        }
        const y = wallY(L, gy, h, t, ang);
        const w = toWorld(L, rim.lx * kRad, rim.lz * kRad);
        ring.push(new THREE.Vector3(w.x, y, w.z));
      }
      rings.push(ring);
    }
    for (let r = 0; r < rowsN - 1; r++) {
      const lo = rings[r]!;
      const hi = rings[r + 1]!;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const A = lo[i]!, B = lo[j]!, C = hi[j]!, D = hi[i]!;
        tri(A, D, B, gy);
        tri(B, D, C, gy);
      }
    }
    const top = rings[rowsN - 1]!;
    const bot = rings[0]!;
    const midTop = new THREE.Vector3(L.x, gy + L.h - 0.04, L.z);
    const midBot = new THREE.Vector3(L.x, gy - 0.36, L.z);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      tri(midTop, top[i]!, top[j]!, gy);
      tri(midBot, bot[j]!, bot[i]!, gy);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  // Same subdiv call as ridgeGeo, with amp/freq scaled to a 2–3 m terrace so
  // close-up facets break up the way the heartland cliffs do.
  const levels = lod === "lo" ? 1 : 2;
  const fine = subdivideRock(g, {
    levels,
    amp: lod === "lo" ? (lite ? 0.28 : 0.34) : lite ? 0.38 : 0.48,
    freq: 0.45,
    ground: (x, z) => heightAt(x, z) - 6,
  });
  // Re-paint after subdiv so coarse base-triangle colours don't show as big facets.
  const fp = fine.getAttribute("position")!;
  col.length = 0;
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  for (let i = 0; i < fp.count; i += 3) {
    pa.fromBufferAttribute(fp, i);
    pb.fromBufferAttribute(fp, i + 1);
    pc.fromBufferAttribute(fp, i + 2);
    const gy = heightAt((pa.x + pc.x) * 0.5, (pa.z + pc.z) * 0.5);
    paint(pa, pb, pc, gy);
  }
  fine.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  smoothByPosition(fine, 34);
  fine.computeBoundingSphere();
  fine.computeBoundingBox();
  return fine;
}

type Talus = { x: number; y: number; z: number; s: number; ry: number; v: number };

function talusList(ledges: FieldLedge[], low: boolean): Talus[] {
  const out: Talus[] = [];
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const n = Math.max(low ? 7 : 11, Math.round((L.rx + L.rz) * (low ? 0.7 : 1.05)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(i, L.variant + 21) * 0.45;
      const rim = rimLocal(L, a);
      if (isRampSide(L, rim.lx, rim.lz) && Math.abs(rim.lx) < L.rx * 0.42) continue;
      const u = 1.04 + hash(i, 22) * 0.28;
      const w = toWorld(L, rim.lx * u, rim.lz * u);
      out.push({
        x: w.x,
        y: gy - 0.06 + hash(i, 23) * 0.12,
        z: w.z,
        s: 0.26 + hash(i, 24) * 0.48,
        ry: hash(i, 25) * Math.PI * 2,
        v: (L.variant + i) % 6,
      });
    }
  }
  return out;
}

function capMesh(ledges: FieldLedge[]) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const sides = 36;
  const TH = 0.04;
  const paint = (x: number, z: number, mul = 1) => {
    turfColor(groundShade(x, z), tmp);
    turfTint(x, z, tmp);
    tmp.lerp(GROUND.light, 0.12);
    tmp.r *= mul; tmp.g *= mul; tmp.b *= mul;
    return tmp;
  };
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, mul: number) => {
    pos.push(x, y, z);
    nrm.push(nx, ny, nz);
    paint(x, z, mul);
    col.push(tmp.r, tmp.g, tmp.b);
  };
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const yMid = gy + L.h - 0.01;
    const pts: { x: number; z: number; y: number }[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rim = rimLocal(L, a);
      const w = toWorld(L, rim.lx * 0.9, rim.lz * 0.9);
      // Sit the turf on the chipped rock lip so a bay does not leave a dark cave under a floating lid.
      pts.push({ x: w.x, z: w.z, y: wallY(L, gy, L.h, lipFrac(L, a), a) + 0.02 });
    }
    const cx = L.x, cz = L.z;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = pts[i]!, b = pts[j]!;
      const yBotA = a.y - TH, yBotB = b.y - TH;
      push(cx, yMid, cz, 0, 1, 0, 1);
      push(b.x, b.y, b.z, 0, 1, 0, 1);
      push(a.x, a.y, a.z, 0, 1, 0, 1);
      // Thin rock-colored lip only; no darkened underside (that read as a lily-pad disc).
      const ex = b.x - a.x, ez = b.z - a.z;
      const nx = ez, nz = -ex;
      const nl = Math.hypot(nx, nz) || 1;
      push(a.x, a.y, a.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, b.y, b.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, yBotB, b.z, nx / nl, 0.35, nz / nl, 0.95);
      push(a.x, a.y, a.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, yBotB, b.z, nx / nl, 0.35, nz / nl, 0.95);
      push(a.x, yBotA, a.z, nx / nl, 0.35, nz / nl, 0.95);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

function rampMesh(ledges: FieldLedge[]) {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const NX = 6;
  const NZ = 14;
  const vert = (x: number, z: number, lift: number) => {
    pos.push(x, heightAt(x, z) + lift + 0.015, z);
    turfColor(groundShade(x, z), tmp);
    turfTint(x, z, tmp);
    tmp.lerp(GROUND.light, 0.12);
    col.push(tmp.r, tmp.g, tmp.b);
  };
  for (const L of ledges) {
    const hw = L.rx * 0.46;
    const z0 = L.rz * 0.55;
    const z1 = L.rz + L.rampLen;
    const grid: { x: number; z: number; y: number }[][] = [];
    for (let j = 0; j <= NZ; j++) {
      const row: { x: number; z: number; y: number }[] = [];
      for (let i = 0; i <= NX; i++) {
        const lx = -hw + (2 * hw * i) / NX;
        const lz = z0 + ((z1 - z0) * j) / NZ;
        const w = toWorld(L, lx, lz);
        row.push({ x: w.x, z: w.z, y: fieldLedgeLift(w.x, w.z) });
      }
      grid.push(row);
    }
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const a = grid[j]![i]!, b = grid[j]![i + 1]!, c = grid[j + 1]![i + 1]!, d = grid[j + 1]![i]!;
        if (Math.max(a.y, b.y, c.y, d.y) < 0.03) continue;
        const tri = (p: typeof a, q: typeof a, r: typeof a) => {
          const ux = q.x - p.x, uz = q.z - p.z, vx = r.x - p.x, vz = r.z - p.z;
          const up = uz * vx - ux * vz;
          const s = up >= 0 ? [p, q, r] : [p, r, q];
          for (const v of s) vert(v.x, v.z, v.y);
        };
        tri(a, b, c);
        tri(a, c, d);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function capMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => "ledge-cap-turf-371";
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNightDesat = NIGHT_DESAT;
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vLedgePos;
        uniform float uNightDesat;
        float lushHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float lushNoise(vec2 p){
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(lushHash(i), lushHash(i+vec2(1,0)), u.x), mix(lushHash(i+vec2(0,1)), lushHash(i+vec2(1,1)), u.x), u.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 wp = vLedgePos.xz;
          float fine = lushNoise(wp * 2.3) * 0.6 + lushNoise(wp * 7.1) * 0.4;
          diffuseColor.rgb *= 0.9 + fine * 0.28;
          float blade = lushNoise(wp * 18.0);
          if (blade > 0.62) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.68, 0.28), (blade - 0.62) * 0.7);
        }
        ${NIGHT_DESAT_GLSL}`,
      );
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLedgePos;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvLedgePos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  };
  return m;
}

type Tuft = { x: number; y: number; z: number; s: number; ry: number; rx: number };

function tuftList(ledges: FieldLedge[], low: boolean): Tuft[] {
  const out: Tuft[] = [];
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const top = gy + L.h;
    const area = Math.PI * L.rx * L.rz;
    // Grass sits on the pad, not hanging off the rim in a floating row.
    const innerN = Math.max(low ? 5 : 10, Math.round(area / (low ? 3.6 : 1.8)));
    for (let i = 0; i < innerN; i++) {
      const a = hash(i, L.variant) * Math.PI * 2;
      const r = Math.sqrt(hash(i + 1, L.variant + 2)) * 0.78;
      const rim = rimLocal(L, a);
      const w = toWorld(L, rim.lx * r, rim.lz * r);
      out.push({
        x: w.x,
        y: top + 0.01,
        z: w.z,
        s: (low ? 0.85 : 0.7) + hash(i, 5) * 0.45,
        ry: a + hash(i, 6),
        rx: 0,
      });
    }
    const lipN = Math.max(low ? 6 : 10, Math.round((L.rx + L.rz) * (low ? 0.7 : 1.0)));
    for (let i = 0; i < lipN; i++) {
      const a = (i / lipN) * Math.PI * 2 + hash(i, L.variant + 9) * 0.35;
      const rim = rimLocal(L, a);
      if (isRampSide(L, rim.lx, rim.lz) && Math.abs(rim.lx) < L.rx * 0.4) continue;
      const u = 0.78 + hash(i, 8) * 0.12;
      const w = toWorld(L, rim.lx * u, rim.lz * u);
      out.push({
        x: w.x,
        y: top + 0.01,
        z: w.z,
        s: 0.55 + hash(i, 10) * 0.35,
        ry: a,
        rx: 0,
      });
    }
    // A few small tufts in face crevices, sitting on the rock, not a ring around it.
    const crackN = low ? 2 : 3;
    for (let i = 0; i < crackN; i++) {
      if (hash(i + 40, L.variant) < 0.35) continue;
      const a = hash(i + 40, L.variant) * Math.PI * 2;
      const rim = rimLocal(L, a);
      if (isRampSide(L, rim.lx, rim.lz)) continue;
      const w = toWorld(L, rim.lx * 1.01, rim.lz * 1.01);
      const y = gy + L.h * (0.35 + hash(i, 41) * 0.35);
      out.push({
        x: w.x,
        y,
        z: w.z,
        s: 0.32 + hash(i, 42) * 0.22,
        ry: a,
        rx: 0.25,
      });
    }
  }
  return out;
}

/** Close pad uses the full 371d mesh; neighbours drop to a cheap stand-in; very far ones hide. */
const HI_DIST = 42;
const LO_DIST = 200;
/** Run 496 BOOT_STALL: hi meshes are pre-built (one per frame) once the camera is this far inside HI_DIST + it. */
const HI_PREBUILD = 16;

export function FieldLedges() {
  const gl = useThree((s) => s.gl);
  const low = gfxLevel(gl) !== "high";
  // Run 496 BOOT_STALL: only the cheap "lo" shells are built at mount. Each full "hi" mesh is built later in
  // useFrame, one per frame, nearest ledge first (see HI_PREBUILD), instead of all 30 in one boot-time block.
  // Until its hi geometry exists a close ledge draws its lo shell in the hi slot, so nothing pops out.
  const cliffGeos = useDisposable(
    () => FIELD_LEDGES.map((L) => ({ hi: null as THREE.BufferGeometry | null, lo: cliffMesh([L], low, "lo") })),
    [low],
  );
  const cliffMat = useMemo(
    () =>
      rockDetailMaterial(0.07, 1.25, {
        // Same shader family as the ridge, scaled to a 2–3 m face so strata
        // break into several local shelves instead of one wrapping 2.8 m band.
        // Same shader family as the ridge. Higher gate thresholds so only short
        // shelves open; faster xz warp so bands jog and stop instead of wrapping.
        strataY: 1.55,
        warp: 0.48,
        warpAmp: 2.6,
        gateXZ: 0.42,
        gateLo: 0.55,
        gateHi: 0.82,
        cell: [0.45, 0.95, 0.45],
      }),
    [],
  );
  const caps = useDisposable(() => capMesh(FIELD_LEDGES), []);
  const ramps = useDisposable(() => rampMesh(FIELD_LEDGES), []);
  const capMat = useMemo(() => capMaterial(), []);
  const tufts = useMemo(() => tuftList(FIELD_LEDGES, low), [low]);
  const clump = useDisposable(() => grassClumpGeo().clone(), []);
  const tuftMat = useMemo(
    () =>
      new THREE.MeshLambertMaterial({
        color: GROUND.base,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [],
  );
  const tuftMesh = useDisposable(() => new THREE.InstancedMesh(clump, tuftMat, Math.max(1, tufts.length)), [clump, tuftMat, tufts.length]);
  useMemo(() => {
    const o = new THREE.Object3D();
    tufts.forEach((t, i) => {
      o.position.set(t.x, t.y, t.z);
      o.rotation.set(t.rx, t.ry, 0);
      o.scale.setScalar(t.s);
      o.updateMatrix();
      tuftMesh.setMatrixAt(i, o.matrix);
    });
    tuftMesh.instanceMatrix.needsUpdate = true;
    tuftMesh.count = tufts.length;
    tuftMesh.castShadow = false;
    tuftMesh.receiveShadow = true;
  }, [tuftMesh, tufts]);

  const talus = useMemo(() => talusList(FIELD_LEDGES, low), [low]);
  const byVar = useMemo(() => {
    const m = Array.from({ length: 6 }, () => [] as Talus[]);
    for (const t of talus) m[t.v]!.push(t);
    return m;
  }, [talus]);
  const talusGeos = useDisposable(() => [0, 1, 2, 3, 4, 5].map((v) => rockGeo(1, v)), []);
  const talusMat = useMemo(() => fieldRockMaterial("#8a8478"), []);
  const talusInst = useDisposable(() => {
    return byVar.map((list, v) => {
      const mesh = new THREE.InstancedMesh(talusGeos[v]!, talusMat, Math.max(1, list.length));
      const o = new THREE.Object3D();
      list.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z);
        o.rotation.set(0, t.ry, 0);
        o.scale.setScalar(t.s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.grapple = "stone";
      mesh.count = list.length;
      return mesh;
    });
  }, [talusGeos, talusMat, byVar]);

  // Meshes hold shared material + already-disposed-with-cliffGeos buffers; do not Mesh.dispose().
  const hiMeshes = useMemo(() => {
    return cliffGeos.map((g, i) => {
      const m = new THREE.Mesh(g.hi ?? g.lo, cliffMat);
      m.name = `fieldLedgeCliffHi${i}`;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = true;
      m.visible = false;
      m.userData.grapple = "stone";
      m.userData.ledgeLod = "hi";
      return m;
    });
  }, [cliffGeos, cliffMat]);
  const loMeshes = useMemo(() => {
    return cliffGeos.map((g, i) => {
      const m = new THREE.Mesh(g.lo, cliffMat);
      m.name = `fieldLedgeCliffLo${i}`;
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = true;
      m.visible = false;
      m.userData.grapple = "stone";
      m.userData.ledgeLod = "lo";
      return m;
    });
  }, [cliffGeos, cliffMat]);

  const sticky = useRef<Int8Array>(new Int8Array(FIELD_LEDGES.length).fill(2)); // 0 hi, 1 lo, 2 hide
  const _frustum = useMemo(() => new THREE.Frustum(), []);
  const _proj = useMemo(() => new THREE.Matrix4(), []);

  useFrame(({ camera }) => {
    const cx = camera.position.x, cz = camera.position.z;
    const st = sticky.current;
    camera.updateMatrixWorld();
    _frustum.setFromProjectionMatrix(_proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let drawn = 0, hiTris = 0, loTris = 0, nHi = 0, nLo = 0, nHide = 0, nCull = 0;
    // One hi build per frame at most, nearest unbuilt ledge within reach first.
    let want = -1, wantD = HI_DIST + HI_PREBUILD;
    for (let i = 0; i < FIELD_LEDGES.length; i++) {
      if (cliffGeos[i]!.hi) continue;
      const L = FIELD_LEDGES[i]!;
      const d = Math.hypot(cx - L.x, cz - L.z);
      if (d < wantD) { wantD = d; want = i; }
    }
    if (want >= 0) {
      const g = cliffMesh([FIELD_LEDGES[want]!], low, "hi");
      cliffGeos[want]!.hi = g;
      hiMeshes[want]!.geometry = g;
    }
    const countIfDrawn = (mesh: THREE.Mesh) => {
      if (!mesh.visible) return 0;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const sph = mesh.geometry.boundingSphere;
      // Geometry is authored in world space; meshes sit at the origin.
      if (!sph || !_frustum.intersectsSphere(sph)) {
        nCull++;
        return 0;
      }
      return mesh.geometry.getAttribute("position").count / 3;
    };
    for (let i = 0; i < FIELD_LEDGES.length; i++) {
      const L = FIELD_LEDGES[i]!;
      const d = Math.hypot(cx - L.x, cz - L.z);
      let lod = st[i] ?? 2;
      if (lod === 0) {
        if (d > HI_DIST + 6) lod = 1;
      } else if (lod === 1) {
        if (d < HI_DIST) lod = 0;
        else if (d > LO_DIST + 24) lod = 2;
      } else {
        if (d < HI_DIST) lod = 0;
        else if (d < LO_DIST) lod = 1;
      }
      st[i] = lod;
      const hi = hiMeshes[i]!, lo = loMeshes[i]!;
      hi.visible = lod === 0;
      lo.visible = lod === 1;
      if (lod === 2) nHide++;
      const tHi = countIfDrawn(hi);
      const tLo = countIfDrawn(lo);
      if (tHi) { drawn += tHi; hiTris += tHi; nHi++; }
      if (tLo) { drawn += tLo; loTris += tLo; nLo++; }
    }
    const api = typeof window !== "undefined" ? (window as any).__fieldLedges : null;
    if (api) api.lod = { drawnTris: drawn, hiTris, loTris, nHi, nLo, nHide, nCull, hiDist: HI_DIST, loDist: LO_DIST, hiBuilt: cliffGeos.filter((g) => g.hi).length };
  });

  return (
    <group name="fieldLedges">
      {hiMeshes.map((m, i) => <primitive key={`hi${i}`} object={m} />)}
      {loMeshes.map((m, i) => <primitive key={`lo${i}`} object={m} />)}
      {talusInst.map((m, i) => (m.count > 0 ? <primitive key={i} object={m} /> : null))}
      <mesh geometry={caps} material={capMat} receiveShadow name="fieldLedgeCaps" />
      <mesh geometry={ramps} material={capMat} receiveShadow name="fieldLedgeRamps" />
      {tufts.length > 0 ? <primitive object={tuftMesh} /> : null}
    </group>
  );
}
