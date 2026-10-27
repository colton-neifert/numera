import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, standingInWater } from "./field";
import { live } from "./live";
import { BALLOON_STOPS, flyTo } from "./balloonFlight";
import { seenHush } from "./hidden";
import { useGame } from "../store";
import { sfx } from "../audio";

/**
 * Run 158 BALLOON_CHART (Payton): Gale holds a real parchment map in the basket and the camera leans in onto it
 * (no flat screen overlay). The chart is drawn from the world itself (heightAt + water), sepia inked; places you
 * have not found yet lie under a cloud of fog and have no pin. Only real stops are pins: hover lifts and lights a
 * pin, a tap flies there.
 */
const CW = 1.04;
const CH = 0.78;

/** Which quest flag proves you have found a stop (no flag: a home place, always known). */
const NEED: Record<string, string | undefined> = { wild: "map_wild", shrine: "map_oldroot", hush: "hush" };
export function stopKnown(id: string, quests: Record<string, number> | undefined) {
  const n = NEED[id];
  if (!n) return true;
  if (n === "hush") return seenHush();
  return (quests?.[n] ?? 0) >= 1;
}

export function chartBounds() {
  const xs = BALLOON_STOPS.map((s) => s.x);
  const zs = BALLOON_STOPS.map((s) => s.z);
  let x0 = Math.min(...xs) - 34, x1 = Math.max(...xs) + 34, z0 = Math.min(...zs) - 34, z1 = Math.max(...zs) + 34;
  // Keep the parchment's aspect (CW:CH) so the land is not stretched.
  const w = x1 - x0, h = z1 - z0, want = CW / CH;
  if (w / h < want) { const add = (h * want - w) / 2; x0 -= add; x1 += add; } else { const add = (w / want - h) / 2; z0 -= add; z1 += add; }
  return { x0, x1, z0, z1 };
}

/** Pose of the held chart: a little ahead of the hero at chest height, tipped up toward his eyes. */
export function chartPose() {
  const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
  // Held out in front, below the eye line; the camera looks down over the hero's head onto it.
  const c = new THREE.Vector3(live.x + fx * 1.15, live.y + 1.62, live.z + fz * 1.15);
  const eye = new THREE.Vector3(live.x - fx * 0.1, live.y + 2.75, live.z - fz * 0.1);
  return { c, eye };
}

