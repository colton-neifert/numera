/**
 * Run 377 LOW_HAZE (Payton: "the foggy dust stuff in some spots"): soft haze banks that sit in the Field's low
 * places (hollows, the river valley, the canyon floor), not a grey blanket over everything. Cheap on purpose for
 * iPad: a couple of dozen camera-facing sprites sharing one tiny radial texture, no volumetrics, no extra lights.
 *
 * Run 377c: the previous banks were one huge wide sprite per hollow whose texture still had alpha at the top/bottom
 * of the quad, so they read as a glass sheet with a dead-straight horizontal edge. Now each hollow is a few smaller
 * overlapping blobs, the texture dies to 0 well inside every side of the quad, and the puffs sit low so they don't
 * slice through tree trunks. depthTest stays on so haze never paints over the near ridge or the hero.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "../field";
import { atmo } from "./atmo";
import { live } from "../live";

let tex: THREE.CanvasTexture | null = null;
const WHITE = new THREE.Color("#ffffff");
const GOLD = new THREE.Color("#f0b45a");

/** Soft puff whose alpha is 0 well inside all four borders — never a hard quad edge. */
export function hazeTex() {
  if (tex) return tex;
  const S = 64;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, S, S);
  // Center slightly below mid so the puff is thicker at the bottom and fades up. Outer radius 22
  // still leaves a true-zero margin on every side (bottom: 64-38-22 = 4; sides: 32-22 = 10).
  const gr = g.createRadialGradient(32, 38, 1, 32, 38, 22);
  gr.addColorStop(0, "rgba(255,255,255,0.9)");
  gr.addColorStop(0.4, "rgba(255,255,255,0.42)");
  gr.addColorStop(0.75, "rgba(255,255,255,0.1)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

type Hollow = { x: number; z: number; y: number; seed: number };
type Blob = { x: number; z: number; y: number; w: number; h: number; seed: number };

/** Known hollows the land cameras actually look into: canyon floor, vale river, vista mid-ground. */
const PINNED: [number, number][] = [
  [80, -289],
  [10, -289],
  [-70, -289],
  [-150, -289],
  [30, -220],
  [-50, -195],
  [-100, -155],
  [-20, -128],
  [90, -118],
  [40, -80],
];

function pushHollow(out: Hollow[], x: number, z: number, y: number, minDist: number) {
  if (!Number.isFinite(y)) return false;
  if (out.some((o) => Math.hypot(o.x - x, o.z - z) < minDist)) return false;
  out.push({ x, z, y, seed: out.length });
  return true;
}

/** Local low spots on a coarse grid, plus pinned hollows the vista/valley cameras can see. */
export function findLowSpots(max = 12): Hollow[] {
  const out: Hollow[] = [];
  for (const [x, z] of PINNED) {
    pushHollow(out, x, z, heightAt(x, z), 50);
    if (out.length >= max) return out;
  }

  const step = 30;
  const R = 48;
  const cand: { x: number; z: number; y: number; dep: number }[] = [];
  for (let x = -270; x <= 270; x += step) {
    for (let z = -270; z <= 270; z += step) {
      const y = heightAt(x, z);
      if (!Number.isFinite(y)) continue;
      let sum = 0;
      let n = 0;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const h = heightAt(x + Math.cos(a) * R, z + Math.sin(a) * R);
        if (Number.isFinite(h)) {
          sum += h;
          n++;
        }
      }
      if (n < 6) continue;
      const dep = sum / n - y;
      if (dep > 1.8) cand.push({ x, z, y, dep });
    }
  }
  cand.sort((a, b) => b.dep - a.dep);
  for (const c of cand) {
    if (pushHollow(out, c.x, c.z, c.y, 75)) {
      if (out.length >= max) break;
    }
  }
  return out;
}

