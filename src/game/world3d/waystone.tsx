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
import { craterTurn, FIRE_NEEDS_WAYSTONE, forestTalkDue, marshRevealed, riseTalkDue } from "../order";
import { StoneWolf } from "./caveMouth";
import { CASTLE_FIELD, castleFieldD, fieldEdgePoint, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { beginRealm, onSurface } from "./realms";
import { ISLAND_ON } from "./island/islandShape";
import { rockDetailMaterial, rockGeo, rockSolidMaterial, subdivideRock } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { GARROW_AT, PLUG_R, SHAFT_DEPTH, WAY, WAY_BEDROLL, WAY_FAR_SPAWN, WAY_FIRE, WAY_FLOOR, WAY_GAP_HALF, WAY_LOG, WAY_MARK, WAY_R, WAY_RISE_FROM, WAY_SPAWN, WAY_STONE, WAY_WOLVES, inWayZone } from "./waystoneShape";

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

const GAP_LUMPS: { r: number; v: number; p: [number, number, number]; s: [number, number, number]; rot: [number, number, number]; c: string }[] = [
  // flanks: tall, leaning into the wall behind (local -z), wide so they merge with the face
  { r: 2.6, v: 1, p: [-3.5, 2.3, -1.3], s: [0.75, 2.1, 1.4], rot: [0, 0.3, 0.05], c: "#a08462" },
  { r: 2.4, v: 4, p: [3.55, 2.3, -1.4], s: [0.75, 2.15, 1.4], rot: [0, -0.4, -0.05], c: "#98795a" },
  { r: 1.8, v: 2, p: [-2.9, 5.0, -1.6], s: [1.1, 1.0, 1.3], rot: [0.1, 0.8, 0.1], c: "#8e7350" },
  { r: 1.8, v: 3, p: [2.9, 5.0, -1.6], s: [1.1, 1.0, 1.3], rot: [0.1, -0.6, -0.1], c: "#a08462" },
  // brow over the opening: low and wide, flush with the cliff face (no dome)
  { r: 2.4, v: 5, p: [0, 5.9, -1.7], s: [1.5, 0.6, 1.1], rot: [0.05, 0.2, 0], c: "#8e7350" },
  // foot rubble in the same rock
  { r: 0.7, v: 3, p: [-2.1, 0.2, 0.7], s: [1.3, 0.7, 1], rot: [0.2, 0.9, 0.1], c: "#8e7350" },
  { r: 0.55, v: 1, p: [2.0, 0.15, 0.8], s: [1.2, 0.7, 1], rot: [0.1, 0.2, 0.2], c: "#a08462" },
];

function OaksteadGap() {
  const y = heightAt(GAP.x, GAP.z);
  const yaw = Math.atan2(GAP.nx, GAP.nz); // local +z = out from the cliff
  return (
    <group position={[GAP.x, y, GAP.z]} rotation={[0, yaw, 0]}>
      <GapRocks />
    </group>
  );
}

/** A dark crack in a cliff face: rock sides and roof, flanking buttresses, a lintel boulder; local +z = out of the rock. */
function GapRocks() {
  return (
    <>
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
        {/* a low dark floor slab (covers any bump of turf inside the crack) */}
        <mesh position={[0, -0.12, -1.4]}>
          <boxGeometry args={[2.6, 0.5, 4.4]} />
          {lamb("#4a3a2a", { kind: "stone" })}
        </mesh>
        <mesh geometry={rockGeo(0.6, 3)} position={[-1.9, 0.25, 0.9]}>
          {lamb("#6a5238", { kind: "stone" })}
        </mesh>
      </StaticMerge>
      <mesh position={[0, 2.3, -3.5]}>
        <planeGeometry args={[2.7, 4.8]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
      {/* Run 191 PLACE_LOOK: the mouth is a ragged crack worn into the cliff, not pasted domed boulders. Tall, wide
          cliff-coloured lumps (same cracked-rock material as the wall) overlap the wall on both sides and over the
          top, so the face flows into the opening; low rubble at the foot. */}
      {GAP_LUMPS.map((l, i) => (
        <mesh key={`gl${i}`} geometry={rockGeo(l.r, l.v)} position={l.p} scale={l.s} rotation={l.rot} castShadow receiveShadow>
          <primitive object={rockSolidMaterial(l.c, 0.075, 1.2)} attach="material" />
        </mesh>
      ))}
      {/* a faint fade into the dark, so the gap has depth */}
      <mesh position={[0, 2.3, -1.2]}>
        <planeGeometry args={[2.6, 4.6]} />
        <meshBasicMaterial color="#050608" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Field collision at the gap: the cliff collider already stops you at its foot; nothing extra needed. */

// Brief 20 phase 8: the Hollow sits inside the thick road cliff. Its far gap comes out on the FIELD side of the same
// cliff (the inner face, IN_FACE m past the field edge), so the Hollow is a short cut between Oakstead and the field.
const IN_FACE = 1.6;
function innerFrame() {
  const p = fieldEdgePoint(GAP_A, IN_FACE);
  return { x: p.x, z: p.z, nx: -GAP.nx, nz: -GAP.nz }; // +n = out of the rock, into the field
}
export const FAR_GAP = innerFrame();
/** Where you come out on the field: at the far gap's lip, facing into the field. */
export const FAR_OUT = { x: FAR_GAP.x + FAR_GAP.nx * 0.5, z: FAR_GAP.z + FAR_GAP.nz * 0.5, yaw: Math.atan2(-FAR_GAP.nx, -FAR_GAP.nz) };

/** The far gap's field-side mouth: a dark crack in the inner cliff face, drawn only once it has opened. */
function FieldFarGap() {
  const cleared = useGame((s) => s.worldsCleared);
  const quests = useGame((s) => s.quests);
  if (!marshRevealed(cleared, quests)) return null;
  const y = heightAt(FAR_GAP.x, FAR_GAP.z);
  const yaw = Math.atan2(FAR_GAP.nx, FAR_GAP.nz);
  return (
    <group position={[FAR_GAP.x, y, FAR_GAP.z]} rotation={[0, yaw, 0]}>
      <GapRocks />
      <StaticMerge>
        {/* the rocks that blocked it, rolled aside */}
        <mesh geometry={rockGeo(0.8, 3)} position={[2.3, 0.35, 1.3]} castShadow>
          {lamb("#7a6048", { kind: "stone" })}
        </mesh>
        <mesh geometry={rockGeo(0.6, 4)} position={[-2.1, 0.25, 1.1]} castShadow>
          {lamb("#80664a", { kind: "stone" })}
        </mesh>
      </StaticMerge>
    </group>
  );
}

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
    // the way in (south, -z) and, brief 20 phase 8, the far gap (north, +z); the far one is plugged with boulders until it opens
    const inGap = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gapHalfA || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gapHalfA;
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

/** Floor colour at a local spot (shared by the floor, the lip and the plug so the plug can't be told apart). */
function floorTint(x: number, z: number, c: THREE.Color) {
  const n = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.5 + Math.sin(x * 1.9 + z * 1.3) * 0.25;
  // a worn dirt path from the gap to the stone and over to the fire
  const path = Math.max(
    Math.abs(x) < 1.3 + 0.3 * Math.sin(z) && z < 2 ? 1 : 0,
    Math.hypot(x - 3.6, z + 1.8) < 1.6 ? 0.8 : 0,
    Math.hypot(x, z - 4.2) < 2.6 ? 0.9 : 0,
  );
  const edge = Math.min(1, Math.max(0, (Math.hypot(x, z) - (WAY_R - 3)) / 4));
  if (ISLAND_ON) {
    // Run 289 (flag): deeper turf, rim fades into the grass instead of a pale packed disk.
    c.setRGB(0.23 + n * 0.04, 0.38 + n * 0.05, 0.17 + n * 0.03);
    if (path) c.lerp(TMP_DIRT, path * 0.55);
    c.lerp(TMP_ISLE_GRASS, edge * 0.9);
  } else {
    c.setRGB(0.3 + n * 0.04, 0.5 + n * 0.06, 0.2 + n * 0.03);
    if (path) c.lerp(TMP_DIRT, path * 0.85);
    c.lerp(TMP_EDGE, edge * 0.6);
  }
  return c;
}
const TMP_DIRT = new THREE.Color(0.52, 0.41, 0.28);
const TMP_EDGE = new THREE.Color(0.34, 0.3, 0.22);
const TMP_ISLE_GRASS = new THREE.Color("#3a5a32");
const MK = { x: WAY_MARK.x - WAY.x, z: WAY_MARK.z - WAY.z }; // the plug's middle, local
const CUT_R = PLUG_R + 0.7; // floor cells whose middle is this close to MARK are left out (the lip covers the seam)

/** Brief 20 phase 5: the clearing floor as a fine grid (so the colours vary), with a round hole over the shaft. */
function floorGeo() {
  const R = WAY_R + 2.2;
  const N = 44;
  const cell = (R * 2) / N;
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const put = (x: number, z: number) => {
    pos.push(x, 0, z);
    floorTint(x, z, c);
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x0 = -R + i * cell, z0 = -R + j * cell, x1 = x0 + cell, z1 = z0 + cell;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (Math.hypot(mx, mz) > R + cell) continue;
      if (Math.hypot(mx - MK.x, mz - MK.z) < CUT_R) continue;
      put(x0, z0); put(x0, z1); put(x1, z1);
      put(x0, z0); put(x1, z1); put(x1, z0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The lip: a flat ring from the shaft's edge out over the floor's jagged cut, same colours as the floor. */
function lipGeo() {
  const g = new THREE.RingGeometry(PLUG_R - 0.02, CUT_R + 0.75, 48, 3);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    floorTint(p.getX(i) + MK.x, p.getZ(i) + MK.z, c);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** One plug wedge: a pie slice of turf with dirt sides, its top coloured like the floor at that spot. */
function wedgeGeo(a0: number, da: number) {
  const g = new THREE.CylinderGeometry(PLUG_R, PLUG_R - 0.25, 0.7, 5, 1, false, a0, da);
  g.translate(0, -0.35, 0);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > -0.01) floorTint(p.getX(i) + MK.x, p.getZ(i) + MK.z, c);
    else c.setRGB(0.3, 0.22, 0.15);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Thin jagged crack ribbons from the middle out to the rim (they glow orange as they grow). */
function crackGeo() {
  const pos: number[] = [];
  const W = 0.055;
  for (let k = 0; k < 9; k++) {
    let a = (k / 9) * Math.PI * 2 + hash(k) * 0.4;
    let x = 0, z = 0;
    for (let s2 = 0; s2 < 5; s2++) {
      a += (hash(k * 7 + s2) - 0.5) * 0.7;
      const len = (PLUG_R * 1.02) / 5;
      const nx = x + Math.sin(a) * len, nz = z + Math.cos(a) * len;
      const px = Math.cos(a) * W, pz = -Math.sin(a) * W;
      pos.push(x - px, 0, z - pz, nx - px, 0, nz - pz, nx + px, 0, nz + pz);
      pos.push(x - px, 0, z - pz, nx + px, 0, nz + pz, x + px, 0, z + pz);
      x = nx; z = nz;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** The shaft: an open rock tube going down into the dark, with a faint ember glow at the bottom (vertex colour, no light). */
function shaftGeo() {
  const g = new THREE.CylinderGeometry(PLUG_R, PLUG_R * 0.85, SHAFT_DEPTH, 28, 10, true);
  g.translate(0, -SHAFT_DEPTH / 2, 0);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  const black = new THREE.Color(0.01, 0.01, 0.01);
  const ember = new THREE.Color(0.32, 0.05, 0.005);
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i) / SHAFT_DEPTH; // 0 top .. 1 bottom
    // rough rock: push each ring vertex in or out a little (not the top ring, which meets the lip)
    if (t > 0.02) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const k = 1 + (Math.sin(a * 5 + t * 9) * 0.05 + Math.sin(a * 11 - t * 23) * 0.03 + (hash(i * 5) - 0.5) * 0.05);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    const r = hash(i * 3) * 0.03;
    const band = Math.sin(t * 40) * 0.015;
    // vertex colours are linear: keep them low so the rock reads dark brown, going black within a few metres
    c.setRGB(0.035 + r * 0.4 + band * 0.5, 0.024 + r * 0.4 + band * 0.5, 0.016 + r * 0.3).lerp(black, Math.min(1, t * 2.6));
    if (t > 0.75) c.lerp(ember, (t - 0.75) * 2.4);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Brief 20 phase 5 effects state, driven by the cutscene (stepCine) and read by the meshes. */
export const wayFx = { ring: 0, crack: 0, drop: -1, far: 0, beam: 0, rise: 0 };
const RAIL_R = PLUG_R + 0.55;
const TO_STONE = Math.atan2(WAY_STONE.x - WAY_MARK.x, WAY_STONE.z - WAY_MARK.z); // the rail's opening faces the Waystone

/** The plug (wedges + cracks) while it's there, then the open shaft with a stone ring and a rope rail. */
function Plug() {
  const N = 8;
  const wedges = useMemo(() => Array.from({ length: N }, (_, i) => wedgeGeo((i / N) * Math.PI * 2, (Math.PI * 2) / N)), []);
  const cracks = useMemo(crackGeo, []);
  const shaft = useMemo(shaftGeo, []);
  const lip = useMemo(lipGeo, []);
  const plug = useRef<THREE.Group>(null);
  const crackG = useRef<THREE.Group>(null);
  const crackM = useRef<THREE.MeshBasicMaterial>(null);
  const parts = useRef<(THREE.Group | null)[]>([]);
  const rim = useRef<THREE.Group>(null);
  const fall = useRef(Array.from({ length: N }, () => ({ y: 0, v: 0, r: 0 })));
  useFrame((_, dt) => {
    const open = live.wayHoleOpen;
    const dropping = wayFx.drop >= 0;
    if (plug.current) plug.current.visible = !open || dropping;
    if (rim.current) rim.current.visible = open && !dropping;
    if (crackG.current && crackM.current) {
      crackG.current.visible = wayFx.crack > 0.01 && !open;
      crackG.current.scale.setScalar(Math.max(0.01, wayFx.crack));
      crackM.current.opacity = Math.min(1, wayFx.crack * 1.4);
    }
    const f = fall.current;
    for (let i = 0; i < N; i++) {
      const g = parts.current[i];
      if (!g) continue;
      const st = f[i]!;
      if (!dropping) {
        st.y = 0; st.v = 0; st.r = 0;
      } else if (wayFx.drop > (i % 4) * 0.09 + (i > 3 ? 0.05 : 0)) {
        st.v += 22 * Math.min(dt, 0.05);
        st.y -= st.v * Math.min(dt, 0.05);
        st.r += (i % 2 ? 1 : -1) * 1.6 * Math.min(dt, 0.05);
      }
      g.position.y = st.y;
      g.rotation.set(st.r * 0.6, 0, st.r);
      g.visible = st.y > -SHAFT_DEPTH;
    }
  });
  const toStone = TO_STONE;
  return (
    <group position={[WAY_MARK.x, WAY_FLOOR, WAY_MARK.z]}>
      <mesh geometry={lip} position={[0, 0.012, 0]} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={shaft}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} />
      </mesh>
      <mesh position={[0, -SHAFT_DEPTH + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[PLUG_R * 0.86, 20]} />
        <meshBasicMaterial color="#2a0c04" fog={false} />
      </mesh>
      <RiseStone />
      <group ref={plug}>
        {wedges.map((g, i) => (
          <group key={i} ref={(o) => { parts.current[i] = o; }} position={[0, 0.012, 0]}>
            <mesh geometry={g} receiveShadow>
              <meshLambertMaterial vertexColors />
            </mesh>
          </group>
        ))}
        <group ref={crackG} position={[0, 0.03, 0]} visible={false}>
          <mesh geometry={cracks}>
            <meshBasicMaterial ref={crackM} color="#ff8a2a" transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <group ref={rim} visible={false}>
        <StaticMerge>
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            const r = PLUG_R + 0.35;
            return (
              <mesh key={`s${i}`} geometry={rockGeo(0.32 + (i % 3) * 0.06, i % 6)} position={[Math.sin(a) * r, 0.12, Math.cos(a) * r]} scale={[1.2, 0.6, 1]} castShadow>
                {lamb(i % 2 ? "#6e665a" : "#7c7266", { kind: "stone" })}
              </mesh>
            );
          })}
          {Array.from({ length: 9 }, (_, i) => {
            // posts round the far side, leaving a gap toward the Waystone (the way to jump in on purpose)
            const a = toStone + 0.7 + (i / 8) * (Math.PI * 2 - 1.4);
            const r = RAIL_R;
            return (
              <mesh key={`p${i}`} position={[Math.sin(a) * r, 0.5, Math.cos(a) * r]} castShadow>
                <cylinderGeometry args={[0.06, 0.07, 1.0, 6]} />
                {lamb("#5a3c26", { kind: "wood" })}
              </mesh>
            );
          })}
          {Array.from({ length: 8 }, (_, i) => {
            const a0 = toStone + 0.7 + (i / 8) * (Math.PI * 2 - 1.4);
            const a1 = toStone + 0.7 + ((i + 1) / 8) * (Math.PI * 2 - 1.4);
            const r = RAIL_R;
            const x0 = Math.sin(a0) * r, z0 = Math.cos(a0) * r, x1 = Math.sin(a1) * r, z1 = Math.cos(a1) * r;
            const len = Math.hypot(x1 - x0, z1 - z0);
            return (
              <mesh key={`r${i}`} position={[(x0 + x1) / 2, 0.84, (z0 + z1) / 2]} rotation={new THREE.Euler(Math.PI / 2, Math.atan2(x1 - x0, z1 - z0), 0, "YXZ")}>
                <cylinderGeometry args={[0.024, 0.024, len * 1.02, 5]} />
                {lamb("#b89a68", {})}
              </mesh>
            );
          })}
        </StaticMerge>
      </group>
    </group>
  );
}

/** Brief 20 phase 8: the Fire Jewel's round stone, carrying him up the shaft (wayFx.rise = metres below the floor). */
function RiseStone() {
  const g = useRef<THREE.Group>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    if (!g.current) return;
    const on = live.cine?.kind === "rise" && wayFx.rise > -0.5;
    g.current.visible = on;
    g.current.position.y = -wayFx.rise;
    if (glow.current) {
      const k = 0.7 + Math.sin(live.playT * 10) * 0.3;
      glow.current.color.setRGB(k, 0.54 * k, 0.16 * k);
    }
  });
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[PLUG_R - 0.5, PLUG_R - 0.65, 0.44, 20]} />
        {lamb("#6a5444", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[PLUG_R - 0.95, PLUG_R - 0.8, 32]} />
        <meshBasicMaterial ref={glow} color="#ff8a2a" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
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
      if (m) m.opacity = Math.max(gems[RING_GEM[i]!] ? 0.55 + Math.sin(t * 2 + i) * 0.15 : 0, i === 0 ? wayFx.ring * (0.75 + Math.sin(t * 9) * 0.2) : 0);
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

/**
 * Brief 20 phase 8: once Garrow has told you about water, the Waystone sends a soft blue beam up into the sky (and a
 * matching one stands over the pond, pondSwirl.tsx). Additive, no lights; it fades once the Water Jewel is yours.
 */
function StoneBeam() {
  const inner = useRef<THREE.MeshBasicMaterial>(null);
  const outer = useRef<THREE.MeshBasicMaterial>(null);
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => beamGeo(0.3, 0.42, 60), []);
  const glow = useMemo(() => beamGeo(0.9, 1.3, 60), []);
  useFrame(({ clock }) => {
    const b = wayFx.beam;
    if (g.current) g.current.visible = b > 0.01;
    const k = 0.9 + Math.sin(clock.elapsedTime * 2.2) * 0.1;
    if (inner.current) inner.current.opacity = b * 0.5 * k;
    if (outer.current) outer.current.opacity = b * 0.22 * k;
  });
  return (
    <group ref={g} position={[WAY_STONE.x, WAY_FLOOR + 5.4, WAY_STONE.z]} visible={false}>
      <mesh geometry={geo}>
        <meshBasicMaterial ref={inner} vertexColors transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <mesh geometry={glow}>
        <meshBasicMaterial ref={outer} vertexColors transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
    </group>
  );
}

/** A soft open beam: brightest a little above its foot, fading out toward the sky (vertex colour; additive). */
export function beamGeo(r0: number, r1: number, h: number) {
  const c = new THREE.CylinderGeometry(r0, r1, h, 14, 10, true);
  c.translate(0, h / 2, 0);
  const p = c.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h; // 0 foot .. 1 top
    const k = Math.min(1, t * 12) * Math.pow(1 - t, 1.6);
    col.push(0.22 * k, 0.48 * k, 1.0 * k);
  }
  c.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return c;
}

/** Brief 20 phase 8: boulders that plug the far gap; when Garrow says it's open they sink into the ground with dust. */
const PUFFS = [[-1.6, 0.2], [1.5, 0.4], [-0.5, -0.6], [0.7, -0.9], [0.1, 0.9]] as const;
function FarPlug() {
  const g = useRef<THREE.Group>(null);
  const puffs = useRef<(THREE.Mesh | null)[]>([]);
  const dust = useMemo(() => new THREE.MeshLambertMaterial({ color: "#c2ae8e", transparent: true, opacity: 0, depthWrite: false }), []);
  useFrame(() => {
    const k = wayFx.far;
    const moving = k > 0.005 && k < 0.995;
    if (g.current) {
      g.current.visible = k < 0.999;
      g.current.position.y = -k * 6.4;
      g.current.position.x = moving ? Math.sin(live.playT * 40) * 0.05 : 0;
    }
    dust.opacity = moving ? 0.7 * Math.sin(k * Math.PI) : 0;
    puffs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = moving;
      const s = 0.5 + k * (1.1 + (i % 3) * 0.25);
      m.scale.set(s, s * 0.7, s);
      m.position.y = 0.3 + k * (0.6 + (i % 2) * 0.5);
    });
  });
  return (
    <group position={[WAY.x, WAY_FLOOR, WAY.z + WAY_R + 0.6]}>
      <group ref={g}>
        <StaticMerge>
          <mesh geometry={rockGeo(1.5, 2)} position={[-0.55, 1.1, 0.4]} scale={[1.0, 1.15, 1]} castShadow receiveShadow>
            {lamb("#8a6a4a", { kind: "stone" })}
          </mesh>
          <mesh geometry={rockGeo(1.45, 4)} position={[0.75, 1.0, 0.7]} scale={[0.95, 1.1, 1]} castShadow receiveShadow>
            {lamb("#7e6044", { kind: "stone" })}
          </mesh>
          <mesh geometry={rockGeo(1.35, 1)} position={[0.1, 3.3, 0.8]} scale={[1.2, 0.9, 1]} castShadow receiveShadow>
            {lamb("#86684a", { kind: "stone" })}
          </mesh>
          <mesh geometry={rockGeo(0.7, 5)} position={[-1.3, 0.4, -0.5]} castShadow>
            {lamb("#7a5c40", { kind: "stone" })}
          </mesh>
        </StaticMerge>
      </group>
      {PUFFS.map(([x, z], i) => (
        <mesh key={i} ref={(m) => { puffs.current[i] = m; }} position={[x, 0.3, z - 0.8]} material={dust} visible={false}>
          <icosahedronGeometry args={[0.8, 1]} />
        </mesh>
      ))}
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
      {/* the way-in slot: dark rock sides and floor so it reads as a crack, not a hole in a texture.
          Run 288 (flag): hidden on the island — the NE ridge cut is the way in, and the boxes sat in the opening. */}
      {!ISLAND_ON && (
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
      )}
    </StaticMerge>
  );
}


/**
 * NUM-88 (Kal: Waystone Hollow was pitch black): warm waystone / crystal glow, a soft cool-warm cave fill and
 * lantern light at the camp and both slots, so the path, cliff walls, props and puzzles read clearly day or night,
 * with or without goggles or a lantern. Each light fades in only while the hero is in (or near) the Hollow, so the
 * rest of the island is unchanged. No shadows from these lights (cheap on iPad).
 */
export const WAY_LIGHTS = {
  fillSky: "#cfe0ff",
  fillGround: "#a07a4c",
  fill: 0.85,
  crystal: "#9fe8ff",
  crystalWarm: "#ffd58a",
  lantern: "#ffb45a",
} as const;

function WaystoneLights() {
  const fill = useRef<THREE.HemisphereLight>(null);
  const stone = useRef<THREE.PointLight>(null);
  const fire = useRef<THREE.PointLight>(null);
  const south = useRef<THREE.PointLight>(null);
  const north = useRef<THREE.PointLight>(null);
  const gems = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const d = Math.hypot(live.x - WAY.x, live.z - WAY.z);
    const inside = live.realm === "waystone" || d < WAY_R + 10;
    const k = inside ? 1 - THREE.MathUtils.smoothstep(d, WAY_R + 4, WAY_R + 10) : 0;
    const t = 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    const set = (l: THREE.Light | null, target: number) => {
      if (!l) return;
      l.intensity += (target - l.intensity) * t;
      l.visible = l.intensity > 0.01;
    };
    set(fill.current, WAY_LIGHTS.fill * k);
    set(stone.current, 26 * k);
    set(fire.current, 18 * k);
    set(south.current, 14 * k);
    set(north.current, 12 * k);
    if (gems.current && gems.current.visible !== k > 0.01) gems.current.visible = k > 0.01;
  });
  const F = WAY_FLOOR;
  return (
    <group name="waystone-lights">
      <hemisphereLight ref={fill} args={[WAY_LIGHTS.fillSky, WAY_LIGHTS.fillGround, 0]} />
      <pointLight ref={stone} position={[WAY_STONE.x, F + 4.2, WAY_STONE.z]} color={WAY_LIGHTS.crystalWarm} intensity={0} distance={30} decay={1.4} />
      <pointLight ref={fire} position={[WAY_FIRE.x, F + 1.6, WAY_FIRE.z]} color={WAY_LIGHTS.lantern} intensity={0} distance={20} decay={1.5} />
      <pointLight ref={south} position={[WAY.x, F + 3.2, WAY.z - WAY_R + 2.5]} color={WAY_LIGHTS.lantern} intensity={0} distance={20} decay={1.5} />
      <pointLight ref={north} position={[WAY.x, F + 3.2, WAY.z + WAY_R - 2.5]} color={WAY_LIGHTS.crystal} intensity={0} distance={20} decay={1.5} />
      <group ref={gems}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2 + 0.4;
          const rr = WAY_R - 1.2;
          return (
            <mesh key={i} position={[WAY.x + Math.sin(a) * rr, F + 2.6 + (i % 2) * 1.1, WAY.z + Math.cos(a) * rr]} rotation={[0.3, a, 0.2]}>
              <octahedronGeometry args={[0.42, 0]} />
              <meshBasicMaterial color={i % 2 ? WAY_LIGHTS.crystal : WAY_LIGHTS.crystalWarm} toneMapped={false} fog={false} />
            </mesh>
          );
        })}
      </group>
    </group>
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
      {!ISLAND_ON && (
      <mesh position={[WAY.x, WAY_FLOOR + 2.4, WAY.z - WAY_R - 4.0]}>
        <planeGeometry args={[2.8, 5]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
      )}
      {/* brief 20 phase 8: the far slot (north), a dark crack in the cliff; boulders plug it until it opens */}
      <group position={[WAY.x, WAY_FLOOR, WAY.z + WAY_R + 0.9]} rotation={[0, Math.PI, 0]}>
        <GapRocks />
      </group>
      <Waystone />
      <StoneBeam />
      <FarPlug />
      <Plug />
      {WAY_WOLVES.map((w, i) => (
        <group key={i} position={[w.x, WAY_FLOOR + 0.22, w.z]} scale={1.7}>
          <StoneWolf x={0} z={0} yaw={Math.PI + (i ? -0.3 : 0.3)} />
        </group>
      ))}
      <Campfire />
      <Camp />
      <WaystoneLights />
    </group>
  );
}

