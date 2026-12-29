import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { splitCoop } from "../splitCoop";
import { sfx } from "../../audio";
import { spawnClippings } from "../longGrass";
import { grassBurns } from "../grassBurnUniform";
import { atmo, gfxLevel } from "./atmo";
import { grassBlock, landMul, rockOcc, sampleGrass, sampleH, seeded, vnoise } from "./grid";
import { hideoutFootprint } from "../pipHideout";
import { wildflowerPlantGeo } from "../wildflowers";
import { GroundScatter } from "./scatter";
import { GROUND, NIGHT_DESAT, NIGHT_DESAT_GLSL, groundShade, turfColor, turfTint, turfWarm, turfDry } from "./palette";
import { treeSolids } from "../field";
import { BLADE_HEIGHT_K, BLADE_WIDTH_K_PREV, BLADE_WIDTH_THIN, GRASS_DENSITY_K, GRASS_TRIM, applyDarkPatch } from "../grassFoliage105";

/** NUM-105 follow-up (Kal t1786u "thinner"): 0.64 x 0.70 = 0.448 of the original blade width. */
const BLADE_WIDTH_K = BLADE_WIDTH_K_PREV * BLADE_WIDTH_THIN;
import { MeadowFoliage105 } from "../meadowFoliage105";
import { makeWetPlantMaterial } from "../wetPlants";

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
  // NUM-105 (Kal t1772u/t1777u): shorter + thinner blades (BLADE_HEIGHT_K / BLADE_WIDTH_K of the old sizes).
  { id: "a", tile: 12, radius: 36, density: 16 * GRASS_DENSITY_K.high, fadeIn: [-2, -1], fadeOut: [26, 36], blades: 6, width: 0.045 * BLADE_WIDTH_K, height: 0.44 * BLADE_HEIGHT_K, spread: 0.13, segs: 3 },
  { id: "b", tile: 20, radius: 80, density: 3.0 * GRASS_DENSITY_K.high, fadeIn: [22, 30], fadeOut: [62, 80], blades: 8, width: 0.075 * BLADE_WIDTH_K, height: 0.52 * BLADE_HEIGHT_K, spread: 0.24, segs: 2 },
  { id: "c", tile: 24, radius: 115, density: 0.9 * GRASS_DENSITY_K.high, fadeIn: [56, 68], fadeOut: [92, 115], blades: 9, width: 0.12 * BLADE_WIDTH_K, height: 0.6 * BLADE_HEIGHT_K, spread: 0.42, segs: 1 },
  { id: "f", tile: 20, radius: 50, density: 0.06, fadeIn: [-2, -1], fadeOut: [38, 50], blades: 1, width: 0.16, height: 0.5, spread: 0, segs: 1, flower: true },
];

