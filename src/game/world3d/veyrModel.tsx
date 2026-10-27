/**
 * Run 158 (Payton's design): Veyr, the one main villain. Big, tall, red skin and red hair, a thin wrinkled old face,
 * glowing yellow eyes (yellow = bad). No metal armour: bare arms, black spiked bracelets, a black spiked belt,
 * spiked boot bands, and a black ripped cloak with sewn patches and a slashed, tattered hem that sways.
 * Signature move (pose "cast"): hands pressed together, then parting as a crackling power ball grows between them.
 * Original low-poly art, bloodless. mountVeyrSheet() is a dev-only helper for portrait sheets.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const SKIN = "#b3402f";
const SKIN_D = "#8a2c22";
const HAIR = "#9a1810";
const BLACK = "#16141a";
const SPIKE = "#9a9aa2";

/** A ragged cloak: an open cone whose hem is cut into uneven strips, with a few slash gaps. */
function makeCloak(seed = 7) {
  const cols = 44;
  const rows = 9;
  const rTop = 0.62;
  const rBot = 1.05;
  const h = 2.5;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cut: number[] = [];
  for (let c = 0; c <= cols; c++) cut.push(0.55 + rnd() * 0.45 - (c % 3 === 0 ? 0.25 * rnd() : 0));
  const pos: number[] = [];
  const idx: number[] = [];
  // the cloak hangs behind and around: arc from -150deg to +150deg around the back (front open)
  const a0 = Math.PI * 0.22;
  const a1 = Math.PI * 1.78;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const v = r / rows;
      const a = a0 + (a1 - a0) * (c / cols);
      // below 60% height each column stops at its own ragged length (slashed strips)
      const vv = v <= 0.6 ? v : 0.6 + (v - 0.6) * cut[c]!;
      const rad = rTop + (rBot - rTop) * vv;
      pos.push(Math.sin(a) * rad, -vv * h, Math.cos(a) * rad);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // slash gaps: drop a few faces low on the cloak, and every other column at the hem (strips)
      if (r >= rows - 2 && c % 2 === 1) continue;
      if (r === rows - 4 && (c === 9 || c === 27 || c === 36)) continue;
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = a + cols + 1;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function Spikes({ r, n, y = 0, len = 0.09, size = 0.03 }: { r: number; n: number; y?: number; len?: number; size?: number }) {
  return (
    <group position={[0, y, 0]}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * (r + len * 0.45), 0, Math.cos(a) * (r + len * 0.45)]} rotation={[Math.PI / 2, 0, -a]} rotation-order="YXZ">
            <coneGeometry args={[size, len, 5]} />
            <meshStandardMaterial color={SPIKE} metalness={0.7} roughness={0.35} />
          </mesh>
        );
      })}
    </group>
  );
}