/** On the island the hollow sits on the surface just past the NE cut, so the same art and play run there too. */
export function onWaystone() {
  return live.realm === "waystone" || (ISLAND_ON && onSurface() && inWayZone(live.x, live.z));
}

/** Island Plan Phase 3 (Run 288, flag): name the hollow when you walk in. The cut is already "Waystone Hollow". */
export function watchIsleWay() {
  if (!ISLAND_ON || !onSurface() || live.realmWarp || live.roomWarp || live.house) return;
  if (!inWayZone(live.x, live.z)) return;
  if (live.banner && live.banner !== "Waystone Hollow") return;
  if (live.banner !== "Waystone Hollow") {
    live.banner = "Waystone Hollow";
    live.bannerMs = 1400;
  }
}

/** Both ends: the Oakstead gap (field) and the Hollow (far off the map, or on the island just past the NE cut). */
export function WaystoneHollow() {
  const inner = useRef<THREE.Group>(null);
  useFrame(() => {
    const on = live.realm === "waystone" || live.realmWarp?.realm === "waystone" || (ISLAND_ON && Math.hypot(live.x - WAY.x, live.z - WAY.z) < 90);
    if (inner.current && inner.current.visible !== on) inner.current.visible = on;
  });
  return (
    <>
      <OaksteadGap />
      <FieldFarGap />
      <group ref={inner} visible={false}>
        <Hollow />
      </group>
    </>
  );
}

