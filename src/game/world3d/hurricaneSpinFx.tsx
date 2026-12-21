// NUM-113 (Kal, Dec 21): Swirling wind charge/hurricane VFX + cute cartoon circling birds & stars when dizzy.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

const CHARGE_COLS = ["#6ec8ff", "#6ec8ff", "#ffd84a", "#ff8438"] as const;

/**
 * Swirling wind ring & vortex ribbons around the hero while charging or unleashing a Hurricane Spin.
 * Mounted inside the hero's root group (keeps SpinGlow() in spinGlow.tsx returning null).
 */
export function HurricaneSpinFx() {
  const root = useRef<THREE.Group>(null);
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const ring3 = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const mat1 = useRef<THREE.MeshBasicMaterial>(null);
  const mat2 = useRef<THREE.MeshBasicMaterial>(null);
  const mat3 = useRef<THREE.MeshBasicMaterial>(null);

  const sparkDirs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        a: (i / 8) * Math.PI * 2,
        r: 0.72 + (i % 3) * 0.24,
        h: 0.25 + (i % 4) * 0.26,
      })),
    [],
  );

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = root.current;
    if (!g) return;
    const active = live.charging || live.spinning;
    g.visible = active;
    if (!active) return;

    const t = live.playT;
    if (live.charging) {
      const c = Math.max(0.08, Math.min(1, live.chargeU));
      const lvl = Math.min(3, Math.max(0, live.chargeLvl));
      const col = CHARGE_COLS[lvl]!;
      const speed = 3.5 + c * 9.5;
      if (ring1.current && mat1.current) {
        ring1.current.visible = true;
        ring1.current.rotation.z += dt * speed;
        const s = 0.65 + c * 0.7 + Math.sin(t * 14) * 0.05;
        ring1.current.scale.set(s, s, 1);
        ring1.current.position.y = 0.14;
        mat1.current.color.set(col);
        mat1.current.opacity = 0.25 + c * 0.45;
      }
      if (ring2.current && mat2.current) {
        ring2.current.visible = lvl >= 2;
        ring2.current.rotation.z -= dt * (speed * 1.3);
        const s = 0.95 + c * 0.55;
        ring2.current.scale.set(s, s, 1);
        ring2.current.position.y = 0.65 + Math.sin(t * 9) * 0.08;
        mat2.current.color.set(lvl >= 3 ? "#ffe066" : "#a8f0ff");
        mat2.current.opacity = lvl >= 2 ? 0.35 + c * 0.35 : 0;
      }
      if (ring3.current) ring3.current.visible = false;
      if (sparks.current) {
        sparks.current.visible = lvl >= 1;
        sparks.current.rotation.y += dt * (4 + c * 10);
        const sc = 0.65 + c * 0.55;
        sparks.current.scale.setScalar(sc);
      }
    } else if (live.spinning) {
      const hurricane = Boolean(live.spinHurricane);
      const u = Math.min(1, live.spinU);
      const fade = Math.sin(u * Math.PI);
      const col = hurricane ? (live.spinLvl >= 3 ? "#ffae42" : "#7ee8ff") : "#8fd8ff";
      if (ring1.current && mat1.current) {
        ring1.current.visible = true;
        ring1.current.rotation.z += dt * (hurricane ? 18 : 11);
        const s = (hurricane ? 1.55 : 1.1) * (0.85 + fade * 0.35);
        ring1.current.scale.set(s, s, 1);
        ring1.current.position.y = 0.35;
        mat1.current.color.set(col);
        mat1.current.opacity = 0.48 * fade;
      }
      if (ring2.current && mat2.current) {
        ring2.current.visible = true;
        ring2.current.rotation.z -= dt * (hurricane ? 22 : 13);
        const s = (hurricane ? 1.95 : 1.25) * (0.8 + fade * 0.35);
        ring2.current.scale.set(s, s, 1);
        ring2.current.position.y = 0.85 + Math.sin(t * 20) * 0.1;
        mat2.current.color.set("#ffffff");
        mat2.current.opacity = (hurricane ? 0.52 : 0.3) * fade;
      }
      if (ring3.current && mat3.current) {
        ring3.current.visible = hurricane;
        ring3.current.rotation.z += dt * 25;
        const s = 1.45 * (0.85 + fade * 0.3);
        ring3.current.scale.set(s, s, 1);
        ring3.current.position.y = 1.32 + Math.cos(t * 18) * 0.08;
        mat3.current.color.set("#ffe680");
        mat3.current.opacity = 0.42 * fade;
      }
      if (sparks.current) {
        sparks.current.visible = true;
        sparks.current.rotation.y += dt * (hurricane ? 19 : 10);
        sparks.current.scale.setScalar(hurricane ? 1.5 : 1.05);
      }
    }
  });

  return (
    <group ref={root} visible={false} name="hurricaneSpinFx">
      <mesh ref={ring1} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
        <torusGeometry args={[0.92, 0.045, 8, 28]} />
        <meshBasicMaterial ref={mat1} color="#6ec8ff" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring2} rotation={[-Math.PI / 2 + 0.16, 0, 0]} position={[0, 0.72, 0]} visible={false}>
        <torusGeometry args={[1.05, 0.038, 8, 28]} />
        <meshBasicMaterial ref={mat2} color="#ffffff" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring3} rotation={[-Math.PI / 2 - 0.16, 0, 0]} position={[0, 1.3, 0]} visible={false}>
        <torusGeometry args={[0.88, 0.032, 8, 24]} />
        <meshBasicMaterial ref={mat3} color="#ffe680" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={sparks} visible={false}>
        {sparkDirs.map((d, i) => (
          <mesh key={i} position={[Math.cos(d.a) * d.r, d.h, Math.sin(d.a) * d.r]}>
            <octahedronGeometry args={[i % 2 === 0 ? 0.075 : 0.055, 0]} />
            <meshBasicMaterial color={i % 2 === 0 ? "#fff4a3" : "#9beeff"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Cute cartoon circling birds & golden stars orbiting above the hero's head while dizzy (live.dizzyT > 0).
 */
export function DizzyBirdsRing() {
  const ring = useRef<THREE.Group>(null);
  const birds = useRef<(THREE.Group | null)[]>([]);
  const wingsL = useRef<(THREE.Mesh | null)[]>([]);
  const wingsR = useRef<(THREE.Mesh | null)[]>([]);

  const items = useMemo(
    () => [
      { kind: "bird" as const, angle: 0, color: "#ffd83b" },
      { kind: "star" as const, angle: Math.PI / 3, color: "#fff275" },
      { kind: "bird" as const, angle: (Math.PI * 2) / 3, color: "#68d4ff" },
      { kind: "star" as const, angle: Math.PI, color: "#ffbe44" },
      { kind: "bird" as const, angle: (Math.PI * 4) / 3, color: "#ff90b8" },
      { kind: "star" as const, angle: (Math.PI * 5) / 3, color: "#fff275" },
    ],
    [],
  );

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = ring.current;
    if (!g) return;
    const dizzy = live.dizzyT > 0 && !live.spinning;
    g.visible = dizzy;
    if (!dizzy) return;

    const t = live.playT;
    const fade = Math.min(1, live.dizzyT / 0.35);
    g.rotation.y += dt * 4.4;
    g.rotation.z = Math.sin(t * 5.2) * 0.16;
    g.rotation.x = Math.cos(t * 4.3) * 0.12;
    g.scale.setScalar(0.85 + 0.15 * fade);

    const flap = Math.sin(t * 26) * 0.72;
    for (let i = 0; i < 3; i++) {
      const b = birds.current[i];
      if (b) b.position.y = Math.sin(t * 8 + i * 2.1) * 0.045;
      const wl = wingsL.current[i];
      const wr = wingsR.current[i];
      if (wl) wl.rotation.z = 0.25 + flap;
      if (wr) wr.rotation.z = -0.25 - flap;
    }
  });

  let birdIdx = 0;
  return (
    <group ref={ring} position={[0, 0.62, 0]} visible={false} name="dizzyBirdsRing">
      {items.map((it, i) => {
        const r = 0.38;
        const x = Math.cos(it.angle) * r;
        const z = Math.sin(it.angle) * r;
        if (it.kind === "star") {
          return (
            <group key={i} position={[x, 0.02, z]} rotation={[0, -it.angle, 0]}>
              <mesh rotation={[0, 0, Math.PI / 4]}>
                <octahedronGeometry args={[0.058, 0]} />
                <meshBasicMaterial color={it.color} toneMapped={false} />
              </mesh>
            </group>
          );
        }
        const bi = birdIdx++;
        return (
          <group
            key={i}
            ref={(el) => {
              birds.current[bi] = el;
            }}
            position={[x, 0, z]}
            rotation={[0, -it.angle + Math.PI, 0]}
          >
            {/* Round cartoon bird body */}
            <mesh>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshBasicMaterial color={it.color} toneMapped={false} />
            </mesh>
            {/* Tiny orange beak */}
            <mesh position={[0, 0.005, 0.068]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.022, 0.045, 5]} />
              <meshBasicMaterial color="#ff7a1a" toneMapped={false} />
            </mesh>
            {/* Left & right flapping cartoon wings */}
            <mesh
              ref={(el) => {
                wingsL.current[bi] = el;
              }}
              position={[-0.058, 0.015, 0]}
            >
              <boxGeometry args={[0.065, 0.014, 0.048]} />
              <meshBasicMaterial color={it.color} toneMapped={false} />
            </mesh>
            <mesh
              ref={(el) => {
                wingsR.current[bi] = el;
              }}
              position={[0.058, 0.015, 0]}
            >
              <boxGeometry args={[0.065, 0.014, 0.048]} />
              <meshBasicMaterial color={it.color} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
