import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CASTLE_FIELD, castleFieldD, fieldEdgePoint, fieldEdgeR, heightAt } from "./field";
import { FIELD_GATES, GATE_HALF, gatePoint, FIELD_NAME } from "./castleField";
import { signTex } from "./castleYard";
import { lamb } from "./mats";
import { live } from "./live";

/**
 * Run 153 OAKSTEAD_FIELD art: the tall tree ring that walls Oakstead Field off from the village and the meadow, the two
 * timber gates with name boards, and a wrapper that only draws the castle while you are in (or right at) the field, so
 * the village no longer has a castle standing over it.
 */
type Tree = { x: number; y: number; z: number; s: number; h: number; r: number; pine: boolean };

function ringTrees(): Tree[] {
  const out: Tree[] = [];
  let seed = 153;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const R = CASTLE_FIELD.r;
  for (const [row, off, n] of [[0, 3.2, 300], [1, 8.4, 322], [2, 14, 344]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row * 0.021 + (rnd() - 0.5) * 0.02;
      // Leave the gate gaps (a little wider on the outer rows so the way reads from far off).
      const gap = FIELD_GATES.some((g) => {
        const da = Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)));
        return da * (fieldEdgeR(Math.cos(g.a), Math.sin(g.a)) + off) < GATE_HALF + 2.2 + row * 1.4;
      });
      if (gap) continue;
      const p = fieldEdgePoint(a, off + (rnd() - 0.5) * 2.2);
      const x = p.x;
      const z = p.z;
      out.push({ x, z, y: heightAt(x, z) - 0.3, s: 1.6 + rnd() * 0.9, h: 1 + rnd() * 0.45 + row * 0.12, r: rnd() * 6.28, pine: rnd() < 0.55 });
    }
  }
  return out;
}

function RingTrees() {
  const trees = useMemo(ringTrees, []);
  const trunk = useRef<THREE.InstancedMesh>(null);
  const pine = useRef<THREE.InstancedMesh>(null);
  const oak = useRef<THREE.InstancedMesh>(null);
  const pines = trees.filter((t) => t.pine);
  const oaks = trees.filter((t) => !t.pine);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const set = (im: THREE.InstancedMesh | null, list: Tree[], f: (t: Tree) => [number, number, number, number, number]) => {
      if (!im) return;
      list.forEach((t, i) => {
        const [px, py, pz, sxz, sy] = f(t);
        q.setFromEuler(e.set(0, t.r, 0));
        m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sxz, sy, sxz));
        im.setMatrixAt(i, m);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    };
    set(trunk.current, trees, (t) => [t.x, t.y + 2.2 * t.h, t.z, t.s * 0.9, t.h * 1.6]);
    set(pine.current, pines, (t) => [t.x, t.y + 9.5 * t.h, t.z, t.s * 2.4, t.h * 6.6]);
    set(oak.current, oaks, (t) => [t.x, t.y + 8.2 * t.h, t.z, t.s * 3.1, t.h * 3.3]);
  }, [trees, pines, oaks]);
  return (
    <group userData={{ noCull: true }}>
      <instancedMesh ref={trunk} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.32, 0.46, 2.8, 6]} />
        {lamb("#5a3e26", { kind: "wood" })}
      </instancedMesh>
      <instancedMesh ref={pine} args={[undefined, undefined, pines.length]} castShadow>
        <coneGeometry args={[1, 2.2, 7]} />
        {lamb("#2f5a32")}
      </instancedMesh>
      <instancedMesh ref={oak} args={[undefined, undefined, oaks.length]} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        {lamb("#3f6e34")}
      </instancedMesh>
    </group>
  );
}

/**
 * Run 156 WALL_AUDIT: the ring's collision stops the hero on a smooth line at R+1.9 (and R+12.4 from outside), but
 * the trunk rows are jittered with ~2.5 m gaps, so in front of a gap he stopped short in open air: an invisible
 * wall. A dense undergrowth hedge (bushes and the odd boulder) now stands right on each stop line, gates left open.
 */
