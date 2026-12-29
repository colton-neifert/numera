import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../store";
import { sfx } from "../../audio";
import { live } from "../live";
import { startWakeCine } from "../shortCine";
import { puffAt } from "../fx";
import { fieldHeight } from "../field";
import { hazeTex } from "../lush/lowHaze";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useDisposable } from "../useDisposable";
import { TeleportPads } from "./teleportPads";
import { WAYSTONES, WAY_NEAR_R, WAY_TOUCH_R, stoneNear, wayKey, type Waystone } from "./waystoneRules";

/** Shared with the DOM travel button (WaystoneTravel): which stone the hero is standing at right now. */
export const wayState = { near: null as string | null };

/**
 * Run 383 TELEPORT_ART (Payton: teleport spots as good-looking original landmarks). Each waystone is now a small
 * standing-stone circle: a low round two-step plinth, a tall six-sided carved monolith with a gold-banded waist and
 * a pointed cap, and a ring of five or six shorter leaning stones round it with a gap on the side you arrive from.
 * A soft teal rune column glows on the monolith's front, a ring of little glyphs on the plinth top, and a floating
 * gem with a faint halo hangs above. Asleep it is dim and quiet; woken it glows and breathes. Not a gravestone: no
 * rounded slab, no cross, no name plate.
 *
 * iPad budget: the whole stone circle is ONE vertex-coloured, flat-shaded mesh (about 300 triangles) built once per
 * stone on the ground it stands on; plus two additive rune planes, the gem, a halo sprite and the ground ring. It
 * hides itself past 320 m. Nothing is allocated per frame.
 */

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const STONE_LO = new THREE.Color("#8f866f");
const STONE_HI = new THREE.Color("#cfc6ad");
const MOSS = new THREE.Color("#66764b");
const BAND = new THREE.Color("#c9a85a");
const PLINTH_LO = new THREE.Color("#7d7565");
const PLINTH_HI = new THREE.Color("#b3aa94");

const PLINTH_TOP = 0.46; // top of the upper plinth step, above the stone's ground level
const MONO_H = 3.0;
const MONO_RB = 0.92;
const MONO_RT = 0.6;
const MONO_CAP = 0.85;
/** Monolith vertex radius at a height above the plinth top. */
const monoR = (h: number) => MONO_RB + (MONO_RT - MONO_RB) * (h / MONO_H);

