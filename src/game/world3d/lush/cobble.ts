import * as THREE from "three";

/**
 * Pass 5: painterly cobbles for paved squares and lanes (the Market plaza read as one flat beige disc).
 * World-space Voronoi stones ~0.2 m across: each stone its own warm/cool tone and a soft domed shade, dark worn
 * mortar between, plus broad grime drift. Lambert + fragment tweak only; one material per colour, cached.
 * Optional rings: darker kerb bands at these radii round `center` (for the fountain square).
 */
const cache = new Map<string, THREE.MeshLambertMaterial>();
export function cobbleMaterial(color = "#bab09e", center?: { x: number; z: number }, rings: number[] = []) {
  const key = `${color}:${center ? `${center.x},${center.z}` : "-"}:${rings.join(",")}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color });
  const R = [...rings, 0, 0, 0, 0].slice(0, 4);
  m.customProgramCacheKey = () => `cobble-${R.join(",")}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCobC = { value: new THREE.Vector2(center?.x ?? 0, center?.z ?? 0) };
    sh.uniforms.uCobR = { value: new THREE.Vector4(R[0], R[1], R[2], R[3]) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCobW;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvCobW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vCobW;
uniform vec2 uCobC; uniform vec4 uCobR;
vec2 cbH(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float cbN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = cbH(i).x, b = cbH(i + vec2(1, 0)).x, c = cbH(i + vec2(0, 1)).x, d = cbH(i + vec2(1, 1)).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 p = vCobW.xz / 0.2;
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0; vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = 0.3 + 0.4 * cbH(ip + g);
    float dd = length(g + o - fp);
    if (dd < d1) { d2 = d1; d1 = dd; id = ip + g; } else if (dd < d2) d2 = dd;
  }
  float edge = d2 - d1;
  float fw = fwidth(edge) + 1e-4;
  float mortar = 1.0 - smoothstep(0.012, 0.045 + fw * 1.5, edge);
  vec2 hv = cbH(id * 1.7 + 3.1);
  vec3 tone = mix(vec3(0.88, 0.9, 0.95), vec3(1.08, 1.0, 0.88), hv.x) * (0.86 + hv.y * 0.24);
  // rounder stones: a domed shade that darkens toward each stone rim
  float dome = 1.0 - smoothstep(0.05, 0.6, d1) * 0.3 * (1.0 - smoothstep(0.0, 0.25, edge) * 0.4);
  float grime = cbN(vCobW.xz * 0.18) * 0.6 + cbN(vCobW.xz * 0.9) * 0.4;
  vec3 c = diffuseColor.rgb * tone * dome * mix(1.06, 0.84, grime);
  // fade the per-stone detail far off so it does not shimmer
  float far = smoothstep(14.0, 45.0, length(vCobW - cameraPosition));
  c = mix(c, diffuseColor.rgb * mix(1.0, 0.9, grime), far * 0.7);
  c *= mix(1.0, 0.62, mortar * (1.0 - far * 0.8));
  float rr = length(vCobW.xz - uCobC);
  for (int k = 0; k < 4; k++) { float r0 = uCobR[k]; if (r0 > 0.0) c *= mix(1.0, 0.86, 1.0 - smoothstep(0.12, 0.3, abs(rr - r0))); }
  diffuseColor.rgb = c;
}`,
      );
  };
  cache.set(key, m);
  return m;
}
