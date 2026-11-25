import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { KEEP_Z, PATH_RUNS, TERRAIN_REV, TREES, VZ, housePads, pondU, pathU, inMainPondBasin } from "../field";
import { hushBank } from "../hidden";
import { riverU } from "../lands";
import { live } from "../live";
import { waterU, creekU } from "./waterRuns";
import { CELL, gridH, keepRoadU, landMul } from "./grid";
import { GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL, groundShade, turfColor, turfTint } from "./palette";
import { atmo } from "./atmo";
import { ISLAND_ON, duneSand, islandPaint, vnoise } from "../island/islandShape";
import { isleSledCover } from "../sledShape";
import { isleDeepCover } from "../deepShape";

/**
 * Chunked terrain that actually follows `heightAt`.
 *
 * Near ring: 48 m chunks at 1.5 m cells. Far ring: 192 m chunks at 6 m cells, sunk under the near ring
 * by the vertex shader so the two never fight. Chunks build a few milliseconds per frame, nearest first,
 * and stay cached at module level so stepping out of a house is instant.
 */

const N = 32;
type Lod = { id: string; size: number; step: number; ring: number; drop: number };
const NEAR: Lod = { id: "n", size: N * CELL, step: 1, ring: 2, drop: 2.5 };
const FAR: Lod = { id: "f", size: N * CELL * 4, step: 4, ring: 3, drop: 14 };
const VAST: Lod = { id: "v", size: N * CELL * 16, step: 16, ring: 1, drop: 60 };
const LODS = [NEAR, FAR, VAST];

const _c = new THREE.Color();

// Run 51: grass by zone. Shade-dark turf under tree canopies, dry straw along the edges of paths, rich deep green
// near water. Trees are bucketed once into 8 m cells so the per-vertex lookup stays a few distance checks.
const ZONE_RICH = new THREE.Color("#2f7424");
const ZONE_SHADE = new THREE.Color("#2c5a1c");
const BANK_DAMP = new THREE.Color("#4b4430");
function smoothU(v: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const TREE_CELL = 8;
let treeGrid: Map<string, { x: number; z: number; r: number }[]> | null = null;
function treeShade(x: number, z: number) {
  if (!treeGrid) {
    treeGrid = new Map();
    for (const t of TREES) {
      const k = `${Math.floor(t.x / TREE_CELL)},${Math.floor(t.z / TREE_CELL)}`;
      const list = treeGrid.get(k) ?? [];
      list.push({ x: t.x, z: t.z, r: Math.max(2.4, t.r * 1.6 + 1.2) });
      treeGrid.set(k, list);
    }
  }
  const cx = Math.floor(x / TREE_CELL);
  const cz = Math.floor(z / TREE_CELL);
  let best = 0;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const list = treeGrid.get(`${cx + i},${cz + j}`);
      if (!list) continue;
      for (const t of list) {
        const u = 1 - Math.hypot(x - t.x, z - t.z) / t.r;
        if (u > best) best = u;
      }
    }
  return best;
}
function pathFringe(x: number, z: number) {
  let best = 0;
  for (const run of PATH_RUNS) {
    const pts = run.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const vx = b[0] - a[0];
      const vz = b[1] - a[1];
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
      const d = Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t)) - run.half;
      if (d < 0 || d > 3.2) continue;
      const u = 1 - d / 3.2;
      if (u > best) best = u;
    }
  }
  return best;
}
const _mul: [number, number, number] = [1, 1, 1];
let _lakeMud: THREE.Color | null = null;
let _lakeWet: THREE.Color | null = null;
let _lakeStain: THREE.Color | null = null;

