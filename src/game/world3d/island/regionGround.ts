import * as THREE from "three";
import { vnoise } from "./islandShape";

/**
 * Run 330: per-region ground for the new island places, laid over the shared island paint (same painted-noise
 * style as the dry earth and stone facets, so places stay one Numeria look, just their own ground).
 *   ash  : Ember Peak volcano — warm charcoal ash with rusty cinder drifts and darker basalt ribs.
 */
const C = {
  ash: new THREE.Color("#4a4038"),
  ashLight: new THREE.Color("#6b5c50"),
  cinder: new THREE.Color("#7a4632"),
  basalt: new THREE.Color("#2f2a28"),
};
const _g = new THREE.Color();

export type RegionPaint = { ash?: number };

export function regionGround(p: RegionPaint, x: number, z: number, y: number, slope: number, out: THREE.Color) {
  const ash = p.ash ?? 0;
  if (ash > 0.02) {
    const n = vnoise(x * 0.04 + 3.3, z * 0.04 - 8.1);
    const f = vnoise(x * 0.35, z * 0.35);
    _g.copy(C.ash).lerp(C.ashLight, Math.max(0, n - 0.45) * 1.4);
    _g.lerp(C.cinder, Math.max(0, vnoise(x * 0.018 - 5, z * 0.018 + 2) - 0.58) * 1.8);
    if (slope > 0.3) _g.lerp(C.basalt, Math.min(1, (slope - 0.3) * 1.4) * 0.6);
    _g.multiplyScalar(0.86 + f * 0.26 + Math.sin(y * 0.7 + n * 4) * 0.04);
    out.lerp(_g, ash);
  }
}
