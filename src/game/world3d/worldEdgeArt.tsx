import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SEA_Y, edgeGridData, edgeRimSegments, edgeSD } from "./worldEdgeRules";

let sdTex: THREE.DataTexture | null = null;
export function edgeSdTexture() {
  if (sdTex) return sdTex;
  const g = edgeGridData();
  const t = new THREE.DataTexture(g.sd, g.nx, g.nz, THREE.RedFormat, THREE.FloatType);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  sdTex = t;
  return t;
}
export function edgeSdRect() {
  const g = edgeGridData();
  return new THREE.Vector3(g.x0, g.z0, g.step);
}
export const EDGE_SD_GLSL = [
  "uniform sampler2D uEdgeSd;",
  "uniform vec3 uEdgeRect;",
  "float edgeSD(vec2 p) {",
  "  vec2 f = (p - uEdgeRect.xy) / uEdgeRect.z;",
  "  vec2 n = vec2(textureSize(uEdgeSd, 0));",
  "  vec2 uv = (clamp(f, vec2(0.0), n - 1.0) + 0.5) / n;",
  "  float s = texture2D(uEdgeSd, uv).r;",
  "  vec2 o = max(max(-f, f - (n - 1.0)), vec2(0.0)) * uEdgeRect.z;",
  "  return s + length(o);",
  "}",
].join("\n");

type P = [number, number];

/** Chain the marching-squares rim segments into closed loops. */
function rimLoops(): P[][] {
  const segs = edgeRimSegments();
  const key = (x: number, z: number) => Math.round(x * 4) + "," + Math.round(z * 4);
  const adj = new Map<string, number[]>();
  segs.forEach((s, i) => {
    for (const k of [key(s[0], s[1]), key(s[2], s[3])]) {
      const a = adj.get(k) ?? [];
      a.push(i);
      adj.set(k, a);
    }
  });
  const used = new Uint8Array(segs.length);
  const loops: P[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const s = segs[i]!;
    const line: P[] = [[s[0], s[1]], [s[2], s[3]]];
    for (;;) {
      const p = line[line.length - 1]!;
      const nxt = (adj.get(key(p[0], p[1])) ?? []).find((c) => !used[c]);
      if (nxt === undefined) break;
      used[nxt] = 1;
      const t = segs[nxt]!;
      const a: P = [t[0], t[1]];
      const b: P = [t[2], t[3]];
      line.push(Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.3 ? b : a);
    }
    const n = line.length;
    if (n > 8 && Math.hypot(line[0]![0] - line[n - 1]![0], line[0]![1] - line[n - 1]![1]) < 0.3) {
      line.pop();
      loops.push(line);
    }
  }
  return loops;
}

const RIM_STEP = 6;