function groundColor(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  turfTint(x, z, turfColor(groundShade(x, z), out));
  // Hill tops catch the low sun.
  const top = Math.max(0, Math.min(1, (y - 6) / 18));
  out.lerp(GROUND.sun, top * 0.32); // Run 177 MEADOW_GREEN: less washed hilltop
  if (slope > 0.75) out.lerp(GROUND.rock, Math.min(1, (slope - 0.75) / 0.7) * 0.8);
  const pu = pondU(x, z);
  const wu = waterU(x, z, 0.9);
  const cu = creekU(x, z);
  const onPad = housePads().some((p) => Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz);
  if (!onPad && inMainPondBasin(x, z)) {
    // Run 226: the woods lake bed is wet dark mud, not a grassy clearing, with a stain ring at the old water line.
    const lakeMud = _lakeMud ?? (_lakeMud = new THREE.Color("#3a3222"));
    const lakeWet = _lakeWet ?? (_lakeWet = new THREE.Color("#2a241c"));
    const lakeStain = _lakeStain ?? (_lakeStain = new THREE.Color("#4a3c2c"));
    const u = Math.max(0, Math.min(1, pu));
    if (u > 0.04 && u < 0.28) out.lerp(lakeStain, (1 - Math.abs(u - 0.14) / 0.14) * 0.85);
    if (u > 0.16) out.lerp(lakeMud, Math.min(1, (u - 0.16) / 0.3) * 0.95);
    if (u > 0.45) out.lerp(lakeWet, Math.min(1, (u - 0.45) / 0.35) * 0.7);
  } else if (!onPad && pu > 0.86) {
    const shore = Math.min(1, (pu - 0.86) / 0.08);
    out.lerp(GROUND.sand, shore * 0.35);
    if (pu > 0.94) out.lerp(GROUND.mud, Math.min(1, (pu - 0.94) / 0.06) * 0.65);
  }
  const ru = riverU(x, z);
  // Run 290: river and creek banks fade through damp dark soil into the water instead of a pale sand band with a
  // hard brown edge (Payton's night shot by the east river). Wide smoothstep, no sand.
  if (!onPad) {
    const bank = Math.max(smoothU(ru, 0.8, 1.0), smoothU(waterU(x, z, 3.2), 0.5, 0.95), smoothU(cu, 0.7, 1.0));
    if (bank > 0) out.lerp(BANK_DAMP, bank * 0.62);
  }
  const hb = hushBank(x, z);
  if (hb > 0.15) out.lerp(GROUND.sand, Math.min(1, (hb - 0.15) * 1.4) * 0.7);
  if (!onPad) {
    const wet = Math.max(pu, ru, wu, cu);
    if (!inMainPondBasin(x, z) && wet > 0.5 && wet <= 0.88) out.lerp(ZONE_RICH, Math.min(1, (wet - 0.5) / 0.25) * 0.5);
    const sh = treeShade(x, z);
    if (sh > 0) out.lerp(ZONE_SHADE, Math.min(1, sh * 1.6) * 0.55);
    const fr = pathFringe(x, z);
    if (fr > 0) out.lerp(GROUND.dry, fr * fr * 0.45);
  }
  const pth = Math.max(pathU(x, z), keepRoadU(x, z));
  if (pth > 0.08) out.lerp(GROUND.dirt, Math.min(1, (pth - 0.08) / 0.45) * 0.94);
  landMul(x, z, _mul);
  out.r = Math.min(1, out.r * _mul[0]);
  out.g = Math.min(1, out.g * _mul[1]);
  out.b = Math.min(1, out.b * _mul[2]);
  // Re-tint after land mul so the woods green multiplier cannot turn the empty bed back into grass.
  if (!onPad && inMainPondBasin(x, z)) {
    const lakeMud = _lakeMud ?? (_lakeMud = new THREE.Color("#3a3222"));
    const lakeWet = _lakeWet ?? (_lakeWet = new THREE.Color("#2a241c"));
    const lakeStain = _lakeStain ?? (_lakeStain = new THREE.Color("#4a3c2c"));
    const u = Math.max(0, Math.min(1, pu));
    if (u > 0.02 && u < 0.34) out.lerp(lakeStain, (1 - Math.abs(u - 0.16) / 0.16) * 0.92);
    if (u > 0.10) out.lerp(lakeMud, Math.min(1, (u - 0.10) / 0.28));
    if (u > 0.36) out.lerp(lakeWet, Math.min(1, (u - 0.36) / 0.32));
  }
  if (ISLAND_ON) islandColor(x, z, y, slope, out);
  return out;
}

