import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { fieldHeight } from "./field";
import { HORN_WHITEWATER, registerWaterRibbon, waterSurfaceAt } from "./lush/waterRuns";
import { LushRiver, pondDisc, waterMaterial } from "./lush/water";
import { SpringHead } from "./waterArt";
import { HORN_COVE, HORN_WHITEWATER_HALF, samplePolyline } from "./num95bRules";
import { WHITEWATER_RAFT, WW_RAFT_IDX } from "./raftPlay";
import { RAFT_DECK, RAFT_HERO_Z, RAFT_MAST_Z } from "./raftSail";
import { hullGeo, leafGeo, SAIL_H, SAIL_W, SAIL_Y0 } from "./raft";

/**
 * NUM-95 Wave 2 (Run 556): Horn Peak east-slope downhill whitewater stream (96,222) -> (192,222) -> cove (190,198),
 * foamy whitewater wave streaks, splashdown cove pool, and the bigger solid whitewater raft with banked turn roll,
 * wave pitch, and smooth Gust Leaf launch/boost.
 */
const SEE = 260;
const FOAM_STREAKS = 42;
const GUSTS = 14;

function tint(g: THREE.BufferGeometry, hex: string, jitter = 0.05, seed = 1) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + Math.sin(i * 12.9898 + seed * 78.233) * 0.5 * jitter;
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function WhitewaterFoam() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.95, 2.6);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#eef8f8", transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }),
    [],
  );
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);

  // Precompute cumulative arc lengths along HORN_WHITEWATER for smooth downstream foam travel
  const curve = useMemo(() => {
    const segs: { ax: number; az: number; bx: number; bz: number; len: number; acc: number; yaw: number }[] = [];
    let total = 0;
    for (let i = 0; i < HORN_WHITEWATER.length - 1; i++) {
      const a = HORN_WHITEWATER[i]!;
      const b = HORN_WHITEWATER[i + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
      segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], len, acc: total, yaw });
      total += len;
    }
    return { segs, total };
  }, []);

  useFrame(() => {
    const im = mesh.current;
    if (!im) return;
    const near = Math.hypot(145 - live.x, 218 - live.z) < SEE;
    im.visible = near;
    if (!near) return;
    const t = live.playT;
    for (let i = 0; i < FOAM_STREAKS; i++) {
      const speed = 5.4 + (i % 5) * 0.55;
      const d = ((i * (curve.total / FOAM_STREAKS) + t * speed) % curve.total + curve.total) % curve.total;
      let seg = curve.segs[curve.segs.length - 1]!;
      for (const s of curve.segs) {
        if (d <= s.acc + s.len) {
          seg = s;
          break;
        }
      }
      const u = Math.max(0, Math.min(1, (d - seg.acc) / seg.len));
      const cx = seg.ax + (seg.bx - seg.ax) * u;
      const cz = seg.az + (seg.bz - seg.az) * u;
      const nx = -(seg.bz - seg.az) / seg.len;
      const nz = (seg.bx - seg.ax) / seg.len;
      const lat = (Math.sin(i * 4.7) * 0.65) * (HORN_WHITEWATER_HALF - 0.8);
      const x = cx + nx * lat;
      const z = cz + nz * lat;
      const y = (waterSurfaceAt(x, z) ?? fieldHeight(x, z) + 0.14) + 0.05;
      const pulse = 0.75 + 0.25 * Math.sin(t * 5 + i * 1.9);
      v.set(x, y, z);
      e.set(0, seg.yaw, 0);
      q.setFromEuler(e);
      sc.set(0.65 + (i % 3) * 0.22, 1, (0.7 + (i % 4) * 0.22) * pulse);
      m.compose(v, q, sc);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geo, mat, FOAM_STREAKS]} frustumCulled={false} />;
}

