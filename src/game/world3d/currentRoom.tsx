// Brief 20 phase 9c (Payton, approved brief 20 section 7.2, room "Current Room"): the Reed Crypt's room 4. A ring
// channel of fast water runs round a stone island; swim it and the current carries you round. Four Snapjaws - shelled
// crabs - guard the island: their front shell is too hard (clank), so get behind them and hit their backs. They turn
// slowly, and after a snap their claws stick for a moment. Beaten, each pops into foam (bloodless). Beat all four and
// the room's south door opens. A gold chest sits in the middle of the island.
// iPad: the bank, island and channel are merged meshes; each crab is 4 small meshes; no lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { useGame } from "../store";
import { payOnce } from "./discovery";
import { puffAt, splashAt } from "./fx";
import { live } from "./live";
import { waterMaterial } from "./lush/water";
import { POOL_BED, POOL_SURF, RING, RING_HOLE, SWIRL_POOL_ON, inRing, ringFlow } from "./swirlPool";
import { enemiesOn } from "../foesSwitch";

function paint(g: THREE.BufferGeometry, c: THREE.Color | string, jitter = 0.05, seed = 1) {
  const col = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 - 0.5) * jitter;
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
};

// ---------- the room ----------

/** Water ring with aEdge (bright near both banks) for the painted water shader. */
function ringWater() {
  const seg = 64;
  const rings = 6;
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const t = j / rings;
      const r = RING.r0 + (RING.r1 - RING.r0) * t;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      edge.push(Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.8);
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i;
      const b = j * seg + ((i + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Foam streaks riding the current (alpha in vertex colours), spun round in useFrame. */
function flowGeo() {
  const seg = 96;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const rs = [RING.r0 + 0.5, RING.r0 + 1.6, (RING.r0 + RING.r1) / 2, RING.r1 - 1.6, RING.r1 - 0.5];
  for (let j = 0; j < rs.length; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      for (const w of [-0.18, 0.18]) {
        const r = rs[j]! + w;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        const streak = Math.pow(Math.max(0, Math.sin(a * (5 + j) + j * 1.7)), 6);
        col.push(0.9, 0.97, 1, streak * 0.55);
      }
    }
  const row = (seg + 1) * 2;
  for (let j = 0; j < rs.length; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * row + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** Bed and both channel walls (open cylinders), the stone surround that fills the deck hole, the island top. */
function roomGeo() {
  const depth = -POOL_BED + 0.05;
  const bed = new THREE.RingGeometry(RING.r0 - 0.05, RING.r1 + 0.05, 64, 1);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, POOL_BED - 0.02, 0);
  paint(bed, "#244c48", 0.12, 2);
  const outer = new THREE.CylinderGeometry(RING.r1, RING.r1, depth, 64, 1, true);
  outer.translate(0, -depth / 2 + 0.04, 0);
  // seen from inside the channel: flip the faces
  if (outer.index) outer.setIndex(Array.from(outer.index.array).reverse());
  paint(outer, "#2f5c56", 0.1, 3);
  const inner = new THREE.CylinderGeometry(RING.r0, RING.r0 * 1.03, depth, 48, 1, true);
  inner.translate(0, -depth / 2 + 0.04, 0);
  paint(inner, "#355f58", 0.1, 4);
  // the surround: square hole minus the ring's outer circle, wet blue-green flags
  const H = RING_HOLE;
  const sh = new THREE.Shape();
  sh.moveTo(-H, -H);
  sh.lineTo(H, -H);
  sh.lineTo(H, H);
  sh.lineTo(-H, H);
  sh.lineTo(-H, -H);
  const hole = new THREE.Path();
  hole.absarc(0, 0, RING.r1, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const sur = new THREE.ShapeGeometry(sh, 48);
  sur.rotateX(-Math.PI / 2);
  sur.translate(0, 0.045, 0);
  paint(sur, "#3f6e66", 0.1, 5);
  // the island: a slightly domed mossy disc with a stone lip
  const isl = new THREE.CircleGeometry(RING.r0, 48, 0, Math.PI * 2);
  isl.rotateX(-Math.PI / 2);
  {
    const p = isl.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, 0.045 + 0.05 * (1 - (r / RING.r0) ** 2));
    }
  }
  paint(isl, "#4b7f45", 0.16, 6);
  const lip = new THREE.TorusGeometry(RING.r0 - 0.05, 0.16, 6, 48);
  lip.rotateX(Math.PI / 2);
  lip.scale(1, 0.6, 1);
  lip.translate(0, 0.06, 0);
  paint(lip, "#5f8a80", 0.08, 7);
  const outerLip = new THREE.TorusGeometry(RING.r1 + 0.05, 0.18, 6, 64);
  outerLip.rotateX(Math.PI / 2);
  outerLip.scale(1, 0.6, 1);
  outerLip.translate(0, 0.06, 0);
  paint(outerLip, "#5f8a80", 0.08, 8);
  return merge([bed, outer, inner, sur, isl, lip, outerLip]);
}

// ---------- Snapjaw ----------

/** Shell, legs, eyes and belly in one mesh (vertex colours). Local: +z is its front, y up, about 1.3 m across. */
function crabBody() {
  const parts: THREE.BufferGeometry[] = [];
  // carapace: a wide low dome with ridges running back from the front, a notched front rim
  const shell = new THREE.SphereGeometry(0.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  {
    const p = shell.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(x, z);
      const ridge = 1 + 0.06 * Math.pow(Math.abs(Math.cos(a * 4)), 3) * (y / 0.5);
      const front = z > 0 ? 1 - 0.12 * Math.max(0, 1 - Math.abs(x) / 0.18) * (1 - y / 0.5) : 1;
      p.setXYZ(i, x * 1.3 * ridge * front, y * 0.62, z * 1.0 * ridge * front);
    }
  }
  shell.translate(0, 0.32, 0);
  {
    const p = shell.getAttribute("position");
    const col = new Float32Array(p.count * 3);
    const top = new THREE.Color("#2e7468");
    const rim = new THREE.Color("#d8742e");
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) - 0.32) / 0.31;
      const c = top.clone().lerp(rim, Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3));
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const band = 0.92 + 0.1 * Math.abs(Math.cos(a * 4));
      col[i * 3] = c.r * band;
      col[i * 3 + 1] = c.g * band;
      col[i * 3 + 2] = c.b * band;
    }
    shell.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  parts.push(shell);
  // belly plate under the rim
  const belly = new THREE.CylinderGeometry(0.6, 0.5, 0.14, 24);
  belly.scale(1.05, 1, 0.8);
  belly.translate(0, 0.27, 0);
  paint(belly, "#e6d4a8", 0.06, 2);
  parts.push(belly);
  // spikes along the back of the rim
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (0.62 + (k / 6) * 0.76);
    const sp = new THREE.ConeGeometry(0.06, 0.2, 6);
    sp.rotateX(Math.PI / 2 - 0.3);
    sp.rotateY(a);
    sp.translate(Math.sin(a) * 0.62, 0.36, Math.cos(a) * 0.48);
    paint(sp, "#e8903c", 0.08, 10 + k);
    parts.push(sp);
  }
  // walking legs: three a side, each a tapered upper and a pointed lower segment bent down to the floor
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const z = 0.18 - k * 0.22;
      const up = new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6);
      up.rotateZ(s * (Math.PI / 2 - 0.5));
      up.translate(s * 0.78, 0.4, z);
      const low = new THREE.ConeGeometry(0.04, 0.46, 6);
      low.rotateZ(Math.PI + s * 0.32);
      low.translate(s * 1.02, 0.2, z - 0.02);
      paint(up, "#c8622a", 0.08, 20 + k);
      paint(low, "#a84e22", 0.08, 30 + k);
      parts.push(up, low);
    }
  // eye stalks with dark glossy eyes
  for (const s of [-1, 1]) {
    const st = new THREE.CylinderGeometry(0.025, 0.035, 0.2, 6);
    st.translate(s * 0.14, 0.62, 0.36);
    paint(st, "#d8742e", 0.05, 40);
    const eye = new THREE.SphereGeometry(0.055, 10, 8);
    eye.translate(s * 0.14, 0.74, 0.37);
    paint(eye, "#141820", 0.02, 41);
    parts.push(st, eye);
  }
  return merge(parts);
}