// Island Plan Phase 1 (flag): beach sand, dry badlands, rock faces, snow tops, pine floor, gold tall grass.
const ISLE_COL = {
  sand: new THREE.Color("#e8d4a2"),
  dune: new THREE.Color("#c9a85a"),
  wet: new THREE.Color("#b49c70"),
  dry: new THREE.Color("#b8955c"),
  rock: new THREE.Color("#a0968a"), // pass 6: lighter (shadowed canyon / Windcliff faces went near-black)
  rockDark: new THREE.Color("#847a70"),
  bandWarm: new THREE.Color("#a07a52"),
  bandCool: new THREE.Color("#7a6c5e"),
  snow: new THREE.Color("#eef1f4"),
  moss: new THREE.Color("#3a5a32"),
  pine: new THREE.Color("#2e4a24"),
  tall: new THREE.Color("#a0a848"),
  clay: new THREE.Color("#a65e3c"),
  caliche: new THREE.Color("#d8c49a"),
  sage: new THREE.Color("#7c7e50"),
  wash: new THREE.Color("#8a6a48"),
};
const _dc = new THREE.Color();
/** Pass 4: badlands earth is a painted mix (red clay drifts, pale caliche crusts, sage scrub, dark washes), not one flat ochre. */
function dryEarth(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  out.copy(ISLE_COL.dry);
  const big = vnoise(x * 0.021 + 3.1, z * 0.021 - 7.7);
  const mid = vnoise(x * 0.07 - 11, z * 0.07 + 4);
  const fine = vnoise(x * 0.31 + 5, z * 0.31 - 2);
  out.lerp(ISLE_COL.clay, Math.max(0, Math.min(1, (big - 0.45) * 2.4)) * 0.75);
  out.lerp(ISLE_COL.caliche, Math.max(0, Math.min(1, (mid - 0.62) * 3.2)) * 0.6);
  const scrub = vnoise(x * 0.12 + 21, z * 0.12 + 9);
  out.lerp(ISLE_COL.sage, Math.max(0, Math.min(1, (scrub - 0.6) * 3)) * 0.55);
  // Washes: low ground runs darker and damper; slopes pick up clay streaks by height.
  const wash = Math.max(0, Math.min(1, (0.35 - mid) * 3)) * (1 - Math.min(1, slope * 2));
  out.lerp(ISLE_COL.wash, wash * 0.45);
  if (slope > 0.25) out.lerp(Math.sin(y * 0.9 + x * 0.02) > 0.3 ? ISLE_COL.clay : ISLE_COL.bandCool, Math.min(1, (slope - 0.25) * 1.5) * 0.35);
  out.multiplyScalar(0.88 + fine * 0.22);
  return out;
}
function islandColor(x: number, z: number, y: number, slope: number, out: THREE.Color) {
  const p = islandPaint(x, z, y, slope);
  if (p) {
    if (p.tall > 0.02) out.lerp(ISLE_COL.tall, p.tall * 0.55);
    if (p.pine > 0.02) out.lerp(ISLE_COL.pine, p.pine * 0.6);
    if (p.dry > 0.02) out.lerp(dryEarth(x, z, y, slope, _dc), p.dry * 0.85);
    if (p.rock > 0.02) out.lerp(Math.sin(y * 0.7 + x * 0.05) > 0.2 ? ISLE_COL.rockDark : ISLE_COL.rock, p.rock * 0.92);
    // Run 287 (flag): canyon walls read as layered beds, not one flat brown.
    if (p.wall > 0.08) {
      // Pass 5: beds warped by noise and blended softly (the hard sin threshold read as ruled cardboard stripes).
      const warp = vnoise(x * 0.018 + 4.2, z * 0.018 - 1.3) * 5 + vnoise(x * 0.06, z * 0.06) * 1.2;
      const band = Math.sin(y * 0.42 + warp);
      _dc.copy(ISLE_COL.bandCool).lerp(ISLE_COL.bandWarm, band * 0.5 + 0.5);
      _dc.lerp(ISLE_COL.clay, Math.max(0, vnoise(x * 0.035 - 7, z * 0.035 + 2) - 0.55) * 1.6);
      out.lerp(_dc, p.wall * 0.42);
    }
    if (p.snow > 0.02) out.lerp(ISLE_COL.snow, p.snow * 0.95);
    if (p.sand > 0.02) out.lerp(ISLE_COL.sand, p.sand);
    if (p.wet > 0.02) out.lerp(ISLE_COL.wet, p.wet * 0.8);
  }
  // Buried Dunes pocket sits inside the kept core, so islandPaint does not reach it.
  const dune = duneSand(x, z);
  if (dune > 0.02) out.lerp(ISLE_COL.dune, dune);
  // Run 284 (flag): paint the ground under Sled Hill snow so green does not show through.
  const sled = isleSledCover(x, z);
  if (sled > 0.02) out.lerp(ISLE_COL.snow, sled);
  const moss = isleDeepCover(x, z);
  if (moss > 0.02) out.lerp(ISLE_COL.moss, moss * 0.7);
}