function WhitewaterRaftArt() {
  const root = useRef<THREE.Group>(null);
  const leafRef = useRef<THREE.Group>(null);
  const gustRef = useRef<THREE.InstancedMesh>(null);
  const hull = useMemo(() => hullGeo(), []);
  const leaf = useMemo(() => leafGeo(), []);
  const hullMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), []);
  const sailMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), []);
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), []);
  const gustMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f7fff4", transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), []);
  const sail = useMemo(() => {
    const g = new THREE.PlaneGeometry(SAIL_W, SAIL_H, 8, 6);
    g.translate(0, RAFT_DECK + SAIL_Y0 + SAIL_H / 2, RAFT_MAST_Z - 0.1);
    tint(g, "#f4ebd0", 0.04, 11);
    const p = g.attributes.position;
    const c = g.attributes.color as THREE.BufferAttribute;
    const stripe = new THREE.Color("#2b8fa8");
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) - RAFT_DECK - SAIL_Y0) / SAIL_H;
      if (Math.abs(v - 0.5) < 0.09) c.setXYZ(i, stripe.r, stripe.g, stripe.b);
    }
    return { g, base: Float32Array.from(p.array as Float32Array) };
  }, []);
  const gustGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.12, 1.35);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const lastPuff = useRef(-1);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const r = WHITEWATER_RAFT;
    const near = Math.hypot(r.x - live.x, r.z - live.z) < SEE;
    g.visible = near;
    if (!near) return;
    const t = live.playT;
    const surf = waterSurfaceAt(r.x, r.z) ?? fieldHeight(r.x, r.z) + 0.18;
    const rideMe = live.raft === WW_RAFT_IDX;
    g.position.set(r.x, surf + Math.sin(t * 1.9 + r.phase) * 0.05 - r.bump * 0.04, r.z);
    g.rotation.set(r.pitch + r.bump * 0.05, r.yaw, r.roll, "YXZ");

    const sp = Math.hypot(r.vx, r.vz);
    const puff = Math.max(r.fill, Math.min(0.7, sp / 12));
    const flutter = 0.05 + 0.04 * Math.sin(t * 2.5 + r.phase);
    if (Math.abs(puff - lastPuff.current) > 0.004 || puff < 0.7) {
      lastPuff.current = puff;
      const p = sail.g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = sail.base[i * 3]!;
        const y = sail.base[i * 3 + 1]!;
        const u = x / (SAIL_W / 2);
        const w = (y - RAFT_DECK - SAIL_Y0) / SAIL_H;
        const belly = (1 - u * u) * Math.sin(Math.PI * Math.min(1, Math.max(0, w * 0.92 + 0.04)));
        const wave = Math.sin(t * 4.5 + u * 2.4 + w * 3.1) * flutter * (1 - puff) * (0.4 + 0.6 * (1 - w));
        p.setZ(i, sail.base[i * 3 + 2]! - belly * (0.16 + puff * 0.78) + wave * (1 - u * u));
        p.setX(i, x * (1 - puff * 0.06 * (1 - u * u)));
      }
      p.needsUpdate = true;
      sail.g.computeVertexNormals();
    }

    const lf = leafRef.current;
    if (lf) {
      if (rideMe) {
        const k = Math.min(1, live.raftFanT / 0.36);
        const sweep = k < 1 ? Math.sin(k * Math.PI) : 0;
        lf.position.set(0.45, RAFT_DECK + 1.05, RAFT_HERO_Z - 0.25);
        lf.rotation.set(-0.35 - sweep * 1.35 + Math.sin(t * 1.6) * 0.04, 0.25, -0.2 + sweep * 0.25);
        lf.scale.setScalar(1.05);
      } else {
        lf.position.set(0.14, RAFT_DECK + 0.38, RAFT_MAST_Z + 0.16);
        lf.rotation.set(0.12, 0.4, 0.06 + Math.sin(t * 1.4 + r.phase) * 0.05);
        lf.scale.setScalar(0.95);
      }
    }

    const gm = gustRef.current;
    if (gm) {
      const life = r.fanT;
      const on = life < 0.95;
      gm.visible = on;
      if (on) {
        for (let i = 0; i < GUSTS; i++) {
          const lag = (i % 5) * 0.05;
          const u = Math.max(0, Math.min(1, (life - lag) / 0.65));
          const sx = Math.sin(i * 3.7) * 0.85;
          const sy = RAFT_DECK + 0.95 + ((i * 0.37) % 1.5);
          const z0 = RAFT_HERO_Z + 0.15;
          const z1 = RAFT_MAST_Z - 0.25 - (i % 3) * 0.55;
          const fade = u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI);
          v.set(sx * (1 - u * 0.35), sy + Math.sin(u * 6 + i) * 0.08, z0 + (z1 - z0) * u);
          const isLeaf = i % 4 === 0;
          e.set(isLeaf ? u * 9 + i : 0, isLeaf ? u * 5 : 0, isLeaf ? u * 7 : 0);
          q.setFromEuler(e);
          sc.set(isLeaf ? 2.2 * fade : 0.95 * fade, 1, isLeaf ? 0.24 * fade : (0.65 + 0.65 * fade) * fade);
          m.compose(v, q, sc);
          gm.setMatrixAt(i, m);
        }
        gm.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={root}>
      <mesh geometry={hull} material={hullMat} castShadow receiveShadow />
      <mesh geometry={sail.g} material={sailMat} castShadow />
      <group ref={leafRef}>
        <mesh geometry={leaf} material={leafMat} />
      </group>
      <instancedMesh ref={gustRef} args={[gustGeo, gustMat, GUSTS]} frustumCulled={false} visible={false} />
    </group>
  );
}

export function WhitewaterStream() {
  const coveY = useMemo(() => {
    const h = fieldHeight(HORN_COVE.x, HORN_COVE.z);
    return h + 0.35;
  }, []);
  const coveGeo = useMemo(() => {
    const g = pondDisc(HORN_COVE.r, HORN_COVE.r * 0.92, (a) => 1 + 0.08 * Math.sin(a * 3 + 0.7), 32);
    registerWaterRibbon("horn-cove", g.getAttribute("position").array, g.index!.array, HORN_COVE.x, coveY, HORN_COVE.z);
    return g;
  }, [coveY]);
  const coveFoam = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!coveFoam.current) return;
    const p = 1 + Math.sin(clock.elapsedTime * 2.8) * 0.07;
    coveFoam.current.scale.set(p, p, 1);
  });
  void samplePolyline;
  return (
    <group>
      <LushRiver pts={HORN_WHITEWATER} w={7.4} bank={0.42} />
      <SpringHead pts={HORN_WHITEWATER} half={HORN_WHITEWATER_HALF} bank={0.42} />
      <mesh position={[HORN_COVE.x, coveY, HORN_COVE.z]} geometry={coveGeo}>
        <primitive object={waterMaterial()} attach="material" />
      </mesh>
      <mesh ref={coveFoam} position={[HORN_COVE.x, coveY + 0.04, HORN_COVE.z + 3.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.6, 3.0, 18]} />
        <meshBasicMaterial color="#eef8f8" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <WhitewaterFoam />
      <WhitewaterRaftArt />
    </group>
  );
}