/** 2–3 overlapping puffs per hollow so the silhouette is lumpy dust, not one wide pancake. */
function blobsFromHollows(hollows: Hollow[], max = 28): Blob[] {
  const out: Blob[] = [];
  for (const h of hollows) {
    // Canyon-floor hollows stay narrower so the puff doesn't clip the gorge walls.
    const gorge = Math.abs(h.z + 289) < 20;
    const n = 3;
    for (let i = 0; i < n; i++) {
      if (out.length >= max) return out;
      const ang = h.seed * 1.7 + i * ((Math.PI * 2) / n);
      const rad = i === 0 ? 0 : gorge ? 10 + (h.seed % 4) : 16 + (h.seed % 6);
      let x = h.x + Math.cos(ang) * rad;
      let z = h.z + Math.sin(ang) * rad;
      let gy = heightAt(x, z);
      // If a satellite climbed a wall, snap back to the hollow floor so we don't get a high cut.
      if (!Number.isFinite(gy) || gy > h.y + 5) {
        x = h.x;
        z = h.z;
        gy = h.y;
      }
      const w = gorge ? 42 + ((h.seed * 7 + i * 5) % 12) : 62 + ((h.seed * 11 + i * 7) % 18);
      const ht = gorge ? 16 + ((h.seed * 3 + i * 2) % 5) : 20 + ((h.seed * 5 + i * 3) % 7);
      // Center low: visible mass sits near the ground and fades up, under tree mid-height.
      out.push({ x, z, y: gy + ht * 0.36, w, h: ht, seed: out.length });
    }
  }
  return out;
}

export function LowHaze() {
  const banks = useMemo(() => blobsFromHollows(findLowSpots(12), 28), []);
  if (import.meta.env.DEV && typeof window !== "undefined")
    (window as unknown as { __lowHaze?: Blob[] }).__lowHaze = banks;
  const mats = useMemo(
    () =>
      banks.map(
        () =>
          new THREE.SpriteMaterial({
            map: hazeTex(),
            transparent: true,
            depthWrite: false,
            depthTest: true,
            opacity: 0,
            fog: false,
            color: "#ffffff",
          }),
      ),
    [banks],
  );
  const group = useRef<THREE.Group>(null);
  const col = useRef(new THREE.Color());
  useFrame(({ scene, camera, clock }) => {
    const g = group.current;
    if (!g) return;
    const off = live.house || live.dungeon || (live.realm && live.realm !== "surface");
    g.visible = !off;
    if (off) return;
    const fog = scene.fog as THREE.Fog | null;
    if (fog) col.current.copy(fog.color);
    col.current.lerp(WHITE, 0.16 * (1 - atmo.dusk)).lerp(GOLD, 0.4 * atmo.glow).lerp(atmo.sunColor, 0.35 * atmo.glow);
    const night = Math.max(0, Math.min(1, (atmo.dusk - 0.55) / 0.35));
    // Per-blob opacity is lower than the old single-sheet banks; overlaps add up in the hollow.
    const dense = 0.2 + 0.48 * atmo.glow + 0.08 * Math.max(0, atmo.dusk - atmo.glow) * (1 - night) - 0.1 * night;
    const t = clock.elapsedTime;
    g.children.forEach((c, i) => {
      const b = banks[i]!;
      const sp = c as THREE.Sprite;
      const d = Math.hypot(camera.position.x - b.x, camera.position.z - b.z);
      const near = Math.max(0, Math.min(1, (d - 36) / 50));
      const above = Math.max(0, Math.min(1, (camera.position.y - b.y + 8) / 14));
      const m = mats[i]!;
      m.color.copy(col.current);
      m.opacity = dense * near * (0.6 + 0.4 * above) * (0.88 + 0.12 * Math.sin(t * 0.07 + b.seed));
      sp.position.x = b.x + Math.sin(t * 0.02 + b.seed) * 3;
    });
  });
  return (
    <group ref={group}>
      {banks.map((b, i) => (
        <sprite key={i} position={[b.x, b.y, b.z]} scale={[b.w, b.h, 1]} material={mats[i]} renderOrder={5} />
      ))}
    </group>
  );
}
