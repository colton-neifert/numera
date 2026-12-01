/**
 * Run 367b LEDGES: chunky chiseled rock faces and irregular grassy caps for the field terraces.
 * Placement, collision and ramps stay in fieldLedges.ts. iPad-safe: 6 instanced block shapes, one merged
 * core, one merged cap, instanced grass (thinner on low). No box or sphere primitives.
 */
import { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { fieldRockMaterial } from "./rockMat";
import { grassClumpGeo } from "./grassClump";
import { turfColor, turfTint, groundShade, GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./lush/palette";
import { gfxLevel } from "./lush/atmo";
import { heightAt } from "./field";
import { useDisposable } from "./useDisposable";
import { FIELD_LEDGES, fieldLedgeLift, shotLedge, type FieldLedge } from "./fieldLedges";

if (typeof window !== "undefined") (window as any).__fieldLedges = { FIELD_LEDGES, fieldLedgeLift, shotLedge, heightAt };

function hash(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function seeded(n: number) {
  let s = (Math.floor(n * 9973 + 11) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Ragged rim in local XZ (ellipse + lobes). Stays close to the collision pad. */
export function rimLocal(L: FieldLedge, a: number) {
  const n = hash(L.variant * 13 + Math.cos(a) * 8, L.variant * 7 + Math.sin(a) * 5);
  const wobble = 0.88 + 0.10 * Math.sin(a * 3 + L.variant * 1.3) + 0.07 * Math.sin(a * 5 - L.variant * 0.8) + 0.06 * (n - 0.5);
  return { lx: Math.cos(a) * L.rx * wobble, lz: Math.sin(a) * L.rz * wobble, u: wobble };
}

function toWorld(L: FieldLedge, lx: number, lz: number) {
  const c = Math.cos(L.yaw);
  const s = Math.sin(L.yaw);
  return { x: L.x + c * lx + s * lz, z: L.z - s * lx + c * lz };
}

/**
 * One chiseled unit block (about 1×1×1, y from 0 to 1). Hard per-face normals, vertex colours
 * (warm grey / tan, darker crevices, lighter top edges). 6 unique shapes.
 */
export function ledgeBlockGeo(variant: number) {
  const rnd = seeded(variant * 19 + 4);
  const sides = 5 + (variant % 2);
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const bot: THREE.Vector3[] = [];
  const top: THREE.Vector3[] = [];
  const lean = (variant % 3 === 1 ? 0.08 : 0.03) * (variant % 2 ? 1 : -1);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + rnd() * 0.28;
    const r0 = 0.46 + rnd() * 0.2;
    const r1 = r0 * (0.82 + rnd() * 0.2);
    const y1 = 0.92 + rnd() * 0.14;
    // Slight vertical crack: pull one side inward on even variants.
    const crack = variant % 2 === 0 && i === 1 ? 0.14 : 0;
    bot.push(new THREE.Vector3(Math.cos(a) * (r0 - crack), -0.04 - rnd() * 0.04, Math.sin(a) * (r0 - crack)));
    top.push(new THREE.Vector3(Math.cos(a) * (r1 - crack) + lean * y1, y1, Math.sin(a) * (r1 - crack)));
  }
  const pushFace = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, cr: number, cg: number, cb: number) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      const up = Math.max(0, Math.min(1, p.y));
      const shade = 0.78 + up * 0.34;
      col.push(cr * shade, cg * shade, cb * shade);
    }
  };
  const tones = [
    [0.62, 0.58, 0.50],
    [0.72, 0.66, 0.55],
    [0.55, 0.53, 0.48],
    [0.68, 0.62, 0.52],
    [0.58, 0.54, 0.47],
    [0.74, 0.70, 0.60],
  ];
  const [tr, tg, tb] = tones[variant % tones.length]!;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    // Mid crease on some faces so a block reads as two stacked chips.
    if (variant >= 3 && hash(i, variant) > 0.45) {
      const midA = bot[i]!.clone().lerp(top[i]!, 0.48 + hash(i, 2) * 0.12);
      const midB = bot[j]!.clone().lerp(top[j]!, 0.48 + hash(j, 2) * 0.12);
      midA.multiplyScalar(0.97);
      midA.x *= 0.97; midA.z *= 0.97;
      midB.x *= 0.97; midB.z *= 0.97;
      const dark = 0.72;
      pushFace(bot[i]!, bot[j]!, midB, tr * dark, tg * dark, tb * dark);
      pushFace(bot[i]!, midB, midA, tr * dark, tg * dark, tb * dark);
      pushFace(midA, midB, top[j]!, tr, tg, tb);
      pushFace(midA, top[j]!, top[i]!, tr, tg, tb);
    } else {
      pushFace(bot[i]!, bot[j]!, top[j]!, tr, tg, tb);
      pushFace(bot[i]!, top[j]!, top[i]!, tr, tg, tb);
    }
  }
  const midTop = new THREE.Vector3(lean * 0.9, 0.98 + hash(variant, 9) * 0.04, 0);
  const midBot = new THREE.Vector3(0, -0.06, 0);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    // Lighter top edges.
    pushFace(midTop, top[j]!, top[i]!, Math.min(1, tr * 1.18), Math.min(1, tg * 1.14), Math.min(1, tb * 1.08));
    pushFace(midBot, bot[i]!, bot[j]!, tr * 0.7, tg * 0.7, tb * 0.68);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

type BlockInst = { x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; v: number; cr: number; cg: number; cb: number };

function isRampSide(L: FieldLedge, lx: number, lz: number) {
  const hw = L.rx * 0.5;
  return lx > -hw && lx < hw && lz > L.rz * 0.35;
}

function placeBlocks(ledges: FieldLedge[]): BlockInst[] {
  const out: BlockInst[] = [];
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    // Ramanujan ellipse circumference, packed ~0.58 m apart so stones form a solid face, not pillars.
    const circ = Math.PI * (3 * (L.rx + L.rz) - Math.sqrt((3 * L.rx + L.rz) * (L.rx + 3 * L.rz)));
    const perim = Math.max(22, Math.round(circ / 0.46));
    const courseH = 0.42 + hash(L.variant, 1) * 0.08;
    const courses = Math.max(2, Math.ceil(L.h / courseH));
    for (let i = 0; i < perim; i++) {
      const a = (i / perim) * Math.PI * 2;
      const rim = rimLocal(L, a);
      if (isRampSide(L, rim.lx, rim.lz) && Math.abs(rim.lx) < L.rx * 0.42) {
        // Leave the walking ramp open; only a low step of stone along its edges.
        if (Math.abs(rim.lx) < L.rx * 0.28 && rim.lz > L.rz * 0.5) continue;
      }
      const nx = Math.cos(L.yaw) * Math.cos(a) + Math.sin(L.yaw) * Math.sin(a);
      const nz = -Math.sin(L.yaw) * Math.cos(a) + Math.cos(L.yaw) * Math.sin(a);
      let maxH = L.h;
      if (isRampSide(L, rim.lx, rim.lz)) {
        const o = toWorld(L, rim.lx * 1.04, rim.lz * 1.04);
        const rampY = fieldLedgeLift(o.x, o.z);
        if (rampY > 0.05) maxH = Math.min(L.h, rampY + 0.08);
      }
      // Varied column height so the lip is ragged, not a flat shelf. Keep tops at or just under the turf.
      maxH = Math.min(L.h + 0.02, maxH * (0.92 + hash(i, L.variant + 3) * 0.1));
      if (maxH < 0.22) continue;
      const nCourses = Math.max(1, Math.round((maxH + 0.16) / courseH));
      for (let course = 0; course < nCourses; course++) {
        const stagger = (course % 2 ? 0.5 : 0) / perim * Math.PI * 2;
        const a2 = a + stagger + (hash(i, course) - 0.5) * 0.04;
        const rim2 = rimLocal(L, a2);
        if (isRampSide(L, rim2.lx, rim2.lz) && Math.abs(rim2.lx) < L.rx * 0.28 && rim2.lz > L.rz * 0.5) continue;
        const world = toWorld(L, rim2.lx * 0.97, rim2.lz * 0.97);
        const y0 = (course === 0 ? -0.95 : -0.3 + course * courseH) + (hash(i, course + 21) - 0.5) * 0.05;
        if (y0 > maxH - 0.12) break;
        const sy = Math.min(maxH - y0, courseH * (0.92 + hash(i, course + 4) * 0.22) + (course === 0 ? 0.65 : 0));
        if (sy < 0.2) break;
        const sx = 0.72 + hash(i + 2, course) * 0.5;
        const sz = 0.5 + hash(i, course + 8) * 0.14;
        const lean = (0.01 + hash(i, 11) * 0.02) * (hash(i, 12) > 0.55 ? 1 : -0.3);
        const yaw = a2 + L.yaw + (hash(i, course) - 0.5) * 0.03;
        const tone = hash(i * 3, course + L.variant);
        const cr = 0.9 + tone * 0.18;
        const cg = 0.88 + (1 - tone) * 0.1;
        const cb = 0.84 + hash(course, i) * 0.08;
        // Seat the slab so most of its depth sits in the core; only a little face sticks out.
        const inset = sz * 0.4 - 0.04;
        out.push({
          x: world.x - nx * inset,
          y: gy + y0,
          z: world.z - nz * inset,
          sx,
          sy,
          sz,
          rx: lean * nz * 0.5,
          ry: yaw,
          rz: -lean * nx * 0.5,
          v: (L.variant + i + course) % 6,
          cr,
          cg,
          cb,
        });
      }
    }
  }
  return out;
}