function buildChunk(cx: number, cz: number, lod: Lod) {
  const step = lod.step;
  const ix0 = cx * N * step;
  const iz0 = cz * N * step;
  const side = N + 1;
  const skirt = 4 * side;
  const count = side * side + skirt;
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const d = CELL * step;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const ix = ix0 + i * step;
      const iz = iz0 + j * step;
      const x = ix * CELL;
      const z = iz * CELL;
      const y = gridH(ix, iz);
      const hx = gridH(ix + step, iz) - gridH(ix - step, iz);
      const hz = gridH(ix, iz + step) - gridH(ix, iz - step);
      const k = (j * side + i) * 3;
      pos[k] = x;
      pos[k + 1] = y;
      pos[k + 2] = z;
      const nx = -hx / (2 * d);
      const nz = -hz / (2 * d);
      const len = Math.hypot(nx, 1, nz);
      nrm[k] = nx / len;
      nrm[k + 1] = 1 / len;
      nrm[k + 2] = nz / len;
      groundColor(x, z, y, Math.hypot(hx, hz) / (2 * d), _c);
      col[k] = _c.r;
      col[k + 1] = _c.g;
      col[k + 2] = _c.b;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  // Skirt: a dropped copy of the border, so LOD steps never show sky.
  const drop = lod.drop;
  const border: number[] = [];
  for (let i = 0; i < side; i++) border.push(i);
  for (let j = 0; j < side; j++) border.push(j * side + (side - 1));
  for (let i = side - 1; i >= 0; i--) border.push((side - 1) * side + i);
  for (let j = side - 1; j >= 0; j--) border.push(j * side);
  const idx: number[] = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
  }
  const base = side * side;
  for (let s = 0; s < border.length; s++) {
    const src = border[s]! * 3;
    const dst = (base + s) * 3;
    pos[dst] = pos[src]!;
    pos[dst + 1] = pos[src + 1]! - drop;
    pos[dst + 2] = pos[src + 2]!;
    nrm[dst] = nrm[src]!;
    nrm[dst + 1] = nrm[src + 1]!;
    nrm[dst + 2] = nrm[src + 2]!;
    col[dst] = col[src]!;
    col[dst + 1] = col[src + 1]!;
    col[dst + 2] = col[src + 2]!;
  }
  for (let s = 0; s < border.length - 1; s++) {
    const a = border[s]!;
    const b = border[s + 1]!;
    if (a === b) continue;
    const sa = base + s;
    const sb = base + s + 1;
    idx.push(a, b, sa, b, sb, sa);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  const half = lod.size / 2;
  g.boundingSphere = new THREE.Sphere(
    new THREE.Vector3((cx + 0.5) * lod.size, (minY + maxY) / 2, (cz + 0.5) * lod.size),
    Math.hypot(half, half, (maxY - minY) / 2 + drop),
  );
  return g;
}