// ---------------------------------------------------------------- play: the walk in / out, collision, camera
const SEEN_KEY = "numera.waystoneSeen";
function seenBefore() {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}
/** Brief 20 phase 5: the walk-in cutscene is skippable only if this device has watched it before. */
export function wayCanSkip() {
  const c = live.cine;
  if (c?.kind === "onyx") return c.t > 0.4;
  if (c?.kind === "story") return c.t > 0.4; // run 420
  if (c?.kind === "mold") return c.t > 0.4; // NUM-156
  if (c?.kind === "moss") return c.t > 0.4;
  if (c?.kind === "hide") return c.t > 0.4;
  if (c?.kind === "sapp") return c.t > 0.4;
  if (c?.kind === "drain") return c.t > 0.4;
  if (c?.kind === "lakedoor") return c.t > 0.4;
  if (c?.kind === "fardoor") return c.t > 0.4; // run 235: Far Tower high door
  if (c?.kind === "wake" || c?.kind === "teleport" || c?.kind === "magic" || c?.kind === "horse") return c.t > 0.15;
  if (c?.kind === "rise") return Boolean(c.t > 1 && c.phase !== "open" && (c.phase !== "rise" || seenBefore()) && riseSeenBefore());
  return Boolean(c && c.t > 1 && c.phase !== "fall" && c.phase !== "rumble" && seenBefore());
}
const RISE_KEY = "numera.waystoneRiseSeen";
function riseSeenBefore() {
  try {
    return localStorage.getItem(RISE_KEY) === "1";
  } catch {
    return false;
  }
}

