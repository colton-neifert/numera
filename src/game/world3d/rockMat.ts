// Run 158 BRIEF19_TERRAIN: shared helpers for the big rock landforms (ring ridge, border range, far peaks).
// - smoothByPosition: soft normals across gentle facets while hard ledges (crease > ~50 degrees) stay crisp, so a
//   ridge reads as a connected landform with shelves, not a pile of flat triangles.
// - rockDetailMaterial: the vertex-coloured Lambert they already used, plus a triplanar tiling rock texture by world
//   position (no UVs needed), so faces have grain, blotches and seams instead of one flat tone. Matte, no shine.
import * as THREE from "three";
import { canyonTex } from "./canyonWall";
import { shadeFillPatch } from "./mats";
import { live } from "./live";

export function smoothByPosition(geo: THREE.BufferGeometry, creaseDeg = 50) {
  const pos = geo.getAttribute("position");
  const n = pos.count;
  const face = new Float32Array(n * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    const nn = b.sub(a).cross(c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) face.set([nn.x, nn.y, nn.z], (i + k) * 3);
  }
  const key = (i: number) => `${Math.round(pos.getX(i) * 20)},${Math.round(pos.getY(i) * 20)},${Math.round(pos.getZ(i) * 20)}`;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const k = key(i);
    const g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  }
  const cos = Math.cos((creaseDeg * Math.PI) / 180);
  const out = new Float32Array(n * 3);
  for (const ids of groups.values()) {
    for (const i of ids) {
      let x = 0, y = 0, z = 0;
      const fx = face[i * 3]!, fy = face[i * 3 + 1]!, fz = face[i * 3 + 2]!;
      for (const j of ids) {
        const gx = face[j * 3]!, gy = face[j * 3 + 1]!, gz = face[j * 3 + 2]!;
        if (fx * gx + fy * gy + fz * gz >= cos) {
          x += gx;
          y += gy;
          z += gz;
        }
      }
      const l = Math.hypot(x, y, z) || 1;
      out[i * 3] = x / l;
      out[i * 3 + 1] = y / l;
      out[i * 3 + 2] = z / l;
    }
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return geo;
}

/**
 * Look pass 3 CLIFFS: crisp layered rock shared by every rock material. Replaces the old single low-res stretched
 * texture + big green moss smudges with: tight triplanar grain (two scales, sharp blend), strata (warped horizontal
 * layers, each with its own tone, dark bedding lines and lit lips), vertical joints that break layer to layer, and
 * moss ONLY on up-facing tops. Expects vRockW / vRockN / uRockTex / uRockScale / uRockK.
 */
let grainTex: THREE.CanvasTexture | null = null;
/** Look pass 3: a tiling stone-grain texture (multi-octave noise, speckle and pits; no iso-line crevices, which read
 *  as wood-grain rings once tiled small). Multiplies the rock colour; the strata/joints come from the shader. */
