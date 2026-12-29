import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight } from "../field";
import { live } from "../live";
import { atmo } from "../lush/atmo";
import { LushForest, type TreeSpec } from "../lush/trees";
import { sampleH } from "../lush/grid";
import { useDisposable } from "../useDisposable";
import { IslandRockArt } from "./islandRocks";
import { VolcanoArt } from "./volcanoArt";
import { VolcanoPolish } from "./volcanoPolish";
import { Waystones } from "./waystones";
import { WindWorkshop } from "./windWorkshop";
import { ValleyMarks } from "./valleyMarks";
import { RegionFoes } from "./regionFoes";
import { WeatherFx } from "./weatherFx";
import { WeatherZones } from "./weatherZones";
import { CoastArt } from "./coastArt";
import { MarshPuddles } from "./marshPuddles";
import { DuskspireCastle } from "../duskspireCastle";
import { AlderhavenVillage } from "../alderhaven";
import { EDGE_SD_GLSL, WorldEdgeArt, edgeSdRect, edgeSdTexture } from "../worldEdgeArt";
import { CORE, ISLE_SPOTS, LAKES, SEA_Y, WIND_CLIFF, coastQ, coreKeep, islandMacro, islandPines, islandTallU, vnoise } from "./islandShape";

/**
 * Island Plan Phase 1 (Run 275) art, drawn only when ISLAND_ON: the calm sea with small white waves rolling onto
 * the sand, the island pine forests, and a wind pennant marking the reserved Wind Cliff workshop spot.
 *
 * iPad budget: the sea is ONE draw call (an opaque ring, no transparency, no reflections). Its shore foam comes
 * from a small baked depth texture, not from extra geometry. The pines go through LushForest (instanced per variant,
 * 320 m buckets, culled past 480 m on the low tier), and the low tier plants about 60% as many.
 */

// Run 336 ISLAND_SIZE: the sea depth map now covers the grown island and its new lands (and the inland lake).
const DEPTH_RECT = { x0: -4900, z0: -3150, size: 9600 };
const DEPTH_MAX = 24;
const DEPTH_PX = 768;

