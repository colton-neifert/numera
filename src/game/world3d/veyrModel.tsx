/**
 * Run 158 (Payton's design): Veyr, the one main villain. Big, tall, red skin and red hair, a thin wrinkled old face,
 * glowing yellow eyes (yellow = bad). No metal armour: bare arms, black spiked bracelets, a black spiked belt,
 * spiked boot bands, and a black ripped cloak with sewn patches and a slashed, tattered hem that sways.
 * Signature move (pose "cast"): hands pressed together, then parting as a crackling power ball grows between them.
 * Original low-poly art, bloodless. mountVeyrSheet() is a dev-only helper for portrait sheets.
 */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Animation drive for reels/cutscenes; without it the model holds the static `pose`. */
export type VeyrAnim = { cast: number; walk: number; walkAmt: number; ball: number; throwZ: number; wind: number };
/** Dev reels set window.__reelT to step time frame by frame; otherwise the render clock is used. */
const simT = (clock: { elapsedTime: number }) => (globalThis as { __reelT?: number }).__reelT ?? clock.elapsedTime;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const SKIN = "#b3402f";
const SKIN_D = "#8a2c22";
export const SHIRT = "#6e1816"; // Payton's reference: a fitted dark red shirt
const CRIMSON = "#7a1010";
/** Matte mottled skin (one shared texture): uneven blotches, pores and faint vein-dark streaks, so it isn't flat paint. */
function skinTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, 128, 128);
  let s = 5;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const v = 200 + Math.floor(r() * 55);
    x.fillStyle = `rgba(${v},${v - 12},${v - 16},0.35)`;
    x.beginPath();
    x.arc(r() * 128, r() * 128, 2 + r() * 9, 0, Math.PI * 2);
    x.fill();
  }
  x.strokeStyle = "rgba(110,40,30,0.18)";
  for (let i = 0; i < 18; i++) {
    x.lineWidth = 0.6 + r();
    x.beginPath();
    let px = r() * 128, py = r() * 128;
    x.moveTo(px, py);
    for (let k = 0; k < 4; k++) x.lineTo((px += (r() - 0.5) * 24), (py += r() * 18));
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let SKIN_TEX: THREE.Texture | null = null;
const tex = () => (SKIN_TEX ??= skinTex());
let MATS: Record<string, THREE.Material> | null = null;
/** Shared skin set: body, darker creases/hands, and the head (vertex-shaded) all use the same matte texture. */
function skinMats() {
  if (MATS) return MATS;
  const m = (color: string, flat: boolean, vc = false) => new THREE.MeshStandardMaterial({ color, map: tex(), roughness: 0.82, metalness: 0, flatShading: flat, vertexColors: vc });
  MATS = { skin: m(SKIN, false), skinFlat: m(SKIN, true), dark: m(SKIN_D, false), head: m("#ffffff", true, true) };
  // Placeholder white shirt (colour to come from Payton): matte cloth, the muscles still read through its shape.
  MATS.shirt = new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.95, metalness: 0, flatShading: true });
  MATS.crease = new THREE.MeshStandardMaterial({ color: "#3a0c0a", roughness: 1, flatShading: true });
  return MATS;
}
const HAIR = "#e6e2da";
const HAIR_2 = "#c8c2b8";
/** Hair clumps around the back and sides (the face, about +-0.75 rad, stays clear). Ragged: every length differs. */
const HAIR_CLUMPS = (() => {
  const out: { a: number; r: number; y: number; len: number; w: number; out: number; twist: number }[] = [];
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 2; row++) {
    const n = row ? 12 : 15;
    for (let i = 0; i < n; i++) {
      const a = 1.1 + (i / (n - 1)) * (Math.PI * 2 - 2.2) + (rnd() - 0.5) * 0.15;
      out.push({ a, r: row ? 0.15 : 0.2, y: row ? 0.24 : 0.12, len: 0.78 + rnd() * 0.28 + (Math.cos(a) < -0.6 ? 0.12 : 0), w: 0.13 + rnd() * 0.04, out: 0.08 + rnd() * 0.12, twist: rnd() * 3 });
    }
  }
  // two strands that fall beside the face
  out.push({ a: 1.05, r: 0.21, y: 0.16, len: 0.9, w: 0.1, out: 0.14, twist: 1 });
  out.push({ a: -1.05, r: 0.21, y: 0.16, len: 0.95, w: 0.1, out: 0.14, twist: 2 });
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
  // outside: black, the shredded hem and edges fading to crimson (reference sheet)
  const col: number[] = [];
  const blk = new THREE.Color(BLACK), red = new THREE.Color(CRIMSON), cc = new THREE.Color();
  for (let i = 0; i < pos.length / 3; i++) {
    const y = -pos[i * 3 + 1]! / h;
    const c = i % (cols + 1);
    const edge = Math.min(c, cols - c) < 2 ? 0.5 : 0;
    cc.copy(blk).lerp(red, Math.min(1, Math.max(0, (y - 0.62) / 0.3) + edge * y));
    col.push(cc.r, cc.g, cc.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The snarling mouth: a band along a curve whose corners turn down. */
function mouthBand(x: number, y: number) {
  const my = -0.46 - 2.6 * x * x;
  return Math.exp(-(((y - my) / 0.045) ** 2)) * Math.exp(-((x / 0.27) ** 4));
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
  // heavy brow ridge angled hard down into a V over the nose (angry), overhanging the sockets
  const by = 0.2 + 0.42 * Math.min(0.6, Math.abs(x));
  r += 0.22 * Math.exp(-(((y - by) / 0.075) ** 2)) * Math.exp(-((x / 0.58) ** 4)) * front * front;
  // snarl: an open mouth slot whose corners turn down
  r -= 0.07 * mouthBand(x, y) * front;
  // long hooked nose: a ridge from the brow down, the tip hanging forward and down
  r += 0.22 * g3(x, y, z, 0, 0.06, 1, 0.07, 0.2, 0.3) + 0.3 * g3(x, y, z, 0, -0.2, 1, 0.075, 0.07, 0.3); // sharp hooked nose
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
  d += 0.95 * mouthBand(x, y) * Math.max(0, z); // mouth
  const by = 0.2 + 0.42 * Math.min(0.6, Math.abs(x));
  if (z > 0.4) d += 0.5 * Math.exp(-(((y - by + 0.09) / 0.04) ** 2)) * Math.exp(-((x / 0.55) ** 4)); // shadow under the brow
  if (z > 0.6) for (const s of [-1, 1]) d += 0.5 * g3(x, y, z, s * 0.05, 0.3, 0.98, 0.02, 0.09, 0.3); // scowl creases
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
        <primitive object={skinMats().head} attach="material" />
      </mesh>
      {/* clenched teeth bared in the snarl */}
      {/* snarl: a dark open mouth whose corners pull down, with clenched teeth bared across it */}
      {[-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map((tx) => {
        const my = -0.46 - 2.6 * tx * tx;
        const tilt = -4.6 * tx;
        return (
          <group key={tx}>
            <mesh position={facePoint(tx, my, 0.9, -0.01)} rotation={[0, 0, tilt]}>
              <boxGeometry args={[0.09, Math.abs(tx) > 0.2 ? 0.08 : 0.17, 0.05]} />
              <meshBasicMaterial color="#1a0404" />
            </mesh>
            {Math.abs(tx) < 0.2
              ? [0.04, -0.04].map((dy) => (
                  <mesh key={dy} position={facePoint(tx, my + dy, 0.9, -0.035)} rotation={[0, 0, tilt]}>
                    <boxGeometry args={[0.068, 0.06, 0.05]} />
                    <meshLambertMaterial color="#ece4cc" />
                  </mesh>
                ))
              : null}
          </group>
        );
      })}
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* angry brow: a heavy wedge on the ridge, slammed down toward the nose */}
          <mesh position={facePoint(s * 0.24, 0.235, 0.95, -0.04)} rotation={[0.35, s * 0.35, s * 0.5]}>
            <boxGeometry args={[0.44, 0.12, 0.16]} />
            <meshLambertMaterial color="#3a0a08" flatShading />
          </mesh>
          {/* glowing yellow eyes deep in the sockets */}
          <mesh position={facePoint(s * 0.33, 0.12, 0.92, -0.05)} rotation={[0, 0, s * 0.42]} scale={[2, 0.5, 0.7]}>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshBasicMaterial color="#ffe23a" />
          </mesh>
          <mesh position={facePoint(s * 0.33, 0.12, 0.92, -0.08)} rotation={[0, 0, s * 0.42]} scale={[3, 1.1, 0.5]}>
            <sphereGeometry args={[0.075, 10, 8]} />
            <meshBasicMaterial color="#ffd400" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          {/* ears: pointed, set flush on the side of the head */}
          <mesh position={facePoint(s * 1, 0.05, -0.05, 0.08)} rotation={[0.25, 0, s * -1.25]} scale={[0.55, 1, 0.28]}>
            <coneGeometry args={[0.2, 0.62, 5]} />
            <primitive object={skinMats().skinFlat} attach="material" />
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

function Arm({ side, pose, anim }: { side: 1 | -1; pose: "idle" | "cast"; anim?: { current: VeyrAnim } }) {
  const up = useRef<THREE.Group>(null);
  const fore = useRef<THREE.Group>(null);
  useFrame(() => {
    const A = anim?.current;
    const c = A ? A.cast : pose === "cast" ? 1 : 0;
    const swing = A ? Math.sin(A.walk + (side > 0 ? Math.PI : 0)) * A.walkAmt * 0.45 : 0;
    const th = A ? Math.min(1, A.throwZ / 2) : 0; // throw: both arms thrust straight out
    if (up.current) up.current.rotation.set(lerp(lerp(0.05 + swing, -1.25, c), -1.5, th), 0, lerp(lerp(side * 0.12, side * 0.05, c), side * 0.02, th));
    if (fore.current) fore.current.rotation.set(lerp(lerp(-0.35 - Math.max(0, -swing) * 0.7, -0.2, c), 0, th), 0, lerp(lerp(0, side * -1.05, c), side * -0.2, th));
  });
  return (
    <group ref={up} position={[side * 0.74, 2.6, 0]}>
      <mesh position={[0, -0.36, 0]}>
        <capsuleGeometry args={[0.2, 0.5, 4, 8]} />
        <primitive object={skinMats().shirt} attach="material" />
      </mesh>
      <group ref={fore} position={[0, -0.74, 0]}>
        <mesh position={[0, -0.32, 0]}>
          <capsuleGeometry args={[0.16, 0.46, 4, 8]} />
          <primitive object={skinMats().skin} attach="material" />
        </mesh>
        <Band r={0.19} h={0.42} n={7} y={-0.42} />
        <Band r={0.195} h={0.06} n={7} y={-0.26} />
        <mesh position={[0, -0.7, 0]}>
          <boxGeometry args={[0.24, 0.26, 0.17]} />
          <primitive object={skinMats().skinFlat} attach="material" />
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
export function PowerBall({ grow = 1, anim }: { grow?: number; anim?: { current: VeyrAnim } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.scale.setScalar(Math.max(0.01, anim ? anim.current.ball : grow) * (1 + Math.sin(simT(clock) * 22) * 0.06));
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

export function VeyrModel({ pose = "idle", ball = 1, anim }: { pose?: "idle" | "cast"; ball?: number; anim?: { current: VeyrAnim } }) {
  const root = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const knees = useRef<(THREE.Group | null)[]>([]);
  const hair = useRef<(THREE.Group | null)[]>([]);
  const ballG = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = simT(clock);
    const A = anim?.current;
    // breathing: a slow chest rise
    if (root.current) root.current.position.y = -(A?.cast ?? 0) * 0.22;
    if (root.current) root.current.scale.set(1.3 * (1 + Math.sin(t * 1.4) * 0.008), 1.3 * (1 + Math.sin(t * 1.4) * 0.012), 1.3);
    legs.current.forEach((g, i) => {
      const ph = A ? A.walk + (i ? Math.PI : 0) : 0;
      if (g) g.rotation.x = A ? Math.sin(ph) * A.walkAmt * 0.42 : 0;
      // knee: a soft bend at rest, a deep bend while the leg swings forward (foot lifts clear), straight when planted
      const k = knees.current[i];
      if (k) k.rotation.x = 0.06 + (A ? Math.max(0, Math.cos(ph)) * A.walkAmt * 0.75 : 0) + (A ? A.cast * 0.5 : 0);
      if (g && A) g.rotation.x += -A.cast * 0.28; // power crouch: hips back, knees forward
    });
    // hair in the wind: each clump pivots at its root on the scalp, phase-offset
    const wind = (A?.wind ?? 0.6) + (A ? A.walkAmt * 0.6 : 0);
    hair.current.forEach((g, i) => {
      if (!g) return;
      const c = HAIR_CLUMPS[i]!;
      const w = wind * (0.05 + c.len * 0.06);
      g.rotation.x = -Math.cos(c.a) * c.out + Math.sin(t * 1.9 + i * 0.7) * w - wind * 0.06;
      g.rotation.z = Math.sin(c.a) * c.out + Math.sin(t * 1.3 + i * 1.3) * w * 0.7;
    });
    if (ballG.current && A) {
      ballG.current.visible = A.ball > 0.01;
      ballG.current.position.set(0, 2.62 + A.throwZ * 0.02, 1.12 + A.throwZ);
    }
  });
  const cloakGeo = useMemo(() => makeCloak(), []);
  const cloak = useRef<THREE.Mesh>(null);
  const base = useMemo(() => Float32Array.from(cloakGeo.attributes.position!.array as Float32Array), [cloakGeo]);
  useFrame(({ clock }) => {
    const m = cloak.current;
    if (!m) return;
    const t = simT(clock);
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
    <group ref={root} scale={1.3}>
      {/* legs: hip pivot > thigh > knee pivot > shin > ankle > shaped boot (heel, foot, rounded toe, cuff) */}
      {[-1, 1].map((s, li) => (
        <group key={s} position={[s * 0.27, 1.55, 0]} ref={(el) => { legs.current[li] = el; }}>
          <mesh position={[0, -0.36, 0]}>
            <capsuleGeometry args={[0.22, 0.48, 4, 8]} />
            <meshLambertMaterial color="#2a2028" />
          </mesh>
          <group position={[0, -0.74, 0]} ref={(el) => { knees.current[li] = el; }}>
            {/* armoured knee cap with a silver spike */}
            <mesh position={[0, 0, 0.17]} scale={[1, 1, 0.7]}>
              <icosahedronGeometry args={[0.17, 0]} />
              <meshLambertMaterial color="#141012" flatShading />
            </mesh>
            <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.07, 0.12, 4]} />
              <meshStandardMaterial color="#c8c8d0" metalness={0.8} roughness={0.3} flatShading />
            </mesh>
            <mesh position={[0, -0.3, 0]}>
              <capsuleGeometry args={[0.18, 0.42, 4, 8]} />
              <meshLambertMaterial color="#2a2028" />
            </mesh>
            <group position={[0, -0.62, 0]}>
              {/* boot shaft + cuff with the spiked band */}
              <mesh position={[0, 0.26, 0]}>
                <cylinderGeometry args={[0.24, 0.2, 0.74, 8]} />
                <meshLambertMaterial color="#141012" flatShading />
              </mesh>
              <Band r={0.25} h={0.1} n={8} y={0.58} />
              {/* heel */}
              <mesh position={[0, -0.13, -0.06]}>
                <boxGeometry args={[0.26, 0.12, 0.2]} />
                <meshLambertMaterial color="#141010" />
              </mesh>
              {/* foot, sloping down to the toe */}
              <mesh position={[0, -0.12, 0.16]} rotation={[0.18, 0, 0]}>
                <boxGeometry args={[0.28, 0.16, 0.36]} />
                <meshLambertMaterial color="#1c1612" />
              </mesh>
              <mesh position={[0, -0.13, 0.35]} scale={[1, 0.6, 1.1]}>
                <sphereGeometry args={[0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshLambertMaterial color="#1c1612" />
              </mesh>
              <mesh position={[0, -0.185, 0.12]}>
                <boxGeometry args={[0.29, 0.03, 0.56]} />
                <meshLambertMaterial color="#0c0a0a" />
              </mesh>
            </group>
          </group>
        </group>
      ))}
      {/* torso: broad, bare chest under the open cloak */}
      <mesh position={[0, 2.1, 0]} scale={[1, 1, 0.6]}>
        <cylinderGeometry args={[0.74, 0.44, 1.3, 8]} />
        <primitive object={skinMats().shirt} attach="material" />
      </mesh>
      {/* broad flat male chest: angular pec plates set into the torso, a sternum line, and abs */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.25, 2.34, 0.33]} rotation={[0.12, s * 0.22, s * -0.08]}>
          <boxGeometry args={[0.44, 0.3, 0.1]} />
          <primitive object={skinMats().shirt} attach="material" />
        </mesh>
      ))}
      {/* six-pack: 2 x 3 ab blocks over a dark plate, so the creases between them read clearly */}
      <mesh position={[0, 1.93, 0.31]}>
        <boxGeometry args={[0.4, 0.52, 0.06]} />
        <primitive object={skinMats().crease} attach="material" />
      </mesh>
      {[0, 1, 2].map((k) =>
        [-1, 1].map((s) => (
          <mesh key={`${k}${s}`} position={[s * 0.095, 2.09 - k * 0.16, 0.36 - k * 0.012]} rotation={[0.1, s * 0.12, 0]}>
            <boxGeometry args={[0.14, 0.125, 0.1]} />
            <primitive object={skinMats().shirt} attach="material" />
          </mesh>
        )),
      )}
      {/* open V collar: skin showing at the neck */}
      <mesh position={[0, 2.58, 0.37]} rotation={[Math.PI - 0.25, 0, 0]} scale={[1, 1, 0.18]}>
        <coneGeometry args={[0.2, 0.46, 3]} />
        <primitive object={skinMats().skinFlat} attach="material" />
      </mesh>
      {/* spiked belt */}
      <group position={[0, 1.5, 0]} scale={[1, 1, 0.66]}>
        <mesh>
          <cylinderGeometry args={[0.47, 0.47, 0.2, 14]} />
          <meshLambertMaterial color={BLACK} />
        </mesh>
        {/* silver pyramid studs */}
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
          return (
            <mesh key={i} position={[Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5]} quaternion={q}>
              <coneGeometry args={[0.075, 0.08, 4]} />
              <meshStandardMaterial color="#c8c8d0" metalness={0.8} roughness={0.3} flatShading />
            </mesh>
          );
        })}
      </group>
      <mesh position={[0, 1.5, 0.32]}>
        <boxGeometry args={[0.2, 0.18, 0.05]} />
        <meshStandardMaterial color="#3a3a40" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* neck + head: thin, long, wrinkled, old */}
      <mesh position={[0, 2.86, 0]}>
        <cylinderGeometry args={[0.11, 0.14, 0.26, 8]} />
        <primitive object={skinMats().dark} attach="material" />
      </mesh>
      <group position={[0, 3.34, 0.03]} scale={1.6}>
        <Head />
        {/* long, wild, ragged white hair: a crown cap and clumps that root on the scalp and hang to the shoulders */}
        <group>
        <mesh position={[0, 0.17, -0.03]} scale={[0.86, 0.9, 1.0]}>
          <sphereGeometry args={[0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshLambertMaterial color={HAIR} flatShading />
        </mesh>
        {HAIR_CLUMPS.map((c, i) => (
          <group key={i} ref={(el) => { hair.current[i] = el; }} position={[Math.sin(c.a) * c.r, c.y, Math.cos(c.a) * c.r - 0.03]} rotation={[-Math.cos(c.a) * c.out, 0, Math.sin(c.a) * c.out]}>
            <mesh position={[0, -c.len / 2, 0]} rotation={[Math.PI, c.twist, 0]}>
              <coneGeometry args={[c.w, c.len, 7]} />
              <meshLambertMaterial color={i % 3 ? HAIR : HAIR_2} flatShading />
            </mesh>
          </group>
        ))}
        </group>
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.7, 2.62, 0]} scale={[1, 0.85, 0.9]}>
          <icosahedronGeometry args={[0.25, 1]} />
          <primitive object={skinMats().shirt} attach="material" />
        </mesh>
      ))}
      <Arm side={1} pose={pose} anim={anim} />
      <Arm side={-1} pose={pose} anim={anim} />
      {/* shoulder mantle + cloak */}
      <mesh position={[0, 2.64, -0.08]} scale={[1, 0.28, 0.7]}>
        <sphereGeometry args={[0.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshLambertMaterial color={BLACK} />
      </mesh>
      <mesh ref={cloak} geometry={cloakGeo} position={[0, 2.85, -0.02]}>
        <meshLambertMaterial vertexColors side={THREE.FrontSide} />
      </mesh>
      {/* crimson lining (same sheet, inner face) */}
      <mesh geometry={cloakGeo} position={[0, 2.85, -0.02]}>
        <meshLambertMaterial color={CRIMSON} side={THREE.BackSide} />
      </mesh>
      {/* high standing collar behind the neck: black outside, crimson inside */}
      <mesh position={[0, 3.02, -0.06]}>
        <cylinderGeometry args={[0.5, 0.42, 0.62, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76]} />
        <meshLambertMaterial color={BLACK} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, 3.02, -0.06]}>
        <cylinderGeometry args={[0.5, 0.42, 0.62, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76]} />
        <meshLambertMaterial color={CRIMSON} side={THREE.BackSide} />
      </mesh>
      {anim ? (
        <group ref={ballG} visible={false}>
          <PowerBall grow={ball} anim={anim} />
        </group>
      ) : pose === "cast" ? (
        <group position={[0, 2.62, 1.12]}>
          <PowerBall grow={ball} />
        </group>
      ) : null}
    </group>
  );
}

