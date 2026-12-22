import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { VX, VZ } from "./village";
import { sfx } from "../audio";
import { LushWaterClock } from "./lush/water";
import { RockFootClock } from "./lush/rockFoot";
import { atmo } from "./lush/atmo";
import { sparkBurst, sparkAlpha, starScale, SPARK_ARC_GRAVITY, type SparkStyle } from "./sparkLook";
import { WaterFxPools, HeroWaterFx } from "./waterFx";
import { AmbientLife } from "./ambientLife";
import { useDisposable } from "./useDisposable";
import { sparkSpots, sparkleListers, type SparklePoint } from "./sparkSpotsRegistry";
import { SlamRings } from "./slamRing";

export function WorldPolish({ worldId: _worldId }: { worldId: string }) {
  const hi = live.quality === "high";
  return (
    <group>
      <LushWaterClock />
      {hi ? <GroundCracks /> : null}
      {hi ? <RockFootClock /> : null}
      <DustPuffs />
      <WaterRipples />
      <WaterFxPools />
      <HeroWaterFx />
      <AmbientLife />
      <HitSparks />
      <SlamRings />
      <HopperPoof />
      <PickupSparkles />
    </group>
  );
}

/** Run 158 BOMB_DISC (Payton: a flat spoked disc left on the grass after a bomb): the scorch mark now fades out in
 *  1.6 s instead of lingering for 8. */