/** The plug is gone for good once he has fallen (wayMet 2+) or the Fire Temple is done (old saves). */
function plugGone() {
  const g = useGame.getState();
  return (g.quests?.wayMet ?? 0) >= 2 || g.worldsCleared.includes("crater");
}

/** Down the shaft: fade is already black; the Cinder Pit drops him onto its ash heap (WorldCanvas spawn, fellIn). */
function dropToCrater() {
  live.cine = null;
  wayFx.ring = 0;
  wayFx.crack = 0;
  wayFx.drop = -1;
  live.fellIn = true;
  live.realm = "surface";
  live.realmName = "";
  live.sleepFade = 1;
  live.roomWarp = { to: "crater", x: 0, z: 16.2, t: 0.54, phase: "out" };
}

function startCine() {
  const g = useGame.getState();
  live.cine = { kind: "waystone", phase: "walk", t: 0, short: g.metNpcs.includes("garrow") };
  live.speed = 0;
  wayFx.ring = 0;
  wayFx.crack = 0;
  wayFx.drop = -1;
}

let fallV = 0;
function stepCine(dt: number) {
  const c = live.cine!;
  c.t += dt;
  const g = useGame.getState();
  if (c.skip && (c.phase === "walk" || c.phase === "turn" || c.phase === "talk")) {
    c.skip = false;
    live.x = WAY_MARK.x;
    live.z = WAY_MARK.z;
    live.yaw = Math.atan2(-(GARROW_AT.x - live.x), -(GARROW_AT.z - live.z));
    live.pendingTalk = null;
    if (!g.metNpcs.includes("garrow")) g.markMetNpc("garrow");
    c.phase = "rumble";
    c.t = 0;
  }
  if (c.phase === "walk") {
    const dx = WAY_MARK.x - live.x, dz = WAY_MARK.z - live.z, d = Math.hypot(dx, dz);
    if (d > 0.06 && c.t < 9) {
      const step = Math.min(d, 3.1 * dt);
      live.x += (dx / d) * step;
      live.z += (dz / d) * step;
      live.yaw = Math.atan2(-dx, -dz);
      live.speed = 3.1;
    } else {
      live.x = WAY_MARK.x;
      live.z = WAY_MARK.z;
      live.speed = 0;
      c.phase = "turn";
      c.t = 0;
    }
    return;
  }
  live.speed = 0;
  if (c.phase === "turn") {
    const want = Math.atan2(-(GARROW_AT.x - live.x), -(GARROW_AT.z - live.z));
    const dy = Math.atan2(Math.sin(want - live.yaw), Math.cos(want - live.yaw));
    live.yaw += dy * Math.min(1, dt * 7);
    if (c.t > 0.45) {
      live.yaw = want;
      c.phase = "talk";
      c.t = 0;
      live.pendingTalk = "garrow";
    }
    return;
  }
  if (c.phase === "talk") {
    if (c.t > 0.6 && !live.talking && !live.pendingTalk) {
      c.phase = "rumble";
      c.t = 0;
    }
    return;
  }
  if (c.phase === "rumble") {
    if (c.t < dt * 1.5) {
      sfx.grind();
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* private mode */
      }
    }
    // a small, low shake (capped for iPad / comfort), the first ring glows red, cracks race out, the wedges drop
    live.trauma = Math.max(live.trauma, 0.32);
    wayFx.ring = Math.min(1, c.t / 0.4);
    wayFx.crack = Math.min(1, Math.max(0, (c.t - 0.8) / 0.6));
    if (c.t > 0.8 && c.t - dt <= 0.8) sfx.smash();
    if (c.t >= 1.6) {
      if (wayFx.drop < 0) sfx.stomp();
      wayFx.drop = c.t - 1.6;
    }
    if (c.t >= 2.0) {
      live.wayHoleOpen = true;
      c.phase = "fall";
      c.t = 0;
      sfx.yah();
      sfx.wind();
    }
    return;
  }
  // fall: he drops down the shaft (driven here: the frozen hero gets no gravity of his own); fade out as he drops
  wayFx.drop += dt;
  live.wayHoleOpen = true;
  fallV = c.t < dt * 1.5 ? 1 : fallV + 24 * dt;
  live.y -= fallV * dt;
  live.grounded = false;
  live.airVy = -fallV;
  live.sleepFade = Math.min(1, Math.max(0, (WAY_FLOOR - 1.5 - live.y) / 6));
  if (live.y < WAY_FLOOR - 8 || c.t > 2.6) {
    g.setQuest("wayMet", 2);
    if ((g.quests?.heard_crater ?? 0) < 1) g.setQuest("heard_crater", 1);
    dropToCrater();
  }
}

