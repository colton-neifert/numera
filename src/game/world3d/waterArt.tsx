/**
 * Water dressing that makes runs read as connected: a rocky spring where a river starts, a stony sink
 * where a drain ends, so no ribbon of water begins or stops in open grass.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import { rockDetailMaterial, rockGeo } from "./rockMat";
import { curtainGeo, rivuletGeo, runStripGeo, lipShelfGeo, spillGeo, oakCreekPath, blobGeo, creekRibbonGeo, creekBedMaterial, creekWaterMaterial, creekFoamMaterial, POND_WATER, POND_BANK, FOAM } from "./fallsMesh";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, pondDrainAmt, POND_DRAIN_MAX, OAK_FALL_CLIFF } from "./field";
import { cliffMesh } from "./fieldLedgeArt";
import type { FieldLedge } from "./fieldLedges";
import { pondFallFlow } from "./lakeLever";
import { registerWaterRibbon, waterCarve, WATER_RUNS, RIVER, STREAM, HORN_WHITEWATER } from "./lush/waterRuns";
import { riverEdgeReeds } from "./num95bRules";
import { pondDisc, waterMaterial, waterTime } from "./lush/water";
import { lamb } from "./mats";
import { RIDGE_RX, RIDGE_RZ, ellipseR, ridgeAngle, ridgeDist } from "./ridgeData";
import { useDeferredDisposable, useDisposable } from "./useDisposable";

const ROCK = rockGeo(1, 0); // Run 158 BRIEF19_ROCKS

/** Same rule LushRiver's bank mode uses, so the pool meets the ribbon's first section flush. */
function surfaceAt(x: number, z: number, nx: number, nz: number, half: number, bank: number) {
  const reach = half + 2.4;
  const yC = fieldHeight(x, z);
  const bL = fieldHeight(x - nx * reach, z - nz * reach);
  const bR = fieldHeight(x + nx * reach, z + nz * reach);
  return Math.max(yC + 0.12, Math.min(bL, bR, yC + waterCarve(x, z)) - bank);
}