/** Road + trail mask, rasterised once. R = packed dirt, sampled by world XZ in the ground shader. */
const MASK = { x0: -192, z0: VZ - 176, size: 384 };
let maskTex: THREE.Texture | null = null;
function pathMask() {
  if (maskTex) return maskTex;
  const px = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, px, px);
  const s = px / MASK.size;
  const tx = (x: number) => (x - MASK.x0) * s;
  const tz = (z: number) => (z - MASK.z0) * s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.filter = `blur(${(0.55 * s).toFixed(1)}px)`;
  ctx.strokeStyle = "#fff";
  for (const run of PATH_RUNS) {
    ctx.lineWidth = run.half * 1.5 * s;
    ctx.beginPath();
    run.pts.forEach((p, i) => (i ? ctx.lineTo(tx(p[0]), tz(p[1])) : ctx.moveTo(tx(p[0]), tz(p[1]))));
    ctx.stroke();
  }
  // Keep road: a gentle S from the village green up to the gate.
  ctx.lineWidth = 3.6 * s;
  ctx.beginPath();
  for (let z = VZ + 10; z <= KEEP_Z - 8; z += 2) {
    const x = -Math.sin(z * 0.045) * 1.6;
    if (z === VZ + 10) ctx.moveTo(tx(x), tz(z));
    else ctx.lineTo(tx(x), tz(z));
  }
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  maskTex = t;
  return t;
}


const NOISE_GLSL = /* glsl */ `
float lushHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lushNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(lushHash(i), lushHash(i+vec2(1,0)), u.x), mix(lushHash(i+vec2(0,1)), lushHash(i+vec2(1,1)), u.x), u.y);
}`;

type Shared = { uSink: { value: number }[] };

/** Vertex snippet: a coarse ring ducks under the finer ring in front of it (world-space distance to camera). */
function sinkGlsl(level: number, inner: number[]) {
  return `float lushD = distance((modelMatrix * vec4(transformed, 1.0)).xz, cameraPosition.xz);
    transformed.y -= ${(0.3 * level).toFixed(2)} + uSink * (1.0 - smoothstep(${inner[0]!.toFixed(1)}, ${inner[1]!.toFixed(1)}, lushD)) * ${inner[2]!.toFixed(1)};`;
}

