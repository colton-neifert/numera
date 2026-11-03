/**
 * Run 177 FIDELITY pass: the ONE shared foe material (plus its hit-flash twin). A MeshStandardMaterial that reads a
 * per-vertex `pbr` attribute (roughness, metalness, glow) written by foeGeo `surf()`, so glossy shells, metal armour,
 * rough fur, wet teeth and glowing eyes all live in one merged mesh with one material (iPad: no extra draw calls).
 * It also adds a warm painted rim light (Payton's sheet has a bright edge on every creature) and a small procedural
 * sky environment so gloss and metal catch a highlight even in fields with no env map.
 */
import * as THREE from "three";

function skyEnv(): THREE.DataTexture {
  const W = 64, H = 32;
  const d = new Uint8Array(W * H * 4);
  const top = new THREE.Color("#7fb0e8"), hor = new THREE.Color("#fff0d0"), gnd = new THREE.Color("#4a5a2c"), sun = new THREE.Color("#fff4dc");
  const c = new THREE.Color();
  for (let y = 0; y < H; y++) {
    const v = 1 - y / (H - 1); // 1 = up (row 0 is the top of the equirect)
    for (let x = 0; x < W; x++) {
      if (v > 0.5) c.copy(hor).lerp(top, Math.min(1, (v - 0.5) * 2.4));
      else c.copy(hor).lerp(gnd, Math.min(1, (0.5 - v) * 4));
      // a soft sun blob high up front-left, a cool sky window behind
      const du = (x / W - 0.3), dv = v - 0.78;
      const s = Math.exp(-(du * du + dv * dv) * 90);
      c.lerp(sun, s);
      const i = (y * W + x) * 4;
      d[i] = Math.round(c.r * 255);
      d[i + 1] = Math.round(c.g * 255);
      d[i + 2] = Math.round(c.b * 255);
      d[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export const FOE_ENV = skyEnv();
/** Shared rim uniforms (one tweak lights every foe). */
export const FOE_RIM = { color: { value: new THREE.Color("#ffe0b0") }, power: { value: 2.6 }, strength: { value: 0.42 } };

function foeMaterial(flash: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    envMap: FOE_ENV,
    envMapIntensity: 0.85,
    emissive: new THREE.Color(flash ? "#ffffff" : "#000000"),
    emissiveIntensity: flash ? 0.55 : 1,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = FOE_RIM.color;
    sh.uniforms.rimPower = FOE_RIM.power;
    sh.uniforms.rimStrength = FOE_RIM.strength;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 pbr;\nvarying vec3 vPbr;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPbr = pbr;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPbr;\nuniform vec3 rimColor;\nuniform float rimPower;\nuniform float rimStrength;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * vPbr.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * vPbr.y;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vPbr.z;
        float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), rimPower);
        totalEmissiveRadiance += rimColor * rimF * rimStrength * (0.35 + 0.65 * diffuseColor.rgb) * (1.0 - vPbr.z);`,
      );
  };
  m.customProgramCacheKey = () => (flash ? "foe-pbr-flash" : "foe-pbr");
  return m;
}

export const FOE_MAT = foeMaterial(false);
/** Hit flash: the same material, brightened (swapped in for 0.12 s after a hit). */
export const FOE_FLASH = foeMaterial(true);
