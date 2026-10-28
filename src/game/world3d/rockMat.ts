// Run 158 BRIEF19_TERRAIN: shared helpers for the big rock landforms (ring ridge, border range, far peaks).
// - smoothByPosition: soft normals across gentle facets while hard ledges (crease > ~50 degrees) stay crisp, so a
//   ridge reads as a connected landform with shelves, not a pile of flat triangles.
// - rockDetailMaterial: the vertex-coloured Lambert they already used, plus a triplanar tiling rock texture by world
//   position (no UVs needed), so faces have grain, blotches and seams instead of one flat tone. Matte, no shine.
import * as THREE from "three";
import { canyonTex } from "./canyonWall";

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
  const k = `${scale}:${strength}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tex = canyonTex();
  m.customProgramCacheKey = () => `rock-detail-${k}`;
  m.onBeforeCompile = (sh) => {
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
          vec3 d = mix(vec3(1.0), (t * 0.65 + t2 * 0.35) * 1.22, uRockK);
          diffuseColor.rgb *= d;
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
