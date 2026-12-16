/** Run 474: shared vertex-colour helpers for soldier models. */
import * as THREE from "three";

/** Stripes: alternate base and band colour along one axis (scale banding, striped cloth). duty = share of each period that is band. */
export function bandPaint(g: THREE.BufferGeometry, base: string, band: string, axis: 0 | 1 | 2, period: number, duty = 0.45, seed = 1, offset = 0): THREE.BufferGeometry {
  const a = new THREE.Color(base), b = new THREE.Color(band);
  const p = g.getAttribute("position");
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = (axis === 0 ? p.getX(i) : axis === 1 ? p.getY(i) : p.getZ(i)) + offset;
    const f = v / period - Math.floor(v / period);
    const c = f < duty ? b : a;
    const k = 1 + (Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 - 0.5) * 0.08;
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
}

export const darker = (c: string, l = 0.14, s = 0) => new THREE.Color(c).offsetHSL(0, s, -l).getStyle();
export const lighter = (c: string, l = 0.14, s = 0) => new THREE.Color(c).offsetHSL(0, s, l).getStyle();