/** Builds the stone circle at (x, z) rotated by yaw; ground heights are sampled so every stone sits on the earth. */
function circleGeo(w: Waystone, y0: number) {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tmp = new THREE.Color();
  const cs = Math.cos(w.yaw);
  const sn = Math.sin(w.yaw);
  const groundAt = (lx: number, lz: number) => fieldHeight(w.x + lx * cs + lz * sn, w.z - lx * sn + lz * cs) - y0;
  const vert = (x: number, y: number, z: number, lo: THREE.Color, hi: THREE.Color, y0m: number, y1m: number, tint: number, mossH: number) => {
    const t = Math.max(0, Math.min(1, (y - y0m) / Math.max(0.001, y1m - y0m)));
    c.copy(lo).lerp(hi, t);
    if (mossH !== 0 && y < mossH) c.lerp(MOSS, Math.min(1, (mossH - y) / 0.7) * 0.75);
    c.multiplyScalar(tint);
    pos.push(x, y, z);
    col.push(c.r, c.g, c.b);
  };
  /** Tapered n-sided column. Top may lean and be capped by a pyramid whose apex is pushed sideways (a cut crown). */
  const column = (
    cx: number, cz: number, baseY: number, rb: number, rt: number, h: number, sides: number, rot: number,
    cap: number, lean: [number, number], apex: [number, number], lo: THREE.Color, hi: THREE.Color, tint: number, mossH: number,
  ) => {
    const top = baseY + h;
    const ring = (r: number, y: number, ox: number, oz: number) =>
      Array.from({ length: sides }, (_, k) => {
        const a = rot + (k / sides) * Math.PI * 2;
        return [cx + ox + Math.cos(a) * r, y, cz + oz + Math.sin(a) * r] as [number, number, number];
      });
    const B = ring(rb, baseY, 0, 0);
    const Tp = ring(rt, top, lean[0], lean[1]);
    const push3 = (a: number[], b: number[], d: number[]) => {
      for (const p of [a, b, d]) vert(p[0]!, p[1]!, p[2]!, lo, hi, baseY, top + cap, tint, mossH);
    };
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      push3(B[k]!, B[k2]!, Tp[k]!);
      push3(B[k2]!, Tp[k2]!, Tp[k]!);
    }
    const apexP = [cx + lean[0] + apex[0], top + cap, cz + lean[1] + apex[1]];
    const centre = [cx + lean[0], top, cz + lean[1]];
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      if (cap > 0) push3(Tp[k]!, Tp[k2]!, apexP);
      else push3(Tp[k]!, Tp[k2]!, centre);
    }
  };
  // plinth: two low round steps, sunk into the ground so slopes never show a gap underneath
  column(0, 0, -0.6, 2.5, 2.38, 0.6 + 0.22, 14, 0.2, 0, [0, 0], [0, 0], PLINTH_LO, PLINTH_HI, 1, 0.1);
  column(0, 0, 0.22, 1.6, 1.5, PLINTH_TOP - 0.22, 14, 0.2, 0, [0, 0], [0, 0], PLINTH_LO, PLINTH_HI, 1.04, 0);
  // monolith: six flat faces (a flat face looks at +z, toward the arrival side), a pale waist band, a pointed cap
  const mo = (k: number) => k;
  void mo;
  column(0, 0, PLINTH_TOP, MONO_RB, MONO_RT, MONO_H, 6, 0, MONO_CAP, [0.03, 0.02], [0.05, -0.04], STONE_LO, STONE_HI, 1, PLINTH_TOP + 0.5);
  const bandY = PLINTH_TOP + 0.62;
  column(0, 0, bandY, monoR(0.62) + 0.05, monoR(0.62) + 0.05, 0.13, 6, 0, 0, [0, 0], [0, 0], BAND, BAND, 1, 0);
  const band2 = PLINTH_TOP + 2.05;
  column(0.0, 0.0, band2, monoR(2.05) + 0.05, monoR(2.05) + 0.05, 0.11, 6, 0, 0, [0.02, 0.012], [0, 0], BAND, BAND, 1, 0);
  // the ring of shorter leaning stones, gap at +z (angle 90 deg in the x/z plane)
  const N = 6;
  for (let i = 0; i < N; i++) {
    const a = ((120 + i * 60) * Math.PI) / 180;
    const R = 2.9 + (hash(i, 3) - 0.5) * 0.2;
    const lx = Math.cos(a) * R;
    const lz = Math.sin(a) * R;
    const g = groundAt(lx, lz);
    const hh = 0.95 + hash(i, 7) * 0.6 + 0.35;
    const out: [number, number] = [Math.cos(a) * 0.1, Math.sin(a) * 0.1];
    const cut: [number, number] = [-Math.cos(a) * 0.16 + (hash(i, 9) - 0.5) * 0.1, -Math.sin(a) * 0.16];
    column(lx, lz, g - 0.35, 0.44, 0.31, hh, 5, hash(i, 5) * 1.2, 0.3 + hash(i, 11) * 0.22, out, cut, STONE_LO, STONE_HI, 0.92 + hash(i, 13) * 0.14, g + 0.15);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  void tmp;
  return geo;
}

/** The floating gem: a lathe with a long lower point and a short crown (not a ball or a box). */
function gemGeo() {
  const pts = [new THREE.Vector2(0.001, -0.42), new THREE.Vector2(0.2, 0.02), new THREE.Vector2(0.17, 0.14), new THREE.Vector2(0.001, 0.24)];
  return new THREE.LatheGeometry(pts, 6);
}
/** A soft rune ring laid flat on the ground just outside the plinth, under the standing stones. */
function ringGeo() {
  const g = new THREE.RingGeometry(2.45, 2.72, 40);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** The rune column on each of the monolith's six flat faces, merged into one mesh (it reads from every side). */
function runeFacesGeo() {
  const faceY = PLINTH_TOP + 1.7;
  const taper = Math.atan(((monoR(0) - monoR(MONO_H)) * 0.866) / MONO_H);
  const apothem = 0.866 * monoR(1.7);
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const phi = (Math.PI / 6) + (k * Math.PI) / 3;
    const g = new THREE.PlaneGeometry(0.6, 1.45);
    g.rotateX(-taper);
    g.translate(0, faceY, apothem + 0.03);
    g.rotateY(Math.PI / 2 - phi);
    parts.push(g);
  }
  const m = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return m;
}

