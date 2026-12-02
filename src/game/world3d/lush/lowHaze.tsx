/**
 * Run 377 LOW_HAZE (Payton: "the foggy dust stuff in some spots"): soft haze banks that sit in the Field's low
 * places (hollows, the river valley, the canyon floor), not a grey blanket over everything. Cheap on purpose for
 * iPad: a dozen camera-facing sprites sharing one tiny radial texture, no volumetrics, no extra lights. They take
 * the scene fog colour each frame (so they go golden-dusty at sunset, pale blue by day, navy at night), thicken a
 * little at evening and dawn, and fade out near the camera so they never hide the hero, foes or paths.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "../field";
import { atmo } from "./atmo";
import { live } from "../live";

let tex: THREE.CanvasTexture | null = null;
const WHITE = new THREE.Color("#ffffff");
function hazeTex() {
  if (tex) return tex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 18, 1, 32, 18, 31);
  gr.addColorStop(0, "rgba(255,255,255,0.95)");
  gr.addColorStop(0.45, "rgba(255,255,255,0.5)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.save();
  g.scale(1, 32 / 36);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 36);
  g.restore();
  tex = new THREE.CanvasTexture(c);
  return tex;
}

type Bank = { x: number; z: number; y: number; w: number; h: number; seed: number };

/** Local low spots on a coarse grid: points clearly lower than the ground around them. */
export function findLowSpots(max = 12): Bank[] {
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
  const out: Bank[] = [];
  for (const c of cand) {
    if (out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 75)) continue;
    const s = out.length;
    out.push({ x: c.x, z: c.z, y: c.y + 3.5, w: 120 + Math.min(60, c.dep * 6), h: 16 + Math.min(8, c.dep * 0.8), seed: s });
    if (out.length >= max) break;
  }
  return out;
}

export function LowHaze() {
  const banks = useMemo(() => findLowSpots(14), []);
  if (import.meta.env.DEV && typeof window !== "undefined") (window as unknown as { __lowHaze?: Bank[] }).__lowHaze = banks;
  const mats = useMemo(
    () =>
      banks.map(
        () =>
          new THREE.SpriteMaterial({ map: hazeTex(), transparent: true, depthWrite: false, opacity: 0, fog: false, color: "#ffffff" }),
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
    // Evening dust catches the low sun; dawn mist is softer and paler; noon stays a light veil.
    col.current.lerp(WHITE, 0.22 * (1 - atmo.dusk)).lerp(atmo.sunColor, 0.45 * atmo.glow);
    const night = Math.max(0, Math.min(1, (atmo.dusk - 0.55) / 0.35));
    const dense = 0.3 + 0.38 * atmo.glow + 0.14 * Math.max(0, atmo.dusk - atmo.glow) * (1 - night) - 0.12 * night;
    const t = clock.elapsedTime;
    g.children.forEach((c, i) => {
      const b = banks[i]!;
      const sp = c as THREE.Sprite;
      const d = Math.hypot(camera.position.x - b.x, camera.position.z - b.z);
      // Never in your face: fades in from ~35 m and only reads as a bank across a valley.
      const near = Math.max(0, Math.min(1, (d - 28) / 40));
      const above = Math.max(0, Math.min(1, (camera.position.y - b.y + 6) / 10));
      const m = mats[i]!;
      m.color.copy(col.current);
      m.opacity = dense * near * (0.55 + 0.45 * above) * (0.85 + 0.15 * Math.sin(t * 0.07 + b.seed));
      sp.position.x = b.x + Math.sin(t * 0.02 + b.seed) * 6;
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
