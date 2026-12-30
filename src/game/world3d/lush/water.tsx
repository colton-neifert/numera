import { useMemo, useRef } from "react";
import { rockGeo } from "../rockMat";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, gorgeRiverY, TERRAIN_REV } from "../field";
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
export const waterNight = shared.uNight;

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
        // Run 290 (realistic water, Payton: "everything realistic, not cartoon"): no painted crest squiggles or
        // white foam band. Layered fine ripples drift with the flow, Schlick fresnel mirrors the sky, the middle
        // reads deep and dark, and the shallow edge turns clear so the bed and the bank show through.
        vec2 p = vW.xz;
        float e = 0.12;
        float h0 = height(p);
        vec2 q = p * 3.1 + vec2(uTime * 0.55, uTime * 0.21);
        float f0 = noise(q);
        float fx = noise(q + vec2(0.17, 0.0)) - f0;
        float fz = noise(q + vec2(0.0, 0.17)) - f0;
        #ifdef CALM
        vec3 n = normalize(vec3((h0 - height(p + vec2(e, 0.0))) * 0.8 + fx * 0.12, 1.0, (h0 - height(p + vec2(0.0, e))) * 0.8 + fz * 0.12));
        #else
        vec3 n = normalize(vec3((h0 - height(p + vec2(e, 0.0))) * 0.9 + fx * 0.35, 1.0, (h0 - height(p + vec2(0.0, e))) * 0.9 + fz * 0.35));
        #endif
        vec3 V = normalize(cameraPosition - vW);
        float cosV = max(dot(V, n), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
        float shore = clamp(vEdge, 0.0, 1.0);
        float shallow = smoothstep(0.2, 0.95, shore);
        #ifdef CALM
        vec3 deep = vec3(0.025, 0.075, 0.07);
        vec3 shal = vec3(0.16, 0.2, 0.13);
        #else
        vec3 deep = vec3(0.03, 0.09, 0.1);
        vec3 shal = vec3(0.2, 0.22, 0.15);
        #endif
        // Body colour: dark depth in the middle, olive-brown clear shallows (the bed seen through the water).
        vec3 body = mix(deep, shal, shallow * 0.85);
        body *= 0.85 + 0.3 * h0;
        // Sky reflection: horizon colour at grazing angles, zenith overhead.
        vec3 R = reflect(-V, n);
        vec3 sky = mix(uSky, uZen, clamp(R.y * 1.4, 0.0, 1.0));
        vec3 col = mix(body, sky, clamp(fres * 1.25, 0.0, 0.85));
        #ifdef CALM
        float spec = pow(max(dot(R, uSunDir), 0.0), 420.0);
        #else
        float spec = pow(max(dot(R, uSunDir), 0.0), 180.0);
        #endif
        col += uSunColor * spec * 1.1 * (1.0 - uGlow * 0.6);
        {
          float lane = pow(max(dot(R, uSunDir), 0.0), 40.0);
          float spark = smoothstep(0.8, 0.95, noise(p * 6.5 + vec2(uTime * 0.9, -uTime * 0.6)));
          col += vec3(1.0, 0.55, 0.22) * (lane * 0.18 + lane * spark * 0.5) * uGlow;
        }
        // Night: moonlit. Mostly a dark mirror of the night sky with a cool sheen; no glowing blue.
        vec3 nightBody = deep * 0.25;
        vec3 nsky = mix(vec3(dot(uSky, vec3(0.3, 0.5, 0.2))), uSky, 0.4) * 0.85;
        vec3 nightCol = mix(nightBody, nsky, clamp(fres * 1.4 + 0.05, 0.0, 0.9)) + vec3(0.75, 0.82, 1.0) * spec * 0.5;
        col = mix(col, nightCol, uNight);
        // Clear at the very edge so the ribbon melts into its bank instead of ending in a hard line.
        float alpha = mix(0.93, 0.14, smoothstep(0.32, 1.0, shore));
        alpha = max(alpha, fres * 0.9 * (1.0 - smoothstep(0.85, 1.0, shore)));
        #ifndef CALM
        // NUM-172: the shared Oakstead surface covers this part of the vale river.
        float oakX = 70.0 + (vW.z + 268.0) * (22.0 / 72.0);
        if (vW.x > 55.0 && vW.x < 74.0 && abs(vW.x - oakX) * 0.9565 < 4.5 && abs(vW.z + 289.0) < 7.0) discard;
        // NUM-172: the north-south vale river crosses the gorge river by Oakstead (z = -289, x 20..175). It is
        // lighter and its rim makes a sharp line across the gorge, so over about 3.5 m it takes the gorge river's
        // softer sky tint and then fades out, letting the gorge water underneath show through.
        // Now the vale ribbon keeps the gorge level and carries on until it is inside the gorge water
        // (half width about 3 m), and only then fades into it, so no dry gap is left at the banks.
        float gIn = smoothstep(20.0, 23.0, vW.x) * (1.0 - smoothstep(172.0, 175.0, vW.x));
        float gJoin = gIn * (1.0 - smoothstep(0.3, 2.6, abs(vW.z + 289.0)));
        // NUM-172: the two rivers at Oakstead already look alike before they meet.
        float oakBlend = step(50.0, vW.x) * step(vW.x, 78.0) * (1.0 - smoothstep(2.6, 12.0, abs(vW.z + 289.0)));
        if (gJoin > 0.001 || oakBlend > 0.001) {
          vec3 gCol = mix(body, sky, clamp(fres * 0.45, 0.0, 0.32));
          gCol = mix(gCol, nightCol, uNight);
          col = mix(col, gCol, max(smoothstep(0.0, 0.6, gJoin), oakBlend));
          alpha *= 1.0 - smoothstep(0.35, 1.0, gJoin);
          if (alpha < 0.01) discard;
        }
        #endif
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

function gorgeJoinEase(a: number, b: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** NUM-93: smooth a river's surface heights along its length (5-tap, 4 passes), never more than 2 cm above the
 *  per-sample bank-limited level: no stair-steps and no water over the grass. */
export function smoothRiverY(raw: number[]): number[] {
  let ys = raw.slice();
  for (let pass = 0; pass < 4; pass++) {
    const at = (i: number) => ys[Math.max(0, Math.min(ys.length - 1, i))]!;
    ys = ys.map((_, i) => (at(i - 2) + at(i - 1) + 2 * at(i) + at(i + 1) + at(i + 2)) / 6);
  }
  return ys.map((y, i) => Math.min(y, raw[i]! + 0.02));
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
  meetGorge = false,
}: {
  pts: [number, number][];
  w: number;
  lift?: number;
  bank?: number;
  /** Ends inside a bigger river: duck the last few metres under its surface so the two never stack. */
  join?: boolean;
  /** NUM-172: the vale river crosses the gorge river by Oakstead; near the crossing it takes the gorge level. */
  meetGorge?: boolean;
}) {
  const geo = useDisposable(() => {
    // NUM-93 SMOOTH_RIVERS (Kal t1486u): a dense Catmull-Rom curve through the course points (no straight chords
    // meeting at sharp corners), heights smoothed along the river (no stair-steps), never above the bank-limited
    // level, and both rims sunk under the banks so no flat corner floats on the grass.
    const path: { x: number; z: number }[] = [];
    const CP = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = CP(i - 1), p1 = CP(i), p2 = CP(i + 1), p3 = CP(i + 2);
      const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        path.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    const last = pts[pts.length - 1]!;
    path.push({ x: last[0], z: last[1] });
    const pos: number[] = [];
    const edge: number[] = [];
    const idx: number[] = [];
    const fr = path.map((p, i) => {
      const q = path[Math.min(path.length - 1, i + 1)]!;
      const o = path[Math.max(0, i - 1)]!;
      const tx = q.x - o.x;
      const tz = q.z - o.z;
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl;
      const nz = tx / tl;
      const half = (w / 2) * (1 + 0.08 * Math.sin(i * 0.12));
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
      if (meetGorge && p.x > 40 && p.x < 90) {
        // NUM-172: the gorge carve lowers the vale's banks near the crossing, so the bank-limited level sank
        // below the gorge surface and the vale water disappeared before it arrived. Within ~7 m of the gorge
        // centre line the vale sits at the gorge level, easing back to its own level by ~20 m away.
        const dz = Math.abs(p.z + 289);
        const k = 1 - gorgeJoinEase(6, 34, dz);
        if (k > 0) {
          const g = gorgeRiverY(p.x);
          if (g > y) y = y + (g - y) * k;
        }
      }
      if (join) {
        const toEnd = Math.hypot(last[0] - p.x, last[1] - p.z);
        if (toEnd < 9) y -= 0.22 * (1 - toEnd / 9);
      }
      return { p, nx, nz, half, y };
    });
    const ys = smoothRiverY(fr.map((f) => f.y));
    fr.forEach(({ p, nx, nz, half }, i) => {
      const y = ys[i]!;
      // Flatten the sunken rims near the crossing so the vale meets the shared surface at one height.
      const nearJoin = meetGorge && p.x > 40 && p.x < 90 ? 1 - gorgeJoinEase(7.5, 14, Math.abs(p.z + 289)) : 0;
      const ey = y - 0.12 * (1 - nearJoin); // the rims tuck under the bank slope
      pos.push(p.x - nx * half, ey, p.z - nz * half, p.x, y, p.z, p.x + nx * half, ey, p.z + nz * half);
      const e = join ? Math.min(1, Math.hypot(last[0] - p.x, last[1] - p.z) / 6) : 1;
      edge.push(e, 0, e);
      if (i < path.length - 1) {
        const a = i * 3;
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
  }, [pts, w, lift, bank, join, meetGorge, TERRAIN_REV]);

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
