import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { live } from "./live";
import { sfx } from "../audio";
import { consumeJump, consumeSwing, moveAxes } from "../input";
import { raftInput, raftSfx } from "./raftPlay";
import { RAFTS, RAFT_DECK, RAFT_HALF_L, RAFT_HALF_W, RAFT_HERO_Z, RAFT_MAST_Z, raftWater, sailPuff, type Raft } from "./raftSail";

/**
 * NUM-8 RAFT_SAIL (Run 532): the art for the big-lake rafts. Per raft (only within SEE m of the hero):
 * 1 merged mesh for the logs, cross beams, rope lashings, mast and yard (vertex colours, one material),
 * 1 cloth sail (9 x 7 grid, puffed out on the CPU from the sail fill: 80 verts, cheap),
 * 1 Gale Leaf (tied to the mast; in his hand, sweeping toward the sail, while he rides),
 * 1 instanced mesh of gust streaks + leaves that fly from the leaf into the sail after a fan (hidden otherwise).
 * About 4 draw calls a raft and one raft in view at a time on the iPad. Original art.
 */
const SEE = 220;
export const SAIL_W = 2.3;
export const SAIL_H = 2.2;
export const SAIL_Y0 = 0.82; // sail foot above the deck
const MAST_H = 3.5;
const GUSTS = 14;

function tint(g: THREE.BufferGeometry, hex: string, jitter = 0.06, seed = 1) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (Math.sin(i * 12.9898 + seed * 78.233) * 0.5) * jitter;
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

export function hullGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const logs = 8;
  const r = (RAFT_HALF_W * 2) / logs / 2;
  const woods = ["#8a5a32", "#9a6838", "#7d522e", "#94633a", "#86592f", "#9b6a3c", "#83542d", "#936236"];
  // Solid timber core under the logs so water never clips through gaps between logs
  const core = new THREE.BoxGeometry(RAFT_HALF_W * 1.92, r * 1.35, RAFT_HALF_L * 1.88);
  core.translate(0, RAFT_DECK - r * 0.92, 0);
  parts.push(tint(core, "#5d3b1e", 0.08, 99));
  for (let i = 0; i < logs; i++) {
    const len = RAFT_HALF_L * 2 * (i === 0 || i === logs - 1 ? 0.95 : 1) + (i % 2) * 0.08;
    const g = new THREE.CylinderGeometry(r * 1.04, r * 1.08, len, 10, 1);
    g.rotateX(Math.PI / 2);
    g.translate(-RAFT_HALF_W + r + i * r * 2, RAFT_DECK - r * 0.85, (i % 3) * 0.03 - 0.03);
    parts.push(tint(g, woods[i]!, 0.12, i));
    // pale cut ends
    for (const s of [-1, 1]) {
      const e = new THREE.CircleGeometry(r * 0.96, 10);
      e.rotateY(s > 0 ? 0 : Math.PI);
      e.translate(-RAFT_HALF_W + r + i * r * 2, RAFT_DECK - r * 0.85, s * (len / 2 + 0.004) + (i % 3) * 0.03 - 0.03);
      parts.push(tint(e, "#d9b27a", 0.08, i + 9));
    }
  }
  // Sturdy cross beams + deck planks + rope lashings + side gunwale rails
  for (const z of [-RAFT_HALF_L * 0.72, 0.15, RAFT_HALF_L * 0.72]) {
    const b = new THREE.BoxGeometry(RAFT_HALF_W * 2 + 0.18, 0.12, 0.24);
    b.translate(0, RAFT_DECK + 0.01, z);
    parts.push(tint(b, "#6b4526", 0.1, z));
    for (const x of [-RAFT_HALF_W * 0.65, RAFT_HALF_W * 0.65]) {
      const t = new THREE.TorusGeometry(0.18, 0.036, 5, 10);
      t.rotateY(Math.PI / 2);
      t.translate(x, RAFT_DECK - 0.04, z);
      parts.push(tint(t, "#d6c08a", 0.08, x + z));
    }
  }
  for (const s of [-1, 1]) {
    const rail = new THREE.BoxGeometry(0.14, 0.16, RAFT_HALF_L * 1.72);
    rail.translate(s * (RAFT_HALF_W - 0.06), RAFT_DECK + 0.08, 0);
    parts.push(tint(rail, "#734a28", 0.08, s * 17));
  }
  // mast, its foot block, the yard (top spar) and the boom (bottom spar)
  const mast = new THREE.CylinderGeometry(0.065, 0.085, MAST_H, 8);
  mast.translate(0, RAFT_DECK + MAST_H / 2, RAFT_MAST_Z);
  parts.push(tint(mast, "#7a4f2b", 0.06, 3));
  const foot = new THREE.BoxGeometry(0.34, 0.16, 0.34);
  foot.translate(0, RAFT_DECK + 0.08, RAFT_MAST_Z);
  parts.push(tint(foot, "#5e3c20", 0.05, 4));
  for (const [y, w] of [[RAFT_DECK + SAIL_Y0 + SAIL_H + 0.04, SAIL_W + 0.3], [RAFT_DECK + SAIL_Y0 - 0.03, SAIL_W + 0.1]] as const) {
    const sp = new THREE.CylinderGeometry(0.04, 0.04, w, 6);
    sp.rotateZ(Math.PI / 2);
    sp.translate(0, y, RAFT_MAST_Z - 0.08);
    parts.push(tint(sp, "#80542e", 0.05, y));
  }
  // a little pennant knob on top
  const knob = new THREE.SphereGeometry(0.09, 8, 6);
  knob.translate(0, RAFT_DECK + MAST_H + 0.05, RAFT_MAST_Z);
  parts.push(tint(knob, "#e0a640", 0.04, 5));
  const all = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  all.computeVertexNormals();
  return all;
}

