import { useMemo, useRef } from "react";
import { rockGeo } from "../rockMat";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, TERRAIN_REV } from "../field";
import { atmo } from "./atmo";
import { registerWaterRibbon, waterCarve } from "./waterRuns";
import { useDisposable } from "../useDisposable";

const shared = {
  uTime: { value: 0 },
  uSunDir: { value: atmo.sunDir },
  uSunColor: { value: atmo.sunColor },
  uSky: { value: atmo.horizon },
  uZen: { value: atmo.zenith },
  /** 0 day … 1 night: water darkens to a moonlit blue instead of glowing turquoise after dark. */
  uNight: { value: 0 },
  /** Golden-hour strength: warm reflections and sun glints dancing on the ripples. */
  uGlow: { value: 0 },
};

/** Clock the water shaders share; falls and spray read it too. */
export const waterTime = shared.uTime;

const MATS: Partial<Record<WaterKind, THREE.ShaderMaterial>> = {};
/**
 * Run 52: "river" (default) is the lively running water; "calm" is still water (the village pond, small ponds,
 * the castle moat): slower and smaller ripples, a glassier sky mirror, a tight sun spec and a deeper green-teal.
 */
export type WaterKind = "river" | "calm";

/**
 * A pond disc with real rings, so aEdge stays 0 across the middle and only climbs at the rim.
 * A plain CircleGeometry has only centre + rim vertices, which smeared shore foam over half the pond.
 */
