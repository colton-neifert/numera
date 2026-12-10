import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { atmo } from "./lush/atmo";
import { StaticMerge } from "./staticMerge";

/** Pass 5: the yard toadstools (sphere caps with sphere spots) read as toys; cottage yards grow flower clumps now. */
let _leaf: THREE.BufferGeometry | null = null;
let _bloom: THREE.BufferGeometry | null = null;
function leafGeo() {
  if (_leaf) return _leaf;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(0.09, 0.22, 0.015, 0.5);
  sh.quadraticCurveTo(-0.07, 0.24, 0, 0);
  _leaf = new THREE.ShapeGeometry(sh, 4);
  return _leaf;
}
function bloomGeo() {
  if (_bloom) return _bloom;
  const sh = new THREE.Shape();
  const n = 5;
  for (let k = 0; k <= n * 2; k++) {
    const a = (k / (n * 2)) * Math.PI * 2;
    const r = k % 2 ? 0.035 : 0.085;
    if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  _bloom = new THREE.ShapeGeometry(sh);
  _bloom.rotateX(-Math.PI / 2 + 0.35);
  return _bloom;
}
export function YardFlowers({ position, scale = 1, color = "#d23a3a" }: { position: [number, number, number]; scale?: number; color?: string }) {
  const leaves = Array.from({ length: 9 }, (_, k) => ({ a: k * 2.4, tilt: 0.35 + (k % 3) * 0.18, s: 0.8 + ((k * 7) % 4) * 0.12 }));
  const stalks = Array.from({ length: 5 }, (_, k) => ({ a: k * 1.9 + 0.4, r: 0.05 + (k % 2) * 0.07, h: 0.42 + ((k * 5) % 3) * 0.1 }));
  return (
    <group position={position} scale={scale}>
      {leaves.map((l, k) => (
        <group key={`l${k}`} rotation={[0, l.a, 0]}>
          <mesh geometry={leafGeo()} rotation={[l.tilt, 0, 0]} scale={l.s}>
            <meshLambertMaterial color={k % 2 ? "#4f7a34" : "#3e6a2a"} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {stalks.map((t, k) => (
        <group key={`s${k}`} position={[Math.cos(t.a) * t.r, 0, Math.sin(t.a) * t.r]}>
          <mesh position={[0, t.h / 2, 0]}>
            <cylinderGeometry args={[0.008, 0.012, t.h, 4]} />
            <meshLambertMaterial color="#4a6e2c" />
          </mesh>
          <mesh geometry={bloomGeo()} position={[0, t.h, 0]} rotation={[0, t.a, 0]}>
            <meshLambertMaterial color={k % 3 === 2 ? "#f2e6c8" : color} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

let _lantern: THREE.BufferGeometry | null = null;
function lanternGeo() {
  if (_lantern) return _lantern;
  const pts = [[0.001, -0.17], [0.07, -0.16], [0.13, -0.08], [0.15, 0.02], [0.12, 0.11], [0.06, 0.16], [0.001, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  _lantern = new THREE.LatheGeometry(pts, 10);
  return _lantern;
}

/** Run 449: the window box sits under the left window now, not in front of the door knob (it hid the knob). */
/** Lanterns, timber, and flower clumps so a cottage is not a bare box. */
export function MagicYard({ w, d, seed = 1 }: { w: number; d: number; seed?: number }) {
  const glow = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.intensity = 1.6 + Math.sin(clock.elapsedTime * 2.2 + seed) * 0.35;
  });
  const z = d * 0.5 + 0.2;
  // Run 107 (iPad perf): every part here is static (only the lantern light breathes), but the house bake skips the
  // yard (tagged live in house.tsx), so its ~33 meshes cost ~33 draws per house. Baked here: a handful.
  return (
    <StaticMerge>
      <mesh position={[-w * 0.22, 2.35, z]} rotation={[0, 0, 0.7]}>
        <boxGeometry args={[0.1, 1.35, 0.08]} />
        <meshLambertMaterial color="#4a301c" />
      </mesh>
      <mesh position={[w * 0.22, 2.35, z]} rotation={[0, 0, -0.7]}>
        <boxGeometry args={[0.1, 1.35, 0.08]} />
        <meshLambertMaterial color="#4a301c" />
      </mesh>
      <mesh position={[-w * 0.28, 1.38, z + 0.08]} castShadow>
        <boxGeometry args={[1.35, 0.1, 0.28]} />
        <meshLambertMaterial color="#5a3a22" />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <YardFlowers key={x} position={[x - w * 0.28, 1.43, z + 0.16]} scale={0.45} color={x < 0 ? "#e8d48a" : "#d45a68"} />
      ))}
      <group position={[w * 0.42, 2.15, z]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.7, 5]} />
          <meshLambertMaterial color="#3a2818" />
        </mesh>
        <mesh geometry={lanternGeo()}>
          <meshLambertMaterial color="#f4c878" emissive="#f0b040" emissiveIntensity={0.9} />
        </mesh>
        <pointLight ref={glow} color="#ffb060" intensity={1.8} distance={7} />
      </group>
      <YardFlowers position={[-w * 0.42, 0.0, z + 0.35]} scale={1.5} />
      <YardFlowers position={[w * 0.48, 0.0, z + 0.15]} scale={1.1} color="#c43a58" />
      <YardFlowers position={[-w * 0.15, 0.0, -d * 0.48]} scale={1.3} color="#e8a040" />
    </StaticMerge>
  );
}

/** A few soft circles along the sun, the way a lens flares in real light. */
export function SunGlints() {
  const group = useRef<THREE.Group>(null);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ camera }) => {
    if (!group.current) return;
    const sun = atmo.sunDir.clone().normalize();
    const ahead = sun.dot(camera.getWorldDirection(new THREE.Vector3())) > 0.15 && atmo.sunI > 0.25;
    group.current.visible = ahead;
    if (!ahead) return;
    const far = camera.position.clone().addScaledVector(sun, 40);
    group.current.children.forEach((child, i) => {
      const t = 0.22 + i * 0.11;
      child.position.lerpVectors(camera.position, far, t);
      child.lookAt(camera.position);
      const m = mats.current[i];
      if (m) m.opacity = 0.14 + Math.sin(performance.now() * 0.001 + i) * 0.04;
    });
  });
  const rings = [
    { s: 1.6, c: "#fff4d0" },
    { s: 0.7, c: "#ffd0a0" },
    { s: 1.1, c: "#ffe8a8" },
    { s: 0.45, c: "#fffaf0" },
    { s: 0.9, c: "#f0c8a0" },
  ];
  return (
    <group ref={group}>
      {rings.map((r, i) => (
        <mesh key={i} renderOrder={20}>
          <circleGeometry args={[r.s, 16]} />
          <meshBasicMaterial
            ref={(el) => {
              if (el) mats.current[i] = el;
            }}
            color={r.c}
            transparent
            opacity={0.16}
            depthWrite={false}
            depthTest={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}
