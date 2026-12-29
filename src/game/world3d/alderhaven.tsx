import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import {
  ALDERHAVEN,
  ALDERHAVEN_COTTAGES,
  ALDERHAVEN_GAMES,
  ALDERHAVEN_INN,
  ALDERHAVEN_NPCS,
  ALDERHAVEN_SNACKS,
  type AlderNpc,
} from "./alderhavenRules";

const CULL_R = 460;

function AlderFolk({ n }: { n: AlderNpc }) {
  const sc = n.kid ? 0.76 : 1.0;
  return (
    <group position={[n.x - ALDERHAVEN.x, 0, n.z - ALDERHAVEN.z]} rotation={[0, n.yaw, 0]} scale={[sc, sc, sc]}>
      <mesh position={[-0.14, 0.36, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.2]} />
        <meshStandardMaterial color="#423228" roughness={0.9} />
      </mesh>
      <mesh position={[0.14, 0.36, 0]} castShadow>
        <boxGeometry args={[0.18, 0.72, 0.2]} />
        <meshStandardMaterial color="#423228" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.06, 0]} castShadow>
        <boxGeometry args={[0.56, 0.74, 0.34]} />
        <meshStandardMaterial color={n.tunic} roughness={0.82} />
      </mesh>
      <mesh position={[-0.38, 1.04, 0]} castShadow>
        <boxGeometry args={[0.16, 0.62, 0.18]} />
        <meshStandardMaterial color={n.tunic} roughness={0.84} />
      </mesh>
      <mesh position={[0.38, 1.04, 0]} castShadow>
        <boxGeometry args={[0.16, 0.62, 0.18]} />
        <meshStandardMaterial color={n.tunic} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.26, 10, 10]} />
        <meshStandardMaterial color={n.skin} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.78, 0.04]}>
        <sphereGeometry args={[0.27, 10, 8]} />
        <meshStandardMaterial color={n.hair} roughness={0.88} />
      </mesh>
    </group>
  );
}