/** Smooth a closed loop and resample it at even spacing. */
function smoothResample(loop: P[]): P[] {
  let pts = loop;
  for (let pass = 0; pass < 6; pass++) {
    const n = pts.length;
    const next: P[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n]!;
      const b = pts[i]!;
      const c = pts[(i + 1) % n]!;
      next.push([(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]);
    }
    pts = next;
  }
  const n = pts.length;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1]!;
    const b = pts[i % n]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[n]!;
  const count = Math.max(16, Math.round(total / RIM_STEP));
  const step = total / count;
  const out: P[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (seg < n - 1 && cum[seg + 1]! < d) seg++;
    const a = pts[seg]!;
    const b = pts[(seg + 1) % n]!;
    const l = cum[seg + 1]! - cum[seg]! || 1;
    const t = (d - cum[seg]!) / l;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Cross-section of the sheet: [outward m from the rim, y offset from SEA_Y].
// A short rounded lip that rolls over, then a steep fall curving outward and down.
const PROFILE: [number, number][] = [
  [-6, 0.18],
  [-2, 0.12],
  [0, 0.0],
  [6, -1],
  [14, -4],
  [26, -10],
  [42, -24],
  [64, -55],
  [96, -110],
  [140, -200],
  [190, -330],
  [240, -450],
];

/** Closed iso-contour of the rim signed distance at level `iso` (marching squares on the baked grid). */
function isoLoop(iso: number): P[] {
  const g = edgeGridData();
  const { x0, z0, step: S, nx: NX, nz: NZ } = g;
  const sd = g.sd;
  const Pv = (i: number, j: number) => sd[j * NX + i]!;
  const lerp = (a: number, b: number) => (Math.abs(b - a) < 1e-9 ? 0.5 : (iso - a) / (b - a));
  const segs: [number, number, number, number][] = [];
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const v = [Pv(i, j), Pv(i + 1, j), Pv(i + 1, j + 1), Pv(i, j + 1)];
      const pts: P[] = [];
      const X = (ii: number) => x0 + ii * S;
      const Z = (jj: number) => z0 + jj * S;
      const cross = (a: number, b: number) => (a < iso) !== (b < iso);
      if (cross(v[0]!, v[1]!)) pts.push([X(i) + lerp(v[0]!, v[1]!) * S, Z(j)]);
      if (cross(v[1]!, v[2]!)) pts.push([X(i + 1), Z(j) + lerp(v[1]!, v[2]!) * S]);
      if (cross(v[2]!, v[3]!)) pts.push([X(i + 1) - lerp(v[2]!, v[3]!) * S, Z(j + 1)]);
      if (cross(v[3]!, v[0]!)) pts.push([X(i), Z(j + 1) - lerp(v[3]!, v[0]!) * S]);
      if (pts.length === 2) segs.push([pts[0]![0], pts[0]![1], pts[1]![0], pts[1]![1]]);
      else if (pts.length === 4) {
        segs.push([pts[0]![0], pts[0]![1], pts[1]![0], pts[1]![1]]);
        segs.push([pts[2]![0], pts[2]![1], pts[3]![0], pts[3]![1]]);
      }
    }
  const key = (x: number, z: number) => Math.round(x * 4) + "," + Math.round(z * 4);
  const adj = new Map<string, number[]>();
  segs.forEach((s, i) => {
    for (const k of [key(s[0], s[1]), key(s[2], s[3])]) {
      const a = adj.get(k) ?? [];
      a.push(i);
      adj.set(k, a);
    }
  });
  const used = new Uint8Array(segs.length);
  let best: P[] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const s = segs[i]!;
    const line: P[] = [[s[0], s[1]], [s[2], s[3]]];
    for (const end of [1, 0]) {
      for (;;) {
        const p = end ? line[line.length - 1]! : line[0]!;
        const nxt = (adj.get(key(p[0], p[1])) ?? []).find((c) => !used[c]);
        if (nxt === undefined) break;
        used[nxt] = 1;
        const t = segs[nxt]!;
        const a: P = [t[0], t[1]];
        const b: P = [t[2], t[3]];
        const q = Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.3 ? b : a;
        if (end) line.push(q);
        else line.unshift(q);
      }
    }
    if (line.length > best.length) best = line;
  }
  const n = best.length;
  if (n > 3 && Math.hypot(best[0]![0] - best[n - 1]![0], best[0]![1] - best[n - 1]![1]) < 0.3) best.pop();
  return best;
}