function bakeDepth() {
  const n = DEPTH_PX;
  const data = new Uint8Array(n * n);
  const step = DEPTH_RECT.size / n;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = DEPTH_RECT.x0 + (i + 0.5) * step;
      const z = DEPTH_RECT.z0 + (j + 0.5) * step;
      const q = coastQ(x, z);
      let d: number;
      const lake = LAKES.some((l) => Math.hypot(x - l.x, z - l.z) < l.r * 1.3);
      if ((q < 0.84 && !lake) || coreKeep(x, z) > 0) d = 0; // inland: dry land
      else if (q > 1.4) d = DEPTH_MAX; // open sea: always past the deepest colour, skip the height
      else d = Math.max(0, Math.min(DEPTH_MAX, SEA_Y - islandMacro(x, z)));
      data[j * n + i] = Math.round((d / DEPTH_MAX) * 255);
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

const OCEAN_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const OCEAN_FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
uniform sampler2D uDepth;
uniform vec3 uRect;
uniform float uMaxD;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform float uDusk;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uGlow;
varying vec3 vW;
${EDGE_SD_GLSL}
float oHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float oNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(oHash(i), oHash(i+vec2(1,0)), u.x), mix(oHash(i+vec2(0,1)), oHash(i+vec2(1,1)), u.x), u.y);
}
void main() {
  float eSd = edgeSD(vW.xz);
  if (eSd > 0.0) discard;
  vec2 uv = (vW.xz - uRect.xy) / uRect.z;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float d = mix(uMaxD, texture2D(uDepth, clamp(uv, 0.0, 1.0)).r * uMaxD, inside);
  float t = uTime;
  // Water colour: pale teal in the shallows, then a deeper green-teal, then a dark teal out to sea.
  vec3 col = mix(uShallow, uMid, smoothstep(0.08, 1.7, d));
  col = mix(col, uDeep, smoothstep(2.1, 6.5, d));
  // Gentle ripples (colour only, the surface stays flat and cheap).
  float rip = oNoise(vW.xz * 0.35 + vec2(t * 0.25, t * 0.18)) * 0.6 + oNoise(vW.xz * 0.9 - vec2(t * 0.3, -t * 0.22)) * 0.4;
  col *= 0.93 + rip * 0.12;
  // Sky sheen toward the horizon (fresnel-ish), warm at sunset.
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  col = mix(col, mix(uSky, uSunColor, 0.35 * uGlow), fres * 0.26);
  // Run 381 COAST: a golden glitter path toward the sun. The ripple noise tilts a tiny normal, and where the mirror
  // direction meets the sun it flashes, so the water sparkles in the sun and glows in a broad warm road at sunset.
  float e = 0.35;
  vec2 gp = vW.xz * 0.55 + vec2(t * 0.32, -t * 0.21);
  float gx = oNoise(gp + vec2(e, 0.0)) - oNoise(gp - vec2(e, 0.0));
  float gz = oNoise(gp + vec2(0.0, e)) - oNoise(gp - vec2(0.0, e));
  vec3 nrm = normalize(vec3(gx * 0.9, 1.0, gz * 0.9));
  vec3 R = reflect(-V, nrm);
  float sun = max(dot(R, uSunDir), 0.0);
  float glint = pow(sun, 40.0) * 1.7 + pow(sun, 7.0) * 0.32;
  float sunUp = smoothstep(-0.02, 0.12, uSunDir.y);
  col += uSunColor * glint * sunUp * (0.35 + 0.9 * uGlow) * (1.0 - uDusk * 0.9);
  // Small calm waves: thin white lines that roll in toward the beach and fade out a few metres from shore.
  float brk = oNoise(vW.xz * 0.045 + 3.1) * 0.8 + oNoise(vW.xz * 0.16) * 0.2;
  float ph = d * 0.9 - t * 0.32 + brk * 1.4;
  float fp = fract(ph);
  float line = smoothstep(0.9, 0.965, fp) * (1.0 - smoothstep(0.965, 1.0, fp));
  float near = 1.0 - smoothstep(0.25, 1.6, d);
  float lace = 0.7 + 0.3 * oNoise(vW.xz * 2.6 + t * 0.15);
  float far = 1.0 - smoothstep(0.6, 3.4, d);
  float ph2 = d * 0.55 - t * 0.2 + brk * 2.0 + 0.5;
  float line2 = smoothstep(0.93, 0.975, fract(ph2)) * (1.0 - smoothstep(0.975, 1.0, fract(ph2))) * far * 0.55;
  float foam = (line * near + line2) * lace * smoothstep(0.35, 0.65, brk + 0.15);
  // The wet lip where water meets sand: a thin white wash that breathes in and out.
  float lap = 0.1 + 0.06 * sin(t * 0.8 + brk * 5.0);
  foam = max(foam, (1.0 - smoothstep(lap * 0.3, lap, d)) * 0.85);
  col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.85);
  // Sparkles.
  float sp = step(0.985, oNoise(vW.xz * 2.2 + t * 0.6)) * (1.0 - uDusk * 0.6) * (1.0 - near);
  col += sp * 0.25;
  // Foam only right at the lip, streaked so the sea stays blue as it runs toward the edge.
  float lipK = 1.0 - smoothstep(0.0, 7.0, -eSd);
  float churn = 0.45 + 0.55 * oNoise(vW.xz * 0.22 + vec2(uTime * 0.5, -uTime * 0.15));
  col = mix(col, uFoam, clamp(lipK * churn, 0.0, 1.0) * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function IslandOcean() {
  const depth = useMemo(() => bakeDepth(), []);
  useEffect(() => () => depth.dispose(), [depth]);
  const geo = useDisposable(() => {
    // An annulus round the heartland out past the horizon. The hole keeps the sea plane well away from the
    // Field's ponds and lake beds (some sit below sea level), and the island's own land covers the rest.
    const g = new THREE.RingGeometry(600, 16000, 160, 48);
    g.rotateX(-Math.PI / 2);
    g.translate(CORE.x, 0, CORE.z);
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      vertexShader: OCEAN_VS,
      fragmentShader: OCEAN_FS,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uDepth: { value: null },
          uRect: { value: new THREE.Vector3(DEPTH_RECT.x0, DEPTH_RECT.z0, DEPTH_RECT.size) },
          uMaxD: { value: DEPTH_MAX },
          uDeep: { value: new THREE.Color("#0d3b66") },
          uMid: { value: new THREE.Color("#1a759f") },
          uShallow: { value: new THREE.Color("#56cfe1") },
          uFoam: { value: new THREE.Color("#f6fbf8") },
          uSky: { value: new THREE.Color("#b9cde0") },
          uDusk: { value: 0 },
          uSunDir: { value: atmo.sunDir },
          uSunColor: { value: atmo.sunColor },
          uGlow: { value: 0 },
        },
      ]),
    });
    m.uniforms.uDepth!.value = depth;
    m.uniforms.uEdgeSd = { value: edgeSdTexture() };
    m.uniforms.uEdgeRect = { value: edgeSdRect() };
    return m;
  }, [depth]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock, scene }) => {
    mat.uniforms.uTime!.value = clock.elapsedTime;
    const fog = scene.fog as THREE.Fog | null;
    if (fog) (mat.uniforms.uSky!.value as THREE.Color).copy(fog.color);
    mat.uniforms.uDusk!.value = live.night ? 1 : 0;
    mat.uniforms.uGlow!.value = atmo.glow;
  });
  return <mesh geometry={geo} material={mat} position={[0, SEA_Y, 0]} frustumCulled={false} renderOrder={-1} userData={{ noCull: true }} />;
}