function drawChart(known: (id: string) => boolean) {
  const W = 512, H = Math.round((512 * CH) / CW);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const { x0, x1, z0, z1 } = chartBounds();
  const img = g.createImageData(W, H);
  const step = 2;
  const seen = BALLOON_STOPS.filter((s) => known(s.id));
  for (let py = 0; py < H; py += step) {
    for (let px = 0; px < W; px += step) {
      const x = x0 + ((px + 1) / W) * (x1 - x0);
      const z = z0 + ((py + 1) / H) * (z1 - z0);
      const h = heightAt(x, z);
      const wet = standingInWater(x, z);
      const hx = heightAt(x + 3, z) - heightAt(x - 3, z);
      const shade = Math.max(-1, Math.min(1, -hx * 0.35));
      let r: number, gg: number, b: number;
      if (wet) { r = 86; gg = 138; b = 168; }
      else {
        // Inked land: soft green lowland, tan hills, brown heights, with hill shading.
        const t = Math.max(0, Math.min(1, (h - 1) / 10));
        r = 168 + t * 30; gg = 184 - t * 50; b = 118 - t * 40;
      }
      r += shade * 46; gg += shade * 40; b += shade * 30;
      // Fog: far from every place you know.
      let dn = 1e9;
      for (const s of seen) dn = Math.min(dn, Math.hypot(x - s.x, z - s.z));
      dn = Math.min(dn, Math.hypot(x - live.x, z - live.z));
      const n = Math.sin(x * 0.11 + z * 0.07) * Math.cos(z * 0.13 - x * 0.05);
      const fog = Math.max(0, Math.min(1, (dn - 70 + n * 16) / 32));
      r = r * (1 - fog) + 226 * fog; gg = gg * (1 - fog) + 216 * fog; b = b * (1 - fog) + 190 * fog;
      for (let oy = 0; oy < step; oy++) for (let ox = 0; ox < step; ox++) {
        const i = ((py + oy) * W + px + ox) * 4;
        img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  // Inked contour-ish edge: darken the border, burn the corners.
  const grd = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  grd.addColorStop(0, "rgba(90,60,30,0)");
  grd.addColorStop(1, "rgba(90,60,30,0.55)");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#6a4a2a";
  g.lineWidth = 6;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.font = "bold 22px serif";
  g.fillStyle = "#5a3a1c";
  g.textAlign = "center";
  g.fillText("Gale's Map", W / 2, 34);
  g.font = "bold 16px serif";
  g.fillText("N", W - 30, 34);
  g.fillText("↑", W - 30, 52);
  // Labels for known stops (pins are 3D on top).
  g.font = "bold 15px serif";
  for (const s of seen) {
    const px = ((s.x - x0) / (x1 - x0)) * W, py = ((s.z - z0) / (z1 - z0)) * H;
    g.fillStyle = "rgba(255,246,220,0.85)";
    const w = g.measureText(s.label).width + 8;
    g.fillRect(px - w / 2, py + 10, w, 18);
    g.fillStyle = "#4a2e14";
    g.fillText(s.label, px, py + 24);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function Pin({ id, u, v, here }: { id: string; u: number; v: number; here: boolean }) {
  const g = useRef<THREE.Group>(null);
  const head = useRef<THREE.MeshLambertMaterial>(null);
  useFrame((_, dt) => {
    const hot = live.balloonHover === id && !here;
    if (g.current) {
      const s = g.current.scale.x + ((hot ? 1.45 : 1) - g.current.scale.x) * Math.min(1, dt * 14);
      g.current.scale.setScalar(s);
      g.current.position.z = 0.012 + (hot ? 0.03 : 0);
    }
    if (head.current) head.current.emissiveIntensity = hot ? 0.9 : 0.15;
  });
  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (!here) { live.balloonHover = id; document.body.style.cursor = "pointer"; } };
  const out = () => { if (live.balloonHover === id) live.balloonHover = ""; document.body.style.cursor = ""; };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (here || !live.balloonMap) return;
    const s = BALLOON_STOPS.find((q) => q.id === id)!;
    live.balloonHover = "";
    document.body.style.cursor = "";
    sfx.select();
    flyTo(s.x, s.z);
  };
  return (
    <group ref={g} position={[(u - 0.5) * CW, (0.5 - v) * CH, 0.012]} onPointerOver={over} onPointerOut={out} onClick={click} name={`balloonPin-${id}`}>
      {/* invisible, generous hit target so small fingers on an iPad find it */}
      <mesh position={[0, 0.02, 0.01]}>
        <circleGeometry args={[0.045, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.03, 5]} />
        <meshLambertMaterial color="#5a4a3a" />
      </mesh>
      <mesh position={[0, 0.0, 0.03]}>
        <sphereGeometry args={[here ? 0.012 : 0.016, 10, 8]} />
        <meshLambertMaterial ref={head} color={here ? "#f2b632" : "#d8433a"} emissive={here ? "#f2b632" : "#ff5a40"} emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}

export function BalloonChart() {
  const g = useRef<THREE.Group>(null);
  const [open, setOpen] = useState(false);
  const quests = useGame((s) => s.quests);
  const known = useMemo(() => (id: string) => stopKnown(id, quests), [quests]);
  const tex = useMemo(() => (open ? drawChart(known) : null), [open, known]);
  useEffect(() => () => tex?.dispose(), [tex]);
  useFrame(() => {
    const on = Boolean(live.balloonRide && live.balloonMap);
    if (on !== open) setOpen(on);
    if (!g.current || !on) return;
    const { c, eye } = chartPose();
    g.current.position.copy(c);
    g.current.lookAt(eye);
  });
  if (!open || !tex) return null;
  const { x0, x1, z0, z1 } = chartBounds();
  return (
    <group ref={g} name="balloonChart">
      <mesh>
        <planeGeometry args={[CW, CH]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* the two rolled ends of the scroll, held in Gale's hands */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * (CW / 2 + 0.02), 0, 0]}>
          <cylinderGeometry args={[0.028, 0.028, CH + 0.06, 10]} />
          <meshLambertMaterial color="#c9a46a" />
        </mesh>
      ))}
      {BALLOON_STOPS.filter((s) => known(s.id)).map((s) => (
        <Pin key={s.id} id={s.id} u={(s.x - x0) / (x1 - x0)} v={(s.z - z0) / (z1 - z0)} here={Math.hypot(s.x - live.balloonX, s.z - live.balloonZ) < 12} />
      ))}
    </group>
  );
}