// ---------------------------------------------------------------- brief 20 phase 8: back up, and the water reveal
/** Where he steps off the rising stone: just outside the rope rail's gap, toward the Waystone. */
const RISE_STEP = { x: WAY_MARK.x + Math.sin(TO_STONE) * (RAIL_R + 0.9), z: WAY_MARK.z + Math.cos(TO_STONE) * (RAIL_R + 0.9) };
let farOpenNow = false;
let garrowTalking = false;

function startRise() {
  live.liftArrive = false;
  live.cine = { kind: "rise", phase: "rise", t: 0, short: false };
  live.x = WAY_MARK.x;
  live.z = WAY_MARK.z;
  live.y = WAY_FLOOR - WAY_RISE_FROM;
  live.yaw = Math.atan2(-(WAY_STONE.x - WAY_MARK.x), -(WAY_STONE.z - WAY_MARK.z));
  live.speed = 0;
  wayFx.rise = WAY_RISE_FROM;
  wayFx.far = 0;
  wayFx.beam = 0;
}

/** The gap-opening beat on its own (an old save that talks to Garrow with the Fire Jewel, wayMet 2). */
export function startOpen() {
  live.cine = { kind: "rise", phase: "open", t: 0, short: true };
  live.speed = 0;
  enterOpen();
}