/** Boulders in a horseshoe on the upstream side and a little welling pool: the run starts *somewhere*. */
export function SpringHead({ pts, half, bank = 0.45, sink = false }: { pts: [number, number][]; half: number; bank?: number; sink?: boolean }) {
  const a = sink ? pts[pts.length - 1]! : pts[0]!;
  const b = sink ? pts[pts.length - 2]! : pts[1]!;
  const dx = a[0] - b[0];
  const dz = a[1] - b[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const y = surfaceAt(a[0], a[1], -uz, ux, half, bank);
  const rocks = useMemo(() => {
    const out: { x: number; z: number; y: number; s: number; r: number }[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      // Arc from one bank, round the far end, to the other bank.
      const t = (i / (n - 1)) * Math.PI * 1.25 - Math.PI * 0.625;
      const rr = half * 1.45 + (i % 2) * 0.5;
      const ox = ux * Math.cos(t) - uz * Math.sin(t);
      const oz = uz * Math.cos(t) + ux * Math.sin(t);
      const x = a[0] + ox * rr + ux * 0.6;
      const z = a[1] + oz * rr + uz * 0.6;
      const s = 0.55 + ((i * 37) % 5) * 0.14 + (Math.abs(t) < 0.5 ? 0.35 : 0);
      out.push({ x, z, y: fieldHeight(x, z) + s * 0.25, s, r: i * 1.7 });
    }
    return out;
  }, [a, half, ux, uz]);
  const foam = useRef<THREE.Mesh>(null);
  const pool = useMemo(() => {
    const g = pondDisc(half * 1.12, half * 1.12, (t) => 1 + 0.08 * Math.sin(t * 3), 24);
    // Run 93: so grass knows not to grow up through this pool (lush/grid grassBlock).
    registerWaterRibbon(`spring${a[0]},${a[1]}`, g.getAttribute("position").array, g.index!.array, a[0], y, a[1]);
    return g;
  }, [half, a, y]);
  useFrame(({ clock }) => {
    if (!foam.current) return;
    const p = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.08;
    foam.current.scale.set(p, p, 1);
  });
  const r = half * 1.12;
  return (
    <group>
      <mesh position={[a[0], y, a[1]]} geometry={pool}>
        <primitive object={waterMaterial()} attach="material" />
      </mesh>
      <mesh ref={foam} position={[a[0], y + 0.03, a[1]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r * 0.25, r * 0.4, 12]} />
        <meshBasicMaterial color="#e8f4f2" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      {rocks.map((k, i) => (
        <mesh key={i} geometry={ROCK} position={[k.x, k.y, k.z]} rotation={[0.2, k.r, 0.1]} scale={[k.s * 1.1, k.s * 0.8, k.s]} castShadow receiveShadow>
          {lamb(i % 3 === 0 ? "#93734f" : i % 2 ? "#9c7b54" : "#a1825f", { kind: "stone", flat: true })}
        </mesh>
      ))}
      {[1.18, -1.18, 1.48].map((o, i) => {
        const x = a[0] - uz * o * r + ux * (0.4 + i * 0.3);
        const z = a[1] + ux * o * r + uz * (0.4 + i * 0.3);
        return (
          <group key={`reed${i}`} position={[x, fieldHeight(x, z), z]}>
            {[0, 1, 2].map((k) => (
              <mesh key={k} position={[k * 0.12 - 0.12, 0.35, (k % 2) * 0.1]} rotation={[0, 0, (k - 1) * 0.15]}>
                <coneGeometry args={[0.035, 0.75 + k * 0.12, 4]} />
                {lamb("#4a7a32", { kind: "leaf" })}
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/** Faceted rock: a subdivided box with every corner pushed by a hash of its position (cracks impossible). */
function chunkGeo(seed: number) {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1) * 43758.5453;
    const n = h - Math.floor(h);
    const h2 = Math.sin(x * 93.989 + y * 67.345 + z * 12.123 + seed * 2.7) * 24634.6345;
    const n2 = h2 - Math.floor(h2);
    // Pull corners in so it reads as a boulder, not a crate.
    const corner = Math.abs(x) + Math.abs(y) + Math.abs(z) > 1.2 ? 0.8 : 1;
    p.setXYZ(i, x * corner * (0.9 + n * 0.22), y * corner * (0.92 + n2 * 0.16), z * corner * (0.9 + (1 - n) * 0.2));
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
const CHUNKS = [0, 1, 2, 3, 4].map(chunkGeo);

let FALL_MAT: THREE.ShaderMaterial | null = null;
/** Streaky falling water: thick pale threads with white at the lip and foot, gaps so it reads as volume. */
export function fallMaterial() {
  if (FALL_MAT) return FALL_MAT;
  FALL_MAT = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: waterTime },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      void main() {
        float n = noise(vec2(vUv.x * 14.0, vUv.y * 2.2 + uTime * 2.4)) * 0.5
                + noise(vec2(vUv.x * 28.0, vUv.y * 5.2 + uTime * 3.6)) * 0.3
                + noise(vec2(vUv.x * 52.0, vUv.y * 9.0 + uTime * 5.1)) * 0.2;
        vec3 deep = vec3(0.36, 0.66, 0.84);
        vec3 mid  = vec3(0.70, 0.90, 0.98);
        vec3 foam = vec3(0.95, 0.98, 1.0);
        vec3 col = mix(deep, mid, smoothstep(0.28, 0.62, n));
        col = mix(col, foam, smoothstep(0.62, 0.88, n));
        float foot = 1.0 - smoothstep(0.0, 0.2, vUv.y);
        float lip = smoothstep(0.86, 1.0, vUv.y);
        col = mix(col, foam, max(foot, lip) * 0.9);
        // ragged sides, not a 10% fade that reads as a soft rectangle
        float edge = min(vUv.x, 1.0 - vUv.x);
        float jag = 0.03 + 0.16 * noise(vec2(vUv.x * 2.5, vUv.y * 6.0 + uTime * 0.45));
        float side = smoothstep(0.0, jag, edge);
        float holes = noise(vec2(vUv.x * 6.5, vUv.y * 3.2 + uTime * 1.5));
        float gap = smoothstep(0.16, 0.4, holes);
        float veins = smoothstep(0.55, 0.85, n);
        float alpha = (0.4 + n * 0.42 + foot * 0.38 + lip * 0.28 + veins * 0.1) * side * gap;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  return FALL_MAT;
}

let mistTexCache: THREE.CanvasTexture | null = null;
function mistTex() {
  if (mistTexCache) return mistTexCache;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,255,255,0.9)");
  gr.addColorStop(0.5, "rgba(255,255,255,0.35)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  mistTexCache = new THREE.CanvasTexture(c);
  return mistTexCache;
}


export { curtainGeo } from "./fallsMesh";

const STONE = ["#7a7468", "#6e685c", "#857c6c", "#686256"];
const MOSS = "#5a7a3e";

/**
 * A waterfall that grows out of the hillside: faceted rock face with buttresses either side of a notch,
 * a dark hollow behind the curtain (you can walk through), a source pool on top and a plunge pool below.
 * Local frame: the curtain faces +z; the rock mass sits behind it (−z). `y` is the foot of the fall.
 */
export function RockFall({
  x,
  y,
  z,
  yaw = 0,
  w = 6.6,
  h = 7,
  d = 2.6,
  fallW = 2.1,
  pool = 2.4,
  poolZ,
  sink = 1.2,
  drainWithPond = false,
}: {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  w?: number;
  h?: number;
  d?: number;
  fallW?: number;
  pool?: number;
  /** Local z of the plunge pool's centre (defaults to just in front of the curtain). */
  poolZ?: number;
  sink?: number;
  /** When set, the pond waterfall sheet, foam and splash fade out as the lake drains. */
  drainWithPond?: boolean;
}) {
  const mist = useRef<THREE.Group>(null);
  const plume = useRef<THREE.Group>(null);
  const water = useRef<THREE.Group>(null);
  const drips = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const lipY = h - 0.15;
  const curtainA = useDisposable(() => curtainGeo(fallW, Math.max(0.6, lipY), 1), [fallW, lipY]);
  const curtainB = useDisposable(() => curtainGeo(fallW * 0.72, Math.max(0.5, lipY - 0.22), 2), [fallW, lipY]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flow = drainWithPond ? pondFallFlow(pondDrainAmt(), POND_DRAIN_MAX) : 1;
    if (water.current) water.current.visible = flow > 0.06;
    if (drips.current) {
      drips.current.visible = flow < 0.2;
      drips.current.children.forEach((c, i) => {
        const u = (t * 0.35 + i * 0.23) % 1;
        c.position.y = 1.2 + (1 - u) * (h * 0.55);
        const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = 0.45 * (1 - u) * (1 - flow);
      });
    }
    if (plume.current) {
      plume.current.visible = flow > 0.06;
      plume.current.children.forEach((c, i) => {
        const u = (t * 0.25 + i * 0.113) % 1;
        c.position.y = 0.3 + u * (1.6 + h * 0.08);
        c.position.x += Math.sin(t * 0.6 + i) * 0.0015;
        c.scale.setScalar((1.4 + u * 2.6) * Math.max(0.8, fallW / 2.1));
        ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.55 * Math.sin(u * Math.PI) * flow;
      });
    }
    if (rings.current) {
      rings.current.visible = flow > 0.06;
      rings.current.children.forEach((c, i) => {
        const u = (t * 0.55 + i * 0.33) % 1;
        const sc = (0.35 + u * 2.2) * Math.max(0.7, fallW / 2.1);
        c.scale.set(sc, sc, 1);
        const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = 0.42 * (1 - u) * (1 - u) * flow;
      });
    }
    if (!mist.current) return;
    mist.current.children.forEach((c, i) => {
      const u = (t * 0.7 + i * 0.27) % 1;
      c.position.y = 0.2 + u * 1.3;
      c.scale.setScalar(0.5 + u * 0.9);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.32 * (1 - u) * flow;
    });
  });
  const poolGeo = useDisposable(() => (pool > 0 ? pondDisc(pool * 1.2, pool, (a) => 1 + 0.1 * Math.sin(a * 3 + 1), 28) : null), [pool]);
  const rock = (k: number, px: number, py: number, pz: number, sx: number, sy: number, sz: number, ry = 0, c = STONE[k % 4]!) => (
    <mesh key={`k${k}`} geometry={CHUNKS[k % CHUNKS.length]} position={[px, py, pz]} rotation={[0, ry, 0]} scale={[sx, sy, sz]} castShadow receiveShadow>
      {lamb(c, { kind: "stone", flat: true })}
    </mesh>
  );
  const bw = (w - fallW) / 2;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      {/* Back mass, buried in the slope below the foot. */}
      {rock(0, 0, (h - sink) / 2, -d * 0.62, w * 1.05, h + sink, d * 1.1)}
      {/* Buttresses either side of the notch, stepping down toward the front. */}
      {rock(1, -(fallW / 2 + bw / 2), (h * 0.86 - sink) / 2, -d * 0.12, bw * 1.05, h * 0.86 + sink, d * 0.8, 0.08)}
      {rock(2, fallW / 2 + bw / 2, (h * 0.8 - sink) / 2, -d * 0.08, bw * 1.1, h * 0.8 + sink, d * 0.85, -0.1, STONE[2])}
      {rock(3, -(fallW / 2 + bw * 0.7), h * 0.22, d * 0.32, bw * 0.75, h * 0.44 + sink * 0.5, d * 0.55, 0.3, STONE[3])}
      {rock(4, fallW / 2 + bw * 0.62, h * 0.18, d * 0.36, bw * 0.7, h * 0.36 + sink * 0.5, d * 0.5, -0.25)}
      {/* The lip the water pours over. */}
      {rock(5, 0, lipY - 0.25, -0.35, fallW * 1.25, 0.6, 1.1, 0, "#5e584c")}
      {/* Moss caps. */}
      {rock(6, -(fallW / 2 + bw / 2), h * 0.86 + 0.05, -d * 0.15, bw * 0.95, 0.32, d * 0.7, 0.1, MOSS)}
      {rock(7, fallW / 2 + bw / 2, h * 0.8 + 0.05, -d * 0.1, bw, 0.3, d * 0.72, -0.1, MOSS)}
      {rock(8, 0, h + 0.12, -d * 0.7, w * 0.95, 0.36, d * 0.9, 0, MOSS)}
      {/* Hollow behind the curtain. */}
      <mesh position={[0, (lipY - 0.6) / 2, 0.02]}>
        <planeGeometry args={[fallW * 0.9, lipY - 0.6]} />
        <meshBasicMaterial color="#14110d" />
      </mesh>
      {/* Source pool, curtain, foam and splash — hidden when the lake is drained. */}
      <group ref={water}>
      <mesh position={[0, h + 0.33, -d * 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[fallW * 0.95, d * 0.95]} />
        <primitive object={waterMaterial()} attach="material" />
      </mesh>
      {/* Curtain: bowed, flared layers — volume, not a flat sheet. */}
      <mesh geometry={curtainA} position={[0, lipY / 2, 0.28]} rotation={[-0.05, 0, 0]}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
      <mesh geometry={curtainB} position={[0.06, lipY / 2 - 0.08, 0.52]} rotation={[-0.08, 0, 0]}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
      {poolGeo ? (
        <mesh geometry={poolGeo} position={[0, 0.02, poolZ ?? pool * 0.75]}>
          <primitive object={waterMaterial()} attach="material" />
        </mesh>
      ) : null}
      <mesh position={[0, 0.07, 0.75]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[fallW * 0.65, 14]} />
        <meshBasicMaterial color="#eef7f8" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {/* Shimmering ripple rings at the plunge (3 expanding rings, one material style, cheap). */}
      <group ref={rings} position={[0, 0.09, poolZ ?? pool * 0.75]} rotation={[-Math.PI / 2, 0, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={`ri${i}`}>
            <ringGeometry args={[0.32, 0.46, 18]} />
            <meshBasicMaterial color="#f2fbff" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* Run 318 FALL_MIST (Payton): a soft rolling mist plume at the foot (radial-gradient sprites, rises and widens). */}
      <group ref={plume} position={[0, 0.2, 0.9]}>
        {Array.from({ length: 9 }, (_, i) => (
          <sprite key={`pl${i}`} position={[(i / 8 - 0.5) * fallW * 1.5, 0.3, (i % 3) * 0.35]}>
            <spriteMaterial map={mistTex()} transparent opacity={0.3} depthWrite={false} color="#f4fbff" />
          </sprite>
        ))}
      </group>
      <group ref={mist} position={[0, 0, 0.75]}>
        {[-0.55, 0, 0.55, -0.25, 0.3].map((o, i) => (
          <mesh key={i} position={[o * fallW, 0.4, (i % 2) * 0.3]}>
            <icosahedronGeometry args={[0.45, 0]} />
            <meshBasicMaterial color="#f2f8fa" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
      </group>
      {/* Wet drips on the rock after the falls stop. */}
      <group ref={drips} visible={false}>
        {[[-0.62, 0.08], [-0.78, -0.12], [0.58, 0.1], [0.74, -0.08], [-0.5, -0.2]].map(([sx, sz], i) => (
          <mesh key={`drip${i}`} position={[sx * fallW, 2.4, sz]}>
            <icosahedronGeometry args={[0.045, 0]} />
            <meshBasicMaterial color="#c5dbe4" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* Boulders at the foot, half in the water. */}
      {[
        [-fallW * 0.95, 0.12, pool * 0.55, 0.55],
        [fallW * 1.0, 0.1, pool * 0.75, 0.45],
        [-pool * 1.15, 0.05, pool * 1.25, 0.38],
        [pool * 1.2, 0.05, pool * 1.4, 0.42],
      ].map(([px, py, pz, s], i) => (
        <mesh key={`b${i}`} geometry={ROCK} position={[px!, py!, pz!]} rotation={[0.2, i * 1.3, 0.1]} scale={[s! * 1.3, s! * 0.8, s!]} castShadow>
          {lamb(i % 2 ? "#93734f" : "#9c7b54", { kind: "stone", flat: true })}
        </mesh>
      ))}
    </group>
  );
}


/**
 * Run 375: falling water only — for an existing cliff or hillside where we must not restyle the rock.
 * Local +z is the direction the curtain faces (toward the plunge). `y` is the foot.
 * iPad-safe: two bowed meshes, a handful of mist sprites, three ripple rings. No particle storm.
 */
export function VolumeFall({
  x,
  y,
  z,
  yaw = 0,
  h,
  fallW = 3.4,
  pool = 0,
  poolZ,
  source = true,
  sourceD = 1.6,
  lipRock = false,
  lipFoam = true,
  lean = 0.03,
}: {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  h: number;
  fallW?: number;
  pool?: number;
  poolZ?: number;
  source?: boolean;
  /** How far behind the lip (local −z) the source pool sits. */
  sourceD?: number;
  /** Tiny grassy shelf at the lip so the source sits on land (far cliffs). */
  lipRock?: boolean;
  lipFoam?: boolean;
  /** Pitch so the top of the curtain sits on a sloped lip (radians). */
  lean?: number;
}) {
  const mist = useRef<THREE.Group>(null);
  const plume = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const lipY = h - 0.2;
  const curtainA = useDisposable(() => curtainGeo(fallW, Math.max(0.8, lipY), 3), [fallW, lipY]);
  const curtainB = useDisposable(() => rivuletGeo(fallW, Math.max(0.6, lipY), 4, 3), [fallW, lipY]);
  const shelf = useDisposable(() => (lipRock ? lipShelfGeo(Math.max(6, fallW * 1.35), 2.6, 0.9) : null), [lipRock, fallW]);
  const poolGeo = useDisposable(() => (pool > 0 ? pondDisc(pool * 1.15, pool, (a) => 1 + 0.1 * Math.sin(a * 3 + 1), 24) : null), [pool]);
  const srcGeo = useDisposable(() => (source ? pondDisc(fallW * 0.7, sourceD * 0.7, (a) => 1 + 0.08 * Math.sin(a * 2), 18) : null), [source, fallW, sourceD]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (plume.current) {
      plume.current.children.forEach((c, i) => {
        const u = (t * 0.18 + i * 0.113) % 1;
        c.position.y = 0.2 + u * (2.4 + Math.min(3.2, h * 0.05));
        c.scale.setScalar((2.4 + u * 4.2) * Math.max(1.15, fallW / 2.4));
        ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.72 * Math.sin(u * Math.PI);
      });
    }
    if (rings.current) {
      rings.current.children.forEach((c, i) => {
        const u = (t * 0.42 + i * 0.25) % 1;
        const sc = (0.7 + u * 3.1) * Math.max(1.0, fallW / 2.8);
        c.scale.set(sc, sc, 1);
        const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = 0.7 * (1 - u) * (1 - u * 0.5);
      });
    }
    if (!mist.current) return;
    mist.current.children.forEach((c, i) => {
      const u = (t * 0.4 + i * 0.2) % 1;
      c.position.y = 0.15 + u * 1.8;
      const spr = c as THREE.Sprite;
      spr.scale.setScalar((2.2 + u * 2.8) * Math.max(1, fallW / 3.2));
      (spr.material as THREE.SpriteMaterial).opacity = 0.5 * (1 - u);
    });
  });
  const splashZ = poolZ ?? Math.max(1.1, fallW * 0.45);
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      {shelf ? (
        <mesh geometry={shelf} position={[0, h + 0.04, 0]} receiveShadow castShadow>
          <primitive object={rockDetailMaterial(0.07, 1.25)} attach="material" />
        </mesh>
      ) : null}
      {srcGeo ? (
        <mesh geometry={srcGeo} position={[0, h + 0.14, -sourceD * 0.45]}>
          <primitive object={waterMaterial()} attach="material" />
        </mesh>
      ) : null}
      {lipFoam ? (
        <group>
          <mesh position={[-fallW * 0.18, h - 0.02, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[fallW * 0.22, 12]} />
            <meshBasicMaterial color="#f4fbff" transparent opacity={0.62} depthWrite={false} />
          </mesh>
          <mesh position={[fallW * 0.2, h - 0.02, 0.16]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[fallW * 0.18, 12]} />
            <meshBasicMaterial color="#f4fbff" transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </group>
      ) : null}
      <mesh geometry={curtainA} position={[0, lipY / 2, 0.28]} rotation={[-lean, 0, 0]}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
      {/* Thinner strands closer to the rock. */}
      <mesh geometry={curtainB} position={[0.05, lipY * 0.42, 0.08]} rotation={[-lean * 0.7, 0, 0]}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
      {poolGeo ? (
        <mesh geometry={poolGeo} position={[0, 0.03, splashZ]}>
          <primitive object={waterMaterial()} attach="material" />
        </mesh>
      ) : null}
      <mesh position={[0, 0.09, splashZ * 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[fallW * 0.85, 16]} />
        <meshBasicMaterial color="#eef7f8" transparent opacity={0.62} depthWrite={false} />
      </mesh>
      <group ref={rings} position={[0, 0.11, splashZ * 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`ri${i}`}>
            <ringGeometry args={[0.35, 0.62, 20]} />
            <meshBasicMaterial color="#e8f6fa" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={plume} position={[0, 0.2, splashZ * 0.45]}>
        {Array.from({ length: 9 }, (_, i) => (
          <sprite key={`pl${i}`} position={[(i / 8 - 0.5) * fallW * 1.5, 0.3, (i % 3) * 0.45 - 0.3]}>
            <spriteMaterial map={mistTex()} transparent opacity={0.4} depthWrite={false} color="#f4fbff" />
          </sprite>
        ))}
      </group>
      <group ref={mist} position={[0, 0.1, splashZ * 0.35]}>
        {[-0.6, -0.25, 0.1, 0.4, 0.7].map((o, i) => (
          <sprite key={i} position={[o * fallW, 0.4, (i % 2) * 0.4]}>
            <spriteMaterial map={mistTex()} transparent opacity={0.4} depthWrite={false} color="#f2f8fa" />
          </sprite>
        ))}
      </group>
    </group>
  );
}

/** East face of the tall hill NE of Oakstead; water sits on the high ground and falls into the east stream. */
export const OAK_HILL_FALL = {
  faceX: 76.5, // grid lip; 371d rock stands east of this
  backX: 55.2,
  zc: -25.0,
  halfZ: 4.5,
  poolX: 58.4,
  poolZ: -24.8,
};

/** North face of the far canyon wall, pouring into the vale river at its foot. */
export const FAR_CLIFF_FALL = { x: 72, z: -255.8, yaw: 0, fallW: 9.2 };

export function MeadowFalls() {
  const o = OAK_HILL_FALL;
  const C = OAK_FALL_CLIFF;
  const lipY = fieldHeight(o.faceX - 1.0, o.zc);
  const footY = fieldHeight(81, o.zc) + 0.05;
  const bedY = lipY + 0.04; // the creek surface on the rock lip
  const NOTCH = 2.6; // half-width of the shallow worn dip in the rock top where the creek goes over
  const frontX = C.x + C.rx * 1.12;
  const poolY = 11.54;
  const yAt = (x: number, z: number) => {
    if (x >= 76.0) return bedY - 0.02;
    const g = fieldHeight(x, z) + 0.05;
    if (x > 74.0) return g + (bedY - 0.02 - g) * ((x - 74.0) / 2.0);
    return g;
  };
  // Run 501 MEM_SHARE: the two big falls cliffs (~5 s of boot on a slow box) build a few frames after mount, staggered.
  const cliff = useDeferredDisposable(() => {
    const gy = fieldHeight(C.x, C.z);
    const L: FieldLedge = { id: "oak-fall-cliff", x: C.x, z: C.z, rx: C.rx, rz: C.rz, h: Math.max(6, lipY - gy + 0.35), yaw: 0, rampLen: 0, variant: 3 };
    const g = cliffMesh([L], false, "hi");
    // A shallow dish worn through the rock top where the creek goes over (soft slopes, rock on both sides).
    const p = g.getAttribute("position")!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const dz = Math.abs(z - o.zc);
      if (x < o.faceX - 0.4 || dz > NOTCH) continue;
      const u = dz / NOTCH;
      const cut = bedY - 0.12 + u * u * (0.5 + 0.5 * u) * 1.1 + (hash1(x * 3.1 + z * 1.7) - 0.5) * 0.08;
      if (y > cut) p.setY(i, cut);
    }
    p.needsUpdate = true;
    g.computeBoundingSphere();
    return g;
  }, [lipY, bedY], 3);
  // The spur's two grassy flanks get the same 371d rock, so the side reads as cracked ridge rock,
  // not a smooth shaded slab. Feet drape onto the real slope so nothing floats.
  const flanks = useDeferredDisposable(() => {
    const out: THREE.BufferGeometry[] = [];
    for (const sgn of [-1, 1]) {
      const fz = o.zc + sgn * 5.6;
      const fx = 71.2;
      const gy = fieldHeight(fx, fz);
      const top = fieldHeight(fx, o.zc + sgn * 4.4) - 0.05;
      const L: FieldLedge = { id: "oak-fall-flank" + sgn, x: fx, z: fz, rx: 5.2, rz: 1.5, h: Math.max(0.8, top - gy), yaw: 0, rampLen: 0, variant: sgn < 0 ? 1 : 4 };
      const g = cliffMesh([L], false, "hi");
      const p = g.getAttribute("position")!;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y > gy + 0.35) continue;
        const ground = fieldHeight(p.getX(i), p.getZ(i)) - 0.35;
        if (ground < y) p.setY(i, ground);
      }
      p.needsUpdate = true;
      g.computeBoundingSphere();
      out.push(g);
    }
    return mergeFlanks(out);
  }, [], 6);
  const path = useMemo(() => oakCreekPath(), []);
  const creek = useMemo(() => {
    const bank = creekRibbonGeo(path, yAt, "bank");
    const water = creekRibbonGeo(path, yAt, "water");
    const pos = water.getAttribute("position")!;
    const idx = new Uint32Array(water.index!.array);
    registerWaterRibbon("oakHillRun", pos.array, idx);
    return { bank, water };
  }, [path, bedY]);
  useLayoutEffect(() => () => { creek.bank.dispose(); creek.water.dispose(); }, [creek]);
  // A little natural pond with a muddy rim, not a disc: irregular shoreline, sand and wet dirt fading into grass.
  const pondBank = useDisposable(() => blobGeo(4.2, 3.5, 2.1, POND_BANK), []);
  const pond = useDisposable(() => blobGeo(2.75, 2.2, 1.3, POND_WATER), []);
  // Foam where the water breaks over the lip, and a few flecks upstream of it.
  const foam = useDisposable(() => {
    const parts = [
      blobGeo(0.75, 1.55, 0.7, (t) => FOAM(t), 20).translate(frontX - 0.35, 0, o.zc),
      blobGeo(0.5, 0.9, 2.2, (t) => FOAM(t), 16).translate(frontX - 1.4, 0, o.zc + 0.5),
      blobGeo(0.45, 0.75, 4.1, (t) => FOAM(t), 16).translate(frontX - 1.1, 0, o.zc - 0.7),
    ];
    return mergeFlanks(parts, true);
  }, [frontX]);
  const spill = useDisposable(
    () => spillGeo([[frontX - 0.4, bedY + 0.05, o.zc], [frontX + 0.15, bedY - 0.03, o.zc], [frontX + 0.5, bedY - 0.5, o.zc], [frontX + 0.62, bedY - 1.4, o.zc]], 1.25),
    [frontX, bedY],
  );
  const fallX = frontX + 0.55;
  const fallH = Math.max(6, bedY + 0.05 - 0.25 - footY);
  const terrace = { strataY: 1.55, warp: 0.48, warpAmp: 2.6, gateXZ: 0.42, gateLo: 0.55, gateHi: 0.82, cell: [0.45, 0.95, 0.45] as [number, number, number] };
  // Small stones: a few at the pond and along the creek, irregular sizes, none in a ring.
  const stones = useMemo(() => {
    const out: { x: number; z: number; s: number; v: number }[] = [];
    const spots: [number, number, number][] = [[55.6, -26.4, 0.34], [56.4, -22.4, 0.22], [57.4, -27.3, 0.26], [61.2, -27.0, 0.18], [63.4, -23.0, 0.2], [66.0, -27.1, 0.24], [68.2, -23.9, 0.17], [70.8, -27.0, 0.21], [73.0, -26.2, 0.19], [74.8, -23.0, 0.26], [60.0, -22.6, 0.15], [64.8, -27.3, 0.14]];
    spots.forEach(([x, z, s], i) => out.push({ x, z, s, v: i }));
    return out;
  }, []);
  return (
    <group>
      {cliff ? (
        <mesh geometry={cliff} receiveShadow castShadow>
          <primitive object={rockDetailMaterial(0.07, 1.25, terrace)} attach="material" />
        </mesh>
      ) : null}
      {flanks ? (
        <mesh geometry={flanks} receiveShadow castShadow>
          <primitive object={rockDetailMaterial(0.07, 1.25, terrace)} attach="material" />
        </mesh>
      ) : null}
      <mesh geometry={pondBank} position={[o.poolX, poolY - 0.03, o.poolZ]} renderOrder={1}>
        <primitive object={creekBedMaterial()} attach="material" />
      </mesh>
      <mesh geometry={creek.bank} renderOrder={1}>
        <primitive object={creekBedMaterial()} attach="material" />
      </mesh>
      <mesh geometry={pond} position={[o.poolX, poolY, o.poolZ]} renderOrder={2}>
        <primitive object={creekWaterMaterial()} attach="material" />
      </mesh>
      <mesh geometry={creek.water} renderOrder={2}>
        <primitive object={creekWaterMaterial()} attach="material" />
      </mesh>
      <mesh geometry={foam} position={[0, bedY + 0.1, 0]} renderOrder={3}>
        <primitive object={creekFoamMaterial()} attach="material" />
      </mesh>
      <mesh geometry={spill}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
      {stones.map((st) => (
        <mesh key={st.v} geometry={ROCK} position={[st.x, fieldHeight(st.x, st.z) + st.s * 0.15, st.z]} scale={[st.s * 1.5, st.s * 0.9, st.s * 1.2]} rotation={[0, st.v * 1.9, 0]} receiveShadow>
          {lamb(st.v % 3 === 0 ? "#8a8478" : st.v % 3 === 1 ? "#a8875c" : "#7a6c58", { kind: "stone", flat: true })}
        </mesh>
      ))}
      <VolumeFall x={fallX} y={footY} z={o.zc} yaw={Math.PI / 2} h={fallH} fallW={5.8} pool={0} poolZ={3.4} source={false} lipFoam={false} />
    </group>
  );
}

function mergeFlanks(gs: THREE.BufferGeometry[], blob = false) {
  const n = gs.reduce((a, g) => a + (g.index ? g.index.count : g.getAttribute("position")!.count), 0);
  const cw = blob ? 4 : 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * cw);
  let o = 0;
  for (const g of gs) {
    const ng = g.index ? g.toNonIndexed() : g;
    const c = ng.getAttribute("position")!.count;
    pos.set(ng.getAttribute("position")!.array as Float32Array, o * 3);
    nor.set(ng.getAttribute("normal")!.array as Float32Array, o * 3);
    col.set(ng.getAttribute("color")!.array as Float32Array, o * cw);
    o += c;
    if (ng !== g) ng.dispose();
    g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  m.setAttribute("color", new THREE.BufferAttribute(col, cw));
  m.computeBoundingSphere();
  return m;
}

function hash1(v: number) {
  const s = Math.sin(v * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** Where a polyline first crosses `off` metres from the heartland ridge line (negative = inside the valley). */
function ridgeCross(pts: [number, number][], off: number) {
  const m = (x: number, z: number) => ridgeDist(x, z) - ellipseR(ridgeAngle(x, z), RIDGE_RX, RIDGE_RZ) - off;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const ma = m(a[0], a[1]);
    const mb = m(b[0], b[1]);
    if (Math.sign(ma) === Math.sign(mb)) continue;
    // Refine: m is near-linear over one segment, but bisect so the mouth lands on the line.
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 24; k++) {
      const t = (lo + hi) / 2;
      const v = m(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      if (Math.sign(v) === Math.sign(ma)) lo = t;
      else hi = t;
    }
    const t = (lo + hi) / 2;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    return { x: a[0] + dx * t, z: a[1] + dz * t, ux: dx / len, uz: dz / len };
  }
  return null;
}

/**
 * Where a river meets the heartland ridge: a dark arched tunnel in a rocky frame, so the water visibly
 * flows *into* the mountain (and out the far side) instead of running on under the rock mesh.
 * `off` is the ridge offset of the mouth; `out` puts an outlet facing downstream on the far side.
 */
export function RidgeTunnel({ pts, half, bank = 0.45, off, out = false }: { pts: [number, number][]; half: number; bank?: number; off: number; out?: boolean }) {
  const at = useMemo(() => ridgeCross(pts, off), [pts, off]);
  const arch = useMemo(() => {
    const W = half * 2 + 1.2;
    const hs = 1.4;
    const s = new THREE.Shape();
    s.moveTo(-W / 2, -0.8);
    s.lineTo(W / 2, -0.8);
    s.lineTo(W / 2, hs);
    s.absarc(0, hs, W / 2, 0, Math.PI, false);
    s.lineTo(-W / 2, -0.8);
    return { geo: new THREE.ShapeGeometry(s, 10), W, top: hs + W / 2 };
  }, [half]);
  if (!at) return null;
  // Local +z faces the open air: upstream for the inlet, downstream for the outlet.
  const fx = out ? at.ux : -at.ux;
  const fz = out ? at.uz : -at.uz;
  const yaw = Math.atan2(fx, fz);
  const y = surfaceAt(at.x, at.z, -at.uz, at.ux, half, bank);
  const { W, top } = arch;
  const rock = (k: number, px: number, py: number, pz: number, sx: number, sy: number, sz: number, ry = 0, c = STONE[k % 4]!) => (
    <mesh key={`t${k}`} geometry={CHUNKS[k % CHUNKS.length]} position={[px, py, pz]} rotation={[0, ry, 0]} scale={[sx, sy, sz]} castShadow receiveShadow>
      {lamb(c, { kind: "stone", flat: true })}
    </mesh>
  );
  return (
    <group position={[at.x, y, at.z]} rotation={[0, yaw, 0]}>
      {/* The dark inside, just behind the frame. */}
      <mesh geometry={arch.geo} position={[0, 0, -0.55]}>
        <meshBasicMaterial color="#0d0b08" />
      </mesh>
      {/* Mass behind the mouth, so the river vanishes into rock even where the ridge foot is low. */}
      {rock(0, 0, top * 0.5, -4.2, W + 6, top + 5, 6.4)}
      {/* Jambs, lintel and a mossy brow. */}
      {rock(1, -(W / 2 + 1.1), top * 0.42, -0.4, 2.6, top + 1.6, 2.8, 0.1)}
      {rock(2, W / 2 + 1.1, top * 0.38, -0.3, 2.5, top + 1.2, 2.9, -0.12, STONE[2])}
      {rock(3, 0, top + 0.55, -0.5, W + 2.6, 1.7, 2.6, 0.04, "#6a6458")}
      {rock(4, 0.3, top + 1.4, -1.4, W + 3.4, 0.6, 3.2, -0.05, MOSS)}
      {rock(5, -(W / 2 + 2.2), 0.4, 1.0, 1.8, 1.6, 1.6, 0.6)}
      {rock(6, W / 2 + 2.0, 0.3, 1.3, 1.5, 1.3, 1.5, -0.4, STONE[3])}
      {/* Foam where the current is swallowed. */}
      <mesh position={[0, 0.05, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W * 0.95, 0.9]} />
        <meshBasicMaterial color="#e6f2f2" transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Run 556: neat edge-only reed & cattail clusters along the meadow rivers and Horn Peak whitewater banks.
 * Strictly outside each water channel (never floating mid-river or blocking raft lanes).
 */
export function RiverEdgeReeds() {
  const spots = useMemo(() => {
    const all = [
      ...riverEdgeReeds(RIVER.slice(0, 12), 3.35, 5561, 11, WATER_RUNS),
      ...riverEdgeReeds(STREAM, 1.85, 5562, 12, WATER_RUNS),
      ...riverEdgeReeds(HORN_WHITEWATER, 3.4, 5563, 10, WATER_RUNS),
    ];
    return all.map((r) => ({ ...r, y: fieldHeight(r.x, r.z) }));
  }, []);
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const reedGeo = useDisposable(() => new THREE.ConeGeometry(0.045, 1, 4).translate(0, 0.5, 0), []);
  const headGeo = useDisposable(() => new THREE.CylinderGeometry(0.055, 0.055, 0.2, 5).translate(0, 0.1, 0), []);
  const heads = useMemo(() => spots.filter((s) => s.cattail), [spots]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const rm = reedRef.current;
    if (rm) {
      spots.forEach((r, i) => {
        pos.set(r.x, r.y - 0.04, r.z);
        e.set(0.08, r.lean, 0.06);
        q.setFromEuler(e);
        sc.set(1, r.h, 1);
        rm.setMatrixAt(i, m.compose(pos, q, sc));
      });
      rm.instanceMatrix.needsUpdate = true;
    }
    const hm = headRef.current;
    if (hm) {
      heads.forEach((r, i) => {
        pos.set(r.x, r.y + r.h * 0.8, r.z);
        e.set(0.08, r.lean, 0.06);
        q.setFromEuler(e);
        sc.set(1, 1, 1);
        hm.setMatrixAt(i, m.compose(pos, q, sc));
      });
      hm.instanceMatrix.needsUpdate = true;
    }
  }, [spots, heads]);
  return (
    <group>
      <instancedMesh ref={reedRef} args={[reedGeo, undefined, spots.length]} frustumCulled={false}>
        {lamb("#557d34", { kind: "leaf" })}
      </instancedMesh>
      {heads.length > 0 ? (
        <instancedMesh ref={headRef} args={[headGeo, undefined, heads.length]} frustumCulled={false}>
          {lamb("#6b4a2b", { kind: "wood" })}
        </instancedMesh>
      ) : null}
    </group>
  );
}
