// Run 148 SHEEP_MODEL: the one sheep look (black face, wool topknot, flat ears, thin dark legs), shared by the
// meadow flock and the secret-flock, run and pen sheep. Faces +z, stands on y = 0, 1 m-ish long at scale 1.
// The static wool and the head and each leg are baked (StaticMerge) so a sheep is ~7 draws instead of ~25.
import type { RefObject } from "react";
import * as THREE from "three";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";

const wool = "#f6f0e6";
const wool2 = "#efe4d2";

export function SheepModel({ headRef, legsRef }: { headRef?: RefObject<THREE.Group | null>; legsRef?: RefObject<THREE.Group | null> }) {
  return (
    <group name="sheep-model">
      <StaticMerge>
      <mesh position={[0, 0.52, 0]} castShadow scale={[1.15, 0.92, 1.48]}>
        <sphereGeometry args={[0.46, 12, 10]} />
        {lamb(wool, { kind: "wool" })}
      </mesh>
      {[
        [0.28, 0.64, 0.22],
        [-0.26, 0.7, 0.08],
        [0.12, 0.76, -0.26],
        [-0.2, 0.58, -0.34],
        [0.32, 0.54, -0.14],
        [0.02, 0.82, 0.04],
        [-0.32, 0.5, 0.18],
        [0.18, 0.48, 0.38],
        [-0.08, 0.72, 0.32],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]} scale={[1, 0.88, 1]} castShadow>
          <sphereGeometry args={[0.18 + (i % 3) * 0.04, 8, 7]} />
          {lamb(i % 2 ? wool2 : wool, { kind: "wool" })}
        </mesh>
      ))}
      {/* Run 148 SHEEP_REAL (Payton: "real sheep"): a woolly neck into a long dark face (Suffolk-like), a wool
          topknot, flat dark ears held out sideways, a muzzle with nostrils; thin dark legs with hooves. */}
      <mesh position={[0, 0.6, 0.5]} scale={[0.8, 0.85, 0.9]} castShadow>
        <sphereGeometry args={[0.24, 9, 8]} />
        {lamb(wool2, { kind: "wool" })}
      </mesh>
      </StaticMerge>
      <group ref={headRef} position={[0, 0.58, 0.62]}>
        <StaticMerge>
        <mesh position={[0, 0.0, 0.05]} rotation={[0.35, 0, 0]} scale={[0.78, 0.9, 1.45]} castShadow>
          <sphereGeometry args={[0.15, 10, 8]} />
          {lamb("#2f2722")}
        </mesh>
        <mesh position={[0, -0.07, 0.22]} rotation={[0.35, 0, 0]} scale={[0.8, 0.7, 1]}>
          <sphereGeometry args={[0.085, 8, 6]} />
          {lamb("#3a302a")}
        </mesh>
        {[-0.03, 0.03].map((s) => (
          <mesh key={`n${s}`} position={[s, -0.06, 0.3]}>
            <sphereGeometry args={[0.012, 5, 4]} />
            {lamb("#0d0a08")}
          </mesh>
        ))}
        <mesh position={[0, 0.12, -0.02]} scale={[1, 0.7, 1]} castShadow>
          <sphereGeometry args={[0.11, 8, 6]} />
          {lamb(wool, { kind: "wool" })}
        </mesh>
        {[-0.1, 0.1].map((s) => (
          <mesh key={s} position={[s, 0.05, 0.1]}>
            <sphereGeometry args={[0.022, 6, 5]} />
            {lamb("#0d0a08")}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * 0.15, 0.07, -0.01]} rotation={[0, s * 0.3, s * -0.35]} scale={[1.6, 0.35, 0.8]} castShadow>
            <sphereGeometry args={[0.06, 7, 5]} />
            {lamb("#2a221d")}
          </mesh>
        ))}
        </StaticMerge>
      </group>
      <mesh position={[0, 0.46, -0.62]} rotation={[0.45, 0, 0]}>
        <sphereGeometry args={[0.08, 5, 4]} />
        {lamb(wool2, { kind: "wool" })}
      </mesh>
      <group ref={legsRef}>
        {[
          [-0.2, 0.22],
          [0.2, 0.22],
          [-0.2, -0.26],
          [0.2, -0.26],
        ].map(([lx, lz], i) => (
          <group key={i} position={[lx, 0.18, lz]}>
            <StaticMerge>
            <mesh position={[0, -0.02, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.026, 0.38, 6]} />
              {lamb("#2f2722")}
            </mesh>
            <mesh position={[0, -0.195, 0.012]} scale={[1, 0.6, 1.2]} castShadow>
              <sphereGeometry args={[0.038, 6, 4]} />
              {lamb("#15100c")}
            </mesh>
            </StaticMerge>
          </group>
        ))}
      </group>
    </group>
  );
}
