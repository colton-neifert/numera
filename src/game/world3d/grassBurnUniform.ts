import * as THREE from "three";

/** Run 330 GRASS_FIRE: charred grass patches for the lush grass shader (x, z, charred radius, black amount). */
export const grassBurns: THREE.Vector4[] = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0));
