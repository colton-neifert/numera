import { payOnce } from "./discovery";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { rockGeo, rockSolidMaterial } from "./rockMat";
import { useGame } from "../store";
import { sfx } from "../audio";

export const PALE = { x: 96, z: 408 };

export function collidePale(nx: number, nz: number, open: boolean) {
  const spots = [
    { x: PALE.x - 6, z: PALE.z - 2, hx: 2.2, hz: 1.8 },
    { x: PALE.x + 6, z: PALE.z + 2, hx: 2.2, hz: 1.6 },
    { x: PALE.x, z: PALE.z + 7, hx: 1.2, hz: 1.2 },
    { x: PALE.x - 8, z: PALE.z + 6, hx: 1.4, hz: 1.4 },
  ];
  for (const s of spots) {
    if (Math.abs(nx - s.x) < s.hx && Math.abs(nz - s.z) < s.hz) {
      const dx = nx - s.x;
      const dz = nz - s.z;
      if (Math.abs(dx) / s.hx > Math.abs(dz) / s.hz) return { x: s.x + Math.sign(dx || 1) * s.hx, z: nz };
      return { x: nx, z: s.z + Math.sign(dz || 1) * s.hz };
    }
  }
  if (!open && Math.abs(nx - (PALE.x + 1)) < 1.3 && Math.abs(nz - (PALE.z - 6)) < 0.8) {
    return { x: nx, z: nz > PALE.z - 6 ? PALE.z - 5 : PALE.z - 7 };
  }
  return null;
}

export function stepPale(talk: boolean) {
  if (!talk || (live.realm && live.realm !== "surface")) return false;
  if (Math.hypot(live.x - (PALE.x + 3), live.z - PALE.z) < 2.2) {
    const night = live.night;
    live.banner = night
      ? "Brann keeps the stones after dark. The gate still wants the mountain crystal."
      : "Brann walks the ruins by day. The pale gate opens for the mountain crystal.";
    return true;
  }
  return false;
}

