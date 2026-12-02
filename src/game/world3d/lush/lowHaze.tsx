/**
 * Run 377 LOW_HAZE (Payton: "the foggy dust stuff in some spots"): soft haze banks that sit in the Field's low
 * places (hollows, the river valley, the canyon floor), not a grey blanket over everything. Cheap on purpose for
 * iPad: a dozen camera-facing sprites sharing one tiny radial texture, no volumetrics, no extra lights. They take
 * the scene fog colour each frame (so they go golden-dusty at sunset, pale blue by day, navy at night), thicken a
 * little at evening and dawn, and fade out near the camera so they never hide the hero, foes or paths.
 *
 * Run 377b: banks are taller and denser at evening so they actually read as dust filling a hollow (not a faint
 * pancake streak), and a few are pinned to the canyon floor / vale river / vista mid-ground so the land cameras
 * can see them.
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
function hazeTex() {
  if (tex) return tex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 18, 1, 32, 18, 31);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,0.7)");
  gr.addColorStop(0.7, "rgba(255,255,255,0.22)");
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

/** Known hollows the land cameras actually look into: canyon floor, vale river, vista mid-ground. */
const PINNED: [number, number][] = [
  // Canyon floor along the river (z = -289).
  [80, -289],
  [10, -289],
  [-70, -289],
  [-150, -289],
  // Vista mid-ground, north of the north wall, along the look toward (-60, -190).
  [30, -220],
  [-50, -195],
  [-100, -155],
  // Vale river and an Oakstead-side hollow.
  [-20, -128],
  [90, -118],
  [40, -80],
];

function pushBank(out: Bank[], x: number, z: number, y: number, dep: number, minDist: number) {
  if (!Number.isFinite(y)) return false;
  if (out.some((o) => Math.hypot(o.x - x, o.z - z) < minDist)) return false;
  const s = out.length;
  // Taller than the first pass (~16 px pancakes at y+3.5) so a bank fills the hollow, not a flat streak.
  out.push({
    x,
    z,
    y: y + 8,
    w: 110 + Math.min(70, Math.max(0, dep) * 6),
    h: 24 + Math.min(14, Math.max(0, dep) * 0.9),
    seed: s,
  });
  return true;
}

/** Local low spots on a coarse grid, plus pinned hollows the vista/valley cameras can see. */
export function findLowSpots(max = 14): Bank[] {
  const out: Bank[] = [];
  for (const [x, z] of PINNED) {
    const y = heightAt(x, z);
    // Canyon floor and river beds are known hollows; give them a solid depression so they size up.
    const around = 0.5 * ((heightAt(x, z + 40) || y) + (heightAt(x, z - 40) || y));
    const dep = Math.max(6, (Number.isFinite(around) ? around : y) - y + 8);
    pushBank(out, x, z, y, dep, 50);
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
    if (pushBank(out, c.x, c.z, c.y, c.dep, 75)) {
      if (out.length >= max) break;
    }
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
    // Evening dust catches the low sun (golden); dawn/day stay a paler veil.
    col.current.lerp(WHITE, 0.16 * (1 - atmo.dusk)).lerp(GOLD, 0.4 * atmo.glow).lerp(atmo.sunColor, 0.35 * atmo.glow);
    const night = Math.max(0, Math.min(1, (atmo.dusk - 0.55) / 0.35));
    const dense = 0.22 + 0.58 * atmo.glow + 0.1 * Math.max(0, atmo.dusk - atmo.glow) * (1 - night) - 0.16 * night;
    const t = clock.elapsedTime;
    g.children.forEach((c, i) => {
      const b = banks[i]!;
      const sp = c as THREE.Sprite;
      const d = Math.hypot(camera.position.x - b.x, camera.position.z - b.z);
      // Never in your face: fades in from ~40 m and only reads as a bank across a valley.
      const near = Math.max(0, Math.min(1, (d - 40) / 50));
      const above = Math.max(0, Math.min(1, (camera.position.y - b.y + 8) / 14));
      const m = mats[i]!;
      m.color.copy(col.current);
      m.opacity = dense * near * (0.6 + 0.4 * above) * (0.88 + 0.12 * Math.sin(t * 0.07 + b.seed));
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
