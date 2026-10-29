// Brief 20 phase 4 (Payton, approved brief 20): Waystone Hollow. North of Oakstead, the castle road's cliff has a
// narrow dark rock gap west of the road gate. Walk in: fade, and you're in a small round clearing walled in by tall
// tan cliffs (the OoT canyon look), with the Waystone in the middle (a tall carved stone with three empty rings: Fire,
// Water, Sun, lit by the jewels you hold), the two old stone wolves beside it, a campfire, a bedroll, and Garrow the
// Waykeeper (dialogue.ts, the real villager rig). Static in this phase: the walk-in cutscene and the fall come next.
// iPad: one merged mesh per material for the still props, vertex colours, no real-time lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { StoneWolf } from "./caveMouth";
import { CASTLE_FIELD, castleFieldD, fieldEdgePoint, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { beginRealm, onSurface } from "./realms";
import { rockDetailMaterial, rockGeo, subdivideRock } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { GARROW_AT, WAY, WAY_BEDROLL, WAY_FIRE, WAY_FLOOR, WAY_GAP_HALF, WAY_LOG, WAY_R, WAY_SPAWN, WAY_STONE, WAY_WOLVES } from "./waystoneShape";

// ---------------------------------------------------------------- the Oakstead side: a dark gap in the road cliff
/** Field-edge angle of the gap: west of the south ("village") road gate, clear of its rock block. */
export const GAP_A = -Math.PI / 2 - 0.3;
const OFF_MOUTH = 12.9; // just outside the outer foot of the cliff (the collider stops you at 12.4)
function edgeFrame() {
  const p = fieldEdgePoint(GAP_A, OFF_MOUTH);
  // outward normal: the gradient of the field distance
  const e = 0.5;
  const gx = castleFieldD(p.x + e, p.z) - castleFieldD(p.x - e, p.z);
  const gz = castleFieldD(p.x, p.z + e) - castleFieldD(p.x, p.z - e);
  const gl = Math.hypot(gx, gz) || 1;
  return { x: p.x, z: p.z, nx: gx / gl, nz: gz / gl };
}
export const GAP = edgeFrame();
/** Where you come back out: at the gap's lip, facing away from the cliff; the walk-through carries him ~3.4 m out. */
export const GAP_OUT = { x: GAP.x + GAP.nx * 0.5, z: GAP.z + GAP.nz * 0.5, yaw: Math.atan2(-GAP.nx, -GAP.nz) };
void CASTLE_FIELD;

function OaksteadGap() {
  const y = heightAt(GAP.x, GAP.z);
  const yaw = Math.atan2(GAP.nx, GAP.nz); // local +z = out from the cliff
  return (
    <group position={[GAP.x, y, GAP.z]} rotation={[0, yaw, 0]}>
      <StaticMerge>
        {/* the recess: dark rock sides and roof, black at the back, set into the outer face */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (WAY_GAP_HALF + 0.35), 2.4, -1.6]} rotation={[0, s * 0.08, 0]}>
            <boxGeometry args={[0.7, 5.6, 4.2]} />
            {lamb("#3a2e24", { kind: "stone" })}
          </mesh>
        ))}
        <mesh position={[0, 5.0, -1.6]}>
          <boxGeometry args={[3.6, 0.8, 4.2]} />
          {lamb("#3a2e24", { kind: "stone" })}
        </mesh>
        <mesh position={[0, 0.02, -1.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.6, 4.4]} />
          {lamb("#4a3a2a", { kind: "stone" })}
        </mesh>
        {/* flanking buttresses and a lintel boulder so it reads as a crack in the cliff, not a door */}
        <mesh geometry={rockGeo(2.4, 1)} position={[-2.9, 1.9, -0.6]} scale={[0.9, 1.9, 1]} castShadow>
          {lamb("#8a6a4a", { kind: "stone" })}
        </mesh>
        <mesh geometry={rockGeo(2.6, 4)} position={[3.0, 2.1, -0.7]} scale={[0.95, 2.0, 1]} castShadow>
          {lamb("#7e6044", { kind: "stone" })}
        </mesh>
        <mesh geometry={rockGeo(2.2, 2)} position={[0.2, 6.0, -0.9]} scale={[1.5, 0.75, 1]} castShadow>
          {lamb("#8a6a4a", { kind: "stone" })}
        </mesh>
        <mesh geometry={rockGeo(0.6, 3)} position={[-1.9, 0.25, 0.9]}>
          {lamb("#7a6048", { kind: "stone" })}
        </mesh>
      </StaticMerge>
      <mesh position={[0, 2.3, -3.5]}>
        <planeGeometry args={[2.7, 4.8]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
      {/* a faint fade into the dark, so the gap has depth */}
      <mesh position={[0, 2.3, -1.2]}>
        <planeGeometry args={[2.6, 4.6]} />
        <meshBasicMaterial color="#050608" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Field collision at the gap: the cliff collider already stops you at its foot; nothing extra needed. */

// ---------------------------------------------------------------- the Hollow
const L = (lx: number, lz: number) => ({ x: WAY.x + lx, z: WAY.z + lz });
void L;

function hash(i: number) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** The cliff ring: rows of (radius past WAY_R, height), a gap low in the south wall for the way in. */
function cliffGeo() {
  const rows: [number, number][] = [
    [0.4, -1.2], [0.7, 0.2], [0.85, 2.2], [1.0, 4.4], [1.8, 4.9], [2.0, 7.8], [2.6, 10.6], [3.4, 13.4], [4.4, 16.2], [6.4, 17.4], [9.0, 17.6],
  ];
  const N = 88;
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const gapHalfA = (WAY_GAP_HALF + 0.35) / WAY_R;
  const vert = (i: number, r: number) => {
    const a = (i / N) * Math.PI * 2;
    const [dr, h] = rows[r]!;
    const wob = (hash(i * 3 + r) - 0.5) * 0.9 + Math.sin(a * 5 + r) * 0.4;
    const rr = WAY_R + dr + (r > 0 ? wob : 0);
    const hh = h + (r > 1 && r < rows.length - 1 ? (hash(i * 7 + r * 13) - 0.5) * 1.2 : 0);
    return new THREE.Vector3(WAY.x + Math.sin(a) * rr, WAY_FLOOR + hh, WAY.z + Math.cos(a) * rr);
  };
  const paint = (y: number, rnd: number) => {
    const rel = y - WAY_FLOOR;
    // warm tan strata, darker toward the foot, lighter crest
    const band = Math.sin(rel * 1.7) * 0.04;
    const k = Math.min(1, Math.max(0, rel / 17));
    c.setRGB(0.42 + k * 0.2 + band + rnd * 0.05, 0.3 + k * 0.15 + band + rnd * 0.04, 0.2 + k * 0.1 + band * 0.6 + rnd * 0.03);
  };
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2;
    const inGap = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gapHalfA;
    for (let r = 0; r < rows.length - 1; r++) {
      if (inGap && rows[r + 1]![1] <= 4.9) continue; // the way-in slot, low in the south wall
      const A = vert(i, r), B = vert(i + 1, r), C = vert(i + 1, r + 1), D = vert(i, r + 1);
      for (const t of [[A, C, B], [A, D, C]] as THREE.Vector3[][]) {
        for (const v of t) pos.push(v.x, v.y, v.z);
        const cy = (t[0]!.y + t[1]!.y + t[2]!.y) / 3;
        paint(cy, hash(i * 31 + r));
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g = subdivideRock(g, { levels: 1, amp: 0.9, freq: 0.12, ground: () => WAY_FLOOR });
  g.computeVertexNormals();
  return g;
}

function floorGeo() {
  const g = new THREE.CircleGeometry(WAY_R + 2.2, 72, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const n = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.5 + Math.sin(x * 1.9 + z * 1.3) * 0.25;
    // a worn dirt path from the gap to the stone and over to the fire
    const path = Math.max(
      Math.abs(x) < 1.3 + 0.3 * Math.sin(z) && z < 2 ? 1 : 0,
      Math.hypot(x - 3.6, z + 1.8) < 1.6 ? 0.8 : 0,
      Math.hypot(x, z - 4.2) < 2.6 ? 0.9 : 0,
    );
    const edge = Math.min(1, Math.max(0, (Math.hypot(x, z) - (WAY_R - 3)) / 4));
    c.setRGB(0.3 + n * 0.04, 0.5 + n * 0.06, 0.2 + n * 0.03);
    if (path) c.lerp(new THREE.Color(0.52, 0.41, 0.28), path * 0.85);
    c.lerp(new THREE.Color(0.34, 0.3, 0.22), edge * 0.6);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** The Waystone: a tall carved slab, tapered, round-shouldered, on a chiselled plinth. Three ring sockets face the way in. */
function stoneGeo() {
  const g = new THREE.BoxGeometry(1.7, 5.2, 0.8, 6, 16, 3);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = (v.y + 2.6) / 5.2; // 0 foot .. 1 top
    const taper = 1 - t * 0.22;
    v.x *= taper;
    v.z *= 1 - t * 0.15;
    // round the shoulders
    if (t > 0.82) {
      const k = (t - 0.82) / 0.18;
      v.y -= (Math.abs(v.x) / 0.7) ** 2 * 0.55 * k;
    }
    const n = Math.sin(v.y * 3.1 + v.x * 2.3) * 0.025 + Math.sin(v.y * 7.3 - v.z * 5.1) * 0.012;
    v.x += Math.sign(v.x) * n;
    v.z += Math.sign(v.z) * n;
    p.setXYZ(i, v.x, v.y + 2.6, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const RING_Y = [3.95, 2.95, 1.95];
const RING_GEM = ["ruby", "sapphire", "emerald"] as const;
const RING_COLOR = ["#e03a2a", "#2a6ad8", "#e8a028"];

function Waystone() {
  const geo = useMemo(stoneGeo, []);
  const gems = useGame((s) => s.gems);
  const glow = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    glow.current.forEach((m, i) => {
      if (m) m.opacity = gems[RING_GEM[i]!] ? 0.55 + Math.sin(t * 2 + i) * 0.15 : 0;
    });
  });
  return (
    <group position={[WAY_STONE.x, WAY_FLOOR, WAY_STONE.z]}>
      <mesh geometry={rockGeo(1.8, 5)} position={[0, 0.15, 0]} scale={[1.25, 0.32, 0.95]} castShadow receiveShadow>
        {lamb("#7a7266", { kind: "stone" })}
      </mesh>
      <mesh geometry={geo} position={[0, 0.35, 0]} castShadow receiveShadow>
        {lamb("#8e887c", { kind: "stone" })}
      </mesh>
      {/* a carved band near the top and three ring sockets on the face toward the gap (-z) */}
      <mesh position={[0, 4.75, -0.36]}>
        <boxGeometry args={[1.12, 0.08, 0.06]} />
        {lamb("#6a6458", { kind: "stone" })}
      </mesh>
      {RING_Y.map((ry, i) => {
        const lit = Boolean(gems[RING_GEM[i]!]);
        return (
          <group key={i} position={[0, ry + 0.35, -0.39 + i * 0.012]}>
            <mesh>
              <torusGeometry args={[0.34, 0.075, 10, 28]} />
              {lamb(lit ? "#c9a227" : "#6e685c", { kind: "stone", emissive: lit ? "#5a4210" : undefined, emit: lit ? 0.4 : 0 })}
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <circleGeometry args={[0.27, 20]} />
              <meshLambertMaterial color={lit ? RING_COLOR[i] : "#2a2620"} emissive={lit ? RING_COLOR[i] : "#000000"} emissiveIntensity={lit ? 0.7 : 0} side={THREE.DoubleSide} />
            </mesh>
            {lit ? (
              <mesh position={[0, 0, -0.06]}>
                <icosahedronGeometry args={[0.16, 1]} />
                <meshLambertMaterial color={RING_COLOR[i]} emissive={RING_COLOR[i]} emissiveIntensity={0.9} flatShading />
              </mesh>
            ) : null}
            <mesh position={[0, 0, -0.08]}>
              <circleGeometry args={[0.55, 24]} />
              <meshBasicMaterial ref={(m) => { glow.current[i] = m; }} color={RING_COLOR[i]} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Campfire() {
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flames.current.forEach((m, i) => {
      if (!m) return;
      const u = 0.8 + Math.sin(t * 9 + i * 2.1) * 0.16 + Math.sin(t * 15.3 + i) * 0.06;
      m.scale.set(1, u, 1);
      m.rotation.y = t * (0.6 + i * 0.3);
    });
  });
  return (
    <group position={[WAY_FIRE.x, WAY_FLOOR, WAY_FIRE.z]}>
      <StaticMerge>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2;
          return (
            <mesh key={i} geometry={rockGeo(0.24, i % 6)} position={[Math.sin(a) * 0.78, 0.1, Math.cos(a) * 0.78]} castShadow>
              {lamb(i % 2 ? "#6a6258" : "#7a7064", { kind: "stone" })}
            </mesh>
          );
        })}
        {[0, 1.1, 2.2].map((a, i) => (
          <mesh key={`l${i}`} position={[Math.sin(a) * 0.12, 0.17, Math.cos(a) * 0.12]} rotation={[0.25, a, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.09, 1.05, 8]} />
            {lamb("#4a3020", { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.6, 16]} />
          {lamb("#2a2420", {})}
        </mesh>
      </StaticMerge>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { flames.current[i] = m; }} position={[(i - 1) * 0.1, 0.42 + (i === 1 ? 0.06 : 0), (i % 2) * 0.08]}>
          <coneGeometry args={[0.2 - i * 0.03, 0.62 + (i === 1 ? 0.18 : 0), 7]} />
          <meshBasicMaterial color={i === 1 ? "#ffd060" : "#ff8a28"} transparent opacity={0.88} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.55, 10, 8]} />
        <meshBasicMaterial color="#ff8a30" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

function Camp() {
  const logYaw = 0.9;
  return (
    <StaticMerge>
      {/* Garrow's log seat */}
      <group position={[WAY_LOG.x, WAY_FLOOR + 0.3, WAY_LOG.z]} rotation={[0, logYaw, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.3, 0.33, 2.2, 12]} />
          {lamb("#5a3c26", { kind: "wood" })}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.27, 0.27, 0.02, 12]} />
            {lamb("#b08a5a", { kind: "wood" })}
          </mesh>
        ))}
      </group>
      {/* bedroll and pack */}
      <group position={[WAY_BEDROLL.x, WAY_FLOOR, WAY_BEDROLL.z]} rotation={[0, -0.5, 0]}>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.9, 1.9]} />
          {lamb("#5a6a3a", { side: THREE.DoubleSide })}
        </mesh>
        <mesh position={[0, 0.2, -0.85]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.17, 0.62, 4, 10]} />
          {lamb("#7a5a3a", {})}
        </mesh>
        <mesh position={[0.72, 0.32, 0.4]} rotation={[0.1, 0.3, 0.06]} castShadow>
          <capsuleGeometry args={[0.26, 0.28, 4, 10]} />
          {lamb("#6a4a2a", {})}
        </mesh>
      </group>
      {/* a few big boulders at the cliff foot (nothing else: the clearing stays clean) */}
      {[
        [-11.6, 7.4, 1.5, 0], [12.2, 6.2, 1.2, 2], [-12.8, -5.6, 1.3, 4], [9.8, -10.4, 1.0, 1],
      ].map(([x, z, r, v], i) => (
        <mesh key={`b${i}`} geometry={rockGeo(r!, v!)} position={[WAY.x + x!, WAY_FLOOR + r! * 0.35, WAY.z + z!]} castShadow receiveShadow>
          {lamb(i % 2 ? "#8a6a4a" : "#7a5c40", { kind: "stone" })}
        </mesh>
      ))}
      {/* plinths under the stone wolves */}
      {WAY_WOLVES.map((w, i) => (
        <mesh key={`p${i}`} geometry={rockGeo(0.9, 3 + i)} position={[w.x, WAY_FLOOR + 0.1, w.z]} scale={[1, 0.3, 0.9]} receiveShadow>
          {lamb("#6e665a", { kind: "stone" })}
        </mesh>
      ))}
      {/* the way-in slot: dark rock sides and floor so it reads as a crack, not a hole in a texture */}
      <group position={[WAY.x, WAY_FLOOR, WAY.z - WAY_R - 1.6]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (WAY_GAP_HALF + 0.3), 2.4, -0.6]}>
            <boxGeometry args={[0.6, 5.2, 4.6]} />
            {lamb("#3a2e24", { kind: "stone" })}
          </mesh>
        ))}
        <mesh position={[0, 0.02, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.6, 5]} />
          {lamb("#4a3a2a", { kind: "stone" })}
        </mesh>
      </group>
    </StaticMerge>
  );
}