const CRACK_LIFE = 1.6;
function GroundCracks() {
  const [, bump] = useState(0);
  const n = useRef(0);
  const fade = useRef(0);
  useFrame((_, dt) => {
    for (const c of live.cracks) c.t += dt;
    const next = live.cracks.filter((c) => c.t < CRACK_LIFE);
    if (next.length !== live.cracks.length) live.cracks = next;
    fade.current += dt;
    if (live.cracks.length !== n.current || (live.cracks.length && fade.current > 0.05)) {
      n.current = live.cracks.length;
      fade.current = 0;
      bump((x) => x + 1);
    }
  });
  return (
    <group>
      {live.cracks.map((c, i) => {
        const a = Math.max(0, 1 - c.t / CRACK_LIFE);
        const y = heightAt(c.x, c.z) + 0.028;
        return (
          <group key={`${c.x}-${c.z}-${i}`} position={[c.x, y, c.z]}>
            <mesh rotation={[-Math.PI / 2, 0, c.spin]}>
              <circleGeometry args={[0.58, 8]} />
              <meshBasicMaterial color="#3a3228" transparent opacity={0.5 * a} depthWrite={false} />
            </mesh>
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} rotation={[-Math.PI / 2, 0, c.spin + (k * Math.PI) / 5]} position={[0, 0.005, 0]}>
                <planeGeometry args={[1.2 - k * 0.08, 0.05]} />
                <meshBasicMaterial color="#1a1410" transparent opacity={0.75 * a} depthWrite={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function DustPuffs() {
  const [, bump] = useState(0);
  const n = useRef(0);
  useFrame((_, dt) => {
    for (const p of live.puffs) {
      p.t += dt;
      p.y += dt * (p.wet ? 1.15 : 0.55);
      p.s += dt * (p.wet ? 1.6 : 0.9);
    }
    if (live.puffs.some((p) => p.t > 0.55)) live.puffs = live.puffs.filter((p) => p.t < 0.55);
    if (live.puffs.length !== n.current) {
      n.current = live.puffs.length;
      bump((x) => x + 1);
    }
  });
  return (
    <group>
      {live.puffs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} scale={p.s}>
          <sphereGeometry args={[0.16, 6, 5]} />
          <meshBasicMaterial color={p.wet ? "#f4fbff" : "#b89a68"} transparent opacity={Math.max(0, (p.wet ? 0.72 : 0.42) * (1 - p.t / 0.55))} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

type HitSpark = { x: number; y: number; z: number; t: number; vx: number; vy: number; vz: number; life?: number; kind?: 0 | 1 | 2 | 3; len?: number; w?: number; b?: number };

const SPARK_POOL = 320; // Run 499: metal-shield bursts are 34 streaks; NUM-111: heavy bursts are 48 streaks + a star
const SPARK_STREAK_LIFE = 0.34;
const SPARK_FLASH_LIFE = 0.13;
const SPARK_RAY_LIFE = 0.12;
const SPARK_GRAVITY = 7;
/** Pool slots: fixed objects reused round-robin, so a hit never allocates. */
const sparkPool: HitSpark[] = Array.from({ length: SPARK_POOL }, () => ({ x: 0, y: 0, z: 0, t: 9, vx: 0, vy: 0, vz: 0, life: 0.3, kind: 0, len: 0.3, w: 1, b: 1 }));
let sparkNext = 0;

function takeSpark(): HitSpark {
  // Prefer a dead slot; otherwise reuse the one furthest through its life.
  for (let k = 0; k < SPARK_POOL; k++) {
    const i = (sparkNext + k) % SPARK_POOL;
    const s = sparkPool[i]!;
    if (s.t >= (s.life ?? 0.32)) {
      sparkNext = (i + 1) % SPARK_POOL;
      return s;
    }
  }
  let best = sparkPool[0]!;
  for (const s of sparkPool) if (s.t / (s.life ?? 0.32) > best.t / (best.life ?? 0.32)) best = s;
  return best;
}

/**
 * Run 423 HIT_SPARKS (Payton: "hitting somebody with a sword looks like nothing. It just blinks red... I want it to be
 * like a spark... yellow sparks every time you hit it, like they're metal or something.").
 * Two pooled InstancedMeshes with additive blending: thin tapered streaks stretched along their flight, and a
 * white-yellow 4-point flash at the contact point. Per-spark fade uses instanceColor (additive: darker = fainter).
 * Streaks fly mostly away from the hero, with a little gravity, and fade in ~0.3-0.38 s.
 */
function streakGeo() {
  // Run 499 SIMPLE_SPARKS: one thin quad along +Y (tail -0.5, head +0.5), turned to face the camera each frame.
  // A single flat streak, not crossed quads, so it never reads as a cross.
  // NUM-111: tapered: a pointed tail (-Y) widening to the glowing head (+Y, the flight direction).
  const g = new THREE.BufferGeometry();
  const tail = 0.06, head = 0.5;
  g.setAttribute("position", new THREE.Float32BufferAttribute([
    -tail, -0.5, 0, tail, -0.5, 0, head, 0.5, 0,
    -tail, -0.5, 0, head, 0.5, 0, -head, 0.5, 0,
  ], 3));
  return g;
}

/** NUM-111: a crisp 6-point impact star (camera-facing), added over a soft warm glow disc. */
function impactStarGeo() {
  const pts = 6;
  const pos: number[] = [];
  for (let i = 0; i < pts * 2; i++) {
    const a0 = (i / (pts * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (pts * 2)) * Math.PI * 2;
    const r0 = i % 2 === 0 ? 0.5 : 0.14;
    const r1 = (i + 1) % 2 === 0 ? 0.5 : 0.14;
    pos.push(0, 0, 0, Math.cos(a0) * r0, Math.sin(a0) * r0, 0, Math.cos(a1) * r1, Math.sin(a1) * r1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
function glowDiscGeo() {
  const seg = 14;
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    pos.push(0, 0, 0, Math.cos(a0) * 0.5, Math.sin(a0) * 0.5, 0, Math.cos(a1) * 0.5, Math.sin(a1) * 0.5, 0);
    col.push(1, 0.95, 0.8, 0.3, 0.18, 0.05, 0.3, 0.18, 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const _sparkUp = new THREE.Vector3(0, 1, 0);
const _sparkDir = new THREE.Vector3();
const _sparkSide = new THREE.Vector3();
const _sparkNorm = new THREE.Vector3();
const _sparkView = new THREE.Vector3();
const _sparkMat = new THREE.Matrix4();
const _sparkCol = new THREE.Color();

function HitSparks() {
  const streakMesh = useRef<THREE.InstancedMesh>(null);
  const starMesh = useRef<THREE.InstancedMesh>(null);
  const glowMesh = useRef<THREE.InstancedMesh>(null);
  const streak = useDisposable(() => streakGeo(), []);
  const star = useDisposable(() => impactStarGeo(), []);
  const glow = useDisposable(() => glowDiscGeo(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  // A fresh InstancedMesh draws all its instances at the origin until the first frame sets the count: start empty.
  useLayoutEffect(() => {
    if (streakMesh.current) streakMesh.current.count = 0;
    if (starMesh.current) starMesh.current.count = 0;
    if (glowMesh.current) glowMesh.current.count = 0;
  }, []);
  const mats = useMemo(
    () => ({
      streak: new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
      // NUM-111: bright golden-white impact star
      star: new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
      // NUM-111: soft warm glow behind the star (vertex colors: bright core, fading rim)
      glow: new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    }),
    [],
  );
  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    // Legacy pushes (secret-found twinkles) land in live.hitSparks: adopt them into the pool, no growth.
    if (live.hitSparks.length) {
      for (const o of live.hitSparks as HitSpark[]) {
        const s = takeSpark();
        s.x = o.x; s.y = o.y; s.z = o.z; s.t = o.t;
        s.vx = o.vx; s.vy = o.vy; s.vz = o.vz;
        s.life = 0.22; s.kind = 0; s.len = 0.36; s.w = 1.4; s.b = 1.2;
      }
      live.hitSparks.length = 0;
    }
    const sm = streakMesh.current;
    const tm = starMesh.current;
    const gm = glowMesh.current;
    let ns = 0;
    let nt = 0;
    for (const s of sparkPool) {
      const life = s.life ?? 0.32;
      if (s.t >= life) continue;
      s.t += dt;
      if (s.kind !== 1) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        // Run 499: sparks fly straight and fast; only wood chips (kind 3) fall.
        // NUM-111 (Kal: way sparkier and bigger): spark streaks now arc down with gravity too.
        if (s.kind === 3) s.vy -= dt * SPARK_GRAVITY;
        else s.vy -= dt * SPARK_ARC_GRAVITY;
        // air drag: fast sparks slow a little, like real hot flecks
        const drag = 1 - dt * 1.6;
        s.vx *= drag;
        s.vz *= drag;
      }
      const u = Math.min(1, s.t / life);
      if (s.kind === 1) {
        // NUM-111: crisp bright golden-white impact star at the contact point (+ a soft warm glow behind it)
        if (!tm || nt >= SPARK_POOL) continue;
        const sc = (s.len ?? 1) * starScale(u);
        dummy.position.set(s.x, s.y, s.z);
        dummy.quaternion.copy(camera.quaternion);
        dummy.rotateZ(s.w ?? 0);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        tm.setMatrixAt(nt, dummy.matrix);
        const a = (s.b ?? 1) * (u < 0.6 ? 1 : (1 - u) / 0.4);
        _sparkCol.setRGB(1.0 * a, 0.97 * a, 0.86 * a);
        tm.setColorAt(nt, _sparkCol);
        if (gm) {
          dummy.scale.set(sc * 1.9, sc * 1.9, 1);
          dummy.updateMatrix();
          gm.setMatrixAt(nt, dummy.matrix);
          _sparkCol.setRGB(0.9 * a, 0.62 * a, 0.28 * a);
          gm.setColorAt(nt, _sparkCol);
        }
        nt++;
        continue;
      }
      {
        if (!sm || ns >= SPARK_POOL) continue;
        _sparkDir.set(s.vx, s.vy, s.vz);
        const spd = _sparkDir.length();
        if (spd > 1e-4) _sparkDir.multiplyScalar(1 / spd);
        else _sparkDir.copy(_sparkUp);
        dummy.position.set(s.x, s.y, s.z);
        if (s.kind === 3) {
          // wood chips: same camera-facing flat quad
          _sparkView.copy(camera.position).sub(dummy.position);
          _sparkSide.crossVectors(_sparkDir, _sparkView);
          if (_sparkSide.lengthSq() < 1e-8) _sparkSide.set(1, 0, 0);
          _sparkSide.normalize();
          _sparkNorm.crossVectors(_sparkSide, _sparkDir).normalize();
          const len = (s.len ?? 0.3) * (0.55 + Math.min(1.1, spd * 0.13)) * (1 - u * 0.45);
          const w = (s.w ?? 1) * (1 - u * 0.6) * 0.06;
          _sparkMat.makeBasis(_sparkSide.multiplyScalar(w), _sparkDir.multiplyScalar(len), _sparkNorm);
          _sparkMat.setPosition(dummy.position);
          sm.setMatrixAt(ns, _sparkMat);
          const a = Math.pow(1 - u, 1.3);
          _sparkCol.setRGB(0.62 * a, 0.4 * a, 0.2 * a);
        } else {
          // Run 499 SIMPLE_SPARKS: tiny thin streak stretched along its velocity, flat side turned toward the camera.
          _sparkView.copy(camera.position).sub(dummy.position);
          _sparkSide.crossVectors(_sparkDir, _sparkView);
          if (_sparkSide.lengthSq() < 1e-8) _sparkSide.set(1, 0, 0);
          _sparkSide.normalize();
          _sparkNorm.crossVectors(_sparkSide, _sparkDir).normalize();
          const len = (s.len ?? 0.3) * (0.6 + Math.min(1.4, spd * 0.11));
          const w = (s.w ?? 1) * 0.05;
          _sparkMat.makeBasis(_sparkSide.multiplyScalar(w), _sparkDir.multiplyScalar(len), _sparkNorm);
          _sparkMat.setPosition(dummy.position);
          sm.setMatrixAt(ns, _sparkMat);
          // NUM-111: hotter golden-white, held bright, quick drop at the end
          const a = sparkAlpha(u) * (s.b ?? 1);
          _sparkCol.setRGB(1.0 * a, (0.9 - u * 0.2) * a, (0.68 - u * 0.3) * a);
        }
        sm.setColorAt(ns, _sparkCol);
        ns++;
      }
    }
    if (sm) {
      sm.count = ns;
      sm.instanceMatrix.needsUpdate = true;
      if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
      sm.visible = ns > 0;
    }
    for (const m of [tm, gm]) {
      if (!m) continue;
      m.count = nt;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.visible = nt > 0;
    }
  });
  return (
    <group userData={{ noCull: true }}>
      <instancedMesh
ref={streakMesh}
        args={[streak, mats.streak, SPARK_POOL]}
        frustumCulled={false}
        userData={{ noCull: true, noCamHit: true }}
        renderOrder={7}
      />
      <instancedMesh
        ref={glowMesh}
        args={[glow, mats.glow, SPARK_POOL]}
        frustumCulled={false}
        userData={{ noCull: true, noCamHit: true }}
        renderOrder={7}
      />
      <instancedMesh
        ref={starMesh}
        args={[star, mats.star, SPARK_POOL]}
        frustumCulled={false}
        userData={{ noCull: true, noCamHit: true }}
        renderOrder={8}
      />
    </group>
  );
}

function NightStars() {
  const g = useRef<THREE.Group>(null);
  const pts = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < 70; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const e = 0.25 + (i % 9) * 0.08;
      arr.push([Math.cos(a) * Math.cos(e) * 88, 18 + Math.sin(e) * 42, Math.sin(a) * Math.cos(e) * 88]);
    }
    return arr;
  }, []);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ camera }) => {
    if (g.current) g.current.position.set(camera.position.x, 0, camera.position.z);
    const o = !live.house && !live.cave ? Math.max(0, (live.dusk - 0.28) / 0.72) ** 1.35 * 0.92 : 0;
    for (const m of mats.current) m.opacity = o;
  });
  return (
    <group ref={g}>
      {pts.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[i % 7 === 0 ? 0.22 : 0.11, 4, 3]} />
          <meshBasicMaterial
            ref={(m) => {
              if (m) mats.current[i] = m;
            }}
            color={i % 5 === 0 ? "#ffe9b0" : "#e8f0ff"}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function WindLeaves() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const leaves = useRef(
    Array.from({ length: 5 }, (_, i) => ({
      x: live.x + (i - 2) * 4,
      y: 2.2,
      z: live.z + i * 3,
      vx: 1.15 + (i % 3) * 0.35,
      vz: -0.35,
      spin: i,
      wait: 2 + i * 3.2,
    })),
  );
  useFrame((_, dt) => {
    for (let i = 0; i < leaves.current.length; i++) {
      const L = leaves.current[i]!;
      L.wait -= dt;
      if (L.wait > 0) continue;
      L.x += L.vx * dt;
      L.z += L.vz * dt;
      L.y = heightAt(L.x, L.z) + 1.5 + Math.sin(L.spin + L.x * 0.25) * 0.5;
      L.spin += dt * 2.5;
      if (L.x > live.x + 22) {
        L.x = live.x - 8;
        L.z = live.z + (Math.random() - 0.5) * 14;
        L.wait = 5 + Math.random() * 12;
      }
      const m = refs.current[i];
      if (m) {
        m.position.set(L.x, L.y, L.z);
        m.rotation.set(0.4, L.spin, 0.25);
        m.visible = L.wait <= 0;
      }
    }
  });
  return (
    <group>
      {leaves.current.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <planeGeometry args={[0.22, 0.14]} />
          <meshBasicMaterial color={i % 2 ? "#c45c38" : "#3d8a40"} side={THREE.DoubleSide} transparent opacity={0.85} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Birds() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const tweetAt = useRef(4);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    tweetAt.current -= dt;
    if (tweetAt.current <= 0) {
      tweetAt.current = 6 + Math.random() * 8;
      if (!live.night) sfx.tweet();
    }
    for (let i = 0; i < 4; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const a = t * 0.22 + i * 1.6;
      g.position.set(Math.cos(a) * (16 + i * 3), 11 + Math.sin(t * 0.8 + i) * 0.8, VZ + Math.sin(a) * (16 + i * 2));
      g.rotation.y = a + Math.PI / 2;
      g.rotation.z = Math.sin(t * 1.4 + i) * 0.12;
      const wing = g.children[1];
      if (wing) wing.rotation.z = Math.sin(t * 11 + i * 1.7) * 0.7;
      g.visible = !live.night;
    }
  });
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh scale={[1.4, 0.4, 0.5]}>
            <sphereGeometry args={[0.14, 6, 5]} />
            <meshLambertMaterial color="#2a2018" />
          </mesh>
          <mesh position={[0.12, 0.04, 0]} rotation={[0.2, 0, 0.4]}>
            <planeGeometry args={[0.28, 0.1]} />
            <meshLambertMaterial color="#3a3228" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Butterflies() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const bugs = useRef([
    { ox: VX - 4, oz: VZ + 3, p: 0 },
    { ox: VX + 6, oz: VZ - 5, p: 2.1 },
    { ox: -12, oz: 10, p: 4.2 },
  ]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bugs.current.forEach((b, i) => {
      const x = b.ox + Math.sin(t * 0.7 + b.p) * 2.4;
      const z = b.oz + Math.cos(t * 0.55 + b.p) * 2.1;
      const g = refs.current[i];
      if (g) g.position.set(x, heightAt(x, z) + 1.15 + Math.sin(t * 3 + b.p) * 0.22, z);
    });
  });
  return (
    <group>
      {bugs.current.map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh rotation={[0.2, 0, 0.65]} position={[-0.04, 0, 0]}>
            <planeGeometry args={[0.16, 0.1]} />
            <meshBasicMaterial color="#f4ead4" side={THREE.DoubleSide} transparent opacity={0.92} depthWrite={false} />
          </mesh>
          <mesh rotation={[0.2, 0, -0.65]} position={[0.04, 0, 0]}>
            <planeGeometry args={[0.16, 0.1]} />
            <meshBasicMaterial color="#f4ead4" side={THREE.DoubleSide} transparent opacity={0.92} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Moon() {
  const ref = useRef<THREE.Group>(null);
  const shade = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    const a = live.day * Math.PI * 2;
    const elev = Math.sin(a + Math.PI);
    if (ref.current) {
      if (elev < 0.04) {
        ref.current.visible = false;
        return;
      }
      const pitch = 0.2 + elev * 0.92;
      const dist = 170;
      ref.current.position.set(
        camera.position.x + Math.cos(a + Math.PI) * dist * Math.cos(pitch),
        camera.position.y + Math.sin(pitch) * dist,
        camera.position.z + Math.sin(a + Math.PI) * dist * Math.cos(pitch),
      );
      ref.current.visible = true;
    }
    if (shade.current) {
      const phase = Math.sin(live.day * Math.PI * 4);
      shade.current.position.x = phase * 0.85;
      shade.current.scale.set(0.72 + Math.abs(phase) * 0.2, 0.95, 0.9);
    }
  });
  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[6.2, 16, 12]} />
        <meshBasicMaterial color="#f4eed8" fog={false} />
      </mesh>
      <mesh ref={shade} position={[0.7, 0.1, 0.4]} scale={[0.82, 0.95, 0.9]}>
        <sphereGeometry args={[5.6, 14, 10]} />
        <meshBasicMaterial color="#1a2238" fog={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[8.2, 12, 8]} />
        <meshBasicMaterial color="#d8e4ff" transparent opacity={0.12} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}

const SUN_DAY = new THREE.Color("#ffe08a");
const SUN_SET = new THREE.Color("#ff8a2c");
const HALO_DAY = new THREE.Color("#ffd060");
const HALO_SET = new THREE.Color("#ff6a28");

function Sun() {
  const ref = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ camera }) => {
    // Golden hour: a deep orange ball with a wider warm halo instead of a pale yellow-white disc.
    const g = atmo.glow;
    if (core.current) core.current.color.copy(SUN_DAY).lerp(SUN_SET, g);
    if (halo.current) {
      halo.current.color.copy(HALO_DAY).lerp(HALO_SET, g);
      halo.current.opacity = 0.2 + g * 0.16;
    }
    const a = live.day * Math.PI * 2;
    const elev = Math.sin(a);
    if (ref.current) {
      if (elev < 0.04) {
        ref.current.visible = false;
        return;
      }
      const pitch = 0.28 + elev * 0.95;
      const dist = 175;
      ref.current.position.set(
        camera.position.x + Math.cos(a) * dist * Math.cos(pitch),
        camera.position.y + Math.sin(pitch) * dist,
        camera.position.z + Math.sin(a) * dist * Math.cos(pitch),
      );
      ref.current.visible = true;
    }
  });
  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[8.4, 16, 12]} />
        <meshBasicMaterial ref={core} color="#ffe08a" fog={false} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[12.2, 12, 8]} />
        <meshBasicMaterial ref={halo} color="#ffd060" transparent opacity={0.2} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

const FX_PUFFS: [number, number, number, number][] = [
  [0, 0.18, 0, 0.62],
  [-0.72, 0.02, 0.1, 0.46],
  [0.74, 0.04, -0.06, 0.5],
  [-0.3, 0.36, -0.12, 0.42],
  [0.34, 0.32, 0.14, 0.44],
  [-1.25, -0.08, -0.05, 0.3],
  [1.3, -0.06, 0.08, 0.32],
];

function Clouds() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ camera }, dt) => {
    for (let i = 0; i < refs.current.length; i++) {
      const g = refs.current[i];
      if (!g) continue;
      g.position.x += dt * (0.55 + i * 0.08);
      const cx = camera.position.x;
      const cz = camera.position.z;
      if (g.position.x > cx + 52) g.position.x = cx - 52;
      g.position.z = cz + (i - 2) * 10;
      g.visible = live.dusk < 0.82 && !live.house && !live.cave;
    }
  });
  return (
    <group>
      {[
        [-20, 18, -12],
        [8, 20, 6],
        [-6, 22, 16],
        [22, 19, -8],
        [-32, 21, 10],
      ].map(([x, y, z], i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[x, y, z]}
        >
          {/* Run 158 BUG19: was two squashed spheres (flat grey slabs); now a round heap of puffs. */}
          {FX_PUFFS.map((c, k) => (
            <mesh key={k} position={[c[0] * 2.6, c[1] * 2.6, c[2] * 2.6]} scale={[c[3] * 2.6, c[3] * 2.2, c[3] * 2.6]}>
              <icosahedronGeometry args={[1, 1]} />
              <meshLambertMaterial color={c[1] < 0.05 ? "#e8e6e2" : "#fbf8f0"} emissive="#ffffff" emissiveIntensity={0.35} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Run 112: ripples used to be rebuilt only when their count changed, so each ring froze at the size and opacity
 * it had at that moment: a ring sat still (often big, ~4 m across) next to a hero standing in the stream and read
 * as a target decal. Now a fixed pool of rings sharing one unit geometry grows and fades every frame, out to
 * ~2.7 m across.
 */
const RIPPLE_N = 24;
const rippleGeo = new THREE.RingGeometry(0.94, 1, 18);
function WaterRipples() {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt) => {
    for (const r of live.ripples) r.t += dt;
    if (live.ripples.some((r) => r.t > 1.15)) live.ripples = live.ripples.filter((r) => r.t < 1.15);
    for (let i = 0; i < RIPPLE_N; i++) {
      const m = rings.current[i];
      if (!m) continue;
      const r = live.ripples[i];
      if (!r) {
        m.visible = false;
        continue;
      }
      const u = r.t / 1.15;
      const radius = 0.25 + u * 1.1;
      m.visible = true;
      m.position.set(r.x, r.y, r.z);
      m.scale.setScalar(radius);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (1 - u) * (1 - u));
    }
  });
  return (
    <group>
      {Array.from({ length: RIPPLE_N }, (_, i) => (
        <mesh key={i} ref={(el) => { rings.current[i] = el; }} geometry={rippleGeo} rotation={[-Math.PI / 2, 0, 0]} visible={false} userData={{ noCamHit: true }}>
          <meshBasicMaterial color="#e7f7ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function splashAt(x: number, z: number, y?: number, heavy = false) {
  if (live.puffs.length > 64) live.puffs.splice(0, live.puffs.length - 48);
  const n = heavy ? 7 : 4;
  for (let i = 0; i < n; i++) {
    live.puffs.push({
      x: x + (Math.random() - 0.5) * (heavy ? 0.7 : 0.4),
      y: (y ?? heightAt(x, z) + 0.08) + Math.random() * 0.12,
      z: z + (Math.random() - 0.5) * (heavy ? 0.7 : 0.4),
      t: 0,
      s: (heavy ? 0.28 : 0.16) + Math.random() * 0.12,
      wet: true,
    });
  }
}

export function puffAt(x: number, z: number, y?: number, heavy = false) {
  if (live.puffs.length > 64) live.puffs.splice(0, live.puffs.length - 48);
  const n = heavy ? 6 : 1;
  for (let i = 0; i < n; i++) {
    live.puffs.push({
      x: x + (Math.random() - 0.5) * (heavy ? 1.4 : 0.22),
      y: (y ?? heightAt(x, z) + 0.12) + Math.random() * (heavy ? 0.22 : 0.06),
      z: z + (Math.random() - 0.5) * (heavy ? 1.4 : 0.22),
      t: 0,
      s: (heavy ? 0.95 : 0.38) + Math.random() * (heavy ? 0.7 : 0.32),
    });
  }
}

/** Run 437 WOOD_CHIPS: a small burst of short brown splinters from where the blade bit into wood (same pooled mesh as sparks). */
export function chipAt(x: number, y: number, z: number, n = 6, dirX = 0, dirZ = 0) {
  const al = Math.hypot(dirX, dirZ) || 1;
  for (let i = 0; i < Math.max(1, Math.min(10, Math.round(n))); i++) {
    const c = takeSpark();
    const a = Math.atan2(dirZ / al, dirX / al) + (Math.random() - 0.5) * 2.0;
    const spd = 1.4 + Math.random() * 2.2;
    c.x = x;
    c.y = y + (Math.random() - 0.3) * 0.18;
    c.z = z;
    c.t = 0;
    c.vx = Math.cos(a) * spd;
    c.vy = 0.9 + Math.random() * 2.0;
    c.vz = Math.sin(a) * spd;
    c.life = 0.42 + Math.random() * 0.12;
    c.kind = 3;
    c.len = 0.16 + Math.random() * 0.1;
    c.w = 1.7 + Math.random() * 0.8;
  }
}

/**
 * Run 499 SIMPLE_SPARKS (NUM-42, Kal): a quick short burst of many tiny bright orange-white streaks that fly out fast.
 * NUM-111 (Kal, Dec 21): way bigger, sparkier bursts: the style's bigger streak count, launched higher so they arc down
 * with gravity, plus a crisp 6-point impact star (+ soft glow) at the contact point. A caller asking for >= 20 sparks
 * (or style "heavy") gets the extra-big heavy burst.
 * style: "hit" (default), "woodShield" (smaller spark), "metalShield" (big bright burst) or "heavy" (strong / finishing blows).
 * dirX/dirZ (optional): the direction the sparks should mostly fly (away from the striker).
 * Pooled slots only: no allocations.
 */
export function sparkAt(x: number, y: number, z: number, n = 7, dirX?: number, dirZ?: number, style: SparkStyle = "hit") {
  if (style === "hit" && n >= 20) style = "heavy";
  const b = sparkBurst(style);
  // Legacy caller counts nudge the burst a little; keep the ordering but use the style's (bigger) count.
  const count = style === "hit" ? Math.max(22, Math.min(36, b.count + Math.round((n - 9) * 0.5))) : b.count;
  let ax = dirX ?? 0;
  let az = dirZ ?? 0;
  const al = Math.hypot(ax, az);
  const directed = al > 1e-3;
  if (directed) {
    ax /= al;
    az /= al;
  }
  if (b.star > 0) {
    // NUM-111: the impact star (kind 1) sits at the contact point, spun at random
    const t = takeSpark();
    t.x = x; t.y = y; t.z = z; t.t = 0;
    t.vx = 0; t.vy = 0; t.vz = 0;
    t.life = b.starLife;
    t.kind = 1;
    t.len = b.star;
    t.w = Math.random() * Math.PI;
    t.b = Math.min(1.4, b.bright);
  }
  for (let i = 0; i < count; i++) {
    const s = takeSpark();
    let ox: number;
    let oz: number;
    if (directed) {
      const spread = (Math.random() - 0.5) * 2.6;
      const c = Math.cos(spread);
      const sn = Math.sin(spread);
      ox = ax * c - az * sn;
      oz = ax * sn + az * c;
    } else {
      const a = Math.random() * Math.PI * 2;
      ox = Math.cos(a);
      oz = Math.sin(a);
    }
    const spd = b.speedMin + Math.random() * (b.speedMax - b.speedMin);
    // NUM-111: launched higher with a lively arc (they arc down under SPARK_ARC_GRAVITY)
    const up = 0.4 + Math.random() * 0.7;
    s.x = x + ox * 0.04;
    s.y = y + (Math.random() - 0.3) * 0.12;
    s.z = z + oz * 0.04;
    s.t = 0;
    s.vx = ox * spd;
    s.vy = up * spd * 0.72;
    s.vz = oz * spd;
    s.life = b.lifeMin + Math.random() * (b.lifeMax - b.lifeMin);
    s.kind = 0;
    s.len = (0.16 + Math.random() * 0.1) * b.len;
    s.w = (0.8 + Math.random() * 0.4) * b.width;
    s.b = b.bright;
  }
}

if (typeof window !== "undefined" && import.meta.env.DEV) (window as unknown as { __sparkAt?: typeof sparkAt }).__sparkAt = sparkAt;

/** Run 499 SIMPLE_SPARKS: the hero's own shield. Steel shield (quests.metalShield) = big burst + sword clang; wooden = tiny spark. */
export function heroShieldMetal(): boolean {
  return shieldMetalProbe ? shieldMetalProbe() : false;
}
let shieldMetalProbe: (() => boolean) | null = null;
export function setSparkShieldProbe(fn: () => boolean) {
  shieldMetalProbe = fn;
}
export function heroShieldSpark(x: number, y: number, z: number, dirX?: number, dirZ?: number) {
  const metal = heroShieldMetal();
  sparkAt(x, y, z, 8, dirX, dirZ, metal ? "metalShield" : "woodShield");
  // The clang / wooden thud itself is sfx.block(), which plays at every hero shield block.
}

export function crackAt(x: number, z: number) {
  live.cracks.push({ x, z, t: 0, spin: Math.random() * Math.PI });
}


/** Run 337: purple pop + purple wisps + dark smoke that drifts away on the wind (bloodless hopper defeat). */
type Wisp = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; kind: "pop" | "wisp" | "smoke" };
const wisps: Wisp[] = [];
let flushPoof: (() => void) | null = null;
const WIND_X = 1.7;
const WIND_Z = 0.55;

export function hopperPoof(x: number, z: number, y?: number) {
  const yy = y ?? heightAt(x, z) + 0.45;
  wisps.push({ x, y: yy, z, vx: 0, vy: 1.1, vz: 0, t: 0, life: 0.32, s: 1.45, kind: "pop" });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    wisps.push({
      x, y: yy + 0.08, z,
      vx: Math.cos(a) * 1.15, vy: 0.7 + Math.random() * 0.7, vz: Math.sin(a) * 1.15,
      t: 0, life: 0.65 + Math.random() * 0.2, s: 0.22 + Math.random() * 0.1, kind: "wisp",
    });
  }
  for (let i = 0; i < 8; i++) {
    wisps.push({
      x: x + (Math.random() - 0.5) * 0.28,
      y: yy,
      z: z + (Math.random() - 0.5) * 0.28,
      vx: WIND_X * (0.65 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.45,
      vy: 0.32 + Math.random() * 0.45,
      vz: WIND_Z * (0.65 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.45,
      t: 0, life: 1.05 + Math.random() * 0.4, s: 0.32 + Math.random() * 0.18, kind: "smoke",
    });
  }
  flushPoof?.();
}
if (typeof window !== "undefined") (window as unknown as { __hopperPoof?: typeof hopperPoof }).__hopperPoof = hopperPoof;

function puffCloud() {
  // Flattened cloudlet, not a sphere.
  return new THREE.LatheGeometry(
    [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.14, 0.03), new THREE.Vector2(0.18, 0.09), new THREE.Vector2(0.1, 0.15), new THREE.Vector2(0.0, 0.17)],
    8,
  );
}
function popBurst() {
  // A 4-point star flash (two thin diamonds).
  const pos: number[] = [];
  const push = (pts: number[]) => { for (const n of pts) pos.push(n); };
  // diamond in XY
  push([0, 0.32, 0, 0.1, 0, 0, 0, -0.32, 0, -0.1, 0, 0, 0, 0.32, 0, 0, 0, 0.1, 0, -0.32, 0, 0, 0, -0.1]);
  // diamond in XZ
  push([0, 0, 0.32, 0.1, 0, 0, 0, 0, -0.32, -0.1, 0, 0, 0, 0, 0.32, 0, 0, 0.1, 0, 0, -0.32, 0, 0, -0.1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function HopperPoof() {
  const cloudMesh = useRef<THREE.InstancedMesh>(null);
  const starMesh = useRef<THREE.InstancedMesh>(null);
  const smokeMesh = useRef<THREE.InstancedMesh>(null);
  const cloud = useDisposable(() => puffCloud(), []);
  const star = useDisposable(() => popBurst(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mats = useMemo(
    () => ({
      wisp: new THREE.MeshBasicMaterial({ color: "#c070ff", transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }),
      smoke: new THREE.MeshBasicMaterial({ color: "#1a1614", transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }),
      pop: new THREE.MeshBasicMaterial({ color: "#e0a0ff", transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }),
    }),
    [],
  );
  const flush = () => {
    const place = (mesh: THREE.InstancedMesh | null, kind: Wisp["kind"], mat: THREE.MeshBasicMaterial) => {
      if (!mesh) return;
      let n = 0;
      let opacity = 0;
      for (const w of wisps) {
        if (w.kind !== kind) continue;
        const a = Math.max(0, 1 - w.t / w.life);
        opacity = Math.max(opacity, kind === "pop" ? 0.95 * a : kind === "wisp" ? 0.8 * a : 0.72 * a);
        dummy.position.set(w.x, w.y, w.z);
        dummy.scale.setScalar(w.s);
        dummy.rotation.set(kind === "smoke" ? 0.3 : 0, w.x + w.z, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
      mat.opacity = n ? opacity : 0;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = n > 0;
    };
    place(starMesh.current, "pop", mats.pop);
    place(cloudMesh.current, "wisp", mats.wisp);
    place(smokeMesh.current, "smoke", mats.smoke);
  };
  flushPoof = flush;
  useFrame((_, dt) => {
    for (const w of wisps) {
      w.t += dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;
      if (w.kind === "smoke") {
        w.vx += 0.4 * dt;
        w.s += dt * 0.55;
        w.vy *= 1 - dt * 0.15;
      } else if (w.kind === "wisp") {
        w.s += dt * 0.2;
      } else {
        w.s += dt * 2.4;
      }
    }
    if (wisps.some((w) => w.t > w.life)) {
      for (let i = wisps.length - 1; i >= 0; i--) if (wisps[i]!.t > wisps[i]!.life) wisps.splice(i, 1);
    }
    flush();
  });
  const MAX = 16;
  return (
    <group userData={{ noCull: true }}>
      <instancedMesh ref={starMesh} args={[star, mats.pop, MAX]} frustumCulled={false} userData={{ noCull: true }} renderOrder={5} />
      <instancedMesh ref={cloudMesh} args={[cloud, mats.wisp, MAX]} frustumCulled={false} userData={{ noCull: true }} renderOrder={5} />
      <instancedMesh ref={smokeMesh} args={[cloud, mats.smoke, MAX]} frustumCulled={false} userData={{ noCull: true }} renderOrder={5} />
    </group>
  );
}

/** A 4-point sparkle (thin diamonds on two axes), not a box or a ball. */
function sparkleGeo() {
  const pos: number[] = [];
  const spike = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    pos.push(ax, ay, az, bx * 0.12, by * 0.12, bz * 0.12, -ax, -ay, -az, ax, ay, az, -bx * 0.12, -by * 0.12, -bz * 0.12, -ax, -ay, -az);
  };
  spike(0.11, 0, 0, 0, 0.11, 0);
  spike(0, 0.11, 0, 0, 0, 0.11);
  spike(0, 0, 0.11, 0.11, 0, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const SPARK_MAX = 64;

// Run 346 / NUM-123: pickup twinkle registry (kept in its own import-free module to avoid import cycles).
export { sparkSpots, sparkleListers, type SparkSpot, type SparklePoint } from "./sparkSpotsRegistry";

const sparkScratch: SparklePoint[] = [];

/** Run 337: every ground pickup gets an occasional twinkle or two so it's easy to spot. Shared instanced mesh. */
function PickupSparkles() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => sparkleGeo(), []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#fff6c8",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    let n = 0;
    const all: SparklePoint[] = sparkScratch;
    all.length = 0;
    for (const d of live.drops) all.push({ x: d.x, z: d.z, y0: (d.y || heightAt(d.x, d.z)) + 0.52 });
    for (const sp of sparkSpots) if (Math.hypot(live.x - sp.x, live.z - sp.z) <= 48 && sp.ready()) all.push({ x: sp.x, z: sp.z, y0: sp.y });
    for (const list of sparkleListers) list(all);
    // Nearest first, so when many pickables are around, the ones by the hero keep their twinkles.
    if (all.length * 2 > SPARK_MAX) all.sort((a, b) => Math.hypot(live.x - a.x, live.z - a.z) - Math.hypot(live.x - b.x, live.z - b.z));
    for (const d of all) {
      if (n >= SPARK_MAX) break;
      if (Math.hypot(live.x - d.x, live.z - d.z) > 48) continue;
      const phase = d.x * 12.9898 + d.z * 78.233;
      const y0 = d.y0;
      for (let k = 0; k < 2 && n < SPARK_MAX; k++) {
        const u = Math.sin(t * 1.35 + phase + k * 1.7);
        if (u < 0.48) continue; // only now and then
        const tw = (u - 0.48) / 0.52;
        const ang = phase + k * 2.1 + t * 0.4;
        dummy.position.set(d.x + Math.cos(ang) * 0.18, y0 + tw * 0.16 + k * 0.06, d.z + Math.sin(ang) * 0.18);
        const sc = 0.35 + tw * 0.7;
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, t * 2.2 + k, 0);
        dummy.updateMatrix();
        m.setMatrixAt(n++, dummy.matrix);
      }
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.visible = n > 0;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, mat, SPARK_MAX]} frustumCulled={false} userData={{ noCull: true }} renderOrder={6} />
  );
}
