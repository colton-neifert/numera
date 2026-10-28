// Run 158 SWING_TRAIL (Payton's combat brief 7): the old swing FX were a pale torus "line" floating in front of the
// hero and a glowing circle on the ground at a spin release. Both are gone; the blade itself now leaves a short,
// colourful ribbon along the exact path it cut (sampled from the hero's blade every frame, smoothed with a
// Catmull-Rom pass so a 30 fps iPad still draws a clean curve). Additive vertex colours, no texture, one draw call.
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

const LIFE = 0.17; // seconds a slice stays on screen
const MAX = 20; // raw samples kept
const SUB = 3; // smoothing steps between samples
const VERTS = (MAX - 1) * SUB + 1;

// colour ramps, newest (at the blade) -> oldest (the tail)
const RAMPS: Record<string, string[]> = {
  steel: ["#fff0a0", "#ffb43a", "#38d8ff", "#b85aff"],
  fire: ["#fff2c0", "#ffc23a", "#ff6a1e", "#d81e3a"],
  ice: ["#ffffff", "#b8f4ff", "#46b8ff", "#5a62ff"],
  knife: ["#ffffff", "#d8e4f0", "#8aa8c8", "#6a7ab0"],
};
const LVL = ["", "#5aa8ff", "#ffd84a", "#ff4a3a"];

type S = { b: THREE.Vector3; t: THREE.Vector3; age: number };

function cr(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, u: number, out: THREE.Vector3) {
  const u2 = u * u, u3 = u2 * u;
  out.set(0, 0, 0)
    .addScaledVector(p0, -0.5 * u3 + u2 - 0.5 * u)
    .addScaledVector(p1, 1.5 * u3 - 2.5 * u2 + 1)
    .addScaledVector(p2, -1.5 * u3 + 2 * u2 + 0.5 * u)
    .addScaledVector(p3, 0.5 * u3 - 0.5 * u2);
  return out;
}