/** Inset irregular rock core so cracks don't open to the sky. World-space, one merged mesh. */
function coreMesh(ledges: FieldLedge[]) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const sides = 16;
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
    }
  };
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const rings: THREE.Vector3[][] = [];
    const belts = 3;
    for (let k = 0; k <= belts; k++) {
      const t = k / belts;
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const rim = rimLocal(L, a);
        const batter = 0.9 - 0.08 * t + (hash(i, k + L.variant) - 0.5) * 0.04;
        const w = toWorld(L, rim.lx * batter, rim.lz * batter);
        const y = k === 0 ? gy - 0.2 : gy + L.h * (t * (0.92 + hash(i, L.variant) * 0.05)) - (k === belts ? 0.05 : 0);
        ring.push(new THREE.Vector3(w.x, y, w.z));
      }
      rings.push(ring);
    }
    const midTop = new THREE.Vector3(L.x, gy + L.h - 0.06, L.z);
    const midBot = new THREE.Vector3(L.x, gy - 0.22, L.z);
    for (let k = 0; k < belts; k++) {
      const a = rings[k]!;
      const b = rings[k + 1]!;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        push(a[i]!, a[j]!, b[j]!);
        push(a[i]!, b[j]!, b[i]!);
      }
    }
    const top = rings[belts]!;
    const bot = rings[0]!;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      push(midTop, top[j]!, top[i]!);
      push(midBot, bot[i]!, bot[j]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.computeBoundingSphere();
  return g;
}