function Band({ r, h, n, y = 0 }: { r: number; h: number; n: number; y?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <cylinderGeometry args={[r, r, h, 12]} />
        <meshLambertMaterial color={BLACK} />
      </mesh>
      <group>
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2;
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
          return (
            <mesh key={i} position={[Math.sin(a) * (r + 0.04), 0, Math.cos(a) * (r + 0.04)]} quaternion={q}>
              <coneGeometry args={[Math.max(0.035, r * 0.2), 0.15, 5]} />
              <meshStandardMaterial color={SPIKE} metalness={0.75} roughness={0.3} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function Arm({ side, pose }: { side: 1 | -1; pose: "idle" | "cast" }) {
  // shoulder at (side*0.62, 2.62); cast: forearms forward, hands near the chest centre
  const cast = pose === "cast";
  return (
    <group position={[side * 0.62, 2.62, 0]} rotation={cast ? [-1.25, 0, side * 0.05] : [0.05, 0, side * 0.12]}>
      <mesh position={[0, -0.36, 0]}>
        <capsuleGeometry args={[0.15, 0.5, 4, 8]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[0, -0.74, 0]} rotation={cast ? [0, 0, side * -1.05] : [0.12, 0, 0]}>
        <mesh position={[0, -0.32, 0]}>
          <capsuleGeometry args={[0.12, 0.46, 4, 8]} />
          <meshLambertMaterial color={SKIN} />
        </mesh>
        <Band r={0.15} h={0.24} n={8} y={-0.5} />
        <mesh position={[0, -0.7, 0]}>
          <boxGeometry args={[0.17, 0.2, 0.11]} />
          <meshLambertMaterial color={SKIN_D} />
        </mesh>
      </group>
    </group>
  );
}

function Lightning({ r }: { r: number }) {
  const ref = useRef<THREE.LineSegments>(null);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  useFrame(() => {
    const pts: number[] = [];
    for (let k = 0; k < 7; k++) {
      let x = 0, y = 0, z = 0;
      const dx = Math.random() - 0.5, dy = Math.random() - 0.5, dz = Math.random() - 0.5;
      const n = Math.hypot(dx, dy, dz) || 1;
      for (let s = 1; s <= 4; s++) {
        const t = (s / 4) * r * 1.7;
        const nx = (dx / n) * t + (Math.random() - 0.5) * 0.12;
        const ny = (dy / n) * t + (Math.random() - 0.5) * 0.12;
        const nz = (dz / n) * t + (Math.random() - 0.5) * 0.12;
        pts.push(x, y, z, nx, ny, nz);
        x = nx; y = ny; z = nz;
      }
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  });
  return (
    <lineSegments ref={ref} geometry={geo}>
      <lineBasicMaterial color="#e8f4ff" />
    </lineSegments>
  );
}

/** The power ball. grow 0..1 sets its size; it crackles and pulses. */
export function PowerBall({ grow = 1 }: { grow?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.scale.setScalar(Math.max(0.01, grow) * (1 + Math.sin(clock.elapsedTime * 22) * 0.06));
  });
  return (
    <group ref={g}>
      <mesh>
        <icosahedronGeometry args={[0.26, 2]} />
        <meshBasicMaterial color="#fff6c8" />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.38, 2]} />
        <meshBasicMaterial color="#ffb02a" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshBasicMaterial color="#ff6a1a" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <Lightning r={0.36} />
      <pointLight color="#ffb040" intensity={6} distance={6} decay={2} />
    </group>
  );
}

export function VeyrModel({ pose = "idle", ball = 1 }: { pose?: "idle" | "cast"; ball?: number }) {
  const cloakGeo = useMemo(() => makeCloak(), []);
  const cloak = useRef<THREE.Mesh>(null);
  const base = useMemo(() => Float32Array.from(cloakGeo.attributes.position!.array as Float32Array), [cloakGeo]);
  useFrame(({ clock }) => {
    const m = cloak.current;
    if (!m) return;
    const t = clock.elapsedTime;
    const p = m.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3]!, y = base[i * 3 + 1]!, z = base[i * 3 + 2]!;
      const w = -y / 2.5; // 0 at the shoulders, 1 at the hem
      p.setXYZ(i, x + Math.sin(t * 1.6 + y * 2 + x * 3) * 0.05 * w, y, z - Math.abs(Math.sin(t * 1.1 + x * 2.2)) * 0.12 * w * w);
    }
    p.needsUpdate = true;
  });
  return (
    <group>
      {/* legs + boots */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.27, 0, 0]}>
          <mesh position={[0, 1.02, 0]}>
            <capsuleGeometry args={[0.17, 0.95, 4, 8]} />
            <meshLambertMaterial color="#2a2028" />
          </mesh>
          <mesh position={[0, 0.25, 0.05]}>
            <boxGeometry args={[0.32, 0.5, 0.46]} />
            <meshLambertMaterial color="#1c1612" />
          </mesh>
          <Band r={0.19} h={0.12} n={8} y={0.44} />
        </group>
      ))}
      {/* torso: broad, bare chest under the open cloak */}
      <mesh position={[0, 2.1, 0]} scale={[1, 1, 0.62]}>
        <cylinderGeometry args={[0.6, 0.42, 1.25, 10]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.24, 2.36, 0.3]} scale={[1, 0.7, 0.45]}>
          <sphereGeometry args={[0.24, 8, 6]} />
          <meshLambertMaterial color={SKIN_D} />
        </mesh>
      ))}
      {/* spiked belt */}
      <group position={[0, 1.5, 0]} scale={[1, 1, 0.66]}>
        <Band r={0.46} h={0.16} n={14} />
      </group>
      <mesh position={[0, 1.5, 0.32]}>
        <boxGeometry args={[0.2, 0.18, 0.05]} />
        <meshStandardMaterial color="#3a3a40" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* neck + head: thin, long, wrinkled, old */}
      <mesh position={[0, 2.86, 0]}>
        <cylinderGeometry args={[0.11, 0.14, 0.26, 8]} />
        <meshLambertMaterial color={SKIN_D} />
      </mesh>
      <group position={[0, 3.2, 0.02]} scale={1.22}>
        <mesh scale={[0.74, 1.12, 0.84]}>
          <icosahedronGeometry args={[0.27, 1]} />
          <meshLambertMaterial color={SKIN} flatShading />
        </mesh>
        {/* hollow cheeks */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.14, -0.07, 0.15]} scale={[0.5, 0.9, 0.3]}>
            <sphereGeometry args={[0.07, 6, 5]} />
            <meshLambertMaterial color={SKIN_D} />
          </mesh>
        ))}
        {/* heavy brow + glowing yellow eyes */}
        <mesh position={[0, 0.085, 0.19]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.3, 0.035, 0.05]} />
          <meshLambertMaterial color={SKIN_D} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.075, 0.025, 0.225]} rotation={[0, 0, s * -0.3]} scale={[1.5, 0.6, 0.5]}>
              <sphereGeometry args={[0.03, 8, 6]} />
              <meshBasicMaterial color="#ffe040" />
            </mesh>
            <mesh position={[s * 0.075, 0.03, 0.22]} scale={[2.4, 1.1, 0.4]}>
              <sphereGeometry args={[0.03, 8, 6]} />
              <meshBasicMaterial color="#ffd000" transparent opacity={0.3} depthWrite={false} />
            </mesh>
            {/* crow's feet + forehead wrinkles */}
            {[0, 1, 2].map((k) => (
              <mesh key={k} position={[s * 0.15, 0.02 - k * 0.03, 0.17]} rotation={[0, s * 0.6, s * (0.4 - k * 0.4)]}>
                <boxGeometry args={[0.05, 0.006, 0.01]} />
                <meshBasicMaterial color="#5a1a14" />
              </mesh>
            ))}
          </group>
        ))}
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 0.14 + k * 0.035, 0.19 - k * 0.012]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.18 - k * 0.03, 0.006, 0.01]} />
            <meshBasicMaterial color="#5a1a14" />
          </mesh>
        ))}
        {/* long thin nose, sunken mouth line with smile folds */}
        <mesh position={[0, -0.04, 0.23]} rotation={[0.2, 0, 0]}>
          <coneGeometry args={[0.03, 0.14, 4]} />
          <meshLambertMaterial color={SKIN} />
        </mesh>
        <mesh position={[0, -0.17, 0.2]}>
          <boxGeometry args={[0.11, 0.012, 0.01]} />
          <meshBasicMaterial color="#3a0e0a" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.08, -0.13, 0.19]} rotation={[0, 0, s * 0.5]}>
            <boxGeometry args={[0.006, 0.09, 0.01]} />
            <meshBasicMaterial color="#5a1a14" />
          </mesh>
        ))}
        {/* wild red hair: a cap and a swept-back, upward mane */}
        <mesh position={[0, 0.1, -0.04]} scale={[0.82, 0.8, 0.95]}>
          <sphereGeometry args={[0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshLambertMaterial color={HAIR} flatShading />
        </mesh>
        {Array.from({ length: 17 }, (_, i) => {
          const a = -1.55 + (i / 16) * 3.1;
          return (
            <mesh key={i} position={[Math.sin(a) * 0.19, 0.2 + Math.cos(a) * 0.05, -0.06 - Math.cos(a) * 0.06]} rotation={[-0.75 - Math.cos(a) * 0.25, 0, -a * 0.75]}>
              <coneGeometry args={[0.085, 0.6 + (i % 3) * 0.14, 4]} />
              <meshLambertMaterial color={i % 2 ? HAIR : "#b0241a"} flatShading />
            </mesh>
          );
        })}
      </group>
      <Arm side={1} pose={pose} />
      <Arm side={-1} pose={pose} />
      {/* shoulder mantle + cloak */}
      <mesh position={[0, 2.64, -0.08]} scale={[1, 0.28, 0.7]}>
        <sphereGeometry args={[0.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshLambertMaterial color={BLACK} />
      </mesh>
      <mesh ref={cloak} geometry={cloakGeo} position={[0, 2.85, -0.02]}>
        <meshLambertMaterial color={BLACK} side={THREE.DoubleSide} />
      </mesh>
      {/* sewn patches with stitch marks */}
      {[
        [0.55, 1.8, -0.62, 0.7, "#2a2630"],
        [-0.7, 1.2, -0.58, -0.8, "#24202a"],
        [0.1, 0.95, -0.98, 0.1, "#302a26"],
      ].map(([x, y, z, ry, c], i) => (
        <group key={i} position={[x as number, y as number, z as number]} rotation={[0, (ry as number) + Math.PI, 0]}>
          <mesh>
            <planeGeometry args={[0.32, 0.26]} />
            <meshLambertMaterial color={c as string} side={THREE.DoubleSide} />
          </mesh>
          {[-0.12, -0.04, 0.04, 0.12].map((sx) => (
            <mesh key={sx} position={[sx, 0.13, -0.005]}>
              <boxGeometry args={[0.012, 0.05, 0.005]} />
              <meshBasicMaterial color="#8a8070" />
            </mesh>
          ))}
        </group>
      ))}
      {pose === "cast" ? (
        <group position={[0, 2.62, 1.12]}>
          <PowerBall grow={ball} />
        </group>
      ) : null}
    </group>
  );
}

/** Dev only: mount a single portrait view into el (for screenshot sheets). */
export async function mountVeyrSheet(el: HTMLElement, view: "front" | "threeq" | "cast" | "face") {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  const cams: Record<string, [number, number, number, number, number, number, number]> = {
    front: [0, 2.0, 6.4, 0, 1.75, 0, 40],
    threeq: [3.9, 2.4, 4.6, 0, 1.75, 0, 40],
    cast: [2.4, 2.6, 4.2, 0, 2.1, 0.4, 42],
    face: [0.75, 3.35, 1.6, 0, 3.25, 0, 40],
  };
  const c = cams[view]!;
  const root = createRoot(el);
  root.render(
    <Canvas gl={{ preserveDrawingBuffer: true }} camera={{ position: [c[0], c[1], c[2]], fov: c[6] }} onCreated={({ camera }) => camera.lookAt(c[3], c[4], c[5])}>
      <color attach="background" args={[view === "cast" ? "#2a2232" : "#5a5262"]} />
      <hemisphereLight args={["#d8d0e8", "#302830", 1.1]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[0, 3, 6]} intensity={0.9} />
      <directionalLight position={[-4, 3, -2]} intensity={0.5} color="#a0b0ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 24]} />
        <meshLambertMaterial color="#4a4448" />
      </mesh>
      <VeyrModel pose={view === "cast" ? "cast" : "idle"} />
    </Canvas>,
  );
}
