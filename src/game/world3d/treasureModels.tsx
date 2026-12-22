/**
 * Run 229: the treasure-room items (Payton): Shiny Magic Sword, Nightfall, First Wizard's Staff, Golden Crown,
 * and rupee piles. Swords follow HeroSword's axis: grip at the origin, blade pointing down -Y, pommel up +Y.
 * No box or sphere primitives. Far Tower / hero mesh not touched.
 */
import { useMemo } from "react";
import * as THREE from "three";

function leafBlade(len: number, w: number, t: number, top = -0.1) {
  const rows: [number, number][] = [
    [0, 1],
    [0.06, 1.06],
    [0.74, 0.94],
    [0.9, 0.6],
    [1, 0.0],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  rows.forEach(([u, k]) => {
    const y = top - len * u;
    pos.push(-w * k, y, 0, 0, y, -t * Math.max(k, 0.15), w * k, y, 0, 0, y, t * Math.max(k, 0.15));
  });
  for (let r = 0; r < rows.length - 1; r++) {
    for (let k = 0; k < 4; k++) {
      const a = r * 4 + k;
      const b2 = r * 4 + ((k + 1) % 4);
      idx.push(a, a + 4, b2, b2, a + 4, b2 + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

const SHINY_BLADE = leafBlade(0.74, 0.064, 0.015);
const NIGHT_BLADE = leafBlade(1.02, 0.085, 0.02, -0.12);

/** Shiny Magic Sword: bright silver-white blade with a pale blue glow, gold guard, an ice-blue gem. */
export function ShinySword() {
  return (
    <group>
      <mesh geometry={SHINY_BLADE} castShadow>
        <meshLambertMaterial color="#f4f8ff" emissive="#9fd8ff" emissiveIntensity={0.55} side={THREE.DoubleSide} flatShading />
      </mesh>
      <mesh position={[0, -0.42, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.56, 4]} />
        <meshBasicMaterial color="#d8f4ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.09, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.024, 0.03, 0.26, 6]} />
        <meshLambertMaterial color="#e8c84a" emissive="#6a4a10" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, -0.09, 0.03]}>
        <octahedronGeometry args={[0.035, 0]} />
        <meshBasicMaterial color="#7ec8ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 0.22, 6]} />
        <meshLambertMaterial color="#2a3a5a" />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <octahedronGeometry args={[0.04, 0]} />
        <meshBasicMaterial color="#bfe8ff" toneMapped={false} />
      </mesh>
      {[-0.3, -0.55, -0.72].map((y, i) => (
        <mesh key={y} position={[i % 2 ? 0.05 : -0.05, y, 0.02]} rotation={[0, 0, 0.785]}>
          <octahedronGeometry args={[0.022, 0]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Nightfall: a big black two-handed sword — long dark blade, wide dark guard, long grip, purple-black gleam. */
export function NightfallSword() {
  return (
    <group>
      <mesh geometry={NIGHT_BLADE} castShadow>
        <meshLambertMaterial color="#1e1c24" emissive="#2a1838" emissiveIntensity={0.4} side={THREE.DoubleSide} flatShading />
      </mesh>
      <mesh position={[0, -0.6, 0.012]}>
        <cylinderGeometry args={[0.005, 0.005, 0.8, 4]} />
        <meshBasicMaterial color="#6a5a8a" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.11, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.032, 0.04, 0.36, 6]} />
        <meshLambertMaterial color="#2a2830" />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.19, -0.07, 0]} rotation={[0, 0, sd * -0.7]}>
          <coneGeometry args={[0.03, 0.1, 5]} />
          <meshLambertMaterial color="#2a2830" />
        </mesh>
      ))}
      <mesh position={[0, -0.11, 0.035]}>
        <octahedronGeometry args={[0.03, 0]} />
        <meshBasicMaterial color="#8a5ad8" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.026, 0.03, 0.34, 6]} />
        <meshLambertMaterial color="#141218" />
      </mesh>
      {[0.0, 0.07, 0.14, 0.21].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.029, 0.005, 4, 6]} />
          <meshLambertMaterial color="#3a3442" />
        </mesh>
      ))}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.045, 0.035, 0.05, 6]} />
        <meshLambertMaterial color="#2a2830" />
      </mesh>
    </group>
  );
}

/** First Wizard's Staff: gnarled wood, a curl at the top holding a softly glowing green-gold crystal. */
export function WizardStaff() {
  return (
    <group>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.042, 1.4, 7]} />
        <meshLambertMaterial color="#6a4a2a" />
      </mesh>
      {[0.25, 0.6, 0.95].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, i]}>
          <torusGeometry args={[0.042, 0.01, 4, 8]} />
          <meshLambertMaterial color="#c9a227" />
        </mesh>
      ))}
      <mesh position={[0.06, 1.48, 0]} rotation={[0, 0, 0.4]}>
        <torusGeometry args={[0.1, 0.022, 6, 12, Math.PI * 1.5]} />
        <meshLambertMaterial color="#6a4a2a" />
      </mesh>
      <mesh position={[0.02, 1.47, 0]}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshBasicMaterial color="#b8f08a" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Golden Crown: a gold band with five points and red/blue/green gems. Sits on a head of radius ~0.2. */
export function GoldCrown({ r = 0.17 }: { r?: number }) {
  const band = useMemo(() => new THREE.CylinderGeometry(r, r * 1.04, 0.07, 14, 1, true), [r]);
  return (
    <group>
      <mesh geometry={band} castShadow>
        <meshLambertMaterial color="#e8c040" emissive="#6a4a08" emissiveIntensity={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 1.03, 0.012, 4, 16]} />
        <meshLambertMaterial color="#f0d060" emissive="#6a4a08" emissiveIntensity={0.4} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} position={[Math.sin(a) * r, 0.07, Math.cos(a) * r]}>
            <mesh>
              <coneGeometry args={[0.032, 0.09, 4]} />
              <meshLambertMaterial color="#e8c040" emissive="#6a4a08" emissiveIntensity={0.45} />
            </mesh>
            <mesh position={[0, 0.055, 0]}>
              <octahedronGeometry args={[0.016, 0]} />
              <meshLambertMaterial color="#fff0b0" emissive="#a08020" emissiveIntensity={0.6} />
            </mesh>
          </group>
        );
      })}
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 5;
        const col = ["#d03a3a", "#3a7ad0", "#3ab05a", "#d03a3a", "#3a7ad0"][i]!;
        return (
          <mesh key={`g${i}`} position={[Math.sin(a) * r * 1.03, 0, Math.cos(a) * r * 1.03]} rotation={[0, a, 0]}>
            <octahedronGeometry args={[0.02, 0]} />
            <meshBasicMaterial color={col} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

/** NUM-129: a glimmer in the lake treasure pile: a small four-point sparkle star (it was a stretched green gem). */
export const RUPEE_GEO = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 0.15 : 0.05;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 });
  g.center();
  return g;
})();
export const RUPEE_COLS = ["#f2a33c", "#f2a33c", "#35c4dc", "#f06ab0", "#ffe27a", "#ffe27a"];