export function AlderhavenVillage() {
  const root = useRef<THREE.Group>(null);
  const catchBall = useRef<THREE.Mesh>(null);
  const starRing = useRef<THREE.Mesh>(null);
  const rollStone = useRef<THREE.Mesh>(null);

  const cx = ALDERHAVEN.x;
  const cz = ALDERHAVEN.z;
  const cy = ALDERHAVEN.y;

  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const vis = !live.house && !live.dungeon && (!live.realm || live.realm === "surface") && Math.hypot(live.x - cx, live.z - cz) < CULL_R;
    g.visible = vis;
    if (!vis) return;

    const t = clock.elapsedTime;
    if (catchBall.current) {
      const a = ALDERHAVEN_GAMES.catchBoys.a;
      const b = ALDERHAVEN_GAMES.catchBoys.b;
      const cycle = (t * 0.55) % 2;
      const u = cycle < 1 ? cycle : 2 - cycle;
      catchBall.current.position.set(a.x + (b.x - a.x) * u - cx, 1.15 + Math.sin(u * Math.PI) * 3.1, a.z - cz);
    }
    if (starRing.current) {
      const S = ALDERHAVEN_GAMES.starpeg;
      const u = (t * 0.45) % 1;
      const f = Math.min(1, u / 0.72);
      starRing.current.position.set(S.thrower.x + (S.courtX - S.thrower.x) * f - cx, 0.55 + (f < 1 ? Math.sin(f * Math.PI) * 2.1 : 0), S.thrower.z + (S.courtZ - S.thrower.z) * f - cz);
      starRing.current.rotation.x = Math.PI / 2 + (1 - f) * 0.4;
    }
    if (rollStone.current) {
      const P = ALDERHAVEN_GAMES.pebbleRoll;
      const u = (t * 0.38) % 1;
      const f = Math.min(1, u / 0.76);
      const ease = 1 - (1 - f) * (1 - f);
      rollStone.current.position.set(P.bowler.x + 1.2 + (P.targetX - (P.bowler.x + 1.2)) * ease - cx, 0.24, P.laneZ - cz);
      rollStone.current.rotation.z = -ease * Math.PI * 6;
    }
  });

  const inn = ALDERHAVEN_INN;

  return (
    <group ref={root} position={[cx, cy, cz]} name="alderhaven-village">
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[48, 50, 0.12, 24]} />
        <meshStandardMaterial color="#b8aa92" roughness={0.92} />
      </mesh>
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.4, 3.7, 1.1, 14]} />
          <meshStandardMaterial color="#8f8b84" roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.02, 0]}>
          <cylinderGeometry args={[2.9, 2.9, 0.18, 14]} />
          <meshStandardMaterial color="#4db8d8" roughness={0.25} metalness={0.1} />
        </mesh>
        <mesh position={[0, 2.0, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.7, 2.2, 10]} />
          <meshStandardMaterial color="#9e9a92" roughness={0.85} />
        </mesh>
      </group>
      <group position={[inn.x - cx, 0, inn.z - cz]}>
        <mesh position={[0, inn.h * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[inn.hx * 2, inn.h, inn.hz * 2]} />
          <meshStandardMaterial color={inn.wall} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.1, 0]} receiveShadow>
          <boxGeometry args={[inn.hx * 2 + 0.3, 2.2, inn.hz * 2 + 0.3]} />
          <meshStandardMaterial color="#7d7770" roughness={0.9} />
        </mesh>
        <mesh position={[0, inn.h + 2.8, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[inn.hx * 1.38, 5.6, 4]} />
          <meshStandardMaterial color={inn.roof} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.3, -inn.hz - 1.5]} receiveShadow>
          <boxGeometry args={[11, 0.6, 3.0]} />
          <meshStandardMaterial color="#7a5634" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.6, -inn.hz - 1.5]} castShadow>
          <boxGeometry args={[11.6, 0.35, 3.4]} />
          <meshStandardMaterial color={inn.roof} roughness={0.84} />
        </mesh>
        <mesh position={[4.8, 4.6, -inn.hz - 2.6]}>
          <boxGeometry args={[1.9, 1.1, 0.14]} />
          <meshStandardMaterial color="#4a301c" roughness={0.85} />
        </mesh>
        <mesh position={[4.8, 3.65, -inn.hz - 2.6]}>
          <sphereGeometry args={[0.38, 8, 8]} />
          <meshStandardMaterial color="#ffcf66" emissive="#ff9e22" emissiveIntensity={1.6} />
        </mesh>
        {[-6.5, -2.5, 2.5, 6.5].map((wx, idx) => (
          <mesh key={idx} position={[wx, 6.2, -inn.hz - 0.08]}>
            <boxGeometry args={[1.6, 1.9, 0.12]} />
            <meshStandardMaterial color="#ffe49c" emissive="#ffb84d" emissiveIntensity={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 1.85, -inn.hz - 0.08]}>
          <boxGeometry args={[2.3, 3.5, 0.16]} />
          <meshStandardMaterial color="#583620" roughness={0.86} />
        </mesh>
      </group>
      {ALDERHAVEN_SNACKS.map((st) => (
        <group key={st.id} position={[st.x - cx, 0, st.z - cz]}>
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[st.hx * 2, 1.44, st.hz * 1.4]} />
            <meshStandardMaterial color={st.wall} roughness={0.88} />
          </mesh>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={sx * 10 + sz} position={[sx * (st.hx - 0.25), 1.65, sz * (st.hz * 0.65)]}>
                <cylinderGeometry args={[0.1, 0.1, 3.3, 6]} />
                <meshStandardMaterial color="#543820" roughness={0.9} />
              </mesh>
            )),
          )}
          <mesh position={[0, 3.35, 0]} castShadow>
            <boxGeometry args={[st.hx * 2.18, 0.34, st.hz * 1.75]} />
            <meshStandardMaterial color={st.roof} roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.56, 0]}>
            <boxGeometry args={[st.hx * 1.4, 0.22, st.hz * 0.75]} />
            <meshStandardMaterial color="#e8b85a" roughness={0.7} />
          </mesh>
        </group>
      ))}
      {ALDERHAVEN_COTTAGES.map((c) => (
        <group key={c.id} name={"fw188-house-" + c.id} position={[c.x - cx, 0, c.z - cz]}>
          <mesh position={[0, c.h * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[c.hx * 2, c.h, c.hz * 2]} />
            <meshStandardMaterial color={c.wall} roughness={0.88} />
          </mesh>
          <mesh position={[0, c.h + 2.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[c.hx * 1.42, 4.2, 4]} />
            <meshStandardMaterial color={c.roof} roughness={0.84} />
          </mesh>
          <mesh position={[0, 1.4, -c.hz - 0.08]}>
            <boxGeometry args={[1.6, 2.7, 0.14]} />
            <meshStandardMaterial color="#543620" roughness={0.88} />
          </mesh>
        </group>
      ))}
      <mesh ref={catchBall} position={[ALDERHAVEN_GAMES.catchBoys.a.x - cx, 1.6, ALDERHAVEN_GAMES.catchBoys.a.z - cz]} castShadow>
        <sphereGeometry args={[0.26, 10, 10]} />
        <meshStandardMaterial color="#e85a3a" roughness={0.6} />
      </mesh>
      <group position={[ALDERHAVEN_GAMES.starpeg.courtX - cx, 0, ALDERHAVEN_GAMES.starpeg.courtZ - cz]}>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <boxGeometry args={[6.4, 0.12, 4.2]} />
          <meshStandardMaterial color="#8f6c42" roughness={0.9} />
        </mesh>
        {[-1.4, 0, 1.4].map((dz, idx) => (
          <group key={idx} position={[0, 0, dz]}>
            <mesh position={[0, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.16, 1.1, 8]} />
              <meshStandardMaterial color={idx === 1 ? "#e6b83a" : "#c85a3e"} roughness={0.65} />
            </mesh>
            <mesh position={[0, 1.2, 0]}>
              <octahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#ffd966" emissive="#d4961a" emissiveIntensity={0.6} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh ref={starRing} position={[ALDERHAVEN_GAMES.starpeg.courtX - cx, 0.6, ALDERHAVEN_GAMES.starpeg.courtZ - cz]}>
        <torusGeometry args={[0.34, 0.07, 8, 16]} />
        <meshStandardMaterial color="#ffd447" emissive="#c48a12" emissiveIntensity={0.5} metalness={0.6} roughness={0.3} />
      </mesh>
      <group position={[ALDERHAVEN_GAMES.pebbleRoll.laneX - cx, 0, ALDERHAVEN_GAMES.pebbleRoll.laneZ - cz]}>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <boxGeometry args={[15.5, 0.12, 3.2]} />
          <meshStandardMaterial color="#c9ba9a" roughness={0.92} />
        </mesh>
        <mesh position={[6.5, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.95, 16]} />
          <meshStandardMaterial color="#d49c2a" roughness={0.7} />
        </mesh>
      </group>
      <mesh ref={rollStone} position={[ALDERHAVEN_GAMES.pebbleRoll.bowler.x - cx + 2, 0.24, ALDERHAVEN_GAMES.pebbleRoll.laneZ - cz]} castShadow>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshStandardMaterial color="#3c92b8" roughness={0.35} metalness={0.2} />
      </mesh>
      {ALDERHAVEN_NPCS.map((n) => (
        <AlderFolk key={n.id} n={n} />
      ))}
      {[[-16, -16], [16, -16], [-16, 16], [16, 16]].map(([lx, lz], i) => (
        <group key={i} position={[lx, 0, lz]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 4.4, 7]} />
            <meshStandardMaterial color="#3e3630" roughness={0.85} />
          </mesh>
          <mesh position={[0, 4.55, 0]}>
            <sphereGeometry args={[0.32, 8, 8]} />
            <meshStandardMaterial color="#ffe49e" emissive="#ffb03a" emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}