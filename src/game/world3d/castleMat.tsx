// Run 159 BRIEF19_CASTLE: matte castle materials with the detail drawn in the shader from world position, so every
// box, tower and merged bake gets the same scale of masonry without UVs or textures:
// - castleStone: dressed ashlar in running bond (0.86 x 0.42 m blocks), recessed mortar lines, block-to-block tone
//   changes, a little weathering low down; flags on top faces.
// - castleTile: overlapping roof tiles in courses (scalloped lower edges) for the tower spires.
// One shader per kind; colours still come from the part, so StaticMerge bakes them into one draw as before.
import * as THREE from "three";

const VS_HEAD = "#include <common>\nvarying vec3 vCsW; varying vec3 vCsN;";
const VS_BODY = "#include <worldpos_vertex>\nvCsW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvCsN = normalize(mat3(modelMatrix) * objectNormal);";
const FS_HEAD = `#include <common>
varying vec3 vCsW; varying vec3 vCsN;
float csHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

const STONE = `#include <color_fragment>
{
  vec3 an = abs(vCsN);
  vec2 q; vec2 sz = vec2(0.86, 0.42);
  if (an.y > 0.72) { q = vCsW.xz; sz = vec2(0.9, 0.62); }
  else q = vec2(an.x > an.z ? vCsW.z : vCsW.x, vCsW.y);
  float row = floor(q.y / sz.y);
  float uu = q.x / sz.x + 0.5 * mod(row, 2.0) + csHash(vec2(row, 3.1)) * 0.3;
  float col = floor(uu);
  vec2 f = vec2(fract(uu), fract(q.y / sz.y));
  float ex = min(f.x, 1.0 - f.x) * sz.x, ey = min(f.y, 1.0 - f.y) * sz.y;
  float m = smoothstep(0.012, 0.035, min(ex, ey));
  float h = csHash(vec2(row, col));
  float bevel = 1.0 - 0.07 * smoothstep(0.03, 0.12, 0.12 - min(ex, ey));
  float tone = (0.88 + 0.2 * h) * bevel;
  diffuseColor.rgb *= mix(0.6, tone, m);
}`;

const TILE = `#include <color_fragment>
{
  vec3 an = abs(vCsN);
  float u = an.x > an.z ? vCsW.z : vCsW.x;
  float H = 0.3, W = 0.34;
  float row = floor(vCsW.y / H);
  float uu = u / W + 0.5 * mod(row, 2.0);
  vec2 f = vec2(fract(uu), fract(vCsW.y / H));
  float arc = 0.32 * (1.0 - pow(2.0 * f.x - 1.0, 2.0));
  float e = f.y - arc;
  float lip = smoothstep(0.0, 0.1, e) * (0.86 + 0.14 * f.y);
  float h = csHash(vec2(row, floor(uu)));
  diffuseColor.rgb *= mix(0.55, 0.9 + 0.18 * h, lip);
}`;

const cache = new Map<string, THREE.MeshLambertMaterial>();
/**
 * Run 158 b24 (Payton: the castle set into the cliff should be DARKER GREY stone): every castle stone colour keeps its
 * light/dark step against the others but drops to a cool, darker grey (a hint of the old warmth stays).
 */
const greyTmp = new THREE.Color();
function castleGrey(hex: string) {
  const hsl = { h: 0, s: 0, l: 0 };
  greyTmp.set(hex).getHSL(hsl);
  greyTmp.setHSL(0.09, hsl.s * 0.18, 0.16 + hsl.l * 0.38);
  return greyTmp.clone();
}
function make(kind: "stone" | "tile", color: string, flat: boolean, emissive?: string, emit?: number, asIs = false) {
  const key = `${kind}:${color}:${flat ? 1 : 0}:${emissive ?? ""}:${emit ?? 0}:${asIs ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color: kind === "stone" && !asIs ? castleGrey(color) : color, flatShading: flat });
  if (emissive) {
    m.emissive.set(emissive);
    m.emissiveIntensity = emit ?? 0;
  }
  const body = kind === "stone" ? STONE : TILE;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", VS_HEAD).replace("#include <worldpos_vertex>", VS_BODY);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FS_HEAD).replace("#include <color_fragment>", body);
  };
  m.customProgramCacheKey = () => `castle-${kind}`;
  cache.set(key, m);
  return m;
}

/** JSX helper: <mesh>{stone("#d8cbb4")}</mesh>. */
export function stone(color: string, o?: { flat?: boolean }) {
  return <primitive object={make("stone", color, o?.flat ?? false)} attach="material" />;
}
export function tile(color: string) {
  return <primitive object={make("tile", color, false)} attach="material" />;
}
export function stoneMaterial(color: string) {
  return make("stone", color, false);
}
/** Look pass 7: ashlar in exactly the given colour (no castle-grey remap), e.g. the Market castle matching its town wall. */
export function stoneMaterialAsIs(color: string) {
  return make("stone", color, false, undefined, undefined, true);
}
