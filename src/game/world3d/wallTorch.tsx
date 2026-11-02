import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TorchPool, glowTex } from "./torchPool";

/**
 * Run 174 (Payton: "Fire Temple torches look like a dark stick with an orange ball"): a real wall torch.
 * An iron wall plate with a curled bracket and collar holding a tapered wooden handle, an iron cup with prongs and
 * glowing pitch, and a flickering layered flame (one camera-facing quad with a tiny shader: orange tongues round a
 * yellow-white core that sway and lick upward). Light stays fake and cheap for iPad: the floor pool and halo from
 * TorchPool plus a soft warm wash on the wall behind, all flickering together. No real lights.
 * Draws per torch: iron (merged), wood, pitch, flame, wall wash + the pool and halo.
 * Local frame: the cup sits at the group origin, +x points into the room, the wall face is at x = -WALL_GAP.
 */
export const WALL_GAP = 0.36;

type Geos = { iron: THREE.BufferGeometry; wood: THREE.BufferGeometry; pitch: THREE.BufferGeometry; flame: THREE.BufferGeometry; wash: THREE.BufferGeometry };
let geos: Geos | null = null;
const LEAN = -0.2; // the handle and cup lean out from the wall (top toward the room)

function lathe(pts: [number, number][], seg: number) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}
function tube(pts: [number, number, number][], r: number, seg = 16) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6, false);
}
function place(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const o = g.index ? g.toNonIndexed() : g;
  o.deleteAttribute("uv");
  o.applyMatrix4(m);
  return o;
}
function buildGeos(): Geos {
  const lean = new THREE.Matrix4().makeRotationZ(LEAN);
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));
  const iron: THREE.BufferGeometry[] = [];
  // wall plate: a rounded shield-like disc flat on the wall, its axis along +x
  iron.push(place(lathe([[0.001, 0.03], [0.07, 0.028], [0.11, 0.016], [0.125, 0.0], [0.001, 0.0]], 14), at(-WALL_GAP, -0.22, 0, 0, 0, -Math.PI / 2)));
  // the plate's centre boss
  iron.push(place(lathe([[0.001, 0.03], [0.022, 0.024], [0.03, 0.0]], 10), at(-WALL_GAP + 0.03, -0.22, 0, 0, 0, -Math.PI / 2)));
  // collar ring round the handle (leans with it)
  iron.push(place(new THREE.TorusGeometry(0.052, 0.013, 6, 18), at(0, -0.17, 0, Math.PI / 2, 0, 0).premultiply(lean)));
  // arm: out from the plate to the collar, plus a curled scroll underneath
  const collar = new THREE.Vector3(-0.052, -0.17, 0).applyMatrix4(lean);
  iron.push(place(tube([[-WALL_GAP + 0.02, -0.2, 0], [-0.2, -0.19, 0], [collar.x, collar.y, 0]], 0.016, 10), new THREE.Matrix4()));
  const low = new THREE.Vector3(-0.045, -0.36, 0).applyMatrix4(lean);
  iron.push(place(tube([[-WALL_GAP + 0.02, -0.28, 0], [-0.24, -0.42, 0], [-0.13, -0.47, 0], [low.x, low.y, 0], [low.x + 0.01, low.y + 0.07, 0]], 0.013, 20), new THREE.Matrix4()));
  iron.push(place(new THREE.TorusGeometry(0.045, 0.011, 6, 16), at(0, -0.36, 0, Math.PI / 2, 0, 0).premultiply(lean)));
  // the cup: a flared iron bowl with a rolled rim and four prongs
  iron.push(place(lathe([[0.03, -0.1], [0.05, -0.07], [0.075, -0.02], [0.093, 0.035], [0.1, 0.06], [0.09, 0.062], [0.082, 0.03], [0.065, -0.02]], 16), lean.clone()));
  iron.push(place(new THREE.TorusGeometry(0.098, 0.011, 6, 20), at(0, 0.062, 0, Math.PI / 2, 0, 0).premultiply(lean)));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    iron.push(place(lathe([[0.012, 0], [0.008, 0.05], [0.001, 0.085]], 6), at(Math.cos(a) * 0.098, 0.06, Math.sin(a) * 0.098, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35).premultiply(lean)));
  }
  // wood: a tapered handle, thick under the cup, thinner and rounded at the foot, with a carved grip groove
  const wood = place(
    lathe([[0.001, -0.62], [0.02, -0.615], [0.027, -0.6], [0.03, -0.5], [0.026, -0.47], [0.032, -0.44], [0.036, -0.3], [0.042, -0.18], [0.047, -0.09], [0.04, -0.08], [0.001, -0.08]], 10),
    lean.clone(),
  );
  // pitch: the glowing wrapped head inside the cup
  const pitch = place(lathe([[0.001, 0.07], [0.04, 0.066], [0.07, 0.05], [0.085, 0.03], [0.07, -0.01], [0.001, -0.01]], 12), lean.clone());
  const flame = new THREE.PlaneGeometry(0.5, 0.68, 1, 1);
  flame.translate(0, 0.32, 0);
  const wash = new THREE.PlaneGeometry(1.7, 2.1);
  return { iron: mergeGeometries(iron, false)!, wood, pitch, flame, wash };
}