export function PaleStones() {
  const door = useRef<THREE.Mesh>(null);
  const brann = useRef<THREE.Group>(null);
  const wolf = useRef<THREE.Group>(null);
  const got = useRef(false);
  const nip = useRef(0);
  useFrame((_, dt) => {
    const open = Boolean(useGame.getState().quests?.rangeCrystal);
    if (door.current) door.current.position.y = (open ? -2 : 1.3) + heightAt(PALE.x + 1, PALE.z - 6) - heightAt(PALE.x, PALE.z);
    const t = performance.now() * 0.001;
    if (brann.current) {
      if (live.night) brann.current.position.set(3, 0, 0);
      else brann.current.position.set(Math.sin(t * 0.35) * 3.2, 0, 1 + Math.cos(t * 0.35) * 2);
    }
    if (wolf.current) {
      wolf.current.visible = Boolean(live.night);
      const lx = -2 + Math.sin(t * 0.4) * 2;
      wolf.current.position.set(lx, 0, 5);
      nip.current -= dt;
      if (live.night && nip.current <= 0 && Math.hypot(live.x - (PALE.x + lx), live.z - (PALE.z + 5)) < 1.4) {
        nip.current = 1.6;
        const g = useGame.getState();
        useGame.setState({ hp: Math.max(1, (g.hp ?? 4) - 1) });
        live.banner = "A night wolf keeps the statue.";
      }
    }
    if (!got.current && open && Math.hypot(live.x - (PALE.x + 1), live.z - (PALE.z - 8)) < 1.6 && !useGame.getState().quests?.paleCache) {
      got.current = true;
      useGame.getState().setQuest("paleCache", 1);
      payOnce("lostOutpost#1", 24);
      live.banner = "A cache behind the pale gate. +24 glimmers.";
      sfx.secretFound();
    }
  });
  const y = heightAt(PALE.x, PALE.z);
  // local ground under a piece (the foothills slope through here now)
  const g = (x: number, z: number) => heightAt(PALE.x + x, PALE.z + z) - y;
  return (
    <>
    <group position={[PALE.x, y, PALE.z]}>
      {/* Look pass 6: tumbled dry-stone walls (rock masses on the ground under them), a tapered octagonal pale
          pillar with a rough plinth and a carved finial, a stone gate slab, a little iron-bound chest and a plank
          notice on posts, instead of plain boxes. Footprints/collision unchanged. */}
      {[
        [-6, -2, 4, 2.2],
        [6, 2, 3.6, 2.4],
        [-8, 6, 2.6, 1.4],
      ].flatMap(([x, z, w, h], i) =>
        [-0.32, 0, 0.32].map((f, k) => (
          <mesh
            key={`${i}${k}`}
            geometry={rockGeo(1, (i * 3 + k) & 7)}
            material={rockSolidMaterial(i % 2 ? "#c8c2b4" : "#b0a898", 0.14, 1.0)}
            position={[x! + f * w!, g(x! + f * w!, z!) + (k === 1 ? 0.95 : 0.75), z!]}
            rotation={[0, k * 0.7 + i, 0]}
            scale={[w! * 0.24, k === 1 ? 1.5 : 1.15, h! * 0.55]}
            castShadow
            receiveShadow
          />
        )),
      )}
      <mesh geometry={rockGeo(1, 6)} material={rockSolidMaterial("#a8a090", 0.14, 1.0)} position={[0, g(0, 7) + 0.3, 7]} scale={[0.95, 0.6, 0.8]} castShadow />
      <mesh position={[0, g(0, 7) + 3.4, 7]} castShadow>
        <cylinderGeometry args={[0.42, 0.62, 6.0, 8]} />
        {lamb("#d8d4cc", { kind: "stone" })}
      </mesh>
      <mesh position={[0, g(0, 7) + 6.55, 7]}>
        <cylinderGeometry args={[0.5, 0.42, 0.3, 8]} />
        {lamb("#ece8e0", { kind: "stone" })}
      </mesh>
      <mesh position={[0, g(0, 7) + 7.05, 7]}>
        <coneGeometry args={[0.36, 0.8, 8]} />
        {lamb("#ece8e0", { kind: "stone" })}
      </mesh>
      <mesh ref={door} position={[1, 1.3, -6]} castShadow material={rockSolidMaterial("#8a8478", 0.16, 1.0)}>
        <boxGeometry args={[2.4, 2.6, 0.45]} />
      </mesh>
      <group position={[1, g(1, -8.2), -8.2]}>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[0.7, 0.44, 0.46]} />
          {lamb("#7a5232", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.23, 0.23, 0.7, 10, 1, false, 0, Math.PI]} />
          {lamb("#8a6038", { kind: "wood" })}
        </mesh>
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} position={[x, 0.36, 0]}>
            <boxGeometry args={[0.06, 0.62, 0.5]} />
            {lamb("#e8d48a", { kind: "metal" })}
          </mesh>
        ))}
      </group>
      <group position={[-4, g(-4, -4), -4]}>
        {[-0.3, 0.3].map((x) => (
          <mesh key={x} position={[x, 0.6, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 1.2, 6]} />
            {lamb("#5a4030", { kind: "wood" })}
          </mesh>
        ))}
        {[0.95, 1.25].map((y) => (
          <mesh key={y} position={[0, y, 0.03]}>
            <boxGeometry args={[0.78, 0.28, 0.05]} />
            {lamb("#c8b48a", { kind: "wood" })}
          </mesh>
        ))}
      </group>
      <group ref={brann} position={[3, 0, 0]}>
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.34, 1.5, 0.28]} />
          {lamb("#6a7a88")}
        </mesh>
        <mesh position={[0, 2.05, 0]}>
          <boxGeometry args={[0.28, 0.28, 0.24]} />
          {lamb("#c8a888")}
        </mesh>
      </group>
      <group ref={wolf}>
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[0.4, 0.32, 0.9]} />
          {lamb("#7c38c5")}
        </mesh>
      </group>
    </group>
    <group position={[36, heightAt(36, 362), 362]}>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.65, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 1.3, 6]} />
          {lamb("#5a4030", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.95, 0.04]}>
        <boxGeometry args={[1.0, 0.5, 0.06]} />
        {lamb("#c8b48a", { kind: "wood" })}
      </mesh>
    </group>
    </>
  );
}
