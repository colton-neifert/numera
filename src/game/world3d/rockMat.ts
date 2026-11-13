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

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** scale: texture repeats per metre (small = big blotches). */
export function rockDetailMaterial(scale = 0.09, strength = 1) {
  // Run 177 CLIFF_SOLID: cracked ledge rock (no smear-stripe bands that read as mud paper).
  const k = `${scale}:${strength}:solid1`;
  const hit = cache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tex = canyonTex();
  m.customProgramCacheKey = () => `rock-detail-fill-solid1-${k}`;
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
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; varying vec3 vRockW; varying vec3 vRockN;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 w = abs(vRockN); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
          vec3 p = vRockW * uRockScale;
          vec3 t = texture2D(uRockTex, p.zy).rgb * w.x + texture2D(uRockTex, p.xz).rgb * w.y + texture2D(uRockTex, p.xy).rgb * w.z;
          vec3 t2 = texture2D(uRockTex, p.zy * 3.7).rgb * w.x + texture2D(uRockTex, p.xz * 3.7).rgb * w.y + texture2D(uRockTex, p.xy * 3.7).rgb * w.z;
          vec3 d = mix(vec3(1.0), (t * 0.62 + t2 * 0.38) * 1.18, uRockK);
          // Irregular blotch + sparse cracks/ledges (NOT continuous horizontal sine bands).
          float blot = sin(vRockW.x * 0.11 + vRockW.z * 0.09) * sin(vRockW.x * 0.06 - vRockW.z * 0.13 + vRockW.y * 0.04);
          float blot2 = sin(vRockW.x * 0.23 - vRockW.z * 0.19 + 1.7) * sin(vRockW.y * 0.17 + vRockW.x * 0.08);
          float face = 0.92 + blot * 0.08 + blot2 * 0.05;
          float steep = clamp(1.0 - abs(vRockN.y) * 1.15, 0.0, 1.0);
          // Jagged crack network (broken, not striped).
          // Run 177 CLIFFS: crack lines run diagonally (they depend on height too) and break into short segments, so a
          // wall no longer reads as straight vertical comb stripes.
          float c1 = abs(fract(vRockW.x * 0.07 + vRockW.z * 0.055 + vRockW.y * 0.075 + blot * 0.6) - 0.5);
          float c2 = abs(fract(vRockW.x * 0.045 - vRockW.z * 0.08 - vRockW.y * 0.06 + blot2 * 0.5 + 0.3) - 0.5);
          float seg = smoothstep(0.1, 0.45, sin(vRockW.y * 0.31 + vRockW.x * 0.17 - vRockW.z * 0.13) * 0.5 + 0.5);
          float crack = (smoothstep(0.048, 0.0, c1 - 0.44) + smoothstep(0.04, 0.0, c2 - 0.455)) * steep * seg;
          // Occasional shelf ledges: short horizontal chips, gated by blot so they don't stripe the whole face.
          float ledgeGate = smoothstep(0.35, 0.75, blot * 0.5 + blot2 * 0.5 + 0.5);
          float ledgeN = abs(fract(vRockW.y * 0.085 + blot * 0.15) - 0.5);
          float ledge = smoothstep(0.09, 0.0, ledgeN - 0.41) * steep * ledgeGate;
          // Soft shade in cracks / under ledges; keep midtone face (no mud-band wash).
          float dark = clamp(crack * 0.55 + ledge * 0.4, 0.0, 0.7) * uRockK;
          d *= mix(vec3(face), vec3(face * 0.62), dark);
          // Subtle warm chip highlight on ledge lips.
          d = mix(d, d * vec3(1.08, 1.02, 0.94), ledge * 0.35 * uRockK);
          diffuseColor.rgb *= d;
          // Run 190 PLACE_LOOK: damp moss on old cliff rock only (ledge tops, cracks, shaded folds), mixed greens with
          // yellowy + dark spots and soft edges that fade into the rock. Never on the whole face.
          float mg = sin(vRockW.x * 0.37 + vRockW.z * 0.29) * sin(vRockW.z * 0.41 - vRockW.y * 0.33 + 1.3) * 0.5 + 0.5;
          float mf = sin(vRockW.x * 0.9 + vRockW.y * 0.7) * sin(vRockW.z * 0.8 - vRockW.y * 0.6) * 0.5 + 0.5;
          float damp = smoothstep(0.62, 0.92, vRockN.y) * 0.8 + crack * 0.12;
          float mossA = smoothstep(0.5, 0.8, mg) * damp * uRockK;
          vec3 mossC = mix(vec3(0.22, 0.34, 0.14), vec3(0.4, 0.45, 0.17), smoothstep(0.3, 0.8, mf));
          mossC = mix(mossC, vec3(0.12, 0.2, 0.1), smoothstep(0.6, 0.95, mg) * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, mossC, clamp(mossA, 0.0, 0.6));
        }`,
      );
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
  const k = `${color}:${scale}:${strength}:s1`;
  const hit = solidCache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color });
  const tex = canyonTex();
  m.customProgramCacheKey = () => `rock-solid-s1-${k}`;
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
      .replace("#include <common>", "#include <common>\nuniform sampler2D uRockTex; uniform float uRockScale; uniform float uRockK; varying vec3 vRockW; varying vec3 vRockN;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 w = abs(vRockN); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
          vec3 p = vRockW * uRockScale;
          vec3 t = texture2D(uRockTex, p.zy).rgb * w.x + texture2D(uRockTex, p.xz).rgb * w.y + texture2D(uRockTex, p.xy).rgb * w.z;
          vec3 t2 = texture2D(uRockTex, p.zy * 3.5).rgb * w.x + texture2D(uRockTex, p.xz * 3.5).rgb * w.y + texture2D(uRockTex, p.xy * 3.5).rgb * w.z;
          vec3 d = mix(vec3(1.0), (t * 0.6 + t2 * 0.4) * 1.15, uRockK);
          float blot = sin(vRockW.x * 0.1 + vRockW.z * 0.08) * sin(vRockW.x * 0.05 - vRockW.z * 0.12);
          float steep = clamp(1.0 - abs(vRockN.y) * 1.1, 0.0, 1.0);
          float c1 = abs(fract(vRockW.x * 0.07 + vRockW.z * 0.05 + vRockW.y * 0.075 + blot * 0.5) - 0.5);
          float crack = smoothstep(0.05, 0.0, c1 - 0.44) * steep;
          d *= mix(vec3(0.95 + blot * 0.06), vec3(0.62), crack * 0.7 * uRockK);
          diffuseColor.rgb *= d;
        }`,
      );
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