export function leafGeo() {
  // A big rounded leaf (about 1.1 m) with a short stem, drawn in the XY plane, stem at the origin, tip up +y.
  const s = new THREE.Shape();
  s.moveTo(0, 0.12);
  s.bezierCurveTo(0.46, 0.22, 0.5, 0.78, 0, 1.12);
  s.bezierCurveTo(-0.5, 0.78, -0.46, 0.22, 0, 0.12);
  const g = new THREE.ShapeGeometry(s, 10);
  // a gentle cup so it reads as a leaf, not a card
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.18 * Math.pow(p.getX(i) / 0.5, 2) + 0.05 * Math.sin(p.getY(i) * 3));
  const stem = new THREE.CylinderGeometry(0.025, 0.03, 0.34, 5);
  stem.translate(0, -0.02, 0);
  const vein = new THREE.CylinderGeometry(0.012, 0.018, 0.95, 4);
  vein.translate(0, 0.6, 0.02);
  const all = mergeGeometries([tint(g.toNonIndexed(), "#4f9e3f", 0.1, 2), tint(stem.toNonIndexed(), "#6b8a2e", 0.05, 3), tint(vein.toNonIndexed(), "#9fd16a", 0.05, 4)])!;
  all.computeVertexNormals();
  return all;
}

function RaftOne({ r, hull, hullMat, sailMat, leaf, leafMat, gustMat }: { r: Raft; hull: THREE.BufferGeometry; hullMat: THREE.Material; sailMat: THREE.Material; leaf: THREE.BufferGeometry; leafMat: THREE.Material; gustMat: THREE.Material }) {
  const root = useRef<THREE.Group>(null);
  const sailRef = useRef<THREE.Mesh>(null);
  const leafRef = useRef<THREE.Group>(null);
  const gustRef = useRef<THREE.InstancedMesh>(null);
  const sail = useMemo(() => {
    const g = new THREE.PlaneGeometry(SAIL_W, SAIL_H, 8, 6);
    g.translate(0, RAFT_DECK + SAIL_Y0 + SAIL_H / 2, RAFT_MAST_Z - 0.1);
    tint(g, "#f1e4c4", 0.04, 7);
    // two warm stripes across the cloth (painted in the vertex colours)
    const p = g.attributes.position;
    const c = g.attributes.color as THREE.BufferAttribute;
    const stripe = new THREE.Color("#d9793a");
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) - RAFT_DECK - SAIL_Y0) / SAIL_H;
      if (Math.abs(v - 0.5) < 0.09) c.setXYZ(i, stripe.r, stripe.g, stripe.b);
    }
    return { g, base: Float32Array.from(p.array as Float32Array) };
  }, []);
  const gustGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.11, 1.2);
    g.rotateX(-Math.PI / 2); // lies along z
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
    const near = Math.hypot(r.x - live.x, r.z - live.z) < SEE;
    g.visible = near;
    if (!near) return;
    const t = live.playT;
    const surf = raftWater(r.x, r.z)?.surf ?? 0;
    const rideMe = live.raft >= 0 && RAFTS[live.raft] === r;
    g.position.set(r.x, surf + Math.sin(t * 1.3 + r.phase) * 0.045 - r.bump * 0.05, r.z);
    g.rotation.set(Math.sin(t * 1.1 + r.phase) * 0.025 + r.bump * 0.05, r.yaw, Math.sin(t * 0.9 + r.phase * 2) * 0.03, "YXZ");
    // Sail: puff the cloth forward (local -z) in the middle, pinned at the mast edges, plus a soft flutter.
    const puff = sailPuff(r);
    const flutter = 0.05 + 0.04 * Math.sin(t * 2.3 + r.phase);
    if (Math.abs(puff - lastPuff.current) > 0.004 || puff < 0.6) {
      lastPuff.current = puff;
      const p = sail.g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = sail.base[i * 3];
        const y = sail.base[i * 3 + 1];
        const u = x / (SAIL_W / 2);
        const w = (y - RAFT_DECK - SAIL_Y0) / SAIL_H;
        const belly = (1 - u * u) * Math.sin(Math.PI * Math.min(1, Math.max(0, w * 0.92 + 0.04)));
        const wave = Math.sin(t * 4.1 + u * 2.4 + w * 3.1) * flutter * (1 - puff) * (0.4 + 0.6 * (1 - w));
        p.setZ(i, sail.base[i * 3 + 2] - belly * (0.14 + puff * 0.72) + wave * (1 - u * u));
        p.setX(i, x * (1 - puff * 0.06 * (1 - u * u)));
      }
      p.needsUpdate = true;
      sail.g.computeVertexNormals();
    }
    // Gale Leaf: tied upright on the mast, or in his right hand sweeping from high behind toward the sail.
    const lf = leafRef.current;
    if (lf) {
      if (rideMe) {
        const k = Math.min(1, live.raftFanT / 0.4);
        const sweep = k < 1 ? Math.sin(k * Math.PI) : 0;
        lf.position.set(0.42, RAFT_DECK + 1.05, RAFT_HERO_Z - 0.25);
        lf.rotation.set(-0.35 - sweep * 1.35 + Math.sin(t * 1.6) * 0.04, 0.25, -0.2 + sweep * 0.25);
        lf.scale.setScalar(1);
      } else {
        lf.position.set(0.12, RAFT_DECK + 0.35, RAFT_MAST_Z + 0.14);
        lf.rotation.set(0.12, 0.4, 0.06 + Math.sin(t * 1.4 + r.phase) * 0.05);
        lf.scale.setScalar(0.92);
      }
    }
    // Gust: streaks and a few small leaves fly from the leaf into the sail for ~0.9 s after a fan.
    const gm = gustRef.current;
    if (gm) {
      const life = r.fanT;
      const on = life < 0.95;
      gm.visible = on;
      if (on) {
        for (let i = 0; i < GUSTS; i++) {
          const lag = (i % 5) * 0.06;
          const u = Math.max(0, Math.min(1, (life - lag) / 0.7));
          const sx = Math.sin(i * 3.7) * 0.75;
          const sy = RAFT_DECK + 0.9 + ((i * 0.37) % 1.4);
          const z0 = RAFT_HERO_Z + 0.1;
          const z1 = RAFT_MAST_Z - 0.2 - (i % 3) * 0.5;
          const fade = u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI);
          v.set(sx * (1 - u * 0.35), sy + Math.sin(u * 6 + i) * 0.08, z0 + (z1 - z0) * u);
          const isLeaf = i % 4 === 0;
          e.set(isLeaf ? u * 9 + i : 0, isLeaf ? u * 5 : 0, isLeaf ? u * 7 : 0);
          q.setFromEuler(e);
          sc.set(isLeaf ? 2.2 * fade : 0.9 * fade, 1, isLeaf ? 0.22 * fade : (0.6 + 0.6 * fade) * fade);
          m.compose(v, q, sc);
          gm.setMatrixAt(i, m);
        }
        gm.instanceMatrix.needsUpdate = true;
      }
    }
    void sailRef;
  });
  return (
    <group ref={root}>
      <mesh geometry={hull} material={hullMat} castShadow receiveShadow />
      <mesh ref={sailRef} geometry={sail.g} material={sailMat} castShadow />
      <group ref={leafRef}>
        <mesh geometry={leaf} material={leafMat} />
      </group>
      <instancedMesh ref={gustRef} args={[gustGeo, gustMat, GUSTS]} frustumCulled={false} visible={false} />
    </group>
  );
}

raftSfx.board = () => sfx.raftBoard();
raftSfx.fan = () => sfx.raftFan();
raftSfx.bump = () => sfx.raftBump();
raftSfx.hop = () => sfx.jump();
raftInput.swing = consumeSwing;
raftInput.jump = consumeJump;
raftInput.axes = moveAxes;

export function RaftFleet() {
  const hull = useMemo(() => hullGeo(), []);
  const leaf = useMemo(() => leafGeo(), []);
  const hullMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), []);
  const sailMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), []);
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), []);
  const gustMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f7fff4", transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), []);
  return (
    <group>
      {RAFTS.map((r) => (
        <RaftOne key={r.id} r={r} hull={hull} hullMat={hullMat} sailMat={sailMat} leaf={leaf} leafMat={leafMat} gustMat={gustMat} />
      ))}
    </group>
  );
}
