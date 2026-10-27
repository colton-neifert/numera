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
const HAIR = "#e6e2da";
const HAIR_2 = "#c8c2b8";
/** Hair clumps around the back and sides (the face, about +-0.75 rad, stays clear). Ragged: every length differs. */
const HAIR_CLUMPS = (() => {
  const out: { a: number; r: number; y: number; len: number; w: number; out: number; twist: number }[] = [];
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 2; row++) {
    const n = row ? 11 : 14;
    for (let i = 0; i < n; i++) {
      const a = 1.1 + (i / (n - 1)) * (Math.PI * 2 - 2.2) + (rnd() - 0.5) * 0.15;
      out.push({ a, r: row ? 0.15 : 0.2, y: row ? 0.24 : 0.12, len: 0.55 + rnd() * 0.55 + (Math.abs(Math.cos(a)) > 0.6 && Math.cos(a) < 0 ? 0.25 : 0), w: 0.07 + rnd() * 0.04, out: 0.3 + rnd() * 0.45, twist: rnd() * 3 });
    }
  }
  // two strands that fall beside the face
  out.push({ a: 1.15, r: 0.21, y: 0.16, len: 0.62, w: 0.06, out: 0.1, twist: 1 });
  out.push({ a: -1.15, r: 0.21, y: 0.16, len: 0.7, w: 0.06, out: 0.1, twist: 2 });
  return out;
})();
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

const g3 = (x: number, y: number, z: number, cx: number, cy: number, cz: number, sx: number, sy = sx, sz = sx) =>
  Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2));

/** Head shape as a radius multiplier for a unit direction (x right, y up, z forward). One sculpted surface. */
function headR(x: number, y: number, z: number) {
  let r = 1;
  const front = Math.max(0, z);
  for (const s of [-1, 1]) {
    r += 0.13 * g3(x, y, z, s * 0.62, -0.02, 0.68, 0.22); // sharp cheekbones
    r -= 0.16 * g3(x, y, z, s * 0.34, 0.14, 0.9, 0.14, 0.11, 0.2); // deep eye sockets
    r -= 0.11 * g3(x, y, z, s * 0.5, -0.42, 0.66, 0.2, 0.18, 0.25); // gaunt hollow cheeks
    r -= 0.05 * g3(x, y, z, s * 0.9, 0.35, 0.1, 0.25); // sunken temples
  }
  r += 0.14 * g3(x, y, z, 0, 0.3, 0.92, 0.55, 0.07, 0.25) * front; // heavy angular brow ridge
  // long hooked nose: a ridge from the brow down, the tip hanging forward and down
  r += 0.2 * g3(x, y, z, 0, 0.08, 1, 0.09, 0.2, 0.3) + 0.2 * g3(x, y, z, 0, -0.14, 1, 0.1, 0.08, 0.3);
  r -= 0.035 * g3(x, y, z, 0, -0.5, 0.88, 0.3, 0.03, 0.3); // thin mouth line
  r += 0.07 * g3(x, y, z, 0, -0.95, 0.35, 0.22); // pointed chin
  return r;
}

/** Wrinkles, sockets and the mouth are shading on the same surface (vertex colours), not separate bars. */
function headShade(x: number, y: number, z: number) {
  let d = 0;
  for (const s of [-1, 1]) {
    d += 0.55 * g3(x, y, z, s * 0.34, 0.12, 0.9, 0.13, 0.1, 0.2);
    d += 0.3 * g3(x, y, z, s * 0.5, -0.42, 0.66, 0.18);
    d += 0.35 * g3(x, y, z, s * 0.62, 0.1, 0.62, 0.12) * (0.5 + 0.5 * Math.sin(y * 70)); // crow's feet
    d += 0.3 * g3(x, y, z, s * 0.26, -0.38, 0.86, 0.06, 0.25, 0.2); // nose-to-mouth folds
  }
  if (z > 0.3 && y > 0.4 && y < 0.78) d += 0.32 * Math.max(0, Math.sin(y * 48)) * Math.max(0, 1 - Math.abs(x) * 1.6); // forehead lines
  d += 0.8 * g3(x, y, z, 0, -0.5, 0.88, 0.28, 0.025, 0.3); // mouth
  return Math.min(0.85, d);
}

