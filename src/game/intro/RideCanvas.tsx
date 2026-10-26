import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { N64Hero, N64Horse } from "../world3d/actors";
import { live } from "../world3d/live";
import { introMood } from "./mood";
import { KEEP_Z, MOAT_IN, heightAt } from "../world3d/field";
import { MeadowKeep } from "../world3d/meadowArt";

const _look = new THREE.Vector3();
const _cam = new THREE.Vector3();

export function RideCanvas() {
  useEffect(() => {
    live.mounted = true;
    live.speed = 11;
    introMood.rideFade = 0;
    return () => {
      live.mounted = false;
      live.speed = 0;
      introMood.rideFade = 0;
    };
  }, []);
  return (
    <Canvas
      className="absolute inset-0 h-full w-full"
      camera={{ position: [8, 4.2, 14], fov: 42, near: 0.3, far: 2400 }}
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
    >
      <RideScene />
    </Canvas>
  );
}

/** Run 153 TITLE_FIELD (Payton): the dusk ride now crosses Oakstead Field at sunset: wide rolling grass, the field's
 * tree line all round, and the real castle (the game's own MeadowKeep) on its low hill in the distance. The title is a
 * set, so the ground is its own gentle roll and the castle stands far enough back to read as distant. */
const RIDE_Z = 0;
const CASTLE = { x: 14, z: 150, top: 7.5 };
const GROUND = { x: 0, z: 90, w: 420, d: 360 };

function hill(x: number, z: number) {
  const d = Math.hypot(x - CASTLE.x, z - CASTLE.z);
  if (d >= 70) return 0;
  if (d <= 38) return CASTLE.top;
  const u = 1 - (d - 38) / 32;
  return u * u * (3 - 2 * u) * CASTLE.top;
}
export function titleGround(x: number, z: number) {
  return Math.sin(x * 0.021) * 0.9 + Math.cos(z * 0.017 + 0.6) * 1.1 + Math.sin(x * 0.05 + z * 0.04) * 0.35 + hill(x, z);
}

function FieldGround() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(GROUND.w, GROUND.d, 120, 100).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const a = new THREE.Color("#5a8a34");
    const b = new THREE.Color("#9ab040");
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = GROUND.x + p.getX(i);
      const z = GROUND.z + p.getZ(i);
      p.setX(i, x);
      p.setZ(i, z);
      p.setY(i, titleGround(x, z));
      const n = Math.sin(x * 0.13) * Math.cos(z * 0.11) * 0.5 + 0.5;
      c.copy(a).lerp(b, n * 0.75);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}

function FieldGrass() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const N = 2600;
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    let s0 = 77;
    const rnd = () => ((s0 = (s0 * 16807) % 2147483647) - 1) / 2147483646;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const x = (rnd() - 0.5) * 110;
      const z = RIDE_Z - 26 + rnd() * 56;
      const h = 0.3 + rnd() * 0.5;
      q.setFromEuler(e.set((rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4));
      m.compose(new THREE.Vector3(x, titleGround(x, z) + h * 0.45, z), q, new THREE.Vector3(0.12, h, 0.12));
      im.setMatrixAt(i, m);
      im.setColorAt(i, col.setHSL(0.2 + rnd() * 0.07, 0.6, 0.36 + rnd() * 0.16));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]}>
      <coneGeometry args={[1, 1, 3]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

/** The field's tree line: a far ring of pines and oaks round the whole field (the same ring the game walls it with). */
function TreeLine() {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const trees = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = [];
    let s0 = 9;
    const rnd = () => ((s0 = (s0 * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * Math.PI * 2;
      const r = 178 + rnd() * 18;
      out.push({ x: Math.cos(a) * r * 1.15, z: 80 + Math.sin(a) * r, s: 1.4 + rnd() * 0.9 });
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    trees.forEach((t, i) => {
      const y = titleGround(t.x, t.z);
      m.compose(new THREE.Vector3(t.x, y + 2 * t.s, t.z), q, new THREE.Vector3(t.s, t.s * 1.6, t.s));
      trunk.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(t.x, y + 8 * t.s, t.z), q, new THREE.Vector3(t.s * 2.6, t.s * 6.5, t.s * 2.6));
      crown.current?.setMatrixAt(i, m);
    });
    for (const im of [trunk.current, crown.current]) {
      if (!im) continue;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }, [trees]);
  return (
    <group>
      <instancedMesh ref={trunk} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.3, 0.45, 2.8, 6]} />
        <meshLambertMaterial color="#4a3222" />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[1, 2.2, 7]} />
        <meshLambertMaterial color="#2c4a2a" />
      </instancedMesh>
    </group>
  );
}

