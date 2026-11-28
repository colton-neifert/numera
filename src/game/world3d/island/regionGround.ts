import * as THREE from "three";
import { vnoise } from "./islandShape";
import { climateAt } from "./climate";

/**
 * Run 330: per-region ground for the new island places, laid over the shared island paint (same painted-noise
 * style as the dry earth and stone facets, so places stay one Numeria look, just their own ground).
 *   ash  : Ember Peak volcano — warm charcoal ash with rusty cinder drifts and darker basalt ribs.
 *   snow : the north peaks — patchy snow cover over the flats, blue-grey in hollows, rock shows on steep ground.
 *   mud  : the rainy marsh — dark wet earth with still grey-blue puddles in the low spots.
 *   sand : the sunny dunes — warm pale sand with soft wind ripples.
 *   litter: the pinewood — rusty needle litter with green moss patches.
 * Each blends in with the place's weather weight (climateAt), so borders fade over the same ~250 m as the light.
 */
const C = {
  ash: new THREE.Color("#4a4038"),
  ashLight: new THREE.Color("#6b5c50"),
  cinder: new THREE.Color("#7a4632"),
  basalt: new THREE.Color("#2f2a28"),
  snow: new THREE.Color("#eef2f4"),
  snowShade: new THREE.Color("#c4d2e0"),
  mud: new THREE.Color("#4e3f30"),
  mudDark: new THREE.Color("#3a3026"),
  puddle: new THREE.Color("#6f7f88"),
  sand: new THREE.Color("#d9bf8a"),
  sandWarm: new THREE.Color("#c9a26a"),
  needles: new THREE.Color("#7a5434"),
  moss: new THREE.Color("#4f6a32"),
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
  const c = climateAt(x, z);
  const flat = 1 - Math.min(1, Math.max(0, (slope - 0.55) * 2.2));
  if (c.snow > 0.02) {
    const patch = 0.78 + 0.22 * Math.min(1, Math.max(0, (vnoise(x * 0.03 + 7, z * 0.03 - 2) - 0.2) * 2.5));
    _g.copy(C.snow).lerp(C.snowShade, Math.max(0, 0.6 - vnoise(x * 0.11, z * 0.11)) * 0.9);
    out.lerp(_g, c.snow * patch * flat * 0.97);
  }
  if (c.rain > 0.02) {
    const n = vnoise(x * 0.06 - 4, z * 0.06 + 9);
    _g.copy(C.mud).lerp(C.mudDark, n);
    out.lerp(_g, c.rain * 0.55 * flat);
    const pud = Math.min(1, Math.max(0, (vnoise(x * 0.05 + 21, z * 0.05 - 13) - 0.66) * 7));
    if (pud > 0) out.lerp(C.puddle, c.rain * pud * flat * 0.85);
  }
  if (c.desert > 0.02) {
    const rip = 0.5 + 0.5 * Math.sin(x * 0.55 + z * 0.22 + vnoise(x * 0.03, z * 0.03) * 6);
    _g.copy(C.sand).lerp(C.sandWarm, rip * 0.45 + vnoise(x * 0.02 + 5, z * 0.02) * 0.3);
    out.lerp(_g, c.desert * 0.8 * flat);
  }
  if (c.forest > 0.02) {
    const m = Math.min(1, Math.max(0, (vnoise(x * 0.07 + 2, z * 0.07 + 31) - 0.5) * 3));
    _g.copy(C.needles).lerp(C.moss, m);
    _g.multiplyScalar(0.9 + vnoise(x * 0.5, z * 0.5) * 0.2);
    out.lerp(_g, c.forest * 0.6 * flat);
  }
}