/** Garrow has told you about water: remember it, then the far gap's boulders sink and the Waystone's beam fires. */
function enterOpen() {
  const g = useGame.getState();
  if ((g.quests?.wayMet ?? 0) < 3) g.setQuest("wayMet", 3);
  if ((g.quests?.heard_marsh ?? 0) < 1) g.setQuest("heard_marsh", 1);
  try {
    localStorage.setItem(RISE_KEY, "1");
  } catch {
    /* private mode */
  }
  sfx.grind();
}

function stepRise(dt: number) {
  const c = live.cine!;
  c.t += dt;
  if (c.skip && c.phase !== "open") {
    c.skip = false;
    live.x = RISE_STEP.x;
    live.z = RISE_STEP.z;
    live.y = WAY_FLOOR;
    live.yaw = Math.atan2(-(GARROW_AT.x - live.x), -(GARROW_AT.z - live.z));
    live.pendingTalk = null;
    c.phase = "open";
    c.t = 0;
    enterOpen();
  }
  live.speed = 0;
  if (c.phase === "rise") {
    // the round stone carries him up the shaft into the daylight, slowing as it reaches the top
    const u = Math.min(1, c.t / 2.6);
    const e = u * u * (3 - 2 * u);
    wayFx.rise = WAY_RISE_FROM * (1 - e);
    live.y = WAY_FLOOR - wayFx.rise;
    live.grounded = true;
    live.airVy = 0;
    if (c.t < dt * 1.5) sfx.grind();
    if (u < 1) live.trauma = Math.max(live.trauma, 0.08);
    if (c.t > 2.9) {
      wayFx.rise = 0;
      c.phase = "walk";
      c.t = 0;
      sfx.stomp();
    }
    return;
  }
  if (c.phase === "walk") {
    const dx = RISE_STEP.x - live.x, dz = RISE_STEP.z - live.z, d = Math.hypot(dx, dz);
    live.y = WAY_FLOOR;
    if (d > 0.06 && c.t < 6) {
      const step = Math.min(d, 2.8 * dt);
      live.x += (dx / d) * step;
      live.z += (dz / d) * step;
      live.yaw = Math.atan2(-dx, -dz);
      live.speed = 2.8;
    } else {
      live.x = RISE_STEP.x;
      live.z = RISE_STEP.z;
      c.phase = "turn";
      c.t = 0;
    }
    return;
  }
  if (c.phase === "turn") {
    const want = Math.atan2(-(GARROW_AT.x - live.x), -(GARROW_AT.z - live.z));
    const dy = Math.atan2(Math.sin(want - live.yaw), Math.cos(want - live.yaw));
    live.yaw += dy * Math.min(1, dt * 7);
    if (c.t > 0.45) {
      live.yaw = want;
      c.phase = "talk";
      c.t = 0;
      live.pendingTalk = "garrow";
    }
    return;
  }
  if (c.phase === "talk") {
    if (c.t > 0.6 && !live.talking && !live.pendingTalk) {
      c.phase = "open";
      c.t = 0;
      enterOpen();
    }
    return;
  }
  // open: a low rumble, the far gap's boulders sink with dust, the Waystone's blue beam shoots up; then play goes on
  const u = Math.min(1, Math.max(0, (c.t - 0.5) / 2.2));
  wayFx.far = u * u * (3 - 2 * u);
  wayFx.beam = Math.min(1, Math.max(0, (c.t - 3.0) / 0.8));
  wayFx.rise = Math.min(WAY_RISE_FROM + 2, wayFx.rise + dt * 3); // the lift stone sinks back down the shaft
  if (c.t > 0.5 && c.t < 2.7) live.trauma = Math.max(live.trauma, 0.14);
  if (c.t > 3.0 && c.t - dt <= 3.0) sfx.ok();
  if (c.t > 5.2) {
    live.cine = null;
    wayFx.far = 1;
    wayFx.beam = 1;
    live.hint = "The far gap is open. Follow the blue beam to the pond and look for the swirl.";
    live.objective = "Find the swirl in the village pond, south of Oakstead.";
  }
}