function capMesh(ledges: FieldLedge[]) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const sides = 22;
  const TH = 0.035;
  const paint = (x: number, z: number, mul = 1) => {
    turfColor(groundShade(x, z), tmp);
    turfTint(x, z, tmp);
    // Lift a touch toward the field's sun/light wash so the cap isn't a darker disc.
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
    // Flush with the stand height, no raised dark lip or overhanging rim.
    const yTop = gy + L.h - 0.01;
    const yBot = yTop - TH;
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rim = rimLocal(L, a);
      const w = toWorld(L, rim.lx * 0.95, rim.lz * 0.95);
      pts.push(w);
    }
    const cx = L.x, cz = L.z;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = pts[i]!, b = pts[j]!;
      const hyA = (hash(i, L.variant) - 0.5) * 0.03;
      const hyB = (hash(j, L.variant) - 0.5) * 0.03;
      // Slightly bumpy turf, upward normals.
      push(cx, yTop, cz, 0, 1, 0, 1);
      push(b.x, yTop + hyB, b.z, 0, 1, 0, 1);
      push(a.x, yTop + hyA, a.z, 0, 1, 0, 1);
      // Dirt underside, no dark overhung lip — thin and inset with the rock.
      push(cx, yBot, cz, 0, -1, 0, 0.7);
      push(a.x, yBot + hyA, a.z, 0, -1, 0, 0.7);
      push(b.x, yBot + hyB, b.z, 0, -1, 0, 0.7);
      // Thin grassy edge, same turf colour (not a dark band).
      const ex = b.x - a.x, ez = b.z - a.z;
      const nx = ez, nz = -ex;
      const nl = Math.hypot(nx, nz) || 1;
      push(a.x, yTop + hyA, a.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, yTop + hyB, b.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, yBot + hyB, b.z, nx / nl, 0.35, nz / nl, 0.95);
      push(a.x, yTop + hyA, a.z, nx / nl, 0.35, nz / nl, 1);
      push(b.x, yBot + hyB, b.z, nx / nl, 0.35, nz / nl, 0.95);
      push(a.x, yBot + hyA, a.z, nx / nl, 0.35, nz / nl, 0.95);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/** Grassy ramp strip on each ledge's +local-Z side: y = field + fieldLedgeLift, same turf colours as the cap. */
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
        // Winding chosen so the top faces up for any yaw (checked below via the normal).
        const tri = (p: typeof a, q: typeof a, r: typeof a) => {
          const ux = q.x - p.x, uz = q.z - p.z, vx = r.x - p.x, vz = r.z - p.z;
          const up = uz * vx - ux * vz; // y of (q-p) x (r-p)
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
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => "ledge-cap-turf-367b";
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
    const innerN = Math.max(low ? 6 : 14, Math.round(area / (low ? 3.2 : 1.5)));
    for (let i = 0; i < innerN; i++) {
      const a = hash(i, L.variant) * Math.PI * 2;
      const r = Math.sqrt(hash(i + 1, L.variant + 2)) * 0.84;
      const rim = rimLocal(L, a);
      const w = toWorld(L, rim.lx * r, rim.lz * r);
      out.push({
        x: w.x,
        y: top + (hash(i, 4) - 0.5) * 0.03,
        z: w.z,
        s: (low ? 0.95 : 0.8) + hash(i, 5) * 0.55,
        ry: a + hash(i, 6),
        rx: 0,
      });
    }
    // Moss / grass creeping over the lip.
    const lipN = Math.max(low ? 14 : 22, Math.round((L.rx + L.rz) * (low ? 1.8 : 2.4)));
    for (let i = 0; i < lipN; i++) {
      const a = (i / lipN) * Math.PI * 2 + hash(i, L.variant + 9) * 0.2;
      const rim = rimLocal(L, a);
      const u = 0.92 + hash(i, 8) * 0.1;
      const w = toWorld(L, rim.lx * u, rim.lz * u);
      out.push({
        x: w.x,
        y: top - 0.02,
        z: w.z,
        s: 0.7 + hash(i, 10) * 0.5,
        ry: a,
        rx: 0.35 + hash(i, 11) * 0.35, // droop over the rock
      });
    }
  }
  return out;
}

