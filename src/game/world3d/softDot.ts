import * as THREE from "three";

/**
 * Run 290: one shared soft round sprite for every THREE.Points material. Without a map, WebGL draws each point as
 * a hard square (Payton saw "white squares floating around"). Same falloff as the Run 286 Deepwood fireflies.
 */
let tex: THREE.CanvasTexture | null = null;
export function softDot(): THREE.Texture | null {
  if (tex) return tex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.6)");
  grd.addColorStop(0.65, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
