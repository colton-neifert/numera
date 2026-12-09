/**
 * Run 430 THIN_WORDS (Payton 12/9: words above heads "shouldn't be really thick with that outline"): plain small
 * white words with a very soft shadow so they still read on bright grass and sky. Drawn once per text to a canvas
 * and cached; shown on a camera-facing sprite.
 */
import * as THREE from "three";

const cache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();

export function thinWordsTexture(text: string, color = "#ffffff") {
  const key = color + "|" + text;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const px = 44;
  const font = `600 ${px}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 24;
  const h = Math.ceil(px * 1.45);
  c.width = w;
  c.height = h;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const out = { tex, aspect: w / h };
  if (cache.size > 120) {
    const first = cache.keys().next().value as string;
    cache.get(first)?.tex.dispose();
    cache.delete(first);
  }
  cache.set(key, out);
  return out;
}

/** Show `text` on a sprite at height y (alpha 0 hides it). `hgt` is the word height in metres. */
export function setThinWords(sp: THREE.Sprite | null, text: string, alpha: number, hgt = 0.26, color?: string) {
  if (!sp) return;
  if (!text || alpha <= 0.01) {
    sp.visible = false;
    return;
  }
  const t = thinWordsTexture(text, color);
  const m = sp.material as THREE.SpriteMaterial;
  if (m.map !== t.tex) {
    m.map = t.tex;
    m.needsUpdate = true;
  }
  m.opacity = alpha;
  sp.scale.set(hgt * t.aspect, hgt, 1);
  sp.visible = true;
}
