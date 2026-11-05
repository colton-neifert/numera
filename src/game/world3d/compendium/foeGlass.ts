/** Run 177 batch 10 v2: see-through foe parts (Bubble Clutch's bubble skin, Whirlgust's wind). One shared material. */
import * as THREE from "three";
import { FOE_ENV } from "./foeMats";

export const FOE_GLASS = new THREE.MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.42,
  roughness: 0.12,
  metalness: 0.1,
  envMap: FOE_ENV,
  envMapIntensity: 1.3,
  depthWrite: false,
  side: THREE.DoubleSide,
  emissive: new THREE.Color("#203a4a"),
});