function rockMaterial() {
  // Shared field rock shader (grain, cracks, lichen, moss). Instance tint is a mild warmth shift only.
  const m = fieldRockMaterial("#8a8478").clone();
  m.customProgramCacheKey = () => "field-rock-ledge-367b";
  return m;
}

export function FieldLedges() {
  const gl = useThree((s) => s.gl);
  const low = gfxLevel(gl) !== "high";
  const blocks = useMemo(() => placeBlocks(FIELD_LEDGES), []);
  const byVar = useMemo(() => {
    const m = Array.from({ length: 6 }, () => [] as BlockInst[]);
    for (const b of blocks) m[b.v]!.push(b);
    return m;
  }, [blocks]);
  const geos = useDisposable(() => [0, 1, 2, 3, 4, 5].map((v) => ledgeBlockGeo(v)), []);
  const rockMat = useMemo(() => rockMaterial(), []);
  const insts = useDisposable(() => {
    return byVar.map((list, v) => {
      const mesh = new THREE.InstancedMesh(geos[v]!, rockMat, Math.max(1, list.length));
      const o = new THREE.Object3D();
      const c = new THREE.Color();
      list.forEach((b, i) => {
        o.position.set(b.x, b.y, b.z);
        o.rotation.set(b.rx, b.ry, b.rz);
        o.scale.set(b.sx, b.sy, b.sz);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        c.setRGB(b.cr, b.cg, b.cb);
        mesh.setColorAt(i, c);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.grapple = "stone";
      mesh.count = list.length;
      return mesh;
    });
  }, [geos, rockMat, byVar]);

  const core = useDisposable(() => coreMesh(FIELD_LEDGES), []);
  const coreMat = useMemo(() => fieldRockMaterial("#8a8478"), []);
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

  return (
    <group name="fieldLedges">
      <mesh geometry={core} material={coreMat} receiveShadow castShadow userData={{ grapple: "stone" }} name="fieldLedgeCores" />
      {insts.map((m, i) => (m.count > 0 ? <primitive key={i} object={m} /> : null))}
      <mesh geometry={caps} material={capMat} receiveShadow name="fieldLedgeCaps" />
      <mesh geometry={ramps} material={capMat} receiveShadow name="fieldLedgeRamps" />
      {tufts.length > 0 ? <primitive object={tuftMesh} /> : null}
    </group>
  );
}
