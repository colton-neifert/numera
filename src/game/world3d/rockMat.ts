// Run 158 BRIEF19_TERRAIN: shared helpers for the big rock landforms (ring ridge, border range, far peaks).
// - smoothByPosition: soft normals across gentle facets while hard ledges (crease > ~50 degrees) stay crisp, so a
//   ridge reads as a connected landform with shelves, not a pile of flat triangles.
// - rockDetailMaterial: the vertex-coloured Lambert they already used, plus a triplanar tiling rock texture by world
//   position (no UVs needed), so faces have grain, blotches and seams instead of one flat tone. Matte, no shine.
import * as THREE from "three";
import { canyonTex } from "./canyonWall";
import { shadeFillPatch } from "./mats";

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

const ROCK_HEAD = /* glsl */ `
float rkH(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float rkH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rkN(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rkH2(i), rkH2(i + vec2(1.0, 0.0)), f.x), mix(rkH2(i + vec2(0.0, 1.0)), rkH2(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const ROCK_BODY = /* glsl */ `
{
  vec3 w = abs(vRockN); w = pow(w, vec3(8.0)); w /= (w.x + w.y + w.z + 1e-4);
  vec3 p = vRockW * uRockScale * 3.2;
  float g1 = dot(texture2D(uRockTex, p.zy).rgb * w.x + texture2D(uRockTex, p.xz).rgb * w.y + texture2D(uRockTex, p.xy).rgb * w.z, vec3(0.333));
  vec3 p2 = p * 3.3 + 0.37;
  float g2 = dot(texture2D(uRockTex, p2.zy).rgb * w.x + texture2D(uRockTex, p2.xz).rgb * w.y + texture2D(uRockTex, p2.xy).rgb * w.z, vec3(0.333));
  float grain = g1 * 0.55 + g2 * 0.45;
  float steep = clamp(1.0 - abs(vRockN.y) * 1.25, 0.0, 1.0);
  // strata: ~2.2 m layers, gently warped so they follow the land, not ruler lines
  float warp = (rkN(vRockW.xz * 0.03) - 0.5) * 5.0 + (rkN(vRockW.xz * 0.12 + 7.0) - 0.5) * 1.2;
  // uneven layer thickness (a slow wobble in the layer rate), so it reads as rock beds, not planks
  float yy = vRockW.y + warp;
  float sy = yy * 0.2 + sin(yy * 0.13 + warp) * 0.6;
  float li = floor(sy);
  float lf = fract(sy);
  float aa = fwidth(sy) * 1.2;
  float lt = rkH(li + 0.37);
  vec3 layerC = mix(vec3(0.84, 0.82, 0.78), vec3(1.06, 1.0, 0.92), lt);
  // many beds are cool grey stone; a few warm ochre ones
  layerC = mix(layerC, vec3(0.78, 0.8, 0.82), step(0.45, rkH(li * 1.7 + 3.1)) * 0.75);
  layerC = mix(layerC, vec3(1.08, 0.95, 0.8), step(0.88, rkH(li * 2.9 + 1.3)) * 0.5);
  // bedding seams only show in places (gated by noise), thin and soft
  float seamGate = smoothstep(0.55, 0.8, rkN(vRockW.xz * 0.09 + li * 3.7));
  float bed = (1.0 - smoothstep(0.0, 0.035 + aa, lf)) * seamGate;
  float lip = smoothstep(0.9 - aa, 0.985, lf) * seamGate;
  // broken fracture blotches break up the bands
  float frac = smoothstep(0.55, 0.8, rkN(vec2(dot(vRockW.xz, vec2(0.7, 0.7)) * 0.35, yy * 0.5)));
  // vertical joints: shift every layer, only on steep faces
  vec2 jd = normalize(vec2(vRockN.z, -vRockN.x) + 1e-4);
  float ju = dot(vRockW.xz, jd) * 0.34 + rkH(li * 3.3) * 7.0;
  float jw = fwidth(ju) * 1.5;
  float joint = smoothstep(0.92 - jw, 0.975, abs(fract(ju) - 0.5) * 2.0) * step(0.35, rkH(li * 5.1 + floor(ju)));
  float k = uRockK;
  vec3 d = mix(vec3(1.0), layerC, 0.6 * k) * mix(1.0, 0.5 + grain * 0.8, k);
  d *= mix(1.0, 0.7, bed * steep * k);
  d *= mix(1.0, 1.1, lip * steep * k);
  d *= mix(1.0, 0.8, frac * steep * k);
  d *= mix(1.0, 0.58, joint * steep * k * 0.85);
  // ambient-occluded undersides of ledges
  d *= mix(1.0, 0.82, smoothstep(-0.1, -0.6, vRockN.y) * k);
  diffuseColor.rgb *= d;
  // moss: tops only (up-facing), crisp patches with soft edges, never on the faces
  float top = smoothstep(0.74, 0.92, vRockN.y);
  float pch = smoothstep(0.42, 0.62, rkN(vRockW.xz * 0.38) * 0.7 + rkN(vRockW.xz * 1.9) * 0.3);
  float mossA = top * pch * k;
  vec3 mossC = mix(vec3(0.24, 0.36, 0.13), vec3(0.42, 0.5, 0.18), rkN(vRockW.xz * 2.7));
  diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.85 + grain * 0.3), clamp(mossA, 0.0, 0.85));
}
`;

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** scale: texture repeats per metre (small = big blotches). */
export function rockDetailMaterial(scale = 0.09, strength = 1) {
  // Run 177 CLIFF_SOLID: cracked ledge rock (no smear-stripe bands that read as mud paper).
  const k = `${scale}:${strength}:strata3`;
  const hit = cache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tex = rockGrainTex();
  m.customProgramCacheKey = () => `rock-detail-strata3-${k}`;
  const fill = shadeFillPatch(0.4); // Run 161 CLIFF_FILL: shaded faces keep their warm brown
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.uniforms.uRockTex = { value: tex };
    sh.uniforms.uRockScale = { value: scale };
    sh.uniforms.uRockK = { value: strength };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockW; varying vec3 vRockN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRockW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRockN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; varying vec3 vRockW; varying vec3 vRockN;\n" + ROCK_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + ROCK_BODY);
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
  const amp = o.amp ?? 2.5, f = o.freq ?? 0.05;
  let P = Array.from(geo.getAttribute("position").array as Float32Array);
  const cA = geo.getAttribute("color");
  let C = cA ? Array.from(cA.array as Float32Array) : null;
  for (let l = 0; l < (o.levels ?? 1); l++) {
    const np: number[] = [], nc: number[] = [];
    for (let t = 0; t < P.length; t += 9) {
      const v = (i: number, A: number[]) => [A[t + i * 3]!, A[t + i * 3 + 1]!, A[t + i * 3 + 2]!];
      const m = (a: number[], b: number[]) => [(a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2];
      const tri = (A: number[]) => {
        const a = v(0, A), b = v(1, A), c = v(2, A), ab = m(a, b), bc = m(b, c), ca = m(c, a);
        return [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca].flat();
      };
      np.push(...tri(P));
      if (C) nc.push(...tri(C));
    }
    P = np;
    if (C) C = nc;
  }
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!;
    const k = o.ground ? Math.min(1, Math.max(0, (y - o.ground(x, z) - 1) / 10)) : 1;
    if (k <= 0) continue;
    const q = (s: number) => n3(x * f, y * f, z * f, s) + 0.45 * n3(x * f * 2.7, y * f * 2.7, z * f * 2.7, s + 7);
    P[i] = x + q(1) * amp * k;
    P[i + 1] = y + q(2) * amp * 0.6 * k;
    P[i + 2] = z + q(3) * amp * k;
    if (C) {
      const d = 1 + q(4) * 0.07;
      C[i] = C[i]! * d;
      C[i + 1] = C[i + 1]! * d;
      C[i + 2] = C[i + 2]! * d;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  if (C) out.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  geo.dispose();
  return out;
}


const solidCache = new Map<string, THREE.MeshLambertMaterial>();
/** Run 177 CLIFF_SOLID: cracked rock look for solid fill meshes (no vertex colours needed). */
export function rockSolidMaterial(color = "#8a7252", scale = 0.08, strength = 1.1) {
  const k = `${color}:${scale}:${strength}:strata3`;
  const hit = solidCache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color });
  const tex = rockGrainTex();
  m.customProgramCacheKey = () => `rock-solid-strata3-${k}`;
  const fill = shadeFillPatch(0.35);
  m.onBeforeCompile = (sh) => {
    fill(sh);
    sh.uniforms.uRockTex = { value: tex };
    sh.uniforms.uRockScale = { value: scale };
    sh.uniforms.uRockK = { value: strength };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockW; varying vec3 vRockN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvRockW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRockN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; varying vec3 vRockW; varying vec3 vRockN;\n" + ROCK_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + ROCK_BODY);
  };
  solidCache.set(k, m);
  return m;
}

const rockCache = new Map<string, THREE.BufferGeometry>();
/**
 * Run 158 BRIEF19_ROCKS: a natural boulder to replace the 12-face dodecahedron "rock" everywhere. A subdivided
 * icosahedron pushed out by two octaves of position noise, then chiselled by a few random cutting planes (flat
 * fractured faces), squashed a little and given a flat seat so it beds into the ground. Normals are soft across the
 * lumps and crisp along the chisel edges. `r` is the radius it replaces; `v` picks one of six shapes.
 */
export function rockGeo(r = 1, v?: number) {
  const variant = v ?? Math.floor(Math.abs(Math.sin(r * 91.7) * 1000)) % 6;
  const key = `${r.toFixed(3)}:${variant}`;
  const hit = rockCache.get(key);
  if (hit) return hit;
  const g = new THREE.IcosahedronGeometry(1, 2).toNonIndexed();
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const s = variant * 13.37 + 3;
  const planes: { n: THREE.Vector3; d: number }[] = [];
  for (let k = 0; k < 4; k++) {
    const a = h3(k, s, 1, 2) * Math.PI * 2, b = (h3(k, s, 2, 3) - 0.3) * 1.6;
    planes.push({ n: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), d: 0.72 + h3(k, s, 3, 4) * 0.16 });
  }
  const t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    t.fromBufferAttribute(p, i);
    const q = 1 + 0.2 * n3(t.x * 1.4 + s, t.y * 1.4, t.z * 1.4, 5) + 0.07 * n3(t.x * 3.3, t.y * 3.3 + s, t.z * 3.3, 9);
    t.multiplyScalar(q);
    for (const pl of planes) {
      const d = t.dot(pl.n);
      if (d > pl.d) t.addScaledVector(pl.n, pl.d - d);
    }
    t.y *= 0.78;
    if (t.y < -0.42) t.y = -0.42 + (t.y + 0.42) * 0.15;
    p.setXYZ(i, t.x, t.y, t.z);
  }
  smoothByPosition(g, 38); // at unit size (its weld grid is 5 cm), then scale
  g.scale(r, r, r);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  rockCache.set(key, g);
  return g;
}