function signedArea(loop: P[]) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i]!;
    const q = loop[(i + 1) % loop.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Resample a closed loop to exactly `count` points, starting at the point nearest `start`, keeping orientation. */
function resampleTo(loop: P[], count: number, start: P): P[] {
  const n = loop.length;
  let si = 0;
  let sd = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(loop[i]![0] - start[0], loop[i]![1] - start[1]);
    if (d < sd) { sd = d; si = i; }
  }
  const rot: P[] = [];
  for (let i = 0; i < n; i++) rot.push(loop[(si + i) % n]!);
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = rot[i - 1]!;
    const b = rot[i % n]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[n]!;
  const out: P[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const d = (k * total) / count;
    while (seg < n - 1 && cum[seg + 1]! < d) seg++;
    const a = rot[seg]!;
    const b = rot[(seg + 1) % n]!;
    const l = cum[seg + 1]! - cum[seg]! || 1;
    const t = (d - cum[seg]!) / l;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

function smoothClosed(loop: P[], passes: number): P[] {
  let pts = loop;
  for (let pass = 0; pass < passes; pass++) {
    const n = pts.length;
    const next: P[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n]!;
      const b = pts[i]!;
      const c = pts[(i + 1) % n]!;
      next.push([(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]);
    }
    pts = next;
  }
  return pts;
}

function buildFalls() {
  const pos: number[] = [];
  const uv: number[] = [];
  const outw: number[] = [];
  const mist: { x: number; y: number; z: number; s: number }[] = [];
  const pv = [0];
  for (let r = 1; r < PROFILE.length; r++) {
    const a = PROFILE[r - 1]!;
    const b = PROFILE[r]!;
    pv.push(pv[r - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const pTotal = pv[pv.length - 1]!;
  // Each profile row is an iso-contour of the rim distance, so rows never fold, gap or spike at bends.
  const COUNT = 2400;
  const base = smoothResample(rimLoops()[0] ?? isoLoop(0));
  const rowsXY: P[][] = [];
  // The ocean is cut exactly at edgeSD = 0. Iso-contours smoothed on their own drift several metres inside that
  // cut, so the ocean hid the top of the falls. Build one rim snapped back onto edgeSD = 0, then offset every
  // profile row from that rim along the SD gradient.
  const grad = (x: number, z: number): P => {
    const e = 3;
    const gx = edgeSD(x + e, z) - edgeSD(x - e, z);
    const gz = edgeSD(x, z + e) - edgeSD(x, z - e);
    const l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  };
  const snap = (p: P): P => {
    let [x, z] = p;
    for (let k = 0; k < 5; k++) {
      const sd = edgeSD(x, z);
      const [gx, gz] = grad(x, z);
      x -= sd * gx;
      z -= sd * gz;
    }
    return [x, z];
  };
  let rim = isoLoop(0);
  if (rim.length < 8) rim = rimLoops()[0] ?? rim;
  rim = smoothClosed(rim, 4).map(snap);
  const baseSign = Math.sign(signedArea(rim));
  rim = resampleTo(rim, COUNT, rim[0]!).map(snap);
  for (const [o] of PROFILE) {
    rowsXY.push(
      rim.map((p) => {
        if (o === 0) return p;
        const [gx, gz] = grad(p[0], p[1]);
        return [p[0] + gx * o, p[1] + gz * o] as P;
      }),
    );
  }
  void baseSign;
  const lipRow = rowsXY[0]!;
  const perim = (() => { let L = 0; for (let i = 0; i < COUNT; i++) { const a = lipRow[i]!; const b = lipRow[(i + 1) % COUNT]!; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; })();
  const rows = PROFILE.length;
  for (let i = 0; i < COUNT; i++) {
    const i1 = (i + 1) % COUNT;
    const u0 = (i / COUNT) * perim;
    const u1 = ((i + 1) / COUNT) * perim;
    for (let r = 0; r < rows - 1; r++) {
      const v0 = -PROFILE[r]![1];
      const v1 = -PROFILE[r + 1]![1];
      const yA = SEA_Y + PROFILE[r]![1];
      const yB = SEA_Y + PROFILE[r + 1]![1];
      const A0 = rowsXY[r]![i]!, A1 = rowsXY[r]![i1]!, B0 = rowsXY[r + 1]![i]!, B1 = rowsXY[r + 1]![i1]!;
      pos.push(A0[0], yA, A0[1], A1[0], yA, A1[1], B1[0], yB, B1[1]);
      uv.push(u0, v0, u1, v0, u1, v1);
      const oA = PROFILE[r]![0];
      const oB = PROFILE[r + 1]![0];
      outw.push(oA, oA, oB);
      pos.push(A0[0], yA, A0[1], B1[0], yB, B1[1], B0[0], yB, B0[1]);
      uv.push(u0, v0, u1, v1, u0, v1);
      outw.push(oA, oB, oB);
    }
  }
  const stride = Math.max(1, Math.round(COUNT / Math.max(1, perim / 36)));
  for (let i = 0; i < COUNT; i += stride) {
    const p = lipRow[i]!;
    const q = rowsXY[2]![i]!;
    mist.push({ x: (p[0] + q[0]) / 2, y: SEA_Y + 2 + ((i / stride) % 3) * 2.5, z: (p[1] + q[1]) / 2, s: 22 + ((i / stride) % 4) * 4 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aOut", new THREE.Float32BufferAttribute(outw, 1));
  return { geo, mist };
}

const FALL_VS = [
  "attribute float aOut;",
  "varying vec2 vUv;",
  "varying float vOut;",
  "void main() {",
  "  vUv = uv;",
  "  vOut = aOut;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");

const NOISE = [
  "float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
  "float vn(vec2 p) {",
  "  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);",
  "  float a = h1(i), b = h1(i + vec2(1.0, 0.0)), c = h1(i + vec2(0.0, 1.0)), d = h1(i + vec2(1.0, 1.0));",
  "  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);",
  "}",
];

const FALL_FS = [
  "uniform float uTime;",
  "varying vec2 vUv;",
  "varying float vOut;",
  ...NOISE,
  "void main() {",
  "  float t = uTime;",
  "  float d = vUv.y;",
  "  float u = vUv.x;",
  "  float o = vOut;", // metres outward from the rim; negative is the inward overlap on the ocean
  // Streaks run down the fall and scroll downward.
  "  float s1 = vn(vec2(u / 7.0, d / 60.0 - t * 0.5));",
  "  float s2 = vn(vec2(u / 3.0 + 3.7, d / 38.0 - t * 0.8));",
  "  float s3 = vn(vec2(u / 1.5 - 1.3, d / 22.0 - t * 1.15));",
  "  float streak = s1 * 0.40 + s2 * 0.36 + s3 * 0.24;",
  "  vec3 blue = vec3(0.02, 0.16, 0.46);",
  "  vec3 mid = vec3(0.10, 0.40, 0.74);",
  "  vec3 white = vec3(0.97, 0.99, 1.0);",
  "  vec3 col = mix(blue, mid, smoothstep(0.32, 0.58, streak));",
  "  col = mix(col, white, smoothstep(0.58, 0.74, streak) * 0.95);",
  // White foam lip: about half the old inward band (which ran from -6 m to the rim),
  // with a soft, uneven inner edge, ending just past the rim.
  "  float wob = (vn(vec2(u / 16.0, 1.7)) - 0.5) * 1.6 + (vn(vec2(u / 5.5, 6.3)) - 0.5) * 0.8;",
  "  float inner = -2.7 + wob;",
  "  float foamIn = smoothstep(inner - 0.35, inner + 0.75, o);",
  "  float outer = 0.15 + (vn(vec2(u / 9.0, 3.9)) - 0.5) * 0.6;",
  "  float foamOut = 1.0 - smoothstep(outer, outer + 1.3, o);",
  "  float foam = foamIn * foamOut;",
  "  col = mix(col, white, foam);",
  // Fade to black down the face, within the stretch that is actually seen.
  "  float dark = smoothstep(1.6, 9.0, d);",
  "  col = mix(col, vec3(0.006, 0.008, 0.018), dark);",
  // Inland of the foam, let the ocean show through the overlap.
  "  float alpha = smoothstep(inner - 1.3, inner + 0.3, o);",
  "  if (alpha < 0.02) discard;",
  "  gl_FragColor = vec4(col, alpha);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

function mistTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, "rgba(255,255,255,0.7)");
  grd.addColorStop(0.5, "rgba(235,246,250,0.28)");
  grd.addColorStop(1, "rgba(220,240,250,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function WorldEdgeArt() {
  const built = useMemo(() => buildFalls(), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FALL_VS,
        fragmentShader: FALL_FS,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    [],
  );
  const mistTex = useMemo(() => mistTexture(), []);
  const mistMat = useMemo(
    () => new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0.22, fog: false, toneMapped: false }),
    [mistTex],
  );
  useFrame(({ clock }) => {
    mat.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <group name="world-edge-falls">
      <mesh geometry={built.geo} material={mat} frustumCulled={false} renderOrder={2} />
      {built.mist.map((m, i) => (
        <sprite key={i} position={[m.x, m.y, m.z]} scale={[m.s * 1.1, m.s * 0.7, 1]} material={mistMat} />
      ))}
      {/* Dark backdrop beyond the rim, far below, so the falls drop into darkness. */}
      <mesh position={[300, SEA_Y - 420, 300]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-2}>
        <planeGeometry args={[60000, 60000]} />
        <meshBasicMaterial color="#03040a" fog={false} depthWrite={false} />
      </mesh>
    </group>
  );
}