/** One claw arm with its fixed lower jaw; the upper jaw is separate (it opens and snaps). Local: points along +z. */
function clawArm() {
  const parts: THREE.BufferGeometry[] = [];
  const arm = new THREE.CylinderGeometry(0.06, 0.08, 0.42, 8);
  arm.rotateX(Math.PI / 2);
  arm.translate(0, 0, 0.21);
  paint(arm, "#c8622a", 0.06, 50);
  const palm = new THREE.SphereGeometry(0.16, 14, 10);
  palm.scale(0.85, 0.7, 1.2);
  palm.translate(0, 0, 0.5);
  paint(palm, "#d86a2a", 0.06, 51);
  parts.push(arm, palm, jaw(-1));
  return merge(parts);
}
/** A curved, tapering pincer finger (an extruded crescent), +1 = upper. Its root sits at the palm's front. */
function jaw(side: 1 | -1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.2, 0.09 * side, 0.34, 0.015 * side);
  s.lineTo(0.3, -0.005 * side);
  s.quadraticCurveTo(0.17, 0.02 * side, 0.02, -0.06 * side);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.045);
  // shape x -> forward (z), shape y -> up (y)
  g.rotateY(-Math.PI / 2);
  g.translate(0, side * 0.02, 0.6);
  paint(g, side > 0 ? "#e07a30" : "#c86428", 0.05, side > 0 ? 60 : 61);
  // a dark tip
  const p = g.getAttribute("position");
  const c = g.getAttribute("color");
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.88) c.setXYZ(i, 0.2, 0.12, 0.08);
  return g;
}