function IslandPines() {
  const [spots, setSpots] = useState<TreeSpec[] | null>(null);
  useEffect(() => {
    // Plant after the first frames so loading the Field is not held up.
    const id = window.setTimeout(() => {
      const lite = live.quality !== "high";
      setSpots(islandPines(fieldHeight, lite).map((p) => ({ x: p.x, z: p.z, s: p.s, kind: "pine" as const, seed: p.seed })));
    }, 900);
    return () => window.clearTimeout(id);
  }, []);
  if (!spots) return null;
  return <LushForest spots={spots} castShadow={false} />;
}

/**
 * Tall grass in the tall-grass plains: one InstancedMesh of knee-high blade clumps in a disc round the hero,
 * re-laid on a fixed world grid whenever he has moved 10 m (so clumps never swim), swaying in the wind in the vertex
 * shader and shrinking to nothing at the edge of the disc so nothing pops. One draw call; ~2k clumps high, ~1.1k low.
 */
function tallClumpGeo(blades = 9) {
  const pos: number[] = [];
  const col: number[] = [];
  // Pass 4: fuller, sunnier clumps (9 blades, two rings, warm straw tips) so the plains read as meadow, not dark stakes.
  const base = new THREE.Color("#6f7d34");
  const tip = new THREE.Color("#e8dc8e");
  const tip2 = new THREE.Color("#c9d27a");
  const c = new THREE.Color();
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + b * 0.7;
    const ring = b % 3 === 0 ? 0.05 : 0.17;
    const ox = Math.cos(a) * ring;
    const oz = Math.sin(a) * ring;
    const h = 0.8 + ((b * 37) % 5) * 0.12;
    const w = 0.085;
    const lean = 0.2 + (b % 3) * 0.09;
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const tx = ox + Math.cos(a) * lean;
    const tz = oz + Math.sin(a) * lean;
    // Two triangles: a tapered blade with a mid joint.
    const mx = ox + Math.cos(a) * lean * 0.4;
    const mz = oz + Math.sin(a) * lean * 0.4;
    const v = [
      [ox - px, 0, oz - pz, 0],
      [ox + px, 0, oz + pz, 0],
      [mx + px * 0.6, h * 0.55, mz + pz * 0.6, 0.55],
      [ox - px, 0, oz - pz, 0],
      [mx + px * 0.6, h * 0.55, mz + pz * 0.6, 0.55],
      [mx - px * 0.6, h * 0.55, mz - pz * 0.6, 0.55],
      [mx - px * 0.6, h * 0.55, mz - pz * 0.6, 0.55],
      [mx + px * 0.6, h * 0.55, mz + pz * 0.6, 0.55],
      [tx, h, tz, 1],
    ];
    for (const [x, y, z, t] of v) {
      pos.push(x!, y!, z!);
      c.copy(base).lerp(b % 2 ? tip : tip2, t!);
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // Grass lit from above, not by its own facing, so both sides read the same.
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

function IslandTallGrass() {
  const low = live.quality !== "high";
  const R = low ? 30 : 42;
  const SP = low ? 1.75 : 1.2;
  const MAX = low ? 1400 : 3900;
  const geo = useDisposable(() => tallClumpGeo(low ? 6 : 9), [low]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uR: { value: R } }), [R]);
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => "isle-tallgrass";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.uniforms.uCenter = uniforms.uCenter;
      sh.uniforms.uR = uniforms.uR;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; uniform vec3 uCenter; uniform float uR;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec3 iw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float fade = 1.0 - smoothstep(uR - 9.0, uR, distance(iw.xz, uCenter.xz));
          transformed *= fade;
          float tipK = clamp(position.y, 0.0, 1.3);
          float gust = sin(uTime * 1.7 + iw.x * 0.21 + iw.z * 0.13) * 0.5 + sin(uTime * 2.9 + iw.x * 0.5) * 0.2;
          transformed.x += gust * 0.22 * tipK * tipK;
          transformed.z += gust * 0.12 * tipK * tipK;`,
        );
    };
    return m;
  }, [uniforms]);
  useEffect(() => () => mat.dispose(), [mat]);
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(geo, mat, MAX);
    im.count = 0;
    im.frustumCulled = false;
    im.name = "isle:tallgrass";
    return im;
  }, [geo, mat, MAX]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  const laidAt = useRef({ x: 1e9, z: 1e9 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uCenter.value.set(live.x, live.y, live.z);
    mesh.visible = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    if (!mesh.visible) return;
    const L = laidAt.current;
    if (Math.hypot(live.x - L.x, live.z - L.z) < 10) return;
    L.x = live.x;
    L.z = live.z;
    let n = 0;
    if (coreKeep(live.x, live.z) < 0.6) {
      const i0 = Math.floor((live.x - R) / SP);
      const i1 = Math.ceil((live.x + R) / SP);
      const j0 = Math.floor((live.z - R) / SP);
      const j1 = Math.ceil((live.z + R) / SP);
      for (let j = j0; j <= j1 && n < MAX; j++) {
        for (let i = i0; i <= i1 && n < MAX; i++) {
          const jx = vnoise(i * 0.913 + 0.31, j * 0.771 + 5.2);
          const jz = vnoise(i * 0.657 - 3.1, j * 0.853 + 1.7);
          const x = i * SP + (jx - 0.5) * SP * 1.6;
          const z = j * SP + (jz - 0.5) * SP * 1.6;
          if (Math.hypot(x - live.x, z - live.z) > R) continue;
          // Cheap biome test first; the ground height comes off the terrain's cached grid.
          const u0 = islandTallU(x, z, 99);
          if (u0 < 0.08 || vnoise(i * 1.37 + 9, j * 1.21) > u0 * 1.15) continue;
          const y = sampleH(x, z);
          const u = islandTallU(x, z, y);
          if (u < 0.08) continue;
          dummy.position.set(x, y - 0.04, z);
          dummy.rotation.set(0, (jx + jz) * 9, 0);
          const s = 0.75 + u * 0.55 + (jx - 0.5) * 0.3;
          dummy.scale.set(s, s * (0.9 + jz * 0.35), s);
          dummy.updateMatrix();
          mesh.setMatrixAt(n++, dummy.matrix);
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** The reserved Workshop spot on the Wind Cliff: just a tall mast with a long pennant snapping in the wind. */
function WindCliffPennant() {
  const flag = useRef<THREE.Mesh>(null);
  const root = useRef<THREE.Group>(null);
  const y = useMemo(() => fieldHeight(WIND_CLIFF.x, WIND_CLIFF.z), []);
  const flagGeo = useDisposable(() => {
    const g = new THREE.PlaneGeometry(5.2, 0.9, 12, 2);
    g.translate(2.6, 0, 0);
    return g;
  }, []);
  const base = useMemo(() => Float32Array.from(flagGeo.getAttribute("position").array as ArrayLike<number>), [flagGeo]);
  const poleGeo = useDisposable(() => new THREE.CylinderGeometry(0.09, 0.16, 10, 7), []);
  useFrame(({ clock }) => {
    const m = flag.current;
    const d = Math.hypot(live.x - WIND_CLIFF.x, live.z - WIND_CLIFF.z);
    // Run 540 IPAD_PERF: the pennant (2 draws) hides past 420 m, where its wave is already frozen anyway.
    if (root.current) root.current.visible = d <= 420 && !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    if (!m || d > 420) return;
    const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3]!;
      const k = x / 5.2;
      p.setZ(i, Math.sin(x * 1.4 - t * 7.5) * 0.32 * k + Math.sin(x * 2.7 - t * 11) * 0.1 * k);
      p.setY(i, base[i * 3 + 1]! * (1 - k * 0.55) - k * k * 0.25);
    }
    p.needsUpdate = true;
  });
  return (
    <group ref={root} position={[WIND_CLIFF.x - 6, y, WIND_CLIFF.z - 12]} rotation={[0, 0.6, 0]}>
      <mesh geometry={poleGeo} position={[0, 5, 0]}>
        <meshLambertMaterial color="#7a5a3a" />
      </mesh>
      <mesh ref={flag} geometry={flagGeo} position={[0.05, 9.3, 0]}>
        <meshLambertMaterial color="#d8a33c" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** ?isle=beach (etc.): hop to a look spot once, a moment after the Field loads. Debug / preview only. */
let isleHopDone = false;
function useIsleHop() {
  useEffect(() => {
    if (isleHopDone || typeof window === "undefined") return;
    const name = new URLSearchParams(window.location.search).get("isle");
    const spot = name ? ISLE_SPOTS[name] : undefined;
    if (!spot) return;
    const id = window.setTimeout(() => {
      isleHopDone = true;
      live.warpTo = { x: spot.x, z: spot.z };
      live.yaw = spot.yaw;
      live.camYaw = spot.yaw;
    }, 1800);
    return () => window.clearTimeout(id);
  }, []);
}

/** Dev readout for perf checks: window.__isleStats = last frame's draw calls / triangles (flag mode only). */
function IslandStats() {
  const frames = useRef(0);
  useFrame(({ gl, camera, scene }) => {
    frames.current++;
    if (import.meta.env.DEV) (window as unknown as { __isleScene?: unknown }).__isleScene = { scene, camera, THREE, gl, live };
    (window as unknown as { __isleStats?: unknown }).__isleStats = {
      calls: gl.info.render.calls,
      tris: gl.info.render.triangles,
      frames: frames.current,
      cam: [Math.round(camera.position.x), Math.round(camera.position.y), Math.round(camera.position.z)],
    };
  });
  return null;
}

export function IslandArt() {
  useIsleHop();
  return (
    <>
      <IslandOcean />
      <WorldEdgeArt />
      <CoastArt />
      <IslandPines />
      <IslandTallGrass />
      <WindCliffPennant />
      <WindWorkshop />
      <ValleyMarks />
      <IslandRockArt />
      <VolcanoArt />
      <VolcanoPolish />
      <WeatherFx />
      <WeatherZones />
      <MarshPuddles />
      <Waystones />
      <RegionFoes />
      <DuskspireCastle />
      <AlderhavenVillage />
      <IslandStats />
    </>
  );
}