function makeHead() {
  const g = new THREE.IcosahedronGeometry(1, 5);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col: number[] = [];
  const skin = new THREE.Color(SKIN);
  const dark = new THREE.Color("#3a0c08");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    let { x, y, z } = v;
    const r = headR(x, y, z);
    // long narrow skull, jaw tapering to the chin
    let sx = 0.74 * r, sz = 0.88 * r;
    const sy = 1.22 * r;
    if (y < 0) { sx *= 1 - 0.38 * -y; sz *= 1 - 0.12 * -y; }
    p.setXYZ(i, x * sx, y * sy, z * sz);
    c.copy(skin).lerp(dark, headShade(x, y, z));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** Where a point on the face sits, in head units (for eyes and ears). */
function facePoint(x: number, y: number, z: number, inset = 0) {
  const v = new THREE.Vector3(x, y, z).normalize();
  const r = headR(v.x, v.y, v.z) - inset;
  let sx = 0.74 * r, sz = 0.88 * r;
  if (v.y < 0) { sx *= 1 - 0.38 * -v.y; sz *= 1 - 0.12 * -v.y; }
  return [v.x * sx, v.y * 1.22 * r, v.z * sz] as [number, number, number];
}

function Head() {
  const geo = useMemo(() => makeHead(), []);
  const R = 0.25;
  return (
    <group scale={R}>
      <mesh geometry={geo}>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* glowing yellow eyes deep in the sockets */}
          <mesh position={facePoint(s * 0.33, 0.12, 0.92, -0.05)} scale={[1.9, 0.95, 0.7]}>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshBasicMaterial color="#ffe23a" />
          </mesh>
          <mesh position={facePoint(s * 0.33, 0.12, 0.92, -0.08)} scale={[3, 1.7, 0.5]}>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshBasicMaterial color="#ffd400" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          {/* ears: pointed, set flush on the side of the head */}
          <mesh position={facePoint(s * 1, 0.05, -0.05, 0.08)} rotation={[0.25, 0, s * -1.25]} scale={[0.55, 1, 0.28]}>
            <coneGeometry args={[0.2, 0.62, 5]} />
            <meshLambertMaterial color={SKIN} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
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
    <group position={[side * 0.74, 2.6, 0]} rotation={cast ? [-1.25, 0, side * 0.05] : [0.05, 0, side * 0.12]}>
      <mesh position={[0, -0.36, 0]}>
        <capsuleGeometry args={[0.19, 0.5, 4, 8]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[0, -0.74, 0]} rotation={cast ? [0, 0, side * -1.05] : [0.12, 0, 0]}>
        <mesh position={[0, -0.32, 0]}>
          <capsuleGeometry args={[0.16, 0.46, 4, 8]} />
          <meshLambertMaterial color={SKIN} />
        </mesh>
        <Band r={0.18} h={0.24} n={8} y={-0.5} />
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
    for (let k = 0; k < 14; k++) {
      let x = 0, y = 0, z = 0;
      const dx = Math.random() - 0.5, dy = Math.random() - 0.5, dz = Math.random() - 0.5;
      const n = Math.hypot(dx, dy, dz) || 1;
      for (let s = 1; s <= 6; s++) {
        const t = (s / 6) * r * 2.6;
        const nx = (dx / n) * t + (Math.random() - 0.5) * 0.16;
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
      <lineBasicMaterial color="#cfe6ff" />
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
        <meshBasicMaterial color="#f4f8ff" />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.38, 2]} />
        <meshBasicMaterial color="#7ab8ff" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshBasicMaterial color="#3a62ff" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <Lightning r={0.36} />
      <pointLight color="#9ac8ff" intensity={7} distance={6} decay={2} />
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
  // ~4.3 m tall: he towers over the hero.
  return (
    <group scale={1.3}>
      {/* legs + boots */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.27, 0, 0]}>
          <mesh position={[0, 1.02, 0]}>
            <capsuleGeometry args={[0.21, 0.95, 4, 8]} />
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
      <mesh position={[0, 2.1, 0]} scale={[1, 1, 0.6]}>
        <cylinderGeometry args={[0.74, 0.44, 1.3, 8]} />
        <meshLambertMaterial color={SKIN} flatShading />
      </mesh>
      {/* broad flat male chest: angular pec plates set into the torso, a sternum line, and abs */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.25, 2.34, 0.33]} rotation={[0.12, s * 0.22, s * -0.08]}>
          <boxGeometry args={[0.44, 0.3, 0.1]} />
          <meshLambertMaterial color={SKIN} flatShading />
        </mesh>
      ))}
      {[0, 1, 2].map((k) =>
        [-1, 1].map((s) => (
          <mesh key={`${k}${s}`} position={[s * 0.1, 2.06 - k * 0.15, 0.27 - k * 0.012]} rotation={[0.05, 0, 0]}>
            <boxGeometry args={[0.16, 0.12, 0.06]} />
            <meshLambertMaterial color={k % 2 ? SKIN_D : SKIN} flatShading />
          </mesh>
        )),
      )}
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
      <group position={[0, 3.24, 0.02]} scale={1.22}>
        <Head />
        {/* long, wild, ragged white hair: a crown cap and clumps that root on the scalp and hang to the shoulders */}
        <group>
        <mesh position={[0, 0.17, -0.03]} scale={[0.86, 0.9, 1.0]}>
          <sphereGeometry args={[0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshLambertMaterial color={HAIR} flatShading />
        </mesh>
        {HAIR_CLUMPS.map((c, i) => (
          <group key={i} position={[Math.sin(c.a) * c.r, c.y, Math.cos(c.a) * c.r - 0.03]} rotation={[-Math.cos(c.a) * c.out, 0, Math.sin(c.a) * c.out]}>
            <mesh position={[0, -c.len / 2, 0]} rotation={[Math.PI, c.twist, 0]}>
              <coneGeometry args={[c.w, c.len, 5]} />
              <meshLambertMaterial color={i % 3 ? HAIR : HAIR_2} flatShading />
            </mesh>
          </group>
        ))}
        </group>
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.7, 2.62, 0]} scale={[1, 0.85, 0.9]}>
          <icosahedronGeometry args={[0.24, 1]} />
          <meshLambertMaterial color={SKIN} flatShading />
        </mesh>
      ))}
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
export async function mountVeyrSheet(el: HTMLElement, view: "front" | "threeq" | "cast" | "face" | "side") {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  const cams: Record<string, [number, number, number, number, number, number, number]> = {
    front: [0, 2.6, 8.4, 0, 2.3, 0, 40],
    threeq: [5.1, 3.1, 6.0, 0, 2.3, 0, 40],
    cast: [3.1, 3.4, 5.5, 0, 2.9, 0.6, 42],
    face: [0.55, 4.25, 2.1, 0, 4.2, 0, 34],
    side: [2.3, 4.2, 0.3, 0, 4.2, 0, 34],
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
