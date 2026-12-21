import * as THREE from "three";

/**
 * NUM-88 PAINTERLY_WORLD (Kal t1464u: "Didn't want just the sky. Like a painting ... things that move can look a
 * little less like a painting ... rocks can be shiny from the sun ... it's actually brighter there").
 *
 * One shared shader polish for every lit built-in material (Lambert / Phong / Standard / Toon), installed once by
 * rewriting three's ShaderLib sources before any material compiles (no extra draw calls, no render passes):
 *  - Brushwork: soft, stretched world-space dabs (two scales, slowly warped) vary the tone like gouache strokes.
 *  - Sun paint: the sun-facing part of a surface is genuinely brighter and warmer (a broad lit mass, not an edge
 *    line); the shaded part sinks a little and cools toward blue-violet, like painted shadows.
 *  - Characters and moving props (hero, NPCs, animals) get a lighter touch so they stay crisp and readable.
 * Sun paint only shows where direct sun actually lands, so night and lamplit rooms keep their own light.
 */

let installed = false;

const VERT_DECL = "varying vec3 vPaintW; varying float vPaintObj;\n";
const VERT_BODY = `#include <project_vertex>
{
  vec4 pw = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    pw = batchingMatrix * pw;
  #endif
  #ifdef USE_INSTANCING
    pw = instanceMatrix * pw;
  #endif
  vPaintW = (modelMatrix * pw).xyz;
  // Characters and creatures are skinned (or drawn as plain actors near the origin in labs); the still world is not.
  #if defined( USE_SKINNING )
    vPaintObj = 1.0;
  #else
    vPaintObj = 0.0;
  #endif
}`;

const FRAG_DECL = `varying vec3 vPaintW; varying float vPaintObj;
float pwHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pwNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pwHash(i), pwHash(i + vec2(1.0, 0.0)), u.x), mix(pwHash(i + vec2(0.0, 1.0)), pwHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

const FRAG_BODY = `
{
  // broad soft brush dabs, stretched along the surface; walls get strokes that follow their face
  vec3 pwC = cross(dFdx(vPaintW), dFdy(vPaintW));
  vec3 pwN = dot(pwC, pwC) > 1e-12 ? normalize(pwC) : vec3(0.0, 1.0, 0.0);
  vec2 pwUv = abs(pwN.y) > 0.6 ? vPaintW.xz : (abs(pwN.x) > abs(pwN.z) ? vec2(vPaintW.z, vPaintW.y) : vec2(vPaintW.x, vPaintW.y));
  float pwWarp = pwNoise(pwUv * 0.21 + 3.7);
  float dab1 = pwNoise(vec2(pwUv.x * 0.55 + pwWarp * 1.3, pwUv.y * 1.35));
  float dab2 = pwNoise(vec2(pwUv.x * 1.9 + 11.0, pwUv.y * 4.2 + pwWarp));
  float brush = (dab1 - 0.5) * 0.75 + (dab2 - 0.5) * 0.35;
  float k = mix(1.0, 0.4, vPaintObj);
  // how much of this pixel's light is direct sun (0 in shade / at night, 1 in full sun)
  float dl = dot(reflectedLight.directDiffuse, vec3(0.3, 0.55, 0.15));
  float il = dot(reflectedLight.indirectDiffuse, vec3(0.3, 0.55, 0.15)) + 1e-4;
  float sunK = clamp(dl / (dl + il), 0.0, 1.0);
  vec3 lit = outgoingLight * (1.0 + brush * 0.16 * k);
  // sun side: truly brighter and warmer
  lit *= mix(vec3(1.0), vec3(1.2, 1.13, 0.98), sunK * k);
  // shade side: a touch deeper and cooler
  float shadeK = (1.0 - smoothstep(0.05, 0.6, sunK));
  lit *= mix(vec3(1.0), vec3(0.9, 0.93, 1.04), shadeK * 0.6 * k);
  // painted shadow colour: pull shaded mid-tones slightly toward blue-violet
  float lum = dot(lit, vec3(0.3, 0.55, 0.15));
  lit = mix(lit, mix(lit, vec3(lum) * vec3(0.86, 0.88, 1.12), 0.35), shadeK * k * 0.5);
  outgoingLight = mix(outgoingLight, lit, 1.0);
}
`;

function patchLib(lib: { vertexShader: string; fragmentShader: string }) {
  if (lib.vertexShader.includes("vPaintW")) return;
  lib.vertexShader = VERT_DECL + lib.vertexShader.replace("#include <project_vertex>", VERT_BODY);
  lib.fragmentShader = FRAG_DECL + lib.fragmentShader.replace(/(\n\s*vec3 outgoingLight = [^;]+;)/, "$1\n" + FRAG_BODY);
}

export function installPainterlyWorld() {
  if (installed) return;
  installed = true;
  const L = THREE.ShaderLib as unknown as Record<string, { vertexShader: string; fragmentShader: string }>;
  for (const n of ["lambert", "phong", "physical", "toon"]) if (L[n]) patchLib(L[n]!);
}

installPainterlyWorld();
