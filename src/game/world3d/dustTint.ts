import * as THREE from "three";
import { snowW, volcanoW } from "./island/islandShape";

/** Run 401 DUST_TINT: hoof and tyre dust takes the colour of the land: tan on meadow, white-blue spray on snow, grey ash by the volcano. */
const TAN = new THREE.Color("#e6d8b8");
const SNOW = new THREE.Color("#f4f8ff");
const ASH = new THREE.Color("#8d8782");
const TAN_E = new THREE.Color("#5a4a32");
const SNOW_E = new THREE.Color("#7a8aa0");
const ASH_E = new THREE.Color("#2e2a28");

/** Blend weights (0..1) for snow and ash at a spot; snow wins ties. Pure. */
export function dustWeights(x: number, z: number): { snow: number; ash: number } {
  const snow = Math.min(1, snowW(x, z));
  const ash = Math.min(1 - snow, volcanoW(x, z));
  return { snow, ash };
}

/** Write the blended dust colour and emissive into a material. */
export function applyDustTint(mat: THREE.MeshLambertMaterial, x: number, z: number) {
  const { snow, ash } = dustWeights(x, z);
  mat.color.copy(TAN).lerp(SNOW, snow).lerp(ASH, ash);
  mat.emissive.copy(TAN_E).lerp(SNOW_E, snow).lerp(ASH_E, ash);
  // Run 402: white on white snow vanished, so snow spray is denser and ash a touch heavier.
  mat.opacity = 0.36 + 0.2 * snow + 0.08 * ash;
}
