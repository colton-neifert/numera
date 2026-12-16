import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { playClip } from "../audio";
import { wearState, type BreakKind } from "../weaponWear";

/**
 * Run 488 SHARDS (Kal weapons wishlist 3): when a sword breaks it shatters into blue glass shards that burst out,
 * spin, glint and fall, then fade. Each shard is a small thin faceted octahedron (a 3D sliver, not a flat triangle)
 * with pale cyan-white edges; per-shard brightness flickers as it spins so it glints. A short white flash and a few
 * sparkles at the break point. Two instanced meshes and plain materials, no custom shaders (iPad-safe), plus the
 * cartoony glass-shatter clip sword-shatter. Shards close to the camera are capped in screen size.
 */
type Shard = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number; sx: number; sy: number; sz: number;
  ph: number; t: number; ground: number;
  /** Run 502 SHARDS_ALL: glass (swords), wood or metal (shields) */
  kind: BreakKind;
};
const shards: Shard[] = [];
const N = 20;
const LIFE = 1.5;
/** world half-size cap (m) */
const MAX_HALF = 0.11;
/** biggest a shard may look: share of the distance from the camera (about 9% of the view height) */
const SCREEN_CAP = 0.045;
const FLASH_S = 0.4;
const SPARKS = 7;
export const shardStats = { bursts: 0 };
const flash = { t: 99, x: 0, y: 0, z: 0, seed: 0 };
if (typeof window !== "undefined") (window as unknown as { __shards?: unknown }).__shards = { shards, shardStats, flash };

export function burstShards(x: number, y: number, z: number, kind: BreakKind = "glass") {
  const ground = heightAt(x, z);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.random() * 0.3;
    const sp = 1.2 + Math.random() * 1.7;
    shards.push({
      x, y, z,
      vx: Math.cos(a) * sp, vy: 2.2 + Math.random() * 2.4, vz: Math.sin(a) * sp,
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
      sx: 0.04 + Math.random() * 0.025, sy: 0.075 + Math.random() * 0.035, sz: 0.03 + Math.random() * 0.012,
      ph: Math.random() * 6, t: 0, ground, kind,
    });
  }
  while (shards.length > N * 2) shards.shift();
  flash.t = 0; flash.x = x; flash.y = y; flash.z = z; flash.seed = Math.random() * 6;
  shardStats.bursts++;
  // Run 502 (Kal): EVERY break, swords and shields, is a glass shatter with the same sword-shatter clip.
  playClip("sword-shatter", 0.85, { rate: 0.97 + Math.random() * 0.06 });
}

/**
 * Run 502 (Kal): every break shatters like glass, so shields keep the Run 488 blue glass look and glint, with only a
 * slight colour hint of the material: wood a touch warmer (teal-blue), metal a touch cooler and paler (steel blue).
 */
const GLASS: [THREE.Color, THREE.Color, THREE.Color] = [new THREE.Color("#1f78f0"), new THREE.Color("#bfeeff"), new THREE.Color("#bfeeff")];
function hint(tint: string, k: number): [THREE.Color, THREE.Color, THREE.Color] {
  const t = new THREE.Color(tint);
  return [GLASS[0].clone().lerp(t, k), GLASS[1].clone().lerp(t, k * 0.6), GLASS[2].clone().lerp(t, k * 0.6)];
}
const KIND_COLS: Record<BreakKind, [THREE.Color, THREE.Color, THREE.Color]> = {
  glass: GLASS,
  wood: hint("#c8843a", 0.3),
  metal: hint("#aeb8c4", 0.35),
};

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const _c = new THREE.Color(), _deep = new THREE.Color("#1f78f0"), _pale = new THREE.Color("#bfeeff"), _white = new THREE.Color("#ffffff");

/** unit octahedron stretched into a thin sliver: 8 triangular faces, reads as a 3D piece of glass */
function sliver() {
  return new THREE.OctahedronGeometry(1, 0);
}