/** Dev only: mount a single portrait view into el (for screenshot sheets). */
export async function mountVeyrSheet(el: HTMLElement, view: "front" | "threeq" | "cast" | "face" | "side" | "back" | "hero") {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  const cams: Record<string, [number, number, number, number, number, number, number]> = {
    front: [0, 2.6, 8.4, 0, 2.3, 0, 40],
    threeq: [5.1, 3.1, 6.0, 0, 2.3, 0, 40],
    cast: [3.1, 3.4, 5.5, 0, 2.9, 0.6, 42],
    face: [0.6, 4.4, 2.5, 0, 4.35, 0, 34],
    side: [8.4, 2.6, 0.2, 0, 2.3, 0, 40],
    back: [0, 2.8, -8.4, 0, 2.3, 0, 40],
    hero: [2.8, 1.4, 7.2, 0, 2.6, 0, 40],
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
      <directionalLight position={[0, 4, -6]} intensity={1.2} color="#ffd0c0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 24]} />
        <meshLambertMaterial color="#4a4448" />
      </mesh>
      <VeyrModel pose={view === "cast" ? "cast" : "idle"} />
    </Canvas>,
  );
}

/** Dev only: a timed reel for a moves video (idle, walk, angry stare, power ball). Time comes from window.__reelT. */
export const REEL_LEN = 22;
function Reel() {
  const anim = useRef<VeyrAnim>({ cast: 0, walk: 0, walkAmt: 0, ball: 0, throwZ: 0, wind: 0.6 });
  const body = useRef<THREE.Group>(null);
  const cam = useThree((st) => st.camera);
  const sm = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  useFrame(({ clock }) => {
    const t = simT(clock);
    const A = anim.current;
    // walk 5-11 s: feet planted, body speed = leg length x swing x cadence (no sliding)
    const cad = 5.2; // rad/s
    const amt = sm(5, 5.6, t) * (1 - sm(10.4, 11, t));
    A.walkAmt = amt;
    A.walk = Math.max(0, t - 5) * cad;
    const legL = 1.55 * 1.3;
    const v = legL * 0.42 * cad * (2 / Math.PI) * 0.55;
    let z = 0;
    for (let k = 5; k < Math.min(t, 11); k += 1 / 60) z += v * (sm(5, 5.6, k) * (1 - sm(10.4, 11, k))) / 60;
    if (body.current) body.current.position.z = z - (t > 11 ? z : 0);
    A.cast = sm(14.5, 16, t);
    A.ball = sm(16, 19, t);
    A.throwZ = t > 19 ? (t - 19) * 14 : 0;
    if (t > 19.9) A.ball = Math.max(0, 1 - (t - 19.9) * 3);
    A.wind = 0.6 + 0.3 * Math.sin(t * 0.7);
    // camera
    if (t < 5) {
      const a = 0.4 + t * 0.35;
      cam.position.set(Math.sin(a) * 9, 3.2, Math.cos(a) * 9);
      cam.lookAt(0, 2.3, 0);
    } else if (t < 11) {
      cam.position.set(8.5, 2.6, z + 1.5);
      cam.lookAt(0, 2.0, z);
    } else if (t < 14.5) {
      const u = sm(11, 14.5, t);
      cam.position.set(0.5 - u * 0.3, 4.45, 3.2 - u * 1.0);
      cam.lookAt(0, 4.35, 0);
    } else {
      cam.position.set(3.6, 3.4, 6.2);
      cam.lookAt(0, 2.8, 1.5 + (t > 19 ? Math.min(6, A.throwZ * 0.4) : 0));
    }
  });
  return (
    <group ref={body}>
      <VeyrModel anim={anim} />
    </group>
  );
}

export async function mountVeyrReel(el: HTMLElement) {
  const { createRoot } = await import("react-dom/client");
  const { Canvas } = await import("@react-three/fiber");
  createRoot(el).render(
    <Canvas gl={{ preserveDrawingBuffer: true }} camera={{ position: [0, 3, 9], fov: 40 }}>
      <color attach="background" args={["#4a4252"]} />
      <fog attach="fog" args={["#4a4252", 18, 40]} />
      <hemisphereLight args={["#d8d0e8", "#302830", 1.1]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[0, 3, 6]} intensity={0.9} />
      <directionalLight position={[0, 4, -6]} intensity={1.2} color="#ffd0c0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 10]}>
        <planeGeometry args={[30, 60]} />
        <meshLambertMaterial color="#5a5258" />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-1.2, 0.01, i * 2]}>
          <planeGeometry args={[0.2, 0.2]} />
          <meshBasicMaterial color="#3a343a" />
        </mesh>
      ))}
      <Reel />
    </Canvas>,
  );
}