function rockGrainTex() {
  if (grainTex || typeof document === "undefined") return grainTex ?? canyonTex();
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const img = g.createImageData(S, S);
  const hh = (i: number, j: number, s: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const vn = (x: number, y: number, p: number, s: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const h = (i: number, j: number) => hh(((i % p) + p) % p, ((j % p) + p) % p, s);
    const a = h(xi, yi), b = h(xi + 1, yi), cc = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * ux + (cc - a) * uy + (a - b - cc + d) * ux * uy;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let n = vn(u * 4, v * 4, 4, 1) * 0.34 + vn(u * 8, v * 8, 8, 2) * 0.26 + vn(u * 16, v * 16, 16, 3) * 0.18;
      n += vn(u * 32, v * 32, 32, 4) * 0.13 + vn(u * 64, v * 64, 64, 5) * 0.09;
      const speck = hh(x, y, 9) > 0.93 ? -0.12 : hh(x, y, 11) > 0.95 ? 0.08 : 0;
      const pit = Math.max(0, vn(u * 24, v * 24, 24, 7) - 0.78) * 1.4;
      const val = Math.min(1.08, Math.max(0.45, 0.78 + (n - 0.5) * 0.55 + speck - pit));
      const k = (y * S + x) * 4;
      img.data[k] = Math.min(255, val * 236);
      img.data[k + 1] = Math.min(255, val * 232);
      img.data[k + 2] = Math.min(255, val * 226);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  grainTex = t;
  return t;
}

/**
 * Look pass 3g (cliff feet): a camera-centred ground-height patch (256 m at 2 m, built a few rows a frame by
 * RockFootClock), so High rock can go damp, mossy and grassy where it meets the ground. Half-float, linear.
 */
export const FOOT_N = 128;
export const footU = {
  uFootTex: { value: null as THREE.DataTexture | null },
  /** x0, z0, size */
  uFootO: { value: new THREE.Vector3(0, 0, 256) },
  uFootOn: { value: 0 },
};
const FOOT_HEAD = /* glsl */ `
uniform sampler2D uFootTex; uniform vec3 uFootO; uniform float uFootOn;
`;
const ROCK_HEAD = /* glsl */ `
float rkH(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float rkH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 rkH3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453); }
float rkN(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rkH2(i), rkH2(i + vec2(1.0, 0.0)), f.x), mix(rkH2(i + vec2(0.0, 1.0)), rkH2(i + vec2(1.0, 1.0)), f.x), f.y); }
// 3-D cells: x = F1, y = F2, z = cell id hash. Each cell is one fractured block face.
vec3 rkCell(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p);
  float f1 = 8.0, f2 = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = rkH3(i + g);
    vec3 r = g + o - f;
    float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; id = o.x + o.y * 7.0 + o.z * 13.0; } else if (d < f2) { f2 = d; }
  }
  return vec3(sqrt(f1), sqrt(f2), fract(id));
}
// set in the colour pass, used by the normal pass: this block's fracture-plane tilt (world space) and strength
vec3 rkTilt = vec3(0.0); float rkTiltK = 0.0;
`;
/**
 * Look pass 3b CLIFFS: real stone. Blocky fracture faces from 3-D cells (squashed so blocks are wider than tall),
 * each block its own grey / tan tone and a slight facet light, dark cracks along the block edges (plus finer cracks on
 * High), low-contrast grain, green vertex tints pulled back to stone on steep faces, and moss as soft patches on tops.
 */
const ROCK_BODY = /* glsl */ `
{
  vec3 w = abs(vRockN); w = pow(w, vec3(8.0)); w /= (w.x + w.y + w.z + 1e-4);
  vec3 p = vRockW * uRockScale * 3.2;
  float g1 = dot(texture2D(uRockTex, p.zy).rgb * w.x + texture2D(uRockTex, p.xz).rgb * w.y + texture2D(uRockTex, p.xy).rgb * w.z, vec3(0.333));
  float steep = clamp(1.0 - abs(vRockN.y) * 1.25, 0.0, 1.0);
  // tops by the TRUE face slope too: tall wall triangles share their rim vertex with the flat top, so the smoothed
  // normal reads 'up' at the rim and dragged moss down the face as pale green streaks
  vec3 rkFN = normalize(cross(dFdx(vRockW), dFdy(vRockW)));
  float top = smoothstep(0.74, 0.92, vRockN.y) * smoothstep(0.8, 0.93, abs(rkFN.y));
  // bare stone everywhere: green vertex tints (old ledge moss bands / smears) go back to stone; moss below is patches
  float lumC = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  // (pale / olive tints too: anything where green leads red even slightly; those were the green smears down crag faces)
  float greenX = clamp((diffuseColor.g - max(diffuseColor.r * 0.97, diffuseColor.b)) * 16.0, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lumC * 1.12, lumC * 1.0, lumC * 0.88), greenX);
  // blocks: 3-D cells, wider than tall, warped a little so rows are not ruled
  vec3 q = vRockW * uRockCell + vec3(rkN(vRockW.xz * 0.04) * 0.7, rkN(vRockW.zy * 0.05) * 0.3, 0.0);
  vec3 c = rkCell(q);
  float edge = c.y - c.x;
  // only some block edges are open cracks (the rest are tight joints shown by the facet change alone)
  float gate = smoothstep(0.55, 0.8, rkN(vRockW.xy * 0.13 + vRockW.zx * 0.11));
  float crack = (1.0 - smoothstep(0.004, 0.026 + fwidth(edge) * 1.2, edge)) * gate;
  float tone = c.z;
  vec3 stone = mix(vec3(0.76, 0.77, 0.78), vec3(1.05, 0.96, 0.83), smoothstep(0.2, 0.8, tone));
  stone = mix(stone, vec3(0.62, 0.62, 0.64), step(0.86, fract(tone * 7.3)) * 0.55);
  // Look pass 3g (cliffs read as flat paving): broad colour drift across a face (cool grey <-> warm ochre <-> rust)
  float cv = rkN(vRockW.xz * 0.017 + vRockW.y * 0.012);
  float cv2 = rkN(vRockW.xz * 0.06 + vRockW.y * 0.05 + 11.0);
  stone *= mix(vec3(0.9, 0.94, 1.0), vec3(1.07, 0.97, 0.86), cv) * mix(vec3(1.0), vec3(1.06, 0.92, 0.82), smoothstep(0.62, 0.9, cv2) * 0.7);
  // ledges: warped strata bands (only some bands open), each with a lit lip on top and a shadowed overhang below
  float sy = vRockW.y * uRockStrataY + rkN(vRockW.xz * uRockWarp) * uRockWarpAmp + rkN(vRockW.xz * uRockWarp * 4.2) * (uRockWarpAmp * 0.147);
  float sf = fract(sy);
  // pass 5: far off, ruled bands and joint lines alias into cardboard stripes; fade them to the broad colour drift
  float rkFar = smoothstep(90.0, 320.0, distance(vRockW, cameraPosition));
  float gateS = smoothstep(uRockGateLo, uRockGateHi, rkN(vec2(floor(sy) * 3.7, floor(sy) * 1.3) + vRockW.xz * uRockGateXZ)) * steep * (1.0 - rkFar * 0.9);
  float sw = fwidth(sy);
  float seam = (1.0 - smoothstep(0.0, 0.05 + sw * 1.5, sf)) * gateS;
  float under = smoothstep(0.7, 1.0, sf) * gateS;
  float lip = (smoothstep(0.0, 0.04 + sw, sf) - smoothstep(0.06, 0.2, sf)) * gateS;
  // vertical rain stains
  float stain = smoothstep(0.58, 0.86, rkN(vec2((vRockW.x + vRockW.z) * 0.32, vRockW.y * 0.035))) * steep;
  // each block is a fracture plane: its own tilt (lit differently), set here for the normal pass
  rkTilt = rkH3(vec3(tone * 91.7, tone * 37.1, tone * 13.3)) * 2.0 - 1.0;
  rkTiltK = 0.42 * uRockK * (1.0 - top * 0.7);
  rkTilt += vec3(0.0, 2.2 * lip - 1.6 * under, 0.0);
  float facet = 0.94 + 0.12 * fract(tone * 3.7);
  #ifdef ROCK_HIGH
    vec3 c2 = rkCell(vRockW * vec3(0.55, 0.9, 0.55) + 5.3);
    float crack2 = (1.0 - smoothstep(0.006, 0.03 + fwidth(c2.y - c2.x) * 1.2, c2.y - c2.x)) * smoothstep(0.55, 0.8, rkN(vRockW.xz * 0.37 + vRockW.y * 0.2));
  #else
    float crack2 = 0.0;
  #endif
  float k = uRockK;
  vec3 d = mix(vec3(1.0), stone * facet, 0.7 * k) * mix(1.0, 0.8 + g1 * 0.34, k);
  // darker, deeper crevices: a dark core and a soft occluded halo either side
  float halo = (1.0 - smoothstep(0.0, 0.1 + fwidth(edge) * 2.0, edge)) * gate;
  halo *= 1.0 - rkFar * 0.8;
  crack *= 1.0 - rkFar * 0.8;
  d *= mix(1.0, 0.82, halo * steep * k);
  d *= mix(1.0, 0.3, crack * (0.4 + steep * 0.6) * k);
  d *= mix(1.0, 0.36, seam * k);
  d *= mix(1.0, 0.7, under * (1.0 - sf) * 3.0 * k);
  d *= mix(1.0, 1.04, lip * k); // NUM-88: soft painted ledge lip, not a thin bright line
  d *= 1.0 - 0.2 * stain * k;
  d *= mix(1.0, 0.72, crack2 * steep * k);
  // under-ledge occlusion
  d *= mix(1.0, 0.8, (1.0 - smoothstep(-0.6, -0.1, vRockN.y)) * k);
  diffuseColor.rgb *= d;
  // moss: soft patches on up-facing tops only
  float pch = smoothstep(0.42, 0.72, rkN(vRockW.xz * 0.22) * 0.65 + rkN(vRockW.xz * 1.3) * 0.35);
  float mossA = top * pch * k;
  vec3 mossC = mix(vec3(0.27, 0.37, 0.16), vec3(0.4, 0.46, 0.2), rkN(vRockW.xz * 2.7));
  diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.85 + g1 * 0.3), clamp(mossA, 0.0, 0.8));
  #ifdef ROCK_HIGH
  {
    // feet: damp dark stone, then creeping moss, then turf where the rock meets the ground (ledge tops grow moss too)
    vec2 fuv = (vRockW.xz - uFootO.xy) / uFootO.z;
    float inP = uFootOn * step(0.01, fuv.x) * step(fuv.x, 0.99) * step(0.01, fuv.y) * step(fuv.y, 0.99);
    float above = vRockW.y - texture2D(uFootTex, fuv).r;
    float fn = rkN(vRockW.xz * 0.35 + vRockW.y * 0.2);
    float footWet = inP * (1.0 - smoothstep(0.4, 3.2 + fn * 1.8, above));
    float mossF = inP * (1.0 - smoothstep(0.1, 1.1 + fn * 1.4, above)) * smoothstep(0.25, 0.6, rkN(vRockW.xz * 0.9 + vRockW.y * 0.6) * 0.7 + fn * 0.3 + 0.15);
    float turf = inP * (1.0 - smoothstep(-0.1, 0.25 + fn * 0.5, above)) * smoothstep(0.3, 0.6, rkN(vRockW.xz * 1.7 + vRockW.y * 0.9) * 0.6 + fn * 0.4 + 0.1);
    diffuseColor.rgb *= mix(1.0, 0.62, footWet * k);
    diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.62 + g1 * 0.3), clamp(mossF * 0.8 + lip * 0.25 * pch, 0.0, 0.85) * k);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.27, 0.08), turf * 0.75 * k);
  }
  #endif
}
`;
/** Normal pass: tilt the shading normal per block, so fractured faces catch the light as separate planes. */
const ROCK_NORMAL = /* glsl */ `
  normal = normalize(normal + (viewMatrix * vec4(rkTilt, 0.0)).xyz * rkTiltK);
`;

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** scale: texture repeats per metre (small = big blotches). */
export function rockDetailMaterial(
  scale = 0.09,
  strength = 1,
  land?: {
    strataY?: number;
    warp?: number;
    warpAmp?: number;
    gateXZ?: number;
    gateLo?: number;
    gateHi?: number;
    cell?: [number, number, number];
  },
) {
  // Run 177 CLIFF_SOLID: cracked ledge rock (no smear-stripe bands that read as mud paper).
  // land: optional terrace-scale strata/cells. Defaults keep the heartland ridge look.
  const strataY = land?.strataY ?? 0.36;
  const warp = land?.warp ?? 0.05;
  const warpAmp = land?.warpAmp ?? 1.7;
  const gateXZ = land?.gateXZ ?? 0.03;
  const gateLo = land?.gateLo ?? 0.22;
  const gateHi = land?.gateHi ?? 0.45;
  const cell = land?.cell ?? ([0.11, 0.24, 0.11] as [number, number, number]);
  const k = `${scale}:${strength}:cells5a:${live.quality}:${strataY}:${warp}:${warpAmp}:${gateXZ}:${gateLo}:${gateHi}:${cell.join(",")}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tex = rockGrainTex();
  // Run 509 SHADER_DEDUPE: the shader text never depends on k (every parameter is a uniform), so all variants share one program.
  m.customProgramCacheKey = () => `rock-detail-${live.quality}`;
  if (live.quality === "high") m.defines = { ROCK_HIGH: "" };
  const fill = shadeFillPatch(0.4); // Run 161 CLIFF_FILL: shaded faces keep their warm brown
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.uniforms.uRockTex = { value: tex };
    sh.uniforms.uRockScale = { value: scale };
    sh.uniforms.uRockK = { value: strength };
    sh.uniforms.uRockStrataY = { value: strataY };
    sh.uniforms.uRockWarp = { value: warp };
    sh.uniforms.uRockWarpAmp = { value: warpAmp };
    sh.uniforms.uRockGateXZ = { value: gateXZ };
    sh.uniforms.uRockGateLo = { value: gateLo };
    sh.uniforms.uRockGateHi = { value: gateHi };
    sh.uniforms.uRockCell = { value: new THREE.Vector3(cell[0], cell[1], cell[2]) };
    Object.assign(sh.uniforms, footU);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockW; varying vec3 vRockN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRockW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRockN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; uniform float uRockStrataY; uniform float uRockWarp; uniform float uRockWarpAmp; uniform float uRockGateXZ; uniform float uRockGateLo; uniform float uRockGateHi; uniform vec3 uRockCell; varying vec3 vRockW; varying vec3 vRockN;\n" + FOOT_HEAD + ROCK_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + ROCK_BODY)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + ROCK_NORMAL);
  };
  cache.set(k, m);
  return m;
}

function h3(x: number, y: number, z: number, s: number) {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453;
  return v - Math.floor(v);
}
function n3(x: number, y: number, z: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (i: number, j: number, k: number) => h3(xi + i, yi + j, zi + k, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
/**
 * Run 158 BRIEF19_TERRAIN: break up the big flat facets of a rock landform. Each triangle is split into four
 * (per level), then every vertex is pushed by a smooth 3-D noise field of its own position (two octaves), so
 * shared edges move together (no cracks) and the faces gain bulges, shelves and gullies. Vertices near the
 * ground are held in place so the foot still meets the terrain. Colours are interpolated. Non-indexed input.
 */
export function subdivideRock(geo: THREE.BufferGeometry, o: { levels?: number; amp?: number; freq?: number; ground?: (x: number, z: number) => number }) {
  // Run 496 BOOT_STALL: same maths as before, on flat Float64Arrays instead of number[] + per-vertex
  // [x,y,z] arrays and spread pushes (that version made millions of tiny arrays at boot and drove the
  // heap to ~900 MB). Float64 keeps the old double-precision midpoints, so the output is identical.
  const amp = o.amp ?? 2.5, f = o.freq ?? 0.05;
  let P: Float64Array = Float64Array.from(geo.getAttribute("position").array as Float32Array);
  const cA = geo.getAttribute("color");
  let C: Float64Array | null = cA ? Float64Array.from(cA.array as Float32Array) : null;
  const split = (A: Float64Array) => {
    const nT = Math.floor(A.length / 9);
    const out = new Float64Array(nT * 36);
    let w = 0;
    for (let t = 0; t < nT * 9; t += 9) {
      const ax = A[t]!, ay = A[t + 1]!, az = A[t + 2]!;
      const bx = A[t + 3]!, by = A[t + 4]!, bz = A[t + 5]!;
      const cx = A[t + 6]!, cy = A[t + 7]!, cz = A[t + 8]!;
      const abx = (ax + bx) / 2, aby = (ay + by) / 2, abz = (az + bz) / 2;
      const bcx = (bx + cx) / 2, bcy = (by + cy) / 2, bcz = (bz + cz) / 2;
      const cax = (cx + ax) / 2, cay = (cy + ay) / 2, caz = (cz + az) / 2;
      // a, ab, ca | ab, b, bc | ca, bc, c | ab, bc, ca
      out[w++] = ax; out[w++] = ay; out[w++] = az;
      out[w++] = abx; out[w++] = aby; out[w++] = abz;
      out[w++] = cax; out[w++] = cay; out[w++] = caz;
      out[w++] = abx; out[w++] = aby; out[w++] = abz;
      out[w++] = bx; out[w++] = by; out[w++] = bz;
      out[w++] = bcx; out[w++] = bcy; out[w++] = bcz;
      out[w++] = cax; out[w++] = cay; out[w++] = caz;
      out[w++] = bcx; out[w++] = bcy; out[w++] = bcz;
      out[w++] = cx; out[w++] = cy; out[w++] = cz;
      out[w++] = abx; out[w++] = aby; out[w++] = abz;
      out[w++] = bcx; out[w++] = bcy; out[w++] = bcz;
      out[w++] = cax; out[w++] = cay; out[w++] = caz;
    }
    return out;
  };
  for (let l = 0; l < (o.levels ?? 1); l++) {
    P = split(P);
    if (C) C = split(C);
  }
  // Non-indexed mesh: each corner shows up ~6 times. Work out the push once per distinct position
  // (the ground() call is a full heightAt and was most of the boot cost), then reuse it.
  const seen = new Map<string, number>();
  const res: number[] = [];
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!;
    const key = x + "," + y + "," + z;
    let r = seen.get(key);
    if (r === undefined) {
      r = res.length;
      seen.set(key, r);
      const k = o.ground ? Math.min(1, Math.max(0, (y - o.ground(x, z) - 1) / 10)) : 1;
      if (k <= 0) res.push(0, 0, 0, 0, 0);
      else {
        const xf = x * f, yf = y * f, zf = z * f, xg = xf * 2.7, yg = yf * 2.7, zg = zf * 2.7;
        const q = (s: number) => n3(xf, yf, zf, s) + 0.45 * n3(xg, yg, zg, s + 7);
        res.push(1, x + q(1) * amp * k, y + q(2) * amp * 0.6 * k, z + q(3) * amp * k, C ? 1 + q(4) * 0.07 : 1);
      }
    }
    if (res[r] === 0) continue;
    P[i] = res[r + 1]!;
    P[i + 1] = res[r + 2]!;
    P[i + 2] = res[r + 3]!;
    if (C) {
      const d = res[r + 4]!;
      C[i] = C[i]! * d;
      C[i + 1] = C[i + 1]! * d;
      C[i + 2] = C[i + 2]! * d;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(P), 3));
  if (C) out.setAttribute("color", new THREE.BufferAttribute(Float32Array.from(C), 3));
  geo.dispose();
  return out;
}


const solidCache = new Map<string, THREE.MeshLambertMaterial>();
/** Run 177 CLIFF_SOLID: cracked rock look for solid fill meshes (no vertex colours needed). */
export function rockSolidMaterial(color = "#8a7252", scale = 0.08, strength = 1.1) {
  const k = `${color}:${scale}:${strength}:cells5a:${live.quality}`;
  const hit = solidCache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color });
  const tex = rockGrainTex();
  m.customProgramCacheKey = () => `rock-solid-${live.quality}`;
  if (live.quality === "high") m.defines = { ROCK_HIGH: "" };
  const fill = shadeFillPatch(0.35);
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.uniforms.uRockTex = { value: tex };
    sh.uniforms.uRockScale = { value: scale };
    sh.uniforms.uRockK = { value: strength };
    sh.uniforms.uRockStrataY = { value: 0.36 };
    sh.uniforms.uRockWarp = { value: 0.05 };
    sh.uniforms.uRockWarpAmp = { value: 1.7 };
    sh.uniforms.uRockGateXZ = { value: 0.03 };
    sh.uniforms.uRockGateLo = { value: 0.22 };
    sh.uniforms.uRockGateHi = { value: 0.45 };
    sh.uniforms.uRockCell = { value: new THREE.Vector3(0.11, 0.24, 0.11) };
    Object.assign(sh.uniforms, footU);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockW; varying vec3 vRockN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRockW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRockN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; uniform float uRockStrataY; uniform float uRockWarp; uniform float uRockWarpAmp; uniform float uRockGateXZ; uniform float uRockGateLo; uniform float uRockGateHi; uniform vec3 uRockCell; varying vec3 vRockW; varying vec3 vRockN;\n" + FOOT_HEAD + ROCK_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + ROCK_BODY)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + ROCK_NORMAL);
  };
  solidCache.set(k, m);
  return m;
}

const fieldCache = new Map<string, THREE.MeshLambertMaterial>();
/**
 * Field boulders only. The shared cliff shader uses a ~10 m cell size and a high-quality
 * foot turf mix, which turns a 1–2 m rock into a soft green blob. This one is grey-brown
 * stone at boulder scale: grain, cracks, chips, darker crevices, lighter tops, lichen
 * flecks, and a thin mixed-green moss on up-facing faces (no turf wash, no pad mesh).
 */
const FIELD_ROCK_BODY = /* glsl */ `
{
  vec3 N = normalize(vRockN);
  vec3 w = abs(N); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
  vec3 p = vRockW * 1.85;
  float g1 = dot(texture2D(uRockTex, p.zy).rgb * w.x + texture2D(uRockTex, p.xz).rgb * w.y + texture2D(uRockTex, p.xy).rgb * w.z, vec3(0.333));
  vec3 c = rkCell(vRockW * vec3(0.95, 1.35, 0.95) + 2.1);
  float edge = c.y - c.x;
  // Only some joints open into cracks; the rest stay as a soft crevice so the rock is not a cracked mud ball.
  float gate = smoothstep(0.64, 0.9, rkN(vRockW.xy * 0.85 + vRockW.zx * 0.7));
  float crack = (1.0 - smoothstep(0.006, 0.025 + fwidth(edge) * 0.65, edge)) * gate;
  float joint = 1.0 - smoothstep(0.0, 0.09 + fwidth(edge) * 2.0, edge);
  vec3 c2 = rkCell(vRockW * 2.6 + 8.4);
  float chip = (1.0 - smoothstep(0.012, 0.055 + fwidth(c2.y - c2.x), c2.y - c2.x)) * smoothstep(0.7, 0.92, rkN(vRockW.xz * 2.2 + 4.0));
  // Grey-brown stone, never a green wash. Each fracture face keeps its own warm/cool tone.
  vec3 stone = mix(vec3(0.70, 0.68, 0.63), vec3(0.91, 0.87, 0.78), fract(c.z * 3.1));
  float bedding = vRockW.y * 2.15 + rkN(vRockW.xz * 0.65) * 1.5 + rkN(vRockW.zy * 1.7) * 0.25;
  float layerTone = rkH(floor(bedding) + 4.0);
  stone *= mix(vec3(0.83, 0.84, 0.85), vec3(1.08, 1.01, 0.91), layerTone);
  float seam = 1.0 - smoothstep(0.015, 0.07 + fwidth(bedding), abs(fract(bedding) - 0.5));
  stone *= 1.0 - 0.20 * seam * (1.0 - smoothstep(0.55, 0.9, abs(N.y))) * smoothstep(0.3, 0.65, rkN(vRockW.xz * 0.9 + 6.0));
  stone = mix(stone, vec3(0.58, 0.56, 0.52), step(0.78, fract(c.z * 5.7)) * 0.55);
  stone *= 0.82 + g1 * 0.32;
  float up = smoothstep(0.15, 0.95, N.y);
  // Darker sides and a seated base; lighter top faces catch the sky.
  stone *= mix(0.74, 1.16, up);
  stone += vec3(0.05, 0.055, 0.07) * pow(up, 2.0);
  stone *= mix(1.0, 0.86, joint);
  stone *= mix(1.0, 0.60, crack);
  stone *= mix(1.0, 0.7, chip * (1.0 - crack));
  // Pale lichen flecks, not a green veil.
  float lich = smoothstep(0.86, 0.96, rkN(vRockW.xz * 7.6 + vRockW.y * 3.2));
  stone = mix(stone, vec3(0.62, 0.63, 0.48), lich * 0.45 * (0.35 + up * 0.65));
  // Thin conforming moss on tops: mixed greens, yellow and dark spots, soft edges. Keep it a veil, not a stain.
  float top = smoothstep(0.50, 0.90, N.y);
  float mossMask = top * smoothstep(0.43, 0.72, rkN(vRockW.xz * 1.9) * 0.6 + rkN(vRockW.xz * 5.2) * 0.4);
  mossMask *= 0.76;
  vec3 mossC = mix(vec3(0.30, 0.38, 0.18), vec3(0.42, 0.46, 0.20), rkN(vRockW.xz * 8.2));
  mossC = mix(mossC, vec3(0.20, 0.26, 0.12), smoothstep(0.74, 0.94, rkN(vRockW.xz * 11.0 + 3.0)));
  mossC = mix(mossC, vec3(0.48, 0.50, 0.24), smoothstep(0.8, 0.96, rkN(vRockW.xz * 9.0 - 2.0)) * 0.4);
  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(1.08, 1.02, 0.90), 0.62);
  diffuseColor.rgb *= stone;
  diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.88 + g1 * 0.18), mossMask);
}
`;

export function fieldRockMaterial(color = "#8a8478") {
  const k = `field:${color}`;
  const hit = fieldCache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color });
  const tex = rockGrainTex();
  m.customProgramCacheKey = () => "field-rock-num179";
  const fill = shadeFillPatch(0.16);
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.uniforms.uRockTex = { value: tex };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockW; varying vec3 vRockN;")
      .replace("#include <worldpos_vertex>", ["#include <worldpos_vertex>",
        "{ vec4 rockP = vec4(transformed, 1.0); vec3 rockNn = objectNormal;",
        "#ifdef USE_INSTANCING",
        "rockP = instanceMatrix * rockP; rockNn = mat3(instanceMatrix) * rockNn;",
        "#endif",
        "vRockW = (modelMatrix * rockP).xyz; vRockN = normalize(mat3(modelMatrix) * rockNn); }",
      ].join("\n"));
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; varying vec3 vRockW; varying vec3 vRockN;\n" + ROCK_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FIELD_ROCK_BODY);
  };
  fieldCache.set(k, m);
  return m;
}

const rockCache = new Map<string, THREE.BufferGeometry>();
export const ROCK_BOTTOM = -0.48;
/**
 * NUM-179: shared chunky boulder. Broad sides, uneven ridges, broken flat faces and narrow fissures.
 * The underside is a closed, completely flat face, so lifted rocks remain whole.
 */
export function rockGeo(r = 1, v?: number) {
  const variant = v ?? Math.floor(Math.abs(Math.sin(r * 91.7) * 1000)) % 6;
  const key = r.toFixed(3) + ":" + variant;
  const hit = rockCache.get(key);
  if (hit) return hit;
  const base = new THREE.IcosahedronGeometry(1, r >= 0.75 ? 3 : 2);
  const g = base.index ? base.toNonIndexed() : base;
  if (g !== base) base.dispose();
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const s = variant * 13.37 + 3;
  const planes: { n: THREE.Vector3; d: number }[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + h3(k, s, 1, 2) * 0.65;
    const b = k === 6 ? 1.35 : (h3(k, s, 2, 3) - 0.15) * 0.8;
    planes.push({ n: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), d: k === 6 ? 0.86 : 0.74 + h3(k, s, 3, 4) * 0.14 });
  }
  const t = new THREE.Vector3();
  const done = new Map<string, [number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    t.fromBufferAttribute(p, i).normalize();
    const vk = Math.round(t.x * 1e5) + "," + Math.round(t.y * 1e5) + "," + Math.round(t.z * 1e5);
    let out = done.get(vk);
    if (!out) {
      const u = t.clone();
      const a = Math.atan2(u.z, u.x);
      let rad: number, y: number;
      if (u.y <= -0.6) {
        rad = 0.86 * Math.sqrt(Math.max(0, (u.y + 1) / 0.4));
        y = ROCK_BOTTOM;
      } else if (u.y < -0.35) {
        const f = (u.y + 0.6) / 0.25;
        rad = 0.86 + 0.10 * f;
        y = ROCK_BOTTOM + (-0.30 - ROCK_BOTTOM) * f;
      } else if (u.y < 0.15) {
        const f = (u.y + 0.35) / 0.5;
        rad = 0.96 - 0.06 * f;
        y = -0.30 + 0.43 * f;
      } else {
        const f = (u.y - 0.15) / 0.85;
        rad = 0.90 * Math.sqrt(Math.max(0, 1 - Math.pow(f, 1.65)));
        y = 0.13 + 0.78 * f;
      }
      const outline = 1 + 0.09 * Math.sin(3 * a + s) + 0.055 * Math.sin(5 * a + s * 0.7) + 0.06 * Math.cos(2 * a - 0.4);
      const upper = THREE.MathUtils.smoothstep(u.y, -0.6, -0.25);
      const lumps = 0.09 * n3(u.x * 1.5 + s, u.y * 1.5, u.z * 1.5, 5);
      const ridge = 1 - Math.abs(n3(u.x * 3.1, u.y * 2.0 + s, u.z * 3.1, 9));
      const fissure = Math.abs(n3(u.x * 2.6 + s * 0.3, u.y * 1.1, u.z * 2.6, 13));
      const groove = (1 - THREE.MathUtils.smoothstep(fissure, 0.025, 0.12)) * 0.07;
      const k = 1 + lumps + upper * (0.045 * ridge * ridge * ridge - groove);
      t.set(Math.cos(a) * rad * outline * k, y, Math.sin(a) * rad * outline * k);
      if (u.y > -0.6) {
        t.y += upper * (0.055 * n3(u.x * 2.4, s, u.z * 2.4, 17) - groove * 0.45);
        for (const pl of planes) {
          const d = t.dot(pl.n);
          if (d > pl.d) t.addScaledVector(pl.n, pl.d - d);
        }
        if (t.y < ROCK_BOTTOM) t.y = ROCK_BOTTOM;
      }
      out = [t.x, t.y, t.z];
      done.set(vk, out);
    }
    p.setXYZ(i, out[0], out[1], out[2]);
  }
  smoothByPosition(g, 42);
  g.scale(r, r, r);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  rockCache.set(key, g);
  return g;
}