function groundMaterial(level: number, shared: Shared) {
  // Run 148 LOW_GROUND (iPad look): Low drew the ground as flat vertex colour, with no mottling and no dirt paths, so
  // the valley read as one flat green sheet. Low now shares the High ground shader (a few noise taps and one mask
  // read per pixel, at Low's half resolution); only the far-ring sink distances differ.
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (level > 0) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = 2 * level;
    m.polygonOffsetUnits = 2 * level;
  }
  // Coarser rings duck under the finer ring in front of them so the two never fight.
  const cheapG = live.quality !== "high";
  // Cheap mode keeps only a 3x3 near ring (>= 48 m out), so its sink must fade out before that edge.
  const inner = level === 1 ? (cheapG ? [34, 46, 9] : [70, 92, 9]) : [470, 560, 40];
  // Each ring compiles different vertex code; without its own key three would reuse ring 0's program.
  m.customProgramCacheKey = () => `lush-ground-${cheapG ? "c" : ""}${level}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMask = { value: pathMask() };
    sh.uniforms.uMaskRect = { value: new THREE.Vector3(MASK.x0, MASK.z0, MASK.size) };
    sh.uniforms.uDirt = { value: GROUND.dirt };
    sh.uniforms.uDirtDark = { value: GROUND.dirtDark };
    sh.uniforms.uSink = shared.uSink[level]!;
    sh.uniforms.uNightDesat = NIGHT_DESAT;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLushPos;\nvarying float vLushSteep;\nuniform float uSink;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${level > 0 ? sinkGlsl(level, inner) : ""}
        vLushPos = transformed;
        vLushSteep = 1.0 - clamp(normal.y, 0.0, 1.0);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vLushPos;
        varying float vLushSteep;
        uniform sampler2D uMask; uniform vec3 uMaskRect; uniform vec3 uDirt; uniform vec3 uDirtDark; uniform float uNightDesat;
        ${NOISE_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 wp = vLushPos.xz;
          // Look pass 6: on cliff faces sample the mottling across the face (x+z, y) instead of top-down, so the
          // texture no longer smears into vertical streaks down Windcliff and the canyon walls.
          vec2 np = mix(wp, vec2(vLushPos.x + vLushPos.z, vLushPos.y * 1.4), smoothstep(0.5, 0.85, vLushSteep));
          float fine = lushNoise(np * 2.3) * 0.6 + lushNoise(np * 7.1) * 0.4;
          fine = mix(fine, 0.5, smoothstep(0.5, 0.85, vLushSteep) * 0.6); // calmer grain on cliffs (no chevrons)
          float broad = lushNoise(np * 0.23);
          diffuseColor.rgb *= 0.86 + fine * 0.2 + broad * 0.1;
          {
            // cliff strata: soft, wavy horizontal beds break up the vertical smear on tall faces
            float cs = smoothstep(0.5, 0.85, vLushSteep);
            float bed = lushNoise(vec2(np.x * 0.04, vLushPos.y * 0.55 + lushNoise(np * 0.05) * 2.0));
            diffuseColor.rgb *= 1.0 - cs * (0.2 * bed - 0.06);
          }
          {
            // Look pass 6b: the vertex colours on tall faces are smeared down long, thin triangles (vertical
            // streaks). On steep ground paint the rock per pixel instead: wavy grey/warm beds by height, with a
            // noisy edge so the cliff foot frays into scree and moss instead of a zig-zag line.
            float fray = (lushNoise(np * 0.35) - 0.5) * 0.3 + (lushNoise(np * 1.7) - 0.5) * 0.12;
            float cr = smoothstep(0.4, 0.62, vLushSteep + fray);
            float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            cr *= 1.0 - smoothstep(0.72, 0.86, lum); // leave snow alone
            float bw = lushNoise(vec2(np.x * 0.02 + 3.1, vLushPos.y * 0.03)) * 4.0;
            float bandR = sin(vLushPos.y * 0.42 + bw) * 0.5 + 0.5;
            vec3 rockC = mix(vec3(0.40, 0.375, 0.34), vec3(0.47, 0.40, 0.32), bandR);
            float grit = lushNoise(vec2(np.x * 0.9, vLushPos.y * 2.2)) * 0.6 + lushNoise(vec2(np.x * 0.15, vLushPos.y * 0.5)) * 0.4;
            rockC *= 0.8 + grit * 0.3 + broad * 0.12;
            diffuseColor.rgb = mix(diffuseColor.rgb, rockC, cr * 0.95);
            // Scree and moss at the foot: the band just below the cliff, broken up by noise.
            float foot = smoothstep(0.2, 0.45, vLushSteep + fray) * (1.0 - cr);
            float pick = lushNoise(np * 0.9 + 17.0);
            vec3 scree = mix(vec3(0.46, 0.43, 0.39), vec3(0.24, 0.33, 0.17), smoothstep(0.4, 0.65, pick));
            scree *= 0.85 + lushNoise(wp * 5.3) * 0.3;
            diffuseColor.rgb = mix(diffuseColor.rgb, scree, foot * 0.6 * (1.0 - smoothstep(0.72, 0.86, lum)));
          }
          vec2 muv = (wp - uMaskRect.xy) / uMaskRect.z;
          if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) {
            float pm = texture2D(uMask, muv).r;
            float edge = pm + (fine - 0.5) * 0.35;
            float ef = smoothstep(0.0, 0.05, min(min(muv.x, 1.0 - muv.x), min(muv.y, 1.0 - muv.y)));
            float k = smoothstep(0.34, 0.52, edge) * ef;
            vec3 dirt = mix(uDirtDark, uDirt, smoothstep(0.45, 0.9, pm) * 0.7 + fine * 0.3);
            dirt *= 0.9 + lushNoise(wp * 13.0) * 0.18;
            diffuseColor.rgb = mix(diffuseColor.rgb, dirt, k);
          }
          // Look pass 6: tall cliff faces (canyon, Windcliff) turned away from the sun went near-black under Lambert;
          // give steep ground a little sky-bounce of its own colour (fades out at night).
          totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.35, 0.75, vLushSteep) * 0.32 * (1.0 - uNightDesat);
        }
        ${NIGHT_DESAT_GLSL}`,
      );
  };
  return m;
}

type Chunk = { mesh: THREE.Mesh; cx: number; cz: number; lod: Lod };
const geoCache = new Map<string, THREE.BufferGeometry>();

