import { payOnce } from "./discovery";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { brookBedY, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { LushTree, treeMaterial } from "./lush/trees";
import { BARK, LEAF, REG, crownMasses, curve, finish, leafCrown, newBuf, tube } from "./lush/treeKit";
import { seeded } from "./lush/grid";
import { rockGeo, rockSolidMaterial } from "./rockMat";
import { useGame } from "../store";
import { sfx } from "../audio";
import { CLIMB, MOUTH_0, MOUTH_1, MOUTH_HALF, TREE, VALLEY, passageZ, treeLift } from "./giantTreeData";

// ---- Look pass 3c: the giant tree as a real tree (was a bark box with six green cones). One geometry, the shared
// lush tree material: a vast furrowed trunk raised on buttress roots over the hollow, arched root ribs for the
// tunnel and both mouths, huge limbs (one reaching down to the climb's high branch) and a broad leaf-card crown.
const gtTaper = (n: number, r0: number, r1: number, pw = 1) => Array.from({ length: n }, (_, i) => r0 + (r1 - r0) * Math.pow(i / (n - 1), pw));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const giantCache = new Map<string, THREE.BufferGeometry>();
/** Local to the tree base (TREE.x, heightAt(TREE), TREE.z). */
export function giantGeo(lite: boolean) {
  const key = lite ? "L" : "H";
  const hit = giantCache.get(key);
  if (hit) return hit;
  const rnd = seeded(31207);
  const buf = newBuf();
  const y0 = heightAt(TREE.x, TREE.z);
  const gy = (lx: number, lz: number) => heightAt(TREE.x + lx, TREE.z + lz) - y0;
  const pz = (lx: number) => passageZ(TREE.x + lx) - TREE.z;
  const inPassage = (lx: number, lz: number, pad: number) => lx > MOUTH_0 - TREE.x - pad && lx < MOUTH_1 - TREE.x + pad && Math.abs(lz - pz(Math.max(MOUTH_0 - TREE.x, Math.min(MOUTH_1 - TREE.x, lx)))) < MOUTH_HALF + pad;
  // trunk: stands on the hollow's roof and the buttresses
  const top = V3(2, 43, -1);
  const trunk = curve(V3(0.5, 6.4, 1), top, V3(1.2, 0, -0.6), lite ? 8 : 14);
  tube(buf, trunk, gtTaper(trunk.length, 11.5, 3.2, 0.75), { sides: lite ? 18 : 30, pal: BARK, type: 1, barkScale: 0.2, rnd, flare: 0.3, lobes: 7 });
  // buttress roots: from the lower trunk out and down to the ground, never across the passage
  const legs = lite ? 10 : 14;
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    const d = V3(Math.cos(a), 0, Math.sin(a));
    const fr = 15.5 + rnd() * 4;
    const fx = d.x * fr, fz = 1 + d.z * fr;
    const mx = d.x * fr * 0.62, mz = 1 + d.z * fr * 0.62;
    if (inPassage(fx, fz, 2.8) || inPassage(mx, mz, 2.8)) continue;
    const from = V3(d.x * 6.5, 15 + rnd() * 4, 1 + d.z * 6.5);
    const to = V3(fx, gy(fx, fz) - 1.2, fz);
    const pts = curve(from, to, V3(d.x * 2.5, 2.5, d.z * 2.5), lite ? 5 : 8);
    tube(buf, pts, gtTaper(pts.length, 5.6 + rnd() * 1.2, 1.4, 0.8), { sides: lite ? 8 : 12, pal: BARK, type: 1, barkScale: 0.2, rnd, groundAO: true });
  }
  // arched root ribs over the hollow (a vault you walk through), wider where the root pocket opens to the south
  const rib = (lx: number, W: number, Ws: number, H: number, r: number) => {
    const zc = pz(lx);
    const pts: THREE.Vector3[] = [V3(lx, gy(lx, zc + W) - 0.8, zc + W)];
    const n = lite ? 8 : 12;
    for (let k = 0; k <= n; k++) {
      const th = (k / n) * Math.PI;
      const w = th < Math.PI / 2 ? W : Ws;
      const base = gy(lx, zc);
      pts.push(V3(lx + (rnd() - 0.5) * 0.4, base + Math.sin(th) * H, zc + Math.cos(th) * w));
    }
    pts.push(V3(lx, gy(lx, zc - Ws) - 0.8, zc - Ws));
    const radii = pts.map((_, k) => r * (1.15 - 0.3 * Math.sin((k / (pts.length - 1)) * Math.PI)));
    tube(buf, pts, radii, { sides: lite ? 6 : 9, pal: BARK, type: 1, barkScale: 0.2, rnd, groundAO: true });
  };
  const nRibs = 16;
  for (let i = 0; i <= nRibs; i++) {
    const lx = MOUTH_0 - TREE.x + ((MOUTH_1 - MOUTH_0) * i) / nRibs;
    const pocket = Math.abs(lx - 2) < 3.6;
    rib(lx, 5.9, pocket ? 10.5 : 5.9, 7.6, 1.6);
  }
  rib(MOUTH_0 - TREE.x, 7.2, 7.2, 11, 2.5);
  rib(MOUTH_1 - TREE.x, 7.2, 7.2, 11, 2.5);
  // the climb's high branch: a great limb reaching down to the top step
  const step = CLIMB[CLIMB.length - 1]!;
  const sx = step.x - TREE.x, sz = step.z - TREE.z;
  const limb = curve(V3(sx * 0.35, 24, sz * 0.35), V3(sx * 1.08, gy(sx, sz) + step.y - 1.0, sz * 1.08), V3(0, 2.5, 0), lite ? 5 : 8);
  tube(buf, limb, gtTaper(limb.length, 3.0, 1.3), { sides: lite ? 7 : 10, pal: BARK, type: 1, barkScale: 0.2, rnd });
  // crown
  const c = V3(2, 47, -1);
  const R = 21, H = 10.5;
  const masses = crownMasses(rnd, c, R, H, 9);
  for (let i = 1; i < masses.length; i++) {
    const m = masses[i]!;
    const from = V3(top.x * 0.75, 30 + rnd() * 6, top.z * 0.75);
    const to = m.p.clone().lerp(c, 0.3);
    const pts = curve(from, to, V3(0, (to.y - from.y) * 0.35, 0), lite ? 4 : 6);
    tube(buf, pts, gtTaper(pts.length, 3.2, 0.7), { sides: lite ? 6 : 9, pal: BARK, type: 1, barkScale: 0.2, rnd, sway: 0.01 });
  }
  leafCrown(buf, rnd, { c, R, H }, masses, { clusters: lite ? 260 : 720, cards: lite ? 2 : 3, size: lite ? 5.6 : 4.2, pal: LEAF, reg: REG.broad, sway: 0.04 });
  const g = finish(buf);
  giantCache.set(key, g);
  return g;
}