export function stepWaystone(dt: number) {
  // Brief 20 phase 8: coming up the shaft on the Fire Jewel's stone (Ashmaw's lift, phase 7d) - the ride up starts
  // as soon as he's in the Hollow, under the fade-in.
  if (live.liftArrive && onWaystone() && !live.cine) startRise();
  else if (live.liftArrive && !onWaystone() && !live.roomWarp && !live.warp) live.liftArrive = false;
  if (live.cine) {
    // Brief 20 phase 11: roots-open cine runs in Mossy Hollow (deepwood); leave it alone.
    if (live.cine.kind === "roots") return;
    // Run 216: the Field Onyx swoop is not a Waystone cine; do not clear it on the surface.
    if (live.cine.kind === "onyx") return;
    if (live.cine.kind === "moss") return;
    if (live.cine.kind === "hide") return;
    if (live.cine.kind === "sapp") return;
    if (live.cine.kind === "drain") return;
    if (live.cine.kind === "lakedoor") return;
    if (live.cine.kind === "fardoor") return; // run 235: Far Tower high door (farDoorArt.tsx)
    if (live.cine.kind === "story") return; // run 420: story cutscenes (StoryCine.tsx)
    if (live.cine.kind === "mold") return; // NUM-156 mold cutscene
    if (live.cine.kind === "wake" || live.cine.kind === "teleport" || live.cine.kind === "magic" || live.cine.kind === "horse") return;
    if (live.realm !== "waystone" && !onWaystone()) {
      live.cine = null;
      return;
    }
    if (live.cine.kind === "rise") stepRise(dt);
    else stepCine(dt);
    return;
  }
  live.wayHoleOpen = plugGone();
  {
    const g0 = useGame.getState();
    farOpenNow = marshRevealed(g0.worldsCleared, g0.quests);
    wayFx.far = farOpenNow ? 1 : 0;
    wayFx.beam = farOpenNow && !g0.gems.sapphire && !g0.worldsCleared.includes("marsh") ? 1 : 0;
    wayFx.rise = -1;
  }
  if (live.realmWarp || live.roomWarp || live.house) return;
  if (onSurface() && !(ISLAND_ON && inWayZone(live.x, live.z))) {
    // Brief 20 phase 8: the far gap's field-side mouth (inner face of the same cliff) leads back into the Hollow.
    if (farOpenNow && !live.mounted && !ISLAND_ON) {
      const fx = live.x - FAR_GAP.x, fz = live.z - FAR_GAP.z;
      const fo = fx * FAR_GAP.nx + fz * FAR_GAP.nz;
      const fs = fx * -FAR_GAP.nz + fz * FAR_GAP.nx;
      if (fo < 0.9 && fo > -3 && Math.abs(fs) < WAY_GAP_HALF) {
        sfx.creak();
        live.yaw = Math.atan2(FAR_GAP.nx, FAR_GAP.nz);
        live.speed = 0;
        beginRealm("waystone", "Waystone Hollow", WAY_FAR_SPAWN.x, WAY_FAR_SPAWN.z, 0, true);
        return;
      }
    }
    // Walk into the gap at the cliff foot: fade, and you come in at the south of the Hollow facing the stone.
    const dx = live.x - GAP.x, dz = live.z - GAP.z;
    const out = dx * GAP.nx + dz * GAP.nz; // + = away from the cliff
    const side = dx * -GAP.nz + dz * GAP.nx;
    // Run 482 FADES: on the island the Field gaps are dead-end cracks; Waystone Hollow is walked to through the NE cut.
    if (!ISLAND_ON && out < 0.9 && out > -3 && Math.abs(side) < WAY_GAP_HALF && !live.mounted) {
      sfx.creak();
      live.yaw = Math.atan2(GAP.nx, GAP.nz); // face into the rock and keep walking (Zelda-style walk-through)
      live.speed = 0;
      beginRealm("waystone", "Waystone Hollow", WAY_SPAWN.x, WAY_SPAWN.z, Math.PI, true);
    }
    return;
  }
  if (live.realm !== "waystone" && !(ISLAND_ON && onSurface() && inWayZone(live.x, live.z))) return;
  const lx = live.x - WAY.x, lz = live.z - WAY.z;
  if (lz < -WAY_R - 0.6 && Math.abs(lx) < WAY_GAP_HALF + 0.2) {
    // Run 288 (flag): the south gap just walks out onto the island path. Flag off still fades to the Field mouth.
    if (ISLAND_ON) return;
    sfx.creak();
    live.yaw = 0; // walk on out through the slot
    // Run 177 FIELD_HUB: surface redirect lands at the ne hub cut when armed.
    beginRealm("surface", "", GAP_OUT.x, GAP_OUT.z, GAP_OUT.yaw, true);
    return;
  }
  // Brief 20 phase 8: the far gap (north) comes out on Oakstead Field, once it has opened.
  // On the island it opens onto more island ground, no fade.
  if (farOpenNow && lz > WAY_R + 0.6 && Math.abs(lx) < WAY_GAP_HALF + 0.2) {
    if (ISLAND_ON) return;
    sfx.creak();
    live.yaw = Math.PI;
    beginRealm("surface", "", FAR_OUT.x, FAR_OUT.z, FAR_OUT.yaw, true);
    return;
  }
  // Brief 20: meeting Garrow is remembered (quests.wayMet, heard_crater); old saves meet him the same way.
  const g = useGame.getState();
  // Brief 20 phase 8: a save holding the Fire Jewel that hasn't heard about water yet (wayMet 2, e.g. it was saved
  // mid ride-up) hears it from Garrow's normal talk; when that talk ends, the far gap opens the same way.
  if (live.talking && live.talkNpc === "garrow") garrowTalking = true;
  else if (garrowTalking && !live.talking) {
    garrowTalking = false;
    if (riseTalkDue(g.gems, g.worldsCleared, g.quests)) {
      startOpen();
      return;
    }
    // Brief 20 phase 11: after the Water Jewel, Garrow's third talk unlocks Mossy Hollow.
    if (forestTalkDue(g.gems, g.worldsCleared, g.quests)) {
      if ((g.quests?.heard_cavern ?? 0) < 1) g.setQuest("heard_cavern", 1);
      live.hint = "Mossy Hollow. Past your own tree. The old roots are open now.";
      live.objective = "Find the open roots in Mossy Hollow, past your own tree.";
      sfx.ok();
    }
    // Brief 20 phase 13: all three jewels — Garrow's last talk points to the castle altar.
    if (g.gems.ruby && g.gems.sapphire && g.gems.emerald && (g.quests?.wayDone ?? 0) < 1) {
      g.setQuest("wayDone", 1);
      live.hint = "Take the jewels to the old stone door on the hill. The altar inside has three holes.";
      live.objective = "Set the three jewels in the castle altar.";
      sfx.ok();
    }
  }
  if ((g.quests?.wayMet ?? 0) < 1 && g.metNpcs.includes("garrow")) {
    g.setQuest("wayMet", 1);
    g.setQuest("heard_crater", 1);
  }
  // Brief 20 phase 5: the first time in (any save) with no Fire Jewel yet, the walk-in, Garrow's talk and the fall.
  // Run 234: only on the Cinder Pit's turn (5th on Payton's 8-temple trail); before that Garrow just talks.
  if (FIRE_NEEDS_WAYSTONE && !live.wayHoleOpen && !g.gems.ruby && craterTurn(g.worldsCleared, g.quests) && !live.talking && !live.pendingTalk && !live.mounted && !live.paused) {
    startCine();
    return;
  }
  // The open shaft: jumping in again just drops him (fade) into the Cinder Pit.
  if (live.wayHoleOpen) {
    const below = WAY_FLOOR - live.y;
    if (below > 1.2) {
      live.sleepFade = Math.min(1, (below - 1.2) / 5);
      if (below > 7) {
        sfx.wind();
        dropToCrater();
      }
    }
  }
}