// ---------------------------------------------------------------------------------------------- rune textures

let faceTex: THREE.CanvasTexture | null = null;
let discTex: THREE.CanvasTexture | null = null;
// Run 539 WAYSTONE_CHECKPOINTS: the rune art is drawn in white, so each stone can tint it: dim slate while it sleeps,
// warm gold once it is woken. (It was a fixed teal before.)
const TEAL = "#ffffff";
const RUNE_SLEEP = "#9aa6ad";
const RUNE_WOKE = "#ffc45a";
const RING_WOKE = "#ffb347";
const GEM_WOKE = "#ffd27a";

/** A column of three original glyphs: a sun-and-dot, stacked hills, and three waves. */
function runeFaceTex() {
  if (faceTex) return faceTex;
  const W = 128, H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = TEAL;
  g.fillStyle = TEAL;
  g.lineWidth = 8;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.shadowColor = TEAL;
  g.shadowBlur = 12;
  // top glyph: circle with a dot and four ticks (about 1.5x the first version, and bolder)
  g.beginPath();
  g.arc(64, 52, 25, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(64, 52, 6.5, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 35, 52 + Math.sin(a) * 35);
    g.lineTo(64 + Math.cos(a) * 46, 52 + Math.sin(a) * 46);
    g.stroke();
  }
  // middle: two nested chevrons (hills)
  g.beginPath();
  g.moveTo(14, 146);
  g.lineTo(64, 104);
  g.lineTo(114, 146);
  g.moveTo(32, 168);
  g.lineTo(64, 138);
  g.lineTo(96, 168);
  g.stroke();
  // bottom: three waves
  for (let k = 0; k < 3; k++) {
    const y = 198 + k * 22;
    g.beginPath();
    g.moveTo(14, y);
    g.quadraticCurveTo(39, y - 16, 64, y);
    g.quadraticCurveTo(89, y + 16, 114, y);
    g.stroke();
  }
  faceTex = new THREE.CanvasTexture(c);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  return faceTex;
}

/** A soft pool of light with a ring of twelve little glyphs (ticks, dots, triangles) for the plinth top. */
function runeDiscTex() {
  if (discTex) return discTex;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
  gr.addColorStop(0, "rgba(143,246,230,0.0)");
  gr.addColorStop(0.45, "rgba(143,246,230,0.16)");
  gr.addColorStop(0.8, "rgba(143,246,230,0.10)");
  gr.addColorStop(1, "rgba(143,246,230,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = TEAL;
  g.fillStyle = TEAL;
  g.shadowColor = TEAL;
  g.shadowBlur = 8;
  g.lineWidth = 4.5;
  g.lineCap = "round";
  for (const r of [86, 121]) {
    g.beginPath();
    g.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    g.globalAlpha = 0.55;
    g.stroke();
  }
  g.globalAlpha = 1;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const cx = S / 2 + Math.cos(a) * 104;
    const cy = S / 2 + Math.sin(a) * 104;
    g.save();
    g.translate(cx, cy);
    g.rotate(a + Math.PI / 2);
    g.beginPath();
    const kind = k % 3;
    if (kind === 0) {
      g.moveTo(0, -12);
      g.lineTo(0, 12);
      g.moveTo(-8, 0);
      g.lineTo(8, 0);
    } else if (kind === 1) {
      g.moveTo(-9, 9);
      g.lineTo(0, -10);
      g.lineTo(9, 9);
      g.closePath();
    } else {
      g.arc(0, 0, 7.5, 0, Math.PI * 2);
    }
    g.stroke();
    g.restore();
  }
  discTex = new THREE.CanvasTexture(c);
  discTex.colorSpace = THREE.SRGBColorSpace;
  return discTex;
}

/**
 * Run 539: a floating sparkle ring round a woken stone: little four-point stars on a circle, merged into ONE mesh.
 * Each star carries its angle in aStar so the vertex shader can bob and twinkle it. One extra draw call per stone.
 */
