import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { sfx } from "../../audio";
import { spawnClippings } from "../longGrass";
import { atmo, gfxLevel } from "./atmo";
import { grassBlock, landMul, rockOcc, sampleGrass, sampleH, seeded, vnoise } from "./grid";
import { hideoutFootprint } from "../pipHideout";
import { GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL, groundShade, turfColor, turfTint, turfWarm } from "./palette";

/**
 * Key-art grass: real blades, everywhere you look.
 *
 * Three tiers of instanced clumps on camera-centred tiles — fine blades underfoot, broader clumps in the
 * mid field, big soft tufts far out. Each tier scales itself to nothing at the edge of its band in the
 * vertex shader, so tiles can pop in and out without a visible seam. Blades take their root colour from
 * the same palette + noise as the ground, so they melt into the turf instead of sitting on it.
 */

type Tier = {
  id: string;
  tile: number;
  radius: number;
  density: number;
  fadeIn: [number, number];
  fadeOut: [number, number];
  blades: number;
  width: number;
  height: number;
  spread: number;
  segs: number;
  flower?: boolean;
};

/**
 * Look pass 2 (Payton: "grass like real grass, actually coming out of the ground"). This overrides the Run 177
 * GRASS_BASE rule (blades only at bases): dense thin blades now cover open ground, in two bands that fade by
 * distance (a near band of fine blades, a mid band of fuller clumps), with a density cap per tier.
 * High = desktop (Payton's Mac), Low = iPad / software. atmo.grass (frame governor) still trims both.
 */
// Look pass 3f (Payton on the Mac: "I can't see the grass 5 feet from the character"): High reaches ~110 m from the
// camera in three overlapping bands (dense fine blades near, full clumps mid, broad tufts far), each fading into the
// next and the last into the grass-coloured ground, so there is no ring edge.
const TIERS_HIGH: Tier[] = [
  { id: "a", tile: 12, radius: 36, density: 16, fadeIn: [-2, -1], fadeOut: [26, 36], blades: 6, width: 0.045, height: 0.44, spread: 0.13, segs: 3 },
  { id: "b", tile: 20, radius: 80, density: 3.0, fadeIn: [22, 30], fadeOut: [62, 80], blades: 8, width: 0.075, height: 0.52, spread: 0.24, segs: 2 },
  { id: "c", tile: 24, radius: 115, density: 0.9, fadeIn: [56, 68], fadeOut: [92, 115], blades: 9, width: 0.12, height: 0.6, spread: 0.42, segs: 1 },
  { id: "f", tile: 20, radius: 50, density: 0.06, fadeIn: [-2, -1], fadeOut: [38, 50], blades: 1, width: 0.16, height: 0.5, spread: 0, segs: 1, flower: true },
];

/** iPad / software path: the same look with fewer, slightly wider blades and shorter reach. */
const TIERS_LOW: Tier[] = [
  { id: "a", tile: 14, radius: 18, density: 9, fadeIn: [-2, -1], fadeOut: [13, 18], blades: 5, width: 0.055, height: 0.38, spread: 0.13, segs: 2 },
  { id: "b", tile: 20, radius: 34, density: 1.4, fadeIn: [11, 16], fadeOut: [26, 34], blades: 6, width: 0.085, height: 0.46, spread: 0.22, segs: 1 },
  { id: "f", tile: 18, radius: 22, density: 0.05, fadeIn: [-2, -1], fadeOut: [15, 22], blades: 1, width: 0.16, height: 0.5, spread: 0, segs: 1, flower: true },
];