type Crab = { x: number; z: number; f: number; alive: boolean; snapT: number; stuckT: number; cool: number; hitCd: number };
const HOME: [number, number][] = [
  [2.6, 1.2],
  [-2.4, 2.0],
  [-1.6, -2.6],
  [2.2, -2.4],
];
const CRAB_HURT = 2;
export const snapStats = { pops: 0, clanks: 0, pinches: 0 };
if (typeof window !== "undefined") (window as unknown as { __snapjaws?: unknown }).__snapjaws = { snapStats, crabs: () => crabsRef };
let crabsRef: Crab[] = [];

function freshCrabs(): Crab[] {
  return HOME.map(([dx, dz], i) => ({ x: RING.x + dx, z: RING.z + dz, f: i * 1.7, alive: true, snapT: 0, stuckT: 0, cool: 0, hitCd: 0 }));
}

export function CurrentRoom() {
  const geo = useMemo(() => ({ room: roomGeo(), water: ringWater(), flow: flowGeo(), body: crabBody(), arm: clawArm(), up: jaw(1) }), []);
  const flowA = useRef<THREE.Mesh>(null);
  const crabs = useRef<Crab[]>(freshCrabs());
  const groups = useRef<(THREE.Group | null)[]>([]);
  const jaws = useRef<(THREE.Group | null)[]>([]);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const away = useRef(true);
  const told = useRef({ crab: false, clank: 0, flow: false, done: false });
  crabsRef = crabs.current;
  useFrame(({ clock }, raw) => {
    if (!SWIRL_POOL_ON) return;
    const dt = Math.min(0.05, raw);
    const t = clock.elapsedTime;
    if (flowA.current) flowA.current.rotation.y -= dt * (RING.flow / ((RING.r0 + RING.r1) / 2));
    // the current: a swimmer in the ring is carried round
    if (live.swim && inRing(live.x, live.z) && !live.roomWarp) {
      const f = ringFlow(live.x, live.z);
      live.x += f.vx * dt;
      live.z += f.vz * dt;
      if (!told.current.flow) {
        told.current.flow = true;
        live.hint = "The current pulls you round!";
      }
      if (Math.random() < dt * 1.5) splashAt(live.x, live.z, POOL_SURF, false);
    }
    // Snapjaws: awake while you're in the room; back again (unless beaten for good) when you come back
    const inRoom = Math.abs(live.z - RING.z) < 30;
    const done = live.dungFlags.foesDone;
    if (!inRoom) {
      if (!away.current && !done) crabs.current.forEach((c, i) => { if (!c.alive) Object.assign(c, freshCrabs()[i]); });
      away.current = true;
    } else away.current = false;
    // Run 291 NO_ENEMIES: no Snapjaws while enemies are off; the room counts as cleared when you walk in.
    if (done || !enemiesOn()) crabs.current.forEach((c) => (c.alive = false));
    const gs = useGame.getState();
    let left = 0;
    crabs.current.forEach((c, i) => {
      const g = groups.current[i];
      if (g) g.visible = c.alive;
      if (!c.alive) return;
      left++;
      if (!inRoom) return;
      c.cool = Math.max(0, c.cool - dt);
      c.hitCd = Math.max(0, c.hitCd - dt);
      const dx = live.x - c.x;
      const dz = live.z - c.z;
      const d = Math.hypot(dx, dz);
      const onIsland = Math.hypot(live.x - RING.x, live.z - RING.z) < RING.r0 + 0.4 && !live.swim;
      const want = Math.atan2(dx, dz);
      let da = want - c.f;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d < 9 && !told.current.crab) {
        told.current.crab = true;
        live.hint = "Snapjaw! Its front shell is too hard. Get behind it.";
      }
      // turn slowly to face you (not at all while its claws are stuck after a snap)
      if (c.stuckT > 0) c.stuckT -= dt;
      else if (d < 10) c.f += THREE.MathUtils.clamp(da, -1.05 * dt, 1.05 * dt);
      // scuttle sideways toward you on the island
      if (onIsland && c.snapT <= 0 && c.stuckT <= 0 && d > 1.5 && d < 9) {
        const sp = 1.1 * dt;
        c.x += (dx / d) * sp;
        c.z += (dz / d) * sp;
      }
      // stay on the island
      {
        const ex = c.x - RING.x, ez = c.z - RING.z, ed = Math.hypot(ex, ez);
        if (ed > RING.r0 - 0.8) {
          c.x = RING.x + (ex / ed) * (RING.r0 - 0.8);
          c.z = RING.z + (ez / ed) * (RING.r0 - 0.8);
        }
        // and off the chest in the middle
        if (ed < 1.3) {
          c.x = RING.x + (ex / (ed || 1)) * 1.3;
          c.z = RING.z + (ez / (ed || 1)) * 1.3;
        }
      }
      // snap: claws up (0.5 s), then they shut; a pinch if you're still in front of it
      if (c.snapT <= 0 && c.cool <= 0 && c.stuckT <= 0 && d < 1.7 && Math.abs(da) < 0.7 && onIsland) c.snapT = 0.5;
      if (c.snapT > 0) {
        c.snapT -= dt;
        if (c.snapT <= 0) {
          c.cool = 1.6;
          c.stuckT = 1.1; // claws stuck: your moment to get round it
          sfx.material("stone", false);
          if (d < 1.8 && Math.abs(da) < 0.8 && live.heroFlash < 0.2 && !live.god) {
            snapStats.pinches++;
            const hp = gentleHurt(gs.hp, CRAB_HURT);
            if (hp !== gs.hp) {
              useGame.setState({ hp });
              live.heroFlash = 0.8;
              sfx.ouch();
              live.knock = { vx: (dx / (d || 1)) * 9, vz: (dz / (d || 1)) * 9, t: 0.25 };
            }
          }
        }
      }
      // your sword: from behind it pops; from the front it clanks off the shell
      if (live.swinging && live.swingU > 0.3 && live.swingU < 0.72 && d < 2.1 && c.hitCd <= 0) {
        c.hitCd = 0.45;
        const behind = Math.cos(da) < -0.1; // you are behind it (it faces away from you)
        if (behind || c.stuckT > 0.2 && Math.abs(da) > 1.2) {
          c.alive = false;
          snapStats.pops++;
          sfx.material("flesh", true);
          puffAt(c.x, c.z, 0.5, true); // a burst of foam, nothing more
          splashAt(c.x, c.z, 0.1, true);
          payOnce(`reed:snapjaw${i}`, 3);
        } else {
          snapStats.clanks++;
          sfx.material("metal", false);
          live.spark = Math.max(live.spark, 0.5);
          if (told.current.clank < live.playT - 8) {
            told.current.clank = live.playT;
            live.hint = "Clank! Hit it from behind.";
          }
        }
      }
      if (g) {
        const scuttle = Math.sin(t * 9 + i) * 0.04;
        g.position.set(c.x, 0.06 + Math.abs(scuttle) * 0.5, c.z);
        g.rotation.set(0, c.f, scuttle * 0.6);
      }
      const open = c.snapT > 0 ? 0.65 : c.stuckT > 0 ? 0.05 : 0.18 + Math.sin(t * 2.2 + i) * 0.08;
      for (const s of [0, 1]) {
        const j = jaws.current[i * 2 + s];
        if (j) j.rotation.x = -open;
        const a = arms.current[i * 2 + s];
        if (a) a.rotation.x = c.snapT > 0 ? -0.45 : c.stuckT > 0 ? 0.25 : -0.1;
      }
    });
    if (inRoom && left === 0 && !done && !live.dungFlags.foes) {
      live.dungFlags.foes = true;
      sfx.chime();
      live.hint = enemiesOn() ? "All the Snapjaws are beaten. The door opened!" : "The door ahead slides open.";
    }
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <group position={[RING.x, 0, RING.z]}>
        <mesh geometry={geo.room} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        <mesh geometry={geo.water} position={[0, POOL_SURF, 0]}>
          <primitive object={waterMaterial("calm")} attach="material" />
        </mesh>
        <mesh ref={flowA} geometry={geo.flow} position={[0, POOL_SURF + 0.03, 0]}>
          <meshBasicMaterial vertexColors transparent depthWrite={false} />
        </mesh>
      </group>
      {crabs.current.map((c, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} position={[c.x, 0.06, c.z]}>
          <mesh geometry={geo.body} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
          {[-1, 1].map((s, k) => (
            <group key={s} position={[s * 0.48, 0.34, 0.32]} rotation={[0, s * -0.35, 0]}>
              <group ref={(el) => { arms.current[i * 2 + k] = el; }}>
                <mesh geometry={geo.arm} castShadow>
                  <meshLambertMaterial vertexColors />
                </mesh>
                <group ref={(el) => { jaws.current[i * 2 + k] = el; }} position={[0, 0.02, 0.6]}>
                  <mesh geometry={geo.up} position={[0, -0.02, -0.6]}>
                    <meshLambertMaterial vertexColors />
                  </mesh>
                </group>
              </group>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
