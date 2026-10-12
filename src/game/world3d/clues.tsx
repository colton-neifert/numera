import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, GROTTO_ROCKS, rockGone } from "./field";
import { MOUTH_ROCKS } from "./hidden";
import { live } from "./live";
import { useDisposable } from "./useDisposable";
import { glintNooks } from "./nooks";
import { BootPrints, ClawTrail, type PrintPt } from "./footprints";
import { standingInWater } from "./field";

/**
 * Subtle discovery tells (meadow). No arrows: a faint draft of dust motes leaking from rocks that hide a passage,
 * a glint on unfound treasure that only catches from some view angles, and a trail of small odd prints that wander
 * toward the pale tree and the cracked stump.
 */
export function Clues() {
  return (
    <group>
      <DraftMotes />
      <TreasureGlint />
      <BootPrints path={TO_PALE} color="#5a4630" opacity={0.42} stride={0.42} jitter={0.22} />
      <ClawTrail from={CLAW_TRAIL.from} to={CLAW_TRAIL.to} skip={standingInWater} />
      <BootPrints path={TO_STUMP} color="#5a4630" opacity={0.42} stride={0.42} jitter={0.22} />
    </group>
  );
}

// Small zig-zagging prints (short stride, big jitter: "not a person's walk") from the south road to each secret.
const TO_PALE: PrintPt[] = [
  { x: -10.5, z: -126 },
  { x: -13, z: -130 },
  { x: -14.2, z: -133.5 },
  { x: -16.6, z: -136.4 },
];
const TO_STUMP: PrintPt[] = [
  { x: -38, z: -121 },
  { x: -41.5, z: -124 },
  { x: -44.6, z: -126.6 },
];

/** Big tracks from the south field to the grotto rock nearest spawn: the "something lives under there" clue. */
export const CLAW_TRAIL = (() => {
  const spawn = { x: 2, z: -130 };
  const to = [...GROTTO_ROCKS].sort((a, b) => Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z))[0] ?? { x: -30, z: -150 };
  const dx = spawn.x - to.x;
  const dz = spawn.z - to.z;
  const d = Math.hypot(dx, dz) || 1;
  const run = Math.min(28, d * 0.7);
  return { from: { x: to.x + (dx / d) * run, z: to.z + (dz / d) * run }, to: { x: to.x, z: to.z } };
})();

const MOTES_PER = 6;
const MAX_SPOTS = 6;

function DraftMotes() {
  const pts = useRef<THREE.Points>(null);
  const spots = useMemo(() => [...GROTTO_ROCKS.map((r) => ({ x: r.x, z: r.z })), ...MOUTH_ROCKS.map(([x, z]) => ({ x, z }))], []);
  const geo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOTES_PER * MAX_SPOTS * 3), 3));
    return g;
  }, []);
  // Soft round dot (radial falloff) so motes read as dust, not square pixels.
  const dot = useDisposable(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.45, "rgba(255,255,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(({ clock }) => {
    if (!pts.current) return;
    const arr = geo.attributes.position.array as Float32Array;
    const t = clock.elapsedTime;
    let k = 0;
    if (!live.house && !live.cave) {
      for (const s of spots) {
        if (k >= MAX_SPOTS * MOTES_PER) break;
        if (Math.hypot(s.x - live.x, s.z - live.z) > 22) continue;
        if (rockGone(s.x, s.z)) continue;
        const y0 = heightAt(s.x, s.z);
        for (let i = 0; i < MOTES_PER; i++) {
          // Each mote leaks from the rock's foot, drifts up and outward over ~3 s, then restarts.
          const u = (t * 0.33 + i / MOTES_PER + s.x * 0.013) % 1;
          const a = i * 1.9 + s.z * 0.1;
          const r = 0.9 + u * 0.8;
          arr[k * 3] = s.x + Math.cos(a + u) * r;
          arr[k * 3 + 1] = y0 + 0.15 + u * 1.3 + Math.sin(t * 2 + i) * 0.05;
          arr[k * 3 + 2] = s.z + Math.sin(a + u) * r;
          k++;
        }
      }
    }
    pts.current.visible = k > 0;
    geo.setDrawRange(0, k);
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={pts} geometry={geo} frustumCulled={false} visible={false}>
      <pointsMaterial map={dot} alphaTest={0.02} color="#e8e0cc" size={0.09} sizeAttenuation transparent opacity={0.5} depthWrite={false} />
    </points>
  );
}

/** A star glint on unfound treasure; bright only when the camera looks at it from within ~35 degrees of its "sun side". */
function TreasureGlint() {
  const group = useRef<THREE.Group>(null);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const list = useRef<{ id: string; x: number; z: number }[]>([]);
  const nextScan = useRef(0);
  const tex = useDisposable(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, "rgba(255,250,220,1)");
    grd.addColorStop(0.25, "rgba(255,230,150,0.6)");
    grd.addColorStop(1, "rgba(255,230,150,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = "rgba(255,250,230,0.9)";
    g.fillRect(15, 2, 2, 28);
    g.fillRect(2, 15, 28, 2);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(({ camera, clock }) => {
    if (clock.elapsedTime > nextScan.current) {
      nextScan.current = clock.elapsedTime + 1.5;
      list.current = glintNooks().slice(0, 8);
    }
    const t = clock.elapsedTime;
    for (let i = 0; i < 8; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const n = list.current[i];
      if (!n || live.house || live.night || Math.hypot(n.x - live.x, n.z - live.z) > 28) {
        m.visible = false;
        continue;
      }
      // The glint faces a fixed per-spot direction; the camera must view from that side.
      const face = (n.x * 0.37 + n.z * 0.11) % (Math.PI * 2);
      const vx = camera.position.x - n.x;
      const vz = camera.position.z - n.z;
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(vz, vx) - face), Math.cos(Math.atan2(vz, vx) - face)));
      const k = Math.max(0, 1 - ang / 0.6) * (0.6 + 0.4 * Math.sin(t * 3 + i));
      m.visible = k > 0.05;
      if (!m.visible) continue;
      m.position.set(n.x, heightAt(n.x, n.z) + 0.25, n.z);
      m.quaternion.copy(camera.quaternion);
      m.rotateZ(t * 0.8);
      m.scale.setScalar(0.25 + k * 0.3);
      (m.material as THREE.MeshBasicMaterial).opacity = k;
    }
    if (group.current) group.current.visible = !live.cave;
  });
  return (
    <group ref={group}>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
          renderOrder={5}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