/** A clump of tapered, forward-curving blades. uv.y = height along the blade. */
function clumpGeo(t: Tier) {
  const rnd = seeded(t.blades * 97 + Math.round(t.width * 1000));
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let b = 0; b < t.blades; b++) {
    const a = (b / t.blades) * Math.PI * 2 + rnd() * 1.2;
    const r = b === 0 ? 0 : t.spread * (0.45 + rnd() * 0.55);
    const ox = Math.cos(a) * r;
    const oz = Math.sin(a) * r;
    const yaw = rnd() * Math.PI * 2;
    const h = t.height * (0.7 + rnd() * 0.6);
    const w = t.width * (0.8 + rnd() * 0.4);
    const lean = (0.28 + rnd() * 0.5) * h;
    const sway = (rnd() - 0.5) * 0.4 * h;
    const cx = Math.cos(yaw);
    const sx = Math.sin(yaw);
    const base = pos.length / 3;
    const rows = t.segs;
    for (let k = 0; k <= rows; k++) {
      const u = k / (rows + 1);
      // Wider mid, sharper tip, a slight S-bend so blades don't read as stiff plastic strips.
      const ww = w * (1 - u * u * 0.85);
      const fwd = lean * (u * u * 0.7 + u * u * u * 0.3);
      const sideBend = sway * Math.sin(u * Math.PI);
      for (const side of [-1, 1]) {
        const lx = side * ww * 0.5;
        pos.push(ox + lx * cx + fwd * sx + sideBend * cx, h * u, oz - lx * sx + fwd * cx - sideBend * sx);
        nrm.push(sx, 0.15, cx);
        uv.push(side * 0.5 + 0.5, u);
      }
    }
    pos.push(ox + lean * sx + sway * 0.15 * cx, h, oz + lean * cx - sway * 0.15 * sx);
    nrm.push(sx, 0, cx);
    uv.push(0.5, 1);
    for (let k = 0; k < rows; k++) {
      const i0 = base + k * 2;
      idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    const top = base + rows * 2;
    idx.push(top, top + 1, top + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Little meadow wildflower: thin stem, five shaped cupped petals, a raised centre. uv.x tags the part. */
function flowerGeo() {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const h = 1;
  const push = (x: number, y: number, z: number, part: number, t: number) => {
    pos.push(x, y, z);
    uv.push(part, t);
  };
  // stem (crossed quads), part = 0
  for (const yaw of [0, Math.PI / 2]) {
    const c = Math.cos(yaw) * 0.012;
    const s = Math.sin(yaw) * 0.012;
    const b = pos.length / 3;
    push(-c, 0, -s, 0, 0);
    push(c, 0, s, 0, 0);
    push(-c * 0.55, h, -s * 0.55, 0, 0.92);
    push(c * 0.55, h, s * 0.55, 0, 0.92);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  // two small sepals under the head, still part 0 (green)
  for (const [yaw, len] of [[0.7, 0.07], [3.5, 0.06]] as const) {
    const b = pos.length / 3;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    push(0, h - 0.04, 0, 0, 0.7);
    push(c * 0.012, h - 0.01, s * 0.012, 0, 0.8);
    push(-c * 0.012, h - 0.01, -s * 0.012, 0, 0.8);
    push(c * len, h + 0.01, s * len, 0, 1);
    idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  // five teardrop petals, cupped, soft-shaded via computed normals. part = 1
  const petals = 5;
  for (let p = 0; p < petals; p++) {
    const yaw = (p / petals) * Math.PI * 2 + 0.12;
    const len = 0.11 + (p % 2) * 0.012;
    const wid = 0.048 + (p % 3) * 0.005;
    const cup = 0.03;
    // Angle from up toward outward: a bowl of petals, so the head reads from a low camera.
    const open = 1.05;
    const rings = [
      { t: 0.08, w: 0.22 },
      { t: 0.34, w: 1 },
      { t: 0.64, w: 0.9 },
      { t: 0.86, w: 0.48 },
    ];
    const rowIdx: number[][] = [];
    const xform = (lx: number, t: number) => {
      const py = t * len;
      const pz = -(lx * lx) * cup * 18 - t * t * 0.008;
      const co = Math.cos(open), so = Math.sin(open);
      const y1 = py * co - pz * so;
      const z1 = py * so + pz * co;
      const cw = Math.cos(yaw), sw = Math.sin(yaw);
      return { x: lx * cw + z1 * sw, y: h + 0.018 + y1, z: -lx * sw + z1 * cw };
    };
    for (const r of rings) {
      const ids: number[] = [];
      for (const side of [-1, 0, 1]) {
        const q = xform(side * wid * r.w, r.t);
        ids.push(pos.length / 3);
        push(q.x, q.y, q.z, 1, r.t);
      }
      rowIdx.push(ids);
    }
    const tip = xform(0, 1);
    const tipI = pos.length / 3;
    push(tip.x, tip.y, tip.z, 1, 1);
    for (let r = 0; r < rowIdx.length - 1; r++) {
      const a = rowIdx[r]!, b = rowIdx[r + 1]!;
      idx.push(a[0]!, b[0]!, b[1]!, a[0]!, b[1]!, a[1]!);
      idx.push(a[1]!, b[1]!, b[2]!, a[1]!, b[2]!, a[2]!);
    }
    const last = rowIdx[rowIdx.length - 1]!;
    idx.push(last[0]!, tipI, last[1]!, last[1]!, tipI, last[2]!);
  }
  // centre, part = 2 — a small raised disc with a dome so it reads as pollen, not a flat lid
  {
    const b = pos.length / 3;
    const r = 0.032;
    push(0, h + 0.055, 0, 2, 1);
    const ring = 8;
    for (let k = 0; k < ring; k++) {
      const a = (k / ring) * Math.PI * 2;
      push(Math.cos(a) * r, h + 0.038, Math.sin(a) * r, 2, 0.2);
    }
    for (let k = 0; k < ring; k++) idx.push(b, b + 1 + ((k + 1) % ring), b + 1 + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

type Uniforms = {
  uTime: { value: number };
  uHero: { value: THREE.Vector3 };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uBack: { value: number };
  uCuts: { value: THREE.Vector4[] };
};

const MAX_CUTS = 12;

function grassMaterial(t: Tier, u: Uniforms) {
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  m.defines = { ...(m.defines ?? {}), LUSH_FLOWER: t.flower ? 1 : 0 };
  m.customProgramCacheKey = () => `lush-grass-${t.flower ? 1 : 0}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, {
      uFadeIn: { value: new THREE.Vector2(...t.fadeIn) },
      uFadeOut: { value: new THREE.Vector2(...t.fadeOut) },
      uTip: { value: GROUND.tip },
      uNightDesat: NIGHT_DESAT,
      uDry: { value: GROUND.dry },
    });
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aOffset; attribute vec4 aParams; attribute vec3 aRoot;
        uniform float uTime; uniform vec3 uHero; uniform vec2 uFadeIn; uniform vec2 uFadeOut; uniform vec4 uCuts[${MAX_CUTS}];
        varying float vLushH; varying float vLushRnd; varying vec3 vLushRoot; varying vec3 vLushWorld; varying float vLushPart; varying float vLushWarm;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `float lushC = cos(aParams.x); float lushS = sin(aParams.x);
        vec3 objectNormal = normalize(vec3((normal.x * lushC + normal.z * lushS) * 0.28, 1.0, (normal.z * lushC - normal.x * lushS) * 0.28));`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 lp = position;
        lp.xz = vec2(lp.x * lushC + lp.z * lushS, lp.z * lushC - lp.x * lushS);
        float hh = uv.y;
        float dcam = distance(aOffset.xz, cameraPosition.xz);
        float fade = smoothstep(uFadeIn.x, uFadeIn.y, dcam) * (1.0 - smoothstep(uFadeOut.x, uFadeOut.y, dcam));
        // Sword cuts: mown stubble that grows back.
        float cut = 0.0;
        for (int i = 0; i < ${MAX_CUTS}; i++) {
          vec4 c = uCuts[i];
          cut = max(cut, c.w * (1.0 - smoothstep(c.z * 0.75, c.z, distance(aOffset.xz, c.xy))));
        }
        float grow = aParams.y * fade;
        lp.xz *= grow * (1.0 - cut * 0.35);
        lp.y *= grow * (1.0 - cut * 0.8);
        float ph = aParams.w * 6.283;
        float gust = sin(uTime * 0.55 + aOffset.x * 0.045 + aOffset.z * 0.06) * 0.5 + 0.5;
        float flutter = sin(uTime * 2.3 + aOffset.x * 0.9 + aOffset.z * 0.7 + ph);
        float swayAmt = (0.05 + gust * 0.16) * (1.0 - cut);
        vec2 wind = vec2(0.82, 0.57) * (swayAmt * (0.6 + flutter * 0.4) + gust * 0.04);
        lp.xz += wind * hh * hh * aParams.y;
        // The hero parts the grass.
        vec2 away = aOffset.xz - uHero.xz;
        float dl = length(away);
        float push = (1.0 - smoothstep(0.25, 1.15, dl)) * step(abs(aOffset.y - uHero.y), 1.6);
        lp.xz += (away / max(dl, 0.001)) * push * 0.34 * hh;
        lp.y -= push * 0.16 * hh;
        vec3 transformed = lp + aOffset;
        // Run 222: never let blades/flowers poke through Pip's hideout floor.
        if (distance(aOffset.xz, vec2(-90.0, -145.0)) < 5.0) {
          transformed = vec3(0.0, -80.0, 0.0);
        }
        vLushH = hh; vLushRnd = aParams.w; vLushRoot = aRoot; vLushWorld = transformed; vLushPart = uv.x; vLushWarm = aParams.z;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uTip; uniform vec3 uDry; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uBack; uniform float uNightDesat;
        varying float vLushH; varying float vLushRnd; varying vec3 vLushRoot; varying vec3 vLushWorld; varying float vLushPart; varying float vLushWarm;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 lushTipCol = mix(uTip, uDry, smoothstep(0.58, 1.0, vLushRnd) * 0.72);
        lushTipCol = mix(vLushRoot * 1.55, lushTipCol, 0.55);
        // The patch tint reaches the tips: straw-gold / yellow tips in warm patches, leafy green in cool ones (not teal).
        lushTipCol = mix(lushTipCol, vec3(0.82, 0.78, 0.32), smoothstep(0.5, 0.85, vLushWarm) * 0.55);
        lushTipCol = mix(lushTipCol, vec3(0.46, 0.64, 0.28), (1.0 - smoothstep(0.15, 0.48, vLushWarm)) * 0.4);
        // Look pass 2: dark, shaded roots rising to lit tips (blades come out of the ground, not sit on it).
        vec3 lushCol = mix(vLushRoot * 0.55, lushTipCol, smoothstep(0.0, 0.85, vLushH));
        // Blade-to-blade value jitter so a lawn never reads as one flat sheet.
        lushCol *= 0.86 + vLushRnd * 0.3;
        #if LUSH_FLOWER == 1
          vec3 petal = vLushRnd < 0.45 ? vec3(0.98, 0.97, 0.92) : (vLushRnd < 0.75 ? vec3(1.0, 0.84, 0.22) : (vLushRnd < 0.9 ? vec3(0.95, 0.55, 0.62) : vec3(0.62, 0.66, 0.96)));
          vec3 heart = vLushRnd < 0.5 ? vec3(1.0, 0.8, 0.2) : vec3(0.85, 0.5, 0.12);
          // Soft base-to-tip wash on the petal so it does not read as a flat paper cutout.
          petal *= mix(0.82, 1.08, clamp(vLushH, 0.0, 1.0));
          lushCol = vLushPart < 0.5 ? mix(vLushRoot * 0.8, vLushRoot * 1.5, vLushH) : (vLushPart < 1.5 ? petal : heart);
        #endif
        diffuseColor.rgb = lushCol;
        ${NIGHT_DESAT_GLSL}
        {
          // Moonlit lift: keep blades readable and slightly green-silver, not murky black-teal.
          float lumG = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          vec3 moonGrass = mix(diffuseColor.rgb, vec3(0.34, 0.42, 0.32), 0.28);
          float lift = mix(lumG, max(lumG, 0.16), 0.85);
          moonGrass = moonGrass / max(lumG, 0.04) * lift;
          diffuseColor.rgb = mix(diffuseColor.rgb, moonGrass, uNightDesat);
        }`,
      )
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\nnormal = normalize(vNormal);`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          // Low sun through the blades: tips glow when you look toward the light.
          vec3 V = normalize(vLushWorld - cameraPosition);
          float toward = pow(max(dot(V, uSunDir), 0.0), 2.0);
          float tipMask = smoothstep(0.35, 1.0, vLushH);
          #if LUSH_FLOWER == 1
            tipMask *= 0.4;
          #endif
          totalEmissiveRadiance += diffuseColor.rgb * uSunColor * (toward * 0.22 + 0.015) * tipMask * uBack;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.45, 0.55, 0.62) * (0.07 * tipMask * uNightDesat);
        }`,
      );
  };
  return m;
}

type Tile = { mesh: THREE.Mesh; tx: number; tz: number; tier: Tier };

const _col = new THREE.Color();
const _mul: [number, number, number] = [1, 1, 1];

function cullHideoutOffsets(off: Float32Array, n: number) {
  for (let i = 0; i < n; i++) {
    if (hideoutFootprint(off[i * 3]!, off[i * 3 + 2]!)) off[i * 3 + 1] = -40;
  }
}

function buildTile(t: Tier, base: THREE.BufferGeometry, tx: number, tz: number) {
  const rnd = seeded((tx * 73856093) ^ (tz * 19349663) ^ (t.id.charCodeAt(0) * 83492791));
  const x0 = tx * t.tile;
  const z0 = tz * t.tile;
  const want = Math.round(t.tile * t.tile * t.density);
  const off = new Float32Array(want * 3);
  const par = new Float32Array(want * 4);
  const root = new Float32Array(want * 3);
  let n = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < want; i++) {
    const x = x0 + rnd() * t.tile;
    const z = z0 + rnd() * t.tile;
    const r1 = rnd();
    const r2 = rnd();
    const r3 = rnd();
    // Run 222: fully exclude grass and flowers from Pip's hideout (and under the floor).
    if (hideoutFootprint(x, z)) continue;
    let m = sampleGrass(x, z);
    if (m > 0) m *= grassBlock(x, z);
    const clump = vnoise(x * 0.22 + 3.1, z * 0.22 - 7.3);
    const inPatch = Math.max(0, Math.min(1, (clump - 0.28) / 0.35));
    const warm = turfWarm(x, z);
    if (t.flower) {
      const drift = vnoise(x * 0.045 + 40, z * 0.045 - 12);
      const sunny = Math.max(0, (warm - 0.55) * 2.6);
      m *= Math.max(Math.max(0, (drift - 0.48) * 3.2), 0.07 + sunny * 2.4) * (0.3 + inPatch * 0.7);
    } else {
      // Look pass 2: open lawn is covered; patches only vary it a little (was 0.35 + 0.65).
      m *= 0.72 + inPatch * 0.28;
    }
    if (r1 >= m) continue;
    const y = sampleH(x, z);
    off[n * 3] = x;
    off[n * 3 + 1] = y - 0.03;
    off[n * 3 + 2] = z;
    const patch = vnoise(x * 0.35 + 9, z * 0.35 + 3);
    par[n * 4] = r2 * Math.PI * 2;
    // Short at a patch's rim, tall in its heart.
    par[n * 4 + 1] = (t.flower ? 0.62 + r3 * 0.3 : (0.5 + patch * 0.45 + r3 * 0.35) * (0.6 + inPatch * 0.7)) * (0.55 + Math.min(1, m) * 0.45);
    // aParams.z carries the warm/cool patch value to the shader (tips pick it up).
    par[n * 4 + 2] = warm;
    par[n * 4 + 3] = rnd();
    turfTint(x, z, turfColor(groundShade(x, z), _col));
    landMul(x, z, _mul);
    // Payton: clump color variation — dark olive, bright yellow-green, mossy teal hints (not one flat green).
    const varN = vnoise(x * 1.7 + 11, z * 1.7 - 5);
    const tintR = varN < 0.33 ? 0.82 : varN < 0.66 ? 1.05 : 0.7;
    const tintG = varN < 0.33 ? 0.9 : varN < 0.66 ? 1.12 : 1.0;
    const tintB = varN < 0.33 ? 0.7 : varN < 0.66 ? 0.65 : 0.95;
    root[n * 3] = Math.min(1, _col.r * _mul[0] * tintR);
    root[n * 3 + 1] = Math.min(1, _col.g * _mul[1] * tintG);
    root[n * 3 + 2] = Math.min(1, _col.b * _mul[2] * tintB);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    n++;
  }
  if (n === 0) return null;
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("normal", base.getAttribute("normal"));
  g.setAttribute("uv", base.getAttribute("uv"));
  cullHideoutOffsets(off, n);
  g.setAttribute("aOffset", new THREE.InstancedBufferAttribute(off.subarray(0, n * 3), 3));
  g.setAttribute("aParams", new THREE.InstancedBufferAttribute(par.subarray(0, n * 4), 4));
  g.setAttribute("aRoot", new THREE.InstancedBufferAttribute(root.subarray(0, n * 3), 3));
  g.instanceCount = n;
  g.userData.full = n;
  const half = t.tile / 2;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + half, (minY + maxY) / 2, z0 + half), Math.hypot(half, half, (maxY - minY) / 2 + 1.5));
  return g;
}

export function LushGrass() {
  const { gl } = useThree();
  return <LushGrassField low={gfxLevel(gl) !== "high"} />;
}

function LushGrassField({ low }: { low: boolean }) {
  const group = useRef<THREE.Group>(null);
  const tiles = useRef(new Map<string, Tile | null>());
  const cuts = useRef<{ x: number; z: number; t: number }[]>([]);
  const lastSlash = useRef<unknown>(null);
  const shown = useRef(1);
  const uniforms = useMemo<Uniforms>(
    () => ({
      uTime: { value: 0 },
      uHero: { value: new THREE.Vector3() },
      uSunDir: { value: atmo.sunDir },
      uSunColor: { value: atmo.sunColor },
      uBack: { value: 1 },
      uCuts: { value: Array.from({ length: MAX_CUTS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    }),
    [],
  );
  const kit = useMemo(
    () => (low ? TIERS_LOW : TIERS_HIGH).map((t) => ({ tier: t, geo: t.flower ? flowerGeo() : clumpGeo(t), mat: grassMaterial(t, uniforms) })),
    [uniforms, low],
  );
  useEffect(
    () => () => {
      for (const k of kit) {
        k.geo.dispose();
        k.mat.dispose();
      }
      for (const t of tiles.current.values()) t?.mesh.geometry.dispose();
      tiles.current.clear();
    },
    [kit],
  );

  // Look pass 3g: find rock meshes (cliffs, boulders) and mark the ground cells their surface sits on, a few ms a
  // frame; tiles under a mesh that marked anything are rebuilt without those blades.
  const rockScan = useRef({ seen: new Set<number>(), queue: [] as THREE.Mesh[], cur: null as null | { m: THREE.Mesh; t: number; hit: boolean }, next: 0 });
  useFrame(({ scene, clock }) => {
    const R = rockScan.current;
    if (live.house || live.dungeon) return;
    if (!R.cur && !R.queue.length && clock.elapsedTime > R.next) {
      R.next = clock.elapsedTime + 2.5;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || R.seen.has(m.id)) return;
        const mat = m.material as THREE.Material;
        const key = !Array.isArray(mat) && mat?.customProgramCacheKey ? mat.customProgramCacheKey() : "";
        if (!key.startsWith("rock-")) return;
        R.seen.add(m.id);
        R.queue.push(m);
      });
    }
    const t0 = performance.now();
    const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3(), q = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    while (performance.now() - t0 < (live.shotCam ? 400 : low ? 1.2 : 2.5)) {
      if (!R.cur) {
        const m = R.queue.shift();
        if (!m) break;
        m.updateWorldMatrix(true, false);
        R.cur = { m, t: 0, hit: false };
      }
      const { m } = R.cur;
      const pos = m.geometry.getAttribute("position");
      const idx = m.geometry.index;
      const nt = idx ? idx.count / 3 : pos.count / 3;
      const end = Math.min(nt, R.cur.t + 400);
      for (let t = R.cur.t; t < end; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        pa.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
        pb.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
        pc.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
        const L = Math.max(pa.distanceTo(pb), pb.distanceTo(pc), pc.distanceTo(pa));
        const n = Math.min(40, Math.max(1, Math.ceil(L / 0.9)));
        e1.subVectors(pb, pa);
        e2.subVectors(pc, pa);
        for (let i = 0; i <= n; i++)
          for (let j = 0; i + j <= n; j++) {
            q.copy(pa).addScaledVector(e1, i / n).addScaledVector(e2, j / n);
            const above = q.y - sampleH(q.x, q.z);
            if (above > -1.2 && above < 0.8) {
              const k = `${Math.floor(q.x)},${Math.floor(q.z)}`;
              if (!rockOcc.has(k)) {
                rockOcc.add(k);
                R.cur.hit = true;
              }
            }
          }
      }
      R.cur.t = end;
      if (end < nt) continue;
      if (R.cur.hit) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
        const g = group.current;
        for (const [key, tile] of tiles.current) {
          const t = tile?.tier ?? kit.find((k) => key.startsWith(k.tier.id))?.tier;
          if (!t) continue;
          const mm = /(-?\d+),(-?\d+)$/.exec(key)!;
          const x0 = Number(mm[1]) * t.tile, z0 = Number(mm[2]) * t.tile;
          if (x0 > bb.max.x || x0 + t.tile < bb.min.x || z0 > bb.max.z || z0 + t.tile < bb.min.z) continue;
          if (tile && g) {
            g.remove(tile.mesh);
            tile.mesh.geometry.dispose();
          }
          tiles.current.delete(key);
        }
      }
      R.cur = null;
    }
  });

  useFrame(({ camera, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = !live.house && !live.dungeon && live.realm !== "crystal" && live.realm !== "treasure";
    if (!g.visible) return;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uHero.value.set(live.x, live.y, live.z);
    uniforms.uBack.value = Math.max(0, 1 - atmo.dusk * 1.3) * Math.min(1.4, atmo.sunI);

    // Sword swings mow a patch; it grows back over a minute.
    if (live.slash && live.slash !== lastSlash.current) {
      // Run 94: live.slash is renewed every frame of a swing; the bits, sound and prize roll happen once per swing.
      const fresh = lastSlash.current === null;
      lastSlash.current = live.slash;
      cuts.current.push({ x: live.slash.x, z: live.slash.z, t: 1 });
      if (cuts.current.length > MAX_CUTS) cuts.current.shift();
      live.cutN += 1;
      const { x: sx, z: sz } = live.slash;
      if (fresh && !live.house && !live.dungeon && sampleGrass(sx, sz) * grassBlock(sx, sz) > 0.35) {
        spawnClippings(sx, sampleH(sx, sz) + 0.25, sz, 7);
        sfx.material("grass");
        if (live.drops.length < 6 && Math.random() < 0.18) {
          live.drops.push({
            id: `cut-${live.playT.toFixed(3)}-${live.cutN}`,
            kind: "coin", // Run 156 HEART_HUNT (Payton): hearts only from the pink heart grass and small rocks, never from any grass
            x: sx + (Math.random() - 0.5) * 0.4,
            y: 0.3,
            z: sz + (Math.random() - 0.5) * 0.4,
            n: 1,
          });
        }
      }
    }
    if (!live.slash) lastSlash.current = null;
    for (const c of cuts.current) c.t = Math.max(0, c.t - dt / 70);
    cuts.current = cuts.current.filter((c) => c.t > 0);
    uniforms.uCuts.value.forEach((v, i) => {
      const c = cuts.current[i];
      if (c) v.set(c.x, c.z, 1.7, Math.min(1, c.t * 4));
      else v.set(0, 0, 1, 0);
    });

    // Instances are in random order, so drawing a prefix thins the field evenly.
    if (shown.current !== atmo.grass) {
      shown.current = atmo.grass;
      for (const tile of tiles.current.values()) {
        if (!tile) continue;
        const ig = tile.mesh.geometry as THREE.InstancedBufferGeometry;
        ig.instanceCount = Math.max(1, Math.floor((ig.userData.full as number) * atmo.grass));
      }
    }

    const t0 = performance.now();
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (const k of kit) {
      const t = k.tier;
      const span = Math.ceil(t.radius / t.tile);
      const ctx = Math.floor(cx / t.tile);
      const ctz = Math.floor(cz / t.tile);
      const want: { tx: number; tz: number; d: number }[] = [];
      for (let dz = -span; dz <= span; dz++) {
        for (let dx = -span; dx <= span; dx++) {
          const tx = ctx + dx;
          const tz = ctz + dz;
          // Nearest / farthest point of the tile from the camera.
          const nx = Math.max(tx * t.tile, Math.min(cx, (tx + 1) * t.tile));
          const nz = Math.max(tz * t.tile, Math.min(cz, (tz + 1) * t.tile));
          const near = Math.hypot(nx - cx, nz - cz);
          if (near > t.radius) continue;
          const fx = Math.abs(cx - (tx + 0.5) * t.tile) + t.tile / 2;
          const fz = Math.abs(cz - (tz + 0.5) * t.tile) + t.tile / 2;
          if (Math.hypot(fx, fz) < t.fadeIn[0]) continue;
          if (!tiles.current.has(`${t.id}${tx},${tz}`)) want.push({ tx, tz, d: near });
        }
      }
      want.sort((a, b) => a.d - b.d);
      let built = 0;
      for (const w of want) {
        // Always lay a couple of tiles per tier, so slow machines still fill in promptly.
        if (performance.now() - t0 > (live.shotCam ? 900 : 4) && built >= 1) break;
        built++;
        const key = `${t.id}${w.tx},${w.tz}`;
        const geo = buildTile(t, k.geo, w.tx, w.tz);
        if (!geo) {
          tiles.current.set(key, null);
          continue;
        }
        geo.instanceCount = Math.max(1, Math.floor((geo.userData.full as number) * atmo.grass));
        const mesh = new THREE.Mesh(geo, k.mat);
        mesh.matrixAutoUpdate = false;
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        g.add(mesh);
        tiles.current.set(key, { mesh, tx: w.tx, tz: w.tz, tier: t });
      }
    }
    // Retire tiles far outside their band.
    if (tiles.current.size > 0 && Math.random() < 0.1) {
      for (const [key, tile] of tiles.current) {
        const t = tile?.tier ?? kit.find((k) => key.startsWith(k.tier.id))!.tier;
        const m = /(-?\d+),(-?\d+)$/.exec(key)!;
        const tx = Number(m[1]);
        const tz = Number(m[2]);
        const d = Math.hypot((tx + 0.5) * t.tile - cx, (tz + 0.5) * t.tile - cz);
        if (d > t.radius + t.tile * 2) {
          if (tile) {
            g.remove(tile.mesh);
            tile.mesh.geometry.dispose();
          }
          tiles.current.delete(key);
        }
      }
    }
  });

  return <group ref={group} />;
}