const SPARK_N = 14;
const SPARK_R = 2.15;
function sparkleRingGeo() {
  const pos: number[] = [];
  const star: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < SPARK_N; k++) {
    const a = (k / SPARK_N) * Math.PI * 2;
    const cx = Math.cos(a) * SPARK_R;
    const cz = Math.sin(a) * SPARK_R;
    const cy = 1.35 + (k % 2) * 0.55;
    const L = 0.2 + (k % 3) * 0.04;
    const W = L * 0.34;
    const base = pos.length / 3;
    const tx = -Math.sin(a), tz = Math.cos(a);
    const pts: [number, number, number][] = [
      [cx, cy, cz],
      [cx, cy + L, cz],
      [cx + tx * W, cy, cz + tz * W],
      [cx, cy - L, cz],
      [cx - tx * W, cy, cz - tz * W],
      [cx + Math.cos(a) * W, cy, cz + Math.sin(a) * W],
      [cx - Math.cos(a) * W, cy, cz - Math.sin(a) * W],
    ];
    for (const q of pts) {
      pos.push(q[0], q[1], q[2]);
      star.push(a);
    }
    for (const [i, j] of [[1, 2], [2, 3], [3, 4], [4, 1], [1, 5], [5, 3], [3, 6], [6, 1]] as [number, number][]) {
      idx.push(base, base + i, base + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aStar", new THREE.Float32BufferAttribute(star, 1));
  g.setIndex(idx);
  return g;
}

/** Per-stone sparkle material: additive warm stars that bob and twinkle. Own program cache key. */
function sparkleMat() {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uColor: { value: new THREE.Color("#ffe2a0") } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: [
      "attribute float aStar;",
      "uniform float uTime;",
      "varying float vTw;",
      "void main() {",
      "  vec3 p = position;",
      "  p.y += sin(uTime * 1.9 + aStar * 3.0) * 0.16;",
      "  vTw = 0.55 + 0.45 * sin(uTime * 3.1 + aStar * 5.0);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float uOn;",
      "uniform vec3 uColor;",
      "varying float vTw;",
      "void main() {",
      "  gl_FragColor = vec4(uColor * (0.8 + 0.5 * vTw), uOn * vTw);",
      "}",
    ].join("\n"),
  });
  m.customProgramCacheKey = () => "waystone-sparkle-539";
  return m;
}

// ------------------------------------------------------------------------------------------------------- stone

