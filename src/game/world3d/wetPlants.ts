import * as THREE from "three";
import { live } from "./live";
import { climateNow } from "./island/climate";
import { stepPlantWetness } from "./rainImpact";

export const wetPlantUniforms = {
  uPlantWet: { value: 0 },
  uPlantRain: { value: 0 },
  uPlantTime: { value: 0 },
};
let lastTime = -1;

export function updateWetPlants(time: number) {
  if (time === lastTime) return;
  const dt = lastTime < 0 || time < lastTime ? 0 : Math.min(0.1, time - lastTime);
  lastTime = time;
  const outdoor = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
  const storm = (live.rainT > 0 || live.raining) ? 1 : 0;
  const marsh = climateNow.rain > 0.04 ? Math.min(1, (climateNow.rain - 0.04) * 1.6) : 0;
  const rain = outdoor ? Math.max(storm, marsh) : 0;
  const u = wetPlantUniforms;
  u.uPlantTime.value = time;
  u.uPlantWet.value = stepPlantWetness(u.uPlantWet.value, rain, dt);
  u.uPlantRain.value += (rain - u.uPlantRain.value) * Math.min(1, dt * 3);
  if (u.uPlantRain.value < 0.001) u.uPlantRain.value = 0;
}

type Shader = THREE.WebGLProgramParametersWithUniforms;
export type WetPlantKind = "meadow" | "flower" | "lush";

export function wetPlantShader(sh: Shader, kind: WetPlantKind) {
  Object.assign(sh.uniforms, wetPlantUniforms);
  const meadow = kind === "meadow";
  const lush = kind === "lush";
  sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
uniform float uPlantWet;
uniform float uPlantRain;
uniform float uPlantTime;
varying vec3 vPlantWorld;
varying vec3 vPlantNormal;
varying float vPlantPart;
${meadow ? "attribute float rainFlex;" : ""}
`);
  const motion = !lush
    ? `#include <begin_vertex>
vec3 plantRoot = vec3(0.0);
vec3 plantN = normal;
#ifdef USE_INSTANCING
plantRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
plantN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
#else
plantRoot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
plantN = mat3(modelMatrix) * normal;
#endif
float plantSeed = fract(sin(dot(plantRoot.xz, vec2(12.9898, 78.233))) * 43758.5453);
float plantAge = fract(uPlantTime * (1.1 + plantSeed * 0.7) + plantSeed * 11.0);
float plantHit = smoothstep(0.0, 0.055, plantAge) * exp(-plantAge * 5.0) * cos(plantAge * 15.0);
float plantH = clamp(position.y / ${meadow ? "0.42" : "0.18"}, 0.0, 1.2);
float plantLeaf = ${meadow ? "rainFlex" : "(uv.x > 2.5 ? 0.3 + 0.7 * uv.y : 0.0)"};
float plantWeight = plantH * plantH * 0.45 + plantLeaf * plantLeaf * 0.55;
float plantDip = uPlantRain * plantHit + uPlantWet * 0.16;
transformed.y -= ${meadow ? "0.095" : "0.043"} * plantDip * plantWeight;
transformed.x += ${meadow ? "0.025" : "0.010"} * plantDip * plantWeight;
`
    : "";

  if (!lush) {
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", motion);
    sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
vec4 plantWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
plantWorld = instanceMatrix * plantWorld;
#endif
vPlantWorld = (modelMatrix * plantWorld).xyz;
vPlantNormal = plantN;
vPlantPart = ${meadow ? "(rainFlex > 0.0 ? 1.0 : 0.65)" : "((uv.x < 0.5 || uv.x > 2.5) ? (uv.x > 2.5 ? 1.0 : 0.65) : 0.0)"};
`);
  } else {
    sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `
float plantSeed = fract(sin(dot(aOffset.xz, vec2(12.9898, 78.233))) * 43758.5453);
float plantAge = fract(uPlantTime * (1.1 + plantSeed * 0.7) + plantSeed * 11.0);
float plantHit = smoothstep(0.0, 0.055, plantAge) * exp(-plantAge * 5.0) * cos(plantAge * 15.0);
float plantWeight = clamp(position.y / 0.18, 0.0, 1.2);
plantWeight = plantWeight * plantWeight * 0.45 + (uv.x > 2.5 ? 0.3 + 0.7 * uv.y : 0.0) * 0.55;
if (distance(transformed, aOffset) < 5.0) {
  float plantDip = uPlantRain * plantHit + uPlantWet * 0.16;
  transformed.y -= 0.043 * plantDip * plantWeight;
  transformed.x += 0.010 * plantDip * plantWeight;
}
vPlantWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vPlantNormal = mat3(modelMatrix) * vec3(normal.x * lushC + normal.z * lushS, normal.y, normal.z * lushC - normal.x * lushS);
vPlantPart = uv.x > 2.5 ? 1.0 : (uv.x < 0.5 ? 0.65 : 0.0);
#include <project_vertex>
`);
  }

  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>
uniform float uPlantWet;
varying vec3 vPlantWorld;
varying vec3 vPlantNormal;
varying float vPlantPart;
`)
    .replace("#include <opaque_fragment>", `
if (uPlantWet > 0.001 && vPlantPart > 0.0) {
  vec3 pn = normalize(vPlantNormal + vec3(0.0, 0.00001, 0.0));
  vec3 pv = normalize(cameraPosition - vPlantWorld);
  if (dot(pn, pv) < 0.0) pn = -pn;
  vec3 pl = normalize(vec3(-0.35, 0.88, 0.32));
  vec3 ph = normalize(pl + pv);
  float spec = pow(max(dot(pn, ph), 0.0), 28.0);
  float broad = pow(max(dot(pn, ph), 0.0), 7.0);
  float fresnel = pow(1.0 - max(dot(pn, pv), 0.0), 3.0);
  vec2 beadCell = vPlantWorld.xz * 95.0 + vPlantWorld.yy * vec2(53.0, 37.0);
  vec2 beadId = floor(beadCell);
  float beadRand = fract(sin(dot(beadId, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 beadDelta = fract(beadCell) - vec2(0.3 + 0.4 * beadRand, 0.5);
  float bead = (1.0 - smoothstep(0.10, 0.27, length(beadDelta))) * step(0.68, beadRand);
  float wet = uPlantWet * vPlantPart;
  outgoingLight *= 1.0 - 0.26 * wet;
  outgoingLight += wet * vec3(0.78, 0.90, 0.86) * (spec * 0.42 + broad * 0.075 + fresnel * 0.085 + bead * 0.16);
}
#include <opaque_fragment>
`);
}

/** Chain onto existing material patches without losing their fill lighting or night colours. */
export function makeWetPlantMaterial(m: THREE.Material, kind: WetPlantKind) {
  const before = m.onBeforeCompile;
  const oldKey = Object.prototype.hasOwnProperty.call(m, "customProgramCacheKey") ? m.customProgramCacheKey() : before.toString();
  m.onBeforeCompile = (sh, renderer) => {
    before.call(m, sh, renderer);
    wetPlantShader(sh, kind);
  };
  m.customProgramCacheKey = () => oldKey + "|wet-plant-180-" + kind;
}
