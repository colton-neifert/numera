import { payOnce } from "./discovery";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, GROTTO_ROCKS, rockGone, vPull } from "./field";
import { MOUTH_ROCKS } from "./hidden";
import { live } from "./live";
import { useDisposable } from "./useDisposable";
import { glintNooks } from "./nooks";
import { BootPrints, ClawTrail, type PrintPt } from "./footprints";
import { standingInWater } from "./field";
import { useGame } from "../store";
import { sfx } from "../audio";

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
      <TrailBeast />
      <BootPrints path={TO_STUMP} color="#5a4630" opacity={0.42} stride={0.42} jitter={0.22} />
    </group>
  );
}

// Small zig-zagging prints (short stride, big jitter: "not a person's walk") from the south road to each secret.
const TO_PALE: PrintPt[] = [
  { ...vPull(-10.5, -126) },
  { ...vPull(-13, -130) },
  { ...vPull(-14.2, -133.5) },
  { ...vPull(-16.6, -136.4) },
];
const TO_STUMP: PrintPt[] = [
  { ...vPull(-38, -121) },
  { ...vPull(-41.5, -124) },
  { ...vPull(-44.6, -126.6) },
];

/** Big tracks from the south field to the grotto rock nearest spawn: the "something lives under there" clue. */
export const CLAW_TRAIL = (() => {
  const spawn = { ...vPull(2, -130) };
  const to = [...GROTTO_ROCKS].sort((a, b) => Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z))[0] ?? { ...vPull(-30, -150) };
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

/**
 * What made the claw trail: a big moss-backed burrower curled against the grotto rock. From a distance it reads as
 * a mossy mound. Come within 5 m and it uncurls, looks at you, sheds a few coins it was sitting on and squeezes
 * under the rock (the grotto is down there). Once per file (quest "clawBeast"); afterwards only the tracks remain.
 */
function TrailBeast() {
  const done = useGame((s) => (s.quests?.clawBeast ?? 0) > 0);
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const st = useRef({ phase: "sleep" as "sleep" | "wake" | "go", t: 0 });
  const rock = CLAW_TRAIL.to;
  const dx = CLAW_TRAIL.from.x - rock.x;
  const dz = CLAW_TRAIL.from.z - rock.z;
  const dl = Math.hypot(dx, dz) || 1;
  const at = { x: rock.x + (dx / dl) * 2.4, z: rock.z + (dz / dl) * 2.4 };
  const y = heightAt(at.x, at.z);
  useFrame((_, dt) => {
    const g = root.current;
    if (!g) return;
    const s = st.current;
    s.t += dt;
    const near = !live.house && Math.hypot(live.x - at.x, live.z - at.z) < 5;
    if (s.phase === "sleep") {
      g.scale.set(1, 0.62 + Math.sin(s.t * 1.3) * 0.03, 1);
      if (near) {
        s.phase = "wake";
        s.t = 0;
        sfx.thud();
        live.banner = "A sleeping creature woke up!";
        live.bannerMs = 2200;
      }
    } else if (s.phase === "wake") {
      const u = Math.min(1, s.t / 0.8);
      g.scale.set(1, 0.62 + 0.38 * u, 1);
      if (head.current) head.current.rotation.y = Math.atan2(live.x - at.x, live.z - at.z) - g.rotation.y;
      if (s.t > 2.2) {
        s.phase = "go";
        s.t = 0;
        const n = payOnce("clues#1", 10);
        if (n > 0) sfx.coin();
        useGame.getState().setQuest("clawBeast", 1);
        sfx.secretFound();
        live.hint = "It squeezed under the rock. Something down there is hollow.";
      }
    } else {
      const u = Math.min(1, s.t / 1.4);
      g.position.set(at.x + (rock.x - at.x) * u, y - 1.6 * u, at.z + (rock.z - at.z) * u);
      if (u >= 1) g.visible = false;
    }
  });
  if (done) return null;
  return (
    <group ref={root} position={[at.x, y, at.z]} rotation={[0, Math.atan2(dx, dz), 0]} name="claw-beast">
      <mesh position={[0, 0.75, 0]} scale={[1.25, 0.85, 1.6]} castShadow>
        <sphereGeometry args={[0.9, 10, 8]} />
        <meshLambertMaterial color="#4f5a34" flatShading />
      </mesh>
      {[-0.5, 0, 0.5].map((x) => (
        <mesh key={x} position={[x, 1.45, -0.1 + Math.abs(x) * 0.3]} rotation={[0.3, 0, x]}>
          <coneGeometry args={[0.16, 0.5, 5]} />
          <meshLambertMaterial color="#6a7a3a" flatShading />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.85, 1.35]}>
        <mesh scale={[0.8, 0.62, 0.9]} castShadow>
          <sphereGeometry args={[0.5, 9, 7]} />
          <meshLambertMaterial color="#5a6440" flatShading />
        </mesh>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.12, 0.4]}>
            <sphereGeometry args={[0.07, 6, 5]} />
            <meshBasicMaterial color="#f0d070" />
          </mesh>
        ))}
      </group>
      {[[-0.75, 0.9], [0.75, 0.9], [-0.75, -0.8], [0.75, -0.8]].map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x!, 0.22, z!]} castShadow>
          <cylinderGeometry args={[0.22, 0.28, 0.44, 6]} />
          <meshLambertMaterial color="#3e3a28" flatShading />
        </mesh>
      ))}
    </group>
  );
}
