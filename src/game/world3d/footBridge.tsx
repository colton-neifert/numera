/**
 * Run 290: the east-stream crossing (STREAM_BRIDGE) was 14 flat grey slabs that read as a plank strip floating
 * across the field. Now it is a timber footbridge that sits on the banks: stone footings at both ends, two log
 * stringers, cross planks with small gaps and colour variation, posts that go down into the ground/stream bed and
 * a pole handrail. Walk height is unchanged (field.ts streamBridgeDeck is still the deck top).
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { fieldHeight, STREAM_BRIDGE, streamBridgeDeck } from "./field";
import { lamb } from "./mats";
import { rockGeo } from "./rockMat";

const PLANK = new RoundedBoxGeometry(0.26, 0.08, 1, 1, 0.025);
const POLE = new THREE.CylinderGeometry(1, 1, 1, 7);

function rnd(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function FootBridge() {
  const B = STREAM_BRIDGE;
  const planks = useRef<THREE.InstancedMesh>(null);
  const poles = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const len = B.x1 - B.x0;
    const pl: { x: number; y: number; rot: number; w: number; dz: number; c: number; tilt: number }[] = [];
    const n = Math.floor(len / 0.3);
    for (let i = 0; i <= n; i++) {
      const x = B.x0 + (len * i) / n;
      const y = streamBridgeDeck(x);
      const rot = Math.atan2(streamBridgeDeck(x + 0.2) - streamBridgeDeck(x - 0.2), 0.4);
      pl.push({ x, y: y - 0.04, rot, w: B.half * 2 * (0.94 + rnd(i) * 0.08), dz: (rnd(i + 9) - 0.5) * 0.08, c: rnd(i + 3), tilt: (rnd(i + 5) - 0.5) * 0.03 });
    }
    // Posts every ~2.6 m, both sides, from rail height down into the ground (or the stream bed).
    const po: { x: number; y: number; z: number; h: number; r: number; rx?: number; rz?: number }[] = [];
    const np = Math.max(2, Math.round(len / 2.6));
    for (let i = 0; i <= np; i++) {
      const x = B.x0 + (len * i) / np;
      const top = streamBridgeDeck(x) + 0.95;
      for (const s of [-1, 1]) {
        const z = B.z + s * (B.half - 0.08);
        const g = Math.min(fieldHeight(x, z), streamBridgeDeck(x) - 0.2) - 0.5;
        po.push({ x, y: (top + g) / 2, z, h: top - g, r: 0.075 });
      }
    }
    // Handrail poles and the two log stringers under the planks, piecewise along the arch.
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      const xa = B.x0 + (len * i) / segs;
      const xb = B.x0 + (len * (i + 1)) / segs;
      const ya = streamBridgeDeck(xa);
      const yb = streamBridgeDeck(xb);
      const L = Math.hypot(xb - xa, yb - ya);
      const rz = Math.atan2(yb - ya, xb - xa) - Math.PI / 2;
      for (const s of [-1, 1]) {
        po.push({ x: (xa + xb) / 2, y: (ya + yb) / 2 + 0.92, z: B.z + s * (B.half - 0.08), h: L + 0.04, r: 0.045, rz });
        po.push({ x: (xa + xb) / 2, y: (ya + yb) / 2 - 0.14, z: B.z + s * (B.half - 0.32), h: L + 0.06, r: 0.11, rz });
      }
    }
    const rocks: { x: number; y: number; z: number; s: number; r: number }[] = [];
    [B.x0, B.x1].forEach((x, k) => {
      for (let j = 0; j < 5; j++) {
        const z = B.z + (j - 2) * (B.half * 0.75);
        const xx = x + (k ? -1 : 1) * (0.2 + rnd(j + k * 7) * 0.4);
        rocks.push({ x: xx, y: fieldHeight(xx, z) + 0.05, z, s: 0.38 + rnd(j * 3 + k) * 0.22, r: j * 1.3 + k });
      }
    });
    return { pl, po, rocks };
  }, [B]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const wood = [new THREE.Color("#6e5438"), new THREE.Color("#5a4430"), new THREE.Color("#7c6244")];
    const P = planks.current;
    if (P) {
      data.pl.forEach((p, i) => {
        e.set(p.tilt, 0, p.rot);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(p.x, p.y, B.z + p.dz), q, new THREE.Vector3(1, 1, p.w));
        P.setMatrixAt(i, m);
        c.copy(wood[i % 3]!).multiplyScalar(0.85 + p.c * 0.3);
        P.setColorAt(i, c);
      });
      P.instanceMatrix.needsUpdate = true;
      if (P.instanceColor) P.instanceColor.needsUpdate = true;
      P.computeBoundingSphere();
    }
    const O = poles.current;
    if (O) {
      data.po.forEach((p, i) => {
        e.set(0, 0, p.rz ?? 0);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.r, p.h, p.r));
        O.setMatrixAt(i, m);
        c.copy(wood[(i + 1) % 3]!).multiplyScalar(0.8 + rnd(i) * 0.25);
        O.setColorAt(i, c);
      });
      O.instanceMatrix.needsUpdate = true;
      if (O.instanceColor) O.instanceColor.needsUpdate = true;
      O.computeBoundingSphere();
    }
  }, [data, B.z]);

  return (
    <group>
      <instancedMesh ref={planks} args={[PLANK, undefined, data.pl.length]} castShadow receiveShadow>
        {lamb("#ffffff", { kind: "wood" })}
      </instancedMesh>
      <instancedMesh ref={poles} args={[POLE, undefined, data.po.length]} castShadow>
        {lamb("#ffffff", { kind: "wood" })}
      </instancedMesh>
      {data.rocks.map((r, i) => (
        <mesh key={i} geometry={rockGeo(1)} position={[r.x, r.y, r.z]} rotation={[0, r.r, 0]} scale={[r.s, r.s * 0.6, r.s]} castShadow receiveShadow>
          {lamb(i % 2 ? "#7a7468" : "#8a8376", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}