function Hollow() {
  const cliff = useMemo(cliffGeo, []);
  const floor = useMemo(floorGeo, []);
  return (
    <group>
      <mesh geometry={floor} position={[WAY.x, WAY_FLOOR, WAY.z]} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={cliff} castShadow receiveShadow>
        <primitive object={rockDetailMaterial()} attach="material" />
      </mesh>
      <mesh position={[WAY.x, WAY_FLOOR + 2.4, WAY.z - WAY_R - 4.0]}>
        <planeGeometry args={[2.8, 5]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
      <Waystone />
      {WAY_WOLVES.map((w, i) => (
        <group key={i} position={[w.x, WAY_FLOOR + 0.22, w.z]} scale={1.7}>
          <StoneWolf x={0} z={0} yaw={Math.PI + (i ? -0.3 : 0.3)} />
        </group>
      ))}
      <Campfire />
      <Camp />
    </group>
  );
}

/** Both ends: the Oakstead gap (field) and the Hollow (far off the map; only drawn while you're there). */
export function WaystoneHollow() {
  const inner = useRef<THREE.Group>(null);
  useFrame(() => {
    const on = live.realm === "waystone" || live.realmWarp?.realm === "waystone";
    if (inner.current && inner.current.visible !== on) inner.current.visible = on;
  });
  return (
    <>
      <OaksteadGap />
      <group ref={inner} visible={false}>
        <Hollow />
      </group>
    </>
  );
}

// ---------------------------------------------------------------- play: the walk in / out, collision, camera
export function stepWaystone() {
  if (live.realmWarp || live.roomWarp || live.house) return;
  if (onSurface()) {
    // Walk into the gap at the cliff foot: fade, and you come in at the south of the Hollow facing the stone.
    const dx = live.x - GAP.x, dz = live.z - GAP.z;
    const out = dx * GAP.nx + dz * GAP.nz; // + = away from the cliff
    const side = dx * -GAP.nz + dz * GAP.nx;
    if (out < 0.9 && out > -3 && Math.abs(side) < WAY_GAP_HALF && !live.mounted) {
      sfx.creak();
      live.yaw = Math.atan2(GAP.nx, GAP.nz); // face into the rock and keep walking (Zelda-style walk-through)
      live.speed = 0;
      beginRealm("waystone", "Waystone Hollow", WAY_SPAWN.x, WAY_SPAWN.z, Math.PI, true);
    }
    return;
  }
  if (live.realm !== "waystone") return;
  const lx = live.x - WAY.x, lz = live.z - WAY.z;
  if (lz < -WAY_R - 0.6 && Math.abs(lx) < WAY_GAP_HALF + 0.2) {
    sfx.creak();
    live.yaw = 0; // walk on out through the slot
    beginRealm("surface", "", GAP_OUT.x, GAP_OUT.z, GAP_OUT.yaw, true);
    return;
  }
  // Brief 20: meeting Garrow is remembered (quests.wayMet, heard_crater); old saves meet him the same way.
  const g = useGame.getState();
  if ((g.quests?.wayMet ?? 0) < 1 && g.metNpcs.includes("garrow")) {
    g.setQuest("wayMet", 1);
    g.setQuest("heard_crater", 1);
  }
}

export function collideWay(nx: number, nz: number) {
  if (live.realm !== "waystone") return null;
  let x = nx, z = nz;
  const push = (cx: number, cz: number, r: number) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d < r && d > 1e-4) {
      x = cx + (dx / d) * r;
      z = cz + (dz / d) * r;
    }
  };
  const lx = x - WAY.x, lz = z - WAY.z;
  const inSlot = lz < 0 && Math.abs(lx) < WAY_GAP_HALF - 0.25;
  const d = Math.hypot(lx, lz);
  const lim = WAY_R - 0.5;
  if (!inSlot && d > lim) {
    x = WAY.x + (lx / d) * lim;
    z = WAY.z + (lz / d) * lim;
  }
  if (inSlot && lz < -WAY_R - 2.5) z = WAY.z - WAY_R - 2.5;
  push(WAY_STONE.x, WAY_STONE.z, 1.45);
  for (const w of WAY_WOLVES) push(w.x, w.z, 1.0);
  push(WAY_FIRE.x, WAY_FIRE.z, 1.15);
  push(WAY_BEDROLL.x + 0.7, WAY_BEDROLL.z + 0.4, 0.55);
  // the log: a short capsule
  {
    const ux = Math.cos(0.9), uz = -Math.sin(0.9);
    const t = Math.max(-1.1, Math.min(1.1, (x - WAY_LOG.x) * ux + (z - WAY_LOG.z) * uz));
    push(WAY_LOG.x + ux * t, WAY_LOG.z + uz * t, 0.7);
  }
  return x === nx && z === nz ? null : { x, z };
}

export function clampWayCam(cam: THREE.Camera) {
  if (live.realm !== "waystone") return;
  const dx = cam.position.x - WAY.x, dz = cam.position.z - WAY.z;
  const d = Math.hypot(dx, dz);
  const max = WAY_R - 0.8;
  if (d > max && !(dz < 0 && Math.abs(dx) < 1.2)) {
    cam.position.x = WAY.x + (dx / d) * max;
    cam.position.z = WAY.z + (dz / d) * max;
  }
  if (cam.position.y < WAY_FLOOR + 0.6) cam.position.y = WAY_FLOOR + 0.6;
}

export { GARROW_AT };
