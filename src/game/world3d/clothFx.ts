// Run 159 NPC_CLOTH (brief 19: clothing, not stacked primitives): soft pleats for skirts and dresses. Each vertex
// below `top` is pushed out and in on a radial wave that deepens toward the hem, and the hem line itself waves a
// little, so a skirt reads as gathered cloth instead of a smooth cone. Works on any lathe/cylinder around Y.
import type * as THREE from "three";

export function pleat(g: THREE.BufferGeometry, top: number, bottom: number, n = 12, amp = 0.05) {
  const p = g.getAttribute("position");
  const span = top - bottom || 1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.min(1, Math.max(0, (top - y) / span));
    if (t <= 0) continue;
    const a = Math.atan2(x, z);
    const w = Math.cos(n * a);
    const k = 1 + amp * t * t * w;
    p.setX(i, x * k);
    p.setZ(i, z * k);
    if (t > 0.9) p.setY(i, y + 0.012 * w * (t - 0.9) * 10);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