export function LushTerrain() {
  const group = useRef<THREE.Group>(null);
  const chunks = useRef(new Map<string, Chunk>());
  const shared = useMemo<Shared>(() => ({ uSink: [{ value: 0 }, { value: 0 }, { value: 0 }] }), []);
  const mats = useMemo(() => LODS.map((_, i) => groundMaterial(i, shared)), [shared]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);

  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    {
      const u = Math.max(0, Math.min(1, (atmo.dusk - 0.45) / 0.4));
      NIGHT_DESAT.value = u * u * (3 - 2 * u);
    }
    const cheap = live.quality !== "high";
    // Cheap (iPad): 3x3 near chunks plus a 3x3 coarse far ring, so the valley never ends in a void at ~100 m.
    // Island Plan Phase 1 (flag only): the island needs its far silhouette on iPad too, so cheap keeps a 5x5 far
    // ring (covers ~480 m, where the vast ring's sink fades) and one cheap vast ring (9 chunks at 24 m cells).
    const ringOf = (lod: Lod) =>
      cheap ? (lod.id === "n" ? 1 : lod.id === "f" ? (ISLAND_ON ? 2 : 1) : ISLAND_ON ? 1 : 0) : lod.ring;
    const t0 = performance.now();
    // Is the ring that must cover a coarser ring's hole fully there?
    const ringHas = (lod: Lod, r: number) => {
      if (r < 0) return true;
      const ccx = Math.floor(camera.position.x / lod.size);
      const ccz = Math.floor(camera.position.z / lod.size);
      for (let dz = -r; dz <= r; dz++) {
        // Same key the chunks are stored under; without the rev this never matched, so no ring ever sank.
        for (let dx = -r; dx <= r; dx++) if (!chunks.current.has(`${lod.id}${ccx + dx},${ccz + dz}:${TERRAIN_REV}`)) return false;
      }
      return true;
    };
    const covered = LODS.map((lod) => ringHas(lod, ringOf(lod)));
    const core = LODS.map((lod) => ringHas(lod, ringOf(lod) - 1));
    // A QA shot camera is a teleport: fill in at once rather than over a second of frames.
    const budget = live.shotCam ? 600 : live.house ? 3 : covered[0] ? 4 : cheap ? 8 : 12;
    LODS.forEach((lod, li) => {
      if (cheap && lod.id === "v" && !ISLAND_ON) return;
      const ring = ringOf(lod);
      const ccx = Math.floor(camera.position.x / lod.size);
      const ccz = Math.floor(camera.position.z / lod.size);
      const want: { cx: number; cz: number; d: number }[] = [];
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          const cx = ccx + dx;
          const cz = ccz + dz;
          if (!chunks.current.has(`${lod.id}${cx},${cz}:${TERRAIN_REV}`)) want.push({ cx, cz, d: dx * dx + dz * dz });
        }
      }
      want.sort((a, b) => a.d - b.d);
      for (const w of want) {
        // Always make progress on every ring, even on a slow frame.
        if (performance.now() - t0 > budget && w !== want[0]) break;
        const k = `${lod.id}${w.cx},${w.cz}:${TERRAIN_REV}`;
        let geo = geoCache.get(k);
        if (!geo) {
          geo = buildChunk(w.cx, w.cz, lod);
          geoCache.set(k, geo);
        }
        const mesh = new THREE.Mesh(geo, mats[li]);
        mesh.receiveShadow = !cheap;
        mesh.matrixAutoUpdate = false;
        g.add(mesh);
        chunks.current.set(k, { mesh, cx: w.cx, cz: w.cz, lod });
      }
      for (const [k, c] of chunks.current) {
        if (c.lod !== lod) continue;
        // Out of range, or built for an older terrain revision (it would z-fight the fresh one).
        if (Math.abs(c.cx - ccx) > ring + 1 || Math.abs(c.cz - ccz) > ring + 1 || !k.endsWith(`:${TERRAIN_REV}`)) {
          g.remove(c.mesh);
          chunks.current.delete(k);
        }
      }
    });
    if (geoCache.size > 320) {
      for (const [k, geo] of geoCache) {
        if (chunks.current.has(k)) continue;
        geo.dispose();
        geoCache.delete(k);
        if (geoCache.size <= 240) break;
      }
    }
    for (let i = 1; i < LODS.length; i++) {
      const u = shared.uSink[i]!;
      if (covered[i - 1]) u.value = 1;
      else if (!core[i - 1]) u.value = 0;
    }
  });

  return <group ref={group} />;
}