function Tunnel() {
  const ribs = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = MOUTH_0 + (MOUTH_1 - MOUTH_0) * t;
    const z = passageZ(x);
    const y = heightAt(x, z);
    ribs.push({ x, y, z, t });
  }
  return (
    <group>
      {ribs.map((r, i) => (
        <group key={i} position={[r.x, r.y, r.z]}>
          {i % 5 === 1 ? (
            <mesh position={[0.8, 0.28, -1.2]}>
              <coneGeometry args={[0.28, 0.4, 6]} />
              {lamb(i % 2 ? "#c45a48" : "#d8c060")}
            </mesh>
          ) : null}
          {i % 6 === 3 ? (
            <mesh position={[-1.4, 4.2, 0.4]} rotation={[0.4, 0, 0.2]}>
              <boxGeometry args={[0.15, 2.4, 0.8]} />
              {lamb("#e8d9a0", { emissive: "#ffe7a0", emit: 0.55 })}
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}

function Trunk() {
  const y = heightAt(TREE.x, TREE.z);
  const lite = live.quality !== "high";
  return (
    <group position={[TREE.x, y, TREE.z]}>
      <mesh geometry={giantGeo(lite)} material={treeMaterial()} castShadow receiveShadow />
      {/* Vine at the mouth: hangs from the underside of the trunk. */}
      <mesh position={[-6, 6.0, -MOUTH_HALF - 0.2]}>
        <cylinderGeometry args={[0.1, 0.16, 6.0, 6]} />
        {lamb("#2f6a34")}
      </mesh>
    </group>
  );
}

function ValleyBowl() {
  const y = heightAt(VALLEY.x, VALLEY.z);
  const segs = 18;
  return (
    <group>
      {Array.from({ length: segs }, (_, i) => {
        const a = (i / segs) * Math.PI * 2;
        let d = a - Math.PI;
        if (d > Math.PI) d -= Math.PI * 2;
        if (Math.abs(d) < 0.55) return null;
        const x = VALLEY.x + Math.cos(a) * 24;
        const z = VALLEY.z + Math.sin(a) * 24;
        const gy = heightAt(x, z);
        return (
          <mesh key={i} geometry={rockGeo(1, i % 6)} material={rockSolidMaterial(i % 2 ? "#8a7a66" : "#7a6c5a", 0.075, 1.15)} position={[x, gy + 4.5, z]} rotation={[0, -a + 0.3 * Math.sin(i * 2.1), 0]} scale={[3.6, 7.2, 5.4]} castShadow receiveShadow />
        );
      })}
      <mesh position={[VALLEY.x, y + 0.04, VALLEY.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[16, 20]} />
        {lamb("#6a9a48")}
      </mesh>
      <mesh position={[VALLEY.x + 4, y + 0.08, VALLEY.z + 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.2, 16]} />
        {lamb("#3a88b0")}
      </mesh>
      {/* the valley stone (its cache is a quest trigger by position) */}
      <mesh geometry={rockGeo(1, 4)} material={rockSolidMaterial("#cfc6b8", 0.09, 1.0)} position={[VALLEY.x - 6, y + 1.3, VALLEY.z + 4]} scale={[0.75, 1.75, 0.55]} castShadow receiveShadow />
      <Deer />
    </group>
  );
}

function Deer() {
  const ref = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * 0.25;
    const x = VALLEY.x + Math.sin(t) * 6;
    const z = VALLEY.z - 6 + Math.cos(t * 0.8) * 3;
    ref.current.position.set(x, heightAt(x, z), z);
    ref.current.rotation.y = t;
    // An easy walk: diagonal pairs swing together, cadence matched to its ~1.5 m/s drift.
    const ph = clock.elapsedTime * 5.2;
    legs.current.forEach((l, i) => {
      if (l) l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.38;
    });
  });
  // It used to be a body, head and ears with no legs, hovering half a metre over the valley floor.
  const legAt: [number, number][] = [
    [-0.13, -0.32],
    [0.13, -0.32],
    [-0.13, 0.32],
    [0.13, 0.32],
  ];
  return (
    <group ref={ref}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[0.4, 0.45, 0.9]} />
        {lamb("#8a5a32")}
      </mesh>
      <mesh position={[0, 1.05, -0.45]} castShadow>
        <boxGeometry args={[0.22, 0.28, 0.28]} />
        {lamb("#a07040")}
      </mesh>
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, 1.35, -0.5]}>
          <boxGeometry args={[0.06, 0.28, 0.06]} />
          {lamb("#6a4a30")}
        </mesh>
      ))}
      {legAt.map(([x, z], i) => (
        <group
          key={i}
          ref={(el) => {
            legs.current[i] = el;
          }}
          position={[x, 0.52, z]}
        >
          <mesh position={[0, -0.26, 0]} castShadow>
            <boxGeometry args={[0.07, 0.52, 0.07]} />
            {lamb("#6a4a30")}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ForestLane() {
  const spots = [
    [250, 58],
    [268, 88],
    [286, 48],
    [274, 96],
    [240, 78],
    [296, 90],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => {
        const y = heightAt(x!, z!);
        return (
          <LushTree key={i} kind="pine" variant={i} scale={0.62 + (i % 3) * 0.06} position={[x!, y - 0.1, z!]} rotation={[0, i * 1.7, 0]} />
        );
      })}
      {/* Run 140: the brook follows the valley floor (it was one flat 46 m plane at the centre's height: ~2 m in the air at one end, buried at the other). */}
      <mesh geometry={brookGeo()} position={[270, 0, 50]}>
        {lamb("#2a6aaa")}
      </mesh>
      <mesh position={[270, brookY(0) + 0.12, 50]} castShadow>
        <boxGeometry args={[1.4, 0.28, 4.2]} />
        {lamb("#6a5340", { kind: "wood" })}
      </mesh>
    </group>
  );
}

let brook: THREE.BufferGeometry | null = null;
/** Brook surface t metres along it: 0.2 m over its carved bed (field.ts brookChannel). */
function brookY(t: number) {
  return brookBedY(t) + 0.2;
}
function brookGeo() {
  if (brook) return brook;
  const g = new THREE.PlaneGeometry(46, 3.0, 23, 1);
  g.rotateZ(0.12);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const ax = Math.cos(0.12);
  const az = -Math.sin(0.12);
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, brookY(pos.getX(i) * ax + pos.getZ(i) * az));
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  brook = g;
  return g;
}