export function BreakShards() {
  const camera = useThree((s) => s.camera);
  const geo = useMemo(() => sliver(), []);
  const edgeGeo = useMemo(() => sliver(), []);
  const rimGeo = useMemo(() => sliver(), []);
  const mat = useMemo(
    () => new THREE.MeshPhongMaterial({ color: "#ffffff", emissive: "#1f6fd0", emissiveIntensity: 0.55, specular: "#ffffff", shininess: 160, transparent: true, opacity: 0.72, flatShading: true, side: THREE.DoubleSide, depthWrite: false }),
    [],
  );
  const edgeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: 0.9, depthWrite: false }), []);
  const rimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.BackSide, transparent: true, opacity: 0.85, depthWrite: false }), []);
  const flashMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const sparkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#eafcff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const sparkGeo = useMemo(() => new THREE.OctahedronGeometry(1, 0), []);
  const inst = useRef<THREE.InstancedMesh>(null);
  const edges = useRef<THREE.InstancedMesh>(null);
  const rim = useRef<THREE.InstancedMesh>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.InstancedMesh>(null);
  const seen = useRef<unknown>(null);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    const b = wearState.brokeAt;
    if (b && b !== seen.current) {
      seen.current = b;
      const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
      burstShards(live.x + fx * 0.55, live.y + 1.15, live.z + fz * 0.55, b.kind ?? "glass");
    }
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]!;
      s.t += dt;
      s.vy -= 11 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += dt * 9; s.ry += dt * 7;
      const gy = Math.max(s.ground, heightAt(s.x, s.z));
      if (s.y < gy + 0.04) { s.y = gy + 0.04; s.vy = 0; s.vx *= 0.6; s.vz *= 0.6; }
      if (s.t > LIFE) shards.splice(i, 1);
    }
    flash.t += dt;
    const m = inst.current, em = edges.current, rm = rim.current;
    if (!m || !em || !rm) return;
    for (let i = 0; i < N * 2; i++) {
      const s = shards[i];
      if (!s) {
        _m.compose(_p.set(0, -999, 0), _q.identity(), _s.setScalar(0.0001));
        m.setMatrixAt(i, _m); em.setMatrixAt(i, _m); rm.setMatrixAt(i, _m);
        continue;
      }
      const fade = Math.min(1, (LIFE - s.t) / 0.4);
      // screen-size cap: a shard near the camera shrinks so it never fills the view
      const dist = camera.position.distanceTo(_p.set(s.x, s.y, s.z));
      const cap = Math.min(1, (SCREEN_CAP * Math.max(0.3, dist)) / MAX_HALF);
      _m.compose(_p.set(s.x, s.y, s.z), _q.setFromEuler(_e.set(s.rx, s.ry, s.rz)), _s.set(s.sx * fade * cap, s.sy * fade * cap, s.sz * fade * cap));
      m.setMatrixAt(i, _m);
      _m.compose(_p.set(s.x, s.y, s.z), _q, _s.set(s.sx * fade * cap * 1.04, s.sy * fade * cap * 1.04, s.sz * fade * cap * 1.04));
      em.setMatrixAt(i, _m);
      _m.compose(_p.set(s.x, s.y, s.z), _q, _s.set(s.sx * fade * cap * 1.22 + 0.004, s.sy * fade * cap * 1.12 + 0.004, s.sz * fade * cap * 1.3 + 0.004));
      rm.setMatrixAt(i, _m);
      // glint: brightness flickers as the shard spins
      const g = Math.pow(Math.max(0, Math.sin(s.t * 17 + s.ph + s.ry * 1.3)), 6);
      const kc = KIND_COLS[s.kind ?? "glass"];
      // wood splinters are matte: less glint flicker than glass or metal
      _c.copy(kc[0]).lerp(kc[1], 0.1 + 0.9 * g);
      m.setColorAt(i, _c);
      _c.copy(kc[2]).lerp(_white, g);
      em.setColorAt(i, _c);
      _c.copy(kc[2]).lerp(_white, 0.3 + 0.7 * g);
      rm.setColorAt(i, _c);
    }
    m.count = em.count = rm.count = N * 2;
    m.instanceMatrix.needsUpdate = em.instanceMatrix.needsUpdate = rm.instanceMatrix.needsUpdate = true;
    if (rm.instanceColor) rm.instanceColor.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (em.instanceColor) em.instanceColor.needsUpdate = true;
    m.visible = em.visible = rm.visible = shards.length > 0;

    // brief white flash + sparkles at the break point
    const f = flashRef.current, sp = sparks.current;
    const on = flash.t < FLASH_S;
    if (f) {
      f.visible = on;
      if (on) {
        const u = flash.t / FLASH_S;
        f.position.set(flash.x, flash.y, flash.z);
        f.quaternion.copy(camera.quaternion);
        f.scale.setScalar(0.1 + 0.16 * u);
        flashMat.opacity = 0.95 * (1 - u) * (1 - u);
      }
    }
    if (sp) {
      sp.visible = on;
      if (on) {
        const u = flash.t / FLASH_S;
        for (let i = 0; i < SPARKS; i++) {
          const a = flash.seed + (i / SPARKS) * Math.PI * 2;
          const r = 0.1 + 0.45 * u;
          _m.compose(_p.set(flash.x + Math.cos(a) * r, flash.y + Math.sin(a * 1.7) * r * 0.8 + 0.1 * u, flash.z + Math.sin(a) * r), _q.setFromEuler(_e.set(a, a * 0.5, 0)), _s.setScalar(0.035 * (1 - u) + 0.005));
          sp.setMatrixAt(i, _m);
        }
        sp.instanceMatrix.needsUpdate = true;
        sparkMat.opacity = 1 - u;
      }
    }
  });
  return (
    <group>
      <instancedMesh ref={inst} args={[geo, mat, N * 2]} frustumCulled={false} />
      <instancedMesh ref={rim} args={[rimGeo, rimMat, N * 2]} frustumCulled={false} />
      <instancedMesh ref={edges} args={[edgeGeo, edgeMat, N * 2]} frustumCulled={false} />
      <mesh ref={flashRef} visible={false} frustumCulled={false} material={flashMat}>
        <circleGeometry args={[1, 16]} />
      </mesh>
      <instancedMesh ref={sparks} args={[sparkGeo, sparkMat, SPARKS]} frustumCulled={false} visible={false} />
    </group>
  );
}