/** A painted sunset dome: ember gold on the horizon, rose, then dusk violet overhead, and a low sun behind the castle. */
const SUN_DIR = new THREE.Vector3(-0.36, 0.035, 1).normalize();
function SunsetSky() {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1600, 48, 24);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const stops = [
      [-0.2, new THREE.Color("#c87050")],
      [0, new THREE.Color("#ffb060")],
      [0.06, new THREE.Color("#ff9a62")],
      [0.18, new THREE.Color("#e8788a")],
      [0.4, new THREE.Color("#8a5a9a")],
      [1, new THREE.Color("#3a2c62")],
    ] as const;
    const c = new THREE.Color();
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
      const h = v.y;
      let k = 0;
      while (k < stops.length - 2 && h > stops[k + 1]![0]) k++;
      const [h0, c0] = stops[k]!;
      const [h1, c1] = stops[k + 1]!;
      c.copy(c0).lerp(c1, Math.min(1, Math.max(0, (h - h0) / (h1 - h0))));
      // Glow round the sun.
      const near = Math.max(0, v.dot(SUN_DIR));
      c.lerp(new THREE.Color("#ffd890"), Math.pow(near, 18) * 0.85);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <mesh geometry={geo} renderOrder={-10}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={SUN_DIR.clone().multiplyScalar(1500)} onUpdate={(m) => m.lookAt(0, 0, 0)}>
        <circleGeometry args={[46, 32]} />
        <meshBasicMaterial color="#fff0c0" fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function RideScene() {
  const hero = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const shot = useRef(0);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const loop = 52;
    const u = (t * 6.2) % loop;
    const x = u - 26;
    const z = RIDE_Z + Math.sin(t * 0.38) * 4.8;
    const yaw = -Math.PI / 2 + Math.cos(t * 0.38) * 0.18;
    const y = titleGround(x, z);
    live.x = x;
    live.z = z;
    live.y = y;
    live.yaw = yaw;
    live.speed = 12;
    live.mounted = true;
    if (hero.current) {
      hero.current.position.set(x, y, z);
      hero.current.rotation.y = yaw;
    }
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const beat = 5.4;
    const local = t % beat;
    const next = Math.floor(t / beat) % 4;
    if (next !== shot.current && local < 0.05) shot.current = next;
    let fade = 0;
    if (local < 0.7) fade = 1 - local / 0.7;
    else if (local > beat - 0.7) fade = (local - (beat - 0.7)) / 0.7;
    introMood.rideFade = Math.min(1, Math.max(0, fade));
    const s = shot.current;
    // Cameras sit south of the ride (-z) and look north (+z): the castle and the sunset are always behind him.
    if (s === 0) {
      _cam.set(x + fx * 4, y + 1.6, z - 11);
      _look.set(x, y + 2.6, z + 10);
    } else if (s === 1) {
      _cam.set(x, y + 2.2, z - 13);
      _look.set(x, y + 3.2, z + 12);
    } else if (s === 2) {
      _cam.set(x - fx * 6, y + 1.9, z - 8);
      _look.set(x + fx * 1.5, y + 2.8, z + 14);
    } else {
      _cam.set(x - fx * 4, y + 7.5, z - 24);
      _look.set(x + fx * 4, y + 3, z + 30);
    }
    camera.position.set(_cam.x, Math.max(_cam.y, titleGround(_cam.x, _cam.z) + 1.2), _cam.z);
    camera.lookAt(_look);
  });
  const ky = heightAt(0, KEEP_Z);
  return (
    <>
      {/* Sunset over Oakstead Field: the sun low in the north-west behind the castle, warm light across the grass. */}
      <color attach="background" args={["#f0a070"]} />
      <fog attach="fog" args={["#f0a07a", 110, 460]} />
      <SunsetSky />
      <hemisphereLight args={["#ffcc98", "#3a3424", 0.75]} />
      <ambientLight intensity={0.2} color="#ffc8a0" />
      <directionalLight
        position={[-50, 16, 70]}
        intensity={1.7}
        color="#ffa860"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={160}
        shadow-camera-near={1}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.001}
      />
      <FieldGround />
      <FieldGrass />
      <TreeLine />
      {/* The game's own castle, lifted off its overworld hill onto this one. */}
      <group position={[CASTLE.x, CASTLE.top - ky + 0.1, CASTLE.z - KEEP_Z]}>
        <MeadowKeep />
        <mesh position={[0, ky - 0.25, KEEP_Z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[MOAT_IN, MOAT_IN + 5, 48]} />
          <meshLambertMaterial color="#e0a888" emissive="#6a4048" emissiveIntensity={0.35} />
        </mesh>
      </group>
      <N64Horse x={0} z={RIDE_Z} />
      <group ref={hero}>
        <N64Hero />
      </group>
    </>
  );
}