export function GiantTree() {
  const seen = useRef(false);
  const pocket = useRef(false);
  const branch = useRef(false);
  const stone = useRef(false);
  useFrame(() => {
    const zc = passageZ(live.x);
    const emerging = live.x > MOUTH_1 - 2 && Math.abs(live.z - passageZ(MOUTH_1)) < 6;
    if (!seen.current && emerging && !useGame.getState().quests?.sawValley) {
      seen.current = true;
      useGame.getState().setQuest("sawValley", 1);
      live.banner = "A hidden valley.";
      live.objective = "The tree was the door.";
      sfx.chime();
    }
    const midZ = passageZ(TREE.x + 2);
    if (!pocket.current && Math.abs(live.x - (TREE.x + 2)) < 2.4 && live.z < midZ - 5 && live.z > midZ - 9) {
      pocket.current = true;
      if (!useGame.getState().quests?.treePocket) {
        useGame.getState().setQuest("treePocket", 1);
        payOnce("giantTree#1", 16);
        live.banner = "A pocket in the roots.";
        sfx.chime();
      }
    }
    const top = CLIMB[CLIMB.length - 1]!;
    if (!branch.current && Math.hypot(live.x - top.x, live.z - top.z) < 2 && !useGame.getState().quests?.treeBranch) {
      branch.current = true;
      useGame.getState().setQuest("treeBranch", 1);
      payOnce("giantTree#2", 20);
      live.banner = "A cache on the high branch. +20 rupees.";
      sfx.chime();
    }
    if (!stone.current && Math.hypot(live.x - (VALLEY.x - 6), live.z - (VALLEY.z + 4)) < 1.8 && !useGame.getState().quests?.valleyStone) {
      stone.current = true;
      useGame.getState().setQuest("valleyStone", 1);
      payOnce("giantTree#3", 14);
      live.banner = "A cache under the valley stone. +14 rupees.";
      sfx.ok();
    }
  });
  const y = heightAt(TREE.x, TREE.z);
  return (
    <group>
      <Trunk />
      <Tunnel />
      <ValleyBowl />
      <ForestLane />
      {CLIMB.map((p, i) => {
        const lift = treeLift(p.x, p.z);
        const h = Math.max(0.5, lift);
        const gy = heightAt(p.x, p.z);
        return (
          <mesh key={i} position={[p.x, gy - lift + h * 0.5, p.z]} rotation={[0, i * 1.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.75, 2.05, h, 11]} />
            {lamb("#7a5a3a", { kind: "wood" })}
          </mesh>
        );
      })}
      <mesh position={[TREE.x + 2, y + 1.2, passageZ(TREE.x + 2) - 7]}>
        <boxGeometry args={[2.2, 1.6, 0.3]} />
        {lamb("#c4a060")}
      </mesh>
      <mesh position={[TREE.x + 2, y + 0.4, passageZ(TREE.x + 2) - 7.4]}>
        <boxGeometry args={[0.8, 0.8, 0.8]} />
        {lamb("#e8d48a")}
      </mesh>
    </group>
  );
}