export function pondDisc(rx: number, rz: number, shape: (a: number) => number = () => 1, seg = 40) {
  const rings = [0, 0.45, 0.72, 0.86, 0.94, 1];
  const edges = [0, 0, 0.12, 0.35, 0.65, 1];
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  pos.push(0, 0, 0);
  edge.push(0);
  for (let r = 1; r < rings.length; r++) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const k = shape(a) * rings[r]!;
      pos.push(Math.cos(a) * rx * k, 0, Math.sin(a) * rz * k);
      edge.push(edges[r]!);
    }
  }
  const at = (r: number, i: number) => (r === 0 ? 0 : 1 + (r - 1) * seg + (i % seg));
  for (let i = 0; i < seg; i++) idx.push(0, at(1, i + 1), at(1, i));
  for (let r = 1; r < rings.length - 1; r++) {
    for (let i = 0; i < seg; i++) {
      const a = at(r, i);
      const b = at(r, i + 1);
      const c = at(r + 1, i);
      const d = at(r + 1, i + 1);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Painted water: teal depths, a bright shoreline, drifting ripples, a broken sun road. Land stays matte. */
export function waterMaterial(kind: WaterKind = "river") {
  const have = MATS[kind];
  if (have) return have;
  const calm = kind === "calm";
  const MAT = new THREE.ShaderMaterial({
    defines: calm ? { CALM: 1 } : {},
    transparent: true,
    depthWrite: true,
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, ...shared },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      varying float vEdge;
      attribute float aEdge;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float wave = sin(w.x * 0.62 + uTime * 1.15) * 0.045 + sin(w.z * 0.48 - uTime * 0.85) * 0.035;
        #ifdef CALM
        wave *= 0.3;
        #endif
        w.y += wave * (0.35 + aEdge * 0.2);
        vW = w.xyz;
        vEdge = aEdge;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSky; uniform vec3 uZen; uniform float uNight; uniform float uGlow;
      varying vec3 vW;
      varying float vEdge;
      #include <fog_pars_fragment>
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      float height(vec2 p){
        #ifdef CALM
        // Still water: slow, broad swells; the fine chop mostly settles out.
        return noise(p * 0.55 + vec2(uTime * 0.07, uTime * 0.03)) * 0.8 + noise(p * 1.6 - vec2(uTime * 0.1, -uTime * 0.05)) * 0.2;
        #else
        return noise(p * 0.9 + vec2(uTime * 0.22, uTime * 0.09)) * 0.6 + noise(p * 2.3 - vec2(uTime * 0.31, -uTime * 0.17)) * 0.4;
        #endif
      }
      void main() {
        vec2 p = vW.xz;
        float e = 0.18;
        float h0 = height(p);
        #ifdef CALM
        vec3 n = normalize(vec3(h0 - height(p + vec2(e, 0.0)), 1.6, h0 - height(p + vec2(0.0, e))));
        #else
        vec3 n = normalize(vec3(h0 - height(p + vec2(e, 0.0)), 0.62, h0 - height(p + vec2(0.0, e))));
        #endif
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(V, n), 0.0), 3.4);
        // Centre of a ribbon is deep; pond circles have aEdge=0 and stay mid-depth.
        float shore = clamp(vEdge, 0.0, 1.0);
        float shallow = smoothstep(0.25, 0.95, shore);
        #ifdef CALM
        vec3 deep = vec3(0.03, 0.24, 0.36);
        vec3 mid = vec3(0.1, 0.44, 0.52);
        vec3 pale = vec3(0.4, 0.7, 0.68);
        #else
        vec3 deep = vec3(0.02, 0.28, 0.62);
        vec3 mid = vec3(0.08, 0.55, 0.82);
        vec3 pale = vec3(0.45, 0.82, 0.92);
        #endif
        vec3 col = mix(deep, mix(mid, pale, h0 * 0.45), 0.35 + shallow * 0.65);
        vec3 sky = mix(uSky, uZen, 0.55);
        #ifdef CALM
        col = mix(col, sky, clamp(0.03 + fres * 0.42, 0.0, 0.36));
        #else
        col = mix(col, sky, clamp(fres * 0.28, 0.0, 0.28));
        #endif
        vec3 R = reflect(-V, n);
        #ifdef CALM
        float spec = pow(max(dot(R, uSunDir), 0.0), 320.0);
        #else
        float spec = pow(max(dot(R, uSunDir), 0.0), 110.0);
        #endif
        col += uSunColor * spec * (0.7 + 0.5 * (1.0 - shallow));
        {
          // Golden hour: the surface warms toward the sky and a wide path of glints sparkles toward the sun.
          float lane = pow(max(dot(R, uSunDir), 0.0), 40.0);
          float spark = smoothstep(0.74, 0.9, noise(p * 6.5 + vec2(uTime * 0.9, -uTime * 0.6)));
          vec3 dusky = mix(vec3(0.008, 0.006, 0.018), uSky * uSky * 0.14, 0.3 + fres * 0.6);
          // The noon sun spec would read as a white blaze at this grazing angle; golden hour owns it.
          col -= uSunColor * spec * (0.7 + 0.5 * (1.0 - shallow)) * uGlow;
          col = mix(col, dusky, uGlow * 0.8);
          col += vec3(1.0, 0.42, 0.08) * (lane * 0.12 + (0.2 + lane) * spark * 0.6) * uGlow;
        }
        float crest = smoothstep(0.62, 0.66, h0) * (1.0 - smoothstep(0.66, 0.72, h0));
        #ifdef CALM
        crest *= 0.35;
        #endif
        col += vec3(0.9, 0.97, 1.0) * crest * 0.16 * (1.0 - uGlow * 0.85);
        // Foam only on the bank, so grass never picks up a white sheen.
        float foam = smoothstep(0.84, 1.0, shore);
        col = mix(col, vec3(0.86, 0.94, 0.92), foam * 0.5);
        // Night: desaturated, dark moonlit water that mirrors the night sky, not a glowing royal blue.
        vec3 nightCol = vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.07, 0.1, 0.19) + uSky * (0.3 + fres * 0.6) + uSunColor * spec * 0.6;
        col = mix(col, nightCol, uNight);
        float alpha = mix(0.97, 0.88, shallow) + foam * 0.08;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  (MAT.defaultAttributeValues as Record<string, number[]>).aEdge = [0];
  MATS[kind] = MAT;
  return MAT;
}

export function LushWaterClock() {
  useFrame(({ clock }) => {
    shared.uTime.value = clock.elapsedTime;
    const d = Math.max(0, Math.min(1, (atmo.dusk - 0.35) / 0.5));
    shared.uNight.value = d * d * (3 - 2 * d);
    shared.uGlow.value = atmo.glow;
  });
  return null;
}

/** One continuous river surface draped along a polyline, sitting in the carved bed — never on the grass. */
/**
 * `bank`: sit the surface `bank` metres under the lower uncarved bank instead of a hair above the bed.
 * The carved bed is the lowest point of the channel, so "bed + lift" left most rivers buried under their
 * own banks; bank level fills the channel and lets the shore slope swallow the ribbon's edge.
 */
export function LushRiver({
  pts,
  w,
  lift = 0.14,
  bank,
  join = false,
}: {
  pts: [number, number][];
  w: number;
  lift?: number;
  bank?: number;
  /** Ends inside a bigger river: duck the last few metres under its surface so the two never stack. */
  join?: boolean;
}) {
  const geo = useDisposable(() => {
    const path: { x: number; z: number }[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(len / 7));
      for (let k = 0; k < n; k++) path.push({ x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n });
    }
    const last = pts[pts.length - 1]!;
    path.push({ x: last[0], z: last[1] });
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < path.length - 1; i++) {
        path[i] = { x: (path[i - 1]!.x + path[i]!.x * 2 + path[i + 1]!.x) / 4, z: (path[i - 1]!.z + path[i]!.z * 2 + path[i + 1]!.z) / 4 };
      }
    }
    const pos: number[] = [];
    const edge: number[] = [];
    const idx: number[] = [];
    path.forEach((p, i) => {
      const q = path[Math.min(path.length - 1, i + 1)]!;
      const o = path[Math.max(0, i - 1)]!;
      const tx = q.x - o.x;
      const tz = q.z - o.z;
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl;
      const nz = tx / tl;
      const half = (w / 2) * (1 + 0.08 * Math.sin(i * 0.37));
      const yC = fieldHeight(p.x, p.z);
      let y: number;
      if (bank != null) {
        const reach = half + 2.4;
        const bL = fieldHeight(p.x - nx * reach, p.z - nz * reach);
        const bR = fieldHeight(p.x + nx * reach, p.z + nz * reach);
        const orig = yC + waterCarve(p.x, p.z);
        y = Math.max(yC + lift, Math.min(bL, bR, orig) - bank);
      } else {
        const yL = fieldHeight(p.x - nx * (half + 1.4), p.z - nz * (half + 1.4));
        const yR = fieldHeight(p.x + nx * (half + 1.4), p.z + nz * (half + 1.4));
        y = Math.min(yC + lift, Math.min(yL, yR) - 0.38);
      }
      if (join) {
        const toEnd = Math.hypot(last[0] - p.x, last[1] - p.z);
        if (toEnd < 9) y -= 0.22 * (1 - toEnd / 9);
      }
      pos.push(p.x - nx * half, y, p.z - nz * half, p.x, y, p.z, p.x + nx * half, y, p.z + nz * half);
      // A joining tail loses its bank foam where it runs into the bigger water.
      const e = join ? Math.min(1, Math.hypot(last[0] - p.x, last[1] - p.z) / 6) : 1;
      edge.push(e, 0, e);
      if (i < path.length - 1) {
        const a = i * 3;
        // Counter-clockwise seen from above. The old order faced down, so every ribbon was back-face culled.
        idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
      }
    });
    registerWaterRibbon(`${pts[0]![0]},${pts[0]![1]},${w}`, pos, idx);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }, [pts, w, lift, bank, join, TERRAIN_REV]);

  const banks = useMemo(() => {
    const rocks: { x: number; y: number; z: number; s: number }[] = [];
    for (let i = 2; i < pts.length - 1; i += 1) {
      const a = pts[i]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const tl = Math.hypot(dx, dz) || 1;
      const nx = -dz / tl;
      const nz = dx / tl;
      const side = i % 2 ? 1 : -1;
      const x = a[0] + nx * side * (w * 0.58 + 0.45);
      const z = a[1] + nz * side * (w * 0.58 + 0.45);
      rocks.push({ x, y: fieldHeight(x, z) + 0.12, z, s: 0.28 + (i % 3) * 0.08 });
    }
    return rocks;
  }, [pts, w, TERRAIN_REV]);

  return (
    <group>
      <mesh geometry={geo} material={waterMaterial()} />
      {banks.map((r, i) => (
        <mesh geometry={rockGeo(r.s)} key={i} position={[r.x, r.y, r.z]} castShadow>
          <meshLambertMaterial color={i % 2 ? "#7c6343" : "#8d6e4c"} />
        </mesh>
      ))}
    </group>
  );
}