function ringHedge(): Tree[] {
  const out: Tree[] = [];
  let seed = 156;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const [off, n] of [[3.2, 560], [11.2, 640]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const gap = FIELD_GATES.some((g) => {
        const da = Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)));
        return da * (fieldEdgeR(Math.cos(g.a), Math.sin(g.a)) + off) < GATE_HALF + 0.6;
      });
      if (gap) continue;
      const p = fieldEdgePoint(a, off + (rnd() - 0.5) * 0.5);
      out.push({ x: p.x, z: p.z, y: heightAt(p.x, p.z), s: 1.0 + rnd() * 0.45, h: 0.75 + rnd() * 0.5, r: rnd() * 6.28, pine: rnd() < 0.12 });
    }
  }
  return out;
}
function RingHedge() {
  const list = useMemo(ringHedge, []);
  const bush = useRef<THREE.InstancedMesh>(null);
  const rock = useRef<THREE.InstancedMesh>(null);
  const bushes = list.filter((t) => !t.pine);
  const rocks = list.filter((t) => t.pine);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const put = (im: THREE.InstancedMesh | null, l: Tree[], k: number) => {
      if (!im) return;
      l.forEach((t, i) => {
        q.setFromEuler(e.set(k ? t.r : 0, t.r, 0));
        m.compose(new THREE.Vector3(t.x, t.y + t.s * t.h * (k ? 0.45 : 0.62), t.z), q, new THREE.Vector3(t.s * 1.25, t.s * t.h * (k ? 1 : 1.15), t.s * 1.25));
        im.setMatrixAt(i, m);
        if (!k) im.setColorAt(i, c.set(i % 3 ? "#3a6a2e" : "#476f30").offsetHSL(0, 0, (t.r / 6.28 - 0.5) * 0.06));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    };
    put(bush.current, bushes, 0);
    put(rock.current, rocks, 1);
  }, [bushes, rocks]);
  return (
    <group userData={{ noCull: true }}>
      <instancedMesh ref={bush} args={[undefined, undefined, bushes.length]} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={rock} args={[undefined, undefined, rocks.length]} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        {lamb("#6a6a5e", { kind: "stone" })}
      </instancedMesh>
    </group>
  );
}

function Gate({ a, out }: { a: number; out: string }) {
  const p = gatePoint({ id: "", a, out }, 0.6);
  const y = heightAt(p.x, p.z);
  // Posts stand either side of the gap, the boards face out (field name) and in (where the gate leads).
  const yaw = -a + Math.PI / 2;
  const outTex = useMemo(() => signTex(FIELD_NAME, "#5a4630"), []);
  const inTex = useMemo(() => signTex(out, "#5a4630"), [out]);
  const w = GATE_HALF + 0.5;
  return (
    <group position={[p.x, y, p.z]} rotation={[0, yaw, 0]}>
      {[-w, w].map((sx) => (
        <mesh key={sx} position={[sx, 3.6, 0]} castShadow>
          <boxGeometry args={[0.55, 7.2, 0.55]} />
          {lamb("#6a5038", { kind: "wood" })}
        </mesh>
      ))}
      {/* Run 158 (Payton: the screen "turns black" at the gate): the chase camera rides ~3.5-5 m up and went straight
          through the beam and board (a brown wall filling the view). The arch now stands clear above it. */}
      <mesh position={[0, 7.35, 0]} castShadow>
        <boxGeometry args={[w * 2 + 1.1, 0.45, 0.6]} />
        {lamb("#5a4030", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 6.55, 0]}>
        <boxGeometry args={[3.6, 0.9, 0.14]} />
        {lamb("#efe6d4")}
      </mesh>
      {/* The gate's local +z faces outward (away from the castle). */}
      <mesh position={[0, 6.55, 0.075]}>
        <planeGeometry args={[3.4, 0.74]} />
        <meshBasicMaterial map={outTex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 6.55, -0.075]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.4, 0.74]} />
        <meshBasicMaterial map={inTex} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function CastleFieldRing() {
  return (
    <group>
      <RingTrees />
      <RingHedge />
      {FIELD_GATES.map((g) => (
        <Gate key={g.id} a={g.a} out={g.out} />
      ))}
    </group>
  );
}

/** Draws its children (the castle) only while the hero is in Oakstead Field or at its gates. */
export function InCastleField({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = castleFieldD(live.x, live.z) < CASTLE_FIELD.r + 20;
  });
  return <group ref={g}>{children}</group>;
}
