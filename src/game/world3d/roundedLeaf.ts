import * as THREE from "three";

/** Rounded leaf with a short, smooth, pointed tip. Returns a fraction of the half-width. */
export function roundedLeafWidth(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  if (t < 0.43) {
    const q = (0.43 - t) / 0.43;
    return Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.15)));
  }
  if (t < 0.8) {
    const q = (t - 0.43) / 0.43;
    return Math.sqrt(Math.max(0, 1 - q * q));
  }
  const q0 = (0.8 - 0.43) / 0.43;
  const w0 = Math.sqrt(1 - q0 * q0);
  const m0 = (-q0 / w0 / 0.43) * 0.2;
  const m1 = -0.38;
  const u = (t - 0.8) / 0.2;
  return Math.max(0, (2 * u ** 3 - 3 * u * u + 1) * w0 + (u ** 3 - 2 * u * u + u) * m0 + (u ** 3 - u * u) * m1);
}

/** One unit-length rounded, pointed leaf, rooted at the origin and reaching along +x. */
export function roundedLeafGeo(): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  const rows = 16, cols = 2;
  for (let i = 0; i <= rows; i++) {
    const t = (1 - Math.cos((i / rows) * Math.PI)) * 0.5;
    for (let j = 0; j <= cols; j++) {
      const u = j - 1;
      pos.push(t, 0.22 * Math.sin(t * Math.PI * 0.75) + 0.035 * (1 - u * u) * Math.sin(t * Math.PI), u * 0.4 * roundedLeafWidth(t));
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j, c = a + cols + 1;
        idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