let mats: { iron: THREE.Material; wood: THREE.Material; pitch: THREE.MeshLambertMaterial; flame: THREE.ShaderMaterial; wash: THREE.MeshBasicMaterial } | null = null;
const uTime = { value: 0 };
function buildMats() {
  const flame = new THREE.ShaderMaterial({
    uniforms: { uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec3 w = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vSeed = fract(sin(dot(w.xz, vec2(12.9898, 78.233))) * 43758.5453) * 40.0;
        float s = 1.0 + 0.09 * sin(uTime * 9.0 + vSeed) + 0.05 * sin(uTime * 15.7 + vSeed * 1.7);
        vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.xy += vec2(position.x * (1.0 - 0.04 * (s - 1.0)), position.y * s);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float y = vUv.y;
        float t = uTime + vSeed;
        float x = (vUv.x - 0.5) * 2.0;
        x += (sin(y * 7.0 - t * 8.0) * 0.11 + sin(y * 15.0 - t * 13.0) * 0.05) * y;
        float r = 1.25 * pow(clamp(y * 3.2, 0.0, 1.0), 0.45) * pow(clamp(1.0 - y, 0.0, 1.0), 1.15);
        float d = abs(x) / max(r, 0.001);
        float tip = 0.86 + 0.14 * sin(t * 6.3 + x * 4.0);
        float outer = (1.0 - smoothstep(0.55, 1.0, d)) * smoothstep(0.0, 0.07, y) * (1.0 - smoothstep(0.72 * tip, tip, y));
        float mid = (1.0 - smoothstep(0.3, 0.75, d)) * (1.0 - smoothstep(0.35, 0.8, y));
        float core = (1.0 - smoothstep(0.1, 0.45, d)) * (1.0 - smoothstep(0.18, 0.5, y));
        vec3 col = vec3(0.86, 0.2, 0.04);
        col = mix(col, vec3(1.0, 0.56, 0.12), mid);
        col = mix(col, vec3(1.0, 0.93, 0.62), core);
        float a = outer * (0.7 + 0.3 * mid);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  return {
    iron: new THREE.MeshLambertMaterial({ color: "#6a625a", emissive: "#5a2a10", emissiveIntensity: 0.45 }), // the flame lights it
    wood: new THREE.MeshLambertMaterial({ color: "#8a5a34", emissive: "#4a200a", emissiveIntensity: 0.4 }),
    pitch: new THREE.MeshLambertMaterial({ color: "#3a1a0c", emissive: "#ff5a14", emissiveIntensity: 0.9 }),
    flame,
    wash: new THREE.MeshBasicMaterial({ map: glowTex(), color: "#ff9a48", transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  };
}

/** A wall torch whose cup is at (x, y, z); `inward` is +1 or -1, the x direction into the room (the wall is behind). */
export function WallTorch({ x, y = 3.4, z, inward, color }: { x: number; y?: number; z: number; inward: number; color: string }) {
  geos ??= buildGeos();
  mats ??= buildMats();
  const g = geos;
  const m = mats;
  const last = useRef(-1);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (last.current === t) return;
    last.current = t;
    uTime.value = t;
    m.wash.opacity = 0.26 + Math.sin(t * 7.3) * 0.03 + Math.sin(t * 13.1) * 0.02;
    m.pitch.emissiveIntensity = 0.85 + Math.sin(t * 11.0) * 0.12;
  });
  return (
    <group position={[x, y, z]} name="dungeonTorch">
      <group rotation={[0, inward > 0 ? 0 : Math.PI, 0]}>
        <mesh geometry={g.iron} material={m.iron} castShadow />
        <mesh geometry={g.wood} material={m.wood} castShadow />
        <mesh geometry={g.pitch} material={m.pitch} />
        <mesh geometry={g.wash} material={m.wash} position={[-WALL_GAP + 0.03, 0.25, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={2} />
        <mesh geometry={g.flame} material={m.flame} position={[Math.sin(-LEAN) * 0.06, 0.05, 0]} renderOrder={5} frustumCulled={false} />
      </group>
      <TorchPool wx={x} wy={y} wz={z} inward={inward} color={color} />
    </group>
  );
}