function OneStone({ w, gem, ring, runes, sparks }: { w: Waystone; gem: THREE.BufferGeometry; ring: THREE.BufferGeometry; runes: THREE.BufferGeometry; sparks: THREE.BufferGeometry }) {
  const y = useMemo(() => fieldHeight(w.x, w.z), [w.x, w.z]);
  const stone = useDisposable(() => circleGeo(w, y), [w.x, w.z, w.yaw, y]);
  // The rune ring follows the ground (a flat ring sank into sloped spots).
  const ringFit = useDisposable(() => {
    const g = ring.clone();
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    const c = Math.cos(w.yaw);
    const sn = Math.sin(w.yaw);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      p.setY(i, fieldHeight(w.x + lx * c + lz * sn, w.z - lx * sn + lz * c) - y + 0.08);
    }
    p.needsUpdate = true;
    return g;
  }, [ring, w.x, w.z, w.yaw, y]);
  const woke = useGame((s) => ((s.quests ?? {})[wayKey(w.id)] ?? 0) > 0);
  const root = useRef<THREE.Group>(null);
  const gemRef = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const stoneMat = useDisposable(() => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#1d1a12" }), []);
  const gemMat = useDisposable(() => new THREE.MeshLambertMaterial({ color: "#8fa0a8", emissive: "#1a2a30" }), []);
  const ringMat = useDisposable(() => new THREE.MeshBasicMaterial({ color: "#8a949a", transparent: true, opacity: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  const runeMat = useDisposable(
    () => new THREE.MeshBasicMaterial({ map: runeFaceTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    [],
  );
  const discMat = useDisposable(
    () => new THREE.MeshBasicMaterial({ map: runeDiscTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    [],
  );
  const haloMat = useDisposable(() => new THREE.SpriteMaterial({ map: hazeTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: "#7ff0e0", fog: false }), []);
  const sparkMat = useDisposable(() => sparkleMat(), []);
  const sparkRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const d = Math.hypot(live.x - w.x, live.z - w.z);
    g.visible = d < 320;
    if (!g.visible) return;
    const t = clock.elapsedTime;
    if (gemRef.current) {
      gemRef.current.position.y = 4.85 + Math.sin(t * 1.6 + w.x) * 0.12;
      gemRef.current.rotation.y = t * (woke ? 1.2 : 0.3);
      if (halo.current) halo.current.position.y = gemRef.current.position.y;
    }
    gemMat.color.set(woke ? GEM_WOKE : "#8fa0a8");
    gemMat.emissive.set(woke ? "#c27a1c" : "#1a2a30");
    runeMat.color.set(woke ? RUNE_WOKE : RUNE_SLEEP);
    discMat.color.set(woke ? RUNE_WOKE : RUNE_SLEEP);
    ringMat.color.set(woke ? RING_WOKE : "#8a949a");
    haloMat.color.set(woke ? "#ffcf80" : "#9fb4bc");
    const breathe = 0.5 + 0.5 * Math.sin(t * 1.7 + w.z * 0.01);
    ringMat.opacity = woke ? 0.4 + 0.18 * breathe : 0.1;
    runeMat.opacity = woke ? 0.78 + 0.2 * breathe : 0.2;
    discMat.opacity = woke ? 0.75 + 0.2 * breathe : 0.16;
    haloMat.opacity = woke ? 0.34 + 0.12 * breathe : 0.05;
    sparkMat.uniforms.uTime!.value = t;
    sparkMat.uniforms.uOn!.value = woke ? 0.85 + 0.15 * breathe : 0;
    if (sparkRef.current) {
      sparkRef.current.visible = woke;
      sparkRef.current.rotation.y = t * 0.35;
    }
  });
  // noCull: fogCull took the freshly mounted stone off layer 0 even up close; the stone hides itself past 320 m instead.
  return (
    <group ref={root} position={[w.x, y, w.z]} rotation={[0, w.yaw, 0]} userData={{ noCull: true }}>
      <mesh geometry={stone} material={stoneMat} />
      {/* glowing rune column on every flat face of the monolith */}
      <mesh geometry={runes} material={runeMat} />
      {/* glyph ring and soft light pool on the top plinth step */}
      <mesh position={[0, PLINTH_TOP + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={discMat}>
        <planeGeometry args={[3.0, 3.0]} />
      </mesh>
      <mesh ref={gemRef} geometry={gem} material={gemMat} position={[0, 4.85, 0]} scale={1.05} />
      <sprite ref={halo} material={haloMat} position={[0, 4.85, 0]} scale={[2.0, 2.0, 1]} renderOrder={6} />
      <mesh geometry={ringFit} material={ringMat} />
      {/* Run 539: floating sparkle ring, only while the stone is woken */}
      <group ref={sparkRef} visible={false}>
        <mesh geometry={sparks} material={sparkMat} frustumCulled={false} renderOrder={7} />
      </group>
    </group>
  );
}

/**
 * Run 330 WAYSTONES: a standing-stone circle with a floating gem at each checkpoint. Walk up to one to wake it (the gem
 * lights, saved in quests). Standing at a woken stone, the Travel button (WaystoneTravel) warps you to any other woken
 * stone. (Run 383: new look only; the rules, positions and touch radii are unchanged.)
 */
export function Waystones() {
  const gem = useDisposable(() => gemGeo(), []);
  const ring = useDisposable(() => ringGeo(), []);
  const runes = useDisposable(() => runeFacesGeo(), []);
  const sparks = useDisposable(() => sparkleRingGeo(), []);
  const tick = useRef(0);
  useEffect(() => () => void (wayState.near = null), []);
  useFrame((_, dt) => {
    tick.current -= dt;
    if (tick.current > 0) return;
    tick.current = 0.2;
    if (live.house) {
      wayState.near = null;
      return;
    }
    const near = stoneNear(live.x, live.z, WAY_NEAR_R);
    wayState.near = near ? near.id : null;
    const touch = stoneNear(live.x, live.z, WAY_TOUCH_R);
    if (!touch) return;
    const g = useGame.getState();
    if (((g.quests ?? {})[wayKey(touch.id)] ?? 0) > 0) return;
    g.setQuest(wayKey(touch.id), 1);
    sfx.chime();
    puffAt(touch.x, touch.z, undefined, true);
    live.hint = `Waystone lit: ${touch.name}! Stand by any lit waystone and tap Travel, or pick one on your map.`;
    startWakeCine(touch.x, touch.z);
  });
  return (
    <>
      {WAYSTONES.map((w) => (
        <OneStone key={w.id} w={w} gem={gem} ring={ring} runes={runes} sparks={sparks} />
      ))}
      {/* NUM-148: landing circles with a fence at each arrival spot */}
      <TeleportPads />
    </>
  );
}
