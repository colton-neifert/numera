import * as THREE from "three";
import { atmo } from "../lush/atmo";

/**
 * Run 292 PEOPLE_PASS2 (Payton: painterly-real villagers, "no flat fill"): a shared skin material.
 *
 * Lambert (cheap, iPad-safe) with three additions in one fragment patch:
 *  - wrap light: sun light bleeds a little past the terminator, tinted toward warm red, the way light scatters
 *    under real skin, so the lit-to-shade turn is a soft gradient instead of a hard grey edge;
 *  - a warm rim (back-scatter at the silhouette), stronger on the sun side;
 *  - a breath of top-down bounce so shaded sides keep colour.
 * One material per skin colour, shared by every villager wearing that skin (heads, ears, necks, hands).
 */
const cache = new Map<string, THREE.MeshLambertMaterial>();

export function softSkinMat(color: string) {
  let m = cache.get(color);
  if (m) return m;
  const sss = new THREE.Color(color).lerp(new THREE.Color("#d8452e"), 0.5);
  m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSkSun = { value: atmo.sunDir };
    sh.uniforms.uSkSunCol = { value: atmo.sunColor };
    sh.uniforms.uSkSss = { value: sss };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSkSun; uniform vec3 uSkSunCol; uniform vec3 uSkSss;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 sN = normalize(normal);
          vec3 sV = normalize(vViewPosition);
          float ndv = max(dot(sN, sV), 0.0);
          vec3 sL = normalize((viewMatrix * vec4(uSkSun, 0.0)).xyz);
          float ndl = dot(sN, sL);
          float wrapT = max(clamp((ndl + 0.6) / 1.6, 0.0, 1.0) - clamp(ndl, 0.0, 1.0), 0.0);
          totalEmissiveRadiance += uSkSss * uSkSunCol * wrapT * 0.34;
          float fr = pow(1.0 - ndv, 2.2);
          totalEmissiveRadiance += mix(uSkSss, uSkSunCol, 0.45) * fr * (0.16 + 0.32 * smoothstep(-0.3, 0.7, ndl));
          totalEmissiveRadiance += diffuseColor.rgb * 0.055 * (0.55 + 0.45 * sN.y);
        }`,
      );
  };
  m.customProgramCacheKey = () => "soft-skin-292";
  cache.set(color, m);
  return m;
}
