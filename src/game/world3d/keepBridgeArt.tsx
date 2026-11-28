/**
 * Run 331 KEEP_BROOK art: the keep-road creek and its footbridge, the old "flat blue rectangle with a slab on it".
 *  - A lush-shader water ribbon (depth tint, ripples, shoreline foam) in a carved channel with muddy pebble banks
 *    (the terrain itself is cut in field.ts / keepBrook.ts), a stony spring pool at one end and a sink at the other.
 *  - A timber footbridge: 17 raised planks with gaps and tilt, three log stringers, sill beams and angled braces
 *    bedded in the banks, round posts with pointed caps, top and mid rails, and stone footings.
 * Instanced cylinders / rounded planks / faceted rocks only: no boxes slabs, no balls.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { fieldHeight, keepBridgeDeck } from "./field";
import { KEEP_BRIDGE, KEEP_BROOK, keepBrookPts, keepBrookU, keepBrookZ } from "./keepBrook";
import { LushRiver } from "./lush/water";
import { SpringHead } from "./waterArt";
import { lamb } from "./mats";
import { rockGeo } from "./rockMat";

const PLANK = new RoundedBoxGeometry(1, 0.09, 1, 2, 0.03);
const POLE = new THREE.CylinderGeometry(1, 1, 1, 7);
const CAP = new THREE.ConeGeometry(1, 1, 7);

function rnd(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type Seg = { a: THREE.Vector3; b: THREE.Vector3; r: number; c: number };

function BrookBridge() {
  const planks = useRef<THREE.InstancedMesh>(null);
  const poles = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const bx = KEEP_BRIDGE.x;
    const zc = keepBrookZ(bx);
    const z0 = zc - KEEP_BRIDGE.span;
    const z1 = zc + KEEP_BRIDGE.span;
    const deck = (z: number) => keepBridgeDeck(z);
    const pl: { x: number; y: number; z: number; w: number; l: number; pitch: number; yaw: number; roll: number; c: number }[] = [];
    const n = 17;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const z = z0 + (z1 - z0) * t;
      const dz = (z1 - z0) / n;
      const pitch = Math.atan2(deck(z + 0.15) - deck(z - 0.15), 0.3);
      pl.push({ x: bx + (rnd(i + 3) - 0.5) * 0.08, y: deck(z) - 0.045, z, w: 2.72 * (0.96 + rnd(i) * 0.06), l: dz - 0.085 - rnd(i + 7) * 0.03, pitch, yaw: (rnd(i + 11) - 0.5) * 0.035, roll: (rnd(i + 5) - 0.5) * 0.03, c: rnd(i + 2) });
    }
    const segs: Seg[] = [];
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const sides = [-1, 1];
    const postZ = [0, 0.25, 0.5, 0.75, 1].map((t) => z0 + (z1 - z0) * t);
    const topPts: { x: number; y: number; z: number }[] = [];
    for (const sx of sides) {
      const x = bx + sx * (KEEP_BRIDGE.half + 0.02);
      for (const z of postZ) {
        const d = deck(z);
        const g = Math.min(fieldHeight(x, z), d - 0.4) - 0.35;
        const top = d + 1.05;
        segs.push({ a: V(x, g, z), b: V(x, top, z), r: 0.075, c: rnd(z * 3 + sx) });
        topPts.push({ x, y: top, z });
      }
      // Rails: top and mid, piecewise along the arch.
      for (let s = 0; s < 8; s++) {
        const za = z0 + ((z1 - z0) * s) / 8;
        const zb = z0 + ((z1 - z0) * (s + 1)) / 8;
        segs.push({ a: V(x, deck(za) + 0.98, za), b: V(x, deck(zb) + 0.98, zb), r: 0.05, c: rnd(s + sx * 9) });
        segs.push({ a: V(x, deck(za) + 0.52, za), b: V(x, deck(zb) + 0.52, zb), r: 0.04, c: rnd(s * 3 + sx) });
      }
      // Braces from the end posts down into the bank, so the bridge is bedded, not floating.
      for (const [zEnd, dir] of [[z0, -1], [z1, 1]] as const) {
        const d = deck(zEnd);
        const gz = zEnd + dir * 0.95;
        segs.push({ a: V(x, d - 0.15, zEnd), b: V(x, fieldHeight(x, gz) - 0.05, gz), r: 0.06, c: rnd(zEnd + sx) });
      }
    }
    // Three log stringers under the deck.
    for (const lx of [-0.95, 0, 0.95]) {
      for (let s = 0; s < 8; s++) {
        const za = z0 - 0.4 + ((z1 - z0 + 0.8) * s) / 8;
        const zb = z0 - 0.4 + ((z1 - z0 + 0.8) * (s + 1)) / 8;
        segs.push({ a: V(bx + lx, deck(Math.max(z0, za)) - 0.2, za), b: V(bx + lx, deck(Math.min(z1, zb)) - 0.2, zb), r: 0.12, c: rnd(s + lx * 5) });
      }
    }
    // Sill beams lying across the banks under each end of the deck.
    for (const [zEnd, dir] of [[z0, -1], [z1, 1]] as const) {
      const z = zEnd + dir * 0.55;
      const y = fieldHeight(bx, z) + 0.06;
      segs.push({ a: V(bx - 1.7, y, z), b: V(bx + 1.7, y, z), r: 0.14, c: rnd(zEnd) });
    }
    const rocks: { x: number; y: number; z: number; s: number; r: number; k: number }[] = [];
    for (const [zEnd, dir] of [[z0, -1], [z1, 1]] as const) {
      for (let j = 0; j < 4; j++) {
        const x = bx + (j - 1.5) * 0.95 + (rnd(j + zEnd) - 0.5) * 0.3;
        const z = zEnd + dir * (0.9 + rnd(j * 3 + zEnd) * 0.35);
        rocks.push({ x, y: fieldHeight(x, z), z, s: 0.34 + rnd(j + 9 + zEnd) * 0.2, r: j * 1.3 + zEnd, k: j });
      }
    }
    return { pl, segs, rocks, topPts, bx };
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const wood = [new THREE.Color("#7a5a3a"), new THREE.Color("#66492e"), new THREE.Color("#8a6a46"), new THREE.Color("#5a4129")];
    const P = planks.current;
    if (P) {
      data.pl.forEach((p, i) => {
        e.set(-p.pitch + p.roll, p.yaw, 0, "YXZ");
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.w, 1, p.l));
        P.setMatrixAt(i, m);
        c.copy(wood[i % 4]!).multiplyScalar(0.84 + p.c * 0.3);
        P.setColorAt(i, c);
      });
      P.instanceMatrix.needsUpdate = true;
      if (P.instanceColor) P.instanceColor.needsUpdate = true;
      P.computeBoundingSphere();
    }
    const O = poles.current;
    if (O) {
      const up = new THREE.Vector3(0, 1, 0);
      const d = new THREE.Vector3();
      data.segs.forEach((s, i) => {
        d.subVectors(s.b, s.a);
        const L = d.length();
        q.setFromUnitVectors(up, d.normalize());
        m.compose(new THREE.Vector3().addVectors(s.a, s.b).multiplyScalar(0.5), q, new THREE.Vector3(s.r, L + 0.02, s.r));
        O.setMatrixAt(i, m);
        c.copy(wood[(i + 1) % 4]!).multiplyScalar(0.78 + s.c * 0.3);
        O.setColorAt(i, c);
      });
      O.instanceMatrix.needsUpdate = true;
      if (O.instanceColor) O.instanceColor.needsUpdate = true;
      O.computeBoundingSphere();
    }
    const C = caps.current;
    if (C) {
      data.topPts.forEach((p, i) => {
        m.compose(new THREE.Vector3(p.x, p.y + 0.07, p.z), new THREE.Quaternion(), new THREE.Vector3(0.1, 0.16, 0.1));
        C.setMatrixAt(i, m);
        c.copy(wood[(i + 2) % 4]!).multiplyScalar(0.75);
        C.setColorAt(i, c);
      });
      C.instanceMatrix.needsUpdate = true;
      if (C.instanceColor) C.instanceColor.needsUpdate = true;
      C.computeBoundingSphere();
    }
  }, [data]);

  return (
    <group>
      <instancedMesh ref={planks} args={[PLANK, undefined, data.pl.length]} castShadow receiveShadow>
        {lamb("#ffffff", { kind: "wood" })}
      </instancedMesh>
      <instancedMesh ref={poles} args={[POLE, undefined, data.segs.length]} castShadow>
        {lamb("#ffffff", { kind: "wood" })}
      </instancedMesh>
      <instancedMesh ref={caps} args={[CAP, undefined, data.topPts.length]} castShadow>
        {lamb("#ffffff", { kind: "wood" })}
      </instancedMesh>
      {data.rocks.map((r, i) => (
        <mesh key={i} geometry={rockGeo(1, r.k % 6)} position={[r.x, r.y + 0.04, r.z]} rotation={[0, r.r, 0]} scale={[r.s * 1.2, r.s * 0.8, r.s]} castShadow receiveShadow>
          {lamb(i % 2 ? "#8d8272" : "#7a7062", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

/** Flat-topped stones along the banks and a few stepping stones, half buried, never in a line. */
function BrookStones() {
  const spots = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; r: number; k: number; w: boolean }[] = [];
    let n = 0;
    for (let x = KEEP_BROOK.x0 + 2; x < KEEP_BROOK.x1 - 1; x += 1.7 + rnd(x) * 1.6) {
      const side = rnd(x * 3) < 0.5 ? -1 : 1;
      const off = KEEP_BROOK.half * (1.0 + rnd(x * 7) * 0.95);
      const z = keepBrookZ(x) + side * off;
      if (Math.abs(x - KEEP_BRIDGE.x) < 2.2 && Math.abs(z - keepBrookZ(KEEP_BRIDGE.x)) < 4.5) continue;
      const s = 0.18 + rnd(x * 5) * 0.34;
      out.push({ x, y: fieldHeight(x, z), z, s, r: x * 2.3, k: n++ % 6, w: false });
    }
    // Stepping stones in the shallows.
    for (let i = 0; i < 6; i++) {
      const x = -9 + i * 1.5 + (rnd(i + 40) - 0.5) * 0.4;
      const z = keepBrookZ(x) + (rnd(i + 50) - 0.5) * 1.1;
      if (keepBrookU(x, z) < 0.4) continue;
      out.push({ x, y: fieldHeight(x, z) + 0.12, z, s: 0.3 + rnd(i + 60) * 0.12, r: i * 1.7, k: (i + 2) % 6, w: true });
    }
    return out;
  }, []);
  return (
    <group>
      {spots.map((p, i) => (
        <mesh key={i} geometry={rockGeo(1, p.k)} position={[p.x, p.y + p.s * (p.w ? 0.05 : 0.12), p.z]} rotation={[0, p.r, 0]} scale={[p.s * 1.25, p.s * (p.w ? 0.4 : 0.7), p.s]} castShadow receiveShadow>
          {lamb(i % 3 === 0 ? "#9a8f7c" : i % 3 === 1 ? "#80766a" : "#a39682", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

export function KeepBrookAndBridge() {
  const pts = useMemo(() => keepBrookPts(2), []);
  return (
    <group>
      <LushRiver pts={pts} w={KEEP_BROOK.half * 1.9} lift={0.16} bank={0.5} />
      <SpringHead pts={pts} half={KEEP_BROOK.half * 0.8} bank={0.5} />
      <SpringHead pts={pts} half={KEEP_BROOK.half * 0.8} bank={0.5} sink />
      <BrookStones />
      <BrookBridge />
    </group>
  );
}
