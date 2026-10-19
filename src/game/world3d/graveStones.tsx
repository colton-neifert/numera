import { hash } from "./darkProps";

/**
 * Run 149 (brief 15/16): graves differ. Five kinds, only two of them crosses: 0 rounded headstone with a recessed name
 * panel (carved lines sit in the face, not on it) and moss on the shoulder; 1 headstone with flowers left at its foot;
 * 2 a weathered stone cross (faceted, one arm chipped short) on a stepped base; 3 a modest wooden cross, two pegged
 * planks; 4 a low ledger slab with a carved border and moss. Plain crosses only.
 */
const GRAVE_STONE = ["#6e727c", "#5e626c", "#767a82"];
export function Gravestone({ x, y = 0, z, seed, turn }: { x: number; y?: number; z: number; seed: number; turn?: number }) {
  const tilt = (hash(seed) - 0.5) * 0.35;
  // Seed mixed in so neighbours differ (the entry room's three were all slabs).
  const kind = (Math.floor(hash(seed + 2) * 5) + seed) % 5;
  const col = GRAVE_STONE[Math.floor(hash(seed + 4) * 3)]!;
  const cut = "#3a3d44";
  const moss = "#4f6a3a";
  const headstone = (
    <>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.8, 0.96, 0.2]} />
        <meshLambertMaterial color={col} />
      </mesh>
      <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.2, 10, 1, false, 0, Math.PI]} />
        <meshLambertMaterial color={col} />
      </mesh>
      {/* Name and date: shallow slots sunk 1 cm into the face. */}
      {[0.82, 0.68, 0.56].map((y, i) => (
        <mesh key={i} position={[0, y, 0.095]}>
          <boxGeometry args={[i === 0 ? 0.46 : i === 1 ? 0.34 : 0.22, 0.045, 0.02]} />
          <meshLambertMaterial color={cut} />
        </mesh>
      ))}
    </>
  );
  return (
    <group position={[x, y, z]} rotation={[tilt * 0.6, turn ?? (hash(seed + 1) - 0.5) * 0.5, tilt]}>
      {kind === 0 ? (
        <>
          {headstone}
          <mesh position={[0.24, 1.1, 0.02]} scale={[1.3, 0.45, 1.1]}>
            <icosahedronGeometry args={[0.13, 0]} />
            <meshLambertMaterial color={moss} />
          </mesh>
        </>
      ) : kind === 1 ? (
        <>
          {headstone}
          {[-0.18, 0.02, 0.2].map((fx, i) => (
            <group key={i} position={[fx, 0, 0.32 + (i % 2) * 0.08]} rotation={[0.25 - i * 0.2, i * 0.9, 0.3 - i * 0.25]}>
              <mesh position={[0, 0.13, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.26, 4]} />
                <meshLambertMaterial color="#4e6e34" />
              </mesh>
              <mesh position={[0, 0.27, 0]}>
                <icosahedronGeometry args={[0.05, 0]} />
                <meshLambertMaterial color={i === 1 ? "#e8e0f0" : "#d8b44a"} />
              </mesh>
            </group>
          ))}
        </>
      ) : kind === 2 ? (
        <>
          {/* Stepped base, then a six-sided shaft and arms; the right arm is chipped short. */}
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.62, 0.2, 0.46]} />
            <meshLambertMaterial color="#5e626c" />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <boxGeometry args={[0.42, 0.12, 0.32]} />
            <meshLambertMaterial color={col} />
          </mesh>
          <mesh position={[0, 0.98, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.11, 1.42, 6]} />
            <meshLambertMaterial color={col} />
          </mesh>
          <mesh position={[-0.17, 1.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.08, 0.085, 0.26, 6]} />
            <meshLambertMaterial color={col} />
          </mesh>
          <mesh position={[0.15, 1.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.085, 0.08, 0.2, 6]} />
            <meshLambertMaterial color={col} />
          </mesh>
          <mesh position={[0.25, 1.22, 0.02]} rotation={[0.4, 0.3, 0.2]}>
            <dodecahedronGeometry args={[0.07, 0]} />
            <meshLambertMaterial color={col} />
          </mesh>
          <mesh position={[0.1, 0.34, 0.12]} scale={[1.6, 0.4, 1]}>
            <icosahedronGeometry args={[0.12, 0]} />
            <meshLambertMaterial color={moss} />
          </mesh>
        </>
      ) : kind === 3 ? (
        <>
          {/* Two weathered planks, the crosspiece let into the upright and held by a dark peg. */}
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, 0.03]} castShadow>
            <boxGeometry args={[0.12, 1.3, 0.08]} />
            <meshLambertMaterial color="#6b5236" />
          </mesh>
          <mesh position={[0, 0.98, 0.005]} rotation={[0, 0, -0.05]} castShadow>
            <boxGeometry args={[0.62, 0.11, 0.075]} />
            <meshLambertMaterial color="#7a5f40" />
          </mesh>
          <mesh position={[0, 0.98, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.02, 5]} />
            <meshLambertMaterial color="#2e2418" />
          </mesh>
          {/* Snow drifted against its foot (the hall floor is flagstone and snow, not earth). */}
          <mesh position={[0, 0.04, 0.1]} scale={[1.0, 0.2, 0.8]}>
            <icosahedronGeometry args={[0.4, 1]} />
            <meshLambertMaterial color="#dfe6ee" />
          </mesh>
        </>
      ) : (
        <>
          {/* A low ledger slab with a carved border line and a moss patch. */}
          <mesh position={[0, 0.12, 0.4]} castShadow>
            <boxGeometry args={[0.7, 0.24, 1.3]} />
            <meshLambertMaterial color={col} />
          </mesh>
          {[[0, 0.245, -0.18, 0.5, 0.03], [0, 0.245, 0.98, 0.5, 0.03], [-0.26, 0.245, 0.4, 0.03, 1.13], [0.26, 0.245, 0.4, 0.03, 1.13]].map(([bx, by, bz, w, d], i) => (
            <mesh key={i} position={[bx!, by!, bz!]}>
              <boxGeometry args={[w!, 0.02, d!]} />
              <meshLambertMaterial color={cut} />
            </mesh>
          ))}
          <mesh position={[0.15, 0.25, 0.8]} scale={[1.4, 0.25, 1.1]}>
            <icosahedronGeometry args={[0.14, 0]} />
            <meshLambertMaterial color={moss} />
          </mesh>
        </>
      )}
    </group>
  );
}