/** Water sits just under the bank, not a fixed height above the middle of the bowl. */
export function pondLevel(x: number, z: number, r: number) {
  let shore = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const hy = fieldHeight(x + Math.cos(a) * r * 0.92, z + Math.sin(a) * r * 0.92);
    if (hy < shore) shore = hy;
  }
  if (!Number.isFinite(shore)) shore = fieldHeight(x, z);
  return shore - 0.05;
}

/** Round pond sitting in the carved bowl — shoreline foam on the rim, sand on the bank. */
export function LushPond({ x, z, r }: { x: number; z: number; r: number; lift?: number }) {
  const water = useRef<THREE.Mesh>(null);
  const inner = r * 0.86;
  const geo = useDisposable(() => {
    // Ringed disc: foam only on the last band, not smeared from the centre vertex out.
    const g = pondDisc(inner, inner, (a) => 1 + 0.06 * Math.sin(a * 3 + x), 36);
    g.translate(x, 0, z);
    g.computeBoundingSphere();
    return g;
  }, [x, z, inner]);
  const y = pondLevel(x, z, r);
  useFrame(({ clock }) => {
    if (water.current) water.current.position.y = y + Math.sin(clock.elapsedTime * 0.42) * 0.015;
  });
  return (
    <group>
      <mesh position={[x, y - 0.02, z]} rotation={[-Math.PI / 2, 0, 0.12]} receiveShadow>
        <ringGeometry args={[inner * 0.92, r * 1.08, 28]} />
        <meshLambertMaterial color="#c4a56c" />
      </mesh>
      <mesh ref={water} geometry={geo} position={[0, y, 0]} receiveShadow>
        <primitive object={waterMaterial("calm")} attach="material" />
      </mesh>
    </group>
  );
}