/** iPad / software path: the same look with fewer, slightly wider blades and shorter reach. */
const TIERS_LOW: Tier[] = [
  { id: "a", tile: 14, radius: 18, density: 9 * GRASS_DENSITY_K.low, fadeIn: [-2, -1], fadeOut: [13, 18], blades: 5, width: 0.055 * BLADE_WIDTH_K, height: 0.38 * BLADE_HEIGHT_K, spread: 0.13, segs: 2 },
  { id: "b", tile: 20, radius: 34, density: 1.4 * GRASS_DENSITY_K.low, fadeIn: [11, 16], fadeOut: [26, 34], blades: 6, width: 0.085 * BLADE_WIDTH_K, height: 0.46 * BLADE_HEIGHT_K, spread: 0.22, segs: 1 },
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

/** Meadow wildflower in the grass: thin curved stem, 5 teardrop petals, leaves, a raised yellow centre. */
function flowerGeo() {
  return wildflowerPlantGeo("pink", 0);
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
  m.customProgramCacheKey = () => `lush-grass-374-${t.flower ? 1 : 0}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, {
      uBurns: { value: grassBurns }, // Run 330 GRASS_FIRE: charred patches (x, z, r, black)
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
        uniform float uTime; uniform vec3 uHero; uniform vec2 uFadeIn; uniform vec2 uFadeOut; uniform vec4 uCuts[${MAX_CUTS}]; uniform vec4 uBurns[8]; varying float vLushBurn;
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
        // Sword cuts: NUM-105 (Kal t1773u) a small neat trim, not a mown bald circle; grows back.
        float cut = 0.0;
        float trim = 0.0;
        for (int i = 0; i < ${MAX_CUTS}; i++) {
          vec4 c = uCuts[i];
          cut = max(cut, c.w * (1.0 - smoothstep(c.z * 0.75, c.z, distance(aOffset.xz, c.xy))));
        }
        // Run 330 GRASS_FIRE: burned patches are short black stubble until they grow back.
        float burn = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 b = uBurns[i];
          burn = max(burn, b.w * (1.0 - smoothstep(b.z * 0.8, b.z + 0.4, distance(aOffset.xz, b.xy))));
        }
        vLushBurn = burn;
        trim = cut;
        cut = max(cut, burn);
        float grow = aParams.y * fade;
        lp.xz *= grow * (1.0 - burn * 0.35) * (1.0 - trim * ${GRASS_TRIM.narrow.toFixed(3)});
        lp.y *= grow * (1.0 - burn * 0.8) * (1.0 - trim * ${GRASS_TRIM.shorten.toFixed(3)});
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
        varying float vLushH; varying float vLushRnd; varying vec3 vLushRoot; varying vec3 vLushWorld; varying float vLushPart; varying float vLushWarm; varying float vLushBurn;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Run 374: tips follow the same dry/lush field as the turf (vLushWarm now holds dryness).
        vec3 lushTipCol = mix(uTip, uDry, smoothstep(0.25, 0.9, vLushWarm) * 0.55);
        lushTipCol = mix(vLushRoot * 1.35, lushTipCol, 0.5);
        // NUM-105: brighter, fresher lush tips (was 0.34, 0.52, 0.28).
        lushTipCol = mix(lushTipCol, vec3(0.46, 0.72, 0.26), (1.0 - smoothstep(0.08, 0.42, vLushWarm)) * 0.4);
        lushTipCol = mix(lushTipCol, vec3(0.78, 0.70, 0.42), smoothstep(0.45, 0.9, vLushWarm) * 0.28);
        // Look pass 2: dark, shaded roots rising to lit tips (blades come out of the ground, not sit on it).
        // NUM-105: roots a touch less dark so the shorter lawn reads bright and neat.
        vec3 lushCol = mix(vLushRoot * 0.78, lushTipCol, smoothstep(0.0, 0.85, vLushH));
        // Soft value jitter only, so a lawn is not one flat sheet and not a random-colour patchwork.
        lushCol *= 0.9 + vLushRnd * 0.18;
        #if LUSH_FLOWER == 1
          vec3 stem = mix(vec3(0.30, 0.52, 0.16), vec3(0.42, 0.64, 0.20), clamp(vLushH, 0.0, 1.0));
          vec3 leaf = mix(vec3(0.28, 0.48, 0.14), vec3(0.46, 0.62, 0.18), clamp(vLushH, 0.0, 1.0));
          vec3 petal;
          vec3 heart = vec3(0.94, 0.76, 0.18);
          if (vLushRnd < 0.28) petal = mix(vec3(0.90, 0.85, 0.74), vec3(1.0, 0.98, 0.94), vLushH);
          else if (vLushRnd < 0.5) petal = mix(vec3(0.86, 0.60, 0.08), vec3(1.0, 0.91, 0.28), vLushH);
          else if (vLushRnd < 0.7) petal = mix(vec3(0.75, 0.30, 0.42), vec3(0.96, 0.69, 0.78), vLushH);
          else if (vLushRnd < 0.85) petal = mix(vec3(0.35, 0.22, 0.58), vec3(0.78, 0.62, 0.91), vLushH);
          else petal = mix(vec3(0.16, 0.36, 0.66), vec3(0.42, 0.66, 0.94), vLushH);
          lushCol = vLushPart < 0.5 ? stem : (vLushPart < 1.5 ? petal : (vLushPart < 2.5 ? heart : leaf));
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
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.04, 0.035), vLushBurn);`,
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
  if (t.flower) {
    makeWetPlantMaterial(m, "lush");
  }
  return m;
}

type Tile = { mesh: THREE.Mesh; tx: number; tz: number; tier: Tier };

const _col = new THREE.Color();
const _mul: [number, number, number] = [1, 1, 1];
const _pc = { r: 0, g: 0, b: 0 };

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
      // NUM-105 follow-up: open lawn is covered almost evenly (was 0.72 + 0.28), so fewer thin gaps.
      m *= 0.9 + inPatch * 0.1;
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
    // aParams.z carries dryness (0 lush … 1 dry) so tips stay in the same field as the turf.
    par[n * 4 + 2] = turfDry(x, z, y);
    par[n * 4 + 3] = rnd();
    turfTint(x, z, turfColor(groundShade(x, z), _col), y);
    _pc.r = _col.r; _pc.g = _col.g; _pc.b = _col.b;
    landMul(x, z, _mul);
    // Soft value only — colour variation lives in turfTint (place, not each clump at random).
    const dim = 0.96 + vnoise(x * 0.18 + 11, z * 0.18 - 5) * 0.08;
    // NUM-105: richer, slightly darker green patches round trees and in meadow/woodland spots (per instance).
    applyDarkPatch(x, z, _pc, treeSolids);
    root[n * 3] = Math.min(1, _pc.r * _mul[0] * dim);
    root[n * 3 + 1] = Math.min(1, _pc.g * _mul[1] * dim);
    root[n * 3 + 2] = Math.min(1, _pc.b * _mul[2] * dim);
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
  return (
    <>
      <LushGrassField low={gfxLevel(gl) !== "high"} />
      <GroundScatter />
      {/* NUM-105: leafy stem-and-side-leaf clusters + scattered wildflower drifts. */}
      <MeadowFoliage105 />
    </>
  );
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
    // shotCam is also set during the dragon intro cine; keep the per-frame budget short then so
    // the scan cannot hitch the cutscene. The 400 ms budget is only for still QA cameras.
    while (performance.now() - t0 < (live.shotCam && !live.cine ? 400 : low ? 1.2 : 2.5)) {
      if (!R.cur) {
        const m = R.queue.shift();
        if (!m) break;
        m.updateWorldMatrix(true, false);
        R.cur = { m, t: 0, hit: false };
      }
      const { m } = R.cur;
      const pos = m.geometry?.getAttribute("position");
      const idx = m.geometry?.index;
      // Some rock-tagged meshes have no position (disposed geo, or a helper mesh). Skip them or
      // this useFrame throws "reading 'count'" every tick for the rest of the cine.
      if (!pos) {
        R.cur = null;
        continue;
      }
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

    // Sword swings trim a small neat bit (NUM-105 + NUM-114 P2 sword); it grows back over a minute.
    const activeSlash = live.slash ?? splitCoop.p2Slash;
    if (activeSlash && activeSlash !== lastSlash.current) {
      // Run 94: slash is renewed every frame of a swing; the bits, sound and prize roll happen once per swing.
      const fresh = lastSlash.current === null;
      lastSlash.current = activeSlash;
      cuts.current.push({ x: activeSlash.x, z: activeSlash.z, t: 1 });
      if (cuts.current.length > MAX_CUTS) cuts.current.shift();
      live.cutN += 1;
      const { x: sx, z: sz } = activeSlash;
      if (fresh && !live.house && !live.dungeon && sampleGrass(sx, sz) * grassBlock(sx, sz) > 0.35) {
        spawnClippings(sx, sampleH(sx, sz) + 0.25, sz, GRASS_TRIM.clippings);
        sfx.material("grass");
        // Run 554A (Kal t1604u): mowing grass never drops coins or gems, only clippings.
      }
    }
    if (!activeSlash) lastSlash.current = null;
    for (const c of cuts.current) c.t = Math.max(0, c.t - dt / 70);
    cuts.current = cuts.current.filter((c) => c.t > 0);
    uniforms.uCuts.value.forEach((v, i) => {
      const c = cuts.current[i];
      if (c) v.set(c.x, c.z, GRASS_TRIM.radius, Math.min(1, c.t * 4));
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