export function SwordTrail() {
  const { scene } = useThree();
  const bladeObj = useRef<THREE.Object3D | null>(null);
  const samples = useRef<S[]>([]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(VERTS * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(VERTS * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < VERTS - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    return g;
  }, []);
  const mesh = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => ({ b: new THREE.Vector3(), t: new THREE.Vector3(), cols: [] as THREE.Color[], key: "" }), []);
  useFrame((_, dtRaw) => {
    // QA (screenshots/_r158swing.mjs): window.__trailHold freezes the trail so a slow headless shot can catch it.
    if ((window as unknown as { __trailHold?: boolean }).__trailHold) return;
    const dt = Math.min(0.1, dtRaw);
    if (!bladeObj.current || !bladeObj.current.parent) bladeObj.current = scene.getObjectByName("heroBlade") ?? null;
    const bl = bladeObj.current;
    const arr = samples.current;
    for (const s of arr) s.age += dt;
    while (arr.length && arr[0]!.age > LIFE) arr.shift();
    const cutting = Boolean(bl && bl.visible && live.holding === "sword" && ((live.swinging && live.swingU > 0.04 && live.swingU < 0.9) || live.spinning));
    if (cutting && bl) {
      bl.updateWorldMatrix(true, false);
      const b = new THREE.Vector3(0, -0.2, 0).applyMatrix4(bl.matrixWorld);
      const t = new THREE.Vector3(0, -0.74, 0).applyMatrix4(bl.matrixWorld);
      const last = arr[arr.length - 1];
      if (!last || last.t.distanceToSquared(t) > 0.0004) arr.push({ b, t, age: 0 });
      while (arr.length > MAX) arr.shift();
    }
    const m = mesh.current;
    if (!m) return;
    if (arr.length < 2) {
      m.visible = false;
      return;
    }
    m.visible = true;
    // colours for this blade (a charged spin takes the charge colour at the head)
    const key = (live.blade || "steel") + (live.spinning ? live.spinLvl : 0);
    if (key !== tmp.key) {
      tmp.key = key;
      const ramp = [...(RAMPS[live.blade] ?? RAMPS.steel!)];
      if (live.spinning && live.spinLvl > 0) ramp[1] = LVL[live.spinLvl]!;
      tmp.cols = ramp.map((c) => new THREE.Color(c));
    }
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    const n = arr.length;
    let v = 0;
    const c = new THREE.Color();
    for (let i = 0; i < n - 1; i++) {
      const p0 = arr[Math.max(0, i - 1)]!, p1 = arr[i]!, p2 = arr[i + 1]!, p3 = arr[Math.min(n - 1, i + 2)]!;
      const steps = i === n - 2 ? SUB + 1 : SUB;
      for (let s = 0; s < steps; s++) {
        const u = s / SUB;
        cr(p0.b, p1.b, p2.b, p3.b, u, tmp.b);
        cr(p0.t, p1.t, p2.t, p3.t, u, tmp.t);
        const age = p1.age + (p2.age - p1.age) * u;
        // f: 1 at the blade, 0 at the tail end of the slice
        const f = Math.max(0, 1 - age / LIFE);
        const along = Math.pow(1 - f, 0.65) * (tmp.cols.length - 1); // reach the colours quickly, not a long white head
        const k = Math.min(tmp.cols.length - 2, Math.floor(along));
        c.copy(tmp.cols[k]!).lerp(tmp.cols[k + 1]!, along - k);
        const bright = Math.pow(f, 0.8) * 0.95;
        // the inner edge (towards the hilt) is fainter, so the ribbon reads as a crescent, not a flag
        pos.setXYZ(v * 2, tmp.b.x, tmp.b.y, tmp.b.z);
        col.setXYZ(v * 2, c.r * bright * 0.25, c.g * bright * 0.25, c.b * bright * 0.25);
        pos.setXYZ(v * 2 + 1, tmp.t.x, tmp.t.y, tmp.t.z);
        col.setXYZ(v * 2 + 1, c.r * bright, c.g * bright, c.b * bright);
        v++;
        if (v >= VERTS) break;
      }
      if (v >= VERTS) break;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, (v - 1) * 6));
    geo.computeBoundingSphere();
  });
  return (
    <mesh ref={mesh} geometry={geo} visible={false} frustumCulled={false} renderOrder={996}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

// Run 158 BLADE_GLOW (Payton's combat brief 6): the charge used to float a separate glowing ball beside the hero.
// Now the blade itself glows: two crossed soft-edged cards along the blade (a canvas gradient, additive), ramping
// in with the charge and taking the level colour (blue, then yellow, then red). Sits inside the hero's blade group.
let GLOW_TEX: THREE.CanvasTexture | null = null;
function glowTex() {
  if (GLOW_TEX) return GLOW_TEX;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 64; x++) {
      const u = (x - 31.5) / 32, v = (y - 127.5) / 128;
      // a capsule falloff: bright core down the middle, soft at the edges and both ends
      const d = Math.sqrt(u * u + Math.pow(Math.max(0, Math.abs(v) - 0.72) / 0.28, 2));
      const a = Math.max(0, 1 - d);
      const k = Math.pow(a, 1.6) + Math.pow(Math.max(0, 1 - d * 3.2), 2) * 0.8;
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, k * 255);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  GLOW_TEX = new THREE.CanvasTexture(c);
  return GLOW_TEX;
}

export function BladeGlow() {
  const g = useRef<THREE.Group>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: glowTex(), color: "#5aa8ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    [],
  );
  const amt = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    const lvl = live.charging ? live.chargeLvl : 0;
    const want = live.charging ? Math.min(1, 0.35 + live.chargeU * 0.65) * (lvl > 0 ? 1 : 0.4) : 0;
    amt.current += (want - amt.current) * Math.min(1, dt * 10);
    g.current.visible = amt.current > 0.02;
    if (!g.current.visible) return;
    mat.color.set(LVL[Math.max(1, lvl)]!);
    const pulse = 1 + Math.sin(live.playT * (10 + lvl * 4)) * 0.12;
    mat.opacity = Math.min(1, amt.current * pulse);
    g.current.scale.set(0.8 + amt.current * 0.5 * pulse, 1, 1);
  });
  return (
    <group ref={g} visible={false} position={[0, -0.44, 0]}>
      <mesh material={mat} renderOrder={999}>
        <planeGeometry args={[0.34, 0.86]} />
      </mesh>
      <mesh material={mat} renderOrder={999} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.34, 0.86]} />
      </mesh>
    </group>
  );
}