export function collideWay(nx: number, nz: number) {
  if (live.realm !== "waystone" && !(ISLAND_ON && onSurface() && inWayZone(nx, nz))) return null;
  let x = nx, z = nz;
  const push = (cx: number, cz: number, r: number) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d < r && d > 1e-4) {
      x = cx + (dx / d) * r;
      z = cz + (dz / d) * r;
    }
  };
  // Brief 20 phase 5: dropping down the open shaft, its walls hold him in (no sliding out under the floor).
  if (live.wayHoleOpen && live.y < WAY_FLOOR - 0.3) {
    const dx = x - WAY_MARK.x, dz = z - WAY_MARK.z, d = Math.hypot(dx, dz), lim = PLUG_R - 0.45;
    if (d > lim) return { x: WAY_MARK.x + (dx / d) * lim, z: WAY_MARK.z + (dz / d) * lim };
    return x === nx && z === nz ? null : { x, z };
  }
  const lx = x - WAY.x, lz = z - WAY.z;
  const inSlot = lz < 0 && Math.abs(lx) < WAY_GAP_HALF - 0.25;
  const inFar = farOpenNow && lz > 0 && Math.abs(lx) < WAY_GAP_HALF - 0.25;
  const d = Math.hypot(lx, lz);
  const lim = WAY_R - 0.5;
  if (!inSlot && !inFar && d > lim) {
    x = WAY.x + (lx / d) * lim;
    z = WAY.z + (lz / d) * lim;
  }
  if (!(ISLAND_ON && live.realm !== "waystone")) {
    if (inSlot && lz < -WAY_R - 2.5) z = WAY.z - WAY_R - 2.5;
    if (inFar && lz > WAY_R + 2.5) z = WAY.z + WAY_R + 2.5;
  }
  push(WAY_STONE.x, WAY_STONE.z, 1.45);
  // Brief 20 phase 5: the rope rail round the open shaft (its gap faces the Waystone; step through it to jump in)
  if (live.wayHoleOpen && !live.cine) {
    const dx = x - WAY_MARK.x, dz = z - WAY_MARK.z, d = Math.hypot(dx, dz);
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - TO_STONE), Math.cos(Math.atan2(dx, dz) - TO_STONE)));
    if (off > 0.62 && d > RAIL_R - 0.45 && d < RAIL_R + 0.35) {
      const inside = d < RAIL_R;
      const r = inside ? RAIL_R - 0.45 : RAIL_R + 0.35;
      x = WAY_MARK.x + (dx / (d || 1)) * r;
      z = WAY_MARK.z + (dz / (d || 1)) * r;
    }
  }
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
  if (ISLAND_ON && live.realm !== "waystone") return;
  if (live.realm !== "waystone") return;
  const dx = cam.position.x - WAY.x, dz = cam.position.z - WAY.z;
  const d = Math.hypot(dx, dz);
  const max = WAY_R - 0.8;
  if (d > max && !(dz < 0 && Math.abs(dx) < 1.2) && !(farOpenNow && dz > 0 && Math.abs(dx) < 1.2)) {
    cam.position.x = WAY.x + (dx / d) * max;
    cam.position.z = WAY.z + (dz / d) * max;
  }
  if (cam.position.y < WAY_FLOOR + 0.6) cam.position.y = WAY_FLOOR + 0.6;
}

export { GARROW_AT };

/**
 * Brief 20 phase 5: the cutscene camera. Walk-in: a wide shot from behind, high enough for the clearing, Garrow and
 * the stone, dollying in to a two-shot; talk / rumble: the two-shot (hero and Garrow side by side, stone behind);
 * fall: at the rim looking down the shaft. Always inside the cliff ring (clampWayCam still runs after).
 */
const camTo = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, k: 3 };
export function wayCineCam() {
  const c = live.cine;
  if (!c || (live.realm !== "waystone" && !onWaystone())) return null;
  const hx = live.x, hz = live.z;
  const mx = (WAY_MARK.x + GARROW_AT.x) / 2, mz = (WAY_MARK.z + GARROW_AT.z) / 2;
  // the side of the hero-Garrow line away from the stone (south), so the stone stands behind them
  let px = -(GARROW_AT.z - WAY_MARK.z), pz = GARROW_AT.x - WAY_MARK.x;
  const pl = Math.hypot(px, pz) || 1;
  px /= pl; pz /= pl;
  if (pz > 0) { px = -px; pz = -pz; }
  const two = { x: mx + px * 6.2 - 0.8, y: WAY_FLOOR + 2.3, z: mz + pz * 6.2, lx: mx, ly: WAY_FLOOR + 1.35, lz: mz + 0.6 };
  if (c.kind === "rise") {
    // Brief 20 phase 8: at the rim watching him come up; then the two-shot; then a look at the far gap opening.
    if (c.phase === "rise") {
      Object.assign(camTo, { x: WAY_MARK.x + px * (PLUG_R + 3.4) - 1.2, y: WAY_FLOOR + 3.0, z: WAY_MARK.z + pz * (PLUG_R + 3.4), lx: WAY_MARK.x, ly: live.y + 1.0, lz: WAY_MARK.z, k: c.t < 0.1 ? 60 : 5 });
    } else if (c.phase === "open") {
      if (c.t < 2.9) Object.assign(camTo, { x: WAY.x - 5.0, y: WAY_FLOOR + 3.0, z: WAY.z + 4.2, lx: WAY.x + 0.3, ly: WAY_FLOOR + 2.0, lz: WAY.z + WAY_R + 1, k: c.short && c.t < 0.1 ? 60 : 2.6 });
      // then the Waystone's beam: low behind the stone, looking up past its top into the sky
      else Object.assign(camTo, { x: WAY_STONE.x - 4.2, y: WAY_FLOOR + 1.6, z: WAY_STONE.z - 7.5, lx: WAY_STONE.x, ly: WAY_FLOOR + 9, lz: WAY_STONE.z, k: 2.2 });
    } else {
      Object.assign(camTo, two);
      camTo.k = 3;
    }
    return camTo;
  }
  if (c.phase === "walk") {
    const u = Math.min(1, Math.max(0, (c.t - 0.6) / 2.5));
    const e = u * u * (3 - 2 * u);
    const wide = { x: WAY.x - 4.5, y: WAY_FLOOR + 7.5, z: WAY.z - 12.8, lx: WAY.x + 1.5, ly: WAY_FLOOR + 1.6, lz: WAY.z - 1 };
    camTo.x = wide.x + (two.x - wide.x) * e;
    camTo.y = wide.y + (two.y - wide.y) * e;
    camTo.z = wide.z + (two.z - wide.z) * e;
    camTo.lx = wide.lx + (hx - wide.lx) * e * 0.5 + (two.lx - wide.lx) * e * 0.5;
    camTo.ly = wide.ly + (two.ly - wide.ly) * e;
    camTo.lz = wide.lz + (hz - wide.lz) * e * 0.5 + (two.lz - wide.lz) * e * 0.5;
    camTo.k = c.t < 0.1 ? 60 : 4;
  } else if (c.phase === "fall") {
    camTo.x = WAY_MARK.x + px * (PLUG_R + 2.4);
    camTo.y = WAY_FLOOR + 4.6;
    camTo.z = WAY_MARK.z + pz * (PLUG_R + 2.4);
    camTo.lx = WAY_MARK.x;
    camTo.ly = Math.max(WAY_FLOOR - 9, live.y);
    camTo.lz = WAY_MARK.z;
    camTo.k = 6;
  } else {
    Object.assign(camTo, two);
    camTo.k = 3;
  }
  return camTo;
}
